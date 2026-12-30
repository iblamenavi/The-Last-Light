import type { ParkourAnchor, ParkourAnchorKind } from './parkourTypes';
import type { BoxCollider, CylinderCollider } from './types';

/**
 * Pure-TypeScript Spatial Probes, Contact-Normal Collision & 2D Spatial Grid
 *
 * Designed for high-frequency mobile performance with zero Three.js imports
 * and zero scene-graph mesh raycasting. Reused by physics.ts, camera.ts, and
 * future parkourController.ts (Phase 2.2+).
 */

export interface ContactCollisionResult {
  x: number;
  z: number;
  collided: boolean;
  normalX: number;
  normalZ: number;
  penetration: number;
  colliderId: string | null;
  minY: number;
  maxY: number;
}

export interface RayHitResult {
  hit: boolean;
  t: number; // 0..1 along maxDist segment
  distance: number;
  x: number;
  y: number;
  z: number;
  normalX: number;
  normalY: number;
  normalZ: number;
  colliderId: string | null;
}

export interface ActorProbeReport {
  forwardChestHit: RayHitResult;
  forwardWaistHit: RayHitResult;
  headroomHit: RayHitResult;
  leftWallHit: RayHitResult;
  rightWallHit: RayHitResult;
  ledgeTopY: number | null;
  groundBelowY: number | null;
  nearbyAnchors: ParkourAnchor[];
}

const MISS_RESULT: RayHitResult = {
  hit: false,
  t: 1,
  distance: Infinity,
  x: 0,
  y: 0,
  z: 0,
  normalX: 0,
  normalY: 0,
  normalZ: 0,
  colliderId: null,
};

/**
 * Circle-vs-AABB XZ collision resolution preserving exact contact normal,
 * penetration depth, collider id, and vertical span metadata.
 */
export function resolveCircleVsBoxWithContact(
  x: number,
  z: number,
  y: number,
  radius: number,
  box: BoxCollider,
  actorHeight = 1.65
): ContactCollisionResult {
  if (box.blocksMovement === false || y >= box.maxY - 0.14 || y + actorHeight <= box.minY) {
    return {
      x,
      z,
      collided: false,
      normalX: 0,
      normalZ: 0,
      penetration: 0,
      colliderId: null,
      minY: box.minY,
      maxY: box.maxY,
    };
  }

  const rotY = box.rotY;
  let localX = x;
  let localZ = z;
  let cx = 0;
  let cz = 0;
  let cosR = 1;
  let sinR = 0;

  if (rotY && Math.abs(rotY) > 1e-4) {
    cx = (box.minX + box.maxX) * 0.5;
    cz = (box.minZ + box.maxZ) * 0.5;
    cosR = Math.cos(rotY);
    sinR = Math.sin(rotY);
    const dxW = x - cx;
    const dzW = z - cz;
    // Rotate world point by -rotY into Three.js Y-rotation local frame
    localX = cx + dxW * cosR - dzW * sinR;
    localZ = cz + dxW * sinR + dzW * cosR;
  }

  const closestX = Math.max(box.minX, Math.min(localX, box.maxX));
  const closestZ = Math.max(box.minZ, Math.min(localZ, box.maxZ));

  const dx = localX - closestX;
  const dz = localZ - closestZ;
  const distSq = dx * dx + dz * dz;

  if (distSq >= radius * radius) {
    return {
      x,
      z,
      collided: false,
      normalX: 0,
      normalZ: 0,
      penetration: 0,
      colliderId: null,
      minY: box.minY,
      maxY: box.maxY,
    };
  }

  let lnx = 0;
  let lnz = 0;
  let push = 0;

  if (distSq > 1e-8) {
    const dist = Math.sqrt(distSq);
    lnx = dx / dist;
    lnz = dz / dist;
    push = radius - dist;
  } else {
    // Center is strictly inside the box — push out along shallowest axis
    const left = localX - box.minX;
    const right = box.maxX - localX;
    const back = localZ - box.minZ;
    const front = box.maxZ - localZ;
    const minPen = Math.min(left, right, back, front);
    if (minPen === left) { lnx = -1; push = left + radius; }
    else if (minPen === right) { lnx = 1; push = right + radius; }
    else if (minPen === back) { lnz = -1; push = back + radius; }
    else { lnz = 1; push = front + radius; }
  }

  let wx = localX + lnx * push;
  let wz = localZ + lnz * push;
  let wnx = lnx;
  let wnz = lnz;

  if (rotY && Math.abs(rotY) > 1e-4) {
    // Rotate normal and resolved point back by +rotY to world space
    wnx = lnx * cosR + lnz * sinR;
    wnz = -lnx * sinR + lnz * cosR;
    const rdx = wx - cx;
    const rdz = wz - cz;
    wx = cx + rdx * cosR + rdz * sinR;
    wz = cz - rdx * sinR + rdz * cosR;
  }

  return {
    x: wx,
    z: wz,
    collided: true,
    normalX: wnx,
    normalZ: wnz,
    penetration: push,
    colliderId: box.id,
    minY: box.minY,
    maxY: box.maxY,
  };
}

