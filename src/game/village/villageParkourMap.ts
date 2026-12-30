import { COASTAL_CHECKPOINTS, COASTAL_PARKOUR_ANCHORS } from '../coastal/coastalParkourMap';
import type { CheckpointDef, ParkourAnchor } from '../parkourTypes';
import { buildParkourSpatialIndex, type SpatialGrid2D } from '../spatialProbes';
import { VILLAGE_WAYPOINTS } from './villageLayout';
import type { VillageParkourRouteDef } from './villageTypes';

/**
 * Aurelion Abandoned Village — Authored Prince of Persia-Style Parkour Anchor Network
 *
 * Every anchor maps directly onto real 3D geometry built in villageArchitecture.ts.
 * Includes:
 *   - Horizontal & vertical wall-runs (bastion walls, alley canyons, manor, watchtower)
 *   - Opposing wall-to-wall rebound alleys
 *   - Vertical poles, flagpoles & hanging crimson banners
 *   - Narrow rooftop wooden beams & catwalk bridges
 *   - Pendulum swing ropes between rooftops & watchtowers
 *   - Climbable ledges, balconies & cliff handholds (including hidden Survivor Shelter route)
 *   - Open window pass-through portals (Bridge House, Navi's Residence, Chapel Ruins)
 *   - Vaultable market stalls, rubble crates & low parapets
 *   - Subterranean vertical shaft climb from Underground Catacombs up to Chapel Ruins
 */

export const VILLAGE_CHECKPOINTS: CheckpointDef[] = VILLAGE_WAYPOINTS.map((wp) => ({
  id: `cp_${wp.id}`,
  name: wp.name,
  zone: wp.zone,
  x: wp.x,
  y: wp.y,
  z: wp.z,
  yaw: wp.yaw,
  activationRadius: 7.5,
}));

export const COMBINED_CHECKPOINTS: CheckpointDef[] = [
  ...COASTAL_CHECKPOINTS,
  ...VILLAGE_CHECKPOINTS,
];

/** Visual banner / flagpole anchor metadata rendered physically in villageArchitecture.ts */
export interface HangingBannerAnchor {
  id: string;
  anchorId: string;
  x: number;
  y: number;
  z: number;
  width: number;
  height: number;
  rotY: number;
  color: 'crimson' | 'azure' | 'tattered';
}

export const VILLAGE_HANGING_BANNERS: HangingBannerAnchor[] = [
  { id: 'ban_gate_n', anchorId: 'v_wall_gate_n', x: 158.6, y: 27.6, z: -13.5, width: 1.4, height: 4.8, rotY: Math.PI / 2, color: 'crimson' },
  { id: 'ban_gate_s', anchorId: 'v_wall_gate_s', x: 158.6, y: 27.4, z: 13.5, width: 1.4, height: 4.6, rotY: Math.PI / 2, color: 'crimson' },
  { id: 'ban_north_bridge', anchorId: 'v_pole_north_flag', x: 190.5, y: 31.8, z: -3.2, width: 1.3, height: 4.2, rotY: 0, color: 'crimson' },
  { id: 'ban_market_jump', anchorId: 'v_pole_market_flag', x: 212.5, y: 30.8, z: 4.2, width: 1.3, height: 4.4, rotY: 0.2, color: 'crimson' },
  { id: 'ban_navi_manor', anchorId: 'v_pole_navi_flag', x: 201.5, y: 35.8, z: -36.5, width: 1.4, height: 5.0, rotY: 0.1, color: 'azure' },
  { id: 'ban_watchtower_1', anchorId: 'v_pole_watch_flag', x: 239.2, y: 46.8, z: -76.5, width: 1.5, height: 5.6, rotY: 0.3, color: 'crimson' },
  { id: 'ban_chapel_nave', anchorId: 'v_pole_chapel_flag', x: 275.5, y: 37.5, z: -42.0, width: 1.4, height: 5.0, rotY: Math.PI / 2, color: 'tattered' },
  { id: 'ban_east_gate', anchorId: 'v_wall_east_n', x: 311.5, y: 31.5, z: 22.8, width: 1.4, height: 4.6, rotY: Math.PI / 2, color: 'crimson' },
];

