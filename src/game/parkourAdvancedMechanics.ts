import type { HeroParkourVisualProfile } from './coopFoundation';
import {
  DEFAULT_CAPSULE_HEIGHT,
  DEFAULT_CAPSULE_RADIUS,
  type ParkourAnchor,
  type ParkourCornerKind,
  type ParkourInputSnapshot,
  type ParkourState,
} from './parkourTypes';
import {
  pointToSegmentDistance3D,
  resolveCircleVsBoxWithContact,
  resolveCircleVsCylinderWithContact,
} from './spatialProbes';
import type { BoxCollider, CylinderCollider, PlayerState } from './types';

function isPositionClearOfObstacles(
  x: number,
  y: number,
  z: number,
  radius: number,
  height: number,
  boxes: readonly BoxCollider[],
  cylinders: readonly CylinderCollider[]
): boolean {
  for (let i = 0; i < boxes.length; i++) {
    if (resolveCircleVsBoxWithContact(x, z, y, radius, boxes[i], height).collided) return false;
  }
  for (let i = 0; i < cylinders.length; i++) {
    if (resolveCircleVsCylinderWithContact(x, z, y, radius, cylinders[i], height).collided) return false;
  }
  return true;
}

/**
 * SF-1 Advanced Parkour Mechanics & Analytical Two-Bone IK Solver
 *
 * Pure TypeScript (zero Three.js / zero DOM imports) so every mechanic is
 * deterministic, server-authoritative ready, identical across Laringa/Mota/Chawn,
 * and unit-tested with node:test.
 *
 * Mechanics implemented here:
 *   1. Handhold & Crack Climbing (horizontal, vertical, omni, connected transfers)
 *   2. Smooth 90-Degree Corner Climbing (inner_horizontal, outer_horizontal, vertical)
 *   3. Chimney Climbing (opposing-wall shaft validation, alternating wall push, safe ledge exit)
 *   4. Hanging Banner Traversal (authored traversalEnabled banners only; decorative ignored)
 *   5. Chain Swinging (stable damped pendulum, momentum pump, timed release, link sync)
 *   6. Climbing Tools (extensible tool registry, strict tool_surface compatibility)
 *   7. Precision & Long Jumps (directional launch, ballistic reach check, late-save ledge catch)
 *   8. Analytical Two-Bone IK target & angle solver
 */

// ---------------------------------------------------------------------------
// Tuned Gameplay Constants
// ---------------------------------------------------------------------------

export const HANDHOLD_DETECT_DIST = 1.45;
export const HANDHOLD_SPEED_H = 1.95;
export const HANDHOLD_SPEED_V = 1.75;
export const HANDHOLD_STAMINA_DRAIN = 4.6;
export const HANDHOLD_STANDOFF = 0.34;
export const HANDHOLD_CONNECT_DIST = 1.9;

export const CORNER_OUTER_DURATION = 0.36;
export const CORNER_INNER_DURATION = 0.34;
export const CORNER_VERTICAL_DURATION = 0.44;
export const CORNER_ARC_OFFSET = 0.28;
export const CORNER_COLLISION_SAMPLES = 6;

export const CHIMNEY_MIN_WIDTH = 0.85;
export const CHIMNEY_MAX_WIDTH = 2.45;
export const CHIMNEY_DETECT_DIST = 1.75;
export const CHIMNEY_CLIMB_SPEED = 2.35;
export const CHIMNEY_STAMINA_DRAIN = 7.2;
export const CHIMNEY_PUSH_INTERVAL = 0.34;

export const BANNER_DETECT_DIST = 1.35;
export const BANNER_SLIDE_SPEED_MIN = 0.4;
export const BANNER_SLIDE_SPEED_MAX = 4.2;
export const BANNER_STAMINA_DRAIN = 3.2;
export const BANNER_STANDOFF = 0.28;

export const CHAIN_DETECT_DIST = 1.95;
export const CHAIN_GRAVITY = 13.8;
export const CHAIN_DAMPING = 0.96;
export const CHAIN_PUMP_ACCEL = 5.4;
export const CHAIN_MAX_ANGLE = 1.12; // ~64 deg for stable pendulum physics
export const CHAIN_MAX_ANGULAR_VEL = 3.8; // hard stability clamp
export const CHAIN_RELEASE_SPEED_SCALE = 1.12;
export const CHAIN_TRANSFER_MAX_DIST = 5.6;

export const TOOL_DETECT_DIST = 1.55;
export const TOOL_CLIMB_SPEED = 2.05;
export const TOOL_STAMINA_DRAIN = 5.8;

export const LONG_JUMP_HORIZ_SPEED = 9.4;
export const LONG_JUMP_VERT_SPEED = 6.2;
export const LONG_JUMP_GRAVITY = 20.5;
export const LONG_JUMP_DURATION = 0.68;
export const LONG_JUMP_LATE_SAVE_WINDOW = 0.28;
export const LONG_JUMP_MIN_SPRINT_SPEED = 4.6;

// ---------------------------------------------------------------------------
// Climbing Tool Registry (Extensible for Future Equipment)
// ---------------------------------------------------------------------------

export interface ClimbingToolDef {
  readonly id: string;
  readonly displayName: string;
  readonly compatibleSurfaces: readonly string[];
  readonly speedMultiplier: number;
  readonly staminaMultiplier: number;
}

export const CLIMBING_TOOL_REGISTRY: Readonly<Record<string, ClimbingToolDef>> = {
  climbing_pick: {
    id: 'climbing_pick',
    displayName: 'Iron Climbing Pick',
    compatibleSurfaces: ['rock', 'stone', 'iron', 'wood'],
    speedMultiplier: 1.0,
    staminaMultiplier: 1.0,
  },
};

export interface CollisionEnv {
  boxes: readonly BoxCollider[];
  cylinders: readonly CylinderCollider[];
  groundSampleFn: (x: number, currentY: number, z: number) => number | null;
}

// ---------------------------------------------------------------------------
// Local Math Helpers
// ---------------------------------------------------------------------------

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

function smoothstep(t: number): number {
  const c = clamp(t, 0, 1);
  return c * c * (3 - 2 * c);
}

function normXZ(x: number, z: number): { x: number; z: number } {
  const len = Math.hypot(x, z);
  if (len < 1e-5) return { x: 0, z: 1 };
  return { x: x / len, z: z / len };
}

function normAngle(a: number): number {
  let r = a;
  while (r > Math.PI) r -= Math.PI * 2;
  while (r < -Math.PI) r += Math.PI * 2;
  return r;
}

function lerpAngle(a: number, b: number, t: number): number {
  return normAngle(a + normAngle(b - a) * t);
}

function facingYawFromNormal(nx: number, nz: number): number {
  return Math.atan2(-nx, -nz);
}

function computeWishWorld(input: ParkourInputSnapshot): { x: number; z: number; mag: number } {
  const camYaw = input.cameraYaw;
  const fwdX = -Math.sin(camYaw);
  const fwdZ = -Math.cos(camYaw);
  const rightX = Math.cos(camYaw);
  const rightZ = -Math.sin(camYaw);
  const wx = rightX * input.moveRight + fwdX * input.moveForward;
  const wz = rightZ * input.moveRight + fwdZ * input.moveForward;
  const mag = Math.hypot(wx, wz);
  if (mag < 1e-4) return { x: 0, z: 0, mag: 0 };
  return { x: wx / mag, z: wz / mag, mag: Math.min(1, mag) };
}

// ---------------------------------------------------------------------------
// 1. Handhold & Crack Climbing
// ---------------------------------------------------------------------------

