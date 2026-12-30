import type { BoxCollider, ShardPlacement, TerraceZone } from './types';
import type { HeroId } from './castleLayout';

/**
 * REGION I: VARETH — COMPLETE KINGDOM EXPANSION LAYOUT
 * Single source of truth driving physics slabs, wall colliders, open-roof playable
 * interiors, 14-stage mandatory sequential gates, NPCs, patrol threats, relics,
 * interactive Kingdom Map nodes, and distance-based LOD culling.
 *
 * Preserves ALL 16 existing Vareth / Royal Palace zones (x ∈ [-25, 20], z ∈ [-340, 10.4]).
 * Expands outward physically in all 4 directions with ZERO teleporting.
 */

export const KINGDOM_WORLD_BOUNDS = {
  minX: -242,
  maxX: 164,
  minZ: -350,
  maxZ: 68,
};

export const KINGDOM_ZONE_NAMES = [
  'City Entrance',
  'Residential District',
  'Capital Library',
  'Grand Market',
  'Merchant Quarter',
  'Royal Hospital',
  'Royal Cathedral',
  'Noble District',
  'Sunset Plains',
  'Hidden Ruins',
  'Alderbrook Village',
  'Briarhold Hamlet',
  'The Great Bridge',
  'Abandoned Observatory',
  'Old Barracks',
  'Military Fortress',
  'The Ruined District',
  'The Prison Depths',
  'Extended Catacombs',
] as const;

export type KingdomZoneName = (typeof KINGDOM_ZONE_NAMES)[number];

export interface KingdomInteriorDef {
  id: string;
  name: string;
  district: KingdomZoneName;
  kind:
    | 'school'
    | 'home'
    | 'library'
    | 'blacksmith'
    | 'armourer'
    | 'tavern'
    | 'hospital'
    | 'cathedral'
    | 'manor'
    | 'archive'
    | 'elder_cottage'
    | 'healer_house'
    | 'granary'
    | 'forge'
    | 'inn'
    | 'observatory'
    | 'hidden_lab'
    | 'barracks_quarters'
    | 'armour_storage'
    | 'war_room'
    | 'ruined_manor'
    | 'prison_guard'
    | 'prison_cells'
    | 'interrogation'
    | 'forgotten_temple';
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  floorY: number;
  wallHeight: number;
  doorSide: 'south' | 'north' | 'east' | 'west';
  doorCenter: number;
  doorWidth: number;
  accentColor: number;
}

export interface KingdomDoorDef {
  id: string;
  stageIndex: number;
  /** Gate remains locked until player has completed stage >= requiredCompletedStage */
  requiredCompletedStage: number;
  label: string;
  hint: string;
  collider: BoxCollider;
  openMode: 'rise' | 'slide_x' | 'slide_z';
  openOffset: number;
  color: number;
}

export interface KingdomInteractableDef {
  id: string;
  stageIndex: number; // 0 = optional discovery
  optional?: boolean;
  kind:
    | 'npc_talk'
    | 'clue'
    | 'shrine'
    | 'lever'
    | 'astrolabe_ring'
    | 'enemy_camp'
    | 'beacon'
    | 'prison_release';
  label: string;
  hint: string;
  dialogue?: string;
  x: number;
  y: number;
  z: number;
  radius: number;
  color: number;
  hero?: HeroId;
  enemyId?: string;
  npcId?: string;
  ringIndex?: 0 | 1 | 2;
}

export interface KingdomNpcDef {
  id: string;
  name: string;
  role: 'guard' | 'elder' | 'scholar' | 'merchant' | 'blacksmith' | 'healer' | 'prelate' | 'noble' | 'villager' | 'innkeeper' | 'prisoner' | 'captain';
  x: number;
  y: number;
  z: number;
  yaw: number;
  cloakColor: number;
  restoredStage: number;
  /** Shifts into brighter warm posture / lantern state once restoredStage is reached */
  district: KingdomZoneName;
}

export interface KingdomEnemyDef {
  id: string;
  name: string;
  kind: 'sentinel' | 'bandit' | 'raider' | 'soldier' | 'warden' | 'crypt_stalker';
  x: number;
  y: number;
  z: number;
  patrolAxis: 'x' | 'z';
  patrolSpan: number;
  speed: number;
  stageIndex: number;
}

export interface KingdomStageDef {
  stage: number; // 1..14
  name: string;
  district: KingdomZoneName;
  objective: string;
  requiredInteractables: string[];
  requiredEnemies?: string[];
  mapX: number;
  mapZ: number;
  heroFocus: HeroId;
}

export interface KingdomMapNode {
  id: string;
  label: string;
  x: number;
  z: number;
  stage?: number;
  optional?: boolean;
  kind: 'capital' | 'district' | 'village' | 'landmark' | 'dungeon' | 'optional' | 'palace';
}

export interface KingdomChunkDef {
  id: string;
  centerX: number;
  centerZ: number;
  radius: number;
}

/**
 * Playable open-top building interiors (walls 4.0–5.8m, open roofs above camera
 * sightline so 3rd-person mobile camera never clips inside ceilings).
 */
