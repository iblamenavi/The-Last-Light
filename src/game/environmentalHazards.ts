import type { PlayableHeroId } from './characters/heroController';
import {
  DEFAULT_WORLD_OWNERSHIP_MAP,
  type AuthorityOwner,
  type CoopGameplayEvent,
} from './coopFoundation';
import {
  DEFAULT_CAPSULE_HEIGHT,
  DEFAULT_CAPSULE_RADIUS,
  resetParkourState,
  type ParkourMode,
  type ParkourState,
} from './parkourTypes';
import type { BoxCollider, CylinderCollider, PlayerState } from './types';

/**
 * SF-2 — Reusable Mechanical Trap & Environmental Hazard System
 *
 * Pure TypeScript, zero Three.js/DOM imports, zero random timing.
 * Uses a deterministic fixed simulation tick (1/60s) so trap movement,
 * safe windows, phases, collision checks, and events stay identical across
 * 30/60/120fps clients and are ready for future server-authoritative
 * 3-human-player co-op sync.
 *
 * CRITICAL INVARIANT — Single-Player Trap Timing in 3-Player Co-op:
 *   All precision hazards default to traversalCapacity: 'SINGLE_PLAYER'.
 *   Safe windows, speeds, delays, and cycle durations NEVER scale, pause,
 *   slow down, or extend based on connected player count or approaching players.
 *
 * Scope boundary:
 *   This module provides the simulation engine and data contracts only.
 *   It does NOT place traps in the Coastal Opening, Abandoned Village, or
 *   Shadow Forest scenes, and implements NO online networking.
 */

// ---------------------------------------------------------------------------
// Core Constants & Types
// ---------------------------------------------------------------------------

export const HAZARD_FIXED_TICK_DT = 1 / 60;
export const HAZARD_MAX_ACCUM_STEPS = 8;
export const DEFAULT_HAZARD_DAMAGE_COOLDOWN = 0.65;
export const DEFAULT_HAZARD_ACTIVATION_RADIUS = 48.0;

export type TrapType =
  | 'blade_cutter'
  | 'pendulum'
  | 'floor_spikes'
  | 'rolling_hazard'
  | 'crusher'
  | 'platform'
  | 'mechanical_gate';

export type TraversalCapacity = 'SINGLE_PLAYER' | 'MULTI_PLAYER' | 'COOPERATIVE';

export type TrapPhase =
  | 'idle'
  | 'delayed'
  | 'moving_forward'
  | 'pause_end'
  | 'moving_back'
  | 'pause_start'
  | 'swinging'
  | 'hidden'
  | 'rising'
  | 'active'
  | 'retracting'
  | 'rolling'
  | 'respawning'
  | 'crushing'
  | 'crush_hold'
  | 'recovering'
  | 'recover_hold'
  | 'triggered'
  | 'collapsing'
  | 'collapsed'
  | 'opening'
  | 'open'
  | 'closing'
  | 'closed'
  | 'obstructed';

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface HazardDamageConfig {
  amount: number;
  lethal?: boolean;
  knockbackSpeed: number;
  knockbackUp: number;
  /** Minimum seconds before the SAME trap can damage the SAME player again */
  cooldown: number;
  /** Whether a solid hit interrupts active parkour actions */
  interruptsParkour?: boolean;
}

export interface HazardResetConfig {
  /** Reset back to initial authored phase on checkpoint respawn */
  resetOnCheckpoint: boolean;
  /** Optional delay before automatic self-reset (for collapsing platforms / boulders) */
  autoResetDelay?: number;
  /** Whether player contact re-triggers after reset */
  reusable?: boolean;
}

export interface HazardBoxVolume {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
}

export interface HazardSphereVolume {
  x: number;
  y: number;
  z: number;
  radius: number;
}

export interface HazardBaseDefinition {
  readonly id: string;
  readonly type: TrapType;
  readonly zone: string;
  readonly label: string;
  readonly position: Vec3;
  readonly orientationYaw: number;
  /** Defaults to 'SINGLE_PLAYER' so narrow hazards keep strict 1-player timing */
  readonly traversalCapacity?: TraversalCapacity;
  /** Starts active automatically (false if awaiting linked mechanism/trigger) */
  readonly startActive?: boolean;
  /** Distance from any player beyond which simulation may sleep (0 = always active) */
  readonly activationRadius?: number;
  readonly activationDelay?: number;
  readonly damage: HazardDamageConfig;
  readonly reset: HazardResetConfig;
  /** Optional linked switches / pressure plates / mechanisms */
  readonly linkedMechanismIds?: readonly string[];
  /** Number of distinct linked mechanisms required to trigger (for COOPERATIVE gates) */
  readonly requiredMechanismCount?: number;
}

export interface BladeCutterDefinition extends HazardBaseDefinition {
  readonly type: 'blade_cutter';
  readonly orientation: 'horizontal' | 'vertical';
  /** Normalized movement axis in world space */
  readonly axis: Vec3;
  readonly travelDistance: number;
  readonly speed: number;
  readonly pauseAtEnds: number;
  readonly bladeHalfExtents: Vec3;
}

export interface PendulumDefinition extends HazardBaseDefinition {
  readonly type: 'pendulum';
  readonly armLength: number;
  /** Maximum swing angle in radians (symmetric) */
  readonly maxAngle: number;
  /** Driven natural angular frequency (rad/s) for sustained periodic hazards */
  readonly angularSpeed: number;
  /** Damping factor (0 = sustained driven trap, >0 = decays until re-excited) */
  readonly damping: number;
  /** Rotation plane axis: 'x' swings in YZ, 'z' swings in XY */
  readonly swingAxis: 'x' | 'z';
  readonly bobRadius: number;
  readonly bobHalfHeight: number;
  readonly pauseAtApex?: number;
  readonly initialPhaseRad?: number;
}

export interface FloorSpikesDefinition extends HazardBaseDefinition {
  readonly type: 'floor_spikes';
  readonly footprintHalfExtents: { x: number; z: number };
  readonly spikeHeight: number;
  readonly hiddenDuration: number;
  readonly riseDuration: number;
  readonly activeDuration: number;
  readonly retractDuration: number;
  /** Trigger only on linked mechanism instead of repeating loop */
  readonly manualTriggerOnly?: boolean;
}

export interface RollingHazardDefinition extends HazardBaseDefinition {
  readonly type: 'rolling_hazard';
  readonly variant: 'log' | 'boulder';
  readonly direction: Vec3;
  readonly acceleration: number;
  readonly maxSpeed: number;
  readonly radius: number;
  readonly halfWidth: number;
  readonly maxTravelDistance: number;
  readonly respawnDelay: number;
  readonly spawnPosition: Vec3;
}

export interface CrusherDefinition extends HazardBaseDefinition {
  readonly type: 'crusher';
  readonly variant: 'ceiling' | 'wall' | 'stone_block';
  readonly moveAxis: Vec3;
  readonly travelRange: number;
  readonly crushSpeed: number;
  readonly recoverSpeed: number;
  readonly crushPauseDuration: number;
  readonly recoverPauseDuration: number;
  readonly blockHalfExtents: Vec3;
}

export interface PlatformDefinition extends HazardBaseDefinition {
  readonly type: 'platform';
  readonly variant: 'collapsing_ledge' | 'retracting' | 'moving' | 'timed';
  readonly halfExtents: Vec3;
  /** Authored local/world waypoints for moving platforms (first is home) */
  readonly waypoints: readonly Vec3[];
  readonly speed: number;
  readonly triggerDelay: number;
  readonly collapseDuration: number;
  readonly pauseAtWaypoint: number;
}

export interface MechanicalGateDefinition extends HazardBaseDefinition {
  readonly type: 'mechanical_gate';
  readonly variant: 'timed_gate' | 'mechanical_door';
  readonly halfExtents: Vec3;
  readonly openOffset: Vec3;
  readonly moveSpeed: number;
  readonly openDuration: number;
  readonly closeDelay: number;
  /** Automatically cycle open/close without switch */
  readonly autoCycle?: boolean;
}

export type HazardDefinition =
  | BladeCutterDefinition
  | PendulumDefinition
  | FloorSpikesDefinition
  | RollingHazardDefinition
  | CrusherDefinition
  | PlatformDefinition
  | MechanicalGateDefinition;

// ---------------------------------------------------------------------------
// Player Proxy & World Obstacles
// ---------------------------------------------------------------------------

export interface HazardPlayerProxy {
  playerId: string;
  heroId: PlayableHeroId;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  grounded: boolean;
  hp: number;
  maxHp: number;
  alive: boolean;
  capsuleRadius?: number;
  capsuleHeight?: number;
  parkour?: ParkourState;
}

export interface HazardObstacleEnv {
  boxes: readonly BoxCollider[];
  cylinders: readonly CylinderCollider[];
}

export interface PlayerContactLatch {
  touching: boolean;
  cooldownRemaining: number;
}

