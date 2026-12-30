import {
  COASTAL_BOUNDS,
  fbm2,
  sampleCoastalHeight,
  sampleCoastalWalkableY,
} from '../coastal/coastalTerrain';
import type { BoxCollider, CylinderCollider } from '../types';
import type {
  VillageBuildingDef,
  VillageGateDef,
  VillagePlatform,
  VillageSublocationMeta,
  VillageSublocationName,
  VillageWaypoint,
} from './villageTypes';

/**
 * Aurelion Abandoned Village — Complete Pure-TypeScript Layout, Terrain & Progression
 *
 * Built completely from scratch east of the existing Coastal Opening.
 * Zero reuse of any deleted legacy Forgotten Village files.
 *
 * Physical Coast-to-Village Connections:
 *   1. Highland Stone Viaduct: exits Crimson Ridge Hamlet (x=48.5, z=0.25, y=8.8)
 *      in two clear arched spans across the coastal ravine up to Mid-Ridge Landing
 *      (x=96, y=20.5) and into Village – Moonlit Approach (x=136, y=20.5).
 *   2. Crownwall High Trail: exits Crownwall Keep east rampart (x=29, z=-34, y=12.8)
 *      over the northern gorge up to the Approach upper rampart (x=136, y=27.0).
 *
 * Coordinate bounds:
 *   Coastal Opening: x -88..88, z -86..72 (terrain skirt to x=130)
 *   Abandoned Village: x 132..334, z -106..88 (terrain skirt x 122..354, z -126..108)
 */

export const VILLAGE_BOUNDS = {
  minX: 46,
  maxX: 334,
  minZ: -106,
  maxZ: 88,
} as const;

export const COMBINED_WORLD_BOUNDS = {
  minX: COASTAL_BOUNDS.minX,
  maxX: VILLAGE_BOUNDS.maxX,
  minZ: -106,
  maxZ: 88,
} as const;

export const VILLAGE_TERRAIN_RECT = {
  minX: 122,
  maxX: 356,
  minZ: -128,
  maxZ: 108,
} as const;

export const VILLAGE_STEP_UP = 0.65;

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

function flatPlateau(
  x: number,
  z: number,
  cx: number,
  cz: number,
  rx: number,
  rz: number,
  soft = 0.34
): number {
  const d = Math.hypot((x - cx) / rx, (z - cz) / rz);
  return 1 - smoothstep(1 - soft, 1 + soft * 0.85, d);
}

/**
 * Continuous sculpted terrain heightfield for the Abandoned Village district.
 * Seamlessly stitches onto sampleCoastalHeight(130, z) along x = 122..132 so
 * there is zero crack or cliff discontinuity between the two terrain meshes.
 */
export function sampleVillageHeight(x: number, z: number): number {
  // Base rising highland shelf moving inland (+X)
  const inlandT = smoothstep(126, 285, x);
  let h = 19.6 + inlandT * 7.2;

  // Gentle rise north toward the Broken Watchtower crest
  const northRise = smoothstep(-20, -96, z);
  h += northRise * 9.5;

  // Organic rocky micro-relief
  const rough = fbm2(x * 0.038 + 4.7, z * 0.038 - 2.3, 4);
  const fine = fbm2(x * 0.11 - 1.1, z * 0.11 + 3.2, 2);
  h += rough * 2.1 + fine * 0.4;

  // Natural dramatic mountain/cliff perimeter framing north, east, and south horizons
  const northCliff = smoothstep(-94, -126, z);
  const eastCliff = smoothstep(322, 354, x);
  const eastPassMask = smoothstep(4.8, 14.5, Math.abs(z - 30));
  const southCliff = smoothstep(74, 106, z);
  h += northCliff * (22 + Math.abs(fbm2(x * 0.04, z * 0.04, 3)) * 16);
  h += eastCliff * eastPassMask * (18 + Math.abs(fbm2(x * 0.04 + 2, z * 0.04, 3)) * 14);
  h += southCliff * (14 + Math.abs(fbm2(x * 0.035, z * 0.035 + 1, 3)) * 12);

  // Hand-sculpted village district terraces (matching reference amphitheater tiers)
  const approachMix = flatPlateau(x, z, 150, 0, 20, 28, 0.35);
  h = h * (1 - approachMix) + 20.2 * approachMix;

  const northStMix = flatPlateau(x, z, 190, 0, 26, 28, 0.34);
  h = h * (1 - northStMix) + 21.8 * northStMix;

  const marketMix = flatPlateau(x, z, 238, 0, 26, 28, 0.34);
  h = h * (1 - marketMix) + 24.3 * marketMix;

  const naviMix = flatPlateau(x, z, 208, -48, 25, 22, 0.36);
  h = h * (1 - naviMix) + 27.3 * naviMix;

  const towerMix = flatPlateau(x, z, 246, -80, 23, 21, 0.36);
  h = h * (1 - towerMix) + 31.8 * towerMix;

  const shelterMix = flatPlateau(x, z, 192, 54, 28, 24, 0.36);
  h = h * (1 - shelterMix) + 18.8 * shelterMix;

  const chapelMix = flatPlateau(x, z, 284, -44, 25, 23, 0.35);
  h = h * (1 - chapelMix) + 27.8 * chapelMix;

  const exitMix = flatPlateau(x, z, 302, 30, 26, 21, 0.35);
  h = h * (1 - exitMix) + 24.8 * exitMix;

  // Narrow causeway trench so eastern Village terrain never pokes through the y=25.0 Frontier Bridge
  const frontierPassMix =
    smoothstep(314, 322, x) * (1 - smoothstep(4.2, 10.5, Math.abs(z - 30)));
  h = h * (1 - frontierPassMix) + Math.min(h, 24.35) * frontierPassMix;

  // Seamless boundary stitch onto coastalTerrain mesh along x = 122..133
  if (x < 134) {
    const seamBlend = 1 - smoothstep(122, 134, x);
    const coastalEdgeY = sampleCoastalHeight(Math.min(x, 129.9), z);
    h = h * (1 - seamBlend) + coastalEdgeY * seamBlend;
  }

  return h;
}

/** Canonical 10 Named Village Sublocations (PDF exact naming). */
export const VILLAGE_SUBLOCATION_META: VillageSublocationMeta[] = [
  {
    name: 'Village – Moonlit Approach',
    shortLabel: 'Moonlit Approach',
    order: 1,
    centerX: 148,
    centerY: 20.5,
    centerZ: 0,
    progressionRequirement: 'Cross Highland Viaduct from Crimson Ridge Hamlet or North Keep High Trail.',
  },
  {
    name: 'Village – North Street',
    shortLabel: 'North Street',
    order: 2,
    centerX: 190,
    centerY: 22.0,
    centerZ: 0,
    progressionRequirement: 'Scale the flanking bastion walls, poles, and ledges over the sealed Moonlit Gatehouse.',
  },
  {
    name: 'Village – Old Market Square',
    shortLabel: 'Old Market Square',
    order: 3,
    centerX: 238,
    centerY: 24.5,
    centerZ: 0,
    progressionRequirement: 'Traverse the Bridge House rooftops, awnings, and balconies above the collapsed street barricade.',
  },
  {
    name: "Village – Navi's Residence",
    shortLabel: "Navi's Residence",
    order: 4,
    centerX: 208,
    centerY: 27.5,
    centerZ: -48,
    progressionRequirement: 'Wall-run and window-traverse from North Street upper rooftops north onto the manor terrace.',
  },
  {
    name: 'Village – Broken Watchtower',
    shortLabel: 'Broken Watchtower',
    order: 5,
    centerX: 246,
    centerY: 32.0,
    centerZ: -80,
    progressionRequirement: "Ascend from Navi's Residence via banner swing, pillar hops, and exterior tower ledges.",
  },
  {
    name: 'Village – Survivor Shelter',
    shortLabel: 'Survivor Shelter',
    order: 6,
    centerX: 192,
    centerY: 19.0,
    centerZ: 54,
    isHidden: true,
    progressionRequirement: 'Locate the concealed southwest cliff ledge drop behind the barricaded palisade.',
  },
  {
    name: 'Village – Chapel Ruins',
    shortLabel: 'Chapel Ruins',
    order: 7,
    centerX: 284,
    centerY: 28.0,
    centerZ: -44,
    progressionRequirement: 'Cross the broken high cloister from Old Market Square or the Broken Watchtower ridge.',
  },
  {
    name: 'Village – Underground Catacombs',
    shortLabel: 'Catacombs',
    order: 8,
    centerX: 268,
    centerY: 10.5,
    centerZ: -26,
    isUnderground: true,
    progressionRequirement: 'Descend the vertical shaft beneath Chapel Ruins or the hidden Market cellar hatch.',
  },
  {
    name: 'Village – Three-Seal Crypt',
    shortLabel: 'Three-Seal Crypt',
    order: 9,
    centerX: 298,
    centerY: 8.5,
    centerZ: 10,
    isUnderground: true,
    progressionRequirement: 'Navigate the vaulted Catacomb galleries past collapsed drifts to the sealed eastern chamber.',
  },
  {
    name: 'Village – Eastern Exit',
    shortLabel: 'Eastern Exit',
    order: 10,
    centerX: 302,
    centerY: 25.0,
    centerZ: 30,
    progressionRequirement: 'Reach the eastern frontier ramparts via rooftop routes from Old Market Square or crypt exit stair.',
  },
];