export function sampleHandholdPoint(
  anchor: ParkourAnchor,
  paramT: number,
  heightOffsetRatio = 0.5
): { x: number; y: number; z: number; nx: number; nz: number; yaw: number; length: number } {
  const t = clamp(paramT, 0, 1);
  const n = normXZ(anchor.normalX, anchor.normalZ);
  const segX = anchor.x1 + (anchor.x2 - anchor.x1) * t;
  const segY = anchor.y1 + (anchor.y2 - anchor.y1) * t;
  const segZ = anchor.z1 + (anchor.z2 - anchor.z1) * t;
  const y =
    anchor.kind === 'crack' && Math.abs(anchor.y2 - anchor.y1) > 0.25
      ? segY
      : anchor.y1 + anchor.height * clamp(heightOffsetRatio, 0, 1);
  return {
    x: segX + n.x * HANDHOLD_STANDOFF,
    y,
    z: segZ + n.z * HANDHOLD_STANDOFF,
    nx: n.x,
    nz: n.z,
    yaw: facingYawFromNormal(n.x, n.z),
    length: Math.max(0.25, Math.hypot(anchor.x2 - anchor.x1, anchor.y2 - anchor.y1, anchor.z2 - anchor.z1)),
  };
}

export function findNearestHandholdOrCrack(
  player: Pick<PlayerState, 'x' | 'y' | 'z'>,
  candidates: readonly ParkourAnchor[],
  excludeId: string | null,
  maxDist = HANDHOLD_DETECT_DIST
): { anchor: ParkourAnchor; t: number; distance: number } | null {
  let bestDist = maxDist;
  let best: { anchor: ParkourAnchor; t: number; distance: number } | null = null;
  const handY = player.y + 1.35;

  for (let i = 0; i < candidates.length; i++) {
    const a = candidates[i];
    if (a.kind !== 'handhold' && a.kind !== 'crack') continue;
    if (a.id === excludeId) continue;
    // Ordinary handholds NEVER require a climbing tool
    const seg = pointToSegmentDistance3D(player.x, handY, player.z, a.x1, a.y1, a.z1, a.x2, a.y2, a.z2);
    if (seg.distance < bestDist) {
      // Check actor is on the outward side of the wall surface
      const n = normXZ(a.normalX, a.normalZ);
      const side = (player.x - seg.closestX) * n.x + (player.z - seg.closestZ) * n.z;
      if (side < -0.25) continue;
      bestDist = seg.distance;
      best = { anchor: a, t: seg.t, distance: seg.distance };
    }
  }
  return best;
}

export function findConnectedHandholdOrCrack(
  current: ParkourAnchor,
  worldX: number,
  worldY: number,
  worldZ: number,
  candidates: readonly ParkourAnchor[]
): { anchor: ParkourAnchor; t: number } | null {
  const linkedSet = current.linkedAnchorIds ? new Set(current.linkedAnchorIds) : null;
  let bestScore = Infinity;
  let best: { anchor: ParkourAnchor; t: number } | null = null;

  for (let i = 0; i < candidates.length; i++) {
    const a = candidates[i];
    if (a.id === current.id) continue;
    if (a.kind !== 'handhold' && a.kind !== 'crack' && a.kind !== 'ledge') continue;
    const isLinked = linkedSet ? linkedSet.has(a.id) : false;
    const seg = pointToSegmentDistance3D(worldX, worldY, worldZ, a.x1, a.y1, a.z1, a.x2, a.y2, a.z2);
    const maxD = isLinked ? HANDHOLD_CONNECT_DIST * 1.45 : HANDHOLD_CONNECT_DIST;
    if (seg.distance > maxD) continue;
    const score = isLinked ? seg.distance * 0.7 : seg.distance;
    if (score < bestScore) {
      bestScore = score;
      best = { anchor: a, t: seg.t };
    }
  }
  return best;
}

export function stepHandholdClimb(
  parkour: ParkourState,
  player: PlayerState,
  anchor: ParkourAnchor,
  candidates: readonly ParkourAnchor[],
  input: ParkourInputSnapshot,
  env: CollisionEnv,
  dt: number
): { status: 'continue' | 'corner_transition' | 'jump_off' | 'drop' | 'stamina_empty'; targetAnchor?: ParkourAnchor; targetT?: number; cornerPlan?: CornerTransitionPlan } {
  if (input.crouchSlideJustPressed) {
    player.vy = -1.1;
    player.grounded = false;
    return { status: 'drop' };
  }

  // Drain stamina faster when moving
  const movingMag = Math.hypot(input.moveRight, input.moveForward);
  const drain = HANDHOLD_STAMINA_DRAIN * (movingMag > 0.2 ? 1.0 : 0.4);
  parkour.stamina = Math.max(0, parkour.stamina - drain * dt);
  if (parkour.stamina <= 0) {
    player.vy = -0.8;
    player.grounded = false;
    return { status: 'stamina_empty' };
  }

  const n = normXZ(anchor.normalX, anchor.normalZ);
  const rightX = n.z;
  const rightZ = -n.x;
  const wish = computeWishWorld(input);
  const moveH = wish.x * rightX + wish.z * rightZ;
  const moveOut = wish.x * n.x + wish.z * n.z;
  const moveV = input.moveForward;

  // Back/directional jump off handhold
  if (input.jumpJustPressed) {
    const away = moveOut > 0.35;
    player.vx = away ? n.x * 5.2 + wish.x * 2.2 : wish.x * 3.8 + n.x * 1.6;
    player.vy = away ? 6.1 : 6.8;
    player.vz = away ? n.z * 5.2 + wish.z * 2.2 : wish.z * 3.8 + n.z * 1.6;
    player.grounded = false;
    return { status: 'jump_off' };
  }

  const orient = anchor.climbOrientation ?? 'omni';
  const allowH = orient !== 'vertical';
  const allowV = orient !== 'horizontal';
  const isVerticalSeg = Math.abs(anchor.y2 - anchor.y1) > Math.hypot(anchor.x2 - anchor.x1, anchor.z2 - anchor.z1);
  const segLen = Math.max(0.3, Math.hypot(anchor.x2 - anchor.x1, anchor.y2 - anchor.y1, anchor.z2 - anchor.z1));

  const effH = allowH && Math.abs(moveH) > 0.2 ? moveH : 0;
  const effV = allowV && Math.abs(moveV) > 0.2 ? moveV : 0;
  parkour.climbMoveX = effH;
  parkour.climbMoveY = effV;
  parkour.shimmyDir = effH > 0.15 ? 1 : effH < -0.15 ? -1 : 0;

  // Advance parameter along crack/handhold axis
  let nextT = parkour.anchorParamT;
  if (isVerticalSeg) {
    const ySign = anchor.y2 >= anchor.y1 ? 1 : -1;
    nextT += ((effV * ySign * HANDHOLD_SPEED_V) / segLen) * dt;
  } else {
    const sx = (anchor.x2 - anchor.x1) / segLen;
    const sz = (anchor.z2 - anchor.z1) / segLen;
    const hSign = sx * rightX + sz * rightZ >= 0 ? 1 : -1;
    nextT += ((effH * hSign * HANDHOLD_SPEED_H) / segLen) * dt;
  }

  // Attempting to move beyond endpoint: probe connected handholds / 90-degree corners
  if (nextT < 0 || nextT > 1) {
    const edgeT = nextT < 0 ? 0 : 1;
    const edgeX = anchor.x1 + (anchor.x2 - anchor.x1) * edgeT;
    const edgeY = anchor.y1 + (anchor.y2 - anchor.y1) * edgeT;
    const edgeZ = anchor.z1 + (anchor.z2 - anchor.z1) * edgeT;
    const next = findConnectedHandholdOrCrack(anchor, edgeX, edgeY, edgeZ, candidates);
    if (next) {
      const plan = computeCornerTransitionPlan(
        anchor,
        parkour.anchorParamT,
        player,
        next.anchor,
        next.t,
        env
      );
      if (plan) {
        return {
          status: 'corner_transition',
          targetAnchor: next.anchor,
          targetT: next.t,
          cornerPlan: plan,
        };
      }
    }
    nextT = clamp(nextT, 0, 1);
  }

  // For horizontal omni handholds, also permit controlled vertical climb within height band
  const heightSpan = Math.max(0.25, anchor.height);
  const currentBandY = player.y + 1.35;
  const targetBandY = !isVerticalSeg && allowV
    ? clamp(currentBandY + effV * HANDHOLD_SPEED_V * dt, anchor.y1, anchor.y1 + heightSpan)
    : anchor.y1 + (anchor.y2 - anchor.y1) * nextT;

  const targetX = anchor.x1 + (anchor.x2 - anchor.x1) * nextT + n.x * HANDHOLD_STANDOFF;
  const targetZ = anchor.z1 + (anchor.z2 - anchor.z1) * nextT + n.z * HANDHOLD_STANDOFF;
  const targetFeetY = isVerticalSeg ? targetBandY - 1.35 : targetBandY - 1.35;

  // Verify destination does not clip inside walls
  const clear = isPositionClearOfObstacles(
    targetX,
    targetFeetY,
    targetZ,
    DEFAULT_CAPSULE_RADIUS * 0.72,
    DEFAULT_CAPSULE_HEIGHT * 0.9,
    env.boxes,
    env.cylinders
  );
  if (clear) {
    parkour.anchorParamT = nextT;
    player.x = targetX;
    player.y = targetFeetY;
    player.z = targetZ;
  }
  player.yaw = facingYawFromNormal(n.x, n.z);
  player.vx = 0;
  player.vy = 0;
  player.vz = 0;
  player.grounded = false;
  player.moveSpeed = Math.max(Math.abs(effH) * HANDHOLD_SPEED_H, Math.abs(effV) * HANDHOLD_SPEED_V);
  parkour.wallNormalX = n.x;
  parkour.wallNormalZ = n.z;
  parkour.surfaceYaw = player.yaw;

  return { status: 'continue' };
}

