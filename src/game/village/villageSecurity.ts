import type { BoxCollider } from '../types';
import type { VillageSublocationName } from './villageTypes';

/**
 * Aurelion Abandoned Village — Guard Patrol, Pursuit, Arrest & 3-Player Co-op Capture/Rescue
 *
 * Pure TypeScript, zero Three.js / DOM / networking imports.
 * Prepares the full architectural & state-machine contract for future enemy guards
 * and 3-human-player cooperative rescue gameplay (NO AI replacement heroes!).
 *
 * NOTE: Active enemy combat, live multiplayer networking sync, and rescue quests
 * are NOT enabled yet in this world-construction milestone.
 */

export type GuardAlertState =
  | 'patrol'
  | 'suspicious'
  | 'investigate'
  | 'alarm'
  | 'pursue'
  | 'search'
  | 'intercept'
  | 'capturing';

export interface GuardWaypoint {
  id: string;
  x: number;
  y: number;
  z: number;
  waitSeconds: number;
  lookYaw?: number;
}

export interface GuardPatrolDef {
  id: string;
  name: string;
  sublocation: VillageSublocationName;
  sightRange: number;
  sightHalfAngleRad: number;
  moveSpeed: number;
  pursuitSpeed: number;
  waypoints: GuardWaypoint[];
  /** Adjacent navigation node IDs supporting valid ground & parkour-chase links */
  pursuitLinks: string[];
  alarmPostId: string;
}

export interface HidingSpotDef {
  id: string;
  sublocation: VillageSublocationName;
  label: string;
  x: number;
  y: number;
  z: number;
  radius: number;
  kind: 'alcove' | 'awning_shadow' | 'broken_cart' | 'ruined_interior' | 'palisade_bush';
}

export interface PursuitNavLink {
  id: string;
  fromId: string;
  toId: string;
  kind: 'street' | 'stair' | 'ladder' | 'vault_gap' | 'rooftop_drop';
  bidirectional: boolean;
  /** Guards CANNOT teleport; every link is physically traversable */
  maxStepCost: number;
}

/** Authored patrol routes positioned across the village streets, square, manor & gatehouse. */
export const VILLAGE_GUARD_PATROLS: GuardPatrolDef[] = [
  {
    id: 'guard_approach_sentry',
    name: 'Moonlit Gate Sentinel',
    sublocation: 'Village – Moonlit Approach',
    sightRange: 20,
    sightHalfAngleRad: 0.72,
    moveSpeed: 2.6,
    pursuitSpeed: 5.2,
    alarmPostId: 'alarm_gatehouse',
    pursuitLinks: ['nav_approach_w', 'nav_approach_e', 'nav_north_west'],
    waypoints: [
      { id: 'w1', x: 148, y: 20.5, z: -6, waitSeconds: 2.5, lookYaw: -Math.PI / 2 },
      { id: 'w2', x: 155, y: 20.5, z: 0, waitSeconds: 1.8, lookYaw: Math.PI / 2 },
      { id: 'w3', x: 148, y: 20.5, z: 7, waitSeconds: 2.5, lookYaw: 0 },
    ],
  },
  {
    id: 'guard_north_patrol',
    name: 'North Street Lantern Guard',
    sublocation: 'Village – North Street',
    sightRange: 18,
    sightHalfAngleRad: 0.68,
    moveSpeed: 2.8,
    pursuitSpeed: 5.4,
    alarmPostId: 'alarm_north_bell',
    pursuitLinks: ['nav_north_west', 'nav_north_bridge', 'nav_north_east'],
    waypoints: [
      { id: 'w1', x: 174, y: 22.0, z: 0, waitSeconds: 2.0 },
      { id: 'w2', x: 186, y: 22.0, z: 0, waitSeconds: 1.2 },
      { id: 'w3', x: 200, y: 22.0, z: 0, waitSeconds: 2.0 },
    ],
  },
  {
    id: 'guard_market_warden',
    name: 'Market Square Warden',
    sublocation: 'Village – Old Market Square',
    sightRange: 22,
    sightHalfAngleRad: 0.75,
    moveSpeed: 2.7,
    pursuitSpeed: 5.5,
    alarmPostId: 'alarm_market_shrine',
    pursuitLinks: ['nav_market_center', 'nav_market_north', 'nav_market_east'],
    waypoints: [
      { id: 'w1', x: 226, y: 24.5, z: 4, waitSeconds: 2.0 },
      { id: 'w2', x: 238, y: 24.5, z: 8, waitSeconds: 2.2 },
      { id: 'w3', x: 248, y: 24.5, z: -2, waitSeconds: 2.0 },
      { id: 'w4', x: 234, y: 24.5, z: -8, waitSeconds: 1.8 },
    ],
  },
  {
    id: 'guard_watchtower_captain',
    name: 'Watchtower Garrison Captain',
    sublocation: 'Village – Broken Watchtower',
    sightRange: 26,
    sightHalfAngleRad: 0.8,
    moveSpeed: 3.0,
    pursuitSpeed: 5.8,
    alarmPostId: 'alarm_watchtower_horn',
    pursuitLinks: ['nav_watch_crest', 'nav_navi_terrace'],
    waypoints: [
      { id: 'w1', x: 236, y: 32.0, z: -68, waitSeconds: 3.0 },
      { id: 'w2', x: 252, y: 32.0, z: -68, waitSeconds: 2.5 },
      { id: 'w3', x: 244, y: 32.0, z: -63, waitSeconds: 2.2 },
    ],
  },
  {
    id: 'guard_exit_warden',
    name: 'Eastern Frontier Guard',
    sublocation: 'Village – Eastern Exit',
    sightRange: 21,
    sightHalfAngleRad: 0.72,
    moveSpeed: 2.6,
    pursuitSpeed: 5.3,
    alarmPostId: 'alarm_east_gate',
    pursuitLinks: ['nav_market_east', 'nav_east_gate'],
    waypoints: [
      { id: 'w1', x: 298, y: 25.0, z: 25, waitSeconds: 2.2 },
      { id: 'w2', x: 308, y: 25.0, z: 30, waitSeconds: 3.0 },
      { id: 'w3', x: 298, y: 25.0, z: 35, waitSeconds: 2.2 },
    ],
  },
];