export const VILLAGE_PARKOUR_ANCHORS: ParkourAnchor[] = [
  // ---- ROUTE 1 (Intro): Moonlit Approach Gatehouse Bypass (over sealed portcullis!) ----
  {
    id: 'v_vault_toll_crate',
    kind: 'vaultable', zone: 'Village – Moonlit Approach', label: 'Tollhouse Supply Crate',
    surface: 'wood', x1: 147.2, y1: 21.6, z1: -10.5, x2: 149.4, y2: 21.6, z2: -10.5,
    normalX: 0, normalY: 0, normalZ: 1, radiusOrWidth: 1.0, height: 1.15, bidirectional: true,
  },
  {
    id: 'v_wall_gate_n',
    kind: 'wall_run', zone: 'Village – Moonlit Approach', label: 'North Bastion Wall-Run',
    surface: 'stone', x1: 158.8, y1: 21.0, z1: -18.5, x2: 158.8, y2: 21.0, z2: -10.0,
    normalX: -1, normalY: 0, normalZ: 0, radiusOrWidth: 0.6, height: 9.5, minSpeed: 3.8,
  },
  {
    id: 'v_ledge_gate_n',
    kind: 'ledge', zone: 'Village – Moonlit Approach', label: 'North Gatehouse Parapet Ledge',
    surface: 'stone', x1: 157.8, y1: 30.8, z1: -9.8, x2: 166.2, y2: 30.8, z2: -9.8,
    normalX: 0, normalY: 0, normalZ: -1, radiusOrWidth: 0.8, height: 1.6, bidirectional: true,
  },
  {
    id: 'v_pillar_gate_n1',
    kind: 'pillar', zone: 'Village – Moonlit Approach', label: 'Approach Bastion Column',
    surface: 'stone', x1: 153.2, y1: 20.5, z1: -11.5, x2: 153.2, y2: 20.5, z2: -11.5,
    normalX: -1, normalY: 0, normalZ: 0, radiusOrWidth: 0.72, height: 4.8,
  },
  {
    id: 'v_pillar_gate_n2',
    kind: 'pillar', zone: 'Village – Moonlit Approach', label: 'Approach Stepping Column',
    surface: 'stone', x1: 155.4, y1: 20.5, z1: -14.8, x2: 155.4, y2: 20.5, z2: -14.8,
    normalX: -1, normalY: 0, normalZ: 0, radiusOrWidth: 0.72, height: 6.4,
  },
  {
    id: 'v_wall_gate_s',
    kind: 'wall_run', zone: 'Village – Moonlit Approach', label: 'South Bastion Wall-Run',
    surface: 'stone', x1: 158.8, y1: 21.0, z1: 10.0, x2: 158.8, y2: 21.0, z2: 18.5,
    normalX: -1, normalY: 0, normalZ: 0, radiusOrWidth: 0.6, height: 9.2, minSpeed: 3.8,
  },
  {
    id: 'v_rope_gate_exit',
    kind: 'rope', zone: 'Village – Moonlit Approach', label: 'Gatehouse Drop Rope',
    surface: 'rope', x1: 168.5, y1: 31.8, z1: -2.0, x2: 168.5, y2: 25.0, z2: -2.0,
    normalX: 1, normalY: 0, normalZ: 0, radiusOrWidth: 0.35, height: 6.8,
  },
  {
    id: 'v_beam_approach_arch',
    kind: 'beam', zone: 'Village – Moonlit Approach', label: 'Gatehouse Timber Crossbeam',
    surface: 'wood', x1: 157.5, y1: 29.8, z1: -9.8, x2: 157.5, y2: 29.8, z2: 9.8,
    normalX: 0, normalY: 1, normalZ: 0, radiusOrWidth: 0.42, height: 0.42, bidirectional: true,
  },

  // ---- ROUTE 2 (Moderate): North Street Rooftops, Bridge House Window & Banner Swing ----
  {
    id: 'v_vault_north_stall_1',
    kind: 'vaultable', zone: 'Village – North Street', label: 'Weaver Stall Bench',
    surface: 'wood', x1: 173.5, y1: 23.1, z1: 5.5, x2: 176.2, y2: 23.1, z2: 5.5,
    normalX: 0, normalY: 0, normalZ: -1, radiusOrWidth: 0.9, height: 1.15, bidirectional: true,
  },
  {
    id: 'v_wall_north_w',
    kind: 'wall_run', zone: 'Village – North Street', label: 'Tailor Row Alley Wall (North)',
    surface: 'plaster', x1: 171.2, y1: 22.5, z1: -6.8, x2: 180.5, y2: 22.5, z2: -6.8,
    normalX: 0, normalY: 0, normalZ: 1, radiusOrWidth: 0.5, height: 8.2, minSpeed: 3.8,
  },
  {
    id: 'v_wall_north_opp',
    kind: 'wall_run', zone: 'Village – North Street', label: 'Lantern Shop Alley Wall (South)',
    surface: 'plaster', x1: 172.5, y1: 22.5, z1: 6.8, x2: 181.5, y2: 22.5, z2: 6.8,
    normalX: 0, normalY: 0, normalZ: -1, radiusOrWidth: 0.5, height: 7.8, minSpeed: 3.8,
  },
  {
    id: 'v_window_bridge_w',
    kind: 'window', zone: 'Village – North Street', label: 'Bridge House West Window',
    surface: 'wood', x1: 182.3, y1: 28.4, z1: 0, x2: 182.3, y2: 28.4, z2: 0,
    normalX: -1, normalY: 0, normalZ: 0, radiusOrWidth: 1.4, height: 2.1, bidirectional: true,
  },
  {
    id: 'v_window_bridge_e',
    kind: 'window', zone: 'Village – North Street', label: 'Bridge House East Window',
    surface: 'wood', x1: 189.7, y1: 28.4, z1: 0, x2: 189.7, y2: 28.4, z2: 0,
    normalX: 1, normalY: 0, normalZ: 0, radiusOrWidth: 1.4, height: 2.1, bidirectional: true,
  },
  {
    id: 'v_beam_north_1',
    kind: 'beam', zone: 'Village – North Street', label: 'Smithy Overhead Sign Beam',
    surface: 'wood', x1: 189.8, y1: 28.2, z1: -6.2, x2: 196.5, y2: 28.2, z2: -6.2,
    normalX: 0, normalY: 1, normalZ: 0, radiusOrWidth: 0.4, height: 0.4, bidirectional: true,
  },
  {
    id: 'v_pole_north_flag',
    kind: 'pole', zone: 'Village – North Street', label: 'North Street Flagpole',
    surface: 'wood', x1: 190.5, y1: 29.8, z1: -3.2, x2: 190.5, y2: 33.8, z2: -3.2,
    normalX: 1, normalY: 0, normalZ: 0, radiusOrWidth: 0.25, height: 4.0,
  },
  {
    id: 'v_rope_north_market',
    kind: 'rope', zone: 'Village – North Street', label: 'Barricade Bypass Swing Rope',
    surface: 'rope', x1: 204.2, y1: 34.0, z1: 0.5, x2: 204.2, y2: 27.6, z2: 0.5,
    normalX: 1, normalY: 0, normalZ: 0, radiusOrWidth: 0.35, height: 6.4,
  },
  {
    id: 'v_pole_market_flag',
    kind: 'pole', zone: 'Village – North Street', label: 'Market Arch Banner Pole',
    surface: 'iron', x1: 212.5, y1: 28.8, z1: 4.2, x2: 212.5, y2: 33.2, z2: 4.2,
    normalX: 1, normalY: 0, normalZ: 0, radiusOrWidth: 0.25, height: 4.4,
  },
  {
    id: 'v_beam_barricade_roof',
    kind: 'beam', zone: 'Village – North Street', label: 'Weighhouse Roof Crossing Beam',
    surface: 'wood', x1: 201.0, y1: 31.2, z1: 7.4, x2: 212.0, y2: 31.2, z2: 7.4,
    normalX: 0, normalY: 1, normalZ: 0, radiusOrWidth: 0.42, height: 0.42, bidirectional: true,
  },
  {
    id: 'v_ledge_workshop_n',
    kind: 'ledge', zone: 'Village – North Street', label: 'Cartwright Rafter Ledge',
    surface: 'wood', x1: 193.0, y1: 31.0, z1: -7.2, x2: 201.2, y2: 31.0, z2: -7.2,
    normalX: 0, normalY: 0, normalZ: 1, radiusOrWidth: 0.65, height: 1.5,
  },
  {
    id: 'v_ledge_loft_balcony',
    kind: 'ledge', zone: 'Village – North Street', label: 'Watchmaker Balcony Rail',
    surface: 'wood', x1: 204.2, y1: 30.8, z1: -7.8, x2: 211.8, y2: 30.8, z2: -7.8,
    normalX: 0, normalY: 0, normalZ: 1, radiusOrWidth: 0.7, height: 1.4,
  },

  // ---- ROUTE 3 (Moderate): Old Market Square Rooftop Ring ----
  {
    id: 'v_vault_market_cart',
    kind: 'vaultable', zone: 'Village – Old Market Square', label: 'Abandoned Market Cart',
    surface: 'wood', x1: 224.0, y1: 25.6, z1: -4.5, x2: 226.8, y2: 25.6, z2: -4.5,
    normalX: 0, normalY: 0, normalZ: 1, radiusOrWidth: 1.0, height: 1.1, bidirectional: true,
  },
  {
    id: 'v_vault_market_stall',
    kind: 'vaultable', zone: 'Village – Old Market Square', label: 'Spice Stall Counter',
    surface: 'wood', x1: 229.0, y1: 25.6, z1: 8.5, x2: 232.2, y2: 25.6, z2: 8.5,
    normalX: 0, normalY: 0, normalZ: -1, radiusOrWidth: 0.9, height: 1.1, bidirectional: true,
  },
  {
    id: 'v_pillar_market_1',
    kind: 'pillar', zone: 'Village – Old Market Square', label: 'Market Colonnade Drum W',
    surface: 'stone', x1: 226.5, y1: 24.5, z1: -10.0, x2: 226.5, y2: 24.5, z2: -10.0,
    normalX: 0, normalY: 0, normalZ: 1, radiusOrWidth: 0.68, height: 5.4,
  },
  {
    id: 'v_pillar_market_2',
    kind: 'pillar', zone: 'Village – Old Market Square', label: 'Market Colonnade Drum E',
    surface: 'stone', x1: 234.5, y1: 24.5, z1: -10.0, x2: 234.5, y2: 24.5, z2: -10.0,
    normalX: 0, normalY: 0, normalZ: 1, radiusOrWidth: 0.68, height: 6.2,
  },
  {
    id: 'v_beam_market_cross',
    kind: 'beam', zone: 'Village – Old Market Square', label: 'Tavern-to-Guildhouse Beam',
    surface: 'wood', x1: 236.2, y1: 34.4, z1: -16.5, x2: 242.5, y2: 34.4, z2: -16.5,
    normalX: 0, normalY: 1, normalZ: 0, radiusOrWidth: 0.44, height: 0.44, bidirectional: true,
  },
  {
    id: 'v_rope_market_east',
    kind: 'rope', zone: 'Village – Old Market Square', label: 'Bellfounder Hoist Rope',
    surface: 'rope', x1: 251.5, y1: 36.2, z1: -9.5, x2: 251.5, y2: 29.2, z2: -9.5,
    normalX: 1, normalY: 0, normalZ: 0, radiusOrWidth: 0.35, height: 7.0,
  },
  {
    id: 'v_wall_tavern_n',
    kind: 'wall_run', zone: 'Village – Old Market Square', label: 'Pale Lantern Facade Wall-Run',
    surface: 'stone', x1: 224.0, y1: 26.0, z1: -11.6, x2: 235.8, y2: 26.0, z2: -11.6,
    normalX: 0, normalY: 0, normalZ: 1, radiusOrWidth: 0.5, height: 9.0, minSpeed: 3.8,
  },
  {
    id: 'v_ledge_market_cellar',
    kind: 'ledge', zone: 'Village – Old Market Square', label: 'Cellar Shaft Rim Ledge',
    surface: 'stone', x1: 248.0, y1: 24.5, z1: 1.0, x2: 252.0, y2: 24.5, z2: 1.0,
    normalX: 0, normalY: 0, normalZ: 1, radiusOrWidth: 0.7, height: 1.4,
  },

  // ---- ROUTE 4 (Challenging): Navi's Residence Ascent & Window Pass-Through ----
  {
    id: 'v_wall_apothecary_n',
    kind: 'wall_run', zone: "Village – Navi's Residence", label: 'Terrace Ascent Wall-Run',
    surface: 'stone', x1: 196.0, y1: 25.0, z1: -31.8, x2: 205.5, y2: 25.0, z2: -31.8,
    normalX: 0, normalY: 0, normalZ: 1, radiusOrWidth: 0.55, height: 7.8, minSpeed: 3.8,
  },
  {
    id: 'v_ledge_navi_wall',
    kind: 'ledge', zone: "Village – Navi's Residence", label: 'Manor Terrace Parapet',
    surface: 'stone', x1: 202.0, y1: 34.0, z1: -32.2, x2: 214.0, y2: 34.0, z2: -32.2,
    normalX: 0, normalY: 0, normalZ: 1, radiusOrWidth: 0.8, height: 1.5, bidirectional: true,
  },
  {
    id: 'v_pole_navi_flag',
    kind: 'pole', zone: "Village – Navi's Residence", label: 'Manor Banner Pole',
    surface: 'iron', x1: 201.5, y1: 33.4, z1: -36.5, x2: 201.5, y2: 38.2, z2: -36.5,
    normalX: 0, normalY: 0, normalZ: -1, radiusOrWidth: 0.25, height: 4.8,
  },
  {
    id: 'v_window_navi_s',
    kind: 'window', zone: "Village – Navi's Residence", label: "Navi's South Balcony Window",
    surface: 'wood', x1: 208.0, y1: 33.4, z1: -42.8, x2: 208.0, y2: 33.4, z2: -42.8,
    normalX: 0, normalY: 0, normalZ: 1, radiusOrWidth: 1.5, height: 2.2, bidirectional: true,
  },
  {
    id: 'v_window_navi_n',
    kind: 'window', zone: "Village – Navi's Residence", label: "Navi's Rear Terrace Window",
    surface: 'wood', x1: 208.0, y1: 33.4, z1: -53.2, x2: 208.0, y2: 33.4, z2: -53.2,
    normalX: 0, normalY: 0, normalZ: -1, radiusOrWidth: 1.5, height: 2.2, bidirectional: true,
  },
  {
    id: 'v_beam_navi_to_shed',
    kind: 'beam', zone: "Village – Navi's Residence", label: 'Manor-to-Carriage Timber Beam',
    surface: 'wood', x1: 214.6, y1: 35.8, z1: -43.5, x2: 221.2, y2: 35.8, z2: -43.5,
    normalX: 0, normalY: 1, normalZ: 0, radiusOrWidth: 0.42, height: 0.42, bidirectional: true,
  },
  {
    id: 'v_cliff_navi_w',
    kind: 'cliff_climb', zone: "Village – Navi's Residence", label: 'Terrace Retaining Handholds',
    surface: 'rock', x1: 190.0, y1: 22.8, z1: -32.2, x2: 196.0, y2: 22.8, z2: -32.2,
    normalX: 0, normalY: 0, normalZ: 1, radiusOrWidth: 0.5, height: 6.2,
  },

  // ---- ROUTE 5 (Advanced): Broken Watchtower Exterior Vertical Spiral ----
  {
    id: 'v_wall_watch_s',
    kind: 'wall_run', zone: 'Village – Broken Watchtower', label: 'Watchtower South Wall-Run',
    surface: 'stone', x1: 241.0, y1: 33.0, z1: -74.6, x2: 251.0, y2: 33.0, z2: -74.6,
    normalX: 0, normalY: 0, normalZ: 1, radiusOrWidth: 0.5, height: 12.0, minSpeed: 4.0,
  },
  {
    id: 'v_ledge_watch_t1',
    kind: 'ledge', zone: 'Village – Broken Watchtower', label: 'Watchtower First Masonry Ledge',
    surface: 'stone', x1: 240.5, y1: 39.2, z1: -74.5, x2: 251.5, y2: 39.2, z2: -74.5,
    normalX: 0, normalY: 0, normalZ: 1, radiusOrWidth: 0.75, height: 1.5,
  },
  {
    id: 'v_pole_watch_flag',
    kind: 'pole', zone: 'Village – Broken Watchtower', label: 'Watchtower Banner Pole',
    surface: 'iron', x1: 239.2, y1: 44.0, z1: -76.5, x2: 239.2, y2: 49.6, z2: -76.5,
    normalX: -1, normalY: 0, normalZ: 0, radiusOrWidth: 0.26, height: 5.6,
  },
  {
    id: 'v_pillar_watch_1',
    kind: 'pillar', zone: 'Village – Broken Watchtower', label: 'Collapsed Tower Spur W',
    surface: 'stone', x1: 236.2, y1: 32.0, z1: -71.2, x2: 236.2, y2: 32.0, z2: -71.2,
    normalX: 1, normalY: 0, normalZ: 0, radiusOrWidth: 0.75, height: 9.0,
  },
  {
    id: 'v_pillar_watch_2',
    kind: 'pillar', zone: 'Village – Broken Watchtower', label: 'Collapsed Tower Spur E',
    surface: 'stone', x1: 255.8, y1: 32.0, z1: -71.5, x2: 255.8, y2: 32.0, z2: -71.5,
    normalX: -1, normalY: 0, normalZ: 0, radiusOrWidth: 0.75, height: 11.2,
  },
  {
    id: 'v_rope_watch_upper',
    kind: 'rope', zone: 'Village – Broken Watchtower', label: 'Bell-Chain Ascent Rope',
    surface: 'rope', x1: 246.0, y1: 54.8, z1: -73.8, x2: 246.0, y2: 45.2, z2: -73.8,
    normalX: 0, normalY: 0, normalZ: 1, radiusOrWidth: 0.35, height: 9.6,
  },
  {
    id: 'v_beam_watch_east',
    kind: 'beam', zone: 'Village – Broken Watchtower', label: 'Signal Bastion Sky Beam',
    surface: 'wood', x1: 251.5, y1: 44.5, z1: -77.0, x2: 258.8, y2: 44.5, z2: -75.2,
    normalX: 0, normalY: 1, normalZ: 0, radiusOrWidth: 0.44, height: 0.44, bidirectional: true,
  },
  {
    id: 'v_ledge_watch_crown',
    kind: 'ledge', zone: 'Village – Broken Watchtower', label: 'Watchtower Crown Rim',
    surface: 'stone', x1: 241.0, y1: 55.2, z1: -74.6, x2: 251.0, y2: 55.2, z2: -74.6,
    normalX: 0, normalY: 0, normalZ: 1, radiusOrWidth: 0.75, height: 1.5,
  },

  // ---- ROUTE 6 (Hidden): Survivor Shelter Cliff Descent ----
  {
    id: 'v_cliff_shelter_drop',
    kind: 'cliff_climb', zone: 'Village – Survivor Shelter', label: 'Concealed Shelter Cliff Wall',
    surface: 'rock', x1: 171.0, y1: 19.2, z1: 31.5, x2: 177.5, y2: 19.2, z2: 31.5,
    normalX: 0, normalY: 0, normalZ: -1, radiusOrWidth: 0.5, height: 5.4,
  },
  {
    id: 'v_vault_shelter_palisade',
    kind: 'vaultable', zone: 'Village – Survivor Shelter', label: 'Palisade Low Timber Gap',
    surface: 'wood', x1: 181.2, y1: 20.1, z1: 40.0, x2: 184.0, y2: 20.1, z2: 40.0,
    normalX: 0, normalY: 0, normalZ: 1, radiusOrWidth: 0.9, height: 1.1, bidirectional: true,
  },
  {
    id: 'v_beam_shelter_ridge',
    kind: 'beam', zone: 'Village – Survivor Shelter', label: 'Shelter Roof Escape Beam',
    surface: 'wood', x1: 184.5, y1: 25.0, z1: 54.0, x2: 192.0, y2: 25.0, z2: 54.0,
    normalX: 0, normalY: 1, normalZ: 0, radiusOrWidth: 0.42, height: 0.42, bidirectional: true,
  },

  // ---- ROUTE 7 (Challenging): Chapel Ruins Cloister & Belfry Ascent ----
  {
    id: 'v_pillar_chapel_1',
    kind: 'pillar', zone: 'Village – Chapel Ruins', label: 'Cloister Broken Column N',
    surface: 'stone', x1: 274.2, y1: 28.0, z1: -36.5, x2: 274.2, y2: 28.0, z2: -36.5,
    normalX: -1, normalY: 0, normalZ: 0, radiusOrWidth: 0.72, height: 6.2,
  },
  {
    id: 'v_pillar_chapel_2',
    kind: 'pillar', zone: 'Village – Chapel Ruins', label: 'Cloister Broken Column S',
    surface: 'stone', x1: 274.2, y1: 28.0, z1: -44.0, x2: 274.2, y2: 28.0, z2: -44.0,
    normalX: -1, normalY: 0, normalZ: 0, radiusOrWidth: 0.72, height: 7.4,
  },
  {
    id: 'v_pole_chapel_flag',
    kind: 'pole', zone: 'Village – Chapel Ruins', label: 'Chapel Nave Banner Pole',
    surface: 'iron', x1: 275.5, y1: 35.0, z1: -42.0, x2: 275.5, y2: 39.8, z2: -42.0,
    normalX: -1, normalY: 0, normalZ: 0, radiusOrWidth: 0.25, height: 4.8,
  },
  {
    id: 'v_window_chapel_w',
    kind: 'window', zone: 'Village – Chapel Ruins', label: 'Chapel Lancet Window',
    surface: 'stone', x1: 276.8, y1: 33.8, z1: -47.0, x2: 276.8, y2: 33.8, z2: -47.0,
    normalX: -1, normalY: 0, normalZ: 0, radiusOrWidth: 1.4, height: 2.6, bidirectional: true,
  },
  {
    id: 'v_wall_chapel_nave',
    kind: 'wall_run', zone: 'Village – Chapel Ruins', label: 'Chapel Buttress Wall-Run',
    surface: 'stone', x1: 276.0, y1: 29.0, z1: -52.0, x2: 276.0, y2: 29.0, z2: -42.5,
    normalX: -1, normalY: 0, normalZ: 0, radiusOrWidth: 0.55, height: 11.5, minSpeed: 3.8,
  },
  {
    id: 'v_beam_chapel_choir',
    kind: 'beam', zone: 'Village – Chapel Ruins', label: 'Chapel Collapsed Rafter',
    surface: 'wood', x1: 277.6, y1: 34.8, z1: -46.0, x2: 290.4, y2: 34.8, z2: -46.0,
    normalX: 0, normalY: 1, normalZ: 0, radiusOrWidth: 0.44, height: 0.44, bidirectional: true,
  },
  {
    id: 'v_rope_catacomb_shaft',
    kind: 'rope', zone: 'Village – Chapel Ruins', label: 'Catacomb Shaft Descent Rope',
    surface: 'rope', x1: 290.0, y1: 29.2, z1: -31.0, x2: 290.0, y2: 11.5, z2: -31.0,
    normalX: 0, normalY: 0, normalZ: 1, radiusOrWidth: 0.35, height: 17.7,
  },

  // ---- ROUTE 8 (Frontier): Eastern Exit Rampart Run ----
  {
    id: 'v_wall_east_n',
    kind: 'wall_run', zone: 'Village – Eastern Exit', label: 'Eastern Gate Wall-Run',
    surface: 'stone', x1: 311.8, y1: 25.5, z1: 19.5, x2: 311.8, y2: 25.5, z2: 25.5,
    normalX: -1, normalY: 0, normalZ: 0, radiusOrWidth: 0.55, height: 9.8, minSpeed: 3.8,
  },
  {
    id: 'v_ledge_east_gate',
    kind: 'ledge', zone: 'Village – Eastern Exit', label: 'Eastern Frontier Battlement',
    surface: 'stone', x1: 312.0, y1: 34.8, z1: 24.5, x2: 312.0, y2: 34.8, z2: 35.5,
    normalX: -1, normalY: 0, normalZ: 0, radiusOrWidth: 0.75, height: 1.5,
  },
  {
    id: 'v_pillar_crypt_entry',
    kind: 'pillar', zone: 'Village – Three-Seal Crypt', label: 'Crypt Sanctum Pillar',
    surface: 'stone', x1: 290.0, y1: 8.5, z1: 10.0, x2: 290.0, y2: 8.5, z2: 10.0,
    normalX: -1, normalY: 0, normalZ: 0, radiusOrWidth: 1.05, height: 3.8,
  },
  {
    id: 'v_cliff_catacomb_climb',
    kind: 'cliff_climb', zone: 'Village – Underground Catacombs', label: 'Shaft Iron Rungs',
    surface: 'iron', x1: 288.2, y1: 10.8, z1: -31.0, x2: 291.8, y2: 10.8, z2: -31.0,
    normalX: 0, normalY: 0, normalZ: 1, radiusOrWidth: 0.45, height: 17.5,
  },
];

