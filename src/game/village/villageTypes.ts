/**
 * Aurelion Abandoned Village — Pure Data Types & Canonical Sublocation Registry
 *
 * Zero Three.js / DOM imports so world definitions, traversal validation,
 * progression gates, and guard navigation can be unit-tested with node:test.
 *
 * Exact sublocation naming matches Aurelion_World_Progression_and_District_Map.pdf:
 *   "Village – <Sublocation Name>"
 */

export const VILLAGE_SUBLOCATIONS = [
  'Village – Moonlit Approach',
  'Village – North Street',
  'Village – Old Market Square',
  "Village – Navi's Residence",
  'Village – Broken Watchtower',
  'Village – Survivor Shelter',
  'Village – Chapel Ruins',
  'Village – Underground Catacombs',
  'Village – Three-Seal Crypt',
  'Village – Eastern Exit',
] as const;

export type VillageSublocationName = (typeof VILLAGE_SUBLOCATIONS)[number];

export type VillageBuildingKind =
  | 'house'
  | 'large_house'
  | 'market_shop'
  | 'workshop'
  | 'blacksmith'
  | 'storehouse'
  | 'watchtower'
  | 'ruined_tower'
  | 'chapel'
  | 'barracks'
  | 'ruined_building'
  | 'bridge_house'
  | 'balcony_house'
  | 'gatehouse'
  | 'defensive_wall'
  | 'shrine'
  | 'shelter_room'
  | 'catacomb_entrance'
  | 'crypt_vault';

export type VillageRoofStyle =
  | 'gable_slate'
  | 'gable_steep'
  | 'hipped_tile'
  | 'collapsed'
  | 'flat_crenellated'
  | 'domed_bell'
  | 'awning_cloth'
  | 'vaulted_subterranean'
  | 'none';

export type VillageDamageState = 'intact' | 'weathered' | 'partial' | 'ruined';

export interface VillageBuildingDef {
  id: string;
  name: string;
  kind: VillageBuildingKind;
  sublocation: VillageSublocationName;
  /** Center X in world coordinates (meters) */
  x: number;
  /** Ground/floor base Y (meters) */
  y: number;
  /** Center Z in world coordinates (meters) */
  z: number;
  width: number;
  depth: number;
  height: number;
  rotY: number;
  roofStyle: VillageRoofStyle;
  damage: VillageDamageState;
  storeys: number;
  material: 'stone' | 'timber' | 'plaster' | 'mixed';
  /** Has climbable exterior balcony */
  hasBalcony?: boolean;
  /** Has enterable interior room / upper floor */
  hasInterior?: boolean;
  /** Has open window portals for parkour pass-through */
  hasWindows?: boolean;
  /** Has walkable rooftop deck for parkour traversal */
  walkableRoof?: boolean;
  /** Omit automatic solid box collider (e.g. hollow interiors, arches, subterranean halls) */
  skipAutoCollider?: boolean;
  /** Short environmental storytelling role */
  purpose: string;
}

export interface VillagePlatform {
  id: string;
  label: string;
  sublocation: VillageSublocationName;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  height: number;
  rampAxis?: 'x' | 'z';
  rampStart?: number;
  rampEnd?: number;
  startHeight?: number;
  endHeight?: number;
  /** True for elevated roofs, viaducts, balconies, bridge decks, or underground floors */
  isElevatedDeck?: boolean;
  /** True for underground catacombs / crypt floors (allows standing beneath village surface!) */
  isSubterranean?: boolean;
  /** Optional ceiling height for subterranean chambers / interiors */
  ceilingY?: number;
  surface: 'stone' | 'wood' | 'rock' | 'slate' | 'dirt';
}

export interface VillageWaypoint {
  id: string;
  name: string;
  x: number;
  y: number;
  z: number;
  yaw: number;
  zone: VillageSublocationName;
  description: string;
  /** Optional camera look override for overview shots */
  isUnderground?: boolean;
}

export interface VillageParkourRouteDef {
  id: string;
  name: string;
  sublocation: VillageSublocationName;
  difficulty: 'intro' | 'moderate' | 'challenging' | 'advanced';
  startX: number;
  startY: number;
  startZ: number;
  endX: number;
  endY: number;
  endZ: number;
  mechanics: string[];
  anchorIds: string[];
  restSpots: Array<{ x: number; y: number; z: number; label: string }>;
  checkpointId?: string;
  description: string;
}

export interface VillageSublocationMeta {
  name: VillageSublocationName;
  shortLabel: string;
  order: number;
  centerX: number;
  centerY: number;
  centerZ: number;
  isHidden?: boolean;
  isUnderground?: boolean;
  progressionRequirement: string;
}

export interface VillageGateDef {
  id: string;
  label: string;
  sublocation: VillageSublocationName;
  /** Blocks ordinary ground-level street bypass */
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
  bypassMethod: string;
}
