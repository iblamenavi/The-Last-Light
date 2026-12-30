import type { PlayableHeroId } from './characters/heroController';
import type { DeathCause, ParkourMode, ParkourNetworkFrame, ParkourState } from './parkourTypes';

/**
 * Three-Player Co-op Compatibility Foundation (SF-1)
 *
 * Pure TypeScript architecture layer preparing THE ABYSSAL SOUL for future
 * exactly-3-human-player cooperative online play WITHOUT introducing fake
 * networking, AI substitute heroes, matchmaking, invite rooms, or transports.
 *
 * Core invariants:
 *   - Exactly 3 human hero slots: Laringa, Mota Khassi, Chawn (no solo/AI fallback).
 *   - Player identity is decoupled from hero rendering & local input ownership.
 *   - Authoritative simulation & validation never trust visual animation state.
 */

export const COOP_EXACT_HUMAN_PLAYERS = 3 as const;

export const COOP_HERO_ROSTER: readonly PlayableHeroId[] = ['laringa', 'mota', 'chawn'];

export interface PlayerIdentity {
  /** Stable player identifier independent of hero selection or local socket */
  readonly playerId: string;
  /** Assigned hero id (explicit; never implicitly assumed to be Laringa) */
  readonly heroId: PlayableHeroId;
  /** Fixed co-op slot index (0 = Laringa slot, 1 = Mota slot, 2 = Chawn slot) */
  readonly slotIndex: 0 | 1 | 2;
  /** True only for the player currently owned by this client's local input device */
  readonly isLocalOwner: boolean;
  /** Human-readable display label */
  readonly displayName: string;
}

export interface LocalControlOwnership {
  localPlayerId: string;
  localHeroId: PlayableHeroId;
  /** Explicitly false: no AI substitution is ever permitted for missing co-op seats */
  readonly allowAiSubstitution: false;
}

export function getHeroSlotIndex(heroId: PlayableHeroId): 0 | 1 | 2 {
  if (heroId === 'laringa') return 0;
  if (heroId === 'mota') return 1;
  return 2;
}

export function createPlayerIdentity(
  playerId: string,
  heroId: PlayableHeroId,
  isLocalOwner: boolean,
  displayName?: string
): PlayerIdentity {
  const cleanId = playerId.trim();
  if (!cleanId) {
    throw new Error('PlayerIdentity requires a non-empty stable playerId');
  }
  const fallbackName =
    heroId === 'laringa' ? 'Laringa' : heroId === 'mota' ? 'Mota Khassi' : 'Chawn';
  return {
    playerId: cleanId,
    heroId,
    slotIndex: getHeroSlotIndex(heroId),
    isLocalOwner,
    displayName: displayName?.trim() || fallbackName,
  };
}

export function createLocalControlOwnership(identity: PlayerIdentity): LocalControlOwnership {
  if (!identity.isLocalOwner) {
    throw new Error('Cannot assign LocalControlOwnership to a non-local player identity');
  }
  return {
    localPlayerId: identity.playerId,
    localHeroId: identity.heroId,
    allowAiSubstitution: false,
  };
}

export interface CoopPartyValidationResult {
  valid: boolean;
  errors: string[];
  missingHeroes: PlayableHeroId[];
}

/**
 * Validates that a co-op session roster obeys the strict 3-human-player rule
 * (unique player IDs, distinct heroes, no duplicates, no overflow beyond 3).
 */
export function validateCoopParty(identities: readonly PlayerIdentity[]): CoopPartyValidationResult {
  const errors: string[] = [];
  const seenPlayers = new Set<string>();
  const seenHeroes = new Set<PlayableHeroId>();
  let localCount = 0;

  if (identities.length !== COOP_EXACT_HUMAN_PLAYERS) {
    errors.push(`Expected exactly ${COOP_EXACT_HUMAN_PLAYERS} human players, received ${identities.length}`);
  }

  for (const id of identities) {
    if (!id.playerId.trim()) errors.push('Empty playerId detected');
    if (seenPlayers.has(id.playerId)) errors.push(`Duplicate playerId: ${id.playerId}`);
    seenPlayers.add(id.playerId);

    if (seenHeroes.has(id.heroId)) errors.push(`Duplicate hero assignment: ${id.heroId}`);
    seenHeroes.add(id.heroId);

    if (id.isLocalOwner) localCount += 1;
  }

  if (localCount > 1) {
    errors.push(`Multiple local owners detected (${localCount}); expected at most 1 per client`);
  }

  const missingHeroes = COOP_HERO_ROSTER.filter((h) => !seenHeroes.has(h));
  return {
    valid: errors.length === 0 && missingHeroes.length === 0,
    errors,
    missingHeroes,
  };
}