export const KINGDOM_INTERIORS: KingdomInteriorDef[] = [
  // Stage 2: Residential District
  {
    id: 'int_school',
    name: 'Village School',
    district: 'Residential District',
    kind: 'school',
    minX: -48, maxX: -30, minZ: 14, maxZ: 28,
    floorY: 0, wallHeight: 4.4, doorSide: 'south', doorCenter: -39, doorWidth: 4.0, accentColor: 0xe6a85c,
  },
  {
    id: 'int_home_1',
    name: "Commoner's Home",
    district: 'Residential District',
    kind: 'home',
    minX: -56, maxX: -42, minZ: 34, maxZ: 46,
    floorY: 0, wallHeight: 4.2, doorSide: 'north', doorCenter: -49, doorWidth: 3.6, accentColor: 0xd99b5e,
  },
  // Stage 3: Capital Library
  {
    id: 'int_capital_library',
    name: 'Capital Library',
    district: 'Capital Library',
    kind: 'library',
    minX: -48, maxX: -22, minZ: -34, maxZ: -10,
    floorY: 0, wallHeight: 5.0, doorSide: 'south', doorCenter: -35, doorWidth: 4.4, accentColor: 0x7cb8e8,
  },
  // Stage 4: Grand Market & Merchant Quarter
  {
    id: 'int_blacksmith',
    name: 'Blacksmith Forge',
    district: 'Grand Market',
    kind: 'blacksmith',
    minX: 34, maxX: 52, minZ: 12, maxZ: 26,
    floorY: 0, wallHeight: 4.4, doorSide: 'south', doorCenter: 43, doorWidth: 4.4, accentColor: 0xff7b3a,
  },
  {
    id: 'int_armourer',
    name: "Armourer's Workshop",
    district: 'Merchant Quarter',
    kind: 'armourer',
    minX: 56, maxX: 74, minZ: 12, maxZ: 26,
    floorY: 0, wallHeight: 4.4, doorSide: 'south', doorCenter: 65, doorWidth: 4.2, accentColor: 0x9aaec2,
  },
  {
    id: 'int_tavern',
    name: 'Gilded Lantern Inn & Tavern',
    district: 'Merchant Quarter',
    kind: 'tavern',
    minX: 34, maxX: 58, minZ: -38, maxZ: -16,
    floorY: 0, wallHeight: 4.8, doorSide: 'east', doorCenter: -27, doorWidth: 4.4, accentColor: 0xf4be64,
  },
  // Stage 5: Royal Hospital (iconic azure cross sigil!)
  {
    id: 'int_hospital',
    name: 'Royal Hospital Ward',
    district: 'Royal Hospital',
    kind: 'hospital',
    minX: -100, maxX: -60, minZ: -30, maxZ: 4,
    floorY: 0, wallHeight: 5.6, doorSide: 'east', doorCenter: -13, doorWidth: 4.8, accentColor: 0x4db8ff,
  },
  // Stage 6: Royal Cathedral
  {
    id: 'int_cathedral',
    name: 'Royal Cathedral Nave',
    district: 'Royal Cathedral',
    kind: 'cathedral',
    minX: -100, maxX: -58, minZ: -92, maxZ: -44,
    floorY: 0, wallHeight: 6.4, doorSide: 'south', doorCenter: -79, doorWidth: 5.0, accentColor: 0xf0c975,
  },
  // Stage 7: Noble District
  {
    id: 'int_noble_manor',
    name: 'Noble Manor',
    district: 'Noble District',
    kind: 'manor',
    minX: -98, maxX: -72, minZ: -146, maxZ: -116,
    floorY: 0, wallHeight: 5.2, doorSide: 'east', doorCenter: -131, doorWidth: 4.4, accentColor: 0xc99b62,
  },
  {
    id: 'int_admin_archive',
    name: 'Administrative Archive',
    district: 'Noble District',
    kind: 'archive',
    minX: -64, maxX: -44, minZ: -140, maxZ: -116,
    floorY: 0, wallHeight: 4.8, doorSide: 'west', doorCenter: -128, doorWidth: 4.2, accentColor: 0x99b8d4,
  },
  // Stage 9: Alderbrook Village
  {
    id: 'int_elder_cottage',
    name: "Elder's Cottage",
    district: 'Alderbrook Village',
    kind: 'elder_cottage',
    minX: -214, maxX: -196, minZ: 4, maxZ: 18,
    floorY: 0, wallHeight: 4.0, doorSide: 'east', doorCenter: 11, doorWidth: 3.8, accentColor: 0xffb35c,
  },
  {
    id: 'int_healer_house',
    name: "Healer's House",
    district: 'Alderbrook Village',
    kind: 'healer_house',
    minX: -214, maxX: -196, minZ: 24, maxZ: 38,
    floorY: 0, wallHeight: 4.0, doorSide: 'east', doorCenter: 31, doorWidth: 3.8, accentColor: 0x67d4a8,
  },
  {
    id: 'int_granary',
    name: 'Village Granary',
    district: 'Alderbrook Village',
    kind: 'granary',
    minX: -188, maxX: -172, minZ: 26, maxZ: 42,
    floorY: 0, wallHeight: 4.2, doorSide: 'north', doorCenter: -180, doorWidth: 3.8, accentColor: 0xd9b366,
  },
  // Stage 10: Briarhold Hamlet
  {
    id: 'int_village_forge',
    name: 'Village Forge',
    district: 'Briarhold Hamlet',
    kind: 'forge',
    minX: -228, maxX: -210, minZ: -62, maxZ: -46,
    floorY: 0, wallHeight: 4.2, doorSide: 'east', doorCenter: -54, doorWidth: 3.8, accentColor: 0xff7838,
  },
  {
    id: 'int_travellers_inn',
    name: "Traveller's Rest Inn",
    district: 'Briarhold Hamlet',
    kind: 'inn',
    minX: -206, maxX: -184, minZ: -86, maxZ: -68,
    floorY: 0, wallHeight: 4.4, doorSide: 'south', doorCenter: -195, doorWidth: 4.2, accentColor: 0xf4c06c,
  },
  // Stage 11: Abandoned Observatory
  {
    id: 'int_observatory',
    name: 'Observatory Rotunda',
    district: 'Abandoned Observatory',
    kind: 'observatory',
    minX: -214, maxX: -170, minZ: -188, maxZ: -148,
    floorY: 0, wallHeight: 6.0, doorSide: 'south', doorCenter: -192, doorWidth: 5.2, accentColor: 0x7cb8ff,
  },
  {
    id: 'int_hidden_lab',
    name: 'Hidden Lab',
    district: 'Abandoned Observatory',
    kind: 'hidden_lab',
    minX: -168, maxX: -150, minZ: -178, maxZ: -158,
    floorY: 0, wallHeight: 4.6, doorSide: 'west', doorCenter: -168, doorWidth: 4.0, accentColor: 0xa68cff,
  },
  // Stage 12: Old Barracks & Military Fortress
  {
    id: 'int_barracks_quarters',
    name: 'Soldier Quarters',
    district: 'Old Barracks',
    kind: 'barracks_quarters',
    minX: 102, maxX: 126, minZ: -56, maxZ: -32,
    floorY: 0, wallHeight: 4.6, doorSide: 'west', doorCenter: -44, doorWidth: 4.2, accentColor: 0xc95248,
  },
  {
    id: 'int_armour_storage',
    name: 'Armour Storage',
    district: 'Old Barracks',
    kind: 'armour_storage',
    minX: 130, maxX: 150, minZ: -64, maxZ: -38,
    floorY: 0, wallHeight: 4.6, doorSide: 'south', doorCenter: 140, doorWidth: 4.2, accentColor: 0x9aa4b4,
  },
  {
    id: 'int_war_room',
    name: "Commander's War Room",
    district: 'Military Fortress',
    kind: 'war_room',
    minX: 108, maxX: 142, minZ: -156, maxZ: -124,
    floorY: 0, wallHeight: 5.4, doorSide: 'south', doorCenter: 125, doorWidth: 4.6, accentColor: 0xd94b43,
  },
  // Stage 13: Ruined District & Prison Depths
  {
    id: 'int_ruined_manor',
    name: 'Ruined Manor',
    district: 'The Ruined District',
    kind: 'ruined_manor',
    minX: 46, maxX: 74, minZ: -214, maxZ: -190,
    floorY: 0, wallHeight: 4.8, doorSide: 'south', doorCenter: 60, doorWidth: 4.4, accentColor: 0x9c8266,
  },
  {
    id: 'int_prison_guard',
    name: 'Guard Room',
    district: 'The Prison Depths',
    kind: 'prison_guard',
    minX: 44, maxX: 66, minZ: -260, maxZ: -242,
    floorY: -3.8, wallHeight: 4.4, doorSide: 'north', doorCenter: 55, doorWidth: 4.4, accentColor: 0x67b8d9,
  },
  {
    id: 'int_prison_cells',
    name: 'Cellblock Corridor',
    district: 'The Prison Depths',
    kind: 'prison_cells',
    minX: 30, maxX: 72, minZ: -292, maxZ: -260,
    floorY: -3.8, wallHeight: 4.4, doorSide: 'south', doorCenter: 55, doorWidth: 4.4, accentColor: 0x5696b8,
  },
  {
    id: 'int_interrogation',
    name: 'Interrogation Chamber',
    district: 'The Prison Depths',
    kind: 'interrogation',
    minX: 50, maxX: 72, minZ: -308, maxZ: -292,
    floorY: -3.8, wallHeight: 4.4, doorSide: 'north', doorCenter: 61, doorWidth: 4.0, accentColor: 0xb8524a,
  },
  // Stage 14: Extended Ancient Catacombs
  {
    id: 'int_forgotten_temple',
    name: 'Forgotten Temple',
    district: 'Extended Catacombs',
    kind: 'forgotten_temple',
    minX: -120, maxX: -76, minZ: -242, maxZ: -206,
    floorY: -3.8, wallHeight: 5.4, doorSide: 'east', doorCenter: -224, doorWidth: 4.8, accentColor: 0xffd268,
  },
];

/**
 * Generates clean hollow-perimeter wall colliders around each open-top interior
 * with a guaranteed wide doorway cutout on `doorSide`.
 */
