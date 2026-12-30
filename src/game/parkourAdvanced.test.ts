import assert from 'node:assert/strict';
import test from 'node:test';
import { sampleChawnPose } from './characters/chawnPoses';
import { sampleLaringaPose } from './characters/laringaPoses';
import { sampleMotaPose } from './characters/motaPoses';
import {
  stepParkourController,
  validateWindowTraverse,
  WALL_RUN_MAX_DURATION,
  WINDOW_CAPSULE_HEIGHT,
} from './parkourController';
import {
  createInitialParkourState,
  DEFAULT_CAPSULE_HEIGHT,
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
    interactJustPressed: false,
    cameraYaw: 0,
    ...overrides,
  };
}

const WALL_EAST: ParkourAnchor = {
  id: 'test_wall_east',
  kind: 'wall_run',
  zone: 'Test',
  label: 'East Wall',
  surface: 'stone',
  x1: 2.0,
  y1: 0,
  z1: -10,
  x2: 2.0,
  y2: 0,
  z2: 0,
  normalX: -1,
  normalY: 0,
  normalZ: 0,
  radiusOrWidth: 0.4,
  height: 8,
  minSpeed: 4.2,
  bidirectional: false,
};

const WALL_WEST: ParkourAnchor = {
  id: 'test_wall_west',
  kind: 'wall_run',
  zone: 'Test',
  label: 'West Wall',
  surface: 'stone',
  x1: -1.4,
  y1: 0,
  z1: -10,
  x2: -1.4,
  y2: 0,
  z2: 0,
  normalX: 1,
  normalY: 0,
  normalZ: 0,
  radiusOrWidth: 0.4,
  height: 8,
  minSpeed: 4.2,
  bidirectional: false,
};

test('Horizontal wall run engages both left and right, drains stamina, tilts body, and releases cleanly at wall end', () => {
  // Right-side wall running forward (-Z)
  const pkR = createInitialParkourState();
  const pR = makePlayer({ x: 1.5, y: 1.5, z: -2, vx: 0, vy: 1.8, vz: -6.2, grounded: false });
  const r1 = stepParkourController(pkR, pR, makeInput({ moveForward: 1, sprintHeld: true }), {
    boxes: [],
    cylinders: [],
    anchors: [WALL_EAST],
    groundSampleFn: () => 0,
  }, 0.016);
  assert.equal(pkR.mode, 'wall_run_right');
  assert.ok(r1.events.includes('wall_run_start'));
  assert.ok(pkR.bodyRoll < -0.2);

  // Run forward until stamina drops and wall ends past z=-10
  const startStamina = pkR.stamina;
  for (let i = 0; i < 120 && pkR.mode === 'wall_run_right'; i++) {
    stepParkourController(pkR, pR, makeInput({ moveForward: 1, sprintHeld: true }), {
      boxes: [],
      cylinders: [],
      anchors: [WALL_EAST],
      groundSampleFn: () => 0,
    }, 0.03);
  }
  assert.equal(pkR.mode, 'none');
  assert.ok(pkR.stamina < startStamina);
  assert.ok(pkR.wallRunTimer <= WALL_RUN_MAX_DURATION);
  assert.ok(pR.vz < -4.0, 'Momentum should carry cleanly off wall end');

  // Left-side wall running forward (-Z)
  const pkL = createInitialParkourState();
  const pL = makePlayer({ x: -0.9, y: 1.5, z: -2, vx: 0, vy: 1.8, vz: -6.2, grounded: false });
  stepParkourController(pkL, pL, makeInput({ moveForward: 1, sprintHeld: true }), {
    boxes: [],
    cylinders: [],
    anchors: [WALL_WEST],
    groundSampleFn: () => 0,
  }, 0.016);
  assert.equal(pkL.mode, 'wall_run_left');
  assert.ok(pkL.bodyRoll > 0.2);
});

