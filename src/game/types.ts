export type GamePhase = 'title' | 'playing' | 'paused';

export type LocomotionState = 'idle' | 'walk' | 'run' | 'jump' | 'fall' | 'land';

export interface BoxCollider {
  id: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  minY: number;
  maxY: number;
  blocksCamera?: boolean;
  /** Optional Y-axis rotation in radians around the box XZ center (true OBB collision). */
  rotY?: number;
  /** Defaults to true. Set false for camera-only occlusion volumes. */
  blocksMovement?: boolean;
  /** Defaults to true. Set false for player-only triggers. */
  blocksEnemies?: boolean;
}

export interface CylinderCollider {
  id: string;
  x: number;
  z: number;
  radius: number;
  minY: number;
  maxY: number;
  blocksCamera?: boolean;
}

export interface TerraceZone {
  id: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  height: number;
  /** Optional ramp along X or Z axis (slope from startHeight to endHeight) */
  rampAxis?: 'x' | 'z';
  rampStart?: number;
  rampEnd?: number;
  startHeight?: number;
  endHeight?: number;
  /** Optional underside clearance (defaults to solid block). If true, player can walk beneath it (bridges/rooftops). */
  isBridge?: boolean;
}

export interface BrazierPlacement {
  x: number;
  y: number;
  z: number;
  scale?: number;
  /** Optional light color hex (defaults to warm fire orange 0xff8a38) */
  color?: number;
  /** Whether to attach a real Three.js PointLight (budgeted for Android perf) */
  hasLight?: boolean;
}

export interface PillarPlacement {
  x: number;
  y: number;
  z: number;
  height: number;
  radius: number;
  broken?: boolean;
  hasFallenDrum?: boolean;
  fallenOffsetX?: number;
  fallenOffsetZ?: number;
  fallenRotY?: number;
}

export interface ShardPlacement {
  id: string;
  x: number;
  y: number;
  z: number;
  zone: string;
  label: string;
}

export interface PlayerState {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  yaw: number;
  grounded: boolean;
  groundY: number;
  coyoteTimer: number;
  jumpBufferTimer: number;
  landTimer: number;
  lastLandingSpeed: number;
  locomotion: LocomotionState;
  moveSpeed: number;
  gaitPhase: number;
  wasGrounded: boolean;
  /** Dynamic spring squash/stretch factor */
  squashY: number;
  squashVel: number;
}

export interface CameraOrbitState {
  yaw: number;
  pitch: number;
  distance: number;
  targetDistance: number;
}

export interface MoveInput {
  /** Rightward input relative to camera (-1 to 1) */
  right: number;
  /** Forward input relative to camera (-1 to 1) */
  forward: number;
  /** Request sprint/run multiplier */
  run: boolean;
  /** Jump currently held down (for variable jump cut) */
  jumpHeld: boolean;
  /** Single-frame jump edge trigger */
  jumpJustPressed: boolean;
}

export interface HudSnapshot {
  phase: GamePhase;
  locomotion: LocomotionState;
  speed: number;
  grounded: boolean;
  muted: boolean;
  touchControlsVisible: boolean;
  zoneName: string;
  cameraMode?: 'gameplay' | 'overview';
  shardsCollected: number;
  shardsTotal: number;
  discoveredZones: number;
  zonesTotal: number;
  promptLabel?: string;
  promptHint?: string;
  puzzleMessage?: string;
  heroSeals?: number;
  greatHallLocks?: number;
  companionAction?: 'Pet' | 'Call' | 'Release' | 'Greet';
  companionCanShoulder?: boolean;
  companionCanPlay?: boolean;
  companionMounted?: boolean;
  companionCanRest?: boolean;
  companionResting?: boolean;
  companionCanRoar?: boolean;
  activeHero?: string;
  questStage?: number;
  questTotal?: number;
  questObjective?: string;
  npcsHelped?: number;
  enemiesCleared?: number;
  enemiesTotal?: number;
  palaceUnsealed?: boolean;
  kingdomMapOpen?: boolean;
  combat?: {
    heroId: string;
    heroName: string;
    heroTitle: string;
    accentHex: string;
    secondaryHex: string;
    hp: number;
    maxHp: number;
    shield: number;
    energy: number;
    maxEnergy: number;
    ultimate: number;
    maxUltimate: number;
    comboIndex: number;
    comboMax: number;
    isCharging: boolean;
    chargeLevel: number;
    chargeProgress: number;
    isBlocking?: boolean;
    parryWindowActive?: boolean;
    parryFailedRecovery?: boolean;
    counterReady?: boolean;
    finisherAvailable?: boolean;
    cleaveActive?: boolean;
    finisherActive?: boolean;
    timeScale?: number;
    enemiesAlive: number;
    enemiesTotal: number;
    enemiesDefeatedTotal: number;
    ultimateActive: boolean;
    slots: Array<{
      slot: 'dodge' | 'skill1' | 'skill2' | 'special' | 'ultimate';
      id: string;
      name: string;
      shortLabel: string;
      cooldown: number;
      maxCooldown: number;
      energyCost: number;
      ultimateCost: number;
      ready: boolean;
      reason?: string;
      accentHex: string;
    }>;
  };
  damagePopups?: Array<{
    id: number;
    text: string;
    subLabel?: string;
    xPct: number;
    yPct: number;
    color: string;
    scale: number;
    opacity: number;
  }>;
  aurelion?: {
    regionName: string;
    activeCellKey: string;
    roadLoaded: boolean;
    villageLoaded: boolean;
    courtyardLoaded: boolean;
    shelterTier: 1 | 2 | 3 | 4;
    survivors: number;
    maxSurvivors: number;
    villagePuzzlesSolved: number;
    rcPuzzlesSolved: number;
    rcRelicsFound: number;
    rcTabletsFound: number;
    rcNpcsMet: number;
    rcCryptUnlocked: boolean;
    rcShortcutDropped: boolean;
    discoveredWaystones: string[];
  };
  life?: {
    status: 'alive' | 'dying' | 'respawning';
    causeOfDeath: 'fall' | 'drowning' | 'combat' | 'abyss' | null;
    activeCheckpointId: string;
    activeCheckpointName: string;
    unlockedCount: number;
    totalCheckpoints: number;
    lastFallDistance: number;
    noticeText: string | null;
    respawnTimer: number;
  };
  parkour?: {
    mode: string;
    stamina: number;
    maxStamina: number;
  };
  cameraZoomDistance?: number;
}
