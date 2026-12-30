import assert from 'node:assert/strict';
import test from 'node:test';
import {
  computeFallDamage,
  createInitialLifeState,
  DEFAULT_FALL_RULES,
  SHADOW_FOREST_FALL_RULES,
  stepPlayerLifeCycle,
} from './lifeCycle';
import {
  BEAM_CLIMB_DURATION,
  findNearestSwingAnchor,
  LEDGE_CORNER_WRAP_ARC,
  LEDGE_CORNER_WRAP_DURATION,
  PILLAR_CLIMB_DURATION,
  stepParkourController,
} from './parkourController';
import {
  consumeBlockQueued,
  consumeParkourQueued,
  createInitialParkourActionInputState,
  handleRightClickDown,
  handleRightClickRelease,
  isBlockHeld,
  isParkourHeld,
  resetParkourActionInputs,
  setKeyQState,
  setKeyXState,
  setVirtualBlockState,
  setVirtualParkourState,
} from './parkourInput';
import {
  createInitialParkourState,
  resetParkourState,
  type ParkourAnchor,
  type ParkourInputSnapshot,
} from './parkourTypes';
import type { BoxCollider, PlayerState } from './types';

function makePlayer(overrides: Partial<PlayerState> = {}): PlayerState {
  return {
    x: 0,
    y: 0,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    yaw: 0,
    grounded: false,
    groundY: 0,
    moveSpeed: 0,
    locomotion: 'jump',
    gaitPhase: 0,
    squashY: 1,
    squashVel: 0,
    wasGrounded: false,
    landTimer: 0,
    lastLandingSpeed: 0,
    coyoteTimer: 0,
    jumpBufferTimer: 0,
    ...overrides,
  };
}

function makeInput(overrides: Partial<ParkourInputSnapshot> = {}): ParkourInputSnapshot {
  return {
    moveRight: 0,
    moveForward: 0,
    sprintHeld: false,
    jumpHeld: false,
    jumpJustPressed: false,
    crouchSlideHeld: false,
    crouchSlideJustPressed: false,
    parkourHeld: false,
    parkourJustPressed: false,
    blockHeld: false,
    blockJustPressed: false,
    interactJustPressed: false,
    cameraYaw: 0,
    ...overrides,
  };
}

// ---------------------------------------------------------------------------
// 1. Vertical Rope Swing Pivot (both endpoint orderings) & Horizontal Pole
// ---------------------------------------------------------------------------

test('SF-0: findNearestSwingAnchor picks top pivot for vertical ropes in both endpoint orderings', () => {
  const ropeTopToBottom: ParkourAnchor = {
    id: 'rope_tb',
    kind: 'rope',
    zone: 'Test',
    label: 'Rope T->B',
    surface: 'wood',
    x1: 2.0,
    y1: 12.0,
    z1: -4.0,
    x2: 2.3,
    y2: 4.0,
    z2: -4.2,
    normalX: 0,
    normalY: 0,
    normalZ: 1,
    radiusOrWidth: 0.14,
    height: 8.0,
  };

  const ropeBottomToTop: ParkourAnchor = {
    ...ropeTopToBottom,
    id: 'rope_bt',
    label: 'Rope B->T',
    x1: 2.3,
    y1: 4.0,
    z1: -4.2,
    x2: 2.0,
    y2: 12.0,
    z2: -4.0,
  };

  const player = { x: 2.1, y: 6.2, z: -4.0 };
  const tb = findNearestSwingAnchor(player, [ropeTopToBottom], null);
  const bt = findNearestSwingAnchor(player, [ropeBottomToTop], null);

  assert.ok(tb, 'Expected top->bottom vertical rope to be found');
  assert.ok(bt, 'Expected bottom->top vertical rope to be found');
  assert.equal(tb.kind, 'rope_swing');
  assert.equal(bt.kind, 'rope_swing');
  assert.equal(tb.pivotY, 12.0);
  assert.equal(bt.pivotY, 12.0);
  assert.equal(tb.pivotX, 2.0);
  assert.equal(bt.pivotX, 2.0);
  assert.equal(tb.pivotZ, -4.0);
  assert.equal(bt.pivotZ, -4.0);
  assert.ok(Math.abs(tb.length - bt.length) < 1e-6);
  assert.ok(tb.length > 4.0 && tb.length <= 8.0);
});

