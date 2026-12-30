import type { PlayableHeroId } from '../characters/heroController';

/**
 * LOCATION 1: RUINED COURTYARD & SOUTH GATEHOUSE — EXPANDED LAYOUT (PHASE 2)
 *
 * Pure data & continuous height sampler (zero Three.js imports).
 * Expands seamlessly around the existing Vareth Ruined Courtyard (z = -16..10.4)
 * and City Entrance plaza (z = 10.4..56, x = -22..22) WITHOUT colliding with or
 * replacing any legacy geometry, colliders, or spawn points.
 *
 * Connects physically:
 *   North -> Grand Ruined Archway -> Abandoned Streets / Aurelion Capital
 *   South -> Outer Bastion Arch (z = 108) -> Pilgrim's Road -> Ashen Watch -> Forgotten Village
 */

export const COURTYARD_EXPANSION_CENTER = { x: 0, z: 62 } as const;
export const COURTYARD_STREAM_LOAD_M = 620;
export const COURTYARD_STREAM_UNLOAD_M = 920;

export type CourtyardSectionKind =
  | 'guardroom'
  | 'armory'
  | 'belfry'
  | 'chapel'
  | 'waypost'
  | 'crypt';

export interface CourtyardBuildingDef {
  id: string;
  name: string;
  kind: CourtyardSectionKind;
  x: number;
  z: number;
  w: number;
  d: number;
  floorY: number;
  wallH: number;
  wallHex: number;
  trimHex: number;
  accentHex: number;
  doorSide: 'north' | 'south' | 'east' | 'west';
  purpose: string;
  npcName?: string;
  linkedPuzzleId?: string;
  subterranean?: boolean;
}

export interface CourtyardInteractableDef {
  id: string;
  kind: 'puzzle' | 'npc' | 'tablet' | 'relic' | 'hatch' | 'coop_plate';
  label: string;
  hint: string;
  dialogue?: string;
  x: number;
  y: number;
  z: number;
  radius: number;
  color: number;
  puzzleId?: string;
  stepKey?: string;
  requiredHero?: PlayableHeroId;
  requiresPuzzle?: string;
  teleportTarget?: { x: number; y: number; z: number; yaw: number };
}

export interface CourtyardNpcDef {
  id: string;
  name: string;
  role: string;
  x: number;
  y: number;
  z: number;
  yaw: number;
  cloakHex: number;
  accentHex: number;
}

