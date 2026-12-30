import { COASTAL_CHECKPOINTS, COASTAL_PARKOUR_ANCHORS } from '../coastal/coastalParkourMap';
import type { CheckpointDef, ParkourAnchor } from '../parkourTypes';
import { buildParkourSpatialIndex, type SpatialGrid2D } from '../spatialProbes';
import { VILLAGE_CHECKPOINTS, VILLAGE_PARKOUR_ANCHORS } from '../village/villageParkourMap';
import {
  SHADOW_FOREST_CHECKPOINTS,
  SHADOW_FOREST_PARKOUR_ANCHORS,
} from '../shadowForest/shadowForestParkourMap';
import {
  SF5_CHECKPOINTS,
  SF5_PARKOUR_ANCHORS,
  sampleAllWithSF5TerrainHeight,
  sampleAllWithSF5WalkableY,
} from '../shadowForest/sf5/sf5ParkourMap';
import {
  CS_BOUNDS,
  CS_WAYPOINTS,
  sampleCSTerrainHeight,
  sampleCSWalkableY,
} from './csLayout';
import { CURSED_SWAMP_SUBDISTRICTS, type CSRouteDef } from './csTypes';

export const CS_COMBINED_BOUNDS = {
  minX: -74,
  maxX: CS_BOUNDS.maxX,
  minZ: -106,
  maxZ: 92,
} as const;

export function sampleAllWithCSTerrainHeight(x: number, z: number): number {
  if (x >= 2110) return sampleCSTerrainHeight(x, z);
  return sampleAllWithSF5TerrainHeight(x, z);
}

export function sampleAllWithCSWalkableY(x: number, currentY: number, z: number): number {
  let base = sampleAllWithSF5WalkableY(x, currentY, z);
  if (x >= 2096) {
    const csY = sampleCSWalkableY(x, currentY, z);
    if (x >= 2112) return csY;
    if (csY > base) base = csY;
  }
  return base;
}

export const CS_CHECKPOINTS: CheckpointDef[] = CS_WAYPOINTS.filter((wp) => wp.isCheckpoint).map((wp) => ({
  id: `cp_${wp.id}`,
  name: wp.name,
  zone: wp.zone,
  x: wp.x,
  y: wp.y,
  z: wp.z,
  yaw: wp.yaw,
  activationRadius: 8.0,
}));

export const ALL_AURELION_WITH_CS_CHECKPOINTS: CheckpointDef[] = [
  ...COASTAL_CHECKPOINTS,
  ...VILLAGE_CHECKPOINTS,
  ...SHADOW_FOREST_CHECKPOINTS,
  ...SF5_CHECKPOINTS,
  ...CS_CHECKPOINTS,
];

const S1 = CURSED_SWAMP_SUBDISTRICTS[0];
const S2 = CURSED_SWAMP_SUBDISTRICTS[1];
const S3 = CURSED_SWAMP_SUBDISTRICTS[2];
const S4 = CURSED_SWAMP_SUBDISTRICTS[3];
const S5 = CURSED_SWAMP_SUBDISTRICTS[4];
const S6 = CURSED_SWAMP_SUBDISTRICTS[5];
const S7 = CURSED_SWAMP_SUBDISTRICTS[6];
const S8 = CURSED_SWAMP_SUBDISTRICTS[7];

/**
 * Complete Cursed Swamp parkour anchor network across all 8 sub-districts.
 * Exercises all 15 ParkourAnchorKinds with paired visual geometry in csWorld.ts.
 * Banners cs_banner_rc_west and cs_banner_vs_hall match CS_BANNERS 1:1.
 */