/** Hiding alcoves & shadow cover supporting stealth escape from pursuing guards. */
export const VILLAGE_HIDING_SPOTS: HidingSpotDef[] = [
  { id: 'hide_approach_toll', sublocation: 'Village – Moonlit Approach', label: 'Tollhouse Shadow', x: 145, y: 20.5, z: -9, radius: 2.4, kind: 'alcove' },
  { id: 'hide_north_awning', sublocation: 'Village – North Street', label: 'Weaver Shop Awning', x: 176, y: 22.0, z: 6.2, radius: 2.3, kind: 'awning_shadow' },
  { id: 'hide_north_ruin', sublocation: 'Village – North Street', label: 'Shattered Cooperage', x: 173, y: 22.0, z: 18, radius: 3.0, kind: 'ruined_interior' },
  { id: 'hide_market_cart', sublocation: 'Village – Old Market Square', label: 'Overturned Cart', x: 225, y: 24.5, z: -4.5, radius: 2.2, kind: 'broken_cart' },
  { id: 'hide_market_tannery', sublocation: 'Village – Old Market Square', label: 'Collapsed Tannery', x: 254, y: 24.5, z: 10, radius: 3.0, kind: 'ruined_interior' },
  { id: 'hide_navi_balcony', sublocation: "Village – Navi's Residence", label: "Navi's Alcove", x: 205, y: 27.5, z: -48, radius: 2.5, kind: 'ruined_interior' },
  { id: 'hide_shelter_brush', sublocation: 'Village – Survivor Shelter', label: 'Palisade Shadows', x: 178, y: 19.0, z: 42, radius: 2.8, kind: 'palisade_bush' },
  { id: 'hide_chapel_cloister', sublocation: 'Village – Chapel Ruins', label: 'Cloister Arch', x: 271, y: 28.0, z: -38, radius: 2.6, kind: 'alcove' },
];

