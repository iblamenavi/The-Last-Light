import { KINGDOM_INTERIORS, type KingdomZoneName } from './kingdomLayout';
import type { VarethZoneName } from './worldLayout';

export type DevLocationCategory =
  | 'City & District'
  | 'Village'
  | 'Interior'
  | 'Dungeon & Crypt'
  | 'Puzzle Room'
  | 'Landmark'
  | 'Checkpoint'
  | 'Royal Palace';

export type DevRegionName =
  | 'Vareth Capital'
  | 'Sunset Outskirts'
  | 'Royal Palace'
  | 'Underground';

export interface DevLocationMarker {
  id: string;
  name: string;
  region: DevRegionName;
  category: DevLocationCategory;
  zone: VarethZoneName | KingdomZoneName;
  x: number;
  y: number;
  z: number;
  yaw: number;
  isCheckpoint?: boolean;
  /** Short icon/code hint shown on minimap */
  glyph: string;
}

/**
 * Compute a safe walkable center point inside every open-roof interior
 * avoiding central altars/props where needed.
 */
function buildInteriorMarkers(): DevLocationMarker[] {
  return KINGDOM_INTERIORS.map((b) => {
    const cx = (b.minX + b.maxX) * 0.5;
    const cz = (b.minZ + b.maxZ) * 0.5;
    // Step slightly inside from the doorway so player always lands cleanly inside on open floor
    const inset = 3.2;
    let x = cx;
    let z = cz;
    let yaw = 0;

    if (b.doorSide === 'south') {
      x = b.doorCenter;
      z = b.maxZ - inset;
      yaw = Math.PI;
    } else if (b.doorSide === 'north') {
      x = b.doorCenter;
      z = b.minZ + inset;
      yaw = 0;
    } else if (b.doorSide === 'east') {
      x = b.maxX - inset;
      z = b.doorCenter;
      yaw = -Math.PI / 2;
    } else {
      x = b.minX + inset;
      z = b.doorCenter;
      yaw = Math.PI / 2;
    }

    const isDungeon =
      b.district === 'The Prison Depths' || b.district === 'Extended Catacombs';
    const region: DevRegionName = isDungeon
      ? 'Underground'
      : b.district === 'Alderbrook Village' ||
          b.district === 'Briarhold Hamlet' ||
          b.district === 'Abandoned Observatory'
        ? 'Sunset Outskirts'
        : 'Vareth Capital';

    return {
      id: `dev_${b.id}`,
      name: b.name,
      region,
      category: isDungeon ? 'Dungeon & Crypt' : 'Interior',
      zone: b.district,
      x,
      y: b.floorY,
      z,
      yaw,
      glyph: b.kind === 'hospital' ? '+' : b.kind === 'observatory' ? '*' : b.kind === 'cathedral' ? 'C' : 'I',
    };
  });
}

/**
 * Extensible Developer Location Marker Registry.
 * Add new entries here as future regions (Hollow Peaks, Nymora, Abyssal Kingdom, etc.) arrive.
 */
