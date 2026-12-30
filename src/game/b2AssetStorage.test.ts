import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { Readable } from 'node:stream';
import type { AddressInfo } from 'node:net';
import express from 'express';
import {
  ASSET_MANIFEST,
  B2_STORAGE_PREFIXES,
  EXCLUDED_REFERENCE_ARCHIVE,
  computeAssetKey,
  estimateExternalStorageBytes,
  getAssetEntry,
  getAssetsByCategory,
  getAssetsForRegion,
  type AssetManifestEntry,
} from './assetManifest.ts';
import {
  AssetDeliveryService,
  computeBackoffDelayMs,
  isRetryableHttpStatus,
  selectEvictionTargets,
} from './assetDelivery.ts';
import {
  B2StorageError,
  B2StorageService,
  clampPresignTtl,
  extractRegionFromB2Endpoint,
  getMimeTypeForKey,
  loadB2ConfigFromEnv,
  sanitizeAssetKey,
  type B2ClientAdapter,
} from '../../server/b2Storage.ts';
import { attachAssetRoutes } from '../../server/assetRoutes.ts';
import { FirebaseIdTokenVerifier } from '../../server/firebaseAuth.ts';

function generateRsaPair() {
  return crypto.generateKeyPairSync('rsa', {
    modulusLength: 2048,
    publicKeyEncoding: { type: 'spki', format: 'pem' },
    privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
  });
}

function signTestJwt(privateKey: string, projectId: string, nowSec: number, uid = 'b2_test_uid') {
  const header = { alg: 'RS256', typ: 'JWT', kid: 'b2-kid' };
  const payload = {
    aud: projectId,
    iss: `https://securetoken.google.com/${projectId}`,
    sub: uid,
    email: 'tester@example.com',
    email_verified: true,
    name: 'Asset Tester',
    iat: nowSec - 5,
    auth_time: nowSec - 5,
    exp: nowSec + 3600,
  };
  const h = Buffer.from(JSON.stringify(header)).toString('base64url');
  const p = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const signer = crypto.createSign('RSA-SHA256');
  signer.update(`${h}.${p}`);
  signer.end();
  return `${h}.${p}.${signer.sign(privateKey).toString('base64url')}`;
}

function sha256Hex(buf: Buffer | Uint8Array): string {
  return crypto.createHash('sha256').update(buf).digest('hex');
}

function createFakeAdapter(
  objects: Map<string, { body: Buffer; contentType: string; etag?: string }>
): { adapter: B2ClientAdapter; calls: Array<{ op: string; key: string; detail?: string }> } {
  const calls: Array<{ op: string; key: string; detail?: string }> = [];
  const adapter: B2ClientAdapter = {
    async getSignedGetUrl(key, ttlSec, responseContentType) {
      calls.push({ op: 'sign', key, detail: `${ttlSec}:${responseContentType}` });
      return `https://s3.us-east-005.backblazeb2.com/test-bucket/${key}?X-Amz-Expires=${ttlSec}`;
    },
    async getObject(key, range) {
      calls.push({ op: 'get', key, detail: range });
      const item = objects.get(key);
      if (!item) {
        throw new B2StorageError('not_found', `Missing ${key}`, 404);
      }
      if (range && /^bytes=\d+-\d*$/.test(range)) {
        const [, spec] = range.split('=');
        const [startRaw, endRaw] = spec.split('-');
        const start = Number(startRaw);
        const end = endRaw ? Math.min(item.body.length - 1, Number(endRaw)) : item.body.length - 1;
        const slice = item.body.subarray(start, end + 1);
        return {
          body: Readable.from(slice),
          contentType: item.contentType,
          contentLength: slice.length,
          contentRange: `bytes ${start}-${end}/${item.body.length}`,
          etag: item.etag ?? '"etag-range"',
          statusCode: 206,
        };
      }
      return {
        body: Readable.from(item.body),
        contentType: item.contentType,
        contentLength: item.body.length,
        contentRange: null,
        etag: item.etag ?? '"etag-full"',
        statusCode: 200,
      };
    },
    async headObject(key) {
      calls.push({ op: 'head', key });
      const item = objects.get(key);
      if (!item) {
        throw new B2StorageError('not_found', `Missing ${key}`, 404);
      }
      return {
        contentType: item.contentType,
        contentLength: item.body.length,
        etag: item.etag ?? '"etag-head"',
        sha256: sha256Hex(item.body),
      };
    },
    async putObject(key, body, contentType, metadata) {
      calls.push({ op: 'put', key, detail: metadata.sha256 });
      objects.set(key, { body, contentType, etag: `"etag-${body.length}"` });
      return { etag: `"etag-${body.length}"` };
    },
  };
  return { adapter, calls };
}

