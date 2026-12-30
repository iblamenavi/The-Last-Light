import type { BoxCollider, CylinderCollider } from '../types';

/**
 * Aurelion Coastal World — Pure Terrain, Platform, Collider & Geography System
 *
 * Completely new world layout built from scratch (zero reuse of legacy Forgotten Village
 * or flat Vareth streets). Zero Three.js imports so all geometry, grounding, and traversal
 * logic is deterministic and fast to unit-test with node:test.
 *
 * Coordinate Orientation (+Y up, Sea Level = 0.0m):
 *   - West / Southwest (x < -12, z > 18) : Open Dark Ocean, Sea Stacks & Tidewatch Spire
 *   - North-West (x: -44..-12, z: -26..14): Shipwreck Cove, Wooden Piers & Broken Docks
 *   - Center-West (x: -24..18, z: 12..48) : Ashen Pebble Beach, Tidal Flats & Cave Mouth
 *   - Center (x: -10..18, z: -14..12)    : Moonlit Bastion Causeway & Player Spawn (y ~ 5.2m)
 *   - North / Northeast (x: -12..46, z: -64..-16): Crownwall Ruined Keep & Beacon Towers (y: 12..19m)
 *   - East (x: 20..62, z: -12..40)       : Crimson Ridge Abandoned Hamlet (y: 7.5..14m)
 *   - Sub-Cliff Grotto (x: 16..34, z: 8..28, y: 1.6m): Tidal Grotto Crystal Cavern
 */

export const SEA_LEVEL = 0.0;
export const COASTAL_TERRAIN_SIZE = 260;
export const COASTAL_STEP_UP = 0.6;

export const COASTAL_BOUNDS = {
  minX: -88,
  maxX: 88,
  minZ: -86,
  maxZ: 72,
} as const;

export const COASTAL_SPAWN = {
  x: 0,
  y: 5.4,
  z: 8,
  yaw: Math.PI, // Facing north across the causeway straight toward Crownwall Keep
} as const;

export interface CoastalPlatform {
  id: string;
  label: string;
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
  /** True for piers/bridges/ledges that players can also pass beneath */
  isElevatedDeck?: boolean;
  /** Surface audio/material hint */
  surface: 'stone' | 'wood' | 'rock' | 'sand';
}

export interface CoastalWaypoint {
  id: string;
  name: string;
  x: number;
  y: number;
  z: number;
  yaw: number;
  zone: string;
  description: string;
}

export interface CoastalStructureDef {
  id: string;
  kind:
    | 'keep_hall'
    | 'watchtower'
    | 'gatehouse'
    | 'cottage'
    | 'pier'
    | 'shipwreck'
    | 'rowboat'
    | 'sea_stack_ruin'
    | 'grotto_arch'
    | 'market_stall'
    | 'shrine';
  name: string;
  x: number;
  z: number;
  rotY: number;
  purpose: string;
}

