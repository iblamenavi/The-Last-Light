import { FORGOTTEN_VILLAGE_BUILDINGS, type VillageBuildingDef } from './forgottenVillageLayout';

/**
 * Forgotten Village Architectural Variety & Environmental Storytelling Data
 *
 * Pure decoupled TypeScript (zero Three.js imports) — single source of truth
 * assigning all 48 existing buildings to 10 distinct dark-fantasy architectural
 * families, defining continuous village cobblestone paths (shared between 3D
 * ribbons and the interactive minimap), and generating meaningful non-overlapping
 * storytelling prop clusters.
 */

export type ArchitecturalFamily =
  | 'timber_framed'
  | 'stone_cottage'
  | 'merchant_house'
  | 'multi_storey'
  | 'blacksmith_workshop'
  | 'tavern_inn'
  | 'warehouse'
  | 'abandoned_ruin'
  | 'guard_structure'
  | 'landmark_special';

export const ARCHITECTURAL_FAMILIES: readonly ArchitecturalFamily[] = [
  'timber_framed',
  'stone_cottage',
  'merchant_house',
  'multi_storey',
  'blacksmith_workshop',
  'tavern_inn',
  'warehouse',
  'abandoned_ruin',
  'guard_structure',
  'landmark_special',
] as const;

export interface ArchitecturalSpec {
  family: ArchitecturalFamily;
  storeys: 1 | 2;
  hasChimney: boolean;
  hasBalcony: boolean;
  hasAwning: boolean;
  hasPorch: boolean;
  hasButtresses: boolean;
  hasHoist: boolean;
  hasSign: boolean;
  hasBellGable: boolean;
  hasDamage: boolean;
  wallTone: 'plaster' | 'stone' | 'brick' | 'timber' | 'ruin';
  roofTone: 'slate' | 'terracotta' | 'moss_slate' | 'dark_shingle';
  roofOverhang: number;
  wallHeightScale: number;
  /** Subtle deterministic yaw in radians for organic street rhythm (never breaks pad grounding) */
  yawOffset: number;
}

const FAMILY_BY_ID: Record<string, ArchitecturalFamily> = {
  // Gateward Switchbacks (7)
  fv_gw_01: 'guard_structure', // North Gatehouse
  fv_gw_02: 'guard_structure', // Supply Toll Booth
  fv_gw_03: 'warehouse', // Stone Stables
  fv_gw_04: 'abandoned_ruin', // Cart Repair Shed
  fv_gw_05: 'multi_storey', // Refugee Flat North
  fv_gw_06: 'timber_framed', // Refugee Flat West
  fv_gw_07: 'guard_structure', // Signal Watchtower

  // Hearthwood Lane (10)
  fv_hw_01: 'landmark_special', // Village School
  fv_hw_02: 'merchant_house', // Apothecary Cottage
  fv_hw_03: 'timber_framed', // Baker's Hearth
  fv_hw_04: 'multi_storey', // Weaver's Loft
  fv_hw_05: 'timber_framed', // Alder House
  fv_hw_06: 'stone_cottage', // Lanternmaker Home
  fv_hw_07: 'stone_cottage', // Miller Residence
  fv_hw_08: 'multi_storey', // Scribe Garret
  fv_hw_09: 'abandoned_ruin', // Moss-Roof Cottage
  fv_hw_10: 'landmark_special', // East Ridge Shrine House

  // Ironbark Terraces (9)
  fv_ib_01: 'blacksmith_workshop', // Master Forge
  fv_ib_02: 'blacksmith_workshop', // Armourer Workshop
  fv_ib_03: 'abandoned_ruin', // Tannery Shed
  fv_ib_04: 'warehouse', // Carpenter's Mill
  fv_ib_05: 'stone_cottage', // Mason's Yard Office
  fv_ib_06: 'merchant_house', // Relic Appraiser
  fv_ib_07: 'timber_framed', // Cooper Dwelling
  fv_ib_08: 'multi_storey', // Smelter Bunkhouse
  fv_ib_09: 'warehouse', // Ore Storehouse

  // Hollowspring Sanctuary (8)
  fv_hs_01: 'landmark_special', // Survivor Shelter Hall
  fv_hs_02: 'landmark_special', // Infirmary Wing
  fv_hs_03: 'tavern_inn', // Sanctuary Dining Hall
  fv_hs_04: 'warehouse', // Pantry Vault
  fv_hs_05: 'stone_cottage', // Elder's Study
  fv_hs_06: 'timber_framed', // Orphanage Quarter
  fv_hs_07: 'multi_storey', // East Bunk Annex
  fv_hs_08: 'multi_storey', // West Bunk Annex

  // Old Lantern Market Alley (7)
  fv_lm_01: 'tavern_inn', // Lantern & Tea Inn
  fv_lm_02: 'merchant_house', // Provisioner Stall
  fv_lm_03: 'stone_cottage', // Smuggler's Cellar
  fv_lm_04: 'merchant_house', // Seed Trader Shop
  fv_lm_05: 'merchant_house', // Clothier Archway
  fv_lm_06: 'abandoned_ruin', // Shuttered Spice Booth
  fv_lm_07: 'warehouse', // Lamp Oil Depot

  // Bellcrypt Overlook & Catacombs (7)
  fv_bc_01: 'landmark_special', // Shattered Chapel
  fv_bc_02: 'guard_structure', // Overlook Bell Tower
  fv_bc_03: 'stone_cottage', // Cryptkeeper Lodge
  fv_bc_04: 'guard_structure', // Ossuary Gatehouse
  fv_bc_05: 'landmark_special', // Catacomb Nave (Sub)
  fv_bc_06: 'landmark_special', // Cistern Link Vault (Sub)
  fv_bc_07: 'landmark_special', // Reliquary Tomb (Sub)
};

