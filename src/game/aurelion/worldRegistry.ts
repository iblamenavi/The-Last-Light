/**
 * AURELION — THE FALLEN KINGDOM
 * Master World-Scale Registry, 300m Streaming Cell Grid & Spatial Hash
 *
 * Pure decoupled TypeScript (zero Three.js imports) — single source of truth
 * matching the approved 7.2 x 7.2 km Aurelion Master Blueprint.
 *
 * Coordinate convention:
 *   1 unit = 1.0 meter
 *   +X = East, -X = West, -Z = North (Citadel), +Z = South (Forgotten Village)
 *   Centered at (0, 0, 0) for crisp Float32 GPU precision (< 0.5mm jitter).
 */

export const AURELION_WORLD_BOUNDS = {
  minX: -3600,
  maxX: 3600,
  minZ: -3600,
  maxZ: 3600,
  minY: -140,
  maxY: 310,
} as const;

export const AURELION_CELL_SIZE = 300; // 24 x 24 = 576 cells across 7.2 km
export const AURELION_GRID_COUNT = 24;
export const AURELION_ACTIVE_RING_M = 450;
export const AURELION_MID_RING_M = 1200;
export const AURELION_STRIDE_SPEED = 13.5; // Out-of-combat travel pace (m/s)

export type AurelionLocationId =
  | 'ruined_courtyard'
  | 'forgotten_village'
  | 'ashen_watch'
  | 'elderwood_basin'
  | 'ironcrag_quarry'
  | 'starspire_observatory'
  | 'sorrowmere_marshes'
  | 'aurelion_capital'
  | 'hollowed_cisterns'
  | 'shattered_citadel';

export type ImplementationStatus = 'playable' | 'prototype' | 'planned';

export type HeroCoopTag = 'laringa' | 'mota' | 'chawn' | 'byakko' | 'coop3';

export interface AurelionLocationDef {
  id: AurelionLocationId;
  order: number;
  name: string;
  subtitle: string;
  centerX: number;
  centerZ: number;
  radiusM: number;
  minY: number;
  maxY: number;
  accentHex: string;
  puzzleCount: number;
  status: ImplementationStatus;
  summary: string;
  waystone: {
    id: string;
    name: string;
    x: number;
    y: number;
    z: number;
    yaw: number;
    initiallyDiscovered?: boolean;
  };
}

export interface AurelionRouteDef {
  id: string;
  from: AurelionLocationId;
  to: AurelionLocationId;
  name: string;
  kind: 'road' | 'viaduct' | 'trail' | 'shortcut' | 'underground' | 'story_gate';
  distanceM: number;
  lockedHint?: string;
}

export interface AurelionPuzzleDef {
  id: string;
  locationId: AurelionLocationId | 'legendary';
  title: string;
  mechanic: string;
  coopTag?: HeroCoopTag;
  status: ImplementationStatus;
}

export interface AurelionBossDef {
  id: string;
  name: string;
  locationId: AurelionLocationId;
  tier: 'mini_boss' | 'regional_boss';
  phases: number;
  status: ImplementationStatus;
  signatureMechanic: string;
}

