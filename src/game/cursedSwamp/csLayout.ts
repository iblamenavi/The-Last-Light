import type { BoxCollider, CylinderCollider } from '../types';
import {
  CURSED_SWAMP_SUBDISTRICTS,
  type CSBannerDef,
  type CSGateDef,
  type CSLanternDef,
  type CSPlatform,
  type CSReservedSpaceDef,
  type CSRootArchDef,
  type CSStructureDef,
  type CSSubdistrictMeta,
  type CSSubdistrictName,
  type CSWaterBodyDef,
  type CSWaterfallDef,
  type CSWaypoint,
} from './csTypes';

export const CS_BOUNDS = {
  minX: 2096,
  maxX: 3320,
  minZ: -78,
  maxZ: 88,
} as const;

export const CS_ENTRY_X = 2160;
export const CS_CAVERN_CEILING_Y = 104;
export const CS_STEP_UP = 0.72;

export function isInCursedSwamp(x: number, z: number): boolean {
  return x >= 2110 && x <= 3330 && z >= -96 && z <= 108;
}

export function getCSRegionAtX(x: number): 1 | 2 | 3 {
  if (x >= 2980) return 3;
  if (x >= 2560) return 2;
  return 1;
}

export const CS_SUBDISTRICTS: CSSubdistrictMeta[] = [
  {
    name: 'Cursed Swamp – The Drowned Approach',
    shortLabel: 'Drowned Approach',
    order: 1,
    region: 1,
    minX: 2160,
    maxX: 2285,
    centerX: 2222,
    centerY: 40,
    centerZ: 24,
    ceilingY: 98,
    description: 'Colossal enclosed entrance cavern guarded by the hooded staff statue, waterfalls, and flooded gates.',
  },
  {
    name: 'Cursed Swamp – The Sunken Settlement',
    shortLabel: 'Sunken Settlement',
    order: 2,
    region: 1,
    minX: 2285,
    maxX: 2435,
    centerX: 2360,
    centerY: 36,
    centerZ: 14,
    ceilingY: 102,
    description: 'Dense abandoned underground city of multi-storey amber-lit houses, arched canal bridges, and the giant waterwheel.',
  },
  {
    name: 'Cursed Swamp – The Hollowwood',
    shortLabel: 'The Hollowwood',
    order: 3,
    region: 1,
    minX: 2435,
    maxX: 2560,
    centerX: 2498,
    centerY: 44,
    centerZ: 18,
    ceilingY: 108,
    description: 'Enclosed underground elder forest whose colossal tree canopies press toward the cavern ceiling beside waterfalls.',
  },
  {
    name: 'Cursed Swamp – The Rotting Citadel',
    shortLabel: 'Rotting Citadel',
    order: 4,
    region: 2,
    minX: 2560,
    maxX: 2710,
    centerX: 2635,
    centerY: 46,
    centerZ: 16,
    ceilingY: 112,
    description: 'Monumental bannered ancient fortress rising behind a roaring cliff waterfall.',
  },
  {
    name: 'Cursed Swamp – The Flooded Depths',
    shortLabel: 'Flooded Depths',
    order: 5,
    region: 2,
    minX: 2710,
    maxX: 2845,
    centerX: 2778,
    centerY: 32,
    centerZ: 20,
    ceilingY: 110,
    description: 'Deep submerged subterranean river lined with sunken towers, aqueduct arches, and moving ferry spans.',
  },
  {
    name: 'Cursed Swamp – The Veiled Sanctuary',
    shortLabel: 'Veiled Sanctuary',
    order: 6,
    region: 2,
    minX: 2845,
    maxX: 2980,
    centerX: 2912,
    centerY: 44,
    centerZ: 14,
    ceilingY: 114,
    description: 'Ceremonial hall beneath the hooded spear statue and colossal bronze armillary astrolabe, holding reserved puzzle and boss chambers.',
  },
  {
    name: 'Cursed Swamp – The Blighted Expanse',
    shortLabel: 'Blighted Expanse',
    order: 7,
    region: 3,
    minX: 2980,
    maxX: 3150,
    centerX: 3065,
    centerY: 44,
    centerZ: 18,
    ceilingY: 110,
    description: 'Crimson-corrupted enclosed cavern with gnarled glowing roots, furnace-lit ruins, and the suspended gear-grinder viaduct.',
  },
  {
    name: 'Cursed Swamp – The Blackroot Passage',
    shortLabel: 'Blackroot Passage',
    order: 8,
    region: 3,
    minX: 3150,
    maxX: 3300,
    centerX: 3225,
    centerY: 42,
    centerZ: 22,
    ceilingY: 96,
    description: 'Crushing root-strangled underground stone tunnel leading past elites to the sealed exit gate.',
  },
];

export function getCSZoneName(x: number, _y: number, _z: number): CSSubdistrictName {
  for (const sd of CS_SUBDISTRICTS) {
    if (x >= sd.minX && x < sd.maxX) return sd.name;
  }
  if (x < CS_ENTRY_X) return CURSED_SWAMP_SUBDISTRICTS[0];
  return CURSED_SWAMP_SUBDISTRICTS[7];
}

// =========================================================================
// PLAYABLE PLATFORMS, BRIDGES, ROOFTOPS, DUAL ROUTES A/B & RESERVED ROOMS
// =========================================================================
const S1 = CURSED_SWAMP_SUBDISTRICTS[0];
const S2 = CURSED_SWAMP_SUBDISTRICTS[1];
const S3 = CURSED_SWAMP_SUBDISTRICTS[2];
const S4 = CURSED_SWAMP_SUBDISTRICTS[3];
const S5 = CURSED_SWAMP_SUBDISTRICTS[4];
const S6 = CURSED_SWAMP_SUBDISTRICTS[5];
const S7 = CURSED_SWAMP_SUBDISTRICTS[6];
const S8 = CURSED_SWAMP_SUBDISTRICTS[7];