// ---------------------------------------------------------------------------
// Per-Hero Parkour Visual/IK Profile (shared gameplay rules stay identical!)
// ---------------------------------------------------------------------------

export interface HeroParkourVisualProfile {
  readonly heroId: PlayableHeroId;
  readonly shoulderHalfWidth: number;
  readonly upperArmLength: number;
  readonly forearmLength: number;
  readonly thighLength: number;
  readonly shinLength: number;
  readonly hipHeightOffset: number;
  /** Style weight for posture expression (visual only — never alters physics!) */
  readonly agileReachBias: number;
}

export const HERO_PARKOUR_PROFILES: Readonly<Record<PlayableHeroId, HeroParkourVisualProfile>> = {
  laringa: {
    heroId: 'laringa',
    shoulderHalfWidth: 0.24,
    upperArmLength: 0.34,
    forearmLength: 0.31,
    thighLength: 0.44,
    shinLength: 0.42,
    hipHeightOffset: 0.96,
    agileReachBias: 1.0,
  },
  mota: {
    heroId: 'mota',
    shoulderHalfWidth: 0.26,
    upperArmLength: 0.35,
    forearmLength: 0.32,
    thighLength: 0.43,
    shinLength: 0.41,
    hipHeightOffset: 0.94,
    agileReachBias: 0.92,
  },
  chawn: {
    heroId: 'chawn',
    shoulderHalfWidth: 0.21,
    upperArmLength: 0.31,
    forearmLength: 0.29,
    thighLength: 0.42,
    shinLength: 0.40,
    hipHeightOffset: 0.93,
    agileReachBias: 1.06,
  },
};

export function getHeroParkourProfile(heroId: PlayableHeroId): HeroParkourVisualProfile {
  return HERO_PARKOUR_PROFILES[heroId];
}

// ---------------------------------------------------------------------------
// Structured Gameplay Events (ready for future server broadcast/audit)
// ---------------------------------------------------------------------------

export type CoopGameplayEvent =
  | {
      type: 'parkour_attach';
      tick: number;
      playerId: string;
      heroId: PlayableHeroId;
      mode: ParkourMode;
      anchorId: string | null;
      x: number;
      y: number;
      z: number;
    }
  | {
      type: 'parkour_release';
      tick: number;
      playerId: string;
      heroId: PlayableHeroId;
      fromMode: ParkourMode;
      anchorId: string | null;
      reason: 'jump' | 'cancel' | 'stamina' | 'complete' | 'interrupt';
    }
  | {
      type: 'wall_run_transition';
      tick: number;
      playerId: string;
      heroId: PlayableHeroId;
      fromMode: ParkourMode;
      toMode: ParkourMode;
      anchorId: string | null;
    }
  | {
      type: 'climb_transition';
      tick: number;
      playerId: string;
      heroId: PlayableHeroId;
      fromMode: ParkourMode;
      toMode: ParkourMode;
      anchorId: string | null;
      cornerKind?: string;
    }
  | {
      type: 'jump';
      tick: number;
      playerId: string;
      heroId: PlayableHeroId;
      kind: 'normal' | 'wall' | 'long' | 'backflip' | 'precision';
      vx: number;
      vy: number;
      vz: number;
    }
  | {
      type: 'landing';
      tick: number;
      playerId: string;
      heroId: PlayableHeroId;
      fallDistance: number;
      rolled: boolean;
      x: number;
      y: number;
      z: number;
    }
  | {
      type: 'chain_rope_interact';
      tick: number;
      playerId: string;
      heroId: PlayableHeroId;
      medium: 'chain' | 'rope' | 'pole' | 'banner';
      action: 'grab' | 'release' | 'transfer';
      anchorId: string | null;
      targetAnchorId?: string | null;
      swingAngle: number;
    }
  | {
      type: 'damage';
      tick: number;
      playerId: string;
      heroId: PlayableHeroId;
      amount: number;
      source: 'fall' | 'enemy' | 'trap' | 'environment';
      remainingHp: number;
    }
  | {
      type: 'death';
      tick: number;
      playerId: string;
      heroId: PlayableHeroId;
      cause: Exclude<DeathCause, null>;
      x: number;
      y: number;
      z: number;
    }
  | {
      type: 'checkpoint_activate';
      tick: number;
      playerId: string;
      heroId: PlayableHeroId;
      checkpointId: string;
      zone: string;
    }
  | {
      type: 'puzzle_interact';
      tick: number;
      playerId: string;
      heroId: PlayableHeroId;
      interactableId: string;
      action: string;
    };