export const DEVELOPER_LOCATIONS: DevLocationMarker[] = [
  // ---- Checkpoints & Core Vareth Spine ----
  {
    id: 'cp_courtyard',
    name: 'Ruined Courtyard (Spawn)',
    region: 'Vareth Capital',
    category: 'Checkpoint',
    zone: 'Ruined Courtyard',
    x: 0, y: 0, z: 4.5, yaw: Math.PI,
    isCheckpoint: true, glyph: 'S',
  },
  {
    id: 'cp_entrance',
    name: 'City Entrance Plaza',
    region: 'Vareth Capital',
    category: 'Checkpoint',
    zone: 'City Entrance',
    x: 0, y: 0, z: 26, yaw: 0,
    isCheckpoint: true, glyph: 'G',
  },
  {
    id: 'loc_streets',
    name: 'Abandoned Streets',
    region: 'Vareth Capital',
    category: 'City & District',
    zone: 'Abandoned Streets',
    x: 0, y: 0.62, z: -20, yaw: Math.PI,
    glyph: 'D',
  },
  {
    id: 'loc_old_market',
    name: 'Old Marketplace',
    region: 'Vareth Capital',
    category: 'City & District',
    zone: 'Old Marketplace',
    x: 4.0, y: 1.1, z: -64, yaw: Math.PI,
    glyph: 'M',
  },
  {
    id: 'loc_rooftops',
    name: 'Castle Rooftops Skybridge',
    region: 'Vareth Capital',
    category: 'Landmark',
    zone: 'Castle Rooftops',
    x: -8.6, y: 5.2, z: -112, yaw: Math.PI,
    glyph: 'L',
  },
  {
    id: 'loc_castle_ent',
    name: 'Royal Castle Entrance',
    region: 'Vareth Capital',
    category: 'Checkpoint',
    zone: 'Royal Castle Entrance',
    x: 0, y: 2.6, z: -146, yaw: Math.PI,
    isCheckpoint: true, glyph: 'G',
  },

  // ---- Expanded Capital Districts ----
  {
    id: 'loc_residential',
    name: 'Residential District Square',
    region: 'Vareth Capital',
    category: 'City & District',
    zone: 'Residential District',
    x: -39, y: 0, z: 32, yaw: Math.PI,
    glyph: 'D',
  },
  {
    id: 'loc_library_plaza',
    name: 'Capital Library Plaza',
    region: 'Vareth Capital',
    category: 'City & District',
    zone: 'Capital Library',
    x: -35, y: 0, z: -4, yaw: Math.PI,
    glyph: 'D',
  },
  {
    id: 'cp_grand_market',
    name: 'Grand Market Boulevard',
    region: 'Vareth Capital',
    category: 'Checkpoint',
    zone: 'Grand Market',
    x: 52, y: 0, z: 4, yaw: Math.PI,
    isCheckpoint: true, glyph: 'M',
  },
  {
    id: 'loc_merchant_q',
    name: 'Merchant Quarter',
    region: 'Vareth Capital',
    category: 'City & District',
    zone: 'Merchant Quarter',
    x: 68, y: 0, z: -32, yaw: Math.PI,
    glyph: 'M',
  },
  {
    id: 'cp_hospital',
    name: 'Royal Hospital Courtyard',
    region: 'Vareth Capital',
    category: 'Landmark',
    zone: 'Royal Hospital',
    x: -56, y: 0, z: -13, yaw: -Math.PI / 2,
    isCheckpoint: true, glyph: '+',
  },
  {
    id: 'loc_cathedral_plaza',
    name: 'Royal Cathedral Plaza',
    region: 'Vareth Capital',
    category: 'Landmark',
    zone: 'Royal Cathedral',
    x: -79, y: 0, z: -40, yaw: Math.PI,
    glyph: 'C',
  },
  {
    id: 'loc_noble_district',
    name: 'Noble District Courtyard',
    region: 'Vareth Capital',
    category: 'City & District',
    zone: 'Noble District',
    x: -69, y: 0, z: -128, yaw: Math.PI,
    glyph: 'D',
  },
  {
    id: 'cp_barracks',
    name: 'Old Barracks Training Yard',
    region: 'Vareth Capital',
    category: 'Checkpoint',
    zone: 'Old Barracks',
    x: 118, y: 0, z: -64, yaw: Math.PI,
    isCheckpoint: true, glyph: 'B',
  },
  {
    id: 'loc_fortress',
    name: 'Military Fortress Courtyard',
    region: 'Vareth Capital',
    category: 'Landmark',
    zone: 'Military Fortress',
    x: 125, y: 0, z: -116, yaw: Math.PI,
    glyph: 'F',
  },
  {
    id: 'loc_ruined_district',
    name: 'The Ruined District',
    region: 'Vareth Capital',
    category: 'City & District',
    zone: 'The Ruined District',
    x: 60, y: 0, z: -178, yaw: Math.PI,
    glyph: 'R',
  },

  // ---- Sunset Outskirts & Settlements ----
  {
    id: 'cp_sunset_plains',
    name: 'Sunset Plains Outpost',
    region: 'Sunset Outskirts',
    category: 'Checkpoint',
    zone: 'Sunset Plains',
    x: -138, y: 0, z: 18, yaw: -Math.PI / 2,
    isCheckpoint: true, glyph: 'P',
  },
  {
    id: 'loc_hidden_ruins',
    name: 'Hidden Ruins (Optional)',
    region: 'Sunset Outskirts',
    category: 'Landmark',
    zone: 'Hidden Ruins',
    x: -138, y: 0, z: 60, yaw: 0,
    glyph: '?',
  },
  {
    id: 'cp_alderbrook',
    name: 'Alderbrook Village Square',
    region: 'Sunset Outskirts',
    category: 'Village',
    zone: 'Alderbrook Village',
    x: -182, y: 0, z: 12, yaw: -Math.PI / 2,
    isCheckpoint: true, glyph: 'V',
  },
  {
    id: 'cp_briarhold',
    name: 'Briarhold Hamlet Square',
    region: 'Sunset Outskirts',
    category: 'Village',
    zone: 'Briarhold Hamlet',
    x: -195, y: 0, z: -58, yaw: Math.PI,
    isCheckpoint: true, glyph: 'V',
  },
  {
    id: 'loc_great_bridge',
    name: 'The Great Bridge',
    region: 'Sunset Outskirts',
    category: 'Landmark',
    zone: 'The Great Bridge',
    x: -189, y: 0, z: -116, yaw: Math.PI,
    glyph: 'L',
  },
  {
    id: 'cp_observatory',
    name: 'Observatory Headland Plaza',
    region: 'Sunset Outskirts',
    category: 'Puzzle Room',
    zone: 'Abandoned Observatory',
    x: -192, y: 0, z: -144, yaw: Math.PI,
    isCheckpoint: true, glyph: '*',
  },

  // ---- Royal Palace (9-Area Existing Castle!) ----
  {
    id: 'loc_chasm_bridge',
    name: 'Chasm Bridge',
    region: 'Royal Palace',
    category: 'Landmark',
    zone: 'Chasm Bridge',
    x: 0, y: -1.3, z: -201.4, yaw: Math.PI,
    glyph: 'L',
  },
  {
    id: 'cp_palace_hall',
    name: 'Grand Entrance Hall',
    region: 'Royal Palace',
    category: 'Royal Palace',
    zone: 'Grand Entrance Hall',
    x: 0, y: 0.4, z: -242, yaw: Math.PI,
    isCheckpoint: true, glyph: 'P',
  },
  {
    id: 'loc_royal_corridors',
    name: 'Royal Corridors',
    region: 'Royal Palace',
    category: 'Royal Palace',
    zone: 'Royal Corridors',
    x: -12, y: 0.4, z: -241.5, yaw: Math.PI / 2,
    glyph: 'P',
  },
  {
    id: 'loc_royal_library',
    name: 'Royal Library (Rune Puzzle)',
    region: 'Royal Palace',
    category: 'Puzzle Room',
    zone: 'Royal Library',
    x: 12, y: 0.4, z: -241.5, yaw: -Math.PI / 2,
    glyph: '?',
  },
  {
    id: 'loc_great_hall',
    name: 'Great Hall',
    region: 'Royal Palace',
    category: 'Royal Palace',
    zone: 'Great Hall',
    x: 0, y: 0.4, z: -260, yaw: Math.PI,
    glyph: 'P',
  },
  {
    id: 'loc_upper_floors',
    name: 'Upper Castle Floors',
    region: 'Royal Palace',
    category: 'Royal Palace',
    zone: 'Upper Castle Floors',
    x: 0, y: 4.0, z: -221.6, yaw: Math.PI,
    glyph: 'P',
  },
  {
    id: 'loc_royal_chambers',
    name: 'Royal Chambers',
    region: 'Royal Palace',
    category: 'Royal Palace',
    zone: 'Royal Chambers',
    x: -14, y: 4.0, z: -268, yaw: Math.PI,
    glyph: 'P',
  },
  {
    id: 'cp_throne_room',
    name: 'Throne Room',
    region: 'Royal Palace',
    category: 'Royal Palace',
    zone: 'Throne Room',
    x: 0, y: 4.0, z: -330, yaw: Math.PI,
    isCheckpoint: true, glyph: 'T',
  },

  // ---- Underground Network ----
  {
    id: 'loc_old_catacombs',
    name: 'Gatehouse Catacombs',
    region: 'Underground',
    category: 'Dungeon & Crypt',
    zone: 'Underground Catacombs',
    x: 0, y: -3.6, z: -176, yaw: Math.PI,
    glyph: 'U',
  },
  {
    id: 'loc_palace_prison',
    name: 'Palace Underground Prison',
    region: 'Underground',
    category: 'Dungeon & Crypt',
    zone: 'Underground Prison',
    x: -13, y: -3.8, z: -296, yaw: -Math.PI / 2,
    glyph: 'U',
  },
  {
    id: 'cp_ancient_catacombs',
    name: 'Ancient Catacombs (Co-op Seal)',
    region: 'Underground',
    category: 'Puzzle Room',
    zone: 'Ancient Catacombs',
    x: 0, y: -3.8, z: -296, yaw: Math.PI,
    isCheckpoint: true, glyph: 'U',
  },
  {
    id: 'cp_prison_depths',
    name: 'The Prison Depths',
    region: 'Underground',
    category: 'Dungeon & Crypt',
    zone: 'The Prison Depths',
    x: 52, y: -3.8, z: -252, yaw: Math.PI,
    isCheckpoint: true, glyph: 'U',
  },
  {
    id: 'loc_under_river',
    name: 'Underground River Chamber',
    region: 'Underground',
    category: 'Dungeon & Crypt',
    zone: 'Extended Catacombs',
    x: -56, y: -3.8, z: -220, yaw: Math.PI / 2,
    glyph: 'U',
  },
  {
    id: 'loc_star_vault',
    name: 'Observatory Star Vault',
    region: 'Underground',
    category: 'Dungeon & Crypt',
    zone: 'Extended Catacombs',
    x: -160, y: -3.8, z: -210, yaw: Math.PI,
    glyph: '*',
  },

  // ---- All 25 Playable Building Interiors ----
  ...buildInteriorMarkers(),
];

