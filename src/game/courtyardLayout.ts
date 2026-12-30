import type {
  BoxCollider,
  BrazierPlacement,
  CylinderCollider,
  PillarPlacement,
  TerraceZone,
} from './types';

export const PLAYER_RADIUS = 0.44;
export const PLAYER_HEIGHT = 1.82;

/**
 * Single source of truth for the ruined medieval courtyard geometry and physics.
 * Player spawns facing -Z toward the Grand Ruined Archway and Distant Citadel.
 */
export const COURTYARD_BOUNDS = {
  minX: -12.5,
  maxX: 12.5,
  minZ: -15.5,
  maxZ: 12.5,
};

export const SPAWN_POINT = {
  x: 0,
  y: 0,
  z: 4.5,
  yaw: Math.PI, // Facing -Z (toward the ruined archway and distant citadel)
};

export const TERRACE_ZONES: TerraceZone[] = [
  // Raised circular-ish stone altar / watch dais near the archway
  {
    id: 'arch_terrace',
    minX: -5.8,
    maxX: 5.8,
    minZ: -14.8,
    maxZ: -7.6,
    height: 0.62,
  },
  // Broad stone stair ramp leading up to the archway terrace
  {
    id: 'arch_stairs',
    minX: -3.2,
    maxX: 3.2,
    minZ: -7.6,
    maxZ: -5.1,
    height: 0.62,
    rampAxis: 'z',
    rampStart: -5.1,
    rampEnd: -7.6,
    startHeight: 0,
    endHeight: 0.62,
  },
  // Low central stone seal / cracked dais slab
  {
    id: 'center_dais',
    minX: -2.4,
    maxX: 2.4,
    minZ: -2.4,
    maxZ: 2.4,
    height: 0.14,
  },
  // Jumpable ruined stone step / ledge on the west side
  {
    id: 'west_ledge',
    minX: -10.8,
    maxX: -7.2,
    minZ: -3.5,
    maxZ: 1.5,
    height: 0.72,
  },
  // Low ruined wall block / stepping stone on the east side
  {
    id: 'east_step_low',
    minX: 6.4,
    maxX: 8.6,
    minZ: 1.0,
    maxZ: 3.2,
    height: 0.56,
  },
  // Higher platform beside east step
  {
    id: 'east_ledge_high',
    minX: 7.4,
    maxX: 10.6,
    minZ: -4.2,
    maxZ: 0.6,
    height: 1.15,
  },
];

export const PILLAR_PLACEMENTS: PillarPlacement[] = [
  // Flanking nave pillars along the courtyard avenue
  { x: -5.4, y: 0, z: -2.2, height: 5.4, radius: 0.54, broken: true, hasFallenDrum: true, fallenOffsetX: 1.45, fallenOffsetZ: 0.75, fallenRotY: 0.6 },
  { x: 5.4, y: 0, z: -2.2, height: 6.2, radius: 0.54, broken: false },
  { x: -5.4, y: 0, z: 3.6, height: 6.0, radius: 0.54, broken: false },
  { x: 5.4, y: 0, z: 3.6, height: 3.9, radius: 0.54, broken: true, hasFallenDrum: true, fallenOffsetX: -1.35, fallenOffsetZ: 0.85, fallenRotY: -0.9 },
  // Outer corner turret/colonnade piers
  { x: -9.8, y: 0, z: -7.2, height: 7.0, radius: 0.62, broken: false },
  { x: 9.8, y: 0, z: -7.2, height: 5.2, radius: 0.62, broken: true },
  { x: -9.8, y: 0, z: 7.8, height: 4.5, radius: 0.62, broken: true },
  { x: 9.8, y: 0, z: 7.8, height: 6.6, radius: 0.62, broken: false },
];

export const BRAZIER_PLACEMENTS: BrazierPlacement[] = [
  // Archway gateway braziers (warm focal framing)
  { x: -3.55, y: 0.62, z: -8.35, scale: 1.05 },
  { x: 3.55, y: 0.62, z: -8.35, scale: 1.05 },
  // Inner courtyard avenue braziers
  { x: -3.85, y: 0, z: 1.0, scale: 0.92 },
  { x: 3.85, y: 0, z: 1.0, scale: 0.92 },
  // South entry flank brazier
  { x: -3.4, y: 0, z: 8.6, scale: 0.88 },
  { x: 3.4, y: 0, z: 8.6, scale: 0.88 },
];

/**
 * Axis-aligned solid walls and architectural blocks used by both collision and camera pull-in.
 */