export interface HazardInstance {
  readonly def: HazardDefinition;
  readonly traversalCapacity: TraversalCapacity;
  readonly owner: AuthorityOwner;
  tick: number;
  active: boolean;
  sleeping: boolean;
  phase: TrapPhase;
  phaseTimer: number;
  phaseDuration: number;
  /** Current world position of the moving hazard core (or platform/gate center) */
  x: number;
  y: number;
  z: number;
  /** Previous tick position for swept collision detection */
  prevX: number;
  prevY: number;
  prevZ: number;
  vx: number;
  vy: number;
  vz: number;
  /** Current linear progress [0..travel] or waypoint segment t [0..1] */
  progress: number;
  /** Platform waypoint index */
  waypointIndex: number;
  waypointDir: 1 | -1;
  /** Pendulum angle (rad) & angular velocity (rad/s) */
  angle: number;
  angularVel: number;
  prevAngle: number;
  /** Spike height [0..spikeHeight] */
  spikeExtension: number;
  /** Gate open fraction [0..1] */
  openFraction: number;
  /** Platform solid/collidable flag */
  solid: boolean;
  /** Mechanism states keyed by mechanismId */
  mechanismStates: Record<string, boolean>;
  /** Reusable current/previous bounding volumes (zero per-frame allocations) */
  currBox: HazardBoxVolume;
  prevBox: HazardBoxVolume;
  /** Per-player contact latch for duplicate-event prevention & damage cooldown */
  playerContacts: Record<string, PlayerContactLatch>;
  /** Accumulated fixed-timestep remainder in seconds */
  accumulator: number;
  /** Optional platform delta emitted during latest step */
  deltaX: number;
  deltaY: number;
  deltaZ: number;
}

// ---------------------------------------------------------------------------
// Structured Events (Authoritative Co-op Ready)
// ---------------------------------------------------------------------------

export type HazardEvent =
  | {
      type: 'trap_activated';
      tick: number;
      trapId: string;
      trapType: TrapType;
      traversalCapacity: TraversalCapacity;
    }
  | {
      type: 'trap_phase_changed';
      tick: number;
      trapId: string;
      trapType: TrapType;
      fromPhase: TrapPhase;
      toPhase: TrapPhase;
    }
  | {
      type: 'trap_collision';
      tick: number;
      trapId: string;
      trapType: TrapType;
      playerId: string;
      heroId: PlayableHeroId;
      sweptT: number;
      contactX: number;
      contactY: number;
      contactZ: number;
    }
  | {
      type: 'player_damaged';
      tick: number;
      trapId: string;
      trapType: TrapType;
      playerId: string;
      heroId: PlayableHeroId;
      amount: number;
      lethal: boolean;
      remainingHp: number;
      knockbackX: number;
      knockbackY: number;
      knockbackZ: number;
      interruptedParkourMode: ParkourMode | null;
    }
  | {
      type: 'platform_collapsed';
      tick: number;
      trapId: string;
      playerId: string | null;
    }
  | {
      type: 'platform_moved';
      tick: number;
      trapId: string;
      x: number;
      y: number;
      z: number;
      deltaX: number;
      deltaY: number;
      deltaZ: number;
    }
  | {
      type: 'gate_opened';
      tick: number;
      trapId: string;
    }
  | {
      type: 'gate_closed';
      tick: number;
      trapId: string;
    }
  | {
      type: 'mechanism_activated';
      tick: number;
      trapId: string;
      mechanismId: string;
      playerId: string | null;
      heroId: PlayableHeroId | null;
      activeCount: number;
      requiredCount: number;
    }
  | {
      type: 'trap_reset';
      tick: number;
      trapId: string;
      reason: 'checkpoint' | 'auto_reset' | 'respawn' | 'manual';
    };

export interface HazardSnapshot {
  schemaVersion: 1;
  trapId: string;
  trapType: TrapType;
  traversalCapacity: TraversalCapacity;
  tick: number;
  active: boolean;
  phase: TrapPhase;
  phaseTimer: number;
  remainingPhaseDuration: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  angle: number;
  angularVel: number;
  spikeExtension: number;
  openFraction: number;
  solid: boolean;
  mechanismStates: Record<string, boolean>;
}

export interface HazardValidationResult {
  accepted: boolean;
  reasons: string[];
}

export interface HazardAuthorityValidator {
  validateTransition(
    prev: HazardSnapshot,
    next: HazardSnapshot,
    maxSpeedHint?: number
  ): HazardValidationResult;
}

// ---------------------------------------------------------------------------
// Config Validation
// ---------------------------------------------------------------------------

function isPosFinite(v: number): boolean {
  return typeof v === 'number' && Number.isFinite(v) && v > 0;
}

function isNonNegFinite(v: number): boolean {
  return typeof v === 'number' && Number.isFinite(v) && v >= 0;
}

function isValidVec3(v: Vec3 | undefined): boolean {
  return !!v && Number.isFinite(v.x) && Number.isFinite(v.y) && Number.isFinite(v.z);
}

export function validateHazardDefinition(def: HazardDefinition): {
  valid: boolean;
  errors: string[];
} {
  const errors: string[] = [];
  if (!def.id || !def.id.trim()) errors.push('trap_id_required');
  if (!isValidVec3(def.position)) errors.push('invalid_position');
  if (!Number.isFinite(def.orientationYaw)) errors.push('invalid_orientation_yaw');
  if (!isNonNegFinite(def.damage.amount)) errors.push('invalid_damage_amount');
  if (!isNonNegFinite(def.damage.cooldown)) errors.push('invalid_damage_cooldown');
  if (!isNonNegFinite(def.damage.knockbackSpeed)) errors.push('invalid_knockback_speed');
  if (def.activationDelay !== undefined && !isNonNegFinite(def.activationDelay)) {
    errors.push('invalid_activation_delay');
  }
  if (def.activationRadius !== undefined && !isNonNegFinite(def.activationRadius)) {
    errors.push('invalid_activation_radius');
  }
  if (
    def.traversalCapacity !== undefined &&
    def.traversalCapacity !== 'SINGLE_PLAYER' &&
    def.traversalCapacity !== 'MULTI_PLAYER' &&
    def.traversalCapacity !== 'COOPERATIVE'
  ) {
    errors.push('invalid_traversal_capacity');
  }

  switch (def.type) {
    case 'blade_cutter': {
      if (!isPosFinite(def.travelDistance)) errors.push('blade_invalid_travel_distance');
      if (!isPosFinite(def.speed)) errors.push('blade_invalid_speed');
      if (!isNonNegFinite(def.pauseAtEnds)) errors.push('blade_invalid_pause');
      const axisLen = Math.hypot(def.axis.x, def.axis.y, def.axis.z);
      if (!Number.isFinite(axisLen) || axisLen < 1e-4) errors.push('blade_zero_axis');
      if (!isPosFinite(def.bladeHalfExtents.x) || !isPosFinite(def.bladeHalfExtents.y) || !isPosFinite(def.bladeHalfExtents.z)) {
        errors.push('blade_invalid_extents');
      }
      break;
    }
    case 'pendulum': {
      if (!isPosFinite(def.armLength)) errors.push('pendulum_invalid_arm_length');
      if (!isPosFinite(def.maxAngle) || def.maxAngle > Math.PI * 0.85) {
        errors.push('pendulum_invalid_max_angle');
      }
      if (!isPosFinite(def.angularSpeed)) errors.push('pendulum_invalid_angular_speed');
      if (!isNonNegFinite(def.damping) || def.damping > 5) errors.push('pendulum_invalid_damping');
      if (!isPosFinite(def.bobRadius) || !isPosFinite(def.bobHalfHeight)) {
        errors.push('pendulum_invalid_bob_size');
      }
      break;
    }
    case 'floor_spikes': {
      if (!isPosFinite(def.spikeHeight)) errors.push('spikes_invalid_height');
      if (!isPosFinite(def.footprintHalfExtents.x) || !isPosFinite(def.footprintHalfExtents.z)) {
        errors.push('spikes_invalid_footprint');
      }
      if (
        !isNonNegFinite(def.hiddenDuration) ||
        !isPosFinite(def.riseDuration) ||
        !isNonNegFinite(def.activeDuration) ||
        !isPosFinite(def.retractDuration)
      ) {
        errors.push('spikes_invalid_timings');
      }
      break;
    }
    case 'rolling_hazard': {
      if (!isPosFinite(def.radius) || !isPosFinite(def.halfWidth)) {
        errors.push('rolling_invalid_dimensions');
      }
      if (!isPosFinite(def.maxSpeed) || !isNonNegFinite(def.acceleration)) {
        errors.push('rolling_invalid_speed');
      }
      if (!isPosFinite(def.maxTravelDistance)) errors.push('rolling_invalid_travel_distance');
      if (!isNonNegFinite(def.respawnDelay)) errors.push('rolling_invalid_respawn_delay');
      const dLen = Math.hypot(def.direction.x, def.direction.y, def.direction.z);
      if (!Number.isFinite(dLen) || dLen < 1e-4) errors.push('rolling_zero_direction');
      if (!isValidVec3(def.spawnPosition)) errors.push('rolling_invalid_spawn');
      break;
    }
    case 'crusher': {
      if (!isPosFinite(def.travelRange)) errors.push('crusher_invalid_range');
      if (!isPosFinite(def.crushSpeed) || !isPosFinite(def.recoverSpeed)) {
        errors.push('crusher_invalid_speed');
      }
      if (!isNonNegFinite(def.crushPauseDuration) || !isNonNegFinite(def.recoverPauseDuration)) {
        errors.push('crusher_invalid_pause');
      }
      const mLen = Math.hypot(def.moveAxis.x, def.moveAxis.y, def.moveAxis.z);
      if (!Number.isFinite(mLen) || mLen < 1e-4) errors.push('crusher_zero_axis');
      if (!isPosFinite(def.blockHalfExtents.x) || !isPosFinite(def.blockHalfExtents.y) || !isPosFinite(def.blockHalfExtents.z)) {
        errors.push('crusher_invalid_extents');
      }
      break;
    }
    case 'platform': {
      if (!isPosFinite(def.halfExtents.x) || !isPosFinite(def.halfExtents.y) || !isPosFinite(def.halfExtents.z)) {
        errors.push('platform_invalid_extents');
      }
      if (def.waypoints.length === 0 || def.waypoints.some((wp) => !isValidVec3(wp))) {
        errors.push('platform_invalid_waypoints');
      }
      if (def.variant === 'moving' && (def.waypoints.length < 2 || !isPosFinite(def.speed))) {
        errors.push('platform_moving_requires_waypoints_and_speed');
      }
      if (!isNonNegFinite(def.triggerDelay) || !isNonNegFinite(def.collapseDuration) || !isNonNegFinite(def.pauseAtWaypoint)) {
        errors.push('platform_invalid_timings');
      }
      break;
    }
    case 'mechanical_gate': {
      if (!isPosFinite(def.halfExtents.x) || !isPosFinite(def.halfExtents.y) || !isPosFinite(def.halfExtents.z)) {
        errors.push('gate_invalid_extents');
      }
      if (!isValidVec3(def.openOffset)) errors.push('gate_invalid_open_offset');
      if (!isPosFinite(def.moveSpeed)) errors.push('gate_invalid_speed');
      if (!isNonNegFinite(def.openDuration) || !isNonNegFinite(def.closeDelay)) {
        errors.push('gate_invalid_timings');
      }
      break;
    }
  }

  return { valid: errors.length === 0, errors };
}

