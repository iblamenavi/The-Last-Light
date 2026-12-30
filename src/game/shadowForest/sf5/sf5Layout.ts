import { fbm2 } from '../../coastal/coastalTerrain';
import type { BoxCollider, CylinderCollider } from '../../types';
import { sampleShadowForestHeight } from '../shadowForestLayout';
import type {
  SF5BannerDef,
  SF5GateDef,
  SF5LanternDef,
  SF5LocationMeta,
  SF5LocationName,
  SF5Platform,
  SF5RootArchDef,
  SF5StructureDef,
  SF5TreeDef,
  SF5VineDef,
  SF5WaterBasinDef,
  SF5Waypoint,
} from './sf5Types';

/**
 * Aurelion District 2: Shadow Forest — SF-5 (Deep Interior, Locations 6–10)
 * Pure-TypeScript Winding Enclosed Layout, Terrain Heightfield, 3-Tier Verticality,
 * Giant Root Arches, Dark Water Basin & Monumental Heartwood Chamber.
 *
 * Connects seamlessly to SF-4 via the Root-Shattered Breach bypassing
 * SF-4's preserved iron seal (`gate_sf_hr_sf5_seal`, z=18..30) on its south flank
 * (`x=1196..1222, z=27.0..38.0, y=46.0 -> 45.4`).
 */

export const SF5_BOUNDS = {
  minX: 1196,
  maxX: 2104,
  minZ: -38,
  maxZ: 74,
} as const;

export const SF5_TERRAIN_RECT = {
  minX: 1212,
  maxX: 2140,
  minZ: -84,
  maxZ: 120,
} as const;

export const SF5_ENTRY_X = 1216;
export const SF5_STEP_UP = 0.72;

export function isInSF5(x: number, z: number): boolean {
  return x >= 1216 && x <= 2130 && z >= -80 && z <= 116;
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / (edge1 - edge0 || 1));
  return t * t * (3 - 2 * t);
}

export const SF5_LOCATIONS: SF5LocationMeta[] = [
  {
    name: "Shadow Forest – Hunter's Ruins (Deep Interior)",
    shortLabel: "Deep Hunter's Ruins",
    order: 6,
    minX: 1216,
    maxX: 1400,
    centerX: 1308,
    centerY: 42.0,
    centerZ: 28,
    enclosureRatioTarget: 0.85,
    tierSpan: 'Tier 2 (38m–48m)',
    progressionRequirement: 'Slip south through the Root-Shattered Breach past the SF-4 gate and brave the overgrown ruins & pendulum gauntlet.',
  },
  {
    name: 'Shadow Forest – Forgotten Shrine',
    shortLabel: 'Forgotten Shrine',
    order: 7,
    minX: 1400,
    maxX: 1580,
    centerX: 1490,
    centerY: 42.0,
    centerZ: 4,
    enclosureRatioTarget: 0.9,
    tierSpan: 'Tier 1–3 (36m–54m)',
    progressionRequirement: 'Descend through the rib-vaulted root tunnel into the sunken shrine dais, then ascend the 16m chimney shaft.',
  },
  {
    name: 'Shadow Forest – Blackwater Clearing',
    shortLabel: 'Blackwater Clearing',
    order: 8,
    minX: 1580,
    maxX: 1760,
    centerX: 1670,
    centerY: 29.0,
    centerZ: 20,
    enclosureRatioTarget: 0.78,
    tierSpan: 'Tier 1–2 (25.5m water–48m)',
    progressionRequirement: 'Descend the waterfall cliff, cross submerged ruin islands & the bladed woven root bridge, then scale the boulder ramp.',
  },
  {
    name: 'Shadow Forest – Canopy Walk',
    shortLabel: 'Canopy Walk',
    order: 9,
    minX: 1760,
    maxX: 1940,
    centerX: 1850,
    centerY: 59.0,
    centerZ: 28,
    enclosureRatioTarget: 0.76,
    tierSpan: 'Tier 3 (48m–64m)',
    progressionRequirement: 'Wrap around castle-sized elder trunks, swing suspended gaps, and balance the 42m colossal branch highway.',
  },
  {
    name: 'Shadow Forest – Heartwood Chamber',
    shortLabel: 'Heartwood Chamber',
    order: 10,
    minX: 1940,
    maxX: 2096,
    centerX: 2018,
    centerY: 64.0,
    centerZ: 24,
    enclosureRatioTarget: 0.96,
    tierSpan: 'Tier 1–3 (50m–76m crown)',
    progressionRequirement: 'Enter the hollow titan tree, spiral around the central Heartwood pillar through traps & climbs to the 76m sanctuary crown.',
  },
];

export function getSF5SpineZ(x: number): number {
  if (x < 1245) return 35 - smoothstep(1216, 1245, x) * 5;
  if (x < 1300) return 30 - smoothstep(1245, 1300, x) * 14;
  if (x < 1365) return 16 + smoothstep(1300, 1365, x) * 28;
  if (x < 1410) return 44 - smoothstep(1365, 1410, x) * 24;
  if (x < 1495) return 20 - smoothstep(1410, 1495, x) * 20;
  if (x < 1565) return 0 + smoothstep(1495, 1565, x) * 18;
  if (x < 1645) return 18 + smoothstep(1565, 1645, x) * 16;
  if (x < 1710) return 34 - smoothstep(1645, 1710, x) * 30;
  if (x < 1765) return 4 + smoothstep(1710, 1765, x) * 20;
  if (x < 1845) return 24 + smoothstep(1765, 1845, x) * 22;
  if (x < 1900) return 46 - smoothstep(1845, 1900, x) * 38;
  if (x < 1945) return 8 + smoothstep(1900, 1945, x) * 16;
  return 24;
}

export const SF5_WATER_BASIN: SF5WaterBasinDef = {
  id: 'sf5_blackwater_basin',
  centerX: 1656,
  centerZ: 18,
  radiusX: 54,
  radiusZ: 34,
  surfaceY: 25.5,
  bedY: 20.6,
};

export function sampleSF5Height(x: number, z: number): number {
  const stitchT = smoothstep(1212, 1236, x);
  const spineZ = getSF5SpineZ(x);
  const distZ = Math.abs(z - spineZ);

  let floorY = 39.0;
  let cliffOffset = 10.5;
  let cliffGain = 34;

  if (x < 1400) {
    const t = smoothstep(1216, 1300, x);
    floorY = 41.2 * (1 - t) + 34.4 * t;
    const bounce = smoothstep(1315, 1365, x);
    floorY = floorY * (1 - bounce) + 39.2 * bounce;
    cliffOffset = x >= 1274 && x <= 1318 ? 19.0 : 14.2;
    cliffGain = 36;
  } else if (x < 1580) {
    const dip = smoothstep(1400, 1445, x) * (1 - smoothstep(1545, 1580, x));
    floorY = 42.0 - dip * 8.0;
    cliffOffset = x >= 1430 && x <= 1528 ? 19.0 : 9.8;
    cliffGain = 42;
  } else if (x < 1760) {
    const dx = (x - SF5_WATER_BASIN.centerX) / SF5_WATER_BASIN.radiusX;
    const dz = (z - SF5_WATER_BASIN.centerZ) / SF5_WATER_BASIN.radiusZ;
    const ell = Math.sqrt(dx * dx + dz * dz);
    const bowl = 1 - smoothstep(0.76, 1.18, ell);
    floorY = 42.0 * (1 - bowl) + SF5_WATER_BASIN.bedY * bowl;
    if (ell > 0.86 && ell < 1.24) {
      floorY += (ell - 0.86) * 14.0;
    }
    cliffOffset = 30.0;
    cliffGain = 38;
  } else if (x < 1940) {
    const dropIn = smoothstep(1760, 1790, x);
    const dropOut = 1 - smoothstep(1915, 1945, x);
    const abyss = dropIn * dropOut;
    floorY = 42.0 * (1 - abyss) + 22.0 * abyss;
    cliffOffset = 28.0;
    cliffGain = 36;
  } else {
    const dx = x - 2018;
    const dz = z - 24;
    const r = Math.sqrt(dx * dx + dz * dz);
    const well = 1 - smoothstep(14, 38, r);
    floorY = 48.0 * (1 - well) + 30.0 * well;
    cliffOffset = 32.0;
    cliffGain = 40;
  }

  const fbm = fbm2(x * 0.036 + 13.7, z * 0.036 - 8.1, 4);
  const fine = fbm2(x * 0.11 + 4.3, z * 0.11 + 2.7, 2);
  const wallRise = smoothstep(cliffOffset, cliffOffset + 26, distZ);

  let h = floorY + fbm * 2.1 + fine * 0.5 + wallRise * (cliffGain + Math.abs(fbm) * 18);

  const eastMassif = smoothstep(2082, 2135, x);
  h += eastMassif * (38 + Math.abs(fbm) * 16);

  if (z < -48) h += smoothstep(-48, -82, z) * 18;
  if (z > 84) h += smoothstep(84, 118, z) * 18;

  if (stitchT < 1) {
    const prev = sampleShadowForestHeight(Math.min(x, 1218), z);
    h = prev * (1 - stitchT) + h * stitchT;
  }

  // Keep the breach entry corridor recessed beneath the stone deck (1216..1250, z=28..40)
  if (x >= 1212 && x <= 1255 && z >= 26 && z <= 42) {
    const deckCap = 41.8 - smoothstep(1216, 1244, x) * 2.4;
    if (h > deckCap) h = deckCap;
  }

  return h;
}

