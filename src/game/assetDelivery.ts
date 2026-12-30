import {
  ASSET_MANIFEST,
  getAssetEntry,
  getAssetsForRegion,
  type AssetManifestEntry,
  type AssetRegion,
} from './assetManifest.ts';

export const ASSET_CACHE_NAME = 'abyssal-soul-assets-v1' as const;
export const DEFAULT_MAX_CONCURRENT_DOWNLOADS = 3 as const;
export const DEFAULT_MAX_MEMORY_CACHE_BYTES = 128 * 1024 * 1024; // 128 MiB cap for mobile RAM safety
export const DEFAULT_MAX_RETRIES = 2 as const;

export interface AssetLoadProgress {
  assetId: string;
  loadedBytes: number;
  totalBytes: number;
  ratio: number;
  phase: 'cache' | 'signing' | 'downloading' | 'verifying' | 'fallback' | 'ready' | 'error';
  attempt: number;
}

export interface SignedAssetPayload {
  assetId: string;
  key: string;
  url: string;
  proxyUrl?: string;
  contentType: string;
  sizeBytes: number;
  sha256: string;
  expiresInSec: number;
  expiresAt: number;
}

export interface AssetDeliveryOptions {
  /** Provider returning a fresh Firebase ID token for authenticated signing requests. */
  getIdToken?: (forceRefresh?: boolean) => Promise<string | null>;
  /** Override fetch for deterministic unit tests. */
  fetchFn?: typeof fetch;
  /** Override manifest entries for tests. */
  manifest?: readonly AssetManifestEntry[];
  /** Maximum parallel downloads (mobile friendly). */
  maxConcurrent?: number;
  /** Bounded in-memory byte cache limit. */
  maxMemoryBytes?: number;
  /** Maximum retries on transient network / 5xx failures. */
  maxRetries?: number;
  /** Base retry backoff in ms. */
  baseBackoffMs?: number;
  /** Enable browser Cache API persistence when available. */
  useBrowserCache?: boolean;
  /** Base URL prefix for /api/assets/* calls. */
  apiBaseUrl?: string;
  onProgress?: (progress: AssetLoadProgress) => void;
}

export interface LoadedAssetRecord {
  readonly assetId: string;
  readonly bytes: ArrayBuffer;
  readonly contentType: string;
  readonly source: 'cache' | 'b2' | 'proxy' | 'local';
  readonly sizeBytes: number;
  lastUsedAt: number;
}

/** Pure retryability check for HTTP errors. */
export function isRetryableHttpStatus(status: number): boolean {
  return status === 408 || status === 429 || (status >= 500 && status <= 599);
}

/** Pure exponential backoff calculator with upper cap. */
export function computeBackoffDelayMs(attempt: number, baseMs = 250): number {
  const safeAttempt = Math.max(0, Math.min(6, Math.floor(attempt)));
  return Math.min(4000, baseMs * Math.pow(2, safeAttempt));
}

/**
 * Pure LRU eviction planner returning asset IDs to drop so cached bytes stay <= maxBytes.
 * Assets listed in keepIds are never evicted while in active use.
 */
export function selectEvictionTargets(
  entries: ReadonlyArray<{ assetId: string; sizeBytes: number; lastUsedAt: number }>,
  maxBytes: number,
  keepIds: ReadonlySet<string> = new Set()
): string[] {
  let total = 0;
  for (const e of entries) total += e.sizeBytes;
  if (total <= maxBytes) return [];

  const evictable = entries
    .filter((e) => !keepIds.has(e.assetId))
    .sort((a, b) => a.lastUsedAt - b.lastUsedAt);

  const dropped: string[] = [];
  for (const item of evictable) {
    if (total <= maxBytes) break;
    dropped.push(item.assetId);
    total -= item.sizeBytes;
  }
  return dropped;
}

