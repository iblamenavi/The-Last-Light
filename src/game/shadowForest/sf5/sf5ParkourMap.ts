import { COASTAL_CHECKPOINTS, COASTAL_PARKOUR_ANCHORS } from '../../coastal/coastalParkourMap';
import type { CheckpointDef, ParkourAnchor } from '../../parkourTypes';
import { buildParkourSpatialIndex, type SpatialGrid2D } from '../../spatialProbes';
import { VILLAGE_CHECKPOINTS, VILLAGE_PARKOUR_ANCHORS } from '../../village/villageParkourMap';
import {
  sampleShadowForestHeight,
  sampleShadowForestWalkableY,
} from '../shadowForestLayout';
import {
  SHADOW_FOREST_CHECKPOINTS,
  SHADOW_FOREST_PARKOUR_ANCHORS,
} from '../shadowForestParkourMap';
import { SF5_BOUNDS, SF5_WAYPOINTS, sampleSF5Height, sampleSF5WalkableY } from './sf5Layout';
import type { SF5RouteDef } from './sf5Types';

export const SF5_COMBINED_BOUNDS = {
  minX: -74,
  maxX: SF5_BOUNDS.maxX,
  minZ: -106,
  maxZ: 88,
} as const;

export function sampleAllWithSF5TerrainHeight(x: number, z: number): number {
  if (x >= 1212) return sampleSF5Height(x, z);
  return sampleShadowForestHeight(x, z);
}

export function sampleAllWithSF5WalkableY(x: number, currentY: number, z: number): number {
  let base = sampleShadowForestWalkableY(x, currentY, z);
  if (x >= 1196) {
    const sf5Y = sampleSF5WalkableY(x, currentY, z);
    if (x >= 1216) return sf5Y;
    if (sf5Y > base) base = sf5Y;
  }
  return base;
}