export const SF5_PLATFORMS: SF5Platform[] = [
  // 0. Root-Shattered Breach bypass south of gate_sf_hr_sf5_seal
  {
    id: 'sf5_breach_spur', label: 'Root-Shattered Gate Breach',
    location: "Shadow Forest – Hunter's Ruins (Deep Interior)",
    minX: 1196, maxX: 1216, minZ: 26.8, maxZ: 36.4,
    height: 46.0, rampAxis: 'x', rampStart: 1200, rampEnd: 1216, startHeight: 46.0, endHeight: 45.4,
    surface: 'root', tier: 2, isEnclosed: true, isBridge: true, thickness: 2.4,
  },
  // 6. Hunter's Ruins (Deep Interior)
  {
    id: 'sf5_hr_entry', label: 'Overgrown Breach Approach',
    location: "Shadow Forest – Hunter's Ruins (Deep Interior)",
    minX: 1216, maxX: 1244, minZ: 30.8, maxZ: 38.0,
    height: 45.4, rampAxis: 'x', rampStart: 1216, rampEnd: 1244, startHeight: 45.4, endHeight: 43.0,
    surface: 'moss_stone', tier: 2, isEnclosed: true, isRestLedge: true, thickness: 2.6,
  },
  {
    id: 'sf5_hr_turn_n', label: 'Split-Tower Root Turn',
    location: "Shadow Forest – Hunter's Ruins (Deep Interior)",
    minX: 1234, maxX: 1244, minZ: 15.0, maxZ: 31.2,
    height: 43.0, rampAxis: 'z', rampStart: 31.0, rampEnd: 15.0, startHeight: 43.0, endHeight: 41.2,
    surface: 'moss_stone', tier: 2, isEnclosed: true, thickness: 2.4,
  },
  {
    id: 'sf5_hr_north_alley', label: 'Root-Strangled North Alley',
    location: "Shadow Forest – Hunter's Ruins (Deep Interior)",
    minX: 1243, maxX: 1278, minZ: 13.8, maxZ: 19.4,
    height: 41.2, rampAxis: 'x', rampStart: 1243, rampEnd: 1278, startHeight: 41.2, endHeight: 38.4,
    surface: 'slate', tier: 2, isEnclosed: true, isInterior: true, thickness: 2.6,
  },
  {
    id: 'sf5_hr_flank_ledge', label: 'Damaged Parapet Shortcut',
    location: "Shadow Forest – Hunter's Ruins (Deep Interior)",
    minX: 1248, maxX: 1274, minZ: 20.6, maxZ: 23.4,
    height: 45.2, surface: 'wood', tier: 2, isOptionalDetour: true, isPrecision: true, thickness: 0.55,
  },
  {
    id: 'sf5_hr_flank_stair', label: 'Breached Wall Access Step',
    location: "Shadow Forest – Hunter's Ruins (Deep Interior)",
    minX: 1243, maxX: 1249, minZ: 19.0, maxZ: 23.4,
    height: 45.2, rampAxis: 'x', rampStart: 1243, rampEnd: 1249, startHeight: 41.2, endHeight: 45.2,
    surface: 'moss_stone', tier: 2, isOptionalDetour: true, thickness: 1.4,
  },
  {
    id: 'sf5_hr_flank_drop', label: 'Courtyard Parapet Drop Step',
    location: "Shadow Forest – Hunter's Ruins (Deep Interior)",
    minX: 1274, maxX: 1280, minZ: 19.0, maxZ: 23.4,
    height: 45.2, rampAxis: 'x', rampStart: 1274, rampEnd: 1280, startHeight: 45.2, endHeight: 38.4,
    surface: 'moss_stone', tier: 2, isOptionalDetour: true, thickness: 1.4,
  },
  {
    id: 'sf5_hr_courtyard', label: "Sunken Hunter's Courtyard",
    location: "Shadow Forest – Hunter's Ruins (Deep Interior)",
    minX: 1278, maxX: 1312, minZ: 9.0, maxZ: 25.0,
    height: 38.0, surface: 'moss_stone', tier: 1, isEnclosed: true, isRestLedge: true, thickness: 2.8,
  },
  {
    id: 'sf5_hr_south_turn', label: 'Hollow Trunk South Bend',
    location: "Shadow Forest – Hunter's Ruins (Deep Interior)",
    minX: 1304, maxX: 1314, minZ: 24.6, maxZ: 44.5,
    height: 38.0, rampAxis: 'z', rampStart: 24.6, rampEnd: 44.5, startHeight: 38.0, endHeight: 39.6,
    surface: 'slate', tier: 2, isEnclosed: true, isInterior: true, thickness: 2.6,
  },
  {
    id: 'sf5_hr_pendulum_hall', label: 'Swinging Axe Cloister',
    location: "Shadow Forest – Hunter's Ruins (Deep Interior)",
    minX: 1313, maxX: 1338, minZ: 39.8, maxZ: 45.4,
    height: 39.6, surface: 'slate', tier: 2, isEnclosed: true, isInterior: true, thickness: 2.6,
  },
  {
    id: 'sf5_hr_wait_bay', label: 'Gauntlet Root Alcove',
    location: "Shadow Forest – Hunter's Ruins (Deep Interior)",
    minX: 1323, maxX: 1329, minZ: 45.2, maxZ: 49.4,
    height: 39.6, surface: 'moss_stone', tier: 2, isEnclosed: true, isRestLedge: true, thickness: 2.4,
  },
  {
    id: 'sf5_hr_blade_gate_hall', label: 'Vertical Cutter & Gate Vault',
    location: "Shadow Forest – Hunter's Ruins (Deep Interior)",
    minX: 1342.8, maxX: 1366, minZ: 39.8, maxZ: 45.4,
    height: 39.6, rampAxis: 'x', rampStart: 1352, rampEnd: 1366, startHeight: 39.6, endHeight: 45.0,
    surface: 'slate', tier: 2, isEnclosed: true, isInterior: true, thickness: 2.8,
  },
  {
    id: 'sf5_hr_east_terrace', label: 'Ruined Bastion Terrace',
    location: "Shadow Forest – Hunter's Ruins (Deep Interior)",
    minX: 1365, maxX: 1378, minZ: 39.0, maxZ: 48.0,
    height: 45.0, surface: 'moss_stone', tier: 2, isEnclosed: true, isRestLedge: true, thickness: 3.0,
  },
  {
    id: 'sf5_hr_exit_bend', label: 'Overgrown Root Bridge East',
    location: "Shadow Forest – Hunter's Ruins (Deep Interior)",
    minX: 1370, maxX: 1380, minZ: 20.0, maxZ: 39.4,
    height: 45.0, rampAxis: 'z', rampStart: 39.0, rampEnd: 20.0, startHeight: 45.0, endHeight: 44.0,
    surface: 'root', tier: 2, isEnclosed: true, isBridge: true, thickness: 1.8,
  },
  {
    id: 'sf5_hr_to_shrine', label: 'Shrine Threshold Archway',
    location: "Shadow Forest – Hunter's Ruins (Deep Interior)",
    minX: 1379, maxX: 1402, minZ: 18.8, maxZ: 25.0,
    height: 44.0, surface: 'moss_stone', tier: 2, isEnclosed: true, thickness: 2.6,
  },
  // 7. Forgotten Shrine
  {
    id: 'sf5_fs_root_tunnel', label: 'Cathedral Root Tunnel',
    location: 'Shadow Forest – Forgotten Shrine',
    minX: 1401, maxX: 1434, minZ: 14.0, maxZ: 24.4,
    height: 44.0, rampAxis: 'x', rampStart: 1401, rampEnd: 1434, startHeight: 44.0, endHeight: 38.0,
    surface: 'root', tier: 2, isEnclosed: true, isInterior: true, thickness: 2.2,
  },
  {
    id: 'sf5_fs_turn_n', label: 'Mossy Shrine Descent',
    location: 'Shadow Forest – Forgotten Shrine',
    minX: 1428, maxX: 1438, minZ: -1.0, maxZ: 15.0,
    height: 38.0, rampAxis: 'z', rampStart: 14.8, rampEnd: -0.6, startHeight: 38.0, endHeight: 36.0,
    surface: 'carved_shrine', tier: 1, isEnclosed: true, isInterior: true, thickness: 2.6,
  },
  {
    id: 'sf5_fs_nave', label: 'Sunken Shrine Pillar Nave',
    location: 'Shadow Forest – Forgotten Shrine',
    minX: 1437, maxX: 1485, minZ: -9.0, maxZ: 11.0,
    height: 36.0, surface: 'carved_shrine', tier: 1, isEnclosed: true, isInterior: true, thickness: 3.0,
  },
  {
    id: 'sf5_fs_nave_stair', label: 'Root-Wrapped Gallery Stair',
    location: 'Shadow Forest – Forgotten Shrine',
    minX: 1438, maxX: 1444, minZ: 8.6, maxZ: 14.4,
    height: 45.0, rampAxis: 'x', rampStart: 1438, rampEnd: 1444, startHeight: 36.0, endHeight: 45.0,
    surface: 'moss_stone', tier: 2, isOptionalDetour: true, isInterior: true, thickness: 1.4,
  },
  {
    id: 'sf5_fs_upper_beam', label: 'Nave Overhead Stone Beam',
    location: 'Shadow Forest – Forgotten Shrine',
    minX: 1444, maxX: 1484, minZ: 8.8, maxZ: 10.6,
    height: 45.0, surface: 'carved_shrine', tier: 2, isOptionalDetour: true, isPrecision: true, isInterior: true, thickness: 0.7,
  },
  {
    id: 'sf5_fs_upper_drop', label: 'Gallery Altar Step',
    location: 'Shadow Forest – Forgotten Shrine',
    minX: 1483, maxX: 1490, minZ: 4.0, maxZ: 10.8,
    height: 45.0, rampAxis: 'z', rampStart: 10.5, rampEnd: 4.0, startHeight: 45.0, endHeight: 38.0,
    surface: 'carved_shrine', tier: 2, isOptionalDetour: true, isInterior: true, thickness: 1.4,
  },
  {
    id: 'sf5_fs_altar_chamber', label: 'Forgotten Shrine Altar Chamber (Reserved)',
    location: 'Shadow Forest – Forgotten Shrine',
    minX: 1484, maxX: 1524, minZ: -12.0, maxZ: 12.0,
    height: 38.0, surface: 'carved_shrine', tier: 1, isEnclosed: true, isInterior: true, isRestLedge: true, thickness: 3.2,
  },
  {
    id: 'sf5_fs_chimney_base', label: 'Chimney Shaft Base',
    location: 'Shadow Forest – Forgotten Shrine',
    minX: 1523, maxX: 1534, minZ: 4.0, maxZ: 16.0,
    height: 38.0, surface: 'wet_rock', tier: 1, isEnclosed: true, isInterior: true, thickness: 2.6,
  },
  {
    id: 'sf5_fs_spiral_stair_1', label: 'Shrine Ascent Stair I',
    location: 'Shadow Forest – Forgotten Shrine',
    minX: 1524, maxX: 1532, minZ: 15.8, maxZ: 28.0,
    height: 46.0, rampAxis: 'z', rampStart: 15.8, rampEnd: 28.0, startHeight: 38.0, endHeight: 46.0,
    surface: 'moss_stone', tier: 2, isEnclosed: true, isInterior: true, thickness: 1.6,
  },
  {
    id: 'sf5_fs_spiral_turn', label: 'Shrine Ascent Landing',
    location: 'Shadow Forest – Forgotten Shrine',
    minX: 1531, maxX: 1546, minZ: 20.0, maxZ: 28.4,
    height: 46.0, surface: 'moss_stone', tier: 2, isEnclosed: true, isRestLedge: true, thickness: 1.8,
  },
  {
    id: 'sf5_fs_spiral_stair_2', label: 'Shrine Ascent Stair II',
    location: 'Shadow Forest – Forgotten Shrine',
    minX: 1538, maxX: 1546, minZ: 6.0, maxZ: 20.4,
    height: 54.0, rampAxis: 'z', rampStart: 20.2, rampEnd: 6.2, startHeight: 46.0, endHeight: 54.0,
    surface: 'moss_stone', tier: 3, isEnclosed: true, isInterior: true, thickness: 1.6,
  },
  {
    id: 'sf5_fs_upper_arch', label: 'Collapsed Ceiling Overlook',
    location: 'Shadow Forest – Forgotten Shrine',
    minX: 1537, maxX: 1554, minZ: 3.0, maxZ: 12.0,
    height: 54.0, surface: 'carved_shrine', tier: 3, isEnclosed: true, isRestLedge: true, thickness: 2.2,
  },
  {
    id: 'sf5_fs_exit_ramp', label: 'Gorge Mouth Root Descent',
    location: 'Shadow Forest – Forgotten Shrine',
    minX: 1553, maxX: 1582, minZ: 6.0, maxZ: 12.4,
    height: 54.0, rampAxis: 'x', rampStart: 1553, rampEnd: 1582, startHeight: 54.0, endHeight: 40.0,
    surface: 'root', tier: 2, isEnclosed: true, isBridge: true, thickness: 1.8,
  },
  // 8. Blackwater Clearing
  {
    id: 'sf5_bc_waterfall_ledge', label: 'Waterfall Cliff Descent',
    location: 'Shadow Forest – Blackwater Clearing',
    minX: 1581, maxX: 1612, minZ: 7.4, maxZ: 19.6,
    height: 40.0, rampAxis: 'x', rampStart: 1581, rampEnd: 1612, startHeight: 40.0, endHeight: 28.0,
    surface: 'wet_rock', tier: 1, isEnclosed: true, thickness: 2.6,
  },
  {
    id: 'sf5_bc_west_pier', label: 'West Submerged Pier',
    location: 'Shadow Forest – Blackwater Clearing',
    minX: 1611, maxX: 1624, minZ: 14.0, maxZ: 24.0,
    height: 28.0, surface: 'wet_rock', tier: 1, isRestLedge: true, thickness: 5.5,
  },
  {
    id: 'sf5_bc_step_1', label: 'Mossy Ruin Pillar A',
    location: 'Shadow Forest – Blackwater Clearing',
    minX: 1621, maxX: 1627, minZ: 25.4, maxZ: 30.8,
    height: 27.6, surface: 'wet_rock', tier: 1, thickness: 5.5,
  },
  {
    id: 'sf5_bc_south_isle', label: 'Half-Sunk Shrine Island',
    location: 'Shadow Forest – Blackwater Clearing',
    minX: 1626, maxX: 1646, minZ: 29.0, maxZ: 40.0,
    height: 27.6, surface: 'moss_stone', tier: 1, isRestLedge: true, thickness: 6.2,
  },
  {
    id: 'sf5_bc_ferry_dock', label: 'Blackwater Ferry Dock',
    location: 'Shadow Forest – Blackwater Clearing',
    minX: 1650.8, maxX: 1659.0, minZ: 28.0, maxZ: 37.5,
    height: 27.4, surface: 'wood', tier: 1, isRestLedge: true, thickness: 5.2,
  },
  {
    id: 'sf5_bc_center_isle', label: 'Center Obelisk Isle',
    location: 'Shadow Forest – Blackwater Clearing',
    minX: 1652.0, maxX: 1672.0, minZ: 7.0, maxZ: 17.0,
    height: 27.4, surface: 'moss_stone', tier: 1, isRestLedge: true, thickness: 6.0,
  },
  {
    id: 'sf5_bc_root_bridge_1', label: 'Woven Root Bridge West',
    location: 'Shadow Forest – Blackwater Clearing',
    minX: 1671, maxX: 1694, minZ: 2.0, maxZ: 9.0,
    height: 27.4, rampAxis: 'x', rampStart: 1671, rampEnd: 1694, startHeight: 27.4, endHeight: 30.0,
    surface: 'root', tier: 1, isPrecision: true, isBridge: true, thickness: 1.4,
  },
  {
    id: 'sf5_bc_root_bridge_2', label: 'Woven Root Bridge East',
    location: 'Shadow Forest – Blackwater Clearing',
    minX: 1693, maxX: 1712, minZ: 1.4, maxZ: 7.4,
    height: 30.0, rampAxis: 'x', rampStart: 1693, rampEnd: 1712, startHeight: 30.0, endHeight: 32.0,
    surface: 'root', tier: 1, isBridge: true, thickness: 1.6,
  },
  {
    id: 'sf5_bc_boulder_ramp', label: 'Cascade Boulder Ascent Ramp',
    location: 'Shadow Forest – Blackwater Clearing',
    minX: 1711, maxX: 1746, minZ: 1.4, maxZ: 8.6,
    height: 44.0, rampAxis: 'x', rampStart: 1711, rampEnd: 1746, startHeight: 32.0, endHeight: 44.0,
    surface: 'wet_rock', tier: 2, isEnclosed: true, thickness: 3.0,
  },
  {
    id: 'sf5_bc_alcove_n', label: 'Wet Cliff Alcove North',
    location: 'Shadow Forest – Blackwater Clearing',
    minX: 1724, maxX: 1734, minZ: -3.6, maxZ: 1.8,
    height: 37.8, surface: 'wet_rock', tier: 2, isEnclosed: true, isRestLedge: true, thickness: 2.6,
  },
  {
    id: 'sf5_bc_alcove_s', label: 'Wet Cliff Alcove South',
    location: 'Shadow Forest – Blackwater Clearing',
    minX: 1724, maxX: 1734, minZ: 8.2, maxZ: 13.4,
    height: 37.8, surface: 'wet_rock', tier: 2, isEnclosed: true, isRestLedge: true, thickness: 2.6,
  },
  {
    id: 'sf5_bc_exit_turn', label: 'Canopy Root Stairway',
    location: 'Shadow Forest – Blackwater Clearing',
    minX: 1745, maxX: 1762, minZ: 2.0, maxZ: 26.5,
    height: 48.0, rampAxis: 'z', rampStart: 2.5, rampEnd: 26.0, startHeight: 44.0, endHeight: 48.0,
    surface: 'root', tier: 2, isEnclosed: true, isBridge: true, thickness: 2.2,
  },
  // 9. Canopy Walk
  {
    id: 'sf5_cw_trunk_a_deck', label: 'Elder Trunk A Treehouse Deck',
    location: 'Shadow Forest – Canopy Walk',
    minX: 1761, maxX: 1788, minZ: 20.0, maxZ: 34.0,
    height: 48.0, rampAxis: 'x', rampStart: 1762, rampEnd: 1788, startHeight: 48.0, endHeight: 54.0,
    surface: 'wood', tier: 3, isEnclosed: true, isRestLedge: true, isBridge: true, thickness: 1.0,
  },
  {
    id: 'sf5_cw_susp_bridge_1', label: 'High Suspension Rope Bridge',
    location: 'Shadow Forest – Canopy Walk',
    minX: 1786, maxX: 1814, minZ: 32.0, maxZ: 46.0,
    height: 54.0, rampAxis: 'x', rampStart: 1786, rampEnd: 1814, startHeight: 54.0, endHeight: 57.0,
    surface: 'wood', tier: 3, isPrecision: true, isBridge: true, thickness: 0.65,
  },
  {
    id: 'sf5_cw_swing_west', label: 'Suspension Gap Launch Pier',
    location: 'Shadow Forest – Canopy Walk',
    minX: 1813, maxX: 1823, minZ: 40.0, maxZ: 48.0,
    height: 57.0, surface: 'wood', tier: 3, isRestLedge: true, thickness: 0.9,
  },
  {
    id: 'sf5_cw_trunk_b_outpost', label: 'Elder Trunk B Canopy Outpost',
    location: 'Shadow Forest – Canopy Walk',
    minX: 1835, maxX: 1858, minZ: 38.0, maxZ: 52.0,
    height: 58.0, surface: 'wood', tier: 3, isEnclosed: true, isRestLedge: true, thickness: 1.2,
  },
  {
    id: 'sf5_cw_branch_highway', label: 'Colossal Elder Branch Span',
    location: 'Shadow Forest – Canopy Walk',
    minX: 1852.0, maxX: 1858.0, minZ: 2.0, maxZ: 39.0,
    height: 62.0, rampAxis: 'z', rampStart: 39.0, rampEnd: 2.0, startHeight: 58.0, endHeight: 62.0,
    surface: 'bark', tier: 3, isPrecision: true, isBridge: true, thickness: 1.8,
  },
  {
    id: 'sf5_cw_north_perch', label: 'Canopy Watch-Perch Platform',
    location: 'Shadow Forest – Canopy Walk',
    minX: 1851, maxX: 1874, minZ: -2.0, maxZ: 8.0,
    height: 62.0, surface: 'moss_stone', tier: 3, isEnclosed: true, isRestLedge: true, thickness: 2.0,
  },
  {
    id: 'sf5_cw_east_bridge', label: 'High Canopy Wall-Run Bridge',
    location: 'Shadow Forest – Canopy Walk',
    minX: 1873, maxX: 1916, minZ: 1.8, maxZ: 7.4,
    height: 62.0, rampAxis: 'x', rampStart: 1873, rampEnd: 1916, startHeight: 62.0, endHeight: 63.0,
    surface: 'wood', tier: 3, isEnclosed: true, isBridge: true, thickness: 0.9,
  },
  {
    id: 'sf5_cw_heartwood_approach', label: 'Heartwood Portal Turn',
    location: 'Shadow Forest – Canopy Walk',
    minX: 1914, maxX: 1942, minZ: 5.0, maxZ: 28.0,
    height: 63.0, rampAxis: 'z', rampStart: 5.5, rampEnd: 24.0, startHeight: 63.0, endHeight: 60.0,
    surface: 'heartwood', tier: 3, isEnclosed: true, isBridge: true, thickness: 1.8,
  },
  // 10. Heartwood Chamber
  {
    id: 'sf5_hw_entry_bridge', label: 'Heartwood Portal Overlook',
    location: 'Shadow Forest – Heartwood Chamber',
    minX: 1940, maxX: 1986, minZ: 19.5, maxZ: 28.5,
    height: 60.0, rampAxis: 'x', rampStart: 1942, rampEnd: 1986, startHeight: 60.0, endHeight: 52.0,
    surface: 'heartwood', tier: 2, isEnclosed: true, isInterior: true, isRestLedge: true, thickness: 2.0,
  },
  {
    id: 'sf5_hw_ring_sw', label: 'Lower Root Ring (South-West)',
    location: 'Shadow Forest – Heartwood Chamber',
    minX: 1984, maxX: 2016, minZ: 28.0, maxZ: 50.0,
    height: 52.0, rampAxis: 'x', rampStart: 1984, rampEnd: 2016, startHeight: 52.0, endHeight: 54.0,
    surface: 'heartwood', tier: 1, isEnclosed: true, isInterior: true, thickness: 2.0,
  },
  {
    id: 'sf5_hw_ring_se', label: 'Lower Root Ring (South-East)',
    location: 'Shadow Forest – Heartwood Chamber',
    minX: 2014, maxX: 2048, minZ: 34.0, maxZ: 48.0,
    height: 54.0, rampAxis: 'x', rampStart: 2014, rampEnd: 2048, startHeight: 54.0, endHeight: 58.0,
    surface: 'heartwood', tier: 2, isEnclosed: true, isInterior: true, isRestLedge: true, thickness: 2.0,
  },
  {
    id: 'sf5_hw_ring_e_lower', label: 'Eastern Pendulum Root Span',
    location: 'Shadow Forest – Heartwood Chamber',
    minX: 2038, maxX: 2050, minZ: 12.0, maxZ: 35.0,
    height: 58.0, rampAxis: 'z', rampStart: 35.0, rampEnd: 12.0, startHeight: 58.0, endHeight: 62.0,
    surface: 'carved_shrine', tier: 2, isEnclosed: true, isInterior: true, thickness: 2.0,
  },
  {
    id: 'sf5_hw_ring_ne', label: 'North Heartwood Gallery',
    location: 'Shadow Forest – Heartwood Chamber',
    minX: 2010, maxX: 2048, minZ: 0.0, maxZ: 13.0,
    height: 62.0, rampAxis: 'x', rampStart: 2048, rampEnd: 2010, startHeight: 62.0, endHeight: 66.0,
    surface: 'heartwood', tier: 3, isEnclosed: true, isInterior: true, isRestLedge: true, thickness: 2.0,
  },
  {
    id: 'sf5_hw_final_ramp', label: 'Spiral Ascent to the Crown',
    location: 'Shadow Forest – Heartwood Chamber',
    minX: 1986, maxX: 2012, minZ: 2.0, maxZ: 24.0,
    height: 74.0, rampAxis: 'z', rampStart: 4.0, rampEnd: 22.0, startHeight: 66.0, endHeight: 74.0,
    surface: 'root', tier: 3, isEnclosed: true, isInterior: true, isBridge: true, thickness: 1.8,
  },
  {
    id: 'sf5_hw_crown_bridge', label: 'Final Heartwood Root Bridge',
    location: 'Shadow Forest – Heartwood Chamber',
    minX: 1994, maxX: 2012, minZ: 21.0, maxZ: 27.0,
    height: 74.0, rampAxis: 'x', rampStart: 1994, rampEnd: 2012, startHeight: 74.0, endHeight: 75.85,
    surface: 'heartwood', tier: 3, isEnclosed: true, isInterior: true, isBridge: true, thickness: 1.6,
  },
  {
    id: 'sf5_hw_crown_sanctuary', label: 'Heartwood Sanctuary Crown (Reserved)',
    location: 'Shadow Forest – Heartwood Chamber',
    minX: 2006, maxX: 2042, minZ: 10.0, maxZ: 38.0,
    height: 76.0, surface: 'carved_shrine', tier: 3, isEnclosed: true, isInterior: true, isRestLedge: true, thickness: 2.8,
  },
  {
    id: 'sf5_hw_east_pass_exit', label: 'Sealed Eastern Pass Alcove',
    location: 'Shadow Forest – Heartwood Chamber',
    minX: 2049, maxX: 2088, minZ: 19.0, maxZ: 29.0,
    height: 60.0, rampAxis: 'x', rampStart: 2049, rampEnd: 2082, startHeight: 58.0, endHeight: 60.0,
    surface: 'moss_stone', tier: 2, isEnclosed: true, isInterior: true, isOptionalDetour: true, thickness: 2.4,
  },
];