// ---------------------------------------------------------------------------
// Shared World Ownership Boundaries (Authoritative Server Readiness)
// ---------------------------------------------------------------------------

export type AuthorityOwner = 'host_server' | 'owning_client_predicted' | 'derived_visual_only';

export interface SharedWorldOwnershipMap {
  readonly enemies: AuthorityOwner;
  readonly traps: AuthorityOwner;
  readonly puzzles: AuthorityOwner;
  readonly checkpoints: AuthorityOwner;
  readonly progressionGates: AuthorityOwner;
  readonly interactables: AuthorityOwner;
  readonly playerMovement: AuthorityOwner;
  readonly animationState: AuthorityOwner;
}

export const DEFAULT_WORLD_OWNERSHIP_MAP: Readonly<SharedWorldOwnershipMap> = {
  enemies: 'host_server',
  traps: 'host_server',
  puzzles: 'host_server',
  checkpoints: 'host_server',
  progressionGates: 'host_server',
  interactables: 'host_server',
  playerMovement: 'owning_client_predicted',
  animationState: 'derived_visual_only',
};

export interface HazardAuthorityRules {
  readonly activation: AuthorityOwner;
  readonly simulation: AuthorityOwner;
  readonly collisionResolution: AuthorityOwner;
  readonly damageEvents: AuthorityOwner;
  readonly gateState: AuthorityOwner;
  readonly platformState: AuthorityOwner;
}

export const DEFAULT_HAZARD_AUTHORITY_RULES: Readonly<HazardAuthorityRules> = {
  activation: DEFAULT_WORLD_OWNERSHIP_MAP.traps,
  simulation: DEFAULT_WORLD_OWNERSHIP_MAP.traps,
  collisionResolution: DEFAULT_WORLD_OWNERSHIP_MAP.traps,
  damageEvents: DEFAULT_WORLD_OWNERSHIP_MAP.traps,
  gateState: DEFAULT_WORLD_OWNERSHIP_MAP.progressionGates,
  platformState: DEFAULT_WORLD_OWNERSHIP_MAP.traps,
};

export interface SharedEntitySyncState<TState = Record<string, unknown>> {
  entityId: string;
  domain: keyof SharedWorldOwnershipMap;
  version: number;
  owner: AuthorityOwner;
  state: TState;
}

// ---------------------------------------------------------------------------
// Authoritative Movement Snapshot Serialization & Validation
// ---------------------------------------------------------------------------

export interface MovementReplicationSnapshot {
  schemaVersion: 1;
  playerId: string;
  heroId: PlayableHeroId;
  tick: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  yaw: number;
  mode: ParkourMode;
  anchorId: string | null;
  anchorParamT: number;
  progress: number;
  stamina: number;
  maxStamina: number;
  swingAngle: number;
  swingAngularVel: number;
  chimneySide: -1 | 0 | 1;
  bannerParamT: number;
  activeToolId: string | null;
  longJumpReachable: boolean;
  /** Convenience frame aligned with existing ParkourNetworkFrame */
  parkourFrame: ParkourNetworkFrame;
}