/**
 * 48 Distinct Named Buildings & Substantial Structures (zero copy-paste!)
 * Covers every architectural archetype from the reference sheet:
 * House, Large House, Market Shop, Workshop, Blacksmith, Storehouse,
 * Watchtower, Ruined Tower, Chapel, Barracks, Ruined Building,
 * Bridge House, Balcony House, Gatehouse, Defensive Wall, Shrine,
 * Survivor Shelter chambers, Underground Catacombs entrance & Three-Seal Crypt vault.
 */
export const VILLAGE_BUILDINGS: VillageBuildingDef[] = [
  // ---- 1. Village – Moonlit Approach (6 structures) ----
  {
    id: 'vb_outer_gatehouse',
    name: 'Moonlit Gatehouse',
    kind: 'gatehouse',
    sublocation: 'Village – Moonlit Approach',
    x: 162, y: 20.5, z: 0, width: 10, depth: 18, height: 14.5, rotY: 0,
    roofStyle: 'flat_crenellated', damage: 'weathered', storeys: 2, material: 'stone',
    hasBalcony: true, walkableRoof: true, skipAutoCollider: true,
    purpose: 'Monumental twin-tower main entrance sealing ground access into North Street.',
  },
  {
    id: 'vb_approach_wall_n',
    name: 'Approach North Bastion Wall',
    kind: 'defensive_wall',
    sublocation: 'Village – Moonlit Approach',
    x: 162, y: 20.5, z: -20, width: 6, depth: 22, height: 10.5, rotY: 0,
    roofStyle: 'flat_crenellated', damage: 'weathered', storeys: 1, material: 'stone',
    walkableRoof: true, skipAutoCollider: false,
    purpose: 'Flanking curtain wall hosting the introductory parkour wall-run route.',
  },
  {
    id: 'vb_approach_wall_s',
    name: 'Approach South Bastion Wall',
    kind: 'defensive_wall',
    sublocation: 'Village – Moonlit Approach',
    x: 162, y: 20.5, z: 20, width: 6, depth: 22, height: 10.2, rotY: 0,
    roofStyle: 'flat_crenellated', damage: 'partial', storeys: 1, material: 'stone',
    walkableRoof: true, skipAutoCollider: false,
    purpose: 'South defensive rampart linking toward the hidden Survivor Shelter cliff.',
  },
  {
    id: 'vb_approach_tower_n',
    name: 'North Gate Sentry Tower',
    kind: 'watchtower',
    sublocation: 'Village – Moonlit Approach',
    x: 158, y: 20.5, z: -30, width: 7.5, depth: 7.5, height: 19, rotY: 0.1,
    roofStyle: 'flat_crenellated', damage: 'weathered', storeys: 3, material: 'stone',
    hasBalcony: true, walkableRoof: true,
    purpose: 'Northern bastion turret anchoring the Keep High Trail flank.',
  },
  {
    id: 'vb_approach_tower_s',
    name: 'South Gate Watch Turret',
    kind: 'ruined_tower',
    sublocation: 'Village – Moonlit Approach',
    x: 158, y: 20.5, z: 30, width: 7.2, depth: 7.2, height: 16, rotY: -0.15,
    roofStyle: 'collapsed', damage: 'ruined', storeys: 2, material: 'stone',
    hasBalcony: true, walkableRoof: true,
    purpose: 'Broken southern lookout overlooking the coastal ravine.',
  },
  {
    id: 'vb_toll_house',
    name: 'Abandoned Tollhouse',
    kind: 'house',
    sublocation: 'Village – Moonlit Approach',
    x: 143, y: 20.5, z: -13, width: 7.5, depth: 6.2, height: 7.8, rotY: 0.08,
    roofStyle: 'gable_slate', damage: 'weathered', storeys: 2, material: 'mixed',
    hasWindows: true, walkableRoof: true,
    purpose: 'First climbable house framing the approach forecourt.',
  },

  // ---- 2. Village – North Street (9 structures) ----
  {
    id: 'vb_north_house_1',
    name: 'Tailor Row Cottage',
    kind: 'house',
    sublocation: 'Village – North Street',
    x: 175, y: 22.0, z: -10.5, width: 8.0, depth: 7.0, height: 9.2, rotY: 0.04,
    roofStyle: 'gable_steep', damage: 'weathered', storeys: 2, material: 'timber',
    hasBalcony: true, hasWindows: true, walkableRoof: true,
    purpose: 'Overhanging half-timbered home anchoring the north rooftop lane.',
  },
  {
    id: 'vb_north_shop_1',
    name: 'Lantern Weaver Shop',
    kind: 'market_shop',
    sublocation: 'Village – North Street',
    x: 177, y: 22.0, z: 10.5, width: 8.5, depth: 6.8, height: 8.6, rotY: -0.05,
    roofStyle: 'awning_cloth', damage: 'weathered', storeys: 2, material: 'mixed',
    hasBalcony: true, hasWindows: true, walkableRoof: true,
    purpose: 'Shuttered merchant storefront with cloth awning climb surface.',
  },
  {
    id: 'vb_north_bridge_house',
    name: 'North Arch Bridge House',
    kind: 'bridge_house',
    sublocation: 'Village – North Street',
    x: 186, y: 22.0, z: 0, width: 7.4, depth: 15.0, height: 12.6, rotY: 0,
    roofStyle: 'gable_slate', damage: 'weathered', storeys: 2, material: 'mixed',
    hasWindows: true, hasInterior: true, walkableRoof: true, skipAutoCollider: true,
    purpose: 'Signature medieval bridge-house arching over North Street with upper window transit.',
  },
  {
    id: 'vb_north_blacksmith',
    name: 'Ashen Anvil Blacksmith',
    kind: 'blacksmith',
    sublocation: 'Village – North Street',
    x: 196, y: 22.0, z: 11.2, width: 9.2, depth: 7.6, height: 9.0, rotY: 0.02,
    roofStyle: 'gable_slate', damage: 'partial', storeys: 2, material: 'stone',
    hasWindows: true, walkableRoof: true,
    purpose: 'Stone forge with tall chimney stack and open smithy yard.',
  },
  {
    id: 'vb_north_workshop',
    name: 'Cartwright Workshop',
    kind: 'workshop',
    sublocation: 'Village – North Street',
    x: 197, y: 22.0, z: -11.0, width: 8.8, depth: 7.2, height: 9.8, rotY: -0.06,
    roofStyle: 'hipped_tile', damage: 'weathered', storeys: 2, material: 'timber',
    hasBalcony: true, hasWindows: true, walkableRoof: true,
    purpose: 'Timber workshop whose upper rafters feed the Market approach.',
  },
  {
    id: 'vb_north_balcony_w',
    name: 'Apothecary Balcony House',
    kind: 'balcony_house',
    sublocation: 'Village – North Street',
    x: 185, y: 22.0, z: -20.5, width: 9.0, depth: 7.5, height: 11.2, rotY: 0.05,
    roofStyle: 'gable_steep', damage: 'weathered', storeys: 3, material: 'plaster',
    hasBalcony: true, hasWindows: true, walkableRoof: true,
    purpose: 'Steep plaster house linking North Street up toward Navi terrace.',
  },
  {
    id: 'vb_north_ruin_s',
    name: 'Shattered Cooperage',
    kind: 'ruined_building',
    sublocation: 'Village – North Street',
    x: 173, y: 22.0, z: 21.0, width: 8.2, depth: 7.2, height: 7.2, rotY: 0.14,
    roofStyle: 'collapsed', damage: 'ruined', storeys: 2, material: 'stone',
    hasInterior: true, walkableRoof: true,
    purpose: 'Half-collapsed barrel maker framing the descent route to the Survivor Shelter.',
  },
  {
    id: 'vb_north_storehouse',
    name: 'Grain Weighhouse',
    kind: 'storehouse',
    sublocation: 'Village – North Street',
    x: 207, y: 22.0, z: 12.0, width: 9.0, depth: 7.8, height: 10.6, rotY: -0.03,
    roofStyle: 'gable_slate', damage: 'weathered', storeys: 2, material: 'stone',
    hasBalcony: true, walkableRoof: true,
    purpose: 'Heavy buttressed storehouse anchoring the south overhang above the barricade.',
  },
  {
    id: 'vb_north_house_e',
    name: 'Watchmaker Loft',
    kind: 'house',
    sublocation: 'Village – North Street',
    x: 208, y: 22.0, z: -11.5, width: 7.8, depth: 6.6, height: 10.2, rotY: 0.04,
    roofStyle: 'gable_steep', damage: 'weathered', storeys: 3, material: 'mixed',
    hasBalcony: true, hasWindows: true, walkableRoof: true,
    purpose: 'Tall gable loft supporting banner swing directly into Old Market Square.',
  },

  // ---- 3. Village – Old Market Square (9 structures) ----
  {
    id: 'vb_market_tavern',
    name: 'The Pale Lantern Tavern',
    kind: 'large_house',
    sublocation: 'Village – Old Market Square',
    x: 230, y: 24.5, z: -16.5, width: 13.0, depth: 9.5, height: 12.8, rotY: 0.02,
    roofStyle: 'gable_steep', damage: 'weathered', storeys: 3, material: 'mixed',
    hasBalcony: true, hasInterior: true, hasWindows: true, walkableRoof: true,
    purpose: 'Grand half-timbered inn commanding the north rim of Old Market Square.',
  },
  {
    id: 'vb_market_guildhall',
    name: 'Merchant Guild Storehouse',
    kind: 'storehouse',
    sublocation: 'Village – Old Market Square',
    x: 248, y: 24.5, z: -16.8, width: 11.5, depth: 9.0, height: 11.6, rotY: -0.04,
    roofStyle: 'hipped_tile', damage: 'weathered', storeys: 2, material: 'stone',
    hasBalcony: true, hasWindows: true, walkableRoof: true,
    purpose: 'Heavy stone warehouse linking Market Square east toward Chapel Ruins.',
  },
  {
    id: 'vb_market_shop_sw',
    name: 'Spice & Salt Arcade',
    kind: 'market_shop',
    sublocation: 'Village – Old Market Square',
    x: 224, y: 24.5, z: 16.5, width: 9.4, depth: 7.4, height: 9.0, rotY: 0.05,
    roofStyle: 'awning_cloth', damage: 'weathered', storeys: 2, material: 'timber',
    hasBalcony: true, walkableRoof: true,
    purpose: 'Open market arcade with sloped crimson canopy for roof-to-roof vaults.',
  },
  {
    id: 'vb_market_shop_se',
    name: 'Silvermonger Stall Hall',
    kind: 'market_shop',
    sublocation: 'Village – Old Market Square',
    x: 240, y: 24.5, z: 17.5, width: 9.0, depth: 7.2, height: 9.4, rotY: -0.03,
    roofStyle: 'awning_cloth', damage: 'partial', storeys: 2, material: 'mixed',
    hasBalcony: true, hasWindows: true, walkableRoof: true,
    purpose: 'Abandoned jewelers row framing the southern edge of the square.',
  },
  {
    id: 'vb_market_balcony_e',
    name: 'Bellfounder Balcony House',
    kind: 'balcony_house',
    sublocation: 'Village – Old Market Square',
    x: 256, y: 24.5, z: -4.0, width: 8.6, depth: 10.2, height: 12.2, rotY: Math.PI / 2,
    roofStyle: 'gable_slate', damage: 'weathered', storeys: 3, material: 'plaster',
    hasBalcony: true, hasWindows: true, walkableRoof: true,
    purpose: 'Tall three-storey corner house anchoring the eastern market facade.',
  },
  {
    id: 'vb_market_ruin_e',
    name: 'Collapsed Tannery',
    kind: 'ruined_building',
    sublocation: 'Village – Old Market Square',
    x: 255, y: 24.5, z: 11.0, width: 9.2, depth: 7.8, height: 8.4, rotY: 0.09,
    roofStyle: 'collapsed', damage: 'ruined', storeys: 2, material: 'stone',
    hasInterior: true, walkableRoof: true,
    purpose: 'Broken stone workshop forming the southern rooftop route to Eastern Exit.',
  },
  {
    id: 'vb_market_shrine',
    name: 'Square Wayfarer Shrine',
    kind: 'shrine',
    sublocation: 'Village – Old Market Square',
    x: 238, y: 24.5, z: 0, width: 4.8, depth: 4.8, height: 6.4, rotY: 0,
    roofStyle: 'domed_bell', damage: 'weathered', storeys: 1, material: 'stone',
    walkableRoof: false, skipAutoCollider: true,
    purpose: 'Central broken monument plinth dominating the Old Market Square sightline.',
  },
  {
    id: 'vb_market_workshop_w',
    name: 'Chandler Workshop',
    kind: 'workshop',
    sublocation: 'Village – Old Market Square',
    x: 221, y: 24.5, z: -9.0, width: 7.5, depth: 6.5, height: 8.6, rotY: 0.03,
    roofStyle: 'gable_slate', damage: 'weathered', storeys: 2, material: 'timber',
    hasWindows: true, walkableRoof: true,
    purpose: 'Low workshop forming a mid-height landing pad off the bridge-house route.',
  },
  {
    id: 'vb_market_cellar_entry',
    name: 'Old Market Cellar Entry',
    kind: 'catacomb_entrance',
    sublocation: 'Village – Old Market Square',
    x: 250, y: 24.5, z: 3.0, width: 5.5, depth: 5.5, height: 4.8, rotY: 0,
    roofStyle: 'flat_crenellated', damage: 'weathered', storeys: 1, material: 'stone',
    skipAutoCollider: true,
    purpose: 'Stone cellar hood concealing the western shaft down into the Underground Catacombs.',
  },

  // ---- 4. Village – Navi's Residence (5 structures) ----
  {
    id: 'vb_navi_manor',
    name: "Navi's Residence",
    kind: 'large_house',
    sublocation: "Village – Navi's Residence",
    x: 208, y: 27.5, z: -48, width: 13.5, depth: 10.5, height: 14.0, rotY: 0,
    roofStyle: 'gable_steep', damage: 'weathered', storeys: 3, material: 'mixed',
    hasBalcony: true, hasInterior: true, hasWindows: true, walkableRoof: true, skipAutoCollider: true,
    purpose: "Three-storey hero landmark manor with enterable upper hall, balconies, and window pass-through.",
  },
  {
    id: 'vb_navi_annex_w',
    name: 'Scribe Study Cottage',
    kind: 'house',
    sublocation: "Village – Navi's Residence",
    x: 192, y: 27.5, z: -44, width: 8.0, depth: 7.0, height: 9.6, rotY: 0.1,
    roofStyle: 'gable_slate', damage: 'weathered', storeys: 2, material: 'timber',
    hasBalcony: true, hasWindows: true, walkableRoof: true,
    purpose: "Adjacent gable home feeding the western ledge approach to Navi's upper floor.",
  },
  {
    id: 'vb_navi_carriage_house',
    name: 'Courtyard Carriage Shed',
    kind: 'storehouse',
    sublocation: "Village – Navi's Residence",
    x: 222, y: 27.5, z: -42, width: 8.8, depth: 7.2, height: 8.8, rotY: -0.05,
    roofStyle: 'hipped_tile', damage: 'partial', storeys: 2, material: 'stone',
    hasWindows: true, walkableRoof: true,
    purpose: 'Low stone annex forming the stepping rooftop toward Broken Watchtower.',
  },
  {
    id: 'vb_navi_ruin_nw',
    name: 'Collapsed Dovecote',
    kind: 'ruined_building',
    sublocation: "Village – Navi's Residence",
    x: 196, y: 27.5, z: -60, width: 7.6, depth: 6.8, height: 9.2, rotY: -0.18,
    roofStyle: 'collapsed', damage: 'ruined', storeys: 2, material: 'stone',
    walkableRoof: true,
    purpose: 'Fractured turret overlooking the western valley and coastal fortress.',
  },
  {
    id: 'vb_navi_wall_s',
    name: 'Terrace Retaining Wall',
    kind: 'defensive_wall',
    sublocation: "Village – Navi's Residence",
    x: 208, y: 27.5, z: -34, width: 22, depth: 4.0, height: 6.8, rotY: 0,
    roofStyle: 'flat_crenellated', damage: 'weathered', storeys: 1, material: 'stone',
    walkableRoof: true,
    purpose: 'Elevated stone parapet dividing the upper manor terrace from North Street.',
  },

  // ---- 5. Village – Broken Watchtower (4 structures) ----
  {
    id: 'vb_broken_watchtower',
    name: 'The Broken Watchtower',
    kind: 'watchtower',
    sublocation: 'Village – Broken Watchtower',
    x: 246, y: 32.0, z: -80, width: 10.5, depth: 10.5, height: 26.5, rotY: 0,
    roofStyle: 'collapsed', damage: 'partial', storeys: 5, material: 'stone',
    hasBalcony: true, hasInterior: true, hasWindows: true, walkableRoof: true, skipAutoCollider: false,
    purpose: 'Tallest silhouette landmark of Aurelion Abandoned Village; multi-tier exterior climbing puzzle.',
  },
  {
    id: 'vb_watch_barracks',
    name: 'Northern Garrison Barracks',
    kind: 'barracks',
    sublocation: 'Village – Broken Watchtower',
    x: 230, y: 32.0, z: -76, width: 12.2, depth: 8.6, height: 11.4, rotY: 0.04,
    roofStyle: 'gable_slate', damage: 'partial', storeys: 2, material: 'stone',
    hasBalcony: true, hasWindows: true, walkableRoof: true,
    purpose: 'Fortified guardhouse staging future guard barracks patrols and roof exits.',
  },
  {
    id: 'vb_watch_ruin_e',
    name: 'East Signal Bastion',
    kind: 'ruined_tower',
    sublocation: 'Village – Broken Watchtower',
    x: 262, y: 32.0, z: -74, width: 7.4, depth: 7.4, height: 15.2, rotY: -0.1,
    roofStyle: 'collapsed', damage: 'ruined', storeys: 3, material: 'stone',
    walkableRoof: true,
    purpose: 'Shattered beacon tower bridging high-altitude traversal toward Chapel Ruins.',
  },
  {
    id: 'vb_watch_curtain_w',
    name: 'Crest Curtain Wall',
    kind: 'defensive_wall',
    sublocation: 'Village – Broken Watchtower',
    x: 234, y: 32.0, z: -92, width: 20, depth: 4.5, height: 9.0, rotY: 0,
    roofStyle: 'flat_crenellated', damage: 'weathered', storeys: 1, material: 'stone',
    walkableRoof: true,
    purpose: 'Northern cliffside rampart guarding the summit edge.',
  },

  // ---- 6. Village – Survivor Shelter (4 connected structures) ----
  {
    id: 'vb_shelter_hall',
    name: 'Shelter Central Hearth Hall',
    kind: 'shelter_room',
    sublocation: 'Village – Survivor Shelter',
    x: 192, y: 19.0, z: 54, width: 16.0, depth: 12.0, height: 6.4, rotY: 0,
    roofStyle: 'gable_slate', damage: 'weathered', storeys: 1, material: 'timber',
    hasInterior: true, walkableRoof: true, skipAutoCollider: true,
    purpose: 'Hidden gathering chamber built around a sheltered timber hearth.',
  },
  {
    id: 'vb_shelter_bunks',
    name: 'Refugee Sleeping Quarters',
    kind: 'shelter_room',
    sublocation: 'Village – Survivor Shelter',
    x: 179, y: 19.0, z: 56, width: 10.0, depth: 10.5, height: 5.8, rotY: 0,
    roofStyle: 'hipped_tile', damage: 'weathered', storeys: 1, material: 'timber',
    hasInterior: true, walkableRoof: true, skipAutoCollider: true,
    purpose: 'Connected bunkroom wing lined with straw cots and privacy screens.',
  },
  {
    id: 'vb_shelter_pantry',
    name: 'Concealed Supply Pantry',
    kind: 'storehouse',
    sublocation: 'Village – Survivor Shelter',
    x: 206, y: 19.0, z: 58, width: 10.0, depth: 9.0, height: 6.0, rotY: 0.04,
    roofStyle: 'gable_slate', damage: 'weathered', storeys: 1, material: 'mixed',
    hasInterior: true, walkableRoof: true, skipAutoCollider: true,
    purpose: 'Stacked crate and barrel storeroom feeding future survivor systems.',
  },
  {
    id: 'vb_shelter_barricade',
    name: 'Shelter Palisade Gate',
    kind: 'defensive_wall',
    sublocation: 'Village – Survivor Shelter',
    x: 192, y: 19.0, z: 40, width: 22.0, depth: 3.6, height: 5.6, rotY: 0,
    roofStyle: 'none', damage: 'weathered', storeys: 1, material: 'timber',
    skipAutoCollider: true,
    purpose: 'Camouflaged cliff palisade shielding the hidden entrance from street patrols.',
  },

  // ---- 7. Village – Chapel Ruins (5 structures) ----
  {
    id: 'vb_chapel_nave',
    name: 'Ruined Chapel Nave',
    kind: 'chapel',
    sublocation: 'Village – Chapel Ruins',
    x: 284, y: 28.0, z: -44, width: 15.0, depth: 22.0, height: 18.5, rotY: 0,
    roofStyle: 'domed_bell', damage: 'partial', storeys: 2, material: 'stone',
    hasBalcony: true, hasInterior: true, hasWindows: true, walkableRoof: true, skipAutoCollider: true,
    purpose: 'Gothic domed ruined sanctuary with flying buttresses, rose window frame, and open altar.',
  },
  {
    id: 'vb_chapel_belltower',
    name: 'Bellfry Spire',
    kind: 'watchtower',
    sublocation: 'Village – Chapel Ruins',
    x: 294, y: 28.0, z: -56, width: 6.8, depth: 6.8, height: 22.0, rotY: 0,
    roofStyle: 'domed_bell', damage: 'weathered', storeys: 4, material: 'stone',
    hasBalcony: true, walkableRoof: true,
    purpose: 'Slender domed belfry towering above the northeastern headland.',
  },
  {
    id: 'vb_chapel_cloister_w',
    name: 'West Cloister Ruin',
    kind: 'ruined_building',
    sublocation: 'Village – Chapel Ruins',
    x: 270, y: 28.0, z: -38, width: 8.4, depth: 11.2, height: 9.0, rotY: 0.02,
    roofStyle: 'collapsed', damage: 'ruined', storeys: 1, material: 'stone',
    hasInterior: true, walkableRoof: true,
    purpose: 'Collapsed arcaded monk walkway framing the entrance from Old Market Square.',
  },
  {
    id: 'vb_chapel_shrine',
    name: 'Sunken Reliquary Shrine',
    kind: 'shrine',
    sublocation: 'Village – Chapel Ruins',
    x: 272, y: 28.0, z: -54, width: 5.5, depth: 5.5, height: 7.4, rotY: -0.25,
    roofStyle: 'domed_bell', damage: 'partial', storeys: 1, material: 'stone',
    purpose: 'Ancient cliffside memorial shrine overlooking the deep gorge.',
  },
  {
    id: 'vb_chapel_catacomb_entry',
    name: 'Catacomb Descent Shaft',
    kind: 'catacomb_entrance',
    sublocation: 'Village – Chapel Ruins',
    x: 290, y: 28.0, z: -31, width: 6.2, depth: 6.2, height: 5.5, rotY: 0,
    roofStyle: 'flat_crenellated', damage: 'weathered', storeys: 1, material: 'stone',
    skipAutoCollider: true,
    purpose: 'Open stone vertical shaft with iron rungs plunging down into the Underground Catacombs.',
  },

  // ---- 8. Village – Underground Catacombs (2 subterranean monumental halls) ----
  {
    id: 'vb_catacombs_main',
    name: 'Vaulted Ossuary Hall',
    kind: 'catacomb_entrance',
    sublocation: 'Village – Underground Catacombs',
    x: 268, y: 10.5, z: -26, width: 38.0, depth: 32.0, height: 7.2, rotY: 0,
    roofStyle: 'vaulted_subterranean', damage: 'weathered', storeys: 1, material: 'stone',
    hasInterior: true, skipAutoCollider: true,
    purpose: 'Multi-chamber underground stone corridor network with arches, alcoves, and rubble drifts.',
  },

  // ---- 9. Village – Three-Seal Crypt (1 monumental sealed chamber) ----
  {
    id: 'vb_three_seal_crypt',
    name: 'Three-Seal Crypt Chamber',
    kind: 'crypt_vault',
    sublocation: 'Village – Three-Seal Crypt',
    x: 298, y: 8.5, z: 10, width: 32.0, depth: 30.0, height: 9.8, rotY: 0,
    roofStyle: 'vaulted_subterranean', damage: 'intact', storeys: 1, material: 'stone',
    hasInterior: true, skipAutoCollider: true,
    purpose: 'Grand sealed underground sanctum housing three carved seal pedestals and runic vault door.',
  },

  // ---- 10. Village – Eastern Exit (4 structures) ----
  {
    id: 'vb_east_gatehouse',
    name: 'Eastern Frontier Gatehouse',
    kind: 'gatehouse',
    sublocation: 'Village – Eastern Exit',
    x: 316, y: 25.0, z: 30, width: 10.0, depth: 18.0, height: 15.0, rotY: 0,
    roofStyle: 'flat_crenellated', damage: 'weathered', storeys: 2, material: 'stone',
    hasBalcony: true, walkableRoof: true, skipAutoCollider: true,
    purpose: 'Fortified eastern arch looking out toward the distant Shadow Forest ridge.',
  },
  {
    id: 'vb_east_guardhouse',
    name: 'Frontier Guard Barracks',
    kind: 'barracks',
    sublocation: 'Village – Eastern Exit',
    x: 292, y: 25.0, z: 18, width: 11.4, depth: 8.2, height: 10.6, rotY: 0.04,
    roofStyle: 'gable_slate', damage: 'weathered', storeys: 2, material: 'stone',
    hasBalcony: true, hasWindows: true, walkableRoof: true,
    purpose: 'Heavy eastern garrison building flanking the frontier road.',
  },
  {
    id: 'vb_east_storehouse',
    name: 'Caravan Outpost Shed',
    kind: 'storehouse',
    sublocation: 'Village – Eastern Exit',
    x: 292, y: 25.0, z: 42, width: 9.6, depth: 7.5, height: 9.2, rotY: -0.05,
    roofStyle: 'hipped_tile', damage: 'partial', storeys: 2, material: 'timber',
    hasWindows: true, walkableRoof: true,
    purpose: 'Last merchant supply house before the eastern forest border.',
  },
  {
    id: 'vb_east_watchtower',
    name: 'Frontier Bastion Tower',
    kind: 'watchtower',
    sublocation: 'Village – Eastern Exit',
    x: 314, y: 25.0, z: 46, width: 7.5, depth: 7.5, height: 19.5, rotY: 0,
    roofStyle: 'flat_crenellated', damage: 'weathered', storeys: 3, material: 'stone',
    hasBalcony: true, walkableRoof: true,
    purpose: 'Eastern lookout standing sentinel over the frontier chasm.',
  },
];