// ---- Deterministic Smooth Noise (zero external deps) ----
function hash2(ix: number, iz: number): number {
  const n = Math.sin(ix * 127.1 + iz * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

export function smoothNoise(x: number, z: number): number {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx);
  const uz = fz * fz * (3 - 2 * fz);
  const a = hash2(ix, iz);
  const b = hash2(ix + 1, iz);
  const c = hash2(ix, iz + 1);
  const d = hash2(ix + 1, iz + 1);
  return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz;
}

export function fbm2(x: number, z: number, octaves = 4): number {
  let value = 0;
  let amp = 0.5;
  let freq = 1;
  for (let i = 0; i < octaves; i++) {
    value += amp * (smoothNoise(x * freq, z * freq) * 2 - 1);
    freq *= 2.04;
    amp *= 0.48;
  }
  return value;
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

function gaussian(x: number, z: number, cx: number, cz: number, rx: number, rz: number): number {
  const dx = (x - cx) / rx;
  const dz = (z - cz) / rz;
  return Math.exp(-(dx * dx + dz * dz));
}

function flatPlateau(
  x: number,
  z: number,
  cx: number,
  cz: number,
  rx: number,
  rz: number,
  soft = 0.35
): number {
  const d = Math.hypot((x - cx) / rx, (z - cz) / rz);
  return 1 - smoothstep(1 - soft, 1 + soft * 0.85, d);
}

/**
 * Primary sculpted coastal heightfield (meters relative to Sea Level = 0.0m).
 * Produces:
 *  - Dramatic western ocean drop-off & cove basin
 *  - Walkable crescent pebble beach & tidal flats
 *  - Elevated Moonlit Landing bastion terrace (spawn)
 *  - Steep northern headland rising to Crownwall Keep plateau
 *  - Eastern Crimson Ridge terrace for the abandoned coastal hamlet
 *  - Natural coastal cliff ring framing the north & east horizon
 *  - Submerged rocky reefs beneath western sea stacks
 */
export function sampleCoastalHeight(x: number, z: number): number {
  // Base curving coastline boundary: west/southwest drops to open sea
  const coveIndent = Math.sin(z * 0.048) * 11 + Math.cos(z * 0.021 + 0.6) * 8;
  const coastLineX = -16 + coveIndent - smoothstep(-32, -68, z) * 16;

  // Seaward distance (positive inland, negative underwater)
  const inland = x - coastLineX;

  // Broad seabed slope going west/south-west
  const southSeaCut = smoothstep(26, 62, z) * smoothstep(28, -28, x);
  let h = -7.5 + smoothstep(-24, 18, inland) * 12.2;

  // Drop south-western beach smoothly into surf
  h -= southSeaCut * 7.8;

  // Crescent sandy/pebble beach shelf around Shipwreck Cove & Tidal Flats
  const coveShelf = gaussian(x, z, -12, 16, 20, 18);
  h = h * (1 - coveShelf * 0.65) + 0.9 * (coveShelf * 0.65);

  // Sculpted organic cliff micro-relief
  const rough = fbm2(x * 0.045 + 3.1, z * 0.045 - 1.7, 4);
  const fine = fbm2(x * 0.13 - 2.4, z * 0.13 + 4.9, 2);
  h += rough * (h > 1.5 ? 2.6 : 1.1) + fine * 0.45;

  // Distant northern & eastern dramatic headland mountain cliffs (natural outdoor perimeter)
  const northCliff = smoothstep(-50, -96, z) * smoothstep(-55, 25, x);
  const eastCliff = smoothstep(56, 102, x) * smoothstep(68, -45, z);
  h += northCliff * (22 + Math.abs(fbm2(x * 0.03, z * 0.03, 3)) * 18);
  h += eastCliff * (19 + Math.abs(fbm2(x * 0.035 + 5, z * 0.035, 3)) * 15);

  // Deep western open-ocean floor
  const deepSea = smoothstep(-22, -78, x);
  h = h * (1 - deepSea * 0.85) + -9.5 * (deepSea * 0.85);

  // --- Handcrafted playable plateaus blended smoothly into the cliffs ---
  // 1. Moonlit Landing Spawn Terrace (center overlooking cove, keep & piers)
  const spawnMix = flatPlateau(x, z, 0, 6, 13, 12, 0.45);
  h = h * (1 - spawnMix) + 5.2 * spawnMix;

  // 2. Northern Crownwall Keep Plateau (elevated fortress headland)
  const keepMix = flatPlateau(x, z, 10, -40, 26, 20, 0.35);
  h = h * (1 - keepMix) + 12.6 * keepMix;

  // 3. West Beacon Watchtower Spur (dramatic headland promontory)
  const westTowerMix = flatPlateau(x, z, -24, -38, 10, 10, 0.4);
  h = h * (1 - westTowerMix) + 10.4 * westTowerMix;

  // 4. Crimson Ridge Abandoned Hamlet Terrace (eastern cliffside shelf)
  const hamletMix = flatPlateau(x, z, 36, 10, 18, 22, 0.42);
  h = h * (1 - hamletMix) + 8.6 * hamletMix;

  // 5. Eastern Overlook Shrine Spur
  const shrineMix = flatPlateau(x, z, 40, 40, 10, 9, 0.45);
  h = h * (1 - shrineMix) + 9.8 * shrineMix;

  // 6. Gentle carved beach depression at Tidal Flats (in front of Tidal Grotto cave)
  const beachFlat = flatPlateau(x, z, -6, 28, 14, 11, 0.55);
  h = h * (1 - beachFlat) + 1.05 * beachFlat;

  // 7. Shallow seabed pocket beneath main Shipwreck Piers
  const dockBasin = flatPlateau(x, z, -26, -6, 14, 18, 0.4);
  h = h * (1 - dockBasin) + -1.85 * dockBasin;

  // 8. Carved Tidal Grotto Mouth & cavern floor pocket (zero terrain clipping inside cave!)
  const grottoPocket = flatPlateau(x, z, 20.5, 22.5, 11.2, 6.8, 0.35);
  h = h * (1 - grottoPocket) + 1.55 * grottoPocket;

  // 9. Submerged rock plinths beneath hero Sea Stacks so foam wraps them organically
  const stackA = gaussian(x, z, -52, 8, 9.5, 8.5);
  const stackB = gaussian(x, z, -64, -18, 11, 9.5);
  const stackC = gaussian(x, z, -44, 34, 8, 7.5);
  const stackD = gaussian(x, z, -74, 24, 10, 9);
  h = Math.max(h, -9.5 + stackA * 17.5);
  h = Math.max(h, -9.5 + stackB * 14.0);
  h = Math.max(h, -9.5 + stackC * 12.2);
  h = Math.max(h, -9.5 + stackD * 13.0);

  // Flatten Tidewatch Spire island crest cleanly below sea_stack_deck (6.2m) so ruin deck is walkable
  const stackDeckMix = flatPlateau(x, z, -52, 8, 6.4, 6.2, 0.42);
  h = h * (1 - stackDeckMix) + 5.85 * stackDeckMix;

  return h;
}

/**
 * Multi-tier walkable decks: ramps, stone causeways, broken viaduct bridges,
 * wooden piers, cliffside catwalks, grotto interior floor, and traversal ledges.
 */
export const COASTAL_PLATFORMS: CoastalPlatform[] = [
  // Spawn bastion cobblestone pad (smooth level surface)
  {
    id: 'spawn_terrace',
    label: 'Moonlit Landing',
    minX: -9.5,
    maxX: 9.5,
    minZ: -3.5,
    maxZ: 14.0,
    height: 5.4,
    surface: 'stone',
  },
  // Grand sloping stone causeway climbing north from Moonlit Landing -> Crownwall Gatehouse
  {
    id: 'north_causeway',
    label: 'Crownwall Approach',
    minX: -4.2,
    maxX: 8.2,
    minZ: -25.0,
    maxZ: -2.0,
    height: 12.8,
    rampAxis: 'z',
    rampStart: -2.0,
    rampEnd: -25.0,
    startHeight: 5.4,
    endHeight: 12.8,
    surface: 'stone',
  },
  // Crownwall Keep main stone courtyard
  {
    id: 'keep_courtyard',
    label: 'Crownwall Keep',
    minX: -12.0,
    maxX: 30.0,
    minZ: -54.0,
    maxZ: -24.0,
    height: 12.8,
    surface: 'stone',
  },
  // Elevated Keep North Battlement Walkway (jump/stair traversal above courtyard)
  {
    id: 'keep_rampart_west',
    label: 'West Rampart',
    minX: -11.0,
    maxX: 4.0,
    minZ: -53.0,
    maxZ: -47.0,
    height: 16.4,
    isElevatedDeck: true,
    surface: 'stone',
  },
  // Ramp up to West Beacon Watchtower spur
  {
    id: 'west_tower_bridge',
    label: 'Beacon Bridge',
    minX: -20.5,
    maxX: -10.5,
    minZ: -41.5,
    maxZ: -34.5,
    height: 12.8,
    rampAxis: 'x',
    rampStart: -10.5,
    rampEnd: -20.5,
    startHeight: 12.8,
    endHeight: 10.6,
    isElevatedDeck: true,
    surface: 'stone',
  },
  // Stepped wooden ramp from Moonlit Landing down west to Shipwreck Cove beach & piers
  {
    id: 'dock_stair_ramp',
    label: 'Harbor Descent',
    minX: -19.5,
    maxX: -8.5,
    minZ: -2.5,
    maxZ: 3.5,
    height: 5.4,
    rampAxis: 'x',
    rampStart: -8.5,
    rampEnd: -19.5,
    startHeight: 5.4,
    endHeight: 1.9,
    isElevatedDeck: true,
    surface: 'wood',
  },
  // Main weathered timber pier extending into Shipwreck Cove
  {
    id: 'pier_main',
    label: 'Old Harbor Pier',
    minX: -39.0,
    maxX: -14.0,
    minZ: -3.5,
    maxZ: 3.5,
    height: 1.9,
    isElevatedDeck: true,
    surface: 'wood',
  },
  // North finger dock angled toward the shipwreck galleon
  {
    id: 'pier_north',
    label: 'Galleon Jetty',
    minX: -29.0,
    maxX: -22.5,
    minZ: -21.0,
    maxZ: -3.0,
    height: 1.9,
    isElevatedDeck: true,
    surface: 'wood',
  },
  // South landing dock steps down to Ashen Pebble Beach
  {
    id: 'pier_south_steps',
    label: 'Beach Landing',
    minX: -19.5,
    maxX: -14.0,
    minZ: 3.0,
    maxZ: 12.0,
    height: 1.9,
    rampAxis: 'z',
    rampStart: 3.0,
    rampEnd: 12.0,
    startHeight: 1.9,
    endHeight: 1.15,
    isElevatedDeck: true,
    surface: 'wood',
  },
  // Stepping stones + broken viaduct linking beach west out to Tidewatch Sea Stack Spire
  {
    id: 'stack_stone_1',
    label: 'Shattered Viaduct',
    minX: -29.5,
    maxX: -22.5,
    minZ: 5.0,
    maxZ: 10.5,
    height: 2.1,
    isElevatedDeck: true,
    surface: 'stone',
  },
  {
    id: 'stack_stone_2',
    label: 'Shattered Viaduct',
    minX: -37.5,
    maxX: -31.5,
    minZ: 5.5,
    maxZ: 10.5,
    height: 2.5,
    isElevatedDeck: true,
    surface: 'stone',
  },
  {
    id: 'stack_catwalk',
    label: 'Tidewatch Catwalk',
    minX: -46.5,
    maxX: -38.5,
    minZ: 6.2,
    maxZ: 10.2,
    height: 3.6,
    rampAxis: 'x',
    rampStart: -38.5,
    rampEnd: -46.5,
    startHeight: 2.8,
    endHeight: 5.2,
    isElevatedDeck: true,
    surface: 'wood',
  },
  {
    id: 'sea_stack_deck',
    label: 'Sea Stack Spire',
    minX: -58.0,
    maxX: -46.0,
    minZ: 2.0,
    maxZ: 14.0,
    height: 6.2,
    isElevatedDeck: true,
    surface: 'stone',
  },
  // Suspended timber & rope bridge from Moonlit Landing east to Crimson Ridge Hamlet
  {
    id: 'east_rope_bridge',
    label: 'Crimson Bridge',
    minX: 8.5,
    maxX: 25.5,
    minZ: 2.5,
    maxZ: 8.5,
    height: 8.8,
    rampAxis: 'x',
    rampStart: 8.5,
    rampEnd: 25.5,
    startHeight: 5.4,
    endHeight: 8.8,
    isElevatedDeck: true,
    surface: 'wood',
  },
  // Crimson Ridge main hamlet cobblestone terrace
  {
    id: 'hamlet_terrace',
    label: 'Crimson Ridge Hamlet',
    minX: 24.0,
    maxX: 50.0,
    minZ: -8.0,
    maxZ: 26.0,
    height: 8.8,
    surface: 'stone',
  },
  // Path south from Hamlet to Seaward Overlook Lantern Shrine
  {
    id: 'shrine_path',
    label: 'Overlook Trail',
    minX: 34.0,
    maxX: 43.0,
    minZ: 25.0,
    maxZ: 36.0,
    height: 10.0,
    rampAxis: 'z',
    rampStart: 25.0,
    rampEnd: 36.0,
    startHeight: 8.8,
    endHeight: 10.0,
    surface: 'stone',
  },
  // Staircase / stone ramp sloping south-west from Spawn Terrace down to Beach
  {
    id: 'beach_descent_ramp',
    label: 'Tidal Path',
    minX: -4.5,
    maxX: 2.5,
    minZ: 13.0,
    maxZ: 25.0,
    height: 5.4,
    rampAxis: 'z',
    rampStart: 13.0,
    rampEnd: 25.0,
    startHeight: 5.4,
    endHeight: 1.25,
    isElevatedDeck: true,
    surface: 'stone',
  },
  // Tidal Grotto subterranean crystal cave floor
  {
    id: 'grotto_floor',
    label: 'Tidal Grotto',
    minX: 11.0,
    maxX: 31.0,
    minZ: 16.0,
    maxZ: 29.0,
    height: 1.7,
    isElevatedDeck: true,
    surface: 'rock',
  },
  // Wooden cliff scaffolding climbing from Tidal Grotto east back toward Hamlet Overlook
  {
    id: 'grotto_scaffold',
    label: 'Grotto Scaffolding',
    minX: 26.0,
    maxX: 33.5,
    minZ: 23.0,
    maxZ: 31.5,
    height: 8.8,
    rampAxis: 'z',
    rampStart: 23.0,
    rampEnd: 31.5,
    startHeight: 1.7,
    endHeight: 8.8,
    isElevatedDeck: true,
    surface: 'wood',
  },
];

/** Compute exact walkable ground height combining continuous coastal terrain & elevated decks. */
export function sampleCoastalWalkableY(x: number, currentY: number, z: number): number {
  let best = sampleCoastalHeight(x, z);

  for (let i = 0; i < COASTAL_PLATFORMS.length; i++) {
    const p = COASTAL_PLATFORMS[i];
    if (x < p.minX || x > p.maxX || z < p.minZ || z > p.maxZ) continue;
    let h = p.height;
    if (p.rampAxis && p.rampStart !== undefined && p.rampEnd !== undefined) {
      const coord = p.rampAxis === 'x' ? x : z;
      const denom = p.rampEnd - p.rampStart;
      const t = denom === 0 ? 1 : clamp01((coord - p.rampStart) / denom);
      const h0 = p.startHeight ?? p.height;
      const h1 = p.endHeight ?? p.height;
      h = h0 + (h1 - h0) * t;
    }
    // Stand on top if player isn't far below deck (allows passing under bridges/piers & inside cave!)
    if (h <= currentY + COASTAL_STEP_UP + 0.15 && h > best) {
      best = h;
    }
  }

  return Math.max(SEA_LEVEL - 0.55, best);
}

/** Deliberate solid structure colliders (leaving all doorways, ramps & causeways cleanly open). */
export const COASTAL_BOX_COLLIDERS: BoxCollider[] = [
  // Crownwall Keep main rear hall block (front courtyard open!)
  { id: 'keep_hall_back', minX: 2, maxX: 18, minZ: -55, maxZ: -44, minY: 12, maxY: 28, blocksCamera: true },
  // Flanking north curtain walls (leaving central gate arch wide open!)
  { id: 'gate_wall_w', minX: -12, maxX: -4.2, minZ: -26.5, maxZ: -23.5, minY: 11, maxY: 22, blocksCamera: true },
  { id: 'gate_wall_e', minX: 8.2, maxX: 22, minZ: -26.5, maxZ: -23.5, minY: 11, maxY: 22, blocksCamera: true },
  // Crimson Ridge cottages (outer footprints leaving streets wide)
  { id: 'cottage_north', minX: 30, maxX: 39, minZ: -5, maxZ: 2.5, minY: 8, maxY: 17, blocksCamera: true },
  { id: 'cottage_east', minX: 42, maxX: 49.5, minZ: 4, maxZ: 14, minY: 8, maxY: 18, blocksCamera: true },
  { id: 'cottage_south', minX: 36, maxX: 44, minZ: 17, maxZ: 24, minY: 8, maxY: 16, blocksCamera: true },
  // Broken galleon hull out in cove
  { id: 'ship_hull', minX: -34, maxX: -27, minZ: -29, maxZ: -17, minY: -2, maxY: 5.5, blocksCamera: true },
];

export const COASTAL_CYLINDER_COLLIDERS: CylinderCollider[] = [
  // Beacon Watchtowers
  { id: 'tower_west', x: -24, z: -38, radius: 3.4, minY: 9, maxY: 32, blocksCamera: true },
  { id: 'tower_east', x: 25, z: -48, radius: 3.7, minY: 11, maxY: 35, blocksCamera: true },
  // Sea Stack Tidewatch pillar
  { id: 'stack_pillar', x: -53, z: 7, radius: 2.4, minY: 5, maxY: 20, blocksCamera: true },
];

/** Accurate named coastal zones for HUD, exploration & minimap. */
export function getCoastalZoneName(x: number, y: number, z: number): string {
  if (x >= 13 && x <= 30 && z >= 16 && z <= 28 && y <= 4.2) return 'Tidal Grotto';
  if (x <= -45 && z >= -2 && z <= 18) return 'Sea Stack Spire';
  if (x <= -14 && z >= -28 && z <= 14) return 'Shipwreck Cove';
  if (z <= -22 && x >= -32 && x <= 34) {
    if (x <= -16) return 'Beacon Watchtower';
    if (x >= 20 && z <= -38) return 'East Watchtower';
    return 'Crownwall Keep';
  }
  if (x >= 22 && z >= -10 && z <= 28) return 'Crimson Ridge Hamlet';
  if (x >= 32 && z >= 30) return 'Seaward Overlook';
  if (z >= 14 && x <= 14 && y <= 3.0) return 'Ashen Pebble Beach';
  if (x < -22 && y <= 1.2) return 'Abyssal Sea';
  if (x >= 9 && x <= 25 && z >= 2 && z <= 9) return 'Crimson Bridge';
  if (z < -2 && x >= -6 && x <= 10) return 'Crownwall Causeway';
  return 'Moonlit Landing';
}

/** Curated scenic/traversal waypoints for inspection, testing & overview targets. */
export const COASTAL_WAYPOINTS: CoastalWaypoint[] = [
  {
    id: 'landing',
    name: 'Moonlit Landing',
    x: COASTAL_SPAWN.x,
    y: COASTAL_SPAWN.y,
    z: COASTAL_SPAWN.z,
    yaw: Math.PI,
    zone: 'Moonlit Landing',
    description: 'Central bastion terrace overlooking cove, piers, and Crownwall Keep.',
  },
  {
    id: 'keep',
    name: 'Crownwall Keep',
    x: 6.0,
    y: 12.8,
    z: -37.5,
    yaw: Math.PI,
    zone: 'Crownwall Keep',
    description: 'Stepped Gothic citadel courtyard flanked by beacon watchtowers.',
  },
  {
    id: 'docks',
    name: 'Shipwreck Cove',
    x: -25.5,
    y: 1.9,
    z: 0,
    yaw: -Math.PI * 0.85,
    zone: 'Shipwreck Cove',
    description: 'Weathered timber piers beside the shattered galleon hull.',
  },
  {
    id: 'hamlet',
    name: 'Crimson Ridge',
    x: 32,
    y: 8.8,
    z: 9,
    yaw: Math.PI * 0.7,
    zone: 'Crimson Ridge Hamlet',
    description: 'Abandoned cliffside hamlet beneath twisted crimson trees.',
  },
  {
    id: 'grotto',
    name: 'Tidal Grotto',
    x: 19,
    y: 1.7,
    z: 22,
    yaw: -Math.PI / 2,
    zone: 'Tidal Grotto',
    description: 'Crystal-lit subterranean sea cave beneath the eastern headland.',
  },
  {
    id: 'seastack',
    name: 'Sea Stack Spire',
    x: -50,
    y: 6.2,
    z: 8,
    yaw: -Math.PI / 2,
    zone: 'Sea Stack Spire',
    description: 'Ancient basalt sea stack ruin linked by broken stone viaduct.',
  },
];

/** Deliberate manifest of major placed coastal structures (zero random scatter). */
export const COASTAL_STRUCTURES: CoastalStructureDef[] = [
  { id: 'crownwall_hall', kind: 'keep_hall', name: 'Collapsed Nave & Keep', x: 10, z: -49, rotY: 0, purpose: 'Dominant citadel landmark anchoring the northern headland.' },
  { id: 'gatehouse_arch', kind: 'gatehouse', name: 'Crownwall Gatehouse', x: 2, z: -25, rotY: 0, purpose: 'Gothic pointed entrance framing approach from Moonlit Landing.' },
  { id: 'tower_west', kind: 'watchtower', name: 'West Beacon Tower', x: -24, z: -38, rotY: 0.4, purpose: 'Seaward lighthouse guarding Shipwreck Cove channel.' },
  { id: 'tower_east', kind: 'watchtower', name: 'East Keep Watchtower', x: 25, z: -48, rotY: -0.2, purpose: 'Elevated cliff sentinel overlooking eastern approaches.' },
  { id: 'pier_main', kind: 'pier', name: 'Old Harbor Pier', x: -26, z: 0, rotY: 0, purpose: 'Supply pier connecting cove trade to the cliff ramp.' },
  { id: 'galleon_wreck', kind: 'shipwreck', name: 'Wreck of the Pale Crest', x: -30.5, z: -23, rotY: 0.36, purpose: 'Broken galleon hull driving coastal fall storytelling.' },
  { id: 'skiff_beach', kind: 'rowboat', name: 'Beached Skiff', x: -8, z: 22, rotY: -0.7, purpose: 'Abandoned escape boat resting at high-tide line.' },
  { id: 'skiff_pier', kind: 'rowboat', name: 'Moored Rowboat', x: -21, z: -9, rotY: 1.2, purpose: 'Weathered timber boat tied along the harbor jetty.' },
  { id: 'hamlet_c1', kind: 'cottage', name: 'Fisherman House', x: 34.5, z: -1.2, rotY: 0.08, purpose: 'Upper hamlet stone-and-timber dwelling.' },
  { id: 'hamlet_c2', kind: 'cottage', name: 'Smokehouse Loft', x: 45.8, z: 9, rotY: -Math.PI / 2, purpose: 'Two-storey coastal workshop with stone chimney.' },
  { id: 'hamlet_c3', kind: 'cottage', name: 'Ruined Salt Shed', x: 40, z: 20.5, rotY: Math.PI - 0.1, purpose: 'Half-collapsed coastal cottage beside the overlook trail.' },
  { id: 'sea_stack_ruin', kind: 'sea_stack_ruin', name: 'Tidewatch Ruin', x: -52.5, z: 8, rotY: 0.3, purpose: 'Lonely offshore beacon arch crowned by blue crystal.' },
  { id: 'grotto_arch', kind: 'grotto_arch', name: 'Tidal Grotto Mouth', x: 11.5, z: 22, rotY: 0, purpose: 'Carved stone cave mouth linking beach to underground crystal grotto.' },
  { id: 'market_stall_1', kind: 'market_stall', name: 'Dockside Stall', x: -4.5, z: 4.2, rotY: 0.35, purpose: 'Abandoned coastal provision tent along Moonlit Landing.' },
  { id: 'market_stall_2', kind: 'market_stall', name: 'Ridge Supply Tent', x: 29, z: 14, rotY: -0.5, purpose: 'Hamlet trade awning sheltered beside the cliff bridge.' },
  { id: 'overlook_shrine', kind: 'shrine', name: 'Astral Sea Shrine', x: 39.5, z: 39, rotY: -0.6, purpose: 'Glowing blue coastal rune altar facing the open sea.' },
];
