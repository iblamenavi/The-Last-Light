/**
 * Serializable Parkour State, Anchor Contracts & Life-Cycle Types
 *
 * Pure TypeScript with zero Three.js/DOM imports so parkour data can be:
 *   1. Unit-tested deterministically with node:test
 *   2. Replicated cleanly over the network for future 3-human-player co-op sync
 *      (Note: multiplayer networking is NOT implemented in this phase.)
 */

export type ParkourMode =
  | 'none'
  | 'slide'
  | 'crouch'
  | 'roll'
  | 'vault'
  | 'ledge_grab'
  | 'ledge_hang'
  | 'ledge_shimmy'
  | 'ledge_climb'
  | 'wall_run_left'
  | 'wall_run_right'
  | 'wall_run_up'
  | 'wall_slide'
  | 'wall_jump'
  | 'cliff_climb'
  | 'pole_swing'
  | 'rope_swing'
  | 'beam_balance'
  | 'beam_hang'
  | 'window_traverse'
  | 'backflip'
  | 'pillar_grab'
  | 'pillar_perch'
  | 'handhold_climb'
  | 'corner_wrap'
  | 'chimney_climb'
  | 'banner_hang'
  | 'chain_swing'
  | 'tool_climb'
  | 'long_jump';

export type ParkourAnchorKind =
  | 'wall_run'
  | 'ledge'
  | 'pillar'
  | 'beam'
  | 'pole'
  | 'rope'
  | 'window'
  | 'vaultable'
  | 'cliff_climb'
  | 'handhold'
  | 'crack'
  | 'chimney'
  | 'banner'
  | 'chain'
  | 'tool_surface';

export type ParkourCornerKind = 'none' | 'outer_horizontal' | 'inner_horizontal' | 'vertical';

export type ParkourSurfaceMaterial =
  | 'stone'
  | 'wood'
  | 'rock'
  | 'iron'
  | 'rope'
  | 'plaster'
  | 'cloth'
  | 'chain';

/**
 * Pure data geometry describing an interactive parkour element anchored in world space.
 * Supports oriented segment anchors (wall_run, ledge, beam, rope, vaultable, cliff_climb,
 * handhold, crack, chimney, banner, chain, tool_surface) as well as radial/point anchors
 * (pillar, pole) and portal openings (window).
 */
export interface ParkourAnchor {
  id: string;
  kind: ParkourAnchorKind;
  zone: string;
  label: string;
  surface: ParkourSurfaceMaterial;
  /** Primary segment/volume start or anchor center X */
  x1: number;
  y1: number;
  z1: number;
  /** Primary segment end X (equals x1 for radial pillar/pole anchors) */
  x2: number;
  y2: number;
  z2: number;
  /** Outward surface normal (XZ unit vector for walls/ledges/cliffs/windows) */
  normalX: number;
  normalY: number;
  normalZ: number;
  /** Relevant thickness / radius / opening width in meters */
  radiusOrWidth: number;
  /** Relevant vertical span height in meters (climb band, wall height, window height) */
  height: number;
  /** Optional minimum approach speed (m/s) for auto-engage actions in Phase 2.2+ */
  minSpeed?: number;
  /** Optional bidirectional traversal flag (windows, vaults, beams, ledges) */
  bidirectional?: boolean;
  /** Optional linked anchor id hints for authored chains, handholds, corners, or tool surfaces */
  linkedAnchorIds?: string[];
  /** Explicit flag for banners: decorative banners MUST remain non-grabbable unless true */
  traversalEnabled?: boolean;
  /** Tool compatibility requirement (only for tool_surface; ordinary handholds ignore this) */
  requiresTool?: boolean;
  /** Tool id required when requiresTool is true (e.g. 'climbing_pick') */
  requiredToolId?: string;
  /** Opposing wall normal & shaft width for chimney shafts */
  opposingNormalX?: number;
  opposingNormalY?: number;
  opposingNormalZ?: number;
  shaftWidth?: number;
  /** Optional segment count for physical chain rendering synchronization */
  chainSegments?: number;
  /** Optional crack/handhold orientation ('horizontal' | 'vertical' | 'omni') */
  climbOrientation?: 'horizontal' | 'vertical' | 'omni';
  /** Optional linked anchor id hints for future chained transitions */
  notes?: string;
}

/**
 * Fully JSON-serializable runtime parkour state.
 * Kept strictly decoupled from PlayerState rendering handles & Three.js objects
 * so future 3-human-player cooperative sync can snapshot/interpolate it directly.
 */