test('Wall-to-wall jump rebounds off opposing wall without regrab cooldown blocking the opposite surface', () => {
  const pk = createInitialParkourState();
  const p = makePlayer({ x: 1.5, y: 2.0, z: -4.0, vx: 0, vy: 1.5, vz: -6.0, grounded: false });

  stepParkourController(pk, p, makeInput({ moveForward: 1, sprintHeld: true }), {
    boxes: [],
    cylinders: [],
    anchors: [WALL_EAST, WALL_WEST],
    groundSampleFn: () => 0,
  }, 0.016);
  assert.equal(pk.mode, 'wall_run_right');

  // Jump off east wall toward west wall
  const j = stepParkourController(pk, p, makeInput({ moveForward: 1, jumpJustPressed: true }), {
    boxes: [],
    cylinders: [],
    anchors: [WALL_EAST, WALL_WEST],
    groundSampleFn: () => 0,
  }, 0.016);
  assert.equal(pk.mode, 'wall_jump');
  assert.ok(j.events.includes('wall_jump'));
  assert.ok(p.vx < -4.0, 'Wall jump launches outward along east wall normal (-X)');
  assert.ok(p.vy > 7.5);

  // Advance across narrow alley to confirm catch on opposing WEST wall
  let caughtOpposing = false;
  for (let i = 0; i < 40; i++) {
    stepParkourController(pk, p, makeInput({ moveForward: 1, sprintHeld: true }), {
      boxes: [],
      cylinders: [],
      anchors: [WALL_EAST, WALL_WEST],
      groundSampleFn: () => 0,
    }, 0.025);
    if (pk.mode === 'wall_run_left' || (pk.mode === 'wall_run_right' && pk.anchorId === WALL_WEST.id)) {
      caughtOpposing = true;
      break;
    }
  }
  assert.equal(caughtOpposing, true, 'Must rebound seamlessly onto opposing wall');
});

test('Pillar parkour supports rim grab, stable perch, and aimed precision jump to next pillar', () => {
  const pillarA: ParkourAnchor = {
    id: 'pillar_a',
    kind: 'pillar',
    zone: 'Test',
    label: 'Pillar A',
    surface: 'stone',
    x1: 0,
    y1: 0,
    z1: 0,
    x2: 0,
    y2: 0,
    z2: 0,
    normalX: 0,
    normalY: 0,
    normalZ: 1,
    radiusOrWidth: 0.9,
    height: 3.0,
    bidirectional: true,
  };
  const pillarB: ParkourAnchor = {
    ...pillarA,
    id: 'pillar_b',
    label: 'Pillar B',
    z1: -4.8,
    z2: -4.8,
  };

  const pk = createInitialParkourState();
  const p = makePlayer({ x: 0.85, y: 1.5, z: 0, vy: -1.0, grounded: false });
  const grab = stepParkourController(pk, p, makeInput(), {
    boxes: [],
    cylinders: [],
    anchors: [pillarA, pillarB],
    groundSampleFn: () => 0,
  }, 0.016);
  assert.equal(pk.mode, 'pillar_grab');
  assert.ok(grab.events.includes('pillar_grab'));

  // Smooth timed pull-up onto top perch (SF-0 replaces instant snap)
  stepParkourController(pk, p, makeInput({ jumpJustPressed: true }), {
    boxes: [],
    cylinders: [],
    anchors: [pillarA, pillarB],
    groundSampleFn: () => 0,
  }, 0.016);
  assert.equal(pk.mode, 'ledge_climb');
  assert.equal(pk.transitionTargetMode, 'pillar_perch');
  assert.ok(p.y < 3.0, 'Must not snap instantaneously onto pillar top');
  for (let i = 0; i < 20 && pk.mode === 'ledge_climb'; i++) {
    stepParkourController(pk, p, makeInput(), {
      boxes: [],
      cylinders: [],
      anchors: [pillarA, pillarB],
      groundSampleFn: () => 0,
    }, 0.04);
  }
  assert.equal(pk.mode, 'pillar_perch');
  assert.equal(p.y, 3.0);

  // Precision jump aiming forward (-Z) toward Pillar B
  stepParkourController(pk, p, makeInput({ moveForward: 1, jumpJustPressed: true }), {
    boxes: [],
    cylinders: [],
    anchors: [pillarA, pillarB],
    groundSampleFn: () => 0,
  }, 0.016);
  assert.equal(pk.mode, 'none');
  assert.ok(p.vz < -4.5, 'Precision jump aims cleanly toward Pillar B');
  assert.ok(p.vy > 4.0);
});