export const SF5_STRUCTURES: SF5StructureDef[] = [
  { id: 'sf5_st_hr_gate_1', name: 'Root-Strangled Breach Arch', kind: 'overgrown_gate', location: "Shadow Forest – Hunter's Ruins (Deep Interior)", x: 1226, y: 44.6, z: 34.4, width: 4.0, depth: 11.2, height: 12.6, rotY: 0, skipAutoCollider: true, hasLanterns: true, hasBanner: true, bannerColor: 'crimson', purpose: 'Frames deep interior entry past the SF-4 breach.' },
  { id: 'sf5_st_hr_split_trunk', name: 'Castle-Sized Split Watchtower Trunk', kind: 'ruin_tower_split', location: "Shadow Forest – Hunter's Ruins (Deep Interior)", x: 1249, y: 38.0, z: 35.0, width: 9.2, depth: 9.2, height: 34.0, rotY: 0.35, hasLanterns: false, purpose: 'Forces sharp north sightline break around a colossal trunk splitting masonry.' },
  { id: 'sf5_st_hr_alley_shell', name: 'Swallowed North Ruin Alley', kind: 'shrine_hall_shell', location: "Shadow Forest – Hunter's Ruins (Deep Interior)", x: 1260, y: 39.2, z: 16.6, width: 32.0, depth: 6.8, height: 11.2, rotY: 0, skipAutoCollider: true, hasLanterns: true, purpose: 'Encloses north alley with roots creeping across walls & ceiling.' },
  { id: 'sf5_st_hr_courtyard_arch', name: 'Hollow Trunk Courtyard Arch', kind: 'hollow_trunk_arch', location: "Shadow Forest – Hunter's Ruins (Deep Interior)", x: 1309, y: 38.0, z: 25.0, width: 5.5, depth: 12.0, height: 15.5, rotY: Math.PI / 2, skipAutoCollider: true, hasLanterns: true, hasBanner: true, bannerColor: 'tattered', purpose: 'Frames the sharp southern bend into the swinging-axe cloister.' },
  { id: 'sf5_st_hr_pendulum_hall', name: 'Swinging Axe Cloister Shell', kind: 'shrine_hall_shell', location: "Shadow Forest – Hunter's Ruins (Deep Interior)", x: 1338, y: 39.6, z: 42.6, width: 50.0, depth: 7.4, height: 11.5, rotY: 0, skipAutoCollider: true, hasLanterns: true, purpose: 'Moody enclosed arched hall carrying dual opposing pendulums, vertical cutter & timed gate.' },
  { id: 'sf5_st_hr_watchtower_e', name: 'Overgrown East Bastion Tower', kind: 'ruin_tower_split', location: "Shadow Forest – Hunter's Ruins (Deep Interior)", x: 1384, y: 40.0, z: 44.0, width: 8.6, depth: 8.6, height: 28.0, rotY: -0.4, skipAutoCollider: true, hasBanner: true, bannerColor: 'crimson', purpose: 'Landmark anchoring the northern root bridge turn.' },
  { id: 'sf5_st_fs_tunnel', name: 'Ribbed Cathedral Root Tunnel', kind: 'root_tunnel_arch', location: 'Shadow Forest – Forgotten Shrine', x: 1418, y: 41.0, z: 19.2, width: 32.0, depth: 11.0, height: 12.0, rotY: 0, skipAutoCollider: true, hasLanterns: true, purpose: 'Dense gothic root ribs arching overhead into the sunken shrine.' },
  { id: 'sf5_st_fs_nave_shell', name: 'Forgotten Shrine Nave Enclosure', kind: 'shrine_hall_shell', location: 'Shadow Forest – Forgotten Shrine', x: 1461, y: 36.0, z: 1.0, width: 48.0, depth: 22.0, height: 22.0, rotY: 0, skipAutoCollider: true, hasLanterns: true, purpose: 'Tall enclosed shrine chamber with collapsed root skylight & overhead beams.' },
  { id: 'sf5_st_fs_altar_dais', name: 'Sunken Shrine Altar Dais', kind: 'shrine_altar_dais', location: 'Shadow Forest – Forgotten Shrine', x: 1504, y: 38.0, z: 0.0, width: 14.0, depth: 14.0, height: 2.2, rotY: 0, skipAutoCollider: true, hasLanterns: true, purpose: 'Reserved sacred dais for future shrine puzzles (NO puzzles placed!).' },
  { id: 'sf5_st_fs_statue_1', name: 'Mossy Shrine Guardian W', kind: 'guardian_statue', location: 'Shadow Forest – Forgotten Shrine', x: 1492, y: 38.0, z: -8.5, width: 3.4, depth: 3.4, height: 9.5, rotY: 0.25, purpose: 'Carved ancient guardian consumed by creeping roots.' },
  { id: 'sf5_st_fs_statue_2', name: 'Mossy Shrine Guardian E', kind: 'guardian_statue', location: 'Shadow Forest – Forgotten Shrine', x: 1516, y: 38.0, z: -8.5, width: 3.4, depth: 3.4, height: 9.5, rotY: -0.25, purpose: 'Symmetric guardian flanking the reserved altar space.' },
  { id: 'sf5_st_fs_ceiling_roots', name: 'Collapsed Shrine Root Web', kind: 'ceiling_root_web', location: 'Shadow Forest – Forgotten Shrine', x: 1504, y: 55.5, z: 0.0, width: 38.0, depth: 24.0, height: 6.0, rotY: 0, skipAutoCollider: true, purpose: 'Massive overhanging roots draping across the broken skylight.' },
  { id: 'sf5_st_bc_waterfall', name: 'Blackwater Gorge Waterfall Cliff', kind: 'waterfall_cliff', location: 'Shadow Forest – Blackwater Clearing', x: 1592, y: 20.6, z: 3.0, width: 28.0, depth: 12.0, height: 42.0, rotY: 0.15, skipAutoCollider: true, purpose: 'Encloses west end of dark basin with foaming misty waterfall.' },
  { id: 'sf5_st_bc_waterfall_e', name: 'Eastern Cascade Wall', kind: 'waterfall_cliff', location: 'Shadow Forest – Blackwater Clearing', x: 1708, y: 20.6, z: -12.0, width: 32.0, depth: 14.0, height: 38.0, rotY: -0.3, skipAutoCollider: true, purpose: 'Hides water perimeter naturally behind cascading basalt cliffs.' },
  { id: 'sf5_st_bc_gate', name: 'Sunken Obelisk Shrine Arch', kind: 'overgrown_gate', location: 'Shadow Forest – Blackwater Clearing', x: 1662, y: 27.4, z: 12.0, width: 3.6, depth: 10.6, height: 12.5, rotY: 0.4, skipAutoCollider: true, hasLanterns: true, purpose: 'Landmark on Center Obelisk Isle rising from the dark water.' },
  { id: 'sf5_st_cw_trunk_a', name: 'Elder Canopy Trunk A', kind: 'colossal_trunk', location: 'Shadow Forest – Canopy Walk', x: 1775, y: 18.0, z: 38.0, width: 11.4, depth: 11.4, height: 68.0, rotY: 0, hasLanterns: true, purpose: 'Castle-tower sized living tree supporting the lower canopy deck.' },
  { id: 'sf5_st_cw_house_a', name: 'Canopy Watch Treehouse A', kind: 'canopy_treehouse', location: 'Shadow Forest – Canopy Walk', x: 1775, y: 51.0, z: 39.2, width: 9.0, depth: 9.0, height: 10.5, rotY: 0.2, skipAutoCollider: true, hasLanterns: true, purpose: 'Warm amber-lit wooden structure bolted high onto Elder Trunk A.' },
  { id: 'sf5_st_cw_trunk_b', name: 'Elder Canopy Trunk B', kind: 'colossal_trunk', location: 'Shadow Forest – Canopy Walk', x: 1848, y: 18.0, z: 54.0, width: 12.6, depth: 12.6, height: 74.0, rotY: 0.4, hasLanterns: true, purpose: 'Supports the south-east suspension outpost overlooking the abyss.' },
  { id: 'sf5_st_cw_house_b', name: 'Canopy Outpost Treehouse B', kind: 'canopy_treehouse', location: 'Shadow Forest – Canopy Walk', x: 1847, y: 59.0, z: 55.6, width: 10.0, depth: 9.5, height: 11.5, rotY: -0.25, skipAutoCollider: true, hasLanterns: true, hasBanner: true, bannerColor: 'crimson', purpose: 'High-altitude safe outpost anchoring the colossal north branch.' },
  { id: 'sf5_st_cw_trunk_c', name: 'Elder Canopy Trunk C', kind: 'colossal_trunk', location: 'Shadow Forest – Canopy Walk', x: 1898, y: 18.0, z: -6.0, width: 12.2, depth: 12.2, height: 78.0, rotY: 0.8, hasLanterns: true, purpose: 'Anchors the north watch-perch turning east to the Heartwood portal.' },
  { id: 'sf5_st_hw_rotunda', name: 'Monumental Hollow Heartwood Tree', kind: 'heartwood_rotunda', location: 'Shadow Forest – Heartwood Chamber', x: 2018, y: 26.0, z: 24.0, width: 76.0, depth: 76.0, height: 72.0, rotY: 0, skipAutoCollider: true, hasLanterns: true, purpose: 'Gigantic hollow living tree interior (r=36m, 72m tall) culminating Shadow Forest.' },
  { id: 'sf5_st_hw_core', name: 'Central Heartwood Pillar', kind: 'heartwood_core_pillar', location: 'Shadow Forest – Heartwood Chamber', x: 2018, y: 28.0, z: 24.0, width: 12.8, depth: 12.8, height: 46.5, rotY: 0, skipAutoCollider: true, hasLanterns: true, purpose: 'Monumental central intertwined root column supporting the 76m Sanctuary Crown.' },
  { id: 'sf5_st_hw_east_seal', name: 'Eastern Pass Sealed Boundary Gate', kind: 'iron_seal_gate', location: 'Shadow Forest – Heartwood Chamber', x: 2086, y: 60.0, z: 24.0, width: 3.2, depth: 11.4, height: 14.0, rotY: 0, skipAutoCollider: true, hasLanterns: true, hasBanner: true, bannerColor: 'crimson', purpose: 'Permanent boundary gate toward future Region I District 3 (NOT started).' },
];