export interface ParkourState {
  /** Stable owning player identity (never assumes local player is Laringa) */
  ownerPlayerId: string | null;
  mode: ParkourMode;
  anchorId: string | null;
  lastAnchorId: string | null;
  /** Elapsed time inside current parkour state (seconds) */
  phaseTimer: number;
  /** Normalized traversal progress along current anchor or action (0..1) */
  progress: number;
  /** Active wall/cliff/ledge contact normal (world space) */
  wallNormalX: number;
  wallNormalZ: number;
  /** Facing yaw aligned to current traversal surface */
  surfaceYaw: number;
  /** Dedicated traversal stamina pool (0..maxStamina) */
  stamina: number;
  maxStamina: number;
  /** Grace window for wall-jump input after releasing a wall */
  wallCoyoteTimer: number;
  /** Cooldown preventing immediate re-grab onto the same anchor */
  regrabCooldown: number;
  /** Consecutive parkour transitions without touching flat ground */
  chainCount: number;
  /** Dynamic actor capsule dimensions (shrinks during crouch/slide/roll/vault) */
  capsuleHeight: number;
  capsuleRadius: number;
  /** Carried traversal momentum vector (world space m/s) */
  momentumX: number;
  momentumY: number;
  momentumZ: number;
  /** Camera feedback hints consumed smoothly by follow camera */
  cameraRoll: number;
  cameraFovOffset: number;
  cameraPivotOffsetY: number;
  cameraDistOffset: number;
  /** Duration of current discrete parkour maneuver (seconds) */
  actionDuration: number;
  /** Start and target world coordinates for vault / climb-up / grab lerp */
  startX: number;
  startY: number;
  startZ: number;
  targetX: number;
  targetY: number;
  targetZ: number;
  /** Normalized position along current ledge or cliff segment (0..1) */
  anchorParamT: number;
  /** Sideways shimmy direction (-1 left, 0 still, +1 right) */
  shimmyDir: number;
  /** Cliff/handhold/crack/chimney local movement input (-1..1) */
  climbMoveX: number;
  climbMoveY: number;
  /** Peak fall distance recorded on most recent touchdown */
  fallDistanceAtLand: number;
  /** Full-body rotation hints (radians) for rolls, backflips, vault tucks, and slide lean */
  bodyPitch: number;
  bodyRoll: number;
  bodyOffsetY: number;
  /** True when overhead geometry blocks standing up from crouch/slide */
  crouchBlocked: boolean;
  /** Cooldown before sprint-to-slide can trigger again */
  slideCooldown: number;
  /** Explicit crouch toggle preference */
  crouchToggled: boolean;
  /** True while performing a contextual backflip */
  isBackflip: boolean;
  /** Wall-run side (-1 left wall, +1 right wall, 0 upward vertical run) */
  wallRunSide: number;
  /** Elapsed wall-run stamina/duration tracking */
  wallRunTimer: number;
  /** Pendulum swing state for pole_swing, rope_swing, and chain_swing */
  swingAngle: number;
  swingAngularVel: number;
  swingLength: number;
  swingPivotX: number;
  swingPivotY: number;
  swingPivotZ: number;
  swingAxisX: number;
  swingAxisZ: number;
  /** Beam balance lateral wobble (-1..1) and longitudinal progress (0..1) */
  beamBalanceOffset: number;
  beamParamT: number;
  /** Last wall normal & anchor cached for opposing wall-to-wall jump validation */
  lastWallNormalX: number;
  lastWallNormalZ: number;
  lastWallAnchorId: string | null;
  /** Timed transition metadata (pillar_grab->pillar_perch, beam_hang->beam_balance, corner wrap) */
  transitionTargetMode: ParkourMode | null;
  cornerWrapActive: boolean;
  cornerKind: ParkourCornerKind;
  transitionStartYaw: number;
  transitionTargetYaw: number;
  transitionStartNormalX: number;
  transitionStartNormalZ: number;
  transitionTargetNormalX: number;
  transitionTargetNormalZ: number;
  transitionTargetAnchorId: string | null;
  transitionTargetParamT: number;
  /** SF-1 chimney climbing state (-1 wall A, +1 wall B) */
  chimneySide: -1 | 0 | 1;
  chimneyShaftWidth: number;
  chimneyPushTimer: number;
  /** SF-1 banner hang normalized height (0 top, 1 bottom) & slide speed */
  bannerParamT: number;
  bannerSlideSpeed: number;
  /** SF-1 climbing tool state (extensible equipment ids) */
  activeToolId: string | null;
  availableToolIds: string[];
  /** SF-1 long-jump telemetry & late-save ledge catch window */
  longJumpDistance: number;
  longJumpReachable: boolean;
  lateSaveWindowTimer: number;
  /** SF-1 procedural limb IK targets in world space (0..1 blend weight) */
  ikWeight: number;
  ikLeftHandX: number;
  ikLeftHandY: number;
  ikLeftHandZ: number;
  ikRightHandX: number;
  ikRightHandY: number;
  ikRightHandZ: number;
  ikLeftFootX: number;
  ikLeftFootY: number;
  ikLeftFootZ: number;
  ikRightFootX: number;
  ikRightFootY: number;
  ikRightFootZ: number;
}

