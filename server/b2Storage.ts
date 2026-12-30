import crypto from 'node:crypto';
import type { Readable } from 'node:stream';
import {
  GetObjectCommand,
  HeadObjectCommand,
  PutObjectCommand,
  S3Client,
  type GetObjectCommandOutput,
  type HeadObjectCommandOutput,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { B2_STORAGE_PREFIXES } from '../src/game/assetManifest.ts';

export const DEFAULT_PRESIGN_TTL_SEC = 300;
export const MIN_PRESIGN_TTL_SEC = 60;
export const MAX_PRESIGN_TTL_SEC = 900;
export const MAX_ASSET_KEY_LEN = 256;

const MIME_BY_EXT: Readonly<Record<string, string>> = {
  '.glb': 'model/gltf-binary',
  '.gltf': 'model/gltf+json',
  '.bin': 'application/octet-stream',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.ktx2': 'image/ktx2',
  '.hdr': 'application/octet-stream',
  '.exr': 'application/octet-stream',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.ogg': 'audio/ogg',
  '.m4a': 'audio/mp4',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.json': 'application/json',
};

export interface B2Config {
  keyId: string;
  applicationKey: string;
  bucketName: string;
  endpoint: string;
  region: string;
}

export type B2ErrorCode =
  | 'not_configured'
  | 'invalid_key'
  | 'not_found'
  | 'storage_error';

export class B2StorageError extends Error {
  public readonly code: B2ErrorCode;
  public readonly httpStatus: number;

  constructor(code: B2ErrorCode, message: string, httpStatus = 500) {
    super(message);
    this.name = 'B2StorageError';
    this.code = code;
    this.httpStatus = httpStatus;
  }
}

export interface B2ObjectResult {
  body: Readable | Uint8Array;
  contentType: string;
  contentLength: number | null;
  contentRange: string | null;
  etag: string | null;
  statusCode: 200 | 206;
}

export interface B2HeadResult {
  contentType: string;
  contentLength: number;
  etag: string | null;
  sha256: string | null;
}

export interface B2ClientAdapter {
  getSignedGetUrl(key: string, ttlSec: number, responseContentType: string): Promise<string>;
  getObject(key: string, range?: string): Promise<B2ObjectResult>;
  headObject(key: string): Promise<B2HeadResult>;
  putObject(
    key: string,
    body: Buffer,
    contentType: string,
    metadata: Record<string, string>
  ): Promise<{ etag: string | null }>;
}

/**
 * Extracts the Backblaze B2 region slug from an S3-compatible endpoint URL.
 * Example: https://s3.us-east-005.backblazeb2.com -> us-east-005
 */
export function extractRegionFromB2Endpoint(endpoint: string): string {
  try {
    const host = new URL(endpoint).hostname;
    const match = /^s3\.([a-z0-9-]+)\.backblazeb2\.com$/i.exec(host);
    if (match) return match[1].toLowerCase();
  } catch {
    // Fall through to default
  }
  return process.env.B2_REGION?.trim() || 'us-east-005';
}

/**
 * Reads Backblaze B2 credentials strictly from server-side environment variables.
 * Returns null if any required variable is missing (never falls back to hardcoded keys).
 */
export function loadB2ConfigFromEnv(
  env: Record<string, string | undefined> = process.env
): B2Config | null {
  const keyId = env.B2_KEY_ID?.trim();
  const applicationKey = env.B2_APPLICATION_KEY?.trim();
  const bucketName = env.B2_BUCKET_NAME?.trim();
  const endpointRaw = env.B2_ENDPOINT?.trim();

  if (!keyId || !applicationKey || !bucketName || !endpointRaw) {
    return null;
  }

  let parsedEndpoint: URL;
  try {
    parsedEndpoint = new URL(endpointRaw);
  } catch {
    return null;
  }
  if (parsedEndpoint.protocol !== 'https:') {
    return null;
  }

  return {
    keyId,
    applicationKey,
    bucketName,
    endpoint: parsedEndpoint.origin,
    region: extractRegionFromB2Endpoint(parsedEndpoint.origin),
  };
}

export function getMimeTypeForKey(key: string): string {
  const dot = key.lastIndexOf('.');
  if (dot === -1) return 'application/octet-stream';
  const ext = key.slice(dot).toLowerCase();
  return MIME_BY_EXT[ext] ?? 'application/octet-stream';
}

/**
 * Strict validation against path traversal, null bytes, backslashes, and unapproved prefixes.
 */
export function sanitizeAssetKey(rawKey: unknown): string | null {
  if (typeof rawKey !== 'string') return null;
  const key = rawKey.trim();
  if (!key || key.length > MAX_ASSET_KEY_LEN) return null;
  if (key.startsWith('/') || key.includes('\\') || key.includes('\0')) return null;
  if (/[\u0000-\u001F\u007F]/.test(key)) return null;
  const segments = key.split('/');
  if (segments.some((s) => s.length === 0 || s === '.' || s === '..')) return null;
  if (!/^[A-Za-z0-9._/-]+$/.test(key)) return null;

  const allowedPrefix = B2_STORAGE_PREFIXES.some((prefix) => key.startsWith(prefix));
  if (!allowedPrefix) return null;
  return key;
}

export function clampPresignTtl(ttlSec?: number): number {
  if (typeof ttlSec !== 'number' || !Number.isFinite(ttlSec)) return DEFAULT_PRESIGN_TTL_SEC;
  return Math.max(MIN_PRESIGN_TTL_SEC, Math.min(MAX_PRESIGN_TTL_SEC, Math.floor(ttlSec)));
}

function isS3NotFound(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const e = err as { name?: string; Code?: string; $metadata?: { httpStatusCode?: number } };
  return (
    e.name === 'NoSuchKey' ||
    e.name === 'NotFound' ||
    e.Code === 'NoSuchKey' ||
    e.$metadata?.httpStatusCode === 404
  );
}

export function createAwsB2Adapter(config: B2Config): B2ClientAdapter {
  const client = new S3Client({
    region: config.region,
    endpoint: config.endpoint,
    forcePathStyle: true,
    credentials: {
      accessKeyId: config.keyId,
      secretAccessKey: config.applicationKey,
    },
    maxAttempts: 3,
  });

  return {
    async getSignedGetUrl(key, ttlSec, responseContentType) {
      const cmd = new GetObjectCommand({
        Bucket: config.bucketName,
        Key: key,
        ResponseContentType: responseContentType,
      });
      return getSignedUrl(client, cmd, { expiresIn: clampPresignTtl(ttlSec) });
    },
    async getObject(key, range) {
      try {
        const out: GetObjectCommandOutput = await client.send(
          new GetObjectCommand({
            Bucket: config.bucketName,
            Key: key,
            ...(range ? { Range: range } : {}),
          })
        );
        if (!out.Body) {
          throw new B2StorageError('not_found', `Object body missing for ${key}`, 404);
        }
        return {
          body: out.Body as Readable,
          contentType: out.ContentType || getMimeTypeForKey(key),
          contentLength: typeof out.ContentLength === 'number' ? out.ContentLength : null,
          contentRange: out.ContentRange ?? null,
          etag: out.ETag ?? null,
          statusCode: out.ContentRange ? 206 : 200,
        };
      } catch (err) {
        if (err instanceof B2StorageError) throw err;
        if (isS3NotFound(err)) {
          throw new B2StorageError('not_found', `Asset not found in Backblaze B2: ${key}`, 404);
        }
        throw new B2StorageError('storage_error', 'Backblaze B2 download failed.', 502);
      }
    },
    async headObject(key) {
      try {
        const out: HeadObjectCommandOutput = await client.send(
          new HeadObjectCommand({
            Bucket: config.bucketName,
            Key: key,
          })
        );
        return {
          contentType: out.ContentType || getMimeTypeForKey(key),
          contentLength: typeof out.ContentLength === 'number' ? out.ContentLength : 0,
          etag: out.ETag ?? null,
          sha256: out.Metadata?.sha256 ?? null,
        };
      } catch (err) {
        if (isS3NotFound(err)) {
          throw new B2StorageError('not_found', `Asset not found in Backblaze B2: ${key}`, 404);
        }
        throw new B2StorageError('storage_error', 'Backblaze B2 metadata lookup failed.', 502);
      }
    },
    async putObject(key, body, contentType, metadata) {
      const out = await client.send(
        new PutObjectCommand({
          Bucket: config.bucketName,
          Key: key,
          Body: body,
          ContentType: contentType,
          Metadata: metadata,
        })
      );
      return { etag: out.ETag ?? null };
    },
  };
}

export interface B2StorageServiceOptions {
  config?: B2Config | null;
  adapter?: B2ClientAdapter | null;
  defaultTtlSec?: number;
}

/**
 * Private Backblaze B2 asset service keeping all credentials strictly server-side.
 */
export class B2StorageService {
  public readonly endpointRegion: string | null;
  public readonly defaultTtlSec: number;
  private readonly adapter: B2ClientAdapter | null;

  constructor(options: B2StorageServiceOptions = {}) {
    const config = options.config !== undefined ? options.config : loadB2ConfigFromEnv();
    this.defaultTtlSec = clampPresignTtl(options.defaultTtlSec);
    if (options.adapter) {
      this.adapter = options.adapter;
      this.endpointRegion = config?.region ?? 'custom';
    } else if (config) {
      this.adapter = createAwsB2Adapter(config);
      this.endpointRegion = config.region;
    } else {
      this.adapter = null;
      this.endpointRegion = null;
    }
  }

  public isConfigured(): boolean {
    return this.adapter !== null;
  }

  public getStatus(): {
    configured: boolean;
    endpointRegion: string | null;
    presignTtlSec: number;
  } {
    return {
      configured: this.isConfigured(),
      endpointRegion: this.endpointRegion,
      presignTtlSec: this.defaultTtlSec,
    };
  }

  private requireAdapter(): B2ClientAdapter {
    if (!this.adapter) {
      throw new B2StorageError(
        'not_configured',
        'Backblaze B2 credentials are not configured on the server.',
        503
      );
    }
    return this.adapter;
  }

  public async createPresignedDownload(
    rawKey: string,
    ttlSec?: number
  ): Promise<{
    url: string;
    key: string;
    contentType: string;
    expiresInSec: number;
    expiresAt: number;
  }> {
    const key = sanitizeAssetKey(rawKey);
    if (!key) {
      throw new B2StorageError('invalid_key', 'Requested asset key is invalid.', 400);
    }
    const adapter = this.requireAdapter();
    const safeTtl = clampPresignTtl(ttlSec ?? this.defaultTtlSec);
    const contentType = getMimeTypeForKey(key);
    const url = await adapter.getSignedGetUrl(key, safeTtl, contentType);
    return {
      url,
      key,
      contentType,
      expiresInSec: safeTtl,
      expiresAt: Date.now() + safeTtl * 1000,
    };
  }

  public async getObjectStream(rawKey: string, range?: string): Promise<B2ObjectResult> {
    const key = sanitizeAssetKey(rawKey);
    if (!key) {
      throw new B2StorageError('invalid_key', 'Requested asset key is invalid.', 400);
    }
    const safeRange =
      range && /^bytes=\d*-\d*$/.test(range.trim()) ? range.trim() : undefined;
    return this.requireAdapter().getObject(key, safeRange);
  }

  public async headObject(rawKey: string): Promise<B2HeadResult> {
    const key = sanitizeAssetKey(rawKey);
    if (!key) {
      throw new B2StorageError('invalid_key', 'Requested asset key is invalid.', 400);
    }
    return this.requireAdapter().headObject(key);
  }

  public async uploadBufferWithVerification(
    rawKey: string,
    buffer: Buffer
  ): Promise<{ key: string; sizeBytes: number; sha256: string; etag: string | null }> {
    const key = sanitizeAssetKey(rawKey);
    if (!key) {
      throw new B2StorageError('invalid_key', 'Upload asset key is invalid.', 400);
    }
    const adapter = this.requireAdapter();
    const sha256 = crypto.createHash('sha256').update(buffer).digest('hex');
    const contentType = getMimeTypeForKey(key);
    const put = await adapter.putObject(key, buffer, contentType, { sha256 });
    return { key, sizeBytes: buffer.length, sha256, etag: put.etag };
  }
}