/**
 * Deliberate Progression Gates preventing ordinary street bypass.
 * Players must use authored Prince of Persia parkour routes instead of walking straight through.
 */
export const VILLAGE_PROGRESSION_GATES: VillageGateDef[] = [
  {
    id: 'gate_moonlit_portcullis',
    label: 'Collapsed Moonlit Gatehouse Portcullis',
    sublocation: 'Village – Moonlit Approach',
    minX: 160.5, maxX: 163.5, minY: 20.0, maxY: 26.8, minZ: -5.5, maxZ: 5.5,
    bypassMethod: 'Wall-run / climb North or South Bastion Wall and pole-swing onto the Gatehouse rampart.',
  },
  {
    id: 'gate_north_street_barricade',
    label: 'North Street Rubble Barricade',
    sublocation: 'Village – North Street',
    minX: 205.5, maxX: 209.5, minY: 21.5, maxY: 26.8, minZ: -5.6, maxZ: 5.6,
    bypassMethod: 'Climb balconies / awnings to the Bridge House roof, swing across the banner into Old Market Square.',
  },
  {
    id: 'gate_navi_terrace_barrier',
    label: 'Broken Manor Terrace Arch',
    sublocation: "Village – Navi's Residence",
    minX: 196.0, maxX: 220.0, minY: 24.0, maxY: 29.8, minZ: -35.8, maxZ: -32.2,
    bypassMethod: 'Climb Apothecary Balcony House and wall-run into the upper manor balcony.',
  },
  {
    id: 'gate_eastern_frontier_gate',
    label: 'Sealed Eastern Frontier Iron Gate',
    sublocation: 'Village – Eastern Exit',
    minX: 314.5, maxX: 317.5, minY: 24.5, maxY: 32.0, minZ: 24.0, maxZ: 36.0,
    bypassMethod: 'Sealed frontier exit marking the boundary toward future Shadow Forest district.',
  },
];