test('SF-0: vertical rope swing climbs and releases with momentum from top pivot in both orderings', () => {
  const ropeTopFirst: ParkourAnchor = {
    id: 'rope_tf',
    kind: 'rope',
    zone: 'Test',
    label: 'Village Rope',
    surface: 'wood',
    x1: 0,
    y1: 11.8,
    z1: -6,
    x2: 0,
    y2: 5.0,
    z2: -6,
    normalX: 0,
    normalY: 0,
    normalZ: 1,
    radiusOrWidth: 0.14,
    height: 6.8,
  };
  const ropeBottomFirst: ParkourAnchor = {
    ...ropeTopFirst,
    id: 'rope_bf',
    y1: 5.0,
    y2: 11.8,
  };

  for (const rope of [ropeTopFirst, ropeBottomFirst]) {
    const pk = createInitialParkourState();
    const p = makePlayer({ x: 0, y: 6.0, z: -5.4, vx: 0, vy: 1.5, vz: -5.0, grounded: false });
    const grab = stepParkourController(
      pk,
      p,
      makeInput({ moveForward: 1, parkourHeld: true }),
      { boxes: [], cylinders: [], anchors: [rope], groundSampleFn: () => 0 },
      0.016
    );
    assert.equal(pk.mode, 'rope_swing');
    assert.ok(grab.events.includes('swing_grab'));
    assert.equal(pk.swingPivotY, 11.8, `Pivot must be top of rope for ${rope.id}`);
    assert.ok(pk.swingLength > 3.5 && pk.swingLength <= 6.8);

    // Climb slightly higher up the rope
    const lenBefore = pk.swingLength;
    for (let i = 0; i < 12; i++) {
      stepParkourController(
        pk,
        p,
        makeInput({ moveForward: 1, parkourHeld: true }),
        { boxes: [], cylinders: [], anchors: [rope], groundSampleFn: () => 0 },
        0.05
      );
    }
    assert.ok(pk.swingLength < lenBefore, `Rope climb should shorten pendulum length for ${rope.id}`);

    // Release with jump momentum
    const rel = stepParkourController(
      pk,
      p,
      makeInput({ moveForward: 1, jumpJustPressed: true }),
      { boxes: [], cylinders: [], anchors: [rope], groundSampleFn: () => 0 },
      0.016
    );
    assert.equal(pk.mode, 'none');
    assert.ok(rel.events.includes('swing_release'));
    assert.ok(p.vy > 4.0);
    assert.ok(Math.hypot(p.vx, p.vz) > 2.0);
  }
});

test('SF-0: horizontal pole swing pivot behavior remains unaffected', () => {
  const pole: ParkourAnchor = {
    id: 'pole_h',
    kind: 'pole',
    zone: 'Test',
    label: 'Horizontal Pole',
    surface: 'wood',
    x1: -2.0,
    y1: 5.5,
    z1: -3.0,
    x2: 2.0,
    y2: 5.5,
    z2: -3.0,
    normalX: 0,
    normalY: 0,
    normalZ: 1,
    radiusOrWidth: 0.14,
    height: 5.5,
  };
  const found = findNearestSwingAnchor({ x: 0.6, y: 4.1, z: -2.8 }, [pole], null);
  assert.ok(found);
  assert.equal(found.kind, 'pole_swing');
  assert.equal(found.pivotY, 5.5);
  assert.ok(Math.abs(found.pivotX - 0.6) < 0.05);
});

// ---------------------------------------------------------------------------
// 2. Smooth Timed Transitions (pillar_grab->pillar_perch, beam_hang->beam_balance,
//    ledge_shimmy corner wrap, interruption/death safety)
// ---------------------------------------------------------------------------