/**
 * Unified input action snapshot shared by PC keyboard/mouse AND future
 * customizable 4-finger mobile touch HUD.
 */
export interface ParkourInputSnapshot {
  moveRight: number;
  moveForward: number;
  sprintHeld: boolean;
  jumpHeld: boolean;
  jumpJustPressed: boolean;
  crouchSlideHeld: boolean;
  crouchSlideJustPressed: boolean;
  parkourHeld: boolean;
  parkourJustPressed: boolean;
  interactJustPressed: boolean;
  cameraYaw: number;
  /** Optional SF-0 dedicated Block/Parry input foundation (combat logic deferred to SF-3) */
  blockHeld?: boolean;
  blockJustPressed?: boolean;
}

/**
 * Compact serializable replication payload reserved for future 3-player co-op sync.
 * No networking transport is implemented in Milestone 2 Phase 2.1.
 */
export interface ParkourNetworkFrame {
  playerId: string;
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
  progress: number;
  wallNormalX: number;
  wallNormalZ: number;
  capsuleHeight: number;
  stamina: number;
  bodyPitch: number;
  bodyRoll: number;
}

export interface CheckpointDef {
  id: string;
  name: string;
  zone: string;
  x: number;
  y: number;
  z: number;
  yaw: number;
  activationRadius: number;
}

export type PlayerLifeStatus = 'alive' | 'dying' | 'respawning';

export type DeathCause = 'fall' | 'drowning' | 'combat' | 'abyss' | null;

export interface PlayerLifeState {
  status: PlayerLifeStatus;
  causeOfDeath: DeathCause;
  /** Countdown remaining while dying before respawn teleports actor (seconds) */
  respawnTimer: number;
  /** Post-respawn invulnerability shield timer (seconds) */
  invulnTimer: number;
  /** Active checkpoint id used for respawns */
  activeCheckpointId: string;
  /** World coordinates of active respawn anchor */
  respawnX: number;
  respawnY: number;
  respawnZ: number;
  respawnYaw: number;
  /** Last confirmed dry, grounded safe spot (updated automatically while exploring) */
  lastSafeX: number;
  lastSafeY: number;
  lastSafeZ: number;
  lastSafeYaw: number;
  /** Unlocked coastal checkpoint IDs */
  unlockedCheckpoints: string[];
  /** Fall apex tracking for non-lethal/fatal fall detection */
  isAirborne: boolean;
  fallApexY: number;
  lastFallDistance: number;
  /** Ocean submersion timer for drowning detection */
  submergedTimer: number;
  /** Total deaths this session */
  deathCount: number;
  /** Transient subtle HUD notice (checkpoint reached / cause of death) */
  noticeText: string | null;
  noticeTimer: number;
}

export const DEFAULT_CAPSULE_HEIGHT = 1.65;
export const DEFAULT_CROUCH_HEIGHT = 0.95;
export const DEFAULT_SLIDE_HEIGHT = 0.68;
export const DEFAULT_ROLL_HEIGHT = 0.85;
export const DEFAULT_CAPSULE_RADIUS = 0.42;
export const DEFAULT_PARKOUR_STAMINA = 100;