export const SF5_ROOT_ARCHES: SF5RootArchDef[] = [
  { id: 'sf5_ra_hr_1', location: "Shadow Forest – Hunter's Ruins (Deep Interior)", radius: 0.95, material: 'root', points: [[1222, 43, 25], [1228, 56, 33], [1236, 55, 42], [1242, 42, 44]] },
  { id: 'sf5_ra_hr_2', location: "Shadow Forest – Hunter's Ruins (Deep Interior)", radius: 1.15, material: 'bark', points: [[1248, 40, 10], [1258, 51, 16], [1270, 49, 23], [1278, 38, 25]] },
  { id: 'sf5_ra_hr_3', location: "Shadow Forest – Hunter's Ruins (Deep Interior)", radius: 1.25, material: 'root', points: [[1280, 38, 4], [1292, 56, 12], [1308, 55, 22], [1322, 38, 28]] },
  { id: 'sf5_ra_hr_4', location: "Shadow Forest – Hunter's Ruins (Deep Interior)", radius: 1.05, material: 'root', points: [[1370, 44, 18], [1375, 53, 28], [1380, 52, 37], [1386, 43, 41]] },
  { id: 'sf5_ra_fs_1', location: 'Shadow Forest – Forgotten Shrine', radius: 1.1, material: 'root', points: [[1408, 41, 12], [1412, 52, 19], [1416, 52, 26], [1420, 40, 29]] },
  { id: 'sf5_ra_fs_2', location: 'Shadow Forest – Forgotten Shrine', radius: 1.2, material: 'root', points: [[1420, 39, 10], [1424, 51, 18], [1428, 50, 26], [1432, 38, 28]] },
  { id: 'sf5_ra_fs_3', location: 'Shadow Forest – Forgotten Shrine', radius: 1.55, material: 'heartwood', points: [[1484, 37, -14], [1496, 54, -4], [1508, 54, 8], [1522, 37, 15]] },
  { id: 'sf5_ra_fs_4', location: 'Shadow Forest – Forgotten Shrine', radius: 1.35, material: 'root', points: [[1542, 48, 2], [1554, 62, 9], [1568, 58, 13], [1580, 40, 15]] },
  { id: 'sf5_ra_bc_1', location: 'Shadow Forest – Blackwater Clearing', radius: 1.25, material: 'bark', points: [[1614, 18.0, 4], [1634, 48, 16], [1656, 46, 30], [1676, 18.5, 40]] },
  { id: 'sf5_ra_bc_2', location: 'Shadow Forest – Blackwater Clearing', radius: 1.1, material: 'root', points: [[1670, 20.0, 0], [1686, 39, 5], [1702, 41, 6], [1716, 26.0, 1]] },
  { id: 'sf5_ra_bc_3', location: 'Shadow Forest – Blackwater Clearing', radius: 0.9, material: 'root', points: [[1674, 20.0, 10], [1688, 30, 8], [1706, 32, 10], [1718, 25.0, 14]] },
  { id: 'sf5_ra_cw_1', location: 'Shadow Forest – Canopy Walk', radius: 1.75, material: 'bark', points: [[1775, 58, 38], [1806, 70, 46], [1832, 68, 50], [1848, 60, 54]] },
  { id: 'sf5_ra_cw_2', location: 'Shadow Forest – Canopy Walk', radius: 1.85, material: 'bark', points: [[1848, 62, 50], [1856, 72, 24], [1874, 71, 6], [1898, 60, -6]] },
  { id: 'sf5_ra_cw_3', location: 'Shadow Forest – Canopy Walk', radius: 1.5, material: 'root', points: [[1898, 60, -6], [1922, 74, 12], [1952, 74, 22], [1984, 71, 24]] },
  { id: 'sf5_ra_hw_1', location: 'Shadow Forest – Heartwood Chamber', radius: 1.6, material: 'heartwood', points: [[1988, 36, 10], [2000, 54, 14], [2010, 66, 18], [2016, 72.2, 21]] },
  { id: 'sf5_ra_hw_2', location: 'Shadow Forest – Heartwood Chamber', radius: 1.6, material: 'heartwood', points: [[2018, 36, -10], [2018, 56, 2], [2018, 66, 12], [2018, 72.2, 19]] },
  { id: 'sf5_ra_hw_3', location: 'Shadow Forest – Heartwood Chamber', radius: 1.6, material: 'heartwood', points: [[2052, 36, 24], [2038, 56, 24], [2028, 66, 24], [2022, 72.2, 24]] },
  { id: 'sf5_ra_hw_4', location: 'Shadow Forest – Heartwood Chamber', radius: 1.6, material: 'heartwood', points: [[2018, 36, 58], [2018, 56, 44], [2018, 66, 36], [2018, 72.2, 29]] },
];