export const AURELION_LOCATIONS: readonly AurelionLocationDef[] = [
  {
    id: 'ruined_courtyard',
    order: 1,
    name: 'Ruined Courtyard',
    subtitle: 'South Gatehouse Anchor',
    centerX: 0,
    centerZ: 0,
    radiusM: 160,
    minY: -4.2,
    maxY: 14,
    accentHex: '#ff8a38',
    puzzleCount: 6,
    status: 'playable',
    summary: 'Awakening keep where Laringa & Byakko hold the breached southern ward.',
    waystone: {
      id: 'ws_ruined_courtyard',
      name: 'Courtyard Hearthstone',
      x: 0,
      y: 0,
      z: 6.5,
      yaw: Math.PI,
      initiallyDiscovered: true,
    },
  },
  {
    id: 'forgotten_village',
    order: 2,
    name: 'Forgotten Village',
    subtitle: '48 Buildings · 6 Districts',
    centerX: -450,
    centerZ: 2450,
    radiusM: 620,
    minY: -35,
    maxY: 46,
    accentHex: '#ffd268',
    puzzleCount: 6,
    status: 'playable',
    summary: 'Organic hillside settlement with evolving 30–40 survivor shelter & catacombs.',
    waystone: {
      id: 'ws_forgotten_village',
      name: 'Gateward Waystone',
      x: -450,
      y: 12,
      z: 2145,
      yaw: Math.PI,
      initiallyDiscovered: true,
    },
  },
  {
    id: 'ashen_watch',
    order: 3,
    name: 'Ashen Watch & Sunken Causeway',
    subtitle: 'Flooded Evacuation Road',
    centerX: -50,
    centerZ: 1150,
    radiusM: 650,
    minY: -4,
    maxY: 24,
    accentHex: '#e07a5f',
    puzzleCount: 5,
    status: 'playable',
    summary: 'Arched slate viaduct crossing tidal flats where the last evacuation convoy fell.',
    waystone: {
      id: 'ws_ashen_watch',
      name: 'Causeway Watchstone',
      x: -50,
      y: 2.0,
      z: 1140,
      yaw: 0,
      initiallyDiscovered: true,
    },
  },
  {
    id: 'elderwood_basin',
    order: 4,
    name: 'Elderwood Whispering Basin',
    subtitle: 'Ancient Canopy & Aqueducts',
    centerX: 2050,
    centerZ: 420,
    radiusM: 800,
    minY: 12,
    maxY: 110,
    accentHex: '#67b89c',
    puzzleCount: 6,
    status: 'planned',
    summary: 'Dusk pine valley, broken timber aqueducts, and exiled herbalist camps.',
    waystone: {
      id: 'ws_elderwood',
      name: 'Elderwood Rootstone',
      x: 1840,
      y: 22,
      z: 520,
      yaw: -Math.PI / 2,
    },
  },
  {
    id: 'ironcrag_quarry',
    order: 5,
    name: 'Ironcrag Quarry & Garrison',
    subtitle: 'Basalt Pit-Mines & Siege Works',
    centerX: 1875,
    centerZ: -1200,
    radiusM: 720,
    minY: 45,
    maxY: 165,
    accentHex: '#d97742',
    puzzleCount: 6,
    status: 'planned',
    summary: 'Terraced iron mines, rusting cranes, and the betrayed eastern army garrison.',
    waystone: {
      id: 'ws_ironcrag',
      name: 'Ironcrag Bastion Stone',
      x: 1700,
      y: 65,
      z: -1150,
      yaw: -Math.PI / 2,
    },
  },
  {
    id: 'starspire_observatory',
    order: 6,
    name: 'Starspire Observatory',
    subtitle: 'Sea-Cliff Astrolabe & Viaduct',
    centerX: -2000,
    centerZ: -1400,
    radiusM: 560,
    minY: 60,
    maxY: 210,
    accentHex: '#60b6ff',
    puzzleCount: 6,
    status: 'prototype',
    summary: 'Wind-scoured headland where royal scholars tracked the Eclipse.',
    waystone: {
      id: 'ws_starspire',
      name: 'Starspire Astrolabe Stone',
      x: -1950,
      y: 90,
      z: -1350,
      yaw: Math.PI / 2,
    },
  },
  {
    id: 'sorrowmere_marshes',
    order: 7,
    name: 'Sorrowmere Marshes',
    subtitle: 'Drowned Belltower & Reed Fens',
    centerX: -2300,
    centerZ: 250,
    radiusM: 700,
    minY: -10,
    maxY: 18,
    accentHex: '#5eead4',
    puzzleCount: 5,
    status: 'planned',
    summary: 'Flooded parish swallowed when the river dike collapsed during the siege.',
    waystone: {
      id: 'ws_sorrowmere',
      name: 'Belltower Pier Stone',
      x: -2220,
      y: 4,
      z: 300,
      yaw: Math.PI / 2,
    },
  },
  {
    id: 'aurelion_capital',
    order: 8,
    name: 'Gilded Ruins of Aurelion',
    subtitle: 'Capital Districts & Cathedral',
    centerX: 0,
    centerZ: -625,
    radiusM: 720,
    minY: 0,
    maxY: 58,
    accentHex: '#e8c474',
    puzzleCount: 6,
    status: 'prototype',
    summary: 'Fallen metropolis housing the Library, Hospital, Cathedral, Market & Nobles.',
    waystone: {
      id: 'ws_capital',
      name: 'Grand Market Obelisk',
      x: 52,
      y: 0.2,
      z: -48,
      yaw: Math.PI,
      initiallyDiscovered: true,
    },
  },
  {
    id: 'hollowed_cisterns',
    order: 9,
    name: 'Hollowed Cisterns',
    subtitle: 'Subterranean River Network',
    centerX: -200,
    centerZ: -600,
    radiusM: 1600,
    minY: -140,
    maxY: -45,
    accentHex: '#38bdf8',
    puzzleCount: 5,
    status: 'prototype',
    summary: 'Vaulted limestone aquifer linking 5 surface locations via physical descents.',
    waystone: {
      id: 'ws_cisterns',
      name: 'Aquifer Shrine Stone',
      x: -485,
      y: -35,
      z: 2740,
      yaw: 0,
    },
  },
  {
    id: 'shattered_citadel',
    order: 10,
    name: 'Shattered Citadel',
    subtitle: 'Throne of Ash Finale',
    centerX: 0,
    centerZ: -2525,
    radiusM: 560,
    minY: 120,
    maxY: 310,
    accentHex: '#a78bfa',
    puzzleCount: 6,
    status: 'planned',
    summary: 'Fractured obsidian fortress crowning the northern abyssal chasm.',
    waystone: {
      id: 'ws_citadel',
      name: 'Chasm Gate Stone',
      x: 0,
      y: 128,
      z: -2220,
      yaw: Math.PI,
    },
  },
];