export function createInitialParkourState(ownerPlayerId: string | null = null): ParkourState {
  return {
    ownerPlayerId,
    mode: 'none',
    anchorId: null,
    lastAnchorId: null,
    phaseTimer: 0,
    progress: 0,
    wallNormalX: 0,
    wallNormalZ: 1,
    surfaceYaw: 0,
    stamina: DEFAULT_PARKOUR_STAMINA,
    maxStamina: DEFAULT_PARKOUR_STAMINA,
    wallCoyoteTimer: 0,
    regrabCooldown: 0,
    chainCount: 0,
    capsuleHeight: DEFAULT_CAPSULE_HEIGHT,
    capsuleRadius: DEFAULT_CAPSULE_RADIUS,
    momentumX: 0,
    momentumY: 0,
    momentumZ: 0,
    cameraRoll: 0,
    cameraFovOffset: 0,
    cameraPivotOffsetY: 0,
    cameraDistOffset: 0,
    actionDuration: 0,
    startX: 0,
    startY: 0,
    startZ: 0,
    targetX: 0,
    targetY: 0,
    targetZ: 0,
    anchorParamT: 0.5,
    shimmyDir: 0,
    climbMoveX: 0,
    climbMoveY: 0,
    fallDistanceAtLand: 0,
    bodyPitch: 0,
    bodyRoll: 0,
    bodyOffsetY: 0,
    crouchBlocked: false,
    slideCooldown: 0,
    crouchToggled: false,
    isBackflip: false,
    wallRunSide: 0,
    wallRunTimer: 0,
    swingAngle: 0,
    swingAngularVel: 0,
    swingLength: 2.2,
    swingPivotX: 0,
    swingPivotY: 0,
    swingPivotZ: 0,
    swingAxisX: 1,
    swingAxisZ: 0,
    beamBalanceOffset: 0,
    beamParamT: 0.5,
    lastWallNormalX: 0,
    lastWallNormalZ: 1,
    lastWallAnchorId: null,
    transitionTargetMode: null,
    cornerWrapActive: false,
    cornerKind: 'none',
    transitionStartYaw: 0,
    transitionTargetYaw: 0,
    transitionStartNormalX: 0,
    transitionStartNormalZ: 1,
    transitionTargetNormalX: 0,
    transitionTargetNormalZ: 1,
    transitionTargetAnchorId: null,
    transitionTargetParamT: 0.5,
    chimneySide: 0,
    chimneyShaftWidth: 0,
    chimneyPushTimer: 0,
    bannerParamT: 0,
    bannerSlideSpeed: 0,
    activeToolId: null,
    availableToolIds: ['climbing_pick'],
    longJumpDistance: 0,
    longJumpReachable: false,
    lateSaveWindowTimer: 0,
    ikWeight: 0,
    ikLeftHandX: 0,
    ikLeftHandY: 0,
    ikLeftHandZ: 0,
    ikRightHandX: 0,
    ikRightHandY: 0,
    ikRightHandZ: 0,
    ikLeftFootX: 0,
    ikLeftFootY: 0,
    ikLeftFootZ: 0,
    ikRightFootX: 0,
    ikRightFootY: 0,
    ikRightFootZ: 0,
  };
}

export function resetParkourState(state: ParkourState): void {
  const maxStamina = state.maxStamina;
  state.mode = 'none';
  state.anchorId = null;
  state.lastAnchorId = null;
  state.phaseTimer = 0;
  state.progress = 0;
  state.wallNormalX = 0;
  state.wallNormalZ = 1;
  state.surfaceYaw = 0;
  state.stamina = maxStamina;
  state.wallCoyoteTimer = 0;
  state.regrabCooldown = 0;
  state.chainCount = 0;
  state.capsuleHeight = DEFAULT_CAPSULE_HEIGHT;
  state.capsuleRadius = DEFAULT_CAPSULE_RADIUS;
  state.momentumX = 0;
  state.momentumY = 0;
  state.momentumZ = 0;
  state.cameraRoll = 0;
  state.cameraFovOffset = 0;
  state.cameraPivotOffsetY = 0;
  state.cameraDistOffset = 0;
  state.actionDuration = 0;
  state.startX = 0;
  state.startY = 0;
  state.startZ = 0;
  state.targetX = 0;
  state.targetY = 0;
  state.targetZ = 0;
  state.anchorParamT = 0.5;
  state.shimmyDir = 0;
  state.climbMoveX = 0;
  state.climbMoveY = 0;
  state.fallDistanceAtLand = 0;
  state.bodyPitch = 0;
  state.bodyRoll = 0;
  state.bodyOffsetY = 0;
  state.crouchBlocked = false;
  state.slideCooldown = 0;
  state.crouchToggled = false;
  state.isBackflip = false;
  state.wallRunSide = 0;
  state.wallRunTimer = 0;
  state.swingAngle = 0;
  state.swingAngularVel = 0;
  state.swingLength = 2.2;
  state.swingPivotX = 0;
  state.swingPivotY = 0;
  state.swingPivotZ = 0;
  state.swingAxisX = 1;
  state.swingAxisZ = 0;
  state.beamBalanceOffset = 0;
  state.beamParamT = 0.5;
  state.lastWallNormalX = 0;
  state.lastWallNormalZ = 1;
  state.lastWallAnchorId = null;
  state.transitionTargetMode = null;
  state.cornerWrapActive = false;
  state.cornerKind = 'none';
  state.transitionStartYaw = 0;
  state.transitionTargetYaw = 0;
  state.transitionStartNormalX = 0;
  state.transitionStartNormalZ = 1;
  state.transitionTargetNormalX = 0;
  state.transitionTargetNormalZ = 1;
  state.transitionTargetAnchorId = null;
  state.transitionTargetParamT = 0.5;
  state.chimneySide = 0;
  state.chimneyShaftWidth = 0;
  state.chimneyPushTimer = 0;
  state.bannerParamT = 0;
  state.bannerSlideSpeed = 0;
  state.activeToolId = null;
  state.longJumpDistance = 0;
  state.longJumpReachable = false;
  state.lateSaveWindowTimer = 0;
  state.ikWeight = 0;
  state.ikLeftHandX = 0;
  state.ikLeftHandY = 0;
  state.ikLeftHandZ = 0;
  state.ikRightHandX = 0;
  state.ikRightHandY = 0;
  state.ikRightHandZ = 0;
  state.ikLeftFootX = 0;
  state.ikLeftFootY = 0;
  state.ikLeftFootZ = 0;
  state.ikRightFootX = 0;
  state.ikRightFootY = 0;
  state.ikRightFootZ = 0;
}

