import {
  COASTAL_BOUNDS,
} from '../coastal/coastalTerrain';
import { fbm2 } from '../coastal/coastalTerrain';
import type { BoxCollider, CylinderCollider } from '../types';
import {
  sampleCombinedTerrainHeight as samplePrevTerrainHeight,
  sampleCombinedWalkableY as samplePrevWalkableY,
} from '../village/villageLayout';
import type {
  ShadowForestBannerDef,
  ShadowForestGateDef,
  ShadowForestLanternDef,
  ShadowForestLocationMeta,
  ShadowForestLocationName,
  ShadowForestPlatform,
  ShadowForestStructureDef,
  ShadowForestTreeDef,
  ShadowForestWaypoint,
} from './shadowForestTypes';

/**
 * Aurelion District 2: Shadow Forest (SF-4, Locations 1–5)
 * Pure-TypeScript Layout, Continuous Terrain Heightfield, Colliders & Progression
 *
 * ABSOLUTE RULE: Tightly authored, LINEAR, narrow dark-fantasy adventure route
 * (NOT an open world!). Connects seamlessly east of Village – Eastern Exit
 * (x=316, y=25.0, z=30) and progresses ~900 m eastward (960+ m along winding
 * trails and vertical climbs) through:
 *   1. Shadow Forest – Western Treeline    (x=356..516)
 *   2. Shadow Forest – Laringa's Trail     (x=516..686)
 *   3. Shadow Forest – Whispering Woods    (x=686..876)
 *   4. Shadow Forest – Fallen Tree Bridge  (x=876..1036)
 *   5. Shadow Forest – Hunter's Ruins      (x=1036..1216)
 *
 * Elevation span: -4m (Fallen Tree ravine floor) to +64m (Hunter's Ruins bell crest) = ~68m verticality.
 * Locations 6–10 (SF-5) are NOT built yet; the easternmost wrought-iron frontier gate seals SF-5 cleanly.
 */

export const SHADOW_FOREST_BOUNDS = {
  minX: 316,
  maxX: 1220,
  minZ: -28,
  maxZ: 74,
} as const;

export const SHADOW_FOREST_COMBINED_BOUNDS = {
  minX: COASTAL_BOUNDS.minX,
  maxX: 1220,
  minZ: -106,
  maxZ: 88,
} as const;

export const SHADOW_FOREST_TERRAIN_RECT = {
  minX: 332,
  maxX: 1216,
  minZ: -76,
  maxZ: 112,
} as const;

export const SHADOW_FOREST_STEP_UP = 0.7;

export const SHADOW_FOREST_ENTRY_X = 334;

