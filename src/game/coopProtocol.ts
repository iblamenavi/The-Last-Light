import type { PlayableHeroId } from './characters/heroController.ts';
import type { LocomotionState } from './types.ts';
import type { ParkourMode } from './parkourTypes.ts';
import type { CombatAbilitySlot } from './combatConfig.ts';

/**
 * Shared client/server protocol for THE ABYSSAL SOUL 3-human-player co-op.
 * Pure TypeScript with zero Node or browser-only dependencies.
 */

export const COOP_WS_PATH = '/ws/coop' as const;
export const COOP_INVITE_CODE_LENGTH = 6 as const;
/** Unambiguous uppercase alphabet (omits 0/O/1/I to make mobile typing easy). */
export const COOP_INVITE_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789' as const;
export const COOP_MAX_PLAYERS = 3 as const;
export const COOP_MAX_MESSAGE_BYTES = 32768 as const;
export const COOP_STATE_SEND_RATE_HZ = 20 as const;
export const COOP_STATE_BROADCAST_INTERVAL_MS = 50 as const;
export const COOP_RECONNECT_GRACE_MS = 30000 as const;
export const COOP_HEARTBEAT_INTERVAL_MS = 10000 as const;
export const COOP_MAX_DISPLAY_NAME_LEN = 20 as const;
export const COOP_MAX_ALLOWED_SPEED = 26.0 as const;
export const COOP_MAX_SINGLE_HIT_DAMAGE = 500 as const;
export const COOP_MAX_ENEMY_SYNC_BATCH = 40 as const;
export const COOP_MAX_UNLOCKED_CHECKPOINTS = 100 as const;
export const COOP_MAX_PUZZLES_PER_ROOM = 120 as const;
export const COOP_MAX_ENEMIES_PER_ROOM = 120 as const;

export type CoopConnectionStatus = 'connected' | 'reconnecting' | 'disconnected';
export type CoopRoomPhase = 'lobby' | 'playing' | 'closed';

export interface CoopPublicPlayer {
  playerId: string;
  authUid?: string;
  slotIndex: 0 | 1 | 2;
  displayName: string;
  heroId: PlayableHeroId | null;
  ready: boolean;
  isHost: boolean;
  connectionStatus: CoopConnectionStatus;
  lastSeenAt: number;
}

export interface CoopRoomSnapshot {
  roomCode: string;
  phase: CoopRoomPhase;
  hostPlayerId: string;
  players: CoopPublicPlayer[];
  maxPlayers: 3;
  canStart: boolean;
  startBlockedReason: string | null;
  createdAt: number;
  serverTime: number;
}

export interface CoopPlayerMotionState {
  playerId: string;
  heroId: PlayableHeroId;
  tick: number;
  timestamp: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  yaw: number;
  grounded: boolean;
  moveSpeed: number;
  locomotion: LocomotionState;
  parkourMode: ParkourMode;
  parkourProgress: number;
  anchorId: string | null;
  bodyPitch: number;
  bodyRoll: number;
  bodyOffsetY: number;
  shimmyDir: number;
  climbMoveY: number;
  swingAngle: number;
  stamina: number;
  maxStamina: number;
  hp: number;
  maxHp: number;
  shield: number;
  energy: number;
  ultimate: number;
  activeKind: string;
  blockActive: boolean;
  parryWindowActive: boolean;
  counterReady: boolean;
  ultimateFormActive: boolean;
  isCharging: boolean;
  chargeLevel: number;
  abilitySlot: CombatAbilitySlot | null;
}

export type CoopActionKind =
  | 'jump'
  | 'land'
  | 'attack_light'
  | 'attack_heavy'
  | 'cleave'
  | 'finisher'
  | 'dodge'
  | 'block_start'
  | 'block_end'
  | 'ability'
  | 'parkour_attach'
  | 'parkour_release';

export interface CoopPlayerActionPayload {
  action: CoopActionKind;
  tick: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
  abilitySlot?: CombatAbilitySlot | null;
  parkourMode?: ParkourMode;
  anchorId?: string | null;
  chargeLevel?: number;
}

export interface CoopRemoteActionEvent extends CoopPlayerActionPayload {
  playerId: string;
  heroId: PlayableHeroId;
  serverTime: number;
}

