/**
 * Aurelion District 3: Cursed Swamp — Pure Data Types
 * Zero Three.js / DOM imports for deterministic unit testing.
 *
 * Encloses 8 interconnected underground sub-districts grouped into 3 stages
 * matching the attached three-region reference composition:
 *   Stage I  (Region I):   The Drowned Approach, The Sunken Settlement, The Hollowwood
 *   Stage II (Region II):  The Rotting Citadel, The Flooded Depths, The Veiled Sanctuary
 *   Stage III (Region III): The Blighted Expanse, The Blackroot Passage
 */

export const CURSED_SWAMP_SUBDISTRICTS = [
  'Cursed Swamp – The Drowned Approach',
  'Cursed Swamp – The Sunken Settlement',
  'Cursed Swamp – The Hollowwood',
  'Cursed Swamp – The Rotting Citadel',
  'Cursed Swamp – The Flooded Depths',
  'Cursed Swamp – The Veiled Sanctuary',
  'Cursed Swamp – The Blighted Expanse',
  'Cursed Swamp – The Blackroot Passage',
] as const;

export type CSSubdistrictName = (typeof CURSED_SWAMP_SUBDISTRICTS)[number];

export type CSRegionStage = 1 | 2 | 3;

export type CSSurface =
  | 'black_stone'
  | 'swamp_cobble'
  | 'wet_rock'
  | 'dark_timber'
  | 'ancient_bronze'
  | 'swamp_bark'
  | 'blighted_bark'
  | 'dark_iron'
  | 'moss_slate';

export interface CSPlatform {
  id: string;
  label: string;
  subdistrict: CSSubdistrictName;
  region: CSRegionStage;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  height: number;
  rampAxis?: 'x' | 'z';
  rampStart?: number;
  rampEnd?: number;
  startHeight?: number;
  endHeight?: number;
  surface: CSSurface;
  isBridge?: boolean;
  isArchedBridge?: boolean;
  isRooftop?: boolean;
  isRestLedge?: boolean;
  isOptionalRoute?: boolean;
  isRouteB?: boolean;
  isPuzzleSpace?: boolean;
  isBossArena?: boolean;
  isSubmerged?: boolean;
  thickness?: number;
  archClearance?: number;
}

export type CSStructureKind =
  | 'hooded_staff_statue'
  | 'hooded_spear_statue'
  | 'giant_waterwheel'
  | 'armillary_astrolabe'
  | 'settlement_house'
  | 'market_stall'
  | 'citadel_tower'
  | 'citadel_keep'
  | 'watch_tower'
  | 'submerged_tower'
  | 'sanctuary_pillar'
  | 'arch_gate'
  | 'viaduct_pier'
  | 'elder_hollow_tree'
  | 'blighted_citadel'
  | 'waterfall_chute'
  | 'hanging_cage'
  | 'iron_seal_gate'
  | 'puzzle_dais';

export interface CSStructureDef {
  id: string;
  name: string;
  kind: CSStructureKind;
  subdistrict: CSSubdistrictName;
  region: CSRegionStage;
  x: number;
  y: number;
  z: number;
  width: number;
  depth: number;
  height: number;
  rotY: number;
  hasAmberWindows?: boolean;
  hasCrimsonWindows?: boolean;
  hasBanner?: boolean;
  bannerColor?: 'crimson' | 'tattered';
  roofStyle?: 'pitched' | 'battlement' | 'domed' | 'flat';
  skipAutoCollider?: boolean;
}

export interface CSRootArchDef {
  id: string;
  points: Array<[number, number, number]>;
  radius: number;
  subdistrict: CSSubdistrictName;
  region: CSRegionStage;
  blighted?: boolean;
}

export interface CSWaterBodyDef {
  id: string;
  subdistrict: CSSubdistrictName;
  region: CSRegionStage;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  surfaceY: number;
  bedY: number;
  colorHex: number;
}

export interface CSWaterfallDef {
  id: string;
  x: number;
  topY: number;
  bottomY: number;
  z: number;
  width: number;
  rotY: number;
  region: CSRegionStage;
}

export interface CSLanternDef {
  id: string;
  x: number;
  y: number;
  z: number;
  kind: 'brazier' | 'hanging_lantern' | 'post_lamp' | 'fungus_cluster' | 'crimson_rift';
  colorHex: number;
  region: CSRegionStage;
}

export interface CSBannerDef {
  id: string;
  x: number;
  y: number;
  z: number;
  width: number;
  height: number;
  rotY: number;
  color: 'crimson' | 'tattered';
  traversalEnabled: boolean;
  anchorId?: string;
}

export interface CSGateDef {
  id: string;
  label: string;
  subdistrict: CSSubdistrictName;
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
  isPermanentSeal?: boolean;
}

export interface CSWaypoint {
  id: string;
  name: string;
  x: number;
  y: number;
  z: number;
  yaw: number;
  zone: CSSubdistrictName;
  region: CSRegionStage;
  description: string;
  isCheckpoint?: boolean;
  isShowcase?: boolean;
  isPuzzleReserved?: boolean;
  isBossReserved?: boolean;
}

export interface CSSubdistrictMeta {
  name: CSSubdistrictName;
  shortLabel: string;
  order: number;
  region: CSRegionStage;
  minX: number;
  maxX: number;
  centerX: number;
  centerY: number;
  centerZ: number;
  ceilingY: number;
  description: string;
}

export interface CSRouteDef {
  id: string;
  name: string;
  subdistrict: CSSubdistrictName;
  region: CSRegionStage;
  kind: 'main' | 'route_a_precision' | 'route_b_observation' | 'puzzle_exploration' | 'secret';
  startX: number;
  startY: number;
  startZ: number;
  endX: number;
  endY: number;
  endZ: number;
  mechanics: string[];
  anchorIds: string[];
  restSpots: Array<{ x: number; y: number; z: number; label: string }>;
  checkpointId: string;
  description: string;
}

export interface CSReservedSpaceDef {
  id: string;
  name: string;
  kind: 'puzzle_chamber' | 'boss_arena' | 'water_control' | 'statue_hall';
  subdistrict: CSSubdistrictName;
  x: number;
  y: number;
  z: number;
  radius: number;
  notes: string;
}

export interface CSEnemySpawnDef {
  id: string;
  name: string;
  archetype: 'husk' | 'striker' | 'ravager';
  subdistrict: CSSubdistrictName;
  region: CSRegionStage;
  x: number;
  y: number;
  z: number;
  role: 'patrol' | 'ambush' | 'water_lurker' | 'guard' | 'elevated' | 'elite';
  hp: number;
  attackDamage: number;
  speed: number;
  hasGuard: boolean;
  guardHp: number;
}