export const AURELION_ROUTES: readonly AurelionRouteDef[] = [
  { id: 'rt_fv_aw', from: 'forgotten_village', to: 'ashen_watch', name: "Pilgrim's Road", kind: 'road', distanceM: 1420 },
  { id: 'rt_aw_rc', from: 'ashen_watch', to: 'ruined_courtyard', name: 'Southern Causeway Blvd', kind: 'road', distanceM: 1180 },
  { id: 'rt_rc_ac', from: 'ruined_courtyard', to: 'aurelion_capital', name: 'Grand Ruined Archway', kind: 'road', distanceM: 350 },
  { id: 'rt_aw_sm', from: 'ashen_watch', to: 'sorrowmere_marshes', name: 'Flooded Dike Boardwalk', kind: 'trail', distanceM: 2450 },
  { id: 'rt_aw_ew', from: 'ashen_watch', to: 'elderwood_basin', name: 'East Timber Trail', kind: 'trail', distanceM: 2250 },
  { id: 'rt_ac_ew', from: 'aurelion_capital', to: 'elderwood_basin', name: 'Aqueduct Ridge Path', kind: 'shortcut', distanceM: 2320, lockedHint: 'Aqueduct Lever' },
  { id: 'rt_ac_sm', from: 'aurelion_capital', to: 'sorrowmere_marshes', name: 'Sunset Plains Road', kind: 'road', distanceM: 2550 },
  { id: 'rt_ac_iq', from: 'aurelion_capital', to: 'ironcrag_quarry', name: 'Military Ore Road', kind: 'road', distanceM: 1980 },
  { id: 'rt_ew_iq', from: 'elderwood_basin', to: 'ironcrag_quarry', name: 'Quarry Switchbacks', kind: 'trail', distanceM: 1720 },
  { id: 'rt_sm_so', from: 'sorrowmere_marshes', to: 'starspire_observatory', name: 'Coastal Cliff Stair', kind: 'shortcut', distanceM: 1850, lockedHint: 'Cliffside Winch' },
  { id: 'rt_ac_so', from: 'aurelion_capital', to: 'starspire_observatory', name: 'The Great Viaduct', kind: 'viaduct', distanceM: 2160 },
  { id: 'rt_iq_sc', from: 'ironcrag_quarry', to: 'shattered_citadel', name: 'Eastern Siege Ascent', kind: 'shortcut', distanceM: 2380, lockedHint: 'Blast Gate' },
  { id: 'rt_so_sc', from: 'starspire_observatory', to: 'shattered_citadel', name: 'High Star-Road Ridge', kind: 'trail', distanceM: 2280, lockedHint: 'Astrolabe Seal' },
  { id: 'rt_ac_sc', from: 'aurelion_capital', to: 'shattered_citadel', name: 'Chasm Bridge', kind: 'story_gate', distanceM: 1920, lockedHint: '3 Regional Seals' },
  { id: 'rt_fv_hc', from: 'forgotten_village', to: 'hollowed_cisterns', name: "Smuggler's Well Hatch", kind: 'underground', distanceM: 600 },
  { id: 'rt_ac_hc', from: 'aurelion_capital', to: 'hollowed_cisterns', name: 'Palace Catacomb Descent', kind: 'underground', distanceM: 680 },
  { id: 'rt_so_hc', from: 'starspire_observatory', to: 'hollowed_cisterns', name: 'Star Vault Drop-Shaft', kind: 'underground', distanceM: 940 },
];