test('ASSET_MANIFEST references only real on-disk assets with verified SHA-256 and required B2 prefixes', () => {
  const expectedPrefixes = [
    'characters/',
    'weapons/',
    'animations/',
    'effects/',
    'audio/',
    'cinematics/',
    'environments/aurelion/',
    'environments/nethrax/',
    'environments/abyss/',
    'shared/',
  ];
  for (const prefix of expectedPrefixes) {
    assert.ok(B2_STORAGE_PREFIXES.includes(prefix as (typeof B2_STORAGE_PREFIXES)[number]), `Missing prefix ${prefix}`);
  }

  assert.ok(ASSET_MANIFEST.length >= 1);
  for (const entry of ASSET_MANIFEST) {
    const absPath = path.resolve(process.cwd(), entry.sourcePath);
    assert.ok(fs.existsSync(absPath), `Missing manifest sourcePath: ${entry.sourcePath}`);
    const bytes = fs.readFileSync(absPath);
    assert.equal(bytes.length, entry.sizeBytes, `Byte size mismatch for ${entry.id}`);
    assert.equal(sha256Hex(bytes), entry.sha256, `SHA-256 mismatch for ${entry.id}`);
    assert.equal(sanitizeAssetKey(entry.b2Key), entry.b2Key, `Invalid B2 key ${entry.b2Key}`);
    assert.equal(getAssetEntry(entry.id)?.id, entry.id);
  }

  assert.equal(computeAssetKey('environment', 'ruin wall.glb', 'nethrax'), 'environments/nethrax/ruin_wall.glb');
  assert.equal(computeAssetKey('environment', 'pillar.glb', 'shared'), 'environments/aurelion/pillar.glb');
  assert.equal(computeAssetKey('characters', 'laringa.glb'), 'characters/laringa.glb');
  assert.equal(getAssetsByCategory('animations').length, 1);
  assert.equal(getAssetsForRegion('aurelion').some((a) => a.id === 'anim_climbing_demo_glb'), true);
  assert.equal(estimateExternalStorageBytes(ASSET_MANIFEST, true), 8120);
  assert.equal(estimateExternalStorageBytes(ASSET_MANIFEST, false), 8120);
  assert.equal(EXCLUDED_REFERENCE_ARCHIVE.fileCount, 74);
  assert.ok(fs.existsSync(path.resolve(process.cwd(), EXCLUDED_REFERENCE_ARCHIVE.sourceDir)));
});

test('B2 config parsing, region extraction, MIME detection, TTL clamping, and key sanitization', () => {
  assert.equal(extractRegionFromB2Endpoint('https://s3.us-east-005.backblazeb2.com'), 'us-east-005');
  assert.equal(extractRegionFromB2Endpoint('https://s3.eu-central-003.backblazeb2.com/extra'), 'eu-central-003');

  // Missing env vars return null
  assert.equal(loadB2ConfigFromEnv({}), null);
  assert.equal(
    loadB2ConfigFromEnv({
      B2_KEY_ID: 'id',
      B2_APPLICATION_KEY: 'key',
      B2_BUCKET_NAME: 'bucket',
    }),
    null
  );
  // Non-HTTPS endpoint rejected
  assert.equal(
    loadB2ConfigFromEnv({
      B2_KEY_ID: 'id',
      B2_APPLICATION_KEY: 'key',
      B2_BUCKET_NAME: 'bucket',
      B2_ENDPOINT: 'http://s3.us-east-005.backblazeb2.com',
    }),
    null
  );
  // Valid HTTPS env config accepted
  const parsed = loadB2ConfigFromEnv({
    B2_KEY_ID: 'test-key-id',
    B2_APPLICATION_KEY: 'test-app-key',
    B2_BUCKET_NAME: 'abyssal-soul-game-assets',
    B2_ENDPOINT: 'https://s3.us-east-005.backblazeb2.com',
  });
  assert.deepEqual(parsed, {
    keyId: 'test-key-id',
    applicationKey: 'test-app-key',
    bucketName: 'abyssal-soul-game-assets',
    endpoint: 'https://s3.us-east-005.backblazeb2.com',
    region: 'us-east-005',
  });

  // MIME types
  assert.equal(getMimeTypeForKey('animations/hero.glb'), 'model/gltf-binary');
  assert.equal(getMimeTypeForKey('audio/boss.ogg'), 'audio/ogg');
  assert.equal(getMimeTypeForKey('environments/abyss/tex.ktx2'), 'image/ktx2');
  assert.equal(getMimeTypeForKey('shared/noext'), 'application/octet-stream');

  // TTL clamping
  assert.equal(clampPresignTtl(undefined), 300);
  assert.equal(clampPresignTtl(5), 60);
  assert.equal(clampPresignTtl(9999), 900);
  assert.equal(clampPresignTtl(420.9), 420);

  // Strict key validation
  assert.equal(sanitizeAssetKey('animations/Original_Climbing_Animation_Demo.glb'), 'animations/Original_Climbing_Animation_Demo.glb');
  assert.equal(sanitizeAssetKey('environments/abyss/gate.glb'), 'environments/abyss/gate.glb');
  assert.equal(sanitizeAssetKey('../etc/passwd'), null);
  assert.equal(sanitizeAssetKey('animations/../../secret.txt'), null);
  assert.equal(sanitizeAssetKey('/animations/hero.glb'), null);
  assert.equal(sanitizeAssetKey('animations\\hero.glb'), null);
  assert.equal(sanitizeAssetKey('animations/hero\0.glb'), null);
  assert.equal(sanitizeAssetKey('unknown_prefix/hero.glb'), null);
  assert.equal(sanitizeAssetKey(`shared/${'a'.repeat(260)}.bin`), null);
});

