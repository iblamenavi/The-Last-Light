/**
 * Aurelion District 2: Shadow Forest — SF-5 (Deep Interior, Locations 6–10)
 * Pure Data Types (Zero Three.js / DOM imports for deterministic unit testing).
 */

export const SHADOW_FOREST_SF5_LOCATIONS = [
  "Shadow Forest – Hunter's Ruins (Deep Interior)",
  'Shadow Forest – Forgotten Shrine',
  'Shadow Forest – Blackwater Clearing',
  'Shadow Forest – Canopy Walk',
  'Shadow Forest – Heartwood Chamber',
] as const;

export type SF5LocationName = (typeof SHADOW_FOREST_SF5_LOCATIONS)[number];

export type SF5Surface =
  | 'moss_stone'
  | 'bark'
  | 'root'
  | 'slate'
  | 'wood'
  | 'dirt'
  | 'iron'
  | 'wet_rock'
  | 'heartwood'
  | 'carved_shrine';

export interface SF5Platform {
  id: string;
  label: string;
  location: SF5LocationName;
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
  surface: SF5Surface;
  tier: 1 | 2 | 3;
  isEnclosed?: boolean;
  isPrecision?: boolean;
  isRestLedge?: boolean;
  isOptionalDetour?: boolean;
  isInterior?: boolean;
  isBridge?: boolean;
  thickness?: number;
  skipMesh?: boolean;
}

export type SF5StructureKind =
  | 'colossal_trunk'
  | 'hollow_trunk_arch'
  | 'root_tunnel_arch'
  | 'ruin_tower_split'
  | 'overgrown_gate'
  | 'ruin_wall'
  | 'shrine_pillar'
  | 'shrine_altar_dais'
  | 'shrine_hall_shell'
  | 'guardian_statue'
  | 'waterfall_cliff'
  | 'canopy_treehouse'
  | 'heartwood_rotunda'
  | 'heartwood_core_pillar'
  | 'iron_seal_gate'
  | 'ceiling_root_web';

export interface SF5StructureDef {
  id: string;
  name: string;
  kind: SF5StructureKind;
  location: SF5LocationName;
  x: number;
  y: number;
  z: number;
  width: number;
  depth: number;
  height: number;
  rotY: number;
  skipAutoCollider?: boolean;
  hasLanterns?: boolean;
  hasBanner?: boolean;
  bannerColor?: 'crimson' | 'tattered';
  purpose: string;
}

export interface SF5RootArchDef {
  id: string;
  points: Array<[number, number, number]>;
  radius: number;
  location: SF5LocationName;
  material: 'bark' | 'heartwood' | 'root';
}

export interface SF5TreeDef {
  x: number;
  y: number;
  z: number;
  radius: number;
  height: number;
  rotY: number;
  leanX: number;
  leanZ: number;
  variant: 'colossal' | 'twisted' | 'ancient_pine' | 'canopy_giant';
  hasCanopy: boolean;
}

export interface SF5VineDef {
  x: number;
  topY: number;
  z: number;
  length: number;
  phase: number;
}

export interface SF5BannerDef {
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

export interface SF5LanternDef {
  id: string;
  x: number;
  y: number;
  z: number;
  kind: 'wall_sconce' | 'hanging_chain' | 'brazier' | 'sap_crystal' | 'shrine_flame';
  colorHex: number;
}

export interface SF5GateDef {
  id: string;
  label: string;
  location: SF5LocationName;
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
  isPermanentSeal?: boolean;
  bypassMethod: string;
}

export interface SF5Waypoint {
  id: string;
  name: string;
  x: number;
  y: number;
  z: number;
  yaw: number;
  zone: SF5LocationName;
  description: string;
  isCheckpoint?: boolean;
  isInterior?: boolean;
  tier: 1 | 2 | 3;
}

export interface SF5LocationMeta {
  name: SF5LocationName;
  shortLabel: string;
  order: number;
  minX: number;
  maxX: number;
  centerX: number;
  centerY: number;
  centerZ: number;
  enclosureRatioTarget: number;
  tierSpan: string;
  progressionRequirement: string;
}

export interface SF5RouteDef {
  id: string;
  name: string;
  location: SF5LocationName;
  difficulty: 'challenging' | 'advanced' | 'extreme';
  startX: number;
  startY: number;
  startZ: number;
  endX: number;
  endY: number;
  endZ: number;
  mechanics: string[];
  anchorIds: string[];
  hazardIds: string[];
  restSpots: Array<{ x: number; y: number; z: number; label: string }>;
  checkpointId: string;
  description: string;
}

export interface SF5WaterBasinDef {
  id: string;
  centerX: number;
  centerZ: number;
  radiusX: number;
  radiusZ: number;
  surfaceY: number;
  bedY: number;
}