// ---------------------------------------------------------------------------
// Volume & Swept Collision Helpers (zero per-frame heap churn)
// ---------------------------------------------------------------------------

function normalizeVec3(v: Vec3): Vec3 {
  const len = Math.hypot(v.x, v.y, v.z);
  if (len < 1e-8) return { x: 0, y: 0, z: 0 };
  return { x: v.x / len, y: v.y / len, z: v.z / len };
}

function copyBox(dst: HazardBoxVolume, src: HazardBoxVolume): void {
  dst.minX = src.minX;
  dst.maxX = src.maxX;
  dst.minY = src.minY;
  dst.maxY = src.maxY;
  dst.minZ = src.minZ;
  dst.maxZ = src.maxZ;
}

function setBoxFromCenter(
  dst: HazardBoxVolume,
  cx: number,
  cy: number,
  cz: number,
  hx: number,
  hy: number,
  hz: number
): void {
  dst.minX = cx - hx;
  dst.maxX = cx + hx;
  dst.minY = cy - hy;
  dst.maxY = cy + hy;
  dst.minZ = cz - hz;
  dst.maxZ = cz + hz;
}

export function computePendulumBobPosition(
  def: PendulumDefinition,
  angle: number,
  out: Vec3
): Vec3 {
  const s = Math.sin(angle) * def.armLength;
  const c = Math.cos(angle) * def.armLength;
  if (def.swingAxis === 'z') {
    out.x = def.position.x + s;
    out.y = def.position.y - c;
    out.z = def.position.z;
  } else {
    out.x = def.position.x;
    out.y = def.position.y - c;
    out.z = def.position.z + s;
  }
  return out;
}

export function syncHazardVolume(inst: HazardInstance): void {
  const d = inst.def;
  switch (d.type) {
    case 'blade_cutter':
      setBoxFromCenter(
        inst.currBox,
        inst.x,
        inst.y,
        inst.z,
        d.bladeHalfExtents.x,
        d.bladeHalfExtents.y,
        d.bladeHalfExtents.z
      );
      break;
    case 'pendulum':
      setBoxFromCenter(
        inst.currBox,
        inst.x,
        inst.y,
        inst.z,
        d.bobRadius,
        d.bobHalfHeight,
        d.bobRadius
      );
      break;
    case 'floor_spikes':
      inst.currBox.minX = d.position.x - d.footprintHalfExtents.x;
      inst.currBox.maxX = d.position.x + d.footprintHalfExtents.x;
      inst.currBox.minY = d.position.y;
      inst.currBox.maxY = d.position.y + inst.spikeExtension;
      inst.currBox.minZ = d.position.z - d.footprintHalfExtents.z;
      inst.currBox.maxZ = d.position.z + d.footprintHalfExtents.z;
      break;
    case 'rolling_hazard':
      setBoxFromCenter(
        inst.currBox,
        inst.x,
        inst.y,
        inst.z,
        d.variant === 'log' ? d.halfWidth : d.radius,
        d.radius,
        d.variant === 'log' ? d.radius : d.radius
      );
      // If log rolls along X, swap lateral half-width to Z
      if (d.variant === 'log' && Math.abs(d.direction.x) > Math.abs(d.direction.z)) {
        setBoxFromCenter(inst.currBox, inst.x, inst.y, inst.z, d.radius, d.radius, d.halfWidth);
      }
      break;
    case 'crusher':
      setBoxFromCenter(
        inst.currBox,
        inst.x,
        inst.y,
        inst.z,
        d.blockHalfExtents.x,
        d.blockHalfExtents.y,
        d.blockHalfExtents.z
      );
      break;
    case 'platform':
      setBoxFromCenter(
        inst.currBox,
        inst.x,
        inst.y,
        inst.z,
        d.halfExtents.x,
        d.halfExtents.y,
        d.halfExtents.z
      );
      break;
    case 'mechanical_gate':
      setBoxFromCenter(
        inst.currBox,
        inst.x,
        inst.y,
        inst.z,
        d.halfExtents.x,
        d.halfExtents.y,
        d.halfExtents.z
      );
      break;
  }
}

export function aabbOverlapsCapsule(
  box: HazardBoxVolume,
  px: number,
  py: number,
  pz: number,
  radius: number,
  height: number
): boolean {
  const capMinY = py;
  const capMaxY = py + height;
  if (capMaxY <= box.minY || capMinY >= box.maxY) return false;
  const cx = Math.max(box.minX, Math.min(px, box.maxX));
  const cz = Math.max(box.minZ, Math.min(pz, box.maxZ));
  const dx = px - cx;
  const dz = pz - cz;
  return dx * dx + dz * dz <= radius * radius;
}

export interface SweptHitResult {
  hit: boolean;
  t: number;
  contactX: number;
  contactY: number;
  contactZ: number;
}

const NO_HIT: SweptHitResult = {
  hit: false,
  t: 1,
  contactX: 0,
  contactY: 0,
  contactZ: 0,
};

/**
 * Continuous swept AABB-vs-capsule intersection along the motion delta from
 * `prevBox` to `currBox` (Minkowski-expanded slab test). Prevents fast-moving
 * blades, crushers, pendulums, and rolling hazards from tunnelling through
 * players regardless of speed or frame rate.
 */
export function sweepBoxVsCapsule(
  prevBox: HazardBoxVolume,
  currBox: HazardBoxVolume,
  px: number,
  py: number,
  pz: number,
  radius: number,
  height: number
): SweptHitResult {
  // Instantaneous overlap check at t = 0
  if (aabbOverlapsCapsule(prevBox, px, py, pz, radius, height)) {
    return {
      hit: true,
      t: 0,
      contactX: Math.max(prevBox.minX, Math.min(px, prevBox.maxX)),
      contactY: Math.max(prevBox.minY, Math.min(py + height * 0.5, prevBox.maxY)),
      contactZ: Math.max(prevBox.minZ, Math.min(pz, prevBox.maxZ)),
    };
  }

  // Hazard displacement center-to-center; test ray from relative point against expanded box
  const prevCx = (prevBox.minX + prevBox.maxX) * 0.5;
  const prevCy = (prevBox.minY + prevBox.maxY) * 0.5;
  const prevCz = (prevBox.minZ + prevBox.maxZ) * 0.5;
  const currCx = (currBox.minX + currBox.maxX) * 0.5;
  const currCy = (currBox.minY + currBox.maxY) * 0.5;
  const currCz = (currBox.minZ + currBox.maxZ) * 0.5;

  const moveX = currCx - prevCx;
  const moveY = currCy - prevCy;
  const moveZ = currCz - prevCz;

  const minX = prevBox.minX - radius;
  const maxX = prevBox.maxX + radius;
  const minY = prevBox.minY - height;
  const maxY = prevBox.maxY;
  const minZ = prevBox.minZ - radius;
  const maxZ = prevBox.maxZ + radius;

  // Player relative ray when moving hazard by +move == moving player by -move
  const dirX = -moveX;
  const dirY = -moveY;
  const dirZ = -moveZ;

  let tMin = 0;
  let tMax = 1;

  const checkAxis = (orig: number, dir: number, lo: number, hi: number): boolean => {
    if (Math.abs(dir) < 1e-8) {
      return orig >= lo && orig <= hi;
    }
    const inv = 1 / dir;
    let t1 = (lo - orig) * inv;
    let t2 = (hi - orig) * inv;
    if (t1 > t2) {
      const tmp = t1;
      t1 = t2;
      t2 = tmp;
    }
    if (t1 > tMin) tMin = t1;
    if (t2 < tMax) tMax = t2;
    return tMin <= tMax;
  };

  if (
    !checkAxis(px, dirX, minX, maxX) ||
    !checkAxis(py, dirY, minY, maxY) ||
    !checkAxis(pz, dirZ, minZ, maxZ)
  ) {
    return NO_HIT;
  }

  const t = Math.max(0, Math.min(1, tMin));
  return {
    hit: true,
    t,
    contactX: px,
    contactY: py + height * 0.5,
    contactZ: pz,
  };
}

/**
 * Exact swept sphere-vs-capsule segment test for high-speed rolling boulders
 * and swinging pendulum bobs.
 */
