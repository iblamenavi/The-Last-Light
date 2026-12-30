/**
 * Pure-TypeScript Region Visibility, Lighting Budget & Multi-Player Focus Helpers
 *
 * All distance-based queries accept an array of active human player positions
 * (up to 3 players in cooperative play) so no active player ever loses visuals,
 * lighting, or active simulation updates.
 */

export interface WorldPoint {
  x: number;
  y: number;
  z: number;
}

export type RegionKey = 'coastal' | 'village' | 'shadowForest' | 'sf5' | 'cursedSwamp';

export interface RegionVisibility {
  coastal: boolean;
  village: boolean;
  shadowForest: boolean;
  sf5: boolean;
  cursedSwamp: boolean;
}

export interface RegionXBand {
  readonly key: RegionKey;
  readonly minX: number;
  readonly maxX: number;
  /** Extra seam margin kept visible around borders for seamless transitions */
  readonly overlap: number;
}

/**
 * Authoritative world X-bands matching the actual stitched Aurelion layout.
 * Overlap margins guarantee adjoining districts remain visible across every gate/seam.
 */
export const REGION_X_BANDS: readonly RegionXBand[] = [
  { key: 'coastal', minX: -240, maxX: 112, overlap: 165 },
  { key: 'village', minX: 90, maxX: 365, overlap: 165 },
  { key: 'shadowForest', minX: 335, maxX: 1228, overlap: 165 },
  { key: 'sf5', minX: 1200, maxX: 2112, overlap: 165 },
  { key: 'cursedSwamp', minX: 2096, maxX: 3360, overlap: 165 },
] as const;

export interface WorldLightDescriptor {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly color: number;
  readonly intensity: number;
  readonly distance: number;
  readonly decay: number;
  readonly phase: number;
  readonly pulseSpeed: number;
  readonly pulseAmp: number;
  readonly region: RegionKey;
  /** Optional priority bonus (e.g., showcase landmark lights inside enclosed caverns) */
  readonly priorityBias?: number;
  /** Optional max distance from nearest active player before light shuts off */
  readonly maxActiveDist?: number;
}

/**
 * Minimum squared 3D distance from point (x, y, z) to ANY active player.
 * When no active players are supplied, returns Infinity.
 */
export function computeMinPlayerDistSq(
  x: number,
  y: number,
  z: number,
  activePlayers: readonly WorldPoint[]
): number {
  let best = Infinity;
  for (let i = 0; i < activePlayers.length; i++) {
    const p = activePlayers[i];
    const dx = x - p.x;
    const dy = y - p.y;
    const dz = z - p.z;
    const d2 = dx * dx + dy * dy + dz * dz;
    if (d2 < best) best = d2;
  }
  return best;
}

/**
 * Minimum squared XZ distance from point (x, z) to ANY active player.
 */
export function computeMinPlayerDistXZSq(
  x: number,
  z: number,
  activePlayers: readonly WorldPoint[]
): number {
  let best = Infinity;
  for (let i = 0; i < activePlayers.length; i++) {
    const p = activePlayers[i];
    const dx = x - p.x;
    const dz = z - p.z;
    const d2 = dx * dx + dz * dz;
    if (d2 < best) best = d2;
  }
  return best;
}

/**
 * Computes which region scene groups should stay visible and updating.
 * - Considers ALL active players (up to 3 human co-op players simultaneously).
 * - In 'overview' mode, expands margins around the overview camera target so
 *   full-vista inspection never clips neighboring districts.
 */
export function computeRegionVisibility(
  activePlayers: readonly WorldPoint[],
  cameraMode: 'gameplay' | 'overview',
  overviewTarget?: WorldPoint | null,
  extraMargin = 0
): RegionVisibility {
  const vis: RegionVisibility = {
    coastal: false,
    village: false,
    shadowForest: false,
    sf5: false,
    cursedSwamp: false,
  };

  if (cameraMode === 'overview' && overviewTarget) {
    const ovMargin = 380 + extraMargin;
    for (let i = 0; i < REGION_X_BANDS.length; i++) {
      const band = REGION_X_BANDS[i];
      if (overviewTarget.x >= band.minX - ovMargin && overviewTarget.x <= band.maxX + ovMargin) {
        vis[band.key] = true;
      }
    }
    return vis;
  }

  for (let pIdx = 0; pIdx < activePlayers.length; pIdx++) {
    const px = activePlayers[pIdx].x;
    for (let i = 0; i < REGION_X_BANDS.length; i++) {
      const band = REGION_X_BANDS[i];
      const pad = band.overlap + extraMargin;
      if (px >= band.minX - pad && px <= band.maxX + pad) {
        vis[band.key] = true;
      }
    }
  }

  // Fallback: never hide the entire world if activePlayers is unexpectedly empty
  if (!vis.coastal && !vis.village && !vis.shadowForest && !vis.sf5 && !vis.cursedSwamp) {
    vis.coastal = true;
  }

  return vis;
}

/**
 * Selects an appropriate camera far clip distance based on the active regions:
 * - Enclosed underground Cursed Swamp: 560m (eliminates rendering distant sky/regions).
 * - Dense Shadow Forest / SF-5: 1050m.
 * - Coastal / Village / Overview: full 2200m horizon for ocean & distant silhouettes.
 */
export function getActiveCameraFar(
  activePlayers: readonly WorldPoint[],
  cameraMode: 'gameplay' | 'overview',
  vis: RegionVisibility
): number {
  if (cameraMode === 'overview') return 2200;
  if (activePlayers.length === 0) return 2200;
  if (vis.coastal || vis.village) return 2200;
  if (vis.shadowForest || vis.sf5) return 1050;
  return 560;
}

/**
 * Selects the top `maxLights` closest/highest-priority lights across all visible
 * regions using a reusable scratch buffer to guarantee zero per-frame allocations.
 */
export function selectGlobalLights(
  descriptors: readonly WorldLightDescriptor[],
  vis: RegionVisibility,
  activePlayers: readonly WorldPoint[],
  maxLights: number,
  outIndices: number[],
  scoreScratch: Float64Array
): number {
  const n = descriptors.length;
  for (let i = 0; i < n; i++) {
    const d = descriptors[i];
    if (!vis[d.region]) {
      scoreScratch[i] = Infinity;
      continue;
    }
    const maxD = d.maxActiveDist ?? 160;
    const distSq = computeMinPlayerDistSq(d.x, d.y, d.z, activePlayers);
    if (distSq > maxD * maxD) {
      scoreScratch[i] = Infinity;
      continue;
    }
    const bias = d.priorityBias ?? 0;
    scoreScratch[i] = Math.max(0, Math.sqrt(distSq) - bias);
  }

  // Partial selection sort for top maxLights (O(N * maxLights), zero allocations, no full sort!)
  let chosen = 0;
  for (let slot = 0; slot < maxLights; slot++) {
    let bestIdx = -1;
    let bestScore = Infinity;
    for (let i = 0; i < n; i++) {
      const s = scoreScratch[i];
      if (s < bestScore) {
        bestScore = s;
        bestIdx = i;
      }
    }
    if (bestIdx === -1) break;
    outIndices[chosen++] = bestIdx;
    scoreScratch[bestIdx] = Infinity;
  }
  return chosen;
}
