import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { Readable } from 'node:stream';
import {
  ASSET_MANIFEST,
  EXCLUDED_REFERENCE_ARCHIVE,
} from '../src/game/assetManifest.ts';
import {
  B2StorageService,
  loadB2ConfigFromEnv,
  sanitizeAssetKey,
} from '../server/b2Storage.ts';

interface MigrationCandidate {
  id: string;
  sourcePath: string;
  b2Key: string;
  sizeBytes: number;
  sha256: string;
}

async function readReadableToBuffer(stream: Readable | Uint8Array): Promise<Buffer> {
  if (stream instanceof Uint8Array) return Buffer.from(stream);
  const chunks: Buffer[] = [];
  for await (const chunk of stream) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }
  return Buffer.concat(chunks);
}

function collectCandidates(includeArchive: boolean): MigrationCandidate[] {
  const candidates: MigrationCandidate[] = [];

  for (const entry of ASSET_MANIFEST) {
    const abs = path.resolve(process.cwd(), entry.sourcePath);
    if (!fs.existsSync(abs)) {
      throw new Error(`Missing source asset: ${entry.sourcePath}`);
    }
    const buf = fs.readFileSync(abs);
    const sha256 = crypto.createHash('sha256').update(buf).digest('hex');
    candidates.push({
      id: entry.id,
      sourcePath: entry.sourcePath,
      b2Key: entry.b2Key,
      sizeBytes: buf.length,
      sha256,
    });
  }

  if (includeArchive) {
    const archiveDir = path.resolve(process.cwd(), EXCLUDED_REFERENCE_ARCHIVE.sourceDir);
    if (fs.existsSync(archiveDir)) {
      const files = fs.readdirSync(archiveDir).sort();
      for (const file of files) {
        const abs = path.join(archiveDir, file);
        const stat = fs.statSync(abs);
        if (!stat.isFile()) continue;
        const safeName = file.replace(/[^A-Za-z0-9._-]/g, '_');
        const key = sanitizeAssetKey(`${EXCLUDED_REFERENCE_ARCHIVE.targetB2Prefix}${safeName}`);
        if (!key) continue;
        const buf = fs.readFileSync(abs);
        candidates.push({
          id: `archive_${safeName}`,
          sourcePath: path.join(EXCLUDED_REFERENCE_ARCHIVE.sourceDir, file),
          b2Key: key,
          sizeBytes: buf.length,
          sha256: crypto.createHash('sha256').update(buf).digest('hex'),
        });
      }
    }
  }

  return candidates;
}

async function main() {
  const args = new Set(process.argv.slice(2));
  const doUpload = args.has('--upload');
  const doVerify = args.has('--verify') || doUpload;
  const includeArchive = args.has('--include-aistudio-archive');
  const mode = doUpload ? 'UPLOAD+VERIFY' : args.has('--verify') ? 'VERIFY' : 'DRY-RUN';

  const candidates = collectCandidates(includeArchive);
  const totalBytes = candidates.reduce((s, c) => s + c.sizeBytes, 0);

  console.log(`[b2-migrate] Mode: ${mode} | Assets: ${candidates.length} | Total: ${(totalBytes / 1048576).toFixed(2)} MiB`);
  console.log('[b2-migrate] Original source files are NEVER deleted.');

  if (mode === 'DRY-RUN') {
    for (const c of candidates) {
      console.log(`  PLAN ${c.sourcePath} -> s3://<bucket>/${c.b2Key} (${c.sizeBytes} B, sha256=${c.sha256.slice(0, 12)}…)`);
    }
    return;
  }

  const config = loadB2ConfigFromEnv();
  if (!config) {
    console.error(
      '[b2-migrate] ERROR: Missing required server-side env vars: B2_KEY_ID, B2_APPLICATION_KEY, B2_BUCKET_NAME, B2_ENDPOINT.'
    );
    process.exit(1);
  }

  const storage = new B2StorageService({ config });
  let verifiedCount = 0;

  for (const c of candidates) {
    if (doUpload) {
      const buf = fs.readFileSync(path.resolve(process.cwd(), c.sourcePath));
      const up = await storage.uploadBufferWithVerification(c.b2Key, buf);
      console.log(`  UPLOADED ${c.b2Key} (${up.sizeBytes} B, sha256=${up.sha256.slice(0, 12)}…)`);
    }
    if (doVerify) {
      const head = await storage.headObject(c.b2Key);
      const obj = await storage.getObjectStream(c.b2Key);
      const downloaded = await readReadableToBuffer(obj.body);
      const actualHash = crypto.createHash('sha256').update(downloaded).digest('hex');
      if (downloaded.length !== c.sizeBytes || actualHash !== c.sha256) {
        throw new Error(
          `Integrity mismatch for ${c.b2Key}: expected ${c.sizeBytes}B/${c.sha256}, got ${downloaded.length}B/${actualHash} (head=${head.contentLength}B)`
        );
      }
      verifiedCount += 1;
      console.log(`  VERIFIED ${c.b2Key} (${downloaded.length} B, sha256 match)`);
    }
  }

  console.log(`[b2-migrate] Success: ${verifiedCount}/${candidates.length} assets verified.`);
}

main().catch((err) => {
  console.error('[b2-migrate] FAILED:', err instanceof Error ? err.message : String(err));
  process.exit(1);
});