/** 6 purposeful enterable interiors / accessible sections (open-roof for clear mobile follow cam). */
export const COURTYARD_BUILDINGS: readonly CourtyardBuildingDef[] = [
  {
    id: 'rc_guardroom',
    name: 'West Gatehouse Guardroom',
    kind: 'guardroom',
    x: -29,
    z: 24,
    w: 12,
    d: 10,
    floorY: 0,
    wallH: 4.4,
    wallHex: 0x4b4744,
    trimHex: 0x2e2a28,
    accentHex: 0xff8a38,
    doorSide: 'east',
    purpose: 'Wounded commander briefing, Gate Log #1, and Broken Crest alignment clues.',
    npcName: 'Watch-Captain Corin',
    linkedPuzzleId: 'pz_rc_crest',
  },
  {
    id: 'rc_armory',
    name: 'East Gatehouse Armory & Winch Vault',
    kind: 'armory',
    x: 29,
    z: 24,
    w: 12,
    d: 10,
    floorY: 0,
    wallH: 4.4,
    wallHex: 0x484548,
    trimHex: 0x2d292d,
    accentHex: 0xd97742,
    doorSide: 'west',
    purpose: 'Siege racks, Sun-Scarred Signet relic, and East Crest counterweight lever.',
    linkedPuzzleId: 'pz_rc_crest',
  },
  {
    id: 'rc_belfry',
    name: 'Southern Signal Belfry',
    kind: 'belfry',
    x: -36,
    z: 62,
    w: 11,
    d: 11,
    floorY: 4.6,
    wallH: 5.2,
    wallHex: 0x464852,
    trimHex: 0x262832,
    accentHex: 0x60b6ff,
    doorSide: 'east',
    purpose: 'Parapet lookout over Pilgrim Road, Torch-Shadow Sundial mirror & Byakko Claw-Latch.',
    linkedPuzzleId: 'pz_rc_sundial',
  },
  {
    id: 'rc_chapel',
    name: 'Eastern Ruined Reliquary Chapel',
    kind: 'chapel',
    x: 37,
    z: 62,
    w: 14,
    d: 12,
    floorY: 0,
    wallH: 5.0,
    wallHex: 0x525158,
    trimHex: 0x2c303d,
    accentHex: 0x67b89c,
    doorSide: 'west',
    purpose: 'Dying azure ward basin (Chawn), Acolyte Doren, and Fallen Banner Chronicle.',
    npcName: 'Acolyte Doren',
    linkedPuzzleId: 'pz_rc_banners',
  },
  {
    id: 'rc_waypost',
    name: 'Outer Evacuation Waypost & Stables',
    kind: 'waypost',
    x: -29,
    z: 92,
    w: 13,
    d: 10,
    floorY: 0,
    wallH: 4.2,
    wallHex: 0x52463a,
    trimHex: 0x2d241c,
    accentHex: 0xf4a261,
    doorSide: 'east',
    purpose: 'Scout Mira survivor camp, Gate Log #2, burnt wagon, and Pilgrim Road junction.',
    npcName: 'Scout Mira',
  },
  {
    id: 'rc_crypt',
    name: 'Hidden Sunken Crypt',
    kind: 'crypt',
    x: 34,
    z: 94,
    w: 22,
    d: 16,
    floorY: -4.2,
    wallH: 5.4,
    wallHex: 0x2f3342,
    trimHex: 0x1d212e,
    accentHex: 0xa78bfa,
    doorSide: 'west',
    purpose: 'Secret chamber unsealed by Fallen Banner Order; holds Gate Confession & Vanguard Oath Seal.',
    linkedPuzzleId: 'pz_rc_banners',
    subterranean: true,
  },
];

export const COURTYARD_NPCS: readonly CourtyardNpcDef[] = [
  { id: 'npc_corin', name: 'Watch-Captain Corin', role: 'South Gate Commander', x: -29, y: 0, z: 24, yaw: Math.PI / 2, cloakHex: 0x7c2d2d, accentHex: 0xffb475 },
  { id: 'npc_doren', name: 'Acolyte Doren', role: 'Reliquary Keeper', x: 37, y: 0, z: 62, yaw: -Math.PI / 2, cloakHex: 0x2e5b68, accentHex: 0x67e8f9 },
  { id: 'npc_mira', name: 'Scout Mira', role: 'Evacuation Tracker', x: -29, y: 0, z: 92, yaw: Math.PI / 2, cloakHex: 0x3b4d38, accentHex: 0xf4a261 },
];

