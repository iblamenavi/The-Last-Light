import {
  DEFAULT_HAZARD_ACTIVATION_RADIUS,
  DEFAULT_HAZARD_DAMAGE_COOLDOWN,
  type BladeCutterDefinition,
  type CrusherDefinition,
  type FloorSpikesDefinition,
  type MechanicalGateDefinition,
  type PendulumDefinition,
  type PlatformDefinition,
  type RollingHazardDefinition,
  type Vec3,
} from './environmentalHazards';
import { DEFAULT_FALL_RULES, SHADOW_FOREST_FALL_RULES } from './lifeCycle';

/**
 * Reusable Trap Configuration Presets (SF-2)
 *
 * Pure data factories preparing Shadow Forest's authored hazard patterns
 * WITHOUT placing any traps or geometry into the running world.
 *
 * Note on traversalCapacity:
 *   Precision-timing hazards default to 'SINGLE_PLAYER' so their safe
 *   crossing window remains calibrated for one player per cycle even when
 *   all three human players are connected.
 *   Only explicitly authored multi-switch gates use 'COOPERATIVE'.
 */

export { DEFAULT_FALL_RULES, SHADOW_FOREST_FALL_RULES };

export function createNarrowHorizontalCutterPreset(
  id: string,
  position: Vec3,
  zone = 'Shadow Forest'
): BladeCutterDefinition {
  return {
    id,
    type: 'blade_cutter',
    zone,
    label: 'Horizontal Corridor Blade',
    position,
    orientationYaw: 0,
    traversalCapacity: 'SINGLE_PLAYER',
    startActive: true,
    activationRadius: DEFAULT_HAZARD_ACTIVATION_RADIUS,
    activationDelay: 0.4,
    orientation: 'horizontal',
    axis: { x: 1, y: 0, z: 0 },
    travelDistance: 3.4,
    speed: 4.8,
    pauseAtEnds: 0.55,
    bladeHalfExtents: { x: 0.22, y: 0.9, z: 0.85 },
    damage: {
      amount: 55,
      knockbackSpeed: 7.5,
      knockbackUp: 3.2,
      cooldown: DEFAULT_HAZARD_DAMAGE_COOLDOWN,
      interruptsParkour: true,
    },
    reset: { resetOnCheckpoint: true, reusable: true },
  };
}

export function createVerticalCutterShaftPreset(
  id: string,
  position: Vec3,
  zone = 'Shadow Forest'
): BladeCutterDefinition {
  return {
    id,
    type: 'blade_cutter',
    zone,
    label: 'Vertical Shaft Blade',
    position,
    orientationYaw: 0,
    traversalCapacity: 'SINGLE_PLAYER',
    startActive: true,
    activationRadius: DEFAULT_HAZARD_ACTIVATION_RADIUS,
    activationDelay: 0.35,
    orientation: 'vertical',
    axis: { x: 0, y: 1, z: 0 },
    travelDistance: 4.6,
    speed: 4.2,
    pauseAtEnds: 0.65,
    bladeHalfExtents: { x: 1.15, y: 0.2, z: 0.9 },
    damage: {
      amount: 60,
      knockbackSpeed: 6.5,
      knockbackUp: 2.0,
      cooldown: DEFAULT_HAZARD_DAMAGE_COOLDOWN,
      interruptsParkour: true,
    },
    reset: { resetOnCheckpoint: true, reusable: true },
  };
}

export function createPendulumPassagePreset(
  id: string,
  position: Vec3,
  zone = 'Shadow Forest'
): PendulumDefinition {
  return {
    id,
    type: 'pendulum',
    zone,
    label: 'Swinging Blade Pendulum',
    position,
    orientationYaw: 0,
    traversalCapacity: 'SINGLE_PLAYER',
    startActive: true,
    activationRadius: DEFAULT_HAZARD_ACTIVATION_RADIUS,
    armLength: 4.2,
    maxAngle: 0.95,
    angularSpeed: 2.35,
    damping: 0,
    swingAxis: 'z',
    bobRadius: 0.55,
    bobHalfHeight: 0.72,
    pauseAtApex: 0.12,
    damage: {
      amount: 65,
      knockbackSpeed: 8.8,
      knockbackUp: 4.0,
      cooldown: DEFAULT_HAZARD_DAMAGE_COOLDOWN,
      interruptsParkour: true,
    },
    reset: { resetOnCheckpoint: true, reusable: true },
  };
}