// ---------------------------------------------------------------------------
// 2. Smooth 90-Degree Corner Climbing (Inner, Outer & Vertical)
// ---------------------------------------------------------------------------

export interface CornerTransitionPlan {
  kind: Exclude<ParkourCornerKind, 'none'>;
  startX: number;
  startY: number;
  startZ: number;
  targetX: number;
  targetY: number;
  targetZ: number;
  startYaw: number;
  targetYaw: number;
  startNormalX: number;
  startNormalZ: number;
  targetNormalX: number;
  targetNormalZ: number;
  arcDirX: number;
  arcDirZ: number;
  arcMag: number;
  duration: number;
  targetAnchorId: string;
  targetParamT: number;
}

/**
 * Classifies and collision-validates a smooth path around an inner horizontal,
 * outer horizontal, or vertical 90-degree corner. Returns null if blocked.
 */
export function computeCornerTransitionPlan(
  fromAnchor: ParkourAnchor,
  _fromT: number,
  player: Pick<PlayerState, 'x' | 'y' | 'z' | 'yaw'>,
  toAnchor: ParkourAnchor,
  toT: number,
  env: CollisionEnv
): CornerTransitionPlan | null {
  const n1 = normXZ(fromAnchor.normalX, fromAnchor.normalZ);
  const n2 = normXZ(toAnchor.normalX, toAnchor.normalZ);
  const dot = n1.x * n2.x + n1.z * n2.z;

  const destPt =
    toAnchor.kind === 'ledge'
      ? {
          x: toAnchor.x1 + (toAnchor.x2 - toAnchor.x1) * clamp(toT, 0, 1) + n2.x * 0.36,
          y: toAnchor.y1 - 1.66,
          z: toAnchor.z1 + (toAnchor.z2 - toAnchor.z1) * clamp(toT, 0, 1) + n2.z * 0.36,
        }
      : {
          x: toAnchor.x1 + (toAnchor.x2 - toAnchor.x1) * clamp(toT, 0, 1) + n2.x * HANDHOLD_STANDOFF,
          y: toAnchor.y1 + (toAnchor.y2 - toAnchor.y1) * clamp(toT, 0, 1) - 1.35,
          z: toAnchor.z1 + (toAnchor.z2 - toAnchor.z1) * clamp(toT, 0, 1) + n2.z * HANDHOLD_STANDOFF,
        };

  const dy = Math.abs(destPt.y - player.y);
  let kind: Exclude<ParkourCornerKind, 'none'>;
  let arcMag = CORNER_ARC_OFFSET;
  let duration = CORNER_OUTER_DURATION;

  if (dy > 0.7 && dot > 0.75) {
    kind = 'vertical';
    arcMag = 0.22;
    duration = CORNER_VERTICAL_DURATION;
  } else {
    // Distinguish outer vs inner corner using destination vector relative to start outward normal:
    // Moving INTO the start normal hemisphere indicates an inner corner wrap.
    const toDestX = destPt.x - player.x;
    const toDestZ = destPt.z - player.z;
    const projAlongN1 = toDestX * n1.x + toDestZ * n1.z;
    if (projAlongN1 > 0.12 && dot < 0.75) {
      kind = 'inner_horizontal';
      arcMag = 0.18;
      duration = CORNER_INNER_DURATION;
    } else {
      kind = 'outer_horizontal';
      arcMag = CORNER_ARC_OFFSET;
      duration = CORNER_OUTER_DURATION;
    }
  }

  // Average outward normal for outer corners; inward push avoids clipping opposite inner wall
  const avg = normXZ(n1.x + n2.x, n1.z + n2.z);
  const arcDirX = kind === 'inner_horizontal' ? -avg.x : avg.x;
  const arcDirZ = kind === 'inner_horizontal' ? -avg.z : avg.z;

  // Check collision at sampled points along the curved path (NEVER allow teleport through stone!)
  for (let i = 1; i <= CORNER_COLLISION_SAMPLES; i++) {
    const t = i / CORNER_COLLISION_SAMPLES;
    const e = smoothstep(t);
    const push = Math.sin(e * Math.PI) * arcMag;
    const sx = player.x + (destPt.x - player.x) * e + arcDirX * push;
    const sy = player.y + (destPt.y - player.y) * e;
    const sz = player.z + (destPt.z - player.z) * e + arcDirZ * push;
    if (
      !isPositionClearOfObstacles(
        sx,
        sy,
        sz,
        DEFAULT_CAPSULE_RADIUS * 0.68,
        DEFAULT_CAPSULE_HEIGHT * 0.85,
        env.boxes,
        env.cylinders
      )
    ) {
      return null;
    }
  }

  return {
    kind,
    startX: player.x,
    startY: player.y,
    startZ: player.z,
    targetX: destPt.x,
    targetY: destPt.y,
    targetZ: destPt.z,
    startYaw: player.yaw,
    targetYaw: facingYawFromNormal(n2.x, n2.z),
    startNormalX: n1.x,
    startNormalZ: n1.z,
    targetNormalX: n2.x,
    targetNormalZ: n2.z,
    arcDirX,
    arcDirZ,
    arcMag,
    duration,
    targetAnchorId: toAnchor.id,
    targetParamT: clamp(toT, 0, 1),
  };
}