export function sweepSphereVsCapsule(
  x0: number,
  y0: number,
  z0: number,
  x1: number,
  y1: number,
  z1: number,
  sphereRadius: number,
  px: number,
  py: number,
  pz: number,
  capRadius: number,
  capHeight: number
): SweptHitResult {
  const sumR = sphereRadius + capRadius;
  const sumRSq = sumR * sumR;

  // Sample closed-form closest point on XZ segment, clamped by Y overlap
  const dx = x1 - x0;
  const dz = z1 - z0;
  const lenSq = dx * dx + dz * dz;
  let t = 0;
  if (lenSq > 1e-8) {
    t = Math.max(0, Math.min(1, ((px - x0) * dx + (pz - z0) * dz) / lenSq));
  }
  const cx = x0 + dx * t;
  const cy = y0 + (y1 - y0) * t;
  const cz = z0 + dz * t;

  const capClosestY = Math.max(py, Math.min(cy, py + capHeight));
  const distX = cx - px;
  const distY = cy - capClosestY;
  const distZ = cz - pz;

  if (distX * distX + distY * distY + distZ * distZ <= sumRSq) {
    return { hit: true, t, contactX: cx, contactY: cy, contactZ: cz };
  }
  return NO_HIT;
}

function boxOverlapsWorldBox(a: HazardBoxVolume, b: BoxCollider): boolean {
  return (
    a.maxX > b.minX &&
    a.minX < b.maxX &&
    a.maxY > b.minY &&
    a.minY < b.maxY &&
    a.maxZ > b.minZ &&
    a.minZ < b.maxZ
  );
}

function boxOverlapsWorldCylinder(a: HazardBoxVolume, c: CylinderCollider): boolean {
  if (a.maxY <= c.minY || a.minY >= c.maxY) return false;
  const cx = Math.max(a.minX, Math.min(c.x, a.maxX));
  const cz = Math.max(a.minZ, Math.min(c.z, a.maxZ));
  const dx = c.x - cx;
  const dz = c.z - cz;
  return dx * dx + dz * dz < c.radius * c.radius;
}

function isPlayerStandingOnPlatform(
  player: HazardPlayerProxy,
  box: HazardBoxVolume,
  tolerance = 0.22
): boolean {
  const r = player.capsuleRadius ?? DEFAULT_CAPSULE_RADIUS;
  const withinXZ =
    player.x + r * 0.7 >= box.minX &&
    player.x - r * 0.7 <= box.maxX &&
    player.z + r * 0.7 >= box.minZ &&
    player.z - r * 0.7 <= box.maxZ;
  if (!withinXZ) return false;
  const feetDelta = player.y - box.maxY;
  return feetDelta >= -0.35 && feetDelta <= tolerance;
}

function isPlayerInsideDoorway(
  player: HazardPlayerProxy,
  closedBox: HazardBoxVolume
): boolean {
  const r = player.capsuleRadius ?? DEFAULT_CAPSULE_RADIUS;
  const h = player.capsuleHeight ?? DEFAULT_CAPSULE_HEIGHT;
  return aabbOverlapsCapsule(
    {
      minX: closedBox.minX - 0.15,
      maxX: closedBox.maxX + 0.15,
      minY: closedBox.minY,
      maxY: closedBox.maxY,
      minZ: closedBox.minZ - 0.15,
      maxZ: closedBox.maxZ + 0.15,
    },
    player.x,
    player.y,
    player.z,
    r,
    h
  );
}

// ---------------------------------------------------------------------------
// Instance Creation & Reset
// ---------------------------------------------------------------------------

const scratchVec: Vec3 = { x: 0, y: 0, z: 0 };

export function createHazardInstance(def: HazardDefinition): HazardInstance {
  const check = validateHazardDefinition(def);
  if (!check.valid) {
    throw new Error(`Invalid hazard definition "${def.id}": ${check.errors.join(', ')}`);
  }

  const startActive = def.startActive !== false;
  const capacity: TraversalCapacity = def.traversalCapacity ?? 'SINGLE_PLAYER';
  const mechanisms: Record<string, boolean> = {};
  if (def.linkedMechanismIds) {
    for (const id of def.linkedMechanismIds) mechanisms[id] = false;
  }

  let initPhase: TrapPhase = startActive ? 'idle' : 'idle';
  let initX = def.position.x;
  let initY = def.position.y;
  let initZ = def.position.z;
  let initAngle = 0;
  let initSpike = 0;
  let initPhaseDuration = 0;
  const delay = def.activationDelay ?? 0;

  switch (def.type) {
    case 'blade_cutter':
      initPhase = startActive ? (delay > 0 ? 'delayed' : 'moving_forward') : 'idle';
      initPhaseDuration = delay > 0 ? delay : def.travelDistance / def.speed;
      break;
    case 'pendulum':
      initAngle = def.initialPhaseRad !== undefined
        ? Math.sin(def.initialPhaseRad) * def.maxAngle
        : def.maxAngle;
      computePendulumBobPosition(def, initAngle, scratchVec);
      initX = scratchVec.x;
      initY = scratchVec.y;
      initZ = scratchVec.z;
      initPhase = startActive ? (delay > 0 ? 'delayed' : 'swinging') : 'idle';
      initPhaseDuration = delay;
      break;
    case 'floor_spikes':
      initPhase = startActive ? (delay > 0 ? 'delayed' : 'hidden') : 'hidden';
      initPhaseDuration = delay > 0 ? delay : def.hiddenDuration;
      initSpike = 0;
      break;
    case 'rolling_hazard':
      initX = def.spawnPosition.x;
      initY = def.spawnPosition.y;
      initZ = def.spawnPosition.z;
      initPhase = startActive ? (delay > 0 ? 'delayed' : 'rolling') : 'idle';
      initPhaseDuration = delay;
      break;
    case 'crusher':
      initPhase = startActive ? (delay > 0 ? 'delayed' : 'crushing') : 'idle';
      initPhaseDuration = delay > 0 ? delay : def.travelRange / def.crushSpeed;
      break;
    case 'platform':
      initX = def.waypoints[0].x;
      initY = def.waypoints[0].y;
      initZ = def.waypoints[0].z;
      initPhase = def.variant === 'moving' && startActive ? 'moving_forward' : 'idle';
      break;
    case 'mechanical_gate':
      initPhase = startActive && def.autoCycle ? (delay > 0 ? 'delayed' : 'opening') : 'closed';
      initPhaseDuration = delay;
      break;
  }

  const inst: HazardInstance = {
    def,
    traversalCapacity: capacity,
    owner: DEFAULT_WORLD_OWNERSHIP_MAP.traps,
    tick: 0,
    active: startActive,
    sleeping: false,
    phase: initPhase,
    phaseTimer: 0,
    phaseDuration: initPhaseDuration,
    x: initX,
    y: initY,
    z: initZ,
    prevX: initX,
    prevY: initY,
    prevZ: initZ,
    vx: 0,
    vy: 0,
    vz: 0,
    progress: 0,
    waypointIndex: 0,
    waypointDir: 1,
    angle: initAngle,
    angularVel: 0,
    prevAngle: initAngle,
    spikeExtension: initSpike,
    openFraction: 0,
    solid: true,
    mechanismStates: mechanisms,
    currBox: { minX: 0, maxX: 0, minY: 0, maxY: 0, minZ: 0, maxZ: 0 },
    prevBox: { minX: 0, maxX: 0, minY: 0, maxY: 0, minZ: 0, maxZ: 0 },
    playerContacts: {},
    accumulator: 0,
    deltaX: 0,
    deltaY: 0,
    deltaZ: 0,
  };

  syncHazardVolume(inst);
  copyBox(inst.prevBox, inst.currBox);
  return inst;
}

export function resetHazardInstance(
  inst: HazardInstance,
  reason: 'checkpoint' | 'auto_reset' | 'respawn' | 'manual',
  outEvents?: HazardEvent[]
): void {
  const fresh = createHazardInstance(inst.def);
  inst.active = fresh.active;
  inst.sleeping = false;
  inst.phase = fresh.phase;
  inst.phaseTimer = 0;
  inst.phaseDuration = fresh.phaseDuration;
  inst.x = fresh.x;
  inst.y = fresh.y;
  inst.z = fresh.z;
  inst.prevX = fresh.prevX;
  inst.prevY = fresh.prevY;
  inst.prevZ = fresh.prevZ;
  inst.vx = 0;
  inst.vy = 0;
  inst.vz = 0;
  inst.progress = 0;
  inst.waypointIndex = 0;
  inst.waypointDir = 1;
  inst.angle = fresh.angle;
  inst.angularVel = 0;
  inst.prevAngle = fresh.angle;
  inst.spikeExtension = 0;
  inst.openFraction = 0;
  inst.solid = true;
  inst.deltaX = 0;
  inst.deltaY = 0;
  inst.deltaZ = 0;
  inst.accumulator = 0;
  inst.playerContacts = {};
  for (const key of Object.keys(inst.mechanismStates)) {
    inst.mechanismStates[key] = false;
  }
  copyBox(inst.currBox, fresh.currBox);
  copyBox(inst.prevBox, fresh.prevBox);
  outEvents?.push({ type: 'trap_reset', tick: inst.tick, trapId: inst.def.id, reason });
}

// ---------------------------------------------------------------------------
// Parkour-Safe Interruption Helper
// ---------------------------------------------------------------------------

/**
 * Interrupts active SF-0/SF-1 parkour maneuvers cleanly when a player is struck
 * by a damaging or lethal trap without leaving stuck capsule sizes or anchors.
 */
export function interruptParkourForHazard(
  parkour: ParkourState | undefined,
  player?: Pick<PlayerState, 'grounded'>
): ParkourMode | null {
  if (!parkour || parkour.mode === 'none') return null;
  const previous = parkour.mode;
  resetParkourState(parkour);
  if (player) player.grounded = false;
  return previous;
}

// ---------------------------------------------------------------------------
// Linked Mechanism Activation (Switches, Pressure Plates, Co-op Gates)
// ---------------------------------------------------------------------------