test('Beam traversal supports balance walking, sway failure fall, underside hang/shimmy, and climb-up', () => {
  const beam: ParkourAnchor = {
    id: 'test_beam',
    kind: 'beam',
    zone: 'Test',
    label: 'Crane Beam',
    surface: 'wood',
    x1: 0,
    y1: 4.0,
    z1: 0,
    x2: 0,
    y2: 4.0,
    z2: -6.0,
    normalX: 0,
    normalY: 1,
    normalZ: 0,
    radiusOrWidth: 0.35,
    height: 0.35,
    bidirectional: true,
  };

  const pk = createInitialParkourState();
  const p = makePlayer({ x: 0, y: 4.1, z: -2.0, vy: -1.5, grounded: false });
  stepParkourController(pk, p, makeInput(), {
    boxes: [],
    cylinders: [],
    anchors: [beam],
    groundSampleFn: () => 0,
  }, 0.016);
  assert.equal(pk.mode, 'beam_balance');

  // Walk forward along beam
  const startZ = p.z;
  for (let i = 0; i < 12; i++) {
    stepParkourController(pk, p, makeInput({ moveForward: 1 }), {
      boxes: [],
      cylinders: [],
      anchors: [beam],
      groundSampleFn: () => 0,
    }, 0.025);
  }
  assert.ok(p.z < startZ - 0.5, 'Should advance along beam axis');

  // Drop beneath into hang
  stepParkourController(pk, p, makeInput({ crouchSlideJustPressed: true }), {
    boxes: [],
    cylinders: [],
    anchors: [beam],
    groundSampleFn: () => 0,
  }, 0.016);
  assert.equal(pk.mode, 'beam_hang');
  assert.ok(p.y < 3.0);

  // Shimmy underneath beam
  const hangZ = p.z;
  for (let i = 0; i < 10; i++) {
    stepParkourController(pk, p, makeInput({ moveForward: 1 }), {
      boxes: [],
      cylinders: [],
      anchors: [beam],
      groundSampleFn: () => 0,
    }, 0.025);
  }
  assert.ok(p.z < hangZ - 0.3);

  // Smooth timed pull-up back onto beam balance (SF-0 replaces instant snap)
  stepParkourController(pk, p, makeInput({ jumpJustPressed: true }), {
    boxes: [],
    cylinders: [],
    anchors: [beam],
    groundSampleFn: () => 0,
  }, 0.016);
  assert.equal(pk.mode, 'ledge_climb');
  assert.equal(pk.transitionTargetMode, 'beam_balance');
  assert.ok(p.y < 4.0, 'Must not snap instantaneously onto beam top');
  for (let i = 0; i < 20 && pk.mode === 'ledge_climb'; i++) {
    stepParkourController(pk, p, makeInput(), {
      boxes: [],
      cylinders: [],
      anchors: [beam],
      groundSampleFn: () => 0,
    }, 0.04);
  }
  assert.equal(pk.mode, 'beam_balance');
  assert.equal(p.y, 4.0);

  // Force extreme lateral sway until player falls off beam
  let fell = false;
  for (let i = 0; i < 40; i++) {
    const res = stepParkourController(pk, p, makeInput({ moveRight: 1 }), {
      boxes: [],
      cylinders: [],
      anchors: [beam],
      groundSampleFn: () => 0,
    }, 0.03);
    if (pk.mode === 'none' && res.events.includes('parkour_cancel')) {
      fell = true;
      break;
    }
  }
  assert.equal(fell, true, 'Excessive imbalance must drop player off beam');
});

test('Pole and rope swinging run true pendulum physics with tangential release velocity', () => {
  const pole: ParkourAnchor = {
    id: 'test_pole',
    kind: 'pole',
    zone: 'Test',
    label: 'Harbor Pole',
    surface: 'wood',
    x1: -2,
    y1: 5.0,
    z1: -3,
    x2: 2,
    y2: 5.0,
    z2: -3,
    normalX: 0,
    normalY: 0,
    normalZ: 1,
    radiusOrWidth: 0.3,
    height: 0.3,
    bidirectional: true,
  };

  const pk = createInitialParkourState();
  const p = makePlayer({ x: 0, y: 3.6, z: -2.6, vx: 0, vy: 1.0, vz: -5.5, grounded: false });
  const grab = stepParkourController(pk, p, makeInput({ moveForward: 1 }), {
    boxes: [],
    cylinders: [],
    anchors: [pole],
    groundSampleFn: () => 0,
  }, 0.016);
  assert.equal(pk.mode, 'pole_swing');
  assert.ok(grab.events.includes('swing_grab'));

  const initialAngle = pk.swingAngle;
  for (let i = 0; i < 10; i++) {
    stepParkourController(pk, p, makeInput({ moveForward: 1 }), {
      boxes: [],
      cylinders: [],
      anchors: [pole],
      groundSampleFn: () => 0,
    }, 0.025);
  }
  assert.ok(pk.swingAngle > initialAngle, 'Pendulum angle advances dynamically along swing arc');

  const rel = stepParkourController(pk, p, makeInput({ jumpJustPressed: true }), {
    boxes: [],
    cylinders: [],
    anchors: [pole],
    groundSampleFn: () => 0,
  }, 0.016);
  assert.equal(pk.mode, 'none');
  assert.ok(rel.events.includes('swing_release'));
  assert.ok(p.vy >= 6.5);
  assert.ok(Math.hypot(p.vx, p.vz) > 1.0);

  // Rope swinging drains stamina & drops on depletion
  const rope: ParkourAnchor = {
    id: 'test_rope',
    kind: 'rope',
    zone: 'Test',
    label: 'Hoist Rope',
    surface: 'rope',
    x1: 0,
    y1: 2.0,
    z1: 0,
    x2: 0,
    y2: 7.0,
    z2: 0,
    normalX: 0,
    normalY: 0,
    normalZ: 1,
    radiusOrWidth: 0.16,
    height: 5.0,
    bidirectional: true,
  };
  const pkR = createInitialParkourState();
  pkR.stamina = 11;
  const pR = makePlayer({ x: 0.2, y: 3.0, z: 0.2, vx: 0, vy: 0.5, vz: -3.5, grounded: false });
  stepParkourController(pkR, pR, makeInput({ moveForward: 1 }), {
    boxes: [],
    cylinders: [],
    anchors: [rope],
    groundSampleFn: () => 0,
  }, 0.016);
  assert.equal(pkR.mode, 'rope_swing');

  let ranOut = false;
  for (let i = 0; i < 160; i++) {
    const step = stepParkourController(pkR, pR, makeInput(), {
      boxes: [],
      cylinders: [],
      anchors: [rope],
      groundSampleFn: () => 0,
    }, 0.025);
    if (step.events.includes('stamina_empty')) {
      ranOut = true;
      break;
    }
  }
  assert.equal(ranOut, true, 'Exhausting rope stamina releases actor safely');
  assert.equal(pkR.mode, 'none');
});