export const SF5_GATES: SF5GateDef[] = [
  {
    id: 'gate_sf5_hr_shrine_ledge', label: 'Overgrown Sanctuary Barrier',
    location: "Shadow Forest – Hunter's Ruins (Deep Interior)",
    minX: 1277.2, maxX: 1279.0, minY: 38.0, maxY: 44.2, minZ: 10.2, maxZ: 13.6,
    bypassMethod: 'Follow the main north alley archway or vault down from Damaged Parapet Shortcut.',
  },
  {
    id: 'gate_sf5_eastern_pass_seal', label: 'Sealed Eastern Pass Gate (End of SF-5)',
    location: 'Shadow Forest – Heartwood Chamber',
    minX: 2084.5, maxX: 2087.5, minY: 59.0, maxY: 74.0, minZ: 18.0, maxZ: 30.0,
    isPermanentSeal: true,
    bypassMethod: 'Permanently sealed SF-5 boundary leading toward future Region I districts.',
  },
];

export const SF5_BANNERS: SF5BannerDef[] = [
  { id: 'sf5_ban_dec_hr1', x: 1226, y: 52.8, z: 29.8, width: 1.6, height: 5.8, rotY: Math.PI / 2, color: 'crimson', traversalEnabled: false },
  { id: 'sf5_ban_dec_hr2', x: 1309, y: 49.0, z: 20.5, width: 1.6, height: 5.6, rotY: 0, color: 'tattered', traversalEnabled: false },
  { id: 'sf5_ban_dec_hr3', x: 1384, y: 60.0, z: 48.6, width: 1.8, height: 6.4, rotY: Math.PI / 2, color: 'crimson', traversalEnabled: false },
  { id: 'sf5_ban_dec_fs1', x: 1492, y: 47.0, z: -5.5, width: 1.5, height: 5.2, rotY: 0, color: 'tattered', traversalEnabled: false },
  { id: 'sf5_ban_dec_cw1', x: 1847, y: 66.0, z: 40.2, width: 1.8, height: 6.2, rotY: 0, color: 'crimson', traversalEnabled: false },
  { id: 'sf5_ban_dec_hw1', x: 2083, y: 69.0, z: 19.6, width: 1.8, height: 6.4, rotY: Math.PI / 2, color: 'crimson', traversalEnabled: false },
  { id: 'sf5_ban_trav_hr', x: 1296, y: 46.5, z: 16.5, width: 1.6, height: 6.5, rotY: Math.PI / 2, color: 'crimson', traversalEnabled: true, anchorId: 'sf5_banner_hr_courtyard' },
  { id: 'sf5_ban_trav_fs', x: 1468, y: 49.5, z: 2.0, width: 1.7, height: 7.0, rotY: 0, color: 'tattered', traversalEnabled: true, anchorId: 'sf5_banner_fs_nave' },
  { id: 'sf5_ban_trav_cw', x: 1855, y: 68.5, z: 20.0, width: 1.6, height: 6.5, rotY: Math.PI / 2, color: 'crimson', traversalEnabled: true, anchorId: 'sf5_banner_cw_branch' },
  { id: 'sf5_ban_trav_hw', x: 2024, y: 72.5, z: 16.0, width: 1.7, height: 7.5, rotY: 0, color: 'crimson', traversalEnabled: true, anchorId: 'sf5_banner_hw_core' },
];