export type CoopEnemyLifecycleState =
  | 'idle'
  | 'chase'
  | 'windup'
  | 'attack'
  | 'stagger'
  | 'bound'
  | 'dead';

export interface CoopEnemyState {
  enemyId: string;
  hp: number;
  maxHp: number;
  state: CoopEnemyLifecycleState;
  x: number;
  y: number;
  z: number;
  yaw: number;
  isBoss: boolean;
  bossPhase: number;
  defeatedBy: string | null;
  version: number;
}

export interface CoopEnemyDamageInput {
  enemyId: string;
  amount: number;
  maxHp: number;
  x: number;
  y: number;
  z: number;
  isBoss?: boolean;
  bossPhase?: number;
}

export interface CoopEnemySyncInput {
  enemyId: string;
  x: number;
  y: number;
  z: number;
  yaw: number;
  state: CoopEnemyLifecycleState;
  maxHp: number;
  isBoss?: boolean;
  bossPhase?: number;
}

export interface CoopPuzzleState {
  puzzleId: string;
  solved: boolean;
  progress: number;
  action: string;
  updatedBy: string;
  version: number;
}

export interface CoopPuzzleInteractInput {
  puzzleId: string;
  action: string;
  progress: number;
  solved: boolean;
}

export interface CoopCheckpointState {
  activeCheckpointId: string | null;
  unlockedCheckpointIds: string[];
  updatedBy: string | null;
  version: number;
}

export interface CoopWorldSnapshot {
  enemies: CoopEnemyState[];
  puzzles: CoopPuzzleState[];
  checkpoint: CoopCheckpointState;
}

export type ClientToServerMessage =
  | { type: 'authenticate'; idToken: string }
  | { type: 'create_room'; displayName: string; heroId?: PlayableHeroId }
  | { type: 'join_room'; roomCode: string; displayName: string; heroId?: PlayableHeroId }
  | { type: 'reconnect_room'; roomCode: string; playerId: string; reconnectToken: string }
  | { type: 'leave_room' }
  | { type: 'close_room' }
  | { type: 'select_hero'; heroId: PlayableHeroId }
  | { type: 'set_ready'; ready: boolean }
  | { type: 'start_game' }
  | { type: 'player_state'; state: Omit<CoopPlayerMotionState, 'playerId' | 'heroId' | 'timestamp'> }
  | { type: 'player_action'; payload: CoopPlayerActionPayload }
  | { type: 'enemy_damage'; payload: CoopEnemyDamageInput }
  | { type: 'enemy_sync_batch'; enemies: CoopEnemySyncInput[] }
  | { type: 'puzzle_interact'; payload: CoopPuzzleInteractInput }
  | { type: 'checkpoint_activate'; checkpointId: string }
  | { type: 'encounter_reset' }
  | { type: 'ping'; clientTime: number };

export type ServerToClientMessage =
  | { type: 'connected'; serverTime: number; protocolVersion: 1; authRequired?: boolean }
  | {
      type: 'authenticated';
      uid: string;
      displayName: string | null;
      emailVerified: boolean;
      serverTime: number;
    }
  | {
      type: 'room_joined';
      playerId: string;
      reconnectToken: string;
      room: CoopRoomSnapshot;
    }
  | { type: 'room_state'; room: CoopRoomSnapshot }
  | { type: 'room_left'; roomCode: string }
  | { type: 'room_closed'; roomCode: string; reason: string }
  | { type: 'game_started'; room: CoopRoomSnapshot; serverTime: number }
  | { type: 'remote_state_batch'; states: CoopPlayerMotionState[]; serverTime: number }
  | { type: 'remote_action'; event: CoopRemoteActionEvent }
  | { type: 'world_snapshot'; snapshot: CoopWorldSnapshot; serverTime: number }
  | {
      type: 'world_enemy_update';
      enemy: CoopEnemyState;
      damagedBy?: string;
      damageApplied?: number;
      defeated?: boolean;
      serverTime: number;
    }
  | { type: 'world_enemy_sync_batch'; enemies: CoopEnemyState[]; serverTime: number }
  | { type: 'world_puzzle_update'; puzzle: CoopPuzzleState; serverTime: number }
  | { type: 'world_checkpoint_update'; checkpoint: CoopCheckpointState; serverTime: number }
  | { type: 'world_encounter_reset'; serverTime: number }
  | {
      type: 'player_presence';
      roomCode: string;
      playerId: string;
      heroId: PlayableHeroId | null;
      connectionStatus: CoopConnectionStatus;
      serverTime: number;
    }
  | { type: 'action_rejected'; action: string; code: string; message: string }
  | { type: 'error'; code: string; message: string }
  | { type: 'pong'; clientTime: number; serverTime: number };