export function stepCornerWrap(
  parkour: ParkourState,
  player: PlayerState,
  targetAnchor: ParkourAnchor | null,
  input: ParkourInputSnapshot,
  env: CollisionEnv
): 'wrapping' | 'completed' | 'cancelled' {
  if (!targetAnchor) {
    return 'cancelled';
  }
  if (input.crouchSlideJustPressed) {
    player.vy = -1.1;
    player.grounded = false;
    return 'cancelled';
  }

  const t = clamp(parkour.phaseTimer / Math.max(0.05, parkour.actionDuration), 0, 1);
  const e = smoothstep(t);
  parkour.progress = t;

  const avg = normXZ(
    parkour.transitionStartNormalX + parkour.transitionTargetNormalX,
    parkour.transitionStartNormalZ + parkour.transitionTargetNormalZ
  );
  const sign = parkour.cornerKind === 'inner_horizontal' ? -1 : 1;
  const arcMag =
    parkour.cornerKind === 'inner_horizontal'
      ? 0.18
      : parkour.cornerKind === 'vertical'
        ? 0.22
        : CORNER_ARC_OFFSET;
  const push = Math.sin(e * Math.PI) * arcMag;

  const nextX = parkour.startX + (parkour.targetX - parkour.startX) * e + avg.x * sign * push;
  const nextY = parkour.startY + (parkour.targetY - parkour.startY) * e;
  const nextZ = parkour.startZ + (parkour.targetZ - parkour.startZ) * e + avg.z * sign * push;

  // Continuous mid-transition collision safety
  if (
    !isPositionClearOfObstacles(
      nextX,
      nextY,
      nextZ,
      DEFAULT_CAPSULE_RADIUS * 0.68,
      DEFAULT_CAPSULE_HEIGHT * 0.85,
      env.boxes,
      env.cylinders
    )
  ) {
    return 'cancelled';
  }

  player.x = nextX;
  player.y = nextY;
  player.z = nextZ;
  player.yaw = lerpAngle(parkour.transitionStartYaw, parkour.transitionTargetYaw, e);
  player.vx = 0;
  player.vy = 0;
  player.vz = 0;
  player.grounded = false;
  player.moveSpeed = HANDHOLD_SPEED_H;

  const curN = normXZ(
    parkour.transitionStartNormalX + (parkour.transitionTargetNormalX - parkour.transitionStartNormalX) * e,
    parkour.transitionStartNormalZ + (parkour.transitionTargetNormalZ - parkour.transitionStartNormalZ) * e
  );
  parkour.wallNormalX = curN.x;
  parkour.wallNormalZ = curN.z;
  parkour.surfaceYaw = player.yaw;

  if (t >= 1) {
    parkour.anchorId = targetAnchor.id;
    parkour.anchorParamT = parkour.transitionTargetParamT;
    parkour.cornerWrapActive = false;
    parkour.cornerKind = 'none';
    parkour.transitionTargetAnchorId = null;
    parkour.progress = 0;
    parkour.phaseTimer = 0;
    parkour.actionDuration = 0;
    return 'completed';
  }
  return 'wrapping';
}

// ---------------------------------------------------------------------------
// 3. Chimney Climbing (Opposing-Wall Vertical Shafts)
// ---------------------------------------------------------------------------

export interface ChimneyValidationResult {
  valid: boolean;
  shaftWidth: number;
  normalA: { x: number; z: number };
  normalB: { x: number; z: number };
  reason?: string;
}

export function validateChimneyShaft(anchor: ParkourAnchor): ChimneyValidationResult {
  if (anchor.kind !== 'chimney') {
    return {
      valid: false,
      shaftWidth: 0,
      normalA: { x: 0, z: 1 },
      normalB: { x: 0, z: -1 },
      reason: 'not_chimney_anchor',
    };
  }
  const width = anchor.shaftWidth ?? anchor.radiusOrWidth;
  if (!Number.isFinite(width) || width < CHIMNEY_MIN_WIDTH) {
    return {
      valid: false,
      shaftWidth: width,
      normalA: { x: anchor.normalX, z: anchor.normalZ },
      normalB: { x: -(anchor.opposingNormalX ?? -anchor.normalX), z: -(anchor.opposingNormalZ ?? -anchor.normalZ) },
      reason: 'shaft_too_narrow',
    };
  }
  if (width > CHIMNEY_MAX_WIDTH) {
    return {
      valid: false,
      shaftWidth: width,
      normalA: { x: anchor.normalX, z: anchor.normalZ },
      normalB: { x: -(anchor.opposingNormalX ?? -anchor.normalX), z: -(anchor.opposingNormalZ ?? -anchor.normalZ) },
      reason: 'shaft_too_wide',
    };
  }

  const nA = normXZ(anchor.normalX, anchor.normalZ);
  const nB = normXZ(
    anchor.opposingNormalX ?? -nA.x,
    anchor.opposingNormalZ ?? -nA.z
  );
  const opposingDot = nA.x * nB.x + nA.z * nB.z;
  if (opposingDot > -0.75) {
    return {
      valid: false,
      shaftWidth: width,
      normalA: nA,
      normalB: nB,
      reason: 'walls_not_opposing',
    };
  }
  return { valid: true, shaftWidth: width, normalA: nA, normalB: nB };
}

export function findNearestChimney(
  player: Pick<PlayerState, 'x' | 'y' | 'z'>,
  candidates: readonly ParkourAnchor[],
  excludeId: string | null
): { anchor: ParkourAnchor; validation: ChimneyValidationResult } | null {
  let bestDist = CHIMNEY_DETECT_DIST;
  let best: { anchor: ParkourAnchor; validation: ChimneyValidationResult } | null = null;
  const midY = player.y + 1.0;

  for (let i = 0; i < candidates.length; i++) {
    const a = candidates[i];
    if (a.kind !== 'chimney' || a.id === excludeId) continue;
    const validation = validateChimneyShaft(a);
    if (!validation.valid) continue;

    const topY = a.y1 + a.height;
    if (midY < a.y1 - 0.5 || midY > topY + 0.3) continue;
    const cx = (a.x1 + a.x2) * 0.5;
    const cz = (a.z1 + a.z2) * 0.5;
    const dXZ = Math.hypot(player.x - cx, player.z - cz);
    if (dXZ < bestDist) {
      bestDist = dXZ;
      best = { anchor: a, validation };
    }
  }
  return best;
}

