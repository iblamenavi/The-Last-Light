import type {
  BoxCollider,
  BrazierPlacement,
  CylinderCollider,
  PillarPlacement,
  ShardPlacement,
  TerraceZone,
} from './types';
import {
  CASTLE_BOX_COLLIDERS,
  CASTLE_BRAZIERS,
  CASTLE_PILLARS,
  CASTLE_SHARDS,
  CASTLE_TERRACE_ZONES,
} from './castleLayout';
import {
  KINGDOM_BOX_COLLIDERS,
  KINGDOM_SHARDS,
  KINGDOM_TERRACE_ZONES,
  KINGDOM_WORLD_BOUNDS,
  KINGDOM_ZONE_NAMES,
} from './kingdomLayout';

export const PLAYER_RADIUS = 0.44;
export const PLAYER_HEIGHT = 1.82;

/**
 * Vareth — Phase 02 Linear Interconnected Adventure Layout
 * Inspired by Prince of Persia: The Two Thrones:
 * Long, narrow, winding forward progression (~195m continuous south-to-north route)
 * with controlled horizontal width (mostly 4m–7m corridors; wider only at focal courts),
 * multi-level elevation changes (-3.6m catacombs to +5.8m rooftops), split optional
 * alcoves that rejoin the main path, and real physical stair/bridge connections.
 *
 * Single source of truth driving BOTH physics collision AND 3D geometry generation.
 */
export const WORLD_BOUNDS = KINGDOM_WORLD_BOUNDS;

export const SPAWN_POINT = {
  x: 0,
  y: 0,
  z: 4.5,
  yaw: Math.PI, // Facing north (-Z) through the Grand Ruined Archway
};

export const ALL_ZONE_NAMES = [
  'Ruined Courtyard',
  'Abandoned Streets',
  'Old Marketplace',
  'Castle Rooftops',
  'Royal Castle Entrance',
  'Underground Catacombs',
  'Chasm Bridge',
  'Grand Entrance Hall',
  'Royal Corridors',
  'Great Hall',
  'Royal Library',
  'Upper Castle Floors',
  'Royal Chambers',
  'Underground Prison',
  'Ancient Catacombs',
  'Throne Room',
  ...KINGDOM_ZONE_NAMES,
] as const;

export type VarethZoneName = (typeof ALL_ZONE_NAMES)[number];

/**
 * Walkable floor slabs, winding lanes, ramps, skybridges, and catacomb corridors.
 * Ground height lookup picks the highest walkable surface <= currentY + STEP_UP_MAX.
 */