export const SF5_LANTERNS: SF5LanternDef[] = [
  { id: 'sf5_lan_1', x: 1225, y: 47.2, z: 31.4, kind: 'brazier', colorHex: 0xff8c38 },
  { id: 'sf5_lan_2', x: 1239, y: 44.2, z: 24.0, kind: 'wall_sconce', colorHex: 0xff9d4a },
  { id: 'sf5_lan_3', x: 1260, y: 43.2, z: 14.4, kind: 'wall_sconce', colorHex: 0xff9640 },
  { id: 'sf5_lan_4', x: 1295, y: 40.4, z: 17.0, kind: 'brazier', colorHex: 0xff8c38 },
  { id: 'sf5_lan_5', x: 1325, y: 42.2, z: 45.6, kind: 'wall_sconce', colorHex: 0xff9d4a },
  { id: 'sf5_lan_6', x: 1354, y: 44.8, z: 40.4, kind: 'hanging_chain', colorHex: 0xffa652 },
  { id: 'sf5_lan_7', x: 1373, y: 47.4, z: 41.0, kind: 'brazier', colorHex: 0xff8e3c },
  { id: 'sf5_lan_8', x: 1418, y: 44.8, z: 16.0, kind: 'hanging_chain', colorHex: 0x76d6a2 },
  { id: 'sf5_lan_9', x: 1456, y: 39.2, z: 1.0, kind: 'shrine_flame', colorHex: 0xffaa56 },
  { id: 'sf5_lan_10', x: 1496, y: 40.8, z: -4.0, kind: 'shrine_flame', colorHex: 0xffb25c },
  { id: 'sf5_lan_11', x: 1512, y: 40.8, z: 4.0, kind: 'shrine_flame', colorHex: 0x78d8b0 },
  { id: 'sf5_lan_12', x: 1544, y: 56.4, z: 7.5, kind: 'brazier', colorHex: 0xff8e3c },
  { id: 'sf5_lan_13', x: 1618, y: 30.4, z: 18.0, kind: 'brazier', colorHex: 0xff9442 },
  { id: 'sf5_lan_14', x: 1638, y: 30.0, z: 34.0, kind: 'shrine_flame', colorHex: 0x6ec6d8 },
  { id: 'sf5_lan_15', x: 1662, y: 30.2, z: 12.0, kind: 'brazier', colorHex: 0xff9442 },
  { id: 'sf5_lan_16', x: 1702, y: 33.4, z: 4.2, kind: 'hanging_chain', colorHex: 0xffa450 },
  { id: 'sf5_lan_17', x: 1729, y: 40.2, z: -0.6, kind: 'brazier', colorHex: 0xff9442 },
  { id: 'sf5_lan_18', x: 1776, y: 54.0, z: 26.8, kind: 'hanging_chain', colorHex: 0xffaa4c },
  { id: 'sf5_lan_19', x: 1818, y: 59.6, z: 44.0, kind: 'brazier', colorHex: 0xff9240 },
  { id: 'sf5_lan_20', x: 1846, y: 61.0, z: 44.0, kind: 'hanging_chain', colorHex: 0xffaa4c },
  { id: 'sf5_lan_21', x: 1862, y: 64.6, z: 3.0, kind: 'brazier', colorHex: 0xff9240 },
  { id: 'sf5_lan_22', x: 1930, y: 63.6, z: 20.0, kind: 'sap_crystal', colorHex: 0x6ee7a8 },
  { id: 'sf5_lan_23', x: 1970, y: 58.0, z: 24.0, kind: 'sap_crystal', colorHex: 0x6ee7a8 },
  { id: 'sf5_lan_24', x: 2002, y: 55.8, z: 42.0, kind: 'shrine_flame', colorHex: 0xffaa52 },
  { id: 'sf5_lan_25', x: 2044, y: 60.5, z: 24.0, kind: 'sap_crystal', colorHex: 0x62d8e8 },
  { id: 'sf5_lan_26', x: 2026, y: 66.2, z: 6.5, kind: 'shrine_flame', colorHex: 0xffaa52 },
  { id: 'sf5_lan_27', x: 2024, y: 78.6, z: 24.0, kind: 'sap_crystal', colorHex: 0x7ef5b4 },
  { id: 'sf5_lan_28', x: 2081, y: 62.6, z: 21.0, kind: 'brazier', colorHex: 0xff8c38 },
];