export function stepChimneyClimb(
  parkour: ParkourState,
  player: PlayerState,
  anchor: ParkourAnchor,
  input: ParkourInputSnapshot,
  env: CollisionEnv,
  dt: number
): { status: 'continue' | 'pushed' | 'exit_top' | 'jump_off' | 'drop' | 'stamina_empty' } {
  const val = validateChimneyShaft(anchor);
  if (!val.valid) return { status: 'drop' };

  if (input.crouchSlideJustPressed) {
    player.vy = -1.2;
    player.grounded = false;
    return { status: 'drop' };
  }

  const moveY = input.moveForward;
  const drain = CHIMNEY_STAMINA_DRAIN * (Math.abs(moveY) > 0.2 ? 1.15 : 0.45);
  parkour.stamina = Math.max(0, parkour.stamina - drain * dt);
  if (parkour.stamina <= 0) {
    player.vy = -0.9;
    player.grounded = false;
    return { status: 'stamina_empty' };
  }

  const topY = anchor.y1 + anchor.height;
  const cx = (anchor.x1 + anchor.x2) * 0.5;
  const cz = (anchor.z1 + anchor.z2) * 0.5;
  const halfSpan = Math.max(0.12, val.shaftWidth * 0.5 - DEFAULT_CAPSULE_RADIUS * 0.85);
  parkour.chimneyShaftWidth = val.shaftWidth;

  let pushed = false;
  if (Math.abs(moveY) > 0.2 || input.jumpJustPressed) {
    parkour.chimneyPushTimer += dt;
    if (input.jumpJustPressed || parkour.chimneyPushTimer >= CHIMNEY_PUSH_INTERVAL) {
      parkour.chimneyPushTimer = 0;
      parkour.chimneySide = parkour.chimneySide === 1 ? -1 : 1;
      pushed = true;
    }
  }

  const deltaY =
    input.jumpJustPressed && moveY >= -0.1
      ? 0.55
      : moveY * CHIMNEY_CLIMB_SPEED * dt;
  const nextY = player.y + deltaY;

  // Exit safely onto valid top ledge if reachable and unobstructed
  if (nextY >= topY - 0.15) {
    const exitX = cx + val.normalA.x * (val.shaftWidth * 0.45 + 0.3);
    const exitZ = cz + val.normalA.z * (val.shaftWidth * 0.45 + 0.3);
    const exitY = env.groundSampleFn(exitX, topY + 0.2, exitZ) ?? topY;
    if (
      isPositionClearOfObstacles(
        exitX,
        exitY,
        exitZ,
        DEFAULT_CAPSULE_RADIUS * 0.8,
        DEFAULT_CAPSULE_HEIGHT,
        env.boxes,
        env.cylinders
      )
    ) {
      player.x = exitX;
      player.y = exitY;
      player.z = exitZ;
      player.vx = 0;
      player.vy = 0;
      player.vz = 0;
      player.grounded = true;
      return { status: 'exit_top' };
    }
  }

  // Drop safely if descending below shaft base
  if (nextY < anchor.y1 - 0.3) {
    player.grounded = false;
    return { status: 'drop' };
  }

  const sideOffset = (parkour.chimneySide === 0 ? 1 : parkour.chimneySide) * halfSpan * 0.42;
  player.x = cx + val.normalA.x * sideOffset;
  player.y = clamp(nextY, anchor.y1, topY - 0.1);
  player.z = cz + val.normalA.z * sideOffset;
  player.vx = 0;
  player.vy = 0;
  player.vz = 0;
  player.grounded = false;
  player.yaw = facingYawFromNormal(
    parkour.chimneySide === -1 ? val.normalB.x : val.normalA.x,
    parkour.chimneySide === -1 ? val.normalB.z : val.normalA.z
  );
  player.moveSpeed = Math.abs(moveY) * CHIMNEY_CLIMB_SPEED;
  parkour.climbMoveY = moveY;
  parkour.wallNormalX = val.normalA.x;
  parkour.wallNormalZ = val.normalA.z;
  parkour.surfaceYaw = player.yaw;

  return { status: pushed ? 'pushed' : 'continue' };
}

// ---------------------------------------------------------------------------
// 4. Hanging Banner Traversal (Decorative Banners Strictly Ignored!)
// ---------------------------------------------------------------------------

export function findNearestTraversalBanner(
  player: Pick<PlayerState, 'x' | 'y' | 'z'>,
  candidates: readonly ParkourAnchor[],
  excludeId: string | null
): { anchor: ParkourAnchor; paramT: number } | null {
  let bestDist = BANNER_DETECT_DIST;
  let best: { anchor: ParkourAnchor; paramT: number } | null = null;
  const grabY = player.y + 1.3;

  for (let i = 0; i < candidates.length; i++) {
    const a = candidates[i];
    // STRICT RULE: Existing decorative banners remain decorative unless explicitly opted in!
    if (a.kind !== 'banner' || a.traversalEnabled !== true) continue;
    if (a.id === excludeId) continue;

    const topY = Math.max(a.y1, a.y2);
    const botY = Math.min(a.y1, a.y2) === topY ? topY - Math.max(2.0, a.height) : Math.min(a.y1, a.y2);
    const seg = pointToSegmentDistance3D(player.x, grabY, player.z, a.x1, topY, a.z1, a.x1, botY, a.z1);
    if (seg.distance < bestDist) {
      bestDist = seg.distance;
      best = { anchor: a, paramT: clamp(seg.t, 0.05, 0.95) };
    }
  }
  return best;
}

export function stepBannerHang(
  parkour: ParkourState,
  player: PlayerState,
  anchor: ParkourAnchor,
  input: ParkourInputSnapshot,
  dt: number
): 'continue' | 'jump_off' | 'bottom_release' | 'drop' | 'stamina_empty' {
  if (anchor.kind !== 'banner' || anchor.traversalEnabled !== true) {
    return 'drop';
  }
  if (input.crouchSlideJustPressed) {
    player.vy = -1.5;
    player.grounded = false;
    return 'drop';
  }

  const n = normXZ(anchor.normalX, anchor.normalZ);
  if (input.jumpJustPressed) {
    const wish = computeWishWorld(input);
    const launchX = wish.mag > 0.2 ? wish.x : n.x;
    const launchZ = wish.mag > 0.2 ? wish.z : n.z;
    player.vx = launchX * 5.8;
    player.vy = 6.2;
    player.vz = launchZ * 5.8;
    player.grounded = false;
    return 'jump_off';
  }

  const topY = Math.max(anchor.y1, anchor.y2);
  const botY = Math.min(anchor.y1, anchor.y2) === topY ? topY - Math.max(2.0, anchor.height) : Math.min(anchor.y1, anchor.y2);
  const bannerLen = Math.max(1.2, topY - botY);

  // Controlled downward slide (holding down accelerates slide; neutral holds steady glide)
  const targetSlide = input.moveForward < -0.2 ? BANNER_SLIDE_SPEED_MAX : BANNER_SLIDE_SPEED_MIN * 2.1;
  parkour.bannerSlideSpeed += (targetSlide - parkour.bannerSlideSpeed) * Math.min(1, dt * 8);
  parkour.bannerParamT += (parkour.bannerSlideSpeed / bannerLen) * dt;

  parkour.stamina = Math.max(0, parkour.stamina - BANNER_STAMINA_DRAIN * dt);
  if (parkour.stamina <= 0) {
    player.vy = -1.2;
    player.grounded = false;
    return 'stamina_empty';
  }

  const handY = topY - parkour.bannerParamT * bannerLen;
  player.x = anchor.x1 + n.x * BANNER_STANDOFF;
  player.y = handY - 1.35;
  player.z = anchor.z1 + n.z * BANNER_STANDOFF;
  player.vx = 0;
  player.vy = -parkour.bannerSlideSpeed;
  player.vz = 0;
  player.yaw = facingYawFromNormal(n.x, n.z);
  player.grounded = false;
  player.moveSpeed = parkour.bannerSlideSpeed;
  parkour.progress = clamp(parkour.bannerParamT, 0, 1);

  if (parkour.bannerParamT >= 1.0) {
    player.vy = -1.8;
    return 'bottom_release';
  }
  return 'continue';
}

// ---------------------------------------------------------------------------
// 5. Chain Swinging (Stable Damped Pendulum + Visual Link Sync)
// ---------------------------------------------------------------------------

export interface ChainLinkPoint {
  x: number;
  y: number;
  z: number;
}

/**
 * Computes exact world-space positions of visual chain links synchronized
 * with the authoritative pendulum physics state.
 */
export function computeChainLinkPositions(
  pivotX: number,
  pivotY: number,
  pivotZ: number,
  axisX: number,
  axisZ: number,
  swingAngle: number,
  length: number,
  segmentCount = 8
): ChainLinkPoint[] {
  const count = Math.max(2, Math.floor(segmentCount));
  const dir = normXZ(axisX, axisZ);
  const sinA = Math.sin(swingAngle);
  const cosA = Math.cos(swingAngle);
  const pts: ChainLinkPoint[] = [];
  for (let i = 0; i <= count; i++) {
    const f = i / count;
    const r = length * f;
    pts.push({
      x: pivotX + dir.x * sinA * r,
      y: pivotY - cosA * r,
      z: pivotZ + dir.z * sinA * r,
    });
  }
  return pts;
}