export const TERRACE_ZONES: TerraceZone[] = [
  // =========================================================
  // 1. RUINED COURTYARD (z = +10 .. -16, focused width ~11m)
  // =========================================================
  { id: 'cy_main', minX: -5.8, maxX: 5.8, minZ: -5.4, maxZ: 10.4, height: 0.0 },
  { id: 'cy_dais', minX: -2.2, maxX: 2.2, minZ: -1.8, maxZ: 2.6, height: 0.14 },
  // Solid side terrace shoulders flanking archway stairs (no corner floor gaps)
  { id: 'cy_wing_w', minX: -5.8, maxX: -3.2, minZ: -12.0, maxZ: -5.4, height: 0.62 },
  { id: 'cy_wing_e', minX: 3.2, maxX: 5.8, minZ: -12.0, maxZ: -5.4, height: 0.62 },
  // Optional narrow west balcony ledge (holds Shard 1)
  { id: 'cy_west_ledge', minX: -5.8, maxX: -3.4, minZ: -4.6, maxZ: -1.0, height: 0.65 },
  // Broad stairs rising from courtyard (y=0) to archway threshold (y=0.62)
  {
    id: 'cy_arch_stairs',
    minX: -3.2,
    maxX: 3.2,
    minZ: -7.8,
    maxZ: -5.2,
    height: 0.62,
    rampAxis: 'z',
    rampStart: -5.2,
    rampEnd: -7.8,
    startHeight: 0.0,
    endHeight: 0.62,
  },
  // Archway threshold passage leading into Abandoned Streets
  { id: 'cy_arch_passage', minX: -3.6, maxX: 3.6, minZ: -16.0, maxZ: -7.8, height: 0.62 },

  // =========================================================
  // 2. ABANDONED STREETS (z = -16 .. -56, winding S-curve, ~5.6–7m wide)
  // =========================================================
  // Segment A: straight narrow avenue north from archway
  { id: 'st_seg_a', minX: -3.5, maxX: 3.5, minZ: -28.0, maxZ: -16.0, height: 0.62 },
  // Segment B: bends west around ruined house corner
  { id: 'st_seg_b_turn', minX: -9.8, maxX: 3.5, minZ: -33.5, maxZ: -27.5, height: 0.62 },
  // Segment C: narrow western alley heading north
  { id: 'st_seg_c', minX: -10.0, maxX: -3.8, minZ: -47.0, maxZ: -33.0, height: 0.62 },
  // Optional Shadow Alley split off west side (holds Shard 2, rejoins at z=-42)
  { id: 'st_opt_alley', minX: -15.2, maxX: -9.8, minZ: -43.5, maxZ: -33.5, height: 0.92 },
  // Segment D: bends east + stepped climb toward Old Marketplace gate
  { id: 'st_seg_d_turn', minX: -10.0, maxX: 6.8, minZ: -51.5, maxZ: -45.5, height: 0.62 },
  {
    id: 'st_to_market_steps',
    minX: 0.8,
    maxX: 6.8,
    minZ: -56.0,
    maxZ: -51.2,
    height: 1.1,
    rampAxis: 'z',
    rampStart: -51.2,
    rampEnd: -56.0,
    startHeight: 0.62,
    endHeight: 1.1,
  },

  // =========================================================
  // 3. OLD MARKETPLACE (z = -56 .. -86, compact bazaar court ~13m wide)
  // =========================================================
  { id: 'mk_plaza', minX: -2.6, maxX: 10.6, minZ: -86.0, maxZ: -56.0, height: 1.1 },
  // Central fountain plinth
  { id: 'mk_fountain_plinth', minX: 1.9, maxX: 6.1, minZ: -73.0, maxZ: -68.8, height: 1.38 },
  // Optional Hidden Vendor Alcove off east side (holds Shard 3)
  { id: 'mk_secret_alcove', minX: 10.4, maxX: 15.6, minZ: -72.0, maxZ: -63.5, height: 1.4 },
  // Narrow north-east stair exit climbing to Castle Rooftops timber scaffold
  {
    id: 'mk_roof_ramp_1',
    minX: 4.5,
    maxX: 9.2,
    minZ: -92.5,
    maxZ: -83.5,
    height: 3.25,
    rampAxis: 'z',
    rampStart: -83.5,
    rampEnd: -92.5,
    startHeight: 1.1,
    endHeight: 3.25,
    isBridge: true,
  },
  { id: 'mk_roof_landing', minX: 4.2, maxX: 9.8, minZ: -97.0, maxZ: -92.2, height: 3.25, isBridge: true },
  {
    id: 'mk_roof_ramp_2',
    minX: 4.5,
    maxX: 9.2,
    minZ: -103.0,
    maxZ: -96.8,
    height: 5.2,
    rampAxis: 'z',
    rampStart: -96.8,
    rampEnd: -103.0,
    startHeight: 3.25,
    endHeight: 5.2,
    isBridge: true,
  },

  // =========================================================
  // 4. CASTLE ROOFTOPS (z = -96 .. -128, narrow elevated skyway loop!)
  // =========================================================
  // East parapet landing overlooking the bazaar below
  { id: 'rf_east_deck', minX: 3.5, maxX: 9.8, minZ: -108.5, maxZ: -102.5, height: 5.2, isBridge: true },
  // Suspended stone skybridge crossing west over chasm
  { id: 'rf_skybridge_1', minX: -10.8, maxX: 4.0, minZ: -108.5, maxZ: -103.8, height: 5.2, isBridge: true },
  // Narrow west rooftop promenade heading north
  { id: 'rf_west_lane', minX: -11.2, maxX: -6.4, minZ: -123.5, maxZ: -103.8, height: 5.2, isBridge: true },
  // Optional High Spire Perch west of main rooftop path (holds Shard 4)
  { id: 'rf_secret_spire', minX: -16.8, maxX: -11.0, minZ: -116.5, maxZ: -111.5, height: 5.8, isBridge: true },
  // Upper stone bridge swinging back to center castle axis
  { id: 'rf_skybridge_2', minX: -10.8, maxX: 3.2, minZ: -124.2, maxZ: -119.4, height: 5.2, isBridge: true },
  // Descending monumental stone ramp down into Royal Castle Entrance viaduct
  {
    id: 'rf_castle_descent',
    minX: -2.8,
    maxX: 2.8,
    minZ: -133.5,
    maxZ: -123.8,
    height: 5.2,
    rampAxis: 'z',
    rampStart: -123.8,
    rampEnd: -133.5,
    startHeight: 5.2,
    endHeight: 2.6,
    isBridge: true,
  },

  // =========================================================
  // 5. ROYAL CASTLE ENTRANCE (z = -133 .. -158, narrow viaduct -> 18m story arena)
  // =========================================================
  // Approach viaduct bridge (6m wide)
  { id: 'cs_viaduct', minX: -3.2, maxX: 3.2, minZ: -139.0, maxZ: -133.0, height: 2.6 },
  // Grand Gatehouse Forecourt (intentional wider combat/story arena)
  { id: 'cs_arena', minX: -9.4, maxX: 9.4, minZ: -158.0, maxZ: -138.8, height: 2.6 },
  // Raised royal gate dais directly before closed iron portcullis
  { id: 'cs_gate_dais', minX: -5.2, maxX: 5.2, minZ: -157.8, maxZ: -152.5, height: 3.0 },
  // East gatehouse cellar stairwell descending down into Underground Catacombs!
  {
    id: 'cs_to_catacomb_stairs',
    minX: 5.6,
    maxX: 9.2,
    minZ: -162.5,
    maxZ: -149.5,
    height: 2.6,
    rampAxis: 'z',
    rampStart: -149.5,
    rampEnd: -162.5,
    startHeight: 2.6,
    endHeight: -3.6,
  },

  // =========================================================
  // 6. UNDERGROUND CATACOMBS (z = -160 .. -189, y = -3.6 -> -2.6 cliff threshold)
  // =========================================================
  // East entry landing beneath the castle wall
  { id: 'ct_east_entry', minX: 4.8, maxX: 10.2, minZ: -169.5, maxZ: -162.0, height: -3.6 },
  // Vaulted west-turning cross corridor
  { id: 'ct_cross_hall', minX: -6.5, maxX: 5.2, minZ: -169.0, maxZ: -163.2, height: -3.6 },
  // Optional Hidden Ossuary Crypt west side chamber (holds Shard 6)
  { id: 'ct_ossuary_crypt', minX: -14.2, maxX: -6.2, minZ: -170.5, maxZ: -161.5, height: -3.6 },
  // Main north crypt corridor leading to cliffside exit overlooking next region
  { id: 'ct_north_tunnel', minX: -3.2, maxX: 3.2, minZ: -183.5, maxZ: -168.5, height: -3.6 },
  // Short ascending cliff-exit stair opening directly onto the Chasm Bridge!
  {
    id: 'ct_exit_stairs',
    minX: -3.2,
    maxX: 3.2,
    minZ: -188.8,
    maxZ: -183.2,
    height: -2.6,
    rampAxis: 'z',
    rampStart: -183.2,
    rampEnd: -188.8,
    startHeight: -3.6,
    endHeight: -2.6,
  },

  // =========================================================
  // 7 & 8. CHASM BRIDGE + EXPANDED 9-AREA ROYAL CASTLE
  // =========================================================
  ...CASTLE_TERRACE_ZONES,
  ...KINGDOM_TERRACE_ZONES,
];