export const CS_PLATFORMS: CSPlatform[] = [
  // Seamless subterranean breach south of SF-5 eastern seal (gate_sf5_eastern_pass_seal stays intact at z=16..32!)
  { id: 'cs_breach_spur', label: 'SF-5 Subterranean Breach Descent', subdistrict: S1, region: 1, minX: 2096, maxX: 2162, minZ: 34, maxZ: 46, height: 64, rampAxis: 'x', rampStart: 2096, rampEnd: 2162, startHeight: 64, endHeight: 42, surface: 'wet_rock', isBridge: true, thickness: 4.5 },

  // --- SUB-DISTRICT 1: THE DROWNED APPROACH (2160..2285) ---
  { id: 'cs_da_lookout', label: 'Drowned Approach Hero Overlook', subdistrict: S1, region: 1, minX: 2162, maxX: 2196, minZ: 34, maxZ: 54, height: 42, surface: 'black_stone', isRestLedge: true, thickness: 18 },
  { id: 'cs_da_statue_plaza', label: 'Hooded Staff Statue Terrace', subdistrict: S1, region: 1, minX: 2196, maxX: 2230, minZ: 4, maxZ: 24, height: 38, surface: 'swamp_cobble', thickness: 16 },
  { id: 'cs_da_entry_bridge', label: 'Broken Gate Entry Bridge', subdistrict: S1, region: 1, minX: 2196, maxX: 2254, minZ: 28, maxZ: 38, height: 41.5, rampAxis: 'x', rampStart: 2196, rampEnd: 2254, startHeight: 41.5, endHeight: 34, surface: 'black_stone', isBridge: true },
  { id: 'cs_da_north_ledge', label: 'Approach Route B Gallery', subdistrict: S1, region: 1, minX: 2230, maxX: 2285, minZ: 6, maxZ: 16, height: 38, surface: 'black_stone', isOptionalRoute: true, isRouteB: true, thickness: 6 },
  { id: 'cs_da_step_a1', label: 'Flooded Entry Pier A1', subdistrict: S1, region: 1, minX: 2254, maxX: 2266, minZ: 28, maxZ: 38, height: 33, surface: 'swamp_cobble', thickness: 10 },
  { id: 'cs_da_step_a2', label: 'Flooded Entry Pier A2', subdistrict: S1, region: 1, minX: 2270, maxX: 2285, minZ: 25, maxZ: 36, height: 34, surface: 'swamp_cobble', thickness: 11 },

  // --- SUB-DISTRICT 2: THE SUNKEN SETTLEMENT (2285..2435) ---
  { id: 'cs_ss_west_street', label: 'Settlement Flooded Causeway W', subdistrict: S2, region: 1, minX: 2285, maxX: 2334, minZ: 20, maxZ: 34, height: 34, surface: 'swamp_cobble', thickness: 11 },
  { id: 'cs_ss_canal_bridge', label: 'Waterwheel Arched Canal Bridge', subdistrict: S2, region: 1, minX: 2324, maxX: 2388, minZ: 22, maxZ: 32, height: 37, isBridge: true, isArchedBridge: true, surface: 'dark_timber', archClearance: 10 },
  { id: 'cs_ss_east_plaza', label: 'Market & Canal Plaza E', subdistrict: S2, region: 1, minX: 2386, maxX: 2436, minZ: 14, maxZ: 34, height: 35, surface: 'swamp_cobble', isRestLedge: true, thickness: 12 },
  { id: 'cs_ss_north_street', label: 'Upper Settlement Street N', subdistrict: S2, region: 1, minX: 2285, maxX: 2418, minZ: -8, maxZ: 8, height: 40, surface: 'black_stone', isRouteB: true, thickness: 16 },
  { id: 'cs_ss_rooftop_1', label: 'Sunken Tenement Roof Walk', subdistrict: S2, region: 1, minX: 2306, maxX: 2348, minZ: -20, maxZ: -10, height: 49, surface: 'moss_slate', isRooftop: true, isOptionalRoute: true, thickness: 2.2 },
  { id: 'cs_ss_rooftop_bridge', label: 'Elevated Timber Balcony Span', subdistrict: S2, region: 1, minX: 2348, maxX: 2378, minZ: -16, maxZ: -10, height: 49, surface: 'dark_timber', isBridge: true, isOptionalRoute: true, thickness: 1.0 },
  { id: 'cs_ss_rooftop_2', label: 'East Market Roofline', subdistrict: S2, region: 1, minX: 2378, maxX: 2416, minZ: -20, maxZ: -8, height: 47, surface: 'moss_slate', isRooftop: true, isOptionalRoute: true, thickness: 2.2 },
  { id: 'cs_ss_water_puzzle_spur', label: 'Hidden Drainage Gallery', subdistrict: S2, region: 1, minX: 2334, maxX: 2362, minZ: 34, maxZ: 54, height: 31, surface: 'black_stone', isOptionalRoute: true, isPuzzleSpace: true, thickness: 9 },
  { id: 'cs_ss_water_puzzle_room', label: 'Reserved Water-Control Chamber', subdistrict: S2, region: 1, minX: 2324, maxX: 2372, minZ: 54, maxZ: 74, height: 31, surface: 'swamp_cobble', isPuzzleSpace: true, isRestLedge: true, thickness: 10 },
  { id: 'cs_ss_stair_n', label: 'Settlement North Tier Ramp', subdistrict: S2, region: 1, minX: 2292, maxX: 2308, minZ: 8, maxZ: 20, height: 40, rampAxis: 'z', rampStart: 20, rampEnd: 8, startHeight: 34, endHeight: 40, surface: 'black_stone', thickness: 4 },

  // --- SUB-DISTRICT 3: THE HOLLOWWOOD (2435..2560) ---
  { id: 'cs_hw_base_ramp', label: 'Hollowwood Root Ascent', subdistrict: S3, region: 1, minX: 2434, maxX: 2472, minZ: 16, maxZ: 28, height: 44, rampAxis: 'x', rampStart: 2434, rampEnd: 2472, startHeight: 35, endHeight: 44, surface: 'swamp_bark', isBridge: true, thickness: 3.5 },
  { id: 'cs_hw_elder_deck', label: 'Elder Tree Sanctuary Terrace', subdistrict: S3, region: 1, minX: 2470, maxX: 2510, minZ: 6, maxZ: 26, height: 44, surface: 'swamp_bark', isRestLedge: true, thickness: 12 },
  { id: 'cs_hw_canopy_high', label: 'High Hollowwood Branch Bridge', subdistrict: S3, region: 1, minX: 2462, maxX: 2536, minZ: -8, maxZ: 2, height: 55, surface: 'swamp_bark', isBridge: true, isOptionalRoute: true, isRouteB: true, thickness: 2.6 },
  { id: 'cs_hw_waterfall_run', label: 'Waterfall Cliff Route A', subdistrict: S3, region: 1, minX: 2510, maxX: 2560, minZ: 18, maxZ: 30, height: 46, rampAxis: 'x', rampStart: 2510, rampEnd: 2560, startHeight: 44, endHeight: 46, surface: 'wet_rock', isBridge: true, thickness: 3.2 },
  { id: 'cs_hw_exit_ramp', label: 'Canopy Descent to Citadel', subdistrict: S3, region: 1, minX: 2536, maxX: 2560, minZ: -6, maxZ: 12, height: 46, rampAxis: 'x', rampStart: 2536, rampEnd: 2560, startHeight: 55, endHeight: 46, surface: 'swamp_bark', thickness: 3.0 },

  // --- SUB-DISTRICT 4: THE ROTTING CITADEL (2560..2710) ---
  { id: 'cs_rc_lookout', label: 'Citadel Hero Overlook Ledge', subdistrict: S4, region: 2, minX: 2560, maxX: 2602, minZ: 34, maxZ: 56, height: 46, surface: 'black_stone', isRestLedge: true, thickness: 22 },
  { id: 'cs_rc_bridge_west', label: 'Fortified Citadel Entry Span', subdistrict: S4, region: 2, minX: 2560, maxX: 2628, minZ: 18, maxZ: 30, height: 46, surface: 'black_stone', isBridge: true, isArchedBridge: true, archClearance: 14 },
  { id: 'cs_rc_courtyard', label: 'Rotting Citadel Lower Courtyard', subdistrict: S4, region: 2, minX: 2626, maxX: 2682, minZ: 10, maxZ: 34, height: 44, surface: 'swamp_cobble', thickness: 20 },
  { id: 'cs_rc_wallrun_ramp', label: 'Citadel Battlement Ramp', subdistrict: S4, region: 2, minX: 2634, maxX: 2652, minZ: -8, maxZ: 12, height: 52, rampAxis: 'z', rampStart: 12, rampEnd: -8, startHeight: 44, endHeight: 52, surface: 'black_stone', thickness: 5 },
  { id: 'cs_rc_upper_wall', label: 'Citadel Bannered Battlement', subdistrict: S4, region: 2, minX: 2628, maxX: 2712, minZ: -16, maxZ: -2, height: 52, surface: 'black_stone', isRouteB: true, thickness: 24 },
  { id: 'cs_rc_east_drop', label: 'Waterfall Cliff Descent Span', subdistrict: S4, region: 2, minX: 2682, maxX: 2714, minZ: 16, maxZ: 28, height: 38, rampAxis: 'x', rampStart: 2682, rampEnd: 2714, startHeight: 44, endHeight: 36, surface: 'wet_rock', isBridge: true, thickness: 4 },

  // --- SUB-DISTRICT 5: THE FLOODED DEPTHS (2710..2845) ---
  { id: 'cs_fd_west_dock', label: 'Depths Submerged Dock W', subdistrict: S5, region: 2, minX: 2712, maxX: 2744, minZ: 16, maxZ: 34, height: 32, surface: 'dark_timber', isRestLedge: true, thickness: 8 },
  { id: 'cs_fd_aqueduct', label: 'Main Arched Aqueduct Bridge', subdistrict: S5, region: 2, minX: 2742, maxX: 2846, minZ: 24, maxZ: 34, height: 36, isBridge: true, isArchedBridge: true, surface: 'black_stone', archClearance: 10 },
  { id: 'cs_fd_pier_low_1', label: 'Sunken Basin Pier 1', subdistrict: S5, region: 2, minX: 2748, maxX: 2766, minZ: 2, maxZ: 14, height: 29.5, surface: 'swamp_cobble', isSubmerged: true, thickness: 11 },
  { id: 'cs_fd_pier_low_2', label: 'Sunken Basin Pier 2', subdistrict: S5, region: 2, minX: 2796, maxX: 2816, minZ: 0, maxZ: 14, height: 29.5, surface: 'swamp_cobble', isSubmerged: true, thickness: 11 },
  { id: 'cs_fd_high_span', label: 'Route B Upper Aqueduct Walk', subdistrict: S5, region: 2, minX: 2712, maxX: 2846, minZ: -16, maxZ: -6, height: 48, surface: 'black_stone', isBridge: true, isOptionalRoute: true, isRouteB: true, thickness: 3.5 },
  { id: 'cs_fd_astrolabe_deck', label: 'Armillary Astrolabe Overlook', subdistrict: S5, region: 2, minX: 2810, maxX: 2844, minZ: 26, maxZ: 46, height: 36, surface: 'swamp_cobble', isRestLedge: true, thickness: 12 },

  // --- SUB-DISTRICT 6: THE VEILED SANCTUARY (2845..2980) ---
  { id: 'cs_vs_forecourt', label: 'Sanctuary Forecourt Bridge', subdistrict: S6, region: 2, minX: 2844, maxX: 2882, minZ: 14, maxZ: 34, height: 38, rampAxis: 'x', rampStart: 2844, rampEnd: 2882, startHeight: 36, endHeight: 40, surface: 'black_stone', isBridge: true, thickness: 6 },
  { id: 'cs_vs_statue_court', label: 'Spear Guardian Statue Court', subdistrict: S6, region: 2, minX: 2882, maxX: 2926, minZ: -20, maxZ: 14, height: 40, surface: 'swamp_cobble', isRestLedge: true, thickness: 18 },
  { id: 'cs_vs_puzzle_hall', label: 'Reserved Sanctuary Puzzle Hall', subdistrict: S6, region: 2, minX: 2882, maxX: 2934, minZ: 14, maxZ: 48, height: 40, surface: 'black_stone', isPuzzleSpace: true, isRestLedge: true, thickness: 16 },
  { id: 'cs_vs_boss_arena', label: 'Reserved Ceremonial Boss Arena', subdistrict: S6, region: 2, minX: 2934, maxX: 2980, minZ: -12, maxZ: 38, height: 42, surface: 'swamp_cobble', isBossArena: true, isRestLedge: true, thickness: 18 },

  // --- SUB-DISTRICT 7: THE BLIGHTED EXPANSE (2980..3150) ---
  { id: 'cs_be_lookout', label: 'Blighted Expanse Hero Overlook', subdistrict: S7, region: 3, minX: 2980, maxX: 3018, minZ: 32, maxZ: 56, height: 48, surface: 'black_stone', isRestLedge: true, thickness: 24 },
  { id: 'cs_be_viaduct', label: 'Gear-Grinder Arched Viaduct', subdistrict: S7, region: 3, minX: 3018, maxX: 3152, minZ: 24, maxZ: 36, height: 46, isBridge: true, isArchedBridge: true, surface: 'black_stone', archClearance: 18 },
  { id: 'cs_be_root_west', label: 'Corrupted Root Detour W', subdistrict: S7, region: 3, minX: 3010, maxX: 3064, minZ: 2, maxZ: 20, height: 42, surface: 'blighted_bark', isOptionalRoute: true, isRouteB: true, thickness: 8 },
  { id: 'cs_be_citadel_court', label: 'Blighted Ruin Court', subdistrict: S7, region: 3, minX: 3064, maxX: 3128, minZ: -4, maxZ: 20, height: 44, surface: 'black_stone', isRestLedge: true, thickness: 18 },
  { id: 'cs_be_east_join', label: 'Expanse East Bastion', subdistrict: S7, region: 3, minX: 3128, maxX: 3152, minZ: 8, maxZ: 28, height: 44, surface: 'black_stone', thickness: 16 },

  // --- SUB-DISTRICT 8: THE BLACKROOT PASSAGE (3150..3300) ---
  { id: 'cs_bp_tunnel_w', label: 'Blackroot Entry Tunnel', subdistrict: S8, region: 3, minX: 3150, maxX: 3206, minZ: 14, maxZ: 28, height: 44, rampAxis: 'x', rampStart: 3150, rampEnd: 3206, startHeight: 44, endHeight: 38, surface: 'wet_rock', thickness: 14 },
  { id: 'cs_bp_chasm_span', label: 'Collapsing Root Chasm Span', subdistrict: S8, region: 3, minX: 3206, maxX: 3246, minZ: 16, maxZ: 28, height: 38, surface: 'blighted_bark', isBridge: true, thickness: 3.0 },
  { id: 'cs_bp_alt_route', label: 'Blackroot High Crack Bypass', subdistrict: S8, region: 3, minX: 3202, maxX: 3250, minZ: 2, maxZ: 12, height: 46, surface: 'black_stone', isOptionalRoute: true, isRouteB: true, thickness: 3.2 },
  { id: 'cs_bp_elite_chamber', label: 'Blackroot Guardian Chamber', subdistrict: S8, region: 3, minX: 3246, maxX: 3288, minZ: 8, maxZ: 36, height: 40, surface: 'swamp_cobble', isRestLedge: true, isBossArena: true, thickness: 16 },
  { id: 'cs_bp_exit_seal_pad', label: 'Sealed Passage Threshold', subdistrict: S8, region: 3, minX: 3288, maxX: 3304, minZ: 14, maxZ: 30, height: 40, surface: 'black_stone', thickness: 16 },
];