export const CS_PARKOUR_ANCHORS: ParkourAnchor[] = [
  // --- 1. THE DROWNED APPROACH ---
  { id: 'cs_ledge_da_lookout', kind: 'ledge', zone: S1, label: 'Overlook Stone Parapet', surface: 'stone', x1: 2195.2, y1: 42.0, z1: 35.0, x2: 2195.2, y2: 42.0, z2: 43.0, normalX: 1, normalY: 0, normalZ: 0, radiusOrWidth: 0.85, height: 1.8, bidirectional: true },
  { id: 'cs_vault_da_bridge', kind: 'vaultable', zone: S1, label: 'Fallen Approach Barricade', surface: 'stone', x1: 2214.0, y1: 39.2, z1: 30.2, x2: 2214.0, y2: 39.2, z2: 35.8, normalX: -1, normalY: 0, normalZ: 0, radiusOrWidth: 0.9, height: 1.15, bidirectional: true },
  { id: 'cs_wall_da_gallery', kind: 'wall_run', zone: S1, label: 'Approach North Cliff Wall-Run', surface: 'stone', x1: 2232.0, y1: 38.6, z1: 6.2, x2: 2258.0, y2: 38.6, z2: 6.2, normalX: 0, normalY: 0, normalZ: 1, radiusOrWidth: 0.6, height: 6.8, minSpeed: 3.4 },
  { id: 'cs_pole_da_gap', kind: 'pole', zone: S1, label: 'Flooded Entry Iron Crossbar', surface: 'iron', x1: 2268.0, y1: 35.2, z1: 31.0, x2: 2268.0, y2: 35.2, z2: 35.0, normalX: 1, normalY: 0, normalZ: 0, radiusOrWidth: 0.24, height: 0.24, bidirectional: true },

  // --- 2. THE SUNKEN SETTLEMENT ---
  { id: 'cs_window_ss_house', kind: 'window', zone: S2, label: 'Tenement Shutter Opening', surface: 'wood', x1: 2306.0, y1: 40.4, z1: -9.5, x2: 2306.0, y2: 40.4, z2: -6.8, normalX: 0, normalY: 0, normalZ: 1, radiusOrWidth: 1.2, height: 2.2, bidirectional: true },
  { id: 'cs_crack_ss_tenement', kind: 'crack', zone: S2, label: 'Tenement Mortar Fissure', surface: 'stone', x1: 2314.0, y1: 40.2, z1: -10.5, x2: 2314.0, y2: 48.8, z2: -10.5, normalX: 0, normalY: 0, normalZ: 1, radiusOrWidth: 0.45, height: 8.6, climbOrientation: 'vertical' },
  { id: 'cs_rope_ss_wheel', kind: 'rope', zone: S2, label: 'Waterwheel Crane Rope', surface: 'rope', x1: 2348.0, y1: 50.0, z1: 24.5, x2: 2348.0, y2: 39.0, z2: 24.5, normalX: 0, normalY: 0, normalZ: 1, radiusOrWidth: 0.35, height: 11.0 },
  { id: 'cs_beam_ss_roof', kind: 'beam', zone: S2, label: 'Market Gable Timber Beam', surface: 'wood', x1: 2348.0, y1: 49.4, z1: -13.0, x2: 2378.0, y2: 49.4, z2: -13.0, normalX: 0, normalY: 1, normalZ: 0, radiusOrWidth: 0.65, height: 0.5, bidirectional: true },
  { id: 'cs_ledge_ss_puzzle', kind: 'ledge', zone: S2, label: 'Drainage Arch Ledge', surface: 'stone', x1: 2344.0, y1: 31.2, z1: 53.8, x2: 2352.0, y2: 31.2, z2: 53.8, normalX: 0, normalY: 0, normalZ: -1, radiusOrWidth: 0.85, height: 1.5, bidirectional: true },

  // --- 3. THE HOLLOWWOOD ---
  { id: 'cs_cliff_hw_root', kind: 'cliff_climb', zone: S3, label: 'Hollowwood Root Buttress Climb', surface: 'wood', x1: 2468.0, y1: 44.0, z1: 6.5, x2: 2476.0, y2: 55.0, z2: 6.5, normalX: 0, normalY: 0, normalZ: 1, radiusOrWidth: 0.65, height: 11.0 },
  { id: 'cs_handhold_hw_trunk', kind: 'handhold', zone: S3, label: 'Elder Bark Sap Handholds', surface: 'wood', x1: 2482.0, y1: 44.6, z1: 5.8, x2: 2494.0, y2: 54.6, z2: 5.8, normalX: 0, normalY: 0, normalZ: 1, radiusOrWidth: 0.62, height: 10.0, climbOrientation: 'omni' },
  { id: 'cs_tool_hw_wall', kind: 'tool_surface', zone: S3, label: 'Waterfall Mossy Basalt Wall', surface: 'rock', x1: 2514.0, y1: 45.2, z1: 18.2, x2: 2524.0, y2: 51.4, z2: 18.2, normalX: 0, normalY: 0, normalZ: 1, radiusOrWidth: 0.6, height: 6.2, requiresTool: true, requiredToolId: 'climbing_pick' },
  { id: 'cs_beam_hw_canopy', kind: 'beam', zone: S3, label: 'Hollowwood High Branch Spine', surface: 'wood', x1: 2464.0, y1: 55.4, z1: -3.0, x2: 2534.0, y2: 55.4, z2: -3.0, normalX: 0, normalY: 1, normalZ: 0, radiusOrWidth: 0.72, height: 0.55, bidirectional: true },

  // --- 4. THE ROTTING CITADEL ---
  { id: 'cs_wall_rc_west', kind: 'wall_run', zone: S4, label: 'Citadel Outer Rampart Wall-Run', surface: 'stone', x1: 2592.0, y1: 46.8, z1: 18.2, x2: 2616.0, y2: 46.8, z2: 18.2, normalX: 0, normalY: 0, normalZ: 1, radiusOrWidth: 0.62, height: 8.5, minSpeed: 3.5 },
  { id: 'cs_banner_rc_west', kind: 'banner', zone: S4, label: 'Citadel Great Crimson Banner', surface: 'cloth', x1: 2648.0, y1: 66.0, z1: -12.0, x2: 2648.0, y2: 51.0, z2: -12.0, normalX: 0, normalY: 0, normalZ: 1, radiusOrWidth: 1.5, height: 15.0, traversalEnabled: true },
  { id: 'cs_chimney_rc_keep', kind: 'chimney', zone: S4, label: 'Citadel Buttress Chimney', surface: 'stone', x1: 2634.0, y1: 44.0, z1: -2.0, x2: 2644.0, y2: 52.5, z2: -2.0, normalX: 0, normalY: 0, normalZ: 1, opposingNormalX: 0, opposingNormalY: 0, opposingNormalZ: -1, shaftWidth: 4.8, radiusOrWidth: 1.1, height: 8.5 },
  { id: 'cs_vault_rc_court', kind: 'vaultable', zone: S4, label: 'Shattered Citadel Parapet', surface: 'stone', x1: 2662.0, y1: 44.2, z1: 16.0, x2: 2662.0, y2: 44.2, z2: 21.0, normalX: -1, normalY: 0, normalZ: 0, radiusOrWidth: 0.85, height: 1.15, bidirectional: true },

  // --- 5. THE FLOODED DEPTHS ---
  { id: 'cs_chain_fd_aqueduct', kind: 'chain', zone: S5, label: 'Aqueduct Hanging Iron Chain', surface: 'chain', x1: 2770.0, y1: 49.0, z1: 20.0, x2: 2770.0, y2: 34.5, z2: 20.0, normalX: 1, normalY: 0, normalZ: 0, radiusOrWidth: 0.28, height: 14.5, chainSegments: 14 },
  { id: 'cs_rope_fd_sub', kind: 'rope', zone: S5, label: 'Sunken Belfry Swing Rope', surface: 'rope', x1: 2782.0, y1: 45.0, z1: 16.0, x2: 2782.0, y2: 32.0, z2: 16.0, normalX: 0, normalY: 0, normalZ: 1, radiusOrWidth: 0.35, height: 13.0 },
  { id: 'cs_pillar_fd_sub1', kind: 'pillar', zone: S5, label: 'Submerged Pier Column W', surface: 'stone', x1: 2756.0, y1: 29.5, z1: 8.0, x2: 2756.0, y2: 29.5, z2: 8.0, normalX: -1, normalY: 0, normalZ: 0, radiusOrWidth: 1.2, height: 8.0 },
  { id: 'cs_pole_fd_east', kind: 'pole', zone: S5, label: 'Astrolabe Pier Crossbar', surface: 'iron', x1: 2816.0, y1: 35.8, z1: 24.0, x2: 2820.0, y2: 35.8, z2: 24.0, normalX: 0, normalY: 0, normalZ: 1, radiusOrWidth: 0.25, height: 0.25, bidirectional: true },

  // --- 6. THE VEILED SANCTUARY ---
  { id: 'cs_banner_vs_hall', kind: 'banner', zone: S6, label: 'Sanctuary Hall Crimson Banner', surface: 'cloth', x1: 2896.0, y1: 62.0, z1: 16.0, x2: 2896.0, y2: 48.0, z2: 16.0, normalX: 1, normalY: 0, normalZ: 0, radiusOrWidth: 1.4, height: 14.0, traversalEnabled: true },
  { id: 'cs_pillar_vs_nw', kind: 'pillar', zone: S6, label: 'Sanctuary Pillar NW', surface: 'stone', x1: 2888.0, y1: 40.0, z1: 16.0, x2: 2888.0, y2: 40.0, z2: 16.0, normalX: -1, normalY: 0, normalZ: 0, radiusOrWidth: 2.1, height: 22.0 },
  { id: 'cs_pillar_vs_ne', kind: 'pillar', zone: S6, label: 'Sanctuary Pillar NE', surface: 'stone', x1: 2926.0, y1: 40.0, z1: 16.0, x2: 2926.0, y2: 40.0, z2: 16.0, normalX: 1, normalY: 0, normalZ: 0, radiusOrWidth: 2.1, height: 22.0 },
  { id: 'cs_ledge_vs_boss', kind: 'ledge', zone: S6, label: 'Boss Arena Threshold Ledge', surface: 'stone', x1: 2934.0, y1: 42.0, z1: 8.0, x2: 2934.0, y2: 42.0, z2: 18.0, normalX: -1, normalY: 0, normalZ: 0, radiusOrWidth: 0.85, height: 1.8, bidirectional: true },

  // --- 7. THE BLIGHTED EXPANSE ---
  { id: 'cs_chain_be_viaduct', kind: 'chain', zone: S7, label: 'Grinder Rail Anchor Chain', surface: 'chain', x1: 3076.0, y1: 68.0, z1: 24.5, x2: 3076.0, y2: 49.0, z2: 24.5, normalX: 0, normalY: 0, normalZ: 1, radiusOrWidth: 0.3, height: 19.0, chainSegments: 16 },
  { id: 'cs_wall_be_viaduct', kind: 'wall_run', zone: S7, label: 'Blighted Citadel Flank Wall-Run', surface: 'stone', x1: 3066.0, y1: 44.6, z1: -3.5, x2: 3102.0, y2: 44.6, z2: -3.5, normalX: 0, normalY: 0, normalZ: 1, radiusOrWidth: 0.65, height: 9.0, minSpeed: 3.6 },
  { id: 'cs_handhold_be_root', kind: 'handhold', zone: S7, label: 'Crimson-Veined Root Grips', surface: 'wood', x1: 3016.0, y1: 42.2, z1: 12.0, x2: 3028.0, y2: 48.0, z2: 12.0, normalX: 0, normalY: 0, normalZ: 1, radiusOrWidth: 0.62, height: 5.8, climbOrientation: 'omni' },
  { id: 'cs_beam_be_bypass', kind: 'beam', zone: S7, label: 'Corrupted Root Detour Beam', surface: 'wood', x1: 3024.0, y1: 42.4, z1: 10.5, x2: 3060.0, y2: 42.4, z2: 10.5, normalX: 0, normalY: 1, normalZ: 0, radiusOrWidth: 0.72, height: 0.55, bidirectional: true },
  { id: 'cs_tool_be_cliff', kind: 'tool_surface', zone: S7, label: 'Blighted Basalt Pick Wall', surface: 'rock', x1: 3132.0, y1: 44.5, z1: 8.2, x2: 3142.0, y2: 51.0, z2: 8.2, normalX: 0, normalY: 0, normalZ: 1, radiusOrWidth: 0.6, height: 6.5, requiresTool: true, requiredToolId: 'climbing_pick' },

  // --- 8. THE BLACKROOT PASSAGE ---
  { id: 'cs_crack_bp_high', kind: 'crack', zone: S8, label: 'Blackroot High Bypass Crack', surface: 'rock', x1: 3202.0, y1: 38.4, z1: 11.8, x2: 3202.0, y2: 46.2, z2: 11.8, normalX: 0, normalY: 0, normalZ: 1, radiusOrWidth: 0.45, height: 7.8, climbOrientation: 'vertical' },
  { id: 'cs_vault_bp_root', kind: 'vaultable', zone: S8, label: 'Blackroot Snare Rib', surface: 'wood', x1: 3180.0, y1: 40.8, z1: 17.5, x2: 3180.0, y2: 40.8, z2: 24.5, normalX: -1, normalY: 0, normalZ: 0, radiusOrWidth: 0.9, height: 1.1, bidirectional: true },
  { id: 'cs_cliff_bp_exit', kind: 'cliff_climb', zone: S8, label: 'Guardian Chamber Escape Ledge', surface: 'rock', x1: 3246.0, y1: 40.0, z1: 10.5, x2: 3246.0, y2: 46.2, z2: 16.5, normalX: -1, normalY: 0, normalZ: 0, radiusOrWidth: 0.65, height: 6.2 },
];