export function createTimedSpikeCorridorPreset(
  id: string,
  position: Vec3,
  zone = 'Shadow Forest'
): FloorSpikesDefinition {
  return {
    id,
    type: 'floor_spikes',
    zone,
    label: 'Timed Floor Spikes',
    position,
    orientationYaw: 0,
    traversalCapacity: 'SINGLE_PLAYER',
    startActive: true,
    activationRadius: DEFAULT_HAZARD_ACTIVATION_RADIUS,
    footprintHalfExtents: { x: 1.1, z: 1.1 },
    spikeHeight: 1.25,
    hiddenDuration: 1.4,
    riseDuration: 0.18,
    activeDuration: 0.95,
    retractDuration: 0.35,
    damage: {
      amount: 70,
      knockbackSpeed: 4.5,
      knockbackUp: 5.5,
      cooldown: DEFAULT_HAZARD_DAMAGE_COOLDOWN,
      interruptsParkour: true,
    },
    reset: { resetOnCheckpoint: true, reusable: true },
  };
}

export function createRollingBoulderChasePreset(
  id: string,
  spawnPosition: Vec3,
  direction: Vec3 = { x: 0, y: 0, z: 1 },
  zone = 'Shadow Forest'
): RollingHazardDefinition {
  return {
    id,
    type: 'rolling_hazard',
    zone,
    label: 'Rolling Stone Boulder',
    position: { ...spawnPosition },
    spawnPosition: { ...spawnPosition },
    orientationYaw: 0,
    traversalCapacity: 'MULTI_PLAYER',
    startActive: false,
    activationRadius: 64,
    variant: 'boulder',
    direction,
    acceleration: 6.5,
    maxSpeed: 11.5,
    radius: 1.15,
    halfWidth: 1.15,
    maxTravelDistance: 42.0,
    respawnDelay: 2.2,
    damage: {
      amount: 120,
      lethal: true,
      knockbackSpeed: 11.0,
      knockbackUp: 5.2,
      cooldown: 1.0,
      interruptsParkour: true,
    },
    reset: { resetOnCheckpoint: true, reusable: true },
  };
}

export function createCrushingWallPassagePreset(
  id: string,
  position: Vec3,
  zone = 'Shadow Forest'
): CrusherDefinition {
  return {
    id,
    type: 'crusher',
    zone,
    label: 'Crushing Stone Wall',
    position,
    orientationYaw: 0,
    traversalCapacity: 'SINGLE_PLAYER',
    startActive: true,
    activationRadius: DEFAULT_HAZARD_ACTIVATION_RADIUS,
    variant: 'wall',
    moveAxis: { x: 1, y: 0, z: 0 },
    travelRange: 2.2,
    crushSpeed: 7.4,
    recoverSpeed: 2.4,
    crushPauseDuration: 0.55,
    recoverPauseDuration: 0.85,
    blockHalfExtents: { x: 0.65, y: 2.2, z: 1.6 },
    damage: {
      amount: 95,
      lethal: true,
      knockbackSpeed: 6.8,
      knockbackUp: 2.5,
      cooldown: DEFAULT_HAZARD_DAMAGE_COOLDOWN,
      interruptsParkour: true,
    },
    reset: { resetOnCheckpoint: true, reusable: true },
  };
}