// =========================================================================
// SIGNATURE ARCHITECTURE, STATUES, WATERWHEEL, ASTROLABE & TREES
// =========================================================================
export const CS_STRUCTURES: CSStructureDef[] = [
  // --- REGION I LANDMARKS (EXACT REFERENCE MATCH) ---
  { id: 'cs_st_staff_statue', name: 'Hooded Staff Guardian Statue', kind: 'hooded_staff_statue', subdistrict: S1, region: 1, x: 2212, y: 38, z: 12, width: 8, depth: 8, height: 29, rotY: 0.42 },
  { id: 'cs_st_entry_gate', name: 'Drowned Approach Arch Gate', kind: 'arch_gate', subdistrict: S1, region: 1, x: 2226, y: 36, z: 33, width: 12, depth: 4, height: 18, rotY: Math.PI / 2, hasBanner: true, bannerColor: 'tattered', skipAutoCollider: true },
  { id: 'cs_st_waterwheel', name: 'Sunken Settlement Great Waterwheel', kind: 'giant_waterwheel', subdistrict: S2, region: 1, x: 2348, y: 34, z: 18, width: 22, depth: 6, height: 22, rotY: 0 },
  // Dense multi-storey Sunken Settlement houses, towers & market stalls
  { id: 'cs_st_house_1', name: 'West Canal Dwelling', kind: 'settlement_house', subdistrict: S2, region: 1, x: 2292, y: 34, z: -20, width: 14, depth: 12, height: 22, rotY: 0, hasAmberWindows: true, roofStyle: 'pitched' },
  { id: 'cs_st_house_2', name: 'Sunken Tenement A', kind: 'settlement_house', subdistrict: S2, region: 1, x: 2314, y: 40, z: -24, width: 16, depth: 12, height: 26, rotY: 0, hasAmberWindows: true, roofStyle: 'pitched' },
  { id: 'cs_st_house_3', name: 'Bell Tower Dwelling', kind: 'watch_tower', subdistrict: S2, region: 1, x: 2338, y: 40, z: -26, width: 10, depth: 10, height: 34, rotY: 0, hasAmberWindows: true, roofStyle: 'pitched' },
  { id: 'cs_st_house_4', name: 'Canal Archive House', kind: 'settlement_house', subdistrict: S2, region: 1, x: 2362, y: 40, z: -24, width: 16, depth: 13, height: 24, rotY: 0.08, hasAmberWindows: true, roofStyle: 'pitched' },
  { id: 'cs_st_house_5', name: 'Merchant Storage Hall', kind: 'settlement_house', subdistrict: S2, region: 1, x: 2388, y: 40, z: -26, width: 18, depth: 12, height: 23, rotY: 0, hasAmberWindows: true, roofStyle: 'battlement' },
  { id: 'cs_st_house_6', name: 'East Alley House', kind: 'settlement_house', subdistrict: S2, region: 1, x: 2412, y: 35, z: -12, width: 14, depth: 12, height: 20, rotY: -0.1, hasAmberWindows: true, roofStyle: 'pitched' },
  { id: 'cs_st_house_7', name: 'South Canal Shack', kind: 'settlement_house', subdistrict: S2, region: 1, x: 2306, y: 27, z: 42, width: 11, depth: 10, height: 15, rotY: 0.14, hasAmberWindows: true, roofStyle: 'pitched' },
  { id: 'cs_st_house_8', name: 'Flooded Wharf Office', kind: 'settlement_house', subdistrict: S2, region: 1, x: 2406, y: 27, z: 44, width: 13, depth: 11, height: 17, rotY: -0.12, hasAmberWindows: true, roofStyle: 'pitched' },
  { id: 'cs_st_house_9', name: 'Approach Gatehouse N', kind: 'watch_tower', subdistrict: S1, region: 1, x: 2248, y: 34, z: -8, width: 12, depth: 12, height: 32, rotY: 0, hasAmberWindows: true, roofStyle: 'pitched' },
  { id: 'cs_st_house_10', name: 'Waterwheel Mill House', kind: 'settlement_house', subdistrict: S2, region: 1, x: 2368, y: 32, z: 4, width: 14, depth: 11, height: 20, rotY: 0, hasAmberWindows: true, roofStyle: 'pitched' },
  { id: 'cs_st_stall_1', name: 'Abandoned Market Stall W', kind: 'market_stall', subdistrict: S2, region: 1, x: 2394, y: 35, z: 18, width: 5, depth: 3.2, height: 3.6, rotY: 0 },
  { id: 'cs_st_stall_2', name: 'Abandoned Market Stall E', kind: 'market_stall', subdistrict: S2, region: 1, x: 2408, y: 35, z: 19, width: 5, depth: 3.2, height: 3.6, rotY: 0.1 },
  { id: 'cs_st_puzzle_dais_1', name: 'Water-Control Valve Dais', kind: 'puzzle_dais', subdistrict: S2, region: 1, x: 2348, y: 31, z: 64, width: 8, depth: 8, height: 1.4, rotY: 0 },
  // Hollowwood colossal elder tree & overgrown towers
  { id: 'cs_st_elder_tree', name: 'Hollowwood Colossal Elder Tree', kind: 'elder_hollow_tree', subdistrict: S3, region: 1, x: 2488, y: 36, z: -4, width: 22, depth: 22, height: 64, rotY: 0 },
  { id: 'cs_st_hw_tower_1', name: 'Root-Wrapped Watch Tower', kind: 'watch_tower', subdistrict: S3, region: 1, x: 2456, y: 35, z: -16, width: 11, depth: 11, height: 36, rotY: 0.15, hasAmberWindows: true, roofStyle: 'battlement' },
  { id: 'cs_st_hw_tower_2', name: 'East Hollowwood Spire', kind: 'watch_tower', subdistrict: S3, region: 1, x: 2536, y: 36, z: -18, width: 12, depth: 12, height: 38, rotY: -0.1, hasAmberWindows: true, roofStyle: 'pitched' },

  // --- REGION II LANDMARKS (EXACT REFERENCE MATCH) ---
  { id: 'cs_st_citadel_keep', name: 'The Rotting Citadel Great Keep', kind: 'citadel_keep', subdistrict: S4, region: 2, x: 2666, y: 38, z: -26, width: 42, depth: 24, height: 56, rotY: 0, hasAmberWindows: true, hasBanner: true, bannerColor: 'crimson', roofStyle: 'battlement' },
  { id: 'cs_st_citadel_tower_w', name: 'Citadel West Buttress Tower', kind: 'citadel_tower', subdistrict: S4, region: 2, x: 2634, y: 38, z: -24, width: 14, depth: 14, height: 64, rotY: 0, hasAmberWindows: true, hasBanner: true, bannerColor: 'crimson', roofStyle: 'pitched' },
  { id: 'cs_st_citadel_tower_e', name: 'Citadel East Buttress Tower', kind: 'citadel_tower', subdistrict: S4, region: 2, x: 2698, y: 38, z: -22, width: 15, depth: 15, height: 68, rotY: 0, hasAmberWindows: true, hasBanner: true, bannerColor: 'crimson', roofStyle: 'pitched' },
  { id: 'cs_st_citadel_gate', name: 'Citadel Fortified Gatehouse', kind: 'arch_gate', subdistrict: S4, region: 2, x: 2622, y: 44, z: 24, width: 14, depth: 5, height: 20, rotY: Math.PI / 2, hasBanner: true, bannerColor: 'crimson', skipAutoCollider: true },
  // Flooded Depths partially submerged towers & sanctuary bridge
  { id: 'cs_st_sub_tower_1', name: 'Submerged Spire NW', kind: 'submerged_tower', subdistrict: S5, region: 2, x: 2742, y: 20, z: -2, width: 12, depth: 12, height: 20, rotY: 0, hasAmberWindows: true, roofStyle: 'domed' },
  { id: 'cs_st_sub_tower_2', name: 'Submerged Belfry Center', kind: 'submerged_tower', subdistrict: S5, region: 2, x: 2782, y: 18, z: 10, width: 11, depth: 11, height: 18, rotY: 0.2, hasAmberWindows: true, roofStyle: 'domed' },
  { id: 'cs_st_sub_tower_3', name: 'Submerged Ruin SE', kind: 'submerged_tower', subdistrict: S5, region: 2, x: 2772, y: 19, z: 46, width: 13, depth: 13, height: 19, rotY: -0.1, hasAmberWindows: true, roofStyle: 'flat' },
  // Veiled Sanctuary: Armillary Astrolabe + Monumental Hooded Spear Statue + Pillars
  { id: 'cs_st_armillary', name: 'Sanctuary Bronze Armillary Astrolabe', kind: 'armillary_astrolabe', subdistrict: S5, region: 2, x: 2826, y: 36, z: 38, width: 11, depth: 11, height: 17, rotY: 0 },
  { id: 'cs_st_spear_statue', name: 'Hooded Spear Guardian Statue', kind: 'hooded_spear_statue', subdistrict: S6, region: 2, x: 2902, y: 40, z: -12, width: 9, depth: 9, height: 34, rotY: -0.45 },
  { id: 'cs_st_sanc_pillar_1', name: 'Veiled Sanctuary Pillar NW', kind: 'sanctuary_pillar', subdistrict: S6, region: 2, x: 2888, y: 40, z: 16, width: 4.5, depth: 4.5, height: 34, rotY: 0 },
  { id: 'cs_st_sanc_pillar_2', name: 'Veiled Sanctuary Pillar NE', kind: 'sanctuary_pillar', subdistrict: S6, region: 2, x: 2926, y: 40, z: 16, width: 4.5, depth: 4.5, height: 34, rotY: 0 },
  { id: 'cs_st_sanc_pillar_3', name: 'Veiled Sanctuary Pillar SW', kind: 'sanctuary_pillar', subdistrict: S6, region: 2, x: 2888, y: 40, z: 44, width: 4.5, depth: 4.5, height: 34, rotY: 0 },
  { id: 'cs_st_sanc_pillar_4', name: 'Veiled Sanctuary Pillar SE', kind: 'sanctuary_pillar', subdistrict: S6, region: 2, x: 2926, y: 40, z: 44, width: 4.5, depth: 4.5, height: 34, rotY: 0 },
  { id: 'cs_st_puzzle_dais_2', name: 'Veiled Sanctuary Tri-Seal Dais', kind: 'puzzle_dais', subdistrict: S6, region: 2, x: 2907, y: 40, z: 30, width: 10, depth: 10, height: 1.2, rotY: 0 },

  // --- REGION III LANDMARKS (EXACT REFERENCE MATCH) ---
  { id: 'cs_st_blighted_citadel', name: 'Blighted Furnace Citadel', kind: 'blighted_citadel', subdistrict: S7, region: 3, x: 3088, y: 34, z: -22, width: 44, depth: 24, height: 52, rotY: 0, hasCrimsonWindows: true, roofStyle: 'battlement' },
  { id: 'cs_st_blighted_tower_w', name: 'Corrupted Ruin Tower W', kind: 'citadel_tower', subdistrict: S7, region: 3, x: 3052, y: 34, z: -18, width: 13, depth: 13, height: 54, rotY: 0.08, hasCrimsonWindows: true, roofStyle: 'battlement' },
  { id: 'cs_st_blighted_tower_e', name: 'Corrupted Ruin Tower E', kind: 'citadel_tower', subdistrict: S7, region: 3, x: 3124, y: 34, z: -18, width: 14, depth: 14, height: 58, rotY: -0.06, hasCrimsonWindows: true, roofStyle: 'battlement' },
  { id: 'cs_st_blighted_tree', name: 'Gnarled Blighted Root Spire', kind: 'elder_hollow_tree', subdistrict: S7, region: 3, x: 3022, y: 30, z: -4, width: 18, depth: 18, height: 56, rotY: 1.1 },
  { id: 'cs_st_cage_1', name: 'Suspended Iron Cage A', kind: 'hanging_cage', subdistrict: S7, region: 3, x: 3064, y: 60, z: 22, width: 2.6, depth: 2.6, height: 4.5, rotY: 0, skipAutoCollider: true },
  { id: 'cs_st_cage_2', name: 'Suspended Iron Cage B', kind: 'hanging_cage', subdistrict: S7, region: 3, x: 3106, y: 58, z: 18, width: 2.6, depth: 2.6, height: 4.5, rotY: 0.4, skipAutoCollider: true },
  { id: 'cs_st_exit_gate', name: 'Blackroot Sealed Exit Gate', kind: 'iron_seal_gate', subdistrict: S8, region: 3, x: 3300, y: 40, z: 22, width: 3.5, depth: 16, height: 20, rotY: 0, skipAutoCollider: true },
];