test('B2StorageService handles unconfigured mode, presigned URLs, Range reads, 404s, and SHA-256 uploads', async () => {
  const unconfigured = new B2StorageService({ config: null });
  assert.equal(unconfigured.isConfigured(), false);
  assert.deepEqual(unconfigured.getStatus(), {
    configured: false,
    endpointRegion: null,
    presignTtlSec: 300,
  });
  await assert.rejects(
    () => unconfigured.createPresignedDownload('animations/test.glb'),
    (err: unknown) => err instanceof B2StorageError && err.code === 'not_configured' && err.httpStatus === 503
  );

  const objects = new Map<string, { body: Buffer; contentType: string; etag?: string }>();
  const { adapter, calls } = createFakeAdapter(objects);
  const service = new B2StorageService({
    adapter,
    config: {
      keyId: 'k',
      applicationKey: 's',
      bucketName: 'b',
      endpoint: 'https://s3.us-east-005.backblazeb2.com',
      region: 'us-east-005',
    },
  });

  assert.equal(service.isConfigured(), true);
  const sample = Buffer.from('0123456789ABCDEF');
  const uploaded = await service.uploadBufferWithVerification('shared/sample.bin', sample);
  assert.equal(uploaded.sizeBytes, 16);
  assert.equal(uploaded.sha256, sha256Hex(sample));

  // Clamps TTL to 60..900
  const signed = await service.createPresignedDownload('shared/sample.bin', 15);
  assert.equal(signed.expiresInSec, 60);
  assert.ok(signed.url.includes('X-Amz-Expires=60'));

  // Rejects bad key
  await assert.rejects(
    () => service.createPresignedDownload('bad/../key.bin'),
    (err: unknown) => err instanceof B2StorageError && err.code === 'invalid_key' && err.httpStatus === 400
  );

  // Range read passes through cleanly
  const rangeObj = await service.getObjectStream('shared/sample.bin', 'bytes=4-9');
  assert.equal(rangeObj.statusCode, 206);
  assert.equal(rangeObj.contentRange, 'bytes 4-9/16');
  const chunks: Buffer[] = [];
  for await (const c of rangeObj.body as Readable) chunks.push(Buffer.from(c));
  assert.equal(Buffer.concat(chunks).toString('utf8'), '456789');

  // Invalid Range header is safely ignored
  const fullObj = await service.getObjectStream('shared/sample.bin', 'malformed-range');
  assert.equal(fullObj.statusCode, 200);
  assert.equal(calls.at(-1)?.detail, undefined);

  // Missing object throws 404
  await assert.rejects(
    () => service.headObject('shared/does-not-exist.bin'),
    (err: unknown) => err instanceof B2StorageError && err.code === 'not_found' && err.httpStatus === 404
  );
});

