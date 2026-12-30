/**
 * Aurelion District 2: Shadow Forest (SF-4, Locations 1–5) — Pure Data Types
 *
 * Zero Three.js / DOM imports so world definitions, linearity rules,
 * traversal clearances, hazard timings, and progression gates can be
 * unit-tested deterministically with node:test.
 *
 * Canonical naming follows Aurelion_World_Progression_and_District_Map.pdf:
 *   "Shadow Forest – <Sublocation Name>"
 */

export const SHADOW_FOREST_SF4_LOCATIONS = [
  'Shadow Forest – Western Treeline',
  "Shadow Forest – Laringa's Trail",
  'Shadow Forest – Whispering Woods',
  'Shadow Forest – Fallen Tree Bridge',
  "Shadow Forest – Hunter's Ruins",
] as const;

export type ShadowForestLocationName = (typeof SHADOW_FOREST_SF4_LOCATIONS)[number];

export type ShadowForestSurface =
  | 'moss_stone'
  | 'bark'
  | 'root'
  | 'slate'
  | 'wood'
  | 'dirt'
  | 'iron'
  | 'wet_rock';

export interface ShadowForestPlatform {
  id: string;
  label: string;
  location: ShadowForestLocationName;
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
  surface: ShadowForestSurface;
  /** True for elevated decks, tree trunk segments, bridge spans, catwalks */
  isElevatedDeck?: boolean;
  /** True for enclosed/interior ruin floors */
  isInterior?: boolean;
  /** True for precision balance beams/trunk spines (< 2m wide) */
  isPrecision?: boolean;
  /** True for authored waiting / 3-hero rest ledges */
  isRestLedge?: boolean;
  /** True for optional controlled detours that reconnect to the main route */
  isOptionalDetour?: boolean;
  /** Visual thickness (meters) for extruded slab/deck geometry */
  thickness?: number;
  /** Skip auto-generating flat slab mesh (used when Fallen Tree or custom mesh renders it) */
  skipMesh?: boolean;
}

export type ShadowForestStructureKind =
  | 'stone_arch'
  | 'gatehouse_twin'
  | 'ruin_wall'
  | 'gothic_tower'
  | 'collapsed_tower'
  | 'cloister_wing'
  | 'crypt_corridor'
  | 'bridge_pier'
  | 'shrine_alcove'
  | 'viaduct_wall'
  | 'iron_gate_frame'
  | 'puzzle_chamber_shell'
  | 'waterfall_cliff';

export interface ShadowForestStructureDef {
  id: string;
  name: string;
  kind: ShadowForestStructureKind;
  location: ShadowForestLocationName;
  x: number;
  y: number;
  z: number;
  width: number;
  depth: number;
  height: number;
  rotY: number;
  /** Solid collider skipped for hollow arches, corridors, towers with enterable interiors */
  skipAutoCollider?: boolean;
  hasLanterns?: boolean;
  hasBanner?: boolean;
  bannerColor?: 'crimson' | 'tattered';
  purpose: string;
}

export interface ShadowForestTreeDef {
  x: number;
  y: number;
  z: number;
  scale: number;
  rotY: number;
  lean: number;
  variant: 'twisted' | 'ancient_pine' | 'dead_snag' | 'root_cluster';
}

export interface ShadowForestBannerDef {
  id: string;
  x: number;
  y: number;
  z: number;
  width: number;
  height: number;
  rotY: number;
  color: 'crimson' | 'tattered';
  /** Decorative banners remain strictly non-grabbable unless paired with traversal anchor */
  traversalEnabled: boolean;
  anchorId?: string;
}

export interface ShadowForestLanternDef {
  id: string;
  x: number;
  y: number;
  z: number;
  kind: 'wall_sconce' | 'hanging_chain' | 'brazier' | 'rune_pillar';
  colorHex: number;
}

export interface ShadowForestGateDef {
  id: string;
  label: string;
  location: ShadowForestLocationName;
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
  /** True for permanent sealed boundary gate (e.g. SF-5 exit seal) */
  isPermanentSeal?: boolean;
  bypassMethod: string;
}

export interface ShadowForestWaypoint {
  id: string;
  name: string;
  x: number;
  y: number;
  z: number;
  yaw: number;
  zone: ShadowForestLocationName;
  description: string;
  isCheckpoint?: boolean;
  isInterior?: boolean;
}

export interface ShadowForestLocationMeta {
  name: ShadowForestLocationName;
  shortLabel: string;
  order: number;
  minX: number;
  maxX: number;
  centerX: number;
  centerY: number;
  centerZ: number;
  targetWidthDesc: string;
  progressionRequirement: string;
}

export interface ShadowForestRouteDef {
  id: string;
  name: string;
  location: ShadowForestLocationName;
  difficulty: 'intro' | 'moderate' | 'challenging' | 'advanced';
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