// Massive arched cavern roots & blighted veins overhead
export const CS_ROOT_ARCHES: CSRootArchDef[] = [
  { id: 'cs_ra_hw_1', subdistrict: S3, region: 1, radius: 2.2, points: [[2446, 36, -6], [2464, 62, 6], [2488, 72, 16], [2518, 56, 30], [2536, 32, 36]] },
  { id: 'cs_ra_hw_2', subdistrict: S3, region: 1, radius: 1.9, points: [[2462, 34, 34], [2480, 58, 22], [2504, 68, 4], [2528, 48, -14]] },
  { id: 'cs_ra_hw_3', subdistrict: S3, region: 1, radius: 1.7, points: [[2436, 40, 22], [2454, 68, 18], [2486, 78, 8], [2516, 70, -6]] },
  { id: 'cs_ra_bl_1', subdistrict: S7, region: 3, radius: 2.4, blighted: true, points: [[2996, 36, 12], [3020, 56, 10], [3046, 62, -2], [3076, 46, -14]] },
  { id: 'cs_ra_bl_2', subdistrict: S7, region: 3, radius: 2.1, blighted: true, points: [[2998, 30, 32], [3018, 44, 22], [3042, 42, 16], [3064, 32, 14]] },
  { id: 'cs_ra_bl_3', subdistrict: S8, region: 3, radius: 2.0, blighted: true, points: [[3156, 44, 6], [3178, 58, 14], [3202, 58, 28], [3224, 38, 36]] },
  { id: 'cs_ra_bl_4', subdistrict: S8, region: 3, radius: 2.2, blighted: true, points: [[3228, 36, 4], [3248, 58, 14], [3268, 58, 30], [3286, 36, 38]] },
];