test('Express asset routes enforce Firebase auth, never leak secrets, handle unconfigured fallback, and stream Range bytes', async () => {
  const projectId = 'abyssal-assets-test';
  const keys = generateRsaPair();
  const nowSec = () => Math.floor(Date.now() / 1000);
  const token = signTestJwt(keys.privateKey, projectId, nowSec());
  const authVerifier = new FirebaseIdTokenVerifier({
    projectId,
    nowSec,
    fetchCerts: async () => ({ 'b2-kid': keys.publicKey }),
  });

  // 1. Unconfigured B2 server
  const unconfApp = express();
  unconfApp.use(express.json());
  attachAssetRoutes(unconfApp, {
    authVerifier,
    storage: new B2StorageService({ config: null }),
  });
  const unconfSrv = http.createServer(unconfApp);
  await new Promise<void>((r) => unconfSrv.listen(0, '127.0.0.1', r));
  const unconfBase = `http://127.0.0.1:${(unconfSrv.address() as AddressInfo).port}`;

  try {
    const statusRes = await fetch(`${unconfBase}/api/assets/status`);
    assert.equal(statusRes.status, 200);
    const statusText = await statusRes.text();
    const statusJson = JSON.parse(statusText);
    assert.equal(statusJson.configured, false);
    assert.equal(statusText.includes('B2_APPLICATION_KEY'), false);
    assert.equal(statusText.includes('bucketName'), false);

    const manifestRes = await fetch(`${unconfBase}/api/assets/manifest`);
    assert.equal(manifestRes.status, 200);
    const manifestJson = await manifestRes.json();
    assert.equal(manifestJson.storagePrefixes.length, B2_STORAGE_PREFIXES.length);
    assert.equal(manifestJson.assets[0].id, 'anim_climbing_demo_glb');

    // Unauthenticated sign rejected
    const noAuthRes = await fetch(`${unconfBase}/api/assets/sign`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ assetId: 'anim_climbing_demo_glb' }),
    });
    assert.equal(noAuthRes.status, 401);

    // Unknown asset rejected even when authenticated
    const unknownRes = await fetch(`${unconfBase}/api/assets/sign`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ assetId: 'not_in_manifest' }),
    });
    assert.equal(unknownRes.status, 404);

    // Valid asset returns 503 with localFallbackUrl when B2 is unconfigured
    const unconfSignRes = await fetch(`${unconfBase}/api/assets/sign`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ assetId: 'anim_climbing_demo_glb' }),
    });
    assert.equal(unconfSignRes.status, 503);
    const unconfSignJson = await unconfSignRes.json();
    assert.equal(unconfSignJson.error, 'b2_not_configured');
    assert.equal(unconfSignJson.localFallbackUrl, '/assets/dev/Original_Climbing_Animation_Demo.glb');
  } finally {
    await new Promise<void>((r) => unconfSrv.close(() => r()));
  }

  // 2. Configured B2 server (with fake adapter)
  const glbBytes = fs.readFileSync(
    path.resolve(process.cwd(), 'public/assets/dev/Original_Climbing_Animation_Demo.glb')
  );
  const objects = new Map<string, { body: Buffer; contentType: string }>([
    ['animations/Original_Climbing_Animation_Demo.glb', { body: glbBytes, contentType: 'model/gltf-binary' }],
  ]);
  const { adapter } = createFakeAdapter(objects);
  const confApp = express();
  confApp.use(express.json());
  attachAssetRoutes(confApp, {
    authVerifier,
    storage: new B2StorageService({
      adapter,
      config: {
        keyId: 'secret-key-id-never-exposed',
        applicationKey: 'secret-app-key-never-exposed',
        bucketName: 'private-bucket-name-never-exposed',
        endpoint: 'https://s3.us-east-005.backblazeb2.com',
        region: 'us-east-005',
      },
    }),
  });
  const confSrv = http.createServer(confApp);
  await new Promise<void>((r) => confSrv.listen(0, '127.0.0.1', r));
  const confBase = `http://127.0.0.1:${(confSrv.address() as AddressInfo).port}`;

  try {
    const signRes = await fetch(`${confBase}/api/assets/sign`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ assetId: 'anim_climbing_demo_glb', ttlSec: 180 }),
    });
    assert.equal(signRes.status, 200);
    const signText = await signRes.text();
    assert.equal(signText.includes('secret-key-id-never-exposed'), false);
    assert.equal(signText.includes('secret-app-key-never-exposed'), false);
    const signJson = JSON.parse(signText);
    assert.equal(signJson.expiresInSec, 180);
    assert.equal(signJson.proxyUrl, '/api/assets/proxy/anim_climbing_demo_glb');
    assert.equal(signJson.sha256, sha256Hex(glbBytes));

    // Proxy rejects unauthenticated request
    const unauthProxy = await fetch(`${confBase}/api/assets/proxy/anim_climbing_demo_glb`);
    assert.equal(unauthProxy.status, 401);

    // Proxy serves HTTP 206 Partial Content for Range header with security headers
    const rangeRes = await fetch(`${confBase}/api/assets/proxy/anim_climbing_demo_glb`, {
      headers: { Authorization: `Bearer ${token}`, Range: 'bytes=0-15' },
    });
    assert.equal(rangeRes.status, 206);
    assert.equal(rangeRes.headers.get('accept-ranges'), 'bytes');
    assert.equal(rangeRes.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(rangeRes.headers.get('content-range'), `bytes 0-15/${glbBytes.length}`);
    const partialBuf = Buffer.from(await rangeRes.arrayBuffer());
    assert.deepEqual(partialBuf, glbBytes.subarray(0, 16));
  } finally {
    await new Promise<void>((r) => confSrv.close(() => r()));
  }
});