function hashStr(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  }
  return (h >>> 0) / 4294967296;
}

export function getArchitecturalSpec(b: VillageBuildingDef): ArchitecturalSpec {
  const family = FAMILY_BY_ID[b.id] ?? 'stone_cottage';
  const r = hashStr(b.id);
  const yawOffset = b.subterranean ? 0 : ((r - 0.5) * 0.14);

  switch (family) {
    case 'timber_framed':
      return {
        family,
        storeys: r > 0.55 ? 2 : 1,
        hasChimney: true,
        hasBalcony: r > 0.65,
        hasAwning: false,
        hasPorch: true,
        hasButtresses: false,
        hasHoist: false,
        hasSign: false,
        hasBellGable: false,
        hasDamage: r < 0.25,
        wallTone: 'plaster',
        roofTone: r > 0.5 ? 'terracotta' : 'dark_shingle',
        roofOverhang: 0.72,
        wallHeightScale: 1.05,
        yawOffset,
      };
    case 'stone_cottage':
      return {
        family,
        storeys: 1,
        hasChimney: true,
        hasBalcony: false,
        hasAwning: false,
        hasPorch: r > 0.45,
        hasButtresses: r > 0.5,
        hasHoist: false,
        hasSign: false,
        hasBellGable: false,
        hasDamage: r < 0.35,
        wallTone: 'stone',
        roofTone: r > 0.45 ? 'moss_slate' : 'slate',
        roofOverhang: 0.58,
        wallHeightScale: 0.98,
        yawOffset,
      };
    case 'merchant_house':
      return {
        family,
        storeys: r > 0.4 ? 2 : 1,
        hasChimney: r > 0.45,
        hasBalcony: r > 0.55,
        hasAwning: true,
        hasPorch: false,
        hasButtresses: false,
        hasHoist: false,
        hasSign: true,
        hasBellGable: false,
        hasDamage: false,
        wallTone: r > 0.5 ? 'plaster' : 'brick',
        roofTone: r > 0.5 ? 'terracotta' : 'dark_shingle',
        roofOverhang: 0.68,
        wallHeightScale: 1.08,
        yawOffset,
      };
    case 'multi_storey':
      return {
        family,
        storeys: 2,
        hasChimney: true,
        hasBalcony: true,
        hasAwning: false,
        hasPorch: true,
        hasButtresses: false,
        hasHoist: false,
        hasSign: false,
        hasBellGable: false,
        hasDamage: false,
        wallTone: r > 0.45 ? 'plaster' : 'brick',
        roofTone: r > 0.5 ? 'slate' : 'dark_shingle',
        roofOverhang: 0.78,
        wallHeightScale: 1.28,
        yawOffset,
      };
    case 'blacksmith_workshop':
      return {
        family,
        storeys: 1,
        hasChimney: true,
        hasBalcony: false,
        hasAwning: true,
        hasPorch: true,
        hasButtresses: true,
        hasHoist: true,
        hasSign: true,
        hasBellGable: false,
        hasDamage: false,
        wallTone: 'brick',
        roofTone: 'dark_shingle',
        roofOverhang: 0.85,
        wallHeightScale: 1.06,
        yawOffset,
      };
    case 'tavern_inn':
      return {
        family,
        storeys: 2,
        hasChimney: true,
        hasBalcony: true,
        hasAwning: true,
        hasPorch: true,
        hasButtresses: false,
        hasHoist: false,
        hasSign: true,
        hasBellGable: false,
        hasDamage: false,
        wallTone: 'plaster',
        roofTone: 'terracotta',
        roofOverhang: 0.9,
        wallHeightScale: 1.22,
        yawOffset,
      };
    case 'warehouse':
      return {
        family,
        storeys: 1,
        hasChimney: false,
        hasBalcony: false,
        hasAwning: false,
        hasPorch: false,
        hasButtresses: true,
        hasHoist: true,
        hasSign: false,
        hasBellGable: false,
        hasDamage: r < 0.3,
        wallTone: 'timber',
        roofTone: 'slate',
        roofOverhang: 0.62,
        wallHeightScale: 1.1,
        yawOffset,
      };
    case 'abandoned_ruin':
      return {
        family,
        storeys: 1,
        hasChimney: r > 0.5,
        hasBalcony: false,
        hasAwning: false,
        hasPorch: false,
        hasButtresses: false,
        hasHoist: false,
        hasSign: false,
        hasBellGable: false,
        hasDamage: true,
        wallTone: 'ruin',
        roofTone: 'moss_slate',
        roofOverhang: 0.32,
        wallHeightScale: 0.86,
        yawOffset,
      };
    case 'guard_structure':
      return {
        family,
        storeys: 2,
        hasChimney: false,
        hasBalcony: false,
        hasAwning: false,
        hasPorch: false,
        hasButtresses: true,
        hasHoist: false,
        hasSign: false,
        hasBellGable: false,
        hasDamage: r < 0.25,
        wallTone: 'stone',
        roofTone: 'slate',
        roofOverhang: 0.4,
        wallHeightScale: 1.18,
        yawOffset,
      };
    case 'landmark_special':
      return {
        family,
        storeys: b.id === 'fv_hs_01' || b.id === 'fv_bc_01' ? 2 : 1,
        hasChimney: b.id === 'fv_hs_01' || b.id === 'fv_hs_02',
        hasBalcony: b.id === 'fv_hs_01',
        hasAwning: false,
        hasPorch: !b.subterranean,
        hasButtresses: true,
        hasHoist: false,
        hasSign: b.id === 'fv_hw_01',
        hasBellGable: b.id === 'fv_bc_01' || b.id === 'fv_hw_01' || b.id === 'fv_hs_01',
        hasDamage: b.id === 'fv_bc_01',
        wallTone: b.id === 'fv_bc_01' ? 'ruin' : 'stone',
        roofTone: b.id === 'fv_hs_02' ? 'moss_slate' : 'slate',
        roofOverhang: 0.82,
        wallHeightScale: 1.18,
        yawOffset: 0,
      };
  }
}