export function activateHazardMechanism(
  inst: HazardInstance,
  mechanismId: string,
  playerId: string | null,
  heroId: PlayableHeroId | null,
  outEvents?: HazardEvent[]
): boolean {
  if (inst.def.linkedMechanismIds && !inst.def.linkedMechanismIds.includes(mechanismId)) {
    return false;
  }
  inst.mechanismStates[mechanismId] = true;
  const activeCount = Object.values(inst.mechanismStates).filter(Boolean).length;
  const requiredCount =
    inst.def.requiredMechanismCount ??
    (inst.def.linkedMechanismIds ? Math.max(1, inst.def.linkedMechanismIds.length) : 1);

  outEvents?.push({
    type: 'mechanism_activated',
    tick: inst.tick,
    trapId: inst.def.id,
    mechanismId,
    playerId,
    heroId,
    activeCount,
    requiredCount,
  });

  if (activeCount < requiredCount) return false;

  if (!inst.active) {
    inst.active = true;
    outEvents?.push({
      type: 'trap_activated',
      tick: inst.tick,
      trapId: inst.def.id,
      trapType: inst.def.type,
      traversalCapacity: inst.traversalCapacity,
    });
  }

  switch (inst.def.type) {
    case 'mechanical_gate':
      if (inst.phase === 'closed' || inst.phase === 'closing' || inst.phase === 'obstructed' || inst.phase === 'idle') {
        transitionPhase(inst, 'opening', 0, outEvents);
      }
      break;
    case 'floor_spikes':
      if (inst.phase === 'hidden' || inst.phase === 'idle') {
        transitionPhase(inst, 'rising', inst.def.riseDuration, outEvents);
      }
      break;
    case 'blade_cutter':
      if (inst.phase === 'idle') transitionPhase(inst, 'moving_forward', inst.def.travelDistance / inst.def.speed, outEvents);
      break;
    case 'pendulum':
      if (inst.phase === 'idle') transitionPhase(inst, 'swinging', 0, outEvents);
      break;
    case 'rolling_hazard':
      if (inst.phase === 'idle') transitionPhase(inst, 'rolling', 0, outEvents);
      break;
    case 'crusher':
      if (inst.phase === 'idle') transitionPhase(inst, 'crushing', inst.def.travelRange / inst.def.crushSpeed, outEvents);
      break;
    case 'platform':
      if (inst.def.variant === 'moving' && inst.phase === 'idle') {
        transitionPhase(inst, 'moving_forward', 0, outEvents);
      } else if (inst.def.variant === 'retracting' && inst.phase === 'idle') {
        transitionPhase(inst, 'triggered', inst.def.triggerDelay, outEvents);
      }
      break;
  }

  return true;
}

// ---------------------------------------------------------------------------
// Internal Phase Transition Helper
// ---------------------------------------------------------------------------

function transitionPhase(
  inst: HazardInstance,
  toPhase: TrapPhase,
  duration: number,
  outEvents?: HazardEvent[]
): void {
  if (inst.phase === toPhase) return;
  const fromPhase = inst.phase;
  inst.phase = toPhase;
  inst.phaseTimer = 0;
  inst.phaseDuration = duration;
  outEvents?.push({
    type: 'trap_phase_changed',
    tick: inst.tick,
    trapId: inst.def.id,
    trapType: inst.def.type,
    fromPhase,
    toPhase,
  });
}

// ---------------------------------------------------------------------------
// Deterministic Per-Tick Step (player-count independent for timing!)
// ---------------------------------------------------------------------------

function advanceSingleTick(
  inst: HazardInstance,
  dt: number,
  players: readonly HazardPlayerProxy[],
  env: HazardObstacleEnv,
  outEvents: HazardEvent[],
  outCoopEvents?: CoopGameplayEvent[]
): void {
  inst.tick += 1;
  inst.prevX = inst.x;
  inst.prevY = inst.y;
  inst.prevZ = inst.z;
  inst.prevAngle = inst.angle;
  inst.deltaX = 0;
  inst.deltaY = 0;
  inst.deltaZ = 0;
  copyBox(inst.prevBox, inst.currBox);

  // Decay per-player damage cooldowns deterministically
  for (const pid of Object.keys(inst.playerContacts)) {
    const latch = inst.playerContacts[pid];
    if (latch.cooldownRemaining > 0) {
      latch.cooldownRemaining = Math.max(0, latch.cooldownRemaining - dt);
    }
  }

  // Distance culling for distant inactive hazards (mobile performance)
  const actRad = inst.def.activationRadius ?? DEFAULT_HAZARD_ACTIVATION_RADIUS;
  if (actRad > 0 && players.length > 0 && inst.def.type !== 'rolling_hazard') {
    let anyNear = false;
    const radSq = actRad * actRad;
    for (let i = 0; i < players.length; i++) {
      const p = players[i];
      const dx = p.x - inst.def.position.x;
      const dy = p.y - inst.def.position.y;
      const dz = p.z - inst.def.position.z;
      if (dx * dx + dy * dy + dz * dz <= radSq) {
        anyNear = true;
        break;
      }
    }
    inst.sleeping = !anyNear;
    if (inst.sleeping) return;
  } else {
    inst.sleeping = false;
  }

  if (!inst.active && inst.def.type !== 'platform' && inst.def.type !== 'mechanical_gate') {
    inst.vx = 0;
    inst.vy = 0;
    inst.vz = 0;
    return;
  }

  // Advance deterministic state machine (NEVER reads player count for timing!)
  const d = inst.def;
  switch (d.type) {
    case 'blade_cutter':
      stepBladeCutter(inst, d, dt, outEvents);
      break;
    case 'pendulum':
      stepPendulum(inst, d, dt, outEvents);
      break;
    case 'floor_spikes':
      stepFloorSpikes(inst, d, dt, outEvents);
      break;
    case 'rolling_hazard':
      stepRollingHazard(inst, d, dt, env, outEvents);
      break;
    case 'crusher':
      stepCrusher(inst, d, dt, env, outEvents);
      break;
    case 'platform':
      stepPlatform(inst, d, dt, players, outEvents);
      break;
    case 'mechanical_gate':
      stepMechanicalGate(inst, d, dt, players, outEvents);
      break;
  }

  inst.deltaX = inst.x - inst.prevX;
  inst.deltaY = inst.y - inst.prevY;
  inst.deltaZ = inst.z - inst.prevZ;
  if (dt > 0) {
    inst.vx = inst.deltaX / dt;
    inst.vy = inst.deltaY / dt;
    inst.vz = inst.deltaZ / dt;
  }

  syncHazardVolume(inst);

  // Carry players standing on a moving platform
  if (d.type === 'platform' && inst.solid && (inst.deltaX !== 0 || inst.deltaY !== 0 || inst.deltaZ !== 0)) {
    outEvents.push({
      type: 'platform_moved',
      tick: inst.tick,
      trapId: d.id,
      x: inst.x,
      y: inst.y,
      z: inst.z,
      deltaX: inst.deltaX,
      deltaY: inst.deltaY,
      deltaZ: inst.deltaZ,
    });
    for (let i = 0; i < players.length; i++) {
      const p = players[i];
      if (!p.alive) continue;
      if (isPlayerStandingOnPlatform(p, inst.prevBox, 0.28)) {
        p.x += inst.deltaX;
        p.y += inst.deltaY;
        p.z += inst.deltaZ;
        // Clamp onto top surface so player never falls through descending/rising platforms
        if (p.y < inst.currBox.maxY) {
          p.y = inst.currBox.maxY;
        }
        p.grounded = true;
      }
    }
  }

  // Evaluate damaging collisions against all players (single source of truth)
  if (d.type !== 'platform' && d.type !== 'mechanical_gate' && d.damage.amount > 0) {
    resolveHazardDamage(inst, players, outEvents, outCoopEvents);
  }
}

function stepBladeCutter(
  inst: HazardInstance,
  d: BladeCutterDefinition,
  dt: number,
  outEvents: HazardEvent[]
): void {
  const axis = normalizeVec3(d.axis);
  inst.phaseTimer += dt;

  if (inst.phase === 'delayed') {
    if (inst.phaseTimer >= (d.activationDelay ?? 0)) {
      transitionPhase(inst, 'moving_forward', d.travelDistance / d.speed, outEvents);
    }
    return;
  }

  if (inst.phase === 'moving_forward') {
    inst.progress += d.speed * dt;
    if (inst.progress >= d.travelDistance) {
      inst.progress = d.travelDistance;
      transitionPhase(inst, 'pause_end', d.pauseAtEnds, outEvents);
    }
  } else if (inst.phase === 'pause_end') {
    if (inst.phaseTimer >= d.pauseAtEnds) {
      transitionPhase(inst, 'moving_back', d.travelDistance / d.speed, outEvents);
    }
  } else if (inst.phase === 'moving_back') {
    inst.progress -= d.speed * dt;
    if (inst.progress <= 0) {
      inst.progress = 0;
      transitionPhase(inst, 'pause_start', d.pauseAtEnds, outEvents);
    }
  } else if (inst.phase === 'pause_start') {
    if (inst.phaseTimer >= d.pauseAtEnds) {
      transitionPhase(inst, 'moving_forward', d.travelDistance / d.speed, outEvents);
    }
  }

  inst.x = d.position.x + axis.x * inst.progress;
  inst.y = d.position.y + axis.y * inst.progress;
  inst.z = d.position.z + axis.z * inst.progress;
}

