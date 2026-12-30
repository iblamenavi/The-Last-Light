import {
  DEFAULT_CAPSULE_HEIGHT,
  DEFAULT_CAPSULE_RADIUS,
  DEFAULT_CROUCH_HEIGHT,
  DEFAULT_ROLL_HEIGHT,
  DEFAULT_SLIDE_HEIGHT,
  type ParkourAnchor,
  type ParkourInputSnapshot,
  type ParkourMode,
  type ParkourState,
} from './parkourTypes';
import {
  pointToSegmentDistance3D,
  probeActorSurroundings,
  raycastWorldGeometry,
  resolveCircleVsBoxWithContact,
  resolveCircleVsCylinderWithContact,
  type ActorProbeReport,
  type SpatialGrid2D,
} from './spatialProbes';
import type { FallRulesConfig } from './lifeCycle';
import type { PlayableHeroId } from './characters/heroController';
import { getHeroParkourProfile, type CoopGameplayEvent } from './coopFoundation';
import {
  calculateLongJumpPlan,
  computeParkourIkTargets,
  findNearestChainAnchor,
  findNearestChimney,
  findNearestHandholdOrCrack,
  findNearestToolSurface,
  findNearestTraversalBanner,
  LONG_JUMP_DURATION,
  LONG_JUMP_LATE_SAVE_WINDOW,
  LONG_JUMP_MIN_SPRINT_SPEED,
  sampleHandholdPoint,
  stepBannerHang,
  stepChainSwing,
  stepChimneyClimb,
  stepCornerWrap,
  stepHandholdClimb,
  stepLongJump,
  stepToolClimb,
  type CollisionEnv,
} from './parkourAdvancedMechanics';
import type { BoxCollider, CylinderCollider, PlayerState } from './types';

/**
 * Pure Headless Parkour Controller — Milestone 2, Phase 2.3
 *
 * Implements real, collision-validated Prince of Persia: The Two Thrones–style
 * ground, vertical, and aerial parkour mechanics:
 *   Phase 2.2:
 *     - Crouch & Sprint-to-Slide (dynamic capsule resize, momentum, friction, headroom checks)
 *     - Landing Roll (fall-height-aware recovery with momentum preservation & fall damage mitigation)
 *     - Vaulting (registered vaultable anchors, landing clearance checks, smooth arc over obstacle)
 *     - Ledge Grab, Hang, Shimmy & Climb-Up (connected ledge seams, endpoint clamping, headroom checks)
 *     - Cliff Climbing (vertical + lateral climb, stamina drain, safe release, top mantle)
 *     - Contextual Backflip (real backward jump arc + full 360° pitch rotation before landing)
 *   Phase 2.3:
 *     - Wall Running (left/right horizontal + upward vertical, duration cap, stamina, body tilt)
 *     - Wall-to-Wall Jumps (opposing-wall rebound detection, momentum, coyote grace window)
 *     - Pillar Parkour (rim grab, stable perch, aimed precision jumps between anchors)
 *     - Beam Traversal (narrow beam balance with sway/fall + underside hang/shimmy/climb-up)
 *     - Pole & Rope Swinging (true pendulum ODE, momentum transfer, tangential release)
 *     - Window Pass-Through (validated opening transit with capsule shrink & exit clearance)
 *
 * Zero Three.js/DOM imports so every maneuver is unit-tested deterministically with node:test
 * and kept per-player serializable for future 3-human-player cooperative sync.
 */

export const PARKOUR_STAMINA_REGEN_GROUND = 36;
export const PARKOUR_STAMINA_REGEN_AIR = 8;

// Crouch & Slide constants
export const CROUCH_MOVE_SPEED = 2.65;
export const SLIDE_MIN_ENTRY_SPEED = 4.4;
export const SLIDE_BURST_SPEED = 8.45;
export const SLIDE_FRICTION_DECEL = 7.2;
export const SLIDE_END_SPEED = 2.1;
export const SLIDE_MAX_DURATION = 0.82;
export const SLIDE_COOLDOWN_DURATION = 0.34;

// Landing Roll constants
export const ROLL_MIN_FALL_HEIGHT = 2.6;
export const ROLL_MAX_FALL_HEIGHT = 18.4; // below FATAL_FALL_HEIGHT (18.5)
export const ROLL_DURATION = 0.52;
export const ROLL_CARRY_SPEED_MIN = 4.2;
export const ROLL_CARRY_SPEED_MAX = 8.1;

// Vault constants
export const VAULT_MAX_APPROACH_DIST = 2.15;
export const VAULT_MAX_HEIGHT = 1.65;
export const VAULT_DURATION = 0.44;
export const VAULT_EXIT_SPEED = 6.2;

// Ledge Grab / Hang / Shimmy / Climb constants
export const LEDGE_GRAB_HORIZONTAL_DIST = 1.38;
export const LEDGE_GRAB_VERTICAL_TOLERANCE = 1.15;
export const LEDGE_HANG_OFFSET = 0.42;
export const LEDGE_HANG_DROP = 1.48;
export const LEDGE_GRAB_DURATION = 0.16;
export const LEDGE_SHIMMY_SPEED = 2.05;
export const LEDGE_CLIMB_DURATION = 0.58;
export const LEDGE_CORNER_WRAP_DURATION = 0.34;
export const LEDGE_CORNER_WRAP_ARC = 0.24;
export const PILLAR_CLIMB_DURATION = 0.52;
export const BEAM_CLIMB_DURATION = 0.5;
export const LEDGE_CONNECT_DIST = 1.05;
export const LEDGE_CLIMB_STAMINA_COST = 8;

// Cliff Climbing constants
export const CLIFF_GRAB_DIST = 1.45;
export const CLIFF_FACE_OFFSET = 0.44;
export const CLIFF_CLIMB_UP_SPEED = 2.25;
export const CLIFF_CLIMB_DOWN_SPEED = 2.45;
export const CLIFF_CLIMB_SIDE_SPEED = 1.55;
export const CLIFF_STAMINA_DRAIN_CLIMB = 13.5;
export const CLIFF_STAMINA_DRAIN_HOLD = 3.2;

// Backflip constants
export const BACKFLIP_DURATION = 0.66;
export const BACKFLIP_HORIZ_SPEED = 5.4;
export const BACKFLIP_JUMP_VELOCITY = 7.9;
export const BACKFLIP_GRAVITY = 21.5;

// Phase 2.3: Wall Run & Wall-to-Wall Jump constants
export const WALL_RUN_DETECT_DIST = 1.28;
export const WALL_RUN_MIN_SPEED = 4.2;
export const WALL_RUN_SPEED = 7.4;
export const WALL_RUN_MAX_DURATION = 1.65;
export const WALL_RUN_STAMINA_DRAIN = 11.0;
export const WALL_RUN_UP_SPEED = 5.4;
export const WALL_RUN_UP_DURATION = 0.85;
export const WALL_RUN_OFFSET = 0.48;
export const WALL_SLIDE_MAX_FALL = 2.6;
export const WALL_COYOTE_DURATION = 0.22;
export const WALL_JUMP_OUT_SPEED = 5.8;
export const WALL_JUMP_TANGENT_SPEED = 3.6;
export const WALL_JUMP_UP_VEL = 8.6;
export const WALL_JUMP_DURATION = 0.28;
export const WALL_JUMP_STAMINA_COST = 10;

// Phase 2.3: Pillar Parkour constants
export const PILLAR_GRAB_MARGIN = 1.05;
export const PILLAR_TOP_SNAP_HEIGHT = 0.72;
export const PILLAR_GRAB_DURATION = 0.16;
export const PILLAR_PRECISION_JUMP_VEL = 8.4;
export const PILLAR_PRECISION_SPEED = 6.2;
export const PILLAR_PERCH_STAMINA_REGEN = 18;

// Phase 2.3: Beam Balance & Hang constants
export const BEAM_BALANCE_SPEED = 2.95;
export const BEAM_HANG_SHIMMY_SPEED = 2.1;
export const BEAM_SWAY_DRIFT = 0.82;
export const BEAM_SWAY_CORRECT = 2.45;
export const BEAM_HANG_DROP = 1.48;
export const BEAM_HANG_STAMINA_HOLD = 3.0;
export const BEAM_HANG_STAMINA_MOVE = 9.0;
export const BEAM_JUMP_UP_VEL = 7.8;
export const BEAM_JUMP_FWD_SPEED = 5.6;

// Phase 2.3: Pendulum Pole & Rope Swing constants
export const SWING_GRAVITY = 19.6;
export const SWING_DAMPING = 0.26;
export const SWING_PUMP_ACCEL = 6.5;
export const SWING_MAX_ANGLE = 1.32;
export const SWING_MAX_OMEGA = 5.2;
export const SWING_STAMINA_DRAIN = 5.0;
export const SWING_RELEASE_BOOST_Y = 3.4;
export const SWING_CLIMB_SPEED = 1.65;
export const POLE_SWING_RADIUS = 1.65;
export const POLE_DETECT_DIST = 1.55;
export const ROPE_DETECT_DIST = 1.45;

// Phase 2.3: Window Pass-Through constants
export const WINDOW_DETECT_DIST = 1.65;
export const WINDOW_VERT_TOLERANCE = 1.45;
export const WINDOW_TRAVERSE_DURATION = 0.56;
export const WINDOW_CAPSULE_HEIGHT = 0.78;
export const WINDOW_EXIT_OFFSET = 1.35;
export const WINDOW_EXIT_SPEED = 4.6;

const PARKOUR_GRAVITY = 24.0;
const ANCHOR_QUERY_RADIUS = 4.2;
const BODY_COM_Y = 0.85;

export type ParkourEventKind =
  | 'slide_start'
  | 'crouch_start'
  | 'roll_start'
  | 'vault_start'
  | 'ledge_grab'
  | 'ledge_shimmy_step'
  | 'ledge_climb'
  | 'cliff_grab'
  | 'climb_handhold'
  | 'backflip_start'
  | 'wall_run_start'
  | 'wall_jump'
  | 'pillar_grab'
  | 'pillar_perch'
  | 'beam_mount'
  | 'beam_hang'
  | 'swing_grab'
  | 'swing_release'
  | 'window_traverse'
  | 'handhold_grab'
  | 'corner_wrap_start'
  | 'corner_wrap_complete'
  | 'chimney_grab'
  | 'chimney_push'
  | 'banner_grab'
  | 'banner_release'
  | 'chain_grab'
  | 'chain_release'
  | 'chain_transfer'
  | 'tool_attach'
  | 'tool_release'
  | 'long_jump_start'
  | 'long_jump_late_save'
  | 'parkour_cancel'
  | 'stamina_empty';

export interface ParkourStepContext {
  boxes: readonly BoxCollider[];
  cylinders: readonly CylinderCollider[];
  groundSampleFn?: (x: number, currentY: number, z: number) => number;
  anchorGrid?: SpatialGrid2D<ParkourAnchor>;
  /** Explicit anchor array fallback (useful for unit tests without a pre-built grid) */
  anchors?: readonly ParkourAnchor[];
  /** World bounds clamp (optional) */
  bounds?: { minX: number; maxX: number; minZ: number; maxZ: number };
  /** Just landed from stepPlayerPhysics previous frame */
  justLanded?: boolean;
  /** Fall height measured at touchdown (meters) */
  fallDistance?: number;
  /** True when combat attack/charge owns hero stance */
  combatBusy?: boolean;
  /** Optional per-district fall rules controlling roll mitigation ceiling */
  fallRules?: Readonly<FallRulesConfig>;
  /** Optional hero identity for hero-specific visual IK proportions (physics stay identical) */
  heroId?: PlayableHeroId;
  /** Optional stable owning player id for future 3-player co-op replication */
  ownerPlayerId?: string;
  /** Optional authoritative simulation tick counter for event stamping */
  tick?: number;
  /** Optional equipped climbing tool ids (defaults to parkour.availableToolIds) */
  availableToolIds?: readonly string[];
  /** Optional callback receiving structured co-op gameplay events */
  onCoopEvent?: (ev: CoopGameplayEvent) => void;
}

export interface ParkourStepResult {
  probes: ActorProbeReport;
  /** When true, parkour owns player velocity/position/gravity integration this tick */
  overridePhysics: boolean;
  /** When true, landing roll mitigated non-lethal fall damage */
  rollMitigatesFall: boolean;
  /** When true, parkour consumed input.jumpJustPressed so regular jump must not fire */
  consumedJump: boolean;
  /** True when transitioning between parkour modes */
  modeChanged: boolean;
  /** Discrete one-shot events for SFX / dust particles / telemetry */
  events: ParkourEventKind[];
}

interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface VaultPlan {
  anchor: ParkourAnchor;
  startX: number;
  startY: number;
  startZ: number;
  peakY: number;
  targetX: number;
  targetY: number;
  targetZ: number;
  dirX: number;
  dirZ: number;
  yaw: number;
}

export interface LedgePlacement {
  x: number;
  y: number;
  z: number;
  t: number;
  yaw: number;
  normalX: number;
  normalZ: number;
  topY: number;
}

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

function smoothstep(t: number): number {
  const x = clamp(t, 0, 1);
  return x * x * (3 - 2 * x);
}

function dampVal(cur: number, target: number, lambda: number, dt: number): number {
  return cur + (target - cur) * (1 - Math.exp(-lambda * dt));
}

function normalizeXZ(x: number, z: number): { x: number; z: number; len: number } {
  const len = Math.hypot(x, z);
  if (len < 1e-6) return { x: 0, z: 1, len: 0 };
  return { x: x / len, z: z / len, len };
}

function normalizeAngleRad(a: number): number {
  let out = a;
  while (out > Math.PI) out -= Math.PI * 2;
  while (out < -Math.PI) out += Math.PI * 2;
  return out;
}

function dampAngleRad(cur: number, target: number, lambda: number, dt: number): number {
  const diff = normalizeAngleRad(target - cur);
  return normalizeAngleRad(cur + diff * (1 - Math.exp(-lambda * dt)));
}

function computeWishVector(input: ParkourInputSnapshot): { x: number; z: number; mag: number } {
  let inR = input.moveRight;
  let inF = input.moveForward;
  const rawMag = Math.hypot(inR, inF);
  if (rawMag > 1) {
    inR /= rawMag;
    inF /= rawMag;
  }
  const fwdX = -Math.sin(input.cameraYaw);
  const fwdZ = -Math.cos(input.cameraYaw);
  const rightX = Math.cos(input.cameraYaw);
  const rightZ = -Math.sin(input.cameraYaw);
  const x = fwdX * inF + rightX * inR;
  const z = fwdZ * inF + rightZ * inR;
  return { x, z, mag: Math.min(1, Math.hypot(x, z)) };
}

/**
 * Checks whether an actor standing at (x, y, z) has enough vertical clearance
 * to expand from `currentHeight` up to `targetHeight` without intersecting ceilings/overhangs.
 */
export function hasHeadroomToStand(
  x: number,
  y: number,
  z: number,
  currentHeight: number,
  targetHeight: number,
  radius: number,
  boxes: readonly BoxCollider[],
  cylinders: readonly CylinderCollider[]
): boolean {
  if (targetHeight <= currentHeight + 0.02) return true;
  const need = targetHeight - currentHeight;
  const probeR = radius * 0.72;
  const offsets: ReadonlyArray<[number, number]> = [
    [0, 0],
    [probeR, 0],
    [-probeR, 0],
    [0, probeR],
    [0, -probeR],
  ];

  // Check box AABBs directly for ceilings sitting inside [y + currentHeight, y + targetHeight]
  const minCheckY = y + currentHeight * 0.65;
  const maxCheckY = y + targetHeight;
  for (let i = 0; i < boxes.length; i++) {
    const b = boxes[i];
    if (b.maxY <= minCheckY || b.minY >= maxCheckY) continue;
    // Ignore ground-level boxes whose top is below our waist/current crouch head
    if (b.minY <= y + 0.15 && b.maxY <= y + currentHeight + 0.1) continue;
    const cx = clamp(x, b.minX, b.maxX);
    const cz = clamp(z, b.minZ, b.maxZ);
    const dSq = (x - cx) * (x - cx) + (z - cz) * (z - cz);
    if (dSq < probeR * probeR) return false;
  }

  // Also cast upward rays from top of crouched capsule
  for (let i = 0; i < offsets.length; i++) {
    const [ox, oz] = offsets[i];
    const hit = raycastWorldGeometry(
      x + ox,
      y + currentHeight,
      z + oz,
      0,
      1,
      0,
      need + 0.06,
      boxes,
      cylinders
    );
    if (hit.hit) return false;
  }
  return true;
}

/**
 * Checks whether a capsule centered at (x, y, z) is unobstructed by solid colliders.
 */
export function isPositionClearOfObstacles(
  x: number,
  y: number,
  z: number,
  radius: number,
  height: number,
  boxes: readonly BoxCollider[],
  cylinders: readonly CylinderCollider[]
): boolean {
  const testR = radius * 0.92;
  for (let i = 0; i < boxes.length; i++) {
    const res = resolveCircleVsBoxWithContact(x, z, y, testR, boxes[i], height);
    if (res.collided && res.penetration > 0.05) return false;
  }
  for (let i = 0; i < cylinders.length; i++) {
    const res = resolveCircleVsCylinderWithContact(x, z, y, testR, cylinders[i], height);
    if (res.collided && res.penetration > 0.05) return false;
  }
  return true;
}

function resolveXZCollisions(
  x: number,
  y: number,
  z: number,
  radius: number,
  height: number,
  boxes: readonly BoxCollider[],
  cylinders: readonly CylinderCollider[],
  bounds?: { minX: number; maxX: number; minZ: number; maxZ: number }
): { x: number; z: number; collided: boolean; normalX: number; normalZ: number } {
  let nx = x;
  let nz = z;
  if (bounds) {
    nx = clamp(nx, bounds.minX + radius, bounds.maxX - radius);
    nz = clamp(nz, bounds.minZ + radius, bounds.maxZ - radius);
  }
  let collided = false;
  let hitNx = 0;
  let hitNz = 0;
  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < boxes.length; i++) {
      const r = resolveCircleVsBoxWithContact(nx, nz, y, radius, boxes[i], height);
      if (r.collided) {
        collided = true;
        hitNx = r.normalX;
        hitNz = r.normalZ;
      }
      nx = r.x;
      nz = r.z;
    }
    for (let i = 0; i < cylinders.length; i++) {
      const r = resolveCircleVsCylinderWithContact(nx, nz, y, radius, cylinders[i], height);
      if (r.collided) {
        collided = true;
        hitNx = r.normalX;
        hitNz = r.normalZ;
      }
      nx = r.x;
      nz = r.z;
    }
  }
  return { x: nx, z: nz, collided, normalX: hitNx, normalZ: hitNz };
}

function gatherCandidateAnchors(
  x: number,
  y: number,
  z: number,
  probes: ActorProbeReport,
  ctx: ParkourStepContext
): ParkourAnchor[] {
  if (probes.nearbyAnchors.length > 0 || ctx.anchorGrid) {
    return probes.nearbyAnchors;
  }
  if (!ctx.anchors) return [];
  const out: ParkourAnchor[] = [];
  for (let i = 0; i < ctx.anchors.length; i++) {
    const a = ctx.anchors[i];
    const minY = Math.min(a.y1, a.y2) - 2.0;
    const maxY = Math.max(a.y1, a.y2) + a.height + 2.0;
    if (y < minY || y > maxY) continue;
    const seg = pointToSegmentDistance3D(x, y, z, a.x1, a.y1, a.z1, a.x2, a.y2, a.z2);
    if (seg.distance <= ANCHOR_QUERY_RADIUS + a.radiusOrWidth * 0.5) {
      out.push(a);
    }
  }
  return out;
}

function findAnchorById(id: string | null, candidates: readonly ParkourAnchor[], ctx: ParkourStepContext): ParkourAnchor | null {
  if (!id) return null;
  for (let i = 0; i < candidates.length; i++) {
    if (candidates[i].id === id) return candidates[i];
  }
  if (ctx.anchors) {
    for (let i = 0; i < ctx.anchors.length; i++) {
      if (ctx.anchors[i].id === id) return ctx.anchors[i];
    }
  }
  return null;
}