export const SF5_CHECKPOINTS: CheckpointDef[] = SF5_WAYPOINTS.filter(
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

export const ALL_AURELION_WITH_SF5_CHECKPOINTS: CheckpointDef[] = [
  ...COASTAL_CHECKPOINTS,
  ...VILLAGE_CHECKPOINTS,
  ...SHADOW_FOREST_CHECKPOINTS,
  ...SF5_CHECKPOINTS,
];

export const SF5_PARKOUR_ANCHORS: ParkourAnchor[] = [
  // 6. HUNTER'S RUINS (DEEP INTERIOR)
  { id: 'sf5_vault_hr_breach', kind: 'vaultable', zone: "Shadow Forest – Hunter's Ruins (Deep Interior)", label: 'Root-Shattered Debris', surface: 'wood', x1: 1230.0, y1: 44.3, z1: 32.8, x2: 1230.0, y2: 44.3, z2: 36.2, normalX: -1, normalY: 0, normalZ: 0, radiusOrWidth: 0.9, height: 1.15, bidirectional: true },
  { id: 'sf5_wall_hr_alley', kind: 'wall_run', zone: "Shadow Forest – Hunter's Ruins (Deep Interior)", label: 'North Alley Moss Wall-Run', surface: 'stone', x1: 1250.0, y1: 40.6, z1: 13.7, x2: 1264.0, y2: 39.5, z2: 13.7, normalX: 0, normalY: 0, normalZ: 1, radiusOrWidth: 0.6, height: 7.2, minSpeed: 3.5 },
  { id: 'sf5_vault_hr_parapet', kind: 'vaultable', zone: "Shadow Forest – Hunter's Ruins (Deep Interior)", label: 'Breached Alley Parapet', surface: 'stone', x1: 1274.5, y1: 45.2, z1: 20.6, x2: 1274.5, y2: 45.2, z2: 23.2, normalX: -1, normalY: 0, normalZ: 0, radiusOrWidth: 0.85, height: 1.1, bidirectional: true },
  { id: 'sf5_ledge_hr_courtyard', kind: 'ledge', zone: "Shadow Forest – Hunter's Ruins (Deep Interior)", label: 'Courtyard Gallery Ledge', surface: 'stone', x1: 1280.0, y1: 40.0, z1: 10.0, x2: 1290.0, y2: 40.0, z2: 10.0, normalX: 0, normalY: 0, normalZ: 1, radiusOrWidth: 0.8, height: 1.8, bidirectional: true },
  { id: 'sf5_banner_hr_courtyard', kind: 'banner', zone: "Shadow Forest – Hunter's Ruins (Deep Interior)", label: 'Courtyard Crimson Climb Banner', surface: 'cloth', x1: 1296.0, y1: 46.5, z1: 16.5, x2: 1296.0, y2: 40.0, z2: 16.5, normalX: -1, normalY: 0, normalZ: 0, radiusOrWidth: 0.85, height: 6.5, traversalEnabled: true },
  { id: 'sf5_window_hr_south', kind: 'window', zone: "Shadow Forest – Hunter's Ruins (Deep Interior)", label: 'Hollow Trunk Archway Opening', surface: 'stone', x1: 1309.0, y1: 40.2, z1: 24.4, x2: 1309.0, y2: 40.2, z2: 26.8, normalX: 0, normalY: 0, normalZ: -1, radiusOrWidth: 1.25, height: 2.3, bidirectional: true },
  { id: 'sf5_beam_hr_bridge', kind: 'beam', zone: "Shadow Forest – Hunter's Ruins (Deep Interior)", label: 'East Bastion Root Beam', surface: 'wood', x1: 1375.0, y1: 45.0, z1: 38.0, x2: 1375.0, y2: 44.2, z2: 21.5, normalX: 0, normalY: 1, normalZ: 0, radiusOrWidth: 0.65, height: 0.45, bidirectional: true },
  { id: 'sf5_pillar_hr_arch', kind: 'pillar', zone: "Shadow Forest – Hunter's Ruins (Deep Interior)", label: 'Shrine Threshold Pillar', surface: 'stone', x1: 1388.0, y1: 44.0, z1: 21.9, x2: 1388.0, y2: 44.0, z2: 21.9, normalX: -1, normalY: 0, normalZ: 0, radiusOrWidth: 0.78, height: 3.4 },
  // 7. FORGOTTEN SHRINE
  { id: 'sf5_beam_fs_nave', kind: 'beam', zone: 'Shadow Forest – Forgotten Shrine', label: 'Shrine Overhead Stone Beam', surface: 'stone', x1: 1445.0, y1: 45.0, z1: 9.7, x2: 1483.0, y2: 45.0, z2: 9.7, normalX: 0, normalY: 1, normalZ: 0, radiusOrWidth: 0.6, height: 0.55, bidirectional: true },
  { id: 'sf5_banner_fs_nave', kind: 'banner', zone: 'Shadow Forest – Forgotten Shrine', label: 'Tattered Nave Traversal Banner', surface: 'cloth', x1: 1468.0, y1: 49.5, z1: 2.0, x2: 1468.0, y2: 42.5, z2: 2.0, normalX: 0, normalY: 0, normalZ: 1, radiusOrWidth: 0.85, height: 7.0, traversalEnabled: true },
  { id: 'sf5_pillar_fs_nw', kind: 'pillar', zone: 'Shadow Forest – Forgotten Shrine', label: 'Carved Nave Column NW', surface: 'stone', x1: 1450.0, y1: 36.0, z1: -4.5, x2: 1450.0, y2: 36.0, z2: -4.5, normalX: -1, normalY: 0, normalZ: 0, radiusOrWidth: 1.4, height: 14.0 },
  { id: 'sf5_pillar_fs_ne', kind: 'pillar', zone: 'Shadow Forest – Forgotten Shrine', label: 'Carved Nave Column NE', surface: 'stone', x1: 1472.0, y1: 36.0, z1: -4.5, x2: 1472.0, y2: 36.0, z2: -4.5, normalX: 1, normalY: 0, normalZ: 0, radiusOrWidth: 1.4, height: 14.0 },
  { id: 'sf5_chimney_fs_ascent', kind: 'chimney', zone: 'Shadow Forest – Forgotten Shrine', label: 'Shrine 16m Chimney Shaft', surface: 'rock', x1: 1528.5, y1: 38.0, z1: 10.0, x2: 1538.5, y2: 54.0, z2: 10.0, normalX: 0, normalY: 0, normalZ: 1, opposingNormalX: 0, opposingNormalY: 0, opposingNormalZ: -1, shaftWidth: 5.2, radiusOrWidth: 1.15, height: 16.0 },
  { id: 'sf5_crack_fs_chimney', kind: 'crack', zone: 'Shadow Forest – Forgotten Shrine', label: 'Chimney Wall Vertical Crack', surface: 'rock', x1: 1533.8, y1: 39.2, z1: 4.5, x2: 1533.8, y2: 53.0, z2: 4.5, normalX: 0, normalY: 0, normalZ: 1, radiusOrWidth: 0.45, height: 13.8, climbOrientation: 'vertical' },
  { id: 'sf5_handhold_fs_shaft', kind: 'handhold', zone: 'Shadow Forest – Forgotten Shrine', label: 'Root-Strangled Shaft Handholds', surface: 'wood', x1: 1526.0, y1: 39.5, z1: 15.2, x2: 1536.0, y2: 49.0, z2: 15.2, normalX: 0, normalY: 0, normalZ: -1, radiusOrWidth: 0.6, height: 9.5, climbOrientation: 'omni' },
  { id: 'sf5_chain_fs_overlook', kind: 'chain', zone: 'Shadow Forest – Forgotten Shrine', label: 'Hanging Skylight Iron Chain', surface: 'chain', x1: 1534.0, y1: 56.5, z1: 8.5, x2: 1534.0, y2: 40.5, z2: 8.5, normalX: 1, normalY: 0, normalZ: 0, radiusOrWidth: 0.28, height: 16.0, chainSegments: 16 },
  { id: 'sf5_tool_fs_cliff', kind: 'tool_surface', zone: 'Shadow Forest – Forgotten Shrine', label: 'Wet Limestone Pick Face', surface: 'rock', x1: 1529.0, y1: 40.0, z1: 4.3, x2: 1533.0, y2: 46.5, z2: 4.3, normalX: 0, normalY: 0, normalZ: 1, radiusOrWidth: 0.6, height: 6.5, requiresTool: true, requiredToolId: 'climbing_pick' },
  // 8. BLACKWATER CLEARING
  { id: 'sf5_cliff_bc_west', kind: 'cliff_climb', zone: 'Shadow Forest – Blackwater Clearing', label: 'Waterfall Gorge Root Cliff', surface: 'rock', x1: 1590.0, y1: 29.0, z1: 7.2, x2: 1602.0, y2: 36.5, z2: 7.2, normalX: 0, normalY: 0, normalZ: 1, radiusOrWidth: 0.65, height: 7.5 },
  { id: 'sf5_ledge_bc_step', kind: 'ledge', zone: 'Shadow Forest – Blackwater Clearing', label: 'Submerged Pillar Grab Edge', surface: 'stone', x1: 1621.0, y1: 27.6, z1: 25.4, x2: 1627.0, y2: 27.6, z2: 25.4, normalX: 0, normalY: 0, normalZ: -1, radiusOrWidth: 0.75, height: 1.5, bidirectional: true },
  { id: 'sf5_rope_bc_channel', kind: 'rope', zone: 'Shadow Forest – Blackwater Clearing', label: 'Ferry Channel Hanging Vine', surface: 'rope', x1: 1655.5, y1: 37.5, z1: 22.5, x2: 1655.5, y2: 29.0, z2: 22.5, normalX: 0, normalY: 0, normalZ: -1, radiusOrWidth: 0.35, height: 8.5 },
  { id: 'sf5_beam_bc_woven', kind: 'beam', zone: 'Shadow Forest – Blackwater Clearing', label: 'Woven Root Bridge Spine', surface: 'wood', x1: 1672.0, y1: 27.5, z1: 5.5, x2: 1711.0, y2: 32.0, z2: 4.4, normalX: 0, normalY: 1, normalZ: 0, radiusOrWidth: 0.7, height: 0.5, bidirectional: true },
  { id: 'sf5_vault_bc_root', kind: 'vaultable', zone: 'Shadow Forest – Blackwater Clearing', label: 'Arching Root Rib', surface: 'wood', x1: 1694.0, y1: 30.1, z1: 3.0, x2: 1694.0, y2: 30.1, z2: 7.2, normalX: -1, normalY: 0, normalZ: 0, radiusOrWidth: 0.9, height: 1.1, bidirectional: true },
  { id: 'sf5_tool_bc_cascade', kind: 'tool_surface', zone: 'Shadow Forest – Blackwater Clearing', label: 'Cascade Basalt Pick Wall', surface: 'rock', x1: 1724.0, y1: 34.5, z1: 1.0, x2: 1732.0, y2: 40.5, z2: 1.0, normalX: 0, normalY: 0, normalZ: 1, radiusOrWidth: 0.6, height: 6.0, requiresTool: true, requiredToolId: 'climbing_pick' },
  // 9. CANOPY WALK
  { id: 'sf5_pole_cw_1', kind: 'pole', zone: 'Shadow Forest – Canopy Walk', label: 'Abyssal Canopy Iron Pole', surface: 'iron', x1: 1826.5, y1: 59.6, z1: 42.0, x2: 1826.5, y2: 59.6, z2: 46.0, normalX: 1, normalY: 0, normalZ: 0, radiusOrWidth: 0.25, height: 0.25, bidirectional: true, linkedAnchorIds: ['sf5_rope_cw_1'] },
  { id: 'sf5_rope_cw_1', kind: 'rope', zone: 'Shadow Forest – Canopy Walk', label: 'Canopy Suspension Swing Rope', surface: 'rope', x1: 1831.5, y1: 66.8, z1: 44.0, x2: 1831.5, y2: 58.6, z2: 44.0, normalX: 1, normalY: 0, normalZ: 0, radiusOrWidth: 0.35, height: 8.2 },
  { id: 'sf5_beam_cw_branch', kind: 'beam', zone: 'Shadow Forest – Canopy Walk', label: 'Colossal 42m Branch Balance Spine', surface: 'wood', x1: 1855.0, y1: 58.0, z1: 38.5, x2: 1855.0, y2: 62.0, z2: 2.5, normalX: 0, normalY: 1, normalZ: 0, radiusOrWidth: 0.72, height: 0.6, bidirectional: true },
  { id: 'sf5_banner_cw_branch', kind: 'banner', zone: 'Shadow Forest – Canopy Walk', label: 'Abyssal Branch Crimson Banner', surface: 'cloth', x1: 1855.0, y1: 68.5, z1: 20.0, x2: 1855.0, y2: 62.0, z2: 20.0, normalX: 0, normalY: 0, normalZ: -1, radiusOrWidth: 0.85, height: 6.5, traversalEnabled: true },
  { id: 'sf5_wall_cw_east', kind: 'wall_run', zone: 'Shadow Forest – Canopy Walk', label: 'Elder Bark High Wall-Run', surface: 'wood', x1: 1878.0, y1: 62.2, z1: 1.7, x2: 1906.0, y2: 62.8, z2: 1.7, normalX: 0, normalY: 0, normalZ: 1, radiusOrWidth: 0.65, height: 8.2, minSpeed: 3.6 },
  { id: 'sf5_chain_cw_portal', kind: 'chain', zone: 'Shadow Forest – Canopy Walk', label: 'Heartwood Portal Anchor Chain', surface: 'chain', x1: 1928.0, y1: 72.0, z1: 18.0, x2: 1928.0, y2: 61.5, z2: 18.0, normalX: 1, normalY: 0, normalZ: 0, radiusOrWidth: 0.25, height: 10.5, chainSegments: 12 },
  // 10. HEARTWOOD CHAMBER
  { id: 'sf5_window_hw_portal', kind: 'window', zone: 'Shadow Forest – Heartwood Chamber', label: 'Heartwood Portal Opening', surface: 'wood', x1: 1954.0, y1: 59.8, z1: 22.8, x2: 1954.0, y2: 59.8, z2: 25.2, normalX: -1, normalY: 0, normalZ: 0, radiusOrWidth: 1.25, height: 2.4, bidirectional: true },
  { id: 'sf5_handhold_hw_core', kind: 'handhold', zone: 'Shadow Forest – Heartwood Chamber', label: 'Heartwood Core Sap Handholds', surface: 'wood', x1: 2012.0, y1: 54.5, z1: 30.6, x2: 2024.0, y2: 62.0, z2: 30.6, normalX: 0, normalY: 0, normalZ: 1, radiusOrWidth: 0.65, height: 7.5, climbOrientation: 'omni' },
  { id: 'sf5_pole_hw_east', kind: 'pole', zone: 'Shadow Forest – Heartwood Chamber', label: 'East Span Horizontal Crossbar', surface: 'iron', x1: 2042.0, y1: 63.2, z1: 22.5, x2: 2046.0, y2: 63.2, z2: 22.5, normalX: 0, normalY: 0, normalZ: -1, radiusOrWidth: 0.24, height: 0.24, bidirectional: true },
  { id: 'sf5_banner_hw_core', kind: 'banner', zone: 'Shadow Forest – Heartwood Chamber', label: 'Sanctuary Core Crimson Banner', surface: 'cloth', x1: 2024.0, y1: 72.5, z1: 16.0, x2: 2024.0, y2: 65.0, z2: 16.0, normalX: 0, normalY: 0, normalZ: -1, radiusOrWidth: 0.85, height: 7.5, traversalEnabled: true },
  { id: 'sf5_chain_hw_sanctuary', kind: 'chain', zone: 'Shadow Forest – Heartwood Chamber', label: 'Heartwood Crown Hanging Chain', surface: 'chain', x1: 2004.0, y1: 82.0, z1: 18.0, x2: 2004.0, y2: 68.0, z2: 18.0, normalX: 1, normalY: 0, normalZ: 0, radiusOrWidth: 0.26, height: 14.0, chainSegments: 14 },
  { id: 'sf5_crack_hw_rib', kind: 'crack', zone: 'Shadow Forest – Heartwood Chamber', label: 'Living Bark Vertical Fissure', surface: 'wood', x1: 2012.2, y1: 62.5, z1: 17.5, x2: 2012.2, y2: 75.5, z2: 17.5, normalX: -1, normalY: 0, normalZ: 0, radiusOrWidth: 0.45, height: 13.0, climbOrientation: 'vertical' },
  { id: 'sf5_ledge_hw_crown', kind: 'ledge', zone: 'Shadow Forest – Heartwood Chamber', label: 'Sanctuary Crown Rim Ledge', surface: 'stone', x1: 2006.0, y1: 76.0, z1: 21.0, x2: 2006.0, y2: 76.0, z2: 27.0, normalX: -1, normalY: 0, normalZ: 0, radiusOrWidth: 0.85, height: 1.8, bidirectional: true },
];

export const SF5_ROUTES: SF5RouteDef[] = [
  {
    id: 'sf5_route_6_hunters_deep', name: "Deep Hunter's Ruins & Axe Cloister",
    location: "Shadow Forest – Hunter's Ruins (Deep Interior)", difficulty: 'advanced',
    startX: 1222, startY: 44.9, startZ: 34.4, endX: 1400, endY: 44.0, endZ: 22.0,
    mechanics: ['vault', 'wall_run', 'ledge_grab', 'banner_hang', 'window_traverse', 'beam_balance', 'pillar_jump'],
    anchorIds: ['sf5_vault_hr_breach', 'sf5_wall_hr_alley', 'sf5_vault_hr_parapet', 'sf5_ledge_hr_courtyard', 'sf5_banner_hr_courtyard', 'sf5_window_hr_south', 'sf5_beam_hr_bridge', 'sf5_pillar_hr_arch'],
    hazardIds: ['hz_sf5_hr_spikes_1', 'hz_sf5_hr_hcutter_1', 'hz_sf5_hr_pendulum_1', 'hz_sf5_hr_pendulum_2', 'hz_sf5_hr_collapse_1', 'hz_sf5_hr_vcutter_1', 'hz_sf5_hr_gate_1'],
    restSpots: [{ x: 1222, y: 44.9, z: 34.4, label: 'Breach Landing' }, { x: 1304, y: 38.0, z: 18.0, label: 'Sunken Courtyard' }, { x: 1326, y: 39.6, z: 47.2, label: 'Gauntlet Root Alcove' }, { x: 1372, y: 45.0, z: 43.0, label: 'East Bastion Terrace' }],
    checkpointId: 'cp_sf5_hunters_ruins',
    description: 'Slip south through the Root-Shattered Breach into winding overgrown alleys, a sunken courtyard, and the dual-pendulum cloister.',
  },
  {
    id: 'sf5_route_7_shrine', name: 'Cathedral Root Tunnel & Forgotten Shrine',
    location: 'Shadow Forest – Forgotten Shrine', difficulty: 'advanced',
    startX: 1402, startY: 44.0, startZ: 22.0, endX: 1580, endY: 40.0, endZ: 9.2,
    mechanics: ['beam_balance', 'banner_hang', 'pillar_jump', 'chimney_climb', 'crack_climb', 'handhold_climb', 'chain_swing', 'tool_climb'],
    anchorIds: ['sf5_beam_fs_nave', 'sf5_banner_fs_nave', 'sf5_pillar_fs_nw', 'sf5_pillar_fs_ne', 'sf5_chimney_fs_ascent', 'sf5_crack_fs_chimney', 'sf5_handhold_fs_shaft', 'sf5_chain_fs_overlook', 'sf5_tool_fs_cliff'],
    hazardIds: ['hz_sf5_fs_crusher_1', 'hz_sf5_fs_spikes_1', 'hz_sf5_fs_pendulum_1'],
    restSpots: [{ x: 1412, y: 42.0, z: 19.2, label: 'Root Tunnel Entry' }, { x: 1504, y: 38.0, z: 4.0, label: 'Reserved Altar Dais' }, { x: 1538, y: 46.0, z: 24.0, label: 'Mid-Shaft Landing' }, { x: 1546, y: 54.0, z: 7.5, label: 'Skylight Overlook' }],
    checkpointId: 'cp_sf5_forgotten_shrine',
    description: 'Descend the rib-vaulted root tunnel into the sunken carved shrine, pause at the reserved altar, and scale the +16m chimney.',
  },
  {
    id: 'sf5_route_8_blackwater', name: 'Blackwater Basin & Boulder Ramp',
    location: 'Shadow Forest – Blackwater Clearing', difficulty: 'challenging',
    startX: 1582, startY: 40.0, startZ: 12.0, endX: 1760, endY: 48.0, endZ: 24.0,
    mechanics: ['cliff_climb', 'ledge_grab', 'rope_swing', 'beam_balance', 'vault', 'tool_climb'],
    anchorIds: ['sf5_cliff_bc_west', 'sf5_ledge_bc_step', 'sf5_rope_bc_channel', 'sf5_beam_bc_woven', 'sf5_vault_bc_root', 'sf5_tool_bc_cascade'],
    hazardIds: ['hz_sf5_bc_collapse_1', 'hz_sf5_bc_moving_1', 'hz_sf5_bc_hcutter_1', 'hz_sf5_bc_boulder_1'],
    restSpots: [{ x: 1616, y: 28.0, z: 19.0, label: 'West Submerged Pier' }, { x: 1636, y: 27.6, z: 34.5, label: 'Half-Sunk Shrine Isle' }, { x: 1662, y: 27.4, z: 13.0, label: 'Center Obelisk Isle' }, { x: 1729, y: 37.8, z: -1.0, label: 'Wet Cliff Alcove N' }, { x: 1729, y: 37.8, z: 10.8, label: 'Wet Cliff Alcove S' }],
    checkpointId: 'cp_sf5_blackwater',
    description: 'Cross the cliff-rimmed dark bowl via stepping islands, collapsing plank, ferry slab, bladed woven root bridge, and boulder ramp.',
  },
  {
    id: 'sf5_route_9_canopy', name: 'Elder Trunk Canopy Walk',
    location: 'Shadow Forest – Canopy Walk', difficulty: 'extreme',
    startX: 1762, startY: 48.0, startZ: 26.0, endX: 1940, endY: 60.0, endZ: 24.0,
    mechanics: ['pole_swing', 'rope_swing', 'beam_balance', 'banner_hang', 'wall_run', 'chain_swing'],
    anchorIds: ['sf5_pole_cw_1', 'sf5_rope_cw_1', 'sf5_beam_cw_branch', 'sf5_banner_cw_branch', 'sf5_wall_cw_east', 'sf5_chain_cw_portal'],
    hazardIds: ['hz_sf5_cw_vcutter_1', 'hz_sf5_cw_moving_1', 'hz_sf5_cw_pendulum_1', 'hz_sf5_cw_spikes_1'],
    restSpots: [{ x: 1770, y: 49.8, z: 27.0, label: 'Elder Trunk A Deck' }, { x: 1846, y: 58.0, z: 44.0, label: 'Elder Trunk B Outpost' }, { x: 1862, y: 62.0, z: 3.0, label: 'Watch-Perch Platform' }],
    checkpointId: 'cp_sf5_canopy_walk',
    description: 'Traverse 30m–40m above the misty abyss across treehouses, suspension bridge, pole/rope gap, 42m colossal branch, and bark wall-run.',
  },
  {
    id: 'sf5_route_10_heartwood', name: 'Heartwood Spiral & Sanctuary Crown',
    location: 'Shadow Forest – Heartwood Chamber', difficulty: 'extreme',
    startX: 1942, startY: 60.0, startZ: 24.0, endX: 2018, endY: 76.0, endZ: 32.0,
    mechanics: ['window_traverse', 'handhold_climb', 'pole_swing', 'banner_hang', 'chain_swing', 'crack_climb', 'ledge_grab'],
    anchorIds: ['sf5_window_hw_portal', 'sf5_handhold_hw_core', 'sf5_pole_hw_east', 'sf5_banner_hw_core', 'sf5_chain_hw_sanctuary', 'sf5_crack_hw_rib', 'sf5_ledge_hw_crown'],
    hazardIds: ['hz_sf5_hw_spikes_1', 'hz_sf5_hw_pendulum_1', 'hz_sf5_hw_pendulum_2', 'hz_sf5_hw_crusher_1'],
    restSpots: [{ x: 1952, y: 58.2, z: 24.0, label: 'Heartwood Portal' }, { x: 2032, y: 56.0, z: 41.0, label: 'Lower Ring SE' }, { x: 2020, y: 64.5, z: 6.5, label: 'North Gallery' }, { x: 2018, y: 76.0, z: 32.0, label: 'Reserved Sanctuary Crown' }],
    checkpointId: 'cp_sf5_heartwood_entry',
    description: 'Ascend inside the colossal hollow Heartwood tree, spiraling around the central glowing pillar past traps to the 76m sanctuary crown.',
  },
];

export const ALL_AURELION_WITH_SF5_PARKOUR_ANCHORS: ParkourAnchor[] = [
  ...COASTAL_PARKOUR_ANCHORS,
  ...VILLAGE_PARKOUR_ANCHORS,
  ...SHADOW_FOREST_PARKOUR_ANCHORS,
  ...SF5_PARKOUR_ANCHORS,
];

export function createAllAurelionWithSF5SpatialIndex(cellSize = 14): SpatialGrid2D<ParkourAnchor> {
  return buildParkourSpatialIndex(ALL_AURELION_WITH_SF5_PARKOUR_ANCHORS, cellSize);
}