function stepPendulum(
  inst: HazardInstance,
  d: PendulumDefinition,
  dt: number,
  outEvents: HazardEvent[]
): void {
  inst.phaseTimer += dt;
  if (inst.phase === 'delayed') {
    if (inst.phaseTimer >= (d.activationDelay ?? 0)) {
      transitionPhase(inst, 'swinging', 0, outEvents);
    }
    computePendulumBobPosition(d, inst.angle, scratchVec);
    inst.x = scratchVec.x;
    inst.y = scratchVec.y;
    inst.z = scratchVec.z;
    return;
  }

  if (inst.phase === 'pause_end' || inst.phase === 'pause_start') {
    if (inst.phaseTimer >= (d.pauseAtApex ?? 0)) {
      transitionPhase(inst, 'swinging', 0, outEvents);
    }
    return;
  }

  // Semi-implicit symplectic Euler pendulum ODE (stable over long durations!)
  const omegaSq = d.angularSpeed * d.angularSpeed;
  const accel = -omegaSq * Math.sin(inst.angle) - d.damping * inst.angularVel;
  inst.angularVel += accel * dt;

  // For zero-damping authored trap pendulums, preserve energy tightly to maxAngle
  // so timing never drifts over thousands of ticks.
  const prevSign = Math.sign(inst.angularVel);
  inst.angle += inst.angularVel * dt;
  if (d.damping === 0) {
    if (inst.angle >= d.maxAngle) {
      inst.angle = d.maxAngle;
      inst.angularVel = -Math.abs(inst.angularVel);
      if ((d.pauseAtApex ?? 0) > 0) {
        transitionPhase(inst, 'pause_end', d.pauseAtApex!, outEvents);
      }
    } else if (inst.angle <= -d.maxAngle) {
      inst.angle = -d.maxAngle;
      inst.angularVel = Math.abs(inst.angularVel);
      if ((d.pauseAtApex ?? 0) > 0) {
        transitionPhase(inst, 'pause_start', d.pauseAtApex!, outEvents);
      }
    } else if (prevSign !== Math.sign(inst.angularVel) && (d.pauseAtApex ?? 0) > 0) {
      transitionPhase(inst, inst.angle > 0 ? 'pause_end' : 'pause_start', d.pauseAtApex!, outEvents);
    }
  } else {
    inst.angle = Math.max(-d.maxAngle, Math.min(d.maxAngle, inst.angle));
  }

  computePendulumBobPosition(d, inst.angle, scratchVec);
  inst.x = scratchVec.x;
  inst.y = scratchVec.y;
  inst.z = scratchVec.z;
}

function stepFloorSpikes(
  inst: HazardInstance,
  d: FloorSpikesDefinition,
  dt: number,
  outEvents: HazardEvent[]
): void {
  inst.phaseTimer += dt;
  if (inst.phase === 'delayed') {
    inst.spikeExtension = 0;
    if (inst.phaseTimer >= (d.activationDelay ?? 0)) {
      transitionPhase(inst, 'hidden', d.hiddenDuration, outEvents);
    }
    return;
  }

  if (inst.phase === 'hidden') {
    inst.spikeExtension = 0;
    if (!d.manualTriggerOnly && inst.phaseTimer >= d.hiddenDuration) {
      transitionPhase(inst, 'rising', d.riseDuration, outEvents);
    }
  } else if (inst.phase === 'rising') {
    const t = Math.min(1, inst.phaseTimer / d.riseDuration);
    inst.spikeExtension = t * d.spikeHeight;
    if (t >= 1) {
      transitionPhase(inst, 'active', d.activeDuration, outEvents);
    }
  } else if (inst.phase === 'active') {
    inst.spikeExtension = d.spikeHeight;
    if (inst.phaseTimer >= d.activeDuration) {
      transitionPhase(inst, 'retracting', d.retractDuration, outEvents);
    }
  } else if (inst.phase === 'retracting') {
    const t = Math.min(1, inst.phaseTimer / d.retractDuration);
    inst.spikeExtension = (1 - t) * d.spikeHeight;
    if (t >= 1) {
      inst.spikeExtension = 0;
      transitionPhase(inst, 'hidden', d.hiddenDuration, outEvents);
    }
  }
}

function stepRollingHazard(
  inst: HazardInstance,
  d: RollingHazardDefinition,
  dt: number,
  env: HazardObstacleEnv,
  outEvents: HazardEvent[]
): void {
  const dir = normalizeVec3(d.direction);
  inst.phaseTimer += dt;

  if (inst.phase === 'delayed') {
    if (inst.phaseTimer >= (d.activationDelay ?? 0)) {
      transitionPhase(inst, 'rolling', 0, outEvents);
    }
    return;
  }

  if (inst.phase === 'respawning') {
    if (inst.phaseTimer >= d.respawnDelay) {
      inst.x = d.spawnPosition.x;
      inst.y = d.spawnPosition.y;
      inst.z = d.spawnPosition.z;
      inst.prevX = inst.x;
      inst.prevY = inst.y;
      inst.prevZ = inst.z;
      inst.progress = 0;
      inst.angle = 0;
      inst.angularVel = 0;
      outEvents.push({ type: 'trap_reset', tick: inst.tick, trapId: d.id, reason: 'respawn' });
      transitionPhase(inst, 'rolling', 0, outEvents);
    }
    return;
  }

  if (inst.phase === 'rolling') {
    const nextSpeed = Math.min(d.maxSpeed, Math.max(0, inst.angularVel + d.acceleration * dt));
    inst.angularVel = nextSpeed;
    const step = nextSpeed * dt;
    const candX = inst.x + dir.x * step;
    const candY = inst.y + dir.y * step;
    const candZ = inst.z + dir.z * step;
    const hx = d.variant === 'log' && Math.abs(dir.z) >= Math.abs(dir.x) ? d.halfWidth : d.radius;
    const hz = d.variant === 'log' && Math.abs(dir.x) > Math.abs(dir.z) ? d.halfWidth : d.radius;
    const probeBox: HazardBoxVolume = {
      minX: candX - hx,
      maxX: candX + hx,
      minY: candY - d.radius,
      maxY: candY + d.radius,
      minZ: candZ - hz,
      maxZ: candZ + hz,
    };

    let blocked = false;
    for (let i = 0; i < env.boxes.length; i++) {
      if (boxOverlapsWorldBox(probeBox, env.boxes[i])) {
        blocked = true;
        break;
      }
    }
    if (!blocked) {
      for (let i = 0; i < env.cylinders.length; i++) {
        if (boxOverlapsWorldCylinder(probeBox, env.cylinders[i])) {
          blocked = true;
          break;
        }
      }
    }

    if (blocked) {
      inst.angularVel = 0;
      transitionPhase(inst, 'respawning', d.respawnDelay, outEvents);
      return;
    }

    inst.x = candX;
    inst.y = candY;
    inst.z = candZ;
    inst.progress += step;
    inst.angle += step / d.radius;

    if (inst.progress >= d.maxTravelDistance) {
      inst.angularVel = 0;
      transitionPhase(inst, 'respawning', d.respawnDelay, outEvents);
    }
  }
}

function stepCrusher(
  inst: HazardInstance,
  d: CrusherDefinition,
  dt: number,
  env: HazardObstacleEnv,
  outEvents: HazardEvent[]
): void {
  const axis = normalizeVec3(d.moveAxis);
  inst.phaseTimer += dt;

  if (inst.phase === 'delayed') {
    if (inst.phaseTimer >= (d.activationDelay ?? 0)) {
      transitionPhase(inst, 'crushing', d.travelRange / d.crushSpeed, outEvents);
    }
    return;
  }

  if (inst.phase === 'crushing') {
    const nextProg = Math.min(d.travelRange, inst.progress + d.crushSpeed * dt);
    const candX = d.position.x + axis.x * nextProg;
    const candY = d.position.y + axis.y * nextProg;
    const candZ = d.position.z + axis.z * nextProg;
    const candBox: HazardBoxVolume = {
      minX: candX - d.blockHalfExtents.x,
      maxX: candX + d.blockHalfExtents.x,
      minY: candY - d.blockHalfExtents.y,
      maxY: candY + d.blockHalfExtents.y,
      minZ: candZ - d.blockHalfExtents.z,
      maxZ: candZ + d.blockHalfExtents.z,
    };

    let obstructed = false;
    for (let i = 0; i < env.boxes.length; i++) {
      if (boxOverlapsWorldBox(candBox, env.boxes[i])) {
        obstructed = true;
        break;
      }
    }

    if (obstructed) {
      transitionPhase(inst, 'crush_hold', d.crushPauseDuration, outEvents);
    } else {
      inst.progress = nextProg;
      if (inst.progress >= d.travelRange) {
        transitionPhase(inst, 'crush_hold', d.crushPauseDuration, outEvents);
      }
    }
  } else if (inst.phase === 'crush_hold') {
    if (inst.phaseTimer >= d.crushPauseDuration) {
      transitionPhase(inst, 'recovering', d.travelRange / d.recoverSpeed, outEvents);
    }
  } else if (inst.phase === 'recovering') {
    inst.progress = Math.max(0, inst.progress - d.recoverSpeed * dt);
    if (inst.progress <= 0) {
      transitionPhase(inst, 'recover_hold', d.recoverPauseDuration, outEvents);
    }
  } else if (inst.phase === 'recover_hold') {
    if (inst.phaseTimer >= d.recoverPauseDuration) {
      transitionPhase(inst, 'crushing', d.travelRange / d.crushSpeed, outEvents);
    }
  }

  inst.x = d.position.x + axis.x * inst.progress;
  inst.y = d.position.y + axis.y * inst.progress;
  inst.z = d.position.z + axis.z * inst.progress;
}

