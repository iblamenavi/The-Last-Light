import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_HAZARD_AUTHORITY_VALIDATOR,
  HAZARD_FIXED_TICK_DT,
  activateHazardMechanism,
  createHazardInstance,
  deserializeHazardState,
  interruptParkourForHazard,
  resetHazardInstance,
  resetHazardsForCheckpoint,
  serializeHazardState,
  stepHazard,
  stepHazardWorld,
  sweepBoxVsCapsule,
  sweepSphereVsCapsule,
  validateHazardDefinition,
  type BladeCutterDefinition,
  type CrusherDefinition,
  type FloorSpikesDefinition,
  type HazardEvent,
  type HazardPlayerProxy,
  type MechanicalGateDefinition,
  type PendulumDefinition,
  type PlatformDefinition,
  type RollingHazardDefinition,
} from './environmentalHazards';
import {
  createCollapsingBridgePreset,
  createCooperativeThreeSwitchGatePreset,
  createCrushingWallPassagePreset,
  createMovingPlatformGapPreset,
  createNarrowHorizontalCutterPreset,
  createPendulumPassagePreset,
  createRollingBoulderChasePreset,
  createTimedMechanicalGatePreset,
  createTimedSpikeCorridorPreset,
  createVerticalCutterShaftPreset,
  DEFAULT_FALL_RULES,
  SHADOW_FOREST_FALL_RULES,
} from './hazardPresets';
import {
  DEFAULT_HAZARD_AUTHORITY_RULES,
  createLocalControlOwnership,
  createPlayerIdentity,
  validateCoopParty,
  type CoopGameplayEvent,
} from './coopFoundation';
import { createInitialParkourState, type ParkourMode } from './parkourTypes';
import type { BoxCollider } from './types';

function makePlayer(overrides: Partial<HazardPlayerProxy> = {}): HazardPlayerProxy {
  return {
    playerId: 'uid_laringa',
    heroId: 'laringa',
    x: 0,
    y: 0,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    grounded: true,
    hp: 320,
    maxHp: 320,
    alive: true,
    ...overrides,
  };
}

// ---------------------------------------------------------------------------
// 1. All Seven Trap Types & Configuration Validation
// ---------------------------------------------------------------------------

test('SF-2: horizontal and vertical blade cutters travel, pause, reverse, and hit reliably', () => {
  const horiz = createHazardInstance(createNarrowHorizontalCutterPreset('hc_1', { x: 0, y: 1, z: 0 }));
  const vert = createHazardInstance(createVerticalCutterShaftPreset('vc_1', { x: 0, y: 0, z: 0 }));
  assert.equal(horiz.traversalCapacity, 'SINGLE_PLAYER');
  assert.equal(vert.traversalCapacity, 'SINGLE_PLAYER');

  const events: HazardEvent[] = [];
  for (let i = 0; i < 180; i++) {
    stepHazard(horiz, HAZARD_FIXED_TICK_DT, [], undefined, events);
    stepHazard(vert, HAZARD_FIXED_TICK_DT, [], undefined, events);
  }
  assert.ok(events.some((e) => e.trapId === 'hc_1' && e.type === 'trap_phase_changed' && e.toPhase === 'pause_end'));
  assert.ok(events.some((e) => e.trapId === 'hc_1' && e.type === 'trap_phase_changed' && e.toPhase === 'moving_back'));
  assert.ok(events.some((e) => e.trapId === 'vc_1' && e.type === 'trap_phase_changed' && e.toPhase === 'pause_end'));

  // Place player directly on horizontal cutter path
  const p = makePlayer({ x: 1.5, y: 0.2, z: 0 });
  const cutter = createHazardInstance({
    ...createNarrowHorizontalCutterPreset('hc_hit', { x: 0, y: 1, z: 0 }),
    activationDelay: 0,
  });
  const hitEvents: HazardEvent[] = [];
  for (let i = 0; i < 40; i++) stepHazard(cutter, HAZARD_FIXED_TICK_DT, [p], undefined, hitEvents);
  assert.ok(p.hp < 320, 'Horizontal blade cutter must deal damage');
  assert.ok(hitEvents.some((e) => e.type === 'trap_collision'));
  assert.ok(hitEvents.some((e) => e.type === 'player_damaged'));
});