export function findNearestChainAnchor(
  player: Pick<PlayerState, 'x' | 'y' | 'z'>,
  candidates: readonly ParkourAnchor[],
  excludeId: string | null,
  maxDist = CHAIN_DETECT_DIST
): { anchor: ParkourAnchor; pivotX: number; pivotY: number; pivotZ: number; length: number } | null {
  let bestDist = maxDist;
  let best: { anchor: ParkourAnchor; pivotX: number; pivotY: number; pivotZ: number; length: number } | null = null;
  const handY = player.y + 1.4;

  for (let i = 0; i < candidates.length; i++) {
    const a = candidates[i];
    if (a.kind !== 'chain' || a.id === excludeId) continue;

    // Support endpoints stored in either order (top->bottom OR bottom->top)
    const useEnd2AsTop = a.y2 >= a.y1;
    const pivotX = useEnd2AsTop ? a.x2 : a.x1;
    const pivotY = Math.max(a.y1, a.y2);
    const pivotZ = useEnd2AsTop ? a.z2 : a.z1;

    const seg = pointToSegmentDistance3D(player.x, handY, player.z, a.x1, a.y1, a.z1, a.x2, a.y2, a.z2);
    if (seg.distance < bestDist) {
      bestDist = seg.distance;
      best = {
        anchor: a,
        pivotX,
        pivotY,
        pivotZ,
        length: clamp(pivotY - handY, 1.5, Math.max(2.0, a.height)),
      };
    }
  }
  return best;
}

export function findReachableNextChain(
  current: ParkourAnchor,
  releaseX: number,
  releaseY: number,
  releaseZ: number,
  candidates: readonly ParkourAnchor[]
): { anchor: ParkourAnchor; pivotX: number; pivotY: number; pivotZ: number; length: number } | null {
  if (!current.linkedAnchorIds || current.linkedAnchorIds.length === 0) return null;
  const allowed = new Set(current.linkedAnchorIds);
  let bestDist = CHAIN_TRANSFER_MAX_DIST;
  let best: { anchor: ParkourAnchor; pivotX: number; pivotY: number; pivotZ: number; length: number } | null = null;

  for (let i = 0; i < candidates.length; i++) {
    const a = candidates[i];
    if (a.kind !== 'chain' || !allowed.has(a.id) || a.id === current.id) continue;
    const useEnd2AsTop = a.y2 >= a.y1;
    const pivotX = useEnd2AsTop ? a.x2 : a.x1;
    const pivotY = Math.max(a.y1, a.y2);
    const pivotZ = useEnd2AsTop ? a.z2 : a.z1;
    const d = Math.hypot(releaseX - pivotX, releaseY - (pivotY - a.height * 0.5), releaseZ - pivotZ);
    if (d < bestDist) {
      bestDist = d;
      best = {
        anchor: a,
        pivotX,
        pivotY,
        pivotZ,
        length: clamp(a.height * 0.65, 1.6, Math.max(2.0, a.height)),
      };
    }
  }
  return best;
}

export function stepChainSwing(
  parkour: ParkourState,
  player: PlayerState,
  anchor: ParkourAnchor,
  candidates: readonly ParkourAnchor[],
  input: ParkourInputSnapshot,
  dt: number
): { status: 'continue' | 'release' | 'transfer' | 'drop'; nextChain?: { anchor: ParkourAnchor; pivotX: number; pivotY: number; pivotZ: number; length: number } } {
  if (input.crouchSlideJustPressed) {
    player.vy = -1.2;
    player.grounded = false;
    return { status: 'drop' };
  }

  const wish = computeWishWorld(input);
  const axis = normXZ(parkour.swingAxisX, parkour.swingAxisZ);
  const pumpInput = wish.x * axis.x + wish.z * axis.z;

  // Damped pendulum integration with strict clamps to guarantee numerical stability
  const safeDt = Math.min(dt, 0.05);
  const gravAlpha = -(CHAIN_GRAVITY / Math.max(1.2, parkour.swingLength)) * Math.sin(parkour.swingAngle);
  const pumpAlpha = pumpInput * CHAIN_PUMP_ACCEL;
  parkour.swingAngularVel += (gravAlpha + pumpAlpha) * safeDt;
  parkour.swingAngularVel *= Math.pow(CHAIN_DAMPING, safeDt * 60);
  parkour.swingAngularVel = clamp(parkour.swingAngularVel, -CHAIN_MAX_ANGULAR_VEL, CHAIN_MAX_ANGULAR_VEL);
  parkour.swingAngle = clamp(parkour.swingAngle + parkour.swingAngularVel * safeDt, -CHAIN_MAX_ANGLE, CHAIN_MAX_ANGLE);

  // Soft restitution at max angle so chains never spike wildly
  if (Math.abs(parkour.swingAngle) >= CHAIN_MAX_ANGLE - 1e-4) {
    parkour.swingAngularVel *= -0.15;
  }

  const endPts = computeChainLinkPositions(
    parkour.swingPivotX,
    parkour.swingPivotY,
    parkour.swingPivotZ,
    axis.x,
    axis.z,
    parkour.swingAngle,
    parkour.swingLength,
    1
  );
  const hand = endPts[endPts.length - 1];
  player.x = hand.x;
  player.y = hand.y - 1.4;
  player.z = hand.z;
  player.yaw = Math.atan2(axis.x, axis.z);
  player.grounded = false;

  const tanSpeed = parkour.swingAngularVel * parkour.swingLength;
  const vx = axis.x * Math.cos(parkour.swingAngle) * tanSpeed;
  const vy = Math.sin(parkour.swingAngle) * tanSpeed;
  const vz = axis.z * Math.cos(parkour.swingAngle) * tanSpeed;
  player.vx = vx;
  player.vy = vy;
  player.vz = vz;
  player.moveSpeed = Math.hypot(vx, vz);

  if (input.jumpJustPressed) {
    // Check authored chain-to-chain transfer first
    if (input.parkourHeld) {
      const next = findReachableNextChain(anchor, hand.x + axis.x * 1.4, hand.y, hand.z + axis.z * 1.4, candidates);
      if (next) {
        return { status: 'transfer', nextChain: next };
      }
    }
    const launchBoost = CHAIN_RELEASE_SPEED_SCALE;
    player.vx = vx * launchBoost + wish.x * 2.4;
    player.vy = Math.max(5.8, Math.abs(vy) * 0.9 + 4.4);
    player.vz = vz * launchBoost + wish.z * 2.4;
    return { status: 'release' };
  }
  return { status: 'continue' };
}

// ---------------------------------------------------------------------------
// 6. Climbing Tools (Strictly Designated tool_surface Anchors)
// ---------------------------------------------------------------------------

export function canAttachClimbingTool(
  anchor: ParkourAnchor,
  availableToolIds: readonly string[]
): { allowed: boolean; toolId: string | null; reason?: string } {
  if (anchor.kind !== 'tool_surface') {
    return { allowed: false, toolId: null, reason: 'not_tool_surface' };
  }
  const reqId = anchor.requiredToolId ?? 'climbing_pick';
  const def = CLIMBING_TOOL_REGISTRY[reqId];
  if (!def) {
    return { allowed: false, toolId: null, reason: 'unknown_tool' };
  }
  if (!availableToolIds.includes(reqId)) {
    return { allowed: false, toolId: null, reason: 'tool_missing' };
  }
  if (!def.compatibleSurfaces.includes(anchor.surface)) {
    return { allowed: false, toolId: null, reason: 'incompatible_surface' };
  }
  return { allowed: true, toolId: reqId };
}