/** OBB-aware circle-vs-box XZ overlap check (used for vertical ceiling & solid-top landing). */
export function isCircleOverlappingBoxXZ(
  x: number,
  z: number,
  radius: number,
  box: BoxCollider
): boolean {
  let localX = x;
  let localZ = z;
  const rotY = box.rotY;
  if (rotY && Math.abs(rotY) > 1e-4) {
    const cx = (box.minX + box.maxX) * 0.5;
    const cz = (box.minZ + box.maxZ) * 0.5;
    const cosR = Math.cos(rotY);
    const sinR = Math.sin(rotY);
    const dxW = x - cx;
    const dzW = z - cz;
    localX = cx + dxW * cosR - dzW * sinR;
    localZ = cz + dxW * sinR + dzW * cosR;
  }
  const closestX = Math.max(box.minX, Math.min(localX, box.maxX));
  const closestZ = Math.max(box.minZ, Math.min(localZ, box.maxZ));
  const dx = localX - closestX;
  const dz = localZ - closestZ;
  return dx * dx + dz * dz < radius * radius;
}

/**
 * Circle-vs-Cylinder XZ collision resolution preserving outward radial contact normal.
 */
export function resolveCircleVsCylinderWithContact(
  x: number,
  z: number,
  y: number,
  radius: number,
  cyl: CylinderCollider,
  actorHeight = 1.65
): ContactCollisionResult {
  if (y >= cyl.maxY - 0.08 || y + actorHeight <= cyl.minY) {
    return {
      x,
      z,
      collided: false,
      normalX: 0,
      normalZ: 0,
      penetration: 0,
      colliderId: null,
      minY: cyl.minY,
      maxY: cyl.maxY,
    };
  }

  const dx = x - cyl.x;
  const dz = z - cyl.z;
  const minDist = radius + cyl.radius;
  const distSq = dx * dx + dz * dz;

  if (distSq >= minDist * minDist) {
    return {
      x,
      z,
      collided: false,
      normalX: 0,
      normalZ: 0,
      penetration: 0,
      colliderId: null,
      minY: cyl.minY,
      maxY: cyl.maxY,
    };
  }

  if (distSq < 1e-8) {
    return {
      x: cyl.x + minDist,
      z: cyl.z,
      collided: true,
      normalX: 1,
      normalZ: 0,
      penetration: minDist,
      colliderId: cyl.id,
      minY: cyl.minY,
      maxY: cyl.maxY,
    };
  }

  const dist = Math.sqrt(distSq);
  const nx = dx / dist;
  const nz = dz / dist;
  const push = minDist - dist;
  return {
    x: x + nx * push,
    z: z + nz * push,
    collided: true,
    normalX: nx,
    normalZ: nz,
    penetration: push,
    colliderId: cyl.id,
    minY: cyl.minY,
    maxY: cyl.maxY,
  };
}

/**
 * Exact 3D ray segment vs AABB intersection returning hit point and face normal.
 * `dir` must be unit-length or caller scales `maxDist` accordingly.
 */