const HERO_IDS = new Set<string>(['laringa', 'mota', 'chawn']);
const LOCOMOTION_STATES = new Set<string>(['idle', 'walk', 'run', 'jump', 'fall', 'land']);
const ABILITY_SLOTS = new Set<string>(['dodge', 'skill1', 'skill2', 'special', 'ultimate']);
const ENEMY_STATES = new Set<string>(['idle', 'chase', 'windup', 'attack', 'stagger', 'bound', 'dead']);
const SAFE_ID_RE = /^[A-Za-z0-9_.:-]{1,64}$/;
const ACTION_KINDS = new Set<string>([
  'jump',
  'land',
  'attack_light',
  'attack_heavy',
  'cleave',
  'finisher',
  'dodge',
  'block_start',
  'block_end',
  'ability',
  'parkour_attach',
  'parkour_release',
]);
const PARKOUR_MODES = new Set<string>([
  'none',
  'crouch',
  'slide',
  'roll',
  'vault',
  'ledge_grab',
  'ledge_hang',
  'ledge_shimmy',
  'ledge_climb',
  'cliff_climb',
  'backflip',
  'wall_run_left',
  'wall_run_right',
  'wall_run_up',
  'wall_slide',
  'wall_jump',
  'pillar_grab',
  'pillar_perch',
  'beam_balance',
  'beam_hang',
  'pole_swing',
  'rope_swing',
  'window_traverse',
  'handhold_climb',
  'corner_wrap',
  'chimney_climb',
  'banner_hang',
  'chain_swing',
  'tool_climb',
  'long_jump',
]);

export function normalizeInviteCode(raw: string): string {
  return raw.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, COOP_INVITE_CODE_LENGTH);
}

export function isValidInviteCode(raw: unknown): raw is string {
  if (typeof raw !== 'string') return false;
  if (raw.length !== COOP_INVITE_CODE_LENGTH) return false;
  for (let i = 0; i < raw.length; i++) {
    if (!COOP_INVITE_CODE_ALPHABET.includes(raw[i])) return false;
  }
  return true;
}

export function isPlayableHeroId(val: unknown): val is PlayableHeroId {
  return typeof val === 'string' && HERO_IDS.has(val);
}

export function sanitizeDisplayName(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const cleaned = raw.replace(/[\u0000-\u001F\u007F<>]/g, '').trim();
  return cleaned.slice(0, COOP_MAX_DISPLAY_NAME_LEN);
}

function isFiniteNum(v: unknown): v is number {
  return typeof v === 'number' && Number.isFinite(v);
}

function clampFinite(v: number, min: number, max: number): number {
  if (!Number.isFinite(v)) return min;
  return v < min ? min : v > max ? max : v;
}