/** Projects an anchor endpoint along its horizontal normal into the world hang position. */
export function computeLedgePlacement(anchor: ParkourAnchor, rawT: number): LedgePlacement {
  const t = clamp(rawT, 0, 1);
  const segX = anchor.x1 + (anchor.x2 - anchor.x1) * t;
  const segY = anchor.y1 + (anchor.y2 - anchor.y1) * t;
  const segZ = anchor.z1 + (anchor.z2 - anchor.z1) * t;
  const n = normalizeXZ(anchor.normalX, anchor.normalZ);
  // Window anchors store their sill at y1; ledge anchors store top lip at y1
  const topY = segY;
  return {
    x: segX + n.x * LEDGE_HANG_OFFSET,
    y: topY - LEDGE_HANG_DROP,
    z: segZ + n.z * LEDGE_HANG_OFFSET,
    t,
    yaw: Math.atan2(-n.x, -n.z),
    normalX: n.x,
    normalZ: n.z,
    topY,
  };
}

/**
 * Validates whether a `vaultable` anchor can be cleanly vaulted from the player's
 * current position and movement direction, ensuring landing clearance on the far side.
 */
export function validateVaultClearance(
  anchor: ParkourAnchor,
  player: Pick<PlayerState, 'x' | 'y' | 'z' | 'yaw'>,
  approachDirX: number,
  approachDirZ: number,
  ctx: Pick<ParkourStepContext, 'boxes' | 'cylinders' | 'groundSampleFn'>
): VaultPlan | null {
  if (anchor.kind !== 'vaultable') return null;
  if (anchor.height > VAULT_MAX_HEIGHT) return null;
  if (player.y < anchor.y1 - 0.85 || player.y > anchor.y1 + anchor.height + 0.35) return null;

  const seg = pointToSegmentDistance3D(
    player.x,
    anchor.y1,
    player.z,
    anchor.x1,
    anchor.y1,
    anchor.z1,
    anchor.x2,
    anchor.y2,
    anchor.z2
  );
  const horizDist = Math.hypot(player.x - seg.closestX, player.z - seg.closestZ);
  if (horizDist > VAULT_MAX_APPROACH_DIST + anchor.radiusOrWidth * 0.5) return null;

  const n = normalizeXZ(anchor.normalX, anchor.normalZ);
  const toPlayerX = player.x - seg.closestX;
  const toPlayerZ = player.z - seg.closestZ;
  const playerSide = toPlayerX * n.x + toPlayerZ * n.z;
  // Determine crossing direction perpendicular to obstacle axis
  let crossDirX = playerSide >= 0 ? -n.x : n.x;
  let crossDirZ = playerSide >= 0 ? -n.z : n.z;
  if (!anchor.bidirectional && playerSide < 0) {
    return null;
  }

  // Player must be facing/moving generally toward the obstacle
  const appNorm = normalizeXZ(approachDirX, approachDirZ);
  if (appNorm.len < 0.25) {
    const fX = Math.sin(player.yaw);
    const fZ = Math.cos(player.yaw);
    if (fX * crossDirX + fZ * crossDirZ < 0.25) return null;
  } else if (appNorm.x * crossDirX + appNorm.z * crossDirZ < 0.2) {
    return null;
  }

  const exitDist = Math.max(1.05, anchor.radiusOrWidth * 0.5 + 0.78);
  const targetX = seg.closestX + crossDirX * exitDist;
  const targetZ = seg.closestZ + crossDirZ * exitDist;
  const obstacleTopY = anchor.y1 + anchor.height;

  const groundY = ctx.groundSampleFn
    ? ctx.groundSampleFn(targetX, obstacleTopY + 0.5, targetZ)
    : anchor.y1;

  // Reject vaulting into a deep chasm or up onto a high roof
  if (groundY < anchor.y1 - 2.6 || groundY > obstacleTopY + 0.35) {
    return null;
  }

  // Ensure landing spot on opposite side is clear of walls/props
  if (
    !isPositionClearOfObstacles(
      targetX,
      groundY,
      targetZ,
      DEFAULT_CAPSULE_RADIUS * 0.9,
      DEFAULT_CROUCH_HEIGHT,
      ctx.boxes,
      ctx.cylinders
    )
  ) {
    return null;
  }

  // Ensure overhead path over obstacle is unobstructed
  if (
    !isPositionClearOfObstacles(
      seg.closestX,
      obstacleTopY + 0.08,
      seg.closestZ,
      DEFAULT_CAPSULE_RADIUS * 0.7,
      DEFAULT_SLIDE_HEIGHT,
      ctx.boxes,
      ctx.cylinders
    )
  ) {
    return null;
  }

  return {
    anchor,
    startX: player.x,
    startY: player.y,
    startZ: player.z,
    peakY: obstacleTopY + 0.14,
    targetX,
    targetY: groundY,
    targetZ,
    dirX: crossDirX,
    dirZ: crossDirZ,
    yaw: Math.atan2(crossDirX, crossDirZ),
  };
}

/**
 * Validates whether climbing up onto the surface behind a ledge anchor is clear
 * of obstructing walls and ceilings.
 */
export function validateLedgeClimbUp(
  anchor: ParkourAnchor,
  paramT: number,
  ctx: Pick<ParkourStepContext, 'boxes' | 'cylinders' | 'groundSampleFn'>
): Vec3 | null {
  const placement = computeLedgePlacement(anchor, paramT);
  const standX = placement.x - placement.normalX * (LEDGE_HANG_OFFSET + 0.52);
  const standZ = placement.z - placement.normalZ * (LEDGE_HANG_OFFSET + 0.52);
  const ledgeTopY = placement.topY;

  let standY = ledgeTopY;
  if (ctx.groundSampleFn) {
    const sampled = ctx.groundSampleFn(standX, ledgeTopY + 1.2, standZ);
    // Accept landing surface within reasonable lip tolerance
    if (sampled >= ledgeTopY - 1.15 && sampled <= ledgeTopY + 0.65) {
      standY = Math.max(ledgeTopY - 0.35, sampled);
    }
  }

  // Must have clear space to stand on the upper deck
  if (
    !isPositionClearOfObstacles(
      standX,
      standY,
      standZ,
      DEFAULT_CAPSULE_RADIUS * 0.9,
      DEFAULT_CAPSULE_HEIGHT,
      ctx.boxes,
      ctx.cylinders
    )
  ) {
    return null;
  }

  // Headroom check right above the ledge lip during pull-up
  const headHit = raycastWorldGeometry(
    standX,
    ledgeTopY + 0.25,
    standZ,
    0,
    1,
    0,
    DEFAULT_CAPSULE_HEIGHT,
    ctx.boxes,
    ctx.cylinders
  );
  if (headHit.hit) return null;

  return { x: standX, y: standY, z: standZ };
}

/**
 * Searches for a neighboring ledge sharing an endpoint so the player can shimmy
 * smoothly around corners or across abutting segments.
 */
export function findConnectedLedge(
  current: ParkourAnchor,
  endX: number,
  endY: number,
  endZ: number,
  candidates: readonly ParkourAnchor[]
): { anchor: ParkourAnchor; t: number } | null {
  let best: { anchor: ParkourAnchor; t: number; dist: number } | null = null;
  for (let i = 0; i < candidates.length; i++) {
    const a = candidates[i];
    if (a.id === current.id) continue;
    if (a.kind !== 'ledge') continue;
    if (Math.abs(a.y1 - endY) > 0.55) continue;

    const d1 = Math.hypot(a.x1 - endX, a.z1 - endZ);
    const d2 = Math.hypot(a.x2 - endX, a.z2 - endZ);
    if (d1 <= LEDGE_CONNECT_DIST && (!best || d1 < best.dist)) {
      best = { anchor: a, t: 0.04, dist: d1 };
    }
    if (d2 <= LEDGE_CONNECT_DIST && (!best || d2 < best.dist)) {
      best = { anchor: a, t: 0.96, dist: d2 };
    }
  }
  return best ? { anchor: best.anchor, t: best.t } : null;
}

/**
 * Finds the best grabbable ledge (or window exterior sill treated as a ledge handhold
 * in Phase 2.2 — full pass-through window traversal is deferred to Phase 2.3).
 */
export function findNearestGrabbableLedge(
  player: Pick<PlayerState, 'x' | 'y' | 'z' | 'vy'>,
  candidates: readonly ParkourAnchor[],
  excludeId: string | null,
  boxes: readonly BoxCollider[],
  cylinders: readonly CylinderCollider[]
): { anchor: ParkourAnchor; placement: LedgePlacement } | null {
  let bestScore = Infinity;
  let best: { anchor: ParkourAnchor; placement: LedgePlacement } | null = null;

  for (let i = 0; i < candidates.length; i++) {
    const a = candidates[i];
    if (a.kind !== 'ledge' && a.kind !== 'window') continue;
    if (a.id === excludeId) continue;

    const seg = pointToSegmentDistance3D(player.x, a.y1, player.z, a.x1, a.y1, a.z1, a.x2, a.y2, a.z2);
    const n = normalizeXZ(a.normalX, a.normalZ);
    const outDist = (player.x - seg.closestX) * n.x + (player.z - seg.closestZ) * n.z;

    // Must be in front of the ledge face (not buried inside the wall)
    if (outDist < -0.25 || outDist > LEDGE_GRAB_HORIZONTAL_DIST) continue;

    const horizOffSeg = Math.hypot(player.x - seg.closestX, player.z - seg.closestZ);
    if (horizOffSeg > LEDGE_GRAB_HORIZONTAL_DIST + a.radiusOrWidth * 0.5) continue;

    // Player hands reach ~1.72m above feet
    const handY = player.y + 1.65;
    const vertDiff = Math.abs(handY - a.y1);
    if (vertDiff > LEDGE_GRAB_VERTICAL_TOLERANCE) continue;

    const placement = computeLedgePlacement(a, seg.t);
    if (!isPositionClearOfObstacles(placement.x, placement.y, placement.z, DEFAULT_CAPSULE_RADIUS * 0.72, 1.35, boxes, cylinders)) {
      continue;
    }

    const score = horizOffSeg + vertDiff * 1.4;
    if (score < bestScore) {
      bestScore = score;
      best = { anchor: a, placement };
    }
  }
  return best;
}

export function findNearestCliffAnchor(
  player: Pick<PlayerState, 'x' | 'y' | 'z'>,
  candidates: readonly ParkourAnchor[],
  excludeId: string | null
): { anchor: ParkourAnchor; t: number; closestX: number; closestZ: number; nX: number; nZ: number } | null {
  let bestScore = Infinity;
  let best: { anchor: ParkourAnchor; t: number; closestX: number; closestZ: number; nX: number; nZ: number } | null = null;

  for (let i = 0; i < candidates.length; i++) {
    const a = candidates[i];
    if (a.kind !== 'cliff_climb') continue;
    if (a.id === excludeId) continue;

    const seg = pointToSegmentDistance3D(player.x, a.y1, player.z, a.x1, a.y1, a.z1, a.x2, a.y2, a.z2);
    const n = normalizeXZ(a.normalX, a.normalZ);
    const outDist = (player.x - seg.closestX) * n.x + (player.z - seg.closestZ) * n.z;
    if (outDist < -0.35 || outDist > CLIFF_GRAB_DIST + a.radiusOrWidth * 0.45) continue;

    const horizDist = Math.hypot(player.x - seg.closestX, player.z - seg.closestZ);
    if (horizDist > CLIFF_GRAB_DIST + a.radiusOrWidth * 0.5) continue;

    const minY = Math.min(a.y1, a.y2) - 0.5;
    const maxY = Math.max(a.y1, a.y2) + a.height;
    if (player.y < minY || player.y > maxY) continue;

    if (horizDist < bestScore) {
      bestScore = horizDist;
      best = { anchor: a, t: seg.t, closestX: seg.closestX, closestZ: seg.closestZ, nX: n.x, nZ: n.z };
    }
  }
  return best;
}

function enterMode(parkour: ParkourState, next: ParkourMode, events: ParkourEventKind[], ev?: ParkourEventKind): void {
  parkour.mode = next;
  parkour.phaseTimer = 0;
  parkour.progress = 0;
  if (ev) events.push(ev);
}

function exitToNone(parkour: ParkourState, preserveWallHistory = false): void {
  if (parkour.anchorId) {
    parkour.lastAnchorId = parkour.anchorId;
  }
  parkour.mode = 'none';
  parkour.anchorId = null;
  parkour.phaseTimer = 0;
  parkour.progress = 0;
  parkour.actionDuration = 0;
  parkour.shimmyDir = 0;
  parkour.climbMoveX = 0;
  parkour.climbMoveY = 0;
  parkour.bodyPitch = 0;
  parkour.bodyRoll = 0;
  parkour.bodyOffsetY = 0;
  parkour.isBackflip = false;
  parkour.crouchBlocked = false;
  parkour.capsuleHeight = DEFAULT_CAPSULE_HEIGHT;
  parkour.capsuleRadius = DEFAULT_CAPSULE_RADIUS;
  parkour.cameraRoll = 0;
  parkour.cameraFovOffset = 0;
  parkour.cameraPivotOffsetY = 0;
  parkour.cameraDistOffset = 0;
  parkour.wallRunSide = 0;
  parkour.wallRunTimer = 0;
  parkour.swingAngle = 0;
  parkour.swingAngularVel = 0;
  parkour.beamBalanceOffset = 0;
  parkour.transitionTargetMode = null;
  parkour.cornerWrapActive = false;
  parkour.cornerKind = 'none';
  parkour.transitionStartYaw = 0;
  parkour.transitionTargetYaw = 0;
  parkour.transitionStartNormalX = 0;
  parkour.transitionStartNormalZ = 1;
  parkour.transitionTargetNormalX = 0;
  parkour.transitionTargetNormalZ = 1;
  parkour.transitionTargetAnchorId = null;
  parkour.transitionTargetParamT = 0.5;
  parkour.chimneySide = 0;
  parkour.chimneyShaftWidth = 0;
  parkour.chimneyPushTimer = 0;
  parkour.bannerParamT = 0;
  parkour.bannerSlideSpeed = 0;
  parkour.activeToolId = null;
  parkour.longJumpDistance = 0;
  parkour.longJumpReachable = false;
  parkour.lateSaveWindowTimer = 0;
  parkour.ikWeight = 0;
  if (!preserveWallHistory) {
    parkour.lastWallAnchorId = null;
  }
}

// =================== PHASE 2.3 GEOMETRY & PHYSICS HELPERS ===================

interface WallRunCandidate {
  anchorId: string | null;
  anchor: ParkourAnchor | null;
  closestX: number;
  closestZ: number;
  normalX: number;
  normalZ: number;
  runDirX: number;
  runDirZ: number;
  side: -1 | 0 | 1; // -1 = left wall, +1 = right wall, 0 = vertical upward run
  t: number;
  minY: number;
  topY: number;
  minSpeed: number;
}

function isOpposingWall(
  candNormalX: number,
  candNormalZ: number,
  candAnchorId: string | null,
  parkour: ParkourState
): boolean {
  if (parkour.lastWallAnchorId && candAnchorId && candAnchorId === parkour.lastWallAnchorId) {
    return false;
  }
  const dot = candNormalX * parkour.lastWallNormalX + candNormalZ * parkour.lastWallNormalZ;
  return dot < 0.2;
}

export function findWallRunSurface(
  player: Pick<PlayerState, 'x' | 'y' | 'z' | 'vx' | 'vz' | 'vy' | 'yaw'>,
  wish: { x: number; z: number; mag: number },
  probes: ActorProbeReport,
  candidates: readonly ParkourAnchor[],
  parkour: ParkourState,
  allowUpward: boolean
): WallRunCandidate | null {
  const velNorm = normalizeXZ(player.vx, player.vz);
  const moveX = velNorm.len >= 0.8 ? velNorm.x : wish.mag > 0.2 ? wish.x : Math.sin(player.yaw);
  const moveZ = velNorm.len >= 0.8 ? velNorm.z : wish.mag > 0.2 ? wish.z : Math.cos(player.yaw);
  const moveSpeed = Math.hypot(player.vx, player.vz);
  const rightX = -moveZ;
  const rightZ = moveX;

  let bestScore = Infinity;
  let best: WallRunCandidate | null = null;

  for (let i = 0; i < candidates.length; i++) {
    const a = candidates[i];
    if (a.kind !== 'wall_run') continue;

    const minY = Math.min(a.y1, a.y2) - 0.5;
    const topY = Math.max(a.y1, a.y2) + a.height;
    if (player.y < minY || player.y > topY - 0.4) continue;

    const seg = pointToSegmentDistance3D(player.x, player.y, player.z, a.x1, a.y1, a.z1, a.x2, a.y2, a.z2);
    const n = normalizeXZ(a.normalX, a.normalZ);
    const outDist = (player.x - seg.closestX) * n.x + (player.z - seg.closestZ) * n.z;
    const useDist = a.bidirectional ? Math.abs(outDist) : outDist;
    const signedNx = a.bidirectional && outDist < 0 ? -n.x : n.x;
    const signedNz = a.bidirectional && outDist < 0 ? -n.z : n.z;

    if (useDist < -0.25 || useDist > WALL_RUN_DETECT_DIST + a.radiusOrWidth * 0.5) continue;
    const horizDist = Math.hypot(player.x - seg.closestX, player.z - seg.closestZ);
    if (horizDist > WALL_RUN_DETECT_DIST + a.radiusOrWidth * 0.65) continue;

    // Respect cooldown for the same wall, but ALWAYS allow opposing walls for wall-to-wall rebounds
    if (parkour.regrabCooldown > 0 && !isOpposingWall(signedNx, signedNz, a.id, parkour)) continue;

    const intoWall = moveX * -signedNx + moveZ * -signedNz;
    const tangX = signedNz;
    const tangZ = -signedNx;
    const tangDot = moveX * tangX + moveZ * tangZ;
    const reqSpeed = Math.min(a.minSpeed ?? WALL_RUN_MIN_SPEED, WALL_RUN_MIN_SPEED);

    let side: -1 | 0 | 1;
    let runDirX = tangX;
    let runDirZ = tangZ;

    if (allowUpward && intoWall > 0.72 && (moveSpeed >= reqSpeed * 0.75 || player.vy > 0.6)) {
      side = 0;
    } else if (Math.abs(tangDot) >= 0.3 && moveSpeed >= reqSpeed * 0.65) {
      side = signedNx * rightX + signedNz * rightZ > 0 ? -1 : 1;
      runDirX = tangDot >= 0 ? tangX : -tangX;
      runDirZ = tangDot >= 0 ? tangZ : -tangZ;
    } else {
      continue;
    }

    if (useDist < bestScore) {
      bestScore = useDist;
      best = {
        anchorId: a.id,
        anchor: a,
        closestX: seg.closestX,
        closestZ: seg.closestZ,
        normalX: signedNx,
        normalZ: signedNz,
        runDirX,
        runDirZ,
        side,
        t: seg.t,
        minY,
        topY,
        minSpeed: reqSpeed,
      };
    }
  }

  if (best) return best;

  // Fallback: detect any flat vertical wall via left/right/forward probes
  const checkProbe = (
    hit: ActorProbeReport['leftWallHit'],
    expectedSide: -1 | 0 | 1
  ): WallRunCandidate | null => {
    if (!hit.hit || hit.distance > WALL_RUN_DETECT_DIST) return null;
    if (Math.abs(hit.normalY) > 0.28) return null;
    const n = normalizeXZ(hit.normalX, hit.normalZ);
    if (parkour.regrabCooldown > 0 && !isOpposingWall(n.x, n.z, null, parkour)) return null;
    const tangX = n.z;
    const tangZ = -n.x;
    const tangDot = moveX * tangX + moveZ * tangZ;
    if (expectedSide !== 0 && Math.abs(tangDot) < 0.25) return null;
    if (expectedSide !== 0 && moveSpeed < WALL_RUN_MIN_SPEED * 0.72) return null;
    return {
      anchorId: null,
      anchor: null,
      closestX: hit.x,
      closestZ: hit.z,
      normalX: n.x,
      normalZ: n.z,
      runDirX: tangDot >= 0 ? tangX : -tangX,
      runDirZ: tangDot >= 0 ? tangZ : -tangZ,
      side: expectedSide,
      t: 0.5,
      minY: player.y - 4.0,
      topY: player.y + 4.0,
      minSpeed: WALL_RUN_MIN_SPEED,
    };
  };

  if (allowUpward && probes.forwardChestHit.hit && wish.mag > 0.35) {
    const f = checkProbe(probes.forwardChestHit, 0);
    if (f) return f;
  }
  const r = checkProbe(probes.rightWallHit, 1);
  if (r) return r;
  return checkProbe(probes.leftWallHit, -1);
}

