import { pilgrimRoadCenterX } from './worldRegistry';

/**
 * FORGOTTEN VILLAGE & ASHEN WATCH — PLAYABLE LAYOUT (PHASE 1)
 *
 * Implements the approved Forgotten Village requirements:
 *   - Exactly 48 varied buildings across 6 interconnected organic districts
 *   - NO conventional central hub / town square
 *   - Meaningful purpose for every building (NPC, story clue, shelter, puzzle, craft, or vault)
 *   - Evolving Hollowspring Survivor Shelter (Tier 1..4, 10 -> 38 survivors)
 *   - Underground Bellcrypt Catacombs linking to Hollowed Cisterns
 *   - Continuous physical Pilgrim's Road & Ashen Watch causeway from City Entrance (0, 68)
 *
 * Pure data & terrain math (zero Three.js imports).
 */

export type VillageDistrictId =
  | 'gateward'
  | 'hearthwood'
  | 'ironbark'
  | 'hollowspring'
  | 'lantern_market'
  | 'bellcrypt';

export interface VillageDistrictDef {
  id: VillageDistrictId;
  name: string;
  elevationY: number;
  count: number;
  accentHex: string;
  description: string;
  entryX: number;
  entryZ: number;
}

export type VillageRoofStyle = 'gable' | 'hip' | 'shed' | 'vault' | 'tower' | 'ruined';

export interface VillageBuildingDef {
  id: string;
  name: string;
  district: VillageDistrictId;
  x: number;
  z: number;
  w: number;
  d: number;
  floorY: number;
  wallH: number;
  roofStyle: VillageRoofStyle;
  wallHex: number;
  roofHex: number;
  enterable: boolean;
  purpose: string;
  linkedPuzzleId?: string;
  residentNpc?: string;
  shelterUpgradeTier?: number; // Appears repaired/lit when shelter >= tier
  subterranean?: boolean;
}

export interface AurelionInteractable {
  id: string;
  kind: 'waystone' | 'puzzle' | 'rescue' | 'clue' | 'hatch';
  locationId: 'forgotten_village' | 'ashen_watch' | 'hollowed_cisterns';
  label: string;
  hint: string;
  x: number;
  y: number;
  z: number;
  radius: number;
  color: number;
  puzzleId?: string;
  survivorsGained?: number;
  stepKey?: string;
  teleportTarget?: { x: number; y: number; z: number; yaw: number };
}

export const FORGOTTEN_VILLAGE_CENTER = { x: -450, z: 2450 } as const;

export const VILLAGE_DISTRICTS: readonly VillageDistrictDef[] = [
  { id: 'gateward', name: 'Gateward Switchbacks', elevationY: 12, count: 7, accentHex: '#e07a5f', description: 'Fortified northern switchback lanes guarding the Pilgrim Road.', entryX: -450, entryZ: 2145 },
  { id: 'hearthwood', name: 'Hearthwood Lane', elevationY: 18, count: 10, accentHex: '#ffd268', description: 'Terraced eastern homes, Village School, and quiet lantern alleys.', entryX: -320, entryZ: 2310 },
  { id: 'ironbark', name: 'Ironbark Terraces', elevationY: 26, count: 9, accentHex: '#d97742', description: 'Stepped western smithies, carpenter mill, and stone artisan yards.', entryX: -610, entryZ: 2340 },
  { id: 'hollowspring', name: 'Hollowspring Sanctuary', elevationY: 32, count: 8, accentHex: '#67b89c', description: 'High-walled survivor refuge evolving across 4 earned restoration tiers.', entryX: -440, entryZ: 2600 },
  { id: 'lantern_market', name: 'Old Lantern Market Alley', elevationY: 16, count: 7, accentHex: '#f4a261', description: 'Narrow winding ravine of awnings, bridges, inn, and smuggler cellar.', entryX: -475, entryZ: 2430 },
  { id: 'bellcrypt', name: 'Bellcrypt Overlook & Catacombs', elevationY: 46, count: 7, accentHex: '#93c5fd', description: 'Cracked ridge chapel above subterranean vaulted catacombs.', entryX: -490, entryZ: 2770 },
];

