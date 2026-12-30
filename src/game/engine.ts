import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { GameAudio } from './audio';
import { buildByakko, type ByakkoRig } from './characters/byakkoBuilder';
import {
  applyHeroWorldMotion,
  createLiveHero,
  PLAYABLE_HERO_IDS,
  type LiveHeroHandle,
  type PlayableHeroId,
} from './characters/heroController';
import {
  BYAKKO_SCALE,
  createInitialByakkoState,
  getByakkoPrompt,
  stepByakkoCompanion,
  triggerByakkoAssault,
  triggerByakkoCall,
  triggerByakkoRestToggle,
  triggerByakkoRoar,
  type ByakkoCompanionState,
  type ByakkoThreatRef,
} from './byakkoCompanion';
import { type CombatAbilitySlot } from './combatConfig';
import {
  cancelAttackCharge,
  createInitialCombatState,
  createInitialCombatWorld,
  findEligibleFinisherTarget,
  getHeroCombatHudSummary,
  pressPrimaryAttack,
  releasePrimaryAttack,
  respawnCourtyardEncounter,
  setBlockStance,
  stepCombatSystem,
  switchCombatHero,
  triggerAbility,
  triggerCleaveAttack,
  tryExecuteFinisher,
  type CombatEvent,
  type CombatWorldState,
  type HeroCombatState,
} from './combatSystem';
import { CombatVfxManager, type ScreenDamagePopup } from './combatVfx';
import { createMaterials, type GameMaterialLibrary } from './materials';
import {
  clampFollowDistance,
  clampFollowPitch,
  FOLLOW_CAMERA_DEFAULT_DIST,
  FOLLOW_CAMERA_DEFAULT_PITCH,
  FOLLOW_CAMERA_MANUAL_COOLDOWN,
  stepAutoFollowYaw,
  stepFollowDistance,
  type FollowCameraParams,
} from './camera';
import {
  buildColorGradingCssFilter,
  computeToneExposureFromGamma,
  loadGameSettings,
  saveGameSettings,
  type GameSettings,
} from './gameSettings';
import {
  createInitialPlayerState,
  damp,
  getZoneLabel,
  normalizeAngle,
  resolveEntityDisplacement,
  stepPlayerPhysics,
} from './physics';
import { createProceduralTextures, type ProceduralTextureSet } from './textures';
import type { BoxCollider, CylinderCollider, GamePhase, HudSnapshot, MoveInput, PlayerState } from './types';
import { buildVarethWorld, type VarethWorld } from './varethBuilder';
import {
  ALL_ZONE_NAMES,
  BOX_COLLIDERS,
  CYLINDER_COLLIDERS,
  SHARD_PLACEMENTS,
  TERRACE_ZONES,
} from './worldLayout';
import {
  activateInteractable,
  buildDynamicColliders,
  buildDynamicTerraces,
  countActiveHeroSeals,
  countGreatHallLocks,
  createInitialCastlePuzzleState,
  findNearestInteractable,
  stepCastlePuzzleAnimations,
  updatePushBlocks,
  type CastlePuzzleState,
} from './puzzles';
import {
  activateKingdomAction,
  buildKingdomDynamicColliders,
  computeKingdomSummary,
  createInitialKingdomState,
  findNearestKingdomAction,
  stepKingdomAnimations,
  type KingdomProgressionState,
} from './kingdomProgression';
import {
  findNearestCheckpoint,
  type DevLocationMarker,
} from './devLocations';
import {
  applyNoFallGuard,
  applySafeTeleport,
  createInitialDevModeState,
  disableAllDevOverrides,
  isDevToolsAvailable,
  stepFreeCamera,
  stepFreeFly,
  type DevModeState,
} from './devMode';
import { KINGDOM_ENEMIES, KINGDOM_NPCS } from './kingdomLayout';
import { AurelionStreamingWorld } from './aurelion/aurelionStreaming';
import { sampleAurelionGroundY } from './aurelion/forgottenVillageLayout';
import {
  canFastTravelTo,
  createInitialAurelionState,
  discoverWaystoneForLocation,
  getNearestAurelionInteractable,
  getSolvedVillagePuzzleCount,
  stepAurelionState,
  triggerAurelionInteraction,
  type AurelionWorldState,
} from './aurelion/forgottenVillageState';
import { sampleCourtyardGroundY } from './aurelion/ruinedCourtyardLayout';
import {
  createInitialCourtyardState,
  getCourtyardCounts,
  getNearestCourtyardInteractable,
  stepCourtyardState,
  triggerCourtyardInteraction,
  type RuinedCourtyardState,
} from './aurelion/ruinedCourtyardState';
import {
  AURELION_LOCATIONS,
  AURELION_WORLD_BOUNDS,
  findNearestAurelionLocation,
  getAurelionRegionLabel,
  getCellCoord,
} from './aurelion/worldRegistry';
import {
  COASTAL_BOUNDS,
  COASTAL_SPAWN,
  COASTAL_WAYPOINTS,
  SEA_LEVEL,
  sampleCoastalHeight,
  sampleCoastalWalkableY,
} from './coastal/coastalTerrain';
import {
  COASTAL_CHECKPOINTS,
  createCoastalParkourSpatialIndex,
} from './coastal/coastalParkourMap';
import { buildCoastalWorld, type CoastalWorldHandle } from './coastal/coastalWorld';
import {
  getVillageZoneName,
  VILLAGE_WAYPOINTS,
} from './village/villageLayout';
import { buildVillageWorld, type VillageWorldHandle } from './village/villageWorld';
import {
  getShadowForestZoneName,
  isInShadowForest,
  SHADOW_FOREST_WAYPOINTS,
} from './shadowForest/shadowForestLayout';
import {
  buildShadowForestWorld,
  type ShadowForestWorldHandle,
} from './shadowForest/shadowForestWorld';
import {
  getSF5ZoneName,
  isInSF5,
  SF5_WAYPOINTS,
} from './shadowForest/sf5/sf5Layout';
import {
  buildSF5World,
  type SF5WorldHandle,
} from './shadowForest/sf5/sf5World';
import {
  CS_WAYPOINTS,
  getCSRegionAtX,
  getCSZoneName,
  isInCursedSwamp,
  sampleCSWalkableY,
} from './cursedSwamp/csLayout';
import {
  ALL_AURELION_WITH_CS_CHECKPOINTS as ALL_AURELION_CHECKPOINTS,
  createAllAurelionWithCSSpatialIndex as createAllAurelionParkourSpatialIndex,
  CS_COMBINED_BOUNDS as SHADOW_FOREST_COMBINED_BOUNDS,
  sampleAllWithCSTerrainHeight as sampleAllAurelionTerrainHeight,
  sampleAllWithCSWalkableY as sampleAllAurelionWalkableY,
} from './cursedSwamp/csParkourMap';
import { createCursedSwampEnemies } from './cursedSwamp/csEnemies';
import {
  buildCursedSwampWorld,
  type CSWorldHandle,
} from './cursedSwamp/csWorld';
import {
  computeRegionVisibility,
  getActiveCameraFar,
  selectGlobalLights,
  type RegionVisibility,
  type WorldLightDescriptor,
  type WorldPoint,
} from './regionVisibility';
import type { HazardPlayerProxy } from './environmentalHazards';
import {
  createInitialLifeState,
  DEFAULT_FALL_RULES,
  getActiveRespawnPoint,
  resetPlayerToPoint,
  setActiveCheckpoint,
  SHADOW_FOREST_FALL_RULES,
  stepPlayerLifeCycle,
  triggerPlayerDeath,
} from './lifeCycle';
import { stepParkourController } from './parkourController';
import {
  buildBoxSpatialIndex,
  buildCylinderSpatialIndex,
  type SpatialGrid2D,
} from './spatialProbes';
import {
  consumeBlockQueued,
  consumeParkourQueued,
  createInitialParkourActionInputState,
  handleRightClickDown,
  handleRightClickRelease,
  isBlockHeld,
  isParkourHeld,
  resetParkourActionInputs,
  setKeyQState,
  setKeyXState,
  setVirtualBlockState,
  setVirtualParkourState,
} from './parkourInput';
import {
  createLocalControlOwnership,
  createPlayerIdentity,
  serializeMovementSnapshot,
  type LocalControlOwnership,
  type MovementReplicationSnapshot,
  type PlayerIdentity,
} from './coopFoundation';
import {
  COOP_MAX_ENEMY_SYNC_BATCH,
  COOP_STATE_SEND_RATE_HZ,
  type CoopCheckpointState,
  type CoopConnectionStatus,
  type CoopEnemyDamageInput,
  type CoopEnemyState,
  type CoopEnemySyncInput,
  type CoopPlayerActionPayload,
  type CoopPlayerMotionState,
  type CoopPublicPlayer,
  type CoopPuzzleInteractInput,
  type CoopPuzzleState,
  type CoopRemoteActionEvent,
  type CoopRoomSnapshot,
  type CoopWorldSnapshot,
} from './coopProtocol';
import { RemoteHeroManager } from './remoteHeroManager';
import {
  createInitialParkourState,
  resetParkourState,
  serializeParkourNetworkFrame,
  type ParkourInputSnapshot,
  type ParkourNetworkFrame,
  type ParkourState,
  type PlayerLifeState,
} from './parkourTypes';

function sampleCombinedAurelionGroundY(x: number, currentY: number, z: number): number | null {
  return sampleAllAurelionWalkableY(x, currentY, z);
}

const ALL_WORLD_WAYPOINTS = [
  ...COASTAL_WAYPOINTS,
  {
    id: 'coast_village_bridge',
    name: 'Highland Viaduct',
    x: 92,
    y: 19.6,
    z: 0.2,
    yaw: -Math.PI / 2,
    zone: 'Village – Moonlit Approach',
    description: 'Physical stone viaduct connecting Coastal Opening to Abandoned Village.',
  },
  ...VILLAGE_WAYPOINTS,
  ...SHADOW_FOREST_WAYPOINTS,
  ...SF5_WAYPOINTS,
  ...CS_WAYPOINTS,
];

const INSPECT_SPOTS: Record<string, { x: number; y: number; z: number; yaw: number }> = {
  entrance: { x: 0, y: 0, z: 26, yaw: 0 },
  school: { x: -39, y: 0, z: 24, yaw: Math.PI },
  library: { x: -35, y: 0, z: -14, yaw: Math.PI },
  market: { x: 48, y: 0, z: 4, yaw: Math.PI },
  hospital: { x: -72, y: 0, z: -13, yaw: -Math.PI / 2 },
  cathedral: { x: -79, y: 0, z: -56, yaw: Math.PI },
  noble: { x: -64, y: 0, z: -128, yaw: -Math.PI / 2 },
  plains: { x: -136, y: 0, z: 18, yaw: -Math.PI / 2 },
  alderbrook: { x: -186, y: 0, z: 16, yaw: -Math.PI / 2 },
  briarhold: { x: -196, y: 0, z: -60, yaw: Math.PI },
  bridge: { x: -189, y: 0, z: -102, yaw: Math.PI },
  observatory: { x: -192, y: 0, z: -152, yaw: Math.PI },
  barracks: { x: 118, y: 0, z: -44, yaw: 0 },
  fortress: { x: 125, y: 0, z: -120, yaw: Math.PI },
  prison: { x: 52, y: -3.8, z: -268, yaw: Math.PI },
  catacombs: { x: -84, y: -3.8, z: -224, yaw: -Math.PI / 2 },
};

