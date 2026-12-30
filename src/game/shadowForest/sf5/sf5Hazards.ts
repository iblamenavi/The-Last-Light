import {
  createHazardInstance,
  resetHazardsForCheckpoint,
  stepHazardWorld,
  type HazardDefinition,
  type HazardEvent,
  type HazardInstance,
  type HazardObstacleEnv,
  type HazardPlayerProxy,
} from '../../environmentalHazards';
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
} from '../../hazardPresets';
import type { BoxCollider } from '../../types';
import { SF5_WAYPOINTS, sampleSF5WalkableY } from './sf5Layout';

const ALTAR_CENTER = { x: 1504, y: 38, z: 0 };
const CROWN_CENTER = { x: 2024, y: 76, z: 24 };

function isSafePlacement(x: number, y: number, z: number): boolean {
  // Never intrude on reserved Altar Chamber or Heartwood Crown sanctuaries
  if (Math.hypot(x - ALTAR_CENTER.x, z - ALTAR_CENTER.z) <= 13.0 && Math.abs(y - ALTAR_CENTER.y) <= 9.0) {
    return false;
  }
  if (Math.hypot(x - CROWN_CENTER.x, z - CROWN_CENTER.z) <= 13.0 && Math.abs(y - CROWN_CENTER.y) <= 9.0) {
    return false;
  }
  // Keep every spawn / checkpoint waypoint safe with >= 2.8m clearance
  for (let i = 0; i < SF5_WAYPOINTS.length; i++) {
    const wp = SF5_WAYPOINTS[i];
    if (Math.hypot(x - wp.x, z - wp.z) <= 2.9 && Math.abs(y - wp.y) < 3.6) {
      return false;
    }
  }
  return true;
}

function surfY(x: number, z: number, hintY = 95): number {
  return sampleSF5WalkableY(x, hintY, z);
}

/**
 * Generates the complete SF-5 hazard roster:
 * - Preserves ALL 22 original SF-5 hazard IDs verbatim.
 * - Expands active deterministic SF-2 hazards ~8.5–9x (target ~188 traps)
 *   across all five deep Shadow Forest locations to match SF-5.2 density.
 * - Keeps reserved Altar Chamber & Heartwood Crown centers strictly zero-hazard.
 */