test('SF-2: swinging pendulum runs stable physics ODE over long simulations and damages on contact', () => {
  const pendDef = createPendulumPassagePreset('pend_1', { x: 0, y: 5, z: 0 });
  const pend = createHazardInstance(pendDef);
  let minX = Infinity;
  let maxX = -Infinity;
  for (let i = 0; i < 3600; i++) {
    stepHazard(pend, HAZARD_FIXED_TICK_DT, []);
    if (pend.x < minX) minX = pend.x;
    if (pend.x > maxX) maxX = pend.x;
    assert.ok(Number.isFinite(pend.angle) && Number.isFinite(pend.angularVel));
    assert.ok(Math.abs(pend.angle) <= pendDef.maxAngle + 1e-4);
  }
  assert.ok(maxX - minX > 5.0, 'Pendulum must sweep full wide arc without decaying');

  // Verify damping mode decays cleanly
  const damped = createHazardInstance({
    ...createPendulumPassagePreset('pend_damp', { x: 0, y: 5, z: 0 }),
    damping: 0.8,
  } as PendulumDefinition);
  for (let i = 0; i < 600; i++) stepHazard(damped, HAZARD_FIXED_TICK_DT, []);
  assert.ok(Math.abs(damped.angle) < 0.25, 'Damped pendulum must lose energy');

  // Verify real contact damage
  const p = makePlayer({ x: 0, y: 0.5, z: 0 });
  const hitPend = createHazardInstance(createPendulumPassagePreset('pend_hit', { x: 0, y: 5, z: 0 }));
  for (let i = 0; i < 90; i++) stepHazard(hitPend, HAZARD_FIXED_TICK_DT, [p]);
  assert.ok(p.hp < 320, 'Pendulum bob must damage player crossing bottom arc');
});

test('SF-2: retractable floor spikes respect hidden/rising/active/retracting states and never hurt when retracted', () => {
  const spikes = createHazardInstance(createTimedSpikeCorridorPreset('sp_1', { x: 0, y: 0, z: 0 }));
  const p = makePlayer({ x: 0, y: 0, z: 0 });

  // First ~1.2s while hidden: zero damage!
  for (let i = 0; i < 60; i++) stepHazard(spikes, HAZARD_FIXED_TICK_DT, [p]);
  assert.equal(spikes.phase, 'hidden');
  assert.equal(spikes.spikeExtension, 0);
  assert.equal(p.hp, 320);

  // Advance through rising -> active -> retracting -> hidden
  const phases = new Set<string>([spikes.phase]);
  for (let i = 0; i < 240; i++) {
    stepHazard(spikes, HAZARD_FIXED_TICK_DT, [p]);
    phases.add(spikes.phase);
  }
  assert.ok(phases.has('rising'));
  assert.ok(phases.has('active'));
  assert.ok(phases.has('retracting'));
  assert.ok(p.hp < 320, 'Active floor spikes must damage standing player');

  // Manual trigger mode stays hidden until linked mechanism fires
  const manual = createHazardInstance({
    ...(createTimedSpikeCorridorPreset('sp_manual', { x: 0, y: 0, z: 0 }) as FloorSpikesDefinition),
    manualTriggerOnly: true,
    linkedMechanismIds: ['plate_a'],
  });
  for (let i = 0; i < 150; i++) stepHazard(manual, HAZARD_FIXED_TICK_DT, []);
  assert.equal(manual.phase, 'hidden');
  activateHazardMechanism(manual, 'plate_a', 'uid_mota', 'mota');
  assert.equal(manual.phase, 'rising');
});