export const AURELION_PUZZLE_CATALOG: readonly AurelionPuzzleDef[] = [
  // 1. Ruined Courtyard & South Gatehouse (6 — ALL PLAYABLE IN PHASE 2!)
  { id: 'pz_rc_crest', locationId: 'ruined_courtyard', title: 'Broken Crest Gate', mechanic: 'Align twin sandstone crest blocks in Guardroom & Armory', status: 'playable' },
  { id: 'pz_rc_sundial', locationId: 'ruined_courtyard', title: 'Torch-Shadow Sundial', mechanic: 'Pivot plaza brazier & Belfry mirror to cast gate shadow', status: 'playable' },
  { id: 'pz_rc_claw', locationId: 'ruined_courtyard', title: 'High-Beam Claw Latch', mechanic: 'Byakko leaps to drop parapet shortcut ladder', coopTag: 'byakko', status: 'playable' },
  { id: 'pz_rc_banners', locationId: 'ruined_courtyard', title: 'Fallen Banner Order', mechanic: 'Raise banners chronologically: Watch → Breach → Evacuation', status: 'playable' },
  { id: 'pz_rc_acoustic', locationId: 'ruined_courtyard', title: 'Courtyard Acoustic Slab', mechanic: 'Three-beat strike resonance: Dawn → Noon → Dusk', status: 'playable' },
  { id: 'pz_rc_triad', locationId: 'ruined_courtyard', title: 'South Gatehouse 3-Hero Seal', mechanic: 'Laringa + Mota + Chawn attune three role plates', coopTag: 'coop3', status: 'playable' },

  // 2. Forgotten Village (6 — ALL PLAYABLE IN PHASE 1!)
  { id: 'pz_fv_ledger', locationId: 'forgotten_village', title: 'School Ledger Cipher', mechanic: 'Decode attendance cipher to unlock cache', status: 'playable' },
  { id: 'pz_fv_smuggler', locationId: 'forgotten_village', title: "Smuggler's Barrel Lift", mechanic: 'Balance cargo counterweight to unseal cellar', status: 'playable' },
  { id: 'pz_fv_chimes', locationId: 'forgotten_village', title: 'Wind-Chime Rooftop Sequence', mechanic: 'Strike 3 eaves chimes in inscribed order', status: 'playable' },
  { id: 'pz_fv_aqueduct', locationId: 'forgotten_village', title: 'Shelter Aqueduct Valve', mechanic: 'Restore water pressure to Hollowspring ward', status: 'playable' },
  { id: 'pz_fv_bells', locationId: 'forgotten_village', title: 'Catacomb 3-Bell Harmony', mechanic: 'Resonant bell harmony (3-hero sync / solo window)', coopTag: 'coop3', status: 'playable' },
  { id: 'pz_fv_heirloom', locationId: 'forgotten_village', title: "Founder's Portrait Chain", mechanic: 'Trace 3 home inscriptions across districts', status: 'playable' },

  // 3. Ashen Watch (5)
  { id: 'pz_aw_sluice', locationId: 'ashen_watch', title: 'Tide-Gate Counterweight', mechanic: 'Raise submerged sluice gate via counterweight', status: 'planned' },
  { id: 'pz_aw_manifest', locationId: 'ashen_watch', title: 'Sunken Caravan Lockbox', mechanic: 'Read soaked manifest clues for dial code', status: 'planned' },
  { id: 'pz_aw_mirror', locationId: 'ashen_watch', title: 'Twin Watchtower Mirrors', mechanic: 'Bounce dawn beacon across broken bridge', status: 'planned' },
  { id: 'pz_aw_bridge', locationId: 'ashen_watch', title: 'Collapsing Bridge Dash', mechanic: 'Timing run across sinking viaduct spans', status: 'planned' },
  { id: 'pz_aw_chain', locationId: 'ashen_watch', title: 'Submerged Anchor Winch', mechanic: 'Gravity hold + ember pull on chain', coopTag: 'mota', status: 'planned' },

  // 4. Elderwood (6)
  { id: 'pz_ew_echo', locationId: 'elderwood_basin', title: 'Hollow-Tree Echo Hunt', mechanic: 'Track directional resonance through fog', status: 'planned' },
  { id: 'pz_ew_siphon', locationId: 'elderwood_basin', title: 'Aqueduct Siphon Redirect', mechanic: 'Divert river into Hollowed Cisterns below', status: 'planned' },
  { id: 'pz_ew_rootbind', locationId: 'elderwood_basin', title: 'Root-Bind Purification', mechanic: 'Purify corrupted sap pools', coopTag: 'chawn', status: 'planned' },
  { id: 'pz_ew_prism', locationId: 'elderwood_basin', title: 'Canopy Sunbeam Prism', mechanic: 'Pivot sunlit mirrors under forest canopy', status: 'planned' },
  { id: 'pz_ew_sundial', locationId: 'elderwood_basin', title: 'Ancient Stone-Ring Dial', mechanic: 'Rotate mossy rings to solstice mark', status: 'planned' },
  { id: 'pz_ew_totems', locationId: 'elderwood_basin', title: 'Triple-Totem Break', mechanic: 'Shatter 3 synchronized grove totems', coopTag: 'coop3', status: 'planned' },

  // 5. Ironcrag Quarry (6)
  { id: 'pz_iq_elevator', locationId: 'ironcrag_quarry', title: 'Ore-Basket Counterweight', mechanic: 'Load ore carts to drop cliffside lift', status: 'planned' },
  { id: 'pz_iq_tracks', locationId: 'ironcrag_quarry', title: 'Blast-Cart Switchboard', mechanic: 'Route rail charge to collapsed shaft', status: 'planned' },
  { id: 'pz_iq_furnace', locationId: 'ironcrag_quarry', title: 'Smelting Furnace Pressure', mechanic: 'Balance 3 valve vents by gauge color', status: 'planned' },
  { id: 'pz_iq_crane', locationId: 'ironcrag_quarry', title: 'Siege Crane Alignment', mechanic: 'Swing boom to bridge broken rampart', status: 'planned' },
  { id: 'pz_iq_powder', locationId: 'ironcrag_quarry', title: 'Sealed Powder Vault', mechanic: 'Infer numeric glyph from foreman logbooks', status: 'planned' },
  { id: 'pz_iq_portcullis', locationId: 'ironcrag_quarry', title: 'Twin Portcullis Sync', mechanic: 'Hold 3 siege levers across quarry walls', coopTag: 'coop3', status: 'planned' },

  // 6. Starspire Observatory (6)
  { id: 'pz_so_astrolabe', locationId: 'starspire_observatory', title: '3-Ring Brass Astrolabe', mechanic: 'Align rings using Capital Library chart', status: 'prototype' },
  { id: 'pz_so_pendulum', locationId: 'starspire_observatory', title: 'Gravitational Pendulum', mechanic: 'Stabilize erratic void pendulum swing', coopTag: 'mota', status: 'planned' },
  { id: 'pz_so_lens', locationId: 'starspire_observatory', title: 'Starlight Lens Array', mechanic: 'Focus sea-cliff beam onto rotunda dome', status: 'planned' },
  { id: 'pz_so_constell', locationId: 'starspire_observatory', title: 'Star Vault Floor Path', mechanic: 'Walk constellations matching north sky', status: 'planned' },
  { id: 'pz_so_barometer', locationId: 'starspire_observatory', title: 'Barometer Pressure Organ', mechanic: 'Play gale chord read from tower dial', status: 'planned' },
  { id: 'pz_so_eclipse', locationId: 'starspire_observatory', title: 'Eclipse Orbital Anchor', mechanic: 'Hold 3 astrolabe pylons simultaneously', coopTag: 'coop3', status: 'planned' },

  // 7. Sorrowmere Marshes (5)
  { id: 'pz_sm_drain', locationId: 'sorrowmere_marshes', title: 'Belltower Flood Drain', mechanic: 'Sequence 4 submerged weir gates', status: 'planned' },
  { id: 'pz_sm_ferry', locationId: 'sorrowmere_marshes', title: 'Lantern-Ferry Mooring', mechanic: 'Re-light dock beacons in drowned route order', status: 'planned' },
  { id: 'pz_sm_nave', locationId: 'sorrowmere_marshes', title: 'Drowned Nave Chime', mechanic: 'Toll roof-bells matching sunken altar echo', status: 'planned' },
  { id: 'pz_sm_apothecary', locationId: 'sorrowmere_marshes', title: 'Plague Distillation Riddle', mechanic: 'Combine marsh reeds from ledger formula', status: 'planned' },
  { id: 'pz_sm_fog', locationId: 'sorrowmere_marshes', title: 'Fog-Mirror Causeway', mechanic: 'Follow epitaph reflections through mist', status: 'planned' },

  // 8. Aurelion Capital (6)
  { id: 'pz_ac_library', locationId: 'aurelion_capital', title: 'Library Book-Weight Lock', mechanic: 'Place indexed tomes by royal chronology', status: 'prototype' },
  { id: 'pz_ac_hospital', locationId: 'aurelion_capital', title: 'Azure Cross Refraction', mechanic: 'Cleanse ward sigil beneath hospital dome', coopTag: 'chawn', status: 'prototype' },
  { id: 'pz_ac_cathedral', locationId: 'aurelion_capital', title: 'Twin-Organ Harmonic Vault', mechanic: 'Mirror hymnal notes across nave apse', status: 'planned' },
  { id: 'pz_ac_manor', locationId: 'aurelion_capital', title: 'Noble Family-Tree Doors', mechanic: 'Order dynasty portraits to unseal archive', status: 'planned' },
  { id: 'pz_ac_market', locationId: 'aurelion_capital', title: 'Stolen-Weights Balance', mechanic: 'Solve merchant scale discrepancy for vault', status: 'planned' },
  { id: 'pz_ac_triad', locationId: 'aurelion_capital', title: 'Royal Seal 3-Pillar Triad', mechanic: 'Activate 3 outer court pillars together', coopTag: 'coop3', status: 'planned' },

  // 9. Hollowed Cisterns (5)
  { id: 'pz_hc_hydraulic', locationId: 'hollowed_cisterns', title: 'Hydraulic Lock Series', mechanic: 'Uses water level shifted in Elderwood', status: 'planned' },
  { id: 'pz_hc_arches', locationId: 'hollowed_cisterns', title: 'Stepping-Arch Buoyancy', mechanic: 'Lower counter-flood arches across river', status: 'planned' },
  { id: 'pz_hc_turbine', locationId: 'hollowed_cisterns', title: 'Ancient Turbine Gears', mechanic: 'Mesh 3 bronze gears with salvaged teeth', status: 'planned' },
  { id: 'pz_hc_pitch', locationId: 'hollowed_cisterns', title: 'Water-Pitch Cistern Lock', mechanic: 'Match drip cadence to cavern acoustics', status: 'planned' },
  { id: 'pz_hc_sunseal', locationId: 'hollowed_cisterns', title: 'Forgotten Temple Sun-Seal', mechanic: 'Direct skylight shaft onto river altar', status: 'prototype' },

  // 10. Shattered Citadel (6)
  { id: 'pz_sc_prison', locationId: 'shattered_citadel', title: 'Cellblock Pulley Maze', mechanic: 'Chain cell levers to free royal guard', status: 'prototype' },
  { id: 'pz_sc_rampart', locationId: 'shattered_citadel', title: 'Dual-Rampart Shield Advance', mechanic: '3-hero moving cover across volley lane', coopTag: 'coop3', status: 'planned' },
  { id: 'pz_sc_statues', locationId: 'shattered_citadel', title: 'Bloodline Statue Alignment', mechanic: 'Rotate monarchs using clues from 3 regions', status: 'planned' },
  { id: 'pz_sc_pendulum', locationId: 'shattered_citadel', title: 'Abyssal Pendulum Gauntlet', mechanic: 'Phase-dodge timing through spire clockwork', status: 'planned' },
  { id: 'pz_sc_choir', locationId: 'shattered_citadel', title: 'Choir of Ash Resonance', mechanic: 'Silence discordant spires before gate opens', status: 'planned' },
  { id: 'pz_sc_triple', locationId: 'shattered_citadel', title: 'Throne Pre-Boss Anchor', mechanic: 'Break 3 abyssal tethers synchronously', coopTag: 'coop3', status: 'planned' },

  // Legendary Cross-Region Chains (6)
  { id: 'pz_lg_sura', locationId: 'legendary', title: "The Sura's Lost Oath", mechanic: '5-stone vow trail spanning Courtyard to Citadel', coopTag: 'laringa', status: 'planned' },
  { id: 'pz_lg_byakko', locationId: 'legendary', title: "Byakko's Dormant Lineage", mechanic: 'Unseal 4 ancient tiger spirit cairns', coopTag: 'byakko', status: 'planned' },
  { id: 'pz_lg_architect', locationId: 'legendary', title: "Architect's Fifth Blueprint", mechanic: 'Assemble torn drafts from 4 major halls', status: 'planned' },
  { id: 'pz_lg_floodbell', locationId: 'legendary', title: 'Bell of the First Flood', mechanic: 'Unravel dike sabotage between Village & Marsh', status: 'planned' },
  { id: 'pz_lg_crowns', locationId: 'legendary', title: 'The Three Crowns Cipher', mechanic: 'Cross-reference royal seals across capital vaults', status: 'planned' },
  { id: 'pz_lg_vault', locationId: 'legendary', title: 'Hidden Vault of Aurelion', mechanic: 'Ultimate secret unlocked by Tier 4 Village Archivist', status: 'planned' },
];