type RawB = [
  id: string,
  name: string,
  district: VillageDistrictId,
  x: number,
  z: number,
  w: number,
  d: number,
  wallH: number,
  roofStyle: VillageRoofStyle,
  enterable: boolean,
  purpose: string,
  extra?: Partial<Pick<VillageBuildingDef, 'linkedPuzzleId' | 'residentNpc' | 'shelterUpgradeTier' | 'subterranean' | 'floorY' | 'wallHex' | 'roofHex'>>
];

const DISTRICT_Y: Record<VillageDistrictId, number> = {
  gateward: 12,
  hearthwood: 18,
  ironbark: 26,
  hollowspring: 32,
  lantern_market: 16,
  bellcrypt: 46,
};

const DISTRICT_PALETTE: Record<VillageDistrictId, [number, number]> = {
  gateward: [0x5a5650, 0x3b332d],
  hearthwood: [0x706455, 0x5c3626],
  ironbark: [0x4c4a4e, 0x2e3138],
  hollowspring: [0x6e6c67, 0x35494a],
  lantern_market: [0x685746, 0x6b3a24],
  bellcrypt: [0x464854, 0x262936],
};

// 48 carefully spaced, non-overlapping buildings (NO central hub square!)
const RAW_BUILDINGS: RawB[] = [
  // A. Gateward Switchbacks (7)
  ['fv_gw_01', 'North Gatehouse', 'gateward', -450, 2120, 14, 10, 6.2, 'tower', true, 'Controls road gate from Ashen Watch', { residentNpc: 'Watchman Orv' }],
  ['fv_gw_02', 'Supply Toll Booth', 'gateward', -418, 2145, 9, 8, 4.4, 'shed', true, 'Holds evacuation wagon manifests'],
  ['fv_gw_03', 'Stone Stables', 'gateward', -484, 2152, 13, 9, 4.8, 'gable', true, 'Abandoned scout mounts & fodder cache'],
  ['fv_gw_04', 'Cart Repair Shed', 'gateward', -428, 2188, 10, 8, 4.2, 'shed', false, 'Spare iron wheel rims for shelter repairs'],
  ['fv_gw_05', 'Refugee Flat North', 'gateward', -476, 2196, 11, 9, 5.2, 'gable', true, 'Temporary bunkhouse for arriving travelers'],
  ['fv_gw_06', 'Refugee Flat West', 'gateward', -508, 2224, 11, 9, 5.0, 'hip', true, 'Contains torn letter pointing to Sorrowmere'],
  ['fv_gw_07', 'Signal Watchtower', 'gateward', -404, 2222, 8, 8, 8.5, 'tower', false, 'High lantern post warning of Ash Hounds'],

  // B. Hearthwood Lane (10)
  ['fv_hw_01', 'Village School', 'hearthwood', -338, 2285, 16, 12, 5.6, 'gable', true, 'Houses the School Ledger Cipher puzzle', { linkedPuzzleId: 'pz_fv_ledger', residentNpc: 'Archivist Ren' }],
  ['fv_hw_02', 'Apothecary Cottage', 'hearthwood', -300, 2292, 11, 9, 4.8, 'hip', true, 'Herb drying loft & Elderwood tonic clues'],
  ['fv_hw_03', "Baker's Hearth", 'hearthwood', -362, 2328, 12, 10, 4.8, 'gable', true, 'Shared ovens feeding returning survivors'],
  ['fv_hw_04', "Weaver's Loft", 'hearthwood', -316, 2340, 11, 9, 5.5, 'gable', true, 'Hanging banner eaves for Wind-Chime sequence', { linkedPuzzleId: 'pz_fv_chimes' }],
  ['fv_hw_05', 'Alder House', 'hearthwood', -280, 2350, 10, 9, 4.9, 'hip', true, "Portrait fragment #1 for Founder's Chain", { linkedPuzzleId: 'pz_fv_heirloom' }],
  ['fv_hw_06', 'Lanternmaker Home', 'hearthwood', -358, 2380, 10, 9, 4.6, 'gable', false, 'Supplies storm-proof wicks for village roads'],
  ['fv_hw_07', 'Miller Residence', 'hearthwood', -320, 2392, 11, 10, 5.0, 'hip', true, 'Keeps grain ration tally from fall night'],
  ['fv_hw_08', 'Scribe Garret', 'hearthwood', -276, 2404, 9, 9, 5.4, 'tower', true, 'Star-map rubric hinting at Observatory'],
  ['fv_hw_09', 'Moss-Roof Cottage', 'hearthwood', -348, 2436, 10, 9, 4.5, 'ruined', true, "Portrait fragment #2 for Founder's Chain", { linkedPuzzleId: 'pz_fv_heirloom' }],
  ['fv_hw_10', 'East Ridge Shrine House', 'hearthwood', -296, 2450, 10, 10, 5.2, 'hip', true, 'Memorial altar honoring evacuation scouts'],

  // C. Ironbark Terraces (9)
  ['fv_ib_01', 'Master Forge', 'ironbark', -592, 2292, 16, 12, 5.8, 'shed', true, 'Tempering hearth unlocked at Shelter Tier 2', { residentNpc: 'Smith Torin', shelterUpgradeTier: 2 }],
  ['fv_ib_02', 'Armourer Workshop', 'ironbark', -632, 2306, 12, 10, 5.2, 'gable', true, 'Shield-riveting bench & Ironcrag ore samples'],
  ['fv_ib_03', 'Tannery Shed', 'ironbark', -572, 2340, 11, 9, 4.4, 'shed', false, 'Cured hides for cloak & boot repairs'],
  ['fv_ib_04', "Carpenter's Mill", 'ironbark', -620, 2358, 14, 10, 5.2, 'gable', true, 'Refines Elderwood timber for shelter roofs', { shelterUpgradeTier: 2 }],
  ['fv_ib_05', "Mason's Yard Office", 'ironbark', -660, 2368, 10, 9, 4.8, 'hip', true, 'Quarry blueprints pointing to Ironcrag cranes'],
  ['fv_ib_06', 'Relic Appraiser', 'ironbark', -590, 2398, 10, 9, 5.0, 'gable', true, 'Examines recovered aurelion shards & seals'],
  ['fv_ib_07', 'Cooper Dwelling', 'ironbark', -642, 2418, 10, 9, 4.6, 'gable', false, 'Builds counterweight casks for Market Alley'],
  ['fv_ib_08', 'Smelter Bunkhouse', 'ironbark', -598, 2448, 12, 9, 5.0, 'hip', true, "Portrait fragment #3 for Founder's Chain", { linkedPuzzleId: 'pz_fv_heirloom' }],
  ['fv_ib_09', 'Ore Storehouse', 'ironbark', -652, 2468, 13, 10, 5.2, 'shed', false, 'Secured ingot reserves fed by Ironcrag'],

  // D. Hollowspring Sanctuary — Evolving Survivor Shelter (8)
  ['fv_hs_01', 'Survivor Shelter Hall', 'hollowspring', -442, 2592, 22, 15, 7.2, 'vault', true, 'Main refuge growing from 10 to 38 survivors', { residentNpc: 'Elder Mara', shelterUpgradeTier: 1 }],
  ['fv_hs_02', 'Infirmary Wing', 'hollowspring', -404, 2588, 14, 11, 5.4, 'hip', true, 'Active triage ward (Chawn questline)', { residentNpc: 'Sister Lin', linkedPuzzleId: 'pz_fv_aqueduct', shelterUpgradeTier: 2 }],
  ['fv_hs_03', 'Sanctuary Dining Hall', 'hollowspring', -482, 2600, 14, 11, 5.4, 'gable', true, 'Warm hearth & feast buffs at Tier 3', { shelterUpgradeTier: 3 }],
  ['fv_hs_04', 'Pantry Vault', 'hollowspring', -410, 2642, 10, 9, 4.8, 'vault', false, 'Stores grain & herbs collected on rescues'],
  ['fv_hs_05', "Elder's Study", 'hollowspring', -452, 2648, 12, 10, 5.8, 'hip', true, 'Village charter & Royal Seal lore archive'],
  ['fv_hs_06', 'Orphanage Quarter', 'hollowspring', -494, 2646, 12, 10, 5.0, 'gable', true, 'Shelters children rescued from Ashen Watch'],
  ['fv_hs_07', 'East Bunk Annex', 'hollowspring', -416, 2684, 13, 9, 5.2, 'gable', true, 'Opens beds for survivors #21–30', { shelterUpgradeTier: 3 }],
  ['fv_hs_08', 'West Bunk Annex', 'hollowspring', -476, 2688, 13, 9, 5.2, 'gable', true, 'Opens beds for survivors #31–38', { shelterUpgradeTier: 4 }],

  // E. Old Lantern Market Alley (7) — Narrow winding ravine
  ['fv_lm_01', 'Lantern & Tea Inn', 'lantern_market', -474, 2368, 14, 10, 5.8, 'gable', true, 'Rumor board & safe rest lantern', { residentNpc: 'Scout Pip' }],
  ['fv_lm_02', 'Provisioner Stall', 'lantern_market', -442, 2394, 9, 7, 3.9, 'shed', false, 'Reopens trade rations at Shelter Tier 2', { shelterUpgradeTier: 2 }],
  ['fv_lm_03', "Smuggler's Cellar", 'lantern_market', -504, 2426, 11, 10, 4.8, 'vault', true, 'Barrel-weight puzzle & Cistern hatch', { linkedPuzzleId: 'pz_fv_smuggler', residentNpc: 'Smuggler Vex' }],
  ['fv_lm_04', 'Seed Trader Shop', 'lantern_market', -446, 2448, 9, 8, 4.2, 'shed', false, 'Supplies marsh-resistant crops from Elderwood'],
  ['fv_lm_05', 'Clothier Archway', 'lantern_market', -486, 2480, 10, 8, 4.8, 'hip', false, 'Bridges narrow ravine between east & west'],
  ['fv_lm_06', 'Shuttered Spice Booth', 'lantern_market', -440, 2498, 9, 7, 3.8, 'shed', false, 'Holds hidden coin ledger clue'],
  ['fv_lm_07', 'Lamp Oil Depot', 'lantern_market', -512, 2514, 10, 8, 4.4, 'shed', false, 'Feeds street lanterns lit at Shelter Tier 3', { shelterUpgradeTier: 3 }],

  // F. Bellcrypt Overlook & Underground Catacombs (7: 4 surface + 3 subterranean!)
  ['fv_bc_01', 'Shattered Chapel', 'bellcrypt', -490, 2766, 16, 12, 7.6, 'ruined', true, 'Acoustic nave overlooking the fallen valley'],
  ['fv_bc_02', 'Overlook Bell Tower', 'bellcrypt', -454, 2770, 9, 9, 12.0, 'tower', false, 'Inscribed chime sighting line to Starspire'],
  ['fv_bc_03', 'Cryptkeeper Lodge', 'bellcrypt', -532, 2774, 11, 9, 4.8, 'hip', true, 'Holds Catacomb descent key & oil flasks'],
  ['fv_bc_04', 'Ossuary Gatehouse', 'bellcrypt', -492, 2816, 12, 9, 5.8, 'vault', true, 'Surface stair descending to Bellcrypt Catacombs'],
  ['fv_bc_05', 'Catacomb Nave (Sub)', 'bellcrypt', -490, 2738, 22, 16, 6.2, 'vault', true, 'Vaulted hall housing the 3-Bell Harmony puzzle', { subterranean: true, floorY: -35, linkedPuzzleId: 'pz_fv_bells' }],
  ['fv_bc_06', 'Cistern Link Vault (Sub)', 'bellcrypt', -450, 2738, 14, 12, 5.6, 'vault', true, 'Connects Forgotten Village to Hollowed Cisterns', { subterranean: true, floorY: -35 }],
  ['fv_bc_07', 'Reliquary Tomb (Sub)', 'bellcrypt', -530, 2738, 14, 12, 5.4, 'vault', true, 'Ancient founder tomb unlocked by Heirloom Chain', { subterranean: true, floorY: -35, linkedPuzzleId: 'pz_fv_heirloom' }],
];