function startWallRun(
  parkour: ParkourState,
  player: PlayerState,
  cand: WallRunCandidate,
  events: ParkourEventKind[]
): void {
  parkour.anchorId = cand.anchorId;
  parkour.wallNormalX = cand.normalX;
  parkour.wallNormalZ = cand.normalZ;
  parkour.lastWallNormalX = cand.normalX;
  parkour.lastWallNormalZ = cand.normalZ;
  parkour.lastWallAnchorId = cand.anchorId;
  parkour.wallRunSide = cand.side;
  parkour.wallRunTimer = 0;
  parkour.anchorParamT = cand.t;
  parkour.wallCoyoteTimer = WALL_COYOTE_DURATION;
  parkour.chainCount += 1;
  player.grounded = false;

  if (cand.side === 0) {
    parkour.surfaceYaw = Math.atan2(-cand.normalX, -cand.normalZ);
    parkour.momentumX = 0;
    parkour.momentumY = WALL_RUN_UP_SPEED;
    parkour.momentumZ = 0;
    parkour.actionDuration = WALL_RUN_UP_DURATION;
    parkour.bodyRoll = 0;
    parkour.bodyPitch = 0.24;
    parkour.cameraRoll = 0;
    parkour.cameraFovOffset = 3.2;
    player.vx = 0;
    player.vy = WALL_RUN_UP_SPEED;
    player.vz = 0;
    player.yaw = parkour.surfaceYaw;
    enterMode(parkour, 'wall_run_up', events, 'wall_run_start');
  } else {
    const runSpeed = Math.max(WALL_RUN_SPEED, Math.min(9.0, Math.hypot(player.vx, player.vz) * 1.06));
    parkour.momentumX = cand.runDirX * runSpeed;
    parkour.momentumY = Math.max(1.8, Math.min(3.4, player.vy * 0.5 + 2.2));
    parkour.momentumZ = cand.runDirZ * runSpeed;
    parkour.actionDuration = WALL_RUN_MAX_DURATION;
    parkour.surfaceYaw = Math.atan2(cand.runDirX, cand.runDirZ);
    parkour.bodyRoll = cand.side > 0 ? -0.34 : 0.34;
    parkour.bodyPitch = 0.14;
    parkour.cameraRoll = cand.side > 0 ? 0.1 : -0.1;
    parkour.cameraFovOffset = 4.6;
    parkour.cameraDistOffset = 0.7;
    player.vx = parkour.momentumX;
    player.vy = parkour.momentumY;
    player.vz = parkour.momentumZ;
    player.yaw = parkour.surfaceYaw;
    player.x = cand.closestX + cand.normalX * WALL_RUN_OFFSET;
    player.z = cand.closestZ + cand.normalZ * WALL_RUN_OFFSET;
    enterMode(parkour, cand.side < 0 ? 'wall_run_left' : 'wall_run_right', events, 'wall_run_start');
  }
}

function startWallJump(
  parkour: ParkourState,
  player: PlayerState,
  nX: number,
  nZ: number,
  tangentX: number,
  tangentZ: number,
  tangentSpeed: number,
  events: ParkourEventKind[]
): void {
  const n = normalizeXZ(nX, nZ);
  parkour.lastWallNormalX = n.x;
  parkour.lastWallNormalZ = n.z;
  parkour.lastWallAnchorId = parkour.anchorId;
  parkour.anchorId = null;
  parkour.regrabCooldown = 0.24;
  parkour.wallCoyoteTimer = 0;
  parkour.wallRunSide = 0;
  parkour.wallRunTimer = 0;
  parkour.stamina = Math.max(0, parkour.stamina - WALL_JUMP_STAMINA_COST);
  parkour.chainCount += 1;
  parkour.actionDuration = WALL_JUMP_DURATION;

  const outX = n.x * WALL_JUMP_OUT_SPEED + tangentX * tangentSpeed;
  const outZ = n.z * WALL_JUMP_OUT_SPEED + tangentZ * tangentSpeed;
  parkour.momentumX = outX;
  parkour.momentumY = WALL_JUMP_UP_VEL;
  parkour.momentumZ = outZ;
  parkour.surfaceYaw = Math.atan2(outX, outZ);
  parkour.cameraRoll = 0;
  parkour.cameraFovOffset = 3.8;
  parkour.bodyRoll = 0;
  parkour.bodyPitch = 0.16;

  player.vx = outX;
  player.vy = WALL_JUMP_UP_VEL;
  player.vz = outZ;
  player.yaw = parkour.surfaceYaw;
  player.grounded = false;
  enterMode(parkour, 'wall_jump', events, 'wall_jump');
}

export function findNearestPillarTarget(
  player: Pick<PlayerState, 'x' | 'y' | 'z' | 'vy'>,
  candidates: readonly ParkourAnchor[],
  excludeId: string | null,
  preferPerch: boolean
): { anchor: ParkourAnchor; topY: number; horizDist: number; action: 'perch' | 'grab' } | null {
  let bestScore = Infinity;
  let best: { anchor: ParkourAnchor; topY: number; horizDist: number; action: 'perch' | 'grab' } | null = null;

  for (let i = 0; i < candidates.length; i++) {
    const a = candidates[i];
    if (a.kind !== 'pillar') continue;
    if (a.id === excludeId) continue;

    const topY = a.y1 + a.height;
    const rad = Math.max(0.32, a.radiusOrWidth * 0.5);
    const horizDist = Math.hypot(player.x - a.x1, player.z - a.z1);

    // Standing / landing cleanly on top of pillar
    if (
      preferPerch &&
      player.vy <= 3.2 &&
      player.y >= topY - PILLAR_TOP_SNAP_HEIGHT &&
      player.y <= topY + 0.65 &&
      horizDist <= rad + 0.65
    ) {
      const score = horizDist;
      if (score < bestScore) {
        bestScore = score;
        best = { anchor: a, topY, horizDist, action: 'perch' };
      }
      continue;
    }

    // Grabbing rim edge near top of pillar while airborne
    const handY = player.y + 1.65;
    if (
      Math.abs(handY - topY) <= 0.95 &&
      horizDist >= rad * 0.35 &&
      horizDist <= rad + PILLAR_GRAB_MARGIN
    ) {
      const score = horizDist + Math.abs(handY - topY) * 1.2 + 0.25;
      if (score < bestScore) {
        bestScore = score;
        best = { anchor: a, topY, horizDist, action: 'grab' };
      }
    }
  }
  return best;
}

export function findAimedPillarJumpTarget(
  originX: number,
  originY: number,
  originZ: number,
  aimX: number,
  aimZ: number,
  allAnchors: readonly ParkourAnchor[],
  excludeId: string | null
): { vx: number; vy: number; vz: number; yaw: number } | null {
  const aim = normalizeXZ(aimX, aimZ);
  let bestScore = -Infinity;
  let best: { tx: number; ty: number; tz: number; dist: number } | null = null;

  for (let i = 0; i < allAnchors.length; i++) {
    const a = allAnchors[i];
    if (a.id === excludeId) continue;
    if (a.kind !== 'pillar' && a.kind !== 'ledge' && a.kind !== 'beam' && a.kind !== 'pole' && a.kind !== 'rope') continue;

    const tx = (a.x1 + a.x2) * 0.5;
    const tz = (a.z1 + a.z2) * 0.5;
    const ty = a.kind === 'pillar' ? a.y1 + a.height : a.y1;
    const dx = tx - originX;
    const dz = tz - originZ;
    const dy = ty - originY;
    const dist = Math.hypot(dx, dz);
    if (dist < 1.2 || dist > 10.5 || dy > 2.6 || dy < -6.5) continue;

    const dirDot = (dx * aim.x + dz * aim.z) / dist;
    if (dirDot < 0.62) continue;

    const score = dirDot * 3.0 - dist * 0.14;
    if (score > bestScore) {
      bestScore = score;
      best = { tx, ty, tz, dist };
    }
  }

  if (!best) return null;
  const dy = best.ty - originY;
  const flightTime = clamp(best.dist / PILLAR_PRECISION_SPEED, 0.42, 1.05);
  const g = PARKOUR_GRAVITY;
  const vx = (best.tx - originX) / flightTime;
  const vz = (best.tz - originZ) / flightTime;
  const vy = clamp((dy + 0.5 * g * flightTime * flightTime) / flightTime, 4.5, 11.4);
  return { vx, vy, vz, yaw: Math.atan2(vx, vz) };
}

export function sampleBeamAnchor(anchor: ParkourAnchor, rawT: number): {
  x: number;
  y: number;
  z: number;
  t: number;
  dirX: number;
  dirZ: number;
  rightX: number;
  rightZ: number;
  length: number;
} {
  const t = clamp(rawT, 0, 1);
  const dx = anchor.x2 - anchor.x1;
  const dz = anchor.z2 - anchor.z1;
  const length = Math.max(0.25, Math.hypot(dx, dz));
  const dirX = dx / length;
  const dirZ = dz / length;
  return {
    x: anchor.x1 + dx * t,
    y: anchor.y1 + (anchor.y2 - anchor.y1) * t,
    z: anchor.z1 + dz * t,
    t,
    dirX,
    dirZ,
    rightX: -dirZ,
    rightZ: dirX,
    length,
  };
}

export function findNearestBeam(
  player: Pick<PlayerState, 'x' | 'y' | 'z' | 'vy'>,
  candidates: readonly ParkourAnchor[],
  excludeId: string | null
): { anchor: ParkourAnchor; t: number; mode: 'beam_balance' | 'beam_hang' } | null {
  let bestDist = Infinity;
  let best: { anchor: ParkourAnchor; t: number; mode: 'beam_balance' | 'beam_hang' } | null = null;

  for (let i = 0; i < candidates.length; i++) {
    const a = candidates[i];
    if (a.kind !== 'beam') continue;
    if (a.id === excludeId) continue;

    const seg = pointToSegmentDistance3D(player.x, player.y, player.z, a.x1, a.y1, a.z1, a.x2, a.y2, a.z2);
    const beamY = a.y1 + (a.y2 - a.y1) * seg.t;
    const horizDist = Math.hypot(player.x - seg.closestX, player.z - seg.closestZ);
    if (horizDist > Math.max(0.65, a.radiusOrWidth * 0.5 + 0.62)) continue;

    // Balance on top
    if (player.vy <= 3.5 && player.y >= beamY - 0.55 && player.y <= beamY + 0.78) {
      if (horizDist < bestDist) {
        bestDist = horizDist;
        best = { anchor: a, t: seg.t, mode: 'beam_balance' };
      }
      continue;
    }

    // Hang underneath
    const handY = player.y + 1.55;
    if (Math.abs(handY - beamY) <= 0.78) {
      if (horizDist < bestDist) {
        bestDist = horizDist;
        best = { anchor: a, t: seg.t, mode: 'beam_hang' };
      }
    }
  }
  return best;
}

export function findNearestSwingAnchor(
  player: Pick<PlayerState, 'x' | 'y' | 'z'>,
  candidates: readonly ParkourAnchor[],
  excludeId: string | null
): { anchor: ParkourAnchor; kind: 'pole_swing' | 'rope_swing'; pivotX: number; pivotY: number; pivotZ: number; length: number } | null {
  let bestScore = Infinity;
  let best: { anchor: ParkourAnchor; kind: 'pole_swing' | 'rope_swing'; pivotX: number; pivotY: number; pivotZ: number; length: number } | null = null;

  for (let i = 0; i < candidates.length; i++) {
    const a = candidates[i];
    if (a.kind !== 'pole' && a.kind !== 'rope') continue;
    if (a.id === excludeId) continue;

    const seg = pointToSegmentDistance3D(player.x, player.y + 1.4, player.z, a.x1, a.y1, a.z1, a.x2, a.y2, a.z2);
    const maxDist = a.kind === 'pole' ? POLE_DETECT_DIST : ROPE_DETECT_DIST;
    if (seg.distance > maxDist + a.radiusOrWidth * 0.5) continue;

    const isVerticalRope = a.kind === 'rope' && Math.abs(a.y2 - a.y1) > 1.2;
    // Support vertical rope endpoints stored in either order (top->bottom OR bottom->top)
    const useEnd2AsTop = a.y2 >= a.y1;
    const topX = useEnd2AsTop ? a.x2 : a.x1;
    const topY = Math.max(a.y1, a.y2);
    const topZ = useEnd2AsTop ? a.z2 : a.z1;
    const pivotX = isVerticalRope ? topX : seg.closestX;
    const pivotY = isVerticalRope ? topY : seg.closestY;
    const pivotZ = isVerticalRope ? topZ : seg.closestZ;
    const length = isVerticalRope
      ? clamp(topY - (player.y + 1.35), 1.4, Math.max(1.8, a.height))
      : a.kind === 'pole'
        ? POLE_SWING_RADIUS
        : 2.05;

    if (seg.distance < bestScore) {
      bestScore = seg.distance;
      best = {
        anchor: a,
        kind: a.kind === 'pole' ? 'pole_swing' : 'rope_swing',
        pivotX,
        pivotY,
        pivotZ,
        length,
      };
    }
  }
  return best;
}

export interface WindowTraversePlan {
  anchor: ParkourAnchor;
  startX: number;
  startY: number;
  startZ: number;
  midX: number;
  midY: number;
  midZ: number;
  targetX: number;
  targetY: number;
  targetZ: number;
  dirX: number;
  dirZ: number;
  yaw: number;
}

export function validateWindowTraverse(
  anchor: ParkourAnchor,
  player: Pick<PlayerState, 'x' | 'y' | 'z' | 'yaw'>,
  ctx: Pick<ParkourStepContext, 'boxes' | 'cylinders' | 'groundSampleFn'>
): WindowTraversePlan | null {
  if (anchor.kind !== 'window') return null;

  const cx = (anchor.x1 + anchor.x2) * 0.5;
  const cy = (anchor.y1 + anchor.y2) * 0.5;
  const cz = (anchor.z1 + anchor.z2) * 0.5;
  const horizDist = Math.hypot(player.x - cx, player.z - cz);
  if (horizDist > WINDOW_DETECT_DIST + anchor.radiusOrWidth * 0.5) return null;
  if (player.y < cy - WINDOW_VERT_TOLERANCE || player.y > cy + anchor.height * 0.65) return null;

  const n = normalizeXZ(anchor.normalX, anchor.normalZ);
  const playerSide = (player.x - cx) * n.x + (player.z - cz) * n.z;
  if (!anchor.bidirectional && playerSide < -0.4) return null;

  const sideSign = playerSide >= 0 ? 1 : -1;
  const dirX = -sideSign * n.x;
  const dirZ = -sideSign * n.z;

  const midX = cx;
  const midY = cy + 0.08;
  const midZ = cz;
  const targetX = cx + dirX * WINDOW_EXIT_OFFSET;
  const targetZ = cz + dirZ * WINDOW_EXIT_OFFSET;
  const sampledExitY = ctx.groundSampleFn
    ? ctx.groundSampleFn(targetX, cy + 0.8, targetZ)
    : cy - 1.15;
  // Clamp exit height if far side drops into an interior void
  const targetY =
    sampledExitY >= cy - 4.5 && sampledExitY <= cy + 0.8 ? sampledExitY : cy - 0.8;

  // Validate exit clearance beyond the thin window wall
  if (
    !isPositionClearOfObstacles(
      targetX,
      targetY,
      targetZ,
      DEFAULT_CAPSULE_RADIUS * 0.72,
      DEFAULT_CROUCH_HEIGHT,
      ctx.boxes,
      ctx.cylinders
    )
  ) {
    return null;
  }

  return {
    anchor,
    startX: player.x,
    startY: player.y,
    startZ: player.z,
    midX,
    midY,
    midZ,
    targetX,
    targetY,
    targetZ,
    dirX,
    dirZ,
    yaw: Math.atan2(dirX, dirZ),
  };
}

function startSwing(
  parkour: ParkourState,
  player: PlayerState,
  hit: { anchor: ParkourAnchor; kind: 'pole_swing' | 'rope_swing'; pivotX: number; pivotY: number; pivotZ: number; length: number },
  wish: { x: number; z: number; mag: number },
  events: ParkourEventKind[]
): void {
  const approachNorm = normalizeXZ(player.vx, player.vz);
  const axisX = approachNorm.len >= 0.45 ? approachNorm.x : wish.mag > 0.25 ? wish.x : Math.sin(player.yaw);
  const axisZ = approachNorm.len >= 0.45 ? approachNorm.z : wish.mag > 0.25 ? wish.z : Math.cos(player.yaw);
  const axis = normalizeXZ(axisX, axisZ);
  const approachSpeed = player.vx * axis.x + player.vz * axis.z;

  parkour.anchorId = hit.anchor.id;
  parkour.swingPivotX = hit.pivotX;
  parkour.swingPivotY = hit.pivotY;
  parkour.swingPivotZ = hit.pivotZ;
  parkour.swingAxisX = axis.x;
  parkour.swingAxisZ = axis.z;
  parkour.swingLength = hit.length;
  // Seed pendulum angle slightly behind bottom so approach speed swings cleanly forward
  parkour.swingAngle = clamp(-0.24, -SWING_MAX_ANGLE, SWING_MAX_ANGLE);
  parkour.swingAngularVel = clamp(
    Math.max(2.1, approachSpeed / Math.max(1.2, hit.length)),
    -SWING_MAX_OMEGA,
    SWING_MAX_OMEGA
  );
  parkour.surfaceYaw = Math.atan2(axis.x, axis.z);
  parkour.chainCount += 1;
  parkour.cameraDistOffset = 1.25;
  parkour.cameraFovOffset = 3.2;
  player.yaw = parkour.surfaceYaw;
  player.grounded = false;
  enterMode(parkour, hit.kind, events, 'swing_grab');
}

function startWindowTraverse(
  parkour: ParkourState,
  player: PlayerState,
  plan: WindowTraversePlan,
  events: ParkourEventKind[]
): void {
  parkour.anchorId = plan.anchor.id;
  parkour.startX = plan.startX;
  parkour.startY = plan.startY;
  parkour.startZ = plan.startZ;
  parkour.wallNormalX = -plan.dirX;
  parkour.wallNormalZ = -plan.dirZ;
  parkour.targetX = plan.targetX;
  parkour.targetY = plan.targetY;
  parkour.targetZ = plan.targetZ;
  parkour.momentumX = plan.midX;
  parkour.momentumY = plan.midY;
  parkour.momentumZ = plan.midZ;
  parkour.surfaceYaw = plan.yaw;
  parkour.actionDuration = WINDOW_TRAVERSE_DURATION;
  parkour.capsuleHeight = WINDOW_CAPSULE_HEIGHT;
  parkour.chainCount += 1;
  parkour.cameraFovOffset = 3.6;
  parkour.cameraPivotOffsetY = -0.15;
  player.grounded = false;
  player.yaw = plan.yaw;
  player.vx = plan.dirX * WINDOW_EXIT_SPEED;
  player.vz = plan.dirZ * WINDOW_EXIT_SPEED;
  player.vy = 0;
  enterMode(parkour, 'window_traverse', events, 'window_traverse');
}

function updateComPivotOffset(parkour: ParkourState): void {
  parkour.bodyOffsetY = BODY_COM_Y * (1 - Math.cos(parkour.bodyPitch));
}