function buildInteriorWallColliders(): BoxCollider[] {
  const out: BoxCollider[] = [];
  const t = 0.8;

  for (const b of KINGDOM_INTERIORS) {
    const minY = b.floorY;
    const maxY = b.floorY + b.wallHeight;
    const hw = b.doorWidth * 0.5;

    // South wall (z = maxZ)
    if (b.doorSide === 'south') {
      if (b.doorCenter - hw > b.minX + 0.3) {
        out.push({ id: `${b.id}_s1`, minX: b.minX - t, maxX: b.doorCenter - hw, minZ: b.maxZ - t * 0.5, maxZ: b.maxZ + t * 0.5, minY, maxY, blocksCamera: true });
      }
      if (b.maxX > b.doorCenter + hw + 0.3) {
        out.push({ id: `${b.id}_s2`, minX: b.doorCenter + hw, maxX: b.maxX + t, minZ: b.maxZ - t * 0.5, maxZ: b.maxZ + t * 0.5, minY, maxY, blocksCamera: true });
      }
    } else {
      out.push({ id: `${b.id}_s`, minX: b.minX - t, maxX: b.maxX + t, minZ: b.maxZ - t * 0.5, maxZ: b.maxZ + t * 0.5, minY, maxY, blocksCamera: true });
    }

    // North wall (z = minZ)
    if (b.doorSide === 'north') {
      if (b.doorCenter - hw > b.minX + 0.3) {
        out.push({ id: `${b.id}_n1`, minX: b.minX - t, maxX: b.doorCenter - hw, minZ: b.minZ - t * 0.5, maxZ: b.minZ + t * 0.5, minY, maxY, blocksCamera: true });
      }
      if (b.maxX > b.doorCenter + hw + 0.3) {
        out.push({ id: `${b.id}_n2`, minX: b.doorCenter + hw, maxX: b.maxX + t, minZ: b.minZ - t * 0.5, maxZ: b.minZ + t * 0.5, minY, maxY, blocksCamera: true });
      }
    } else {
      out.push({ id: `${b.id}_n`, minX: b.minX - t, maxX: b.maxX + t, minZ: b.minZ - t * 0.5, maxZ: b.minZ + t * 0.5, minY, maxY, blocksCamera: true });
    }

    // West wall (x = minX)
    if (b.doorSide === 'west') {
      if (b.doorCenter - hw > b.minZ + 0.3) {
        out.push({ id: `${b.id}_w1`, minX: b.minX - t * 0.5, maxX: b.minX + t * 0.5, minZ: b.minZ - t, maxZ: b.doorCenter - hw, minY, maxY, blocksCamera: true });
      }
      if (b.maxZ > b.doorCenter + hw + 0.3) {
        out.push({ id: `${b.id}_w2`, minX: b.minX - t * 0.5, maxX: b.minX + t * 0.5, minZ: b.doorCenter + hw, maxZ: b.maxZ + t, minY, maxY, blocksCamera: true });
      }
    } else {
      out.push({ id: `${b.id}_w`, minX: b.minX - t * 0.5, maxX: b.minX + t * 0.5, minZ: b.minZ - t, maxZ: b.maxZ + t, minY, maxY, blocksCamera: true });
    }

    // East wall (x = maxX)
    if (b.doorSide === 'east') {
      if (b.doorCenter - hw > b.minZ + 0.3) {
        out.push({ id: `${b.id}_e1`, minX: b.maxX - t * 0.5, maxX: b.maxX + t * 0.5, minZ: b.minZ - t, maxZ: b.doorCenter - hw, minY, maxY, blocksCamera: true });
      }
      if (b.maxZ > b.doorCenter + hw + 0.3) {
        out.push({ id: `${b.id}_e2`, minX: b.maxX - t * 0.5, maxX: b.maxX + t * 0.5, minZ: b.doorCenter + hw, maxZ: b.maxZ + t, minY, maxY, blocksCamera: true });
      }
    } else {
      out.push({ id: `${b.id}_e`, minX: b.maxX - t * 0.5, maxX: b.maxX + t * 0.5, minZ: b.minZ - t, maxZ: b.maxZ + t, minY, maxY, blocksCamera: true });
    }
  }

  return out;
}

/**
 * Walkable terrain slabs for every new Vareth Kingdom district, road, village,
 * bridge, interior, and subterranean network (~19,500+ m² added to 5,790.6 m² baseline
 * = ~25,300+ m² total, over 4.3× the previous playable area!).
 */
export const KINGDOM_TERRACE_ZONES: TerraceZone[] = [
  // =========================================================
  // STAGE 1: CITY ENTRANCE & GRAND SOUTH BOULEVARD
  // Connects seamlessly south from Ruined Courtyard (z = 10.4)
  // =========================================================
  { id: 'kd_city_entrance', minX: -22, maxX: 22, minZ: 10.4, maxZ: 56, height: 0.0 },
  { id: 'kd_south_boulevard_w', minX: -108, maxX: -22, minZ: 30, maxZ: 56, height: 0.0 },
  { id: 'kd_south_boulevard_e', minX: 22, maxX: 112, minZ: 30, maxZ: 56, height: 0.0 },

  // =========================================================
  // STAGE 2: RESIDENTIAL DISTRICT
  // =========================================================
  { id: 'kd_residential_main', minX: -62, maxX: -22, minZ: 4, maxZ: 36, height: 0.0 },

  // =========================================================
  // STAGE 3: CAPITAL LIBRARY QUARTER
  // =========================================================
  { id: 'kd_library_plaza', minX: -56, maxX: -16, minZ: -44, maxZ: 6, height: 0.0 },

  // =========================================================
  // STAGE 4: GRAND MARKET & MERCHANT QUARTER
  // Connects seamlessly from City Entrance Boulevard & Old Marketplace
  // =========================================================
  { id: 'kd_grand_market_south', minX: 22, maxX: 88, minZ: -8, maxZ: 34, height: 0.0 },
  { id: 'kd_merchant_quarter', minX: 22, maxX: 92, minZ: -82, maxZ: -6, height: 0.0 },
  // Physical east link ramp back to Old Marketplace (x: 10.6..22)
  { id: 'kd_market_link', minX: 15.2, maxX: 24, minZ: -72, maxZ: -63.5, height: 0.0, rampAxis: 'x', rampStart: 15.2, rampEnd: 24, startHeight: 1.4, endHeight: 0.0 },

  // =========================================================
  // STAGE 5: ROYAL HOSPITAL DISTRICT (with Azure Cross Sigil)
  // =========================================================
  { id: 'kd_hospital_ground', minX: -106, maxX: -54, minZ: -38, maxZ: 30, height: 0.0 },

  // =========================================================
  // STAGE 6: ROYAL CATHEDRAL DISTRICT
  // =========================================================
  { id: 'kd_cathedral_plaza', minX: -106, maxX: -50, minZ: -100, maxZ: -36, height: 0.0 },

  // =========================================================
  // STAGE 7: NOBLE DISTRICT
  // =========================================================
  { id: 'kd_noble_courtyard', minX: -104, maxX: -38, minZ: -156, maxZ: -98, height: 0.0 },

  // =========================================================
  // STAGE 8: SUNSET PLAINS & OPTIONAL HIDDEN RUINS
  // =========================================================
  { id: 'kd_sunset_plains', minX: -170, maxX: -104, minZ: -28, maxZ: 54, height: 0.0 },
  { id: 'kd_hidden_ruins_path', minX: -152, maxX: -124, minZ: 50, maxZ: 64, height: 0.0 },

  // =========================================================
  // STAGE 9: ALDERBROOK VILLAGE (Settlement #1)
  // =========================================================
  { id: 'kd_alderbrook_square', minX: -224, maxX: -168, minZ: -10, maxZ: 52, height: 0.0 },

  // =========================================================
  // STAGE 10: BRIARHOLD HAMLET (Settlement #2)
  // =========================================================
  { id: 'kd_briarhold_road', minX: -214, maxX: -178, minZ: -28, maxZ: -8, height: 0.0 },
  { id: 'kd_briarhold_main', minX: -234, maxX: -170, minZ: -94, maxZ: -26, height: 0.0 },

  // =========================================================
  // STAGE 11: THE GREAT BRIDGE & ABANDONED OBSERVATORY
  // =========================================================
  { id: 'kd_great_bridge', minX: -200, maxX: -178, minZ: -146, maxZ: -92, height: 0.0, isBridge: true },
  { id: 'kd_obs_approach_e', minX: -180, maxX: -102, minZ: -142, maxZ: -124, height: 0.0, isBridge: true },
  { id: 'kd_observatory_plaza', minX: -228, maxX: -146, minZ: -196, maxZ: -140, height: 0.0 },
  // Stair descending from Hidden Lab into Observatory Star Vault (y: 0 -> -3.8)
  {
    id: 'kd_obs_vault_stair',
    minX: -160, maxX: -152, minZ: -196, maxZ: -178,
    height: -3.8, rampAxis: 'z', rampStart: -178, rampEnd: -196, startHeight: 0.0, endHeight: -3.8,
  },

  // =========================================================
  // STAGE 12: OLD BARRACKS & MILITARY FORTRESS
  // =========================================================
  { id: 'kd_barracks_yard', minX: 90, maxX: 156, minZ: -94, maxZ: 34, height: 0.0 },
  { id: 'kd_fortress_keep', minX: 88, maxX: 156, minZ: -168, maxZ: -92, height: 0.0 },
  // Elevated fortress battlements walkway
  { id: 'kd_fortress_walk_n', minX: 92, maxX: 152, minZ: -166, maxZ: -158, height: 3.4, isBridge: true },
  {
    id: 'kd_fortress_stair_e',
    minX: 146, maxX: 154, minZ: -158, maxZ: -142,
    height: 3.4, rampAxis: 'z', rampStart: -142, rampEnd: -158, startHeight: 0.0, endHeight: 3.4, isBridge: true,
  },

  // =========================================================
  // STAGE 13: THE RUINED DISTRICT & PRISON DEPTHS
  // =========================================================
  { id: 'kd_ruined_district', minX: 28, maxX: 90, minZ: -226, maxZ: -160, height: 0.0 },
  // Broken Bridge linking Ruined District to stairwell descent
  { id: 'kd_ruined_bridge', minX: 48, maxX: 62, minZ: -232, maxZ: -224, height: 0.0, isBridge: true },
  {
    id: 'kd_prison_descent',
    minX: 50, maxX: 60, minZ: -244, maxZ: -230,
    height: -3.8, rampAxis: 'z', rampStart: -230, rampEnd: -244, startHeight: 0.0, endHeight: -3.8,
  },
  // Prison Depths chambers (y = -3.8)
  { id: 'kd_prison_depths_main', minX: 24, maxX: 76, minZ: -310, maxZ: -242, height: -3.8 },
  // Physical Escape Tunnel connecting West directly into existing Ancient Catacombs (x = 8.6, z = -296)!
  { id: 'kd_prison_escape_tunnel', minX: 7.5, maxX: 26, minZ: -299.5, maxZ: -292.5, height: -3.8 },

  // =========================================================
  // STAGE 14: EXTENDED ANCIENT CATACOMBS & UNDERGROUND RIVER
  // Links Observatory Star Vault (-156,-196) -> Forgotten Temple -> existing Catacombs (-14,-166)!
  // =========================================================
  { id: 'kd_star_vault', minX: -176, maxX: -144, minZ: -228, maxZ: -194, height: -3.8 },
  { id: 'kd_under_river_w', minX: -146, maxX: -118, minZ: -232, maxZ: -216, height: -3.8 },
  { id: 'kd_forgotten_temple_floor', minX: -120, maxX: -72, minZ: -246, maxZ: -202, height: -3.8 },
  { id: 'kd_under_river_mid', minX: -74, maxX: -28, minZ: -228, maxZ: -212, height: -3.8 },
  // Secret Aquifer Reliquary optional side alcove off Underground River
  { id: 'kd_aquifer_alcove', minX: -62, maxX: -40, minZ: -252, maxZ: -226, height: -3.8 },
  // Long vaulted tunnel south directly into existing Hidden Ossuary Crypt (x: -14.2, z: -166)!
  { id: 'kd_catacomb_connector', minX: -32, maxX: -13.5, minZ: -224, maxZ: -162, height: -3.8 },
];