export function isInShadowForest(x: number, z: number): boolean {
  return x >= 348 && x <= 1250 && z >= -76 && z <= 112;
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

/**
 * Location metadata defining exact forward spans and justified widths.
 */
export const SHADOW_FOREST_LOCATIONS: ShadowForestLocationMeta[] = [
  {
    name: 'Shadow Forest – Western Treeline',
    shortLabel: 'Western Treeline',
    order: 1,
    minX: 356,
    maxX: 516,
    centerX: 436,
    centerY: 26.0,
    centerZ: 30,
    targetWidthDesc: 'Narrow 3.6–4.8m stone & root forest trail with controlled entry arches',
    progressionRequirement: 'Cross east out of Village – Eastern Exit across the Frontier Causeway.',
  },
  {
    name: "Shadow Forest – Laringa's Trail",
    shortLabel: "Laringa's Trail",
    order: 2,
    minX: 516,
    maxX: 686,
    centerX: 602,
    centerY: 36.0,
    centerZ: 30,
    targetWidthDesc: 'Narrow 2.4–4.2m cliff viaducts, wall-run walls & 1.1m balance beam over waterfall ravine',
    progressionRequirement: 'Chain wall-runs, opposing wall-jumps, handholds, beam balance, pole & rope swings.',
  },
  {
    name: 'Shadow Forest – Whispering Woods',
    shortLabel: 'Whispering Woods',
    order: 3,
    minX: 686,
    maxX: 876,
    centerX: 780,
    centerY: 31.0,
    centerZ: 18,
    targetWidthDesc: 'Winding 3.2–4.8m mossy trail + single 24×22m combat clearing & shrine detour',
    progressionRequirement: 'Navigate mist-bound ruins, vines, controlled clearing, floor spikes & rolling log chute.',
  },
  {
    name: 'Shadow Forest – Fallen Tree Bridge',
    shortLabel: 'Fallen Tree Bridge',
    order: 4,
    minX: 876,
    maxX: 1036,
    centerX: 956,
    centerY: 39.0,
    centerZ: 26,
    targetWidthDesc: 'Colossal 120m fallen trunk (3.4m wide tapering to 1.15m spine) over -4m lethal ravine',
    progressionRequirement: 'Balance mossy bark spine, vault broken branches, swing dead-branch rope & ascend root anchors.',
  },
  {
    name: "Shadow Forest – Hunter's Ruins",
    shortLabel: "Hunter's Ruins",
    order: 5,
    minX: 1036,
    maxX: 1216,
    centerX: 1126,
    centerY: 46.0,
    centerZ: 24,
    targetWidthDesc: '28×28m cloister courtyard, 5m trap gauntlet hall, vertical bell shaft & sealed SF-5 gate',
    progressionRequirement: 'Clear outer iron gate, courtyard, SF-2 trap gauntlet & bell-tower climb to Frontier Seal.',
  },
];

/** Centerline Z curve for organic linear forest corridor shaping */
export function getShadowForestSpineZ(x: number): number {
  if (x <= 516) return 30;
  if (x <= 686) return 30;
  if (x <= 750) return 30 - smoothstep(686, 750, x) * 18; // curves north to z=12
  if (x <= 810) return 12 + smoothstep(762, 810, x) * 14; // curves back to z=26
  if (x <= 1036) return 26;
  return 24;
}

/**
 * Continuous heightfield for the Shadow Forest terrain skirt.
 * Shapes deep linear cliffside ravines flanking the route (so outdoor space
 * NEVER looks like a flat box or open field!).
 */
export function sampleShadowForestHeight(x: number, z: number): number {
  // Seam blend from Village eastern terrain at x=332..354
  const stitchT = smoothstep(332, 354, x);
  const spineZ = getShadowForestSpineZ(x);
  const distZ = Math.abs(z - spineZ);

  // Base floor profile underneath our authored stone/timber/trunk decks
  let floorY = 23.8;
  if (x >= 356 && x < 516) {
    // Western Treeline: grounded mossy corridor between 23.5..27.5m
    const t = (x - 356) / 160;
    floorY = 24.4 + t * 3.8;
  } else if (x >= 516 && x < 686) {
    // Laringa's Trail: deep waterfall ravine dropping to ~2..6m beneath the high viaducts!
    const gorgeIn = smoothstep(516, 540, x);
    const gorgeOut = 1 - smoothstep(662, 686, x);
    const gorgeDepth = gorgeIn * gorgeOut;
    floorY = 28.2 * (1 - gorgeDepth) + 3.2 * gorgeDepth;
  } else if (x >= 686 && x < 876) {
    // Whispering Woods: sunken mossy floor valley beneath canopy (26..32m)
    const t = (x - 686) / 190;
    floorY = 31.8 - Math.sin(t * Math.PI) * 3.2 + Math.sin(t * Math.PI * 2) * 1.4;
  } else if (x >= 876 && x < 1036) {
    // Fallen Tree Bridge: IMMENSE abyssal chasm plunging to -4.0m beneath the trunk!
    const chasmIn = smoothstep(894, 916, x);
    const chasmOut = 1 - smoothstep(992, 1018, x);
    const chasmFactor = chasmIn * chasmOut;
    const approachY = x < 956 ? 32.5 : 43.2;
    floorY = approachY * (1 - chasmFactor) + -4.0 * chasmFactor;
  } else if (x >= 1036) {
    // Hunter's Ruins elevated cliff plateau
    floorY = 43.5;
  }

  // Steep organic canyon/forest rock walls closing in outside the narrow trail
  const wallStart =
    x >= 756 && x <= 792 ? 20 : // Whispering Woods Combat Clearing
    x >= 1066 && x <= 1112 ? 22 : // Hunter's Ruins Courtyard
    x >= 896 && x <= 1016 ? 26 : // Fallen Tree Bridge wide visual chasm
    11.5;

  const wallRise = smoothstep(wallStart, wallStart + 28, distZ);
  const fbm = fbm2(x * 0.032 + 7.1, z * 0.032 - 3.9, 4);
  const fine = fbm2(x * 0.095 - 2.2, z * 0.095 + 1.4, 2);

  let h = floorY + fbm * 1.85 + fine * 0.45 + wallRise * (28 + Math.abs(fbm) * 18);

  // Far eastern backdrop massif sealing horizon beyond SF-5 gate
  const eastWall = smoothstep(1218, 1260, x);
  h += eastWall * (32 + Math.abs(fbm) * 16);

  // Smoothly blend southern/northern outer rim slightly higher so horizon silhouettes look natural
  if (z < -42) h += smoothstep(-42, -74, z) * 14;
  if (z > 82) h += smoothstep(82, 112, z) * 12;

  // Seamless terrain stitch onto Village eastern shelf around x=332..354
  if (stitchT < 1) {
    const prev = samplePrevTerrainHeight(Math.min(x, 354), z);
    h = prev * (1 - stitchT) + h * stitchT;
  }

  return h;
}

/**
 * Authored Connected Walkable Platforms, Viaducts, Fallen Trunk Spine, Beams & Interiors.
 * Every coordinate aligns directly with SHADOW_FOREST_PARKOUR_ANCHORS and SHADOW_FOREST_HAZARDS.
 */
export const SHADOW_FOREST_PLATFORMS: ShadowForestPlatform[] = [
  // =========================================================================
  // 0. VILLAGE EASTERN EXIT → SHADOW FOREST FRONTIER CAUSEWAY (Seamless Stitch)
  // =========================================================================
  {
    id: 'sf_bridge_frontier_entry',
    label: 'Frontier Approach Causeway',
    location: 'Shadow Forest – Western Treeline',
    minX: 312, maxX: 360, minZ: 27.4, maxZ: 32.6,
    height: 25.0, surface: 'moss_stone', isElevatedDeck: true, thickness: 2.2,
  },

  // =========================================================================
  // 1. SHADOW FOREST – WESTERN TREELINE (x=356..516, narrow 3.6–4.8m trail)
  // =========================================================================
  {
    id: 'sf_wt_trail_1',
    label: 'Western Entry Path',
    location: 'Shadow Forest – Western Treeline',
    minX: 356, maxX: 386, minZ: 27.6, maxZ: 32.4,
    height: 25.0, rampAxis: 'x', rampStart: 360, rampEnd: 386, startHeight: 25.0, endHeight: 26.2,
    surface: 'moss_stone', isElevatedDeck: true, thickness: 1.8,
  },
  {
    id: 'sf_wt_trail_2',
    label: 'Twisted Root Causeway',
    location: 'Shadow Forest – Western Treeline',
    minX: 386, maxX: 416, minZ: 27.8, maxZ: 32.2,
    height: 26.2, rampAxis: 'x', rampStart: 386, rampEnd: 416, startHeight: 26.2, endHeight: 27.0,
    surface: 'dirt', isElevatedDeck: true, thickness: 1.8,
  },
  {
    id: 'sf_wt_wall_ledge_top',
    label: 'Ruined Terrace Step',
    location: 'Shadow Forest – Western Treeline',
    minX: 416, maxX: 432, minZ: 27.6, maxZ: 32.4,
    height: 28.4, surface: 'moss_stone', isElevatedDeck: true, thickness: 2.6,
  },
  {
    id: 'sf_wt_trail_3',
    label: 'Mossy Gate Approach',
    location: 'Shadow Forest – Western Treeline',
    minX: 432, maxX: 462, minZ: 27.5, maxZ: 32.5,
    height: 28.4, rampAxis: 'x', rampStart: 432, rampEnd: 462, startHeight: 28.4, endHeight: 26.5,
    surface: 'moss_stone', isElevatedDeck: true, thickness: 2.0,
  },
  // Controlled Optional Secret Detour (reconnects cleanly back to main trail at x=462!)
  {
    id: 'sf_wt_secret_spur_in',
    label: 'Overgrown Shrine Footpath',
    location: 'Shadow Forest – Western Treeline',
    minX: 434, maxX: 438, minZ: 32.4, maxZ: 45.0,
    height: 27.2, surface: 'dirt', isElevatedDeck: true, isOptionalDetour: true, thickness: 1.6,
  },
  {
    id: 'sf_wt_secret_alcove',
    label: 'Hidden Wayfarer Alcove',
    location: 'Shadow Forest – Western Treeline',
    minX: 434, maxX: 456, minZ: 44.0, maxZ: 51.0,
    height: 27.2, surface: 'moss_stone', isElevatedDeck: true, isOptionalDetour: true, thickness: 2.0,
  },
  {
    id: 'sf_wt_secret_spur_out',
    label: 'Rejoining Root Path',
    location: 'Shadow Forest – Western Treeline',
    minX: 452, maxX: 456, minZ: 32.4, maxZ: 44.5,
    height: 26.6, surface: 'dirt', isElevatedDeck: true, isOptionalDetour: true, thickness: 1.6,
  },
  {
    id: 'sf_wt_trail_4',
    label: 'Ascending Gorge Trail',
    location: 'Shadow Forest – Western Treeline',
    minX: 462, maxX: 492, minZ: 27.6, maxZ: 32.4,
    height: 26.5, rampAxis: 'x', rampStart: 462, rampEnd: 492, startHeight: 26.5, endHeight: 28.0,
    surface: 'moss_stone', isElevatedDeck: true, thickness: 2.0,
  },
  {
    id: 'sf_wt_trail_5',
    label: "Laringa's Trailhead Arch",
    location: 'Shadow Forest – Western Treeline',
    minX: 492, maxX: 520, minZ: 27.4, maxZ: 32.6,
    height: 28.0, rampAxis: 'x', rampStart: 492, rampEnd: 516, startHeight: 28.0, endHeight: 29.0,
    surface: 'moss_stone', isElevatedDeck: true, thickness: 2.2,
  },

  // =========================================================================
  // 2. SHADOW FOREST – LARINGA'S TRAIL (x=516..686, elevated parkour viaducts)
  // =========================================================================
  {
    id: 'sf_lt_entry_viaduct',
    label: 'West Viaduct Waiting Terrace',
    location: "Shadow Forest – Laringa's Trail",
    minX: 516, maxX: 546, minZ: 26.6, maxZ: 33.4,
    height: 29.0, surface: 'moss_stone', isElevatedDeck: true, isRestLedge: true, thickness: 2.6,
  },
  // Gap 546..560 bridged by Horizontal Wall-Run (north cliff wall z=26.2) AND safe stepping/collapsing timber deck
  {
    id: 'sf_lt_mid_step_1',
    label: 'Broken Buttress Ledge',
    location: "Shadow Forest – Laringa's Trail",
    minX: 552, maxX: 558, minZ: 28.5, maxZ: 31.5,
    height: 29.2, surface: 'slate', isElevatedDeck: true, thickness: 1.6,
  },
  {
    id: 'sf_lt_wallrun_landing',
    label: 'Viaduct Pier Landing',
    location: "Shadow Forest – Laringa's Trail",
    minX: 559, maxX: 571, minZ: 26.5, maxZ: 33.5,
    height: 30.0, surface: 'moss_stone', isElevatedDeck: true, isRestLedge: true, thickness: 3.2,
  },
  // Lower stepping ramp inside Chimney Shaft (x=571..584) so climbing or jump chain connects cleanly to y=36
  {
    id: 'sf_lt_chimney_floor',
    label: 'Chimney Shaft Base',
    location: "Shadow Forest – Laringa's Trail",
    minX: 571, maxX: 583, minZ: 27.6, maxZ: 32.4,
    height: 30.0, surface: 'wet_rock', isElevatedDeck: true, thickness: 2.0,
  },
  {
    id: 'sf_lt_chimney_upper_step',
    label: 'Split Ravine Stair',
    location: "Shadow Forest – Laringa's Trail",
    minX: 571, maxX: 585, minZ: 30.8, maxZ: 33.2,
    height: 36.0, rampAxis: 'x', rampStart: 571, rampEnd: 583, startHeight: 30.0, endHeight: 36.0,
    surface: 'moss_stone', isElevatedDeck: true, thickness: 1.2,
  },
  {
    id: 'sf_lt_upper_viaduct_1',
    label: 'Waterfall Overlook Viaduct',
    location: "Shadow Forest – Laringa's Trail",
    minX: 583, maxX: 598, minZ: 26.6, maxZ: 33.4,
    height: 36.0, surface: 'moss_stone', isElevatedDeck: true, isRestLedge: true, thickness: 2.6,
  },
  // Vertical handhold climb (590..596) + side stone stair backup up to y=41.0
  {
    id: 'sf_lt_handhold_stair',
    label: 'Carved Cliff Stair',
    location: "Shadow Forest – Laringa's Trail",
    minX: 588, maxX: 599, minZ: 31.0, maxZ: 33.4,
    height: 41.0, rampAxis: 'x', rampStart: 588, rampEnd: 598, startHeight: 36.0, endHeight: 41.0,
    surface: 'slate', isElevatedDeck: true, thickness: 1.2,
  },
  {
    id: 'sf_lt_high_terrace',
    label: 'High Cliff Buttress Terrace',
    location: "Shadow Forest – Laringa's Trail",
    minX: 598, maxX: 611, minZ: 26.5, maxZ: 33.5,
    height: 41.0, surface: 'moss_stone', isElevatedDeck: true, isRestLedge: true, thickness: 3.0,
  },
  // Precision narrow wooden balance beam over the waterfall gorge (1.1m wide!)
  {
    id: 'sf_lt_balance_beam',
    label: 'Waterfall Gorge Timber Beam',
    location: "Shadow Forest – Laringa's Trail",
    minX: 610.5, maxX: 627.5, minZ: 29.45, maxZ: 30.55,
    height: 41.0, surface: 'wood', isElevatedDeck: true, isPrecision: true, thickness: 0.45,
  },
  {
    id: 'sf_lt_beam_landing',
    label: 'Mid-Gorge Anchor Pier',
    location: "Shadow Forest – Laringa's Trail",
    minX: 627, maxX: 635, minZ: 27.2, maxZ: 32.8,
    height: 40.5, surface: 'moss_stone', isElevatedDeck: true, isRestLedge: true, thickness: 3.2,
  },
  // Gap 635..648 crossed by Pole/Rope Swing OR SF-2 Moving Stone Slab (`hz_lt_moving_slab`)
  {
    id: 'sf_lt_far_landing',
    label: 'East Gorge Landing',
    location: "Shadow Forest – Laringa's Trail",
    minX: 647, maxX: 668, minZ: 27.0, maxZ: 33.0,
    height: 38.0, rampAxis: 'x', rampStart: 649, rampEnd: 668, startHeight: 38.0, endHeight: 34.0,
    surface: 'moss_stone', isElevatedDeck: true, isRestLedge: true, thickness: 2.8,
  },
  {
    id: 'sf_lt_exit_tunnel',
    label: 'Whispering Gate Approach',
    location: "Shadow Forest – Laringa's Trail",
    minX: 668, maxX: 688, minZ: 27.4, maxZ: 32.6,
    height: 34.0, rampAxis: 'x', rampStart: 668, rampEnd: 686, startHeight: 34.0, endHeight: 33.0,
    surface: 'moss_stone', isElevatedDeck: true, thickness: 2.2,
  },

  // =========================================================================
  // 3. SHADOW FOREST – WHISPERING WOODS (x=686..876, misty arches + 24×22m clearing)
  // =========================================================================
  {
    id: 'sf_ww_entry',
    label: 'Mistbound Arch Path',
    location: 'Shadow Forest – Whispering Woods',
    minX: 686, maxX: 714, minZ: 25.5, maxZ: 30.8,
    height: 33.0, rampAxis: 'x', rampStart: 686, rampEnd: 714, startHeight: 33.0, endHeight: 32.0,
    surface: 'moss_stone', isElevatedDeck: true, thickness: 2.0,
  },
  {
    id: 'sf_ww_curve_n',
    label: 'Hanging Root Corridor',
    location: 'Shadow Forest – Whispering Woods',
    minX: 712, maxX: 740, minZ: 18.0, maxZ: 26.8,
    height: 32.0, rampAxis: 'z', rampStart: 26.5, rampEnd: 18.5, startHeight: 32.0, endHeight: 31.4,
    surface: 'dirt', isElevatedDeck: true, thickness: 1.8,
  },
  {
    id: 'sf_ww_pre_clearing',
    label: 'Mossy Colonnade Pass',
    location: 'Shadow Forest – Whispering Woods',
    minX: 738, maxX: 763, minZ: 11.2, maxZ: 18.8,
    height: 31.4, rampAxis: 'x', rampStart: 738, rampEnd: 762, startHeight: 31.4, endHeight: 31.0,
    surface: 'moss_stone', isElevatedDeck: true, thickness: 1.8,
  },
  // Controlled Optional Shrine Detour branching south of Whispering Woods main path
  {
    id: 'sf_ww_detour_in',
    label: 'Shrine Root Trail',
    location: 'Shadow Forest – Whispering Woods',
    minX: 732, maxX: 736, minZ: 26.6, maxZ: 38.0,
    height: 31.6, surface: 'dirt', isElevatedDeck: true, isOptionalDetour: true, thickness: 1.6,
  },
  {
    id: 'sf_ww_detour_shrine',
    label: 'Forgotten Moss Shrine Nook',
    location: 'Shadow Forest – Whispering Woods',
    minX: 728, maxX: 750, minZ: 37.5, maxZ: 45.5,
    height: 31.6, surface: 'moss_stone', isElevatedDeck: true, isOptionalDetour: true, thickness: 2.0,
  },
  {
    id: 'sf_ww_detour_out',
    label: 'Vine Rejoin Ledge',
    location: 'Shadow Forest – Whispering Woods',
    minX: 746, maxX: 750, minZ: 18.6, maxZ: 38.0,
    height: 31.2, surface: 'dirt', isElevatedDeck: true, isOptionalDetour: true, thickness: 1.6,
  },
  // Justified wider encounter clearing (24m × 22m) for 3-hero combat!
  {
    id: 'sf_ww_clearing',
    label: 'Whispering Clearing (Combat Arena)',
    location: 'Shadow Forest – Whispering Woods',
    minX: 762, maxX: 786, minZ: 1.0, maxZ: 23.0,
    height: 31.0, surface: 'moss_stone', isElevatedDeck: true, isRestLedge: true, thickness: 2.4,
  },
  {
    id: 'sf_ww_exit_curve',
    label: 'Sunken Archway Passage',
    location: 'Shadow Forest – Whispering Woods',
    minX: 786, maxX: 818, minZ: 16.0, maxZ: 29.0,
    height: 31.0, rampAxis: 'x', rampStart: 786, rampEnd: 818, startHeight: 31.0, endHeight: 32.5,
    surface: 'moss_stone', isElevatedDeck: true, thickness: 2.0,
  },
  // Sloped Rolling Log Chute (x=818..856) with recessed safe side-alcoves for 3 heroes!
  {
    id: 'sf_ww_log_chute',
    label: 'Rolling Log Descent Chute',
    location: 'Shadow Forest – Whispering Woods',
    minX: 818, maxX: 858, minZ: 23.2, maxZ: 28.8,
    height: 34.0, rampAxis: 'x', rampStart: 818, rampEnd: 858, startHeight: 32.5, endHeight: 34.0,
    surface: 'moss_stone', isElevatedDeck: true, thickness: 2.2,
  },
  {
    id: 'sf_ww_alcove_n',
    label: 'Safe Alcove (North)',
    location: 'Shadow Forest – Whispering Woods',
    minX: 832, maxX: 842, minZ: 18.8, maxZ: 23.4,
    height: 33.2, surface: 'slate', isElevatedDeck: true, isRestLedge: true, thickness: 2.2,
  },
  {
    id: 'sf_ww_alcove_s',
    label: 'Safe Alcove (South)',
    location: 'Shadow Forest – Whispering Woods',
    minX: 832, maxX: 842, minZ: 28.6, maxZ: 33.2,
    height: 33.2, surface: 'slate', isElevatedDeck: true, isRestLedge: true, thickness: 2.2,
  },
  {
    id: 'sf_ww_to_bridge',
    label: 'Ravine Rim Trail',
    location: 'Shadow Forest – Whispering Woods',
    minX: 858, maxX: 878, minZ: 23.4, maxZ: 28.6,
    height: 34.0, surface: 'moss_stone', isElevatedDeck: true, thickness: 2.4,
  },

  // =========================================================================
  // 4. SHADOW FOREST – FALLEN TREE BRIDGE (x=876..1036, colossal 120m fallen tree!)
  // =========================================================================
  {
    id: 'sf_ft_west_terrace',
    label: 'West Cliff Root Terrace',
    location: 'Shadow Forest – Fallen Tree Bridge',
    minX: 876, maxX: 898, minZ: 21.5, maxZ: 30.5,
    height: 34.0, surface: 'moss_stone', isElevatedDeck: true, isRestLedge: true, thickness: 3.4,
  },
  // Invisible physics surfaces matching the EXACT sculpted colossal trunk spine (skipMesh: true)
  {
    id: 'sf_ft_trunk_west',
    label: 'Fallen Trunk — West Root Span',
    location: 'Shadow Forest – Fallen Tree Bridge',
    minX: 896, maxX: 934, minZ: 24.3, maxZ: 27.7,
    height: 34.0, rampAxis: 'x', rampStart: 896, rampEnd: 934, startHeight: 34.0, endHeight: 37.8,
    surface: 'bark', isElevatedDeck: true, skipMesh: true,
  },
  // Narrow precision bark-spine balance crossing over the deepest -4m abyssal drop!
  {
    id: 'sf_ft_trunk_spine',
    label: 'Fallen Trunk — Narrow Bark Spine',
    location: 'Shadow Forest – Fallen Tree Bridge',
    minX: 933.5, maxX: 963.5, minZ: 25.35, maxZ: 26.65,
    height: 37.8, rampAxis: 'x', rampStart: 934, rampEnd: 963, startHeight: 37.8, endHeight: 40.5,
    surface: 'bark', isElevatedDeck: true, isPrecision: true, skipMesh: true,
  },
  // Mid-trunk gnarled branch knot — safe rest ledge for 3 heroes!
  {
    id: 'sf_ft_branch_knot',
    label: 'Broken Branch Rest Knot',
    location: 'Shadow Forest – Fallen Tree Bridge',
    minX: 963, maxX: 975, minZ: 24.0, maxZ: 28.0,
    height: 40.6, surface: 'bark', isElevatedDeck: true, isRestLedge: true, skipMesh: true,
  },
  {
    id: 'sf_ft_trunk_east',
    label: 'Fallen Trunk — East Crown Span',
    location: 'Shadow Forest – Fallen Tree Bridge',
    minX: 974.5, maxX: 1008, minZ: 24.5, maxZ: 27.5,
    height: 40.6, rampAxis: 'x', rampStart: 975, rampEnd: 1008, startHeight: 40.6, endHeight: 45.0,
    surface: 'bark', isElevatedDeck: true, skipMesh: true,
  },
  {
    id: 'sf_ft_east_terrace',
    label: 'East Cliff Gatehouse Terrace',
    location: 'Shadow Forest – Fallen Tree Bridge',
    minX: 1006, maxX: 1038, minZ: 20.8, maxZ: 31.2,
    height: 45.0, surface: 'moss_stone', isElevatedDeck: true, isRestLedge: true, thickness: 3.6,
  },

  // =========================================================================
  // 5. SHADOW FOREST – HUNTER'S RUINS (x=1036..1216, towers + trap gauntlet + shaft)
  // =========================================================================
  {
    id: 'sf_hr_causeway',
    label: "Hunter's Ruins Entry Causeway",
    location: "Shadow Forest – Hunter's Ruins",
    minX: 1036, maxX: 1068, minZ: 21.4, maxZ: 26.6,
    height: 45.0, surface: 'moss_stone', isElevatedDeck: true, thickness: 2.6,
  },
  // Justified multi-tier Combat Courtyard (28m × 28m, flooded mossy corner basin visual)
  {
    id: 'sf_hr_courtyard',
    label: "Hunter's Cloister Courtyard",
    location: "Shadow Forest – Hunter's Ruins",
    minX: 1068, maxX: 1106, minZ: 10.0, maxZ: 38.0,
    height: 45.0, surface: 'moss_stone', isElevatedDeck: true, isRestLedge: true, thickness: 2.8,
  },
  // Elevated wooden flank catwalk around north cloister wall
  {
    id: 'sf_hr_catwalk_n',
    label: 'North Cloister Catwalk',
    location: "Shadow Forest – Hunter's Ruins",
    minX: 1072, maxX: 1102, minZ: 11.2, maxZ: 14.0,
    height: 51.0, surface: 'wood', isElevatedDeck: true, thickness: 0.45,
  },
  {
    id: 'sf_hr_catwalk_stair',
    label: 'Cloister Ruin Stair',
    location: "Shadow Forest – Hunter's Ruins",
    minX: 1070, maxX: 1074, minZ: 14.0, maxZ: 24.5,
    height: 51.0, rampAxis: 'z', rampStart: 24.5, rampEnd: 14.0, startHeight: 45.0, endHeight: 51.0,
    surface: 'moss_stone', isElevatedDeck: true, thickness: 1.0,
  },
  // Enclosed Trap Gauntlet Hall (narrow 5.2m stone corridor echoing Refs #10, #13, #16/#23!)
  {
    id: 'sf_hr_gauntlet_hall',
    label: 'Trap Gauntlet Hall',
    location: "Shadow Forest – Hunter's Ruins",
    minX: 1106, maxX: 1154, minZ: 21.4, maxZ: 26.6,
    height: 45.0, surface: 'slate', isElevatedDeck: true, isInterior: true, thickness: 2.8,
  },
  // Safe side waiting bays along the Trap Gauntlet so 3 human players never overlap!
  {
    id: 'sf_hr_wait_bay_1',
    label: 'Gauntlet Waiting Alcove A',
    location: "Shadow Forest – Hunter's Ruins",
    minX: 1118, maxX: 1123, minZ: 26.4, maxZ: 30.2,
    height: 45.0, surface: 'slate', isElevatedDeck: true, isInterior: true, isRestLedge: true, thickness: 2.8,
  },
  {
    id: 'sf_hr_wait_bay_2',
    label: 'Gauntlet Waiting Alcove B',
    location: "Shadow Forest – Hunter's Ruins",
    minX: 1136, maxX: 1141, minZ: 17.8, maxZ: 21.6,
    height: 45.0, surface: 'slate', isElevatedDeck: true, isInterior: true, isRestLedge: true, thickness: 2.8,
  },
  // Vertical Bell-Tower & Iron-Chain Shaft (x=1154..1184, y=45 -> 64m crest!)
  {
    id: 'sf_hr_bell_base',
    label: 'Bell-Tower Shaft Floor',
    location: "Shadow Forest – Hunter's Ruins",
    minX: 1154, maxX: 1184, minZ: 16.0, maxZ: 32.0,
    height: 45.0, surface: 'moss_stone', isElevatedDeck: true, isInterior: true, isRestLedge: true, thickness: 2.8,
  },
  {
    id: 'sf_hr_bell_tier_2',
    label: 'Bell-Tower Mid Gallery',
    location: "Shadow Forest – Hunter's Ruins",
    minX: 1158, maxX: 1182, minZ: 17.5, maxZ: 22.0,
    height: 52.0, surface: 'wood', isElevatedDeck: true, isInterior: true, thickness: 0.5,
  },
  {
    id: 'sf_hr_bell_stair',
    label: 'Bell-Tower Masonry Stair',
    location: "Shadow Forest – Hunter's Ruins",
    minX: 1155, maxX: 1161, minZ: 22.0, maxZ: 31.0,
    height: 52.0, rampAxis: 'z', rampStart: 31.0, rampEnd: 22.0, startHeight: 45.0, endHeight: 52.0,
    surface: 'moss_stone', isElevatedDeck: true, isInterior: true, thickness: 0.8,
  },
  {
    id: 'sf_hr_bell_crown',
    label: 'Bell-Tower Upper Crown',
    location: "Shadow Forest – Hunter's Ruins",
    minX: 1162, maxX: 1178, minZ: 20.0, maxZ: 28.0,
    height: 60.0, surface: 'moss_stone', isElevatedDeck: true, isRestLedge: true, thickness: 0.8,
  },
  // Reserved architectural chamber for FUTURE post-Region-I puzzles (NO puzzles/switches placed!)
  {
    id: 'sf_hr_future_chamber',
    label: 'Sanctum Chamber (Future Space)',
    location: "Shadow Forest – Hunter's Ruins",
    minX: 1162, maxX: 1180, minZ: -2.0, maxZ: 16.0,
    height: 46.0, surface: 'moss_stone', isElevatedDeck: true, isInterior: true, isOptionalDetour: true, thickness: 2.6,
  },
  // Eastern Frontier Exit to sealed SF-5 boundary gate
  {
    id: 'sf_hr_exit_walk',
    label: 'Eastern Ruin Exit Rampart',
    location: "Shadow Forest – Hunter's Ruins",
    minX: 1184, maxX: 1216, minZ: 21.0, maxZ: 27.0,
    height: 46.0, rampAxis: 'x', rampStart: 1184, rampEnd: 1192, startHeight: 45.0, endHeight: 46.0,
    surface: 'moss_stone', isElevatedDeck: true, isRestLedge: true, thickness: 2.8,
  },
];

/**
 * Authored Architectural Structures (composite 3D geometry built in shadowForestWorld.ts).
 */
export const SHADOW_FOREST_STRUCTURES: ShadowForestStructureDef[] = [
  // Western Treeline
  { id: 'st_wt_entry_arch', name: 'Treeline Entry Gate', kind: 'stone_arch', location: 'Shadow Forest – Western Treeline', x: 366, y: 25.0, z: 30, width: 3.6, depth: 11.2, height: 11.5, rotY: 0, skipAutoCollider: true, hasLanterns: true, hasBanner: true, bannerColor: 'crimson', purpose: 'Marks linear transition from Abandoned Village into Shadow Forest.' },
  { id: 'st_wt_wall_n1', name: 'Mossy Boundary Wall N', kind: 'ruin_wall', location: 'Shadow Forest – Western Treeline', x: 414, y: 26.2, z: 24.4, width: 12, depth: 2.2, height: 8.5, rotY: 0, hasLanterns: false, purpose: 'Frames narrow western trail and supports parkour ledge.' },
  { id: 'st_wt_mid_arch', name: 'Overgrown Outer Arch', kind: 'stone_arch', location: 'Shadow Forest – Western Treeline', x: 446, y: 27.4, z: 30, width: 3.4, depth: 10.6, height: 10.8, rotY: 0, skipAutoCollider: true, hasLanterns: true, hasBanner: true, bannerColor: 'tattered', purpose: 'Mid-point sightline landmark matching master board Environment Style.' },
  { id: 'st_wt_shrine', name: 'Hidden Wayfarer Alcove', kind: 'shrine_alcove', location: 'Shadow Forest – Western Treeline', x: 445, y: 27.2, z: 51.5, width: 8.0, depth: 4.5, height: 6.8, rotY: Math.PI, hasLanterns: true, purpose: 'Optional detour architectural shrine pocket reconnecting to main trail.' },
  { id: 'st_wt_exit_arch', name: "Laringa's Trail Arch", kind: 'stone_arch', location: 'Shadow Forest – Western Treeline', x: 514, y: 28.8, z: 30, width: 3.8, depth: 11.8, height: 12.2, rotY: 0, skipAutoCollider: true, hasLanterns: true, hasBanner: true, bannerColor: 'crimson', purpose: 'Thresholds entry onto Laringa’s cliffside viaducts.' },

  // Laringa's Trail
  { id: 'st_lt_wallrun_n', name: 'Northern Ravine Cliff Wall', kind: 'viaduct_wall', location: "Shadow Forest – Laringa's Trail", x: 552.5, y: 28.0, z: 25.0, width: 17.5, depth: 2.4, height: 12.0, rotY: 0, hasLanterns: true, purpose: 'Real geometry wall behind horizontal wall-run anchor sf_wall_lt_1.' },
  { id: 'st_lt_waterfall', name: 'Gorge Waterfall Cliff', kind: 'waterfall_cliff', location: "Shadow Forest – Laringa's Trail", x: 598, y: 4.0, z: 10.0, width: 28.0, depth: 10.0, height: 48.0, rotY: 0, skipAutoCollider: true, purpose: 'Visual ravine waterfall depth vista echoing Ref #1 and master board #2.' },
  { id: 'st_lt_chimney_n', name: 'Chimney Wall North', kind: 'ruin_wall', location: "Shadow Forest – Laringa's Trail", x: 577, y: 30.0, z: 26.8, width: 10.5, depth: 1.8, height: 10.5, rotY: 0, hasLanterns: false, purpose: 'North face of opposing wall-jump chimney shaft.' },
  { id: 'st_lt_chimney_s', name: 'Chimney Wall South', kind: 'ruin_wall', location: "Shadow Forest – Laringa's Trail", x: 577, y: 30.0, z: 34.4, width: 10.5, depth: 1.8, height: 10.5, rotY: 0, hasLanterns: false, purpose: 'South face of opposing wall-jump chimney shaft.' },
  { id: 'st_lt_pier_1', name: 'Mid-Gorge Viaduct Pier', kind: 'bridge_pier', location: "Shadow Forest – Laringa's Trail", x: 565, y: 3.0, z: 30, width: 9.0, depth: 7.0, height: 27.0, rotY: 0, skipAutoCollider: true, purpose: 'Anchors landing pier down into deep gorge floor.' },
  { id: 'st_lt_pier_2', name: 'High Cliff Buttress Pier', kind: 'bridge_pier', location: "Shadow Forest – Laringa's Trail", x: 604, y: 3.0, z: 30, width: 10.0, depth: 7.0, height: 38.0, rotY: 0, skipAutoCollider: true, purpose: 'Supports high viaduct overlook above the waterfall.' },
  { id: 'st_lt_pier_3', name: 'East Gorge Landing Pier', kind: 'bridge_pier', location: "Shadow Forest – Laringa's Trail", x: 631, y: 3.0, z: 30, width: 7.5, depth: 6.2, height: 37.5, rotY: 0, skipAutoCollider: true, purpose: 'Grounds beam landing terrace before swing crossing.' },
  { id: 'st_lt_exit_arch', name: 'Whispering Woods Entry Arch', kind: 'stone_arch', location: "Shadow Forest – Laringa's Trail", x: 682, y: 33.2, z: 30, width: 3.6, depth: 11.4, height: 11.8, rotY: 0, skipAutoCollider: true, hasLanterns: true, hasBanner: true, bannerColor: 'crimson', purpose: 'Frames transition down into Whispering Woods.' },

  // Whispering Woods
  { id: 'st_ww_arch_1', name: 'Mossbound Forest Arch I', kind: 'stone_arch', location: 'Shadow Forest – Whispering Woods', x: 706, y: 32.2, z: 28, width: 3.2, depth: 10.8, height: 11.0, rotY: 0.25, skipAutoCollider: true, hasLanterns: true, purpose: 'Ref #25 atmospheric forest arch framing misty depth.' },
  { id: 'st_ww_arch_2', name: 'Colonnade Ruin Arch II', kind: 'stone_arch', location: 'Shadow Forest – Whispering Woods', x: 752, y: 31.2, z: 15, width: 3.4, depth: 11.0, height: 11.5, rotY: 0.15, skipAutoCollider: true, hasLanterns: true, hasBanner: true, bannerColor: 'tattered', purpose: 'Reveals Whispering Clearing combat arena.' },
  { id: 'st_ww_shrine', name: 'Moss Shrine Niche', kind: 'shrine_alcove', location: 'Shadow Forest – Whispering Woods', x: 739, y: 31.6, z: 46.2, width: 7.6, depth: 4.5, height: 6.6, rotY: Math.PI, hasLanterns: true, purpose: 'Optional detour shrine reconnecting to main path.' },
  { id: 'st_ww_chute_wall_n', name: 'Rolling Log Wall North', kind: 'ruin_wall', location: 'Shadow Forest – Whispering Woods', x: 838, y: 32.0, z: 22.0, width: 38.0, depth: 1.6, height: 6.8, rotY: 0, skipAutoCollider: true, purpose: 'Guides rolling log chute; gap open at x=832..842 for north safe alcove.' },
  { id: 'st_ww_chute_wall_s', name: 'Rolling Log Wall South', kind: 'ruin_wall', location: 'Shadow Forest – Whispering Woods', x: 838, y: 32.0, z: 30.0, width: 38.0, depth: 1.6, height: 6.8, rotY: 0, skipAutoCollider: true, purpose: 'Guides rolling log chute; gap open at x=832..842 for south safe alcove.' },
  { id: 'st_ww_rim_arch', name: 'Ravine Rim Watch Arch', kind: 'stone_arch', location: 'Shadow Forest – Whispering Woods', x: 874, y: 34.0, z: 26, width: 3.8, depth: 12.0, height: 13.0, rotY: 0, skipAutoCollider: true, hasLanterns: true, hasBanner: true, bannerColor: 'crimson', purpose: 'Dramatically frames the Fallen Tree Bridge reveal across the abyss.' },

  // Fallen Tree Bridge — Destination Gothic Arch on East Cliff!
  { id: 'st_ft_east_arch', name: "Hunter's Ruins Threshold Arch", kind: 'stone_arch', location: 'Shadow Forest – Fallen Tree Bridge', x: 1022, y: 45.0, z: 26, width: 4.6, depth: 14.0, height: 16.5, rotY: 0, skipAutoCollider: true, hasLanterns: true, hasBanner: true, bannerColor: 'crimson', purpose: 'Iconic destination silhouette visible from the west end of the Fallen Tree Bridge.' },

  // Hunter's Ruins
  { id: 'st_hr_gatehouse', name: "Hunter's Twin Gatehouse", kind: 'gatehouse_twin', location: "Shadow Forest – Hunter's Ruins", x: 1054, y: 45.0, z: 24, width: 8.5, depth: 18.0, height: 21.0, rotY: 0, skipAutoCollider: true, hasLanterns: true, hasBanner: true, bannerColor: 'crimson', purpose: 'Monumental mossy gothic fortress entrance.' },
  { id: 'st_hr_cloister_n', name: 'Cloister Ruin Wing North', kind: 'cloister_wing', location: "Shadow Forest – Hunter's Ruins", x: 1087, y: 45.0, z: 8.4, width: 38.0, depth: 3.0, height: 15.0, rotY: 0, hasLanterns: true, purpose: 'Encloses north flank of the combat courtyard.' },
  { id: 'st_hr_cloister_s', name: 'Cloister Ruin Wing South', kind: 'cloister_wing', location: "Shadow Forest – Hunter's Ruins", x: 1087, y: 45.0, z: 39.6, width: 38.0, depth: 3.0, height: 15.0, rotY: 0, hasLanterns: true, purpose: 'Encloses south flank of the combat courtyard.' },
  { id: 'st_hr_collapsed_tower', name: 'Western Courtyard Tower', kind: 'collapsed_tower', location: "Shadow Forest – Hunter's Ruins", x: 1098, y: 45.0, z: 9.2, width: 9.5, depth: 9.5, height: 24.0, rotY: 0, skipAutoCollider: true, hasBanner: true, bannerColor: 'tattered', purpose: 'Vertical gothic silhouette echoing master board Architecture & Scale.' },
  { id: 'st_hr_gauntlet_shell', name: 'Trap Gauntlet Corridor Shell', kind: 'crypt_corridor', location: "Shadow Forest – Hunter's Ruins", x: 1130, y: 45.0, z: 24, width: 48.0, depth: 6.8, height: 10.2, rotY: 0, skipAutoCollider: true, hasLanterns: true, purpose: 'Enclosed stone trap corridor echoing Refs #10, #13, #16/#23.' },
  { id: 'st_hr_bell_tower', name: 'Great Hunter Bell Tower', kind: 'gothic_tower', location: "Shadow Forest – Hunter's Ruins", x: 1169, y: 45.0, z: 24, width: 16.0, depth: 16.0, height: 26.0, rotY: 0, skipAutoCollider: true, hasLanterns: true, hasBanner: true, bannerColor: 'crimson', purpose: 'Signature multi-tier vertical tower crowning Hunter’s Ruins at ~64–71m.' },
  { id: 'st_hr_future_shell', name: 'Sanctum Chamber (Future Puzzle Space)', kind: 'puzzle_chamber_shell', location: "Shadow Forest – Hunter's Ruins", x: 1171, y: 46.0, z: 7.0, width: 18.0, depth: 18.0, height: 13.0, rotY: 0, skipAutoCollider: true, hasLanterns: true, purpose: 'Reserved hollow architectural space for post-Region-I puzzles (NO puzzles implemented).' },
  { id: 'st_hr_sf5_seal', name: 'SF-5 Frontier Iron Gate', kind: 'iron_gate_frame', location: "Shadow Forest – Hunter's Ruins", x: 1212, y: 46.0, z: 24, width: 3.0, depth: 12.0, height: 13.5, rotY: 0, skipAutoCollider: true, hasLanterns: true, hasBanner: true, bannerColor: 'crimson', purpose: 'Permanently sealed boundary gate leading to SF-5 (Locations 6–10).' },
];

/** Deliberate progression gates (no street bypass, sealed SF-5 exit boundary). */
export const SHADOW_FOREST_GATES: ShadowForestGateDef[] = [
  {
    id: 'gate_sf_wt_wall_bypass',
    label: 'Overgrown Boundary Masonry',
    location: 'Shadow Forest – Western Treeline',
    minX: 413.2, maxX: 415.8, minY: 25.0, maxY: 27.6, minZ: 26.8, maxZ: 33.2,
    bypassMethod: 'Jump/vault or climb up onto Ruined Terrace Step (y=28.4m).',
  },
  {
    id: 'gate_sf_lt_north_clip',
    label: 'Ravine Cliff Barrier N',
    location: "Shadow Forest – Laringa's Trail",
    minX: 544.0, maxX: 562.0, minY: 28.0, maxY: 42.0, minZ: 23.6, maxZ: 25.6,
    bypassMethod: 'Follow the horizontal wall-run across the cliff face.',
  },
  {
    id: 'gate_sf_hr_sf5_seal',
    label: 'Sealed Gate to Deep Shadow Forest (SF-5)',
    location: "Shadow Forest – Hunter's Ruins",
    minX: 1210.8, maxX: 1213.6, minY: 45.0, maxY: 59.5, minZ: 18.0, maxZ: 30.0,
    isPermanentSeal: true,
    bypassMethod: 'Permanently sealed SF-4 boundary (opens in future SF-5 milestone).',
  },
];

/** Hanging crimson & tattered banners (decorative ones strictly traversalEnabled: false!). */
export const SHADOW_FOREST_BANNERS: ShadowForestBannerDef[] = [
  // Decorative atmospheric banners (NOT grabbable!)
  { id: 'sf_ban_dec_wt1', x: 366, y: 31.8, z: 25.8, width: 1.5, height: 5.2, rotY: Math.PI / 2, color: 'crimson', traversalEnabled: false },
  { id: 'sf_ban_dec_wt2', x: 366, y: 31.8, z: 34.2, width: 1.5, height: 5.0, rotY: Math.PI / 2, color: 'crimson', traversalEnabled: false },
  { id: 'sf_ban_dec_lt1', x: 514, y: 36.2, z: 25.4, width: 1.6, height: 5.4, rotY: Math.PI / 2, color: 'crimson', traversalEnabled: false },
  { id: 'sf_ban_dec_ww1', x: 752, y: 38.6, z: 10.6, width: 1.5, height: 5.0, rotY: Math.PI / 2, color: 'tattered', traversalEnabled: false },
  { id: 'sf_ban_dec_ft1', x: 1022, y: 55.2, z: 20.6, width: 1.7, height: 6.2, rotY: Math.PI / 2, color: 'crimson', traversalEnabled: false },
  { id: 'sf_ban_dec_hr1', x: 1051, y: 57.5, z: 18.5, width: 1.8, height: 6.8, rotY: Math.PI / 2, color: 'crimson', traversalEnabled: false },
  { id: 'sf_ban_dec_hr2', x: 1051, y: 57.5, z: 29.5, width: 1.8, height: 6.8, rotY: Math.PI / 2, color: 'crimson', traversalEnabled: false },
  { id: 'sf_ban_dec_hr3', x: 1210, y: 55.0, z: 19.6, width: 1.6, height: 5.8, rotY: Math.PI / 2, color: 'crimson', traversalEnabled: false },
  // Traversal-ENABLED banners paired directly with SF-1 ParkourAnchors!
  { id: 'sf_ban_trav_lt', x: 642, y: 44.5, z: 27.6, width: 1.6, height: 6.5, rotY: 0, color: 'crimson', traversalEnabled: true, anchorId: 'sf_banner_lt_ravine' },
  { id: 'sf_ban_trav_ww', x: 760, y: 39.2, z: 18.2, width: 1.6, height: 6.2, rotY: Math.PI / 2, color: 'crimson', traversalEnabled: true, anchorId: 'sf_banner_ww_clearing' },
  { id: 'sf_ban_trav_hr', x: 1173, y: 59.5, z: 26.8, width: 1.7, height: 7.5, rotY: Math.PI / 2, color: 'crimson', traversalEnabled: true, anchorId: 'sf_banner_hr_bell' },
];

/** Warm lanterns, sconces & braziers contrasting against cool blue-slate forest moonlight. */
export const SHADOW_FOREST_LANTERNS: ShadowForestLanternDef[] = [
  { id: 'sf_lan_1', x: 364, y: 27.6, z: 26.8, kind: 'brazier', colorHex: 0xff8e3c },
  { id: 'sf_lan_2', x: 364, y: 27.6, z: 33.2, kind: 'brazier', colorHex: 0xff8e3c },
  { id: 'sf_lan_3', x: 445, y: 29.2, z: 27.0, kind: 'wall_sconce', colorHex: 0xff9d4a },
  { id: 'sf_lan_4', x: 445, y: 28.8, z: 49.5, kind: 'rune_pillar', colorHex: 0xffa852 },
  { id: 'sf_lan_5', x: 513, y: 30.8, z: 26.6, kind: 'brazier', colorHex: 0xff8e3c },
  { id: 'sf_lan_6', x: 565, y: 31.6, z: 27.2, kind: 'wall_sconce', colorHex: 0xff9640 },
  { id: 'sf_lan_7', x: 604, y: 42.8, z: 27.4, kind: 'brazier', colorHex: 0xff8e3c },
  { id: 'sf_lan_8', x: 681, y: 35.6, z: 27.0, kind: 'wall_sconce', colorHex: 0xff9d4a },
  { id: 'sf_lan_9', x: 705, y: 34.4, z: 25.0, kind: 'wall_sconce', colorHex: 0xff9640 },
  { id: 'sf_lan_10', x: 739, y: 33.2, z: 43.8, kind: 'rune_pillar', colorHex: 0xffb25e },
  { id: 'sf_lan_11', x: 774, y: 32.8, z: 4.5, kind: 'brazier', colorHex: 0xff8e3c },
  { id: 'sf_lan_12', x: 873, y: 36.2, z: 22.8, kind: 'brazier', colorHex: 0xff8c38 },
  { id: 'sf_lan_13', x: 1020, y: 47.4, z: 22.0, kind: 'brazier', colorHex: 0xff8e3c },
  { id: 'sf_lan_14', x: 1020, y: 47.4, z: 30.0, kind: 'brazier', colorHex: 0xff8e3c },
  { id: 'sf_lan_15', x: 1052, y: 47.6, z: 19.6, kind: 'brazier', colorHex: 0xff9244 },
  { id: 'sf_lan_16', x: 1087, y: 47.4, z: 14.5, kind: 'brazier', colorHex: 0xff8c38 },
  { id: 'sf_lan_17', x: 1118, y: 48.2, z: 21.8, kind: 'wall_sconce', colorHex: 0xff9640 },
  { id: 'sf_lan_18', x: 1138, y: 48.2, z: 26.2, kind: 'wall_sconce', colorHex: 0xff9640 },
  { id: 'sf_lan_19', x: 1169, y: 47.8, z: 28.5, kind: 'hanging_chain', colorHex: 0xffa652 },
  { id: 'sf_lan_20', x: 1171, y: 48.0, z: 6.5, kind: 'rune_pillar', colorHex: 0x5ab8ff },
  { id: 'sf_lan_21', x: 1209, y: 48.4, z: 20.8, kind: 'brazier', colorHex: 0xff8e3c },
  { id: 'sf_lan_22', x: 1209, y: 48.4, z: 27.2, kind: 'brazier', colorHex: 0xff8e3c },
];

/** Deterministic forest tree placement lining both flanks of the narrow linear corridor (NEVER random open forest!). */
export const SHADOW_FOREST_TREES: ShadowForestTreeDef[] = (() => {
  const list: ShadowForestTreeDef[] = [];
  const pushFlank = (x: number, side: -1 | 1, offset: number, scale: number, variant: ShadowForestTreeDef['variant']) => {
    const spineZ = getShadowForestSpineZ(x);
    const z = spineZ + side * offset;
    const terrainY = sampleShadowForestHeight(x, z);
    // Ground trees strictly on the real terrain surface; skip only deep abyss floor spots
    if (terrainY < 6.0) return;
    const y = terrainY - 1.4;
    const rotY = ((x * 0.73 + z * 1.19) % (Math.PI * 2));
    const lean = Math.sin(x * 0.21 + side) * 0.14;
    list.push({ x, y, z, scale, rotY, lean, variant });
  };

  // Western Treeline dense corridor framing
  for (let x = 354; x <= 516; x += 12) {
    pushFlank(x, -1, 7.6 + ((x * 3) % 5), 1.05 + ((x % 7) * 0.08), x % 24 === 0 ? 'ancient_pine' : 'twisted');
    pushFlank(x + 4, 1, 7.8 + ((x * 5) % 5), 1.0 + ((x % 5) * 0.09), x % 18 === 0 ? 'dead_snag' : 'twisted');
    pushFlank(x + 2, -1, 16.5 + (x % 6), 1.25 + ((x % 4) * 0.1), 'ancient_pine');
    pushFlank(x + 6, 1, 17.5 + (x % 5), 1.2 + ((x % 3) * 0.12), 'ancient_pine');
  }
  // Laringa's Trail cliff-rim silhouettes
  for (let x = 524; x <= 676; x += 22) {
    pushFlank(x, -1, 14.5 + (x % 7), 1.15, 'dead_snag');
    pushFlank(x + 9, 1, 16.0 + (x % 6), 1.2, 'ancient_pine');
  }
  // Whispering Woods thick twisted canopy
  for (let x = 688; x <= 872; x += 11) {
    const clearMargin = x >= 756 && x <= 792 ? 15.5 : 8.2;
    pushFlank(x, -1, clearMargin + (x % 4), 1.15 + ((x % 6) * 0.08), 'twisted');
    pushFlank(x + 3, 1, clearMargin + ((x * 2) % 5), 1.12 + ((x % 5) * 0.09), x % 22 === 0 ? 'root_cluster' : 'twisted');
    pushFlank(x + 5, -1, clearMargin + 9.5 + (x % 6), 1.35, 'ancient_pine');
    pushFlank(x + 7, 1, clearMargin + 10.5 + (x % 5), 1.32, 'ancient_pine');
  }
  // Fallen Tree Bridge chasm cliff rim trees
  for (let x = 876; x <= 1034; x += 18) {
    if (x > 902 && x < 1002) {
      pushFlank(x, -1, 20.5 + (x % 5), 1.3, 'ancient_pine');
      pushFlank(x, 1, 21.5 + (x % 4), 1.25, 'dead_snag');
    } else {
      pushFlank(x, -1, 10.5, 1.15, 'twisted');
      pushFlank(x, 1, 10.8, 1.12, 'twisted');
    }
  }
  // Hunter's Ruins brooding silhouettes beyond cloister walls
  for (let x = 1040; x <= 1212; x += 20) {
    pushFlank(x, -1, 24.0 + (x % 4), 1.3, 'dead_snag');
    pushFlank(x, 1, 22.0 + (x % 5), 1.32, 'ancient_pine');
  }
  return list;
})();

/** Exact named sublocation label lookup matching Aurelion PDF naming verbatim. */
export function getShadowForestZoneName(x: number, _y: number, _z: number): ShadowForestLocationName | null {
  if (x < 348) return null;
  if (x < 516) return 'Shadow Forest – Western Treeline';
  if (x < 686) return "Shadow Forest – Laringa's Trail";
  if (x < 876) return 'Shadow Forest – Whispering Woods';
  if (x < 1036) return 'Shadow Forest – Fallen Tree Bridge';
  return "Shadow Forest – Hunter's Ruins";
}

/** Sample walkable ground/deck height inside Shadow Forest (strictly NO invisible ravine safety floor!). */
export function sampleShadowForestWalkableY(x: number, currentY: number, z: number): number {
  let best = sampleShadowForestHeight(x, z);

  for (let i = 0; i < SHADOW_FOREST_PLATFORMS.length; i++) {
    const p = SHADOW_FOREST_PLATFORMS[i];
    if (x < p.minX || x > p.maxX || z < p.minZ || z > p.maxZ) continue;
    let h = p.height;
    if (p.rampAxis && p.rampStart !== undefined && p.rampEnd !== undefined) {
      const coord = p.rampAxis === 'x' ? x : z;
      const t = clamp01((coord - p.rampStart) / (p.rampEnd - p.rampStart || 1));
      h = (p.startHeight ?? h) + ((p.endHeight ?? h) - (p.startHeight ?? h)) * t;
    }
    if (h <= currentY + SHADOW_FOREST_STEP_UP + 0.2 && h > best) {
      best = h;
    }
  }
  return best;
}

/** Combined walkable ground query across Coast + Village + Shadow Forest (SF-4). */
export function sampleAllAurelionWalkableY(x: number, currentY: number, z: number): number {
  if (x < 312) {
    return samplePrevWalkableY(x, currentY, z);
  }
  if (x <= 356) {
    // Seamless frontier bridge overlap between Village Eastern Exit & Western Treeline
    let best = samplePrevWalkableY(x, currentY, z);
    const sfY = sampleShadowForestWalkableY(x, currentY, z);
    if (sfY > best) best = sfY;
    return best;
  }
  return sampleShadowForestWalkableY(x, currentY, z);
}

/** Combined raw terrain height (no bridges/decks) across all built districts. */
export function sampleAllAurelionTerrainHeight(x: number, z: number): number {
  if (x < 332) return samplePrevTerrainHeight(x, z);
  return sampleShadowForestHeight(x, z);
}

/** Exact solid BoxColliders for Shadow Forest architecture + progression gates. */
export const SHADOW_FOREST_BOX_COLLIDERS: BoxCollider[] = [
  // Progression & bypass gates
  ...SHADOW_FOREST_GATES.map((g) => ({
    id: g.id,
    minX: g.minX, maxX: g.maxX,
    minY: g.minY, maxY: g.maxY,
    minZ: g.minZ, maxZ: g.maxZ,
    blocksCamera: true,
  })),
  // Solid structures (arches, hollow halls, towers handled with open pier colliders below)
  ...SHADOW_FOREST_STRUCTURES.filter((s) => !s.skipAutoCollider).map((s) => {
    const hw = s.width * 0.5;
    const hd = s.depth * 0.5;
    return {
      id: `sf_col_${s.id}`,
      minX: s.x - hw, maxX: s.x + hw,
      minY: s.y, maxY: s.y + s.height,
      minZ: s.z - hd, maxZ: s.z + hd,
      blocksCamera: true,
    };
  }),
  // Flanking piers for every stone archway (center opening cleanly walkable!)
  ...[
    { id: 'wt_e', x: 366, y: 25.0, z: 30, halfOpenZ: 3.1, pierD: 2.5, h: 11.5 },
    { id: 'wt_m', x: 446, y: 27.4, z: 30, halfOpenZ: 3.0, pierD: 2.4, h: 10.8 },
    { id: 'wt_x', x: 514, y: 28.8, z: 30, halfOpenZ: 3.2, pierD: 2.6, h: 12.2 },
    { id: 'lt_x', x: 682, y: 33.2, z: 30, halfOpenZ: 3.1, pierD: 2.5, h: 11.8 },
    { id: 'ww_1', x: 706, y: 32.2, z: 28, halfOpenZ: 3.2, pierD: 2.4, h: 11.0 },
    { id: 'ww_2', x: 752, y: 31.2, z: 15, halfOpenZ: 3.4, pierD: 2.4, h: 11.5 },
    { id: 'ww_r', x: 874, y: 34.0, z: 26, halfOpenZ: 3.2, pierD: 2.6, h: 13.0 },
    { id: 'ft_e', x: 1022, y: 45.0, z: 26, halfOpenZ: 3.8, pierD: 3.0, h: 16.5 },
    { id: 'hr_g', x: 1054, y: 45.0, z: 24, halfOpenZ: 3.6, pierD: 4.5, h: 21.0 },
  ].flatMap((a) => [
    {
      id: `sf_pier_${a.id}_n`,
      minX: a.x - 1.8, maxX: a.x + 1.8,
      minY: a.y, maxY: a.y + a.h,
      minZ: a.z - a.halfOpenZ - a.pierD, maxZ: a.z - a.halfOpenZ,
      blocksCamera: true,
    },
    {
      id: `sf_pier_${a.id}_s`,
      minX: a.x - 1.8, maxX: a.x + 1.8,
      minY: a.y, maxY: a.y + a.h,
      minZ: a.z + a.halfOpenZ, maxZ: a.z + a.halfOpenZ + a.pierD,
      blocksCamera: true,
    },
  ]),
  // Rolling log chute walls with open safe alcove gaps at x=832..842
  { id: 'sf_col_chute_n1', minX: 818, maxX: 832, minY: 32.0, maxY: 38.8, minZ: 21.6, maxZ: 23.0, blocksCamera: true },
  { id: 'sf_col_chute_n2', minX: 842, maxX: 858, minY: 32.0, maxY: 38.8, minZ: 21.6, maxZ: 23.0, blocksCamera: true },
  { id: 'sf_col_chute_s1', minX: 818, maxX: 832, minY: 32.0, maxY: 38.8, minZ: 29.0, maxZ: 30.4, blocksCamera: true },
  { id: 'sf_col_chute_s2', minX: 842, maxX: 858, minY: 32.0, maxY: 38.8, minZ: 29.0, maxZ: 30.4, blocksCamera: true },
  // Hunter's Ruins Trap Gauntlet outer walls (open doorways + recessed safe alcoves!)
  { id: 'sf_col_gauntlet_n1', minX: 1106, maxX: 1136, minY: 45.0, maxY: 55.2, minZ: 20.2, maxZ: 21.4, blocksCamera: true },
  { id: 'sf_col_gauntlet_n2', minX: 1141, maxX: 1154, minY: 45.0, maxY: 55.2, minZ: 20.2, maxZ: 21.4, blocksCamera: true },
  { id: 'sf_col_gauntlet_s1', minX: 1106, maxX: 1118, minY: 45.0, maxY: 55.2, minZ: 26.6, maxZ: 27.8, blocksCamera: true },
  { id: 'sf_col_gauntlet_s2', minX: 1123, maxX: 1154, minY: 45.0, maxY: 55.2, minZ: 26.6, maxZ: 27.8, blocksCamera: true },
  // Future Puzzle Chamber shell walls (doorway open south to Bell Tower floor!)
  { id: 'sf_col_fut_w', minX: 1161.0, maxX: 1162.2, minY: 46.0, maxY: 59.0, minZ: -2.0, maxZ: 16.0, blocksCamera: true },
  { id: 'sf_col_fut_e', minX: 1179.8, maxX: 1181.0, minY: 46.0, maxY: 59.0, minZ: -2.0, maxZ: 16.0, blocksCamera: true },
  { id: 'sf_col_fut_n', minX: 1161.0, maxX: 1181.0, minY: 46.0, maxY: 59.0, minZ: -3.2, maxZ: -2.0, blocksCamera: true },
];

export const SHADOW_FOREST_CYLINDER_COLLIDERS: CylinderCollider[] = [
  // Ruined gothic courtyard pillars
  { id: 'sf_cyl_hr_1', x: 1078, z: 16.5, radius: 0.9, minY: 45.0, maxY: 56.0, blocksCamera: true },
  { id: 'sf_cyl_hr_2', x: 1094, z: 16.5, radius: 0.9, minY: 45.0, maxY: 56.0, blocksCamera: true },
  { id: 'sf_cyl_hr_3', x: 1078, z: 31.5, radius: 0.9, minY: 45.0, maxY: 56.0, blocksCamera: true },
  { id: 'sf_cyl_hr_4', x: 1094, z: 31.5, radius: 0.9, minY: 45.0, maxY: 56.0, blocksCamera: true },
  // Bell-tower shaft carved columns
  { id: 'sf_cyl_bt_1', x: 1165, z: 24.0, radius: 0.85, minY: 45.0, maxY: 60.0, blocksCamera: true },
  { id: 'sf_cyl_bt_2', x: 1175, z: 24.0, radius: 0.85, minY: 45.0, maxY: 60.0, blocksCamera: true },
  // Whispering Clearing ruined monolith columns
  { id: 'sf_cyl_ww_1', x: 768, z: 5.5, radius: 0.95, minY: 31.0, maxY: 41.0, blocksCamera: true },
  { id: 'sf_cyl_ww_2', x: 781, z: 6.5, radius: 0.95, minY: 31.0, maxY: 39.5, blocksCamera: true },
];

/** Curated Waypoints & Checkpoints across all 5 SF-4 Shadow Forest locations. */
export const SHADOW_FOREST_WAYPOINTS: ShadowForestWaypoint[] = [
  {
    id: 'sf_western_treeline',
    name: 'Shadow Forest – Western Treeline',
    x: 358, y: 25.0, z: 30, yaw: Math.PI / 2,
    zone: 'Shadow Forest – Western Treeline',
    description: 'Ancient stone entry archways swallowing the road east of Abandoned Village.',
    isCheckpoint: true,
  },
  {
    id: 'sf_treeline_gate',
    name: 'Shadow Forest – Outer Arch',
    x: 454, y: 26.9, z: 30, yaw: Math.PI / 2,
    zone: 'Shadow Forest – Western Treeline',
    description: 'Overgrown masonry gate past the hidden Wayfarer Shrine alcove.',
    isCheckpoint: true,
  },
  {
    id: 'sf_laringas_trail',
    name: "Shadow Forest – Laringa's Trail",
    x: 526, y: 29.0, z: 30, yaw: Math.PI / 2,
    zone: "Shadow Forest – Laringa's Trail",
    description: 'Dangerous cliffside viaducts above the waterfall gorge linking wall-runs, chimney jumps and beams.',
    isCheckpoint: true,
  },
  {
    id: 'sf_whispering_woods',
    name: 'Shadow Forest – Whispering Woods',
    x: 696, y: 32.6, z: 28, yaw: Math.PI / 2,
    zone: 'Shadow Forest – Whispering Woods',
    description: 'Twisted misty woods laced with mossy arches, roots, and vine-draped shrines.',
    isCheckpoint: true,
  },
  {
    id: 'sf_woods_clearing',
    name: 'Shadow Forest – Whispering Clearing',
    x: 774, y: 31.0, z: 12, yaw: Math.PI / 2,
    zone: 'Shadow Forest – Whispering Woods',
    description: 'Controlled 3-hero combat clearing framed by shattered ancient columns.',
    isCheckpoint: true,
  },
  {
    id: 'sf_fallen_tree',
    name: 'Shadow Forest – Fallen Tree Bridge',
    x: 886, y: 34.0, z: 26, yaw: Math.PI / 2,
    zone: 'Shadow Forest – Fallen Tree Bridge',
    description: 'Colossal fallen ancient tree spanning a lethal -4m misty ravine.',
    isCheckpoint: true,
  },
  {
    id: 'sf_hunters_ruins',
    name: "Shadow Forest – Hunter's Ruins",
    x: 1044, y: 45.0, z: 24, yaw: Math.PI / 2,
    zone: "Shadow Forest – Hunter's Ruins",
    description: 'Gothic mossy fortress gatehouse guarding the cloister courtyard and bell tower.',
    isCheckpoint: true,
  },
  {
    id: 'sf_ruins_gauntlet',
    name: 'Shadow Forest – Trap Gauntlet',
    x: 1102, y: 45.0, z: 24, yaw: Math.PI / 2,
    zone: "Shadow Forest – Hunter's Ruins",
    description: 'Narrow stone corridor armed with blades, pendulums, floor spikes, crusher and timed gate.',
    isCheckpoint: true,
    isInterior: true,
  },
  {
    id: 'sf_ruins_exit',
    name: 'Shadow Forest – Ruins Frontier Gate',
    x: 1198, y: 46.0, z: 24, yaw: Math.PI / 2,
    zone: "Shadow Forest – Hunter's Ruins",
    description: 'Sealed wrought-iron gate facing the deeper Shadow Forest (SF-5 boundary).',
    isCheckpoint: true,
  },
];
