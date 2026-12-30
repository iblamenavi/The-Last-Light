import {
  BOX_COLLIDERS,
  CYLINDER_COLLIDERS,
  PLAYER_RADIUS,
  SPAWN_POINT,
  TERRACE_ZONES,
  WORLD_BOUNDS,
} from './worldLayout';
import { getKingdomZoneLabel } from './kingdomLayout';
import {
  isCircleOverlappingBoxXZ,
  resolveCircleVsBoxWithContact,
  resolveCircleVsCylinderWithContact,
} from './spatialProbes';
import type {
  BoxCollider,
  CylinderCollider,
  MoveInput,
  PlayerState,
  TerraceZone,
} from './types';

export const GRAVITY = 23.5;
export const WALK_SPEED = 4.1;
export const RUN_SPEED = 7.65;
export const JUMP_VELOCITY = 9.3;
export const JUMP_CUT_FACTOR = 0.46;
export const COYOTE_DURATION = 0.11;
export const JUMP_BUFFER_DURATION = 0.13;
export const LAND_RECOVERY_DURATION = 0.18;
export const STEP_UP_MAX = 0.52;
export const TRAVEL_STRIDE_SPEED = 13.5;

export interface PhysicsOptions {
  bounds?: { minX: number; maxX: number; minZ: number; maxZ: number };
  strideActive?: boolean;
  extraGroundY?: (x: number, currentY: number, z: number) => number | null;
  minFailsafeY?: number;
  /** Explicit respawn anchor overriding legacy Vareth SPAWN_POINT when slipping below minFailsafeY */
  respawnPoint?: { x: number; y: number; z: number; yaw?: number };
  /** Dynamic actor capsule height (defaults to 1.65m; ready for crouch/slide/roll in Phase 2.2) */
  capsuleHeight?: number;
  /** Dynamic actor capsule radius (defaults to PLAYER_RADIUS) */
  capsuleRadius?: number;
  /** When true, only input.run triggers running speed (ready for explicit PC Shift-to-sprint) */
  explicitRunOnly?: boolean;
  /** When true, let external lifeCycle module handle death/respawn instead of immediate failsafe teleport */
  deferAbyssRespawn?: boolean;
}

export function createInitialPlayerState(): PlayerState {
  return {
    x: SPAWN_POINT.x,
    y: SPAWN_POINT.y,
    z: SPAWN_POINT.z,
    vx: 0,
    vy: 0,
    vz: 0,
    yaw: SPAWN_POINT.yaw,
    grounded: true,
    groundY: SPAWN_POINT.y,
    coyoteTimer: COYOTE_DURATION,
    jumpBufferTimer: 0,
    landTimer: 0,
    lastLandingSpeed: 0,
    locomotion: 'idle',
    moveSpeed: 0,
    gaitPhase: 0,
    wasGrounded: true,
    squashY: 1,
    squashVel: 0,
  };
}