export const SF5_TREES: SF5TreeDef[] = (() => {
  const list: SF5TreeDef[] = [];
  const add = (
    x: number,
    z: number,
    radius: number,
    height: number,
    variant: SF5TreeDef['variant'],
    hasCanopy = true,
    overrideBaseY?: number
  ) => {
    const ty = overrideBaseY !== undefined ? overrideBaseY : sampleSF5Height(x, z);
    if (overrideBaseY === undefined && ty < 22.0) return;
    const rotY = (x * 0.61 + z * 1.13) % (Math.PI * 2);
    const leanX = Math.sin(x * 0.17 + z * 0.09) * 0.08;
    const leanZ = Math.cos(x * 0.13 - z * 0.11) * 0.08;
    list.push({ x, y: ty - 5.2, z, radius, height: height + 4.0, rotY, leanX, leanZ, variant, hasCanopy });
  };

  for (let x = 1222; x <= 1396; x += 14) {
    const sz = getSF5SpineZ(x);
    add(x, sz - 13.5 - (x % 5), 2.1 + (x % 3) * 0.55, 36 + (x % 9), 'colossal', true);
    add(x + 6, sz + 14.0 + (x % 6), 2.0 + (x % 4) * 0.45, 34 + (x % 8), 'colossal', true);
    add(x + 3, sz - 24.0, 2.8, 42 + (x % 6), 'ancient_pine', true);
    add(x + 8, sz + 24.5, 2.7, 40 + (x % 7), 'twisted', true);
  }
  for (let x = 1404; x <= 1576; x += 15) {
    const sz = getSF5SpineZ(x);
    const margin = x >= 1432 && x <= 1530 ? 22.5 : 13.0;
    add(x, sz - margin - (x % 4), 2.5, 44 + (x % 10), 'colossal', true);
    add(x + 5, sz + margin + (x % 5), 2.4, 42 + (x % 9), 'twisted', true);
  }
  for (let x = 1584; x <= 1756; x += 16) {
    const sz = getSF5SpineZ(x);
    const rimDist = x >= 1612 && x <= 1706 ? 29.0 : 14.5;
    add(x, sz - rimDist, 2.6 + (x % 3) * 0.6, 46, 'colossal', true);
    add(x + 7, sz + rimDist, 2.5 + (x % 2) * 0.7, 44, 'twisted', true);
  }
  for (let x = 1766; x <= 1934; x += 22) {
    add(x, -12 - (x % 8), 3.2, 66 + (x % 12), 'canopy_giant', true, 22.0);
    add(x + 11, 66 + (x % 6), 3.4, 68 + (x % 10), 'canopy_giant', true, 22.0);
    add(x + 6, 22 + ((x * 7) % 18) - 28, 2.2, 60, 'canopy_giant', false, 22.0);
  }
  for (let i = 0; i < 14; i++) {
    const ang = (i / 14) * Math.PI * 2;
    const rx = 2018 + Math.cos(ang) * 52;
    const rz = 24 + Math.sin(ang) * 52;
    if (rx < 1978 && Math.abs(rz - 24) < 12) continue;
    add(rx, rz, 3.6, 72 + (i % 4) * 6, 'colossal', true, 36.0);
  }

  return list;
})();

export const SF5_VINES: SF5VineDef[] = (() => {
  const list: SF5VineDef[] = [];
  // Hang vines strictly from real overhead root arches and Heartwood/Canopy canopy rings
  for (let i = 0; i < SF5_ROOT_ARCHES.length; i++) {
    const a = SF5_ROOT_ARCHES[i];
    const p1 = a.points[1];
    const p2 = a.points[2];
    const count = 3;
    for (let k = 0; k < count; k++) {
      const t = (k + 0.5) / count;
      const vx = p1[0] + (p2[0] - p1[0]) * t;
      const vy = p1[1] + (p2[1] - p1[1]) * t - a.radius * 0.6;
      const vz = p1[2] + (p2[2] - p1[2]) * t;
      const len = 5.5 + ((i * 5 + k * 7) % 9);
      list.push({ x: vx, topY: vy, z: vz, length: len, phase: (i * 3 + k) * 0.73 });
    }
  }
  return list;
})();

export function getSF5ZoneName(x: number, _y: number, _z: number): SF5LocationName | null {
  if (x < 1216) return null;
  if (x < 1400) return "Shadow Forest – Hunter's Ruins (Deep Interior)";
  if (x < 1580) return 'Shadow Forest – Forgotten Shrine';
  if (x < 1760) return 'Shadow Forest – Blackwater Clearing';
  if (x < 1940) return 'Shadow Forest – Canopy Walk';
  return 'Shadow Forest – Heartwood Chamber';
}

export function sampleSF5WalkableY(x: number, currentY: number, z: number): number {
  let best = sampleSF5Height(x, z);
  for (let i = 0; i < SF5_PLATFORMS.length; i++) {
    const p = SF5_PLATFORMS[i];
    if (x < p.minX || x > p.maxX || z < p.minZ || z > p.maxZ) continue;
    let h = p.height;
    if (p.rampAxis && p.rampStart !== undefined && p.rampEnd !== undefined) {
      const coord = p.rampAxis === 'x' ? x : z;
      const t = clamp01((coord - p.rampStart) / (p.rampEnd - p.rampStart || 1));
      h = (p.startHeight ?? h) + ((p.endHeight ?? h) - (p.startHeight ?? h)) * t;
    }
    if (h <= currentY + SF5_STEP_UP + 0.2 && h > best) {
      best = h;
    }
  }
  return best;
}