test('SF-0: pillar_grab -> pillar_perch uses smooth timed pull-up with obstacle & cancel safety', () => {
  const pillar: ParkourAnchor = {
    id: 'sf0_pillar',
    kind: 'pillar',
    zone: 'Test',
    label: 'Test Pillar',
    surface: 'stone',
    x1: 0,
    y1: 0,
    z1: -4,
    x2: 0,
    y2: 0,
    z2: -4,
    normalX: 0,
    normalY: 0,
    normalZ: 1,
    radiusOrWidth: 0.5,
    height: 4.0,
  };

  // Happy path: smooth timed pull-up
  const pk = createInitialParkourState();
  pk.mode = 'pillar_grab';
  pk.anchorId = pillar.id;
  const p = makePlayer({ x: 0, y: 2.2, z: -3.25, yaw: 0, grounded: false });
  const ctx = { boxes: [], cylinders: [], anchors: [pillar], groundSampleFn: () => 0 };

  stepParkourController(pk, p, makeInput({ jumpJustPressed: true }), ctx, 0.016);
  assert.equal(pk.mode, 'ledge_climb', 'Must transition through timed ledge_climb instead of snapping');
  assert.equal(pk.transitionTargetMode, 'pillar_perch');
  assert.equal(pk.actionDuration, PILLAR_CLIMB_DURATION);
  assert.ok(p.y < 3.9, 'Must not teleport to pillar top on frame 1');

  // Advance halfway — continuous climb
  for (let i = 0; i < 6; i++) {
    stepParkourController(pk, p, makeInput(), ctx, 0.04);
  }
  assert.equal(pk.mode, 'ledge_climb');
  assert.ok(p.y > 2.3 && p.y <= 4.16, `Expected intermediate height, got ${p.y}`);

  // Finish pull-up
  for (let i = 0; i < 12 && pk.mode === 'ledge_climb'; i++) {
    stepParkourController(pk, p, makeInput(), ctx, 0.05);
  }
  assert.equal(pk.mode, 'pillar_perch');
  assert.equal(pk.transitionTargetMode, null);
  assert.ok(Math.abs(p.y - 4.0) < 0.05);
  assert.ok(Math.abs(p.z - -4.0) < 0.05);

  // Blocked top rejects pull-up
  const blockedPk = createInitialParkourState();
  blockedPk.mode = 'pillar_grab';
  blockedPk.anchorId = pillar.id;
  const blockedPlayer = makePlayer({ x: 0, y: 2.2, z: -3.25, grounded: false });
  const ceilingBox: BoxCollider = {
    id: 'sf0_ceiling',
    minX: -1.5,
    maxX: 1.5,
    minY: 4.1,
    maxY: 6.0,
    minZ: -5.5,
    maxZ: -2.5,
  };
  stepParkourController(
    blockedPk,
    blockedPlayer,
    makeInput({ jumpJustPressed: true }),
    { boxes: [ceilingBox], cylinders: [], anchors: [pillar], groundSampleFn: () => 0 },
    0.016
  );
  assert.equal(blockedPk.mode, 'pillar_grab', 'Overhead obstacle must block pull-up');

  // Early C cancel drops safely
  const cancelPk = createInitialParkourState();
  cancelPk.mode = 'pillar_grab';
  cancelPk.anchorId = pillar.id;
  const cancelPlayer = makePlayer({ x: 0, y: 2.2, z: -3.25, grounded: false });
  stepParkourController(cancelPk, cancelPlayer, makeInput({ jumpJustPressed: true }), ctx, 0.016);
  assert.equal(cancelPk.mode, 'ledge_climb');
  const canceled = stepParkourController(
    cancelPk,
    cancelPlayer,
    makeInput({ crouchSlideJustPressed: true }),
    ctx,
    0.05
  );
  assert.equal(cancelPk.mode, 'none');
  assert.equal(cancelPk.transitionTargetMode, null);
  assert.ok(canceled.events.includes('parkour_cancel'));
  assert.ok(cancelPlayer.vy < 0);

  // Missing anchor during pull-up cancels cleanly
  const vanishPk = createInitialParkourState();
  vanishPk.mode = 'pillar_grab';
  vanishPk.anchorId = pillar.id;
  const vanishPlayer = makePlayer({ x: 0, y: 2.2, z: -3.25, grounded: false });
  stepParkourController(vanishPk, vanishPlayer, makeInput({ jumpJustPressed: true }), ctx, 0.016);
  const vanished = stepParkourController(
    vanishPk,
    vanishPlayer,
    makeInput(),
    { boxes: [], cylinders: [], anchors: [], groundSampleFn: () => 0 },
    0.05
  );
  assert.equal(vanishPk.mode, 'none');
  assert.ok(vanished.events.includes('parkour_cancel'));
});