export const COURTYARD_INTERACTABLES: readonly CourtyardInteractableDef[] = [
  // ---- NPCs ----
  {
    id: 'rc_int_corin',
    kind: 'npc',
    label: 'Speak with Watch-Captain Corin',
    hint: 'E · Breach Briefing & Crest Clue',
    dialogue: 'Corin: "The inner lock broke from our side! Crest order: Lion (West II) then Sun (East I). Check the Armory and Guardroom logs."',
    x: -29, y: 0, z: 24, radius: 3.4, color: 0xffb475,
  },
  {
    id: 'rc_int_doren',
    kind: 'npc',
    label: 'Speak with Acolyte Doren',
    hint: 'E · Chapel Ward & Banner Clue',
    dialogue: 'Doren: "Raise the three fallen banners in order of our last night: Watch, then Breach, then Evacuation. The Sunken Crypt remembers."',
    x: 37, y: 0, z: 62, radius: 3.6, color: 0x67e8f9,
  },
  {
    id: 'rc_int_mira',
    kind: 'npc',
    label: 'Speak with Scout Mira',
    hint: 'E · Survivors on Pilgrim Road',
    dialogue: 'Mira: "Convoys fled south down Pilgrim Road toward Ashen Watch and Forgotten Village. Watch out for Arbalests beyond the gate arch."',
    x: -29, y: 0, z: 92, radius: 3.6, color: 0xf4a261,
  },

  // ---- Historical Fall Tablets (3 Discoverable Records) ----
  {
    id: 'rc_tab_guard',
    kind: 'tablet',
    label: 'Read Gate Watch Log #1',
    hint: 'E · Fall Record (1/3)',
    dialogue: 'Log #1: "Midnight watch saw no siege army—only blue lightning over Starspire. Someone lowered the outer chains from the East Vault."',
    x: -33, y: 0, z: 21, radius: 3.0, color: 0xe8c474, stepKey: 'tab_guard',
  },
  {
    id: 'rc_tab_waypost',
    kind: 'tablet',
    label: 'Read Evacuation Manifest #2',
    hint: 'E · Fall Record (2/3)',
    dialogue: 'Manifest #2: "Twelve wagons cleared the Outer Bastion Arch before dusk. Banner sequence: Watch → Breach → Evacuation."',
    x: -26, y: 0, z: 95, radius: 3.0, color: 0xe8c474, stepKey: 'tab_waypost',
  },
  {
    id: 'rc_tab_crypt',
    kind: 'tablet',
    label: 'Read Sunken Crypt Confession #3',
    hint: 'E · Fall Record (3/3)',
    dialogue: 'Confession #3: "I sealed the Vanguard Oath beneath this chapel to keep the Regent from unbinding the Hollow Crown. Forgive us."',
    x: 34, y: -4.2, z: 90, radius: 3.2, color: 0xa78bfa, stepKey: 'tab_crypt',
  },

  // ---- Collectibles / Relics (3 Meaningful Rewards) ----
  {
    id: 'rc_rel_signet',
    kind: 'relic',
    label: 'Claim Sun-Scarred Signet',
    hint: 'E · Gatehouse Relic (1/3)',
    dialogue: 'Recovered Sun-Scarred Signet — East Armory treasury.',
    x: 32, y: 0, z: 21, radius: 3.0, color: 0xffd268, stepKey: 'rel_signet',
  },
  {
    id: 'rc_rel_key',
    kind: 'relic',
    label: "Claim Watchman's Brass Key",
    hint: 'E · Gatehouse Relic (2/3)',
    dialogue: "Recovered Watchman's Brass Key — Outer Waypost chest.",
    x: -33, y: 0, z: 94, radius: 3.0, color: 0xffd268, stepKey: 'rel_key',
  },
  {
    id: 'rc_rel_oath',
    kind: 'relic',
    label: 'Claim Vanguard Oath Seal',
    hint: 'E · Crypt Relic (3/3)',
    dialogue: 'Recovered Vanguard Oath Seal — legendary proof of Aurelion’s first betrayal!',
    x: 40, y: -4.2, z: 94, radius: 3.2, color: 0xa78bfa, stepKey: 'rel_oath',
  },

  // ---- Puzzle 1: Broken Crest Gate (West + East alignment, Laringa tag) ----
  {
    id: 'rc_pz_crest_w',
    kind: 'puzzle',
    puzzleId: 'pz_rc_crest',
    stepKey: 'crest_w',
    label: 'Align West Crest Block (Lion)',
    hint: 'E · Laringa Strength / Puzzle 1/6',
    x: -25, y: 0, z: 28, radius: 3.3, color: 0xff8a38,
  },
  {
    id: 'rc_pz_crest_e',
    kind: 'puzzle',
    puzzleId: 'pz_rc_crest',
    stepKey: 'crest_e',
    label: 'Align East Crest Block (Sun)',
    hint: 'E · Armory Winch / Puzzle 1/6',
    x: 25, y: 0, z: 28, radius: 3.3, color: 0xff8a38,
  },

  // ---- Puzzle 2: Torch-Shadow Sundial (2 mirrors + brazier, Mota tag) ----
  {
    id: 'rc_pz_sun_m1',
    kind: 'puzzle',
    puzzleId: 'pz_rc_sundial',
    stepKey: 'sun_m1',
    label: 'Pivot West Sun-Mirror (East)',
    hint: 'E · Parapet Belfry / Puzzle 2/6',
    x: -36, y: 4.6, z: 58, radius: 3.4, color: 0x60b6ff,
  },
  {
    id: 'rc_pz_sun_m2',
    kind: 'puzzle',
    puzzleId: 'pz_rc_sundial',
    stepKey: 'sun_m2',
    label: 'Ignite Gatehouse Sundial Brazier',
    hint: 'E · Outer Plaza / Puzzle 2/6',
    x: -10, y: 0, z: 62, radius: 3.4, color: 0x60b6ff,
  },

  // ---- Puzzle 3: High-Beam Claw Latch (Byakko / Parapet Shortcut) ----
  {
    id: 'rc_pz_claw_latch',
    kind: 'puzzle',
    puzzleId: 'pz_rc_claw',
    stepKey: 'claw_done',
    label: 'Release High-Beam Claw Latch',
    hint: 'E · Byakko Leap · Drops Parapet Ladder (3/6)',
    x: -32, y: 4.6, z: 65, radius: 3.8, color: 0x38bdf8,
  },

  // ---- Puzzle 4: Fallen Banner Order (Chronological: Watch -> Breach -> Evacuation) ----
  {
    id: 'rc_pz_ban_watch',
    kind: 'puzzle',
    puzzleId: 'pz_rc_banners',
    stepKey: 'ban_watch',
    label: 'Raise Watch Banner (I)',
    hint: 'E · Order: Watch → Breach → Evacuation (4/6)',
    x: 24, y: 0, z: 54, radius: 3.2, color: 0x67b89c,
  },
  {
    id: 'rc_pz_ban_breach',
    kind: 'puzzle',
    puzzleId: 'pz_rc_banners',
    stepKey: 'ban_breach',
    label: 'Raise Breach Banner (II)',
    hint: 'E · Order: Watch → Breach → Evacuation (4/6)',
    x: 24, y: 0, z: 62, radius: 3.2, color: 0x67b89c,
  },
  {
    id: 'rc_pz_ban_evac',
    kind: 'puzzle',
    puzzleId: 'pz_rc_banners',
    stepKey: 'ban_evac',
    label: 'Raise Evacuation Banner (III)',
    hint: 'E · Unseals Hidden Sunken Crypt! (4/6)',
    x: 24, y: 0, z: 70, radius: 3.2, color: 0x67b89c,
  },

  // ---- Puzzle 5: Courtyard Acoustic Slab (Dawn -> Noon -> Dusk timing cadence) ----
  {
    id: 'rc_pz_ac_1',
    kind: 'puzzle',
    puzzleId: 'pz_rc_acoustic',
    stepKey: 'ac_1',
    label: 'Strike Dawn Acoustic Slab (I)',
    hint: 'E · Order: I → II → III (5/6)',
    x: -7, y: 0, z: 76, radius: 3.2, color: 0xf4a261,
  },
  {
    id: 'rc_pz_ac_2',
    kind: 'puzzle',
    puzzleId: 'pz_rc_acoustic',
    stepKey: 'ac_2',
    label: 'Strike Noon Acoustic Slab (II)',
    hint: 'E · Order: I → II → III (5/6)',
    x: 0, y: 0, z: 80, radius: 3.2, color: 0xf4a261,
  },
  {
    id: 'rc_pz_ac_3',
    kind: 'puzzle',
    puzzleId: 'pz_rc_acoustic',
    stepKey: 'ac_3',
    label: 'Strike Dusk Acoustic Slab (III)',
    hint: 'E · Order: I → II → III (5/6)',
    x: 7, y: 0, z: 76, radius: 3.2, color: 0xf4a261,
  },

  // ---- Puzzle 6: South Gatehouse 3-Hero Co-op Seal (NO AI stand-in heroes!) ----
  {
    id: 'rc_coop_laringa',
    kind: 'coop_plate',
    puzzleId: 'pz_rc_triad',
    stepKey: 'triad_laringa',
    requiredHero: 'laringa',
    label: 'Strike Sura Strength Plate',
    hint: 'E · Requires Laringa (Co-op 1/3)',
    x: -9, y: 0, z: 92, radius: 3.3, color: 0xff7a2c,
  },
  {
    id: 'rc_coop_mota',
    kind: 'coop_plate',
    puzzleId: 'pz_rc_triad',
    stepKey: 'triad_mota',
    requiredHero: 'mota',
    label: 'Anchor Void Gravity Pylon',
    hint: 'E · Requires Mota Khassi (Co-op 2/3)',
    x: 0, y: 0, z: 96, radius: 3.3, color: 0xa78bfa,
  },
  {
    id: 'rc_coop_chawn',
    kind: 'coop_plate',
    puzzleId: 'pz_rc_triad',
    stepKey: 'triad_chawn',
    requiredHero: 'chawn',
    label: 'Sanctify Spirit Ward Basin',
    hint: 'E · Requires Chawn (Co-op 3/3)',
    x: 9, y: 0, z: 92, radius: 3.3, color: 0x38bdf8,
  },

  // ---- Bidirectional Hidden Sunken Crypt Hatches ----
  {
    id: 'rc_hatch_crypt_down',
    kind: 'hatch',
    requiresPuzzle: 'pz_rc_banners',
    label: 'Enter Hidden Sunken Crypt',
    hint: 'E · Unsealed by Fallen Banners',
    x: 34, y: 0, z: 78, radius: 3.8, color: 0xa78bfa,
    teleportTarget: { x: 26, y: -4.2, z: 94, yaw: Math.PI / 2 },
  },
  {
    id: 'rc_hatch_crypt_up',
    kind: 'hatch',
    label: 'Climb Out to Reliquary Court',
    hint: 'E · Surface',
    x: 24, y: -4.2, z: 94, radius: 3.8, color: 0xa78bfa,
    teleportTarget: { x: 34, y: 0, z: 75, yaw: 0 },
  },
];