test('SF-2: rolling logs and boulders accelerate, stop at world walls, respawn cleanly, and damage players', () => {
  const wall: BoxCollider = {
    id: 'corridor_end_wall',
    minX: -5,
    maxX: 5,
    minY: 0,
    maxY: 6,
    minZ: 10,
    maxZ: 12,
  };
  const boulderDef: RollingHazardDefinition = {
    ...createRollingBoulderChasePreset('boulder_1', { x: 0, y: 1.15, z: 0 }, { x: 0, y: 0, z: 1 }),
    startActive: true,
  };
  const boulder = createHazardInstance(boulderDef);
  const events: HazardEvent[] = [];

  for (let i = 0; i < 300; i++) {
    stepHazard(boulder, HAZARD_FIXED_TICK_DT, [], { boxes: [wall], cylinders: [] }, events);
    assert.ok(boulder.z <= wall.minZ, 'Boulder must never pass through solid corridor wall');
  }
  assert.ok(events.some((e) => e.type === 'trap_phase_changed' && e.toPhase === 'respawning'));
  assert.ok(events.some((e) => e.type === 'trap_reset' && e.reason === 'respawn'));

  // Rolling log kills/damages player in corridor
  const logDef: RollingHazardDefinition = {
    ...createRollingBoulderChasePreset('log_1', { x: 0, y: 0.7, z: 0 }, { x: 0, y: 0, z: 1 }),
    variant: 'log',
    radius: 0.7,
    halfWidth: 2.0,
    startActive: true,
    damage: { amount: 80, lethal: false, knockbackSpeed: 9, knockbackUp: 3, cooldown: 1.0 },
  };
  const log = createHazardInstance(logDef);
  const p = makePlayer({ x: 1.4, y: 0, z: 4 });
  for (let i = 0; i < 120; i++) stepHazard(log, HAZARD_FIXED_TICK_DT, [p]);
  assert.ok(p.hp < 320, 'Rolling log width must strike player laterally in corridor');
});

test('SF-2: ceiling, wall, and stone-block crushers detect obstructions and reset safely', () => {
  const stopWall: BoxCollider = {
    id: 'crush_stop',
    minX: 1.9,
    maxX: 2.5,
    minY: 0,
    maxY: 5,
    minZ: -3,
    maxZ: 3,
  };
  const crusherDef: CrusherDefinition = {
    ...createCrushingWallPassagePreset('cr_wall', { x: 0, y: 2, z: 0 }),
    travelRange: 4.0,
  };
  const crusher = createHazardInstance(crusherDef);
  for (let i = 0; i < 120; i++) {
    stepHazard(crusher, HAZARD_FIXED_TICK_DT, [], { boxes: [stopWall], cylinders: [] });
    assert.ok(crusher.currBox.maxX <= stopWall.minX + 0.25, 'Crusher must stop at obstruction');
  }
  const evs: HazardEvent[] = [];
  resetHazardInstance(crusher, 'checkpoint', evs);
  assert.equal(crusher.x, 0);
  assert.equal(evs[0].type, 'trap_reset');

  // Ceiling & stone-block variants instantiate and move properly
  const ceiling = createHazardInstance({ ...crusherDef, id: 'cr_ceil', variant: 'ceiling', moveAxis: { x: 0, y: -1, z: 0 } });
  const block = createHazardInstance({ ...crusherDef, id: 'cr_block', variant: 'stone_block', moveAxis: { x: 0, y: 0, z: 1 } });
  for (let i = 0; i < 30; i++) {
    stepHazard(ceiling, HAZARD_FIXED_TICK_DT, []);
    stepHazard(block, HAZARD_FIXED_TICK_DT, []);
  }
  assert.ok(ceiling.y < crusherDef.position.y);
  assert.ok(block.z > crusherDef.position.z);
});

