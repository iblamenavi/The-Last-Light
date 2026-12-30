/**
 * Reusable Smart Roof & Wall Occlusion System for THE LAST LIGHT.
 *
 * Pure mathematical visibility logic decoupled from Three.js so it can be
 * unit-tested via `node:test` and reused across Vareth and all future regions.
 */

export interface RoofZoneDescriptor {
  id: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  floorY: number;
  wallHeight: number;
  roofTopY: number;
  isUnderground?: boolean;
  doorSide?: 'north' | 'south' | 'east' | 'west';
  doorCenter?: number;
  doorWidth?: number;
}

export type OcclusionReason = 'none' | 'inside' | 'doorway' | 'sightline' | 'underground';

export interface RoofOcclusionRuntime {
  id: string;
  opacity: number;
  target: number;
  transparent: boolean;
  visible: boolean;
  reason: OcclusionReason;
}

export function createRoofOcclusionState(
  zones: RoofZoneDescriptor[]
): Map<string, RoofOcclusionRuntime> {
  const map = new Map<string, RoofOcclusionRuntime>();
  for (const z of zones) {
    map.set(z.id, {
      id: z.id,
      opacity: 1,
      target: 1,
      transparent: false,
      visible: true,
      reason: 'none',
    });
  }
  return map;
}

/**
 * Exact slab-method 3D segment-vs-AABB intersection check.
 * Tests whether segment P(t) = (ox,oy,oz) + t*(dx,dy,dz) for t in [0, 1] hits box.
 */
export function segmentIntersectsAABB(
  x0: number,
  y0: number,
  z0: number,
  x1: number,
  y1: number,
  z1: number,
  minX: number,
  minY: number,
  minZ: number,
  maxX: number,
  maxY: number,
  maxZ: number
): boolean {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const dz = z1 - z0;

  let tMin = 0;
  let tMax = 1;

  // X slab
  if (Math.abs(dx) < 1e-6) {
    if (x0 < minX || x0 > maxX) return false;
  } else {
    const inv = 1 / dx;
    let t1 = (minX - x0) * inv;
    let t2 = (maxX - x0) * inv;
    if (t1 > t2) {
      const tmp = t1;
      t1 = t2;
      t2 = tmp;
    }
    tMin = Math.max(tMin, t1);
    tMax = Math.min(tMax, t2);
    if (tMin > tMax) return false;
  }

  // Y slab
  if (Math.abs(dy) < 1e-6) {
    if (y0 < minY || y0 > maxY) return false;
  } else {
    const inv = 1 / dy;
    let t1 = (minY - y0) * inv;
    let t2 = (maxY - y0) * inv;
    if (t1 > t2) {
      const tmp = t1;
      t1 = t2;
      t2 = tmp;
    }
    tMin = Math.max(tMin, t1);
    tMax = Math.min(tMax, t2);
    if (tMin > tMax) return false;
  }

  // Z slab
  if (Math.abs(dz) < 1e-6) {
    if (z0 < minZ || z0 > maxZ) return false;
  } else {
    const inv = 1 / dz;
    let t1 = (minZ - z0) * inv;
    let t2 = (maxZ - z0) * inv;
    if (t1 > t2) {
      const tmp = t1;
      t1 = t2;
      t2 = tmp;
    }
    tMin = Math.max(tMin, t1);
    tMax = Math.min(tMax, t2);
    if (tMin > tMax) return false;
  }

  return tMax >= tMin && tMax >= 0 && tMin <= 1;
}

/**
 * Checks whether player is near a building doorway threshold so the roof
 * begins clearing seamlessly before camera enters the interior walls.
 */
function isAtDoorwayThreshold(
  z: RoofZoneDescriptor,
  px: number,
  pz: number
): boolean {
  if (!z.doorSide || z.doorCenter === undefined || z.doorWidth === undefined) return false;
  const hw = z.doorWidth * 0.5 + 1.2;
  const depth = 3.2;
  switch (z.doorSide) {
    case 'south':
      return Math.abs(px - z.doorCenter) <= hw && pz >= z.maxZ - 2.0 && pz <= z.maxZ + depth;
    case 'north':
      return Math.abs(px - z.doorCenter) <= hw && pz <= z.minZ + 2.0 && pz >= z.minZ - depth;
    case 'east':
      return Math.abs(pz - z.doorCenter) <= hw && px >= z.maxX - 2.0 && px <= z.maxX + depth;
    case 'west':
      return Math.abs(pz - z.doorCenter) <= hw && px <= z.minX + 2.0 && px >= z.minX - depth;
  }
}