export function normalizeAngle(angle: number): number {
  let a = angle;
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

export function dampAngle(current: number, target: number, lambda: number, dt: number): number {
  const diff = normalizeAngle(target - current);
  return current + diff * (1 - Math.exp(-lambda * dt));
}

export function damp(current: number, target: number, lambda: number, dt: number): number {
  return current + (target - current) * (1 - Math.exp(-lambda * dt));
}

/**
 * Multi-tier walkable height evaluation:
 * Picks the highest walkable surface (courtyard, street, stair ramp, bridge, rooftop,
 * or subterranean catacomb floor) that sits at or below currentY + STEP_UP_MAX.
 */
export function getGroundHeightAt(
  x: number,
  z: number,
  currentY: number,
  zones: readonly TerraceZone[] = TERRACE_ZONES
): number {
  let best = -Infinity;

  for (let i = 0; i < zones.length; i++) {
    const zone = zones[i];
    if (x < zone.minX || x > zone.maxX || z < zone.minZ || z > zone.maxZ) {
      continue;
    }

    let h = zone.height;
    if (zone.rampAxis && zone.rampStart !== undefined && zone.rampEnd !== undefined) {
      const coord = zone.rampAxis === 'z' ? z : x;
      const denom = zone.rampEnd - zone.rampStart;
      const t = denom === 0 ? 1 : Math.max(0, Math.min(1, (coord - zone.rampStart) / denom));
      const h0 = zone.startHeight ?? 0;
      const h1 = zone.endHeight ?? zone.height;
      h = h0 + (h1 - h0) * t;
    }

    if (h <= currentY + STEP_UP_MAX && h > best) {
      best = h;
    }
  }

  return best === -Infinity ? -6.0 : best;
}

/**
 * Accurate 3D zone classification covering all 6 interconnected Vareth areas.
 */
export function getZoneLabel(x: number, y: number, z: number): string {
  const kingdomZone = getKingdomZoneLabel(x, y, z);
  if (kingdomZone) return kingdomZone;
  // 9 Royal Castle Adventure Sections
  if (z <= -319.2 && y >= 2.2) return 'Throne Room';
  if (z <= -285.0 && y < -0.9) {
    return x < -6.8 ? 'Underground Prison' : 'Ancient Catacombs';
  }
  if (z <= -214.0) {
    if (y >= 2.8) {
      if (x <= -9.4 && z <= -261.8) return 'Royal Chambers';
      return 'Upper Castle Floors';
    }
    if (z <= -252.0) return 'Great Hall';
    if (x <= -6.2) return 'Royal Corridors';
    if (x >= 6.2) return 'Royal Library';
    return 'Grand Entrance Hall';
  }
  if (z <= -188.8) return 'Chasm Bridge';
  if (y < -0.9 || z <= -162.5) return 'Underground Catacombs';
  if (y >= 4.4 && z <= -95.0 && z >= -126.5) return 'Castle Rooftops';
  if (z < -126.5) return 'Royal Castle Entrance';
  if (z < -55.8) return 'Old Marketplace';
  if (z < -12.0) return 'Abandoned Streets';
  return 'Ruined Courtyard';
}

export function resolveCircleVsBox(
  x: number,
  z: number,
  y: number,
  radius: number,
  box: BoxCollider
): { x: number; z: number; collided: boolean } {
  if (y >= box.maxY - 0.14 || y + 1.65 <= box.minY) {
    return { x, z, collided: false };
  }

  const closestX = Math.max(box.minX, Math.min(x, box.maxX));
  const closestZ = Math.max(box.minZ, Math.min(z, box.maxZ));

  const dx = x - closestX;
  const dz = z - closestZ;
  const distSq = dx * dx + dz * dz;

  if (distSq >= radius * radius) {
    return { x, z, collided: false };
  }

  if (distSq > 1e-8) {
    const dist = Math.sqrt(distSq);
    const push = radius - dist;
    return {
      x: x + (dx / dist) * push,
      z: z + (dz / dist) * push,
      collided: true,
    };
  }

  const left = x - box.minX;
  const right = box.maxX - x;
  const back = z - box.minZ;
  const front = box.maxZ - z;
  const minPen = Math.min(left, right, back, front);

  if (minPen === left) return { x: box.minX - radius, z, collided: true };
  if (minPen === right) return { x: box.maxX + radius, z, collided: true };
  if (minPen === back) return { x, z: box.minZ - radius, collided: true };
  return { x, z: box.maxZ + radius, collided: true };
}

export function resolveCircleVsCylinder(
  x: number,
  z: number,
  y: number,
  radius: number,
  cyl: CylinderCollider
): { x: number; z: number; collided: boolean } {
  if (y >= cyl.maxY - 0.08 || y + 1.65 <= cyl.minY) {
    return { x, z, collided: false };
  }

  const dx = x - cyl.x;
  const dz = z - cyl.z;
  const minDist = radius + cyl.radius;
  const distSq = dx * dx + dz * dz;

  if (distSq >= minDist * minDist) {
    return { x, z, collided: false };
  }

  if (distSq < 1e-8) {
    return { x: cyl.x + minDist, z: cyl.z, collided: true };
  }

  const dist = Math.sqrt(distSq);
  const push = minDist - dist;
  return {
    x: x + (dx / dist) * push,
    z: z + (dz / dist) * push,
    collided: true,
  };
}

export interface StepResult {
  justJumped: boolean;
  justLanded: boolean;
  landingSpeed: number;
  fellBelowFailsafe: boolean;
  contactCount: number;
  lastContactNormalX: number;
  lastContactNormalZ: number;
  lastContactColliderId: string | null;
}

export function stepPlayerPhysics(
  state: PlayerState,
  input: MoveInput,
  cameraYaw: number,
  rawDt: number,
  boxes: BoxCollider[] = BOX_COLLIDERS,
  cylinders: CylinderCollider[] = CYLINDER_COLLIDERS,
  zones: TerraceZone[] = TERRACE_ZONES,
  options?: PhysicsOptions
): StepResult {
  const dt = Math.min(Math.max(rawDt, 0), 0.05);
  state.wasGrounded = state.grounded;

  let inRight = input.right;
  let inForward = input.forward;
  const mag = Math.hypot(inRight, inForward);
  if (mag > 1) {
    inRight /= mag;
    inForward /= mag;
  }

  const fwdX = -Math.sin(cameraYaw);
  const fwdZ = -Math.cos(cameraYaw);
  const rightX = Math.cos(cameraYaw);
  const rightZ = -Math.sin(cameraYaw);

  const wishX = fwdX * inForward + rightX * inRight;
  const wishZ = fwdZ * inForward + rightZ * inRight;
  const wishMag = Math.min(1, Math.hypot(wishX, wishZ));

  const isRunning = options?.explicitRunOnly ? input.run : input.run || wishMag > 0.76;
  const targetMaxSpeed =
    options?.strideActive && wishMag > 0.25
      ? TRAVEL_STRIDE_SPEED
      : isRunning
        ? RUN_SPEED
        : WALK_SPEED;
  const targetVx = wishX * targetMaxSpeed;
  const targetVz = wishZ * targetMaxSpeed;

  const accelLambda = state.grounded ? (wishMag > 0.05 ? 14 : 16) : 5.8;
  state.vx = damp(state.vx, targetVx, accelLambda, dt);
  state.vz = damp(state.vz, targetVz, accelLambda, dt);

  if (wishMag < 0.02 && Math.hypot(state.vx, state.vz) < 0.04) {
    state.vx = 0;
    state.vz = 0;
  }

  if (wishMag > 0.08) {
    const targetYaw = Math.atan2(wishX, wishZ);
    state.yaw = dampAngle(state.yaw, targetYaw, state.grounded ? 13 : 6, dt);
  }

  if (state.grounded) {
    state.coyoteTimer = COYOTE_DURATION;
  } else {
    state.coyoteTimer = Math.max(0, state.coyoteTimer - dt);
  }

  if (input.jumpJustPressed) {
    state.jumpBufferTimer = JUMP_BUFFER_DURATION;
  } else {
    state.jumpBufferTimer = Math.max(0, state.jumpBufferTimer - dt);
  }

  let justJumped = false;
  if (state.jumpBufferTimer > 0 && state.coyoteTimer > 0) {
    state.vy = JUMP_VELOCITY;
    state.grounded = false;
    state.coyoteTimer = 0;
    state.jumpBufferTimer = 0;
    state.squashY = 1.19;
    state.squashVel = 0.25;
    justJumped = true;
  }

  if (!input.jumpHeld && state.vy > 2.2) {
    state.vy *= Math.pow(JUMP_CUT_FACTOR, dt * 8.5);
  }

  const moveDx = state.vx * dt;
  const moveDz = state.vz * dt;
  const moveDist = Math.hypot(moveDx, moveDz);
  const subSteps = moveDist > 0.25 ? Math.min(12, Math.ceil(moveDist / 0.25)) : 1;
  const stepDx = moveDx / subSteps;
  const stepDz = moveDz / subSteps;

  const actorRadius = options?.capsuleRadius ?? PLAYER_RADIUS;
  const actorHeight = options?.capsuleHeight ?? 1.65;
  const bounds = options?.bounds ?? WORLD_BOUNDS;

  let nextX = state.x;
  let nextZ = state.z;
  let contactCount = 0;
  let lastContactNormalX = 0;
  let lastContactNormalZ = 0;
  let lastContactColliderId: string | null = null;

  for (let s = 0; s < subSteps; s++) {
    nextX = Math.max(bounds.minX + actorRadius, Math.min(bounds.maxX - actorRadius, nextX + stepDx));
    nextZ = Math.max(bounds.minZ + actorRadius, Math.min(bounds.maxZ - actorRadius, nextZ + stepDz));

    for (let pass = 0; pass < 2; pass++) {
      for (let i = 0; i < boxes.length; i++) {
        const b = boxes[i];
        if (b.blocksMovement === false) continue;
        const res = resolveCircleVsBoxWithContact(nextX, nextZ, state.y, actorRadius, b, actorHeight);
        if (res.collided) {
          contactCount += 1;
          lastContactNormalX = res.normalX;
          lastContactNormalZ = res.normalZ;
          lastContactColliderId = res.colliderId;
        }
        nextX = res.x;
        nextZ = res.z;
      }
      for (let i = 0; i < cylinders.length; i++) {
        const res = resolveCircleVsCylinderWithContact(nextX, nextZ, state.y, actorRadius, cylinders[i], actorHeight);
        if (res.collided) {
          contactCount += 1;
          lastContactNormalX = res.normalX;
          lastContactNormalZ = res.normalZ;
          lastContactColliderId = res.colliderId;
        }
        nextX = res.x;
        nextZ = res.z;
      }
    }
  }

  state.x = nextX;
  state.z = nextZ;

  const prevY = state.y;
  const prevVy = state.vy;
  state.vy -= GRAVITY * dt;
  state.y += state.vy * dt;

  // Vertical ceiling / underside collision (prevents jumping up through overhangs, arch lintels & bridge undersides)
  if (state.vy > 0) {
    let lowestCeil = Infinity;
    const prevHead = prevY + actorHeight;
    const nextHead = state.y + actorHeight;
    for (let i = 0; i < boxes.length; i++) {
      const b = boxes[i];
      if (b.blocksMovement === false) continue;
      if (prevHead <= b.minY + 0.18 && nextHead > b.minY && isCircleOverlappingBoxXZ(state.x, state.z, actorRadius * 0.85, b)) {
        if (b.minY < lowestCeil) lowestCeil = b.minY;
      }
    }
    if (lowestCeil < Infinity) {
      state.y = Math.max(prevY, lowestCeil - actorHeight);
      state.vy = 0;
    }
  }

  const extraY = options?.extraGroundY?.(state.x, state.y, state.z) ?? null;
  let groundY =
    extraY !== null
      ? extraY
      : getGroundHeightAt(state.x, state.z, state.y, zones);

  // Solid box top-surface landing when falling/stepping down onto box colliders above terrain height
  if (state.vy <= 0) {
    for (let i = 0; i < boxes.length; i++) {
      const b = boxes[i];
      if (b.blocksMovement === false) continue;
      if (
        b.maxY > groundY &&
        prevY >= b.maxY - 0.35 &&
        state.y <= b.maxY + 0.02 &&
        isCircleOverlappingBoxXZ(state.x, state.z, actorRadius * 0.85, b)
      ) {
        groundY = b.maxY;
      }
    }
  }
  state.groundY = groundY;

  let justLanded = false;
  let landingSpeed = 0;

  if (state.y <= groundY) {
    if (!state.wasGrounded && prevVy < -1.8) {
      justLanded = true;
      landingSpeed = Math.abs(prevVy);
      state.lastLandingSpeed = landingSpeed;
      state.landTimer = LAND_RECOVERY_DURATION;
      const squashAmt = Math.min(0.24, landingSpeed * 0.018);
      state.squashY = 1 - squashAmt;
      state.squashVel = -0.35;
    }
    state.y = groundY;
    state.vy = 0;
    state.grounded = true;
  } else if (state.wasGrounded && state.y - groundY < 0.34 && state.vy <= 0.1) {
    // Keep grounded when running down steep stone stair ramps
    state.y = groundY;
    state.vy = 0;
    state.grounded = true;
  } else {
    state.grounded = false;
  }

  // Failsafe respawn if actor ever somehow slips below abyss plane
  const failsafeY = options?.minFailsafeY ?? -5.8;
  let fellBelowFailsafe = false;
  if (state.y < failsafeY) {
    fellBelowFailsafe = true;
    if (!options?.deferAbyssRespawn) {
      const fallback = options?.respawnPoint ?? SPAWN_POINT;
      state.x = fallback.x;
      state.y = fallback.y;
      state.z = fallback.z;
      if (fallback.yaw !== undefined) state.yaw = fallback.yaw;
      state.vx = 0;
      state.vy = 0;
      state.vz = 0;
      state.grounded = true;
    }
  }

  const springK = 220;
  const springD = 18;
  const accel = (1 - state.squashY) * springK - state.squashVel * springD;
  state.squashVel += accel * dt;
  state.squashY += state.squashVel * dt;

  if (state.landTimer > 0) {
    state.landTimer = Math.max(0, state.landTimer - dt);
  }

  const speed = Math.hypot(state.vx, state.vz);
  state.moveSpeed = speed;

  if (state.grounded && speed > 0.15) {
    state.gaitPhase += speed * dt * 1.95;
  }

  if (!state.grounded) {
    state.locomotion = state.vy > 0.2 ? 'jump' : 'fall';
  } else if (state.landTimer > 0.04) {
    state.locomotion = 'land';
  } else if (speed > 4.9) {
    state.locomotion = 'run';
  } else if (speed > 0.22) {
    state.locomotion = 'walk';
  } else {
    state.locomotion = 'idle';
  }

  return {
    justJumped,
    justLanded,
    landingSpeed,
    fellBelowFailsafe,
    contactCount,
    lastContactNormalX,
    lastContactNormalZ,
    lastContactColliderId,
  };
}

/**
 * Pure sub-stepped XZ collision sweep for dodges, dashes, knockback, and enemy movement.
 * Prevents phasing through solid walls, rotated buildings, bridge parapets, and closed gates.
 */
export function resolveEntityDisplacement(
  startX: number,
  startY: number,
  startZ: number,
  targetX: number,
  targetZ: number,
  radius: number,
  height: number,
  boxes: readonly BoxCollider[],
  cylinders: readonly CylinderCollider[],
  forEnemy = false
): { x: number; z: number } {
  const dx = targetX - startX;
  const dz = targetZ - startZ;
  const dist = Math.hypot(dx, dz);
  const subSteps = dist > 0.25 ? Math.min(12, Math.ceil(dist / 0.25)) : 1;
  const stepDx = dx / subSteps;
  const stepDz = dz / subSteps;
  let x = startX;
  let z = startZ;

  for (let s = 0; s < subSteps; s++) {
    x += stepDx;
    z += stepDz;
    for (let pass = 0; pass < 2; pass++) {
      for (let i = 0; i < boxes.length; i++) {
        const b = boxes[i];
        if (b.blocksMovement === false) continue;
        if (forEnemy && b.blocksEnemies === false) continue;
        const res = resolveCircleVsBoxWithContact(x, z, startY, radius, b, height);
        x = res.x;
        z = res.z;
      }
      for (let i = 0; i < cylinders.length; i++) {
        const res = resolveCircleVsCylinderWithContact(x, z, startY, radius, cylinders[i], height);
        x = res.x;
        z = res.z;
      }
    }
  }
  return { x, z };
}

function rayIntersectAABB(
  ox: number,
  oy: number,
  oz: number,
  dx: number,
  dy: number,
  dz: number,
  box: BoxCollider,
  padXZ = 0,
  padY = 0
): number {
  let tmin = 0;
  let tmax = 1;

  // X slab
  const minX = box.minX - padXZ;
  const maxX = box.maxX + padXZ;
  if (Math.abs(dx) < 1e-6) {
    if (ox < minX || ox > maxX) return 1;
  } else {
    const invD = 1 / dx;
    let t1 = (minX - ox) * invD;
    let t2 = (maxX - ox) * invD;
    if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
    if (t1 > tmin) tmin = t1;
    if (t2 < tmax) tmax = t2;
    if (tmin > tmax) return 1;
  }

  // Y slab
  const minY = box.minY - padY;
  const maxY = box.maxY + padY;
  if (Math.abs(dy) < 1e-6) {
    if (oy < minY || oy > maxY) return 1;
  } else {
    const invD = 1 / dy;
    let t1 = (minY - oy) * invD;
    let t2 = (maxY - oy) * invD;
    if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
    if (t1 > tmin) tmin = t1;
    if (t2 < tmax) tmax = t2;
    if (tmin > tmax) return 1;
  }

  // Z slab
  const minZ = box.minZ - padXZ;
  const maxZ = box.maxZ + padXZ;
  if (Math.abs(dz) < 1e-6) {
    if (oz < minZ || oz > maxZ) return 1;
  } else {
    const invD = 1 / dz;
    let t1 = (minZ - oz) * invD;
    let t2 = (maxZ - oz) * invD;
    if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
    if (t1 > tmin) tmin = t1;
    if (t2 < tmax) tmax = t2;
    if (tmin > tmax) return 1;
  }

  return tmin >= 0 && tmin <= 1 ? tmin : 1;
}

export function resolveCameraDistance(
  pivotX: number,
  pivotY: number,
  pivotZ: number,
  dirX: number,
  dirY: number,
  dirZ: number,
  desiredDistance: number,
  minDistance = 1.65,
  boxes: BoxCollider[] = BOX_COLLIDERS,
  cylinders: CylinderCollider[] = CYLINDER_COLLIDERS
): number {
  let bestT = 1;
  const dx = dirX * desiredDistance;
  const dy = dirY * desiredDistance;
  const dz = dirZ * desiredDistance;
  const pad = 0.32;

  for (let i = 0; i < boxes.length; i++) {
    const b = boxes[i];
    if (!b.blocksCamera) continue;
    const t = rayIntersectAABB(pivotX, pivotY, pivotZ, dx, dy, dz, b, pad, 0.2);
    if (t < bestT) bestT = t;
  }

  const segLenXZSq = dx * dx + dz * dz;
  if (segLenXZSq > 1e-6) {
    for (let i = 0; i < cylinders.length; i++) {
      const c = cylinders[i];
      if (!c.blocksCamera) continue;
      const fx = pivotX - c.x;
      const fz = pivotZ - c.z;
      const r = c.radius + 0.25;
      const a = segLenXZSq;
      const bCoef = 2 * (fx * dx + fz * dz);
      const cCoef = fx * fx + fz * fz - r * r;
      const disc = bCoef * bCoef - 4 * a * cCoef;
      if (disc >= 0) {
        const sqrtD = Math.sqrt(disc);
        const t = (-bCoef - sqrtD) / (2 * a);
        const hitY = pivotY + dy * t;
        if (t >= 0 && t < bestT && hitY <= c.maxY && hitY >= c.minY) {
          bestT = t;
        }
      }
    }
  }

  const clampedDist = Math.max(minDistance, desiredDistance * bestT - (bestT < 1 ? 0.15 : 0));
  return clampedDist;
}