test('SF-2: collapsing ledge triggers on contact, resets on respawn; moving platform carries standing player safely', () => {
  const ledge = createHazardInstance(createCollapsingBridgePreset('col_1', { x: 0, y: 0, z: 0 }));
  const p = makePlayer({ x: 0, y: 0.2, z: 0 });
  const evs: HazardEvent[] = [];
  for (let i = 0; i < 50; i++) stepHazard(ledge, HAZARD_FIXED_TICK_DT, [p], undefined, evs);
  assert.equal(ledge.solid, false);
  assert.ok(evs.some((e) => e.type === 'platform_collapsed' && e.playerId === p.playerId));

  // Checkpoint reset restores collapsing ledge immediately
  resetHazardsForCheckpoint([ledge], evs);
  assert.equal(ledge.solid, true);
  assert.equal(ledge.phase, 'idle');

  // Retracting & timed platforms validate cleanly
  const timedDef: PlatformDefinition = {
    ...createCollapsingBridgePreset('timed_1', { x: 5, y: 0, z: 0 }),
    variant: 'timed',
    triggerDelay: 0.3,
    collapseDuration: 1.0,
  };
  const timed = createHazardInstance(timedDef);
  for (let i = 0; i < 30; i++) stepHazard(timed, HAZARD_FIXED_TICK_DT, []);
  assert.equal(timed.solid, false);

  // Moving platform carries standing player with zero teleporting
  const plat = createHazardInstance(
    createMovingPlatformGapPreset('mov_1', { x: 0, y: 0, z: 0 }, { x: 6, y: 2, z: 0 })
  );
  const rider = makePlayer({ x: 0, y: 0.25, z: 0 });
  const platEvs: HazardEvent[] = [];
  for (let i = 0; i < 60; i++) stepHazard(plat, HAZARD_FIXED_TICK_DT, [rider], undefined, platEvs);
  assert.ok(rider.x > 2.5, 'Player must be carried smoothly along X');
  assert.ok(rider.y > 0.8, 'Player must be carried smoothly along Y');
  assert.equal(rider.grounded, true);
  assert.ok(Math.abs(rider.y - plat.currBox.maxY) < 0.01, 'Player must not sink or fall through moving platform');
  assert.ok(platEvs.some((e) => e.type === 'platform_moved'));
});

test('SF-2: timed gate cycles deterministically, cooperative gate needs 3 switches, and doors never close through a player', () => {
  const gate = createHazardInstance(createTimedMechanicalGatePreset('gate_1', { x: 0, y: 2.1, z: 0 }));
  const events: HazardEvent[] = [];
  for (let i = 0; i < 90; i++) stepHazard(gate, HAZARD_FIXED_TICK_DT, [], undefined, events);
  assert.ok(events.some((e) => e.type === 'gate_opened'));

  // Advance until open duration finishes and gate attempts to close while player stands inside
  const blocker = makePlayer({ x: 0, y: 0, z: 0 });
  let sawObstructed = false;
  for (let i = 0; i < 180; i++) {
    stepHazard(gate, HAZARD_FIXED_TICK_DT, [blocker], undefined, events);
    if (gate.phase === 'obstructed') sawObstructed = true;
  }
  assert.equal(sawObstructed, true, 'Gate must pause closing instead of closing through a player');

  // Once player exits doorway, gate completes closing cleanly
  blocker.z = 5;
  for (let i = 0; i < 150; i++) stepHazard(gate, HAZARD_FIXED_TICK_DT, [blocker], undefined, events);
  assert.ok(events.some((e) => e.type === 'gate_closed'));

  // Cooperative 3-switch gate requires all three distinct mechanisms
  const coopGate = createHazardInstance(
    createCooperativeThreeSwitchGatePreset('coop_gate', { x: 0, y: 2.8, z: 0 }, ['sw_1', 'sw_2', 'sw_3'])
  );
  assert.equal(coopGate.traversalCapacity, 'COOPERATIVE');
  assert.equal(activateHazardMechanism(coopGate, 'sw_1', 'u1', 'laringa', events), false);
  assert.equal(activateHazardMechanism(coopGate, 'sw_2', 'u2', 'mota', events), false);
  assert.equal(coopGate.phase, 'closed');
  assert.equal(activateHazardMechanism(coopGate, 'sw_3', 'u3', 'chawn', events), true);
  assert.equal(coopGate.phase, 'opening');
});