export const BOX_COLLIDERS: BoxCollider[] = [
  // North cliffside parapet walls flanking the Grand Ruined Archway
  { id: 'wall_north_west', minX: -13.0, maxX: -2.85, minZ: -12.6, maxZ: -11.3, minY: 0, maxY: 6.4, blocksCamera: true },
  { id: 'wall_north_east', minX: 2.85, maxX: 13.0, minZ: -12.6, maxZ: -11.3, minY: 0, maxY: 5.8, blocksCamera: true },
  // Archway broken cliff edge behind terrace (invisible safety railing + low stone curb)
  { id: 'cliff_north_rail', minX: -3.0, maxX: 3.0, minZ: -15.3, maxZ: -14.7, minY: 0, maxY: 2.0, blocksCamera: false },
  // West ruined perimeter wall segments
  { id: 'wall_west_north', minX: -13.0, maxX: -11.8, minZ: -11.5, maxZ: -1.5, minY: 0, maxY: 4.9, blocksCamera: true },
  { id: 'wall_west_south', minX: -13.0, maxX: -11.8, minZ: -1.5, maxZ: 12.6, minY: 0, maxY: 3.2, blocksCamera: true },
  // East ruined perimeter wall segments
  { id: 'wall_east_north', minX: 11.8, maxX: 13.0, minZ: -11.5, maxZ: 1.5, minY: 0, maxY: 5.3, blocksCamera: true },
  { id: 'wall_east_south', minX: 11.8, maxX: 13.0, minZ: 1.5, maxZ: 12.6, minY: 0, maxY: 3.1, blocksCamera: true },
  // South breached entry wall
  { id: 'wall_south_west', minX: -12.8, maxX: -3.8, minZ: 11.6, maxZ: 12.8, minY: 0, maxY: 2.8, blocksCamera: true },
  { id: 'wall_south_east', minX: 3.8, maxX: 12.8, minZ: 11.6, maxZ: 12.8, minY: 0, maxY: 3.4, blocksCamera: true },
  { id: 'wall_south_gate_guard', minX: -4.2, maxX: 4.2, minZ: 12.5, maxZ: 13.2, minY: 0, maxY: 2.0, blocksCamera: false },
  // Archway terrace side wall blocks (prevent clipping into stairs side faces)
  { id: 'west_ledge_solid', minX: -10.8, maxX: -7.2, minZ: -3.5, maxZ: 1.5, minY: 0, maxY: 0.72, blocksCamera: false },
  { id: 'east_step_solid', minX: 6.4, maxX: 8.6, minZ: 1.0, maxZ: 3.2, minY: 0, maxY: 0.56, blocksCamera: false },
  { id: 'east_ledge_solid', minX: 7.4, maxX: 10.6, minZ: -4.2, maxZ: 0.6, minY: 0, maxY: 1.15, blocksCamera: false },
  // Ruined props (crate cluster near west wall, sarcophagus stone altar on terrace)
  { id: 'props_west_crates', minX: -11.3, maxX: -9.4, minZ: 2.9, maxZ: 5.0, minY: 0, maxY: 1.25, blocksCamera: false },
  { id: 'props_east_barrels', minX: 9.2, maxX: 11.2, minZ: 4.2, maxZ: 6.2, minY: 0, maxY: 1.1, blocksCamera: false },
  // Fallen pillar drums (low obstacles you can jump over or walk around)
  { id: 'drum_west', minX: -4.45, maxX: -3.45, minZ: -1.95, maxZ: -0.95, minY: 0, maxY: 0.78, blocksCamera: false },
  { id: 'drum_east', minX: 3.55, maxX: 4.55, minZ: 3.95, maxZ: 4.95, minY: 0, maxY: 0.78, blocksCamera: false },
  // Small altar / reliquary plinth left side behind archway
  { id: 'north_reliquary', minX: -4.9, maxX: -3.8, minZ: -10.9, maxZ: -9.9, minY: 0.62, maxY: 1.68, blocksCamera: false },
];

export const CYLINDER_COLLIDERS: CylinderCollider[] = [
  ...PILLAR_PLACEMENTS.map((p, i) => ({
    id: `pillar_${i}`,
    x: p.x,
    z: p.z,
    radius: p.radius + 0.14,
    minY: p.y,
    maxY: p.y + p.height,
    blocksCamera: true,
  })),
  ...BRAZIER_PLACEMENTS.map((b, i) => ({
    id: `brazier_${i}`,
    x: b.x,
    z: b.z,
    radius: 0.52 * (b.scale ?? 1),
    minY: b.y,
    maxY: b.y + 1.5,
    blocksCamera: false,
  })),
];