export function serializeMovementSnapshot(
  identity: PlayerIdentity,
  tick: number,
  player: { x: number; y: number; z: number; vx: number; vy: number; vz: number; yaw: number },
  parkour: ParkourState,
  parkourFrame: ParkourNetworkFrame
): MovementReplicationSnapshot {
  return {
    schemaVersion: 1,
    playerId: identity.playerId,
    heroId: identity.heroId,
    tick,
    x: player.x,
    y: player.y,
    z: player.z,
    vx: player.vx,
    vy: player.vy,
    vz: player.vz,
    yaw: player.yaw,
    mode: parkour.mode,
    anchorId: parkour.anchorId,
    anchorParamT: parkour.anchorParamT,
    progress: parkour.progress,
    stamina: parkour.stamina,
    maxStamina: parkour.maxStamina,
    swingAngle: parkour.swingAngle,
    swingAngularVel: parkour.swingAngularVel,
    chimneySide: parkour.chimneySide,
    bannerParamT: parkour.bannerParamT,
    activeToolId: parkour.activeToolId,
    longJumpReachable: parkour.longJumpReachable,
    parkourFrame: { ...parkourFrame },
  };
}

export function deserializeMovementSnapshot(raw: unknown): MovementReplicationSnapshot | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  if (obj.schemaVersion !== 1) return null;
  if (typeof obj.playerId !== 'string' || !obj.playerId.trim()) return null;
  if (obj.heroId !== 'laringa' && obj.heroId !== 'mota' && obj.heroId !== 'chawn') return null;
  if (typeof obj.tick !== 'number' || !Number.isFinite(obj.tick) || obj.tick < 0) return null;

  const numFields = ['x', 'y', 'z', 'vx', 'vy', 'vz', 'yaw', 'anchorParamT', 'progress', 'stamina', 'maxStamina', 'swingAngle', 'swingAngularVel', 'bannerParamT'];
  for (const k of numFields) {
    if (typeof obj[k] !== 'number' || !Number.isFinite(obj[k])) return null;
  }
  if (typeof obj.mode !== 'string') return null;
  if (obj.anchorId !== null && typeof obj.anchorId !== 'string') return null;
  if (obj.activeToolId !== null && typeof obj.activeToolId !== 'string') return null;
  if (obj.chimneySide !== -1 && obj.chimneySide !== 0 && obj.chimneySide !== 1) return null;
  if (!obj.parkourFrame || typeof obj.parkourFrame !== 'object') return null;

  return {
    schemaVersion: 1,
    playerId: obj.playerId,
    heroId: obj.heroId,
    tick: Math.floor(obj.tick),
    x: obj.x as number,
    y: obj.y as number,
    z: obj.z as number,
    vx: obj.vx as number,
    vy: obj.vy as number,
    vz: obj.vz as number,
    yaw: obj.yaw as number,
    mode: obj.mode as ParkourMode,
    anchorId: obj.anchorId,
    anchorParamT: obj.anchorParamT as number,
    progress: obj.progress as number,
    stamina: obj.stamina as number,
    maxStamina: obj.maxStamina as number,
    swingAngle: obj.swingAngle as number,
    swingAngularVel: obj.swingAngularVel as number,
    chimneySide: obj.chimneySide,
    bannerParamT: obj.bannerParamT as number,
    activeToolId: obj.activeToolId,
    longJumpReachable: Boolean(obj.longJumpReachable),
    parkourFrame: { ...(obj.parkourFrame as ParkourNetworkFrame) },
  };
}

export interface MovementValidationResult {
  accepted: boolean;
  reasons: string[];
}

export interface AuthorityValidator {
  validateMovement(
    prev: MovementReplicationSnapshot,
    next: MovementReplicationSnapshot,
    dt: number,
    maxAllowedSpeed?: number
  ): MovementValidationResult;
}

/**
 * Pure server-ready movement sanity validator.
 * Never inspects or trusts visual animation poses — only authoritative kinematic state.
 */