test('SF-2: invalid trap configurations are rejected cleanly', () => {
  assert.equal(validateHazardDefinition({ ...createNarrowHorizontalCutterPreset('bad_1', { x: 0, y: 0, z: 0 }), speed: -1 }).valid, false);
  assert.equal(validateHazardDefinition({ ...createPendulumPassagePreset('bad_2', { x: 0, y: 5, z: 0 }), armLength: 0 }).valid, false);
  assert.equal(validateHazardDefinition({ ...createTimedSpikeCorridorPreset('bad_3', { x: 0, y: 0, z: 0 }), riseDuration: 0 }).valid, false);
  assert.equal(
    validateHazardDefinition({
      ...createNarrowHorizontalCutterPreset('bad_4', { x: 0, y: 0, z: 0 }),
      id: '',
      axis: { x: 0, y: 0, z: 0 },
    } as BladeCutterDefinition).valid,
    false
  );
  assert.throws(() =>
    createHazardInstance({ ...createMovingPlatformGapPreset('bad_p', { x: 0, y: 0, z: 0 }, { x: 2, y: 0, z: 0 }), waypoints: [] })
  );
});

// ---------------------------------------------------------------------------
// 2. Swept Collision, Tunnelling Prevention, Cooldown & Frame-Rate Determinism
// ---------------------------------------------------------------------------

test('SF-2: swept collision catches high-speed hazards without tunnelling and suppresses duplicate damage', () => {
  // Blade sweeps 20m in a single step right across player at x=0 — discrete overlap would miss!
  const swept = sweepBoxVsCapsule(
    { minX: -10.5, maxX: -9.5, minY: 0, maxY: 2, minZ: -0.5, maxZ: 0.5 },
    { minX: 9.5, maxX: 10.5, minY: 0, maxY: 2, minZ: -0.5, maxZ: 0.5 },
    0,
    0,
    0,
    0.35,
    1.7
  );
  assert.equal(swept.hit, true);
  assert.ok(swept.t > 0.3 && swept.t < 0.7);

  // Swept boulder sphere test
  const sph = sweepSphereVsCapsule(-8, 1, 0, 8, 1, 0, 0.8, 0, 0, 0, 0.35, 1.7);
  assert.equal(sph.hit, true);

  // Single continuous contact emits exactly ONE damage event
  const spikes = createHazardInstance({
    ...createTimedSpikeCorridorPreset('sp_dup', { x: 0, y: 0, z: 0 }),
    hiddenDuration: 0,
    riseDuration: 0.05,
    activeDuration: 2.0,
  });
  const p = makePlayer({ x: 0, y: 0, z: 0 });
  const events: HazardEvent[] = [];
  for (let i = 0; i < 60; i++) stepHazard(spikes, HAZARD_FIXED_TICK_DT, [p], undefined, events);
  const dmgEvents = events.filter((e) => e.type === 'player_damaged');
  assert.equal(dmgEvents.length, 1, 'Continuous contact must NOT spam duplicate damage events');

  // Lethal hazard sets alive = false and applies knockback
  const lethal = createHazardInstance({
    ...createCrushingWallPassagePreset('cr_lethal', { x: 0, y: 1, z: 0 }),
    damage: { amount: 999, lethal: true, knockbackSpeed: 9, knockbackUp: 3, cooldown: 1.0 },
  });
  const victim = makePlayer({ x: 1.0, y: 0, z: 0 });
  for (let i = 0; i < 30; i++) stepHazard(lethal, HAZARD_FIXED_TICK_DT, [victim]);
  assert.equal(victim.alive, false);
  assert.equal(victim.hp, 0);
});

test('SF-2: fixed-timestep simulation produces identical results across 30fps, 60fps, and 120fps', () => {
  const def = createNarrowHorizontalCutterPreset('det_cutter', { x: 0, y: 1, z: 0 });
  const h30 = createHazardInstance(def);
  const h60 = createHazardInstance(def);
  const h120 = createHazardInstance(def);

  for (let i = 0; i < 90; i++) stepHazard(h30, 1 / 30, []);
  for (let i = 0; i < 180; i++) stepHazard(h60, 1 / 60, []);
  for (let i = 0; i < 360; i++) stepHazard(h120, 1 / 120, []);

  assert.equal(h30.tick, h60.tick);
  assert.equal(h60.tick, h120.tick);
  assert.equal(h30.phase, h60.phase);
  assert.ok(Math.abs(h30.x - h60.x) < 1e-6);
  assert.ok(Math.abs(h60.x - h120.x) < 1e-6);
});