export const DEV_REGIONS: DevRegionName[] = [
  'Vareth Capital',
  'Sunset Outskirts',
  'Royal Palace',
  'Underground',
];

export const DEV_CATEGORIES: DevLocationCategory[] = [
  'Checkpoint',
  'City & District',
  'Village',
  'Interior',
  'Landmark',
  'Puzzle Room',
  'Dungeon & Crypt',
  'Royal Palace',
];

export function findNearestCheckpoint(x: number, y: number, z: number): DevLocationMarker {
  const cps = DEVELOPER_LOCATIONS.filter((l) => l.isCheckpoint);
  let best = cps[0] ?? DEVELOPER_LOCATIONS[0];
  let bestDist = Infinity;
  for (const cp of cps) {
    const d = Math.hypot(x - cp.x, (y - cp.y) * 2.5, z - cp.z);
    if (d < bestDist) {
      bestDist = d;
      best = cp;
    }
  }
  return best;
}

export function filterDevLocations(
  query: string,
  region: DevRegionName | 'All',
  category: DevLocationCategory | 'All'
): DevLocationMarker[] {
  const q = query.trim().toLowerCase();
  return DEVELOPER_LOCATIONS.filter((loc) => {
    if (region !== 'All' && loc.region !== region) return false;
    if (category !== 'All' && loc.category !== category) return false;
    if (!q) return true;
    return (
      loc.name.toLowerCase().includes(q) ||
      loc.zone.toLowerCase().includes(q) ||
      loc.category.toLowerCase().includes(q) ||
      loc.region.toLowerCase().includes(q)
    );
  });
}