// Flooded underground water bodies (rivers, canals, basins)
export const CS_WATER_BODIES: CSWaterBodyDef[] = [
  { id: 'cs_water_r1', subdistrict: S2, region: 1, minX: 2150, maxX: 2565, minZ: -64, maxZ: 88, surfaceY: 27.5, bedY: 19.0, colorHex: 0x1e4c4f },
  { id: 'cs_water_r2', subdistrict: S5, region: 2, minX: 2565, maxX: 2985, minZ: -64, maxZ: 88, surfaceY: 26.2, bedY: 17.5, colorHex: 0x183f47 },
  { id: 'cs_water_r3', subdistrict: S7, region: 3, minX: 2985, maxX: 3320, minZ: -64, maxZ: 88, surfaceY: 23.0, bedY: 14.0, colorHex: 0x2b1b26 },
];

// Roaring underground waterfalls plunging from cliff walls & citadel
export const CS_WATERFALLS: CSWaterfallDef[] = [
  { id: 'cs_wf_da_1', x: 2264, topY: 74, bottomY: 27.0, z: -38, width: 12, rotY: 0, region: 1 },
  { id: 'cs_wf_hw_1', x: 2454, topY: 62, bottomY: 27.0, z: 6, width: 11, rotY: 0.25, region: 1 },
  { id: 'cs_wf_hw_2', x: 2516, topY: 70, bottomY: 27.0, z: 36, width: 13, rotY: -0.3, region: 1 },
  { id: 'cs_wf_rc_main', x: 2662, topY: 56, bottomY: 25.8, z: -4, width: 16, rotY: 0.1, region: 2 },
  { id: 'cs_wf_fd_east', x: 2786, topY: 68, bottomY: 25.8, z: -44, width: 14, rotY: 0, region: 2 },
];