export const PILLAR_PLACEMENTS: PillarPlacement[] = [
  // Ruined Courtyard framing pillars (narrow, cinematic entrance)
  { x: -4.4, y: 0, z: -0.6, height: 5.2, radius: 0.48, broken: true, hasFallenDrum: true, fallenOffsetX: 1.2, fallenOffsetZ: 0.7, fallenRotY: 0.6 },
  { x: 4.4, y: 0, z: -0.6, height: 6.2, radius: 0.48, broken: false },
  { x: -4.4, y: 0, z: 4.8, height: 6.0, radius: 0.48, broken: false },
  { x: 4.4, y: 0, z: 4.8, height: 4.1, radius: 0.48, broken: true },

  // Abandoned Streets bend landmarks
  { x: -2.8, y: 0.62, z: -22.5, height: 4.8, radius: 0.4, broken: false },
  { x: 2.8, y: 0.62, z: -22.5, height: 4.8, radius: 0.4, broken: true },
  { x: -8.8, y: 0.62, z: -38.5, height: 4.6, radius: 0.4, broken: false },

  // Royal Castle Entrance grand arena colonnade
  { x: -6.8, y: 2.6, z: -143.5, height: 8.2, radius: 0.68, broken: false },
  { x: 6.8, y: 2.6, z: -143.5, height: 8.2, radius: 0.68, broken: false },
  { x: -6.8, y: 2.6, z: -150.5, height: 8.2, radius: 0.68, broken: false },

  // Underground Catacombs vaulted support piers
  { x: 5.2, y: -3.6, z: -165.8, height: 4.4, radius: 0.42, broken: false },
  { x: -2.8, y: -3.6, z: -175.0, height: 4.4, radius: 0.4, broken: false },
  { x: 2.8, y: -3.6, z: -175.0, height: 4.4, radius: 0.4, broken: false },

  ...CASTLE_PILLARS,
];

