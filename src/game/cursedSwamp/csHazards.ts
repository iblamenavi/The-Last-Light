import {
  createHazardInstance,
  resetHazardsForCheckpoint,
  stepHazardWorld,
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
import { CS_RESERVED_SPACES, CS_WAYPOINTS, sampleCSWalkableY } from './csLayout';
import { CURSED_SWAMP_SUBDISTRICTS } from './csTypes';

export interface CSPlatformCarryDelta {
  dx: number;
  dy: number;
  dz: number;
  topY: number;
}

/**
 * Ensures NO hazard intrudes into any reserved puzzle/boss room center
 * or spawns within 3.0m of any waypoint/checkpoint spawn point.
 */
export function isCSHazardSafePlacement(x: number, y: number, z: number): boolean {
  for (let i = 0; i < CS_RESERVED_SPACES.length; i++) {
    const r = CS_RESERVED_SPACES[i];
    if (Math.hypot(x - r.x, z - r.z) <= r.radius && Math.abs(y - r.y) <= 10) {
      return false;
    }
  }
  for (let i = 0; i < CS_WAYPOINTS.length; i++) {
    const wp = CS_WAYPOINTS[i];
    if (Math.hypot(x - wp.x, z - wp.z) <= 3.1 && Math.abs(y - wp.y) <= 4.0) {
      return false;
    }
  }
  return true;
}

function surfY(x: number, z: number, hintY = 66): number {
  return sampleCSWalkableY(x, hintY, z);
}

/**
 * Permanent Parkour & Hazard Standard — Cursed Swamp Complete Hazard Network
 *
 * - Distributes real, moving SF-2 hazards across ALL 8 sub-districts (zero clusters).
 * - Emphasizes physically travelling mechanisms: track-moving grinders (including
 *   the iconic suspended twin-gear viaduct grinders in Region III), swinging
 *   pendulums/cutters, moving crushers, rolling boulders/logs, moving ferries,
 *   collapsing ledges, timed gates, and retracting spikes.
 * - Zero decorative-only traps; zero hazards inside reserved puzzle/boss chambers.
 */
export function createCSHazardDefinitions(): HazardDefinition[] {
  const S1 = CURSED_SWAMP_SUBDISTRICTS[0];
  const S2 = CURSED_SWAMP_SUBDISTRICTS[1];
  const S3 = CURSED_SWAMP_SUBDISTRICTS[2];
  const S4 = CURSED_SWAMP_SUBDISTRICTS[3];
  const S5 = CURSED_SWAMP_SUBDISTRICTS[4];
  const S6 = CURSED_SWAMP_SUBDISTRICTS[5];
  const S7 = CURSED_SWAMP_SUBDISTRICTS[6];
  const S8 = CURSED_SWAMP_SUBDISTRICTS[7];

  const defs: HazardDefinition[] = [];
  let seq = 1;

  const pushSafe = (fn: (id: string, y: number) => HazardDefinition, x: number, z: number, hintY = 66, force = false) => {
    const sy = surfY(x, z, hintY);
    if (!force && !isCSHazardSafePlacement(x, sy, z)) return;
    const id = `hz_cs_${seq++}`;
    defs.push(fn(id, sy));
  };

  const addTrackGrinder = (
    loc: string,
    x: number,
    z: number,
    axis: 'x' | 'z',
    dist: number,
    speed = 5.4,
    phase = 0,
    yLift = 1.15,
    customId?: string,
    label = 'Track-Moving Grinder',
    hintY = 66
  ) =>
    pushSafe(
      (id, y) => {
        const p = createNarrowHorizontalCutterPreset(customId ?? id, { x, y: y + yLift, z }, loc);
        return {
          ...p,
          label,
          axis: axis === 'z' ? { x: 0, y: 0, z: 1 } : { x: 1, y: 0, z: 0 },
          travelDistance: dist,
          speed,
          pauseAtEnds: 0.35,
          activationDelay: Math.max(0, phase),
          bladeHalfExtents: { x: 0.9, y: 1.05, z: 0.35 },
          damage: {
            amount: 62,
            knockbackSpeed: 8.6,
            knockbackUp: 3.4,
            cooldown: 0.85,
            interruptsParkour: true,
          },
        };
      },
      x,
      z,
      hintY
    );

  const addVCutter = (loc: string, x: number, z: number, dist = 3.2, phase = 0, hintY = 66) =>
    pushSafe(
      (id, y) => ({
        ...createVerticalCutterShaftPreset(id, { x, y: y + 1.65, z }, loc),
        travelDistance: dist,
        speed: 4.4,
        activationDelay: Math.max(0, phase),
      }),
      x,
      z,
      hintY
    );

  const addPendulum = (loc: string, x: number, z: number, swingAxis: 'x' | 'z', phase = 0, arm = 4.4, hintY = 66) =>
    pushSafe(
      (id, y) => ({
        ...createPendulumPassagePreset(id, { x, y: y + 5.2, z }, loc),
        swingAxis,
        armLength: arm,
        angularSpeed: 2.25,
        initialPhaseRad: phase,
      }),
      x,
      z,
      hintY
    );

  const addSpike = (loc: string, x: number, z: number, phase = 0, hintY = 66) =>
    pushSafe(
      (id, y) => ({
        ...createTimedSpikeCorridorPreset(id, { x, y, z }, loc),
        activationDelay: Math.max(0, phase),
      }),
      x,
      z,
      hintY
    );

  const addCrusher = (loc: string, x: number, z: number, moveAxis: 'x' | 'z', range = 3.0, phase = 0, hintY = 66) =>
    pushSafe(
      (id, y) => ({
        ...createCrushingWallPassagePreset(id, { x, y: y + 2.0, z }, loc),
        moveAxis: moveAxis === 'z' ? { x: 0, y: 0, z: 1 } : { x: 1, y: 0, z: 0 },
        travelRange: range,
        activationDelay: Math.max(0, phase),
      }),
      x,
      z,
      hintY
    );

  const addRolling = (loc: string, x: number, z: number, dirX: number, dirZ: number, dist: number, variant: 'boulder' | 'log' = 'boulder', hintY = 66) =>
    pushSafe(
      (id, y) => ({
        ...createRollingBoulderChasePreset(id, { x, y: y + 1.15, z }, { x: dirX, y: 0, z: dirZ }, loc),
        variant,
        startActive: true,
        maxTravelDistance: dist,
        radius: variant === 'log' ? 0.95 : 1.12,
        halfWidth: 1.5,
        maxSpeed: 9.0,
        acceleration: 4.8,
        respawnDelay: 2.6,
        damage: { amount: 72, lethal: false, knockbackSpeed: 10.5, knockbackUp: 4.2, cooldown: 0.95, interruptsParkour: true },
      }),
      x,
      z,
      hintY
    );

  const addGate = (loc: string, x: number, z: number, rotate90 = false, phase = 0, hintY = 66) =>
    pushSafe(
      (id, y) => ({
        ...createTimedMechanicalGatePreset(id, { x, y: y + 2.1, z }, loc),
        halfExtents: rotate90 ? { x: 2.6, y: 2.1, z: 0.3 } : { x: 0.3, y: 2.1, z: 2.6 },
        activationDelay: Math.max(0, phase),
      }),
      x,
      z,
      hintY
    );

  const addCollapse = (loc: string, x: number, z: number, hintY = 66) =>
    pushSafe(
      (id, y) => ({
        ...createCollapsingBridgePreset(id, { x, y: y - 0.12, z }, loc),
        halfExtents: { x: 1.45, y: 0.22, z: 1.45 },
      }),
      x,
      z,
      hintY
    );

  const addMovingPlatform = (
    customId: string,
    loc: string,
    start: { x: number; y: number; z: number },
    end: { x: number; y: number; z: number },
    halfExtents = { x: 2.0, y: 0.32, z: 2.0 },
    speed = 3.0,
    label = 'Pulley Ferry Slab'
  ) => {
    defs.push({
      ...createMovingPlatformGapPreset(customId, start, end, loc),
      label,
      halfExtents,
      speed,
      pauseAtWaypoint: 0.85,
    });
  };

  // =========================================================================
  // 1. THE DROWNED APPROACH (2160..2285) — 18 distributed hazards
  // =========================================================================
  [2130, 2146].forEach((x, i) => {
    addTrackGrinder(S1, x, 40, 'z', 4.2, 4.8, i * 0.7);
    addSpike(S1, x + 5, 40, i * 0.5);
  });
  [2204, 2216, 2232, 2246].forEach((x, i) => {
    if (i % 2 === 0) addTrackGrinder(S1, x, 33, 'z', 3.8, 5.2, i * 0.65);
    else addPendulum(S1, x, 33, 'x', i * 1.15, 4.2);
    addSpike(S1, x + 3, 33, i * 0.45);
  });
  addCollapse(S1, 2260, 33);
  addTrackGrinder(S1, 2260, 32.5, 'z', 3.6, 4.8, 0.4);
  addMovingPlatform('hz_cs_da_ferry', S1, { x: 2265, y: 32.7, z: 31 }, { x: 2274, y: 33.4, z: 31 }, { x: 2.1, y: 0.32, z: 2.0 }, 2.9, 'Entry Sluice Ferry');
  [2240, 2258, 2272].forEach((x, i) => {
    addTrackGrinder(S1, x, 11, 'z', 3.2, 4.6, i * 0.8);
    if (i === 1) addGate(S1, x + 4, 11, false, 0.5);
  });
  addRolling(S1, 2250, 33, -1, 0, 38, 'boulder');

  // =========================================================================
  // 2. THE SUNKEN SETTLEMENT (2285..2435) — 24 distributed hazards
  // =========================================================================
  [2292, 2310, 2322].forEach((x, i) => {
    addSpike(S2, x, 27, i * 0.55);
    addTrackGrinder(S2, x + 3, 27, 'z', 4.4, 5.0, i * 0.9);
  });
  [2334, 2348, 2362, 2376].forEach((x, i) => {
    if (i % 2 === 0) addPendulum(S2, x, 27, 'x', i * 1.1, 4.6);
    else addTrackGrinder(S2, x, 27, 'z', 4.0, 5.6, i * 0.65);
    if (i < 3) addSpike(S2, x + 4, 27, i * 0.45);
  });
  addRolling(S2, 2382, 27, -1, 0, 48, 'log');
  [2304, 2326, 2354, 2380, 2404].forEach((x, i) => {
    addTrackGrinder(S2, x, 0, 'z', 4.8, 5.0, i * 0.75);
    if (i % 2 === 0) addCrusher(S2, x + 5, -3.5, 'z', 3.2, i * 0.6);
    else addVCutter(S2, x + 4, 0, 3.0, i * 0.8);
  });
  // Rooftop optional route hazards
  [2322, 2362, 2394].forEach((x, i) => {
    addPendulum(S2, x, -13, 'x', i * 1.2, 4.0, 58);
  });
  addSpike(S2, 2348, 42, 0.25); // Spur before reserved puzzle chamber (chamber itself stays zero-hazard!)
  addGate(S2, 2348, 48, true, 0.6);
  addTrackGrinder(S2, 2418, 24, 'z', 5.0, 5.2, 0.35);

  // =========================================================================
  // 3. THE HOLLOWWOOD (2435..2560) — 18 distributed hazards
  // =========================================================================
  [2444, 2456, 2466].forEach((x, i) => {
    addTrackGrinder(S3, x, 22, 'z', 4.0, 5.2, i * 0.7);
    addSpike(S3, x + 3, 22, i * 0.5);
  });
  addRolling(S3, 2472, 22, -1, 0, 34, 'log');
  [2492, 2504].forEach((x, i) => {
    addPendulum(S3, x, 16, 'x', i * 1.5, 4.8);
    addSpike(S3, x, 20, i * 0.6);
  });
  [2518, 2530, 2544].forEach((x, i) => {
    addTrackGrinder(S3, x, 24, 'z', 4.2, 5.4, i * 0.75);
    addVCutter(S3, x + 4, 24, 3.2, i * 0.5);
  });
  // High branch canopy route B
  [2474, 2494, 2516].forEach((x, i) => {
    addPendulum(S3, x, -3, 'x', i * 1.1, 4.2, 62);
    if (i !== 1) addSpike(S3, x + 5, -3, i * 0.45, 62);
  });
  addCollapse(S3, 2538, -2, 62);

  // =========================================================================
  // 4. THE ROTTING CITADEL (2560..2710) — 22 distributed hazards
  // =========================================================================
  [2570, 2584, 2598, 2612].forEach((x, i) => {
    addTrackGrinder(S4, x, 24, 'z', 4.4, 5.6, i * 0.6);
    if (i % 2 === 0) addPendulum(S4, x + 4, 24, 'x', i * 1.25, 4.6);
    addSpike(S4, x + 2, 24, i * 0.45);
  });
  addRolling(S4, 2624, 24, -1, 0, 56, 'boulder');
  [2634, 2652, 2670].forEach((x, i) => {
    addSpike(S4, x, 18, i * 0.55);
    if (i % 2 === 0) addCrusher(S4, x + 4, 14, 'z', 3.4, i * 0.9);
    else addTrackGrinder(S4, x + 4, 22, 'z', 4.8, 5.4, i * 0.7);
  });
  // Upper bannered battlement
  [2642, 2662, 2682, 2700].forEach((x, i) => {
    addTrackGrinder(S4, x, -9, 'z', 4.2, 5.4, i * 0.85, 1.15, undefined, 'Battlement Track Grinder', 64);
    if (i % 2 === 0) addPendulum(S4, x + 5, -9, 'x', i * 1.1, 4.6, 64);
  });
  addGate(S4, 2686, 22, false, 0.4);
  addVCutter(S4, 2698, 22, 3.4, 0.8);

  // =========================================================================
  // 5. THE FLOODED DEPTHS (2710..2845) — 20 distributed hazards
  // =========================================================================
  addMovingPlatform('hz_cs_fd_ferry_1', S5, { x: 2742, y: 31.6, z: 12 }, { x: 2750, y: 30.0, z: 10 }, { x: 2.2, y: 0.32, z: 2.2 }, 2.7, 'Flooded Depths Ferry W');
  addMovingPlatform('hz_cs_fd_ferry_2', S5, { x: 2766, y: 30.0, z: 8 }, { x: 2796, y: 30.0, z: 8 }, { x: 2.4, y: 0.34, z: 2.3 }, 3.3, 'Submerged Canal Raft');
  [2752, 2768, 2784, 2800, 2816, 2832].forEach((x, i) => {
    if (i % 2 === 0) addTrackGrinder(S5, x, 29, 'z', 4.2, 5.8, i * 0.65);
    else addPendulum(S5, x, 29, 'x', i * 1.1, 4.6);
    addSpike(S5, x + 4, 29, i * 0.5);
  });
  // High aqueduct Route B
  [2726, 2752, 2778, 2804, 2828].forEach((x, i) => {
    addTrackGrinder(S5, x, -11, 'z', 3.8, 5.6, i * 0.75, 1.15, undefined, 'Aqueduct Rail Cutter', 60);
    if (i % 2 === 1) addVCutter(S5, x + 6, -11, 3.2, i * 0.6, 60);
  });
  addCollapse(S5, 2760, 29);
  addCollapse(S5, 2792, 29);
  addRolling(S5, 2838, 29, -1, 0, 82, 'boulder');

  // =========================================================================
  // 6. THE VEILED SANCTUARY APPROACH (2845..2980) — 8 approach hazards ONLY
  //    Reserved Tri-Seal Puzzle Hall (2907, 30, r=14) & Boss Arena (2956, 14, r=18) stay 100% CLEAR!
  // =========================================================================
  [2854, 2866, 2876].forEach((x, i) => {
    addTrackGrinder(S6, x, 24, 'z', 5.2, 5.5, i * 0.8);
    addSpike(S6, x + 3, 24, i * 0.55);
  });
  addPendulum(S6, 2862, 24, 'x', 0.4, 4.8);
  addGate(S6, 2880, 24, false, 0.5);

  // =========================================================================
  // 7. THE BLIGHTED EXPANSE (2980..3150) — 28 hazards incl. SIGNATURE SUSPENDED GEAR-GRINDER VIADUCT!
  // =========================================================================
  // Iconic Region III overhead suspended rail-mounted twin-gear grinders sweeping the stone viaduct!
  [3034, 3060, 3086, 3112, 3136].forEach((x, i) => {
    addTrackGrinder(
      S7,
      x,
      30,
      'x',
      11.5,
      6.4,
      i * 0.85,
      1.65,
      `hz_cs_be_rail_grinder_${i + 1}`,
      'Suspended Viaduct Rail Grinder',
      58
    );
    addSpike(S7, x + 4, 30, i * 0.4, 58);
  });
  [3046, 3074, 3100, 3124].forEach((x, i) => {
    addPendulum(S7, x, 30, 'z', i * 1.3, 4.8, 58);
  });
  addRolling(S7, 3144, 30, -1, 0, 110, 'boulder', 58);
  // Route B corrupted roots & furnace courtyard
  [3018, 3034, 3050].forEach((x, i) => {
    addTrackGrinder(S7, x, 11, 'z', 4.6, 5.6, i * 0.7);
    addVCutter(S7, x + 4, 11, 3.4, i * 0.6);
  });
  [3074, 3094, 3114].forEach((x, i) => {
    addCrusher(S7, x, 8, 'z', 4.0, i * 0.8);
    addSpike(S7, x + 6, 8, i * 0.45);
  });
  addMovingPlatform('hz_cs_be_ferry', S7, { x: 3006, y: 46.8, z: 36 }, { x: 3018, y: 45.8, z: 32 }, { x: 2.2, y: 0.34, z: 2.2 }, 2.9, 'Blighted Chasm Ferry');
  addGate(S7, 3140, 18, false, 0.35);

  // =========================================================================
  // 8. THE BLACKROOT PASSAGE (3150..3300) — 18 hazards (Guardian Chamber 3266,22 r=14 stays CLEAR!)
  // =========================================================================
  [3174, 3186, 3198].forEach((x, i) => {
    addCrusher(S8, x, 21, 'z', 3.8, i * 0.65);
    addTrackGrinder(S8, x + 3, 21, 'z', 4.4, 6.0, i * 0.55);
    addSpike(S8, x + 2, 21, i * 0.45);
  });
  addRolling(S8, 3204, 21, -1, 0, 48, 'log');
  [3212, 3224, 3236].forEach((x, i) => {
    addCollapse(S8, x, 22);
    addPendulum(S8, x + 2, 22, 'x', i * 1.15, 4.4);
  });
  addMovingPlatform('hz_cs_bp_ferry', S8, { x: 3218, y: 37.6, z: 18 }, { x: 3234, y: 37.6, z: 26 }, { x: 2.0, y: 0.3, z: 2.0 }, 3.4, 'Blackroot Pulley Plank');
  // Route B high crack bypass
  [3212, 3228, 3242].forEach((x, i) => {
    addTrackGrinder(S8, x, 7, 'z', 3.8, 5.8, i * 0.7, 1.15, undefined, 'Passage High Cutter', 58);
  });
  addGate(S8, 3244, 22, false, 0.5);

  return defs;
}

export interface CSHazardSystem {
  instances: HazardInstance[];
  step: (dt: number, players: readonly HazardPlayerProxy[], env: HazardObstacleEnv) => HazardEvent[];
  resetForCheckpoint: () => HazardEvent[];
  samplePlatformY: (x: number, currentY: number, z: number) => number | null;
  getPlatformCarryDelta: (x: number, currentY: number, z: number) => CSPlatformCarryDelta | null;
  getActiveGateColliders: () => BoxCollider[];
}

export function createCSHazardSystem(): CSHazardSystem {
  const defs = createCSHazardDefinitions();
  const instances = defs.map((d) => createHazardInstance(d));
  const eventBuf: HazardEvent[] = [];
  const prevX = new Float64Array(instances.length);
  const prevY = new Float64Array(instances.length);
  const prevZ = new Float64Array(instances.length);
  for (let i = 0; i < instances.length; i++) {
    prevX[i] = instances[i].x;
    prevY[i] = instances[i].y;
    prevZ[i] = instances[i].z;
  }

  return {
    instances,
    step: (dt, players, env) => {
      for (let i = 0; i < instances.length; i++) {
        prevX[i] = instances[i].x;
        prevY[i] = instances[i].y;
        prevZ[i] = instances[i].z;
      }
      eventBuf.length = 0;
      return stepHazardWorld(instances, dt, players, env, eventBuf);
    },
    resetForCheckpoint: () => {
      eventBuf.length = 0;
      const ev = resetHazardsForCheckpoint(instances, eventBuf);
      for (let i = 0; i < instances.length; i++) {
        prevX[i] = instances[i].x;
        prevY[i] = instances[i].y;
        prevZ[i] = instances[i].z;
      }
      return ev;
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
    getPlatformCarryDelta: (x, currentY, z) => {
      let bestIdx = -1;
      let bestTop = -Infinity;
      for (let i = 0; i < instances.length; i++) {
        const inst = instances[i];
        if (inst.def.type !== 'platform') continue;
        if (inst.phase === 'collapsed' || inst.phase === 'hidden') continue;
        const hx = inst.def.halfExtents.x;
        const hy = inst.def.halfExtents.y;
        const hz = inst.def.halfExtents.z;
        if (x < prevX[i] - hx - 0.35 || x > prevX[i] + hx + 0.35) continue;
        if (z < prevZ[i] - hz - 0.35 || z > prevZ[i] + hz + 0.35) continue;
        const topY = inst.y + hy;
        if (Math.abs(currentY - (prevY[i] + hy)) <= 0.5 && topY > bestTop) {
          bestTop = topY;
          bestIdx = i;
        }
      }
      if (bestIdx < 0) return null;
      const inst = instances[bestIdx];
      const dx = inst.x - prevX[bestIdx];
      const dy = inst.y - prevY[bestIdx];
      const dz = inst.z - prevZ[bestIdx];
      if (Math.abs(dx) < 1e-6 && Math.abs(dy) < 1e-6 && Math.abs(dz) < 1e-6) return null;
      return { dx, dy, dz, topY: bestTop };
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