export const CS_BANNERS: CSBannerDef[] = [
  { id: 'cs_ban_rc_1', x: 2648, y: 66, z: -12, width: 3.4, height: 15, rotY: 0, color: 'crimson', traversalEnabled: true, anchorId: 'cs_banner_rc_west' },
  { id: 'cs_ban_rc_2', x: 2678, y: 68, z: -12, width: 3.4, height: 16, rotY: 0, color: 'crimson', traversalEnabled: false },
  { id: 'cs_ban_rc_3', x: 2634, y: 62, z: -16, width: 2.8, height: 12, rotY: 0, color: 'crimson', traversalEnabled: false },
  { id: 'cs_ban_vs_1', x: 2896, y: 62, z: 16, width: 3.0, height: 14, rotY: Math.PI / 2, color: 'crimson', traversalEnabled: true, anchorId: 'cs_banner_vs_hall' },
  { id: 'cs_ban_ss_1', x: 2338, y: 54, z: -19, width: 2.4, height: 9, rotY: 0, color: 'tattered', traversalEnabled: false },
];

export const CS_LANTERNS: CSLanternDef[] = [
  { id: 'cs_lt_da_1', x: 2188, y: 42.5, z: 40, kind: 'brazier', colorHex: 0xffa64d, region: 1 },
  { id: 'cs_lt_da_2', x: 2216, y: 38.5, z: 19, kind: 'brazier', colorHex: 0xffa64d, region: 1 },
  { id: 'cs_lt_ss_1', x: 2328, y: 37.5, z: 27, kind: 'post_lamp', colorHex: 0xffb35c, region: 1 },
  { id: 'cs_lt_ss_2', x: 2382, y: 37.5, z: 27, kind: 'post_lamp', colorHex: 0xffb35c, region: 1 },
  { id: 'cs_lt_ss_3', x: 2348, y: 32.0, z: 64, kind: 'brazier', colorHex: 0x5be3d0, region: 1 },
  { id: 'cs_lt_hw_1', x: 2486, y: 44.8, z: 16, kind: 'fungus_cluster', colorHex: 0x52e0a5, region: 1 },
  { id: 'cs_lt_rc_1', x: 2588, y: 46.6, z: 40, kind: 'brazier', colorHex: 0xff9f45, region: 2 },
  { id: 'cs_lt_rc_2', x: 2652, y: 44.8, z: 22, kind: 'brazier', colorHex: 0xff9f45, region: 2 },
  { id: 'cs_lt_fd_1', x: 2758, y: 36.8, z: 29, kind: 'post_lamp', colorHex: 0xffb35c, region: 2 },
  { id: 'cs_lt_fd_2', x: 2826, y: 37.2, z: 32, kind: 'brazier', colorHex: 0xffc168, region: 2 },
  { id: 'cs_lt_vs_1', x: 2907, y: 41.0, z: 30, kind: 'brazier', colorHex: 0x5ce0ea, region: 2 },
  { id: 'cs_lt_be_1', x: 3008, y: 48.6, z: 38, kind: 'brazier', colorHex: 0xff5a45, region: 3 },
  { id: 'cs_lt_be_2', x: 3076, y: 45.0, z: 14, kind: 'crimson_rift', colorHex: 0xff2b55, region: 3 },
  { id: 'cs_lt_be_3', x: 3098, y: 47.0, z: 30, kind: 'post_lamp', colorHex: 0xff9d4a, region: 3 },
  { id: 'cs_lt_bp_1', x: 3266, y: 41.0, z: 22, kind: 'crimson_rift', colorHex: 0xe62958, region: 3 },
];

export const CS_GATES: CSGateDef[] = [
  {
    id: 'gate_cs_exit_seal',
    label: 'Blackroot Outer Passage Seal',
    subdistrict: S8,
    minX: 3299,
    maxX: 3303,
    minY: 38,
    maxY: 62,
    minZ: 14,
    maxZ: 30,
    isPermanentSeal: true,
  },
];