/**
 * Braziers & spectral sconces guiding the player's eye down the linear journey.
 * Active dynamic PointLights strictly capped at 6 for smooth Android performance.
 */
export const BRAZIER_PLACEMENTS: BrazierPlacement[] = [
  // Ruined Courtyard
  { x: -2.9, y: 0.62, z: -8.4, scale: 1.0, hasLight: true },
  { x: 2.9, y: 0.62, z: -8.4, scale: 1.0, hasLight: false },
  { x: -3.3, y: 0, z: 2.2, scale: 0.9, hasLight: false },
  { x: 3.3, y: 0, z: 2.2, scale: 0.9, hasLight: false },

  // Abandoned Streets breadcrumbing the S-curve turns
  { x: 2.4, y: 0.62, z: -26.5, scale: 0.88, hasLight: true },
  { x: -8.6, y: 0.62, z: -31.8, scale: 0.88, hasLight: false },
  { x: -8.6, y: 0.62, z: -46.8, scale: 0.88, hasLight: false },
  { x: 1.6, y: 1.1, z: -56.6, scale: 0.9, hasLight: false },

  // Old Marketplace fountain & scaffold cue
  { x: 1.0, y: 1.1, z: -70.8, scale: 0.94, hasLight: true },
  { x: 7.2, y: 1.1, z: -70.8, scale: 0.94, hasLight: false },
  { x: 6.8, y: 1.1, z: -82.8, scale: 0.9, hasLight: false },

  // Castle Rooftops skybridge beacons
  { x: 8.6, y: 5.2, z: -104.2, scale: 0.86, hasLight: false },
  { x: -9.8, y: 5.2, z: -104.8, scale: 0.86, hasLight: false },
  { x: -9.8, y: 5.2, z: -120.8, scale: 0.86, hasLight: false },
  { x: 1.8, y: 5.2, z: -123.5, scale: 0.86, hasLight: false },

  // Royal Castle Entrance arena
  { x: -4.2, y: 2.6, z: -140.5, scale: 1.12, hasLight: true },
  { x: 4.2, y: 2.6, z: -140.5, scale: 1.12, hasLight: false },
  { x: -4.6, y: 3.0, z: -153.2, scale: 1.08, hasLight: false },
  { x: 4.6, y: 3.0, z: -153.2, scale: 1.08, hasLight: false },

  // Underground Catacombs (spectral teal guiding beacons)
  { x: 7.4, y: -3.6, z: -165.8, scale: 0.8, color: 0x67b8d9, hasLight: true },
  { x: -1.6, y: -3.6, z: -166.0, scale: 0.78, color: 0x67b8d9, hasLight: false },
  { x: -11.4, y: -3.6, z: -166.0, scale: 0.82, color: 0xd9624c, hasLight: false },
  { x: 0.0, y: -3.6, z: -179.5, scale: 0.82, color: 0x67b8d9, hasLight: false },
  { x: -2.2, y: -2.6, z: -187.4, scale: 0.88, color: 0xff8a38, hasLight: false },

  ...CASTLE_BRAZIERS,
];

