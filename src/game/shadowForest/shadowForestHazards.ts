import {
  createHazardInstance,
  stepHazardWorld,
  resetHazardsForCheckpoint,
  type HazardDefinition,
  type HazardEvent,
  type HazardInstance,
  type HazardObstacleEnv,
  type HazardPlayerProxy,
} from '../environmentalHazards';
import {
  createCollapsingBridgePreset,
  createCrushingWallPassagePreset,
  createMovingPlatformGapPreset,
  createNarrowHorizontalCutterPreset,
  createPendulumPassagePreset,
  createRollingBoulderChasePreset,
  createTimedMechanicalGatePreset,
  createTimedSpikeCorridorPreset,
  createVerticalCutterShaftPreset,
} from '../hazardPresets';
import type { BoxCollider } from '../types';

/**
 * Aurelion District 2: Shadow Forest (SF-4, Locations 1–5)
 * Authored Mechanical Traps & Environmental Hazards (SF-2 Engine)
 *
 * CRITICAL CO-OP INVARIANT:
 *   Every narrow precision hazard retains traversalCapacity: 'SINGLE_PLAYER'.
 *   Timing windows NEVER stretch when 3 players are connected.
 *   Only the wide rolling-log chute uses 'MULTI_PLAYER' with safe waiting alcoves.
 */

export function createShadowForestHazardDefinitions(): HazardDefinition[] {
  const defs: HazardDefinition[] = [
    // ---- Laringa's Trail: Collapsing timber planks & moving cliff stone slab ----
    createCollapsingBridgePreset(
      'hz_lt_collapse_1',
      { x: 549.0, y: 29.0, z: 30.0 },
      "Shadow Forest – Laringa's Trail"
    ),
    createMovingPlatformGapPreset(
      'hz_lt_moving_slab',
      { x: 636.2, y: 39.2, z: 30.0 },
      { x: 645.8, y: 38.0, z: 30.0 },
      "Shadow Forest – Laringa's Trail"
    ),

    // ---- Whispering Woods: Floor spikes threshold & rolling ancient log chute ----
    createTimedSpikeCorridorPreset(
      'hz_ww_spikes_1',
      { x: 758.0, y: 31.0, z: 15.0 },
      'Shadow Forest – Whispering Woods'
    ),
    {
      ...createRollingBoulderChasePreset(
        'hz_ww_rolling_log',
        { x: 855.0, y: 35.1, z: 26.0 },
        { x: -1, y: 0, z: 0 },
        'Shadow Forest – Whispering Woods'
      ),
      variant: 'log',
      label: 'Rolling Ancient Forest Log',
      startActive: true,
      maxTravelDistance: 36.0,
      radius: 0.95,
      halfWidth: 1.9,
      maxSpeed: 8.8,
      acceleration: 4.5,
      respawnDelay: 2.8,
      damage: {
        amount: 65,
        lethal: false,
        knockbackSpeed: 9.5,
        knockbackUp: 3.8,
        cooldown: 1.0,
        interruptsParkour: true,
      },
    },

    // ---- Fallen Tree Bridge: Collapsing rotten bark plank & counterweight pendulum ----
    {
      ...createCollapsingBridgePreset(
        'hz_ft_rotten_plank',
        { x: 966.0, y: 40.5, z: 26.0 },
        'Shadow Forest – Fallen Tree Bridge'
      ),
      label: 'Rotten Bark Bridge Plank',
    },
    {
      ...createPendulumPassagePreset(
        'hz_ft_pendulum_log',
        { x: 990.0, y: 47.6, z: 26.0 },
        'Shadow Forest – Fallen Tree Bridge'
      ),
      label: 'Swinging Ravine Counterweight',
      armLength: 4.4,
      swingAxis: 'x',
    },

    // ---- Hunter's Ruins — Trap Gauntlet Hall (Echoing Refs #10, #13, #16/#23!) ----
    // Safe waiting alcoves sit at x=1118..1123 (South) and x=1136..1141 (North).
    {
      ...createNarrowHorizontalCutterPreset(
        'hz_hr_hcutter_1',
        { x: 1113.0, y: 46.1, z: 24.0 },
        "Shadow Forest – Hunter's Ruins"
      ),
      axis: { x: 0, y: 0, z: 1 },
      travelDistance: 3.6,
      position: { x: 1113.0, y: 46.1, z: 22.2 },
    },
    createTimedSpikeCorridorPreset(
      'hz_hr_spikes_1',
      { x: 1126.0, y: 45.0, z: 24.0 },
      "Shadow Forest – Hunter's Ruins"
    ),
    {
      ...createPendulumPassagePreset(
        'hz_hr_pendulum_1',
        { x: 1129.5, y: 50.2, z: 24.0 },
        "Shadow Forest – Hunter's Ruins"
      ),
      swingAxis: 'x',
      armLength: 4.0,
      initialPhaseRad: 0.0,
    },
    {
      ...createPendulumPassagePreset(
        'hz_hr_pendulum_2',
        { x: 1133.5, y: 50.2, z: 24.0 },
        "Shadow Forest – Hunter's Ruins"
      ),
      swingAxis: 'x',
      armLength: 4.0,
      initialPhaseRad: Math.PI,
    },
    {
      ...createVerticalCutterShaftPreset(
        'hz_hr_vcutter_1',
        { x: 1143.0, y: 45.3, z: 24.0 },
        "Shadow Forest – Hunter's Ruins"
      ),
      travelDistance: 3.8,
    },
    {
      ...createCrushingWallPassagePreset(
        'hz_hr_crusher_1',
        { x: 1147.2, y: 47.2, z: 21.8 },
        "Shadow Forest – Hunter's Ruins"
      ),
      moveAxis: { x: 0, y: 0, z: 1 },
      travelRange: 2.1,
    },
    {
      ...createTimedMechanicalGatePreset(
        'hz_hr_timed_gate',
        { x: 1152.0, y: 47.1, z: 24.0 },
        "Shadow Forest – Hunter's Ruins"
      ),
      halfExtents: { x: 0.3, y: 2.2, z: 2.5 },
    },
  ];

  return defs;
}