/**
 * Sequential physical gates preventing players from skipping major stages.
 * Controlled dynamically by `kingdomProgression.ts` (never blocks existing static physics tests!).
 */
export const KINGDOM_DOORS: KingdomDoorDef[] = [
  {
    id: 'gate_s1_to_s2',
    stageIndex: 1,
    requiredCompletedStage: 1,
    label: 'Residential District Gate',
    hint: 'Complete Stage 1: City Entrance',
    collider: { id: 'kg_s1_s2', minX: -23.0, maxX: -21.8, minZ: 10.0, maxZ: 56.0, minY: 0, maxY: 6.0, blocksCamera: true },
    openMode: 'rise',
    openOffset: 6.5,
    color: 0xe6a85c,
  },
  {
    id: 'gate_s2_to_s3',
    stageIndex: 2,
    requiredCompletedStage: 2,
    label: 'Capital Library Gate',
    hint: 'Complete Stage 2: Village School & Residential',
    collider: { id: 'kg_s2_s3', minX: -62.0, maxX: -22.0, minZ: 3.4, maxZ: 4.6, minY: 0, maxY: 6.0, blocksCamera: true },
    openMode: 'rise',
    openOffset: 6.5,
    color: 0x7cb8e8,
  },
  {
    id: 'gate_s3_to_s4',
    stageIndex: 3,
    requiredCompletedStage: 3,
    label: 'Grand Market East Gate',
    hint: 'Complete Stage 3: Capital Library',
    collider: { id: 'kg_s3_s4', minX: 21.8, maxX: 23.0, minZ: 29.0, maxZ: 56.0, minY: 0, maxY: 6.0, blocksCamera: true },
    openMode: 'rise',
    openOffset: 6.5,
    color: 0xffa852,
  },
  {
    id: 'gate_s4_to_s5',
    stageIndex: 4,
    requiredCompletedStage: 4,
    label: 'Royal Hospital Cross-Gate',
    hint: 'Complete Stage 4: Grand Market',
    collider: { id: 'kg_s4_s5', minX: -54.6, maxX: -53.4, minZ: -38.0, maxZ: 30.0, minY: 0, maxY: 6.0, blocksCamera: true },
    openMode: 'rise',
    openOffset: 6.5,
    color: 0x4db8ff,
  },
  {
    id: 'gate_s5_to_s6',
    stageIndex: 5,
    requiredCompletedStage: 5,
    label: 'Royal Cathedral Gate',
    hint: 'Complete Stage 5: Royal Hospital',
    collider: { id: 'kg_s5_s6', minX: -106.0, maxX: -54.0, minZ: -38.6, maxZ: -37.4, minY: 0, maxY: 6.0, blocksCamera: true },
    openMode: 'rise',
    openOffset: 6.5,
    color: 0xf0c975,
  },
  {
    id: 'gate_s6_to_s7',
    stageIndex: 6,
    requiredCompletedStage: 6,
    label: 'Noble District Gate',
    hint: 'Complete Stage 6: Royal Cathedral',
    collider: { id: 'kg_s6_s7', minX: -106.0, maxX: -50.0, minZ: -100.6, maxZ: -99.4, minY: 0, maxY: 6.0, blocksCamera: true },
    openMode: 'rise',
    openOffset: 6.5,
    color: 0xc99b62,
  },
  {
    id: 'gate_s7_to_s8',
    stageIndex: 7,
    requiredCompletedStage: 7,
    label: 'Sunset Plains West Gate',
    hint: 'Complete Stage 7: Noble District',
    collider: { id: 'kg_s7_s8', minX: -106.6, maxX: -105.4, minZ: -28.0, maxZ: 56.0, minY: 0, maxY: 6.0, blocksCamera: true },
    openMode: 'rise',
    openOffset: 6.5,
    color: 0xff9d52,
  },
  {
    id: 'gate_s8_to_s9',
    stageIndex: 8,
    requiredCompletedStage: 8,
    label: 'Alderbrook Village Gate',
    hint: 'Complete Stage 8: Sunset Plains Outpost',
    collider: { id: 'kg_s8_s9', minX: -170.6, maxX: -169.4, minZ: -10.0, maxZ: 54.0, minY: 0, maxY: 6.0, blocksCamera: true },
    openMode: 'rise',
    openOffset: 6.5,
    color: 0x67d4a8,
  },
  {
    id: 'gate_s9_to_s10',
    stageIndex: 9,
    requiredCompletedStage: 9,
    label: 'Briarhold Hamlet Gate',
    hint: 'Complete Stage 9: Alderbrook Village',
    collider: { id: 'kg_s9_s10', minX: -214.0, maxX: -178.0, minZ: -26.6, maxZ: -25.4, minY: 0, maxY: 6.0, blocksCamera: true },
    openMode: 'rise',
    openOffset: 6.5,
    color: 0xf4c06c,
  },
  {
    id: 'gate_s10_to_s11',
    stageIndex: 10,
    requiredCompletedStage: 10,
    label: 'The Great Bridge Gate',
    hint: 'Complete Stage 10: Briarhold Hamlet',
    collider: { id: 'kg_s10_s11', minX: -200.0, maxX: -178.0, minZ: -94.6, maxZ: -93.4, minY: 0, maxY: 6.0, blocksCamera: true },
    openMode: 'rise',
    openOffset: 6.5,
    color: 0x7cb8ff,
  },
  {
    id: 'gate_s11_to_s12',
    stageIndex: 11,
    requiredCompletedStage: 11,
    label: 'Old Barracks Gate',
    hint: 'Complete Stage 11: Observatory Astrolabe',
    collider: { id: 'kg_s11_s12', minX: 89.4, maxX: 90.6, minZ: -94.0, maxZ: 34.0, minY: 0, maxY: 6.0, blocksCamera: true },
    openMode: 'rise',
    openOffset: 6.5,
    color: 0xd94b43,
  },
  {
    id: 'gate_s12_to_s13',
    stageIndex: 12,
    requiredCompletedStage: 12,
    label: 'Ruined District Gate',
    hint: 'Complete Stage 12: Old Barracks & Fortress',
    collider: { id: 'kg_s12_s13', minX: 88.0, maxX: 156.0, minZ: -168.6, maxZ: -167.4, minY: 0, maxY: 6.0, blocksCamera: true },
    openMode: 'rise',
    openOffset: 6.5,
    color: 0x9c8266,
  },
  {
    id: 'gate_s13_to_s14',
    stageIndex: 13,
    requiredCompletedStage: 13,
    label: 'Prison Escape Tunnel Gate',
    hint: 'Complete Stage 13: Ruined District & Prison',
    collider: { id: 'kg_s13_s14', minX: 22.8, maxX: 24.2, minZ: -299.6, maxZ: -292.4, minY: -3.8, maxY: 1.0, blocksCamera: true },
    openMode: 'rise',
    openOffset: 4.8,
    color: 0x67b8d9,
  },
  {
    id: 'gate_royal_palace_seal',
    stageIndex: 14,
    requiredCompletedStage: 14,
    label: 'Royal Palace Seal Gate',
    hint: 'Complete Stage 14: Forgotten Temple Sun-Seal',
    collider: { id: 'kg_palace_seal', minX: -3.2, maxX: 3.2, minZ: -214.6, maxZ: -213.4, minY: -0.2, maxY: 6.8, blocksCamera: true },
    openMode: 'rise',
    openOffset: 7.0,
    color: 0xffd268,
  },
];

