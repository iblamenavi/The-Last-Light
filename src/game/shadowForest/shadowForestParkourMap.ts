import { COASTAL_CHECKPOINTS, COASTAL_PARKOUR_ANCHORS } from '../coastal/coastalParkourMap';
import type { CheckpointDef, ParkourAnchor } from '../parkourTypes';
import { buildParkourSpatialIndex, type SpatialGrid2D } from '../spatialProbes';
import { VILLAGE_CHECKPOINTS, VILLAGE_PARKOUR_ANCHORS } from '../village/villageParkourMap';
import { SHADOW_FOREST_WAYPOINTS } from './shadowForestLayout';
import type { ShadowForestRouteDef } from './shadowForestTypes';

/**
 * Aurelion District 2: Shadow Forest (SF-4, Locations 1–5)
 * Authored Connected Parkour Anchor Network (SF-1 Mechanics)
 *
 * Every anchor maps directly onto real physical 3D geometry built in
 * shadowForestWorld.ts and aligned with shadowForestLayout.ts.
 *
 * Decorative banners stay strictly non-grabbable (`traversalEnabled: false`
 * in SHADOW_FOREST_BANNERS). Only the 3 authored traversal banners appear here.
 */

export const SHADOW_FOREST_CHECKPOINTS: CheckpointDef[] = SHADOW_FOREST_WAYPOINTS.filter(
  (wp) => wp.isCheckpoint
).map((wp) => ({
  id: `cp_${wp.id}`,
  name: wp.name,
  zone: wp.zone,
  x: wp.x,
  y: wp.y,
  z: wp.z,
  yaw: wp.yaw,
  activationRadius: 7.5,
}));

export const ALL_AURELION_CHECKPOINTS: CheckpointDef[] = [
  ...COASTAL_CHECKPOINTS,
  ...VILLAGE_CHECKPOINTS,
  ...SHADOW_FOREST_CHECKPOINTS,
];