export function findNearestToolSurface(
  player: Pick<PlayerState, 'x' | 'y' | 'z'>,
  candidates: readonly ParkourAnchor[],
  availableToolIds: readonly string[],
  excludeId: string | null
): { anchor: ParkourAnchor; t: number; toolId: string } | null {
  let bestDist = TOOL_DETECT_DIST;
  let best: { anchor: ParkourAnchor; t: number; toolId: string } | null = null;
  const handY = player.y + 1.35;

  for (let i = 0; i < candidates.length; i++) {
    const a = candidates[i];
    if (a.kind !== 'tool_surface' || a.id === excludeId) continue;
    const check = canAttachClimbingTool(a, availableToolIds);
    if (!check.allowed || !check.toolId) continue;

    const seg = pointToSegmentDistance3D(player.x, handY, player.z, a.x1, a.y1, a.z1, a.x2, a.y2, a.z2);
    if (seg.distance < bestDist) {
      bestDist = seg.distance;
      best = { anchor: a, t: seg.t, toolId: check.toolId };
    }
  }
  return best;
}

export function stepToolClimb(
  parkour: ParkourState,
  player: PlayerState,
  anchor: ParkourAnchor,
  input: ParkourInputSnapshot,
  env: CollisionEnv,
  dt: number
): 'continue' | 'jump_off' | 'drop' | 'stamina_empty' {
  const toolDef = parkour.activeToolId ? CLIMBING_TOOL_REGISTRY[parkour.activeToolId] : null;
  if (!toolDef || anchor.kind !== 'tool_surface') {
    return 'drop';
  }
  if (input.crouchSlideJustPressed) {
    player.vy = -1.2;
    player.grounded = false;
    return 'drop';
  }
  if (input.jumpJustPressed) {
    const n = normXZ(anchor.normalX, anchor.normalZ);
    const wish = computeWishWorld(input);
    player.vx = wish.x * 3.8 + n.x * 2.2;
    player.vy = 6.4;
    player.vz = wish.z * 3.8 + n.z * 2.2;
    player.grounded = false;
    return 'jump_off';
  }

  const moving = Math.hypot(input.moveRight, input.moveForward) > 0.2;
  parkour.stamina = Math.max(
    0,
    parkour.stamina - TOOL_STAMINA_DRAIN * toolDef.staminaMultiplier * (moving ? 1.0 : 0.35) * dt
  );
  if (parkour.stamina <= 0) {
    player.vy = -0.9;
    player.grounded = false;
    return 'stamina_empty';
  }

  const n = normXZ(anchor.normalX, anchor.normalZ);
  const segLen = Math.max(0.3, Math.hypot(anchor.x2 - anchor.x1, anchor.y2 - anchor.y1, anchor.z2 - anchor.z1));
  const yDir = anchor.y2 >= anchor.y1 ? 1 : -1;
  const speed = TOOL_CLIMB_SPEED * toolDef.speedMultiplier;
  const nextT = clamp(parkour.anchorParamT + ((input.moveForward * yDir * speed) / segLen) * dt, 0, 1);

  const tx = anchor.x1 + (anchor.x2 - anchor.x1) * nextT + n.x * HANDHOLD_STANDOFF;
  const ty = anchor.y1 + (anchor.y2 - anchor.y1) * nextT - 1.35;
  const tz = anchor.z1 + (anchor.z2 - anchor.z1) * nextT + n.z * HANDHOLD_STANDOFF;
  if (
    isPositionClearOfObstacles(
      tx,
      ty,
      tz,
      DEFAULT_CAPSULE_RADIUS * 0.72,
      DEFAULT_CAPSULE_HEIGHT * 0.9,
      env.boxes,
      env.cylinders
    )
  ) {
    parkour.anchorParamT = nextT;
    player.x = tx;
    player.y = ty;
    player.z = tz;
  }
  player.vx = 0;
  player.vy = 0;
  player.vz = 0;
  player.grounded = false;
  player.yaw = facingYawFromNormal(n.x, n.z);
  player.moveSpeed = Math.abs(input.moveForward) * speed;
  parkour.climbMoveY = input.moveForward;
  return 'continue';
}

// ---------------------------------------------------------------------------
// 7. Precision & Long Jumps (with Reachability Projection & Late-Save Catch)
// ---------------------------------------------------------------------------

export interface LongJumpPlan {
  dirX: number;
  dirZ: number;
  vx: number;
  vy: number;
  vz: number;
  projectedDistance: number;
  landingX: number;
  landingY: number | null;
  landingZ: number;
  reachable: boolean;
}

export function calculateLongJumpPlan(
  player: Pick<PlayerState, 'x' | 'y' | 'z' | 'yaw'>,
  dirX: number,
  dirZ: number,
  env: CollisionEnv
): LongJumpPlan {
  const dir = normXZ(dirX, dirZ);
  const flightTime = (2 * LONG_JUMP_VERT_SPEED) / LONG_JUMP_GRAVITY;
  const projectedDistance = LONG_JUMP_HORIZ_SPEED * flightTime;
  const landingX = player.x + dir.x * projectedDistance;
  const landingZ = player.z + dir.z * projectedDistance;
  const landingY = env.groundSampleFn(landingX, player.y + 1.2, landingZ);
  const clear =
    landingY !== null &&
    isPositionClearOfObstacles(
      landingX,
      landingY,
      landingZ,
      DEFAULT_CAPSULE_RADIUS * 0.85,
      DEFAULT_CAPSULE_HEIGHT,
      env.boxes,
      env.cylinders
    );
  return {
    dirX: dir.x,
    dirZ: dir.z,
    vx: dir.x * LONG_JUMP_HORIZ_SPEED,
    vy: LONG_JUMP_VERT_SPEED,
    vz: dir.z * LONG_JUMP_HORIZ_SPEED,
    projectedDistance,
    landingX,
    landingY,
    landingZ,
    reachable: Boolean(clear && landingY !== null && landingY <= player.y + 2.2 && landingY >= player.y - 6.0),
  };
}

export function findLateSaveLedgeCatch(
  player: Pick<PlayerState, 'x' | 'y' | 'z'>,
  candidates: readonly ParkourAnchor[],
  maxDist = 1.45
): { anchor: ParkourAnchor; t: number } | null {
  let bestDist = maxDist;
  let best: { anchor: ParkourAnchor; t: number } | null = null;
  const handY = player.y + 1.45;
  for (let i = 0; i < candidates.length; i++) {
    const a = candidates[i];
    if (a.kind !== 'ledge' && a.kind !== 'handhold' && a.kind !== 'crack') continue;
    const seg = pointToSegmentDistance3D(player.x, handY, player.z, a.x1, a.y1, a.z1, a.x2, a.y2, a.z2);
    if (seg.distance < bestDist) {
      bestDist = seg.distance;
      best = { anchor: a, t: seg.t };
    }
  }
  return best;
}