export function validateMovementTransition(
  prev: MovementReplicationSnapshot,
  next: MovementReplicationSnapshot,
  dt: number,
  maxAllowedSpeed = 24.0
): MovementValidationResult {
  const reasons: string[] = [];
  if (prev.playerId !== next.playerId) reasons.push('player_id_mismatch');
  if (prev.heroId !== next.heroId) reasons.push('hero_id_mismatch');
  if (next.tick <= prev.tick) reasons.push('non_monotonic_tick');
  if (dt <= 0 || !Number.isFinite(dt)) reasons.push('invalid_dt');

  const coords = [next.x, next.y, next.z, next.vx, next.vy, next.vz, next.yaw, next.stamina];
  if (coords.some((v) => !Number.isFinite(v))) reasons.push('non_finite_state');
  if (next.stamina < -0.01 || next.stamina > next.maxStamina + 0.01) reasons.push('stamina_out_of_bounds');

  if (dt > 0 && Number.isFinite(dt)) {
    const dist = Math.hypot(next.x - prev.x, next.y - prev.y, next.z - prev.z);
    const maxDist = maxAllowedSpeed * Math.min(0.25, dt) + 0.75;
    if (dist > maxDist) reasons.push(`teleport_detected:${dist.toFixed(2)}>${maxDist.toFixed(2)}`);
  }

  return {
    accepted: reasons.length === 0,
    reasons,
  };
}

export const DEFAULT_AUTHORITY_VALIDATOR: AuthorityValidator = {
  validateMovement: validateMovementTransition,
};

// ---------------------------------------------------------------------------
// SF-3 Advanced Combat Authority, Time-Scale & Event Serialization
// ---------------------------------------------------------------------------

export interface CombatAuthorityRules {
  readonly blockParryResolution: AuthorityOwner;
  readonly cleaveHitResolution: AuthorityOwner;
  readonly finisherEligibility: AuthorityOwner;
  readonly finisherExecution: AuthorityOwner;
  readonly combatTimeScale: AuthorityOwner;
  readonly enemyGuardState: AuthorityOwner;
}

export const DEFAULT_COMBAT_AUTHORITY_RULES: Readonly<CombatAuthorityRules> = {
  blockParryResolution: 'host_server',
  cleaveHitResolution: 'host_server',
  finisherEligibility: 'host_server',
  finisherExecution: 'host_server',
  combatTimeScale: 'host_server',
  enemyGuardState: 'host_server',
};

export interface CombatTimeScaleSnapshot {
  schemaVersion: 1;
  tick: number;
  scale: number;
  remainingSec: number;
  source: 'none' | 'parry' | 'finisher' | 'ability' | 'authority';
  version: number;
  owner: AuthorityOwner;
}

export interface CombatReplicationSnapshot {
  schemaVersion: 1;
  playerId: string;
  heroId: PlayableHeroId;
  tick: number;
  hp: number;
  maxHp: number;
  shield: number;
  energy: number;
  ultimate: number;
  activeKind: string;
  blockActive: boolean;
  parryWindowActive: boolean;
  counterReady: boolean;
  finisherTargetEnemyId: string | null;
  timeScale: CombatTimeScaleSnapshot;
}

export type CoopCombatEvent =
  | {
      type: 'block_parry';
      tick: number;
      playerId: string;
      heroId: PlayableHeroId;
      outcome: 'block_start' | 'block_hit' | 'parry_success' | 'parry_fail' | 'counter_ready';
      enemyId?: string;
    }
  | {
      type: 'cleave';
      tick: number;
      playerId: string;
      heroId: PlayableHeroId;
      cleaveId: string;
      isCounter: boolean;
      hitCount: number;
    }
  | {
      type: 'finisher';
      tick: number;
      playerId: string;
      heroId: PlayableHeroId;
      action: 'start' | 'execute' | 'rejected';
      enemyId?: string;
      reason?: string;
    }
  | {
      type: 'time_dilation';
      tick: number;
      scale: number;
      remainingSec: number;
      source: CombatTimeScaleSnapshot['source'];
      version: number;
      owner: AuthorityOwner;
    };