export const VILLAGE_PURSUIT_LINKS: PursuitNavLink[] = [
  { id: 'lnk_1', fromId: 'nav_approach_w', toId: 'nav_approach_e', kind: 'street', bidirectional: true, maxStepCost: 1 },
  { id: 'lnk_2', fromId: 'nav_approach_e', toId: 'nav_north_west', kind: 'ladder', bidirectional: true, maxStepCost: 3 },
  { id: 'lnk_3', fromId: 'nav_north_west', toId: 'nav_north_bridge', kind: 'street', bidirectional: true, maxStepCost: 1 },
  { id: 'lnk_4', fromId: 'nav_north_bridge', toId: 'nav_north_east', kind: 'street', bidirectional: true, maxStepCost: 1 },
  { id: 'lnk_5', fromId: 'nav_north_east', toId: 'nav_market_center', kind: 'vault_gap', bidirectional: true, maxStepCost: 2.5 },
  { id: 'lnk_6', fromId: 'nav_market_center', toId: 'nav_market_north', kind: 'stair', bidirectional: true, maxStepCost: 1.5 },
  { id: 'lnk_7', fromId: 'nav_market_north', toId: 'nav_navi_terrace', kind: 'stair', bidirectional: true, maxStepCost: 2 },
  { id: 'lnk_8', fromId: 'nav_navi_terrace', toId: 'nav_watch_crest', kind: 'stair', bidirectional: true, maxStepCost: 2 },
  { id: 'lnk_9', fromId: 'nav_market_center', toId: 'nav_market_east', kind: 'street', bidirectional: true, maxStepCost: 1 },
  { id: 'lnk_10', fromId: 'nav_market_east', toId: 'nav_east_gate', kind: 'street', bidirectional: true, maxStepCost: 1 },
  { id: 'lnk_11', fromId: 'nav_north_west', toId: 'nav_shelter_drop', kind: 'rooftop_drop', bidirectional: false, maxStepCost: 3 },
];

export interface GuardRuntimeState {
  defId: string;
  alertState: GuardAlertState;
  x: number;
  y: number;
  z: number;
  yaw: number;
  waypointIndex: number;
  waitTimer: number;
  suspicion: number; // 0..1
  searchTimer: number;
  lastKnownX: number;
  lastKnownY: number;
  lastKnownZ: number;
  alarmRaised: boolean;
}

/** 2D/3D segment-vs-AABB occlusion test so walls & roofs properly break guard sightlines. */
export function hasLineOfSight(
  x1: number,
  y1: number,
  z1: number,
  x2: number,
  y2: number,
  z2: number,
  blockers: BoxCollider[]
): boolean {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const dz = z2 - z1;

  for (let i = 0; i < blockers.length; i++) {
    const b = blockers[i];
    let tmin = 0;
    let tmax = 1;

    const axes: Array<[number, number, number, number]> = [
      [x1, dx, b.minX, b.maxX],
      [y1, dy, b.minY, b.maxY],
      [z1, dz, b.minZ, b.maxZ],
    ];

    let miss = false;
    for (let a = 0; a < 3; a++) {
      const [o, d, lo, hi] = axes[a];
      if (Math.abs(d) < 1e-6) {
        if (o < lo || o > hi) {
          miss = true;
          break;
        }
      } else {
        let t0 = (lo - o) / d;
        let t1 = (hi - o) / d;
        if (t0 > t1) {
          const tmp = t0;
          t0 = t1;
          t1 = tmp;
        }
        tmin = Math.max(tmin, t0);
        tmax = Math.min(tmax, t1);
        if (tmin > tmax) {
          miss = true;
          break;
        }
      }
    }

    if (!miss && tmax >= 0 && tmin <= 1) {
      return false;
    }
  }
  return true;
}

export function createInitialGuardState(def: GuardPatrolDef): GuardRuntimeState {
  const wp = def.waypoints[0];
  return {
    defId: def.id,
    alertState: 'patrol',
    x: wp.x,
    y: wp.y,
    z: wp.z,
    yaw: wp.lookYaw ?? 0,
    waypointIndex: 0,
    waitTimer: 0,
    suspicion: 0,
    searchTimer: 0,
    lastKnownX: wp.x,
    lastKnownY: wp.y,
    lastKnownZ: wp.z,
    alarmRaised: false,
  };
}

/**
 * Pure deterministic single-tick guard AI update (NO teleporting!).
 * Returns whether the guard caught/arrested the target player this tick.
 */