function stepPlatform(
  inst: HazardInstance,
  d: PlatformDefinition,
  dt: number,
  players: readonly HazardPlayerProxy[],
  outEvents: HazardEvent[]
): void {
  inst.phaseTimer += dt;

  let standingPlayerId: string | null = null;
  if (inst.solid) {
    for (let i = 0; i < players.length; i++) {
      if (players[i].alive && isPlayerStandingOnPlatform(players[i], inst.currBox, 0.28)) {
        standingPlayerId = players[i].playerId;
        break;
      }
    }
  }

  if (d.variant === 'collapsing_ledge' || d.variant === 'retracting' || d.variant === 'timed') {
    if (inst.phase === 'idle') {
      inst.solid = true;
      if (d.variant === 'timed' && inst.active) {
        transitionPhase(inst, 'triggered', d.triggerDelay, outEvents);
      } else if (standingPlayerId !== null) {
        transitionPhase(inst, 'triggered', d.triggerDelay, outEvents);
      }
    } else if (inst.phase === 'triggered') {
      if (inst.phaseTimer >= d.triggerDelay) {
        inst.solid = false;
        outEvents.push({
          type: 'platform_collapsed',
          tick: inst.tick,
          trapId: d.id,
          playerId: standingPlayerId,
        });
        transitionPhase(inst, 'collapsed', d.collapseDuration, outEvents);
      }
    } else if (inst.phase === 'collapsed') {
      inst.solid = false;
      if (d.reset.reusable !== false && inst.phaseTimer >= d.collapseDuration) {
        inst.solid = true;
        outEvents.push({ type: 'trap_reset', tick: inst.tick, trapId: d.id, reason: 'auto_reset' });
        transitionPhase(inst, 'idle', 0, outEvents);
      }
    }
    return;
  }

  // Moving platform following authored waypoints
  if (!inst.active || d.waypoints.length < 2) return;
  if (inst.phase === 'pause_end' || inst.phase === 'pause_start') {
    if (inst.phaseTimer >= d.pauseAtWaypoint) {
      transitionPhase(inst, inst.waypointDir === 1 ? 'moving_forward' : 'moving_back', 0, outEvents);
    }
    return;
  }

  const nextIdx = inst.waypointIndex + inst.waypointDir;
  if (nextIdx < 0 || nextIdx >= d.waypoints.length) {
    inst.waypointDir = inst.waypointDir === 1 ? -1 : 1;
    transitionPhase(inst, inst.waypointDir === 1 ? 'pause_start' : 'pause_end', d.pauseAtWaypoint, outEvents);
    return;
  }

  const target = d.waypoints[nextIdx];
  const dx = target.x - inst.x;
  const dy = target.y - inst.y;
  const dz = target.z - inst.z;
  const dist = Math.hypot(dx, dy, dz);
  const step = d.speed * dt;
  if (dist <= step || dist < 1e-5) {
    inst.x = target.x;
    inst.y = target.y;
    inst.z = target.z;
    inst.waypointIndex = nextIdx;
    if (nextIdx === d.waypoints.length - 1) {
      inst.waypointDir = -1;
      transitionPhase(inst, 'pause_end', d.pauseAtWaypoint, outEvents);
    } else if (nextIdx === 0) {
      inst.waypointDir = 1;
      transitionPhase(inst, 'pause_start', d.pauseAtWaypoint, outEvents);
    }
  } else {
    const inv = step / dist;
    inst.x += dx * inv;
    inst.y += dy * inv;
    inst.z += dz * inv;
  }
}

function stepMechanicalGate(
  inst: HazardInstance,
  d: MechanicalGateDefinition,
  dt: number,
  players: readonly HazardPlayerProxy[],
  outEvents: HazardEvent[]
): void {
  inst.phaseTimer += dt;
  const offsetLen = Math.hypot(d.openOffset.x, d.openOffset.y, d.openOffset.z) || 1;
  const rate = d.moveSpeed / offsetLen;

  const closedBox: HazardBoxVolume = {
    minX: d.position.x - d.halfExtents.x,
    maxX: d.position.x + d.halfExtents.x,
    minY: d.position.y - d.halfExtents.y,
    maxY: d.position.y + d.halfExtents.y,
    minZ: d.position.z - d.halfExtents.z,
    maxZ: d.position.z + d.halfExtents.z,
  };

  if (inst.phase === 'delayed') {
    if (inst.phaseTimer >= (d.activationDelay ?? 0)) {
      transitionPhase(inst, 'opening', 1 / rate, outEvents);
    }
    return;
  }

  if (inst.phase === 'opening') {
    inst.openFraction = Math.min(1, inst.openFraction + rate * dt);
    if (inst.openFraction >= 1) {
      inst.solid = false;
      outEvents.push({ type: 'gate_opened', tick: inst.tick, trapId: d.id });
      transitionPhase(inst, 'open', d.openDuration, outEvents);
    }
  } else if (inst.phase === 'open') {
    inst.solid = false;
    if (d.openDuration > 0 && inst.phaseTimer >= d.openDuration) {
      transitionPhase(inst, 'closing', 1 / rate, outEvents);
    }
  } else if (inst.phase === 'closing' || inst.phase === 'obstructed') {
    // Collision-aware closing: NEVER close through a player inside the doorway!
    let blocked = false;
    for (let i = 0; i < players.length; i++) {
      if (players[i].alive && isPlayerInsideDoorway(players[i], closedBox)) {
        blocked = true;
        break;
      }
    }
    if (blocked) {
      inst.solid = false;
      if (inst.phase !== 'obstructed') {
        transitionPhase(inst, 'obstructed', 0, outEvents);
      }
      return;
    }
    if (inst.phase === 'obstructed') {
      transitionPhase(inst, 'closing', 1 / rate, outEvents);
    }
    inst.solid = true;
    inst.openFraction = Math.max(0, inst.openFraction - rate * dt);
    if (inst.openFraction <= 0) {
      outEvents.push({ type: 'gate_closed', tick: inst.tick, trapId: d.id });
      transitionPhase(inst, 'closed', d.closeDelay, outEvents);
    }
  } else if (inst.phase === 'closed') {
    inst.solid = true;
    if (d.autoCycle && inst.active && inst.phaseTimer >= d.closeDelay) {
      transitionPhase(inst, 'opening', 1 / rate, outEvents);
    }
  }

  inst.x = d.position.x + d.openOffset.x * inst.openFraction;
  inst.y = d.position.y + d.openOffset.y * inst.openFraction;
  inst.z = d.position.z + d.openOffset.z * inst.openFraction;
}

// ---------------------------------------------------------------------------
// Swept Hazard-vs-Player Damage Resolution
// ---------------------------------------------------------------------------

function resolveHazardDamage(
  inst: HazardInstance,
  players: readonly HazardPlayerProxy[],
  outEvents: HazardEvent[],
  outCoopEvents?: CoopGameplayEvent[]
): void {
  const d = inst.def;
  // Retracted spikes or idle/respawning hazards never deal damage
  if (d.type === 'floor_spikes' && inst.spikeExtension <= 0.08) {
    for (const pid of Object.keys(inst.playerContacts)) {
      inst.playerContacts[pid].touching = false;
    }
    return;
  }
  if (d.type === 'rolling_hazard' && inst.phase !== 'rolling') {
    for (const pid of Object.keys(inst.playerContacts)) {
      inst.playerContacts[pid].touching = false;
    }
    return;
  }

  for (let i = 0; i < players.length; i++) {
    const p = players[i];
    if (!p.alive) continue;
    const r = p.capsuleRadius ?? DEFAULT_CAPSULE_RADIUS;
    const h = p.capsuleHeight ?? DEFAULT_CAPSULE_HEIGHT;

    let hit: SweptHitResult;
    if (d.type === 'pendulum') {
      hit = sweepSphereVsCapsule(
        inst.prevX,
        inst.prevY,
        inst.prevZ,
        inst.x,
        inst.y,
        inst.z,
        d.bobRadius,
        p.x,
        p.y,
        p.z,
        r,
        h
      );
    } else if (d.type === 'rolling_hazard' && d.variant === 'boulder') {
      hit = sweepSphereVsCapsule(
        inst.prevX,
        inst.prevY,
        inst.prevZ,
        inst.x,
        inst.y,
        inst.z,
        d.radius,
        p.x,
        p.y,
        p.z,
        r,
        h
      );
    } else {
      hit = sweepBoxVsCapsule(inst.prevBox, inst.currBox, p.x, p.y, p.z, r, h);
    }

    let latch = inst.playerContacts[p.playerId];
    if (!latch) {
      latch = { touching: false, cooldownRemaining: 0 };
      inst.playerContacts[p.playerId] = latch;
    }

    if (!hit.hit) {
      latch.touching = false;
      continue;
    }

    // Prevent duplicate damage events during a single continuous contact
    if (latch.touching || latch.cooldownRemaining > 0) {
      continue;
    }

    latch.touching = true;
    latch.cooldownRemaining = d.damage.cooldown;

    outEvents.push({
      type: 'trap_collision',
      tick: inst.tick,
      trapId: d.id,
      trapType: d.type,
      playerId: p.playerId,
      heroId: p.heroId,
      sweptT: hit.t,
      contactX: hit.contactX,
      contactY: hit.contactY,
      contactZ: hit.contactZ,
    });

    // Compute knockback away from hazard core
    let kx = p.x - inst.x;
    let kz = p.z - inst.z;
    const kLen = Math.hypot(kx, kz);
    if (kLen > 1e-4) {
      kx = (kx / kLen) * d.damage.knockbackSpeed;
      kz = (kz / kLen) * d.damage.knockbackSpeed;
    } else if (Math.hypot(inst.vx, inst.vz) > 1e-4) {
      const vLen = Math.hypot(inst.vx, inst.vz);
      kx = (inst.vx / vLen) * d.damage.knockbackSpeed;
      kz = (inst.vz / vLen) * d.damage.knockbackSpeed;
    } else {
      kx = 0;
      kz = d.damage.knockbackSpeed;
    }
    const ky = d.damage.knockbackUp;

    const lethal = Boolean(d.damage.lethal) || d.damage.amount >= p.hp;
    const appliedDamage = lethal ? p.hp : d.damage.amount;
    p.hp = Math.max(0, p.hp - appliedDamage);
    if (p.hp <= 0) {
      p.alive = false;
    }
    p.vx = kx;
    p.vy = ky;
    p.vz = kz;

    let interruptedParkourMode: ParkourMode | null = null;
    if (d.damage.interruptsParkour !== false && p.parkour && p.parkour.mode !== 'none') {
      interruptedParkourMode = interruptParkourForHazard(p.parkour, p);
    }

    outEvents.push({
      type: 'player_damaged',
      tick: inst.tick,
      trapId: d.id,
      trapType: d.type,
      playerId: p.playerId,
      heroId: p.heroId,
      amount: appliedDamage,
      lethal: !p.alive,
      remainingHp: p.hp,
      knockbackX: kx,
      knockbackY: ky,
      knockbackZ: kz,
      interruptedParkourMode,
    });

    outCoopEvents?.push({
      type: 'damage',
      tick: inst.tick,
      playerId: p.playerId,
      heroId: p.heroId,
      amount: appliedDamage,
      source: 'trap',
      remainingHp: p.hp,
    });

    if (!p.alive) {
      outCoopEvents?.push({
        type: 'death',
        tick: inst.tick,
        playerId: p.playerId,
        heroId: p.heroId,
        cause: 'combat',
        x: p.x,
        y: p.y,
        z: p.z,
      });
    }
  }
}