export interface ShadowForestHazardSystem {
  instances: HazardInstance[];
  step: (
    dt: number,
    players: readonly HazardPlayerProxy[],
    env: HazardObstacleEnv
  ) => HazardEvent[];
  resetForCheckpoint: () => HazardEvent[];
  /** Query top Y of active SF-2 solid platforms (collapsing/moving slabs) at (x, z) */
  samplePlatformY: (x: number, currentY: number, z: number) => number | null;
  /** Returns closed/partially closed timed mechanical gate colliders for physics pushback */
  getActiveGateColliders: () => BoxCollider[];
}

export function createShadowForestHazardSystem(): ShadowForestHazardSystem {
  const defs = createShadowForestHazardDefinitions();
  const instances = defs.map((d) => createHazardInstance(d));
  const eventBuf: HazardEvent[] = [];

  return {
    instances,
    step: (dt, players, env) => {
      eventBuf.length = 0;
      return stepHazardWorld(instances, dt, players, env, eventBuf);
    },
    resetForCheckpoint: () => {
      eventBuf.length = 0;
      return resetHazardsForCheckpoint(instances, eventBuf);
    },
    samplePlatformY: (x, currentY, z) => {
      let best: number | null = null;
      for (let i = 0; i < instances.length; i++) {
        const inst = instances[i];
        if (inst.def.type !== 'platform') continue;
        if (inst.phase === 'collapsed' || inst.phase === 'hidden') continue;
        const hx = inst.def.halfExtents.x;
        const hy = inst.def.halfExtents.y;
        const hz = inst.def.halfExtents.z;
        if (x < inst.x - hx || x > inst.x + hx || z < inst.z - hz || z > inst.z + hz) continue;
        const topY = inst.y + hy;
        if (topY <= currentY + 0.72 && (best === null || topY > best)) {
          best = topY;
        }
      }
      return best;
    },
    getActiveGateColliders: () => {
      const boxes: BoxCollider[] = [];
      for (let i = 0; i < instances.length; i++) {
        const inst = instances[i];
        if (inst.def.type !== 'mechanical_gate') continue;
        if (inst.openFraction >= 0.78) continue;
        const he = inst.def.halfExtents;
        boxes.push({
          id: inst.def.id,
          minX: inst.x - he.x,
          maxX: inst.x + he.x,
          minY: inst.y - he.y,
          maxY: inst.y + he.y,
          minZ: inst.z - he.z,
          maxZ: inst.z + he.z,
          blocksCamera: true,
        });
      }
      return boxes;
    },
  };
}