export function createCollapsingBridgePreset(
  id: string,
  position: Vec3,
  zone = 'Shadow Forest'
): PlatformDefinition {
  return {
    id,
    type: 'platform',
    zone,
    label: 'Collapsing Bridge Plank',
    position,
    orientationYaw: 0,
    traversalCapacity: 'SINGLE_PLAYER',
    startActive: true,
    activationRadius: DEFAULT_HAZARD_ACTIVATION_RADIUS,
    variant: 'collapsing_ledge',
    halfExtents: { x: 1.2, y: 0.2, z: 1.2 },
    waypoints: [{ ...position }],
    speed: 0,
    triggerDelay: 0.55,
    collapseDuration: 3.5,
    pauseAtWaypoint: 0,
    damage: {
      amount: 0,
      knockbackSpeed: 0,
      knockbackUp: 0,
      cooldown: DEFAULT_HAZARD_DAMAGE_COOLDOWN,
    },
    reset: { resetOnCheckpoint: true, reusable: true, autoResetDelay: 3.5 },
  };
}

export function createMovingPlatformGapPreset(
  id: string,
  startPos: Vec3,
  endPos: Vec3,
  zone = 'Shadow Forest'
): PlatformDefinition {
  return {
    id,
    type: 'platform',
    zone,
    label: 'Moving Timber Platform',
    position: { ...startPos },
    orientationYaw: 0,
    traversalCapacity: 'SINGLE_PLAYER',
    startActive: true,
    activationRadius: DEFAULT_HAZARD_ACTIVATION_RADIUS,
    variant: 'moving',
    halfExtents: { x: 1.35, y: 0.25, z: 1.35 },
    waypoints: [{ ...startPos }, { ...endPos }],
    speed: 3.2,
    triggerDelay: 0,
    collapseDuration: 0,
    pauseAtWaypoint: 0.75,
    damage: {
      amount: 0,
      knockbackSpeed: 0,
      knockbackUp: 0,
      cooldown: DEFAULT_HAZARD_DAMAGE_COOLDOWN,
    },
    reset: { resetOnCheckpoint: true, reusable: true },
  };
}

export function createTimedMechanicalGatePreset(
  id: string,
  position: Vec3,
  zone = 'Shadow Forest'
): MechanicalGateDefinition {
  return {
    id,
    type: 'mechanical_gate',
    zone,
    label: 'Narrow Timed Gate',
    position,
    orientationYaw: 0,
    traversalCapacity: 'SINGLE_PLAYER',
    startActive: true,
    activationRadius: DEFAULT_HAZARD_ACTIVATION_RADIUS,
    variant: 'timed_gate',
    halfExtents: { x: 1.3, y: 2.1, z: 0.28 },
    openOffset: { x: 0, y: 3.6, z: 0 },
    moveSpeed: 4.5,
    openDuration: 1.35,
    closeDelay: 1.8,
    autoCycle: true,
    damage: {
      amount: 0,
      knockbackSpeed: 0,
      knockbackUp: 0,
      cooldown: DEFAULT_HAZARD_DAMAGE_COOLDOWN,
    },
    reset: { resetOnCheckpoint: true, reusable: true },
  };
}

export function createCooperativeThreeSwitchGatePreset(
  id: string,
  position: Vec3,
  switchIds: readonly [string, string, string],
  zone = 'Shadow Forest'
): MechanicalGateDefinition {
  return {
    id,
    type: 'mechanical_gate',
    zone,
    label: 'Three-Hero Seal Gate',
    position,
    orientationYaw: 0,
    traversalCapacity: 'COOPERATIVE',
    startActive: false,
    activationRadius: DEFAULT_HAZARD_ACTIVATION_RADIUS,
    variant: 'mechanical_door',
    halfExtents: { x: 2.4, y: 2.8, z: 0.35 },
    openOffset: { x: 0, y: 4.6, z: 0 },
    moveSpeed: 2.6,
    openDuration: 0,
    closeDelay: 0,
    autoCycle: false,
    linkedMechanismIds: [...switchIds],
    requiredMechanismCount: 3,
    damage: {
      amount: 0,
      knockbackSpeed: 0,
      knockbackUp: 0,
      cooldown: DEFAULT_HAZARD_DAMAGE_COOLDOWN,
    },
    reset: { resetOnCheckpoint: true, reusable: true },
  };
}