export function raycastAABB(
  ox: number,
  oy: number,
  oz: number,
  dirX: number,
  dirY: number,
  dirZ: number,
  maxDist: number,
  box: BoxCollider
): RayHitResult {
  const dx = dirX * maxDist;
  const dy = dirY * maxDist;
  const dz = dirZ * maxDist;

  let tmin = 0;
  let tmax = 1;
  let hitNx = 0;
  let hitNy = 0;
  let hitNz = 0;

  // X slab
  if (Math.abs(dx) < 1e-8) {
    if (ox < box.minX || ox > box.maxX) return MISS_RESULT;
  } else {
    const inv = 1 / dx;
    let t1 = (box.minX - ox) * inv;
    let t2 = (box.maxX - ox) * inv;
    let nx = -1;
    if (t1 > t2) {
      const tmp = t1;
      t1 = t2;
      t2 = tmp;
      nx = 1;
    }
    if (t1 > tmin) {
      tmin = t1;
      hitNx = nx;
      hitNy = 0;
      hitNz = 0;
    }
    if (t2 < tmax) tmax = t2;
    if (tmin > tmax) return MISS_RESULT;
  }

  // Y slab
  if (Math.abs(dy) < 1e-8) {
    if (oy < box.minY || oy > box.maxY) return MISS_RESULT;
  } else {
    const inv = 1 / dy;
    let t1 = (box.minY - oy) * inv;
    let t2 = (box.maxY - oy) * inv;
    let ny = -1;
    if (t1 > t2) {
      const tmp = t1;
      t1 = t2;
      t2 = tmp;
      ny = 1;
    }
    if (t1 > tmin) {
      tmin = t1;
      hitNx = 0;
      hitNy = ny;
      hitNz = 0;
    }
    if (t2 < tmax) tmax = t2;
    if (tmin > tmax) return MISS_RESULT;
  }

  // Z slab
  if (Math.abs(dz) < 1e-8) {
    if (oz < box.minZ || oz > box.maxZ) return MISS_RESULT;
  } else {
    const inv = 1 / dz;
    let t1 = (box.minZ - oz) * inv;
    let t2 = (box.maxZ - oz) * inv;
    let nz = -1;
    if (t1 > t2) {
      const tmp = t1;
      t1 = t2;
      t2 = tmp;
      nz = 1;
    }
    if (t1 > tmin) {
      tmin = t1;
      hitNx = 0;
      hitNy = 0;
      hitNz = nz;
    }
    if (t2 < tmax) tmax = t2;
    if (tmin > tmax) return MISS_RESULT;
  }

  if (tmin < 0 || tmin > 1) return MISS_RESULT;

  return {
    hit: true,
    t: tmin,
    distance: tmin * maxDist,
    x: ox + dx * tmin,
    y: oy + dy * tmin,
    z: oz + dz * tmin,
    normalX: hitNx,
    normalY: hitNy,
    normalZ: hitNz,
    colliderId: box.id,
  };
}

/**
 * Exact 3D ray segment vs upright finite cylinder intersection.
 */