/**
 * Static perimeter curb & boundary walls for new kingdom districts
 * (keeping all interior doorways, roads, bridges, and seams completely OPEN!).
 */
export const KINGDOM_BOX_COLLIDERS: BoxCollider[] = [
  ...buildInteriorWallColliders(),

  // South outer kingdom boulevard parapet wall
  { id: 'kw_south_outer', minX: -226, maxX: 114, minZ: 55.6, maxZ: 57.0, minY: 0, maxY: 2.2, blocksCamera: false },
  // City Entrance east/west flanking buttresses
  { id: 'kw_ce_nw', minX: -22.5, maxX: -7.0, minZ: 9.8, maxZ: 11.2, minY: 0, maxY: 4.4, blocksCamera: true },
  { id: 'kw_ce_ne', minX: 7.0, maxX: 22.5, minZ: 9.8, maxZ: 11.2, minY: 0, maxY: 4.4, blocksCamera: true },

  // Great Bridge stone parapets (leaves open ends north/south!)
  { id: 'kw_gbridge_w', minX: -201.0, maxX: -200.0, minZ: -145.0, maxZ: -93.0, minY: 0, maxY: 1.4, blocksCamera: false },
  { id: 'kw_gbridge_e', minX: -178.0, maxX: -177.0, minZ: -145.0, maxZ: -93.0, minY: 0, maxY: 1.4, blocksCamera: false },

  // Observatory headland railings
  { id: 'kw_obs_n', minX: -229, maxX: -145, minZ: -197, maxZ: -195.8, minY: 0, maxY: 1.5, blocksCamera: false },
  { id: 'kw_obs_w', minX: -229, maxX: -227.8, minZ: -196, maxZ: -140, minY: 0, maxY: 1.5, blocksCamera: false },

  // Old Barracks outer eastern curtain wall
  { id: 'kw_bar_e', minX: 155.8, maxX: 157.2, minZ: -168, maxZ: 34, minY: 0, maxY: 4.8, blocksCamera: true },
  // Prison Depths outer perimeter
  { id: 'kw_prd_e', minX: 75.8, maxX: 77.0, minZ: -310, maxZ: -242, minY: -4, maxY: 1.0, blocksCamera: true },
  { id: 'kw_prd_n', minX: 24, maxX: 77, minZ: -311.2, maxZ: -310.0, minY: -4, maxY: 1.0, blocksCamera: true },
  // Extended Catacombs northern outer rock wall
  { id: 'kw_ect_w', minX: -177.2, maxX: -175.8, minZ: -228, maxZ: -194, minY: -4, maxY: 1.0, blocksCamera: true },
];

/**
 * 14 Mandatory sequential progression stages uniting the entire Kingdom of Vareth.
 */