/**
 * Multi-tier walkable platforms:
 * - Physical Highland Viaduct connecting Coastal Crimson Ridge Hamlet -> Village – Moonlit Approach
 * - Northern Keep High Trail connecting Crownwall Keep -> Approach Upper Rampart
 * - All tiered village plazas, streets, alleys, balconies, walkable rooftops
 * - Real underground catacomb corridors & Three-Seal Crypt floor
 */
export const VILLAGE_PLATFORMS: VillagePlatform[] = [
  // ---- COAST -> VILLAGE PHYSICAL BRIDGE 1: Highland Stone Viaduct ----
  {
    id: 'bridge_hamlet_to_midridge',
    label: 'Highland Stone Viaduct',
    sublocation: 'Village – Moonlit Approach',
    minX: 48.0, maxX: 96.0, minZ: -2.6, maxZ: 3.0,
    height: 20.5, rampAxis: 'x', rampStart: 48.0, rampEnd: 96.0, startHeight: 8.8, endHeight: 20.5,
    isElevatedDeck: true, surface: 'stone',
  },
  {
    id: 'bridge_midridge_landing',
    label: 'Mid-Ridge Gate Pier',
    sublocation: 'Village – Moonlit Approach',
    minX: 95.0, maxX: 108.0, minZ: -3.2, maxZ: 3.6,
    height: 20.5, isElevatedDeck: true, surface: 'stone',
  },
  {
    id: 'bridge_midridge_to_approach',
    label: 'Moonlit Approach Causeway',
    sublocation: 'Village – Moonlit Approach',
    minX: 107.0, maxX: 140.0, minZ: -3.0, maxZ: 3.4,
    height: 21.0, rampAxis: 'x', rampStart: 107.0, rampEnd: 140.0, startHeight: 20.5, endHeight: 20.5,
    isElevatedDeck: true, surface: 'stone',
  },

  // ---- COAST -> VILLAGE PHYSICAL BRIDGE 2: Crownwall Keep High Trail ----
  {
    id: 'bridge_keep_to_ridge',
    label: 'Crownwall High Viaduct',
    sublocation: 'Village – Moonlit Approach',
    minX: 29.0, maxX: 92.0, minZ: -36.5, maxZ: -31.0,
    height: 31.0, rampAxis: 'x', rampStart: 29.0, rampEnd: 92.0, startHeight: 12.8, endHeight: 31.0,
    isElevatedDeck: true, surface: 'stone',
  },
  {
    id: 'bridge_keep_ridge_walk',
    label: 'High Cliff Gallery',
    sublocation: 'Village – Moonlit Approach',
    minX: 91.0, maxX: 158.0, minZ: -36.0, maxZ: -30.5,
    height: 31.0, isElevatedDeck: true, surface: 'stone',
  },

  // ---- TIER 1: Moonlit Approach Forecourt & Gate Rampart ----
  {
    id: 'pl_approach_court',
    label: 'Village – Moonlit Approach',
    sublocation: 'Village – Moonlit Approach',
    minX: 134.0, maxX: 162.0, minZ: -28.0, maxZ: 28.0,
    height: 20.5, surface: 'stone',
  },
  {
    id: 'pl_gatehouse_top',
    label: 'Gatehouse Rampart',
    sublocation: 'Village – Moonlit Approach',
    minX: 157.0, maxX: 167.0, minZ: -10.0, maxZ: 10.0,
    height: 31.2, isElevatedDeck: true, surface: 'stone',
  },
  {
    id: 'pl_approach_ramp_to_north',
    label: 'Gatehouse Descent Ramp',
    sublocation: 'Village – North Street',
    minX: 162.0, maxX: 170.0, minZ: -5.5, maxZ: 5.5,
    height: 22.0, rampAxis: 'x', rampStart: 162.0, rampEnd: 170.0, startHeight: 20.5, endHeight: 22.0,
    surface: 'stone',
  },

  // ---- TIER 2: North Street ----
  {
    id: 'pl_north_street',
    label: 'Village – North Street',
    sublocation: 'Village – North Street',
    minX: 168.0, maxX: 215.0, minZ: -24.0, maxZ: 24.0,
    height: 22.0, surface: 'stone',
  },
  {
    id: 'pl_bridge_house_floor',
    label: 'Bridge House Upper Gallery',
    sublocation: 'Village – North Street',
    minX: 182.3, maxX: 189.7, minZ: -7.5, maxZ: 7.5,
    height: 27.6, isElevatedDeck: true, surface: 'wood',
  },
  {
    id: 'pl_bridge_house_roof',
    label: 'Bridge House Ridge Walk',
    sublocation: 'Village – North Street',
    minX: 182.0, maxX: 190.0, minZ: -7.5, maxZ: 7.5,
    height: 33.4, isElevatedDeck: true, surface: 'slate',
  },
  {
    id: 'pl_north_ramp_to_market',
    label: 'Market Plaza Steps',
    sublocation: 'Village – Old Market Square',
    minX: 210.0, maxX: 220.0, minZ: -6.0, maxZ: 6.0,
    height: 24.5, rampAxis: 'x', rampStart: 210.0, rampEnd: 220.0, startHeight: 22.0, endHeight: 24.5,
    surface: 'stone',
  },

  // ---- TIER 3: Old Market Square ----
  {
    id: 'pl_market_square',
    label: 'Village – Old Market Square',
    sublocation: 'Village – Old Market Square',
    minX: 214.0, maxX: 262.0, minZ: -26.0, maxZ: 24.0,
    height: 24.5, surface: 'stone',
  },
  {
    id: 'pl_market_tavern_roof',
    label: 'Pale Lantern Roof',
    sublocation: 'Village – Old Market Square',
    minX: 223.5, maxX: 236.5, minZ: -21.2, maxZ: -11.8,
    height: 35.0, isElevatedDeck: true, surface: 'slate',
  },
  {
    id: 'pl_market_guild_roof',
    label: 'Guildhouse Roof',
    sublocation: 'Village – Old Market Square',
    minX: 242.2, maxX: 253.8, minZ: -21.3, maxZ: -12.3,
    height: 34.4, isElevatedDeck: true, surface: 'slate',
  },
  {
    id: 'pl_market_to_chapel_ramp',
    label: 'Chapel Ascent Steps',
    sublocation: 'Village – Chapel Ruins',
    minX: 258.0, maxX: 270.0, minZ: -38.0, maxZ: -28.0,
    height: 28.0, rampAxis: 'z', rampStart: -28.0, rampEnd: -38.0, startHeight: 24.5, endHeight: 28.0,
    surface: 'stone',
  },

  // ---- TIER 4: Navi's Residence ----
  {
    id: 'pl_navi_terrace',
    label: "Village – Navi's Residence",
    sublocation: "Village – Navi's Residence",
    minX: 184.0, maxX: 230.0, minZ: -66.0, maxZ: -30.0,
    height: 27.5, surface: 'stone',
  },
  {
    id: 'pl_navi_upper_floor',
    label: "Navi's Upper Hall",
    sublocation: "Village – Navi's Residence",
    minX: 201.5, maxX: 214.5, minZ: -53.0, maxZ: -43.0,
    height: 32.5, isElevatedDeck: true, surface: 'wood',
  },
  {
    id: 'pl_navi_balcony_s',
    label: "Navi's South Balcony",
    sublocation: "Village – Navi's Residence",
    minX: 202.0, maxX: 214.0, minZ: -43.0, maxZ: -39.5,
    height: 32.5, isElevatedDeck: true, surface: 'wood',
  },
  {
    id: 'pl_navi_roof',
    label: "Navi's Manor Roof",
    sublocation: "Village – Navi's Residence",
    minX: 201.2, maxX: 214.8, minZ: -53.2, maxZ: -42.8,
    height: 39.2, isElevatedDeck: true, surface: 'slate',
  },

  // ---- TIER 5: Broken Watchtower Summit ----
  {
    id: 'pl_watch_crest',
    label: 'Village – Broken Watchtower',
    sublocation: 'Village – Broken Watchtower',
    minX: 222.0, maxX: 270.0, minZ: -98.0, maxZ: -62.0,
    height: 32.0, surface: 'stone',
  },
  {
    id: 'pl_watch_mid_deck',
    label: 'Watchtower Mid Battlement',
    sublocation: 'Village – Broken Watchtower',
    minX: 240.0, maxX: 252.0, minZ: -86.0, maxZ: -74.0,
    height: 44.5, isElevatedDeck: true, surface: 'wood',
  },
  {
    id: 'pl_watch_crown',
    label: 'Broken Watchtower Crown',
    sublocation: 'Village – Broken Watchtower',
    minX: 241.0, maxX: 251.0, minZ: -85.0, maxZ: -75.0,
    height: 55.2, isElevatedDeck: true, surface: 'stone',
  },
  {
    id: 'pl_watch_to_navi_steps',
    label: 'Watchtower Stone Stair',
    sublocation: 'Village – Broken Watchtower',
    minX: 224.0, maxX: 234.0, minZ: -66.0, maxZ: -54.0,
    height: 32.0, rampAxis: 'z', rampStart: -54.0, rampEnd: -66.0, startHeight: 27.5, endHeight: 32.0,
    surface: 'stone',
  },

  // ---- TIER 6: Hidden Survivor Shelter ----
  {
    id: 'pl_shelter_court',
    label: 'Village – Survivor Shelter',
    sublocation: 'Village – Survivor Shelter',
    minX: 168.0, maxX: 218.0, minZ: 34.0, maxZ: 74.0,
    height: 19.0, surface: 'dirt',
  },
  {
    id: 'pl_shelter_entry_ramp',
    label: 'Hidden Cliff Descent',
    sublocation: 'Village – Survivor Shelter',
    minX: 170.0, maxX: 178.0, minZ: 22.0, maxZ: 36.0,
    height: 22.0, rampAxis: 'z', rampStart: 22.0, rampEnd: 36.0, startHeight: 22.0, endHeight: 19.0,
    surface: 'rock',
  },

  // ---- TIER 7: Chapel Ruins ----
  {
    id: 'pl_chapel_terrace',
    label: 'Village – Chapel Ruins',
    sublocation: 'Village – Chapel Ruins',
    minX: 262.0, maxX: 306.0, minZ: -66.0, maxZ: -24.0,
    height: 28.0, surface: 'stone',
  },
  {
    id: 'pl_chapel_balcony',
    label: 'Chapel Choir Loft',
    sublocation: 'Village – Chapel Ruins',
    minX: 277.0, maxX: 291.0, minZ: -54.5, maxZ: -49.0,
    height: 34.5, isElevatedDeck: true, surface: 'stone',
  },

  // ---- SUBTERRANEAN TIER A: Underground Catacombs ----
  {
    id: 'pl_catacombs_main',
    label: 'Village – Underground Catacombs',
    sublocation: 'Village – Underground Catacombs',
    minX: 248.0, maxX: 296.0, minZ: -42.0, maxZ: -10.0,
    height: 10.5, isSubterranean: true, ceilingY: 17.5, surface: 'stone',
  },
  {
    id: 'pl_catacombs_crypt_tunnel',
    label: 'Catacomb Vault Corridor',
    sublocation: 'Village – Underground Catacombs',
    minX: 280.0, maxX: 294.0, minZ: -12.0, maxZ: 2.0,
    height: 10.5, rampAxis: 'z', rampStart: -12.0, rampEnd: 2.0, startHeight: 10.5, endHeight: 8.5,
    isSubterranean: true, ceilingY: 16.5, surface: 'stone',
  },

  // ---- SUBTERRANEAN TIER B: Three-Seal Crypt ----
  {
    id: 'pl_three_seal_crypt',
    label: 'Village – Three-Seal Crypt',
    sublocation: 'Village – Three-Seal Crypt',
    minX: 280.0, maxX: 316.0, minZ: -5.0, maxZ: 25.0,
    height: 8.5, isSubterranean: true, ceilingY: 18.0, surface: 'stone',
  },

  // ---- EAST FRONTIER: Eastern Exit ----
  {
    id: 'pl_market_to_exit',
    label: 'East Frontier Causeway',
    sublocation: 'Village – Eastern Exit',
    minX: 258.0, maxX: 284.0, minZ: 18.0, maxZ: 30.0,
    height: 25.0, rampAxis: 'x', rampStart: 258.0, rampEnd: 284.0, startHeight: 24.5, endHeight: 25.0,
    surface: 'stone',
  },
  {
    id: 'pl_eastern_exit',
    label: 'Village – Eastern Exit',
    sublocation: 'Village – Eastern Exit',
    minX: 280.0, maxX: 326.0, minZ: 14.0, maxZ: 48.0,
    height: 25.0, surface: 'stone',
  },
];