/** Exports a plain JSON-serializable snapshot ready for future multiplayer state sync. */
export function serializeParkourNetworkFrame(
  playerId: string,
  tick: number,
  player: {
    x: number;
    y: number;
    z: number;
    vx: number;
    vy: number;
    vz: number;
    yaw: number;
  },
  parkour: ParkourState
): ParkourNetworkFrame {
  return {
    playerId,
    tick,
    x: Number(player.x.toFixed(3)),
    y: Number(player.y.toFixed(3)),
    z: Number(player.z.toFixed(3)),
    vx: Number(player.vx.toFixed(3)),
    vy: Number(player.vy.toFixed(3)),
    vz: Number(player.vz.toFixed(3)),
    yaw: Number(player.yaw.toFixed(4)),
    mode: parkour.mode,
    anchorId: parkour.anchorId,
    progress: Number(parkour.progress.toFixed(3)),
    wallNormalX: Number(parkour.wallNormalX.toFixed(3)),
    wallNormalZ: Number(parkour.wallNormalZ.toFixed(3)),
    capsuleHeight: Number(parkour.capsuleHeight.toFixed(3)),
    stamina: Number(parkour.stamina.toFixed(1)),
    bodyPitch: Number(parkour.bodyPitch.toFixed(4)),
    bodyRoll: Number(parkour.bodyRoll.toFixed(4)),
  };
}

/** Validates and deserializes a ParkourNetworkFrame from untrusted JSON payload. */
export function deserializeParkourNetworkFrame(raw: unknown): ParkourNetworkFrame | null {
  if (!raw || typeof raw !== 'object') return null;
  const o = raw as Record<string, unknown>;
  if (typeof o.playerId !== 'string' || !o.playerId.trim()) return null;
  if (typeof o.tick !== 'number' || !Number.isFinite(o.tick) || o.tick < 0) return null;
  if (typeof o.mode !== 'string') return null;
  if (o.anchorId !== null && typeof o.anchorId !== 'string') return null;
  const keys = [
    'x',
    'y',
    'z',
    'vx',
    'vy',
    'vz',
    'yaw',
    'progress',
    'wallNormalX',
    'wallNormalZ',
    'capsuleHeight',
    'stamina',
    'bodyPitch',
    'bodyRoll',
  ];
  for (const k of keys) {
    if (typeof o[k] !== 'number' || !Number.isFinite(o[k])) return null;
  }
  return {
    playerId: o.playerId,
    tick: Math.floor(o.tick),
    x: o.x as number,
    y: o.y as number,
    z: o.z as number,
    vx: o.vx as number,
    vy: o.vy as number,
    vz: o.vz as number,
    yaw: o.yaw as number,
    mode: o.mode as ParkourMode,
    anchorId: o.anchorId,
    progress: o.progress as number,
    wallNormalX: o.wallNormalX as number,
    wallNormalZ: o.wallNormalZ as number,
    capsuleHeight: o.capsuleHeight as number,
    stamina: o.stamina as number,
    bodyPitch: o.bodyPitch as number,
    bodyRoll: o.bodyRoll as number,
  };
}