// Reserved future puzzle rooms & boss arenas (ZERO puzzle mechanics implemented yet!)
export const CS_RESERVED_SPACES: CSReservedSpaceDef[] = [
  { id: 'cs_res_water_puzzle', name: 'Sunken Water-Control Chamber', kind: 'water_control', subdistrict: S2, x: 2348, y: 31, z: 64, radius: 13, notes: 'Reserved 3-player sluice/water-level puzzle chamber. Architectural dais and drainage arches only; zero puzzle mechanics.' },
  { id: 'cs_res_sanctuary_puzzle', name: 'Veiled Sanctuary Tri-Seal Hall', kind: 'puzzle_chamber', subdistrict: S6, x: 2907, y: 40, z: 30, radius: 14, notes: 'Reserved 3-player celestial/armillary alignment puzzle hall. Empty central dais framed by 4 monumental pillars.' },
  { id: 'cs_res_sanctuary_boss', name: 'Veiled Sanctuary Boss Arena', kind: 'boss_arena', subdistrict: S6, x: 2956, y: 42, z: 14, radius: 18, notes: 'Reserved multi-level major boss arena overlooking the eastern chasm. No final boss implemented yet.' },
  { id: 'cs_res_blackroot_elite', name: 'Blackroot Guardian Chamber', kind: 'boss_arena', subdistrict: S8, x: 3266, y: 40, z: 22, radius: 14, notes: 'Reserved elite/sub-boss battleground directly preceding the sealed outer gate.' },
];

// =========================================================================
// 12 WAYPOINTS & CHECKPOINTS (Includes 3 Exact Reference Showcase Views!)
// =========================================================================
export const CS_WAYPOINTS: CSWaypoint[] = [
  { id: 'cs_drowned_approach', name: 'Cursed Swamp – The Drowned Approach', x: 2188, y: 42, z: 46, yaw: 1.98, zone: S1, region: 1, description: 'Region I overlook matching the staff statue, Sunken Settlement, waterwheel, waterfalls & Hollowwood elder tree.', isCheckpoint: true, isShowcase: true },
  { id: 'cs_sunken_settlement', name: 'Cursed Swamp – The Sunken Settlement', x: 2300, y: 34, z: 26, yaw: Math.PI / 2, zone: S2, region: 1, description: 'Flooded cobblestone street leading toward the arched canal bridge and great waterwheel.', isCheckpoint: true },
  { id: 'cs_water_puzzle', name: 'Cursed Swamp – Water-Control Chamber', x: 2348, y: 31, z: 58, yaw: Math.PI, zone: S2, region: 1, description: 'Reserved future 3-player water-control puzzle space off the main canal.', isCheckpoint: true, isPuzzleReserved: true },
  { id: 'cs_hollowwood_base', name: 'Cursed Swamp – The Hollowwood', x: 2482, y: 44, z: 18, yaw: Math.PI / 2, zone: S3, region: 1, description: 'Enclosed colossal elder tree sanctuary with waterfalls and drifting underground leaves.', isCheckpoint: true },
  { id: 'cs_rotting_citadel', name: 'Cursed Swamp – The Rotting Citadel', x: 2592, y: 46, z: 48, yaw: 2.15, zone: S4, region: 2, description: 'Region II overlook facing the bannered fortress, roaring waterfall, Flooded Depths, spear statue & astrolabe.', isCheckpoint: true, isShowcase: true },
  { id: 'cs_citadel_court', name: 'Cursed Swamp – Citadel Courtyard', x: 2642, y: 44, z: 24, yaw: Math.PI / 2, zone: S4, region: 2, description: 'Inner fortified courtyard beneath the crimson banners and battlement wall-runs.', isCheckpoint: true },
  { id: 'cs_flooded_depths', name: 'Cursed Swamp – The Flooded Depths', x: 2728, y: 32, z: 26, yaw: Math.PI / 2, zone: S5, region: 2, description: 'Submerged lower district with sunken towers, aqueduct bridge, and moving ferry spans.', isCheckpoint: true },
  { id: 'cs_astrolabe_overlook', name: 'Cursed Swamp – Armillary Bridge', x: 2816, y: 36, z: 40, yaw: 2.24, zone: S5, region: 2, description: 'Beside the bronze armillary astrolabe looking up at the Veiled Sanctuary guardian statue.', isCheckpoint: true },
  { id: 'cs_veiled_sanctuary', name: 'Cursed Swamp – The Veiled Sanctuary', x: 2890, y: 40, z: 26, yaw: Math.PI / 2, zone: S6, region: 2, description: 'Reserved ceremonial 3-player puzzle hall framed by monumental sanctuary pillars.', isCheckpoint: true, isPuzzleReserved: true },
  { id: 'cs_sanctuary_boss', name: 'Cursed Swamp – Sanctuary Boss Arena', x: 2946, y: 42, z: 14, yaw: Math.PI / 2, zone: S6, region: 2, description: 'Reserved multi-level ceremonial boss arena overlooking the eastern chasm.', isCheckpoint: true, isBossReserved: true },
  { id: 'cs_blighted_expanse', name: 'Cursed Swamp – The Blighted Expanse', x: 2998, y: 48, z: 48, yaw: 2.02, zone: S7, region: 3, description: 'Region III overlook facing crimson-veined roots, furnace-lit ruins, and the suspended gear-grinder viaduct.', isCheckpoint: true, isShowcase: true },
  { id: 'cs_blackroot_passage', name: 'Cursed Swamp – The Blackroot Passage', x: 3164, y: 43, z: 22, yaw: Math.PI / 2, zone: S8, region: 3, description: 'Narrow root-choked stone tunnel running past crushing walls and elites to the sealed exit.', isCheckpoint: true },
];