export const SF5_BOX_COLLIDERS: BoxCollider[] = [
  ...SF5_GATES.map((g) => ({
    id: g.id,
    minX: g.minX, maxX: g.maxX,
    minY: g.minY, maxY: g.maxY,
    minZ: g.minZ, maxZ: g.maxZ,
    blocksCamera: true,
  })),
  { id: 'sf5_col_hr_alley_n', minX: 1244, maxX: 1278, minY: 38, maxY: 51, minZ: 12.2, maxZ: 13.6, blocksCamera: true },
  { id: 'sf5_col_hr_alley_s', minX: 1250, maxX: 1274, minY: 38, maxY: 45, minZ: 19.6, maxZ: 20.6, blocksCamera: true },
  { id: 'sf5_col_hr_pend_n', minX: 1314, maxX: 1366, minY: 38, maxY: 52, minZ: 38.4, maxZ: 39.6, blocksCamera: true },
  { id: 'sf5_col_hr_pend_s1', minX: 1314, maxX: 1323, minY: 38, maxY: 52, minZ: 45.6, maxZ: 46.8, blocksCamera: true },
  { id: 'sf5_col_hr_pend_s2', minX: 1329, maxX: 1366, minY: 38, maxY: 52, minZ: 45.6, maxZ: 46.8, blocksCamera: true },
  { id: 'sf5_col_fs_nave_n', minX: 1437, maxX: 1524, minY: 35, maxY: 58, minZ: -13.4, maxZ: -11.8, blocksCamera: true },
  { id: 'sf5_col_fs_nave_s1', minX: 1437, maxX: 1484, minY: 35, maxY: 58, minZ: 11.2, maxZ: 12.6, blocksCamera: true },
  { id: 'sf5_col_fs_statue_1', minX: 1490.2, maxX: 1493.8, minY: 38, maxY: 47.5, minZ: -10.2, maxZ: -6.8, blocksCamera: true },
  { id: 'sf5_col_fs_statue_2', minX: 1514.2, maxX: 1517.8, minY: 38, maxY: 47.5, minZ: -10.2, maxZ: -6.8, blocksCamera: true },
  { id: 'sf5_col_bc_chute_n1', minX: 1711, maxX: 1724, minY: 31, maxY: 48, minZ: -0.2, maxZ: 1.2, blocksCamera: true },
  { id: 'sf5_col_bc_chute_n2', minX: 1734, maxX: 1746, minY: 31, maxY: 48, minZ: -0.2, maxZ: 1.2, blocksCamera: true },
  { id: 'sf5_col_bc_chute_s1', minX: 1711, maxX: 1724, minY: 31, maxY: 48, minZ: 8.8, maxZ: 10.2, blocksCamera: true },
  { id: 'sf5_col_bc_chute_s2', minX: 1734, maxX: 1746, minY: 31, maxY: 48, minZ: 8.8, maxZ: 10.2, blocksCamera: true },
  { id: 'sf5_col_hw_seal_n', minX: 2084, maxX: 2088, minY: 59, maxY: 75, minZ: 15.0, maxZ: 18.2, blocksCamera: true },
  { id: 'sf5_col_hw_seal_s', minX: 2084, maxX: 2088, minY: 59, maxY: 75, minZ: 29.8, maxZ: 33.0, blocksCamera: true },
  // Hunter's Ruins Courtyard Hollow Trunk Arch legs (blocks camera clipping while leaving center open)
  { id: 'sf5_col_hr_arch_leg_w', minX: 1301.2, maxX: 1303.8, minY: 38.0, maxY: 52.0, minZ: 23.0, maxZ: 27.0, blocksCamera: true },
  { id: 'sf5_col_hr_arch_leg_e', minX: 1314.2, maxX: 1316.8, minY: 38.0, maxY: 52.0, minZ: 23.0, maxZ: 27.0, blocksCamera: true },
  // Hunter's Ruins breach entry guardrails (close unintended side bypasses)
  { id: 'sf5_col_hr_breach_n', minX: 1216, maxX: 1236, minY: 42.0, maxY: 52.0, minZ: 29.4, maxZ: 30.8, blocksCamera: true },
  { id: 'sf5_col_hr_breach_s', minX: 1216, maxX: 1244, minY: 42.0, maxY: 52.0, minZ: 38.2, maxZ: 39.6, blocksCamera: true },
  // Forgotten Shrine tunnel side walls + south wall closure
  { id: 'sf5_col_fs_tun_n', minX: 1401, maxX: 1430, minY: 38.0, maxY: 52.0, minZ: 12.6, maxZ: 13.8, blocksCamera: true },
  { id: 'sf5_col_fs_tun_s', minX: 1401, maxX: 1434, minY: 38.0, maxY: 52.0, minZ: 24.6, maxZ: 25.8, blocksCamera: true },
  { id: 'sf5_col_fs_nave_s2', minX: 1495, maxX: 1524, minY: 35.0, maxY: 58.0, minZ: 12.2, maxZ: 13.6, blocksCamera: true },
  // Blackwater waterfall cliff walls & east chute safety curbs
  { id: 'sf5_col_bc_wf_w', minX: 1578, maxX: 1606, minY: 20.6, maxY: 62.6, minZ: -3.0, maxZ: 7.2, blocksCamera: true },
  { id: 'sf5_col_bc_wf_e', minX: 1692, maxX: 1724, minY: 20.6, maxY: 58.6, minZ: -19.0, maxZ: -5.0, blocksCamera: true },
  // Heartwood portal wall jambs (leaves central window opening at z=22.4..25.6 traversable)
  { id: 'sf5_col_hw_portal_n', minX: 1978.4, maxX: 1981.6, minY: 52.0, maxY: 70.0, minZ: 16.0, maxZ: 21.8, blocksCamera: true },
  { id: 'sf5_col_hw_portal_s', minX: 1978.4, maxX: 1981.6, minY: 52.0, maxY: 70.0, minZ: 26.2, maxZ: 32.0, blocksCamera: true },
  // Heartwood Rotunda perimeter curved shell wall colliders (leaves west entry & east seal open)
  ...Array.from({ length: 12 }, (_, idx): BoxCollider | null => {
    const ang = (idx / 12) * Math.PI * 2;
    const deg = (ang * 180) / Math.PI;
    if (Math.abs(deg - 180) < 22 || deg < 18 || deg > 342) return null;
    const cx = 2018 + Math.cos(ang) * 35.5;
    const cz = 24 + Math.sin(ang) * 35.5;
    return {
      id: `sf5_col_hw_shell_${idx}`,
      minX: cx - 5.2,
      maxX: cx + 5.2,
      minY: 28.0,
      maxY: 96.0,
      minZ: cz - 5.2,
      maxZ: cz + 5.2,
      blocksCamera: true,
    };
  }).filter((x): x is BoxCollider => x !== null),
];

export const SF5_CYLINDER_COLLIDERS: CylinderCollider[] = [
  { id: 'sf5_cyl_hr_split', x: 1249, z: 35.0, radius: 4.5, minY: 36, maxY: 72, blocksCamera: true },
  { id: 'sf5_cyl_fs_p1', x: 1450, z: -4.5, radius: 1.35, minY: 36, maxY: 56, blocksCamera: true },
  { id: 'sf5_cyl_fs_p2', x: 1450, z: 5.5, radius: 1.35, minY: 36, maxY: 56, blocksCamera: true },
  { id: 'sf5_cyl_fs_p3', x: 1472, z: -4.5, radius: 1.35, minY: 36, maxY: 56, blocksCamera: true },
  { id: 'sf5_cyl_fs_p4', x: 1472, z: 5.5, radius: 1.35, minY: 36, maxY: 56, blocksCamera: true },
  { id: 'sf5_cyl_cw_ta', x: 1775, z: 38.0, radius: 5.4, minY: 18, maxY: 86, blocksCamera: true },
  { id: 'sf5_cyl_cw_tb', x: 1848, z: 54.0, radius: 6.0, minY: 18, maxY: 92, blocksCamera: true },
  { id: 'sf5_cyl_cw_tc', x: 1898, z: -6.0, radius: 5.8, minY: 18, maxY: 96, blocksCamera: true },
  { id: 'sf5_cyl_hw_core', x: 2018, z: 24.0, radius: 6.2, minY: 28, maxY: 75.2, blocksCamera: true },
];

export const SF5_WAYPOINTS: SF5Waypoint[] = [
  { id: 'sf5_hunters_ruins', name: "Shadow Forest – Hunter's Ruins (Deep Interior)", x: 1222, y: 44.9, z: 34.4, yaw: Math.PI / 2, zone: "Shadow Forest – Hunter's Ruins (Deep Interior)", description: 'Overgrown root breach slipping into the swallowed hunting citadel.', isCheckpoint: true, tier: 2 },
  { id: 'sf5_hr_gauntlet', name: "Shadow Forest – Hunter's Axe Cloister", x: 1292, y: 38.0, z: 16.0, yaw: 1.05, zone: "Shadow Forest – Hunter's Ruins (Deep Interior)", description: 'Sunken mossy courtyard opening south into the swinging axe gauntlet.', isCheckpoint: true, isInterior: true, tier: 1 },
  { id: 'sf5_forgotten_shrine', name: 'Shadow Forest – Forgotten Shrine', x: 1412, y: 42.0, z: 19.2, yaw: Math.PI / 2, zone: 'Shadow Forest – Forgotten Shrine', description: 'Rib-vaulted root tunnel descending into the buried temple nave.', isCheckpoint: true, isInterior: true, tier: 2 },
  { id: 'sf5_shrine_altar', name: 'Shadow Forest – Shrine Altar Chamber', x: 1504, y: 38.0, z: 4.0, yaw: Math.PI / 2, zone: 'Shadow Forest – Forgotten Shrine', description: 'Sacred root-wrapped altar chamber reserved for future shrine puzzles.', isCheckpoint: true, isInterior: true, tier: 1 },
  { id: 'sf5_blackwater', name: 'Shadow Forest – Blackwater Clearing', x: 1616, y: 28.0, z: 19.0, yaw: Math.PI / 2, zone: 'Shadow Forest – Blackwater Clearing', description: 'Dark cliff-rimmed basin fed by misty waterfalls and sunken masonry.', isCheckpoint: true, tier: 1 },
  { id: 'sf5_bc_island', name: 'Shadow Forest – Blackwater Obelisk Isle', x: 1662, y: 27.4, z: 13.0, yaw: Math.PI / 2, zone: 'Shadow Forest – Blackwater Clearing', description: 'Center ruin isle facing the bladed woven root bridge.', isCheckpoint: true, tier: 1 },
  { id: 'sf5_canopy_walk', name: 'Shadow Forest – Canopy Walk', x: 1770, y: 49.8, z: 27.0, yaw: Math.PI / 2, zone: 'Shadow Forest – Canopy Walk', description: 'Elevated treehouse network lashed around castle-sized elder trunks.', isCheckpoint: true, tier: 3 },
  { id: 'sf5_canopy_branch', name: 'Shadow Forest – Elder Branch Highway', x: 1854, y: 58.0, z: 42.0, yaw: Math.PI, zone: 'Shadow Forest – Canopy Walk', description: 'Colossal 42m arcing branch crossing high above the forest abyss.', isCheckpoint: true, tier: 3 },
  { id: 'sf5_heartwood_entry', name: 'Shadow Forest – Heartwood Chamber', x: 1952, y: 58.2, z: 24.0, yaw: Math.PI / 2, zone: 'Shadow Forest – Heartwood Chamber', description: 'Cavernous threshold inside Aurelion’s colossal ancient living tree.', isCheckpoint: true, isInterior: true, tier: 2 },
  { id: 'sf5_heartwood_crown', name: 'Shadow Forest – Heartwood Crown', x: 2018, y: 76.0, z: 32.0, yaw: 0, zone: 'Shadow Forest – Heartwood Chamber', description: 'Monumental 76m sanctuary dais beneath the living oculus crown.', isCheckpoint: true, isInterior: true, tier: 3 },
];