export const KINGDOM_STAGES: KingdomStageDef[] = [
  {
    stage: 1,
    name: 'City Entrance',
    district: 'City Entrance',
    objective: 'Report to Captain Halen & clear the Gate Sentinel',
    requiredInteractables: ['ki_s1_captain'],
    requiredEnemies: ['en_s1_sentinel'],
    mapX: 0, mapZ: 34, heroFocus: 'kael',
  },
  {
    stage: 2,
    name: 'Residential District & School',
    district: 'Residential District',
    objective: 'Recover the Ward Ledger inside the Village School',
    requiredInteractables: ['ki_s2_ledger'],
    mapX: -40, mapZ: 22, heroFocus: 'kael',
  },
  {
    stage: 3,
    name: 'Capital Library',
    district: 'Capital Library',
    objective: 'Decode the Star-Seal Index in the Capital Library',
    requiredInteractables: ['ki_s3_index'],
    mapX: -35, mapZ: -22, heroFocus: 'vaelis',
  },
  {
    stage: 4,
    name: 'Grand Market & Merchant Quarter',
    district: 'Grand Market',
    objective: 'Speak with the Smith & ignite the Market Beacon',
    requiredInteractables: ['ki_s4_smith', 'ki_s4_beacon'],
    mapX: 52, mapZ: -8, heroFocus: 'kael',
  },
  {
    stage: 5,
    name: 'Royal Hospital',
    district: 'Royal Hospital',
    objective: 'Purify the Azure Cross Shrine in the Royal Hospital',
    requiredInteractables: ['ki_s5_shrine'],
    mapX: -80, mapZ: -13, heroFocus: 'erynd',
  },
  {
    stage: 6,
    name: 'Royal Cathedral',
    district: 'Royal Cathedral',
    objective: 'Sound the Cathedral Reliquary at the stained-glass apse',
    requiredInteractables: ['ki_s6_reliquary'],
    mapX: -79, mapZ: -68, heroFocus: 'erynd',
  },
  {
    stage: 7,
    name: 'Noble District',
    district: 'Noble District',
    objective: 'Claim the Countryside Pass in the Administrative Archive',
    requiredInteractables: ['ki_s7_pass'],
    mapX: -70, mapZ: -128, heroFocus: 'vaelis',
  },
  {
    stage: 8,
    name: 'Sunset Plains',
    district: 'Sunset Plains',
    objective: 'Clear the Bandit Outpost & free the Caravan Merchant',
    requiredInteractables: ['ki_s8_merchant'],
    requiredEnemies: ['en_s8_bandit1', 'en_s8_bandit2'],
    mapX: -138, mapZ: 14, heroFocus: 'kael',
  },
  {
    stage: 9,
    name: 'Alderbrook Village',
    district: 'Alderbrook Village',
    objective: "Speak with Elder Mara, clear the Raider & light the Hearth",
    requiredInteractables: ['ki_s9_elder', 'ki_s9_hearth'],
    requiredEnemies: ['en_s9_raider'],
    mapX: -196, mapZ: 18, heroFocus: 'erynd',
  },
  {
    stage: 10,
    name: 'Briarhold Hamlet',
    district: 'Briarhold Hamlet',
    objective: 'Rally the Innkeeper & open the Great Bridge Gate',
    requiredInteractables: ['ki_s10_innkeeper'],
    requiredEnemies: ['en_s10_raider'],
    mapX: -200, mapZ: -62, heroFocus: 'kael',
  },
  {
    stage: 11,
    name: 'The Great Bridge & Observatory',
    district: 'Abandoned Observatory',
    objective: 'Align all 3 Astrolabe rings inside the Observatory Rotunda',
    requiredInteractables: ['ki_s11_ring0', 'ki_s11_ring1', 'ki_s11_ring2'],
    mapX: -192, mapZ: -168, heroFocus: 'vaelis',
  },
  {
    stage: 12,
    name: 'Old Barracks & Military Fortress',
    district: 'Military Fortress',
    objective: "Clear the Fortress Captain & claim the War Room Key",
    requiredInteractables: ['ki_s12_key'],
    requiredEnemies: ['en_s12_captain'],
    mapX: 124, mapZ: -132, heroFocus: 'kael',
  },
  {
    stage: 13,
    name: 'Ruined District & Prison Depths',
    district: 'The Prison Depths',
    objective: 'Release the captives & unlock the Prison Escape Gate',
    requiredInteractables: ['ki_s13_release'],
    requiredEnemies: ['en_s13_warden'],
    mapX: 52, mapZ: -272, heroFocus: 'kael',
  },
  {
    stage: 14,
    name: 'Extended Catacombs & Royal Palace',
    district: 'Extended Catacombs',
    objective: 'Ignite the Forgotten Temple Sun-Seal to unseal the Palace',
    requiredInteractables: ['ki_s14_sunseal'],
    mapX: -98, mapZ: -224, heroFocus: 'vaelis',
  },
];

export const KINGDOM_INTERACTABLES: KingdomInteractableDef[] = [
  // Stage 1
  {
    id: 'ki_s1_captain',
    stageIndex: 1,
    kind: 'npc_talk',
    label: 'Captain Halen',
    hint: 'Receive Vareth orders',
    dialogue: 'The Palace is sealed by the First Silence. Begin at the Residential School to the west.',
    x: -6.5, y: 0, z: 24, radius: 3.4, color: 0xffc86b, npcId: 'npc_halen', hero: 'kael',
  },
  // Stage 2
  {
    id: 'ki_s2_ledger',
    stageIndex: 2,
    kind: 'clue',
    label: 'Ward Ledger',
    hint: 'Inspect School desk',
    dialogue: 'The Ward Ledger directs scholars north into the Capital Library.',
    x: -39, y: 0, z: 18, radius: 3.0, color: 0xe6a85c, hero: 'kael',
  },
  // Stage 3
  {
    id: 'ki_s3_index',
    stageIndex: 3,
    kind: 'clue',
    label: 'Star-Seal Index',
    hint: 'Decode arcane shelf',
    dialogue: 'Star-Seal Index decoded. Grand Market merchants hold the eastern ward oil.',
    x: -35, y: 0, z: -18, radius: 3.2, color: 0x7cb8e8, hero: 'vaelis',
  },
  // Stage 4
  {
    id: 'ki_s4_smith',
    stageIndex: 4,
    kind: 'npc_talk',
    label: 'Master Torin',
    hint: 'Blacksmith Forge',
    dialogue: 'My anvil burns cold no longer—ignite the Market Beacon outside the Tavern!',
    x: 43, y: 0, z: 17, radius: 3.4, color: 0xff7b3a, npcId: 'npc_torin', hero: 'kael',
  },
  {
    id: 'ki_s4_beacon',
    stageIndex: 4,
    kind: 'beacon',
    label: 'Market Ward Beacon',
    hint: 'Relight district signal',
    dialogue: 'Market Beacon lit! The Royal Hospital sanctuary gate opens west.',
    x: 52, y: 0, z: -4, radius: 3.2, color: 0xffaa42, hero: 'kael',
  },
  // Stage 5
  {
    id: 'ki_s5_shrine',
    stageIndex: 5,
    kind: 'shrine',
    label: 'Azure Cross Shrine',
    hint: 'Purify Royal Hospital ward',
    dialogue: 'Healing light fills the ward. Proceed north to the Royal Cathedral.',
    x: -88, y: 0, z: -13, radius: 3.6, color: 0x4db8ff, hero: 'erynd',
  },
  // Stage 6
  {
    id: 'ki_s6_reliquary',
    stageIndex: 6,
    kind: 'shrine',
    label: 'Cathedral Reliquary',
    hint: 'Ring nave chime',
    dialogue: 'The Cathedral choir echoes clear—the Noble District gate rises north.',
    x: -79, y: 0, z: -84, radius: 3.6, color: 0xf0c975, hero: 'erynd',
  },
  // Stage 7
  {
    id: 'ki_s7_pass',
    stageIndex: 7,
    kind: 'lever',
    label: 'Countryside Pass Seal',
    hint: 'Administrative Archive',
    dialogue: 'Countryside Pass granted. The western gate opens onto Sunset Plains.',
    x: -54, y: 0, z: -128, radius: 3.4, color: 0x99b8d4, hero: 'vaelis',
  },
  // Stage 8
  {
    id: 'ki_s8_merchant',
    stageIndex: 8,
    kind: 'npc_talk',
    label: 'Caravan Merchant',
    hint: 'Rescue trader',
    dialogue: 'Thank the Light! Alderbrook Village lies just ahead along the dusk road.',
    x: -146, y: 0, z: 18, radius: 3.4, color: 0xffb35c, npcId: 'npc_trader', hero: 'kael',
  },
  // Stage 9
  {
    id: 'ki_s9_elder',
    stageIndex: 9,
    kind: 'npc_talk',
    label: 'Elder Mara',
    hint: "Elder's Cottage",
    dialogue: 'Light the Village Hearth in the square to restore hope to Alderbrook.',
    x: -205, y: 0, z: 11, radius: 3.4, color: 0xffb35c, npcId: 'npc_mara', hero: 'erynd',
  },
  {
    id: 'ki_s9_hearth',
    stageIndex: 9,
    kind: 'beacon',
    label: 'Alderbrook Hearth',
    hint: 'Restore village flame',
    dialogue: 'Warmth returns to Alderbrook! The northern road to Briarhold Hamlet is open.',
    x: -188, y: 0, z: 10, radius: 3.4, color: 0xff9a38, hero: 'erynd',
  },
  // Stage 10
  {
    id: 'ki_s10_innkeeper',
    stageIndex: 10,
    kind: 'npc_talk',
    label: 'Innkeeper Rowan',
    hint: "Traveller's Rest Inn",
    dialogue: 'The Great Bridge gate is unbarred. Reach the Abandoned Observatory across the gorge!',
    x: -195, y: 0, z: -76, radius: 3.6, color: 0xf4c06c, npcId: 'npc_rowan', hero: 'kael',
  },
  // Stage 11: Rotating 3-ring Astrolabe puzzle inside Abandoned Observatory!
  {
    id: 'ki_s11_ring0',
    stageIndex: 11,
    kind: 'astrolabe_ring',
    label: 'Outer Astrolabe Ring',
    hint: 'Align Brass Meridian',
    dialogue: 'Outer brass ring locked onto the North Star.',
    x: -202, y: 0, z: -168, radius: 3.2, color: 0xd4a85c, ringIndex: 0, hero: 'vaelis',
  },
  {
    id: 'ki_s11_ring1',
    stageIndex: 11,
    kind: 'astrolabe_ring',
    label: 'Inner Astrolabe Ring',
    hint: 'Align Silver Horizon',
    dialogue: 'Inner silver ring aligned with the Eclipse.',
    x: -182, y: 0, z: -168, radius: 3.2, color: 0x99b8ff, ringIndex: 1, hero: 'vaelis',
  },
  {
    id: 'ki_s11_ring2',
    stageIndex: 11,
    kind: 'astrolabe_ring',
    label: 'Core Star Dial',
    hint: 'Activate Star Vault',
    dialogue: 'Astrolabe aligned! The Old Barracks gate opens across the capital east wing.',
    x: -192, y: 0, z: -178, radius: 3.4, color: 0x7cb8ff, ringIndex: 2, hero: 'vaelis',
  },
  // Stage 12
  {
    id: 'ki_s12_key',
    stageIndex: 12,
    kind: 'lever',
    label: 'Fortress Strategy Key',
    hint: "Commander's War Room",
    dialogue: 'Fortress Key claimed! The northern gate into the Ruined District unseals.',
    x: 125, y: 0, z: -142, radius: 3.6, color: 0xd94b43, hero: 'kael',
  },
  // Stage 13
  {
    id: 'ki_s13_release',
    stageIndex: 13,
    kind: 'prison_release',
    label: 'Prison Release Lever',
    hint: 'Cellblock Corridor',
    dialogue: 'Captives freed! The subterranean escape tunnel opens into the Ancient Catacombs.',
    x: 52, y: -3.8, z: -278, radius: 3.6, color: 0x67d2eb, hero: 'kael',
  },
  // Stage 14
  {
    id: 'ki_s14_sunseal',
    stageIndex: 14,
    kind: 'shrine',
    label: 'Forgotten Temple Sun-Seal',
    hint: 'Unseal Royal Palace',
    dialogue: 'Vareth Sun-Seal ignited! The Royal Palace Chasm Bridge is now open!',
    x: -98, y: -3.8, z: -224, radius: 3.8, color: 0xffd268, hero: 'vaelis',
  },
  // Optional lore shrine
  {
    id: 'ki_opt_ruins',
    stageIndex: 0,
    optional: true,
    kind: 'clue',
    label: 'Hidden Ruins Stele',
    hint: 'Optional Lore Discovery',
    dialogue: 'Before the First Silence, Vareth watched over four realms from the Star Vault.',
    x: -138, y: 0, z: 57, radius: 3.2, color: 0x9cd8c2,
  },
];