test('SF-0: beam_hang -> beam_balance uses smooth timed pull-up with cancel & missing-anchor safety', () => {
  const beam: ParkourAnchor = {
    id: 'sf0_beam',
    kind: 'beam',
    zone: 'Test',
    label: 'Test Beam',
    surface: 'wood',
    x1: 0,
    y1: 5.0,
    z1: 0,
    x2: 0,
    y2: 5.0,
    z2: -8,
    normalX: 0,
    normalY: 1,
    normalZ: 0,
    radiusOrWidth: 0.3,
    height: 0.3,
  };
  const ctx = { boxes: [], cylinders: [], anchors: [beam], groundSampleFn: () => 0 };

  const pk = createInitialParkourState();
  pk.mode = 'beam_hang';
  pk.anchorId = beam.id;
  pk.beamParamT = 0.5;
  const p = makePlayer({ x: 0, y: 3.15, z: -4, grounded: false });

  stepParkourController(pk, p, makeInput({ jumpJustPressed: true }), ctx, 0.016);
  assert.equal(pk.mode, 'ledge_climb');
  assert.equal(pk.transitionTargetMode, 'beam_balance');
  assert.equal(pk.actionDuration, BEAM_CLIMB_DURATION);
  assert.ok(p.y < 4.9, 'Must not snap onto beam top immediately');

  for (let i = 0; i < 20 && pk.mode === 'ledge_climb'; i++) {
    stepParkourController(pk, p, makeInput(), ctx, 0.04);
  }
  assert.equal(pk.mode, 'beam_balance');
  assert.equal(pk.transitionTargetMode, null);
  assert.ok(Math.abs(p.y - 5.0) < 0.05);

  // Cancel early with C
  const cancelPk = createInitialParkourState();
  cancelPk.mode = 'beam_hang';
  cancelPk.anchorId = beam.id;
  cancelPk.beamParamT = 0.5;
  const cp = makePlayer({ x: 0, y: 3.15, z: -4, grounded: false });
  stepParkourController(cancelPk, cp, makeInput({ jumpJustPressed: true }), ctx, 0.016);
  const res = stepParkourController(cancelPk, cp, makeInput({ crouchSlideJustPressed: true }), ctx, 0.04);
  assert.equal(cancelPk.mode, 'none');
  assert.ok(res.events.includes('parkour_cancel'));

  // Disappearing anchor during pull-up cancels cleanly
  const missPk = createInitialParkourState();
  missPk.mode = 'beam_hang';
  missPk.anchorId = beam.id;
  missPk.beamParamT = 0.5;
  const mp = makePlayer({ x: 0, y: 3.15, z: -4, grounded: false });
  stepParkourController(missPk, mp, makeInput({ jumpJustPressed: true }), ctx, 0.016);
  const missRes = stepParkourController(
    missPk,
    mp,
    makeInput(),
    { boxes: [], cylinders: [], anchors: [], groundSampleFn: () => 0 },
    0.04
  );
  assert.equal(missPk.mode, 'none');
  assert.ok(missRes.events.includes('parkour_cancel'));
});

