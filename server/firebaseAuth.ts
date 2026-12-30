import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const GOOGLE_SECURETOKEN_CERTS_URL =
  'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';
const MAX_TOKEN_LENGTH = 4096;
const CLOCK_SKEW_SEC = 60;

export interface VerifiedFirebaseUser {
  uid: string;
  email: string | null;
  emailVerified: boolean;
  displayName: string | null;
  picture: string | null;
  issuedAt: number;
  expiresAt: number;
}

export type FirebaseAuthErrorCode =
  | 'missing_token'
  | 'malformed_token'
  | 'invalid_signature'
  | 'token_expired'
  | 'invalid_claims'
  | 'unknown_key'
  | 'auth_unavailable';

export class FirebaseAuthError extends Error {
  public readonly code: FirebaseAuthErrorCode;

  constructor(code: FirebaseAuthErrorCode, message: string) {
    super(message);
    this.name = 'FirebaseAuthError';
    this.code = code;
  }
}

export interface FirebaseIdTokenVerifierOptions {
  projectId?: string;
  nowSec?: () => number;
  /** Optional custom certificate fetcher for deterministic offline unit tests. */
  fetchCerts?: () => Promise<Record<string, string>>;
}

function resolveDefaultProjectId(): string {
  const envId = process.env.FIREBASE_PROJECT_ID?.trim();
  if (envId) return envId;

  try {
    const __filename = fileURLToPath(import.meta.url);
    const __dirname = path.dirname(__filename);
    const configPath = path.resolve(__dirname, '..', 'firebase-applet-config.json');
    if (fs.existsSync(configPath)) {
      const parsed = JSON.parse(fs.readFileSync(configPath, 'utf8')) as { projectId?: unknown };
      if (typeof parsed.projectId === 'string' && parsed.projectId.trim()) {
        return parsed.projectId.trim();
      }
    }
  } catch {
    // Handled by caller check below
  }
  return '';
}

function decodeBase64UrlJson(segment: string): Record<string, unknown> | null {
  try {
    if (!/^[A-Za-z0-9_-]+$/.test(segment)) return null;
    const raw = Buffer.from(segment, 'base64url').toString('utf8');
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
    return parsed as Record<string, unknown>;
  } catch {
    return null;
  }
}

function parseMaxAgeSeconds(cacheControl: string | null): number {
  if (!cacheControl) return 300;
  const m = /max-age=(\d+)/i.exec(cacheControl);
  if (!m) return 300;
  const secs = Number(m[1]);
  if (!Number.isFinite(secs)) return 300;
  return Math.max(60, Math.min(86400, secs));
}

/**
 * Cryptographic server-side verifier for Firebase ID tokens (RS256 JWTs) using
 * Google's published securetoken X.509 certificates. Requires zero IAM roles and
 * zero external dependencies. Never accepts unsigned or mocked tokens.
 */
export class FirebaseIdTokenVerifier {
  public readonly projectId: string;
  private readonly nowSec: () => number;
  private readonly customFetchCerts?: () => Promise<Record<string, string>>;
  private cachedCerts: Record<string, string> = {};
  private cacheExpiresAtSec = 0;

  constructor(options: FirebaseIdTokenVerifierOptions = {}) {
    this.projectId = (options.projectId ?? resolveDefaultProjectId()).trim();
    this.nowSec = options.nowSec ?? (() => Math.floor(Date.now() / 1000));
    this.customFetchCerts = options.fetchCerts;
  }

  private async getCerts(forceRefresh = false): Promise<Record<string, string>> {
    const now = this.nowSec();
    if (!forceRefresh && this.cacheExpiresAtSec > now && Object.keys(this.cachedCerts).length > 0) {
      return this.cachedCerts;
    }

    if (this.customFetchCerts) {
      const certs = await this.customFetchCerts();
      this.cachedCerts = certs;
      this.cacheExpiresAtSec = now + 300;
      return certs;
    }

    let res: Response;
    try {
      res = await fetch(GOOGLE_SECURETOKEN_CERTS_URL, {
        method: 'GET',
        headers: { Accept: 'application/json' },
      });
    } catch {
      throw new FirebaseAuthError(
        'auth_unavailable',
        'Unable to reach Google certificate service to verify sign-in token.'
      );
    }

    if (!res.ok) {
      throw new FirebaseAuthError(
        'auth_unavailable',
        `Google certificate service returned HTTP ${res.status}.`
      );
    }

    const body = (await res.json()) as unknown;
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      throw new FirebaseAuthError('auth_unavailable', 'Malformed Google certificate response.');
    }