/** 8 Escalating Authored Prince of Persia Parkour Sequences across the Abandoned Village. */
export const VILLAGE_PARKOUR_ROUTES: VillageParkourRouteDef[] = [
  {
    id: 'route_approach_bastion',
    name: 'Bastion Breach',
    sublocation: 'Village – Moonlit Approach',
    difficulty: 'intro',
    startX: 147.2, startY: 20.5, startZ: -10.5,
    endX: 168.5, endY: 22.0, endZ: -2.0,
    mechanics: ['vault', 'pillar_jump', 'wall_run', 'ledge_grab', 'beam_balance', 'rope_drop'],
    anchorIds: ['v_vault_toll_crate', 'v_pillar_gate_n1', 'v_pillar_gate_n2', 'v_wall_gate_n', 'v_ledge_gate_n', 'v_beam_approach_arch', 'v_rope_gate_exit'],
    restSpots: [{ x: 162, y: 31.2, z: -2.0, label: 'Gatehouse Battlement' }],
    checkpointId: 'cp_village_approach',
    description: 'Bypasses the collapsed Moonlit Gatehouse portcullis via flanking pillars, bastion wall-run, and rampart drop.',
  },
  {
    id: 'route_north_bridge_run',
    name: 'Bridge House Crossing',
    sublocation: 'Village – North Street',
    difficulty: 'moderate',
    startX: 171.2, startY: 22.0, startZ: -4.0,
    endX: 214.0, endY: 24.5, endZ: 4.0,
    mechanics: ['wall_run', 'wall_jump', 'window_traverse', 'pole_swing', 'rope_swing', 'beam_balance'],
    anchorIds: ['v_wall_north_w', 'v_wall_north_opp', 'v_window_bridge_w', 'v_window_bridge_e', 'v_pole_north_flag', 'v_rope_north_market', 'v_pole_market_flag'],
    restSpots: [{ x: 186, y: 27.6, z: 0, label: 'Bridge House Gallery' }],
    checkpointId: 'cp_village_north_street',
    description: 'Rebound along North Street alley walls, dive through the Bridge House windows, and swing over the rubble barricade.',
  },
  {
    id: 'route_market_rooftops',
    name: 'Merchant Rooftop Ring',
    sublocation: 'Village – Old Market Square',
    difficulty: 'moderate',
    startX: 224.0, startY: 24.5, startZ: -4.5,
    endX: 253.0, endY: 34.4, endZ: -16.5,
    mechanics: ['vault', 'pillar_jump', 'wall_run', 'beam_balance', 'rope_swing'],
    anchorIds: ['v_vault_market_cart', 'v_pillar_market_1', 'v_pillar_market_2', 'v_wall_tavern_n', 'v_beam_market_cross', 'v_rope_market_east'],
    restSpots: [{ x: 230, y: 35.0, z: -16.5, label: 'Pale Lantern Roof' }],
    checkpointId: 'cp_village_market',
    description: 'Elevated guard-evasion circuit connecting tavern rooftops, guildhouse rafters, and eastern hoist rope.',
  },
  {
    id: 'route_navi_manor',
    name: "Navi's High Entry",
    sublocation: "Village – Navi's Residence",
    difficulty: 'challenging',
    startX: 196.0, startY: 22.0, startZ: -31.8,
    endX: 221.2, endY: 35.8, endZ: -43.5,
    mechanics: ['cliff_climb', 'wall_run', 'ledge_grab', 'pole_swing', 'window_traverse', 'beam_balance'],
    anchorIds: ['v_cliff_navi_w', 'v_wall_apothecary_n', 'v_ledge_navi_wall', 'v_pole_navi_flag', 'v_window_navi_s', 'v_window_navi_n', 'v_beam_navi_to_shed'],
    restSpots: [{ x: 208, y: 32.5, z: -41.0, label: "Navi's South Balcony" }],
    checkpointId: 'cp_village_navi',
    description: "Scales the terrace wall, swings off the manor banner, dives through Navi's upper hall, and exits along the carriage beam.",
  },
  {
    id: 'route_watchtower_spiral',
    name: 'Broken Watchtower Ascent',
    sublocation: 'Village – Broken Watchtower',
    difficulty: 'advanced',
    startX: 236.2, startY: 32.0, startZ: -71.2,
    endX: 246.0, endY: 55.2, endZ: -80.0,
    mechanics: ['pillar_jump', 'wall_run', 'ledge_grab', 'pole_swing', 'rope_swing', 'beam_balance'],
    anchorIds: ['v_pillar_watch_1', 'v_wall_watch_s', 'v_ledge_watch_t1', 'v_pole_watch_flag', 'v_rope_watch_upper', 'v_ledge_watch_crown', 'v_beam_watch_east'],
    restSpots: [{ x: 246, y: 44.5, z: -80.0, label: 'Watchtower Mid Battlement' }],
    checkpointId: 'cp_village_watchtower',
    description: 'Signature multi-tier vertical ascent combining exterior wall-run, banner swing, and bell-chain climb to 55.2m crown.',
  },
  {
    id: 'route_shelter_secret',
    name: 'Cliffside Shelter Drop',
    sublocation: 'Village – Survivor Shelter',
    difficulty: 'intro',
    startX: 174.0, startY: 22.0, startZ: 28.0,
    endX: 192.0, endY: 19.0, endZ: 54.0,
    mechanics: ['cliff_climb', 'vault', 'beam_balance'],
    anchorIds: ['v_cliff_shelter_drop', 'v_vault_shelter_palisade', 'v_beam_shelter_ridge'],
    restSpots: [{ x: 192, y: 19.0, z: 54.0, label: 'Central Hearth Hall' }],
    checkpointId: 'cp_village_shelter',
    description: 'Hidden cliff descent slipping past the palisade barrier into the connected Survivor Shelter chambers.',
  },
  {
    id: 'route_chapel_descent',
    name: 'Chapel Bell & Shaft',
    sublocation: 'Village – Chapel Ruins',
    difficulty: 'challenging',
    startX: 274.2, startY: 28.0, startZ: -36.5,
    endX: 290.0, endY: 10.5, endZ: -31.0,
    mechanics: ['pillar_jump', 'pole_swing', 'wall_run', 'window_traverse', 'beam_balance', 'rope_swing', 'cliff_climb'],
    anchorIds: ['v_pillar_chapel_1', 'v_pillar_chapel_2', 'v_pole_chapel_flag', 'v_window_chapel_w', 'v_wall_chapel_nave', 'v_beam_chapel_choir', 'v_rope_catacomb_shaft', 'v_cliff_catacomb_climb'],
    restSpots: [{ x: 284, y: 34.5, z: -51.5, label: 'Chapel Choir Loft' }],
    checkpointId: 'cp_village_chapel',
    description: 'Vaults through the ruined Gothic nave window and descends the deep vertical shaft into the Underground Catacombs.',
  },
  {
    id: 'route_eastern_frontier',
    name: 'Eastern Frontier Wall',
    sublocation: 'Village – Eastern Exit',
    difficulty: 'moderate',
    startX: 306.0, startY: 25.0, startZ: 20.0,
    endX: 316.0, endY: 35.0, endZ: 30.0,
    mechanics: ['wall_run', 'ledge_grab'],
    anchorIds: ['v_wall_east_n', 'v_ledge_east_gate'],
    restSpots: [{ x: 316, y: 35.0, z: 30.0, label: 'Frontier Gatehouse Roof' }],
    checkpointId: 'cp_village_exit',
    description: 'Scales the eastern frontier rampart overlooking the distant Shadow Forest horizon.',
  },
];

export const COMBINED_PARKOUR_ANCHORS: ParkourAnchor[] = [
  ...COASTAL_PARKOUR_ANCHORS,
  ...VILLAGE_PARKOUR_ANCHORS,
];

export function createCombinedParkourSpatialIndex(cellSize = 14): SpatialGrid2D<ParkourAnchor> {
  return buildParkourSpatialIndex(COMBINED_PARKOUR_ANCHORS, cellSize);
}