export function stepLongJump(
  parkour: ParkourState,
  player: PlayerState,
  candidates: readonly ParkourAnchor[],
  env: CollisionEnv,
  dt: number
): { status: 'airborne' | 'landed' | 'late_save'; saveAnchor?: ParkourAnchor; saveT?: number } {
  // Real ballistic integration — NEVER teleports to landing spot!
  player.vy -= LONG_JUMP_GRAVITY * dt;
  const nextX = player.x + player.vx * dt;
  const nextY = player.y + player.vy * dt;
  const nextZ = player.z + player.vz * dt;

  // Collision check against walls mid-flight
  const clear = isPositionClearOfObstacles(
    nextX,
    nextY,
    nextZ,
    DEFAULT_CAPSULE_RADIUS * 0.85,
    DEFAULT_CAPSULE_HEIGHT,
    env.boxes,
    env.cylinders
  );
  if (clear) {
    player.x = nextX;
    player.z = nextZ;
  } else {
    player.vx *= -0.15;
    player.vz *= -0.15;
  }
  player.y = nextY;
  player.grounded = false;
  parkour.progress = clamp(parkour.phaseTimer / Math.max(0.1, LONG_JUMP_DURATION), 0, 1);

  // Check ground landing
  const gY = env.groundSampleFn(player.x, player.y + 0.5, player.z);
  if (gY !== null && player.vy <= 0 && player.y <= gY + 0.08) {
    player.y = gY;
    player.vy = 0;
    player.grounded = true;
    return { status: 'landed' };
  }

  // Physically reachable late-save ledge catch near apex/descent
  if (player.vy < 1.2 && parkour.lateSaveWindowTimer > 0) {
    parkour.lateSaveWindowTimer = Math.max(0, parkour.lateSaveWindowTimer - dt);
    const save = findLateSaveLedgeCatch(player, candidates);
    if (save) {
      return { status: 'late_save', saveAnchor: save.anchor, saveT: save.t };
    }
  }

  if (parkour.phaseTimer >= LONG_JUMP_DURATION * 1.45) {
    return { status: 'landed' };
  }
  return { status: 'airborne' };
}

// ---------------------------------------------------------------------------
// 8. Analytical Two-Bone IK Solver & Parkour IK Target Generator
// ---------------------------------------------------------------------------

export interface TwoBoneIkSolution {
  /** Pitch angle of upper segment (radians) relative to rest downward vector */
  upperPitch: number;
  /** Roll/splay angle of upper segment (radians) */
  upperRoll: number;
  /** Bend angle of lower segment (elbow/knee hinge, radians) */
  hingeAngle: number;
  /** True when target was inside max reach without clamping */
  withinReach: boolean;
}

/**
 * Closed-form law-of-cosines two-bone IK solver usable on any humanoid arm or leg
 * (Laringa, Mota Khassi, Chawn). Produces strictly finite angles even at full stretch.
 */
export function solveTwoBoneIkAngles(
  localTargetX: number,
  localTargetY: number,
  localTargetZ: number,
  upperLen: number,
  lowerLen: number,
  bendSign: 1 | -1
): TwoBoneIkSolution {
  const maxReach = Math.max(0.05, upperLen + lowerLen - 0.015);
  const minReach = Math.max(0.05, Math.abs(upperLen - lowerLen) + 0.02);
  const rawDist = Math.hypot(localTargetX, localTargetY, localTargetZ);
  const withinReach = rawDist >= minReach && rawDist <= maxReach;
  const dist = clamp(rawDist, minReach, maxReach);

  // Direction pitch/roll toward target relative to -Y rest axis
  const horiz = Math.hypot(localTargetX, localTargetZ);
  const basePitch = Math.atan2(horiz, Math.max(0.001, -localTargetY)) * (localTargetZ >= 0 ? -1 : 1);
  const upperRoll = Math.atan2(localTargetX, Math.max(0.08, Math.abs(localTargetY)));

  // Law of cosines for triangle (upperLen, lowerLen, dist)
  const cosShoulder = clamp(
    (upperLen * upperLen + dist * dist - lowerLen * lowerLen) / (2 * upperLen * dist),
    -1,
    1
  );
  const cosHinge = clamp(
    (upperLen * upperLen + lowerLen * lowerLen - dist * dist) / (2 * upperLen * lowerLen),
    -1,
    1
  );
  const shoulderOffset = Math.acos(cosShoulder) * bendSign;
  const hingeAngle = (Math.PI - Math.acos(cosHinge)) * bendSign;

  return {
    upperPitch: basePitch - shoulderOffset,
    upperRoll,
    hingeAngle,
    withinReach,
  };
}

/**
 * Computes world-space hand & foot IK targets driven by authoritative parkour state.
 * Visual rigs consume these without ever feeding back into collision/physics truth.
 */
export function computeParkourIkTargets(
  parkour: ParkourState,
  player: Pick<PlayerState, 'x' | 'y' | 'z' | 'yaw'>,
  profile: HeroParkourVisualProfile
): void {
  const active =
    parkour.mode === 'handhold_climb' ||
    parkour.mode === 'corner_wrap' ||
    parkour.mode === 'chimney_climb' ||
    parkour.mode === 'banner_hang' ||
    parkour.mode === 'chain_swing' ||
    parkour.mode === 'tool_climb' ||
    parkour.mode === 'ledge_hang' ||
    parkour.mode === 'ledge_shimmy' ||
    parkour.mode === 'cliff_climb';

  if (!active) {
    parkour.ikWeight = 0;
    return;
  }

  const rightX = Math.cos(player.yaw);
  const rightZ = -Math.sin(player.yaw);
  const fwdX = -Math.sin(player.yaw);
  const fwdZ = -Math.cos(player.yaw);
  const sw = profile.shoulderHalfWidth;

  parkour.ikWeight = 1.0;

  if (parkour.mode === 'chain_swing') {
    parkour.ikLeftHandX = player.x - rightX * 0.08;
    parkour.ikLeftHandY = player.y + 1.48;
    parkour.ikLeftHandZ = player.z - rightZ * 0.08;
    parkour.ikRightHandX = player.x + rightX * 0.08;
    parkour.ikRightHandY = player.y + 1.38;
    parkour.ikRightHandZ = player.z + rightZ * 0.08;
  } else if (parkour.mode === 'chimney_climb') {
    const spread = Math.max(0.28, parkour.chimneyShaftWidth * 0.42);
    parkour.ikLeftHandX = player.x - fwdX * spread;
    parkour.ikLeftHandY = player.y + 1.32;
    parkour.ikLeftHandZ = player.z - fwdZ * spread;
    parkour.ikRightHandX = player.x + fwdX * spread;
    parkour.ikRightHandY = player.y + 1.24;
    parkour.ikRightHandZ = player.z + fwdZ * spread;
  } else {
    const wallReach = parkour.mode === 'banner_hang' ? 0.24 : 0.34;
    const altBob = Math.sin(parkour.phaseTimer * 7.5) * 0.08 * Math.min(1, Math.abs(parkour.climbMoveY) + Math.abs(parkour.shimmyDir));
    parkour.ikLeftHandX = player.x - rightX * sw + fwdX * wallReach;
    parkour.ikLeftHandY = player.y + 1.42 + altBob;
    parkour.ikLeftHandZ = player.z - rightZ * sw + fwdZ * wallReach;
    parkour.ikRightHandX = player.x + rightX * sw + fwdX * wallReach;
    parkour.ikRightHandY = player.y + 1.42 - altBob;
    parkour.ikRightHandZ = player.z + rightZ * sw + fwdZ * wallReach;
  }

  parkour.ikLeftFootX = player.x - rightX * (sw * 0.72) + fwdX * 0.22;
  parkour.ikLeftFootY = player.y + 0.16;
  parkour.ikLeftFootZ = player.z - rightZ * (sw * 0.72) + fwdZ * 0.22;
  parkour.ikRightFootX = player.x + rightX * (sw * 0.72) + fwdX * 0.22;
  parkour.ikRightFootY = player.y + 0.24;
  parkour.ikRightFootZ = player.z + rightZ * (sw * 0.72) + fwdZ * 0.22;
}