export function validateMotionStateInput(
  raw: unknown
): Omit<CoopPlayerMotionState, 'playerId' | 'heroId' | 'timestamp'> | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const o = raw as Record<string, unknown>;

  if (!isFiniteNum(o.tick) || o.tick < 0 || o.tick > 1e9) return null;
  const coords = [o.x, o.y, o.z, o.vx, o.vy, o.vz, o.yaw, o.moveSpeed];
  if (coords.some((v) => !isFiniteNum(v))) return null;

  // Guard extreme absurd world coordinates outside Aurelion bounds
  const x = o.x as number;
  const y = o.y as number;
  const z = o.z as number;
  if (Math.abs(x) > 10000 || Math.abs(y) > 2000 || Math.abs(z) > 10000) return null;

  const vx = o.vx as number;
  const vy = o.vy as number;
  const vz = o.vz as number;
  if (Math.hypot(vx, vy, vz) > 90) return null;

  if (typeof o.grounded !== 'boolean') return null;
  if (typeof o.locomotion !== 'string' || !LOCOMOTION_STATES.has(o.locomotion)) return null;
  if (typeof o.parkourMode !== 'string' || !PARKOUR_MODES.has(o.parkourMode)) return null;

  const numericOpt = [
    o.parkourProgress,
    o.bodyPitch,
    o.bodyRoll,
    o.bodyOffsetY,
    o.shimmyDir,
    o.climbMoveY,
    o.swingAngle,
    o.stamina,
    o.maxStamina,
    o.hp,
    o.maxHp,
    o.shield,
    o.energy,
    o.ultimate,
    o.chargeLevel,
  ];
  if (numericOpt.some((v) => !isFiniteNum(v))) return null;

  const maxStamina = clampFinite(o.maxStamina as number, 1, 500);
  const stamina = clampFinite(o.stamina as number, 0, maxStamina);
  const maxHp = clampFinite(o.maxHp as number, 1, 5000);
  const hp = clampFinite(o.hp as number, 0, maxHp);

  if (o.anchorId !== null && (typeof o.anchorId !== 'string' || o.anchorId.length > 96)) {
    return null;
  }
  if (typeof o.activeKind !== 'string' || o.activeKind.length > 32) return null;
  if (
    typeof o.blockActive !== 'boolean' ||
    typeof o.parryWindowActive !== 'boolean' ||
    typeof o.counterReady !== 'boolean' ||
    typeof o.ultimateFormActive !== 'boolean' ||
    typeof o.isCharging !== 'boolean'
  ) {
    return null;
  }
  if (o.abilitySlot !== null && (typeof o.abilitySlot !== 'string' || !ABILITY_SLOTS.has(o.abilitySlot))) {
    return null;
  }

  return {
    tick: Math.floor(o.tick),
    x,
    y,
    z,
    vx,
    vy,
    vz,
    yaw: o.yaw as number,
    grounded: o.grounded,
    moveSpeed: clampFinite(o.moveSpeed as number, 0, 45),
    locomotion: o.locomotion as LocomotionState,
    parkourMode: o.parkourMode as ParkourMode,
    parkourProgress: clampFinite(o.parkourProgress as number, 0, 1.5),
    anchorId: o.anchorId as string | null,
    bodyPitch: clampFinite(o.bodyPitch as number, -Math.PI * 4, Math.PI * 4),
    bodyRoll: clampFinite(o.bodyRoll as number, -Math.PI * 4, Math.PI * 4),
    bodyOffsetY: clampFinite(o.bodyOffsetY as number, -5, 5),
    shimmyDir: clampFinite(o.shimmyDir as number, -1, 1),
    climbMoveY: clampFinite(o.climbMoveY as number, -1, 1),
    swingAngle: clampFinite(o.swingAngle as number, -Math.PI, Math.PI),
    stamina,
    maxStamina,
    hp,
    maxHp,
    shield: clampFinite(o.shield as number, 0, 5000),
    energy: clampFinite(o.energy as number, 0, 500),
    ultimate: clampFinite(o.ultimate as number, 0, 500),
    activeKind: o.activeKind,
    blockActive: o.blockActive,
    parryWindowActive: o.parryWindowActive,
    counterReady: o.counterReady,
    ultimateFormActive: o.ultimateFormActive,
    isCharging: o.isCharging,
    chargeLevel: Math.floor(clampFinite(o.chargeLevel as number, 0, 5)),
    abilitySlot: o.abilitySlot as CombatAbilitySlot | null,
  };
}

