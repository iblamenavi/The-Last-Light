/**
 * Centralized Asset Registry & Backblaze B2 Storage Taxonomy for THE ABYSSAL SOUL.
 * Pure TypeScript (zero Node or browser-only dependencies).
 *
 * Only real, verified project assets are listed here — never fictional placeholders.
 */

export const B2_STORAGE_PREFIXES = [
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
] as const;

export type B2StoragePrefix = (typeof B2_STORAGE_PREFIXES)[number];

export type AssetCategory =
  | 'characters'
  | 'weapons'
  | 'animations'
  | 'effects'
  | 'audio'
  | 'cinematics'
  | 'environment'
  | 'shared';

export type AssetRegion =
  | 'shared'
  | 'aurelion'
  | 'nethrax'
  | 'abyss';

export type AssetStorageBackend = 'b2' | 'local';

export interface AssetManifestEntry {
  readonly id: string;
  readonly filename: string;
  readonly category: AssetCategory;
  readonly region: AssetRegion;
  /** Target object key inside the private Backblaze B2 bucket. */
  readonly b2Key: string;
  /** Original local repository path (never deleted during migration). */
  readonly sourcePath: string;
  /** Runtime local fallback path if external storage is unconfigured or offline. */
  readonly localFallbackUrl?: string;
  readonly contentType: string;
  readonly sizeBytes: number;
  readonly sha256: string;
  /** 'local' until uploaded and integrity-verified against live B2; 'b2' once migrated. */
  readonly storage: AssetStorageBackend;
  readonly preloadOnBoot: boolean;
  readonly description: string;
}

export interface ExcludedReferenceArchiveSummary {
  readonly sourceDir: string;
  readonly targetB2Prefix: 'shared/reference-archive/';
  readonly fileCount: number;
  readonly totalBytes: number;
  readonly reason: string;
}

/**
 * Unreferenced user-uploaded concept art / inspection screenshots in public/assets/aistudio/.
 * Excluded from production dist/ to eliminate 83.51 MiB of dead deployment weight while
 * keeping all 74 original files intact on disk.
 */
export const EXCLUDED_REFERENCE_ARCHIVE: ExcludedReferenceArchiveSummary = {
  sourceDir: 'public/assets/aistudio',
  targetB2Prefix: 'shared/reference-archive/',
  fileCount: 74,
  totalBytes: 87_564_369,
  reason: 'Zero runtime references in src/, index.html, or server/; excluded from dist/ without deleting originals.',
};

export const ASSET_MANIFEST_VERSION = 1 as const;

/**
 * Real game assets registered for centralized delivery and future external B2 growth.
 * Currently, procedural Three.js geometry, shaders, and WebAudio power the world;
 * Original_Climbing_Animation_Demo.glb is the only binary 3D asset present in the repo.
 */
export const ASSET_MANIFEST: readonly AssetManifestEntry[] = [
  {
    id: 'anim_climbing_demo_glb',
    filename: 'Original_Climbing_Animation_Demo.glb',
    category: 'animations',
    region: 'shared',
    b2Key: 'animations/Original_Climbing_Animation_Demo.glb',
    sourcePath: 'public/assets/dev/Original_Climbing_Animation_Demo.glb',
    localFallbackUrl: '/assets/dev/Original_Climbing_Animation_Demo.glb',
    contentType: 'model/gltf-binary',
    sizeBytes: 8120,
    sha256: '5b121ac17f3611350ebcc678ebd29b60865869c2cd6801534656344d886b93af',
    storage: 'b2',
    preloadOnBoot: false,
    description: 'Dev-only climbing animation import verification GLB mannequin.',
  },
];

export const ASSET_MANIFEST_BY_ID: ReadonlyMap<string, AssetManifestEntry> = new Map(
  ASSET_MANIFEST.map((entry) => [entry.id, entry])
);

export function getAssetEntry(assetId: string): AssetManifestEntry | null {
  return ASSET_MANIFEST_BY_ID.get(assetId) ?? null;
}

export function getAssetsForRegion(region: AssetRegion): AssetManifestEntry[] {
  return ASSET_MANIFEST.filter((a) => a.region === region || (region !== 'shared' && a.region === 'shared'));
}

export function getAssetsByCategory(category: AssetCategory): AssetManifestEntry[] {
  return ASSET_MANIFEST.filter((a) => a.category === category);
}

export function computeAssetKey(
  category: AssetCategory,
  filename: string,
  region?: AssetRegion
): string {
  const safeName = filename.replace(/[^A-Za-z0-9._-]/g, '_');
  if (category === 'environment') {
    const r = region && region !== 'shared' ? region : 'aurelion';
    return `environments/${r}/${safeName}`;
  }
  return `${category}/${safeName}`;
}

export function estimateExternalStorageBytes(
  entries: readonly AssetManifestEntry[] = ASSET_MANIFEST,
  onlyB2 = false
): number {
  let sum = 0;
  for (const e of entries) {
    if (!onlyB2 || e.storage === 'b2') sum += e.sizeBytes;
  }
  return sum;
}