/** Compute walkable Y in the Abandoned Village (supports elevated roofs & underground chambers!). */
export function sampleVillageWalkableY(x: number, currentY: number, z: number): number {
  let best = sampleVillageHeight(x, z);

  // If the actor is clearly underground beneath the village ceiling, check subterranean floors first!
  const inSubterraneanDepth = currentY < 19.0;
  if (inSubterraneanDepth) {
    let subBest = -Infinity;
    for (let i = 0; i < VILLAGE_PLATFORMS.length; i++) {
      const p = VILLAGE_PLATFORMS[i];
      if (!p.isSubterranean) continue;
      if (x < p.minX || x > p.maxX || z < p.minZ || z > p.maxZ) continue;
      let h = p.height;
      if (p.rampAxis && p.rampStart !== undefined && p.rampEnd !== undefined) {
        const coord = p.rampAxis === 'x' ? x : z;
        const t = clamp01((coord - p.rampStart) / (p.rampEnd - p.rampStart || 1));
        h = (p.startHeight ?? h) + ((p.endHeight ?? h) - (p.startHeight ?? h)) * t;
      }
      if (h > subBest) subBest = h;
    }
    if (subBest > -Infinity) return subBest;
  }

  for (let i = 0; i < VILLAGE_PLATFORMS.length; i++) {
    const p = VILLAGE_PLATFORMS[i];
    if (p.isSubterranean) continue;
    if (x < p.minX || x > p.maxX || z < p.minZ || z > p.maxZ) continue;
    let h = p.height;
    if (p.rampAxis && p.rampStart !== undefined && p.rampEnd !== undefined) {
      const coord = p.rampAxis === 'x' ? x : z;
      const t = clamp01((coord - p.rampStart) / (p.rampEnd - p.rampStart || 1));
      h = (p.startHeight ?? h) + ((p.endHeight ?? h) - (p.startHeight ?? h)) * t;
    }
    if (h <= currentY + VILLAGE_STEP_UP + 0.15 && h > best) {
      best = h;
    }
  }
  return best;
}