export const AURELION_BOSSES: readonly AurelionBossDef[] = [
  { id: 'boss_toll', name: 'The Toll-Bridge Executioner', locationId: 'ashen_watch', tier: 'mini_boss', phases: 2, status: 'planned', signatureMechanic: 'Sweeping bridge lane charges over collapsing spans' },
  { id: 'boss_briar', name: 'Briarheart Matriarch', locationId: 'elderwood_basin', tier: 'mini_boss', phases: 2, status: 'planned', signatureMechanic: 'Chawn purifies sap pools while Laringa shatters bark armor' },
  { id: 'boss_korvath', name: 'Foreman Korvath, The Ironbound', locationId: 'ironcrag_quarry', tier: 'mini_boss', phases: 2, status: 'planned', signatureMechanic: 'Swinging ore cranes & furnace vents; Mota pulls shield plates' },
  { id: 'boss_bellkeeper', name: 'Bellkeeper of Sorrowmere', locationId: 'sorrowmere_marshes', tier: 'mini_boss', phases: 2, status: 'planned', signatureMechanic: 'Sonic bell rings dodged across staggered flood depths' },
  { id: 'boss_astrolabe', name: 'Astrolabe Construct V-09', locationId: 'starspire_observatory', tier: 'mini_boss', phases: 2, status: 'planned', signatureMechanic: 'Rotating orbital rings shift gravity & laser sweeps' },
  { id: 'boss_leviathan', name: 'Leviathan of the Cistern', locationId: 'hollowed_cisterns', tier: 'mini_boss', phases: 2, status: 'planned', signatureMechanic: 'Subterranean river ambushes between arched piers' },
  { id: 'boss_vaelor', name: 'High Regent Vaelor, The Hollow Crown', locationId: 'shattered_citadel', tier: 'regional_boss', phases: 3, status: 'planned', signatureMechanic: 'P1 Royal Duelist · P2 Eclipse Fracture (3-hero counters) · P3 Abyssal Sovereign ring collapse' },
];