export function stepGuardPursuit(
  state: GuardRuntimeState,
  def: GuardPatrolDef,
  targetX: number,
  targetY: number,
  targetZ: number,
  targetHidden: boolean,
  blockers: BoxCollider[],
  dt: number
): { arrested: boolean; alarmTriggered: boolean } {
  const dist = Math.hypot(targetX - state.x, targetZ - state.z);
  const dy = Math.abs(targetY - state.y);
  let seesPlayer = false;

  const effectiveRange = targetHidden ? def.sightRange * 0.3 : def.sightRange;
  if (dist <= effectiveRange && dy <= 5.5) {
    const dirX = (targetX - state.x) / Math.max(0.001, dist);
    const dirZ = (targetZ - state.z) / Math.max(0.001, dist);
    const fwdX = Math.sin(state.yaw);
    const fwdZ = Math.cos(state.yaw);
    const dot = dirX * fwdX + dirZ * fwdZ;
    const angle = Math.acos(Math.max(-1, Math.min(1, dot)));
    if (angle <= def.sightHalfAngleRad || state.alertState === 'pursue' || state.alertState === 'alarm') {
      seesPlayer = hasLineOfSight(
        state.x,
        state.y + 1.5,
        state.z,
        targetX,
        targetY + 1.1,
        targetZ,
        blockers
      );
    }
  }

  let alarmTriggered = false;
  if (seesPlayer) {
    state.lastKnownX = targetX;
    state.lastKnownY = targetY;
    state.lastKnownZ = targetZ;
    state.suspicion = Math.min(1, state.suspicion + dt * (dist < 8 ? 2.2 : 0.95));
    if (state.suspicion >= 1 && state.alertState !== 'pursue' && state.alertState !== 'capturing') {
      state.alertState = 'pursue';
      if (!state.alarmRaised) {
        state.alarmRaised = true;
        alarmTriggered = true;
      }
    } else if (state.suspicion >= 0.35 && state.alertState === 'patrol') {
      state.alertState = 'investigate';
    }
  } else {
    state.suspicion = Math.max(0, state.suspicion - dt * 0.25);
    if (state.alertState === 'pursue') {
      state.alertState = 'search';
      state.searchTimer = 6.0;
    } else if (state.alertState === 'search') {
      state.searchTimer -= dt;
      if (state.searchTimer <= 0) {
        state.alertState = 'patrol';
        state.alarmRaised = false;
      }
    }
  }

  // Movement (strictly continuous velocity — never teleports!)
  let goalX = state.x;
  let goalZ = state.z;
  let speed = def.moveSpeed;

  if (state.alertState === 'patrol') {
    const wp = def.waypoints[state.waypointIndex];
    const d = Math.hypot(wp.x - state.x, wp.z - state.z);
    if (d < 0.45) {
      state.waitTimer += dt;
      if (wp.lookYaw !== undefined && state.suspicion < 0.1) state.yaw = wp.lookYaw;
      if (state.waitTimer >= wp.waitSeconds) {
        state.waitTimer = 0;
        state.waypointIndex = (state.waypointIndex + 1) % def.waypoints.length;
      }
      return { arrested: false, alarmTriggered };
    }
    goalX = wp.x;
    goalZ = wp.z;
  } else if (state.alertState === 'investigate' || state.alertState === 'pursue' || state.alertState === 'search') {
    goalX = state.lastKnownX;
    goalZ = state.lastKnownZ;
    speed = state.alertState === 'pursue' ? def.pursuitSpeed : def.moveSpeed * 1.15;
  }

  const dx = goalX - state.x;
  const dz = goalZ - state.z;
  const gd = Math.hypot(dx, dz);
  if (gd > 0.1) {
    const step = Math.min(gd, speed * dt);
    state.x += (dx / gd) * step;
    state.z += (dz / gd) * step;
    state.yaw = Math.atan2(dx, dz);
  }

  // Arrest check (does NOT instant-kill; transitions player into capture/rescue!)
  if (state.alertState === 'pursue' && dist <= 1.65 && dy <= 1.8) {
    state.alertState = 'capturing';
    return { arrested: true, alarmTriggered };
  }

  return { arrested: false, alarmTriggered };
}

// =========================================================================
// Three-Player Human Co-op Capture & Rescue Architecture (NO AI heroes!)
// =========================================================================

export const COOP_PLAYER_SLOTS = 3 as const;

export type CaptureState = 'active' | 'captured' | 'being_rescued' | 'escape_sequence';

export interface CoopHeroCaptureSlot {
  playerId: string;
  slotIndex: 0 | 1 | 2;
  /** Strictly human-controlled; AI replacement heroes are forbidden by design */
  isHumanControlled: true;
  captureState: CaptureState;
  capturedByGuardId: string | null;
  holdX: number;
  holdY: number;
  holdZ: number;
  rescueProgress: number; // 0..1
  rescueTimerRemaining: number; // seconds before escape_sequence consequence
  rescuerPlayerId: string | null;
}