function detectSoftwareGl(): boolean {
  try {
    const probe = document.createElement('canvas');
    const gl = probe.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

interface DustParticle {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
}

export class GameEngine {
  private container: HTMLElement;
  private onHudUpdate: (snapshot: HudSnapshot) => void;
  private isSoftwareGl: boolean;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private keyLight: THREE.DirectionalLight;
  private hemiLight!: THREE.HemisphereLight;
  private rimLight!: THREE.DirectionalLight;
  private gameSettings: GameSettings = loadGameSettings();
  private textures: ProceduralTextureSet;
  private materials: GameMaterialLibrary;
  private coastalWorld: CoastalWorldHandle;
  private villageWorld: VillageWorldHandle;
  private shadowForestWorld: ShadowForestWorldHandle;
  private sf5World: SF5WorldHandle;
  private csWorld: CSWorldHandle;
  private allLightDescriptors: WorldLightDescriptor[] = [];
  private globalLightPool: THREE.PointLight[] = [];
  private lightOutIndices: number[] = [];
  private lightScoreScratch: Float64Array = new Float64Array(0);
  private activePlayersScratch: WorldPoint[] = [{ x: 0, y: 0, z: 0 }];
  private regionVisibility: RegionVisibility = {
    coastal: true,
    village: false,
    shadowForest: false,
    sf5: false,
    cursedSwamp: false,
  };
  private currentCameraFar = 2200;
  private combinedBoxColliders: BoxCollider[] = [];
  private combinedCylinderColliders: CylinderCollider[] = [];
  private boxColliderGrid!: SpatialGrid2D<BoxCollider>;
  private cylinderColliderGrid!: SpatialGrid2D<CylinderCollider>;
  private nearbyBoxesScratch: BoxCollider[] = [];
  private nearbyCylindersScratch: CylinderCollider[] = [];
  private nearbyCamBoxesScratch: BoxCollider[] = [];
  private nearbyCamCylindersScratch: CylinderCollider[] = [];
  private nearbyCombatBoxesScratch: BoxCollider[] = [];
  private nearbyCombatCylindersScratch: CylinderCollider[] = [];
  private cameraMode: 'gameplay' | 'overview' = 'gameplay';
  private overviewYaw = 0.62;
  private overviewPitch = 0.72;
  private overviewDist = 112;
  private overviewTarget = new THREE.Vector3(2, 6, -4);
  private hero: LiveHeroHandle;
  private activeHeroId: PlayableHeroId = 'laringa';
  private remoteHeroes: RemoteHeroManager;
  private coopActive = false;
  private coopIsHost = false;
  private coopPlayerId: string | null = null;
  private coopStateSendAccum = 0;
  private coopEnemySyncAccum = 0;
  private coopPrevBlockActive = false;
  private coopOnStateCallback:
    | ((state: Omit<CoopPlayerMotionState, 'playerId' | 'heroId' | 'timestamp'>) => void)
    | null = null;
  private coopOnActionCallback: ((payload: CoopPlayerActionPayload) => void) | null = null;
  private coopOnEnemyDamageCallback: ((payload: CoopEnemyDamageInput) => void) | null = null;
  private coopOnEnemySyncCallback: ((enemies: CoopEnemySyncInput[]) => void) | null = null;
  private coopOnPuzzleInteractCallback: ((payload: CoopPuzzleInteractInput) => void) | null = null;
  private coopOnCheckpointCallback: ((checkpointId: string) => void) | null = null;
  private coopOnEncounterResetCallback: (() => void) | null = null;
  private coopPuzzleStates = new Map<string, CoopPuzzleState>();
  private byakko: ByakkoRig;
  private byakkoState: ByakkoCompanionState;
  private companionThreats: ByakkoThreatRef[] = [];
  private heroCombat: HeroCombatState = createInitialCombatState('laringa');
  private combatWorld: CombatWorldState = createInitialCombatWorld();
  private combatEvents: CombatEvent[] = [];
  private combatVfx = new CombatVfxManager();
  private damagePopups: ScreenDamagePopup[] = [];
  private audio = new GameAudio();
  private discoveredZones = new Set<string>(['Moonlit Landing']);
  private shardsCollected = 0;
  private castleState: CastlePuzzleState = createInitialCastlePuzzleState();
  private kingdomState: KingdomProgressionState = createInitialKingdomState();
  private kingdomMapOpen = false;
  private aurelionState: AurelionWorldState = createInitialAurelionState();
  private courtyardState: RuinedCourtyardState = createInitialCourtyardState();
  private dev: DevModeState = createInitialDevModeState();
  private devAvailable = isDevToolsAvailable();
  private defaultFog!: THREE.FogExp2;
  private colliderOverlayGroup: THREE.Group | null = null;

  // Simulation state
  private phase: GamePhase = 'title';
  private player: PlayerState = {
    ...createInitialPlayerState(),
    x: COASTAL_SPAWN.x,
    y: COASTAL_SPAWN.y,
    z: COASTAL_SPAWN.z,
    yaw: COASTAL_SPAWN.yaw,
    groundY: COASTAL_SPAWN.y,
  };
  private parkourState: ParkourState = createInitialParkourState();
  private parkourSpatialIndex = createAllAurelionParkourSpatialIndex(14);
  private sfFogColor = new THREE.Color('#1a2633');
  private sf5FogColor = new THREE.Color('#12101a');
  private csTealFogColor = new THREE.Color('#132c30');
  private csBlightFogColor = new THREE.Color('#21111c');
  private defaultFogColor = new THREE.Color('#1c2a42');
  private scratchFogColor = new THREE.Color();
  private lifeState: PlayerLifeState = createInitialLifeState({
    id: 'cp_landing',
    x: COASTAL_SPAWN.x,
    y: COASTAL_SPAWN.y,
    z: COASTAL_SPAWN.z,
    yaw: COASTAL_SPAWN.yaw,
  });
  private simTickCounter = 0;
  private followCam: FollowCameraParams = {
    yaw: 0, // Facing north across Moonlit Landing toward Crownwall Keep & Ocean Cove
    pitch: 0.44,
    baseDistance: 12.2,
    currentSafeDistance: 12.2,
    sprintOffset: 0,
    manualCooldown: 0,
  };
  private titleOrbitYaw = 0.56;
  private camCurrentPos = new THREE.Vector3();
  private camCurrentLook = new THREE.Vector3();
  private prevGaitHalfCycle = 0;

  // Input state (unified foundation ready for PC mouse/keys + future 4-finger mobile HUD)
  private keys = new Set<string>();
  private virtualMove = { right: 0, forward: 0 };
  private virtualJumpHeld = false;
  private jumpQueued = false;
  private virtualSprintHeld = false;
  private virtualCrouchSlideHeld = false;
  private crouchSlideQueued = false;
  private actionInput = createInitialParkourActionInputState();
  private interactQueued = false;
  private lastStepJustLanded = false;
  private lastFallDistanceForParkour = 0;
  private activePointerId: number | null = null;
  private lastPointerX = 0;
  private lastPointerY = 0;
  private touchControlsVisible = false;
  private activeTouchPoints = new Map<number, { x: number; y: number }>();
  private lastPinchDistance: number | null = null;
  private zoomPersistTimer: number | null = null;

  // Pooled atmospheric ash/ember & jump/land dust buffers
  private ashGeo: THREE.BufferGeometry;
  private ashPositions: Float32Array;
  private ashSpeeds: Float32Array;
  private ashPoints: THREE.Points;

  private dustPool: DustParticle[] = [];
  private dustCursor = 0;
  private dustGeo: THREE.BufferGeometry;
  private dustPositions: Float32Array;
  private dustPoints: THREE.Points;

  // Pre-allocated scratch vectors (zero per-frame GC)
  private readonly _pivot = new THREE.Vector3();
  private readonly _desiredCam = new THREE.Vector3();

  // Loop & lifecycle
  private frameId = 0;
  private disposed = false;
  private lastTimestamp = 0;
  private elapsedTime = 0;
  private hudThrottle = 0;
  private resizeObserver: ResizeObserver | null = null;
  private contextLostHandler: (e: Event) => void;
  private contextRestoredHandler: () => void;

  constructor(
    container: HTMLElement,
    onHudUpdate: (snapshot: HudSnapshot) => void,
    initialPhase: GamePhase = 'title'
  ) {
    this.container = container;
    this.onHudUpdate = onHudUpdate;
    this.phase = initialPhase;
    this.touchControlsVisible =
      window.matchMedia?.('(pointer: coarse)').matches || window.innerWidth <= 1024;

    this.isSoftwareGl = detectSoftwareGl();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.96;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2)
    );
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const width = Math.max(1, container.clientWidth || window.innerWidth);
    const height = Math.max(1, container.clientHeight || window.innerHeight);
    this.renderer.setSize(width, height);
    this.renderer.domElement.setAttribute('data-testid', 'game-canvas');
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.outline = 'none';
    this.renderer.domElement.tabIndex = 0;
    container.appendChild(this.renderer.domElement);

    // Handle WebGL context recovery safely
    this.contextLostHandler = (e: Event) => {
      e.preventDefault();
      this.stopLoop();
    };
    this.contextRestoredHandler = () => {
      if (!this.disposed) this.startLoop();
    };
    this.renderer.domElement.addEventListener('webglcontextlost', this.contextLostHandler);
    this.renderer.domElement.addEventListener('webglcontextrestored', this.contextRestoredHandler);

    // Scene & horizon-matched moonlit coastal fog (Aurelion Coastal World)
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#1c2a42');
    this.defaultFog = new THREE.FogExp2('#1c2a42', 0.0022);
    this.scene.fog = this.defaultFog;

    // Environment map (RoomEnvironment) tuned so armor, slate, and water glint under moonlight
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.38;
    pmrem.dispose();

    // Camera (wide horizon plane for vast ocean & distant coastal silhouettes)
    this.camera = new THREE.PerspectiveCamera(52, width / height, 0.2, 2200);

    // Dark-fantasy coastal lighting rig: cool moonlight key, indigo sky/basalt fill, subtle warm rim
    this.hemiLight = new THREE.HemisphereLight(0x7fa6db, 0x242e38, 1.05);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight(0xd2e6ff, 2.05);
    this.keyLight.position.set(-48, 62, -38);
    this.keyLight.castShadow = !this.isSoftwareGl;
    if (!this.isSoftwareGl) {
      this.keyLight.shadow.mapSize.set(1024, 1024);
      this.keyLight.shadow.camera.near = 2;
      this.keyLight.shadow.camera.far = 220;
      this.keyLight.shadow.camera.left = -65;
      this.keyLight.shadow.camera.right = 65;
      this.keyLight.shadow.camera.top = 65;
      this.keyLight.shadow.camera.bottom = -65;
      this.keyLight.shadow.bias = -0.0005;
      this.keyLight.shadow.normalBias = 0.03;
    }
    this.scene.add(this.keyLight);
    this.scene.add(this.keyLight.target);

    this.rimLight = new THREE.DirectionalLight(0xffb475, 0.65);
    this.rimLight.position.set(36, 22, 28);
    this.scene.add(this.rimLight);

    // Procedural PBR textures & shared materials
    const maxAniso = this.isSoftwareGl
      ? 1
      : Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
    this.textures = createProceduralTextures(maxAniso);
    this.materials = createMaterials(this.textures);

    // Completely rebuilt Aurelion Coastal World (untouched!)
    this.coastalWorld = buildCoastalWorld(this.isSoftwareGl, maxAniso);
    this.scene.add(this.coastalWorld.group);

    // New Aurelion Abandoned Village District (stitched seamlessly east of coast)
    this.villageWorld = buildVillageWorld(this.isSoftwareGl, maxAniso);
    this.scene.add(this.villageWorld.group);

    // Aurelion District 2: Shadow Forest (SF-4 Locations 1–5, stitched east of Village Eastern Exit)
    this.shadowForestWorld = buildShadowForestWorld(this.isSoftwareGl, maxAniso);
    this.scene.add(this.shadowForestWorld.group);

    // Aurelion District 2: Shadow Forest Deep Interior (SF-5 Locations 6–10)
    this.sf5World = buildSF5World(this.isSoftwareGl, maxAniso);
    this.scene.add(this.sf5World.group);

    // Aurelion District 3: Cursed Swamp (All 8 Enclosed Underground Sub-Districts, 3 Stages)
    this.csWorld = buildCursedSwampWorld(this.isSoftwareGl, maxAniso);
    this.scene.add(this.csWorld.group);

    // Single global proximity-based PointLight pool shared across all 5 regions.
    // Keeping pool size constant avoids mid-game shader recompiles while cutting NUM_POINT_LIGHTS from ~37+ to 6/8.
    this.allLightDescriptors = [
      ...this.coastalWorld.lightDescriptors,
      ...this.villageWorld.lightDescriptors,
      ...this.shadowForestWorld.lightDescriptors,
      ...this.sf5World.lightDescriptors,
      ...this.csWorld.lightDescriptors,
    ];
    this.lightScoreScratch = new Float64Array(this.allLightDescriptors.length);
    const maxGlobalLights = this.isSoftwareGl ? 6 : 8;
    for (let i = 0; i < maxGlobalLights; i++) {
      const pl = new THREE.PointLight(0xffffff, 0, 18, 2);
      pl.castShadow = false;
      pl.visible = true;
      this.scene.add(pl);
      this.globalLightPool.push(pl);
      this.lightOutIndices.push(-1);
    }

    // Append temporary functional Cursed Swamp enemy prototypes (preserving Courtyard & Gatehouse)
    this.combatWorld.enemies.push(...createCursedSwampEnemies());

    this.combinedBoxColliders = [
      ...this.coastalWorld.boxColliders,
      ...this.villageWorld.boxColliders,
      ...this.shadowForestWorld.boxColliders,
      ...this.sf5World.boxColliders,
      ...this.csWorld.boxColliders,
    ];
    this.combinedCylinderColliders = [
      ...this.coastalWorld.cylinderColliders,
      ...this.villageWorld.cylinderColliders,
      ...this.shadowForestWorld.cylinderColliders,
      ...this.sf5World.cylinderColliders,
      ...this.csWorld.cylinderColliders,
    ];
    this.boxColliderGrid = buildBoxSpatialIndex(this.combinedBoxColliders, 20);
    this.cylinderColliderGrid = buildCylinderSpatialIndex(this.combinedCylinderColliders, 20);

    // Support direct high-angle overview launch (?overview=1), optional ?ov=village|bridge, or ?wp=<id>
    const qParams = new URLSearchParams(window.location.search);
    if (qParams.get('overview') === '1') {
      this.cameraMode = 'overview';
      const ovPreset = qParams.get('ov');
      if (ovPreset === 'village') {
        this.overviewTarget.set(228, 25, -16);
        this.overviewDist = 205;
        this.overviewYaw = -0.68;
        this.overviewPitch = 0.62;
      } else if (ovPreset === 'bridge') {
        this.overviewTarget.set(100, 18, 0);
        this.overviewDist = 115;
        this.overviewYaw = -0.45;
        this.overviewPitch = 0.5;
      } else if (ovPreset === 'watchtower') {
        this.overviewTarget.set(240, 38, -70);
        this.overviewDist = 78;
        this.overviewYaw = -0.58;
        this.overviewPitch = 0.42;
      } else if (ovPreset === 'forest') {
        this.overviewTarget.set(430, 28, 30);
        this.overviewDist = 115;
        this.overviewYaw = -0.6;
        this.overviewPitch = 0.48;
      } else if (ovPreset === 'fallen_tree') {
        this.overviewTarget.set(956, 38, 26);
        this.overviewDist = 135;
        this.overviewYaw = -0.52;
        this.overviewPitch = 0.44;
      } else if (ovPreset === 'ruins') {
        this.overviewTarget.set(1122, 50, 24);
        this.overviewDist = 148;
        this.overviewYaw = -0.62;
        this.overviewPitch = 0.52;
      } else if (ovPreset === 'shrine') {
        this.overviewTarget.set(1490, 42, 4);
        this.overviewDist = 135;
        this.overviewYaw = -0.58;
        this.overviewPitch = 0.5;
      } else if (ovPreset === 'blackwater') {
        this.overviewTarget.set(1660, 28, 18);
        this.overviewDist = 128;
        this.overviewYaw = -0.52;
        this.overviewPitch = 0.46;
      } else if (ovPreset === 'canopy') {
        this.overviewTarget.set(1855, 58, 24);
        this.overviewDist = 132;
        this.overviewYaw = -0.62;
        this.overviewPitch = 0.48;
      } else if (ovPreset === 'heartwood') {
        this.overviewTarget.set(2018, 64, 24);
        this.overviewDist = 110;
        this.overviewYaw = -0.48;
        this.overviewPitch = 0.44;
      }
    }
    const wpParam = qParams.get('wp');
    const wp = wpParam ? ALL_WORLD_WAYPOINTS.find((w) => w.id === wpParam) : undefined;
    if (wp) {
      this.player.x = wp.x;
      this.player.y = wp.y;
      this.player.z = wp.z;
      this.player.yaw = wp.yaw;
      this.player.groundY = wp.y;
      this.followCam.yaw = wp.yaw === 0 ? Math.PI : wp.yaw === Math.PI ? 0 : wp.yaw + Math.PI;
      if ('isShowcase' in wp && wp.isShowcase) {
        this.followCam.pitch = 0.08;
        this.followCam.baseDistance = 9.0;
        this.followCam.currentSafeDistance = 9.0;
      }
      const wpCp = ALL_AURELION_CHECKPOINTS.find((c) => c.id === `cp_${wp.id}`);
      if (wpCp) setActiveCheckpoint(this.lifeState, wpCp, false);
    }
    this.hero = createLiveHero('laringa', !this.isSoftwareGl, this.player.yaw);
    this.hero.root.position.set(this.player.x, this.player.y, this.player.z);
    this.hero.root.rotation.y = this.player.yaw;
    this.scene.add(this.hero.root);
    this.remoteHeroes = new RemoteHeroManager(!this.isSoftwareGl);
    this.scene.add(this.remoteHeroes.group);

    // Full-sized ground-based supernatural white tiger companion: Byakko (Stage 1 Dormant)
    this.byakkoState = createInitialByakkoState(
      this.player.x,
      this.player.y,
      this.player.z,
      this.player.yaw
    );
    this.byakko = buildByakko();
    this.byakko.root.scale.setScalar(BYAKKO_SCALE);
    this.byakko.root.position.set(this.byakkoState.x, this.byakkoState.y, this.byakkoState.z);
    this.byakko.root.rotation.y = this.byakkoState.yaw;
    this.byakko.setForm('stage1_dormant', true);
    this.byakko.setPose(this.byakkoState.pose, true);
    this.byakko.setExpression(this.byakkoState.expression, true);
    this.byakko.root.traverse((obj) => {
      const m = obj as THREE.Mesh;
      if (!m.isMesh) return;
      const mat = Array.isArray(m.material) ? m.material[0] : m.material;
      if (mat instanceof THREE.MeshBasicMaterial || mat?.blending === THREE.AdditiveBlending) {
        m.castShadow = false;
        m.receiveShadow = false;
      } else {
        m.castShadow = !this.isSoftwareGl;
        m.receiveShadow = !this.isSoftwareGl;
      }
    });
    this.scene.add(this.byakko.root);
    this.combatVfx.group.visible = this.phase !== 'title';
    this.scene.add(this.combatVfx.group);

    // Pooled atmospheric embers & dust motes (controlled count for Android perf)
    const ashCount = 72;
    this.ashPositions = new Float32Array(ashCount * 3);
    this.ashSpeeds = new Float32Array(ashCount);
    for (let i = 0; i < ashCount; i++) {
      this.ashPositions[i * 3] = (Math.random() - 0.5) * 26;
      this.ashPositions[i * 3 + 1] = 0.4 + Math.random() * 8.5;
      this.ashPositions[i * 3 + 2] = (Math.random() - 0.5) * 26 - 1.5;
      this.ashSpeeds[i] = 0.22 + Math.random() * 0.45;
    }
    this.ashGeo = new THREE.BufferGeometry();
    this.ashGeo.setAttribute('position', new THREE.BufferAttribute(this.ashPositions, 3));
    const ashMat = new THREE.PointsMaterial({
      map: this.textures.emberSprite,
      color: 0xffb36c,
      size: 0.22,
      transparent: true,
      opacity: 0.52,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.ashPoints = new THREE.Points(this.ashGeo, ashMat);
    this.ashPoints.frustumCulled = false;
    this.scene.add(this.ashPoints);

    // Pooled jump/landing stone dust burst
    const dustCount = 24;
    this.dustPositions = new Float32Array(dustCount * 3);
    for (let i = 0; i < dustCount; i++) {
      this.dustPool.push({
        active: false,
        x: 0,
        y: -50,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        life: 0,
        maxLife: 0.5,
      });
      this.dustPositions[i * 3 + 1] = -50;
    }
    this.dustGeo = new THREE.BufferGeometry();
    this.dustGeo.setAttribute('position', new THREE.BufferAttribute(this.dustPositions, 3));
    const dustMat = new THREE.PointsMaterial({
      color: 0xa69f92,
      size: 0.34,
      transparent: true,
      opacity: 0.48,
      depthWrite: false,
    });
    this.dustPoints = new THREE.Points(this.dustGeo, dustMat);
    this.dustPoints.frustumCulled = false;
    this.scene.add(this.dustPoints);

    // Set initial camera coordinates and region visibility/lights immediately so frame 0 is perfectly framed
    this.snapCamera();
    this.updateRegionVisibilityAndLights(0);
    applyHeroWorldMotion(this.hero, this.player, 0, 0.016);
    this.syncBodyDataset();
    this.emitHud();

    // Compile shaders once on hardware GPU
    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.attachEvents();
    this.startLoop();
  }

  private syncBodyDataset(): void {
    document.body.dataset.state = this.phase;
    document.body.dataset.locomotion = this.player.locomotion;
    document.body.dataset.pos = `${this.player.x.toFixed(2)},${this.player.y.toFixed(2)},${this.player.z.toFixed(2)}`;
    document.body.dataset.camYaw = this.followCam.yaw.toFixed(2);
    document.body.dataset.camPitch = ((this.followCam.pitch * 180) / Math.PI).toFixed(1);
    document.body.dataset.camDist = this.followCam.currentSafeDistance.toFixed(2);
    const resolvedZone =
      (this.player.x >= 2110 ? getCSZoneName(this.player.x, this.player.y, this.player.z) : null) ??
      getSF5ZoneName(this.player.x, this.player.y, this.player.z) ??
      getShadowForestZoneName(this.player.x, this.player.y, this.player.z) ??
      getVillageZoneName(this.player.x, this.player.y, this.player.z) ??
      this.coastalWorld.getZoneLabel(this.player.x, this.player.y, this.player.z);
    document.body.dataset.world =
      this.player.x >= 2110
        ? 'aurelion_cursed_swamp'
        : this.player.x >= 1216
          ? 'aurelion_shadow_forest_sf5'
          : this.player.x >= 348
            ? 'aurelion_shadow_forest'
            : this.player.x >= 96
              ? 'aurelion_village'
              : 'aurelion_coastal';
    document.body.dataset.cameraMode = this.cameraMode;
    document.body.dataset.zone = resolvedZone;
    document.body.dataset.shards = `${this.shardsCollected}/${SHARD_PLACEMENTS.length}`;
    document.body.dataset.hero = this.activeHeroId;
    document.body.dataset.heroForm = this.hero.rig.getForm();
    document.body.dataset.heroPose = this.hero.rig.getPose();
    document.body.dataset.companion = 'byakko';
    document.body.dataset.byakkoStage = this.byakkoState.stage;
    document.body.dataset.byakkoMode = this.byakkoState.mode;
    document.body.dataset.byakkoPose = this.byakkoState.pose;
    document.body.dataset.byakkoExpr = this.byakkoState.expression;
    document.body.dataset.byakkoPos = `${this.byakkoState.x.toFixed(2)},${this.byakkoState.y.toFixed(2)},${this.byakkoState.z.toFixed(2)}`;
    document.body.dataset.byakkoDist = Math.hypot(
      this.player.x - this.byakkoState.x,
      this.player.z - this.byakkoState.z
    ).toFixed(2);
    document.body.dataset.byakkoScale = BYAKKO_SCALE.toFixed(2);
    document.body.dataset.hp = `${Math.round(this.heroCombat.hp)}/${this.heroCombat.maxHp}`;
    document.body.dataset.shield = `${Math.round(this.heroCombat.shield)}`;
    document.body.dataset.energy = `${Math.round(this.heroCombat.energy)}/${this.heroCombat.maxEnergy}`;
    document.body.dataset.ultimate = `${Math.round(this.heroCombat.ultimate)}/${this.heroCombat.maxUltimate}`;
    document.body.dataset.charging = this.heroCombat.isCharging ? `${this.heroCombat.chargeLevel}` : '0';
    document.body.dataset.combo = `${this.heroCombat.comboIndex}`;
    document.body.dataset.combatAction = this.heroCombat.activeActionId || 'none';
    const aliveEnemies = this.countAliveEnemies();
    document.body.dataset.enemiesAlive = `${aliveEnemies}/${this.combatWorld.enemies.length}`;
    document.body.dataset.enemiesDefeated = `${this.heroCombat.enemiesDefeatedTotal}`;
    document.body.dataset.coastalWaypoints = `${ALL_WORLD_WAYPOINTS.length}`;
    document.body.dataset.parkourMode = this.parkourState.mode;
    document.body.dataset.parkourAnchor = this.parkourState.anchorId ?? 'none';
    document.body.dataset.parkourProgress = this.parkourState.progress.toFixed(2);
    document.body.dataset.capsuleH = this.parkourState.capsuleHeight.toFixed(2);
    document.body.dataset.parkourStamina = `${Math.round(this.parkourState.stamina)}`;
    document.body.dataset.mobileControls = this.touchControlsVisible ? '1' : '0';
    document.body.dataset.lifeStatus = this.lifeState.status;
    document.body.dataset.checkpoint = this.lifeState.activeCheckpointId;
    document.body.dataset.deathCount = `${this.lifeState.deathCount}`;
    document.body.dataset.fallDist = this.lifeState.lastFallDistance.toFixed(2);
  }

  private emitHud(): void {
    const zoneName =
      (this.player.x >= 2110 ? getCSZoneName(this.player.x, this.player.y, this.player.z) : null) ??
      getSF5ZoneName(this.player.x, this.player.y, this.player.z) ??
      getShadowForestZoneName(this.player.x, this.player.y, this.player.z) ??
      getVillageZoneName(this.player.x, this.player.y, this.player.z) ??
      this.coastalWorld.getZoneLabel(this.player.x, this.player.y, this.player.z);
    this.discoveredZones.add(zoneName);
    const compPrompt =
      this.phase === 'playing'
        ? getByakkoPrompt(this.byakkoState, this.player)
        : null;
    const kSum = computeKingdomSummary(this.kingdomState);
    const cell = getCellCoord(this.player.x, this.player.z);

    this.onHudUpdate({
      phase: this.phase,
      locomotion: this.player.locomotion,
      speed: this.player.moveSpeed,
      grounded: this.player.grounded,
      muted: this.audio.isMuted(),
      touchControlsVisible: this.touchControlsVisible,
      zoneName,
      cameraMode: this.cameraMode,
      cameraZoomDistance: this.followCam.baseDistance,
      shardsCollected: this.shardsCollected,
      shardsTotal: SHARD_PLACEMENTS.length,
      discoveredZones: this.discoveredZones.size,
      zonesTotal: ALL_ZONE_NAMES.length,
      companionAction: compPrompt?.primaryLabel,
      companionCanRest: compPrompt?.canRest,
      companionResting: compPrompt?.resting,
      companionCanRoar: compPrompt?.canRoar,
      activeHero: this.activeHeroId,
      questStage: kSum.currentStage,
      questTotal: kSum.totalStages,
      questObjective: 'Explore the Aurelion coastline, Crownwall Keep & Tidal Grotto',
      npcsHelped: 0,
      enemiesCleared: kSum.enemiesCleared,
      enemiesTotal: kSum.totalEnemies,
      palaceUnsealed: false,
      kingdomMapOpen: this.kingdomMapOpen,
      combat:
        this.phase === 'playing'
          ? {
              ...getHeroCombatHudSummary(this.heroCombat),
              finisherAvailable: Boolean(
                findEligibleFinisherTarget(this.heroCombat, this.player, this.combatWorld.enemies)
              ),
              enemiesAlive: this.countAliveEnemies(),
              enemiesTotal: this.combatWorld.enemies.length,
              enemiesDefeatedTotal: this.heroCombat.enemiesDefeatedTotal,
              ultimateActive: this.heroCombat.ultimateFormTimer > 0,
            }
          : undefined,
      damagePopups: this.phase === 'playing' ? this.damagePopups : undefined,
      aurelion: {
        regionName: zoneName,
        activeCellKey: cell.key,
        roadLoaded: false,
        villageLoaded: false,
        courtyardLoaded: false,
        shelterTier: 1,
        survivors: 0,
        maxSurvivors: 0,
        villagePuzzlesSolved: 0,
        rcPuzzlesSolved: 0,
        rcRelicsFound: 0,
        rcTabletsFound: 0,
        rcNpcsMet: 0,
        rcCryptUnlocked: false,
        rcShortcutDropped: false,
        discoveredWaystones: [],
      },
      life: {
        status: this.lifeState.status,
        causeOfDeath: this.lifeState.causeOfDeath,
        activeCheckpointId: this.lifeState.activeCheckpointId,
        activeCheckpointName:
          COASTAL_CHECKPOINTS.find((c) => c.id === this.lifeState.activeCheckpointId)?.name ??
          'Moonlit Landing',
        unlockedCount: this.lifeState.unlockedCheckpoints.length,
        totalCheckpoints: COASTAL_CHECKPOINTS.length,
        lastFallDistance: this.lifeState.lastFallDistance,
        noticeText: this.lifeState.noticeText,
        respawnTimer: this.lifeState.respawnTimer,
      },
      parkour: {
        mode: this.parkourState.mode,
        stamina: this.parkourState.stamina,
        maxStamina: this.parkourState.maxStamina,
      },
    });
  }

  private spawnDustBurst(x: number, y: number, z: number, count: number, strength: number): void {
    for (let i = 0; i < count; i++) {
      const p = this.dustPool[this.dustCursor];
      this.dustCursor = (this.dustCursor + 1) % this.dustPool.length;
      const a = Math.random() * Math.PI * 2;
      const spd = (0.7 + Math.random() * 1.6) * strength;
      p.active = true;
      p.x = x + Math.cos(a) * 0.25;
      p.y = y + 0.08;
      p.z = z + Math.sin(a) * 0.25;
      p.vx = Math.cos(a) * spd;
      p.vy = (0.8 + Math.random() * 1.2) * strength;
      p.vz = Math.sin(a) * spd;
      p.life = 0;
      p.maxLife = 0.35 + Math.random() * 0.25;
    }
  }

  private computeDesiredCamera(outPos: THREE.Vector3, outLook: THREE.Vector3, dt: number): void {
    if (this.phase === 'title') {
      // Cinematic low-horizon coastal vista framing moonlit sky & sea stacks behind the citadel
      outLook.set(-2, 12.0, -14);
      const yaw = this.titleOrbitYaw + Math.sin(this.elapsedTime * 0.08) * 0.14;
      const dist = 104;
      const pitch = 0.34;
      outPos.set(
        outLook.x + Math.sin(yaw) * Math.cos(pitch) * dist,
        outLook.y + Math.sin(pitch) * dist,
        outLook.z + Math.cos(yaw) * Math.cos(pitch) * dist
      );
      return;
    }

    if (this.cameraMode === 'overview') {
      // High-angle isometric / top-down world overview suitable for full coastline inspection
      outLook.copy(this.overviewTarget);
      const cp = Math.cos(this.overviewPitch);
      outPos.set(
        outLook.x + Math.sin(this.overviewYaw) * cp * this.overviewDist,
        outLook.y + Math.sin(this.overviewPitch) * this.overviewDist,
        outLook.z + Math.cos(this.overviewYaw) * cp * this.overviewDist
      );
      return;
    }

    // Elevated third-person action-adventure follow camera with real raycast obstacle collision
    const inGrotto =
      this.player.x >= 11.5 &&
      this.player.x <= 30.5 &&
      this.player.z >= 16.0 &&
      this.player.z <= 29.0 &&
      this.player.y <= 4.2;
    const inUnderground =
      this.player.y < 18.2 &&
      this.player.x >= 244 &&
      this.player.x <= 320 &&
      this.player.z >= -45 &&
      this.player.z <= 28;
    const inSF5Cloister =
      this.player.x >= 1313 &&
      this.player.x <= 1366 &&
      this.player.z >= 39.2 &&
      this.player.z <= 46.2;
    const inSF5Shrine =
      this.player.x >= 1437 &&
      this.player.x <= 1524 &&
      this.player.z >= -12.5 &&
      this.player.z <= 12.5;
    const inSF5Heartwood =
      this.player.x >= 1982 &&
      this.player.x <= 2054 &&
      this.player.z >= -12 &&
      this.player.z <= 60;
    const inCS = this.player.x >= 2110;
    const ceilingY = inCS
      ? 92.0
      : inGrotto
        ? 6.0
        : inUnderground
          ? 16.8
          : inSF5Cloister
            ? 49.5
            : inSF5Shrine
              ? 54.5
              : inSF5Heartwood
                ? 94.0
                : null;

    const camQueryR = Math.max(14, this.followCam.baseDistance + 10);
    const camBoxes = this.boxColliderGrid.queryRadiusInto(
      this.player.x,
      this.player.z,
      camQueryR,
      this.nearbyCamBoxesScratch
    );
    const camCyls = this.cylinderColliderGrid.queryRadiusInto(
      this.player.x,
      this.player.z,
      camQueryR,
      this.nearbyCamCylindersScratch
    );
    const camRes = stepFollowDistance(
      this.followCam,
      this.player,
      dt,
      camBoxes,
      camCyls,
      {
        useCoastalMode: true,
        extraGroundY: sampleAllAurelionWalkableY,
        ceilingY,
        minSafeDistance: inGrotto || inUnderground ? 2.4 : 2.8,
        lookAheadScale: inGrotto || inUnderground ? 1.8 : 3.0,
        pivotOffsetY: this.parkourState.cameraPivotOffsetY,
        distanceOffset: this.parkourState.cameraDistOffset,
      }
    );

    outPos.set(camRes.targetPos.x, camRes.targetPos.y, camRes.targetPos.z);
    outLook.set(camRes.lookAt.x, camRes.lookAt.y, camRes.lookAt.z);
  }

  private snapCamera(): void {
    this.computeDesiredCamera(this.camCurrentPos, this.camCurrentLook, 0.016);
    this.camera.position.copy(this.camCurrentPos);
    this.camera.lookAt(this.camCurrentLook);
    if (this.globalLightPool.length > 0) {
      this.updateRegionVisibilityAndLights(this.elapsedTime);
    }
  }

  private handleKeyDown = (e: KeyboardEvent) => {
    const code = e.code;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) {
      e.preventDefault();
    }

    if (this.phase === 'title') {
      if (code === 'Enter' || code === 'Space') {
        this.start();
      }
      return;
    }

    if (code === 'Escape' || code === 'KeyP') {
      if (this.phase === 'playing') this.pause();
      else if (this.phase === 'paused') this.resume();
      return;
    }

    if (code === 'KeyM') {
      this.toggleMute();
      return;
    }

    if ((code === 'KeyN' || code === 'Tab') && this.phase === 'playing') {
      e.preventDefault();
      this.toggleKingdomMap();
      return;
    }

    if (code === 'KeyR' && this.phase === 'playing') {
      this.resetPlayer();
      return;
    }

    if ((code === 'KeyV' || code === 'KeyO') && this.phase === 'playing') {
      this.toggleCameraMode();
      return;
    }

    if (code === 'KeyE' && this.phase === 'playing') {
      this.interact();
      return;
    }

    if (code === 'KeyF' && this.phase === 'playing') {
      this.callOrGreetByakko();
      return;
    }

    if (code === 'KeyG' && this.phase === 'playing') {
      this.toggleByakkoRest();
      return;
    }

    if (code === 'KeyH' && this.phase === 'playing') {
      this.roarByakko();
      return;
    }

    // Desktop combat bindings sharing the single combat controller with mobile touch controls
    if (this.phase === 'playing' && !this.kingdomMapOpen && !this.dev.minimapExpanded) {
      if (code === 'KeyJ' && !e.repeat) {
        this.attackPress();
        return;
      }
      if (code === 'KeyZ' && !e.repeat) {
        this.triggerCleave();
        return;
      }
      if (code === 'KeyK' && !e.repeat) {
        this.useCombatAbility('dodge');
        return;
      }
      if (code === 'Digit1' && !e.repeat) {
        this.useCombatAbility('skill1');
        return;
      }
      if (code === 'Digit2' && !e.repeat) {
        this.useCombatAbility('skill2');
        return;
      }
      if (code === 'Digit3' && !e.repeat) {
        this.useCombatAbility('special');
        return;
      }
      if (code === 'Digit4' && !e.repeat) {
        this.useCombatAbility('ultimate');
        return;
      }
    }

    if (!this.keys.has(code) && code === 'Space') {
      this.jumpQueued = true;
    }
    if (
      !this.keys.has(code) &&
      code === 'KeyC' &&
      this.phase === 'playing' &&
      !(this.devAvailable && (this.dev.freeFly || this.dev.freeCamera))
    ) {
      this.crouchSlideQueued = true;
    }
    const canQueueParkourAction =
      this.phase === 'playing' &&
      !(this.devAvailable && (this.dev.freeFly || this.dev.freeCamera));
    if (code === 'KeyX' && !e.repeat) {
      setKeyXState(this.actionInput, true, canQueueParkourAction);
    }
    if (code === 'KeyQ' && !e.repeat) {
      setKeyQState(this.actionInput, true, canQueueParkourAction);
    }
    this.keys.add(code);
  };

  private handleKeyUp = (e: KeyboardEvent) => {
    if (e.code === 'KeyJ') {
      this.attackRelease();
    } else if (e.code === 'KeyX') {
      setKeyXState(this.actionInput, false, false);
    } else if (e.code === 'KeyQ') {
      setKeyQState(this.actionInput, false, false);
    }
    this.keys.delete(e.code);
  };

  private handleBlur = () => {
    this.keys.clear();
    this.virtualMove.right = 0;
    this.virtualMove.forward = 0;
    this.virtualJumpHeld = false;
    this.virtualSprintHeld = false;
    this.virtualCrouchSlideHeld = false;
    resetParkourActionInputs(this.actionInput);
    this.activePointerId = null;
    this.attackCancel();
  };

  private handlePointerDown = (e: PointerEvent) => {
    // Allow orbiting camera on pointer drag directly on canvas.
    // On touch devices, restrict single-finger camera drag to the right side so it never interferes with the left joystick.
    if (e.target !== this.renderer.domElement) return;
    if (e.pointerType === 'touch') {
      this.activeTouchPoints.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (this.activeTouchPoints.size === 2) {
        const pts = [...this.activeTouchPoints.values()];
        this.lastPinchDistance = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
        this.activePointerId = null;
        return;
      }
      if (e.clientX < window.innerWidth * 0.42) return;
    }
    this.audio.unlock();
    const canQueueRightClick =
      this.phase === 'playing' &&
      !(this.devAvailable && (this.dev.freeFly || this.dev.freeCamera));
    if (
      handleRightClickDown(
        this.actionInput,
        e.pointerId,
        e.button,
        e.pointerType,
        canQueueRightClick
      )
    ) {
      this.renderer.domElement.setPointerCapture?.(e.pointerId);
      return;
    }
    if (this.activePointerId !== null) return;
    this.activePointerId = e.pointerId;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
    this.renderer.domElement.setPointerCapture?.(e.pointerId);
  };

  private handlePointerMove = (e: PointerEvent) => {
    if (e.pointerType === 'touch' && this.activeTouchPoints.has(e.pointerId)) {
      this.activeTouchPoints.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (this.activeTouchPoints.size === 2) {
        const pts = [...this.activeTouchPoints.values()];
        const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
        if (this.lastPinchDistance !== null && this.cameraMode !== 'overview') {
          const delta = (this.lastPinchDistance - dist) * 0.032;
          if (Math.abs(delta) > 0.01) {
            this.followCam.baseDistance = clampFollowDistance(this.followCam.baseDistance + delta);
            this.gameSettings.camera.zoomDistance = this.followCam.baseDistance;
            this.schedulePersistZoom();
          }
        }
        this.lastPinchDistance = dist;
        return;
      }
    }
    if (this.activePointerId !== e.pointerId) return;
    const dx = e.clientX - this.lastPointerX;
    const dy = e.clientY - this.lastPointerY;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;

    if (this.phase === 'title') {
      this.titleOrbitYaw = normalizeAngle(this.titleOrbitYaw - dx * 0.005);
      return;
    }

    if (this.cameraMode === 'overview') {
      this.overviewYaw = normalizeAngle(this.overviewYaw - dx * 0.006);
      this.overviewPitch = Math.max(0.35, Math.min(1.38, this.overviewPitch + dy * 0.005));
      return;
    }

    const baseSens = e.pointerType === 'touch' ? 0.0062 : 0.0052;
    const sens = baseSens * this.gameSettings.camera.sensitivity;
    const ySign = this.gameSettings.camera.invertY ? -1 : 1;
    if (this.devAvailable && this.dev.freeCamera) {
      this.dev.freeCam.yaw = normalizeAngle(this.dev.freeCam.yaw - dx * sens);
      this.dev.freeCam.pitch = Math.max(-1.25, Math.min(1.1, this.dev.freeCam.pitch - dy * sens * 0.72 * ySign));
      return;
    }
    this.followCam.yaw = normalizeAngle(this.followCam.yaw - dx * sens);
    this.followCam.pitch = Math.max(0.18, Math.min(1.12, this.followCam.pitch + dy * sens * 0.72 * ySign));
    this.followCam.manualCooldown = FOLLOW_CAMERA_MANUAL_COOLDOWN;
  };

  private handlePointerUp = (e: PointerEvent) => {
    if (e.pointerType === 'touch') {
      this.activeTouchPoints.delete(e.pointerId);
      if (this.activeTouchPoints.size < 2) {
        this.lastPinchDistance = null;
      }
    }
    const releasedRight = handleRightClickRelease(this.actionInput, e.pointerId, e.button);
    const releasedCam = this.activePointerId === e.pointerId;
    if (releasedCam) {
      this.activePointerId = null;
    }
    if (releasedRight || releasedCam) {
      try {
        this.renderer.domElement.releasePointerCapture?.(e.pointerId);
      } catch {
        // Ignore if capture already lost
      }
    }
  };

  private handleWindowPointerUp = (e: PointerEvent) => {
    if (e.pointerType === 'touch') {
      this.activeTouchPoints.delete(e.pointerId);
      if (this.activeTouchPoints.size < 2) {
        this.lastPinchDistance = null;
      }
    }
    if (handleRightClickRelease(this.actionInput, e.pointerId, e.button)) {
      try {
        this.renderer.domElement.releasePointerCapture?.(e.pointerId);
      } catch {
        // Ignore if capture already lost
      }
    }
  };

  private handleContextMenu = (e: MouseEvent) => {
    e.preventDefault();
  };

  private handleWheel = (e: WheelEvent) => {
    e.preventDefault();
    if (this.cameraMode === 'overview') {
      this.overviewDist = Math.max(42, Math.min(285, this.overviewDist + e.deltaY * 0.09));
      return;
    }
    this.adjustCameraZoom(e.deltaY * 0.008);
  };

  private schedulePersistZoom(): void {
    if (this.zoomPersistTimer !== null) {
      window.clearTimeout(this.zoomPersistTimer);
    }
    this.zoomPersistTimer = window.setTimeout(() => {
      this.zoomPersistTimer = null;
      saveGameSettings(this.gameSettings);
      this.emitHud();
    }, 180);
  }

  private attachEvents(): void {
    window.addEventListener('keydown', this.handleKeyDown, { passive: false });
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleBlur);
    window.addEventListener('pointerup', this.handleWindowPointerUp);
    window.addEventListener('pointercancel', this.handleWindowPointerUp);
    document.addEventListener('visibilitychange', this.handleBlur);

    const dom = this.renderer.domElement;
    dom.addEventListener('pointerdown', this.handlePointerDown);
    dom.addEventListener('pointermove', this.handlePointerMove);
    dom.addEventListener('pointerup', this.handlePointerUp);
    dom.addEventListener('pointercancel', this.handlePointerUp);
    dom.addEventListener('contextmenu', this.handleContextMenu);
    dom.addEventListener('wheel', this.handleWheel, { passive: false });

    this.resizeObserver = new ResizeObserver(() => {
      const w = Math.max(1, this.container.clientWidth);
      const h = Math.max(1, this.container.clientHeight);
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(w, h);
      if (!this.disposed) {
        this.renderer.render(this.scene, this.camera);
      }
    });
    this.resizeObserver.observe(this.container);
  }

  private detachEvents(): void {
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleBlur);
    window.removeEventListener('pointerup', this.handleWindowPointerUp);
    window.removeEventListener('pointercancel', this.handleWindowPointerUp);
    document.removeEventListener('visibilitychange', this.handleBlur);

    const dom = this.renderer.domElement;
    dom.removeEventListener('pointerdown', this.handlePointerDown);
    dom.removeEventListener('pointermove', this.handlePointerMove);
    dom.removeEventListener('pointerup', this.handlePointerUp);
    dom.removeEventListener('pointercancel', this.handlePointerUp);
    dom.removeEventListener('contextmenu', this.handleContextMenu);
    dom.removeEventListener('wheel', this.handleWheel);
    dom.removeEventListener('webglcontextlost', this.contextLostHandler);
    dom.removeEventListener('webglcontextrestored', this.contextRestoredHandler);

    this.resizeObserver?.disconnect();
    this.resizeObserver = null;
  }

  // Public API for React HUD & Mobile Controls
  public start(): void {
    this.audio.unlock();
    this.phase = 'playing';
    this.keys.clear();
    this.jumpQueued = false;
    const atCoastalSpawn = Math.hypot(this.player.x, this.player.z) < 60;
    if (atCoastalSpawn) {
      this.followCam.yaw = 0; // Elevated behind Kael facing the archway & distant citadel
    }
    this.followCam.pitch = this.player.x >= 1216 ? 0.34 : FOLLOW_CAMERA_DEFAULT_PITCH;
    this.followCam.baseDistance = clampFollowDistance(
      this.gameSettings.camera.zoomDistance ?? FOLLOW_CAMERA_DEFAULT_DIST
    );
    this.followCam.currentSafeDistance = this.followCam.baseDistance;
    this.followCam.sprintOffset = 0;
    this.followCam.manualCooldown = 0;
    this.snapCamera();
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    this.renderer.domElement.focus?.();
    this.syncBodyDataset();
    this.emitHud();
  }

  public pause(): void {
    if (this.phase !== 'playing') return;
    this.phase = 'paused';
    this.keys.clear();
    this.virtualMove.right = 0;
    this.virtualMove.forward = 0;
    this.virtualJumpHeld = false;
    this.syncBodyDataset();
    this.emitHud();
  }

  public resume(): void {
    if (this.phase !== 'paused') return;
    this.phase = 'playing';
    this.keys.clear();
    this.renderer.domElement.focus?.();
    this.syncBodyDataset();
    this.emitHud();
  }

  public returnToTitle(): void {
    this.phase = 'title';
    this.resetPlayer(true);
    this.titleOrbitYaw = 0.36;
    this.syncBodyDataset();
    this.emitHud();
  }

  public toggleCameraMode(): void {
    this.cameraMode = this.cameraMode === 'gameplay' ? 'overview' : 'gameplay';
    this.snapCamera();
    this.syncBodyDataset();
    this.emitHud();
  }

  public teleportCoastalWaypoint(waypointId: string): void {
    const wp = ALL_WORLD_WAYPOINTS.find((w) => w.id === waypointId);
    if (!wp) return;
    this.cameraMode = 'gameplay';
    const wpCp = ALL_AURELION_CHECKPOINTS.find((c) => c.id === `cp_${wp.id}`);
    if (wpCp) setActiveCheckpoint(this.lifeState, wpCp, true);
    resetParkourState(this.parkourState);
    this.lifeState.status = 'alive';
    this.lifeState.causeOfDeath = null;
    this.lifeState.respawnTimer = 0;
    this.lifeState.isAirborne = false;
    this.lifeState.fallApexY = wp.y;
    this.lifeState.submergedTimer = 0;
    this.teleportAurelionCoords(wp.x, wp.y, wp.z, wp.yaw);
  }

  public resetPlayer(toOrigin = false): void {
    const target = toOrigin
      ? { x: COASTAL_SPAWN.x, y: COASTAL_SPAWN.y, z: COASTAL_SPAWN.z, yaw: COASTAL_SPAWN.yaw }
      : getActiveRespawnPoint(this.lifeState);
    if (toOrigin) {
      this.lifeState = createInitialLifeState({
        id: 'cp_landing',
        x: COASTAL_SPAWN.x,
        y: COASTAL_SPAWN.y,
        z: COASTAL_SPAWN.z,
        yaw: COASTAL_SPAWN.yaw,
      });
    } else {
      resetPlayerToPoint(this.player, this.lifeState, target);
    }
    this.player = {
      ...createInitialPlayerState(),
      x: target.x,
      y: target.y,
      z: target.z,
      yaw: target.yaw,
      groundY: target.y,
    };
    resetParkourState(this.parkourState);
    this.heroCombat.hp = this.heroCombat.maxHp;
    this.heroCombat.shield = 0;
    this.heroCombat.shieldTimer = 0;
    cancelAttackCharge(this.heroCombat);
    this.hero.root.position.set(this.player.x, this.player.y, this.player.z);
    this.hero.root.rotation.y = this.player.yaw;
    this.byakkoState = createInitialByakkoState(
      this.player.x,
      this.player.y,
      this.player.z,
      this.player.yaw
    );
    this.byakko.root.position.set(this.byakkoState.x, this.byakkoState.y, this.byakkoState.z);
    this.byakko.root.rotation.set(0, this.byakkoState.yaw, 0);
    this.byakko.setPose(this.byakkoState.pose, true);
    this.byakko.setExpression(this.byakkoState.expression, true);
    this.cameraMode = 'gameplay';
    this.followCam.yaw = target.yaw === 0 ? Math.PI : target.yaw === Math.PI ? 0 : target.yaw + Math.PI;
    this.followCam.pitch = 0.44;
    this.followCam.baseDistance = clampFollowDistance(
      this.gameSettings.camera.zoomDistance ?? FOLLOW_CAMERA_DEFAULT_DIST
    );
    this.followCam.currentSafeDistance = this.followCam.baseDistance;
    this.followCam.sprintOffset = 0;
    this.followCam.manualCooldown = 0;
    this.snapCamera();
    this.syncBodyDataset();
    this.emitHud();
  }

  public applyGameSettings(next: GameSettings): void {
    this.gameSettings = next;
    this.followCam.baseDistance = clampFollowDistance(next.camera.zoomDistance);
    this.audio.setMuted(next.audio.muted);
    this.audio.setMasterVolume(next.audio.masterVolume);

    if (next.controls.touchControlsMode === 'always') {
      this.touchControlsVisible = true;
    } else if (next.controls.touchControlsMode === 'off') {
      this.touchControlsVisible = false;
    } else {
      this.touchControlsVisible =
        window.matchMedia?.('(pointer: coarse)').matches || window.innerWidth <= 1024;
    }

    if (!this.isSoftwareGl) {
      const dpr = Math.min(window.devicePixelRatio || 1, next.graphics.pixelRatioCap);
      this.renderer.setPixelRatio(dpr);
      this.renderer.shadowMap.enabled = next.graphics.shadowsEnabled;
      this.keyLight.castShadow = next.graphics.shadowsEnabled;
    }

    this.renderer.toneMappingExposure = computeToneExposureFromGamma(0.96, next.colorGrading.gamma);
    this.renderer.domElement.style.filter = buildColorGradingCssFilter(next.colorGrading);
    this.emitHud();
  }

  public adjustCameraZoom(delta: number): number {
    const next = clampFollowDistance(this.followCam.baseDistance + delta);
    this.followCam.baseDistance = next;
    this.gameSettings.camera.zoomDistance = next;
    this.schedulePersistZoom();
    return next;
  }

  public toggleMute(): void {
    this.audio.unlock();
    this.audio.toggleMute();
    this.emitHud();
  }

  public toggleTouchControls(): void {
    this.touchControlsVisible = !this.touchControlsVisible;
    this.emitHud();
  }

  public toggleKingdomMap(): void {
    this.kingdomMapOpen = !this.kingdomMapOpen;
    if (this.kingdomMapOpen) {
      this.keys.clear();
      this.virtualMove.right = 0;
      this.virtualMove.forward = 0;
    }
    this.emitHud();
  }

  public getMapInfo(): {
    completedStage: number;
    playerX: number;
    playerZ: number;
  } {
    return {
      completedStage: this.kingdomState.completedStage,
      playerX: this.player.x,
      playerZ: this.player.z,
    };
  }

  // ---- Developer Mode Public API (hidden/disabled in production unless ?dev=1) ----
  public isDevAvailable(): boolean {
    return this.devAvailable;
  }

  public getDevState(): DevModeState {
    return this.dev;
  }

  public getDevLiveTelemetry(): {
    x: number;
    y: number;
    z: number;
    yaw: number;
    zone: string;
    nearestCheckpoint: DevLocationMarker;
    preventedFalls: number;
    npcs: Array<{ x: number; z: number; name: string; restored: boolean }>;
    enemies: Array<{ x: number; z: number; name: string; defeated: boolean }>;
    completedStage: number;
    freeCamX: number;
    freeCamY: number;
    freeCamZ: number;
  } {
    const x = this.player.x;
    const y = this.player.y;
    const z = this.player.z;
    return {
      x,
      y,
      z,
      yaw: this.player.yaw,
      zone: getZoneLabel(x, y, z),
      nearestCheckpoint: findNearestCheckpoint(x, y, z),
      preventedFalls: this.dev.preventedFalls,
      npcs: KINGDOM_NPCS.map((n) => ({
        x: n.x,
        z: n.z,
        name: n.name,
        restored: this.kingdomState.completedStage >= n.restoredStage,
      })),
      enemies: KINGDOM_ENEMIES.map((e) => {
        const rt = this.kingdomState.enemies[e.id];
        return {
          x: rt ? rt.x : e.x,
          z: rt ? rt.z : e.z,
          name: e.name,
          defeated: Boolean(rt?.defeated),
        };
      }),
      completedStage: this.kingdomState.completedStage,
      freeCamX: this.dev.freeCam.x,
      freeCamY: this.dev.freeCam.y,
      freeCamZ: this.dev.freeCam.z,
    };
  }

  public toggleDevPanel(): void {
    if (!this.devAvailable) return;
    this.dev.panelOpen = !this.dev.panelOpen;
    this.emitHud();
  }

  public toggleDevFlag(
    flag: 'noFallMode' | 'godMode' | 'freeFly' | 'freeCamera' | 'showMarkers' | 'showColliders' | 'showNpcMarkers' | 'disableFog' | 'minimapVisible' | 'minimapExpanded'
  ): void {
    if (!this.devAvailable) return;
    this.dev[flag] = !this.dev[flag];
    if (flag === 'freeCamera' && this.dev.freeCamera) {
      this.dev.freeFly = false;
      this.dev.freeCam.x = this.camera.position.x;
      this.dev.freeCam.y = this.camera.position.y;
      this.dev.freeCam.z = this.camera.position.z;
      this.dev.freeCam.yaw = this.followCam.yaw;
      this.dev.freeCam.pitch = -0.32;
    }
    if (flag === 'freeFly' && this.dev.freeFly) {
      this.dev.freeCamera = false;
    }
    if (flag === 'disableFog') {
      this.scene.fog = this.dev.disableFog ? null : this.defaultFog;
    }
    if (flag === 'showColliders') {
      this.syncColliderOverlay();
    }
    this.syncBodyDataset();
    this.emitHud();
  }

  public setDevSpeed(mult: number): void {
    if (!this.devAvailable) return;
    this.dev.speedMultiplier = Math.max(0.5, Math.min(4.0, mult));
    this.emitHud();
  }

  public setDevVertical(dir: number): void {
    if (!this.devAvailable) return;
    this.dev.verticalInput = dir;
  }

  public setMinimapZoom(nextZoom: number): void {
    this.dev.minimapZoom = Math.max(0.5, Math.min(3.5, nextZoom));
  }

  public teleportToLocation(loc: { x: number; y: number; z: number; yaw: number }): void {
    if (!this.devAvailable) return;
    this.dev.freeCamera = false;
    applySafeTeleport(this.dev, this.player, loc, TERRACE_ZONES);
    this.hero.root.position.set(this.player.x, this.player.y, this.player.z);
    this.hero.root.rotation.y = this.player.yaw;
    this.byakkoState = createInitialByakkoState(
      this.player.x,
      this.player.y,
      this.player.z,
      this.player.yaw
    );
    this.byakko.root.position.set(this.byakkoState.x, this.byakkoState.y, this.byakkoState.z);
    this.byakko.root.rotation.set(0, this.byakkoState.yaw, 0);
    this.followCam.yaw = loc.yaw === 0 ? Math.PI : loc.yaw === Math.PI ? 0 : loc.yaw + Math.PI;
    this.snapCamera();
    this.syncBodyDataset();
    this.emitHud();
  }

  public teleportBack(): void {
    if (!this.devAvailable || !this.dev.previousPosition) return;
    const prev = this.dev.previousPosition;
    this.teleportToLocation(prev);
  }

  public disableDevMode(): void {
    disableAllDevOverrides(this.dev);
    this.scene.fog = this.defaultFog;
    if (this.colliderOverlayGroup) {
      this.colliderOverlayGroup.visible = false;
    }
    const groundY = Math.max(0, this.player.groundY);
    if (this.player.y > groundY + 0.5) {
      this.player.grounded = false;
    }
    this.snapCamera();
    this.syncBodyDataset();
    this.emitHud();
  }

  // ---- Dev-only character testing switcher (Laringa / Mota Khassi / Chawn) ----
  public getActiveHeroId(): PlayableHeroId {
    return this.activeHeroId;
  }

  private setActiveHeroInternal(heroId: PlayableHeroId): void {
    if (!PLAYABLE_HERO_IDS.includes(heroId)) return;
    if (heroId === this.activeHeroId) return;

    this.scene.remove(this.hero.root);
    this.hero.dispose();

    this.activeHeroId = heroId;
    switchCombatHero(this.heroCombat, heroId);
    this.hero = createLiveHero(heroId, !this.isSoftwareGl, this.player.yaw);
    this.scene.add(this.hero.root);
    applyHeroWorldMotion(this.hero, this.player, this.elapsedTime, 0.016);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }
  }

  public switchDevHero(heroId: PlayableHeroId): void {
    if (!this.devAvailable) return;
    this.setActiveHeroInternal(heroId);
    this.syncBodyDataset();
    this.emitHud();
  }

  // ---- Real 3-Human-Player Co-op Session Integration ----
  public setCoopCallbacks(
    onState: ((state: Omit<CoopPlayerMotionState, 'playerId' | 'heroId' | 'timestamp'>) => void) | null,
    onAction: ((payload: CoopPlayerActionPayload) => void) | null,
    worldCallbacks?: {
      onEnemyDamage?: (payload: CoopEnemyDamageInput) => void;
      onEnemySyncBatch?: (enemies: CoopEnemySyncInput[]) => void;
      onPuzzleInteract?: (payload: CoopPuzzleInteractInput) => void;
      onCheckpointActivate?: (checkpointId: string) => void;
      onEncounterReset?: () => void;
    }
  ): void {
    this.coopOnStateCallback = onState;
    this.coopOnActionCallback = onAction;
    this.coopOnEnemyDamageCallback = worldCallbacks?.onEnemyDamage ?? null;
    this.coopOnEnemySyncCallback = worldCallbacks?.onEnemySyncBatch ?? null;
    this.coopOnPuzzleInteractCallback = worldCallbacks?.onPuzzleInteract ?? null;
    this.coopOnCheckpointCallback = worldCallbacks?.onCheckpointActivate ?? null;
    this.coopOnEncounterResetCallback = worldCallbacks?.onEncounterReset ?? null;
  }

  public beginCoopSession(
    localPlayerId: string,
    room: CoopRoomSnapshot
  ): void {
    const localSeat = room.players.find((p) => p.playerId === localPlayerId);
    if (!localSeat || !localSeat.heroId) return;

    const alreadyActive = this.coopActive && this.coopPlayerId === localPlayerId;
    this.coopActive = true;
    this.coopIsHost = room.hostPlayerId === localPlayerId;
    this.coopPlayerId = localPlayerId;
    this.coopStateSendAccum = 0;
    this.coopEnemySyncAccum = 0;

    if (this.activeHeroId !== localSeat.heroId) {
      this.setActiveHeroInternal(localSeat.heroId);
    }

    if (!alreadyActive) {
      // Stagger the 3 heroes slightly along the landing pier so they spawn side-by-side
      const slotOffset = (localSeat.slotIndex - 1) * 1.8;
      this.player.x = COASTAL_SPAWN.x + slotOffset;
      this.player.y = COASTAL_SPAWN.y;
      this.player.z = COASTAL_SPAWN.z;
      this.player.yaw = COASTAL_SPAWN.yaw;
      this.player.groundY = COASTAL_SPAWN.y;
      this.player.vx = 0;
      this.player.vy = 0;
      this.player.vz = 0;
    }

    this.remoteHeroes.syncRoster(room.players, localPlayerId);
    if (this.phase !== 'playing') {
      this.start();
    } else {
      this.syncBodyDataset();
      this.emitHud();
    }
    this.emitCoopMotionSnapshot();
  }

  public syncCoopRoster(players: readonly CoopPublicPlayer[], hostPlayerId?: string): void {
    if (!this.coopActive) return;
    if (hostPlayerId && this.coopPlayerId) {
      this.coopIsHost = hostPlayerId === this.coopPlayerId;
    }
    this.remoteHeroes.syncRoster(players, this.coopPlayerId);
  }

  public applyRemoteCoopStateBatch(states: readonly CoopPlayerMotionState[]): void {
    if (!this.coopActive) return;
    this.remoteHeroes.applyStateBatch(states, this.coopPlayerId);
  }

  public applyRemoteCoopAction(event: CoopRemoteActionEvent): void {
    if (!this.coopActive) return;
    this.remoteHeroes.applyRemoteAction(event, this.coopPlayerId);
  }

  public applyCoopWorldSnapshot(snapshot: CoopWorldSnapshot): void {
    if (!this.coopActive) return;
    for (const remoteEnemy of snapshot.enemies) {
      this.applyCoopEnemyState(remoteEnemy, false);
    }
    for (const puzzle of snapshot.puzzles) {
      this.coopPuzzleStates.set(puzzle.puzzleId, puzzle);
    }
    this.applyCoopCheckpointState(snapshot.checkpoint);
    this.emitHud();
  }

  public applyCoopEnemyState(enemyState: CoopEnemyState, flash = true): void {
    if (!this.coopActive) return;
    const local = this.combatWorld.enemies.find((e) => e.id === enemyState.enemyId);
    if (!local) return;
    local.hp = Math.max(0, Math.min(local.maxHp, enemyState.hp));
    if (enemyState.state === 'dead' || local.hp <= 0) {
      local.hp = 0;
      local.state = 'dead';
      local.vx = 0;
      local.vz = 0;
    } else if (!this.coopIsHost) {
      local.x = local.x + (enemyState.x - local.x) * 0.45;
      local.y = local.y + (enemyState.y - local.y) * 0.45;
      local.z = local.z + (enemyState.z - local.z) * 0.45;
      local.yaw = enemyState.yaw;
      local.state = enemyState.state;
    }
    if (flash && local.state !== 'dead') {
      local.hitFlashTimer = Math.max(local.hitFlashTimer, 0.14);
    }
  }

  public applyCoopEnemySyncBatch(enemies: readonly CoopEnemyState[]): void {
    if (!this.coopActive || this.coopIsHost) return;
    for (const e of enemies) {
      this.applyCoopEnemyState(e, false);
    }
  }

  public applyCoopPuzzleState(puzzle: CoopPuzzleState): void {
    if (!this.coopActive) return;
    this.coopPuzzleStates.set(puzzle.puzzleId, puzzle);
    this.emitHud();
  }

  public applyCoopCheckpointState(checkpoint: CoopCheckpointState): void {
    if (!this.coopActive) return;
    for (const cpId of checkpoint.unlockedCheckpointIds) {
      if (!this.lifeState.unlockedCheckpoints.includes(cpId)) {
        this.lifeState.unlockedCheckpoints.push(cpId);
      }
    }
    if (checkpoint.activeCheckpointId) {
      const cp = ALL_AURELION_CHECKPOINTS.find((c) => c.id === checkpoint.activeCheckpointId);
      if (cp) setActiveCheckpoint(this.lifeState, cp, false);
    }
  }

  public applyCoopEncounterReset(): void {
    if (!this.coopActive) return;
    respawnCourtyardEncounter(this.combatWorld);
    this.combatWorld.enemies.push(...createCursedSwampEnemies());
    this.emitHud();
  }

  public getSyncedPuzzleStates(): CoopPuzzleState[] {
    return Array.from(this.coopPuzzleStates.values());
  }

  public updateRemoteCoopPresence(playerId: string, status: CoopConnectionStatus): void {
    if (!this.coopActive) return;
    this.remoteHeroes.updatePresence(playerId, status, this.coopPlayerId);
  }

  public endCoopSession(): void {
    this.coopActive = false;
    this.coopIsHost = false;
    this.coopPlayerId = null;
    this.coopStateSendAccum = 0;
    this.coopEnemySyncAccum = 0;
    this.coopPuzzleStates.clear();
    this.remoteHeroes.clear();
    this.returnToTitle();
  }

  private emitCoopAction(action: CoopPlayerActionPayload['action'], extra?: Partial<CoopPlayerActionPayload>): void {
    if (!this.coopActive || !this.coopOnActionCallback) return;
    this.coopOnActionCallback({
      action,
      tick: this.simTickCounter,
      x: this.player.x,
      y: this.player.y,
      z: this.player.z,
      yaw: this.player.yaw,
      ...extra,
    });
  }

  private emitCoopMotionSnapshot(): void {
    if (!this.coopActive || !this.coopOnStateCallback) return;
    this.coopOnStateCallback({
      tick: this.simTickCounter,
      x: this.player.x,
      y: this.player.y,
      z: this.player.z,
      vx: this.player.vx,
      vy: this.player.vy,
      vz: this.player.vz,
      yaw: this.player.yaw,
      grounded: this.player.grounded,
      moveSpeed: this.player.moveSpeed,
      locomotion: this.player.locomotion,
      parkourMode: this.parkourState.mode,
      parkourProgress: this.parkourState.progress,
      anchorId: this.parkourState.anchorId,
      bodyPitch: this.parkourState.bodyPitch,
      bodyRoll: this.parkourState.bodyRoll,
      bodyOffsetY: this.parkourState.bodyOffsetY,
      shimmyDir: this.parkourState.shimmyDir,
      climbMoveY: this.parkourState.climbMoveY,
      swingAngle: this.parkourState.swingAngle,
      stamina: this.parkourState.stamina,
      maxStamina: this.parkourState.maxStamina,
      hp: this.heroCombat.hp,
      maxHp: this.heroCombat.maxHp,
      shield: this.heroCombat.shield,
      energy: this.heroCombat.energy,
      ultimate: this.heroCombat.ultimate,
      activeKind: this.heroCombat.activeKind,
      blockActive: this.heroCombat.blockActive,
      parryWindowActive: this.heroCombat.blockActive && this.heroCombat.parryWindowTimer > 0,
      counterReady: this.heroCombat.counterWindowTimer > 0,
      ultimateFormActive: this.heroCombat.ultimateFormTimer > 0,
      isCharging: this.heroCombat.isCharging,
      chargeLevel: this.heroCombat.chargeLevel,
      abilitySlot: this.heroCombat.activeAbilitySlot,
    });
  }

  private syncColliderOverlay(): void {
    if (!this.dev.showColliders) {
      if (this.colliderOverlayGroup) this.colliderOverlayGroup.visible = false;
      return;
    }
    if (!this.colliderOverlayGroup) {
      const grp = new THREE.Group();
      grp.name = 'dev_collider_wireframes';
      const lineMat = new THREE.LineBasicMaterial({ color: 0x3ef0a8, transparent: true, opacity: 0.52 });
      const activeBoxes = buildKingdomDynamicColliders(
        this.kingdomState,
        buildDynamicColliders(this.castleState, BOX_COLLIDERS)
      );
      for (const b of activeBoxes) {
        const w = Math.max(0.1, b.maxX - b.minX);
        const h = Math.max(0.1, b.maxY - b.minY);
        const d = Math.max(0.1, b.maxZ - b.minZ);
        const edgeGeo = new THREE.EdgesGeometry(new THREE.BoxGeometry(w, h, d));
        const seg = new THREE.LineSegments(edgeGeo, lineMat);
        seg.position.set((b.minX + b.maxX) * 0.5, (b.minY + b.maxY) * 0.5, (b.minZ + b.maxZ) * 0.5);
        grp.add(seg);
      }
      this.colliderOverlayGroup = grp;
      this.scene.add(grp);
    }
    this.colliderOverlayGroup.visible = true;
  }

  public setVirtualMove(right: number, forward: number): void {
    this.virtualMove.right = right;
    this.virtualMove.forward = forward;
  }

  public setVirtualJump(pressed: boolean): void {
    this.audio.unlock();
    if (pressed && !this.virtualJumpHeld) {
      this.jumpQueued = true;
    }
    this.virtualJumpHeld = pressed;
  }

  /** Future 4-finger mobile HUD action hooks (ready for Phase 2.5 customizable layout). */
  public setVirtualSprint(pressed: boolean): void {
    this.virtualSprintHeld = pressed;
  }

  public setVirtualCrouchSlide(pressed: boolean): void {
    if (pressed && !this.virtualCrouchSlideHeld) {
      this.crouchSlideQueued = true;
    }
    this.virtualCrouchSlideHeld = pressed;
  }

  public setVirtualParkour(pressed: boolean): void {
    setVirtualParkourState(this.actionInput, pressed);
  }

  public setVirtualBlock(pressed: boolean): void {
    setVirtualBlockState(this.actionInput, pressed);
  }

  /** Input state foundation for upcoming Block/Parry combat (SF-3). */
  public getBlockInputState(): { held: boolean; queued: boolean } {
    return {
      held: isBlockHeld(this.actionInput),
      queued: this.actionInput.blockQueued,
    };
  }

  /** Stable co-op player identity decoupled from rendering & local input (SF-1 foundation). */
  public getLocalPlayerIdentity(): PlayerIdentity {
    return createPlayerIdentity(this.coopPlayerId ?? 'local_player', this.activeHeroId, true);
  }

  public getLocalControlOwnership(): LocalControlOwnership {
    return createLocalControlOwnership(this.getLocalPlayerIdentity());
  }

  /** Serializable parkour snapshot reserved for future 3-human-player cooperative sync. */
  public getParkourNetworkFrame(playerId = this.coopPlayerId ?? 'local_player'): ParkourNetworkFrame {
    return serializeParkourNetworkFrame(playerId, this.simTickCounter, this.player, this.parkourState);
  }

  /** Authoritative-ready movement replication snapshot (SF-1 co-op compatibility foundation). */
  public getMovementReplicationSnapshot(): MovementReplicationSnapshot {
    const identity = this.getLocalPlayerIdentity();
    return serializeMovementSnapshot(
      identity,
      this.simTickCounter,
      this.player,
      this.parkourState,
      this.getParkourNetworkFrame(identity.playerId)
    );
  }

  public interact(): void {
    this.audio.unlock();
    const target = findNearestInteractable(this.player.x, this.player.y, this.player.z);
    if (target) {
      const res = activateInteractable(this.castleState, target);
      if (res.triggered) {
        if (res.kind === 'rune_reset') {
          this.audio.playMechanism(false);
        } else if (res.kind === 'coop_solved' || res.kind === 'rune_solved') {
          this.audio.playShardCollect();
        } else {
          this.audio.playMechanism(true);
        }
        this.spawnDustBurst(target.x, target.y + 0.6, target.z, 10, 1.1);
        if (this.coopActive && this.coopOnPuzzleInteractCallback) {
          this.coopOnPuzzleInteractCallback({
            puzzleId: target.id,
            action: res.kind,
            progress: res.kind === 'coop_solved' || res.kind === 'rune_solved' ? 1 : 0.5,
            solved: res.kind === 'coop_solved' || res.kind === 'rune_solved',
          });
        }
      }
      this.emitHud();
      return;
    }

    const kTarget = findNearestKingdomAction(this.kingdomState, this.player.x, this.player.y, this.player.z);
    if (kTarget) {
      const kRes = activateKingdomAction(this.kingdomState, kTarget);
      if (kRes.sound === 'success') {
        this.audio.playShardCollect();
      } else if (kRes.sound === 'blocked') {
        this.audio.playMechanism(false);
      } else {
        this.audio.playMechanism(true);
      }
      const px = kTarget.kind === 'enemy' ? kTarget.runtime.x : kTarget.def.x;
      const py = kTarget.kind === 'enemy' ? kTarget.runtime.y : kTarget.def.y;
      const pz = kTarget.kind === 'enemy' ? kTarget.runtime.z : kTarget.def.z;
      if (kRes.triggered) {
        this.spawnDustBurst(px, py + 0.8, pz, 12, 1.25);
      }
      this.emitHud();
      return;
    }

    const rcTarget = getNearestCourtyardInteractable(
      this.courtyardState,
      this.player.x,
      this.player.y,
      this.player.z
    );
    if (rcTarget) {
      const rcRes = triggerCourtyardInteraction(this.courtyardState, rcTarget, this.activeHeroId);
      if (rcRes.sound === 'success') {
        this.audio.playShardCollect();
      } else if (rcRes.sound === 'blocked') {
        this.audio.playMechanism(false);
      } else {
        this.audio.playMechanism(true);
      }
      if (rcRes.teleportTarget) {
        this.teleportAurelionCoords(
          rcRes.teleportTarget.x,
          rcRes.teleportTarget.y,
          rcRes.teleportTarget.z,
          rcRes.teleportTarget.yaw
        );
      } else if (rcRes.triggered && rcRes.sound !== 'blocked') {
        this.spawnDustBurst(rcTarget.x, rcTarget.y + 0.8, rcTarget.z, 12, 1.3);
        if (this.coopActive && this.coopOnPuzzleInteractCallback) {
          this.coopOnPuzzleInteractCallback({
            puzzleId: rcTarget.id,
            action: 'courtyard_interact',
            progress: 1,
            solved: rcRes.sound === 'success',
          });
        }
      }
      this.syncBodyDataset();
      this.emitHud();
      return;
    }

    const aTarget = getNearestAurelionInteractable(
      this.aurelionState,
      this.player.x,
      this.player.y,
      this.player.z
    );
    if (!aTarget) {
      // SF-3 contextual Finisher on E key / mobile E when no world interactable is active
      if (this.triggerFinisher()) {
        return;
      }
      // Queue contextual interact press so E key / mobile E keycap triggers window pass-through
      this.interactQueued = true;
      return;
    }
    const aRes = triggerAurelionInteraction(this.aurelionState, aTarget);
    if (aRes.sound === 'success') {
      this.audio.playShardCollect();
    } else if (aRes.sound === 'blocked') {
      this.audio.playMechanism(false);
    } else {
      this.audio.playMechanism(true);
    }
    if (aRes.teleportTarget) {
      this.teleportAurelionCoords(
        aRes.teleportTarget.x,
        aRes.teleportTarget.y,
        aRes.teleportTarget.z,
        aRes.teleportTarget.yaw
      );
    } else if (aRes.triggered) {
      this.spawnDustBurst(aTarget.x, aTarget.y + 0.8, aTarget.z, 12, 1.3);
    }
    this.syncBodyDataset();
    this.emitHud();
  }

  public fastTravelToWaystone(waystoneId: string): boolean {
    if (!canFastTravelTo(this.aurelionState, waystoneId)) return false;
    const loc = AURELION_LOCATIONS.find((l) => l.waystone.id === waystoneId);
    if (!loc) return false;
    const groundY =
      sampleCombinedAurelionGroundY(loc.waystone.x, loc.waystone.y + 2, loc.waystone.z) ?? loc.waystone.y;
    this.teleportAurelionCoords(loc.waystone.x, groundY, loc.waystone.z, loc.waystone.yaw);
    this.aurelionState.toastMessage = `Traveled to ${loc.waystone.name}`;
    this.aurelionState.toastTimer = 2.6;
    this.kingdomMapOpen = false;
    this.syncBodyDataset();
    this.emitHud();
    return true;
  }

  public teleportAurelionCoords(x: number, y: number, z: number, yaw = Math.PI): void {
    this.player.x = x;
    this.player.y = y;
    this.player.z = z;
    this.player.vx = 0;
    this.player.vy = 0;
    this.player.vz = 0;
    this.player.yaw = yaw;
    this.player.groundY = y;
    this.player.grounded = true;
    this.hero.root.position.set(x, y, z);
    this.hero.root.rotation.y = yaw;
    this.byakkoState = createInitialByakkoState(x, y, z, yaw);
    this.byakko.root.position.set(this.byakkoState.x, this.byakkoState.y, this.byakkoState.z);
    this.byakko.root.rotation.set(0, this.byakkoState.yaw, 0);
    this.followCam.yaw = yaw === 0 ? Math.PI : yaw === Math.PI ? 0 : yaw + Math.PI;
    this.snapCamera();
    this.syncBodyDataset();
    this.emitHud();
  }

  // ---- Unified Combat Public API (shared by mobile touch controls & desktop keys) ----
  public attackPress(): void {
    if (this.phase !== 'playing') return;
    this.audio.unlock();
    pressPrimaryAttack(this.heroCombat);
    this.syncBodyDataset();
    this.emitHud();
  }

  public attackRelease(): void {
    if (this.phase !== 'playing') return;
    const evs: CombatEvent[] = [];
    const executed = releasePrimaryAttack(this.heroCombat, this.player, this.combatWorld, evs);
    if (executed) {
      this.processCombatEvents(evs);
    }
    this.syncBodyDataset();
    this.emitHud();
  }

  public attackCancel(): void {
    cancelAttackCharge(this.heroCombat);
  }

  public useCombatAbility(slot: CombatAbilitySlot): void {
    if (this.phase !== 'playing') return;
    this.audio.unlock();
    const input = this.gatherInput();
    const fwdX = -Math.sin(this.followCam.yaw);
    const fwdZ = -Math.cos(this.followCam.yaw);
    const rightX = Math.cos(this.followCam.yaw);
    const rightZ = -Math.sin(this.followCam.yaw);
    const dir = {
      x: fwdX * input.forward + rightX * input.right,
      z: fwdZ * input.forward + rightZ * input.right,
    };
    const evs: CombatEvent[] = [];
    if (triggerAbility(this.heroCombat, slot, this.player, this.combatWorld, evs, dir)) {
      this.emitCoopAction(slot === 'dodge' ? 'dodge' : 'ability', { abilitySlot: slot });
      this.processCombatEvents(evs);
      this.syncBodyDataset();
      this.emitHud();
    }
  }

  public respawnEncounter(): void {
    respawnCourtyardEncounter(this.combatWorld);
    this.combatWorld.enemies.push(...createCursedSwampEnemies());
    this.heroCombat.hp = this.heroCombat.maxHp;
    if (this.coopActive && this.coopIsHost && this.coopOnEncounterResetCallback) {
      this.coopOnEncounterResetCallback();
    }
    this.syncBodyDataset();
    this.emitHud();
  }

  public triggerCleave(): boolean {
    if (this.phase !== 'playing') return false;
    this.audio.unlock();
    const evs: CombatEvent[] = [];
    const ok = triggerCleaveAttack(this.heroCombat, this.player, this.combatWorld, evs);
    if (ok) {
      this.processCombatEvents(evs);
      this.syncBodyDataset();
      this.emitHud();
    }
    return ok;
  }

  public triggerFinisher(): boolean {
    if (this.phase !== 'playing') return false;
    this.audio.unlock();
    const evs: CombatEvent[] = [];
    const ok = tryExecuteFinisher(this.heroCombat, this.player, this.combatWorld, evs);
    if (ok) {
      this.processCombatEvents(evs);
      this.syncBodyDataset();
      this.emitHud();
    }
    return ok;
  }

  private processCombatEvents(events: CombatEvent[]): void {
    if (events.length === 0) return;
    this.combatVfx.consumeEvents(events);
    for (const ev of events) {
      if (ev.kind === 'byakko_command') {
        triggerByakkoAssault(this.byakkoState, ev.x, ev.z, ev.enemyId ?? null);
      } else if (ev.kind === 'melee_swing') {
        this.emitCoopAction('attack_light');
        this.audio.playSwing(
          ev.heroId === 'mota' ? 'void' : ev.heroId === 'chawn' ? 'spirit' : 'melee'
        );
      } else if (ev.kind === 'cleave_swing') {
        this.emitCoopAction('cleave');
        this.audio.playSwing('heavy');
      } else if (ev.kind === 'heavy_release') {
        this.emitCoopAction('attack_heavy');
        this.audio.playSwing('heavy');
      } else if (ev.kind === 'hit') {
        this.audio.playHitImpact((ev.value ?? 0) >= 85, ev.label === 'BYAKKO');
        if (
          this.coopActive &&
          this.coopOnEnemyDamageCallback &&
          ev.enemyId &&
          typeof ev.value === 'number' &&
          ev.value > 0
        ) {
          const hitEnemy = this.combatWorld.enemies.find((e) => e.id === ev.enemyId);
          if (hitEnemy) {
            this.coopOnEnemyDamageCallback({
              enemyId: hitEnemy.id,
              amount: Math.min(500, ev.value),
              maxHp: hitEnemy.maxHp,
              x: hitEnemy.x,
              y: hitEnemy.y,
              z: hitEnemy.z,
              isBoss: false,
              bossPhase: 0,
            });
          }
        }
      } else if (ev.kind === 'charge_tier') {
        this.audio.playChargeTier(ev.chargeLevel ?? 1);
      } else if (ev.kind === 'heal' || ev.kind === 'shield') {
        this.audio.playHealChime();
      } else if (ev.kind === 'parry_success' || ev.kind === 'finisher_execute') {
        if (ev.kind === 'finisher_execute') this.emitCoopAction('finisher');
        this.audio.playInterrupt();
        this.audio.playHitImpact(true, false);
      } else if (ev.kind === 'block_hit') {
        this.audio.playMechanism(true);
      } else if (ev.kind === 'parry_fail') {
        this.audio.playMechanism(false);
      } else if (ev.kind === 'interrupt' || ev.kind === 'weakness_break') {
        this.audio.playInterrupt();
      } else if (ev.kind === 'ultimate_start' || ev.kind === 'finisher_start') {
        if (ev.kind === 'finisher_start') this.emitCoopAction('finisher');
        if (ev.kind === 'ultimate_start') this.emitCoopAction('ability', { abilitySlot: 'ultimate' });
        this.audio.playMechanism(true);
      } else if (ev.kind === 'player_died') {
        triggerPlayerDeath(this.lifeState, 'combat');
        this.audio.playLand(1.0);
      }
    }
  }

  public callOrGreetByakko(): void {
    this.audio.unlock();
    triggerByakkoCall(this.byakkoState, this.player);
    this.syncBodyDataset();
    this.emitHud();
  }

  public toggleByakkoRest(): void {
    this.audio.unlock();
    triggerByakkoRestToggle(this.byakkoState);
    this.syncBodyDataset();
    this.emitHud();
  }

  public roarByakko(): void {
    this.audio.unlock();
    triggerByakkoRoar(this.byakkoState);
    this.syncBodyDataset();
    this.emitHud();
  }

  public setCompanionThreats(threats: ByakkoThreatRef[]): void {
    this.companionThreats = threats;
  }

  private gatherInput(): MoveInput {
    let right = this.virtualMove.right;
    let forward = this.virtualMove.forward;

    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) right += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) right -= 1;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) forward += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) forward -= 1;

    const run =
      this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || this.virtualSprintHeld;
    const jumpHeld = this.keys.has('Space') || this.virtualJumpHeld;
    const jumpJustPressed = this.jumpQueued;
    this.jumpQueued = false;

    return { right, forward, run, jumpHeld, jumpJustPressed };
  }

  private gatherParkourInput(move: MoveInput): ParkourInputSnapshot {
    const crouchSlideHeld = this.keys.has('KeyC') || this.virtualCrouchSlideHeld;
    const crouchSlideJustPressed = this.crouchSlideQueued;
    this.crouchSlideQueued = false;

    const parkourHeld = isParkourHeld(this.actionInput);
    const parkourJustPressed = consumeParkourQueued(this.actionInput);
    const blockHeld = isBlockHeld(this.actionInput);
    const blockJustPressed = consumeBlockQueued(this.actionInput);

    const interactJustPressed = this.interactQueued;
    this.interactQueued = false;

    return {
      moveRight: move.right,
      moveForward: move.forward,
      sprintHeld: move.run,
      jumpHeld: move.jumpHeld,
      jumpJustPressed: move.jumpJustPressed,
      crouchSlideHeld,
      crouchSlideJustPressed,
      parkourHeld,
      parkourJustPressed,
      blockHeld,
      blockJustPressed,
      interactJustPressed,
      cameraYaw: this.followCam.yaw,
    };
  }

  private updateParticles(dt: number): void {
    // Drifting embers / ash motes recycled locally around Kael so atmosphere follows across all 6 zones
    const ashCount = this.ashSpeeds.length;
    for (let i = 0; i < ashCount; i++) {
      const idx = i * 3;
      this.ashPositions[idx + 1] += this.ashSpeeds[i] * dt;
      this.ashPositions[idx] += Math.sin(this.elapsedTime * 0.8 + i) * 0.14 * dt;
      this.ashPositions[idx + 2] += Math.cos(this.elapsedTime * 0.65 + i * 0.7) * 0.11 * dt;
      const distXZ = Math.hypot(
        this.ashPositions[idx] - this.player.x,
        this.ashPositions[idx + 2] - this.player.z
      );
      if (this.ashPositions[idx + 1] > this.player.y + 8.5 || distXZ > 18) {
        this.ashPositions[idx + 1] = this.player.y + 0.3 + Math.random() * 2.5;
        this.ashPositions[idx] = this.player.x + (Math.random() - 0.5) * 24;
        this.ashPositions[idx + 2] = this.player.z + (Math.random() - 0.5) * 24;
      }
    }
    (this.ashGeo.attributes.position as THREE.BufferAttribute).needsUpdate = true;

    // Jump / land dust burst pool
    let dustDirty = false;
    for (let i = 0; i < this.dustPool.length; i++) {
      const p = this.dustPool[i];
      if (!p.active) continue;
      dustDirty = true;
      p.life += dt;
      if (p.life >= p.maxLife) {
        p.active = false;
        this.dustPositions[i * 3 + 1] = -50;
        continue;
      }
      p.vy -= 4.2 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      this.dustPositions[i * 3] = p.x;
      this.dustPositions[i * 3 + 1] = p.y;
      this.dustPositions[i * 3 + 2] = p.z;
    }
    if (dustDirty) {
      (this.dustGeo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    }
  }

  private checkShardCollect(): void {
    // Legacy Vareth shard loop intentionally disconnected for rebuilt Aurelion Coastal World
  }

  private tick = (now?: number): void => {
    if (this.disposed) return;

    const currentMs = typeof now === 'number' ? now : performance.now();
    const rawDt = this.lastTimestamp === 0 ? 0.016 : (currentMs - this.lastTimestamp) / 1000;
    this.lastTimestamp = currentMs;
    const dt = Math.min(Math.max(rawDt, 0.001), 0.05);

    if (this.phase !== 'paused') {
      this.elapsedTime += dt;

      if (this.phase === 'playing' && !this.kingdomMapOpen && !this.dev.minimapExpanded) {
        const input = this.gatherInput();
        const vertKeys =
          (this.keys.has('Space') ? 1 : 0) +
          (this.keys.has('KeyC') || this.keys.has('ControlLeft') ? -1 : 0);
        const vertDir = this.dev.verticalInput !== 0 ? this.dev.verticalInput : vertKeys;

        if (this.devAvailable && this.dev.freeCamera) {
          stepFreeCamera(this.dev.freeCam, input, vertDir, this.dev.speedMultiplier, dt);
        } else if (this.devAvailable && this.dev.freeFly) {
          stepFreeFly(this.player, input, this.followCam.yaw, vertDir, this.dev.speedMultiplier, dt);
        } else {
          this.simTickCounter += 1;
          const activeRespawn = getActiveRespawnPoint(this.lifeState);
          const combatBusy = Boolean(this.heroCombat.activeActionId || this.heroCombat.isCharging);
          const scaledDt =
            this.devAvailable && this.dev.speedMultiplier > 1.05
              ? Math.min(0.05, dt * this.dev.speedMultiplier)
              : dt;

          const effectiveInput =
            this.lifeState.status === 'alive'
              ? input
              : { right: 0, forward: 0, run: false, jumpHeld: false, jumpJustPressed: false };
          const parkourInput = this.gatherParkourInput(effectiveInput);

          const activeGateBoxes = this.shadowForestWorld.hazards.getActiveGateColliders();
          const sf5GateBoxes = this.sf5World.hazards.getActiveGateColliders();
          const csGateBoxes = this.player.x >= 2096 ? this.csWorld.hazards.getActiveGateColliders() : [];
          const physicsBoxes = this.boxColliderGrid.queryRadiusInto(
            this.player.x,
            this.player.z,
            12,
            this.nearbyBoxesScratch
          );
          if (activeGateBoxes.length > 0 && this.player.x >= 1100 && this.player.x < 1220) {
            for (let gi = 0; gi < activeGateBoxes.length; gi++) physicsBoxes.push(activeGateBoxes[gi]);
          }
          if (sf5GateBoxes.length > 0 && this.player.x >= 1220 && this.player.x < 2110) {
            for (let gi = 0; gi < sf5GateBoxes.length; gi++) physicsBoxes.push(sf5GateBoxes[gi]);
          }
          if (csGateBoxes.length > 0 && this.player.x >= 2096) {
            for (let gi = 0; gi < csGateBoxes.length; gi++) physicsBoxes.push(csGateBoxes[gi]);
          }
          const physicsCylinders = this.cylinderColliderGrid.queryRadiusInto(
            this.player.x,
            this.player.z,
            12,
            this.nearbyCylindersScratch
          );

          // Step real Phase 2.2 ground & vertical parkour state machine (now includes active gate colliders!)
          const parkourStep =
            this.lifeState.status === 'alive'
              ? stepParkourController(
                  this.parkourState,
                  this.player,
                  parkourInput,
                  {
                    boxes: physicsBoxes,
                    cylinders: physicsCylinders,
                    groundSampleFn: (gx, gy, gz) => {
                      const base = sampleAllAurelionWalkableY(gx, gy, gz);
                      const hzY = this.shadowForestWorld.hazards.samplePlatformY(gx, gy, gz);
                      const sf5HzY = this.sf5World.hazards.samplePlatformY(gx, gy, gz);
                      const csHzY = gx >= 2096 ? this.csWorld.hazards.samplePlatformY(gx, gy, gz) : null;
                      let best = base;
                      if (hzY !== null && hzY > best) best = hzY;
                      if (sf5HzY !== null && sf5HzY > best) best = sf5HzY;
                      if (csHzY !== null && csHzY > best) best = csHzY;
                      return best;
                    },
                    anchorGrid: this.parkourSpatialIndex,
                    bounds: SHADOW_FOREST_COMBINED_BOUNDS,
                    justLanded: this.lastStepJustLanded,
                    fallDistance: this.lastFallDistanceForParkour,
                    combatBusy,
                    heroId: this.activeHeroId,
                    ownerPlayerId: 'local_player',
                    tick: this.simTickCounter,
                  },
                  scaledDt
                )
              : null;

          this.lastStepJustLanded = false;
          this.lastFallDistanceForParkour = 0;

          if (parkourStep) {
            for (let i = 0; i < parkourStep.events.length; i++) {
              const ev = parkourStep.events[i];
              if (ev === 'slide_start') {
                this.audio.playSlide();
                this.spawnDustBurst(this.player.x, this.player.y, this.player.z, 7, 0.8);
              } else if (ev === 'roll_start') {
                this.audio.playRoll();
                this.spawnDustBurst(this.player.x, this.player.y, this.player.z, 9, 0.95);
              } else if (ev === 'vault_start') {
                this.audio.playVault();
                this.spawnDustBurst(this.player.x, this.player.y, this.player.z, 5, 0.7);
              } else if (ev === 'ledge_grab' || ev === 'cliff_grab') {
                this.audio.playLedgeGrab();
                this.spawnDustBurst(this.player.x, this.player.y + 1.4, this.player.z, 4, 0.55);
              } else if (ev === 'ledge_climb' || ev === 'ledge_shimmy_step' || ev === 'climb_handhold') {
                this.audio.playClimbStep();
              } else if (ev === 'backflip_start') {
                this.audio.playBackflip();
                this.spawnDustBurst(this.player.x, this.player.y, this.player.z, 7, 0.85);
              } else if (ev === 'wall_run_start') {
                this.audio.playWallRunStep();
                this.spawnDustBurst(this.player.x, this.player.y + 0.3, this.player.z, 5, 0.65);
              } else if (ev === 'wall_jump') {
                this.audio.playWallJump();
                this.spawnDustBurst(this.player.x, this.player.y + 0.4, this.player.z, 6, 0.75);
              } else if (ev === 'pillar_grab' || ev === 'pillar_perch') {
                this.audio.playLedgeGrab();
              } else if (ev === 'beam_mount' || ev === 'beam_hang') {
                this.audio.playBeamGrab();
              } else if (ev === 'swing_grab' || ev === 'swing_release') {
                this.audio.playSwingWhoosh();
              } else if (ev === 'window_traverse') {
                this.audio.playWindowDive();
                this.spawnDustBurst(this.player.x, this.player.y + 0.8, this.player.z, 7, 0.7);
              } else if (
                ev === 'handhold_grab' ||
                ev === 'chimney_grab' ||
                ev === 'banner_grab' ||
                ev === 'tool_attach'
              ) {
                this.audio.playLedgeGrab();
              } else if (ev === 'chimney_push' || ev === 'corner_wrap_start' || ev === 'corner_wrap_complete') {
                this.audio.playClimbStep();
              } else if (ev === 'chain_grab' || ev === 'chain_release' || ev === 'chain_transfer') {
                this.audio.playSwingWhoosh();
              } else if (ev === 'long_jump_start') {
                this.audio.playWallJump();
                this.spawnDustBurst(this.player.x, this.player.y + 0.2, this.player.z, 6, 0.8);
              } else if (ev === 'long_jump_late_save') {
                this.audio.playLedgeGrab();
              }
            }
          }

          // While hanging, climbing, wall-running, swinging, balancing, vaulting, or traversing reset fall apex
          const pkMode = this.parkourState.mode;
          if (
            pkMode === 'ledge_grab' ||
            pkMode === 'ledge_hang' ||
            pkMode === 'ledge_shimmy' ||
            pkMode === 'ledge_climb' ||
            pkMode === 'cliff_climb' ||
            pkMode === 'vault' ||
            pkMode === 'wall_run_left' ||
            pkMode === 'wall_run_right' ||
            pkMode === 'wall_run_up' ||
            pkMode === 'wall_slide' ||
            pkMode === 'pillar_grab' ||
            pkMode === 'pillar_perch' ||
            pkMode === 'beam_balance' ||
            pkMode === 'beam_hang' ||
            pkMode === 'pole_swing' ||
            pkMode === 'rope_swing' ||
            pkMode === 'window_traverse' ||
            pkMode === 'handhold_climb' ||
            pkMode === 'corner_wrap' ||
            pkMode === 'chimney_climb' ||
            pkMode === 'banner_hang' ||
            pkMode === 'chain_swing' ||
            pkMode === 'tool_climb'
          ) {
            this.lifeState.isAirborne = false;
            this.lifeState.fallApexY = this.player.y;
          }

          const physicsInput =
            parkourStep?.consumedJump
              ? { ...effectiveInput, jumpJustPressed: false, jumpHeld: false }
              : effectiveInput;

          const step =
            this.lifeState.status === 'alive' && !parkourStep?.overridePhysics
              ? stepPlayerPhysics(
                  this.player,
                  physicsInput,
                  this.followCam.yaw,
                  scaledDt,
                  physicsBoxes,
                  physicsCylinders,
                  [],
                  {
                    bounds: SHADOW_FOREST_COMBINED_BOUNDS,
                    strideActive: physicsInput.run && !combatBusy,
                    extraGroundY: (gx, gy, gz) => {
                      const base = sampleAllAurelionWalkableY(gx, gy, gz);
                      const hzY = this.shadowForestWorld.hazards.samplePlatformY(gx, gy, gz);
                      const sf5HzY = this.sf5World.hazards.samplePlatformY(gx, gy, gz);
                      const csHzY = gx >= 2096 ? this.csWorld.hazards.samplePlatformY(gx, gy, gz) : null;
                      let best = base;
                      if (hzY !== null && hzY > best) best = hzY;
                      if (sf5HzY !== null && sf5HzY > best) best = sf5HzY;
                      if (csHzY !== null && csHzY > best) best = csHzY;
                      return best;
                    },
                    minFailsafeY: -12,
                    respawnPoint: activeRespawn,
                    capsuleHeight: this.parkourState.capsuleHeight,
                    capsuleRadius: this.parkourState.capsuleRadius,
                    deferAbyssRespawn: !(this.devAvailable && this.dev.noFallMode),
                  }
                )
              : {
                  justJumped: false,
                  justLanded: false,
                  landingSpeed: 0,
                  fellBelowFailsafe: this.player.y < -12,
                  contactCount: 0,
                  lastContactNormalX: 0,
                  lastContactNormalZ: 0,
                  lastContactColliderId: null,
                };
          applyNoFallGuard(this.dev, this.player);

          // Queue landing roll check for the next tick if touchdown was from a drop
          let willRollOnLand = false;
          if (step.justLanded && this.lifeState.isAirborne) {
            const dropH = Math.max(0, this.lifeState.fallApexY - this.player.y);
            if (dropH >= 2.6 && dropH < 18.5) {
              this.lastStepJustLanded = true;
              this.lastFallDistanceForParkour = dropH;
              const moveWish = Math.hypot(effectiveInput.right, effectiveInput.forward);
              willRollOnLand =
                !combatBusy &&
                (parkourInput.crouchSlideHeld || this.player.moveSpeed >= 2.0 || moveWish >= 0.35);
            }
          }

          // Step deterministic SF-2 environmental hazards inside Shadow Forest
          if (this.player.x >= 490) {
            const proxy: HazardPlayerProxy = {
              playerId: 'local_player',
              heroId: this.activeHeroId,
              x: this.player.x,
              y: this.player.y,
              z: this.player.z,
              vx: this.player.vx,
              vy: this.player.vy,
              vz: this.player.vz,
              grounded: this.player.grounded,
              hp: this.heroCombat.hp,
              maxHp: this.heroCombat.maxHp,
              alive: this.lifeState.status === 'alive' && this.heroCombat.hp > 0,
              capsuleRadius: this.parkourState.capsuleRadius,
              capsuleHeight: this.parkourState.capsuleHeight,
              parkour: this.parkourState,
            };
            const hzEvents =
              this.player.x >= 2096
                ? this.csWorld.hazards.step(scaledDt, [proxy], {
                    boxes: this.combinedBoxColliders,
                    cylinders: this.combinedCylinderColliders,
                  })
                : this.player.x >= 1196
                  ? this.sf5World.hazards.step(scaledDt, [proxy], {
                      boxes: this.combinedBoxColliders,
                      cylinders: this.combinedCylinderColliders,
                    })
                  : this.shadowForestWorld.hazards.step(scaledDt, [proxy], {
                      boxes: this.combinedBoxColliders,
                      cylinders: this.combinedCylinderColliders,
                    });
            // Carry player smoothly when standing atop moving ferry/pulley platforms
            if (this.player.x >= 1196 && this.player.grounded && this.parkourState.mode === 'none') {
              const carry =
                this.player.x >= 2096
                  ? this.csWorld.hazards.getPlatformCarryDelta(this.player.x, this.player.y, this.player.z)
                  : this.sf5World.hazards.getPlatformCarryDelta(this.player.x, this.player.y, this.player.z);
              if (carry) {
                this.player.x += carry.dx;
                this.player.y += carry.dy;
                this.player.z += carry.dz;
                this.player.groundY = carry.topY;
              }
            }
            for (const hev of hzEvents) {
              if (hev.type === 'player_damaged' && !(this.devAvailable && this.dev.godMode)) {
                this.heroCombat.hp = Math.max(0, this.heroCombat.hp - hev.amount);
                this.heroCombat.hitFlashTimer = 0.3;
                this.player.vx += hev.knockbackX;
                this.player.vy = Math.max(this.player.vy, hev.knockbackY);
                this.player.vz += hev.knockbackZ;
                this.audio.playLand(1.0);
                if (this.heroCombat.hp <= 0 || hev.lethal) {
                  triggerPlayerDeath(this.lifeState, 'combat');
                }
              }
            }
          }

          // Coastal, Village & Shadow Forest checkpoints, fall apex damage, drowning & respawn cycle
          const inAnyForest =
            isInShadowForest(this.player.x, this.player.z) ||
            isInSF5(this.player.x, this.player.z) ||
            isInCursedSwamp(this.player.x, this.player.z);
          const lifeEv = stepPlayerLifeCycle(this.lifeState, this.player, scaledDt, {
            seaLevel: SEA_LEVEL,
            checkpoints: ALL_AURELION_CHECKPOINTS,
            justLanded: step.justLanded,
            fellBelowFailsafe: step.fellBelowFailsafe,
            terrainHeightAt: sampleAllAurelionTerrainHeight,
            fallRules: inAnyForest ? SHADOW_FOREST_FALL_RULES : DEFAULT_FALL_RULES,
            godMode: this.devAvailable && (this.dev.godMode || this.dev.noFallMode),
            currentHp: this.heroCombat.hp,
            onFallDamage: (amount) => {
              const rules = inAnyForest ? SHADOW_FOREST_FALL_RULES : DEFAULT_FALL_RULES;
              const mitigated =
                willRollOnLand || this.parkourState.mode === 'roll' || parkourStep?.rollMitigatesFall
                  ? Math.round(amount * rules.rollDamageMultiplier)
                  : amount;
              this.heroCombat.hp = Math.max(0, this.heroCombat.hp - mitigated);
              this.heroCombat.hitFlashTimer = 0.28;
              this.audio.playLand(1.0);
            },
            onRespawnComplete: () => {
              resetParkourState(this.parkourState);
              this.shadowForestWorld.hazards.resetForCheckpoint();
              this.sf5World.hazards.resetForCheckpoint();
              this.csWorld.hazards.resetForCheckpoint();
              this.heroCombat.hp = this.heroCombat.maxHp;
              this.heroCombat.shield = 0;
              this.heroCombat.shieldTimer = 0;
              cancelAttackCharge(this.heroCombat);
              this.hero.root.position.set(this.player.x, this.player.y, this.player.z);
              this.hero.root.rotation.y = this.player.yaw;
              this.byakkoState = createInitialByakkoState(
                this.player.x,
                this.player.y,
                this.player.z,
                this.player.yaw
              );
              this.byakko.root.position.set(this.byakkoState.x, this.byakkoState.y, this.byakkoState.z);
              this.byakko.root.rotation.set(0, this.byakkoState.yaw, 0);
              this.followCam.yaw =
                this.player.yaw === 0
                  ? Math.PI
                  : this.player.yaw === Math.PI
                    ? 0
                    : this.player.yaw + Math.PI;
              this.snapCamera();
            },
          });

          if (lifeEv.activatedCheckpoint) {
            this.audio.playShardCollect();
            this.spawnDustBurst(this.player.x, this.player.y, this.player.z, 10, 1.0);
            if (this.coopActive && this.coopOnCheckpointCallback && this.lifeState.activeCheckpointId) {
              this.coopOnCheckpointCallback(this.lifeState.activeCheckpointId);
            }
          }
          if (lifeEv.died) {
            cancelAttackCharge(this.heroCombat);
            this.audio.playLand(1.0);
          }
          if (lifeEv.respawned || lifeEv.activatedCheckpoint || lifeEv.died || parkourStep?.modeChanged) {
            this.syncBodyDataset();
            this.emitHud();
          }

          if (this.lifeState.invulnTimer > 0) {
            this.heroCombat.iFrameTimer = Math.max(this.heroCombat.iFrameTimer, 0.2);
          }

          if (step.justJumped) {
            this.emitCoopAction('jump');
            this.audio.playJump();
            this.spawnDustBurst(this.player.x, this.player.y, this.player.z, 5, 0.75);
          }
          if (step.justLanded && !this.lastStepJustLanded) {
            this.emitCoopAction('land');
            const strength = Math.min(1, step.landingSpeed / 12);
            this.audio.playLand(strength);
            this.spawnDustBurst(this.player.x, this.player.y, this.player.z, 8, 0.9 + strength * 0.4);
          }
          if (parkourStep?.modeChanged) {
            if (this.parkourState.mode !== 'none') {
              this.emitCoopAction('parkour_attach', {
                parkourMode: this.parkourState.mode,
                anchorId: this.parkourState.anchorId,
              });
            } else {
              this.emitCoopAction('parkour_release', { parkourMode: 'none', anchorId: null });
            }
          }
        }

        if (this.player.grounded && this.player.moveSpeed > 0.45 && this.lifeState.status === 'alive') {
          const halfCycle = Math.floor(this.player.gaitPhase / Math.PI);
          if (halfCycle !== this.prevGaitHalfCycle) {
            this.prevGaitHalfCycle = halfCycle;
            this.audio.playFootstep(this.player.moveSpeed > 4.6);
          }
        }

        if (this.followCam.manualCooldown > 0 && this.activePointerId === null) {
          this.followCam.manualCooldown = Math.max(0, this.followCam.manualCooldown - dt);
        }
        if (this.gameSettings.camera.autoFollow) {
          this.followCam.yaw = stepAutoFollowYaw(
            this.followCam.yaw,
            this.player,
            input,
            this.followCam.manualCooldown,
            dt
          );
        }

        this.checkShardCollect();
      }

      // Step unified combat simulation during live play (fatal death enabled for lifeCycle respawn!)
      this.combatVfx.group.visible = this.phase !== 'title';
      this.combatEvents.length = 0;
      if (
        this.phase === 'playing' &&
        this.lifeState.status === 'alive' &&
        !this.kingdomMapOpen &&
        !this.dev.minimapExpanded
      ) {
        // SF-3 Block & Timed Parry wired directly to shared KeyQ / Mobile Q input
        const qHeld = isBlockHeld(this.actionInput);
        const qEdge = this.actionInput.blockQueued;
        if (qEdge) consumeBlockQueued(this.actionInput);
        if (this.parkourState.mode === 'none') {
          setBlockStance(this.heroCombat, qHeld, qEdge, this.player, this.combatEvents);
        } else if (this.heroCombat.blockActive) {
          setBlockStance(this.heroCombat, false, false, this.player, this.combatEvents);
        }
        if (this.heroCombat.blockActive !== this.coopPrevBlockActive) {
          this.coopPrevBlockActive = this.heroCombat.blockActive;
          this.emitCoopAction(this.heroCombat.blockActive ? 'block_start' : 'block_end');
        }

        stepCombatSystem(
          this.heroCombat,
          this.player,
          this.combatWorld,
          dt,
          this.combatEvents,
          SHADOW_FOREST_COMBINED_BOUNDS,
          {
            allowFatalDeath: !(this.devAvailable && this.dev.godMode),
            activePlayers: this.getActivePlayerPositions(),
            resolveCollision: this.resolveCombatCollision,
          }
        );
        // Keep Cursed Swamp enemy prototypes grounded on their bridges/terraces
        if (this.player.x >= 2096) {
          for (const e of this.combatWorld.enemies) {
            if (e.state === 'dead' || e.x < 2096) continue;
            const gy = sampleCSWalkableY(e.x, e.y + 1.2, e.z);
            if (gy < e.y - 2.4) {
              e.x += (e.homeX - e.x) * Math.min(1, dt * 6);
              e.z += (e.homeZ - e.z) * Math.min(1, dt * 6);
              e.vx = 0;
              e.vz = 0;
            } else {
              e.y = gy;
            }
          }
        }
      }

      // Map active combat action to typed character rig pose/magic/ultimate transformation
      const combatAnim =
        this.phase === 'playing'
          ? {
              pose:
                this.heroCombat.activeKind === 'finisher'
                  ? ('finisher' as const)
                  : this.heroCombat.activeKind === 'cleave'
                    ? ('cleave' as const)
                    : this.heroCombat.activeKind === 'block' || this.heroCombat.blockActive
                      ? ('block' as const)
                      : this.heroCombat.activeKind === 'ability'
                        ? ('ability' as const)
                        : this.heroCombat.activeKind === 'combo' || this.heroCombat.activeKind === 'charge_heavy'
                          ? ('strike' as const)
                          : this.heroCombat.isCharging
                            ? ('charge' as const)
                            : undefined,
              ultimateFormActive: this.heroCombat.ultimateFormTimer > 0,
              isCharging: this.heroCombat.isCharging,
              chargeLevel: this.heroCombat.chargeLevel,
              abilitySlot: this.heroCombat.activeAbilitySlot,
            }
          : undefined;

      const parkourAnim =
        this.phase === 'playing' && this.parkourState.mode !== 'none'
          ? {
              mode: this.parkourState.mode,
              progress: this.parkourState.progress,
              bodyPitch: this.parkourState.bodyPitch,
              bodyRoll: this.parkourState.bodyRoll,
              bodyOffsetY: this.parkourState.bodyOffsetY,
              shimmyDir: this.parkourState.shimmyDir,
              climbMoveY: this.parkourState.climbMoveY,
              swingAngle: this.parkourState.swingAngle,
              beamBalanceOffset: this.parkourState.beamBalanceOffset,
              ikWeight: this.parkourState.ikWeight,
              ikLeftHandX: this.parkourState.ikLeftHandX,
              ikLeftHandY: this.parkourState.ikLeftHandY,
              ikLeftHandZ: this.parkourState.ikLeftHandZ,
              ikRightHandX: this.parkourState.ikRightHandX,
              ikRightHandY: this.parkourState.ikRightHandY,
              ikRightHandZ: this.parkourState.ikRightHandZ,
            }
          : undefined;

      applyHeroWorldMotion(this.hero, this.player, this.elapsedTime, dt, combatAnim, parkourAnim);
      this.remoteHeroes.update(this.elapsedTime, dt);

      if (this.coopActive && this.phase === 'playing') {
        this.coopStateSendAccum += dt;
        const interval = 1 / COOP_STATE_SEND_RATE_HZ;
        if (this.coopStateSendAccum >= interval) {
          this.coopStateSendAccum %= interval;
          this.emitCoopMotionSnapshot();
        }
        // Host publishes nearby active enemy positions at ~5Hz for shared combat alignment
        if (this.coopIsHost && this.coopOnEnemySyncCallback) {
          this.coopEnemySyncAccum += dt;
          if (this.coopEnemySyncAccum >= 0.2) {
            this.coopEnemySyncAccum %= 0.2;
            const batch: CoopEnemySyncInput[] = [];
            for (const e of this.combatWorld.enemies) {
              if (e.state === 'dead') continue;
              if (Math.hypot(e.x - this.player.x, e.z - this.player.z) > 95) continue;
              batch.push({
                enemyId: e.id,
                x: e.x,
                y: e.y,
                z: e.z,
                yaw: e.yaw,
                state: e.state,
                maxHp: e.maxHp,
                isBoss: false,
                bossPhase: 0,
              });
              if (batch.length >= COOP_MAX_ENEMY_SYNC_BATCH) break;
            }
            if (batch.length > 0) {
              this.coopOnEnemySyncCallback(batch);
            }
          }
        }
      }

      // Byakko active independent companion over coastal terrain & bridges
      stepByakkoCompanion(
        this.byakkoState,
        this.player,
        {
          boxes: this.combinedBoxColliders,
          cylinders: this.combinedCylinderColliders,
          terraces: [],
          threats: [],
          combatEnemies: undefined,
          combatEvents: this.combatEvents,
          playerCombat: this.heroCombat,
          playerLastHitEnemyId: this.heroCombat.lastHitEnemyId,
          playerLastHitAgeSec: this.heroCombat.lastHitAgeSec,
          extraGroundY: sampleCombinedAurelionGroundY,
        },
        dt
      );

      this.processCombatEvents(this.combatEvents);

      this.byakko.root.position.set(this.byakkoState.x, this.byakkoState.y, this.byakkoState.z);
      this.byakko.root.rotation.set(0, this.byakkoState.yaw, 0);
      if (this.byakkoState.justLanded) {
        this.spawnDustBurst(this.byakkoState.x, this.byakkoState.y, this.byakkoState.z, 6, 0.72);
      }
      this.byakko.setPose(this.byakkoState.pose);
      this.byakko.setExpression(this.byakkoState.expression);
      const byakkoInCombatStrike =
        this.byakkoState.mode === 'attack_claw' ||
        this.byakkoState.mode === 'attack_bite' ||
        this.byakkoState.mode === 'attack_pounce' ||
        this.byakkoState.mode === 'coordinated_assault';
      this.byakko.setMagic(
        this.byakkoState.mode === 'roar'
          ? 'spirit_roar'
          : byakkoInCombatStrike
            ? 'spirit_claws'
            : 'none'
      );
      this.byakko.updateAnimation(this.elapsedTime, dt);

      if (!this.isSoftwareGl) {
        this.keyLight.position.set(this.player.x - 48, this.player.y + 62, this.player.z - 38);
        this.keyLight.target.position.set(this.player.x, this.player.y, this.player.z);
        this.keyLight.target.updateMatrixWorld();
      }
      this.updateRegionVisibilityAndLights(this.elapsedTime);
      const vis = this.regionVisibility;
      if (vis.coastal) {
        this.coastalWorld.update(
          this.elapsedTime,
          dt,
          this.camera.position,
          this.player.x,
          this.player.y,
          this.player.z
        );
      }
      if (vis.village) {
        this.villageWorld.update(this.elapsedTime);
      }
      if (vis.shadowForest) {
        this.shadowForestWorld.update(this.elapsedTime, this.player.x, this.player.y, this.player.z);
      }
      if (vis.sf5) {
        this.sf5World.update(this.elapsedTime, this.player.x, this.player.y, this.player.z);
      }
      if (vis.cursedSwamp) {
        this.csWorld.update(this.elapsedTime, this.player.x, this.player.y, this.player.z);
      }

      // Smooth cool blue-slate -> deep shadow forest -> SF-5 -> Cursed Swamp Region I/II teal / Region III crimson cavern blend
      const sfMistT = Math.max(0, Math.min(1, (this.player.x - 328) / 42));
      const sf5MistT = Math.max(0, Math.min(1, (this.player.x - 1205) / 45));
      const csMistT = Math.max(0, Math.min(1, (this.player.x - 2108) / 48));
      const csBlightT = Math.max(0, Math.min(1, (this.player.x - 2950) / 55));
      this.scratchFogColor
        .copy(this.defaultFogColor)
        .lerp(this.sfFogColor, sfMistT)
        .lerp(this.sf5FogColor, sf5MistT)
        .lerp(this.csTealFogColor, csMistT)
        .lerp(this.csBlightFogColor, csBlightT);
      if (this.scene.background instanceof THREE.Color) {
        this.scene.background.copy(this.scratchFogColor);
      }
      this.defaultFog.color.copy(this.scratchFogColor);
      this.defaultFog.density =
        (0.0022 + sfMistT * 0.0020 + sf5MistT * 0.0014 - csMistT * 0.0011) * this.gameSettings.graphics.fogDensityScale;
      // Clear underground lighting inside Cursed Swamp matching Regions I/II (teal-amber) & III (crimson-magenta)
      if (csMistT > 0.02) {
        const reg = getCSRegionAtX(this.player.x);
        this.hemiLight.intensity = reg === 3 ? 0.88 : 1.02;
        this.keyLight.intensity = reg === 3 ? 1.55 : 1.85;
        this.rimLight.intensity = reg === 3 ? 1.15 : 0.82;
        this.rimLight.color.setHex(reg === 3 ? 0xe8486e : 0x76d4d0);
      } else {
        this.hemiLight.intensity = 1.05 - sf5MistT * 0.36;
        this.keyLight.intensity = 2.05 - sf5MistT * 0.45;
        this.rimLight.intensity = 0.65 + sf5MistT * 0.25;
        this.rimLight.color.setHex(sf5MistT > 0.35 ? 0xe86b52 : 0xffb475);
      }
      this.updateParticles(dt);

      // Sync combat VFX & world-projected damage popups
      if (this.phase === 'playing') {
        this.damagePopups = this.combatVfx.sync(
          this.combatWorld.enemies,
          this.combatWorld.projectiles,
          this.combatWorld.vortices,
          this.heroCombat,
          this.player.x,
          this.player.y,
          this.player.z,
          this.camera,
          this.elapsedTime,
          dt
        );
      }

      // Smooth exponential camera follow damping (or independent Free-Camera!)
      if (this.devAvailable && this.dev.freeCamera) {
        const fc = this.dev.freeCam;
        this.camera.position.set(fc.x, fc.y, fc.z);
        const lookX = fc.x - Math.sin(fc.yaw) * Math.cos(fc.pitch) * 10;
        const lookY = fc.y + Math.sin(fc.pitch) * 10;
        const lookZ = fc.z - Math.cos(fc.yaw) * Math.cos(fc.pitch) * 10;
        this.camera.lookAt(lookX, lookY, lookZ);
      } else {
        this.computeDesiredCamera(this._desiredCam, this._pivot, dt);
        const followRate = this.phase === 'title' ? 4.2 : 6.8;
        this.camCurrentPos.x = damp(this.camCurrentPos.x, this._desiredCam.x, followRate, dt);
        this.camCurrentPos.y = damp(this.camCurrentPos.y, this._desiredCam.y, followRate, dt);
        this.camCurrentPos.z = damp(this.camCurrentPos.z, this._desiredCam.z, followRate, dt);

        this.camCurrentLook.x = damp(this.camCurrentLook.x, this._pivot.x, 9.5, dt);
        this.camCurrentLook.y = damp(this.camCurrentLook.y, this._pivot.y, 9.5, dt);
        this.camCurrentLook.z = damp(this.camCurrentLook.z, this._pivot.z, 9.5, dt);

        this.camera.position.copy(this.camCurrentPos);
        this.camera.lookAt(this.camCurrentLook);
        if (!this.gameSettings.accessibility.reduceCameraShake && Math.abs(this.parkourState.cameraRoll) > 0.0005) {
          this.camera.rotation.z += this.parkourState.cameraRoll;
        }
        const targetFov = 52 + this.parkourState.cameraFovOffset;
        if (Math.abs(this.camera.fov - targetFov) > 0.05) {
          this.camera.fov = damp(this.camera.fov, targetFov, 7.5, dt);
          this.camera.updateProjectionMatrix();
        }
      }

      // Smooth coastal world updates (no legacy roof occlusion needed)

      // Throttled HUD updates (<= 10Hz) so React never reconciles at 60Hz
      this.hudThrottle += dt;
      if (this.hudThrottle >= 0.14) {
        this.hudThrottle = 0;
        this.syncBodyDataset();
        this.emitHud();
      }
    }

    this.renderer.render(this.scene, this.camera);

    // Pace software WebGL properly with afterDraw() so headless Chromium stays responsive
    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || !gl.fenceSync) {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private startLoop(): void {
    if (this.disposed) return;
    this.lastTimestamp = 0;
    if (this.isSoftwareGl) {
      this.tick(performance.now());
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  }

  private stopLoop(): void {
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
  }

  private resolveCombatCollision = (
    startX: number,
    startY: number,
    startZ: number,
    targetX: number,
    targetZ: number,
    radius: number,
    height: number,
    forEnemy: boolean
  ): { x: number; z: number } => {
    const queryR = Math.max(8, Math.hypot(targetX - startX, targetZ - startZ) + radius + 5);
    const boxes = this.boxColliderGrid.queryRadiusInto(
      targetX,
      targetZ,
      queryR,
      this.nearbyCombatBoxesScratch
    );
    if (targetX >= 1100 && targetX < 1220) {
      const g = this.shadowForestWorld.hazards.getActiveGateColliders();
      for (let i = 0; i < g.length; i++) boxes.push(g[i]);
    } else if (targetX >= 1220 && targetX < 2110) {
      const g = this.sf5World.hazards.getActiveGateColliders();
      for (let i = 0; i < g.length; i++) boxes.push(g[i]);
    } else if (targetX >= 2096) {
      const g = this.csWorld.hazards.getActiveGateColliders();
      for (let i = 0; i < g.length; i++) boxes.push(g[i]);
    }
    const cyls = this.cylinderColliderGrid.queryRadiusInto(
      targetX,
      targetZ,
      queryR,
      this.nearbyCombatCylindersScratch
    );
    return resolveEntityDisplacement(
      startX,
      startY,
      startZ,
      targetX,
      targetZ,
      radius,
      height,
      boxes,
      cyls,
      forEnemy
    );
  };

  private countAliveEnemies(): number {
    let count = 0;
    const list = this.combatWorld.enemies;
    for (let i = 0; i < list.length; i++) {
      if (list[i].state !== 'dead') count++;
    }
    return count;
  }

  private getActivePlayerPositions(): readonly WorldPoint[] {
    const p0 = this.activePlayersScratch[0];
    p0.x = this.player.x;
    p0.y = this.player.y;
    p0.z = this.player.z;
    if (!this.coopActive) {
      this.activePlayersScratch.length = 1;
      return this.activePlayersScratch;
    }
    const remotes = this.remoteHeroes.getRemotePositions();
    this.activePlayersScratch.length = 1 + remotes.length;
    for (let i = 0; i < remotes.length; i++) {
      this.activePlayersScratch[i + 1] = remotes[i];
    }
    return this.activePlayersScratch;
  }

  private updateRegionVisibilityAndLights(elapsed: number): void {
    const activePlayers = this.getActivePlayerPositions();
    const isTitle = this.phase === 'title';
    const useOverview =
      isTitle || this.cameraMode === 'overview' || (this.devAvailable && this.dev.freeCamera);
    const focusTarget = isTitle
      ? { x: -2, y: 12, z: -14 }
      : this.devAvailable && this.dev.freeCamera
        ? this.dev.freeCam
        : this.cameraMode === 'overview'
          ? this.overviewTarget
          : null;

    const vis = computeRegionVisibility(
      activePlayers,
      useOverview ? 'overview' : 'gameplay',
      focusTarget
    );
    this.regionVisibility = vis;

    this.coastalWorld.group.visible = vis.coastal;
    this.villageWorld.group.visible = vis.village;
    this.shadowForestWorld.group.visible = vis.shadowForest;
    this.sf5World.group.visible = vis.sf5;
    this.csWorld.group.visible = vis.cursedSwamp;

    const targetFar = getActiveCameraFar(
      activePlayers,
      useOverview ? 'overview' : 'gameplay',
      vis
    );
    if (Math.abs(this.currentCameraFar - targetFar) > 1) {
      this.currentCameraFar = targetFar;
      this.camera.far = targetFar;
      this.camera.updateProjectionMatrix();
    }

    const poolSize = this.globalLightPool.length;
    const chosen = selectGlobalLights(
      this.allLightDescriptors,
      vis,
      activePlayers,
      poolSize,
      this.lightOutIndices,
      this.lightScoreScratch
    );

    for (let i = 0; i < chosen; i++) {
      const d = this.allLightDescriptors[this.lightOutIndices[i]];
      const pl = this.globalLightPool[i];
      pl.position.set(d.x, d.y, d.z);
      pl.color.setHex(d.color);
      pl.distance = d.distance;
      pl.decay = d.decay;
      const pulse = 1 + Math.sin(elapsed * d.pulseSpeed + d.phase) * d.pulseAmp;
      pl.intensity = Math.max(0, d.intensity * pulse);
    }
    for (let i = chosen; i < poolSize; i++) {
      const pl = this.globalLightPool[i];
      pl.intensity = 0;
      pl.distance = 0.01;
    }
  }

  public dispose(): void {
    this.disposed = true;
    this.stopLoop();
    this.detachEvents();
    this.audio.dispose();
    for (let i = 0; i < this.globalLightPool.length; i++) {
      this.scene.remove(this.globalLightPool[i]);
    }
    this.globalLightPool = [];
    this.coastalWorld.dispose();
    this.villageWorld.dispose();
    this.shadowForestWorld.dispose();
    this.sf5World.dispose();
    this.csWorld.dispose();
    this.combatVfx.dispose();
    this.byakko.dispose();
    this.remoteHeroes.dispose();
    this.hero.dispose();
    this.ashGeo.dispose();
    (this.ashPoints.material as THREE.Material).dispose();
    this.dustGeo.dispose();
    (this.dustPoints.material as THREE.Material).dispose();
    this.materials.dispose();
    this.textures.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