function smoothstep(a: number, b: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

/**
 * Continuous physical height evaluator for the expanded Location 1 outer apron,
 * flanking interiors, West Parapet Ramp (y: 0 -> 4.6m), and Hidden Sunken Crypt (y = -4.2m).
 * Returns null inside the legacy Vareth slabs (x: -22..22, z <= 56) so ZERO existing physics change!
 */
export function sampleCourtyardGroundY(x: number, currentY: number, z: number): number | null {
  // Hidden Sunken Crypt subterranean floor
  if (currentY < -2.2 && x >= 22 && x <= 46 && z >= 85 && z <= 103) {
    return -4.2;
  }

  // Leave legacy Vareth slabs untouched inside inner city core
  if (z <= 56 && x >= -22 && x <= 22) {
    return null;
  }

  // West Parapet elevated ramp (x: -24..-18, z: 34 -> 58 rises smoothly 0 -> 4.6m)
  if (currentY >= -0.6 && x >= -28 && x <= -19 && z >= 34 && z <= 56) {
    const t = smoothstep(34, 56, z);
    const rampY = t * 4.6;
    if (rampY <= currentY + 0.9 || currentY >= 2.0) {
      return rampY;
    }
  }

  // West Signal Belfry upper parapet platform (y = 4.6m)
  if (currentY >= 2.4 && x >= -44 && x <= -24 && z >= 52 && z <= 70) {
    return 4.6;
  }

  // Outer Gatehouse Plaza, flanking wings (Guardroom / Armory / Chapel / Waypost), and Pilgrim Road junction
  if (x >= -52 && x <= 52 && z >= 12 && z <= 112) {
    // Gently slope from 0 at Gatehouse Plaza (z=56..106) into Pilgrim's Road (z=112)
    return 0.0;
  }

  return null;
}