export function createSF5HazardDefinitions(): HazardDefinition[] {
  const defs: HazardDefinition[] = [
    // ---- ORIGINAL 22 PRESERVED SF-5 HAZARDS ----
    // 6. HUNTER'S RUINS (DEEP INTERIOR) — 7 original
    createTimedSpikeCorridorPreset('hz_sf5_hr_spikes_1', { x: 1254.0, y: 40.32, z: 16.6 }, "Shadow Forest – Hunter's Ruins (Deep Interior)"),
    { ...createNarrowHorizontalCutterPreset('hz_sf5_hr_hcutter_1', { x: 1264.0, y: 40.6, z: 14.8 }, "Shadow Forest – Hunter's Ruins (Deep Interior)"), axis: { x: 0, y: 0, z: 1 }, travelDistance: 3.6 },
    { ...createPendulumPassagePreset('hz_sf5_hr_pendulum_1', { x: 1319.5, y: 44.8, z: 42.6 }, "Shadow Forest – Hunter's Ruins (Deep Interior)"), swingAxis: 'x', armLength: 4.2, initialPhaseRad: 0.0 },
    { ...createPendulumPassagePreset('hz_sf5_hr_pendulum_2', { x: 1332.5, y: 44.8, z: 42.6 }, "Shadow Forest – Hunter's Ruins (Deep Interior)"), swingAxis: 'x', armLength: 4.2, initialPhaseRad: Math.PI },
    { ...createCollapsingBridgePreset('hz_sf5_hr_collapse_1', { x: 1340.4, y: 39.4, z: 42.6 }, "Shadow Forest – Hunter's Ruins (Deep Interior)"), label: 'Swinging Cloister Rotten Plank' },
    { ...createVerticalCutterShaftPreset('hz_sf5_hr_vcutter_1', { x: 1348.5, y: 40.2, z: 42.6 }, "Shadow Forest – Hunter's Ruins (Deep Interior)"), travelDistance: 3.4 },
    { ...createTimedMechanicalGatePreset('hz_sf5_hr_gate_1', { x: 1358.0, y: 44.01, z: 42.6 }, "Shadow Forest – Hunter's Ruins (Deep Interior)"), halfExtents: { x: 0.3, y: 2.1, z: 2.6 } },
    // 7. FORGOTTEN SHRINE — 3 original
    { ...createCrushingWallPassagePreset('hz_sf5_fs_crusher_1', { x: 1461.0, y: 38.2, z: -4.5 }, 'Shadow Forest – Forgotten Shrine'), moveAxis: { x: 0, y: 0, z: 1 }, travelRange: 3.0 },
    createTimedSpikeCorridorPreset('hz_sf5_fs_spikes_1', { x: 1461.0, y: 36.0, z: 5.5 }, 'Shadow Forest – Forgotten Shrine'),
    { ...createPendulumPassagePreset('hz_sf5_fs_pendulum_1', { x: 1566.0, y: 53.0, z: 9.2 }, 'Shadow Forest – Forgotten Shrine'), swingAxis: 'x', armLength: 4.2 },
    // 8. BLACKWATER CLEARING — 4 original
    { ...createCollapsingBridgePreset('hz_sf5_bc_collapse_1', { x: 1648.4, y: 27.3, z: 33.5 }, 'Shadow Forest – Blackwater Clearing'), label: 'Submerged Rotten Dock Plank' },
    { ...createMovingPlatformGapPreset('hz_sf5_bc_moving_1', { x: 1655.5, y: 27.15, z: 26.8 }, { x: 1655.5, y: 27.15, z: 18.2 }, 'Shadow Forest – Blackwater Clearing'), label: 'Blackwater Ferry Stone Slab', halfExtents: { x: 1.6, y: 0.25, z: 1.5 }, speed: 2.8, pauseAtWaypoint: 1.0 },
    { ...createNarrowHorizontalCutterPreset('hz_sf5_bc_hcutter_1', { x: 1684.0, y: 29.85, z: 3.6 }, 'Shadow Forest – Blackwater Clearing'), axis: { x: 0, y: 0, z: 1 }, travelDistance: 3.8 },
    { ...createRollingBoulderChasePreset('hz_sf5_bc_boulder_1', { x: 1744.0, y: 44.5, z: 5.0 }, { x: -1, y: 0, z: 0 }, 'Shadow Forest – Blackwater Clearing'), variant: 'boulder', label: 'Mossy Cascade Rolling Boulder', startActive: true, maxTravelDistance: 33.0, radius: 1.15, halfWidth: 1.4, maxSpeed: 9.2, acceleration: 4.8, respawnDelay: 2.8, damage: { amount: 75, lethal: false, knockbackSpeed: 10.5, knockbackUp: 4.4, cooldown: 1.0, interruptsParkour: true } },
    // 9. CANOPY WALK — 4 original
    { ...createVerticalCutterShaftPreset('hz_sf5_cw_vcutter_1', { x: 1806.0, y: 56.6, z: 40.0 }, 'Shadow Forest – Canopy Walk'), travelDistance: 3.2 },
    { ...createMovingPlatformGapPreset('hz_sf5_cw_moving_1', { x: 1824.4, y: 56.9, z: 44.0 }, { x: 1833.8, y: 57.75, z: 44.0 }, 'Shadow Forest – Canopy Walk'), label: 'Canopy Rope Pulley Basket', halfExtents: { x: 1.6, y: 0.25, z: 1.6 }, speed: 3.0, pauseAtWaypoint: 0.9 },
    { ...createPendulumPassagePreset('hz_sf5_cw_pendulum_1', { x: 1855.0, y: 65.0, z: 24.0 }, 'Shadow Forest – Canopy Walk'), swingAxis: 'z', armLength: 4.2 },
    createTimedSpikeCorridorPreset('hz_sf5_cw_spikes_1', { x: 1896.0, y: 62.53, z: 4.6 }, 'Shadow Forest – Canopy Walk'),
    // 10. HEARTWOOD CHAMBER — 4 original
    createTimedSpikeCorridorPreset('hz_sf5_hw_spikes_1', { x: 2002.0, y: 53.12, z: 39.0 }, 'Shadow Forest – Heartwood Chamber'),
    { ...createPendulumPassagePreset('hz_sf5_hw_pendulum_1', { x: 2044.0, y: 64.8, z: 26.5 }, 'Shadow Forest – Heartwood Chamber'), swingAxis: 'z', armLength: 4.1, initialPhaseRad: 0.0 },
    { ...createPendulumPassagePreset('hz_sf5_hw_pendulum_2', { x: 2044.0, y: 66.1, z: 19.0 }, 'Shadow Forest – Heartwood Chamber'), swingAxis: 'z', armLength: 4.1, initialPhaseRad: Math.PI },
    { ...createCrushingWallPassagePreset('hz_sf5_hw_crusher_1', { x: 2028.0, y: 66.2, z: 2.0 }, 'Shadow Forest – Heartwood Chamber'), moveAxis: { x: 0, y: 0, z: 1 }, travelRange: 3.6 },
  ];

  // ---- SF-5.2 EXTREME TRAP DENSITY EXPANSION (~168 additional traps -> ~190 total!) ----
  let seq = 1;
  const pushSafe = (fn: (id: string, y: number) => HazardDefinition, x: number, z: number, hintY = 95, yOffset = 0) => {
    const sy = surfY(x, z, hintY);
    if (!isSafePlacement(x, sy, z)) return;
    const id = `hz_sf5_x_${seq++}`;
    defs.push(fn(id, sy + yOffset));
  };

  // --- Helper builders with staggered activationDelay for fair yet intense gauntlets ---
  const addSpike = (loc: string, x: number, z: number, phase = 0, hintY = 95) =>
    pushSafe((id, y) => {
      const p = createTimedSpikeCorridorPreset(id, { x, y, z }, loc);
      return { ...p, activationDelay: Math.max(0, phase) };
    }, x, z, hintY);

  const addHCutter = (loc: string, x: number, z: number, axis: 'x' | 'z', dist: number, phase = 0, hintY = 95) =>
    pushSafe((id, y) => {
      const p = createNarrowHorizontalCutterPreset(id, { x, y: y + 1.05, z }, loc);
      return {
        ...p,
        axis: axis === 'z' ? { x: 0, y: 0, z: 1 } : { x: 1, y: 0, z: 0 },
        travelDistance: dist,
        activationDelay: Math.max(0, phase),
      };
    }, x, z, hintY);

  const addVCutter = (loc: string, x: number, z: number, dist = 3.2, phase = 0, hintY = 95) =>
    pushSafe((id, y) => {
      const p = createVerticalCutterShaftPreset(id, { x, y: y + 1.6, z }, loc);
      return { ...p, travelDistance: dist, activationDelay: Math.max(0, phase) };
    }, x, z, hintY);

  const addPendulum = (loc: string, x: number, z: number, swingAxis: 'x' | 'z', phase = 0, arm = 4.2, hintY = 95) =>
    pushSafe((id, y) => ({
      ...createPendulumPassagePreset(id, { x, y: y + 5.2, z }, loc),
      swingAxis,
      armLength: arm,
      initialPhaseRad: phase,
    }), x, z, hintY);

  const addCrusher = (loc: string, x: number, z: number, moveAxis: 'x' | 'z', range = 2.8, phase = 0, hintY = 95) =>
    pushSafe((id, y) => ({
      ...createCrushingWallPassagePreset(id, { x, y: y + 2.0, z }, loc),
      moveAxis: moveAxis === 'z' ? { x: 0, y: 0, z: 1 } : { x: 1, y: 0, z: 0 },
      travelRange: range,
      activationDelay: Math.max(0, phase),
    }), x, z, hintY);

  const addGate = (loc: string, x: number, z: number, rotate90 = false, phase = 0, hintY = 95) =>
    pushSafe((id, y) => ({
      ...createTimedMechanicalGatePreset(id, { x, y: y + 2.2, z }, loc),
      halfExtents: rotate90 ? { x: 2.6, y: 2.1, z: 0.3 } : { x: 0.3, y: 2.1, z: 2.6 },
      activationDelay: Math.max(0, phase),
    }), x, z, hintY);

  const addRolling = (loc: string, x: number, z: number, dirX: number, dirZ: number, dist: number, hintY = 95) =>
    pushSafe((id, y) => ({
      ...createRollingBoulderChasePreset(id, { x, y: y + 1.15, z }, { x: dirX, y: 0, z: dirZ }, loc),
      variant: 'log',
      maxTravelDistance: dist,
      startActive: true,
      radius: 0.95,
      halfWidth: 1.5,
      maxSpeed: 8.5,
      acceleration: 4.5,
      respawnDelay: 3.0,
    }), x, z, hintY);

  // =========================================================================
  // 6. HUNTER'S RUINS (DEEP INTERIOR) — ~42 total (7 original + ~35)
  // =========================================================================
  const L6 = "Shadow Forest – Hunter's Ruins (Deep Interior)";
  [1228, 1235, 1240].forEach((x, i) => {
    addSpike(L6, x, 34.4, i * 0.6);
    if (i < 2) addHCutter(L6, x + 2.5, 33.4, 'z', 3.4, i * 0.8);
  });
  [27, 22, 19].forEach((z, i) => {
    if (i !== 1) addSpike(L6, 1239, z, i * 0.5);
    if (i === 1) addPendulum(L6, 1239, z, 'z', 1.1, 4.0);
  });
  [1248, 1256, 1264, 1272].forEach((x, i) => {
    addSpike(L6, x, 16.6, i * 0.45);
    addVCutter(L6, x + 3.0, 16.6, 3.0, i * 0.7);
  });
  addCrusher(L6, 1252, 14.2, 'z', 2.6, 0.4);
  addCrusher(L6, 1269.5, 18.9, 'z', 2.6, 1.8);
  [1254, 1266].forEach((x, i) => addHCutter(L6, x, 22.0, 'z', 2.2, i * 0.9, 48));
  [29, 34.5, 40].forEach((z, i) => {
    addSpike(L6, 1309, z, i * 0.5);
    if (i % 2 === 0) addPendulum(L6, 1309, z + 1.5, 'z', i * 1.2, 4.1);
  });
  [1317, 1327, 1335].forEach((x, i) => {
    addSpike(L6, x, 42.6, i * 0.55);
    if (i !== 1) addHCutter(L6, x + 2.0, 41.2, 'z', 3.4, i * 1.1);
  });
  [1345, 1353.5, 1362].forEach((x, i) => addSpike(L6, x, 42.6, i * 0.6));
  addPendulum(L6, 1353, 42.6, 'x', Math.PI * 0.5, 4.0);
  [36, 30, 25].forEach((z, i) => addHCutter(L6, 1375, z, 'x', 3.2, i * 0.75));
  [1384, 1392, 1398].forEach((x, i) => {
    addSpike(L6, x, 21.8, i * 0.55);
    if (i === 1) addGate(L6, x + 2.5, 21.8, false, 0.8);
  });

  // =========================================================================
  // 7. FORGOTTEN SHRINE — ~40 total (3 original + ~37) — Altar 1504,0 r=13m ZERO!
  // =========================================================================
  const L7 = 'Shadow Forest – Forgotten Shrine';
  [1405, 1416, 1423, 1429].forEach((x, i) => {
    addSpike(L7, x, 19.2, i * 0.5);
    if (i % 2 === 0) addPendulum(L7, x + 2.0, 19.2, 'x', i * 1.1, 4.3);
    else addVCutter(L7, x + 2.0, 19.2, 3.2, i * 0.7);
  });
  addRolling(L7, 1430, 19.2, -1, 0, 26);
  [11.5, 6.5, 2.0].forEach((z, i) => {
    addSpike(L7, 1433, z, i * 0.5);
    if (i % 2 === 0) addHCutter(L7, 1433, z - 1.5, 'x', 3.4, i * 0.9);
  });
  [1444, 1455, 1467, 1479].forEach((x, i) => {
    addSpike(L7, x, -4.5, i * 0.45);
    if (i % 2 === 1) addSpike(L7, x, 5.5, (i + 1) * 0.45);
    if (i % 2 === 0) addPendulum(L7, x + 2.5, 0.5, 'x', i * 1.3, 4.4);
    else addHCutter(L7, x + 1.5, -2.5, 'z', 3.6, i * 0.8);
  });
  addGate(L7, 1478, 0.5, false, 0.4);
  [1454, 1468].forEach((x, i) => addVCutter(L7, x, 9.7, 2.8, i * 0.8, 48));
  [1535, 1541].forEach((x, i) => addHCutter(L7, x, 24.0, 'z', 3.0, i * 1.1));
  [17, 11].forEach((z, i) => addPendulum(L7, 1542, z, 'z', i * 1.5, 4.0));
  [1557, 1569, 1576].forEach((x, i) => {
    addSpike(L7, x, 9.2, i * 0.5);
    if (i !== 1) addHCutter(L7, x + 2.0, 8.2, 'z', 3.2, i * 0.8);
  });

  // =========================================================================
  // 8. BLACKWATER CLEARING — ~34 total (4 original + ~30)
  // =========================================================================
  const L8 = 'Shadow Forest – Blackwater Clearing';
  [1586, 1594, 1602, 1609].forEach((x, i) => {
    addSpike(L8, x, 13.5, i * 0.5);
    if (i % 2 === 0) addHCutter(L8, x + 2.0, 12.2, 'z', 3.6, i * 0.7);
  });
  [1631, 1639].forEach((x, i) => addSpike(L8, x, 34.5, i * 0.55));
  addPendulum(L8, 1635, 34.5, 'x', 0.3, 4.0);
  [1676, 1689, 1697, 1705].forEach((x, i) => {
    addSpike(L8, x, i < 2 ? 5.2 : 4.4, i * 0.45);
    if (i % 2 === 0) addPendulum(L8, x + 2.0, 4.8, 'x', i * 1.15, 4.0);
    else addVCutter(L8, x + 2.0, 4.8, 3.0, i * 0.65);
  });
  [1717, 1726, 1735, 1741].forEach((x, i) => {
    if (i % 2 === 0) addSpike(L8, x, 5.0, i * 0.55);
    if (i % 2 === 1) addCrusher(L8, x, 2.2, 'z', 2.8, i * 0.9);
  });
  [9, 16, 22].forEach((z, i) => addHCutter(L8, 1753, z, 'x', 3.4, i * 0.75));

  // =========================================================================
  // 9. CANOPY WALK — ~42 total (4 original + ~38)
  // =========================================================================
  const L9 = 'Shadow Forest – Canopy Walk';
  [1776, 1783].forEach((x, i) => addSpike(L9, x, 27.0, i * 0.55));
  addPendulum(L9, 1780, 27.0, 'x', 0.2, 4.2);
  [1790, 1796, 1802, 1809].forEach((x, i) => {
    addSpike(L9, x, 39.0, i * 0.45);
    if (i % 2 === 0) addPendulum(L9, x + 1.5, 39.0, 'x', i * 1.25, 4.2);
    else addHCutter(L9, x + 1.5, 37.5, 'z', 3.6, i * 0.85);
  });
  addSpike(L9, 1841, 44.0, 0.2);
  addHCutter(L9, 1845, 42.5, 'z', 3.4, 0.5);
  [34, 28, 20, 13, 6].forEach((z, i) => {
    addSpike(L9, 1855, z, i * 0.45);
    if (i % 2 === 0) addPendulum(L9, 1855, z - 2.0, 'z', i * 1.15, 4.1);
    else addVCutter(L9, 1855, z - 2.0, 3.0, i * 0.65);
  });
  [1877, 1885, 1901, 1909].forEach((x, i) => {
    addSpike(L9, x, 4.6, i * 0.45);
    if (i % 2 === 0) addHCutter(L9, x + 2.0, 3.0, 'z', 3.4, i * 0.9);
    else addPendulum(L9, x + 2.0, 4.6, 'x', i * 1.4, 4.1);
  });
  addGate(L9, 1904, 4.6, false, 0.6);
  [10, 16, 22].forEach((z, i) => addSpike(L9, 1928, z, i * 0.5));
  addPendulum(L9, 1928, 13.0, 'z', 0.6, 4.2);

  // =========================================================================
  // 10. HEARTWOOD CHAMBER — ~38 total (4 original + ~34) — Crown 2024,24 r=13m ZERO!
  // =========================================================================
  const L10 = 'Shadow Forest – Heartwood Chamber';
  [1959, 1966, 1973].forEach((x, i) => {
    addSpike(L10, x, 24.0, i * 0.45);
    if (i % 2 === 0) addHCutter(L10, x + 2.0, 22.4, 'z', 3.6, i * 0.95);
    else addVCutter(L10, x + 2.0, 24.0, 3.2, i * 0.7);
  });
  [1990, 1997, 2008].forEach((x, i) => {
    addSpike(L10, x, 39.0, i * 0.55);
    if (i !== 1) addPendulum(L10, x + 1.5, 39.0, 'x', i * 1.2, 4.3);
  });
  [2020, 2030, 2040].forEach((x, i) => {
    addSpike(L10, x, 41.0, i * 0.48);
    if (i !== 1) addHCutter(L10, x + 1.5, 39.0, 'z', 3.8, i * 0.8);
  });
  [31, 22.5, 14].forEach((z, i) => {
    addSpike(L10, 2044, z, i * 0.5);
    if (i % 2 === 0) addVCutter(L10, 2044, z, 3.2, i * 0.8);
  });
  [2041, 2032, 2018].forEach((x, i) => {
    addSpike(L10, x, 6.5, i * 0.45);
    if (i % 2 === 0) addPendulum(L10, x - 1.5, 6.5, 'x', i * 1.25, 4.1);
  });
  addCrusher(L10, 2034, 2.0, 'z', 3.0, 0.7);
  addGate(L10, 2020, 6.5, false, 0.5);
  [8, 14, 18.5].forEach((z, i) => {
    addSpike(L10, 1998, z, i * 0.5);
    if (i === 1) addHCutter(L10, 1998, z, 'x', 3.4, 0.9);
  });

  return defs;
}

export interface PlatformCarryDelta {
  dx: number;
  dy: number;
  dz: number;
  topY: number;
}

export interface SF5HazardSystem {
  instances: HazardInstance[];
  step: (dt: number, players: readonly HazardPlayerProxy[], env: HazardObstacleEnv) => HazardEvent[];
  resetForCheckpoint: () => HazardEvent[];
  samplePlatformY: (x: number, currentY: number, z: number) => number | null;
  getPlatformCarryDelta: (x: number, currentY: number, z: number) => PlatformCarryDelta | null;
  getActiveGateColliders: () => BoxCollider[];
}

export function createSF5HazardSystem(): SF5HazardSystem {
  const defs = createSF5HazardDefinitions();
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
        if (Math.abs(currentY - (prevY[i] + hy)) <= 0.45 && topY > bestTop) {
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