/**
 * Exploration Light Shards placed along side alcoves, perches, Secret Vault,
 * Warden Vault Cell, and the final Crown of Light in the Throne Room.
 */
export const SHARD_PLACEMENTS: ShardPlacement[] = [
  { id: 'shard_courtyard', x: -4.6, y: 1.55, z: -2.8, zone: 'Ruined Courtyard', label: 'West Balcony' },
  { id: 'shard_alley', x: -13.2, y: 1.85, z: -38.5, zone: 'Abandoned Streets', label: 'Shadow Alley' },
  { id: 'shard_market', x: 13.6, y: 2.35, z: -67.8, zone: 'Old Marketplace', label: 'Hidden Vendor' },
  { id: 'shard_rooftops', x: -14.2, y: 6.75, z: -114.0, zone: 'Castle Rooftops', label: 'High Spire Perch' },
  { id: 'shard_castle', x: -7.8, y: 3.55, z: -148.0, zone: 'Royal Castle Entrance', label: 'West Battlement' },
  { id: 'shard_catacombs', x: -12.0, y: -2.55, z: -166.0, zone: 'Underground Catacombs', label: 'Ossuary Crypt' },
  ...CASTLE_SHARDS,
  ...KINGDOM_SHARDS,
];

/**
 * Solid walls, enclosing medieval facades, cliff parapets, and obstacle colliders.
 * Strictly tight around corridors while guaranteeing every single transition, turn,
 * stair, skybridge, and optional side nook stays completely unblocked!
 */