/**
 * Evaluates target opacity for every roof module independently.
 * Only roofs that directly enclose the player OR obstruct the exact camera->player
 * ray fade away; surrounding roofs remain 100% solid and opaque.
 */
export function updateRoofTargets(
  zones: RoofZoneDescriptor[],
  state: Map<string, RoofOcclusionRuntime>,
  playerX: number,
  playerY: number,
  playerZ: number,
  camX: number,
  camY: number,
  camZ: number
): void {
  const targetY = playerY + 1.35; // Player chest/head sightline anchor

  for (let i = 0; i < zones.length; i++) {
    const z = zones[i];
    const rt = state.get(z.id);
    if (!rt) continue;

    // Underground chambers stay sealed from above-ground view; fade smoothly only when descending
    if (z.isUnderground) {
      const belowGround = playerY <= z.floorY + 2.8;
      const inFootprint =
        playerX >= z.minX - 6 &&
        playerX <= z.maxX + 6 &&
        playerZ >= z.minZ - 6 &&
        playerZ <= z.maxZ + 6;
      if (belowGround && inFootprint) {
        rt.target = 0;
        rt.reason = 'underground';
      } else {
        rt.target = 1;
        rt.reason = 'none';
      }
      continue;
    }

    // 1. Inside building footprint (only at ground/interior elevation, never when flying on top of roofs!)
    const verticalMatch = playerY >= z.floorY - 1.2 && playerY <= z.floorY + z.wallHeight + 0.5;
    const insideXZ =
      playerX >= z.minX - 0.3 &&
      playerX <= z.maxX + 0.3 &&
      playerZ >= z.minZ - 0.3 &&
      playerZ <= z.maxZ + 0.3;

    if (verticalMatch && insideXZ) {
      rt.target = 0;
      rt.reason = 'inside';
      continue;
    }

    // 2. Approaching doorway threshold (prevents abrupt doorway ceiling snap)
    if (verticalMatch && isAtDoorwayThreshold(z, playerX, playerZ)) {
      rt.target = 0.0;
      rt.reason = 'doorway';
      continue;
    }

    // 3. Camera-to-player sightline obstruction check against roof volume
    // Expand slightly so eave overhangs obstructing the character silhouette also clear cleanly
    const hit = segmentIntersectsAABB(
      camX,
      camY,
      camZ,
      playerX,
      targetY,
      playerZ,
      z.minX - 0.9,
      z.floorY + z.wallHeight * 0.55,
      z.minZ - 0.9,
      z.maxX + 0.9,
      z.roofTopY + 0.4,
      z.maxZ + 0.9
    );

    if (hit) {
      rt.target = 0.0;
      rt.reason = 'sightline';
    } else {
      rt.target = 1.0;
      rt.reason = 'none';
    }
  }
}

/**
 * Advances smooth exponential opacity transitions and maintains Android-friendly
 * opaque/visible flags (0 overdraw when completely hidden or completely solid!).
 */
export function stepRoofOpacity(rt: RoofOcclusionRuntime, dt: number): boolean {
  const clampedDt = Math.min(0.05, Math.max(0.001, dt));
  // Fade out slightly faster than fade back in so sightlines clear effortlessly without popping
  const speed = rt.target < rt.opacity ? 12.5 : 6.4;
  const k = 1 - Math.exp(-speed * clampedDt);
  const prevOp = rt.opacity;
  const prevVis = rt.visible;
  const prevTrans = rt.transparent;

  rt.opacity = prevOp + (rt.target - prevOp) * k;

  if (rt.opacity <= 0.02 && rt.target === 0) {
    rt.opacity = 0;
    rt.visible = false;
    rt.transparent = true;
  } else if (rt.opacity >= 0.985 && rt.target === 1) {
    rt.opacity = 1;
    rt.visible = true;
    rt.transparent = false;
  } else {
    rt.visible = true;
    rt.transparent = true;
  }

  return (
    Math.abs(rt.opacity - prevOp) > 0.002 ||
    rt.visible !== prevVis ||
    rt.transparent !== prevTrans
  );
}