/** Combined walkable ground query across Coastal Opening + Highland Viaduct + Abandoned Village. */
export function sampleCombinedWalkableY(x: number, currentY: number, z: number): number {
  if (x < 48) {
    return sampleCoastalWalkableY(x, currentY, z);
  }
  if (x <= 134) {
    // Overlap seam: pick max of coastal surface and viaduct/high-trail decks below player
    let best = sampleCoastalWalkableY(x, currentY, z);
    for (let i = 0; i < VILLAGE_PLATFORMS.length; i++) {
      const p = VILLAGE_PLATFORMS[i];
      if (p.isSubterranean) continue;
      if (x < p.minX || x > p.maxX || z < p.minZ || z > p.maxZ) continue;
      let h = p.height;
      if (p.rampAxis && p.rampStart !== undefined && p.rampEnd !== undefined) {
        const coord = p.rampAxis === 'x' ? x : z;
        const t = clamp01((coord - p.rampStart) / (p.rampEnd - p.rampStart || 1));
        h = (p.startHeight ?? h) + ((p.endHeight ?? h) - (p.startHeight ?? h)) * t;
      }
      if (h <= currentY + VILLAGE_STEP_UP + 0.15 && h > best) {
        best = h;
      }
    }
    return best;
  }
  return sampleVillageWalkableY(x, currentY, z);
}