export interface CellCoord {
  cx: number;
  cz: number;
  key: string;
}

export function getCellCoord(x: number, z: number): CellCoord {
  const cx = Math.floor((x - AURELION_WORLD_BOUNDS.minX) / AURELION_CELL_SIZE);
  const cz = Math.floor((z - AURELION_WORLD_BOUNDS.minZ) / AURELION_CELL_SIZE);
  const clampedX = Math.max(0, Math.min(AURELION_GRID_COUNT - 1, cx));
  const clampedZ = Math.max(0, Math.min(AURELION_GRID_COUNT - 1, cz));
  return { cx: clampedX, cz: clampedZ, key: `${clampedX}_${clampedZ}` };
}

export function getCellCenter(cx: number, cz: number): { x: number; z: number } {
  return {
    x: AURELION_WORLD_BOUNDS.minX + (cx + 0.5) * AURELION_CELL_SIZE,
    z: AURELION_WORLD_BOUNDS.minZ + (cz + 0.5) * AURELION_CELL_SIZE,
  };
}

export type StreamRing = 'active' | 'mid' | 'far';

export function getLocationStreamRing(
  loc: AurelionLocationDef,
  px: number,
  pz: number
): StreamRing {
  const edgeDist = Math.max(0, Math.hypot(px - loc.centerX, pz - loc.centerZ) - loc.radiusM);
  if (edgeDist <= AURELION_ACTIVE_RING_M) return 'active';
  if (edgeDist <= AURELION_MID_RING_M) return 'mid';
  return 'far';
}