export function validateActionPayload(raw: unknown): CoopPlayerActionPayload | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const o = raw as Record<string, unknown>;
  if (typeof o.action !== 'string' || !ACTION_KINDS.has(o.action)) return null;
  if (!isFiniteNum(o.tick) || o.tick < 0 || o.tick > 1e9) return null;
  if (!isFiniteNum(o.x) || !isFiniteNum(o.y) || !isFiniteNum(o.z) || !isFiniteNum(o.yaw)) return null;
  if (Math.abs(o.x) > 10000 || Math.abs(o.y) > 2000 || Math.abs(o.z) > 10000) return null;

  let abilitySlot: CombatAbilitySlot | null | undefined;
  if (o.abilitySlot !== undefined) {
    if (o.abilitySlot === null) {
      abilitySlot = null;
    } else if (typeof o.abilitySlot === 'string' && ABILITY_SLOTS.has(o.abilitySlot)) {
      abilitySlot = o.abilitySlot as CombatAbilitySlot;
    } else {
      return null;
    }
  }

  let parkourMode: ParkourMode | undefined;
  if (o.parkourMode !== undefined) {
    if (typeof o.parkourMode === 'string' && PARKOUR_MODES.has(o.parkourMode)) {
      parkourMode = o.parkourMode as ParkourMode;
    } else {
      return null;
    }
  }

  let anchorId: string | null | undefined;
  if (o.anchorId !== undefined) {
    if (o.anchorId === null) anchorId = null;
    else if (typeof o.anchorId === 'string' && o.anchorId.length <= 96) anchorId = o.anchorId;
    else return null;
  }

  const chargeLevel =
    o.chargeLevel !== undefined && isFiniteNum(o.chargeLevel)
      ? Math.floor(clampFinite(o.chargeLevel, 0, 5))
      : undefined;

  return {
    action: o.action as CoopActionKind,
    tick: Math.floor(o.tick),
    x: o.x,
    y: o.y,
    z: o.z,
    yaw: o.yaw,
    abilitySlot,
    parkourMode,
    anchorId,
    chargeLevel,
  };
}