// ---------------------------------------------------------------------------
// 3. CRITICAL: Single-Player Trap Timing Invariance in 3-Player Co-op
// ---------------------------------------------------------------------------

test('SF-2: adding 2nd and 3rd human players NEVER extends, slows, pauses, or delays SINGLE_PLAYER trap timing', () => {
  const onePlayerList = [makePlayer({ playerId: 'p1', heroId: 'laringa', x: 0, y: 0, z: 2 })];
  const threePlayerList = [
    makePlayer({ playerId: 'p1', heroId: 'laringa', x: 0, y: 0, z: 2 }),
    makePlayer({ playerId: 'p2', heroId: 'mota', x: 0.4, y: 0, z: 2.5 }),
    makePlayer({ playerId: 'p3', heroId: 'chawn', x: -0.4, y: 0, z: 3.0 }),
  ];

  // Test across blade cutter, pendulum, floor spikes, crusher, and narrow timed gate
  const defs = [
    createNarrowHorizontalCutterPreset('inv_blade', { x: 0, y: 1, z: 0 }),
    createPendulumPassagePreset('inv_pend', { x: 0, y: 5, z: 0 }),
    createTimedSpikeCorridorPreset('inv_spike', { x: 0, y: 0, z: 0 }),
    createCrushingWallPassagePreset('inv_crush', { x: 0, y: 2, z: 0 }),
    createTimedMechanicalGatePreset('inv_gate', { x: 0, y: 2.1, z: 0 }),
  ];

  for (const def of defs) {
    assert.equal(def.traversalCapacity, 'SINGLE_PLAYER');
    const a = createHazardInstance(def);
    const b = createHazardInstance(def);
    for (let t = 0; t < 360; t++) {
      stepHazard(a, HAZARD_FIXED_TICK_DT, onePlayerList);
      stepHazard(b, HAZARD_FIXED_TICK_DT, threePlayerList);
      assert.equal(a.phase, b.phase, `${def.id} phase drifted with 3 players at tick ${t}`);
      assert.equal(a.x, b.x, `${def.id} X position drifted with 3 players at tick ${t}`);
      assert.equal(a.y, b.y, `${def.id} Y position drifted with 3 players at tick ${t}`);
      assert.equal(a.openFraction, b.openFraction, `${def.id} gate openFraction drifted with 3 players`);
      assert.equal(a.spikeExtension, b.spikeExtension, `${def.id} spike height drifted with 3 players`);
    }
  }
});

// ---------------------------------------------------------------------------
// 4. SF-0 & SF-1 Parkour Interaction, Three-Hero Parity, Co-op & Serialization
// ---------------------------------------------------------------------------

test('SF-2: traps strike players during every major SF-0/SF-1 parkour mode and interrupt cleanly', () => {
  const parkourModes: ParkourMode[] = [
    'wall_run_left',
    'cliff_climb',
    'handhold_climb',
    'corner_wrap',
    'chimney_climb',
    'banner_hang',
    'chain_swing',
    'rope_swing',
    'pole_swing',
    'long_jump',
    'ledge_hang',
    'beam_balance',
  ];

  for (const mode of parkourModes) {
    const pk = createInitialParkourState('uid_chawn');
    pk.mode = mode;
    pk.anchorId = 'test_anchor';
    const player = makePlayer({
      playerId: 'uid_chawn',
      heroId: 'chawn',
      x: 1.0,
      y: 0.4,
      z: 0,
      parkour: pk,
    });
    const cutter = createHazardInstance({
      ...createNarrowHorizontalCutterPreset(`pk_${mode}`, { x: 0, y: 1, z: 0 }),
      activationDelay: 0,
    });
    const evs: HazardEvent[] = [];
    for (let i = 0; i < 40; i++) stepHazard(cutter, HAZARD_FIXED_TICK_DT, [player], undefined, evs);
    assert.ok(player.hp < 320, `Player must NOT be invulnerable during parkour mode "${mode}"`);
    assert.equal(pk.mode, 'none', `Trap damage must safely interrupt "${mode}"`);
    assert.equal(pk.anchorId, null);
    assert.ok(evs.some((e) => e.type === 'player_damaged' && e.interruptedParkourMode === mode));
  }

  // Standalone interrupt helper is safe when already 'none'
  const cleanPk = createInitialParkourState('uid_mota');
  assert.equal(interruptParkourForHazard(cleanPk), null);
});