export function raycastCylinder(
  ox: number,
  oy: number,
  oz: number,
  dirX: number,
  dirY: number,
  dirZ: number,
  maxDist: number,
  cyl: CylinderCollider
): RayHitResult {
  const dx = dirX * maxDist;
  const dy = dirY * maxDist;
  const dz = dirZ * maxDist;
  const a = dx * dx + dz * dz;
  if (a < 1e-8) {
    // Purely vertical ray: check cap hit
    const fx = ox - cyl.x;
    const fz = oz - cyl.z;
    if (fx * fx + fz * fz > cyl.radius * cyl.radius) return MISS_RESULT;
    if (Math.abs(dy) < 1e-8) return MISS_RESULT;
    const capY = dy < 0 ? cyl.maxY : cyl.minY;
    const t = (capY - oy) / dy;
    if (t < 0 || t > 1) return MISS_RESULT;
    return {
      hit: true,
      t,
      distance: t * maxDist,
      x: ox,
      y: capY,
      z: oz,
      normalX: 0,
      normalY: dy < 0 ? 1 : -1,
      normalZ: 0,
      colliderId: cyl.id,
    };
  }

  const fx = ox - cyl.x;
  const fz = oz - cyl.z;
  const b = 2 * (fx * dx + fz * dz);
  const c = fx * fx + fz * fz - cyl.radius * cyl.radius;
  const disc = b * b - 4 * a * c;
  if (disc < 0) return MISS_RESULT;

  const sqrtD = Math.sqrt(disc);
  const t = (-b - sqrtD) / (2 * a);
  if (t < 0 || t > 1) return MISS_RESULT;

  const hitX = ox + dx * t;
  const hitY = oy + dy * t;
  const hitZ = oz + dz * t;
  if (hitY < cyl.minY || hitY > cyl.maxY) return MISS_RESULT;

  const nx = hitX - cyl.x;
  const nz = hitZ - cyl.z;
  const nLen = Math.hypot(nx, nz) || 1;
  return {
    hit: true,
    t,
    distance: t * maxDist,
    x: hitX,
    y: hitY,
    z: hitZ,
    normalX: nx / nLen,
    normalY: 0,
    normalZ: nz / nLen,
    colliderId: cyl.id,
  };
}

/**
 * Closest raycast hit across active box and cylinder colliders.
 * Zero Three.js allocations.
 */
export function raycastWorldGeometry(
  ox: number,
  oy: number,
  oz: number,
  dirX: number,
  dirY: number,
  dirZ: number,
  maxDist: number,
  boxes: readonly BoxCollider[],
  cylinders: readonly CylinderCollider[]
): RayHitResult {
  let best = MISS_RESULT;
  const len = Math.hypot(dirX, dirY, dirZ) || 1;
  const ux = dirX / len;
  const uy = dirY / len;
  const uz = dirZ / len;

  for (let i = 0; i < boxes.length; i++) {
    const res = raycastAABB(ox, oy, oz, ux, uy, uz, maxDist, boxes[i]);
    if (res.hit && res.t < best.t) {
      best = res;
    }
  }
  for (let i = 0; i < cylinders.length; i++) {
    const res = raycastCylinder(ox, oy, oz, ux, uy, uz, maxDist, cylinders[i]);
    if (res.hit && res.t < best.t) {
      best = res;
    }
  }
  return best;
}

/**
 * Lightweight 2D cell-hash spatial index for O(1) mobile-friendly parkour anchor queries.
 */
export class SpatialGrid2D<T extends { id: string }> {
  private readonly cellSize: number;
  private readonly buckets = new Map<number, T[]>();
  private readonly seenScratch = new Set<string>();

  constructor(cellSize = 14) {
    this.cellSize = Math.max(4, cellSize);
  }

  private key(cx: number, cz: number): number {
    // Packed integer key (supports world coords within +/- 57km at cellSize=14 with zero string allocation)
    return (cx + 4096) * 8192 + (cz + 4096);
  }

  public insertBounds(item: T, minX: number, maxX: number, minZ: number, maxZ: number): void {
    const cMinX = Math.floor(minX / this.cellSize);
    const cMaxX = Math.floor(maxX / this.cellSize);
    const cMinZ = Math.floor(minZ / this.cellSize);
    const cMaxZ = Math.floor(maxZ / this.cellSize);
    for (let cx = cMinX; cx <= cMaxX; cx++) {
      for (let cz = cMinZ; cz <= cMaxZ; cz++) {
        const k = this.key(cx, cz);
        let arr = this.buckets.get(k);
        if (!arr) {
          arr = [];
          this.buckets.set(k, arr);
        }
        arr.push(item);
      }
    }
  }