async function computeSha256Hex(buffer: ArrayBuffer): Promise<string | null> {
  try {
    const subtle = globalThis.crypto?.subtle;
    if (!subtle) return null;
    const digest = await subtle.digest('SHA-256', buffer);
    const bytes = new Uint8Array(digest);
    let hex = '';
    for (let i = 0; i < bytes.length; i++) {
      hex += bytes[i].toString(16).padStart(2, '0');
    }
    return hex;
  } catch {
    return null;
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Centralized progressive asset loader with:
 * - In-flight request deduplication (never downloads the same asset twice concurrently)
 * - Mobile-safe concurrency limiting
 * - Persistent browser Cache API + bounded in-memory LRU cache
 * - Automatic presigned URL renewal on HTTP 403/410 expiry
 * - Exponential backoff retries + safe local fallback
 * - Optional Web Crypto SHA-256 integrity verification
 * - Explicit memory/Blob URL release when leaving a region
 */
export class AssetDeliveryService {
  private readonly getIdToken?: (forceRefresh?: boolean) => Promise<string | null>;
  private readonly fetchFn: typeof fetch;
  private readonly manifestById: Map<string, AssetManifestEntry>;
  private readonly maxConcurrent: number;
  private readonly maxMemoryBytes: number;
  private readonly maxRetries: number;
  private readonly baseBackoffMs: number;
  private readonly useBrowserCache: boolean;
  private readonly apiBaseUrl: string;
  private readonly onProgress?: (progress: AssetLoadProgress) => void;

  private readonly memoryCache = new Map<string, LoadedAssetRecord>();
  private readonly blobUrls = new Map<string, string>();
  private readonly inFlight = new Map<string, Promise<LoadedAssetRecord>>();
  private readonly signedUrlCache = new Map<string, SignedAssetPayload>();
  private activeDownloads = 0;
  private readonly waitQueue: Array<() => void> = [];

  constructor(options: AssetDeliveryOptions = {}) {
    this.getIdToken = options.getIdToken;
    this.fetchFn = options.fetchFn ?? ((...args) => fetch(...args));
    const list = options.manifest ?? ASSET_MANIFEST;
    this.manifestById = new Map(list.map((e) => [e.id, e]));
    this.maxConcurrent = Math.max(1, options.maxConcurrent ?? DEFAULT_MAX_CONCURRENT_DOWNLOADS);
    this.maxMemoryBytes = Math.max(1024, options.maxMemoryBytes ?? DEFAULT_MAX_MEMORY_CACHE_BYTES);
    this.maxRetries = Math.max(0, options.maxRetries ?? DEFAULT_MAX_RETRIES);
    this.baseBackoffMs = Math.max(0, options.baseBackoffMs ?? 250);
    this.useBrowserCache = options.useBrowserCache ?? (typeof caches !== 'undefined');
    this.apiBaseUrl = (options.apiBaseUrl ?? '').replace(/\/$/, '');
    this.onProgress = options.onProgress;
  }

  private getEntry(assetId: string): AssetManifestEntry | null {
    return this.manifestById.get(assetId) ?? getAssetEntry(assetId);
  }

  private async acquireSlot(): Promise<void> {
    if (this.activeDownloads < this.maxConcurrent) {
      this.activeDownloads += 1;
      return;
    }
    await new Promise<void>((resolve) => {
      this.waitQueue.push(() => {
        this.activeDownloads += 1;
        resolve();
      });
    });
  }

  private releaseSlot(): void {
    this.activeDownloads = Math.max(0, this.activeDownloads - 1);
    const next = this.waitQueue.shift();
    if (next) next();
  }

  private getMemoryBytes(): number {
    let sum = 0;
    for (const item of this.memoryCache.values()) sum += item.sizeBytes;
    return sum;
  }

  private storeInMemory(record: LoadedAssetRecord): void {
    this.memoryCache.set(record.assetId, record);
    const toEvict = selectEvictionTargets(
      Array.from(this.memoryCache.values()),
      this.maxMemoryBytes,
      new Set([record.assetId])
    );
    for (const id of toEvict) {
      this.evictAsset(id);
    }
  }

  private emit(p: AssetLoadProgress): void {
    this.onProgress?.(p);
  }

  private async readBrowserCache(entry: AssetManifestEntry): Promise<ArrayBuffer | null> {
    if (!this.useBrowserCache || typeof caches === 'undefined') return null;
    try {
      const cache = await caches.open(ASSET_CACHE_NAME);
      const cacheKey = `${this.apiBaseUrl}/__asset_cache__/${encodeURIComponent(entry.id)}/${entry.sha256}`;
      const match = await cache.match(cacheKey);
      if (!match) return null;
      return await match.arrayBuffer();
    } catch {
      return null;
    }
  }

  private async writeBrowserCache(entry: AssetManifestEntry, bytes: ArrayBuffer): Promise<void> {
    if (!this.useBrowserCache || typeof caches === 'undefined') return;
    try {
      const cache = await caches.open(ASSET_CACHE_NAME);
      const cacheKey = `${this.apiBaseUrl}/__asset_cache__/${encodeURIComponent(entry.id)}/${entry.sha256}`;
      await cache.put(
        cacheKey,
        new Response(bytes.slice(0), {
          headers: {
            'Content-Type': entry.contentType,
            'Content-Length': String(bytes.byteLength),
          },
        })
      );
    } catch {
      // Storage quota full or private mode — memory cache remains active
    }
  }

  private async requestSignedUrl(
    entry: AssetManifestEntry,
    forceFresh = false
  ): Promise<{ kind: 'signed'; payload: SignedAssetPayload } | { kind: 'fallback' }> {
    const cached = this.signedUrlCache.get(entry.id);
    if (!forceFresh && cached && cached.expiresAt - 15_000 > Date.now()) {
      return { kind: 'signed', payload: cached };
    }

    const token = this.getIdToken ? await this.getIdToken(false) : null;
    if (!token) {
      if (entry.localFallbackUrl) return { kind: 'fallback' };
      throw new Error(`Authentication required to download ${entry.filename}.`);
    }

    this.emit({
      assetId: entry.id,
      loadedBytes: 0,
      totalBytes: entry.sizeBytes,
      ratio: 0,
      phase: 'signing',
      attempt: 1,
    });

    const res = await this.fetchFn(`${this.apiBaseUrl}/api/assets/sign`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ assetId: entry.id }),
    });

    if (res.status === 503 && entry.localFallbackUrl) {
      // B2 not yet configured on server — fall back gracefully to local asset
      return { kind: 'fallback' };
    }
    if (!res.ok) {
      throw new Error(`Asset sign request failed (HTTP ${res.status}) for ${entry.filename}.`);
    }
    const payload = (await res.json()) as SignedAssetPayload;
    this.signedUrlCache.set(entry.id, payload);
    return { kind: 'signed', payload };
  }

  private async fetchWithRetry(
    url: string,
    entry: AssetManifestEntry,
    headers?: Record<string, string>
  ): Promise<Response> {
    let lastErr: unknown;
    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      try {
        const res = await this.fetchFn(url, headers ? { headers } : undefined);
        if (res.ok) return res;
        // Expired presigned URLs are handled by caller re-signing (don't blindly retry 403/410)
        if (res.status === 403 || res.status === 410 || res.status === 404) {
          return res;
        }
        if (!isRetryableHttpStatus(res.status) || attempt === this.maxRetries) {
          throw new Error(`Download failed (HTTP ${res.status}) for ${entry.filename}.`);
        }
        lastErr = new Error(`Transient HTTP ${res.status}`);
      } catch (err) {
        lastErr = err;
        if (attempt === this.maxRetries) break;
      }
      if (this.baseBackoffMs > 0) {
        await sleep(computeBackoffDelayMs(attempt, this.baseBackoffMs));
      }
    }
    throw lastErr instanceof Error ? lastErr : new Error(`Failed downloading ${entry.filename}.`);
  }

  private async verifyIntegrity(entry: AssetManifestEntry, bytes: ArrayBuffer): Promise<void> {
    if (!entry.sha256) return;
    this.emit({
      assetId: entry.id,
      loadedBytes: bytes.byteLength,
      totalBytes: bytes.byteLength,
      ratio: 0.98,
      phase: 'verifying',
      attempt: 1,
    });
    const actual = await computeSha256Hex(bytes);
    if (actual && actual !== entry.sha256.toLowerCase()) {
      throw new Error(`Integrity check failed for ${entry.filename} (SHA-256 mismatch).`);
    }
  }

  public async loadAsset(assetId: string): Promise<LoadedAssetRecord> {
    const entry = this.getEntry(assetId);
    if (!entry) {
      throw new Error(`Unknown asset ID: ${assetId}`);
    }

    const memHit = this.memoryCache.get(assetId);
    if (memHit) {
      memHit.lastUsedAt = Date.now();
      this.emit({
        assetId,
        loadedBytes: memHit.sizeBytes,
        totalBytes: memHit.sizeBytes,
        ratio: 1,
        phase: 'cache',
        attempt: 0,
      });
      return memHit;
    }

    const existing = this.inFlight.get(assetId);
    if (existing) return existing;

    const task = (async (): Promise<LoadedAssetRecord> => {
      await this.acquireSlot();
      try {
        // 1. Check persistent Cache API
        const cachedBytes = await this.readBrowserCache(entry);
        if (cachedBytes) {
          const rec: LoadedAssetRecord = {
            assetId,
            bytes: cachedBytes,
            contentType: entry.contentType,
            source: 'cache',
            sizeBytes: cachedBytes.byteLength,
            lastUsedAt: Date.now(),
          };
          this.storeInMemory(rec);
          this.emit({
            assetId,
            loadedBytes: rec.sizeBytes,
            totalBytes: rec.sizeBytes,
            ratio: 1,
            phase: 'cache',
            attempt: 0,
          });
          return rec;
        }

        // 2. If asset is still local-only in manifest, load directly from local path
        if (entry.storage === 'local' && entry.localFallbackUrl) {
          return await this.loadFromLocalFallback(entry);
        }

        // 3. Request short-lived presigned B2 URL (handles expired URL re-sign once)
        let signedResult = await this.requestSignedUrl(entry, false);
        if (signedResult.kind === 'fallback') {
          return await this.loadFromLocalFallback(entry);
        }

        let res: Response;
        let usedSource: 'b2' | 'proxy' = 'b2';
        try {
          res = await this.fetchWithRetry(signedResult.payload.url, entry);
          if (res.status === 403 || res.status === 410) {
            // Presigned URL expired — force re-sign once
            this.signedUrlCache.delete(entry.id);
            signedResult = await this.requestSignedUrl(entry, true);
            if (signedResult.kind === 'fallback') {
              return await this.loadFromLocalFallback(entry);
            }
            res = await this.fetchWithRetry(signedResult.payload.url, entry);
          }
          if (!res.ok) {
            throw new Error(`B2 download returned HTTP ${res.status} for ${entry.filename}.`);
          }
        } catch (primaryErr) {
          // Try authenticated server-side proxy before falling back locally
          const proxyUrl = signedResult.kind === 'signed' ? signedResult.payload.proxyUrl : undefined;
          const token = this.getIdToken ? await this.getIdToken(false) : null;
          if (proxyUrl && token) {
            usedSource = 'proxy';
            res = await this.fetchWithRetry(`${this.apiBaseUrl}${proxyUrl}`, entry, {
              Authorization: `Bearer ${token}`,
            });
            if (!res.ok) {
              if (entry.localFallbackUrl) return await this.loadFromLocalFallback(entry);
              throw primaryErr;
            }
          } else if (entry.localFallbackUrl) {
            return await this.loadFromLocalFallback(entry);
          } else {
            throw primaryErr;
          }
        }

        this.emit({
          assetId,
          loadedBytes: 0,
          totalBytes: entry.sizeBytes,
          ratio: 0.25,
          phase: 'downloading',
          attempt: 1,
        });

        const bytes = await res.arrayBuffer();
        await this.verifyIntegrity(entry, bytes);
        await this.writeBrowserCache(entry, bytes);

        const record: LoadedAssetRecord = {
          assetId,
          bytes,
          contentType: entry.contentType,
          source: usedSource,
          sizeBytes: bytes.byteLength,
          lastUsedAt: Date.now(),
        };
        this.storeInMemory(record);
        this.emit({
          assetId,
          loadedBytes: record.sizeBytes,
          totalBytes: record.sizeBytes,
          ratio: 1,
          phase: 'ready',
          attempt: 1,
        });
        return record;
      } catch (err) {
        this.emit({
          assetId,
          loadedBytes: 0,
          totalBytes: entry.sizeBytes,
          ratio: 0,
          phase: 'error',
          attempt: 1,
        });
        throw err;
      } finally {
        this.releaseSlot();
        this.inFlight.delete(assetId);
      }
    })();

    this.inFlight.set(assetId, task);
    return task;
  }

  private async loadFromLocalFallback(entry: AssetManifestEntry): Promise<LoadedAssetRecord> {
    if (!entry.localFallbackUrl) {
      throw new Error(`No local fallback configured for ${entry.filename}.`);
    }
    this.emit({
      assetId: entry.id,
      loadedBytes: 0,
      totalBytes: entry.sizeBytes,
      ratio: 0.1,
      phase: 'fallback',
      attempt: 1,
    });
    const res = await this.fetchWithRetry(entry.localFallbackUrl, entry);
    if (!res.ok) {
      throw new Error(`Local fallback failed (HTTP ${res.status}) for ${entry.filename}.`);
    }
    const bytes = await res.arrayBuffer();
    await this.verifyIntegrity(entry, bytes);
    const rec: LoadedAssetRecord = {
      assetId: entry.id,
      bytes,
      contentType: entry.contentType,
      source: 'local',
      sizeBytes: bytes.byteLength,
      lastUsedAt: Date.now(),
    };
    this.storeInMemory(rec);
    this.emit({
      assetId: entry.id,
      loadedBytes: rec.sizeBytes,
      totalBytes: rec.sizeBytes,
      ratio: 1,
      phase: 'ready',
      attempt: 1,
    });
    return rec;
  }

  /** Creates and caches an Object URL for Three.js loaders (GLTFLoader, TextureLoader, etc.). */
  public async getAssetObjectUrl(assetId: string): Promise<string> {
    const existing = this.blobUrls.get(assetId);
    if (existing) {
      const mem = this.memoryCache.get(assetId);
      if (mem) mem.lastUsedAt = Date.now();
      return existing;
    }
    const rec = await this.loadAsset(assetId);
    const blob = new Blob([rec.bytes], { type: rec.contentType });
    const url = URL.createObjectURL(blob);
    this.blobUrls.set(assetId, url);
    return url;
  }

  /** Progressively preloads assets belonging to an upcoming region without failing the batch on one error. */
  public async preloadRegion(region: AssetRegion): Promise<{ loaded: string[]; failed: string[] }> {
    const assets = getAssetsForRegion(region);
    const loaded: string[] = [];
    const failed: string[] = [];
    await Promise.all(
      assets.map(async (asset) => {
        try {
          await this.loadAsset(asset.id);
          loaded.push(asset.id);
        } catch {
          failed.push(asset.id);
        }
      })
    );
    return { loaded, failed };
  }

  public evictAsset(assetId: string): void {
    this.memoryCache.delete(assetId);
    const url = this.blobUrls.get(assetId);
    if (url) {
      try {
        URL.revokeObjectURL(url);
      } catch {
        // Ignore in non-DOM test environments
      }
      this.blobUrls.delete(assetId);
    }
  }

  /** Releases unused assets and revokes Blob URLs when transitioning out of a region. */
  public releaseUnusedAssets(keepIds: ReadonlySet<string>): number {
    let freed = 0;
    for (const [id, rec] of Array.from(this.memoryCache.entries())) {
      if (!keepIds.has(id)) {
        freed += rec.sizeBytes;
        this.evictAsset(id);
      }
    }
    return freed;
  }

  public getStats(): { cachedCount: number; cachedBytes: number; activeDownloads: number } {
    return {
      cachedCount: this.memoryCache.size,
      cachedBytes: this.getMemoryBytes(),
      activeDownloads: this.activeDownloads,
    };
  }

  public async clearCache(): Promise<void> {
    for (const id of Array.from(this.memoryCache.keys())) {
      this.evictAsset(id);
    }
    this.signedUrlCache.clear();
    if (this.useBrowserCache && typeof caches !== 'undefined') {
      try {
        await caches.delete(ASSET_CACHE_NAME);
      } catch {
        // Ignore
      }
    }
  }
}