test('AssetDeliveryService pure helpers and runtime deduplication, concurrency cap, URL expiry re-sign, retries, SHA-256 check, fallback, and eviction', async () => {
  // Pure helpers
  assert.equal(isRetryableHttpStatus(408), true);
  assert.equal(isRetryableHttpStatus(429), true);
  assert.equal(isRetryableHttpStatus(503), true);
  assert.equal(isRetryableHttpStatus(403), false);
  assert.equal(isRetryableHttpStatus(404), false);
  assert.equal(computeBackoffDelayMs(0, 200), 200);
  assert.equal(computeBackoffDelayMs(2, 200), 800);
  assert.equal(computeBackoffDelayMs(20, 200), 4000);

  const evicted = selectEvictionTargets(
    [
      { assetId: 'old', sizeBytes: 400, lastUsedAt: 10 },
      { assetId: 'pinned', sizeBytes: 400, lastUsedAt: 5 },
      { assetId: 'mid', sizeBytes: 400, lastUsedAt: 20 },
      { assetId: 'new', sizeBytes: 400, lastUsedAt: 30 },
    ],
    1000,
    new Set(['pinned'])
  );
  assert.deepEqual(evicted, ['old', 'mid']);

  const payload = Buffer.from('abyssal-asset-payload-data');
  const payloadHash = sha256Hex(payload);
  const badBytes = Buffer.from('corrupted-payload-bytes');

  const manifest: AssetManifestEntry[] = [
    {
      id: 'b2_hero',
      filename: 'hero.glb',
      category: 'characters',
      region: 'shared',
      b2Key: 'characters/hero.glb',
      sourcePath: 'characters/hero.glb',
      localFallbackUrl: '/fallback/hero.glb',
      contentType: 'model/gltf-binary',
      sizeBytes: payload.length,
      sha256: payloadHash,
      storage: 'b2',
      preloadOnBoot: true,
      description: 'Test B2 hero',
    },
    {
      id: 'b2_corrupt',
      filename: 'corrupt.glb',
      category: 'weapons',
      region: 'abyss',
      b2Key: 'weapons/corrupt.glb',
      sourcePath: 'weapons/corrupt.glb',
      contentType: 'model/gltf-binary',
      sizeBytes: payload.length,
      sha256: payloadHash,
      storage: 'b2',
      preloadOnBoot: false,
      description: 'Integrity mismatch test',
    },
    {
      id: 'b2_fallback',
      filename: 'fallback.glb',
      category: 'audio',
      region: 'nethrax',
      b2Key: 'audio/fallback.glb',
      sourcePath: 'audio/fallback.glb',
      localFallbackUrl: '/fallback/audio.glb',
      contentType: 'application/octet-stream',
      sizeBytes: payload.length,
      sha256: payloadHash,
      storage: 'b2',
      preloadOnBoot: false,
      description: 'Fallback test',
    },
  ];

  // 1. In-flight deduplication + expired 403 presigned URL re-sign once + transient 503 retry
  let signCount = 0;
  let dlCount = 0;
  const delivery = new AssetDeliveryService({
    manifest,
    useBrowserCache: false,
    baseBackoffMs: 0,
    maxRetries: 2,
    getIdToken: async () => 'fake-id-token',
    fetchFn: async (input) => {
      const url = String(input);
      if (url.endsWith('/api/assets/sign')) {
        signCount += 1;
        return new Response(
          JSON.stringify({
            assetId: 'b2_hero',
            key: 'characters/hero.glb',
            url: `https://b2.test/signed-v${signCount}`,
            proxyUrl: '/api/assets/proxy/b2_hero',
            contentType: 'model/gltf-binary',
            sizeBytes: payload.length,
            sha256: payloadHash,
            expiresInSec: 300,
            expiresAt: Date.now() + 300_000,
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      if (url === 'https://b2.test/signed-v1') {
        dlCount += 1;
        // First URL expired
        return new Response('expired', { status: 403 });
      }
      if (url === 'https://b2.test/signed-v2') {
        dlCount += 1;
        // First attempt transient 503, second attempt succeeds
        if (dlCount === 2) return new Response('busy', { status: 503 });
        return new Response(payload, { status: 200, headers: { 'Content-Type': 'model/gltf-binary' } });
      }
      return new Response('not found', { status: 404 });
    },
  });

  const [r1, r2] = await Promise.all([delivery.loadAsset('b2_hero'), delivery.loadAsset('b2_hero')]);
  assert.equal(r1, r2);
  assert.equal(r1.source, 'b2');
  assert.equal(signCount, 2); // initial + single re-sign on 403
  assert.equal(dlCount, 3); // 403 on v1, 503 on v2, 200 on v2 retry

  // Memory release frees bytes
  assert.equal(delivery.releaseUnusedAssets(new Set()), payload.length);
  assert.equal(delivery.getStats().cachedCount, 0);

  // 2. SHA-256 mismatch rejects corrupted download
  const corruptDelivery = new AssetDeliveryService({
    manifest,
    useBrowserCache: false,
    baseBackoffMs: 0,
    getIdToken: async () => 'fake-id-token',
    fetchFn: async (input) => {
      const url = String(input);
      if (url.endsWith('/api/assets/sign')) {
        return new Response(
          JSON.stringify({
            assetId: 'b2_corrupt',
            key: 'weapons/corrupt.glb',
            url: 'https://b2.test/corrupt',
            contentType: 'model/gltf-binary',
            sizeBytes: badBytes.length,
            sha256: payloadHash,
            expiresInSec: 300,
            expiresAt: Date.now() + 300_000,
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      return new Response(badBytes, { status: 200 });
    },
  });
  await assert.rejects(() => corruptDelivery.loadAsset('b2_corrupt'), /SHA-256 mismatch/);

  // 3. Sign endpoint returning 503 falls back cleanly to localFallbackUrl
  const fallbackDelivery = new AssetDeliveryService({
    manifest,
    useBrowserCache: false,
    baseBackoffMs: 0,
    getIdToken: async () => 'fake-id-token',
    fetchFn: async (input) => {
      const url = String(input);
      if (url.endsWith('/api/assets/sign')) {
        return new Response(JSON.stringify({ error: 'b2_not_configured' }), { status: 503 });
      }
      if (url === '/fallback/audio.glb') {
        return new Response(payload, { status: 200 });
      }
      return new Response('missing', { status: 404 });
    },
  });
  const fb = await fallbackDelivery.loadAsset('b2_fallback');
  assert.equal(fb.source, 'local');
  assert.equal(fb.sizeBytes, payload.length);

  // 4. Concurrency limit is strictly enforced (maxConcurrent = 2)
  let inFlightNow = 0;
  let peakInFlight = 0;
  const concManifest: AssetManifestEntry[] = Array.from({ length: 5 }, (_, i) => ({
    id: `c_${i}`,
    filename: `c_${i}.glb`,
    category: 'shared',
    region: 'shared',
    b2Key: `shared/c_${i}.glb`,
    sourcePath: `shared/c_${i}.glb`,
    localFallbackUrl: `/local/c_${i}.glb`,
    contentType: 'model/gltf-binary',
    sizeBytes: payload.length,
    sha256: payloadHash,
    storage: 'local',
    preloadOnBoot: false,
    description: 'Concurrency test',
  }));
  const concDelivery = new AssetDeliveryService({
    manifest: concManifest,
    useBrowserCache: false,
    maxConcurrent: 2,
    baseBackoffMs: 0,
    fetchFn: async () => {
      inFlightNow += 1;
      peakInFlight = Math.max(peakInFlight, inFlightNow);
      await new Promise((r) => setTimeout(r, 15));
      inFlightNow -= 1;
      return new Response(payload, { status: 200 });
    },
  });
  await Promise.all(concManifest.map((m) => concDelivery.loadAsset(m.id)));
  assert.ok(peakInFlight <= 2, `Expected peak concurrency <= 2, got ${peakInFlight}`);
});