/** Combined continuous terrain heightfield (no decks/bridges). */
export function sampleCombinedTerrainHeight(x: number, z: number): number {
  if (x < 126) return sampleCoastalHeight(x, z);
  return sampleVillageHeight(x, z);
}

/** Exact solid BoxColliders derived from village buildings + deliberate progression gates. */
export const VILLAGE_BOX_COLLIDERS: BoxCollider[] = [
  // Progression gates preventing ordinary ground-level street bypass
  ...VILLAGE_PROGRESSION_GATES.map((g) => ({
    id: g.id,
    minX: g.minX,
    maxX: g.maxX,
    minY: g.minY,
    maxY: g.maxY,
    minZ: g.minZ,
    maxZ: g.maxZ,
    blocksCamera: true,
  })),
  // Solid building shells (hollow interiors, arches & underground chambers have skipAutoCollider: true)
  // Exact OBB rotY preserves true collision alignment for angled & 90°-rotated buildings (e.g. vb_market_balcony_e).
  ...VILLAGE_BUILDINGS.filter((b) => !b.skipAutoCollider).map((b) => {
    const hw = b.width * 0.5;
    const hd = b.depth * 0.5;
    return {
      id: `col_${b.id}`,
      minX: b.x - hw,
      maxX: b.x + hw,
      minY: b.y,
      maxY: b.y + b.height,
      minZ: b.z - hd,
      maxZ: b.z + hd,
      blocksCamera: true,
      rotY: b.rotY || undefined,
    };
  }),
  // Flanking piers for Moonlit Gatehouse (leaving center arch cleanly open up to the portcullis!)
  { id: 'col_gate_pier_n', minX: 158.0, maxX: 166.0, minY: 20.0, maxY: 34.5, minZ: -10.0, maxZ: -4.8, blocksCamera: true },
  { id: 'col_gate_pier_s', minX: 158.0, maxX: 166.0, minY: 20.0, maxY: 34.5, minZ: 4.8, maxZ: 10.0, blocksCamera: true },
  { id: 'col_gate_bridge', minX: 157.5, maxX: 166.5, minY: 26.9, maxY: 31.1, minZ: -5.2, maxZ: 5.2, blocksCamera: true },
  // Flanking piers for Eastern Frontier Gatehouse
  { id: 'col_east_pier_n', minX: 312.0, maxX: 320.0, minY: 24.5, maxY: 39.0, minZ: 20.5, maxZ: 24.8, blocksCamera: true },
  { id: 'col_east_pier_s', minX: 312.0, maxX: 320.0, minY: 24.5, maxY: 39.0, minZ: 35.2, maxZ: 39.5, blocksCamera: true },
  // Bridge House side piers (leaving North Street passage beneath open!)
  { id: 'col_bridge_pier_n', minX: 182.5, maxX: 189.5, minY: 22.0, maxY: 27.6, minZ: -7.5, maxZ: -3.2, blocksCamera: true },
  { id: 'col_bridge_pier_s', minX: 182.5, maxX: 189.5, minY: 22.0, maxY: 27.6, minZ: 3.2, maxZ: 7.5, blocksCamera: true },
  // Navi's Residence hollow ground side walls (front doorway open!)
  { id: 'col_navi_w', minX: 201.0, maxX: 202.2, minY: 27.5, maxY: 39.0, minZ: -53.2, maxZ: -42.8, blocksCamera: true },
  { id: 'col_navi_e', minX: 213.8, maxX: 215.0, minY: 27.5, maxY: 39.0, minZ: -53.2, maxZ: -42.8, blocksCamera: true },
  { id: 'col_navi_n', minX: 201.0, maxX: 215.0, minY: 27.5, maxY: 39.0, minZ: -53.5, maxZ: -52.3, blocksCamera: true },
  // Chapel Ruins hollow nave walls (open front doorway & altar!)
  { id: 'col_chapel_w', minX: 276.2, maxX: 277.6, minY: 28.0, maxY: 43.0, minZ: -55.0, maxZ: -33.0, blocksCamera: true },
  { id: 'col_chapel_e', minX: 290.4, maxX: 291.8, minY: 28.0, maxY: 43.0, minZ: -55.0, maxZ: -33.0, blocksCamera: true },
  { id: 'col_chapel_n', minX: 276.2, maxX: 291.8, minY: 28.0, maxY: 44.0, minZ: -55.5, maxZ: -54.0, blocksCamera: true },
  // Survivor Shelter palisade wings (leaving hidden gap open on west side!)
  { id: 'col_shelter_pal_e', minX: 185.0, maxX: 206.0, minY: 19.0, maxY: 24.4, minZ: 38.5, maxZ: 41.5, blocksCamera: true },
  // Three-Seal Crypt outer bounding masonry (leaving tunnel entry from Catacombs open!)
  { id: 'col_crypt_e', minX: 315.5, maxX: 318.0, minY: 8.0, maxY: 19.0, minZ: -6.0, maxZ: 26.0, blocksCamera: true },
  { id: 'col_crypt_s', minX: 279.0, maxX: 318.0, minY: 8.0, maxY: 19.0, minZ: 24.5, maxZ: 27.0, blocksCamera: true },
];