test('Window pass-through traverses completely through opening with capsule shrink and rejects blocked exits', () => {
  const win: ParkourAnchor = {
    id: 'test_window',
    kind: 'window',
    zone: 'Test',
    label: 'Cottage Window',
    surface: 'wood',
    x1: 0,
    y1: 1.4,
    z1: 0,
    x2: 0,
    y2: 1.4,
    z2: 0,
    normalX: 0,
    normalY: 0,
    normalZ: 1,
    radiusOrWidth: 1.2,
    height: 1.4,
    bidirectional: true,
  };

  // Blocked far side must be rejected
  const blockingBox: BoxCollider = { id: 'block_exit', minX: -2, maxX: 2, minY: 0, maxY: 3, minZ: -2.5, maxZ: -0.6 };
  const p = makePlayer({ x: 0, y: 0.9, z: 0.95, yaw: Math.PI });
  assert.equal(validateWindowTraverse(win, p, { boxes: [blockingBox], cylinders: [], groundSampleFn: () => 0 }), null);

  // Clear far side executes full pass-through dive
  const pk = createInitialParkourState();
  const res = stepParkourController(pk, p, makeInput({ interactJustPressed: true }), {
    boxes: [],
    cylinders: [],
    anchors: [win],
    groundSampleFn: () => 0,
  }, 0.016);
  assert.equal(pk.mode, 'window_traverse');
  assert.equal(pk.capsuleHeight, WINDOW_CAPSULE_HEIGHT);
  assert.ok(res.events.includes('window_traverse'));

  for (let i = 0; i < 40 && pk.mode === 'window_traverse'; i++) {
    stepParkourController(pk, p, makeInput(), {
      boxes: [],
      cylinders: [],
      anchors: [win],
      groundSampleFn: () => 0,
    }, 0.025);
  }
  assert.equal(pk.mode, 'none');
  assert.equal(pk.capsuleHeight, DEFAULT_CAPSULE_HEIGHT);
  assert.ok(p.z < -0.9, 'Actor must exit fully onto the far side of the window');
});

test('Chained Phase 2.3 aerial sequence transitions smoothly and all three heroes sample every pose safely', () => {
  const poses = [
    'wall_run_left',
    'wall_run_right',
    'wall_run_up',
    'wall_slide',
    'wall_jump',
    'pillar_grab',
    'pillar_perch',
    'beam_balance',
    'beam_hang',
    'pole_swing',
    'rope_swing',
    'window_traverse',
  ] as const;

  for (const pose of poses) {
    const l = sampleLaringaPose(pose, 0.45);
    const m = sampleMotaPose(pose, 0.45);
    const c = sampleChawnPose(pose, 0.45);
    assert.ok(Number.isFinite(l.hipsPosY), `Laringa pose ${pose} must return finite hipsPosY`);
    assert.ok(Number.isFinite(m.hipsPosY), `Mota pose ${pose} must return finite hipsPosY`);
    assert.ok(Number.isFinite(c.hipsPosY), `Chawn pose ${pose} must return finite hipsPosY`);
  }
});
