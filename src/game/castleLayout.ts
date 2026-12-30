import type {
  BoxCollider,
  BrazierPlacement,
  PillarPlacement,
  ShardPlacement,
  TerraceZone,
} from './types';

export type PuzzleRune = 'flame' | 'moon' | 'sun';
export type HeroId = 'kael' | 'erynd' | 'vaelis';

export interface CastleDoorDef {
  id: string;
  label: string;
  collider: BoxCollider;
  /** Visual movement direction when opened */
  openMode: 'rise' | 'slide_x' | 'slide_z' | 'lower_bridge';
  openOffset: number;
  requiredLocks: string[];
}

export interface CastleInteractableDef {
  id: string;
  kind: 'lever' | 'winch' | 'rune_pedestal' | 'hero_pad' | 'clue';
  label: string;
  hint: string;
  x: number;
  y: number;
  z: number;
  radius: number;
  /** For rune pedestals */
  rune?: PuzzleRune;
  /** For 3-player coordination hero pads */
  hero?: HeroId;
  color: number;
}

export interface PushBlockDef {
  id: string;
  label: string;
  initialX: number;
  initialZ: number;
  y: number;
  halfSize: number;
  height: number;
  targetX: number;
  targetZ: number;
  targetRadius: number;
  /** Bounds constraining how far block can slide */
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export const CASTLE_TERRACE_ZONES: TerraceZone[] = [
  // =========================================================
  // CHASM BRIDGE (z = -188.8 .. -214.0, rising -2.6 -> 0.0)
  // =========================================================
  {
    id: 'chasm_bridge_ramp',
    minX: -3.1,
    maxX: 3.1,
    minZ: -214.0,
    maxZ: -188.8,
    height: 0.0,
    rampAxis: 'z',
    rampStart: -188.8,
    rampEnd: -214.0,
    startHeight: -2.6,
    endHeight: 0.0,
    isBridge: true,
  },

  // =========================================================
  // 1. GRAND ENTRANCE HALL & GATEHOUSE (z = -214.0 .. -252.0)
  // =========================================================
  { id: 'vk_gatehouse', minX: -3.4, maxX: 3.4, minZ: -220.4, maxZ: -214.0, height: 0.0 },
  { id: 'vk_courtyard', minX: -7.8, maxX: 7.8, minZ: -233.6, maxZ: -220.0, height: 0.0 },
  {
    id: 'vk_hall_steps',
    minX: -3.2,
    maxX: 3.2,
    minZ: -235.6,
    maxZ: -233.4,
    height: 0.4,
    rampAxis: 'z',
    rampStart: -233.4,
    rampEnd: -235.6,
    startHeight: 0.0,
    endHeight: 0.4,
  },
  { id: 'vk_grand_hall', minX: -6.2, maxX: 6.2, minZ: -252.0, maxZ: -235.6, height: 0.4 },

  // =========================================================
  // 2. ROYAL CORRIDORS (West Wing: x = -17.2 .. -6.0, z = -250.5 .. -235.2)
  // =========================================================
  { id: 'rc_west_hall', minX: -17.2, maxX: -6.0, minZ: -249.6, maxZ: -235.2, height: 0.4 },
  // Optional Secret Armory Vault behind push-block pressure plate
  { id: 'rc_secret_vault', minX: -22.2, maxX: -17.0, minZ: -244.8, maxZ: -238.2, height: 0.4 },

  // =========================================================
  // 4. ROYAL LIBRARY (East Wing: x = 6.0 .. 19.6, z = -250.5 .. -235.2)
  // =========================================================
  { id: 'rl_east_floor', minX: 6.0, maxX: 19.6, minZ: -249.6, maxZ: -235.2, height: 0.4 },
  // Raised library reading stair climbing up toward Upper Castle Floors east gallery!
  {
    id: 'rl_upper_stairs',
    minX: 13.6,
    maxX: 17.6,
    minZ: -257.6,
    maxZ: -249.4,
    height: 4.0,
    rampAxis: 'z',
    rampStart: -249.4,
    rampEnd: -257.6,
    startHeight: 0.4,
    endHeight: 4.0,
    isBridge: true,
  },

  // =========================================================
  // 3. GREAT HALL (z = -252.0 .. -282.4, x = -9.6 .. 9.6, y = 0.4)
  // Split by interior chasm at z = -269.6 .. -277.6 (spanned by movable drawbridge!)
  // =========================================================
  { id: 'gh_south_floor', minX: -9.6, maxX: 9.6, minZ: -269.8, maxZ: -251.8, height: 0.4 },
  // Chasm far landing leading directly to the Sealed Throne Gate
  { id: 'gh_north_landing', minX: -6.8, maxX: 6.8, minZ: -282.6, maxZ: -277.4, height: 0.4 },
  // Flanking staircases rising Great Hall -> Upper Castle Floors (y = 0.4 -> 4.0)
  {
    id: 'gh_stair_west',
    minX: -9.4,
    maxX: -6.2,
    minZ: -264.0,
    maxZ: -255.2,
    height: 4.0,
    rampAxis: 'z',
    rampStart: -255.2,
    rampEnd: -264.0,
    startHeight: 0.4,
    endHeight: 4.0,
    isBridge: true,
  },
  {
    id: 'gh_stair_east',
    minX: 6.2,
    maxX: 9.4,
    minZ: -264.0,
    maxZ: -255.2,
    height: 4.0,
    rampAxis: 'z',
    rampStart: -255.2,
    rampEnd: -264.0,
    startHeight: 0.4,
    endHeight: 4.0,
    isBridge: true,
  },

  // =========================================================
  // 5. UPPER CASTLE FLOORS (y = 4.0, looping balconies, ramparts & front lookout)
  // =========================================================
  { id: 'uf_gh_west_balc', minX: -9.6, maxX: -6.0, minZ: -272.4, maxZ: -251.6, height: 4.0, isBridge: true },
  { id: 'uf_gh_east_balc', minX: 6.0, maxX: 17.8, minZ: -268.4, maxZ: -257.4, height: 4.0, isBridge: true },
  { id: 'uf_east_jump_pad', minX: 6.2, maxX: 9.6, minZ: -254.0, maxZ: -249.6, height: 4.0, isBridge: true },
  // Narrow high parapet bridges leading south over Grand Entrance Hall out to Front Balcony!
  { id: 'uf_gallery_w', minX: -6.4, maxX: -4.2, minZ: -254.0, maxZ: -233.4, height: 4.0, isBridge: true },
  { id: 'uf_gallery_e', minX: 4.2, maxX: 6.4, minZ: -257.6, maxZ: -233.4, height: 4.0, isBridge: true },
  { id: 'uf_parapet_w', minX: -7.8, maxX: -4.6, minZ: -233.6, maxZ: -220.0, height: 4.0, isBridge: true },
  { id: 'uf_parapet_e', minX: 4.6, maxX: 7.8, minZ: -233.6, maxZ: -220.0, height: 4.0, isBridge: true },
  { id: 'uf_front_balcony', minX: -7.8, maxX: 7.8, minZ: -223.4, maxZ: -219.8, height: 4.0, isBridge: true },

  // =========================================================
  // 6. ROYAL CHAMBERS (West Upper Wing: x = -19.6 .. -9.4, z = -275.4 .. -261.8, y = 4.0)
  // =========================================================
  { id: 'rch_suite', minX: -19.6, maxX: -9.4, minZ: -275.4, maxZ: -261.8, height: 4.0, isBridge: true },
  // Secret descent stairwell hidden behind rotating bookcase -> Underground Prison!
  {
    id: 'rch_secret_stairs',
    minX: -19.2,
    maxX: -15.4,
    minZ: -288.2,
    maxZ: -275.0,
    height: 4.0,
    rampAxis: 'z',
    rampStart: -275.0,
    rampEnd: -288.2,
    startHeight: 4.0,
    endHeight: -3.8,
    isBridge: true,
  },

  // =========================================================
  // 7. UNDERGROUND PRISON (y = -3.8, West Subterranean Cellblock)
  // =========================================================
  { id: 'pr_main_block', minX: -19.6, maxX: -6.8, minZ: -302.4, maxZ: -287.8, height: -3.8 },
  // Optional difficult Warden Vault Cell
  { id: 'pr_warden_cell', minX: -24.4, maxX: -19.4, minZ: -299.6, maxZ: -292.6, height: -3.8 },

  // =========================================================
  // 8. ANCIENT CATACOMBS (y = -3.8, 3-Hero Coordination Sanctum beneath Throne Room!)
  // =========================================================
  { id: 'ac_main_crypt', minX: -8.6, maxX: 8.6, minZ: -309.6, maxZ: -286.6, height: -3.8 },
  // Sanctum ascension stairs rising Ancient Catacombs -> Throne Room Forecourt (y = -3.8 -> 4.0)
  {
    id: 'ac_throne_stairs',
    minX: -3.4,
    maxX: 3.4,
    minZ: -319.6,
    maxZ: -309.2,
    height: 4.0,
    rampAxis: 'z',
    rampStart: -309.2,
    rampEnd: -319.6,
    startHeight: -3.8,
    endHeight: 4.0,
  },
  // Direct royal processional ramp unlocked when the Throne Seal Gate opens from Great Hall!
  {
    id: 'gh_royal_ascent',
    minX: -3.2,
    maxX: 3.2,
    minZ: -288.0,
    maxZ: -282.0,
    height: 4.0,
    rampAxis: 'z',
    rampStart: -282.0,
    rampEnd: -288.0,
    startHeight: 0.4,
    endHeight: 4.0,
    isBridge: true,
  },

  // =========================================================
  // 9. THRONE ROOM (y = 4.0, z = -319.4 .. -340.0, Sovereign Finale!)
  // =========================================================
  { id: 'tr_forecourt', minX: -6.4, maxX: 6.4, minZ: -324.0, maxZ: -319.2, height: 4.0, isBridge: true },
  { id: 'tr_sanctum', minX: -9.6, maxX: 9.6, minZ: -340.0, maxZ: -323.8, height: 4.0, isBridge: true },
  { id: 'tr_dais', minX: -3.6, maxX: 3.6, minZ: -339.2, maxZ: -334.0, height: 4.32, isBridge: true },
];

/** Dynamic bridge deck added ONLY when the Great Hall winch lowers the drawbridge */
export const GREAT_HALL_DRAWBRIDGE_TERRACE: TerraceZone = {
  id: 'gh_drawbridge_deck',
  minX: -2.8,
  maxX: 2.8,
  minZ: -277.6,
  maxZ: -269.6,
  height: 0.4,
  isBridge: true,
};

/** Optional high walkway connecting Royal Processional ramp directly into Throne Room Forecourt */
export const ROYAL_OVERPASS_TERRACE: TerraceZone = {
  id: 'gh_royal_overpass',
  minX: -3.0,
  maxX: 3.0,
  minZ: -319.6,
  maxZ: -287.6,
  height: 4.0,
  isBridge: true,
};

export const CASTLE_DOOR_DEFS: CastleDoorDef[] = [
  {
    id: 'gate_great_hall',
    label: 'Great Hall Portcullis',
    collider: {
      id: 'gate_great_hall',
      minX: -3.2,
      maxX: 3.2,
      minZ: -252.6,
      maxZ: -251.4,
      minY: 0.4,
      maxY: 5.2,
      blocksCamera: false,
    },
    openMode: 'rise',
    openOffset: 4.8,
    requiredLocks: ['lever_corridor', 'library_sequence_solved'],
  },
  {
    id: 'gate_corridor_vault',
    label: 'Secret Vault Grate',
    collider: {
      id: 'gate_corridor_vault',
      minX: -17.6,
      maxX: -16.8,
      minZ: -243.4,
      maxZ: -239.6,
      minY: 0.4,
      maxY: 4.2,
      blocksCamera: false,
    },
    openMode: 'rise',
    openOffset: 4.0,
    requiredLocks: ['plate_corridor'],
  },
  {
    id: 'secret_chamber_door',
    label: 'Secret Bookcase Passage',
    collider: {
      id: 'secret_chamber_door',
      minX: -19.2,
      maxX: -15.4,
      minZ: -275.8,
      maxZ: -274.8,
      minY: 4.0,
      maxY: 7.8,
      blocksCamera: false,
    },
    openMode: 'slide_x',
    openOffset: 3.6,
    requiredLocks: ['lever_chamber'],
  },
  {
    id: 'gate_prison_east',
    label: 'Iron Prison Gate',
    collider: {
      id: 'gate_prison_east',
      minX: -7.8,
      maxX: -6.8,
      minZ: -297.2,
      maxZ: -292.6,
      minY: -3.8,
      maxY: 0.6,
      blocksCamera: false,
    },
    openMode: 'rise',
    openOffset: 4.2,
    requiredLocks: ['lever_prison'],
  },
  {
    id: 'gate_warden_vault',
    label: 'Warden Vault Cell',
    collider: {
      id: 'gate_warden_vault',
      minX: -20.0,
      maxX: -19.2,
      minZ: -297.8,
      maxZ: -294.2,
      minY: -3.8,
      maxY: 0.6,
      blocksCamera: false,
    },
    openMode: 'rise',
    openOffset: 4.2,
    requiredLocks: ['plate_prison'],
  },
  {
    id: 'gate_catacomb_exit',
    label: 'Sanctum Crypt Barrier',
    collider: {
      id: 'gate_catacomb_exit',
      minX: -3.5,
      maxX: 3.5,
      minZ: -309.6,
      maxZ: -308.6,
      minY: -3.8,
      maxY: 1.0,
      blocksCamera: false,
    },
    openMode: 'rise',
    openOffset: 4.6,
    requiredLocks: ['coop_seal_solved'],
  },
  {
    id: 'gate_throne_seal',
    label: 'Sealed Throne Gate',
    collider: {
      id: 'gate_throne_seal',
      minX: -3.2,
      maxX: 3.2,
      minZ: -282.6,
      maxZ: -281.6,
      minY: 0.4,
      maxY: 5.4,
      blocksCamera: false,
    },
    openMode: 'rise',
    openOffset: 5.0,
    requiredLocks: ['coop_seal_solved'],
  },
];

export const CASTLE_PUSH_BLOCKS: PushBlockDef[] = [
  {
    id: 'block_corridor',
    label: 'Stone Counterweight Block',
    initialX: -11.8,
    initialZ: -241.5,
    y: 0.4,
    halfSize: 0.68,
    height: 1.25,
    targetX: -14.8,
    targetZ: -246.2,
    targetRadius: 1.25,
    minX: -16.2,
    maxX: -8.2,
    minZ: -248.4,
    maxZ: -237.2,
  },
  {
    id: 'block_prison',
    label: 'Iron Cell Ballast Block',
    initialX: -14.2,
    initialZ: -292.4,
    y: -3.8,
    halfSize: 0.68,
    height: 1.25,
    targetX: -17.4,
    targetZ: -299.2,
    targetRadius: 1.25,
    minX: -18.8,
    maxX: -9.8,
    minZ: -301.2,
    maxZ: -290.0,
  },
];

export const CASTLE_INTERACTABLES: CastleInteractableDef[] = [
  // Clue Tablets (readable visual lore sequence: I FLAME -> II MOON -> III SUN)
  {
    id: 'clue_courtyard',
    kind: 'clue',
    label: 'Rune Tablet I',
    hint: 'I · FLAME (Crimson)',
    x: -4.2,
    y: 0.0,
    z: -222.8,
    radius: 2.3,
    color: 0xff6e3d,
  },
  {
    id: 'clue_corridor',
    kind: 'clue',
    label: 'Rune Tablet II',
    hint: 'II · MOON (Azure)',
    x: -8.8,
    y: 0.4,
    z: -237.0,
    radius: 2.3,
    color: 0x67b8e8,
  },
  {
    id: 'clue_library',
    kind: 'clue',
    label: 'Rune Tablet III',
    hint: 'III · SUN (Amber)',
    x: 9.2,
    y: 0.4,
    z: -248.0,
    radius: 2.3,
    color: 0xffd268,
  },

  // West Royal Corridor Lever (Lock 1 of Great Hall Portcullis)
  {
    id: 'lever_corridor',
    kind: 'lever',
    label: 'West Gate Lever',
    hint: 'Unlocks Great Hall Rune I',
    x: -14.8,
    y: 0.4,
    z: -237.6,
    radius: 2.4,
    color: 0xff8a38,
  },

  // East Royal Library Ordered Rune Sequence Puzzle (Lock 2 of Great Hall Portcullis)
  {
    id: 'pedestal_flame',
    kind: 'rune_pedestal',
    label: 'Flame Seal Pedestal',
    hint: 'Order: I FLAME · II MOON · III SUN',
    x: 13.0,
    y: 0.4,
    z: -237.4,
    radius: 2.15,
    rune: 'flame',
    color: 0xff6e3d,
  },
  {
    id: 'pedestal_moon',
    kind: 'rune_pedestal',
    label: 'Moon Seal Pedestal',
    hint: 'Order: I FLAME · II MOON · III SUN',
    x: 15.8,
    y: 0.4,
    z: -241.5,
    radius: 2.15,
    rune: 'moon',
    color: 0x67b8e8,
  },
  {
    id: 'pedestal_sun',
    kind: 'rune_pedestal',
    label: 'Sun Seal Pedestal',
    hint: 'Order: I FLAME · II MOON · III SUN',
    x: 13.0,
    y: 0.4,
    z: -245.6,
    radius: 2.15,
    rune: 'sun',
    color: 0xffd268,
  },

  // Great Hall Drawbridge Winch Wheel
  {
    id: 'winch_bridge',
    kind: 'winch',
    label: 'Drawbridge Winch',
    hint: 'Lowers Great Hall Bridge',
    x: 6.2,
    y: 0.4,
    z: -267.6,
    radius: 2.6,
    color: 0xffaa52,
  },

  // Royal Chambers Secret Bookcase Sconce Lever
  {
    id: 'lever_chamber',
    kind: 'lever',
    label: 'Secret Sconce Lever',
    hint: 'Slides rotating bookcase',
    x: -13.2,
    y: 4.0,
    z: -273.6,
    radius: 2.4,
    color: 0xd9624c,
  },

  // Underground Prison Warden Gate Lever
  {
    id: 'lever_prison',
    kind: 'lever',
    label: 'Cellblock Gate Lever',
    hint: 'Opens Catacombs Gate',
    x: -9.8,
    y: -3.8,
    z: -299.6,
    radius: 2.5,
    color: 0x67d2eb,
  },

  // Ancient Catacombs — 3-Hero Coordination Seal (Kael · Erynd · Vaelis)
  {
    id: 'pad_kael',
    kind: 'hero_pad',
    label: 'Kael Sigil Pad',
    hint: 'Crimson Oath (Co-op 1/3)',
    x: -3.8,
    y: -3.8,
    z: -296.2,
    radius: 2.15,
    hero: 'kael',
    color: 0xd94b43,
  },
  {
    id: 'pad_erynd',
    kind: 'hero_pad',
    label: 'Erynd Sigil Pad',
    hint: 'Azure Ward (Co-op 2/3)',
    x: 3.8,
    y: -3.8,
    z: -296.2,
    radius: 2.15,
    hero: 'erynd',
    color: 0x4ea8de,
  },
  {
    id: 'pad_vaelis',
    kind: 'hero_pad',
    label: 'Vaelis Sigil Pad',
    hint: 'Amber Light (Co-op 3/3)',
    x: 0.0,
    y: -3.8,
    z: -302.0,
    radius: 2.15,
    hero: 'vaelis',
    color: 0xffc857,
  },
];

export const CASTLE_PILLARS: PillarPlacement[] = [
  // Castle Courtyard & Grand Entrance Hall
  { x: -4.2, y: 0.0, z: -224.8, height: 5.2, radius: 0.46, broken: false },
  { x: 4.2, y: 0.0, z: -224.8, height: 5.2, radius: 0.46, broken: false },
  { x: -4.2, y: 0.0, z: -230.2, height: 5.2, radius: 0.46, broken: false },
  { x: 4.2, y: 0.0, z: -230.2, height: 5.2, radius: 0.46, broken: false },
  { x: -3.6, y: 0.4, z: -238.4, height: 6.2, radius: 0.48, broken: false },
  { x: 3.6, y: 0.4, z: -238.4, height: 6.2, radius: 0.48, broken: false },
  { x: -3.6, y: 0.4, z: -244.4, height: 6.2, radius: 0.48, broken: false },
  { x: 3.6, y: 0.4, z: -244.4, height: 6.2, radius: 0.48, broken: false },
  // Great Hall Colonnade
  { x: -4.8, y: 0.4, z: -256.8, height: 7.4, radius: 0.56, broken: false },
  { x: 4.8, y: 0.4, z: -256.8, height: 7.4, radius: 0.56, broken: false },
  { x: -4.8, y: 0.4, z: -264.8, height: 7.4, radius: 0.56, broken: false },
  { x: 4.8, y: 0.4, z: -264.8, height: 7.4, radius: 0.56, broken: false },
  // Ancient Catacombs Vault Pillars
  { x: -5.4, y: -3.8, z: -292.0, height: 5.2, radius: 0.48, broken: false },
  { x: 5.4, y: -3.8, z: -292.0, height: 5.2, radius: 0.48, broken: false },
  { x: -5.4, y: -3.8, z: -304.8, height: 5.2, radius: 0.48, broken: false },
  { x: 5.4, y: -3.8, z: -304.8, height: 5.2, radius: 0.48, broken: false },
  // Throne Room Sovereign Colonnade
  { x: -6.2, y: 4.0, z: -327.0, height: 8.6, radius: 0.62, broken: false },
  { x: 6.2, y: 4.0, z: -327.0, height: 8.6, radius: 0.62, broken: false },
  { x: -6.2, y: 4.0, z: -333.2, height: 8.6, radius: 0.62, broken: false },
  { x: 6.2, y: 4.0, z: -333.2, height: 8.6, radius: 0.62, broken: false },
];

export const CASTLE_BRAZIERS: BrazierPlacement[] = [
  // Chasm Bridge & Gatehouse
  { x: -2.6, y: -1.3, z: -201.5, scale: 0.92, hasLight: false },
  { x: 2.6, y: -1.3, z: -201.5, scale: 0.92, hasLight: false },
  { x: -2.6, y: 0.0, z: -214.2, scale: 1.05, hasLight: false },
  { x: 2.6, y: 0.0, z: -214.2, scale: 1.05, hasLight: false },
  // Grand Entrance Hall (1 dynamic light active here)
  { x: -2.4, y: 0.4, z: -241.5, scale: 1.0, hasLight: true },
  { x: 2.4, y: 0.4, z: -241.5, scale: 1.0, hasLight: false },
  // Royal Corridors & Library
  { x: -12.4, y: 0.4, z: -237.2, scale: 0.85, color: 0xff8a38, hasLight: false },
  { x: 10.6, y: 0.4, z: -237.2, scale: 0.85, color: 0xffaa52, hasLight: false },
  // Great Hall & Drawbridge
  { x: -3.6, y: 0.4, z: -268.6, scale: 1.05, hasLight: false },
  { x: 3.6, y: 0.4, z: -268.6, scale: 1.05, hasLight: false },
  // Upper Front Balcony & Royal Chambers
  { x: 0.0, y: 4.0, z: -221.6, scale: 0.95, hasLight: false },
  { x: -14.2, y: 4.0, z: -265.2, scale: 0.9, hasLight: false },
  // Underground Prison & Ancient Catacombs (cool spectral teal torches)
  { x: -13.4, y: -3.8, z: -296.0, scale: 0.85, color: 0x67b8d9, hasLight: false },
  { x: -2.4, y: -3.8, z: -290.8, scale: 0.85, color: 0x67b8d9, hasLight: false },
  { x: 2.4, y: -3.8, z: -290.8, scale: 0.85, color: 0x67b8d9, hasLight: false },
  // Throne Room (dynamic point light stays within global 6-light budget!)
  { x: -4.2, y: 4.0, z: -336.4, scale: 1.15, hasLight: false },
  { x: 4.2, y: 4.0, z: -336.4, scale: 1.15, hasLight: false },
];

export const CASTLE_SHARDS: ShardPlacement[] = [
  { id: 'shard_vault', x: -19.8, y: 1.4, z: -241.5, zone: 'Royal Corridors', label: 'Secret Vault Relic' },
  { id: 'shard_prison_vault', x: -21.8, y: -2.75, z: -296.0, zone: 'Underground Prison', label: 'Warden Reliquary' },
  { id: 'shard_throne', x: 0.0, y: 5.45, z: -336.4, zone: 'Throne Room', label: 'Crown of Light' },
];

export const CASTLE_BOX_COLLIDERS: BoxCollider[] = [
  // ----- Chasm Bridge parapet rails -----
  { id: 'cb_rail_w', minX: -3.7, maxX: -3.1, minZ: -214.0, maxZ: -188.8, minY: -3.0, maxY: 1.4, blocksCamera: false },
  { id: 'cb_rail_e', minX: 3.1, maxX: 3.7, minZ: -214.0, maxZ: -188.8, minY: -3.0, maxY: 1.4, blocksCamera: false },

  // ----- 1. Gatehouse & Courtyard -----
  { id: 'vk_front_w', minX: -9.0, maxX: -3.25, minZ: -220.4, maxZ: -218.8, minY: 0.0, maxY: 3.8, blocksCamera: true },
  { id: 'vk_front_e', minX: 3.25, maxX: 9.0, minZ: -220.4, maxZ: -218.8, minY: 0.0, maxY: 3.8, blocksCamera: true },
  { id: 'vk_cy_w', minX: -8.9, maxX: -7.8, minZ: -234.0, maxZ: -218.8, minY: 0.0, maxY: 8.6, blocksCamera: true },
  { id: 'vk_cy_e', minX: 7.8, maxX: 8.9, minZ: -234.0, maxZ: -218.8, minY: 0.0, maxY: 8.6, blocksCamera: true },
  { id: 'vk_keep_fw', minX: -8.4, maxX: -3.05, minZ: -234.2, maxZ: -233.0, minY: 0.0, maxY: 3.85, blocksCamera: true },
  { id: 'vk_keep_fe', minX: 3.05, maxX: 8.4, minZ: -234.2, maxZ: -233.0, minY: 0.0, maxY: 3.85, blocksCamera: true },
  { id: 'vk_balc_rail', minX: -7.8, maxX: 7.8, minZ: -220.1, maxZ: -219.5, minY: 4.0, maxY: 5.0, blocksCamera: false },

  // Grand Hall side walls (open z: -244.0..-238.8 for Royal Corridors & Library!)
  { id: 'vk_gh_ws', minX: -6.8, maxX: -6.0, minZ: -238.6, maxZ: -233.5, minY: 0.4, maxY: 8.6, blocksCamera: true },
  { id: 'vk_gh_wn', minX: -6.8, maxX: -6.0, minZ: -252.4, maxZ: -244.2, minY: 0.4, maxY: 8.6, blocksCamera: true },
  { id: 'vk_gh_es', minX: 6.0, maxX: 6.8, minZ: -238.6, maxZ: -233.5, minY: 0.4, maxY: 8.6, blocksCamera: true },
  { id: 'vk_gh_en', minX: 6.0, maxX: 6.8, minZ: -252.4, maxZ: -244.2, minY: 0.4, maxY: 8.6, blocksCamera: true },
  // North facade of Grand Entrance Hall flanking Great Hall Portcullis (open above y=3.85 for upper galleries!)
  { id: 'vk_gh_nw', minX: -10.2, maxX: -3.25, minZ: -252.6, maxZ: -251.4, minY: 0.4, maxY: 3.85, blocksCamera: true },
  { id: 'vk_gh_ne', minX: 3.25, maxX: 10.2, minZ: -252.6, maxZ: -251.4, minY: 0.4, maxY: 3.85, blocksCamera: true },

  // ----- 2. Royal Corridors & Secret Armory Vault -----
  { id: 'rc_s', minX: -17.6, maxX: -6.0, minZ: -235.6, maxZ: -234.6, minY: 0.4, maxY: 6.8, blocksCamera: true },
  { id: 'rc_n', minX: -17.6, maxX: -6.0, minZ: -250.2, maxZ: -249.4, minY: 0.4, maxY: 6.8, blocksCamera: true },
  // West wall split open z: -243.4..-239.6 for Secret Vault!
  { id: 'rc_w_s', minX: -17.8, maxX: -17.0, minZ: -239.4, maxZ: -234.6, minY: 0.4, maxY: 6.8, blocksCamera: true },
  { id: 'rc_w_n', minX: -17.8, maxX: -17.0, minZ: -250.2, maxZ: -243.6, minY: 0.4, maxY: 6.8, blocksCamera: true },
  { id: 'rc_v_w', minX: -22.8, maxX: -22.0, minZ: -245.2, maxZ: -237.8, minY: 0.4, maxY: 5.8, blocksCamera: true },
  { id: 'rc_v_s', minX: -22.8, maxX: -17.0, minZ: -238.4, maxZ: -237.6, minY: 0.4, maxY: 5.8, blocksCamera: true },
  { id: 'rc_v_n', minX: -22.8, maxX: -17.0, minZ: -245.4, maxZ: -244.6, minY: 0.4, maxY: 5.8, blocksCamera: true },

  // ----- 4. Royal Library (open north at x: 13.6..17.6 for Upper Castle Floors stair!) -----
  { id: 'rl_s', minX: 6.0, maxX: 20.2, minZ: -235.6, maxZ: -234.6, minY: 0.4, maxY: 6.8, blocksCamera: true },
  { id: 'rl_e', minX: 19.6, maxX: 20.4, minZ: -250.2, maxZ: -234.6, minY: 0.4, maxY: 6.8, blocksCamera: true },
  { id: 'rl_n_w', minX: 6.0, maxX: 13.4, minZ: -250.2, maxZ: -249.4, minY: 0.4, maxY: 6.8, blocksCamera: true },
  { id: 'rl_n_e', minX: 17.8, maxX: 20.4, minZ: -250.2, maxZ: -249.4, minY: 0.4, maxY: 6.8, blocksCamera: true },

  // ----- 3. Great Hall outer walls (lower walls stop at y=3.85 so y=4.0 balconies link to Royal Chambers & Library!) -----
  { id: 'gh_w', minX: -10.4, maxX: -9.5, minZ: -278.0, maxZ: -251.4, minY: 0.4, maxY: 3.85, blocksCamera: true },
  { id: 'gh_e', minX: 9.5, maxX: 10.4, minZ: -278.0, maxZ: -251.4, minY: 0.4, maxY: 3.85, blocksCamera: true },
  // Flanking north walls around Sealed Throne Gate (x: -3.2..3.2)
  { id: 'gh_nw', minX: -10.2, maxX: -3.25, minZ: -282.8, maxZ: -281.6, minY: 0.4, maxY: 9.4, blocksCamera: true },
  { id: 'gh_ne', minX: 3.25, maxX: 10.2, minZ: -282.8, maxZ: -281.6, minY: 0.4, maxY: 9.4, blocksCamera: true },
  // Low edge curb keeping player out of interior chasm except across drawbridge!
  { id: 'gh_chasm_w', minX: -9.6, maxX: -2.9, minZ: -270.0, maxZ: -269.4, minY: 0.4, maxY: 1.4, blocksCamera: false },
  { id: 'gh_chasm_e', minX: 2.9, maxX: 9.6, minZ: -270.0, maxZ: -269.4, minY: 0.4, maxY: 1.4, blocksCamera: false },

  // ----- 6. Royal Chambers (West Upper Wing, y = 4.0; north wall split open x: -19.2..-15.4 for secret bookcase!) -----
  { id: 'rch_n_w', minX: -20.2, maxX: -19.3, minZ: -275.8, maxZ: -275.0, minY: 4.0, maxY: 8.8, blocksCamera: true },
  { id: 'rch_n_e', minX: -15.3, maxX: -9.4, minZ: -275.8, maxZ: -275.0, minY: 4.0, maxY: 8.8, blocksCamera: true },
  { id: 'rch_s', minX: -20.2, maxX: -9.4, minZ: -262.0, maxZ: -261.2, minY: 4.0, maxY: 8.8, blocksCamera: true },
  { id: 'rch_w', minX: -20.4, maxX: -19.6, minZ: -288.6, maxZ: -261.2, minY: -4.0, maxY: 8.8, blocksCamera: true },

  // ----- 7. Underground Prison (y = -3.8; south wall open x: -19.2..-15.4 for Secret Descent Stair!) -----
  { id: 'pr_s_w', minX: -20.4, maxX: -19.3, minZ: -288.4, maxZ: -287.6, minY: -4.0, maxY: 0.8, blocksCamera: true },
  { id: 'pr_s_e', minX: -15.3, maxX: -6.8, minZ: -288.4, maxZ: -287.6, minY: -4.0, maxY: 0.8, blocksCamera: true },
  { id: 'pr_n', minX: -20.4, maxX: -6.8, minZ: -303.0, maxZ: -302.2, minY: -4.0, maxY: 0.8, blocksCamera: true },
  // East wall split open z: -297.2..-292.6 for Iron Prison Gate!
  { id: 'pr_e_s', minX: -7.6, maxX: -6.8, minZ: -292.4, maxZ: -287.6, minY: -4.0, maxY: 0.8, blocksCamera: true },
  { id: 'pr_e_n', minX: -7.6, maxX: -6.8, minZ: -303.0, maxZ: -297.4, minY: -4.0, maxY: 0.8, blocksCamera: true },
  // West wall split open z: -297.8..-294.2 for Warden Vault Cell!
  { id: 'pr_w_s', minX: -20.2, maxX: -19.4, minZ: -294.0, maxZ: -287.6, minY: -4.0, maxY: 0.8, blocksCamera: true },
  { id: 'pr_w_n', minX: -20.2, maxX: -19.4, minZ: -303.0, maxZ: -298.0, minY: -4.0, maxY: 0.8, blocksCamera: true },
  { id: 'pr_v_w', minX: -25.2, maxX: -24.4, minZ: -300.2, maxZ: -292.0, minY: -4.0, maxY: 0.6, blocksCamera: true },
  { id: 'pr_v_s', minX: -25.2, maxX: -19.4, minZ: -292.8, maxZ: -292.0, minY: -4.0, maxY: 0.6, blocksCamera: true },
  { id: 'pr_v_n', minX: -25.2, maxX: -19.4, minZ: -300.2, maxZ: -299.4, minY: -4.0, maxY: 0.6, blocksCamera: true },

  // ----- 8. Ancient Catacombs (y = -3.8; east wall split open z: -298.2..-293.8 for Prison Depths Escape Tunnel!) -----
  { id: 'ac_e_s', minX: 8.6, maxX: 9.6, minZ: -293.8, maxZ: -286.0, minY: -4.0, maxY: 1.4, blocksCamera: true },
  { id: 'ac_e_n', minX: 8.6, maxX: 9.6, minZ: -310.2, maxZ: -298.2, minY: -4.0, maxY: 1.4, blocksCamera: true },
  { id: 'ac_s', minX: -8.6, maxX: 9.6, minZ: -287.2, maxZ: -286.4, minY: -4.0, maxY: 1.4, blocksCamera: true },
  { id: 'ac_n_w', minX: -8.6, maxX: -3.55, minZ: -310.2, maxZ: -309.2, minY: -4.0, maxY: 1.4, blocksCamera: true },
  { id: 'ac_n_e', minX: 3.55, maxX: 9.6, minZ: -310.2, maxZ: -309.2, minY: -4.0, maxY: 1.4, blocksCamera: true },

  // ----- 9. Throne Room (y = 4.0) -----
  { id: 'tr_w', minX: -10.4, maxX: -9.5, minZ: -340.6, maxZ: -323.4, minY: 4.0, maxY: 13.0, blocksCamera: true },
  { id: 'tr_e', minX: 9.5, maxX: 10.4, minZ: -340.6, maxZ: -323.4, minY: 4.0, maxY: 13.0, blocksCamera: true },
  { id: 'tr_n', minX: -10.4, maxX: 10.4, minZ: -341.0, maxZ: -340.0, minY: 4.0, maxY: 14.0, blocksCamera: true },
  { id: 'tr_fc_w', minX: -7.2, maxX: -6.3, minZ: -324.2, maxZ: -319.0, minY: 4.0, maxY: 9.0, blocksCamera: true },
  { id: 'tr_fc_e', minX: 6.3, maxX: 7.2, minZ: -324.2, maxZ: -319.0, minY: 4.0, maxY: 9.0, blocksCamera: true },
];