/** Solid cylindrical colliders for free-standing columns, shrine plinth, & crypt pillars. */
export const VILLAGE_CYLINDER_COLLIDERS: CylinderCollider[] = [
  // Old Market Square central monument plinth
  { id: 'cyl_market_shrine', x: 238, z: 0, radius: 2.0, minY: 24.5, maxY: 31.0, blocksCamera: true },
  // Underground Catacomb vaulted columns
  { id: 'cyl_cat_1', x: 260, z: -32, radius: 1.0, minY: 10.5, maxY: 17.5, blocksCamera: true },
  { id: 'cyl_cat_2', x: 274, z: -32, radius: 1.0, minY: 10.5, maxY: 17.5, blocksCamera: true },
  { id: 'cyl_cat_3', x: 260, z: -18, radius: 1.0, minY: 10.5, maxY: 17.5, blocksCamera: true },
  { id: 'cyl_cat_4', x: 274, z: -18, radius: 1.0, minY: 10.5, maxY: 17.5, blocksCamera: true },
  // Three-Seal Crypt seal pedestals (distinct landmark columns!)
  { id: 'cyl_crypt_seal_1', x: 290, z: 10, radius: 1.1, minY: 8.5, maxY: 12.2, blocksCamera: true },
  { id: 'cyl_crypt_seal_2', x: 300, z: 2, radius: 1.1, minY: 8.5, maxY: 12.2, blocksCamera: true },
  { id: 'cyl_crypt_seal_3', x: 300, z: 18, radius: 1.1, minY: 8.5, maxY: 12.2, blocksCamera: true },
];

/** Exact named sublocation label lookup matching PDF naming verbatim. */
export function getVillageZoneName(x: number, y: number, z: number): VillageSublocationName | null {
  if (x < 96) return null;

  // Subterranean layers take priority when below ground surface
  if (y < 18.2) {
    if (x >= 278 && x <= 320 && z >= -7 && z <= 27) return 'Village – Three-Seal Crypt';
    if (x >= 244 && x <= 300 && z >= -45 && z <= 3) return 'Village – Underground Catacombs';
  }

  if (x >= 165 && x <= 222 && z >= 32 && z <= 78) return 'Village – Survivor Shelter';
  if (x >= 278 && z >= 12 && z <= 52) return 'Village – Eastern Exit';
  if (x >= 220 && z <= -60) return 'Village – Broken Watchtower';
  if (x >= 260 && z <= -22) return 'Village – Chapel Ruins';
  if (x >= 182 && x <= 232 && z <= -28) return "Village – Navi's Residence";
  if (x >= 214 && x <= 264) return 'Village – Old Market Square';
  if (x >= 166 && x < 214) return 'Village – North Street';
  return 'Village – Moonlit Approach';
}

/** Curated waypoints across all 10 named Village sublocations + Coast-to-Village Bridge. */
export const VILLAGE_WAYPOINTS: VillageWaypoint[] = [
  {
    id: 'village_approach',
    name: 'Village – Moonlit Approach',
    x: 146, y: 20.5, z: 0, yaw: -Math.PI / 2,
    zone: 'Village – Moonlit Approach',
    description: 'Fortified approach gatehouse connected to the coast via the Highland Stone Viaduct.',
  },
  {
    id: 'village_north_street',
    name: 'Village – North Street',
    x: 179, y: 22.0, z: 0, yaw: Math.PI / 2,
    zone: 'Village – North Street',
    description: 'Dense narrow medieval market lane shadowed by the North Arch Bridge House.',
  },
  {
    id: 'village_market',
    name: 'Village – Old Market Square',
    x: 230, y: 24.5, z: 3, yaw: -Math.PI * 0.65,
    zone: 'Village – Old Market Square',
    description: 'Tiered ruined market plaza surrounding the central Wayfarer Shrine.',
  },
  {
    id: 'village_navi',
    name: "Village – Navi's Residence",
    x: 208, y: 27.5, z: -38, yaw: Math.PI,
    zone: "Village – Navi's Residence",
    description: 'Three-storey stone-and-timber manor overlooking the market square.',
  },
  {
    id: 'village_watchtower',
    name: 'Village – Broken Watchtower',
    x: 238, y: 32.0, z: -70, yaw: -Math.PI * 0.78,
    zone: 'Village – Broken Watchtower',
    description: 'Towering ruined citadel spire crowning the northern cliff crest.',
  },
  {
    id: 'village_shelter',
    name: 'Village – Survivor Shelter',
    x: 188, y: 19.0, z: 48, yaw: 0,
    zone: 'Village – Survivor Shelter',
    description: 'Concealed cliffside refuge with palisade wall, sleeping quarters, and hearth hall.',
  },
  {
    id: 'village_chapel',
    name: 'Village – Chapel Ruins',
    x: 284, y: 28.0, z: -34, yaw: Math.PI,
    zone: 'Village – Chapel Ruins',
    description: 'Domed Gothic ruined chapel hiding the vertical drop into the Catacombs.',
  },
  {
    id: 'village_catacombs',
    name: 'Village – Underground Catacombs',
    x: 268, y: 10.5, z: -26, yaw: 0,
    zone: 'Village – Underground Catacombs',
    description: 'Subterranean vaulted ossuary network beneath the Chapel and Market.',
    isUnderground: true,
  },
  {
    id: 'village_crypt',
    name: 'Village – Three-Seal Crypt',
    x: 294, y: 8.5, z: 10, yaw: -Math.PI / 2,
    zone: 'Village – Three-Seal Crypt',
    description: 'Monumental sealed vault housing three ancient stone seal pedestals.',
    isUnderground: true,
  },
  {
    id: 'village_exit',
    name: 'Village – Eastern Exit',
    x: 300, y: 25.0, z: 30, yaw: -Math.PI / 2,
    zone: 'Village – Eastern Exit',
    description: 'Fortified eastern frontier arch overlooking the Shadow Forest horizon.',
  },
];