test('SF-2: three-hero compatibility, snapshot serialization, authority validation, and distant culling', () => {
  const p1 = createPlayerIdentity('uid_1', 'laringa', false);
  const p2 = createPlayerIdentity('uid_2', 'mota', true); // non-Laringa local owner!
  const p3 = createPlayerIdentity('uid_3', 'chawn', false);
  assert.equal(validateCoopParty([p1, p2, p3]).valid, true);
  assert.equal(createLocalControlOwnership(p2).localHeroId, 'mota');

  assert.equal(DEFAULT_HAZARD_AUTHORITY_RULES.simulation, 'host_server');
  assert.equal(DEFAULT_HAZARD_AUTHORITY_RULES.damageEvents, 'host_server');
  assert.equal(DEFAULT_HAZARD_AUTHORITY_RULES.gateState, 'host_server');

  const coopEvents: CoopGameplayEvent[] = [];
  const hazard = createHazardInstance({
    ...createNarrowHorizontalCutterPreset('ser_1', { x: 0, y: 1, z: 0 }),
    activationDelay: 0,
    activationRadius: 20,
  });

  // Distant player causes sleep culling
  stepHazard(hazard, HAZARD_FIXED_TICK_DT, [makePlayer({ x: 99, y: 0, z: 99 })]);
  assert.equal(hazard.sleeping, true);

  // Near Mota wakes trap and emits structured CoopGameplayEvent on strike
  const mota = makePlayer({ playerId: p2.playerId, heroId: p2.heroId, x: 1.0, y: 0.4, z: 0 });
  const prevSnap = serializeHazardState(hazard);
  for (let i = 0; i < 30; i++) {
    stepHazardWorld([hazard], HAZARD_FIXED_TICK_DT, [mota], undefined, [], coopEvents);
  }
  assert.equal(hazard.sleeping, false);
  assert.ok(coopEvents.some((e) => e.type === 'damage' && e.source === 'trap' && e.heroId === 'mota'));

  const nextSnap = serializeHazardState(hazard);
  const roundTrip = deserializeHazardState(JSON.parse(JSON.stringify(nextSnap)));
  assert.ok(roundTrip);
  assert.equal(roundTrip.trapId, 'ser_1');
  assert.equal(deserializeHazardState({ bad: true }), null);

  assert.equal(DEFAULT_HAZARD_AUTHORITY_VALIDATOR.validateTransition(prevSnap, nextSnap).accepted, true);
  assert.equal(
    DEFAULT_HAZARD_AUTHORITY_VALIDATOR.validateTransition(prevSnap, { ...nextSnap, x: 999 }).accepted,
    false
  );
  assert.equal(
    DEFAULT_HAZARD_AUTHORITY_VALIDATOR.validateTransition(prevSnap, { ...nextSnap, traversalCapacity: 'MULTI_PLAYER' }).accepted,
    false
  );

  // SHADOW_FOREST_FALL_RULES remains strictly isolated from DEFAULT_FALL_RULES
  assert.equal(DEFAULT_FALL_RULES.fatalFallHeight, 18.5);
  assert.equal(SHADOW_FOREST_FALL_RULES.fatalFallHeight, 12.0);
});