export function getFamilyCounts(): Record<ArchitecturalFamily, number> {
  const counts = Object.fromEntries(ARCHITECTURAL_FAMILIES.map((f) => [f, 0])) as Record<
    ArchitecturalFamily,
    number
  >;
  for (const b of FORGOTTEN_VILLAGE_BUILDINGS) {
    counts[getArchitecturalSpec(b).family] += 1;
  }
  return counts;
}

/** Shared continuous cobblestone lane network (3D ribbons + interactive minimap). */
export interface VillagePathDef {
  id: string;
  width: number;
  points: Array<[number, number]>;
}

export const FORGOTTEN_VILLAGE_PATHS: readonly VillagePathDef[] = [
  {
    id: 'vp_spine',
    width: 6.2,
    points: [
      [-450, 2112],
      [-450, 2168],
      [-458, 2248],
      [-468, 2320],
      [-468, 2385],
      [-462, 2456],
      [-464, 2528],
      [-454, 2592],
    ],
  },
  {
    id: 'vp_hearthwood',
    width: 5.0,
    points: [
      [-450, 2168],
      [-392, 2242],
      [-340, 2305],
      [-336, 2368],
      [-332, 2428],
      [-378, 2515],
      [-442, 2592],
    ],
  },
  {
    id: 'vp_ironbark',
    width: 5.2,
    points: [
      [-454, 2178],
      [-532, 2242],
      [-592, 2318],
      [-618, 2384],
      [-606, 2448],
      [-544, 2520],
      [-462, 2592],
    ],
  },
  {
    id: 'vp_bellcrypt',
    width: 5.4,
    points: [
      [-454, 2608],
      [-468, 2678],
      [-488, 2742],
      [-492, 2816],
    ],
  },
  {
    id: 'vp_market_cross',
    width: 4.0,
    points: [
      [-586, 2392],
      [-518, 2406],
      [-468, 2408],
      [-396, 2398],
      [-336, 2382],
    ],
  },
];

export type VillagePropKind =
  | 'market_stall'
  | 'cart'
  | 'barrel_cluster'
  | 'crate_stack'
  | 'lantern_post'
  | 'fence_run'
  | 'rubble_pile'
  | 'shrub_cluster'
  | 'ruined_wall'
  | 'signpost';

export interface VillagePropPlacement {
  kind: VillagePropKind;
  x: number;
  z: number;
  yaw: number;
  colorHint?: number;
}