export interface VillageCaptureSession {
  slots: [CoopHeroCaptureSlot, CoopHeroCaptureSlot, CoopHeroCaptureSlot];
  rescueDurationSec: number;
  rescueTimeoutSec: number;
  rescueInteractRadius: number;
  fallbackCheckpointId: string;
}

export function createVillageCaptureSession(
  playerIds: [string, string, string] = ['player_1', 'player_2', 'player_3'],
  fallbackCheckpointId = 'cp_village_approach'
): VillageCaptureSession {
  const mk = (playerId: string, slotIndex: 0 | 1 | 2): CoopHeroCaptureSlot => ({
    playerId,
    slotIndex,
    isHumanControlled: true,
    captureState: 'active',
    capturedByGuardId: null,
    holdX: 0,
    holdY: 0,
    holdZ: 0,
    rescueProgress: 0,
    rescueTimerRemaining: 0,
    rescuerPlayerId: null,
  });
  return {
    slots: [mk(playerIds[0], 0), mk(playerIds[1], 1), mk(playerIds[2], 2)],
    rescueDurationSec: 3.5,
    rescueTimeoutSec: 60.0,
    rescueInteractRadius: 2.8,
    fallbackCheckpointId,
  };
}

/** Triggers capture/arrest state (NEVER instant death). */
export function triggerHeroCapture(
  session: VillageCaptureSession,
  capturedPlayerId: string,
  guardId: string,
  holdX: number,
  holdY: number,
  holdZ: number
): boolean {
  const slot = session.slots.find((s) => s.playerId === capturedPlayerId);
  if (!slot || slot.captureState !== 'active') return false;
  slot.captureState = 'captured';
  slot.capturedByGuardId = guardId;
  slot.holdX = holdX;
  slot.holdY = holdY;
  slot.holdZ = holdZ;
  slot.rescueProgress = 0;
  slot.rescueTimerRemaining = session.rescueTimeoutSec;
  slot.rescuerPlayerId = null;
  return true;
}

/**
 * Advances cooperative rescue state for a captured human player when a free
 * human teammate reaches them and holds interact.
 */
export function stepHeroRescue(
  session: VillageCaptureSession,
  capturedPlayerId: string,
  rescuerPlayerId: string | null,
  rescuerDistMeters: number,
  rescuerHoldingInteract: boolean,
  dt: number
): { rescued: boolean; enteredEscapeSequence: boolean; allCaptured: boolean } {
  const slot = session.slots.find((s) => s.playerId === capturedPlayerId);
  const allCaptured = session.slots.every((s) => s.captureState !== 'active');
  if (!slot || (slot.captureState !== 'captured' && slot.captureState !== 'being_rescued')) {
    return { rescued: false, enteredEscapeSequence: false, allCaptured };
  }

  const rescuerSlot = rescuerPlayerId
    ? session.slots.find((s) => s.playerId === rescuerPlayerId)
    : undefined;
  const canRescue =
    Boolean(rescuerSlot) &&
    rescuerSlot!.playerId !== slot.playerId &&
    rescuerSlot!.captureState === 'active' &&
    rescuerHoldingInteract &&
    rescuerDistMeters <= session.rescueInteractRadius;

  if (canRescue) {
    slot.captureState = 'being_rescued';
    slot.rescuerPlayerId = rescuerSlot!.playerId;
    slot.rescueProgress = Math.min(1, slot.rescueProgress + dt / session.rescueDurationSec);
    if (slot.rescueProgress >= 1) {
      slot.captureState = 'active';
      slot.capturedByGuardId = null;
      slot.rescueProgress = 0;
      slot.rescueTimerRemaining = 0;
      slot.rescuerPlayerId = null;
      return { rescued: true, enteredEscapeSequence: false, allCaptured: false };
    }
  } else {
    slot.captureState = 'captured';
    slot.rescuerPlayerId = null;
    slot.rescueProgress = Math.max(0, slot.rescueProgress - dt * 0.25);
  }

  slot.rescueTimerRemaining = Math.max(0, slot.rescueTimerRemaining - dt);
  if (slot.rescueTimerRemaining <= 0) {
    slot.captureState = 'escape_sequence';
    return {
      rescued: false,
      enteredEscapeSequence: true,
      allCaptured: session.slots.every((s) => s.captureState !== 'active'),
    };
  }

  return { rescued: false, enteredEscapeSequence: false, allCaptured };
}