    const nextCerts: Record<string, string> = {};
    for (const [k, v] of Object.entries(body as Record<string, unknown>)) {
      if (typeof v === 'string' && v.includes('BEGIN CERTIFICATE')) {
        nextCerts[k] = v;
      }
    }
    this.cachedCerts = nextCerts;
    this.cacheExpiresAtSec = now + parseMaxAgeSeconds(res.headers.get('cache-control'));
    return nextCerts;
  }

  public async verifyIdToken(rawToken: unknown): Promise<VerifiedFirebaseUser> {
    if (!this.projectId) {
      throw new FirebaseAuthError(
        'auth_unavailable',
        'Firebase projectId is not configured on the server.'
      );
    }
    if (typeof rawToken !== 'string' || !rawToken.trim()) {
      throw new FirebaseAuthError('missing_token', 'Google sign-in token is required.');
    }
    const token = rawToken.trim();
    if (token.length > MAX_TOKEN_LENGTH) {
      throw new FirebaseAuthError('malformed_token', 'Authentication token exceeds allowed size.');
    }

    const parts = token.split('.');
    if (parts.length !== 3 || parts.some((p) => p.length === 0)) {
      throw new FirebaseAuthError('malformed_token', 'Authentication token format is invalid.');
    }

    const [headerSeg, payloadSeg, signatureSeg] = parts;
    const header = decodeBase64UrlJson(headerSeg);
    const payload = decodeBase64UrlJson(payloadSeg);
    if (!header || !payload) {
      throw new FirebaseAuthError('malformed_token', 'Authentication token payload could not be parsed.');
    }

    if (header.alg !== 'RS256') {
      throw new FirebaseAuthError('invalid_claims', 'Unsupported token signing algorithm.');
    }
    const kid = header.kid;
    if (typeof kid !== 'string' || !kid) {
      throw new FirebaseAuthError('invalid_claims', 'Authentication token is missing key identifier.');
    }

    let certs = await this.getCerts(false);
    let cert = certs[kid];
    if (!cert) {
      // Key rotation: retry once with a fresh certificate fetch
      certs = await this.getCerts(true);
      cert = certs[kid];
    }
    if (!cert) {
      throw new FirebaseAuthError('unknown_key', 'Authentication token signing key is not recognized.');
    }

    // Cryptographic RS256 signature verification
    let signatureValid = false;
    try {
      const signatureBuf = Buffer.from(signatureSeg, 'base64url');
      const verifier = crypto.createVerify('RSA-SHA256');
      verifier.update(`${headerSeg}.${payloadSeg}`);
      verifier.end();
      signatureValid = verifier.verify(cert, signatureBuf);
    } catch {
      signatureValid = false;
    }
    if (!signatureValid) {
      throw new FirebaseAuthError('invalid_signature', 'Authentication token signature verification failed.');
    }

    // Strict Firebase ID token claim checks
    const expectedIss = `https://securetoken.google.com/${this.projectId}`;
    const now = this.nowSec();
    const aud = payload.aud;
    const iss = payload.iss;
    const sub = payload.sub;
    const exp = payload.exp;
    const iat = payload.iat;
    const authTime = payload.auth_time;

    if (aud !== this.projectId) {
      throw new FirebaseAuthError('invalid_claims', 'Authentication token audience mismatch.');
    }
    if (iss !== expectedIss) {
      throw new FirebaseAuthError('invalid_claims', 'Authentication token issuer mismatch.');
    }
    if (typeof sub !== 'string' || sub.length === 0 || sub.length > 128) {
      throw new FirebaseAuthError('invalid_claims', 'Authentication token subject (uid) is invalid.');
    }
    if (typeof exp !== 'number' || !Number.isFinite(exp) || exp <= now) {
      throw new FirebaseAuthError('token_expired', 'Your sign-in session has expired. Please sign in again.');
    }
    if (typeof iat !== 'number' || !Number.isFinite(iat) || iat > now + CLOCK_SKEW_SEC) {
      throw new FirebaseAuthError('invalid_claims', 'Authentication token issued-at timestamp is invalid.');
    }
    if (typeof authTime !== 'number' || !Number.isFinite(authTime) || authTime > now + CLOCK_SKEW_SEC) {
      throw new FirebaseAuthError('invalid_claims', 'Authentication token auth_time timestamp is invalid.');
    }

    const email = typeof payload.email === 'string' && payload.email.length <= 254 ? payload.email : null;
    const emailVerified = payload.email_verified === true;
    const displayName =
      typeof payload.name === 'string' && payload.name.trim().length > 0
        ? payload.name.trim().slice(0, 64)
        : null;
    const picture =
      typeof payload.picture === 'string' && payload.picture.length <= 512 ? payload.picture : null;

    return {
      uid: sub,
      email,
      emailVerified,
      displayName,
      picture,
      issuedAt: iat,
      expiresAt: exp,
    };
  }
}