export const FORGOTTEN_VILLAGE_BUILDINGS: readonly VillageBuildingDef[] = RAW_BUILDINGS.map(
  ([id, name, district, x, z, w, d, wallH, roofStyle, enterable, purpose, extra]) => {
    const [wallHex, roofHex] = DISTRICT_PALETTE[district];
    return {
      id,
      name,
      district,
      x,
      z,
      w,
      d,
      floorY: extra?.floorY ?? DISTRICT_Y[district],
      wallH,
      roofStyle,
      wallHex: extra?.wallHex ?? wallHex,
      roofHex: extra?.roofHex ?? roofHex,
      enterable,
      purpose,
      linkedPuzzleId: extra?.linkedPuzzleId,
      residentNpc: extra?.residentNpc,
      shelterUpgradeTier: extra?.shelterUpgradeTier,
      subterranean: extra?.subterranean,
    };
  }
);

/** All interactive points across Ashen Watch, Forgotten Village & Catacombs. */
export const AURELION_INTERACTABLES: readonly AurelionInteractable[] = [
  // Waystone Beacons
  { id: 'int_ws_aw', kind: 'waystone', locationId: 'ashen_watch', label: 'Activate Causeway Waystone', hint: 'E · Fast Travel Node', x: -50, y: 2.0, z: 1140, radius: 4.0, color: 0x60b6ff },
  { id: 'int_ws_fv', kind: 'waystone', locationId: 'forgotten_village', label: 'Activate Gateward Waystone', hint: 'E · Forgotten Village', x: -450, y: 12, z: 2145, radius: 4.2, color: 0xffd268 },
  { id: 'int_ws_hc', kind: 'waystone', locationId: 'hollowed_cisterns', label: 'Activate Aquifer Waystone', hint: 'E · Underground Link', x: -485, y: -35, z: 2740, radius: 4.2, color: 0x38bdf8 },

  // Rescue Missions (raise Survivor count from 10 base -> 38 full shelter!)
  { id: 'res_aw_convoy', kind: 'rescue', locationId: 'ashen_watch', label: 'Rescue Stranded Caravan', hint: 'E · +8 Survivors → Tier 2', x: -42, y: 2.0, z: 1168, radius: 4.2, color: 0x67b89c, survivorsGained: 8 },
  { id: 'res_fv_stables', kind: 'rescue', locationId: 'forgotten_village', label: 'Aid Wounded Scouts', hint: 'E · +6 Survivors', x: -484, y: 12, z: 2162, radius: 3.8, color: 0x67b89c, survivorsGained: 6 },
  { id: 'res_fv_ironbark', kind: 'rescue', locationId: 'forgotten_village', label: 'Free Trapped Artisans', hint: 'E · +6 Survivors → Tier 3', x: -618, y: 26, z: 2370, radius: 4.0, color: 0x67b89c, survivorsGained: 6 },
  { id: 'res_fv_chapel', kind: 'rescue', locationId: 'forgotten_village', label: 'Escort Chapel Kin', hint: 'E · +8 Survivors → Tier 4', x: -490, y: 46, z: 2778, radius: 4.0, color: 0x67b89c, survivorsGained: 8 },

  // Puzzle 1: School Ledger Cipher
  { id: 'pz_fv_ledger_desk', kind: 'puzzle', locationId: 'forgotten_village', puzzleId: 'pz_fv_ledger', stepKey: 'ledger_done', label: 'Decode School Ledger Cipher', hint: 'E · Puzzle 1/6 (Hearthwood)', x: -338, y: 18, z: 2295, radius: 3.8, color: 0xffd268 },

  // Puzzle 2: Smuggler's Barrel Lift
  { id: 'pz_fv_smuggler_cask', kind: 'puzzle', locationId: 'forgotten_village', puzzleId: 'pz_fv_smuggler', stepKey: 'barrel_done', label: 'Balance Smuggler Counterweight', hint: 'E · Puzzle 2/6 (Unseals Hatch)', x: -504, y: 16, z: 2436, radius: 3.8, color: 0xf4a261 },

  // Puzzle 3: Wind-Chime Rooftop Sequence (3 ordered chimes)
  { id: 'pz_fv_chime_1', kind: 'puzzle', locationId: 'forgotten_village', puzzleId: 'pz_fv_chimes', stepKey: 'chime_1', label: 'Strike Low Eave Chime (I)', hint: 'E · Order I → II → III', x: -324, y: 18, z: 2334, radius: 3.2, color: 0x93c5fd },
  { id: 'pz_fv_chime_2', kind: 'puzzle', locationId: 'forgotten_village', puzzleId: 'pz_fv_chimes', stepKey: 'chime_2', label: 'Strike Mid Eave Chime (II)', hint: 'E · Order I → II → III', x: -316, y: 18, z: 2334, radius: 3.2, color: 0x93c5fd },
  { id: 'pz_fv_chime_3', kind: 'puzzle', locationId: 'forgotten_village', puzzleId: 'pz_fv_chimes', stepKey: 'chime_3', label: 'Strike High Eave Chime (III)', hint: 'E · Order I → II → III', x: -308, y: 18, z: 2334, radius: 3.2, color: 0x93c5fd },

  // Puzzle 4: Shelter Aqueduct Valve
  { id: 'pz_fv_aqueduct_valve', kind: 'puzzle', locationId: 'forgotten_village', puzzleId: 'pz_fv_aqueduct', stepKey: 'valve_done', label: 'Turn Shelter Aqueduct Valve', hint: 'E · Puzzle 4/6 (Restores Infirmary)', x: -404, y: 32, z: 2600, radius: 3.8, color: 0x38bdf8 },

  // Puzzle 5: Catacomb 3-Bell Harmony
  { id: 'pz_fv_bell_a', kind: 'puzzle', locationId: 'hollowed_cisterns', puzzleId: 'pz_fv_bells', stepKey: 'bell_a', label: 'Ring Dawn Bell (1/3)', hint: 'E · 3-Hero Harmony / Solo Window', x: -498, y: -35, z: 2736, radius: 3.5, color: 0xa78bfa },
  { id: 'pz_fv_bell_b', kind: 'puzzle', locationId: 'hollowed_cisterns', puzzleId: 'pz_fv_bells', stepKey: 'bell_b', label: 'Ring Dusk Bell (2/3)', hint: 'E · 3-Hero Harmony / Solo Window', x: -490, y: -35, z: 2730, radius: 3.5, color: 0xa78bfa },
  { id: 'pz_fv_bell_c', kind: 'puzzle', locationId: 'hollowed_cisterns', puzzleId: 'pz_fv_bells', stepKey: 'bell_c', label: 'Ring Eclipse Bell (3/3)', hint: 'E · 3-Hero Harmony / Solo Window', x: -482, y: -35, z: 2736, radius: 3.5, color: 0xa78bfa },

  // Puzzle 6: Founder's Portrait Heirloom Chain (3 homes across districts)
  { id: 'pz_fv_heirloom_1', kind: 'clue', locationId: 'forgotten_village', puzzleId: 'pz_fv_heirloom', stepKey: 'heirloom_1', label: 'Inspect Alder House Portrait (I)', hint: 'E · Heirloom Chain (1/3)', x: -280, y: 18, z: 2360, radius: 3.5, color: 0xe8c474 },
  { id: 'pz_fv_heirloom_2', kind: 'clue', locationId: 'forgotten_village', puzzleId: 'pz_fv_heirloom', stepKey: 'heirloom_2', label: 'Inspect Moss-Roof Portrait (II)', hint: 'E · Heirloom Chain (2/3)', x: -348, y: 18, z: 2446, radius: 3.5, color: 0xe8c474 },
  { id: 'pz_fv_heirloom_3', kind: 'clue', locationId: 'forgotten_village', puzzleId: 'pz_fv_heirloom', stepKey: 'heirloom_3', label: 'Inspect Smelter Portrait (III)', hint: 'E · Heirloom Chain (3/3)', x: -598, y: 26, z: 2458, radius: 3.5, color: 0xe8c474 },

  // Physical Catacomb Hatches (bidirectional link between surface & Bellcrypt Catacombs!)
  { id: 'hatch_ossuary_down', kind: 'hatch', locationId: 'forgotten_village', label: 'Descend to Bellcrypt Catacombs', hint: 'E · Underground Vaults', x: -492, y: 46, z: 2806, radius: 3.8, color: 0x93c5fd, teleportTarget: { x: -490, y: -35, z: 2746, yaw: Math.PI } },
  { id: 'hatch_catacombs_up', kind: 'hatch', locationId: 'hollowed_cisterns', label: 'Climb to Bellcrypt Overlook', hint: 'E · Forgotten Village', x: -490, y: -35, z: 2748, radius: 3.8, color: 0x93c5fd, teleportTarget: { x: -492, y: 46, z: 2804, yaw: 0 } },
];

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/**
 * Continuous physical ground height for the expanded Aurelion southern basin
 * (Pilgrim's Road, Ashen Watch Causeway, Forgotten Village 6 terraced districts,
 * and subterranean Bellcrypt Catacombs). Returns null inside the legacy Vareth box
 * so existing TERRACE_ZONES keep 100% authority there.
 */