export const KINGDOM_NPCS: KingdomNpcDef[] = [
  { id: 'npc_halen', name: 'Captain Halen', role: 'captain', x: -6.5, y: 0, z: 24, yaw: 0.4, cloakColor: 0x99262c, restoredStage: 1, district: 'City Entrance' },
  { id: 'npc_guard_e', name: 'Gate Sentinel', role: 'guard', x: 7.2, y: 0, z: 18, yaw: -0.2, cloakColor: 0x454e5e, restoredStage: 1, district: 'City Entrance' },
  { id: 'npc_scholar', name: 'Archivist Lyle', role: 'scholar', x: -32, y: 0, z: -25, yaw: 0.8, cloakColor: 0x2f537a, restoredStage: 3, district: 'Capital Library' },
  { id: 'npc_torin', name: 'Master Torin', role: 'blacksmith', x: 43, y: 0, z: 16, yaw: 0, cloakColor: 0x6e3a28, restoredStage: 4, district: 'Grand Market' },
  { id: 'npc_armour', name: 'Armourer Brec', role: 'merchant', x: 65, y: 0, z: 17, yaw: 0, cloakColor: 0x465261, restoredStage: 4, district: 'Merchant Quarter' },
  { id: 'npc_tavern', name: 'Hostess Vera', role: 'innkeeper', x: 46, y: 0, z: -26, yaw: 1.5, cloakColor: 0x8f582f, restoredStage: 4, district: 'Merchant Quarter' },
  { id: 'npc_healer_h', name: 'Sister Elaine', role: 'healer', x: -78, y: 0, z: -18, yaw: 1.2, cloakColor: 0xd9e4f2, restoredStage: 5, district: 'Royal Hospital' },
  { id: 'npc_prelate', name: 'Prelate Orin', role: 'prelate', x: -79, y: 0, z: -78, yaw: 0, cloakColor: 0xd4c298, restoredStage: 6, district: 'Royal Cathedral' },
  { id: 'npc_noble', name: 'Lady Selene', role: 'noble', x: -84, y: 0, z: -130, yaw: 1.5, cloakColor: 0x6a314e, restoredStage: 7, district: 'Noble District' },
  { id: 'npc_trader', name: 'Caravan Trader', role: 'merchant', x: -146, y: 0, z: 18, yaw: 0.6, cloakColor: 0xa67438, restoredStage: 8, district: 'Sunset Plains' },
  { id: 'npc_mara', name: 'Elder Mara', role: 'elder', x: -206, y: 0, z: 11, yaw: 1.4, cloakColor: 0x5c7056, restoredStage: 9, district: 'Alderbrook Village' },
  { id: 'npc_villager_a', name: 'Alderbrook Villager', role: 'villager', x: -184, y: 0, z: 14, yaw: -0.9, cloakColor: 0x6f5a44, restoredStage: 9, district: 'Alderbrook Village' },
  { id: 'npc_rowan', name: 'Innkeeper Rowan', role: 'innkeeper', x: -195, y: 0, z: -77, yaw: 0, cloakColor: 0x7c5434, restoredStage: 10, district: 'Briarhold Hamlet' },
  { id: 'npc_prisoner1', name: 'Captive Guard', role: 'prisoner', x: 40, y: -3.8, z: -272, yaw: 1.5, cloakColor: 0x4f5561, restoredStage: 13, district: 'The Prison Depths' },
  { id: 'npc_prisoner2', name: 'Captive Citizen', role: 'prisoner', x: 62, y: -3.8, z: -282, yaw: -1.5, cloakColor: 0x695a4c, restoredStage: 13, district: 'The Prison Depths' },
];