/**
 * Curated storytelling prop placements across all 6 Forgotten Village districts
 * (avoids building footprints & keeps doorways clear).
 */
export function buildCuratedVillageProps(): VillagePropPlacement[] {
  const props: VillagePropPlacement[] = [];

  // 1. Old Lantern Market Alley — colorful weathered market stalls & spice crates
  const stalls: Array<[number, number, number, number]> = [
    [-462, 2382, 0.25, 0x8f3a2e],
    [-480, 2406, -0.35, 0x2f5f66],
    [-456, 2426, 0.15, 0x8f6b29],
    [-474, 2456, -0.22, 0x5c3752],
    [-455, 2478, 0.18, 0x7c482b],
    [-476, 2504, -0.1, 0x3a5f42],
  ];
  for (const [x, z, yaw, colorHint] of stalls) {
    props.push({ kind: 'market_stall', x, z, yaw, colorHint });
  }

  // 2. Wooden carts near Gateward Stables, Master Forge, Market & Shelter
  const carts: Array<[number, number, number]> = [
    [-468, 2158, 0.4],
    [-424, 2170, -0.6],
    [-572, 2292, 0.9],
    [-614, 2324, 0.25],
    [-486, 2352, -0.3],
    [-422, 2576, 0.5],
    [-366, 2294, -0.4],
  ];
  for (const [x, z, yaw] of carts) props.push({ kind: 'cart', x, z, yaw });

  // 3. Signposts at key district forks
  const signs: Array<[number, number, number]> = [
    [-442, 2158, 0.3],
    [-462, 2258, 0.8],
    [-352, 2298, -0.5],
    [-584, 2306, 0.6],
    [-462, 2562, 0.0],
    [-476, 2750, 0.2],
  ];
  for (const [x, z, yaw] of signs) props.push({ kind: 'signpost', x, z, yaw });

  // 4. Lantern posts lining every village cobblestone path
  for (const path of FORGOTTEN_VILLAGE_PATHS) {
    for (let i = 0; i < path.points.length - 1; i++) {
      const [ax, az] = path.points[i];
      const [bx, bz] = path.points[i + 1];
      const mx = (ax + bx) * 0.5;
      const mz = (az + bz) * 0.5;
      const ang = Math.atan2(bx - ax, bz - az);
      const side = i % 2 === 0 ? 1 : -1;
      props.push({
        kind: 'lantern_post',
        x: mx + Math.cos(ang) * (path.width * 0.5 + 1.4) * side,
        z: mz - Math.sin(ang) * (path.width * 0.5 + 1.4) * side,
        yaw: ang,
      });
    }
  }

  // 5. Contextual clusters near buildings (barrels, crates, fences, rubble around ruins!)
  for (const b of FORGOTTEN_VILLAGE_BUILDINGS) {
    if (b.subterranean) continue;
    const spec = getArchitecturalSpec(b);
    const r = hashStr(b.id + '_prop');

    if (spec.family === 'abandoned_ruin' || spec.hasDamage) {
      props.push({
        kind: 'rubble_pile',
        x: b.x + (r > 0.5 ? 1 : -1) * (b.w * 0.5 + 2.2),
        z: b.z + (r - 0.5) * b.d * 0.5,
        yaw: r * Math.PI,
      });
      if (r > 0.35) {
        props.push({
          kind: 'ruined_wall',
          x: b.x - (b.w * 0.5 + 3.2),
          z: b.z + b.d * 0.2,
          yaw: 0.4 + r * 0.5,
        });
      }
    }

    if (
      spec.family === 'warehouse' ||
      spec.family === 'tavern_inn' ||
      spec.family === 'blacksmith_workshop' ||
      spec.family === 'merchant_house'
    ) {
      props.push({
        kind: r > 0.5 ? 'barrel_cluster' : 'crate_stack',
        x: b.x + (b.w * 0.5 + 1.8),
        z: b.z + b.d * 0.35,
        yaw: r * 2.2,
      });
      props.push({
        kind: r > 0.5 ? 'crate_stack' : 'barrel_cluster',
        x: b.x - (b.w * 0.5 + 1.8),
        z: b.z - b.d * 0.25,
        yaw: -r * 1.8,
      });
    }

    if (spec.family === 'stone_cottage' || spec.family === 'timber_framed') {
      props.push({
        kind: 'fence_run',
        x: b.x + (r > 0.5 ? 1 : -1) * (b.w * 0.5 + 2.8),
        z: b.z + b.d * 0.42,
        yaw: r > 0.5 ? 0 : Math.PI / 2,
      });
      props.push({
        kind: 'shrub_cluster',
        x: b.x - (b.w * 0.5 + 1.9),
        z: b.z + b.d * 0.45,
        yaw: r * 3.1,
      });
    }
  }

  return props;
}