export function parseClientMessage(rawText: string): ClientToServerMessage | null {
  if (typeof rawText !== 'string' || rawText.length === 0 || rawText.length > COOP_MAX_MESSAGE_BYTES) {
    return null;
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    return null;
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
  const o = parsed as Record<string, unknown>;
  if (typeof o.type !== 'string') return null;

  switch (o.type) {
    case 'authenticate': {
      if (typeof o.idToken !== 'string') return null;
      const idToken = o.idToken.trim();
      if (idToken.length < 10 || idToken.length > 4096) return null;
      return { type: 'authenticate', idToken };
    }
    case 'create_room': {
      const displayName = sanitizeDisplayName(o.displayName);
      if (!displayName) return null;
      if (o.heroId !== undefined && !isPlayableHeroId(o.heroId)) return null;
      return {
        type: 'create_room',
        displayName,
        heroId: o.heroId as PlayableHeroId | undefined,
      };
    }
    case 'join_room': {
      const displayName = sanitizeDisplayName(o.displayName);
      if (!displayName || typeof o.roomCode !== 'string') return null;
      if (o.heroId !== undefined && !isPlayableHeroId(o.heroId)) return null;
      return {
        type: 'join_room',
        roomCode: normalizeInviteCode(o.roomCode),
        displayName,
        heroId: o.heroId as PlayableHeroId | undefined,
      };
    }
    case 'reconnect_room': {
      if (typeof o.roomCode !== 'string' || typeof o.playerId !== 'string' || typeof o.reconnectToken !== 'string') {
        return null;
      }
      if (!o.playerId.trim() || o.playerId.length > 64) return null;
      if (!o.reconnectToken.trim() || o.reconnectToken.length > 128) return null;
      return {
        type: 'reconnect_room',
        roomCode: normalizeInviteCode(o.roomCode),
        playerId: o.playerId.trim(),
        reconnectToken: o.reconnectToken.trim(),
      };
    }
    case 'leave_room':
      return { type: 'leave_room' };
    case 'close_room':
      return { type: 'close_room' };
    case 'select_hero':
      if (!isPlayableHeroId(o.heroId)) return null;
      return { type: 'select_hero', heroId: o.heroId };
    case 'set_ready':
      if (typeof o.ready !== 'boolean') return null;
      return { type: 'set_ready', ready: o.ready };
    case 'start_game':
      return { type: 'start_game' };
    case 'player_state': {
      const state = validateMotionStateInput(o.state);
      if (!state) return null;
      return { type: 'player_state', state };
    }
    case 'player_action': {
      const payload = validateActionPayload(o.payload);
      if (!payload) return null;
      return { type: 'player_action', payload };
    }
    case 'enemy_damage': {
      const raw = o.payload;
      if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
      const p = raw as Record<string, unknown>;
      if (typeof p.enemyId !== 'string' || !SAFE_ID_RE.test(p.enemyId)) return null;
      if (!isFiniteNum(p.amount) || p.amount <= 0 || p.amount > COOP_MAX_SINGLE_HIT_DAMAGE) return null;
      if (!isFiniteNum(p.maxHp) || p.maxHp <= 0 || p.maxHp > 20000) return null;
      if (!isFiniteNum(p.x) || !isFiniteNum(p.y) || !isFiniteNum(p.z)) return null;
      if (Math.abs(p.x) > 10000 || Math.abs(p.y) > 2000 || Math.abs(p.z) > 10000) return null;
      const isBoss = typeof p.isBoss === 'boolean' ? p.isBoss : false;
      const bossPhase =
        isFiniteNum(p.bossPhase) ? Math.floor(clampFinite(p.bossPhase, 0, 10)) : 0;
      return {
        type: 'enemy_damage',
        payload: {
          enemyId: p.enemyId,
          amount: p.amount,
          maxHp: p.maxHp,
          x: p.x,
          y: p.y,
          z: p.z,
          isBoss,
          bossPhase,
        },
      };
    }
    case 'enemy_sync_batch': {
      if (!Array.isArray(o.enemies) || o.enemies.length > COOP_MAX_ENEMY_SYNC_BATCH) return null;
      const enemies: CoopEnemySyncInput[] = [];
      for (const item of o.enemies) {
        if (!item || typeof item !== 'object' || Array.isArray(item)) return null;
        const e = item as Record<string, unknown>;
        if (typeof e.enemyId !== 'string' || !SAFE_ID_RE.test(e.enemyId)) return null;
        if (!isFiniteNum(e.x) || !isFiniteNum(e.y) || !isFiniteNum(e.z) || !isFiniteNum(e.yaw)) return null;
        if (Math.abs(e.x) > 10000 || Math.abs(e.y) > 2000 || Math.abs(e.z) > 10000) return null;
        if (typeof e.state !== 'string' || !ENEMY_STATES.has(e.state)) return null;
        if (!isFiniteNum(e.maxHp) || e.maxHp <= 0 || e.maxHp > 20000) return null;
        enemies.push({
          enemyId: e.enemyId,
          x: e.x,
          y: e.y,
          z: e.z,
          yaw: e.yaw,
          state: e.state as CoopEnemyLifecycleState,
          maxHp: e.maxHp,
          isBoss: typeof e.isBoss === 'boolean' ? e.isBoss : false,
          bossPhase: isFiniteNum(e.bossPhase) ? Math.floor(clampFinite(e.bossPhase, 0, 10)) : 0,
        });
      }
      return { type: 'enemy_sync_batch', enemies };
    }
    case 'puzzle_interact': {
      const raw = o.payload;
      if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
      const p = raw as Record<string, unknown>;
      if (typeof p.puzzleId !== 'string' || !SAFE_ID_RE.test(p.puzzleId)) return null;
      if (typeof p.action !== 'string' || p.action.length === 0 || p.action.length > 48) return null;
      if (!isFiniteNum(p.progress)) return null;
      if (typeof p.solved !== 'boolean') return null;
      return {
        type: 'puzzle_interact',
        payload: {
          puzzleId: p.puzzleId,
          action: p.action.replace(/[\u0000-\u001F\u007F<>]/g, '').trim(),
          progress: clampFinite(p.progress, 0, 1),
          solved: p.solved,
        },
      };
    }
    case 'checkpoint_activate':
      if (typeof o.checkpointId !== 'string' || !SAFE_ID_RE.test(o.checkpointId)) return null;
      return { type: 'checkpoint_activate', checkpointId: o.checkpointId };
    case 'encounter_reset':
      return { type: 'encounter_reset' };
    case 'ping':
      if (!isFiniteNum(o.clientTime)) return null;
      return { type: 'ping', clientTime: o.clientTime };
    default:
      return null;
  }
}