test('SF-0: ledge_shimmy 90-degree corner wrap interpolates outward arc and yaw without snapping', () => {
  // South face ledge (normal +Z) meeting East face ledge (normal +X) at corner (2, 4, 0)
  const ledgeSouth: ParkourAnchor = {
    id: 'ledge_south',
    kind: 'ledge',
    zone: 'Test',
    label: 'South Ledge',
    surface: 'stone',
    x1: -2,
    y1: 4,
    z1: 0,
    x2: 2,
    y2: 4,
    z2: 0,
    normalX: 0,
    normalY: 0,
    normalZ: 1,
    radiusOrWidth: 0.4,
    height: 4,
  };
  const ledgeEast: ParkourAnchor = {
    id: 'ledge_east',
    kind: 'ledge',
    zone: 'Test',
    label: 'East Ledge',
    surface: 'stone',
    x1: 2,
    y1: 4,
    z1: 0,
    x2: 2,
    y2: 4,
    z2: -4,
    normalX: 1,
    normalY: 0,
    normalZ: 0,
    radiusOrWidth: 0.4,
    height: 4,
  };
  const ctx = { boxes: [], cylinders: [], anchors: [ledgeSouth, ledgeEast], groundSampleFn: () => 0 };

  const pk = createInitialParkourState();
  pk.mode = 'ledge_shimmy';
  pk.anchorId = ledgeSouth.id;
  pk.anchorParamT = 0.99;
  const p = makePlayer({ x: 1.96, y: 2.34, z: 0.36, yaw: Math.PI, grounded: false });

  // Move right along south face (+X) to trigger 90° corner wrap onto east face
  stepParkourController(pk, p, makeInput({ moveRight: 1 }), ctx, 0.05);
  assert.equal(pk.cornerWrapActive, true, '90° corner must activate smooth wrap transition');
  assert.equal(pk.transitionTargetAnchorId, ledgeEast.id);
  assert.equal(pk.actionDuration, LEDGE_CORNER_WRAP_DURATION);
  assert.equal(pk.anchorId, ledgeSouth.id, 'Must not swap anchorId instantaneously');

  // Midpoint pushes outward around the corner
  const startX = pk.startX;
  const startZ = pk.startZ;
  const targetX = pk.targetX;
  const targetZ = pk.targetZ;
  for (let i = 0; i < 4; i++) {
    stepParkourController(pk, p, makeInput({ moveRight: 1 }), ctx, 0.042);
  }
  assert.equal(pk.cornerWrapActive, true);
  assert.ok(LEDGE_CORNER_WRAP_ARC > 0);
  const linearMidX = (startX + targetX) * 0.5;
  const linearMidZ = (startZ + targetZ) * 0.5;
  const outwardDist = Math.hypot(p.x - linearMidX, p.z - linearMidZ);
  assert.ok(outwardDist > 0.05, 'Mid-wrap position should arc outward clear of the stone corner');

  // Complete wrap
  for (let i = 0; i < 12 && pk.cornerWrapActive; i++) {
    stepParkourController(pk, p, makeInput({ moveRight: 1 }), ctx, 0.04);
  }
  assert.equal(pk.cornerWrapActive, false);
  assert.equal(pk.anchorId, ledgeEast.id);
  assert.equal(pk.transitionTargetAnchorId, null);

  // Cancel mid-wrap with C drops safely
  const cancelPk = createInitialParkourState();
  cancelPk.mode = 'ledge_shimmy';
  cancelPk.anchorId = ledgeSouth.id;
  cancelPk.anchorParamT = 0.99;
  const cp = makePlayer({ x: 1.96, y: 2.34, z: 0.36, yaw: Math.PI, grounded: false });
  stepParkourController(cancelPk, cp, makeInput({ moveRight: 1 }), ctx, 0.05);
  assert.equal(cancelPk.cornerWrapActive, true);
  stepParkourController(cancelPk, cp, makeInput({ crouchSlideJustPressed: true }), ctx, 0.04);
  assert.equal(cancelPk.mode, 'none');
  assert.equal(cancelPk.cornerWrapActive, false);

  // Missing target anchor during wrap cancels cleanly
  const missPk = createInitialParkourState();
  missPk.mode = 'ledge_shimmy';
  missPk.anchorId = ledgeSouth.id;
  missPk.anchorParamT = 0.99;
  const mp = makePlayer({ x: 1.96, y: 2.34, z: 0.36, yaw: Math.PI, grounded: false });
  stepParkourController(missPk, mp, makeInput({ moveRight: 1 }), ctx, 0.05);
  assert.equal(missPk.cornerWrapActive, true);
  const missRes = stepParkourController(
    missPk,
    mp,
    makeInput(),
    { boxes: [], cylinders: [], anchors: [ledgeSouth], groundSampleFn: () => 0 },
    0.04
  );
  assert.equal(missPk.mode, 'none');
  assert.equal(missPk.cornerWrapActive, false);
  assert.ok(missRes.events.includes('parkour_cancel'));
});