  public queryRadiusInto(x: number, z: number, radius: number, out: T[]): T[] {
    out.length = 0;
    const seen = this.seenScratch;
    seen.clear();
    const cMinX = Math.floor((x - radius) / this.cellSize);
    const cMaxX = Math.floor((x + radius) / this.cellSize);
    const cMinZ = Math.floor((z - radius) / this.cellSize);
    const cMaxZ = Math.floor((z + radius) / this.cellSize);
    for (let cx = cMinX; cx <= cMaxX; cx++) {
      for (let cz = cMinZ; cz <= cMaxZ; cz++) {
        const arr = this.buckets.get(this.key(cx, cz));
        if (!arr) continue;
        for (let i = 0; i < arr.length; i++) {
          const item = arr[i];
          if (!seen.has(item.id)) {
            seen.add(item.id);
            out.push(item);
          }
        }
      }
    }
    return out;
  }

  public queryRadius(x: number, z: number, radius: number): T[] {
    const out: T[] = [];
    return this.queryRadiusInto(x, z, radius, out);
  }
}

export function buildBoxSpatialIndex(
  boxes: readonly BoxCollider[],
  cellSize = 20
): SpatialGrid2D<BoxCollider> {
  const grid = new SpatialGrid2D<BoxCollider>(cellSize);
  for (let i = 0; i < boxes.length; i++) {
    const b = boxes[i];
    if (b.rotY && Math.abs(b.rotY) > 1e-4) {
      const cx = (b.minX + b.maxX) * 0.5;
      const cz = (b.minZ + b.maxZ) * 0.5;
      const hw = (b.maxX - b.minX) * 0.5;
      const hd = (b.maxZ - b.minZ) * 0.5;
      const c = Math.abs(Math.cos(b.rotY));
      const s = Math.abs(Math.sin(b.rotY));
      const ex = hw * c + hd * s;
      const ez = hw * s + hd * c;
      grid.insertBounds(b, cx - ex, cx + ex, cz - ez, cz + ez);
    } else {
      grid.insertBounds(b, b.minX, b.maxX, b.minZ, b.maxZ);
    }
  }
  return grid;
}

export function buildCylinderSpatialIndex(
  cylinders: readonly CylinderCollider[],
  cellSize = 20
): SpatialGrid2D<CylinderCollider> {
  const grid = new SpatialGrid2D<CylinderCollider>(cellSize);
  for (let i = 0; i < cylinders.length; i++) {
    const c = cylinders[i];
    grid.insertBounds(c, c.x - c.radius, c.x + c.radius, c.z - c.radius, c.z + c.radius);
  }
  return grid;
}

export function buildParkourSpatialIndex(
  anchors: readonly ParkourAnchor[],
  cellSize = 14
): SpatialGrid2D<ParkourAnchor> {
  const grid = new SpatialGrid2D<ParkourAnchor>(cellSize);
  for (let i = 0; i < anchors.length; i++) {
    const a = anchors[i];
    const pad = Math.max(0.75, a.radiusOrWidth * 0.5 + 0.5);
    const minX = Math.min(a.x1, a.x2) - pad;
    const maxX = Math.max(a.x1, a.x2) + pad;
    const minZ = Math.min(a.z1, a.z2) - pad;
    const maxZ = Math.max(a.z1, a.z2) + pad;
    grid.insertBounds(a, minX, maxX, minZ, maxZ);
  }
  return grid;
}

/** Distance in 3D from point P to segment AB. */
export function pointToSegmentDistance3D(
  px: number,
  py: number,
  pz: number,
  ax: number,
  ay: number,
  az: number,
  bx: number,
  by: number,
  bz: number
): { distance: number; t: number; closestX: number; closestY: number; closestZ: number } {
  const abx = bx - ax;
  const aby = by - ay;
  const abz = bz - az;
  const lenSq = abx * abx + aby * aby + abz * abz;
  const t =
    lenSq < 1e-8
      ? 0
      : Math.max(0, Math.min(1, ((px - ax) * abx + (py - ay) * aby + (pz - az) * abz) / lenSq));
  const cx = ax + abx * t;
  const cy = ay + aby * t;
  const cz = az + abz * t;
  return {
    distance: Math.hypot(px - cx, py - cy, pz - cz),
    t,
    closestX: cx,
    closestY: cy,
    closestZ: cz,
  };
}