function startBackflip(
  parkour: ParkourState,
  player: PlayerState,
  backDirX: number,
  backDirZ: number,
  events: ParkourEventKind[]
): void {
  const n = normalizeXZ(backDirX, backDirZ);
  parkour.lastAnchorId = parkour.anchorId;
  parkour.anchorId = null;
  parkour.regrabCooldown = 0.42;
  parkour.chainCount += 1;
  parkour.actionDuration = BACKFLIP_DURATION;
  parkour.momentumX = n.x * BACKFLIP_HORIZ_SPEED;
  parkour.momentumY = BACKFLIP_JUMP_VELOCITY;
  parkour.momentumZ = n.z * BACKFLIP_HORIZ_SPEED;
  parkour.isBackflip = true;
  player.vx = parkour.momentumX;
  player.vy = parkour.momentumY;
  player.vz = parkour.momentumZ;
  player.grounded = false;
  // Face opposite the backward travel vector during the flip
  player.yaw = Math.atan2(-n.x, -n.z);
  parkour.surfaceYaw = player.yaw;
  parkour.capsuleHeight = DEFAULT_CAPSULE_HEIGHT * 0.8;
  parkour.bodyPitch = 0;
  parkour.bodyRoll = 0;
  parkour.bodyOffsetY = 0;
  parkour.cameraFovOffset = 3.5;
  parkour.cameraDistOffset = 1.1;
  parkour.cameraPivotOffsetY = 0.25;
  enterMode(parkour, 'backflip', events, 'backflip_start');
}

function startVault(
  parkour: ParkourState,
  player: PlayerState,
  plan: VaultPlan,
  events: ParkourEventKind[]
): void {
  parkour.anchorId = plan.anchor.id;
  parkour.startX = plan.startX;
  parkour.startY = plan.startY;
  parkour.startZ = plan.startZ;
  parkour.targetX = plan.targetX;
  parkour.targetY = plan.targetY;
  parkour.targetZ = plan.targetZ;
  parkour.momentumX = plan.dirX * VAULT_EXIT_SPEED;
  parkour.momentumY = plan.peakY; // store peak Y temporarily inside momentumY
  parkour.momentumZ = plan.dirZ * VAULT_EXIT_SPEED;
  parkour.actionDuration = VAULT_DURATION;
  parkour.wallNormalX = -plan.dirX;
  parkour.wallNormalZ = -plan.dirZ;
  parkour.surfaceYaw = plan.yaw;
  parkour.chainCount += 1;
  parkour.capsuleHeight = DEFAULT_CROUCH_HEIGHT;
  parkour.cameraFovOffset = 2.6;
  parkour.cameraPivotOffsetY = 0.15;
  player.grounded = false;
  player.yaw = plan.yaw;
  player.vx = parkour.momentumX;
  player.vz = parkour.momentumZ;
  player.vy = 0;
  enterMode(parkour, 'vault', events, 'vault_start');
}

function startLedgeGrab(
  parkour: ParkourState,
  player: PlayerState,
  anchor: ParkourAnchor,
  placement: LedgePlacement,
  events: ParkourEventKind[]
): void {
  parkour.anchorId = anchor.id;
  parkour.anchorParamT = placement.t;
  parkour.startX = player.x;
  parkour.startY = player.y;
  parkour.startZ = player.z;
  parkour.targetX = placement.x;
  parkour.targetY = placement.y;
  parkour.targetZ = placement.z;
  parkour.wallNormalX = placement.normalX;
  parkour.wallNormalZ = placement.normalZ;
  parkour.surfaceYaw = placement.yaw;
  parkour.actionDuration = LEDGE_GRAB_DURATION;
  parkour.shimmyDir = 0;
  parkour.chainCount += 1;
  parkour.capsuleHeight = DEFAULT_CAPSULE_HEIGHT;
  parkour.bodyPitch = 0;
  parkour.bodyRoll = 0;
  parkour.bodyOffsetY = 0;
  parkour.cameraPivotOffsetY = 0.45;
  parkour.cameraDistOffset = 0.9;
  player.vx = 0;
  player.vy = 0;
  player.vz = 0;
  player.grounded = false;
  player.yaw = placement.yaw;
  enterMode(parkour, 'ledge_grab', events, 'ledge_grab');
}

function startCliffClimb(
  parkour: ParkourState,
  player: PlayerState,
  hit: { anchor: ParkourAnchor; t: number; closestX: number; closestZ: number; nX: number; nZ: number },
  events: ParkourEventKind[]
): void {
  parkour.anchorId = hit.anchor.id;
  parkour.anchorParamT = hit.t;
  parkour.wallNormalX = hit.nX;
  parkour.wallNormalZ = hit.nZ;
  parkour.surfaceYaw = Math.atan2(-hit.nX, -hit.nZ);
  parkour.chainCount += 1;
  parkour.climbMoveX = 0;
  parkour.climbMoveY = 0;
  parkour.bodyPitch = 0;
  parkour.bodyRoll = 0;
  parkour.bodyOffsetY = 0;
  parkour.cameraPivotOffsetY = 0.42;
  parkour.cameraDistOffset = 1.35;
  const maxY = Math.max(hit.anchor.y1, hit.anchor.y2) + hit.anchor.height - 1.25;
  const minY = Math.min(hit.anchor.y1, hit.anchor.y2);
  player.x = hit.closestX + hit.nX * CLIFF_FACE_OFFSET;
  player.z = hit.closestZ + hit.nZ * CLIFF_FACE_OFFSET;
  player.y = clamp(player.y, minY, Math.max(minY, maxY));
  player.vx = 0;
  player.vy = 0;
  player.vz = 0;
  player.grounded = false;
  player.yaw = parkour.surfaceYaw;
  enterMode(parkour, 'cliff_climb', events, 'cliff_grab');
}

function startSlide(
  parkour: ParkourState,
  player: PlayerState,
  dirX: number,
  dirZ: number,
  events: ParkourEventKind[]
): void {
  const n = normalizeXZ(dirX, dirZ);
  const entrySpeed = Math.max(SLIDE_BURST_SPEED, Math.min(10.0, Math.hypot(player.vx, player.vz) * 1.18));
  parkour.momentumX = n.x * entrySpeed;
  parkour.momentumY = 0;
  parkour.momentumZ = n.z * entrySpeed;
  parkour.actionDuration = SLIDE_MAX_DURATION;
  parkour.capsuleHeight = DEFAULT_SLIDE_HEIGHT;
  parkour.capsuleRadius = DEFAULT_CAPSULE_RADIUS * 0.94;
  parkour.slideCooldown = SLIDE_COOLDOWN_DURATION;
  parkour.surfaceYaw = Math.atan2(n.x, n.z);
  parkour.bodyPitch = -0.48;
  parkour.bodyRoll = 0.06;
  parkour.bodyOffsetY = 0.14;
  parkour.cameraPivotOffsetY = -0.42;
  parkour.cameraFovOffset = 4.2;
  parkour.cameraRoll = 0.025;
  player.yaw = parkour.surfaceYaw;
  player.vx = parkour.momentumX;
  player.vz = parkour.momentumZ;
  player.grounded = true;
  enterMode(parkour, 'slide', events, 'slide_start');
}

function startRoll(
  parkour: ParkourState,
  player: PlayerState,
  dirX: number,
  dirZ: number,
  speed: number,
  events: ParkourEventKind[]
): void {
  const n = normalizeXZ(dirX, dirZ);
  const carry = clamp(speed, ROLL_CARRY_SPEED_MIN, ROLL_CARRY_SPEED_MAX);
  parkour.momentumX = n.x * carry;
  parkour.momentumY = 0;
  parkour.momentumZ = n.z * carry;
  parkour.actionDuration = ROLL_DURATION;
  parkour.capsuleHeight = DEFAULT_ROLL_HEIGHT;
  parkour.surfaceYaw = Math.atan2(n.x, n.z);
  parkour.cameraPivotOffsetY = -0.28;
  parkour.cameraFovOffset = 2.4;
  player.yaw = parkour.surfaceYaw;
  player.vx = parkour.momentumX;
  player.vz = parkour.momentumZ;
  player.grounded = true;
  enterMode(parkour, 'roll', events, 'roll_start');
}