export const SHADOW_FOREST_PARKOUR_ANCHORS: ParkourAnchor[] = [
  // =========================================================================
  // 1. WESTERN TREELINE — Intro vault, fallen-log ledge, root climb, wall step
  // =========================================================================
  {
    id: 'sf_vault_wt_log_1',
    kind: 'vaultable', zone: 'Shadow Forest – Western Treeline', label: 'Mossy Fallen Timber',
    surface: 'wood', x1: 378.0, y1: 26.2, z1: 28.4, x2: 378.0, y2: 26.2, z2: 31.6,
    normalX: -1, normalY: 0, normalZ: 0, radiusOrWidth: 0.9, height: 1.15, bidirectional: true,
  },
  {
    id: 'sf_vault_wt_crate_1',
    kind: 'vaultable', zone: 'Shadow Forest – Western Treeline', label: 'Rotting Watch Crate',
    surface: 'wood', x1: 398.5, y1: 27.0, z1: 28.5, x2: 398.5, y2: 27.0, z2: 31.2,
    normalX: -1, normalY: 0, normalZ: 0, radiusOrWidth: 0.95, height: 1.15, bidirectional: true,
  },
  {
    id: 'sf_ledge_wt_wall_step',
    kind: 'ledge', zone: 'Shadow Forest – Western Treeline', label: 'Overgrown Terrace Ledge',
    surface: 'stone', x1: 416.0, y1: 28.4, z1: 27.8, x2: 416.0, y2: 28.4, z2: 32.2,
    normalX: -1, normalY: 0, normalZ: 0, radiusOrWidth: 0.8, height: 1.6, bidirectional: true,
  },
  {
    id: 'sf_wall_wt_north',
    kind: 'wall_run', zone: 'Shadow Forest – Western Treeline', label: 'Mossy Boundary Wall-Run',
    surface: 'stone', x1: 408.0, y1: 26.2, z1: 25.6, x2: 420.0, y2: 26.2, z2: 25.6,
    normalX: 0, normalY: 0, normalZ: 1, radiusOrWidth: 0.6, height: 7.5, minSpeed: 3.6,
  },
  {
    id: 'sf_handhold_wt_shrine',
    kind: 'handhold', zone: 'Shadow Forest – Western Treeline', label: 'Shrine Alcove Root Holds',
    surface: 'rock', x1: 448.0, y1: 27.8, z1: 49.0, x2: 452.0, y2: 29.4, z2: 49.0,
    normalX: 0, normalY: 0, normalZ: -1, radiusOrWidth: 0.55, height: 2.2, climbOrientation: 'omni',
  },
  {
    id: 'sf_pillar_wt_step_1',
    kind: 'pillar', zone: 'Shadow Forest – Western Treeline', label: 'Broken Arch Plinth',
    surface: 'stone', x1: 474.0, y1: 27.0, z1: 29.8, x2: 474.0, y2: 27.0, z2: 29.8,
    normalX: -1, normalY: 0, normalZ: 0, radiusOrWidth: 0.78, height: 2.2,
  },

  // =========================================================================
  // 2. LARINGA'S TRAIL — Connected wall-run -> chimney -> handholds -> corner wrap -> beam -> pole -> rope -> banner
  // =========================================================================
  {
    id: 'sf_wall_lt_1',
    kind: 'wall_run', zone: "Shadow Forest – Laringa's Trail", label: 'Northern Gorge Wall-Run',
    surface: 'stone', x1: 544.5, y1: 29.0, z1: 26.25, x2: 560.5, y2: 29.0, z2: 26.25,
    normalX: 0, normalY: 0, normalZ: 1, radiusOrWidth: 0.65, height: 10.0, minSpeed: 3.6,
    linkedAnchorIds: ['sf_ledge_lt_pier'],
  },
  {
    id: 'sf_ledge_lt_pier',
    kind: 'ledge', zone: "Shadow Forest – Laringa's Trail", label: 'Viaduct Pier Grab Edge',
    surface: 'stone', x1: 559.0, y1: 30.0, z1: 27.0, x2: 559.0, y2: 30.0, z2: 33.0,
    normalX: -1, normalY: 0, normalZ: 0, radiusOrWidth: 0.8, height: 1.8, bidirectional: true,
  },
  {
    id: 'sf_chimney_lt_gorge',
    kind: 'chimney', zone: "Shadow Forest – Laringa's Trail", label: 'Split Ravine Chimney Shaft',
    surface: 'rock', x1: 572.5, y1: 30.0, z1: 27.8, x2: 581.5, y2: 36.2, z2: 27.8,
    normalX: 0, normalY: 0, normalZ: 1,
    opposingNormalX: 0, opposingNormalY: 0, opposingNormalZ: -1,
    shaftWidth: 5.6, radiusOrWidth: 1.2, height: 6.4,
  },
  {
    id: 'sf_handhold_lt_cliff',
    kind: 'handhold', zone: "Shadow Forest – Laringa's Trail", label: 'Waterfall Cliff Handholds',
    surface: 'rock', x1: 588.5, y1: 36.8, z1: 27.2, x2: 597.5, y2: 40.8, z2: 27.2,
    normalX: 0, normalY: 0, normalZ: 1, radiusOrWidth: 0.55, height: 4.4, climbOrientation: 'omni',
  },
  {
    id: 'sf_crack_lt_buttress',
    kind: 'crack', zone: "Shadow Forest – Laringa's Trail", label: 'Mossy Buttress Vertical Crack',
    surface: 'rock', x1: 598.2, y1: 36.5, z1: 29.0, x2: 598.2, y2: 41.2, z2: 29.0,
    normalX: -1, normalY: 0, normalZ: 0, radiusOrWidth: 0.45, height: 4.7, climbOrientation: 'vertical',
  },
  {
    id: 'sf_ledge_lt_corner',
    kind: 'ledge', zone: "Shadow Forest – Laringa's Trail", label: 'High Terrace Corner Ledge',
    surface: 'stone', x1: 598.0, y1: 41.0, z1: 26.8, x2: 610.0, y2: 41.0, z2: 26.8,
    normalX: 0, normalY: 0, normalZ: -1, radiusOrWidth: 0.8, height: 1.6, bidirectional: true,
    linkedAnchorIds: ['sf_beam_lt_gorge'],
  },
  {
    id: 'sf_beam_lt_gorge',
    kind: 'beam', zone: "Shadow Forest – Laringa's Trail", label: 'Waterfall Gorge Balance Beam',
    surface: 'wood', x1: 610.5, y1: 41.0, z1: 30.0, x2: 627.5, y2: 41.0, z2: 30.0,
    normalX: 0, normalY: 1, normalZ: 0, radiusOrWidth: 0.55, height: 0.45, bidirectional: true,
  },
  {
    id: 'sf_pole_lt_gap',
    kind: 'pole', zone: "Shadow Forest – Laringa's Trail", label: 'Gorge Iron Crossbar',
    surface: 'iron', x1: 636.8, y1: 42.8, z1: 28.0, x2: 636.8, y2: 42.8, z2: 32.0,
    normalX: 1, normalY: 0, normalZ: 0, radiusOrWidth: 0.24, height: 0.24, bidirectional: true,
  },
  {
    id: 'sf_rope_lt_gap',
    kind: 'rope', zone: "Shadow Forest – Laringa's Trail", label: 'East Gorge Hanging Vine Rope',
    surface: 'rope', x1: 643.5, y1: 47.0, z1: 30.0, x2: 643.5, y2: 39.2, z2: 30.0,
    normalX: 1, normalY: 0, normalZ: 0, radiusOrWidth: 0.35, height: 7.8,
  },
  {
    id: 'sf_banner_lt_ravine',
    kind: 'banner', zone: "Shadow Forest – Laringa's Trail", label: 'Crimson Ravine Traversal Banner',
    surface: 'cloth', x1: 642.0, y1: 44.5, z1: 27.6, x2: 642.0, y2: 38.0, z2: 27.6,
    normalX: 0, normalY: 0, normalZ: 1, radiusOrWidth: 0.85, height: 6.5, traversalEnabled: true,
  },
  {
    id: 'sf_pillar_lt_1',
    kind: 'pillar', zone: "Shadow Forest – Laringa's Trail", label: 'Gorge Stepping Pillar I',
    surface: 'stone', x1: 656.0, y1: 36.2, z1: 29.0, x2: 656.0, y2: 36.2, z2: 29.0,
    normalX: -1, normalY: 0, normalZ: 0, radiusOrWidth: 0.72, height: 3.4,
  },
  {
    id: 'sf_pillar_lt_2',
    kind: 'pillar', zone: "Shadow Forest – Laringa's Trail", label: 'Gorge Stepping Pillar II',
    surface: 'stone', x1: 662.5, y1: 35.0, z1: 31.0, x2: 662.5, y2: 35.0, z2: 31.0,
    normalX: -1, normalY: 0, normalZ: 0, radiusOrWidth: 0.72, height: 3.2,
  },

  // =========================================================================
  // 3. WHISPERING WOODS — Vine swings, natural climbs, window pass, banner climb, vault
  // =========================================================================
  {
    id: 'sf_rope_ww_arch',
    kind: 'rope', zone: 'Shadow Forest – Whispering Woods', label: 'Canopy Vine Swing',
    surface: 'rope', x1: 720.0, y1: 41.2, z1: 24.5, x2: 720.0, y2: 33.4, z2: 24.5,
    normalX: 1, normalY: 0, normalZ: 0, radiusOrWidth: 0.35, height: 7.8,
  },
  {
    id: 'sf_cliff_ww_detour',
    kind: 'cliff_climb', zone: 'Shadow Forest – Whispering Woods', label: 'Shrine Cliff Root Climb',
    surface: 'rock', x1: 744.0, y1: 31.8, z1: 38.0, x2: 748.0, y2: 35.4, z2: 38.0,
    normalX: 0, normalY: 0, normalZ: -1, radiusOrWidth: 0.6, height: 3.6,
  },
  {
    id: 'sf_banner_ww_clearing',
    kind: 'banner', zone: 'Shadow Forest – Whispering Woods', label: 'Clearing Ruin Banner',
    surface: 'cloth', x1: 760.0, y1: 39.2, z1: 18.2, x2: 760.0, y2: 33.0, z2: 18.2,
    normalX: -1, normalY: 0, normalZ: 0, radiusOrWidth: 0.85, height: 6.2, traversalEnabled: true,
  },
  {
    id: 'sf_vault_ww_ruin',
    kind: 'vaultable', zone: 'Shadow Forest – Whispering Woods', label: 'Mossy Fallen Arch Stone',
    surface: 'stone', x1: 794.0, y1: 32.3, z1: 20.5, x2: 794.0, y2: 32.3, z2: 24.0,
    normalX: -1, normalY: 0, normalZ: 0, radiusOrWidth: 0.95, height: 1.15, bidirectional: true,
  },
  {
    id: 'sf_wall_ww_chute_n',
    kind: 'wall_run', zone: 'Shadow Forest – Whispering Woods', label: 'Log Chute Wall-Run',
    surface: 'stone', x1: 820.0, y1: 32.6, z1: 23.05, x2: 831.5, y2: 33.1, z2: 23.05,
    normalX: 0, normalY: 0, normalZ: 1, radiusOrWidth: 0.55, height: 5.5, minSpeed: 3.5,
  },
  {
    id: 'sf_window_ww_rim',
    kind: 'window', zone: 'Shadow Forest – Whispering Woods', label: 'Watch Arch Side Opening',
    surface: 'stone', x1: 874.0, y1: 35.6, z1: 22.8, x2: 874.0, y2: 35.6, z2: 25.0,
    normalX: -1, normalY: 0, normalZ: 0, radiusOrWidth: 1.2, height: 2.2, bidirectional: true,
  },

  // =========================================================================
  // 4. FALLEN TREE BRIDGE — Giant root climb, bark balance beam, broken branch vault, dead-branch rope
  // =========================================================================
  {
    id: 'sf_handhold_ft_root_w',
    kind: 'handhold', zone: 'Shadow Forest – Fallen Tree Bridge', label: 'West Root-Ball Handholds',
    surface: 'wood', x1: 897.5, y1: 34.4, z1: 24.0, x2: 904.5, y2: 35.6, z2: 24.0,
    normalX: 0, normalY: 0, normalZ: 1, radiusOrWidth: 0.65, height: 2.4, climbOrientation: 'horizontal',
  },
  {
    id: 'sf_beam_ft_spine',
    kind: 'beam', zone: 'Shadow Forest – Fallen Tree Bridge', label: 'Fallen Trunk Narrow Bark Spine',
    surface: 'wood', x1: 934.0, y1: 37.8, z1: 26.0, x2: 963.0, y2: 40.5, z2: 26.0,
    normalX: 0, normalY: 1, normalZ: 0, radiusOrWidth: 0.65, height: 0.65, bidirectional: true,
  },
  {
    id: 'sf_vault_ft_branch',
    kind: 'vaultable', zone: 'Shadow Forest – Fallen Tree Bridge', label: 'Snapped Ancient Branch',
    surface: 'wood', x1: 968.5, y1: 41.7, z1: 24.5, x2: 968.5, y2: 41.7, z2: 27.5,
    normalX: -1, normalY: 0, normalZ: 0, radiusOrWidth: 0.9, height: 1.1, bidirectional: true,
  },
  {
    id: 'sf_rope_ft_canopy',
    kind: 'rope', zone: 'Shadow Forest – Fallen Tree Bridge', label: 'Hanging Dead-Branch Rope',
    surface: 'rope', x1: 984.0, y1: 49.0, z1: 26.0, x2: 984.0, y2: 42.6, z2: 26.0,
    normalX: 1, normalY: 0, normalZ: 0, radiusOrWidth: 0.35, height: 6.4,
  },
  {
    id: 'sf_tool_ft_east_bark',
    kind: 'tool_surface', zone: 'Shadow Forest – Fallen Tree Bridge', label: 'East Cliff Lichen Wall (Pick Surface)',
    surface: 'rock', x1: 1007.0, y1: 42.0, z1: 28.5, x2: 1011.0, y2: 45.4, z2: 28.5,
    normalX: 0, normalY: 0, normalZ: -1, radiusOrWidth: 0.6, height: 3.4,
    requiresTool: true, requiredToolId: 'climbing_pick',
  },

  // =========================================================================
  // 5. HUNTER'S RUINS — Cloister catwalks, gauntlet beam, bell-tower vertical shaft, iron chain & banner
  // =========================================================================
  {
    id: 'sf_wall_hr_courtyard',
    kind: 'wall_run', zone: "Shadow Forest – Hunter's Ruins", label: 'North Cloister Wall-Run',
    surface: 'stone', x1: 1076.0, y1: 46.0, z1: 10.2, x2: 1094.0, y2: 46.0, z2: 10.2,
    normalX: 0, normalY: 0, normalZ: 1, radiusOrWidth: 0.65, height: 9.0, minSpeed: 3.6,
  },
  {
    id: 'sf_beam_hr_cloister',
    kind: 'beam', zone: "Shadow Forest – Hunter's Ruins", label: 'Cloister Courtyard Overhead Beam',
    surface: 'wood', x1: 1078.0, y1: 51.0, z1: 14.0, x2: 1078.0, y2: 51.0, z2: 31.5,
    normalX: 0, normalY: 1, normalZ: 0, radiusOrWidth: 0.45, height: 0.45, bidirectional: true,
  },
  {
    id: 'sf_chain_hr_bell_1',
    kind: 'chain', zone: "Shadow Forest – Hunter's Ruins", label: 'Bell-Tower Hanging Iron Chain',
    surface: 'chain', x1: 1170.0, y1: 60.5, z1: 24.0, x2: 1170.0, y2: 46.8, z2: 24.0,
    normalX: 1, normalY: 0, normalZ: 0, radiusOrWidth: 0.25, height: 13.7, chainSegments: 14,
  },
  {
    id: 'sf_pole_hr_bell',
    kind: 'pole', zone: "Shadow Forest – Hunter's Ruins", label: 'Bell-Tower Crossbar Pole',
    surface: 'iron', x1: 1166.5, y1: 54.0, z1: 21.8, x2: 1173.5, y2: 54.0, z2: 21.8,
    normalX: 0, normalY: 0, normalZ: 1, radiusOrWidth: 0.24, height: 0.24, bidirectional: true,
  },
  {
    id: 'sf_pillar_hr_bt1',
    kind: 'pillar', zone: "Shadow Forest – Hunter's Ruins", label: 'Bell-Tower Column West',
    surface: 'stone', x1: 1165.0, y1: 45.0, z1: 24.0, x2: 1165.0, y2: 45.0, z2: 24.0,
    normalX: -1, normalY: 0, normalZ: 0, radiusOrWidth: 0.85, height: 15.0,
  },
  {
    id: 'sf_pillar_hr_bt2',
    kind: 'pillar', zone: "Shadow Forest – Hunter's Ruins", label: 'Bell-Tower Column East',
    surface: 'stone', x1: 1175.0, y1: 45.0, z1: 24.0, x2: 1175.0, y2: 45.0, z2: 24.0,
    normalX: 1, normalY: 0, normalZ: 0, radiusOrWidth: 0.85, height: 15.0,
  },
  {
    id: 'sf_banner_hr_bell',
    kind: 'banner', zone: "Shadow Forest – Hunter's Ruins", label: 'Hunter Tower Climb Banner',
    surface: 'cloth', x1: 1173.0, y1: 59.5, z1: 26.8, x2: 1173.0, y2: 52.0, z2: 26.8,
    normalX: -1, normalY: 0, normalZ: 0, radiusOrWidth: 0.85, height: 7.5, traversalEnabled: true,
  },
  {
    id: 'sf_crack_hr_tower',
    kind: 'crack', zone: "Shadow Forest – Hunter's Ruins", label: 'Bell-Tower North Masonry Crack',
    surface: 'stone', x1: 1169.0, y1: 52.0, z1: 17.6, x2: 1169.0, y2: 60.0, z2: 17.6,
    normalX: 0, normalY: 0, normalZ: 1, radiusOrWidth: 0.45, height: 8.0, climbOrientation: 'vertical',
  },
];