test('SF-0: resetParkourState clears all transition metadata (death/respawn safety)', () => {
  const pk = createInitialParkourState();
  pk.mode = 'ledge_shimmy';
  pk.cornerWrapActive = true;
  pk.transitionTargetMode = 'pillar_perch';
  pk.transitionTargetAnchorId = 'ledge_east';
  pk.transitionTargetParamT = 0.42;
  pk.transitionStartYaw = 1.2;
  pk.transitionTargetYaw = 2.7;
  pk.transitionStartNormalX = 0;
  pk.transitionStartNormalZ = 1;
  pk.transitionTargetNormalX = 1;
  pk.transitionTargetNormalZ = 0;

  resetParkourState(pk);
  assert.equal(pk.mode, 'none');
  assert.equal(pk.cornerWrapActive, false);
  assert.equal(pk.transitionTargetMode, null);
  assert.equal(pk.transitionTargetAnchorId, null);
  assert.equal(pk.transitionTargetParamT, 0.5);
  assert.equal(pk.transitionStartYaw, 0);
  assert.equal(pk.transitionTargetYaw, 0);
});

// ---------------------------------------------------------------------------
// 3. Unified Input Parity: Right-Click Hold, KeyX, Mobile X, KeyQ, Mobile Q
// ---------------------------------------------------------------------------

test('SF-0: right-click hold maps to parkourHeld, ignores touch button 2, and handles cancel/blur safely', () => {
  const st = createInitialParkourActionInputState();
  assert.equal(isParkourHeld(st), false);

  // Touch event with button 2 must be ignored
  assert.equal(handleRightClickDown(st, 10, 2, 'touch', true), false);
  assert.equal(isParkourHeld(st), false);

  // Left-click mouse must not activate parkour
  assert.equal(handleRightClickDown(st, 11, 0, 'mouse', true), false);
  assert.equal(isParkourHeld(st), false);

  // Right-click mouse activates parkourHeld and queues press
  assert.equal(handleRightClickDown(st, 12, 2, 'mouse', true), true);
  assert.equal(isParkourHeld(st), true);
  assert.equal(consumeParkourQueued(st), true);
  assert.equal(consumeParkourQueued(st), false);

  // Mismatched pointerup does not prematurely release right-click
  assert.equal(handleRightClickRelease(st, 99, 0), false);
  assert.equal(isParkourHeld(st), true);

  // Simultaneous KeyX + right-click: releasing right-click keeps parkourHeld true
  setKeyXState(st, true, true);
  assert.equal(handleRightClickRelease(st, 12, 2), true);
  assert.equal(isParkourHeld(st), true);

  // Releasing KeyX releases parkourHeld
  setKeyXState(st, false, false);
  assert.equal(isParkourHeld(st), false);

  // Android X + focus loss / blur clears everything
  setVirtualParkourState(st, true);
  setVirtualBlockState(st, true);
  handleRightClickDown(st, 15, 2, 'mouse', true);
  assert.equal(isParkourHeld(st), true);
  assert.equal(isBlockHeld(st), true);
  resetParkourActionInputs(st);
  assert.equal(isParkourHeld(st), false);
  assert.equal(isBlockHeld(st), false);
  assert.equal(consumeParkourQueued(st), false);
  assert.equal(consumeBlockQueued(st), false);
});

test('SF-0: KeyQ and mobile Q block foundation stays completely decoupled from parkourHeld', () => {
  const st = createInitialParkourActionInputState();
  setKeyQState(st, true, true);
  assert.equal(isBlockHeld(st), true);
  assert.equal(isParkourHeld(st), false);
  assert.equal(consumeBlockQueued(st), true);
  assert.equal(consumeParkourQueued(st), false);

  setVirtualBlockState(st, true);
  setKeyQState(st, false, false);
  assert.equal(isBlockHeld(st), true, 'Holding mobile Q keeps blockHeld true after releasing KeyQ');
  setVirtualBlockState(st, false);
  assert.equal(isBlockHeld(st), false);
});