export function findNearestAurelionLocation(x: number, z: number): AurelionLocationDef {
  let best = AURELION_LOCATIONS[0];
  let bestScore = Infinity;
  for (const loc of AURELION_LOCATIONS) {
    if (loc.id === 'hollowed_cisterns') continue; // Subterranean — match by Y explicitly
    const edgeDist = Math.hypot(x - loc.centerX, z - loc.centerZ) - loc.radiusM;
    if (edgeDist < bestScore) {
      bestScore = edgeDist;
      best = loc;
    }
  }
  return best;
}

export function getAurelionRegionLabel(x: number, y: number, z: number): AurelionLocationDef | null {
  if (y < -28 && z > 2050 && z < 2920 && x > -950 && x < 100) {
    return AURELION_LOCATIONS.find((l) => l.id === 'hollowed_cisterns') ?? null;
  }
  for (const loc of AURELION_LOCATIONS) {
    if (loc.id === 'hollowed_cisterns') continue;
    if (Math.hypot(x - loc.centerX, z - loc.centerZ) <= loc.radiusM) {
      return loc;
    }
  }
  // Along Pilgrim's Road corridor between City Entrance and Forgotten Village
  if (z > 68 && z < 2000 && Math.abs(x - pilgrimRoadCenterX(z)) < 55) {
    return AURELION_LOCATIONS.find((l) => l.id === 'ashen_watch') ?? null;
  }
  return null;
}