export const BOX_COLLIDERS: BoxCollider[] = [
  // ----- 1. RUINED COURTYARD (narrow sanctuary) -----
  { id: 'cy_west', minX: -6.9, maxX: -5.8, minZ: -16.0, maxZ: 11.2, minY: 0, maxY: 4.8, blocksCamera: true },
  { id: 'cy_east', minX: 5.8, maxX: 6.9, minZ: -16.0, maxZ: 11.2, minY: 0, maxY: 4.8, blocksCamera: true },
  // South parapet split open x: -3.2..3.2 leading physically into City Entrance boulevard!
  { id: 'cy_south_w', minX: -6.9, maxX: -3.2, minZ: 10.3, maxZ: 11.4, minY: 0, maxY: 1.5, blocksCamera: false },
  { id: 'cy_south_e', minX: 3.2, maxX: 6.9, minZ: 10.3, maxZ: 11.4, minY: 0, maxY: 1.5, blocksCamera: false },
  // Archway flanking walls (open x: -2.8..2.8)
  { id: 'cy_arch_w', minX: -6.9, maxX: -2.85, minZ: -12.6, maxZ: -11.3, minY: 0, maxY: 5.4, blocksCamera: true },
  { id: 'cy_arch_e', minX: 2.85, maxX: 6.9, minZ: -12.6, maxZ: -11.3, minY: 0, maxY: 5.4, blocksCamera: true },
  // Courtyard fallen drum props
  { id: 'cy_drum_w', minX: -3.7, maxX: -2.7, minZ: -0.4, maxZ: 0.6, minY: 0, maxY: 0.78, blocksCamera: false },

  // ----- 2. ABANDONED STREETS (winding townhouse canyon) -----
  // Segment A east & west houses (z: -16..-27.5)
  { id: 'st_w1', minX: -9.8, maxX: -3.6, minZ: -27.5, maxZ: -16.0, minY: 0.62, maxY: 6.0, blocksCamera: true },
  { id: 'st_e1', minX: 3.6, maxX: 10.0, minZ: -34.0, maxZ: -16.0, minY: 0.62, maxY: 6.2, blocksCamera: true },
  // Broken cart obstacle on edge of narrow lane (leaves wide clearance on east side)
  { id: 'st_cart', minX: -2.8, maxX: -1.1, minZ: -24.8, maxZ: -23.0, minY: 0.62, maxY: 1.75, blocksCamera: false },
  // South wall of turn corner B
  { id: 'st_b_north', minX: -10.5, maxX: -3.7, minZ: -34.0, maxZ: -33.2, minY: 0.62, maxY: 0.62, blocksCamera: false }, // open north
  // Segment C east inner house (between Seg C & return bend)
  { id: 'st_mid_block', minX: -3.7, maxX: 10.0, minZ: -45.5, maxZ: -33.6, minY: 0.62, maxY: 6.0, blocksCamera: true },
  // Segment C west wall split open at z: -43..-34 for optional Shadow Alley!
  { id: 'st_opt_n', minX: -16.2, maxX: -15.2, minZ: -44.2, maxZ: -33.0, minY: 0.62, maxY: 5.0, blocksCamera: true },
  { id: 'st_opt_s', minX: -16.2, maxX: -9.8, minZ: -33.6, maxZ: -32.6, minY: 0.62, maxY: 5.0, blocksCamera: true },
  { id: 'st_opt_top', minX: -16.2, maxX: -9.8, minZ: -44.2, maxZ: -43.4, minY: 0.62, maxY: 5.0, blocksCamera: true },
  // Bend D outer walls framing turn east into Marketplace steps
  { id: 'st_d_west', minX: -11.0, maxX: -10.0, minZ: -52.2, maxZ: -43.5, minY: 0.62, maxY: 5.4, blocksCamera: true },
  { id: 'st_d_north', minX: -11.0, maxX: 0.7, minZ: -52.5, maxZ: -51.5, minY: 0.62, maxY: 5.4, blocksCamera: true },
  { id: 'st_d_east', minX: 6.9, maxX: 10.2, minZ: -56.2, maxZ: -45.5, minY: 0.62, maxY: 5.4, blocksCamera: true },

  // ----- 3. OLD MARKETPLACE (focused bazaar court) -----
  { id: 'mk_west', minX: -3.8, maxX: -2.6, minZ: -86.5, maxZ: -55.8, minY: 1.1, maxY: 5.6, blocksCamera: true },
  { id: 'mk_south_w', minX: -3.8, maxX: 0.7, minZ: -56.6, maxZ: -55.4, minY: 1.1, maxY: 5.0, blocksCamera: true },
  { id: 'mk_south_e', minX: 6.9, maxX: 11.6, minZ: -56.6, maxZ: -55.4, minY: 1.1, maxY: 5.0, blocksCamera: true },
  // East wall split open at z: -71.5..-64.0 for optional Hidden Vendor alcove!
  { id: 'mk_east_s', minX: 10.6, maxX: 11.8, minZ: -63.6, maxZ: -55.8, minY: 1.1, maxY: 5.2, blocksCamera: true },
  { id: 'mk_east_n', minX: 10.6, maxX: 11.8, minZ: -86.5, maxZ: -71.8, minY: 1.1, maxY: 5.2, blocksCamera: true },
  { id: 'mk_alc_e', minX: 15.6, maxX: 16.6, minZ: -72.6, maxZ: -63.0, minY: 1.1, maxY: 4.5, blocksCamera: true },
  { id: 'mk_alc_s', minX: 10.6, maxX: 16.6, minZ: -63.6, maxZ: -62.6, minY: 1.1, maxY: 4.5, blocksCamera: true },
  { id: 'mk_alc_n', minX: 10.6, maxX: 16.6, minZ: -72.8, maxZ: -71.8, minY: 1.1, maxY: 4.5, blocksCamera: true },
  // North marketplace wall open x: 4.5..9.2 for timber rooftop scaffold ramp!
  { id: 'mk_north_w', minX: -3.8, maxX: 4.4, minZ: -87.0, maxZ: -85.8, minY: 1.1, maxY: 5.6, blocksCamera: true },
  { id: 'mk_north_e', minX: 9.3, maxX: 11.8, minZ: -87.0, maxZ: -85.8, minY: 1.1, maxY: 5.6, blocksCamera: true },
  // Market fountain basin & stalls
  { id: 'mk_fountain_core', minX: 3.1, maxX: 4.9, minZ: -71.8, maxZ: -70.0, minY: 1.1, maxY: 2.8, blocksCamera: false },
  { id: 'mk_stall_w', minX: -1.6, maxX: 0.2, minZ: -66.0, maxZ: -62.8, minY: 1.1, maxY: 2.2, blocksCamera: false },
  { id: 'mk_stall_e', minX: 7.4, maxX: 9.4, minZ: -79.2, maxZ: -75.8, minY: 1.1, maxY: 2.2, blocksCamera: false },

  // ----- 4. CASTLE ROOFTOPS (parapet rails keeping narrow bridges safe) -----
  { id: 'rf_east_rail_n', minX: 3.5, maxX: 10.2, minZ: -109.2, maxZ: -108.5, minY: 5.2, maxY: 6.2, blocksCamera: false },
  { id: 'rf_east_rail_e', minX: 9.8, maxX: 10.4, minZ: -109.0, maxZ: -102.5, minY: 5.2, maxY: 6.2, blocksCamera: false },
  { id: 'rf_sb1_n', minX: -10.8, maxX: 3.6, minZ: -109.0, maxZ: -108.5, minY: 5.2, maxY: 6.1, blocksCamera: false },
  { id: 'rf_sb1_s', minX: -6.4, maxX: 4.0, minZ: -103.8, maxZ: -103.3, minY: 5.2, maxY: 6.1, blocksCamera: false },
  { id: 'rf_west_e', minX: -6.4, maxX: -5.9, minZ: -119.4, maxZ: -108.5, minY: 5.2, maxY: 6.1, blocksCamera: false },
  { id: 'rf_west_s', minX: -11.5, maxX: -6.4, minZ: -103.8, maxZ: -103.3, minY: 5.2, maxY: 6.1, blocksCamera: false },
  { id: 'rf_spire_w', minX: -17.3, maxX: -16.8, minZ: -116.8, maxZ: -111.2, minY: 5.8, maxY: 6.8, blocksCamera: false },

  // ----- 5. ROYAL CASTLE ENTRANCE (viaduct -> focused gatehouse arena) -----
  { id: 'cs_west', minX: -10.6, maxX: -9.4, minZ: -158.6, maxZ: -138.6, minY: 2.6, maxY: 8.6, blocksCamera: true },
  { id: 'cs_east', minX: 9.4, maxX: 10.6, minZ: -158.6, maxZ: -138.6, minY: 2.6, maxY: 8.6, blocksCamera: true },
  // Arena south parapet rails flanking viaduct opening (x: -3.2..3.2)
  { id: 'cs_south_w', minX: -10.6, maxX: -3.3, minZ: -139.2, maxZ: -138.2, minY: 2.6, maxY: 4.2, blocksCamera: false },
  { id: 'cs_south_e', minX: 3.3, maxX: 10.6, minZ: -139.2, maxZ: -138.2, minY: 2.6, maxY: 4.2, blocksCamera: false },
  // Massive Gatehouse rear wall & portcullis (leaves east cellar descent x: 5.6..9.2 OPEN!)
  { id: 'cs_gate_w', minX: -10.6, maxX: -4.2, minZ: -159.4, maxZ: -156.8, minY: 2.6, maxY: 14.0, blocksCamera: true },
  { id: 'cs_portcullis', minX: -4.2, maxX: 4.2, minZ: -158.4, maxZ: -157.4, minY: 2.6, maxY: 10.5, blocksCamera: true },
  { id: 'cs_gate_mid', minX: 4.2, maxX: 5.5, minZ: -159.4, maxZ: -156.8, minY: 2.6, maxY: 14.0, blocksCamera: true },

  // ----- 6. UNDERGROUND CATACOMBS (y = -3.6 .. +0.8 vaulted crypt tunnels) -----
  { id: 'ct_east_w', minX: 10.2, maxX: 11.4, minZ: -170.2, maxZ: -158.0, minY: -3.8, maxY: 0.8, blocksCamera: true },
  { id: 'ct_east_s', minX: 4.8, maxX: 10.6, minZ: -170.2, maxZ: -169.0, minY: -3.8, maxY: 0.8, blocksCamera: true },
  { id: 'ct_cross_n', minX: -14.8, maxX: 5.5, minZ: -163.2, maxZ: -162.0, minY: -3.8, maxY: 0.8, blocksCamera: true },
  // South wall split open at x: -3.2..3.2 for North Crypt Tunnel!
  { id: 'ct_cross_sw', minX: -14.8, maxX: -3.3, minZ: -170.2, maxZ: -169.0, minY: -3.8, maxY: 0.8, blocksCamera: true },
  { id: 'ct_cross_se', minX: 3.3, maxX: 5.2, minZ: -170.2, maxZ: -169.0, minY: -3.8, maxY: 0.8, blocksCamera: true },
  // Hidden Ossuary Crypt west wall split open z: -168.4..-163.6 for Extended Catacombs tunnel!
  { id: 'ct_oss_ws', minX: -15.2, maxX: -14.2, minZ: -163.6, maxZ: -161.2, minY: -3.8, maxY: 0.8, blocksCamera: true },
  { id: 'ct_oss_wn', minX: -15.2, maxX: -14.2, minZ: -170.8, maxZ: -168.4, minY: -3.8, maxY: 0.8, blocksCamera: true },
  { id: 'ct_sarc', minX: -11.0, maxX: -9.6, minZ: -167.4, maxZ: -164.6, minY: -3.6, maxY: -2.4, blocksCamera: false },
  // North Crypt Tunnel side walls (gate OPEN leading out onto Chasm Bridge!)
  { id: 'ct_tun_w', minX: -4.4, maxX: -3.2, minZ: -189.4, maxZ: -169.0, minY: -3.8, maxY: 1.4, blocksCamera: true },
  { id: 'ct_tun_e', minX: 3.2, maxX: 4.4, minZ: -189.4, maxZ: -169.0, minY: -3.8, maxY: 1.4, blocksCamera: true },

  ...CASTLE_BOX_COLLIDERS,
  ...KINGDOM_BOX_COLLIDERS,
];

export const CYLINDER_COLLIDERS: CylinderCollider[] = [
  ...PILLAR_PLACEMENTS.map((p, i) => ({
    id: `pillar_${i}`,
    x: p.x,
    z: p.z,
    radius: p.radius + 0.14,
    minY: p.y,
    maxY: p.y + p.height,
    blocksCamera: true,
  })),
  ...BRAZIER_PLACEMENTS.map((b, i) => ({
    id: `brazier_${i}`,
    x: b.x,
    z: b.z,
    radius: 0.45 * (b.scale ?? 1),
    minY: b.y,
    maxY: b.y + 1.45,
    blocksCamera: false,
  })),
];