// ---------------------------------------------------------------------------
// 4. Configurable Fall & Roll Settings (Coastal/Village preserved; SF rules ready)
// ---------------------------------------------------------------------------

test('SF-0: DEFAULT_FALL_RULES preserves Coastal/Village behavior while SHADOW_FOREST_FALL_RULES tightens falls and rolls', () => {
  // Coastal / Village defaults unchanged
  assert.equal(DEFAULT_FALL_RULES.safeFallHeight, 7.0);
  assert.equal(DEFAULT_FALL_RULES.fatalFallHeight, 18.5);
  assert.equal(DEFAULT_FALL_RULES.rollMaxFallHeight, 18.4);
  assert.equal(computeFallDamage(6.5, DEFAULT_FALL_RULES).damage, 0);
  assert.equal(computeFallDamage(12.0, DEFAULT_FALL_RULES).fatal, false);
  assert.equal(computeFallDamage(18.5, DEFAULT_FALL_RULES).fatal, true);

  // Shadow Forest config: 12m+ fatal, stricter safe height
  assert.equal(computeFallDamage(5.0, SHADOW_FOREST_FALL_RULES).damage, 0);
  assert.equal(computeFallDamage(7.0, SHADOW_FOREST_FALL_RULES).fatal, false);
  assert.ok(computeFallDamage(7.0, SHADOW_FOREST_FALL_RULES).damage > 0);
  assert.equal(computeFallDamage(12.0, SHADOW_FOREST_FALL_RULES).fatal, true);

  // Landing roll cannot save fatal or excessive falls under SHADOW_FOREST_FALL_RULES
  const sfPk = createInitialParkourState();
  const sfPlayer = makePlayer({ x: 0, y: 0, z: 0, vz: -4, grounded: true });
  const sfRes = stepParkourController(
    sfPk,
    sfPlayer,
    makeInput({ crouchSlideHeld: true, moveForward: 1 }),
    {
      boxes: [],
      cylinders: [],
      anchors: [],
      groundSampleFn: () => 0,
      justLanded: true,
      fallDistance: 10.5, // > rollMaxFallHeight (8.5)
      fallRules: SHADOW_FOREST_FALL_RULES,
    },
    0.016
  );
  assert.equal(sfRes.events.includes('roll_start'), false, 'Roll must not mitigate falls above SF ceiling');

  // Same 10.5m fall with DEFAULT_FALL_RULES still allows roll (Village/Coast untouched)
  const defPk = createInitialParkourState();
  const defPlayer = makePlayer({ x: 0, y: 0, z: 0, vz: -4, grounded: true });
  const defRes = stepParkourController(
    defPk,
    defPlayer,
    makeInput({ crouchSlideHeld: true, moveForward: 1 }),
    {
      boxes: [],
      cylinders: [],
      anchors: [],
      groundSampleFn: () => 0,
      justLanded: true,
      fallDistance: 10.5,
      fallRules: DEFAULT_FALL_RULES,
    },
    0.016
  );
  assert.equal(defRes.events.includes('roll_start'), true, 'Default Village/Coast roll must remain unchanged');

  // Life-cycle death respects SHADOW_FOREST_FALL_RULES
  const life = createInitialLifeState({ id: 'cp_test', x: 0, y: 12, z: 0, yaw: 0 });
  life.isAirborne = true;
  life.fallApexY = 12.2;
  const faller = makePlayer({ x: 0, y: 0, z: 0, grounded: true });
  const ev = stepPlayerLifeCycle(life, faller, 0.016, {
    seaLevel: -50,
    checkpoints: [],
    justLanded: true,
    fellBelowFailsafe: false,
    fallRules: SHADOW_FOREST_FALL_RULES,
  });
  assert.equal(ev.died, true);
  assert.equal(ev.deathCause, 'fall');
});