export function serializeCombatReplicationSnapshot(
  identity: PlayerIdentity,
  tick: number,
  combat: {
    hp: number;
    maxHp: number;
    shield: number;
    energy: number;
    ultimate: number;
    activeKind: string;
    blockActive: boolean;
    parryWindowTimer: number;
    counterWindowTimer: number;
    finisherTargetEnemyId: string | null;
    timeScale: {
      scale: number;
      remainingSec: number;
      source: CombatTimeScaleSnapshot['source'];
      version: number;
      owner: AuthorityOwner;
    };
  }
): CombatReplicationSnapshot {
  return {
    schemaVersion: 1,
    playerId: identity.playerId,
    heroId: identity.heroId,
    tick,
    hp: combat.hp,
    maxHp: combat.maxHp,
    shield: combat.shield,
    energy: combat.energy,
    ultimate: combat.ultimate,
    activeKind: combat.activeKind,
    blockActive: combat.blockActive,
    parryWindowActive: combat.blockActive && combat.parryWindowTimer > 0,
    counterReady: combat.counterWindowTimer > 0,
    finisherTargetEnemyId: combat.finisherTargetEnemyId,
    timeScale: {
      schemaVersion: 1,
      tick,
      scale: combat.timeScale.scale,
      remainingSec: combat.timeScale.remainingSec,
      source: combat.timeScale.source,
      version: combat.timeScale.version,
      owner: combat.timeScale.owner,
    },
  };
}

export function deserializeCombatReplicationSnapshot(raw: unknown): CombatReplicationSnapshot | null {
  if (!raw || typeof raw !== 'object') return null;
  const o = raw as Record<string, unknown>;
  if (o.schemaVersion !== 1) return null;
  if (typeof o.playerId !== 'string' || !o.playerId.trim()) return null;
  if (o.heroId !== 'laringa' && o.heroId !== 'mota' && o.heroId !== 'chawn') return null;
  if (typeof o.tick !== 'number' || !Number.isFinite(o.tick) || o.tick < 0) return null;
  for (const k of ['hp', 'maxHp', 'shield', 'energy', 'ultimate']) {
    if (typeof o[k] !== 'number' || !Number.isFinite(o[k])) return null;
  }
  if (typeof o.activeKind !== 'string') return null;
  if (typeof o.blockActive !== 'boolean' || typeof o.parryWindowActive !== 'boolean' || typeof o.counterReady !== 'boolean') {
    return null;
  }
  if (o.finisherTargetEnemyId !== null && typeof o.finisherTargetEnemyId !== 'string') return null;

  const ts = o.timeScale as Record<string, unknown> | undefined;
  if (!ts || typeof ts !== 'object' || ts.schemaVersion !== 1) return null;
  if (typeof ts.scale !== 'number' || !Number.isFinite(ts.scale) || ts.scale < 0.2 || ts.scale > 1.0) return null;
  if (typeof ts.remainingSec !== 'number' || !Number.isFinite(ts.remainingSec) || ts.remainingSec < 0) return null;
  if (typeof ts.version !== 'number' || !Number.isFinite(ts.version) || ts.version < 0) return null;
  if (ts.owner !== 'host_server') return null;

  return {
    schemaVersion: 1,
    playerId: o.playerId,
    heroId: o.heroId,
    tick: Math.floor(o.tick),
    hp: o.hp as number,
    maxHp: o.maxHp as number,
    shield: o.shield as number,
    energy: o.energy as number,
    ultimate: o.ultimate as number,
    activeKind: o.activeKind,
    blockActive: o.blockActive,
    parryWindowActive: o.parryWindowActive,
    counterReady: o.counterReady,
    finisherTargetEnemyId: o.finisherTargetEnemyId,
    timeScale: {
      schemaVersion: 1,
      tick: Math.floor(o.tick),
      scale: ts.scale,
      remainingSec: ts.remainingSec,
      source: (ts.source as CombatTimeScaleSnapshot['source']) ?? 'none',
      version: Math.floor(ts.version),
      owner: 'host_server',
    },
  };
}

export function validateCombatTimeScaleTransition(
  prev: CombatTimeScaleSnapshot,
  next: CombatTimeScaleSnapshot
): MovementValidationResult {
  const reasons: string[] = [];
  if (next.owner !== 'host_server') reasons.push('unauthorized_time_scale_owner');
  if (next.version < prev.version) reasons.push('stale_time_scale_version');
  if (!Number.isFinite(next.scale) || next.scale < 0.2 || next.scale > 1.0) {
    reasons.push('time_scale_out_of_bounds');
  }
  if (!Number.isFinite(next.remainingSec) || next.remainingSec < 0 || next.remainingSec > 0.85) {
    reasons.push('time_scale_duration_out_of_bounds');
  }
  return { accepted: reasons.length === 0, reasons };
}