export function stepParkourController(
  parkour: ParkourState,
  player: PlayerState,
  input: ParkourInputSnapshot,
  ctx: ParkourStepContext,
  rawDt: number
): ParkourStepResult {
  const dt = Math.min(Math.max(rawDt, 0), 0.05);
  const prevMode = parkour.mode;
  const events: ParkourEventKind[] = [];
  let overridePhysics = false;
  let rollMitigatesFall = false;
  let consumedJump = false;

  // Decay cooldowns
  if (parkour.regrabCooldown > 0) parkour.regrabCooldown = Math.max(0, parkour.regrabCooldown - dt);
  if (parkour.wallCoyoteTimer > 0) parkour.wallCoyoteTimer = Math.max(0, parkour.wallCoyoteTimer - dt);
  if (parkour.slideCooldown > 0) parkour.slideCooldown = Math.max(0, parkour.slideCooldown - dt);

  const probes = probeActorSurroundings(
    player.x,
    player.y,
    player.z,
    player.yaw,
    ctx.boxes,
    ctx.cylinders,
    ctx.groundSampleFn,
    ctx.anchorGrid,
    { capsuleHeight: parkour.capsuleHeight, anchorRadius: ANCHOR_QUERY_RADIUS }
  );

  // Update cached nearby wall normal
  if (probes.forwardChestHit.hit) {
    parkour.wallNormalX = probes.forwardChestHit.normalX;
    parkour.wallNormalZ = probes.forwardChestHit.normalZ;
  } else if (probes.leftWallHit.hit) {
    parkour.wallNormalX = probes.leftWallHit.normalX;
    parkour.wallNormalZ = probes.leftWallHit.normalZ;
  } else if (probes.rightWallHit.hit) {
    parkour.wallNormalX = probes.rightWallHit.normalX;
    parkour.wallNormalZ = probes.rightWallHit.normalZ;
  }

  const candidates = gatherCandidateAnchors(player.x, player.y, player.z, probes, ctx);
  const wish = computeWishVector(input);
  const speed = Math.hypot(player.vx, player.vz);
  const faceX = Math.sin(player.yaw);
  const faceZ = Math.cos(player.yaw);

  // Crouch toggle support on single press while walking/idle
  if (input.crouchSlideJustPressed && !ctx.combatBusy) {
    if (parkour.mode === 'crouch') {
      parkour.crouchToggled = false;
    } else if (parkour.mode === 'none' && player.grounded && speed < SLIDE_MIN_ENTRY_SPEED) {
      parkour.crouchToggled = true;
    }
  }

  // Trigger Landing Roll if just landed from a qualifying non-fatal fall with forward intent or crouch
  const fallDist = ctx.fallDistance ?? 0;
  const allowRoll = ctx.fallRules?.allowRollMitigation ?? true;
  const effectiveRollMaxFall = ctx.fallRules
    ? Math.min(ctx.fallRules.rollMaxFallHeight, ctx.fallRules.fatalFallHeight - 0.1)
    : ROLL_MAX_FALL_HEIGHT;
  if (
    allowRoll &&
    ctx.justLanded &&
    fallDist >= ROLL_MIN_FALL_HEIGHT &&
    fallDist <= effectiveRollMaxFall &&
    parkour.mode === 'none' &&
    !ctx.combatBusy
  ) {
    parkour.fallDistanceAtLand = fallDist;
    const wantsRoll = input.crouchSlideHeld || speed >= 2.0 || wish.mag >= 0.35;
    if (wantsRoll) {
      const dirX = wish.mag > 0.25 ? wish.x : speed > 0.2 ? player.vx : faceX;
      const dirZ = wish.mag > 0.25 ? wish.z : speed > 0.2 ? player.vz : faceZ;
      startRoll(parkour, player, dirX, dirZ, Math.max(speed, 4.8), events);
      rollMitigatesFall = true;
      overridePhysics = true;
    }
  }

  // =================== ACTIVE STATE MACHINE ===================
  if (parkour.mode !== 'none' && !rollMitigatesFall) {
    parkour.phaseTimer += dt;
  }

  switch (parkour.mode) {
    case 'none': {
      // Passive stamina regen & smooth reset
      const regen = player.grounded ? PARKOUR_STAMINA_REGEN_GROUND : PARKOUR_STAMINA_REGEN_AIR;
      parkour.stamina = Math.min(parkour.maxStamina, parkour.stamina + regen * dt);
      parkour.capsuleHeight = DEFAULT_CAPSULE_HEIGHT;
      parkour.capsuleRadius = DEFAULT_CAPSULE_RADIUS;
      parkour.bodyPitch = dampVal(parkour.bodyPitch, 0, 14, dt);
      parkour.bodyRoll = dampVal(parkour.bodyRoll, 0, 14, dt);
      parkour.bodyOffsetY = dampVal(parkour.bodyOffsetY, 0, 14, dt);
      parkour.cameraRoll = dampVal(parkour.cameraRoll, 0, 9, dt);
      parkour.cameraFovOffset = dampVal(parkour.cameraFovOffset, 0, 7, dt);
      parkour.cameraPivotOffsetY = dampVal(parkour.cameraPivotOffsetY, 0, 8, dt);
      parkour.cameraDistOffset = dampVal(parkour.cameraDistOffset, 0, 7, dt);
      if (player.grounded) {
        parkour.chainCount = 0;
        parkour.lastAnchorId = null;
        parkour.lastWallAnchorId = null;
      }

      if (ctx.combatBusy) break;

      // 0. Coyote Wall Jump immediately after releasing/running off a wall
      if (!player.grounded && parkour.wallCoyoteTimer > 0 && input.jumpJustPressed && parkour.stamina >= 6) {
        const tangX = parkour.lastWallNormalZ;
        const tangZ = -parkour.lastWallNormalX;
        const proj = wish.x * tangX + wish.z * tangZ;
        startWallJump(
          parkour,
          player,
          parkour.lastWallNormalX,
          parkour.lastWallNormalZ,
          proj >= 0 ? tangX : -tangX,
          proj >= 0 ? tangZ : -tangZ,
          wish.mag > 0.2 ? 1.8 : 0,
          events
        );
        consumedJump = true;
        overridePhysics = true;
        break;
      }

      // 1. Grounded Contextual Backflip: hold sharply opposite facing + crouch/parkour + Jump
      if (
        player.grounded &&
        input.jumpJustPressed &&
        wish.mag > 0.4 &&
        wish.x * faceX + wish.z * faceZ < -0.5 &&
        (input.crouchSlideHeld || input.parkourHeld)
      ) {
        startBackflip(parkour, player, wish.x, wish.z, events);
        consumedJump = true;
        overridePhysics = true;
        break;
      }

      // 2. Sprint-to-Slide transition
      if (
        player.grounded &&
        input.crouchSlideJustPressed &&
        parkour.slideCooldown <= 0 &&
        (speed >= SLIDE_MIN_ENTRY_SPEED || (input.sprintHeld && wish.mag > 0.55 && speed >= 3.2))
      ) {
        const dirX = speed > 0.4 ? player.vx : wish.x;
        const dirZ = speed > 0.4 ? player.vz : wish.z;
        startSlide(parkour, player, dirX, dirZ, events);
        overridePhysics = true;
        break;
      }

      // 2.5 Window Pass-Through Traversal (X, E, or jumping into window opening)
      const wantsWindow =
        input.parkourJustPressed ||
        input.interactJustPressed ||
        (!player.grounded && wish.mag > 0.35);
      if (wantsWindow && candidates.length > 0 && parkour.regrabCooldown <= 0) {
        for (let i = 0; i < candidates.length; i++) {
          const a = candidates[i];
          if (a.kind !== 'window') continue;
          const plan = validateWindowTraverse(a, player, ctx);
          if (plan) {
            startWindowTraverse(parkour, player, plan, events);
            consumedJump = true;
            overridePhysics = true;
            break;
          }
        }
        if (overridePhysics) break;
      }

      // 3. Vault over registered vaultable obstacle
      const wantsVault =
        input.parkourJustPressed ||
        (input.jumpJustPressed && wish.mag > 0.25) ||
        (input.parkourHeld && input.sprintHeld && wish.mag > 0.4);
      if (player.grounded && wantsVault && candidates.length > 0) {
        for (let i = 0; i < candidates.length; i++) {
          const a = candidates[i];
          if (a.kind !== 'vaultable') continue;
          const plan = validateVaultClearance(a, player, wish.x, wish.z, ctx);
          if (plan) {
            startVault(parkour, player, plan, events);
            consumedJump = true;
            overridePhysics = true;
            break;
          }
        }
        if (overridePhysics) break;
      }

      // 4. Crouch entry
      if (player.grounded && (input.crouchSlideHeld || parkour.crouchToggled) && speed < SLIDE_MIN_ENTRY_SPEED) {
        parkour.capsuleHeight = DEFAULT_CROUCH_HEIGHT;
        parkour.cameraPivotOffsetY = -0.32;
        enterMode(parkour, 'crouch', events, 'crouch_start');
        overridePhysics = true;
        break;
      }

      // 4.1 SF-1 Precision / Long Jump (directional launch; preserves normal Space jump & wall jump)
      const wantsLongJump =
        player.grounded &&
        input.jumpJustPressed &&
        wish.mag > 0.3 &&
        (input.crouchSlideHeld || (input.sprintHeld && input.parkourHeld)) &&
        speed >= LONG_JUMP_MIN_SPRINT_SPEED * 0.55;
      if (wantsLongJump) {
        const sfEnv: CollisionEnv = {
          boxes: ctx.boxes,
          cylinders: ctx.cylinders,
          groundSampleFn: (x, y, z) => (ctx.groundSampleFn ? ctx.groundSampleFn(x, y, z) : null),
        };
        const plan = calculateLongJumpPlan(player, wish.x, wish.z, sfEnv);
        player.vx = plan.vx;
        player.vy = plan.vy;
        player.vz = plan.vz;
        player.yaw = Math.atan2(plan.dirX, plan.dirZ);
        player.grounded = false;
        parkour.longJumpDistance = plan.projectedDistance;
        parkour.longJumpReachable = plan.reachable;
        parkour.actionDuration = LONG_JUMP_DURATION;
        parkour.lateSaveWindowTimer = LONG_JUMP_LATE_SAVE_WINDOW;
        parkour.chainCount += 1;
        enterMode(parkour, 'long_jump', events, 'long_jump_start');
        consumedJump = true;
        overridePhysics = true;
        break;
      }

      // 4.5 Airborne Swing Catch (poles & ropes)
      if (!player.grounded && parkour.regrabCooldown <= 0 && parkour.stamina > 10 && candidates.length > 0) {
        const swing = findNearestSwingAnchor(player, candidates, parkour.lastAnchorId);
        if (swing) {
          startSwing(parkour, player, swing, wish, events);
          overridePhysics = true;
          break;
        }
      }

      // 4.52 SF-1 Chain Swing Catch (authored chain anchors)
      if (!player.grounded && parkour.regrabCooldown <= 0 && parkour.stamina > 8 && candidates.length > 0) {
        const chain = findNearestChainAnchor(player, candidates, parkour.lastAnchorId);
        if (chain) {
          const axis = normalizeXZ(
            Math.abs(wish.x) + Math.abs(wish.z) > 0.2 ? wish.x : -Math.sin(player.yaw),
            Math.abs(wish.x) + Math.abs(wish.z) > 0.2 ? wish.z : -Math.cos(player.yaw)
          );
          parkour.anchorId = chain.anchor.id;
          parkour.swingPivotX = chain.pivotX;
          parkour.swingPivotY = chain.pivotY;
          parkour.swingPivotZ = chain.pivotZ;
          parkour.swingAxisX = axis.x;
          parkour.swingAxisZ = axis.z;
          parkour.swingLength = chain.length;
          parkour.swingAngle = -0.22;
          parkour.swingAngularVel = clamp(speed / Math.max(1.5, chain.length), 0.6, 2.8);
          parkour.chainCount += 1;
          player.grounded = false;
          enterMode(parkour, 'chain_swing', events, 'chain_grab');
          overridePhysics = true;
          break;
        }
      }

      // 4.54 SF-1 Traversal Banner Catch (decorative banners ignored unless traversalEnabled === true)
      if (!player.grounded && parkour.regrabCooldown <= 0 && parkour.stamina > 8 && candidates.length > 0) {
        const banner = findNearestTraversalBanner(player, candidates, parkour.lastAnchorId);
        if (banner) {
          parkour.anchorId = banner.anchor.id;
          parkour.bannerParamT = banner.paramT;
          parkour.bannerSlideSpeed = 0.6;
          parkour.chainCount += 1;
          player.vx = 0;
          player.vy = 0;
          player.vz = 0;
          player.grounded = false;
          enterMode(parkour, 'banner_hang', events, 'banner_grab');
          overridePhysics = true;
          break;
        }
      }

      // 4.56 SF-1 Chimney Shaft Catch (strictly validated opposing-wall shaft width)
      if ((!player.grounded || input.parkourJustPressed) && parkour.regrabCooldown <= 0 && parkour.stamina > 12 && candidates.length > 0) {
        const chimney = findNearestChimney(player, candidates, parkour.lastAnchorId);
        if (chimney) {
          parkour.anchorId = chimney.anchor.id;
          parkour.chimneySide = 1;
          parkour.chimneyShaftWidth = chimney.validation.shaftWidth;
          parkour.chimneyPushTimer = 0;
          parkour.chainCount += 1;
          player.vx = 0;
          player.vy = 0;
          player.vz = 0;
          player.grounded = false;
          enterMode(parkour, 'chimney_climb', events, 'chimney_grab');
          overridePhysics = true;
          break;
        }
      }

      // 4.58 SF-1 Climbing Tool Surface Attachment (strictly requires owned compatible tool)
      if ((!player.grounded || input.parkourJustPressed) && parkour.regrabCooldown <= 0 && parkour.stamina > 10 && candidates.length > 0) {
        const ownedTools = ctx.availableToolIds ?? parkour.availableToolIds;
        const toolHit = findNearestToolSurface(player, candidates, ownedTools, parkour.lastAnchorId);
        if (toolHit) {
          parkour.anchorId = toolHit.anchor.id;
          parkour.anchorParamT = toolHit.t;
          parkour.activeToolId = toolHit.toolId;
          parkour.chainCount += 1;
          player.vx = 0;
          player.vy = 0;
          player.vz = 0;
          player.grounded = false;
          enterMode(parkour, 'tool_climb', events, 'tool_attach');
          overridePhysics = true;
          break;
        }
      }

      // 4.59 SF-1 Handhold & Crack Catch (ordinary handholds NEVER require tools)
      if ((!player.grounded || input.parkourJustPressed || input.parkourHeld) && parkour.regrabCooldown <= 0 && parkour.stamina > 8 && candidates.length > 0) {
        const hh = findNearestHandholdOrCrack(player, candidates, parkour.lastAnchorId);
        if (hh) {
          const pt = sampleHandholdPoint(hh.anchor, hh.t);
          parkour.anchorId = hh.anchor.id;
          parkour.anchorParamT = hh.t;
          parkour.wallNormalX = pt.nx;
          parkour.wallNormalZ = pt.nz;
          parkour.surfaceYaw = pt.yaw;
          parkour.chainCount += 1;
          player.x = pt.x;
          player.y = pt.y - 1.35;
          player.z = pt.z;
          player.vx = 0;
          player.vy = 0;
          player.vz = 0;
          player.yaw = pt.yaw;
          player.grounded = false;
          enterMode(parkour, 'handhold_climb', events, 'handhold_grab');
          overridePhysics = true;
          break;
        }
      }

      // 4.6 Airborne / Active Pillar Grab or Top Perch
      if (!player.grounded && parkour.regrabCooldown <= 0 && candidates.length > 0) {
        const pillarHit = findNearestPillarTarget(player, candidates, parkour.lastAnchorId, true);
        if (pillarHit) {
          const a = pillarHit.anchor;
          parkour.anchorId = a.id;
          parkour.chainCount += 1;
          if (pillarHit.action === 'perch') {
            player.x = a.x1;
            player.y = pillarHit.topY;
            player.z = a.z1;
            player.vx = 0;
            player.vy = 0;
            player.vz = 0;
            player.grounded = true;
            parkour.wallNormalX = a.normalX;
            parkour.wallNormalZ = a.normalZ;
            parkour.surfaceYaw = player.yaw;
            enterMode(parkour, 'pillar_perch', events, 'pillar_perch');
          } else {
            const out = normalizeXZ(player.x - a.x1, player.z - a.z1);
            const rimR = Math.max(0.32, a.radiusOrWidth * 0.5) + LEDGE_HANG_OFFSET;
            parkour.startX = player.x;
            parkour.startY = player.y;
            parkour.startZ = player.z;
            parkour.targetX = a.x1 + out.x * rimR;
            parkour.targetY = pillarHit.topY - LEDGE_HANG_DROP;
            parkour.targetZ = a.z1 + out.z * rimR;
            parkour.wallNormalX = out.x;
            parkour.wallNormalZ = out.z;
            parkour.surfaceYaw = Math.atan2(-out.x, -out.z);
            parkour.actionDuration = PILLAR_GRAB_DURATION;
            player.vx = 0;
            player.vy = 0;
            player.vz = 0;
            player.grounded = false;
            enterMode(parkour, 'pillar_grab', events, 'pillar_grab');
          }
          overridePhysics = true;
          break;
        }
      }

      // 4.7 Beam Balance / Underside Hang
      if (parkour.regrabCooldown <= 0 && candidates.length > 0 && (!player.grounded || input.parkourJustPressed)) {
        const beamHit = findNearestBeam(player, candidates, parkour.lastAnchorId);
        if (beamHit && (beamHit.mode === 'beam_balance' || parkour.stamina > 10)) {
          const sample = sampleBeamAnchor(beamHit.anchor, beamHit.t);
          parkour.anchorId = beamHit.anchor.id;
          parkour.beamParamT = sample.t;
          parkour.beamBalanceOffset = 0;
          parkour.surfaceYaw = Math.atan2(sample.dirX, sample.dirZ);
          parkour.chainCount += 1;
          player.x = sample.x;
          player.z = sample.z;
          player.vx = 0;
          player.vy = 0;
          player.vz = 0;
          player.yaw = parkour.surfaceYaw;
          if (beamHit.mode === 'beam_balance') {
            player.y = sample.y;
            player.grounded = true;
            enterMode(parkour, 'beam_balance', events, 'beam_mount');
          } else {
            player.y = sample.y - BEAM_HANG_DROP;
            player.grounded = false;
            enterMode(parkour, 'beam_hang', events, 'beam_hang');
          }
          overridePhysics = true;
          break;
        }
      }

      // 5. Airborne Auto Ledge Grab (windows whose far side is blocked still serve as sills)
      if (!player.grounded && player.vy <= 4.4 && parkour.regrabCooldown <= 0 && candidates.length > 0) {
        const grab = findNearestGrabbableLedge(player, candidates, parkour.lastAnchorId, ctx.boxes, ctx.cylinders);
        if (grab) {
          startLedgeGrab(parkour, player, grab.anchor, grab.placement, events);
          overridePhysics = true;
          break;
        }
      }

      // 5.5 Horizontal & Upward Wall-Running (registered wall_run anchors + flat vertical walls)
      if (
        !player.grounded &&
        parkour.stamina > 14 &&
        (speed >= WALL_RUN_MIN_SPEED * 0.65 || input.sprintHeld || input.parkourHeld || player.vy > 0.6)
      ) {
        const allowUp = input.parkourHeld || input.sprintHeld || player.vy > 0.8;
        const wall = findWallRunSurface(player, wish, probes, candidates, parkour, allowUp);
        if (wall) {
          startWallRun(parkour, player, wall, events);
          overridePhysics = true;
          break;
        }
      }

      // 5.6 Wall Slide when falling gently alongside a vertical wall
      if (!player.grounded && player.vy < -1.8 && parkour.regrabCooldown <= 0) {
        const slideProbe =
          probes.forwardChestHit.hit && probes.forwardChestHit.distance <= WALL_RUN_DETECT_DIST && Math.abs(probes.forwardChestHit.normalY) < 0.28
            ? probes.forwardChestHit
            : null;
        if (slideProbe && wish.mag > 0.25 && wish.x * -slideProbe.normalX + wish.z * -slideProbe.normalZ > 0.35) {
          const n = normalizeXZ(slideProbe.normalX, slideProbe.normalZ);
          parkour.wallNormalX = n.x;
          parkour.wallNormalZ = n.z;
          parkour.lastWallNormalX = n.x;
          parkour.lastWallNormalZ = n.z;
          parkour.wallCoyoteTimer = WALL_COYOTE_DURATION;
          parkour.surfaceYaw = Math.atan2(-n.x, -n.z);
          player.yaw = parkour.surfaceYaw;
          enterMode(parkour, 'wall_slide', events);
          overridePhysics = true;
          break;
        }
      }

      // 6. Cliff Climb attach (auto when jumping toward cliff, or pressing parkour near cliff)
      if (
        parkour.regrabCooldown <= 0 &&
        parkour.stamina > 12 &&
        candidates.length > 0 &&
        ((!player.grounded && player.vy <= 4.5) || input.parkourJustPressed || input.parkourHeld)
      ) {
        const cliff = findNearestCliffAnchor(player, candidates, parkour.lastAnchorId);
        if (cliff) {
          // Ensure moving toward or actively grabbing the cliff face
          const pushingToward =
            input.parkourHeld ||
            input.parkourJustPressed ||
            (wish.mag > 0.25 && wish.x * -cliff.nX + wish.z * -cliff.nZ > 0.35);
          if (pushingToward) {
            startCliffClimb(parkour, player, cliff, events);
            overridePhysics = true;
            break;
          }
        }
      }
      break;
    }

    case 'crouch': {
      overridePhysics = true;
      parkour.capsuleHeight = DEFAULT_CROUCH_HEIGHT;
      const canStand = hasHeadroomToStand(
        player.x,
        player.y,
        player.z,
        DEFAULT_CROUCH_HEIGHT,
        DEFAULT_CAPSULE_HEIGHT,
        parkour.capsuleRadius,
        ctx.boxes,
        ctx.cylinders
      );
      parkour.crouchBlocked = !canStand;
      parkour.stamina = Math.min(parkour.maxStamina, parkour.stamina + PARKOUR_STAMINA_REGEN_GROUND * dt);
      parkour.cameraPivotOffsetY = dampVal(parkour.cameraPivotOffsetY, -0.32, 9, dt);
      parkour.bodyPitch = dampVal(parkour.bodyPitch, 0.14, 10, dt);
      parkour.bodyRoll = dampVal(parkour.bodyRoll, 0, 10, dt);
      parkour.bodyOffsetY = 0;

      // Grounded contextual backflip from crouch while holding backward + jump
      if (
        input.jumpJustPressed &&
        wish.mag > 0.4 &&
        (wish.x * faceX + wish.z * faceZ < -0.4 || input.moveForward < -0.45) &&
        player.grounded
      ) {
        startBackflip(parkour, player, wish.x, wish.z, events);
        consumedJump = true;
        break;
      }

      // Stand up if crouch released AND headroom is clear
      const wantsCrouch = input.crouchSlideHeld || parkour.crouchToggled;
      if ((!wantsCrouch && canStand) || !player.grounded) {
        if (!player.grounded || canStand) {
          parkour.crouchToggled = false;
          exitToNone(parkour);
          break;
        }
      }

      // Slow stealth movement while crouched
      const targetVx = wish.x * CROUCH_MOVE_SPEED;
      const targetVz = wish.z * CROUCH_MOVE_SPEED;
      player.vx = dampVal(player.vx, targetVx, 12, dt);
      player.vz = dampVal(player.vz, targetVz, 12, dt);
      if (wish.mag > 0.1) {
        player.yaw = dampAngleRad(player.yaw, Math.atan2(wish.x, wish.z), 10, dt);
      }

      const resolved = resolveXZCollisions(
        player.x + player.vx * dt,
        player.y,
        player.z + player.vz * dt,
        parkour.capsuleRadius,
        parkour.capsuleHeight,
        ctx.boxes,
        ctx.cylinders,
        ctx.bounds
      );
      player.x = resolved.x;
      player.z = resolved.z;

      if (ctx.groundSampleFn) {
        const gY = ctx.groundSampleFn(player.x, player.y + 0.35, player.z);
        if (gY <= player.y + 0.45 && gY >= player.y - 0.45) {
          player.y = gY;
          player.vy = 0;
          player.grounded = true;
        } else if (gY < player.y - 0.45) {
          player.grounded = false;
          exitToNone(parkour);
        }
      }

      player.moveSpeed = Math.hypot(player.vx, player.vz);
      if (player.moveSpeed > 0.12) {
        player.gaitPhase += player.moveSpeed * dt * 2.1;
      }
      // Jump out of crouch only when headroom is clear
      if (input.jumpJustPressed && canStand) {
        parkour.crouchToggled = false;
        exitToNone(parkour);
      } else if (input.jumpJustPressed && !canStand) {
        consumedJump = true;
      }
      break;
    }

    case 'slide': {
      overridePhysics = true;
      parkour.capsuleHeight = DEFAULT_SLIDE_HEIGHT;
      const curSpeed = Math.hypot(parkour.momentumX, parkour.momentumZ);
      const nextSpeed = Math.max(0, curSpeed - SLIDE_FRICTION_DECEL * dt);
      const dir = normalizeXZ(parkour.momentumX, parkour.momentumZ);
      parkour.momentumX = dir.x * nextSpeed;
      parkour.momentumZ = dir.z * nextSpeed;
      parkour.progress = clamp(parkour.phaseTimer / Math.max(0.01, parkour.actionDuration), 0, 1);

      // Slight steering during slide
      if (wish.mag > 0.2) {
        const steerX = dir.x + wish.x * dt * 1.4;
        const steerZ = dir.z + wish.z * dt * 1.4;
        const sn = normalizeXZ(steerX, steerZ);
        parkour.momentumX = sn.x * nextSpeed;
        parkour.momentumZ = sn.z * nextSpeed;
        player.yaw = dampAngleRad(player.yaw, Math.atan2(sn.x, sn.z), 8, dt);
      }

      player.vx = parkour.momentumX;
      player.vz = parkour.momentumZ;
      player.moveSpeed = nextSpeed;
      parkour.bodyPitch = dampVal(parkour.bodyPitch, -0.5, 16, dt);
      parkour.bodyRoll = dampVal(parkour.bodyRoll, 0.08, 12, dt);
      parkour.bodyOffsetY = 0.14;
      parkour.cameraPivotOffsetY = dampVal(parkour.cameraPivotOffsetY, -0.42, 10, dt);
      parkour.cameraFovOffset = dampVal(parkour.cameraFovOffset, nextSpeed > 4.5 ? 4.0 : 1.0, 6, dt);
      parkour.cameraRoll = dampVal(parkour.cameraRoll, 0.025, 8, dt);

      const resolved = resolveXZCollisions(
        player.x + player.vx * dt,
        player.y,
        player.z + player.vz * dt,
        parkour.capsuleRadius,
        parkour.capsuleHeight,
        ctx.boxes,
        ctx.cylinders,
        ctx.bounds
      );
      player.x = resolved.x;
      player.z = resolved.z;

      if (resolved.collided && nextSpeed > 2.2) {
        // Grazing a head-on wall slows slide abruptly
        const into = -(dir.x * resolved.normalX + dir.z * resolved.normalZ);
        if (into > 0.65) {
          parkour.momentumX *= 0.35;
          parkour.momentumZ *= 0.35;
        }
      }

      // Snap to slopes smoothly or drop if sliding off a cliff
      if (ctx.groundSampleFn) {
        const gY = ctx.groundSampleFn(player.x, player.y + 0.35, player.z);
        if (gY < player.y - 0.55) {
          player.grounded = false;
          exitToNone(parkour);
          break;
        }
        player.y = gY;
        player.vy = 0;
        player.grounded = true;
      }

      const canStand = hasHeadroomToStand(
        player.x,
        player.y,
        player.z,
        DEFAULT_SLIDE_HEIGHT,
        DEFAULT_CAPSULE_HEIGHT,
        parkour.capsuleRadius,
        ctx.boxes,
        ctx.cylinders
      );
      parkour.crouchBlocked = !canStand;

      // Slide-jump cancel if headroom allows
      if (input.jumpJustPressed && canStand) {
        player.vy = 8.9;
        player.grounded = false;
        exitToNone(parkour);
        consumedJump = true;
        break;
      }

      // End slide when slowed down or duration expired
      if (nextSpeed <= SLIDE_END_SPEED || parkour.phaseTimer >= parkour.actionDuration) {
        if (!canStand || input.crouchSlideHeld) {
          parkour.capsuleHeight = DEFAULT_CROUCH_HEIGHT;
          parkour.bodyPitch = 0.14;
          parkour.bodyRoll = 0;
          parkour.bodyOffsetY = 0;
          enterMode(parkour, 'crouch', events);
        } else {
          exitToNone(parkour);
        }
      }
      break;
    }

    case 'roll': {
      overridePhysics = true;
      parkour.capsuleHeight = DEFAULT_ROLL_HEIGHT;
      const t = clamp(parkour.phaseTimer / Math.max(0.01, parkour.actionDuration), 0, 1);
      parkour.progress = t;

      // Full forward 360° tucked pitch rotation completing cleanly at t = 1
      parkour.bodyPitch = t * Math.PI * 2;
      parkour.bodyRoll = 0;
      updateComPivotOffset(parkour);
      parkour.cameraPivotOffsetY = dampVal(parkour.cameraPivotOffsetY, -0.25, 10, dt);

      const speedFactor = 1 - t * 0.42;
      player.vx = parkour.momentumX * speedFactor;
      player.vz = parkour.momentumZ * speedFactor;
      player.moveSpeed = Math.hypot(player.vx, player.vz);

      const resolved = resolveXZCollisions(
        player.x + player.vx * dt,
        player.y,
        player.z + player.vz * dt,
        parkour.capsuleRadius,
        parkour.capsuleHeight,
        ctx.boxes,
        ctx.cylinders,
        ctx.bounds
      );
      player.x = resolved.x;
      player.z = resolved.z;

      if (ctx.groundSampleFn) {
        const gY = ctx.groundSampleFn(player.x, player.y + 0.4, player.z);
        if (gY < player.y - 0.65) {
          player.grounded = false;
          exitToNone(parkour);
          break;
        }
        player.y = gY;
        player.vy = 0;
        player.grounded = true;
      }

      if (t >= 1) {
        const canStand = hasHeadroomToStand(
          player.x,
          player.y,
          player.z,
          DEFAULT_ROLL_HEIGHT,
          DEFAULT_CAPSULE_HEIGHT,
          parkour.capsuleRadius,
          ctx.boxes,
          ctx.cylinders
        );
        if (!canStand || input.crouchSlideHeld) {
          parkour.capsuleHeight = DEFAULT_CROUCH_HEIGHT;
          parkour.bodyPitch = 0.14;
          parkour.bodyOffsetY = 0;
          enterMode(parkour, 'crouch', events);
        } else {
          // Carry forward speed cleanly into normal running movement
          exitToNone(parkour);
        }
      }
      break;
    }

    case 'vault': {
      overridePhysics = true;
      const t = clamp(parkour.phaseTimer / Math.max(0.01, parkour.actionDuration), 0, 1);
      parkour.progress = t;
      const e = smoothstep(t);
      const peakY = parkour.momentumY;

      const nextX = parkour.startX + (parkour.targetX - parkour.startX) * e;
      const nextZ = parkour.startZ + (parkour.targetZ - parkour.startZ) * e;
      // Parabolic arc clearing obstacle top
      const baseLineY = parkour.startY + (parkour.targetY - parkour.startY) * e;
      const arcBoost = Math.max(0, peakY - Math.max(parkour.startY, parkour.targetY)) + 0.28;
      const nextY = baseLineY + Math.sin(t * Math.PI) * arcBoost;

      // Safety check: if unexpected solid geometry blocks exit mid-vault, cancel cleanly
      if (
        t > 0.25 &&
        !isPositionClearOfObstacles(
          nextX,
          nextY,
          nextZ,
          DEFAULT_CAPSULE_RADIUS * 0.72,
          DEFAULT_SLIDE_HEIGHT,
          ctx.boxes,
          ctx.cylinders
        )
      ) {
        // Eject safely back toward start side
        player.vx = -parkour.momentumX * 0.35;
        player.vz = -parkour.momentumZ * 0.35;
        player.vy = -1.0;
        exitToNone(parkour);
        events.push('parkour_cancel');
        break;
      }

      player.x = nextX;
      player.y = nextY;
      player.z = nextZ;
      player.yaw = parkour.surfaceYaw;
      player.grounded = false;
      player.moveSpeed = VAULT_EXIT_SPEED;
      parkour.bodyPitch = Math.sin(t * Math.PI) * 0.62;
      parkour.bodyRoll = Math.sin(t * Math.PI) * 0.16;
      parkour.bodyOffsetY = 0;

      if (t >= 1) {
        player.x = parkour.targetX;
        player.y = parkour.targetY;
        player.z = parkour.targetZ;
        player.vx = parkour.momentumX;
        player.vz = parkour.momentumZ;
        player.vy = 0;
        player.grounded = true;
        exitToNone(parkour);
      }
      break;
    }

    case 'ledge_grab': {
      overridePhysics = true;
      const t = clamp(parkour.phaseTimer / Math.max(0.01, parkour.actionDuration), 0, 1);
      parkour.progress = t;
      const e = smoothstep(t);
      player.x = parkour.startX + (parkour.targetX - parkour.startX) * e;
      player.y = parkour.startY + (parkour.targetY - parkour.startY) * e;
      player.z = parkour.startZ + (parkour.targetZ - parkour.startZ) * e;
      player.yaw = dampAngleRad(player.yaw, parkour.surfaceYaw, 18, dt);
      player.vx = 0;
      player.vy = 0;
      player.vz = 0;
      player.grounded = false;
      player.moveSpeed = 0;

      if (t >= 1) {
        player.x = parkour.targetX;
        player.y = parkour.targetY;
        player.z = parkour.targetZ;
        player.yaw = parkour.surfaceYaw;
        enterMode(parkour, 'ledge_hang', events);
      }
      break;
    }

    case 'ledge_hang':
    case 'ledge_shimmy': {
      overridePhysics = true;
      const anchor = findAnchorById(parkour.anchorId, candidates, ctx);
      if (!anchor) {
        exitToNone(parkour);
        events.push('parkour_cancel');
        break;
      }

      // Drop off ledge on crouch press
      if (input.crouchSlideJustPressed) {
        parkour.lastAnchorId = anchor.id;
        parkour.regrabCooldown = 0.36;
        player.vy = -1.2;
        player.grounded = false;
        exitToNone(parkour);
        break;
      }

      // Smooth timed corner-wrap arc between abutting ledges (no instant teleport!)
      if (parkour.cornerWrapActive) {
        const targetAnchor = findAnchorById(parkour.transitionTargetAnchorId, candidates, ctx);
        if (!targetAnchor) {
          exitToNone(parkour);
          events.push('parkour_cancel');
          break;
        }
        const t = clamp(parkour.phaseTimer / Math.max(0.01, parkour.actionDuration), 0, 1);
        const e = smoothstep(t);
        parkour.progress = t;

        // Push slightly outward along averaged corner normal so limbs never clip through stone edge
        const arcNx = parkour.transitionStartNormalX + parkour.transitionTargetNormalX;
        const arcNz = parkour.transitionStartNormalZ + parkour.transitionTargetNormalZ;
        const arcN = normalizeXZ(arcNx, arcNz);
        const arcPush = Math.sin(e * Math.PI) * LEDGE_CORNER_WRAP_ARC;

        player.x = parkour.startX + (parkour.targetX - parkour.startX) * e + arcN.x * arcPush;
        player.y = parkour.startY + (parkour.targetY - parkour.startY) * e;
        player.z = parkour.startZ + (parkour.targetZ - parkour.startZ) * e + arcN.z * arcPush;
        const yawDiff = normalizeAngleRad(parkour.transitionTargetYaw - parkour.transitionStartYaw);
        player.yaw = normalizeAngleRad(parkour.transitionStartYaw + yawDiff * e);
        player.vx = 0;
        player.vy = 0;
        player.vz = 0;
        player.grounded = false;
        player.moveSpeed = LEDGE_SHIMMY_SPEED;

        const curNx =
          parkour.transitionStartNormalX +
          (parkour.transitionTargetNormalX - parkour.transitionStartNormalX) * e;
        const curNz =
          parkour.transitionStartNormalZ +
          (parkour.transitionTargetNormalZ - parkour.transitionStartNormalZ) * e;
        const curN = normalizeXZ(curNx, curNz);
        parkour.wallNormalX = curN.x;
        parkour.wallNormalZ = curN.z;
        parkour.surfaceYaw = player.yaw;

        if (t >= 1) {
          parkour.anchorId = targetAnchor.id;
          parkour.anchorParamT = parkour.transitionTargetParamT;
          parkour.cornerWrapActive = false;
          parkour.transitionTargetMode = null;
          parkour.transitionTargetAnchorId = null;
          parkour.actionDuration = 0;
          parkour.progress = 0;
          parkour.phaseTimer = 0;
          const landed = computeLedgePlacement(targetAnchor, parkour.anchorParamT);
          player.x = landed.x;
          player.y = landed.y;
          player.z = landed.z;
          player.yaw = landed.yaw;
          parkour.wallNormalX = landed.normalX;
          parkour.wallNormalZ = landed.normalZ;
          parkour.surfaceYaw = landed.yaw;
        }
        parkour.cameraPivotOffsetY = dampVal(parkour.cameraPivotOffsetY, 0.45, 7, dt);
        parkour.cameraDistOffset = dampVal(parkour.cameraDistOffset, 0.9, 6, dt);
        break;
      }

      // Determine wall-local inputs from world wish vector
      const n = normalizeXZ(anchor.normalX, anchor.normalZ);
      const rightX = n.z; // player's right when facing inward (-n)
      const rightZ = -n.x;
      const moveAlongLedge = wish.x * rightX + wish.z * rightZ;
      const moveOutward = wish.x * n.x + wish.z * n.z;

      // Contextual Backflip off ledge: pull away from wall + Jump
      if (input.jumpJustPressed && moveOutward > 0.45) {
        startBackflip(parkour, player, n.x, n.z, events);
        consumedJump = true;
        break;
      }

      // Climb up onto top surface (Jump OR forward+parkour)
      const wantsClimb = input.jumpJustPressed || (input.parkourJustPressed && moveOutward < 0.2);
      if (wantsClimb) {
        const dest = validateLedgeClimbUp(anchor, parkour.anchorParamT, ctx);
        if (dest) {
          parkour.startX = player.x;
          parkour.startY = player.y;
          parkour.startZ = player.z;
          parkour.targetX = dest.x;
          parkour.targetY = dest.y;
          parkour.targetZ = dest.z;
          parkour.actionDuration = LEDGE_CLIMB_DURATION;
          parkour.stamina = Math.max(0, parkour.stamina - LEDGE_CLIMB_STAMINA_COST);
          parkour.cameraPivotOffsetY = 0.55;
          enterMode(parkour, 'ledge_climb', events, 'ledge_climb');
          consumedJump = true;
          break;
        }
        // Blocked overhead — remain hanging safely
        consumedJump = true;
      }

      // Horizontal shimmy along ledge segment with endpoint clamping & connected seam transfer
      const segLen = Math.hypot(anchor.x2 - anchor.x1, anchor.z2 - anchor.z1);
      if (segLen > 0.25 && Math.abs(moveAlongLedge) > 0.22) {
        const segDirX = (anchor.x2 - anchor.x1) / segLen;
        const segDirZ = (anchor.z2 - anchor.z1) / segLen;
        const signDot = segDirX * rightX + segDirZ * rightZ >= 0 ? 1 : -1;
        const deltaT = ((moveAlongLedge * signDot * LEDGE_SHIMMY_SPEED) / segLen) * dt;
        const rawNextT = parkour.anchorParamT + deltaT;

        if (rawNextT < 0 || rawNextT > 1) {
          const endX = rawNextT < 0 ? anchor.x1 : anchor.x2;
          const endZ = rawNextT < 0 ? anchor.z1 : anchor.z2;
          const nextLedge = findConnectedLedge(anchor, endX, anchor.y1, endZ, candidates);
          if (nextLedge) {
            const destPlace = computeLedgePlacement(nextLedge.anchor, nextLedge.t);
            const startN = normalizeXZ(anchor.normalX, anchor.normalZ);
            const normalDot = startN.x * destPlace.normalX + startN.z * destPlace.normalZ;
            const gapDist = Math.hypot(destPlace.x - player.x, destPlace.z - player.z);
            if (normalDot < 0.92 || gapDist > 0.25) {
              // Begin smooth corner-wrap transition instead of snapping anchor position
              parkour.cornerWrapActive = true;
              parkour.transitionTargetMode = 'ledge_shimmy';
              parkour.transitionTargetAnchorId = nextLedge.anchor.id;
              parkour.transitionTargetParamT = nextLedge.t;
              parkour.startX = player.x;
              parkour.startY = player.y;
              parkour.startZ = player.z;
              parkour.targetX = destPlace.x;
              parkour.targetY = destPlace.y;
              parkour.targetZ = destPlace.z;
              parkour.transitionStartYaw = player.yaw;
              parkour.transitionTargetYaw = destPlace.yaw;
              parkour.transitionStartNormalX = startN.x;
              parkour.transitionStartNormalZ = startN.z;
              parkour.transitionTargetNormalX = destPlace.normalX;
              parkour.transitionTargetNormalZ = destPlace.normalZ;
              parkour.actionDuration = LEDGE_CORNER_WRAP_DURATION;
              parkour.shimmyDir = moveAlongLedge > 0 ? 1 : -1;
              enterMode(parkour, 'ledge_shimmy', events, 'ledge_shimmy_step');
              break;
            }
            parkour.anchorId = nextLedge.anchor.id;
            parkour.anchorParamT = nextLedge.t;
          } else {
            parkour.anchorParamT = clamp(rawNextT, 0, 1);
          }
        } else {
          parkour.anchorParamT = rawNextT;
        }
        parkour.shimmyDir = moveAlongLedge > 0 ? 1 : -1;
        if (parkour.mode !== 'ledge_shimmy') {
          enterMode(parkour, 'ledge_shimmy', events, 'ledge_shimmy_step');
        }
      } else {
        parkour.shimmyDir = 0;
        if (parkour.mode !== 'ledge_hang') {
          enterMode(parkour, 'ledge_hang', events);
        }
      }

      const activeAnchor = findAnchorById(parkour.anchorId, candidates, ctx) ?? anchor;
      const placement = computeLedgePlacement(activeAnchor, parkour.anchorParamT);
      player.x = placement.x;
      player.y = placement.y;
      player.z = placement.z;
      player.yaw = placement.yaw;
      player.vx = 0;
      player.vy = 0;
      player.vz = 0;
      player.grounded = false;
      player.moveSpeed = Math.abs(parkour.shimmyDir) * LEDGE_SHIMMY_SPEED;
      parkour.wallNormalX = placement.normalX;
      parkour.wallNormalZ = placement.normalZ;
      parkour.surfaceYaw = placement.yaw;
      parkour.cameraPivotOffsetY = dampVal(parkour.cameraPivotOffsetY, 0.45, 7, dt);
      parkour.cameraDistOffset = dampVal(parkour.cameraDistOffset, 0.9, 6, dt);
      break;
    }

    case 'ledge_climb': {
      overridePhysics = true;
      const t = clamp(parkour.phaseTimer / Math.max(0.01, parkour.actionDuration), 0, 1);
      parkour.progress = t;

      // Verify target anchor still exists for pillar/beam pull-ups (handles interruption safely)
      const destMode = parkour.transitionTargetMode;
      if (destMode === 'pillar_perch' || destMode === 'beam_balance') {
        const activeAnchor = findAnchorById(parkour.anchorId, candidates, ctx);
        if (!activeAnchor) {
          exitToNone(parkour);
          events.push('parkour_cancel');
          break;
        }
      }

      // Allow safe cancellation only during early vertical pull phase before mantling onto deck
      if (t < 0.45 && input.crouchSlideJustPressed) {
        parkour.lastAnchorId = parkour.anchorId;
        parkour.regrabCooldown = 0.36;
        player.vy = -1.2;
        player.grounded = false;
        exitToNone(parkour);
        events.push('parkour_cancel');
        break;
      }

      // Two-stage PoP pull-up: first rise vertically clear of lip, then mantle forward onto deck
      if (t < 0.56) {
        const upT = smoothstep(t / 0.56);
        player.x = parkour.startX;
        player.y = parkour.startY + (parkour.targetY - parkour.startY) * upT;
        player.z = parkour.startZ;
        parkour.bodyPitch = upT * 0.28;
      } else {
        const fwdT = smoothstep((t - 0.56) / 0.44);
        player.x = parkour.startX + (parkour.targetX - parkour.startX) * fwdT;
        player.y = parkour.targetY + Math.sin(fwdT * Math.PI) * 0.14;
        player.z = parkour.startZ + (parkour.targetZ - parkour.startZ) * fwdT;
        parkour.bodyPitch = (1 - fwdT) * 0.34;
      }
      player.grounded = false;
      player.vx = 0;
      player.vy = 0;
      player.vz = 0;
      player.yaw = parkour.surfaceYaw;
      player.moveSpeed = 1.6;

      if (t >= 1) {
        player.x = parkour.targetX;
        player.y = parkour.targetY;
        player.z = parkour.targetZ;
        player.grounded = true;
        parkour.bodyPitch = 0;
        parkour.bodyRoll = 0;
        parkour.bodyOffsetY = 0;
        parkour.actionDuration = 0;
        if (destMode === 'pillar_perch') {
          parkour.transitionTargetMode = null;
          enterMode(parkour, 'pillar_perch', events, 'pillar_perch');
        } else if (destMode === 'beam_balance') {
          parkour.transitionTargetMode = null;
          parkour.beamBalanceOffset = 0;
          enterMode(parkour, 'beam_balance', events, 'beam_mount');
        } else {
          exitToNone(parkour);
        }
      }
      break;
    }

    case 'cliff_climb': {
      overridePhysics = true;
      const anchor = findAnchorById(parkour.anchorId, candidates, ctx);
      if (!anchor) {
        exitToNone(parkour);
        events.push('parkour_cancel');
        break;
      }

      const n = normalizeXZ(anchor.normalX, anchor.normalZ);
      const rightX = n.z;
      const rightZ = -n.x;
      const moveRight = wish.x * rightX + wish.z * rightZ;
      const moveIntoWall = wish.x * -n.x + wish.z * -n.z;
      const moveOutward = -moveIntoWall;

      // Drop cleanly on crouch
      if (input.crouchSlideJustPressed) {
        parkour.lastAnchorId = anchor.id;
        parkour.regrabCooldown = 0.42;
        player.vy = -1.2;
        player.grounded = false;
        exitToNone(parkour);
        break;
      }

      // Contextual backflip off cliff
      if (input.jumpJustPressed && moveOutward > 0.38) {
        startBackflip(parkour, player, n.x, n.z, events);
        consumedJump = true;
        break;
      }

      // Normal wall kick-off on Jump
      if (input.jumpJustPressed) {
        parkour.lastAnchorId = anchor.id;
        parkour.regrabCooldown = 0.35;
        player.vx = n.x * 4.4;
        player.vz = n.z * 4.4;
        player.vy = 7.4;
        player.grounded = false;
        exitToNone(parkour);
        consumedJump = true;
        break;
      }

      const climbY = Math.abs(moveIntoWall) > 0.15 ? moveIntoWall : input.moveForward;
      const climbX = moveRight;
      parkour.climbMoveX = clamp(climbX, -1, 1);
      parkour.climbMoveY = clamp(climbY, -1, 1);

      const isMoving = Math.abs(climbX) > 0.18 || Math.abs(climbY) > 0.18;
      const drain = isMoving ? CLIFF_STAMINA_DRAIN_CLIMB : CLIFF_STAMINA_DRAIN_HOLD;
      parkour.stamina = Math.max(0, parkour.stamina - drain * dt);

      if (parkour.stamina <= 0) {
        parkour.lastAnchorId = anchor.id;
        parkour.regrabCooldown = 0.65;
        player.vy = -1.5;
        player.grounded = false;
        exitToNone(parkour);
        events.push('stamina_empty');
        break;
      }

      const segLen = Math.hypot(anchor.x2 - anchor.x1, anchor.z2 - anchor.z1);
      if (segLen > 0.25 && Math.abs(climbX) > 0.18) {
        const segDirX = (anchor.x2 - anchor.x1) / segLen;
        const segDirZ = (anchor.z2 - anchor.z1) / segLen;
        const signDot = segDirX * rightX + segDirZ * rightZ >= 0 ? 1 : -1;
        parkour.anchorParamT = clamp(
          parkour.anchorParamT + ((climbX * signDot * CLIFF_CLIMB_SIDE_SPEED) / segLen) * dt,
          0.02,
          0.98
        );
      }

      const segX = anchor.x1 + (anchor.x2 - anchor.x1) * parkour.anchorParamT;
      const segZ = anchor.z1 + (anchor.z2 - anchor.z1) * parkour.anchorParamT;
      const minY = Math.min(anchor.y1, anchor.y2);
      const topY = Math.max(anchor.y1, anchor.y2) + anchor.height;

      const vSpeed = climbY > 0 ? CLIFF_CLIMB_UP_SPEED : CLIFF_CLIMB_DOWN_SPEED;
      const nextY = player.y + climbY * vSpeed * dt;

      // Release safely at the very bottom if climbing down onto ground
      if (nextY <= minY + 0.05 && climbY < -0.2) {
        player.y = minY;
        player.grounded = true;
        exitToNone(parkour);
        break;
      }

      // Mantle over top edge if upper platform is clear!
      if (nextY + 1.45 >= topY && climbY > 0.25) {
        const standX = segX - n.x * 0.78;
        const standZ = segZ - n.z * 0.78;
        const standY = ctx.groundSampleFn ? Math.max(topY - 0.5, ctx.groundSampleFn(standX, topY + 1.4, standZ)) : topY;
        if (
          isPositionClearOfObstacles(
            standX,
            standY,
            standZ,
            DEFAULT_CAPSULE_RADIUS * 0.9,
            DEFAULT_CAPSULE_HEIGHT,
            ctx.boxes,
            ctx.cylinders
          )
        ) {
          parkour.startX = player.x;
          parkour.startY = player.y;
          parkour.startZ = player.z;
          parkour.targetX = standX;
          parkour.targetY = standY;
          parkour.targetZ = standZ;
          parkour.actionDuration = LEDGE_CLIMB_DURATION;
          enterMode(parkour, 'ledge_climb', events, 'ledge_climb');
          break;
        }
      }

      player.x = segX + n.x * CLIFF_FACE_OFFSET;
      player.z = segZ + n.z * CLIFF_FACE_OFFSET;
      player.y = clamp(nextY, minY, Math.max(minY, topY - 1.45));
      player.yaw = Math.atan2(-n.x, -n.z);
      player.vx = 0;
      player.vy = 0;
      player.vz = 0;
      player.grounded = false;
      player.moveSpeed = isMoving ? 1.8 : 0;
      parkour.progress = clamp((player.y - minY) / Math.max(0.1, topY - minY), 0, 1);
      parkour.cameraPivotOffsetY = dampVal(parkour.cameraPivotOffsetY, 0.42, 7, dt);
      parkour.cameraDistOffset = dampVal(parkour.cameraDistOffset, 1.35, 6, dt);
      break;
    }

    case 'backflip': {
      overridePhysics = true;
      const t = clamp(parkour.phaseTimer / Math.max(0.01, parkour.actionDuration), 0, 1);
      parkour.progress = t;

      // Full backward 360° pitch rotation completing before touchdown
      parkour.bodyPitch = -t * Math.PI * 2;
      parkour.bodyRoll = 0;
      updateComPivotOffset(parkour);

      player.vy -= BACKFLIP_GRAVITY * dt;
      const resolved = resolveXZCollisions(
        player.x + player.vx * dt,
        player.y,
        player.z + player.vz * dt,
        parkour.capsuleRadius,
        parkour.capsuleHeight,
        ctx.boxes,
        ctx.cylinders,
        ctx.bounds
      );
      player.x = resolved.x;
      player.z = resolved.z;
      player.y += player.vy * dt;
      player.moveSpeed = Math.hypot(player.vx, player.vz);

      const groundY = ctx.groundSampleFn
        ? ctx.groundSampleFn(player.x, player.y + 0.5, player.z)
        : player.groundY;
      player.groundY = groundY;

      if (player.y <= groundY && player.vy <= 0) {
        player.y = groundY;
        player.vy = 0;
        player.grounded = true;
        exitToNone(parkour);
      } else if (t >= 1) {
        // Rotation complete in mid-air (e.g. backflipping off a high ledge) -> normal free-fall
        parkour.bodyPitch = 0;
        parkour.bodyOffsetY = 0;
        player.vy = Math.min(player.vy, -0.5);
        exitToNone(parkour);
      } else {
        // Keep vertical gravity gentle fallback for tests without ground
        void PARKOUR_GRAVITY;
      }
      break;
    }

    case 'wall_run_left':
    case 'wall_run_right': {
      overridePhysics = true;
      parkour.wallRunTimer += dt;
      parkour.stamina = Math.max(0, parkour.stamina - WALL_RUN_STAMINA_DRAIN * dt);
      parkour.progress = clamp(parkour.wallRunTimer / WALL_RUN_MAX_DURATION, 0, 1);

      // Drop off cleanly on Crouch
      if (input.crouchSlideJustPressed) {
        parkour.wallCoyoteTimer = WALL_COYOTE_DURATION;
        parkour.regrabCooldown = 0.35;
        player.vx = parkour.wallNormalX * 2.1;
        player.vz = parkour.wallNormalZ * 2.1;
        player.vy = -0.8;
        exitToNone(parkour, true);
        break;
      }

      const runDir = normalizeXZ(parkour.momentumX, parkour.momentumZ);
      // Wall Jump!
      if (input.jumpJustPressed) {
        startWallJump(
          parkour,
          player,
          parkour.wallNormalX,
          parkour.wallNormalZ,
          runDir.x,
          runDir.z,
          WALL_JUMP_TANGENT_SPEED,
          events
        );
        consumedJump = true;
        break;
      }

      if (parkour.stamina <= 0) {
        parkour.regrabCooldown = 0.5;
        player.vx = parkour.wallNormalX * 1.8;
        player.vz = parkour.wallNormalZ * 1.8;
        player.vy = -1.2;
        exitToNone(parkour, true);
        events.push('stamina_empty');
        break;
      }

      // Maintain parabolic vertical arc along wall (slight rise first, gentle fall later)
      const gravScale = parkour.wallRunTimer < 0.65 ? 0.22 : 0.42;
      parkour.momentumY -= PARKOUR_GRAVITY * gravScale * dt;
      const horizSpeed = Math.max(5.2, Math.hypot(parkour.momentumX, parkour.momentumZ));
      player.vx = runDir.x * horizSpeed;
      player.vz = runDir.z * horizSpeed;
      player.vy = parkour.momentumY;
      player.moveSpeed = horizSpeed;

      const resolved = resolveXZCollisions(
        player.x + player.vx * dt,
        player.y,
        player.z + player.vz * dt,
        parkour.capsuleRadius,
        parkour.capsuleHeight,
        ctx.boxes,
        ctx.cylinders,
        ctx.bounds
      );
      player.x = resolved.x;
      player.z = resolved.z;
      player.y += player.vy * dt;
      player.grounded = false;

      // Stay anchored horizontally along wall & verify wall hasn't ended
      let wallStillValid = false;
      const anchor = findAnchorById(parkour.anchorId, candidates, ctx);
      if (anchor) {
        const seg = pointToSegmentDistance3D(player.x, player.y, player.z, anchor.x1, anchor.y1, anchor.z1, anchor.x2, anchor.y2, anchor.z2);
        const segLen = Math.hypot(anchor.x2 - anchor.x1, anchor.z2 - anchor.z1);
        const marginT = segLen > 0.2 ? 0.3 / segLen : 0.05;
        if (seg.t > -marginT && seg.t < 1 + marginT) {
          wallStillValid = true;
          parkour.anchorParamT = clamp(seg.t, 0, 1);
          const distFromPlane = (player.x - seg.closestX) * parkour.wallNormalX + (player.z - seg.closestZ) * parkour.wallNormalZ;
          if (Math.abs(distFromPlane) < 1.25) {
            player.x += (WALL_RUN_OFFSET - distFromPlane) * parkour.wallNormalX * Math.min(1, dt * 12);
            player.z += (WALL_RUN_OFFSET - distFromPlane) * parkour.wallNormalZ * Math.min(1, dt * 12);
          }
        }
      } else {
        const sideProbe = parkour.mode === 'wall_run_left' ? probes.leftWallHit : probes.rightWallHit;
        wallStillValid = sideProbe.hit && sideProbe.distance <= WALL_RUN_DETECT_DIST + 0.35;
      }

      parkour.bodyRoll = dampVal(parkour.bodyRoll, parkour.mode === 'wall_run_right' ? -0.34 : 0.34, 14, dt);
      parkour.cameraRoll = dampVal(parkour.cameraRoll, parkour.mode === 'wall_run_right' ? 0.1 : -0.1, 10, dt);
      parkour.wallCoyoteTimer = WALL_COYOTE_DURATION;

      // Ground check if wall runs down to a slope
      if (ctx.groundSampleFn) {
        const gY = ctx.groundSampleFn(player.x, player.y + 0.4, player.z);
        if (player.y <= gY && player.vy <= 0) {
          player.y = gY;
          player.vy = 0;
          player.grounded = true;
          exitToNone(parkour);
          break;
        }
      }

      // Wall ended or duration expired -> release with preserved momentum & coyote window
      if (!wallStillValid || parkour.wallRunTimer >= WALL_RUN_MAX_DURATION) {
        parkour.wallCoyoteTimer = WALL_COYOTE_DURATION;
        parkour.regrabCooldown = 0.22;
        player.vx = runDir.x * horizSpeed * 0.88 + (wallStillValid ? parkour.wallNormalX * 1.4 : 0);
        player.vz = runDir.z * horizSpeed * 0.88 + (wallStillValid ? parkour.wallNormalZ * 1.4 : 0);
        player.vy = Math.max(player.vy, wallStillValid ? 1.0 : 2.2);
        exitToNone(parkour, true);
      }
      break;
    }

    case 'wall_run_up': {
      overridePhysics = true;
      parkour.wallRunTimer += dt;
      parkour.stamina = Math.max(0, parkour.stamina - WALL_RUN_STAMINA_DRAIN * 1.15 * dt);
      parkour.progress = clamp(parkour.wallRunTimer / WALL_RUN_UP_DURATION, 0, 1);

      if (input.jumpJustPressed) {
        startWallJump(parkour, player, parkour.wallNormalX, parkour.wallNormalZ, 0, 0, 0, events);
        consumedJump = true;
        break;
      }

      if (input.crouchSlideJustPressed || parkour.stamina <= 0) {
        if (parkour.stamina <= 0) events.push('stamina_empty');
        parkour.regrabCooldown = 0.38;
        player.vx = parkour.wallNormalX * 1.8;
        player.vz = parkour.wallNormalZ * 1.8;
        player.vy = -1.0;
        exitToNone(parkour, true);
        break;
      }

      const upVel = WALL_RUN_UP_SPEED * Math.max(0, 1 - parkour.progress * 0.92);
      player.y += upVel * dt;
      player.vy = upVel;
      player.vx = 0;
      player.vz = 0;
      player.grounded = false;
      player.moveSpeed = upVel;
      parkour.wallCoyoteTimer = WALL_COYOTE_DURATION;

      // Auto-grab ledge at top of vertical wall run!
      const grab = findNearestGrabbableLedge(player, candidates, null, ctx.boxes, ctx.cylinders);
      if (grab) {
        startLedgeGrab(parkour, player, grab.anchor, grab.placement, events);
        break;
      }

      if (parkour.wallRunTimer >= WALL_RUN_UP_DURATION) {
        enterMode(parkour, 'wall_slide', events);
      }
      break;
    }

    case 'wall_slide': {
      overridePhysics = true;
      parkour.wallCoyoteTimer = WALL_COYOTE_DURATION;
      player.vy = Math.max(-WALL_SLIDE_MAX_FALL, player.vy - PARKOUR_GRAVITY * 0.35 * dt);
      player.y += player.vy * dt;
      player.vx = 0;
      player.vz = 0;
      player.grounded = false;
      player.moveSpeed = Math.abs(player.vy);

      if (input.jumpJustPressed) {
        startWallJump(parkour, player, parkour.wallNormalX, parkour.wallNormalZ, 0, 0, 0, events);
        consumedJump = true;
        break;
      }

      if (input.crouchSlideJustPressed || !probes.forwardChestHit.hit) {
        exitToNone(parkour, true);
        break;
      }

      if (ctx.groundSampleFn) {
        const gY = ctx.groundSampleFn(player.x, player.y + 0.35, player.z);
        if (player.y <= gY) {
          player.y = gY;
          player.vy = 0;
          player.grounded = true;
          exitToNone(parkour);
        }
      }
      break;
    }

    case 'wall_jump': {
      overridePhysics = true;
      const t = clamp(parkour.phaseTimer / Math.max(0.01, parkour.actionDuration), 0, 1);
      parkour.progress = t;

      player.vy -= PARKOUR_GRAVITY * 0.92 * dt;
      const resolved = resolveXZCollisions(
        player.x + player.vx * dt,
        player.y,
        player.z + player.vz * dt,
        parkour.capsuleRadius,
        parkour.capsuleHeight,
        ctx.boxes,
        ctx.cylinders,
        ctx.bounds
      );
      player.x = resolved.x;
      player.z = resolved.z;
      player.y += player.vy * dt;
      player.grounded = false;
      player.moveSpeed = Math.hypot(player.vx, player.vz);
      parkour.bodyPitch = (1 - t) * 0.22;

      // Immediately chain to opposing walls, ledges, poles, ropes, pillars, or windows!
      if (parkour.phaseTimer >= 0.08 && candidates.length > 0) {
        const swing = findNearestSwingAnchor(player, candidates, null);
        if (swing) {
          startSwing(parkour, player, swing, wish, events);
          break;
        }
        const ledge = findNearestGrabbableLedge(player, candidates, null, ctx.boxes, ctx.cylinders);
        if (ledge) {
          startLedgeGrab(parkour, player, ledge.anchor, ledge.placement, events);
          break;
        }
        const pillarHit = findNearestPillarTarget(player, candidates, null, true);
        if (pillarHit && pillarHit.action === 'perch') {
          parkour.anchorId = pillarHit.anchor.id;
          player.x = pillarHit.anchor.x1;
          player.y = pillarHit.topY;
          player.z = pillarHit.anchor.z1;
          player.vx = 0;
          player.vy = 0;
          player.vz = 0;
          player.grounded = true;
          enterMode(parkour, 'pillar_perch', events, 'pillar_perch');
          break;
        }
        const oppWall = findWallRunSurface(player, wish, probes, candidates, parkour, false);
        if (oppWall && isOpposingWall(oppWall.normalX, oppWall.normalZ, oppWall.anchorId, parkour)) {
          startWallRun(parkour, player, oppWall, events);
          break;
        }
      }

      const groundY = ctx.groundSampleFn ? ctx.groundSampleFn(player.x, player.y + 0.5, player.z) : player.groundY;
      if (player.y <= groundY && player.vy <= 0) {
        player.y = groundY;
        player.vy = 0;
        player.grounded = true;
        exitToNone(parkour);
      } else if (t >= 1) {
        exitToNone(parkour, true);
      }
      break;
    }

    case 'pillar_grab': {
      overridePhysics = true;
      const t = clamp(parkour.phaseTimer / Math.max(0.01, parkour.actionDuration), 0, 1);
      parkour.progress = t;
      const e = smoothstep(t);
      player.x = parkour.startX + (parkour.targetX - parkour.startX) * e;
      player.y = parkour.startY + (parkour.targetY - parkour.startY) * e;
      player.z = parkour.startZ + (parkour.targetZ - parkour.startZ) * e;
      player.yaw = dampAngleRad(player.yaw, parkour.surfaceYaw, 18, dt);
      player.vx = 0;
      player.vy = 0;
      player.vz = 0;
      player.grounded = false;

      if (input.crouchSlideJustPressed) {
        parkour.regrabCooldown = 0.4;
        player.vy = -1.0;
        exitToNone(parkour);
        break;
      }

      // Smooth timed pull-up onto pillar perch on Space / X (replaces instant snap)
      const anchor = findAnchorById(parkour.anchorId, candidates, ctx);
      if (anchor && (input.jumpJustPressed || input.parkourJustPressed)) {
        const topY = anchor.y1 + anchor.height;
        const canStand = isPositionClearOfObstacles(
          anchor.x1,
          topY,
          anchor.z1,
          DEFAULT_CAPSULE_RADIUS * 0.85,
          DEFAULT_CAPSULE_HEIGHT,
          ctx.boxes,
          ctx.cylinders
        );
        if (canStand) {
          parkour.startX = player.x;
          parkour.startY = player.y;
          parkour.startZ = player.z;
          parkour.targetX = anchor.x1;
          parkour.targetY = topY;
          parkour.targetZ = anchor.z1;
          parkour.actionDuration = PILLAR_CLIMB_DURATION;
          parkour.transitionTargetMode = 'pillar_perch';
          parkour.stamina = Math.max(0, parkour.stamina - LEDGE_CLIMB_STAMINA_COST);
          parkour.cameraPivotOffsetY = 0.52;
          enterMode(parkour, 'ledge_climb', events, 'ledge_climb');
        }
        consumedJump = true;
      }
      break;
    }

    case 'pillar_perch': {
      overridePhysics = true;
      const anchor = findAnchorById(parkour.anchorId, candidates, ctx);
      if (!anchor) {
        exitToNone(parkour);
        events.push('parkour_cancel');
        break;
      }

      const topY = anchor.y1 + anchor.height;
      player.x = anchor.x1;
      player.y = topY;
      player.z = anchor.z1;
      player.vx = 0;
      player.vy = 0;
      player.vz = 0;
      player.grounded = true;
      parkour.stamina = Math.min(parkour.maxStamina, parkour.stamina + PILLAR_PERCH_STAMINA_REGEN * dt);
      if (wish.mag > 0.15) {
        player.yaw = dampAngleRad(player.yaw, Math.atan2(wish.x, wish.z), 12, dt);
        player.moveSpeed = 0.4;
      } else {
        player.moveSpeed = 0;
      }

      if (input.crouchSlideJustPressed) {
        parkour.lastAnchorId = anchor.id;
        parkour.regrabCooldown = 0.42;
        player.grounded = false;
        player.vy = -0.5;
        player.x += Math.sin(player.yaw) * 0.65;
        player.z += Math.cos(player.yaw) * 0.65;
        exitToNone(parkour);
        break;
      }

      if (input.jumpJustPressed) {
        const aimX = wish.mag > 0.2 ? wish.x : Math.sin(player.yaw);
        const aimZ = wish.mag > 0.2 ? wish.z : Math.cos(player.yaw);
        const allAnchors = ctx.anchors ?? candidates;
        const aimed = findAimedPillarJumpTarget(anchor.x1, topY, anchor.z1, aimX, aimZ, allAnchors, anchor.id);
        parkour.lastAnchorId = anchor.id;
        parkour.regrabCooldown = 0.34;
        if (aimed) {
          player.vx = aimed.vx;
          player.vy = aimed.vy;
          player.vz = aimed.vz;
          player.yaw = aimed.yaw;
        } else {
          const aimN = normalizeXZ(aimX, aimZ);
          player.vx = aimN.x * PILLAR_PRECISION_SPEED;
          player.vz = aimN.z * PILLAR_PRECISION_SPEED;
          player.vy = PILLAR_PRECISION_JUMP_VEL;
        }
        player.grounded = false;
        exitToNone(parkour);
        consumedJump = true;
      }
      break;
    }

    case 'beam_balance': {
      overridePhysics = true;
      const anchor = findAnchorById(parkour.anchorId, candidates, ctx);
      if (!anchor) {
        exitToNone(parkour);
        events.push('parkour_cancel');
        break;
      }

      const sample = sampleBeamAnchor(anchor, parkour.beamParamT);
      const along = wish.x * sample.dirX + wish.z * sample.dirZ;
      const lateral = wish.x * sample.rightX + wish.z * sample.rightZ;

      // Drop cleanly underneath the beam into hang!
      if (input.crouchSlideJustPressed) {
        player.y = sample.y - BEAM_HANG_DROP;
        player.grounded = false;
        parkour.beamBalanceOffset = 0;
        parkour.bodyRoll = 0;
        enterMode(parkour, 'beam_hang', events, 'beam_hang');
        break;
      }

      if (input.jumpJustPressed) {
        const jDir = wish.mag > 0.25 ? normalizeXZ(wish.x, wish.z) : { x: sample.dirX, z: sample.dirZ };
        parkour.lastAnchorId = anchor.id;
        parkour.regrabCooldown = 0.38;
        player.vx = jDir.x * BEAM_JUMP_FWD_SPEED;
        player.vz = jDir.z * BEAM_JUMP_FWD_SPEED;
        player.vy = BEAM_JUMP_UP_VEL;
        player.grounded = false;
        exitToNone(parkour);
        consumedJump = true;
        break;
      }

      // Advance along beam segment
      const deltaT = ((along * BEAM_BALANCE_SPEED) / sample.length) * dt;
      const nextT = parkour.beamParamT + deltaT;

      // Sway & balance correction physics
      const swaySign = parkour.beamBalanceOffset >= 0 ? 1 : -1;
      const motionWobble = Math.abs(along) > 0.15 ? Math.sin(parkour.phaseTimer * 3.1) * BEAM_SWAY_DRIFT : 0;
      parkour.beamBalanceOffset += (motionWobble + lateral * BEAM_SWAY_CORRECT - parkour.beamBalanceOffset * 0.65) * dt;
      // Walking strongly perpendicular also tilts balance
      if (Math.abs(lateral) > 0.35 && Math.abs(along) < 0.2) {
        parkour.beamBalanceOffset += swaySign * 0.35 * dt;
      }

      if (Math.abs(parkour.beamBalanceOffset) >= 1.0) {
        // Balance lost -> tumble safely sideways off beam
        const sideSign = parkour.beamBalanceOffset >= 0 ? 1 : -1;
        parkour.lastAnchorId = anchor.id;
        parkour.regrabCooldown = 0.45;
        player.x += sample.rightX * sideSign * 0.65;
        player.z += sample.rightZ * sideSign * 0.65;
        player.vx = sample.rightX * sideSign * 2.4;
        player.vz = sample.rightZ * sideSign * 2.4;
        player.vy = -0.8;
        player.grounded = false;
        exitToNone(parkour);
        events.push('parkour_cancel');
        break;
      }

      // Walk off either end of beam with carried momentum
      if (nextT < -0.02 || nextT > 1.02) {
        const endSign = nextT > 1 ? 1 : -1;
        parkour.lastAnchorId = anchor.id;
        parkour.regrabCooldown = 0.3;
        player.vx = sample.dirX * endSign * BEAM_BALANCE_SPEED;
        player.vz = sample.dirZ * endSign * BEAM_BALANCE_SPEED;
        player.vy = 0;
        player.grounded = false;
        exitToNone(parkour);
        break;
      }

      parkour.beamParamT = clamp(nextT, 0, 1);
      const updated = sampleBeamAnchor(anchor, parkour.beamParamT);
      player.x = updated.x;
      player.y = updated.y;
      player.z = updated.z;
      player.grounded = true;
      player.moveSpeed = Math.abs(along) * BEAM_BALANCE_SPEED;
      if (Math.abs(along) > 0.15) {
        const faceSign = along >= 0 ? 1 : -1;
        player.yaw = dampAngleRad(player.yaw, Math.atan2(updated.dirX * faceSign, updated.dirZ * faceSign), 10, dt);
      }
      parkour.bodyRoll = parkour.beamBalanceOffset * 0.28;
      parkour.stamina = Math.min(parkour.maxStamina, parkour.stamina + PARKOUR_STAMINA_REGEN_GROUND * 0.5 * dt);
      break;
    }

    case 'beam_hang': {
      overridePhysics = true;
      const anchor = findAnchorById(parkour.anchorId, candidates, ctx);
      if (!anchor) {
        exitToNone(parkour);
        events.push('parkour_cancel');
        break;
      }

      const sample = sampleBeamAnchor(anchor, parkour.beamParamT);
      const along = wish.x * sample.dirX + wish.z * sample.dirZ;
      const isMoving = Math.abs(along) > 0.18;
      const drain = isMoving ? BEAM_HANG_STAMINA_MOVE : BEAM_HANG_STAMINA_HOLD;
      parkour.stamina = Math.max(0, parkour.stamina - drain * dt);

      if (parkour.stamina <= 0) {
        parkour.lastAnchorId = anchor.id;
        parkour.regrabCooldown = 0.55;
        player.vy = -1.2;
        player.grounded = false;
        exitToNone(parkour);
        events.push('stamina_empty');
        break;
      }

      if (input.crouchSlideJustPressed) {
        parkour.lastAnchorId = anchor.id;
        parkour.regrabCooldown = 0.42;
        player.vy = -1.0;
        player.grounded = false;
        exitToNone(parkour);
        break;
      }

      // Smooth timed pull-up onto beam balance on Jump (replaces instant snap)
      if (input.jumpJustPressed) {
        const canStand = isPositionClearOfObstacles(
          sample.x,
          sample.y,
          sample.z,
          DEFAULT_CAPSULE_RADIUS * 0.85,
          DEFAULT_CAPSULE_HEIGHT,
          ctx.boxes,
          ctx.cylinders
        );
        if (canStand) {
          parkour.startX = player.x;
          parkour.startY = player.y;
          parkour.startZ = player.z;
          parkour.targetX = sample.x;
          parkour.targetY = sample.y;
          parkour.targetZ = sample.z;
          parkour.actionDuration = BEAM_CLIMB_DURATION;
          parkour.transitionTargetMode = 'beam_balance';
          parkour.stamina = Math.max(0, parkour.stamina - LEDGE_CLIMB_STAMINA_COST);
          parkour.beamBalanceOffset = 0;
          parkour.cameraPivotOffsetY = 0.48;
          enterMode(parkour, 'ledge_climb', events, 'ledge_climb');
        }
        consumedJump = true;
        break;
      }

      parkour.beamParamT = clamp(parkour.beamParamT + ((along * BEAM_HANG_SHIMMY_SPEED) / sample.length) * dt, 0.02, 0.98);
      const updated = sampleBeamAnchor(anchor, parkour.beamParamT);
      player.x = updated.x;
      player.y = updated.y - BEAM_HANG_DROP;
      player.z = updated.z;
      player.vx = 0;
      player.vy = 0;
      player.vz = 0;
      player.grounded = false;
      player.moveSpeed = isMoving ? BEAM_HANG_SHIMMY_SPEED : 0;
      parkour.shimmyDir = isMoving ? (along > 0 ? 1 : -1) : 0;
      break;
    }

    case 'pole_swing':
    case 'rope_swing': {
      overridePhysics = true;
      const isRope = parkour.mode === 'rope_swing';
      const anchor = findAnchorById(parkour.anchorId, candidates, ctx);
      if (!anchor) {
        exitToNone(parkour);
        events.push('parkour_cancel');
        break;
      }

      if (isRope) {
        parkour.stamina = Math.max(0, parkour.stamina - SWING_STAMINA_DRAIN * dt);
        if (parkour.stamina <= 0) {
          parkour.lastAnchorId = anchor.id;
          parkour.regrabCooldown = 0.55;
          player.vy = -1.2;
          player.grounded = false;
          exitToNone(parkour);
          events.push('stamina_empty');
          break;
        }
      }

      // Safe drop on Crouch
      if (input.crouchSlideJustPressed) {
        parkour.lastAnchorId = anchor.id;
        parkour.regrabCooldown = 0.45;
        player.vy = -1.0;
        player.grounded = false;
        exitToNone(parkour);
        break;
      }

      // Optional vertical climb along vertical ropes
      const isVerticalRope = isRope && Math.abs(anchor.y2 - anchor.y1) > 1.2;
      if (isVerticalRope && Math.abs(input.moveForward) > 0.25) {
        parkour.swingLength = clamp(
          parkour.swingLength - input.moveForward * SWING_CLIMB_SPEED * dt,
          1.4,
          Math.max(1.8, anchor.height)
        );
      }

      // Real pendulum ODE: alpha = -(g / L) * sin(theta) - damping * omega + pump
      const pump = wish.x * parkour.swingAxisX + wish.z * parkour.swingAxisZ;
      const L = Math.max(1.2, parkour.swingLength);
      const alpha =
        -(SWING_GRAVITY / L) * Math.sin(parkour.swingAngle) -
        SWING_DAMPING * parkour.swingAngularVel +
        pump * SWING_PUMP_ACCEL;

      parkour.swingAngularVel = clamp(parkour.swingAngularVel + alpha * dt, -SWING_MAX_OMEGA, SWING_MAX_OMEGA);
      parkour.swingAngle = clamp(parkour.swingAngle + parkour.swingAngularVel * dt, -SWING_MAX_ANGLE, SWING_MAX_ANGLE);

      const sinT = Math.sin(parkour.swingAngle);
      const cosT = Math.cos(parkour.swingAngle);

      // Tangent velocity of pendulum bob
      const tanVx = parkour.swingAxisX * L * parkour.swingAngularVel * cosT;
      const tanVy = L * parkour.swingAngularVel * sinT;
      const tanVz = parkour.swingAxisZ * L * parkour.swingAngularVel * cosT;

      // Controlled release on Jump or Parkour tap!
      if (input.jumpJustPressed || input.parkourJustPressed) {
        parkour.lastAnchorId = anchor.id;
        parkour.regrabCooldown = 0.45;
        const speedBoost = 1.18;
        player.vx = tanVx * speedBoost;
        player.vz = tanVz * speedBoost;
        player.vy = Math.max(tanVy + SWING_RELEASE_BOOST_Y, 6.6);
        player.grounded = false;
        exitToNone(parkour);
        events.push('swing_release');
        consumedJump = true;
        break;
      }

      player.x = parkour.swingPivotX + parkour.swingAxisX * L * sinT;
      player.y = parkour.swingPivotY - L * cosT - 0.85;
      player.z = parkour.swingPivotZ + parkour.swingAxisZ * L * sinT;
      player.vx = tanVx;
      player.vy = tanVy;
      player.vz = tanVz;
      player.grounded = false;
      player.moveSpeed = Math.hypot(tanVx, tanVz);
      player.yaw = Math.atan2(parkour.swingAxisX, parkour.swingAxisZ);
      parkour.bodyPitch = -parkour.swingAngle * 0.55;
      parkour.progress = clamp((parkour.swingAngle + SWING_MAX_ANGLE) / (SWING_MAX_ANGLE * 2), 0, 1);
      break;
    }

    case 'window_traverse': {
      overridePhysics = true;
      parkour.capsuleHeight = WINDOW_CAPSULE_HEIGHT;
      const t = clamp(parkour.phaseTimer / Math.max(0.01, parkour.actionDuration), 0, 1);
      parkour.progress = t;

      // Two-stage smooth dive through window sill center to validated exit point
      const midX = parkour.momentumX;
      const midY = parkour.momentumY;
      const midZ = parkour.momentumZ;
      if (t < 0.5) {
        const u = smoothstep(t / 0.5);
        player.x = parkour.startX + (midX - parkour.startX) * u;
        player.y = parkour.startY + (midY - parkour.startY) * u;
        player.z = parkour.startZ + (midZ - parkour.startZ) * u;
      } else {
        const u = smoothstep((t - 0.5) / 0.5);
        player.x = midX + (parkour.targetX - midX) * u;
        player.y = midY + (parkour.targetY - midY) * u + Math.sin(u * Math.PI) * 0.14;
        player.z = midZ + (parkour.targetZ - midZ) * u;
      }

      player.yaw = parkour.surfaceYaw;
      player.grounded = false;
      player.moveSpeed = WINDOW_EXIT_SPEED;
      parkour.bodyPitch = Math.sin(t * Math.PI) * 0.92;
      parkour.bodyOffsetY = 0.08 * Math.sin(t * Math.PI);

      if (t >= 1) {
        player.x = parkour.targetX;
        player.y = parkour.targetY;
        player.z = parkour.targetZ;
        const exitDir = normalizeXZ(-parkour.wallNormalX, -parkour.wallNormalZ);
        player.vx = exitDir.x * WINDOW_EXIT_SPEED;
        player.vz = exitDir.z * WINDOW_EXIT_SPEED;
        player.vy = 0;
        const gY = ctx.groundSampleFn ? ctx.groundSampleFn(player.x, player.y + 0.5, player.z) : player.y;
        player.grounded = Math.abs(player.y - gY) <= 0.35;
        parkour.lastAnchorId = parkour.anchorId;
        parkour.regrabCooldown = 0.5;
        exitToNone(parkour);
      }
      break;
    }

    case 'handhold_climb': {
      overridePhysics = true;
      const anchor = findAnchorById(parkour.anchorId, candidates, ctx);
      if (!anchor) {
        exitToNone(parkour);
        events.push('parkour_cancel');
        break;
      }
      const sfEnv: CollisionEnv = {
        boxes: ctx.boxes,
        cylinders: ctx.cylinders,
        groundSampleFn: (x, y, z) => (ctx.groundSampleFn ? ctx.groundSampleFn(x, y, z) : null),
      };
      const res = stepHandholdClimb(parkour, player, anchor, candidates, input, sfEnv, dt);
      if (res.status === 'corner_transition' && res.cornerPlan) {
        const p = res.cornerPlan;
        parkour.cornerWrapActive = true;
        parkour.cornerKind = p.kind;
        parkour.transitionTargetAnchorId = p.targetAnchorId;
        parkour.transitionTargetParamT = p.targetParamT;
        parkour.transitionTargetMode =
          res.targetAnchor?.kind === 'ledge' ? 'ledge_hang' : 'handhold_climb';
        parkour.startX = p.startX;
        parkour.startY = p.startY;
        parkour.startZ = p.startZ;
        parkour.targetX = p.targetX;
        parkour.targetY = p.targetY;
        parkour.targetZ = p.targetZ;
        parkour.transitionStartYaw = p.startYaw;
        parkour.transitionTargetYaw = p.targetYaw;
        parkour.transitionStartNormalX = p.startNormalX;
        parkour.transitionStartNormalZ = p.startNormalZ;
        parkour.transitionTargetNormalX = p.targetNormalX;
        parkour.transitionTargetNormalZ = p.targetNormalZ;
        parkour.actionDuration = p.duration;
        enterMode(parkour, 'corner_wrap', events, 'corner_wrap_start');
      } else if (res.status === 'jump_off') {
        parkour.lastAnchorId = anchor.id;
        parkour.regrabCooldown = 0.34;
        consumedJump = true;
        exitToNone(parkour);
      } else if (res.status === 'drop') {
        parkour.lastAnchorId = anchor.id;
        parkour.regrabCooldown = 0.36;
        exitToNone(parkour);
        events.push('parkour_cancel');
      } else if (res.status === 'stamina_empty') {
        parkour.lastAnchorId = anchor.id;
        parkour.regrabCooldown = 0.55;
        exitToNone(parkour);
        events.push('stamina_empty');
      }
      break;
    }

    case 'corner_wrap': {
      overridePhysics = true;
      const targetAnchor = findAnchorById(parkour.transitionTargetAnchorId, candidates, ctx);
      const sfEnv: CollisionEnv = {
        boxes: ctx.boxes,
        cylinders: ctx.cylinders,
        groundSampleFn: (x, y, z) => (ctx.groundSampleFn ? ctx.groundSampleFn(x, y, z) : null),
      };
      const status = stepCornerWrap(parkour, player, targetAnchor, input, sfEnv);
      if (status === 'completed') {
        const destMode = parkour.transitionTargetMode ?? 'handhold_climb';
        parkour.transitionTargetMode = null;
        enterMode(parkour, destMode, events, 'corner_wrap_complete');
      } else if (status === 'cancelled') {
        parkour.regrabCooldown = 0.36;
        exitToNone(parkour);
        events.push('parkour_cancel');
      }
      break;
    }

    case 'chimney_climb': {
      overridePhysics = true;
      const anchor = findAnchorById(parkour.anchorId, candidates, ctx);
      if (!anchor) {
        exitToNone(parkour);
        events.push('parkour_cancel');
        break;
      }
      const sfEnv: CollisionEnv = {
        boxes: ctx.boxes,
        cylinders: ctx.cylinders,
        groundSampleFn: (x, y, z) => (ctx.groundSampleFn ? ctx.groundSampleFn(x, y, z) : null),
      };
      const res = stepChimneyClimb(parkour, player, anchor, input, sfEnv, dt);
      if (res.status === 'pushed') {
        events.push('chimney_push');
        if (input.jumpJustPressed) consumedJump = true;
      } else if (res.status === 'exit_top') {
        parkour.lastAnchorId = anchor.id;
        parkour.regrabCooldown = 0.5;
        exitToNone(parkour);
      } else if (res.status === 'drop') {
        parkour.lastAnchorId = anchor.id;
        parkour.regrabCooldown = 0.4;
        exitToNone(parkour);
        events.push('parkour_cancel');
      } else if (res.status === 'stamina_empty') {
        parkour.lastAnchorId = anchor.id;
        parkour.regrabCooldown = 0.55;
        exitToNone(parkour);
        events.push('stamina_empty');
      }
      break;
    }

    case 'banner_hang': {
      overridePhysics = true;
      const anchor = findAnchorById(parkour.anchorId, candidates, ctx);
      if (!anchor) {
        exitToNone(parkour);
        events.push('parkour_cancel');
        break;
      }
      const status = stepBannerHang(parkour, player, anchor, input, dt);
      if (status !== 'continue') {
        parkour.lastAnchorId = anchor.id;
        parkour.regrabCooldown = status === 'stamina_empty' ? 0.55 : 0.42;
        if (status === 'jump_off') consumedJump = true;
        events.push(status === 'stamina_empty' ? 'stamina_empty' : 'banner_release');
        exitToNone(parkour);
      }
      break;
    }

    case 'chain_swing': {
      overridePhysics = true;
      const anchor = findAnchorById(parkour.anchorId, candidates, ctx);
      if (!anchor) {
        exitToNone(parkour);
        events.push('parkour_cancel');
        break;
      }
      const res = stepChainSwing(parkour, player, anchor, candidates, input, dt);
      if (res.status === 'transfer' && res.nextChain) {
        parkour.anchorId = res.nextChain.anchor.id;
        parkour.swingPivotX = res.nextChain.pivotX;
        parkour.swingPivotY = res.nextChain.pivotY;
        parkour.swingPivotZ = res.nextChain.pivotZ;
        parkour.swingLength = res.nextChain.length;
        parkour.swingAngle = -0.3;
        parkour.swingAngularVel = clamp(parkour.swingAngularVel * 0.9, -2.5, 2.5);
        parkour.chainCount += 1;
        consumedJump = true;
        events.push('chain_transfer');
      } else if (res.status === 'release') {
        parkour.lastAnchorId = anchor.id;
        parkour.regrabCooldown = 0.36;
        consumedJump = true;
        exitToNone(parkour);
        events.push('chain_release');
      } else if (res.status === 'drop') {
        parkour.lastAnchorId = anchor.id;
        parkour.regrabCooldown = 0.36;
        exitToNone(parkour);
        events.push('parkour_cancel');
      }
      break;
    }

    case 'tool_climb': {
      overridePhysics = true;
      const anchor = findAnchorById(parkour.anchorId, candidates, ctx);
      if (!anchor) {
        exitToNone(parkour);
        events.push('parkour_cancel');
        break;
      }
      const sfEnv: CollisionEnv = {
        boxes: ctx.boxes,
        cylinders: ctx.cylinders,
        groundSampleFn: (x, y, z) => (ctx.groundSampleFn ? ctx.groundSampleFn(x, y, z) : null),
      };
      const status = stepToolClimb(parkour, player, anchor, input, sfEnv, dt);
      if (status !== 'continue') {
        parkour.lastAnchorId = anchor.id;
        parkour.regrabCooldown = status === 'stamina_empty' ? 0.55 : 0.4;
        if (status === 'jump_off') consumedJump = true;
        events.push(status === 'stamina_empty' ? 'stamina_empty' : 'tool_release');
        exitToNone(parkour);
      }
      break;
    }

    case 'long_jump': {
      overridePhysics = true;
      const sfEnv: CollisionEnv = {
        boxes: ctx.boxes,
        cylinders: ctx.cylinders,
        groundSampleFn: (x, y, z) => (ctx.groundSampleFn ? ctx.groundSampleFn(x, y, z) : null),
      };
      const res = stepLongJump(parkour, player, candidates, sfEnv, dt);
      parkour.bodyPitch = Math.sin(parkour.progress * Math.PI) * 0.28;
      if (res.status === 'late_save' && res.saveAnchor) {
        const a = res.saveAnchor;
        parkour.anchorId = a.id;
        parkour.anchorParamT = res.saveT ?? 0.5;
        const n = normalizeXZ(a.normalX, a.normalZ);
        parkour.wallNormalX = n.x;
        parkour.wallNormalZ = n.z;
        parkour.surfaceYaw = Math.atan2(-n.x, -n.z);
        player.vx = 0;
        player.vy = 0;
        player.vz = 0;
        player.grounded = false;
        parkour.lateSaveWindowTimer = 0;
        const targetMode: ParkourMode = a.kind === 'ledge' ? 'ledge_hang' : 'handhold_climb';
        enterMode(parkour, targetMode, events, 'long_jump_late_save');
      } else if (res.status === 'landed') {
        exitToNone(parkour);
      }
      break;
    }

    default:
      exitToNone(parkour);
      break;
  }

  // Update pure analytical IK target points (visual rigs read these without affecting physics)
  const heroProfile = getHeroParkourProfile(ctx.heroId ?? 'laringa');
  computeParkourIkTargets(parkour, player, heroProfile);

  // Emit structured 3-player co-op gameplay events when listener is attached
  if (ctx.onCoopEvent && (events.length > 0 || parkour.mode !== prevMode)) {
    const playerId = ctx.ownerPlayerId ?? parkour.ownerPlayerId ?? 'local';
    const heroId: PlayableHeroId = ctx.heroId ?? 'laringa';
    const tick = ctx.tick ?? 0;
    if (parkour.mode !== prevMode) {
      if (prevMode === 'none' && parkour.mode !== 'none') {
        ctx.onCoopEvent({
          type: 'parkour_attach',
          tick,
          playerId,
          heroId,
          mode: parkour.mode,
          anchorId: parkour.anchorId,
          x: player.x,
          y: player.y,
          z: player.z,
        });
      } else if (prevMode !== 'none' && parkour.mode === 'none') {
        const reason = events.includes('stamina_empty')
          ? 'stamina'
          : events.includes('parkour_cancel')
            ? 'cancel'
            : events.includes('chain_release') || events.includes('swing_release') || events.includes('banner_release') || events.includes('tool_release')
              ? 'jump'
              : 'complete';
        ctx.onCoopEvent({
          type: 'parkour_release',
          tick,
          playerId,
          heroId,
          fromMode: prevMode,
          anchorId: parkour.lastAnchorId,
          reason,
        });
      } else {
        ctx.onCoopEvent({
          type: 'climb_transition',
          tick,
          playerId,
          heroId,
          fromMode: prevMode,
          toMode: parkour.mode,
          anchorId: parkour.anchorId,
          cornerKind: parkour.mode === 'corner_wrap' ? parkour.cornerKind : undefined,
        });
      }
    }
    if (events.includes('long_jump_start')) {
      ctx.onCoopEvent({
        type: 'jump',
        tick,
        playerId,
        heroId,
        kind: 'long',
        vx: player.vx,
        vy: player.vy,
        vz: player.vz,
      });
    }
    if (events.includes('chain_grab') || events.includes('chain_release') || events.includes('chain_transfer')) {
      ctx.onCoopEvent({
        type: 'chain_rope_interact',
        tick,
        playerId,
        heroId,
        medium: 'chain',
        action: events.includes('chain_transfer') ? 'transfer' : events.includes('chain_grab') ? 'grab' : 'release',
        anchorId: parkour.anchorId ?? parkour.lastAnchorId,
        swingAngle: parkour.swingAngle,
      });
    }
  }

  return {
    probes,
    overridePhysics,
    rollMitigatesFall,
    consumedJump,
    modeChanged: parkour.mode !== prevMode,
    events,
  };
}

/** Backward-compatible alias for Phase 2.1 callers/tests. */
export const stepParkourFoundation = stepParkourController;