export const CS_ROUTES: CSRouteDef[] = [
  {
    id: 'cs_route_1_approach_a',
    name: 'Drowned Approach – Route A (Flooded Piers)',
    subdistrict: S1,
    region: 1,
    kind: 'route_a_precision',
    startX: 2178, startY: 42, startZ: 44,
    endX: 2285, endY: 34, endZ: 30,
    mechanics: ['ledge_grab', 'vault', 'pole_swing', 'precision_jump'],
    anchorIds: ['cs_ledge_da_lookout', 'cs_vault_da_bridge', 'cs_pole_da_gap'],
    restSpots: [{ x: 2178, y: 42, z: 44, label: 'Overlook Terrace' }],
    checkpointId: 'cp_cs_drowned_approach',
    description: 'Fast arched-bridge & flooded-pier route straight past the hooded staff statue.',
  },
  {
    id: 'cs_route_1_approach_b',
    name: 'Drowned Approach – Route B (North Cliff Gallery)',
    subdistrict: S1,
    region: 1,
    kind: 'route_b_observation',
    startX: 2212, startY: 38, startZ: 14,
    endX: 2285, endY: 38, endZ: 12,
    mechanics: ['wall_run'],
    anchorIds: ['cs_wall_da_gallery'],
    restSpots: [{ x: 2212, y: 38, z: 14, label: 'Statue Terrace' }],
    checkpointId: 'cp_cs_drowned_approach',
    description: 'Elevated observation flank avoiding water-level grinders.',
  },
  {
    id: 'cs_route_2_settlement_roof',
    name: 'Sunken Settlement – Rooftop Bypass',
    subdistrict: S2,
    region: 1,
    kind: 'route_b_observation',
    startX: 2300, startY: 34, startZ: 26,
    endX: 2416, endY: 47, endZ: -12,
    mechanics: ['window_traverse', 'crack_climb', 'beam_balance', 'rope_swing'],
    anchorIds: ['cs_window_ss_house', 'cs_crack_ss_tenement', 'cs_rope_ss_wheel', 'cs_beam_ss_roof'],
    restSpots: [{ x: 2394, y: 35, z: 24, label: 'East Market Plaza' }],
    checkpointId: 'cp_cs_sunken_settlement',
    description: 'Climb amber-lit tenements to cross above the waterwheel street traps.',
  },
  {
    id: 'cs_route_2_water_puzzle',
    name: 'Water-Control Chamber Spur (Puzzle Space)',
    subdistrict: S2,
    region: 1,
    kind: 'puzzle_exploration',
    startX: 2348, startY: 34, startZ: 34,
    endX: 2348, endY: 31, endZ: 64,
    mechanics: ['ledge_grab'],
    anchorIds: ['cs_ledge_ss_puzzle'],
    restSpots: [{ x: 2348, y: 31, z: 64, label: 'Reserved Valve Dais' }],
    checkpointId: 'cp_cs_water_puzzle',
    description: 'Optional south drainage gallery leading to the reserved future 3-player puzzle chamber.',
  },
  {
    id: 'cs_route_3_hollowwood',
    name: 'Hollowwood Canopy & Waterfall Route',
    subdistrict: S3,
    region: 1,
    kind: 'main',
    startX: 2436, startY: 35, startZ: 22,
    endX: 2560, endY: 46, endZ: 24,
    mechanics: ['cliff_climb', 'handhold_climb', 'tool_climb', 'beam_balance'],
    anchorIds: ['cs_cliff_hw_root', 'cs_handhold_hw_trunk', 'cs_tool_hw_wall', 'cs_beam_hw_canopy'],
    restSpots: [{ x: 2482, y: 44, z: 18, label: 'Elder Tree Terrace' }],
    checkpointId: 'cp_cs_hollowwood_base',
    description: 'Ascend beside roaring cavern waterfalls and elder roots to reach the Rotting Citadel.',
  },
  {
    id: 'cs_route_4_citadel',
    name: 'Rotting Citadel Battlements',
    subdistrict: S4,
    region: 2,
    kind: 'main',
    startX: 2582, startY: 46, startZ: 46,
    endX: 2714, endY: 36, endZ: 22,
    mechanics: ['wall_run', 'banner_hang', 'chimney_climb', 'vault'],
    anchorIds: ['cs_wall_rc_west', 'cs_banner_rc_west', 'cs_chimney_rc_keep', 'cs_vault_rc_court'],
    restSpots: [{ x: 2642, y: 44, z: 24, label: 'Citadel Courtyard' }],
    checkpointId: 'cp_cs_rotting_citadel',
    description: 'Cross the fortified span, banner wall, and waterfall cliff descent.',
  },
  {
    id: 'cs_route_5_flooded',
    name: 'Flooded Depths Aqueduct & Ferries',
    subdistrict: S5,
    region: 2,
    kind: 'route_a_precision',
    startX: 2728, startY: 32, startZ: 26,
    endX: 2844, endY: 36, endZ: 30,
    mechanics: ['chain_swing', 'rope_swing', 'pillar_jump', 'pole_swing'],
    anchorIds: ['cs_chain_fd_aqueduct', 'cs_rope_fd_sub', 'cs_pillar_fd_sub1', 'cs_pole_fd_east'],
    restSpots: [{ x: 2816, y: 36, z: 36, label: 'Astrolabe Overlook' }],
    checkpointId: 'cp_cs_flooded_depths',
    description: 'Navigate submerged domed towers and moving ferry spans toward the bronze astrolabe.',
  },
  {
    id: 'cs_route_6_sanctuary',
    name: 'Veiled Sanctuary Tri-Seal Hall & Arena',
    subdistrict: S6,
    region: 2,
    kind: 'puzzle_exploration',
    startX: 2850, startY: 37, startZ: 24,
    endX: 2980, endY: 42, endZ: 14,
    mechanics: ['banner_hang', 'pillar_jump', 'ledge_grab'],
    anchorIds: ['cs_banner_vs_hall', 'cs_pillar_vs_nw', 'cs_pillar_vs_ne', 'cs_ledge_vs_boss'],
    restSpots: [
      { x: 2907, y: 40, z: 30, label: 'Reserved Tri-Seal Dais' },
      { x: 2956, y: 42, z: 14, label: 'Reserved Boss Arena' },
    ],
    checkpointId: 'cp_cs_veiled_sanctuary',
    description: 'Monumental pillar hall beneath the hooded spear statue linking reserved puzzle & boss rooms.',
  },
  {
    id: 'cs_route_7_blighted_a',
    name: 'Blighted Expanse – Route A (Gear-Grinder Viaduct)',
    subdistrict: S7,
    region: 3,
    kind: 'route_a_precision',
    startX: 2998, startY: 48, startZ: 44,
    endX: 3152, endY: 46, endZ: 30,
    mechanics: ['chain_swing'],
    anchorIds: ['cs_chain_be_viaduct'],
    restSpots: [{ x: 3140, y: 44, z: 20, label: 'East Bastion' }],
    checkpointId: 'cp_cs_blighted_expanse',
    description: 'Sprint beneath suspended rail-mounted gear grinders across the grand stone viaduct.',
  },
  {
    id: 'cs_route_7_blighted_b',
    name: 'Blighted Expanse – Route B (Root Detour & Citadel)',
    subdistrict: S7,
    region: 3,
    kind: 'route_b_observation',
    startX: 3010, startY: 42, startZ: 12,
    endX: 3144, endY: 44, endZ: 12,
    mechanics: ['handhold_climb', 'beam_balance', 'wall_run', 'tool_climb'],
    anchorIds: ['cs_handhold_be_root', 'cs_beam_be_bypass', 'cs_wall_be_viaduct', 'cs_tool_be_cliff'],
    restSpots: [{ x: 3094, y: 44, z: 8, label: 'Blighted Ruin Court' }],
    checkpointId: 'cp_cs_blighted_expanse',
    description: 'Flank the viaduct along crimson-veined roots and the furnace-lit ruin courtyard.',
  },
  {
    id: 'cs_route_8_blackroot',
    name: 'Blackroot Passage Gauntlet',
    subdistrict: S8,
    region: 3,
    kind: 'main',
    startX: 3154, startY: 44, startZ: 22,
    endX: 3296, endY: 40, endZ: 22,
    mechanics: ['vault', 'crack_climb', 'cliff_climb'],
    anchorIds: ['cs_vault_bp_root', 'cs_crack_bp_high', 'cs_cliff_bp_exit'],
    restSpots: [{ x: 3266, y: 40, z: 22, label: 'Guardian Chamber' }],
    checkpointId: 'cp_cs_blackroot_passage',
    description: 'Final crushing root tunnel ending in the elite guardian chamber and sealed exit gate.',
  },
];

export const ALL_AURELION_WITH_CS_PARKOUR_ANCHORS: ParkourAnchor[] = [
  ...COASTAL_PARKOUR_ANCHORS,
  ...VILLAGE_PARKOUR_ANCHORS,
  ...SHADOW_FOREST_PARKOUR_ANCHORS,
  ...SF5_PARKOUR_ANCHORS,
  ...CS_PARKOUR_ANCHORS,
];

export function createAllAurelionWithCSSpatialIndex(cellSize = 14): SpatialGrid2D<ParkourAnchor> {
  return buildParkourSpatialIndex(ALL_AURELION_WITH_CS_PARKOUR_ANCHORS, cellSize);
}