// =========================================================================
// COLLIDERS (Buildings, Statues, Sealed Gate — Solid + Camera-Blocking)
// =========================================================================
export const CS_BOX_COLLIDERS: BoxCollider[] = [
  ...CS_GATES.map((g) => ({
    id: g.id,
    minX: g.minX,
    maxX: g.maxX,
    minY: g.minY,
    maxY: g.maxY,
    minZ: g.minZ,
    maxZ: g.maxZ,
    blocksCamera: true,
  })),
  ...CS_STRUCTURES.filter(
    (s) =>
      !s.skipAutoCollider &&
      s.kind !== 'giant_waterwheel' &&
      s.kind !== 'armillary_astrolabe' &&
      s.kind !== 'sanctuary_pillar' &&
      s.kind !== 'elder_hollow_tree' &&
      s.kind !== 'hooded_staff_statue' &&
      s.kind !== 'hooded_spear_statue'
  ).map((s) => ({
    id: `cs_col_${s.id}`,
    minX: s.x - s.width * 0.5,
    maxX: s.x + s.width * 0.5,
    minY: s.y,
    maxY: s.y + s.height,
    minZ: s.z - s.depth * 0.5,
    maxZ: s.z + s.depth * 0.5,
    blocksCamera: s.kind !== 'puzzle_dais',
    rotY: s.rotY || undefined,
  })),
  // Gate flanking piers (keep center arch passage open!)
  // cs_st_entry_gate (x=2226, z=33, width=12 rotated 90° -> spans Z=27..39, deck at y=36..40)
  { id: 'cs_col_entry_gate_pier_n', minX: 2224.0, maxX: 2228.0, minY: 34, minZ: 26.8, maxZ: 28.6, maxY: 54, blocksCamera: true },
  { id: 'cs_col_entry_gate_pier_s', minX: 2224.0, maxX: 2228.0, minY: 34, minZ: 37.4, maxZ: 39.2, maxY: 54, blocksCamera: true },
  { id: 'cs_col_entry_gate_lintel', minX: 2224.0, maxX: 2228.0, minY: 48.0, minZ: 26.8, maxZ: 39.2, maxY: 54, blocksCamera: true },
  // cs_st_citadel_gate (x=2622, z=24, width=14 rotated 90° -> spans Z=17..31)
  { id: 'cs_col_citadel_gate_pier_n', minX: 2619.5, maxX: 2624.5, minY: 42, minZ: 16.5, maxZ: 19.0, maxY: 64, blocksCamera: true },
  { id: 'cs_col_citadel_gate_pier_s', minX: 2619.5, maxX: 2624.5, minY: 42, minZ: 29.0, maxZ: 31.5, maxY: 64, blocksCamera: true },
  { id: 'cs_col_citadel_gate_lintel', minX: 2619.5, maxX: 2624.5, minY: 57.5, minZ: 16.5, maxZ: 31.5, maxY: 64, blocksCamera: true },
  // Sealed Blackroot Exit Gate barrier
  { id: 'cs_col_exit_gate_seal', minX: 3298.2, maxX: 3301.8, minY: 39.5, maxY: 60.0, minZ: 14.0, maxZ: 30.0, blocksCamera: true },
  // Solid base plinths for Giant Waterwheel & Armillary Astrolabe
  { id: 'cs_col_waterwheel_hub', minX: 2345.0, maxX: 2351.0, minY: 26.0, maxY: 46.0, minZ: 15.0, maxZ: 21.0, blocksCamera: true },
  { id: 'cs_col_armillary_base', minX: 2822.5, maxX: 2829.5, minY: 35.8, maxY: 46.0, minZ: 34.5, maxZ: 41.5, blocksCamera: true },
  // Arched bridge stone parapets matching rendered 0.85m tall x 0.58m wide side rails
  ...CS_PLATFORMS.filter((p) => p.isArchedBridge && !p.rampAxis).flatMap((p) => {
    const railTop = p.height + 2.4 + 0.9;
    const railMinY = p.height - 0.5;
    return [
      { id: `cs_parapet_n_${p.id}`, minX: p.minX, maxX: p.maxX, minY: railMinY, maxY: railTop, minZ: p.minZ, maxZ: p.minZ + 0.62, blocksCamera: false },
      { id: `cs_parapet_s_${p.id}`, minX: p.minX, maxX: p.maxX, minY: railMinY, maxY: railTop, minZ: p.maxZ - 0.62, maxZ: p.maxZ, blocksCamera: false },
    ];
  }),
  // Solid foundation sides below thick non-bridge elevated CS platforms (prevents walking inside stone plinths)
  ...CS_PLATFORMS.filter(
    (p) => !p.isBridge && !p.isRooftop && (p.thickness ?? 0) >= 8
  ).map((p) => ({
    id: `cs_found_${p.id}`,
    minX: p.minX + 0.15,
    maxX: p.maxX - 0.15,
    minY: p.height - (p.thickness ?? 8),
    maxY: p.height - 0.16,
    minZ: p.minZ + 0.15,
    maxZ: p.maxZ - 0.15,
    blocksCamera: true,
  })),
];

export const CS_CYLINDER_COLLIDERS: CylinderCollider[] = [
  ...CS_STRUCTURES.filter(
    (s) =>
      s.kind === 'sanctuary_pillar' ||
      s.kind === 'hooded_staff_statue' ||
      s.kind === 'hooded_spear_statue' ||
      s.kind === 'elder_hollow_tree'
  ).map((s) => ({
    id: `cs_cyl_${s.id}`,
    x: s.x,
    z: s.z,
    radius: s.kind === 'elder_hollow_tree' ? s.width * 0.28 : s.width * 0.42,
    minY: s.y,
    maxY: s.y + s.height,
  })),
];

// =========================================================================
// TERRAIN & WALKABLE HEIGHT SAMPLING (Pure Deterministic Math)
// =========================================================================
export function sampleCSTerrainHeight(x: number, z: number): number {
  const water = getWaterSurfaceAt(x, z);
  const bed = water - 7.5;
  // Steep cavern flank cliffs along north & south walls
  const northWall = z < -42 ? Math.min(62, (-42 - z) * 1.45) : 0;
  const southWall = z > 66 ? Math.min(58, (z - 66) * 1.35) : 0;
  return bed + northWall + southWall;
}

export function getWaterSurfaceAt(x: number, _z: number): number {
  if (x >= 2985) return 23.0;
  if (x >= 2565) return 26.2;
  return 27.5;
}

export function sampleCSWalkableY(x: number, currentY: number, z: number): number {
  let best = sampleCSTerrainHeight(x, z);
  for (let i = 0; i < CS_PLATFORMS.length; i++) {
    const p = CS_PLATFORMS[i];
    let h: number | null = null;
    if (x >= p.minX && x <= p.maxX && z >= p.minZ && z <= p.maxZ) {
      h = p.height;
      if (p.rampAxis && p.rampStart !== undefined && p.rampEnd !== undefined && p.startHeight !== undefined && p.endHeight !== undefined) {
        const coord = p.rampAxis === 'x' ? x : z;
        const t = Math.max(0, Math.min(1, (coord - p.rampStart) / (p.rampEnd - p.rampStart || 1)));
        h = p.startHeight + (p.endHeight - p.startHeight) * t;
      } else if (p.isArchedBridge) {
        const t = (x - p.minX) / (p.maxX - p.minX || 1);
        h = p.height + Math.sin(t * Math.PI) * 2.4;
      }
    } else if (p.isArchedBridge && !p.rampAxis && z >= p.minZ && z <= p.maxZ) {
      // Match the 4.8m sloped end-abutment ramps rendered by csWorld.ts
      const abutSpan = 4.0;
      if (x >= p.minX - abutSpan && x < p.minX) {
        const t = (x - (p.minX - abutSpan)) / abutSpan;
        h = (p.height - 1.2) + t * 1.2;
      } else if (x > p.maxX && x <= p.maxX + abutSpan) {
        const t = (p.maxX + abutSpan - x) / abutSpan;
        h = (p.height - 1.2) + t * 1.2;
      }
    }
    if (h !== null && h <= currentY + CS_STEP_UP && h > best) {
      best = h;
    }
  }
  return best;
}