/** Filters nearby parkour anchors from a pre-built SpatialGrid2D with optional kind mask. */
export function queryNearbyParkourAnchors(
  grid: SpatialGrid2D<ParkourAnchor>,
  x: number,
  y: number,
  z: number,
  radius: number,
  kinds?: readonly ParkourAnchorKind[]
): ParkourAnchor[] {
  const candidates = grid.queryRadius(x, z, radius);
  const out: ParkourAnchor[] = [];
  for (let i = 0; i < candidates.length; i++) {
    const a = candidates[i];
    if (kinds && !kinds.includes(a.kind)) continue;
    const minY = Math.min(a.y1, a.y2) - 1.25;
    const maxY = Math.max(a.y1, a.y2) + a.height + 1.25;
    if (y < minY || y > maxY) continue;
    const seg = pointToSegmentDistance3D(x, y, z, a.x1, a.y1, a.z1, a.x2, a.y2, a.z2);
    if (seg.distance <= radius + a.radiusOrWidth * 0.5) {
      out.push(a);
    }
  }
  return out;
}

/**
 * Casts forward, lateral, overhead, and ledge-top probes around the player actor.
 * Ready for Phase 2.2+ parkour controller transitions without modifying scene meshes.
 */
export function probeActorSurroundings(
  x: number,
  y: number,
  z: number,
  yaw: number,
  boxes: readonly BoxCollider[],
  cylinders: readonly CylinderCollider[],
  groundSampleFn?: (qx: number, currentY: number, qz: number) => number,
  anchorGrid?: SpatialGrid2D<ParkourAnchor>,
  options?: {
    capsuleHeight?: number;
    forwardDist?: number;
    sideDist?: number;
    headroomDist?: number;
    anchorRadius?: number;
  }
): ActorProbeReport {
  const h = options?.capsuleHeight ?? 1.65;
  const fwdDist = options?.forwardDist ?? 1.25;
  const sideDist = options?.sideDist ?? 1.05;
  const headDist = options?.headroomDist ?? 1.1;

  // Player yaw convention in this engine: atan2(wishX, wishZ) => forward = (sin(yaw), cos(yaw))
  const fwdX = Math.sin(yaw);
  const fwdZ = Math.cos(yaw);
  const rightX = Math.cos(yaw);
  const rightZ = -Math.sin(yaw);

  const chestY = y + h * 0.72;
  const waistY = y + h * 0.42;

  const forwardChestHit = raycastWorldGeometry(x, chestY, z, fwdX, 0, fwdZ, fwdDist, boxes, cylinders);
  const forwardWaistHit = raycastWorldGeometry(x, waistY, z, fwdX, 0, fwdZ, fwdDist, boxes, cylinders);
  const headroomHit = raycastWorldGeometry(x, y + h, z, 0, 1, 0, headDist, boxes, cylinders);
  const leftWallHit = raycastWorldGeometry(x, chestY, z, -rightX, 0, -rightZ, sideDist, boxes, cylinders);
  const rightWallHit = raycastWorldGeometry(x, chestY, z, rightX, 0, rightZ, sideDist, boxes, cylinders);

  let ledgeTopY: number | null = null;
  if (forwardChestHit.hit && groundSampleFn) {
    const probeX = forwardChestHit.x + fwdX * 0.35;
    const probeZ = forwardChestHit.z + fwdZ * 0.35;
    const sampled = groundSampleFn(probeX, y + 2.4, probeZ);
    if (sampled > y + 0.55 && sampled <= y + 2.75) {
      ledgeTopY = sampled;
    }
  }

  const groundBelowY = groundSampleFn ? groundSampleFn(x, y + 0.3, z) : null;
  const nearbyAnchors = anchorGrid
    ? queryNearbyParkourAnchors(anchorGrid, x, y + h * 0.5, z, options?.anchorRadius ?? 3.6)
    : [];

  return {
    forwardChestHit,
    forwardWaistHit,
    headroomHit,
    leftWallHit,
    rightWallHit,
    ledgeTopY,
    groundBelowY,
    nearbyAnchors,
  };
}