export function sampleAurelionGroundY(x: number, currentY: number, z: number): number | null {
  // Inside Bellcrypt Catacombs subterranean floor
  if (currentY < -18 && x > -565 && x < -420 && z > 2705 && z < 2765) {
    return -35;
  }

  // Keep legacy Vareth / Royal Palace zones untouched
  if (x >= -245 && x <= 168 && z >= -355 && z <= 70) {
    return null;
  }

  // Continuous Pilgrim's Road corridor from City Entrance (0, 68) -> Ashen Watch -> Forgotten Village (-450, 2120)
  if (z >= 66 && z <= 2120) {
    const roadX = pilgrimRoadCenterX(z);
    const distFromRoad = Math.abs(x - roadX);
    if (distFromRoad <= 34) {
      // Gently rise from y=0 at City Entrance to y=2 at Ashen Watch (z=1150) then y=12 at Gateward (z=2120)
      if (z <= 1150) {
        return smoothstep(68, 1150, z) * 2.0;
      }
      return 2.0 + smoothstep(1150, 2120, z) * 10.0;
    }
    if (distFromRoad <= 140) {
      const shoulder = smoothstep(34, 140, distFromRoad);
      const roadH = z <= 1150 ? smoothstep(68, 1150, z) * 2.0 : 2.0 + smoothstep(1150, 2120, z) * 10.0;
      return roadH - shoulder * 1.4 + Math.sin(x * 0.03 + z * 0.025) * 0.5 * shoulder;
    }
  }

  // Forgotten Village organic hillside terraces (6 distinct elevations, NO central hub!)
  if (x >= -780 && x <= -180 && z >= 2050 && z <= 2920) {
    // Base hillside slope rising southward from 12m (Gateward) to 46m (Bellcrypt Overlook)
    const northSouth = smoothstep(2130, 2760, z);
    let h = 12 + northSouth * 34;

    // Gentle east-west shaping across Hearthwood (18m) & Ironbark (26m)
    const westRise = smoothstep(-490, -610, x);
    const eastPlateau = smoothstep(-400, -320, x);
    if (z > 2240 && z < 2540) {
      const band = Math.sin(smoothstep(2240, 2540, z) * Math.PI);
      h = h * (1 - band * 0.45) + (16 + westRise * 10 + eastPlateau * 2) * (band * 0.45);
    }

    // Flatten district pads smoothly so doorways sit firmly on the ground
    for (const b of FORGOTTEN_VILLAGE_BUILDINGS) {
      if (b.subterranean) continue;
      const dx = Math.max(0, Math.abs(x - b.x) - b.w * 0.65);
      const dz = Math.max(0, Math.abs(z - b.z) - b.d * 0.65);
      const d = Math.hypot(dx, dz);
      if (d < 22) {
        const w = 1 - smoothstep(0, 22, d);
        h = h * (1 - w) + b.floorY * w;
      }
    }

    // Ensure Waystone pad stays clean
    const dw = Math.hypot(x - -450, z - 2145);
    if (dw < 18) {
      const w = 1 - smoothstep(0, 18, dw);
      h = h * (1 - w) + 12 * w;
    }

    return h;
  }

  return null;
}

/** Check whether any two non-subterranean buildings overlap (used by unit tests). */
export function findOverlappingVillageBuildings(): Array<[string, string]> {
  const overlaps: Array<[string, string]> = [];
  const surf = FORGOTTEN_VILLAGE_BUILDINGS.filter((b) => !b.subterranean);
  for (let i = 0; i < surf.length; i++) {
    for (let j = i + 1; j < surf.length; j++) {
      const a = surf[i];
      const b = surf[j];
      const sepX = Math.abs(a.x - b.x) - (a.w + b.w) * 0.5;
      const sepZ = Math.abs(a.z - b.z) - (a.d + b.d) * 0.5;
      if (sepX < 0 && sepZ < 0) {
        overlaps.push([a.id, b.id]);
      }
    }
  }
  return overlaps;
}