/** Smooth continuous X center of the physical Pilgrim's Road from City Entrance (0,68) to Forgotten Village (-450, 2000). */
export function pilgrimRoadCenterX(z: number): number {
  if (z <= 68) return 0;
  if (z >= 2000) return -450;
  const t = (z - 68) / (2000 - 68);
  // Smooth ease + gentle S-curve through Ashen Watch (-50, 1150)
  const base = -450 * (t * t * (3 - 2 * t));
  const sway = Math.sin(t * Math.PI * 2) * 32;
  return base + sway;
}

/** Pure Spatial Hash Grid for O(1) cell-bucketed collider & entity lookups. */
export class SpatialHashGrid<T> {
  private buckets = new Map<string, T[]>();

  constructor(private readonly cellSize = AURELION_CELL_SIZE) {}

  private key(cx: number, cz: number): string {
    return `${cx}_${cz}`;
  }

  public insertBox(minX: number, maxX: number, minZ: number, maxZ: number, item: T): void {
    const x0 = Math.floor(minX / this.cellSize);
    const x1 = Math.floor(maxX / this.cellSize);
    const z0 = Math.floor(minZ / this.cellSize);
    const z1 = Math.floor(maxZ / this.cellSize);
    for (let cx = x0; cx <= x1; cx++) {
      for (let cz = z0; cz <= z1; cz++) {
        const k = this.key(cx, cz);
        let list = this.buckets.get(k);
        if (!list) {
          list = [];
          this.buckets.set(k, list);
        }
        list.push(item);
      }
    }
  }

  public queryRadius(x: number, z: number, radius: number): T[] {
    const x0 = Math.floor((x - radius) / this.cellSize);
    const x1 = Math.floor((x + radius) / this.cellSize);
    const z0 = Math.floor((z - radius) / this.cellSize);
    const z1 = Math.floor((z + radius) / this.cellSize);
    const seen = new Set<T>();
    const out: T[] = [];
    for (let cx = x0; cx <= x1; cx++) {
      for (let cz = z0; cz <= z1; cz++) {
        const list = this.buckets.get(this.key(cx, cz));
        if (!list) continue;
        for (const item of list) {
          if (!seen.has(item)) {
            seen.add(item);
            out.push(item);
          }
        }
      }
    }
    return out;
  }

  public get bucketCount(): number {
    return this.buckets.size;
  }
}
