import { Readable } from 'node:stream';
import type { Express, Request, Response } from 'express';
import {
  ASSET_MANIFEST,
  ASSET_MANIFEST_VERSION,
  B2_STORAGE_PREFIXES,
  EXCLUDED_REFERENCE_ARCHIVE,
  getAssetEntry,
} from '../src/game/assetManifest.ts';
import { B2StorageError, B2StorageService } from './b2Storage.ts';
import { FirebaseAuthError, FirebaseIdTokenVerifier } from './firebaseAuth.ts';

export interface AssetRoutesOptions {
  storage?: B2StorageService;
  authVerifier?: FirebaseIdTokenVerifier;
}

function extractBearerToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (typeof header !== 'string') return null;
  const match = /^Bearer\s+(.+)$/i.exec(header.trim());
  return match ? match[1].trim() : null;
}

/**
 * Mounts authenticated Backblaze B2 asset endpoints on Express.
 * Credentials never leave the server; presigned URLs are short-lived and scoped strictly
 * to assets declared in ASSET_MANIFEST.
 */
export function attachAssetRoutes(app: Express, options: AssetRoutesOptions = {}): B2StorageService {
  const storage = options.storage ?? new B2StorageService();
  const authVerifier = options.authVerifier ?? new FirebaseIdTokenVerifier();

  const verifyRequestAuth = async (req: Request, res: Response): Promise<boolean> => {
    const token = extractBearerToken(req);
    if (!token) {
      res.status(401).json({
        error: 'auth_required',
        message: 'Google authentication token required to access private game assets.',
      });
      return false;
    }
    try {
      await authVerifier.verifyIdToken(token);
      return true;
    } catch (err) {
      const msg =
        err instanceof FirebaseAuthError ? err.message : 'Invalid authentication token.';
      res.status(401).json({ error: 'auth_failed', message: msg });
      return false;
    }
  };

  // Minimal public status (never reveals keys, bucket name, or private URLs)
  app.get('/api/assets/status', (_req, res) => {
    const status = storage.getStatus();
    res.json({
      ok: true,
      configured: status.configured,
      endpointRegion: status.endpointRegion,
      presignTtlSec: status.presignTtlSec,
      manifestVersion: ASSET_MANIFEST_VERSION,
      manifestCount: ASSET_MANIFEST.length,
    });
  });

  // Centralized asset registry manifest
  app.get('/api/assets/manifest', (_req, res) => {
    res.json({
      version: ASSET_MANIFEST_VERSION,
      storagePrefixes: B2_STORAGE_PREFIXES,
      b2Configured: storage.isConfigured(),
      assets: ASSET_MANIFEST,
      excludedReferenceArchive: EXCLUDED_REFERENCE_ARCHIVE,
    });
  });

  // Issue a short-lived presigned Backblaze B2 download URL for a registered manifest asset
  app.post('/api/assets/sign', async (req, res) => {
    if (!(await verifyRequestAuth(req, res))) return;

    const body = req.body as { assetId?: unknown; ttlSec?: unknown } | undefined;
    const assetId = typeof body?.assetId === 'string' ? body.assetId.trim() : '';
    const entry = getAssetEntry(assetId);
    if (!entry) {
      res.status(404).json({
        error: 'asset_not_found',
        message: 'Requested asset is not registered in the manifest.',
      });
      return;
    }

    if (!storage.isConfigured()) {
      res.status(503).json({
        error: 'b2_not_configured',
        message: 'Backblaze B2 storage is not configured on this server.',
        localFallbackUrl: entry.localFallbackUrl ?? null,
      });
      return;
    }

    try {
      const requestedTtl =
        typeof body?.ttlSec === 'number' && Number.isFinite(body.ttlSec) ? body.ttlSec : undefined;
      const signed = await storage.createPresignedDownload(entry.b2Key, requestedTtl);
      res.json({
        assetId: entry.id,
        key: signed.key,
        url: signed.url,
        proxyUrl: `/api/assets/proxy/${encodeURIComponent(entry.id)}`,
        contentType: signed.contentType,
        sizeBytes: entry.sizeBytes,
        sha256: entry.sha256,
        expiresInSec: signed.expiresInSec,
        expiresAt: signed.expiresAt,
      });
    } catch (err) {
      if (err instanceof B2StorageError) {
        res.status(err.httpStatus).json({ error: err.code, message: err.message });
        return;
      }
      res.status(502).json({
        error: 'storage_error',
        message: 'Unable to sign Backblaze B2 download URL.',
      });
    }
  });

  // Authenticated streaming proxy with HTTP Range support for large files or CORS-less clients
  app.get('/api/assets/proxy/:assetId', async (req, res) => {
    if (!(await verifyRequestAuth(req, res))) return;

    const entry = getAssetEntry(String(req.params.assetId ?? ''));
    if (!entry) {
      res.status(404).json({ error: 'asset_not_found', message: 'Asset not found in manifest.' });
      return;
    }

    try {
      const rangeHeader = typeof req.headers.range === 'string' ? req.headers.range : undefined;
      const obj = await storage.getObjectStream(entry.b2Key, rangeHeader);

      res.status(obj.statusCode);
      res.setHeader('Content-Type', obj.contentType);
      res.setHeader('Accept-Ranges', 'bytes');
      res.setHeader('Cache-Control', 'private, max-age=3600');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      if (obj.contentLength !== null) res.setHeader('Content-Length', String(obj.contentLength));
      if (obj.contentRange) res.setHeader('Content-Range', obj.contentRange);
      if (obj.etag) res.setHeader('ETag', obj.etag);

      if (obj.body instanceof Uint8Array) {
        res.end(Buffer.from(obj.body));
        return;
      }
      const stream = obj.body as Readable;
      stream.on('error', () => {
        if (!res.headersSent) res.status(502).end();
        else res.end();
      });
      stream.pipe(res);
    } catch (err) {
      if (err instanceof B2StorageError) {
        res.status(err.httpStatus).json({ error: err.code, message: err.message });
        return;
      }
      res.status(502).json({ error: 'storage_error', message: 'Unable to stream asset.' });
    }
  });

  return storage;
}