export const SHADOW_FOREST_ROUTES: ShadowForestRouteDef[] = [
  {
    id: 'sf_route_1_treeline',
    name: 'Western Treeline Entry',
    location: 'Shadow Forest – Western Treeline',
    difficulty: 'intro',
    startX: 358, startY: 25.0, startZ: 30,
    endX: 516, endY: 29.0, endZ: 30,
    mechanics: ['vault', 'ledge_grab', 'wall_run', 'handhold_climb', 'pillar_jump'],
    anchorIds: ['sf_vault_wt_log_1', 'sf_vault_wt_crate_1', 'sf_wall_wt_north', 'sf_ledge_wt_wall_step', 'sf_pillar_wt_step_1'],
    restSpots: [{ x: 358, y: 25.0, z: 30, label: 'Entry Gate' }, { x: 454, y: 26.9, z: 30, label: 'Outer Arch' }],
    checkpointId: 'cp_sf_western_treeline',
    description: 'Tight mossy forest corridor introducing vaulting, wall steps, and the optional Wayfarer Shrine alcove.',
  },
  {
    id: 'sf_route_2_laringa',
    name: "Laringa's Gorge Gauntlet",
    location: "Shadow Forest – Laringa's Trail",
    difficulty: 'advanced',
    startX: 516, startY: 29.0, startZ: 30,
    endX: 686, endY: 33.0, endZ: 30,
    mechanics: ['wall_run', 'ledge_grab', 'chimney_climb', 'handhold_climb', 'corner_wrap', 'beam_balance', 'pole_swing', 'rope_swing', 'banner_hang', 'pillar_jump'],
    anchorIds: ['sf_wall_lt_1', 'sf_ledge_lt_pier', 'sf_chimney_lt_gorge', 'sf_handhold_lt_cliff', 'sf_crack_lt_buttress', 'sf_ledge_lt_corner', 'sf_beam_lt_gorge', 'sf_pole_lt_gap', 'sf_rope_lt_gap', 'sf_banner_lt_ravine', 'sf_pillar_lt_1', 'sf_pillar_lt_2'],
    restSpots: [{ x: 526, y: 29.0, z: 30, label: 'West Viaduct Terrace' }, { x: 565, y: 30.0, z: 30, label: 'Viaduct Pier Landing' }, { x: 604, y: 41.0, z: 30, label: 'High Buttress Terrace' }],
    checkpointId: 'cp_sf_laringas_trail',
    description: 'Continuous elevated parkour chain above the waterfall ravine connecting wall-runs, chimney ascent, beam balance, and swings.',
  },
  {
    id: 'sf_route_3_woods',
    name: 'Whispering Arches & Chute',
    location: 'Shadow Forest – Whispering Woods',
    difficulty: 'challenging',
    startX: 686, startY: 33.0, startZ: 28,
    endX: 876, endY: 34.0, endZ: 26,
    mechanics: ['rope_swing', 'cliff_climb', 'banner_hang', 'vault', 'wall_run', 'window_traverse'],
    anchorIds: ['sf_rope_ww_arch', 'sf_cliff_ww_detour', 'sf_banner_ww_clearing', 'sf_vault_ww_ruin', 'sf_wall_ww_chute_n', 'sf_window_ww_rim'],
    restSpots: [{ x: 774, y: 31.0, z: 12, label: 'Whispering Clearing' }, { x: 837, y: 33.2, z: 21, label: 'Chute Safe Alcove N' }],
    checkpointId: 'cp_sf_whispering_woods',
    description: 'Mist-drenched forest arches, controlled 24×22m combat clearing, optional Moss Shrine, and rolling-log descent chute.',
  },
  {
    id: 'sf_route_4_tree',
    name: 'Colossal Fallen Tree Crossing',
    location: 'Shadow Forest – Fallen Tree Bridge',
    difficulty: 'challenging',
    startX: 876, startY: 34.0, startZ: 26,
    endX: 1036, endY: 45.0, endZ: 26,
    mechanics: ['handhold_climb', 'beam_balance', 'vault', 'rope_swing', 'tool_climb'],
    anchorIds: ['sf_handhold_ft_root_w', 'sf_beam_ft_spine', 'sf_vault_ft_branch', 'sf_rope_ft_canopy', 'sf_tool_ft_east_bark'],
    restSpots: [{ x: 886, y: 34.0, z: 26, label: 'West Root Terrace' }, { x: 969, y: 40.6, z: 26, label: 'Broken Branch Knot' }, { x: 1018, y: 45.0, z: 26, label: 'East Cliff Terrace' }],
    checkpointId: 'cp_sf_fallen_tree',
    description: '120m fallen ancient trunk spanning a -4m abyssal chasm with narrow bark spine, broken branch vaults, and swinging rope.',
  },
  {
    id: 'sf_route_5_ruins',
    name: "Hunter's Ruins Ascent & Gauntlet",
    location: "Shadow Forest – Hunter's Ruins",
    difficulty: 'advanced',
    startX: 1036, startY: 45.0, startZ: 24,
    endX: 1210, endY: 46.0, endZ: 24,
    mechanics: ['wall_run', 'beam_balance', 'chain_swing', 'pole_swing', 'pillar_jump', 'banner_hang', 'handhold_climb'],
    anchorIds: ['sf_wall_hr_courtyard', 'sf_beam_hr_cloister', 'sf_chain_hr_bell_1', 'sf_pole_hr_bell', 'sf_pillar_hr_bt1', 'sf_pillar_hr_bt2', 'sf_banner_hr_bell', 'sf_crack_hr_tower'],
    restSpots: [{ x: 1086, y: 45.0, z: 24, label: 'Cloister Courtyard' }, { x: 1120, y: 45.0, z: 28.4, label: 'Gauntlet Waiting Alcove A' }, { x: 1138, y: 45.0, z: 19.6, label: 'Gauntlet Waiting Alcove B' }, { x: 1170, y: 60.0, z: 24, label: 'Bell-Tower Crown' }],
    checkpointId: 'cp_sf_hunters_ruins',
    description: 'Gothic ruins combat courtyard, narrow 5-trap mechanical gauntlet hall, and vertical iron-chain bell tower.',
  },
];

export const ALL_AURELION_PARKOUR_ANCHORS: ParkourAnchor[] = [
  ...COASTAL_PARKOUR_ANCHORS,
  ...VILLAGE_PARKOUR_ANCHORS,
  ...SHADOW_FOREST_PARKOUR_ANCHORS,
];

export function createAllAurelionParkourSpatialIndex(cellSize = 14): SpatialGrid2D<ParkourAnchor> {
  return buildParkourSpatialIndex(ALL_AURELION_PARKOUR_ANCHORS, cellSize);
}