export const KINGDOM_ENEMIES: KingdomEnemyDef[] = [
  { id: 'en_s1_sentinel', name: 'Corrupted Gate Sentinel', kind: 'sentinel', x: 4.5, y: 0, z: 36, patrolAxis: 'x', patrolSpan: 5.5, speed: 1.35, stageIndex: 1 },
  { id: 'en_s8_bandit1', name: 'Plains Outlaw', kind: 'bandit', x: -132, y: 0, z: 8, patrolAxis: 'z', patrolSpan: 6.0, speed: 1.7, stageIndex: 8 },
  { id: 'en_s8_bandit2', name: 'Outpost Lookout', kind: 'bandit', x: -148, y: 0, z: 2, patrolAxis: 'x', patrolSpan: 5.0, speed: 1.55, stageIndex: 8 },
  { id: 'en_s9_raider', name: 'Village Raider Scout', kind: 'raider', x: -182, y: 0, z: 4, patrolAxis: 'x', patrolSpan: 6.5, speed: 1.85, stageIndex: 9 },
  { id: 'en_s10_raider', name: 'Briarhold Marauder', kind: 'raider', x: -196, y: 0, z: -48, patrolAxis: 'z', patrolSpan: 6.0, speed: 1.8, stageIndex: 10 },
  { id: 'en_s12_captain', name: 'Hollow Garrison Captain', kind: 'soldier', x: 124, y: 0, z: -112, patrolAxis: 'x', patrolSpan: 7.5, speed: 1.9, stageIndex: 12 },
  { id: 'en_s13_warden', name: 'Prison Shadow Warden', kind: 'warden', x: 52, y: -3.8, z: -268, patrolAxis: 'x', patrolSpan: 7.0, speed: 1.65, stageIndex: 13 },
  { id: 'en_s14_crypt', name: 'Catacomb Stalker', kind: 'crypt_stalker', x: -102, y: -3.8, z: -224, patrolAxis: 'z', patrolSpan: 6.0, speed: 1.5, stageIndex: 14 },
];

export const KINGDOM_SHARDS: ShardPlacement[] = [
  { id: 'kshard_entrance', x: 14, y: 1.1, z: 44, zone: 'City Entrance', label: 'South Bastion Crest' },
  { id: 'kshard_school', x: -46, y: 1.1, z: 22, zone: 'Residential District', label: "Scholar's Keepsake" },
  { id: 'kshard_library', x: -27, y: 1.1, z: -28, zone: 'Capital Library', label: 'Archivist Shard' },
  { id: 'kshard_tavern', x: 50, y: 1.1, z: -34, zone: 'Merchant Quarter', label: 'Smuggler Relic' },
  { id: 'kshard_hospital', x: -94, y: 1.1, z: -2, zone: 'Royal Hospital', label: 'Mercy Sigil' },
  { id: 'kshard_cathedral', x: -94, y: 1.1, z: -64, zone: 'Royal Cathedral', label: 'Choir Radiance' },
  { id: 'kshard_noble', x: -86, y: 1.1, z: -140, zone: 'Noble District', label: 'Sovereign Brooch' },
  { id: 'kshard_hidden_ruins', x: -138, y: 1.1, z: 60, zone: 'Hidden Ruins', label: 'Ancient Waystone' },
  { id: 'kshard_alderbrook', x: -180, y: 1.1, z: 36, zone: 'Alderbrook Village', label: 'Granary Charm' },
  { id: 'kshard_briarhold', x: -220, y: 1.1, z: -54, zone: 'Briarhold Hamlet', label: 'Emberstone' },
  { id: 'kshard_observatory', x: -159, y: 1.1, z: -168, zone: 'Abandoned Observatory', label: 'Astral Fragment' },
  { id: 'kshard_aquifer', x: -51, y: -2.7, z: -242, zone: 'Extended Catacombs', label: 'Aquifer Pearl' },
];

export const KINGDOM_MAP_NODES: KingdomMapNode[] = [
  { id: 'mn_entrance', label: 'City Entrance', x: 0, z: 34, stage: 1, kind: 'capital' },
  { id: 'mn_res', label: 'Residential', x: -42, z: 22, stage: 2, kind: 'district' },
  { id: 'mn_lib', label: 'Capital Library', x: -35, z: -22, stage: 3, kind: 'district' },
  { id: 'mn_mkt', label: 'Grand Market', x: 52, z: -8, stage: 4, kind: 'district' },
  { id: 'mn_hosp', label: 'Royal Hospital', x: -80, z: -13, stage: 5, kind: 'landmark' },
  { id: 'mn_cath', label: 'Royal Cathedral', x: -79, z: -68, stage: 6, kind: 'landmark' },
  { id: 'mn_noble', label: 'Noble District', x: -72, z: -128, stage: 7, kind: 'district' },
  { id: 'mn_plains', label: 'Sunset Plains', x: -138, z: 14, stage: 8, kind: 'landmark' },
  { id: 'mn_ruins', label: 'Hidden Ruins', x: -138, z: 58, optional: true, kind: 'optional' },
  { id: 'mn_alder', label: 'Alderbrook', x: -196, z: 18, stage: 9, kind: 'village' },
  { id: 'mn_briar', label: 'Briarhold', x: -200, z: -62, stage: 10, kind: 'village' },
  { id: 'mn_bridge', label: 'Great Bridge', x: -189, z: -120, stage: 11, kind: 'landmark' },
  { id: 'mn_obs', label: 'Observatory', x: -192, z: -168, stage: 11, kind: 'landmark' },
  { id: 'mn_barracks', label: 'Old Barracks', x: 124, z: -48, stage: 12, kind: 'district' },
  { id: 'mn_fort', label: 'Military Fortress', x: 124, z: -134, stage: 12, kind: 'landmark' },
  { id: 'mn_ruined', label: 'Ruined District', x: 58, z: -198, stage: 13, kind: 'district' },
  { id: 'mn_prison', label: 'Prison Depths', x: 52, z: -272, stage: 13, kind: 'dungeon' },
  { id: 'mn_catacombs', label: 'Ext. Catacombs', x: -98, z: -224, stage: 14, kind: 'dungeon' },
  { id: 'mn_palace', label: 'Royal Palace', x: 0, z: -274, kind: 'palace' },
];

export const KINGDOM_CHUNKS: KingdomChunkDef[] = [
  { id: 'chunk_south_hub', centerX: -20, centerZ: 28, radius: 68 },
  { id: 'chunk_market_east', centerX: 58, centerZ: -20, radius: 72 },
  { id: 'chunk_west_sanctuary', centerX: -80, centerZ: -68, radius: 88 },
  { id: 'chunk_countryside', centerX: -178, centerZ: -12, radius: 95 },
  { id: 'chunk_observatory', centerX: -192, centerZ: -158, radius: 78 },
  { id: 'chunk_fortress_east', centerX: 120, centerZ: -108, radius: 84 },
  { id: 'chunk_ruined_prison', centerX: 56, centerZ: -242, radius: 84 },
  { id: 'chunk_under_river', centerX: -98, centerZ: -214, radius: 96 },
];

export function getKingdomZoneLabel(x: number, y: number, z: number): KingdomZoneName | null {
  if (y < -1.2) {
    if (x >= 20 && z <= -234) return 'The Prison Depths';
    if (x <= -14 && z <= -160) return 'Extended Catacombs';
    return null;
  }
  if (x <= -146 && z <= -140) return 'Abandoned Observatory';
  if (x <= -176 && z <= -92 && z > -140) return 'The Great Bridge';
  if (x <= -170 && z <= -26 && z > -94) return 'Briarhold Hamlet';
  if (x <= -168 && z > -26 && z <= 54) return 'Alderbrook Village';
  if (x <= -104 && z >= 50) return 'Hidden Ruins';
  if (x <= -104 && z > -30 && z < 50) return 'Sunset Plains';
  if (x <= -38 && z <= -100 && z >= -156) return 'Noble District';
  if (x <= -50 && z <= -38 && z > -100) return 'Royal Cathedral';
  if (x <= -54 && z > -38 && z <= 30) return 'Royal Hospital';
  if (x <= -16 && z <= 4 && z >= -44) return 'Capital Library';
  if (x <= -22 && z > 4 && z <= 56) return 'Residential District';
  if (x >= 28 && z <= -160 && z >= -232) return 'The Ruined District';
  if (x >= 88 && z <= -92 && z >= -168) return 'Military Fortress';
  if (x >= 90 && z > -94 && z <= 34) return 'Old Barracks';
  if (x >= 22 && z <= -6 && z >= -82) return 'Merchant Quarter';
  if (x >= 22 && z > -8 && z <= 56) return 'Grand Market';
  if (z >= 10.4 && z <= 56 && x >= -22 && x <= 22) return 'City Entrance';
  return null;
}