// ---------------------------------------------------------------------------
// Public Fixed-Timestep Entry Points
// ---------------------------------------------------------------------------

export function stepHazard(
  inst: HazardInstance,
  dt: number,
  players: readonly HazardPlayerProxy[],
  env: HazardObstacleEnv = { boxes: [], cylinders: [] },
  outEvents: HazardEvent[] = [],
  outCoopEvents?: CoopGameplayEvent[]
): HazardEvent[] {
  if (!Number.isFinite(dt) || dt <= 0) return outEvents;
  inst.accumulator += dt;
  let steps = 0;
  while (inst.accumulator + 1e-9 >= HAZARD_FIXED_TICK_DT && steps < HAZARD_MAX_ACCUM_STEPS) {
    inst.accumulator -= HAZARD_FIXED_TICK_DT;
    advanceSingleTick(inst, HAZARD_FIXED_TICK_DT, players, env, outEvents, outCoopEvents);
    steps += 1;
  }
  return outEvents;
}

export function stepHazardWorld(
  hazards: readonly HazardInstance[],
  dt: number,
  players: readonly HazardPlayerProxy[],
  env: HazardObstacleEnv = { boxes: [], cylinders: [] },
  outEvents: HazardEvent[] = [],
  outCoopEvents?: CoopGameplayEvent[]
): HazardEvent[] {
  for (let i = 0; i < hazards.length; i++) {
    stepHazard(hazards[i], dt, players, env, outEvents, outCoopEvents);
  }
  return outEvents;
}

export function resetHazardsForCheckpoint(
  hazards: readonly HazardInstance[],
  outEvents: HazardEvent[] = []
): HazardEvent[] {
  for (let i = 0; i < hazards.length; i++) {
    if (hazards[i].def.reset.resetOnCheckpoint) {
      resetHazardInstance(hazards[i], 'checkpoint', outEvents);
    }
  }
  return outEvents;
}

// ---------------------------------------------------------------------------
// Serialization & Authority Validation (Server-Authoritative Ready)
// ---------------------------------------------------------------------------

const VALID_TRAP_TYPES = new Set<TrapType>([
  'blade_cutter',
  'pendulum',
  'floor_spikes',
  'rolling_hazard',
  'crusher',
  'platform',
  'mechanical_gate',
]);

const VALID_CAPACITIES = new Set<TraversalCapacity>([
  'SINGLE_PLAYER',
  'MULTI_PLAYER',
  'COOPERATIVE',
]);

const VALID_PHASES = new Set<TrapPhase>([
  'idle',
  'delayed',
  'moving_forward',
  'pause_end',
  'moving_back',
  'pause_start',
  'swinging',
  'hidden',
  'rising',
  'active',
  'retracting',
  'rolling',
  'respawning',
  'crushing',
  'crush_hold',
  'recovering',
  'recover_hold',
  'triggered',
  'collapsing',
  'collapsed',
  'opening',
  'open',
  'closing',
  'closed',
  'obstructed',
]);

export function serializeHazardState(inst: HazardInstance): HazardSnapshot {
  return {
    schemaVersion: 1,
    trapId: inst.def.id,
    trapType: inst.def.type,
    traversalCapacity: inst.traversalCapacity,
    tick: inst.tick,
    active: inst.active,
    phase: inst.phase,
    phaseTimer: inst.phaseTimer,
    remainingPhaseDuration: Math.max(0, inst.phaseDuration - inst.phaseTimer),
    x: inst.x,
    y: inst.y,
    z: inst.z,
    vx: inst.vx,
    vy: inst.vy,
    vz: inst.vz,
    angle: inst.angle,
    angularVel: inst.angularVel,
    spikeExtension: inst.spikeExtension,
    openFraction: inst.openFraction,
    solid: inst.solid,
    mechanismStates: { ...inst.mechanismStates },
  };
}

export function deserializeHazardState(raw: unknown): HazardSnapshot | null {
  if (!raw || typeof raw !== 'object') return null;
  const o = raw as Record<string, unknown>;
  if (o.schemaVersion !== 1) return null;
  if (typeof o.trapId !== 'string' || !o.trapId.trim()) return null;
  if (!VALID_TRAP_TYPES.has(o.trapType as TrapType)) return null;
  if (!VALID_CAPACITIES.has(o.traversalCapacity as TraversalCapacity)) return null;
  if (!VALID_PHASES.has(o.phase as TrapPhase)) return null;
  if (typeof o.tick !== 'number' || !Number.isFinite(o.tick) || o.tick < 0) return null;
  if (typeof o.active !== 'boolean' || typeof o.solid !== 'boolean') return null;

  const numKeys = [
    'phaseTimer',
    'remainingPhaseDuration',
    'x',
    'y',
    'z',
    'vx',
    'vy',
    'vz',
    'angle',
    'angularVel',
    'spikeExtension',
    'openFraction',
  ];
  for (const k of numKeys) {
    if (typeof o[k] !== 'number' || !Number.isFinite(o[k])) return null;
  }
  if ((o.openFraction as number) < 0 || (o.openFraction as number) > 1) return null;
  if ((o.spikeExtension as number) < 0) return null;
  if (!o.mechanismStates || typeof o.mechanismStates !== 'object' || Array.isArray(o.mechanismStates)) {
    return null;
  }

  const mechanisms: Record<string, boolean> = {};
  for (const [k, v] of Object.entries(o.mechanismStates as Record<string, unknown>)) {
    if (typeof v !== 'boolean') return null;
    mechanisms[k] = v;
  }

  return {
    schemaVersion: 1,
    trapId: o.trapId,
    trapType: o.trapType as TrapType,
    traversalCapacity: o.traversalCapacity as TraversalCapacity,
    tick: Math.floor(o.tick),
    active: o.active,
    phase: o.phase as TrapPhase,
    phaseTimer: o.phaseTimer as number,
    remainingPhaseDuration: o.remainingPhaseDuration as number,
    x: o.x as number,
    y: o.y as number,
    z: o.z as number,
    vx: o.vx as number,
    vy: o.vy as number,
    vz: o.vz as number,
    angle: o.angle as number,
    angularVel: o.angularVel as number,
    spikeExtension: o.spikeExtension as number,
    openFraction: o.openFraction as number,
    solid: o.solid,
    mechanismStates: mechanisms,
  };
}

export function validateHazardTransition(
  prev: HazardSnapshot,
  next: HazardSnapshot,
  maxSpeedHint = 35.0
): HazardValidationResult {
  const reasons: string[] = [];
  if (prev.trapId !== next.trapId) reasons.push('trap_id_mismatch');
  if (prev.trapType !== next.trapType) reasons.push('trap_type_mismatch');
  if (prev.traversalCapacity !== next.traversalCapacity) reasons.push('capacity_tamper_rejected');
  if (next.tick <= prev.tick) reasons.push('non_monotonic_tick');

  const nums = [
    next.x,
    next.y,
    next.z,
    next.vx,
    next.vy,
    next.vz,
    next.angle,
    next.angularVel,
    next.spikeExtension,
    next.openFraction,
  ];
  if (nums.some((n) => !Number.isFinite(n))) reasons.push('non_finite_state');
  if (next.openFraction < 0 || next.openFraction > 1) reasons.push('open_fraction_out_of_bounds');
  if (next.spikeExtension < 0) reasons.push('negative_spike_extension');

  if (next.tick > prev.tick && prev.phase !== 'respawning' && next.phase !== 'respawning') {
    const dt = (next.tick - prev.tick) * HAZARD_FIXED_TICK_DT;
    const dist = Math.hypot(next.x - prev.x, next.y - prev.y, next.z - prev.z);
    const maxDist = maxSpeedHint * dt + 0.85;
    if (dist > maxDist) {
      reasons.push(`impossible_displacement:${dist.toFixed(2)}>${maxDist.toFixed(2)}`);
    }
  }

  return { accepted: reasons.length === 0, reasons };
}

export const DEFAULT_HAZARD_AUTHORITY_VALIDATOR: HazardAuthorityValidator = {
  validateTransition: validateHazardTransition,
};
