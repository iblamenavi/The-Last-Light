import assert from 'node:assert/strict';
import test from 'node:test';
import { sampleChawnPose } from './characters/chawnPoses';
import { mapParkourModeToPose, PLAYABLE_HERO_IDS } from './characters/heroController';
import { sampleLaringaPose } from './characters/laringaPoses';
import { sampleMotaPose } from './characters/motaPoses';
import {
  COOP_EXACT_HUMAN_PLAYERS,
  createLocalControlOwnership,
  createPlayerIdentity,
  DEFAULT_AUTHORITY_VALIDATOR,
  DEFAULT_WORLD_OWNERSHIP_MAP,
  deserializeMovementSnapshot,
  serializeMovementSnapshot,
  validateCoopParty,
  type CoopGameplayEvent,
} from './coopFoundation';
import { DEFAULT_FALL_RULES, SHADOW_FOREST_FALL_RULES } from './lifeCycle';
import {
  calculateLongJumpPlan,
  canAttachClimbingTool,
  CHAIN_MAX_ANGLE,
  CHAIN_MAX_ANGULAR_VEL,
  computeChainLinkPositions,
  computeCornerTransitionPlan,
  findNearestTraversalBanner,
  solveTwoBoneIkAngles,
  validateChimneyShaft,
} from './parkourAdvancedMechanics';
import { stepParkourController } from './parkourController';
import {
  createInitialParkourActionInputState,
  isBlockHeld,
  isParkourHeld,
  setKeyXState,
  setVirtualBlockState,
  setVirtualParkourState,
} from './parkourInput';
import {
  createInitialParkourState,
  deserializeParkourNetworkFrame,
  resetParkourState,
  serializeParkourNetworkFrame,
  type ParkourAnchor,
  type ParkourInputSnapshot,
  type ParkourMode,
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

const SF1_MODES = [
  'handhold_climb',
  'corner_wrap',
  'chimney_climb',
  'banner_hang',
  'chain_swing',
  'tool_climb',
  'long_jump',
] as const;

// ---------------------------------------------------------------------------
// 1. Handhold & Crack Climbing
// ---------------------------------------------------------------------------

test('SF-1: handhold and crack climbing support attach, horizontal/vertical climb, wall block, stamina drain, and release', () => {
  const crackH: ParkourAnchor = {
    id: 'crack_h',
    kind: 'crack',
    zone: 'Test',
    label: 'Horizontal Crack',
    surface: 'rock',
    x1: -2.0,
    y1: 3.4,
    z1: 0,
    x2: 2.0,
    y2: 3.4,
    z2: 0,
    normalX: 0,
    normalY: 0,
    normalZ: 1,
    radiusOrWidth: 0.25,
    height: 1.6,
    climbOrientation: 'omni',
  };

  // Handhold works WITHOUT climbing pick tool equipped!
  const pk = createInitialParkourState('player_1');
  pk.availableToolIds = [];
  const p = makePlayer({ x: 0, y: 2.0, z: 0.5, grounded: false });
  const ctx = {
    boxes: [],
    cylinders: [],
    anchors: [crackH],
    groundSampleFn: () => 0,
    availableToolIds: [],
    heroId: 'laringa' as const,
  };

  const grab = stepParkourController(pk, p, makeInput({ parkourJustPressed: true }), ctx, 0.016);
  assert.equal(pk.mode, 'handhold_climb');
  assert.ok(grab.events.includes('handhold_grab'));
  assert.equal(pk.ikWeight, 1.0);

  // Move right horizontally along crack
  const startX = p.x;
  const startStam = pk.stamina;
  for (let i = 0; i < 10; i++) {
    stepParkourController(pk, p, makeInput({ moveRight: 1 }), ctx, 0.04);
  }
  assert.ok(p.x > startX + 0.4, `Expected horizontal crack movement, got ${p.x} from ${startX}`);
  assert.ok(pk.stamina < startStam, 'Expected stamina drain while climbing crack');

  // Drop safely with C
  const drop = stepParkourController(pk, p, makeInput({ crouchSlideJustPressed: true }), ctx, 0.016);
  assert.equal(pk.mode, 'none');
  assert.ok(drop.events.includes('parkour_cancel'));
  assert.ok(p.vy < 0);

  // Vertical crack upward/downward movement
  const crackV: ParkourAnchor = {
    id: 'crack_v',
    kind: 'crack',
    zone: 'Test',
    label: 'Vertical Crack',
    surface: 'stone',
    x1: 0,
    y1: 1.5,
    z1: 0,
    x2: 0,
    y2: 6.5,
    z2: 0,
    normalX: 0,
    normalY: 0,
    normalZ: 1,
    radiusOrWidth: 0.25,
    height: 5.0,
    climbOrientation: 'vertical',
  };
  const pkV = createInitialParkourState('player_2');
  const pV = makePlayer({ x: 0, y: 1.2, z: 0.5, grounded: false });
  const ctxV = { boxes: [], cylinders: [], anchors: [crackV], groundSampleFn: () => 0, heroId: 'chawn' as const };
  stepParkourController(pkV, pV, makeInput({ parkourJustPressed: true }), ctxV, 0.016);
  assert.equal(pkV.mode, 'handhold_climb');
  const startY = pV.y;
  for (let i = 0; i < 12; i++) {
    stepParkourController(pkV, pV, makeInput({ moveForward: 1 }), ctxV, 0.04);
  }
  assert.ok(pV.y > startY + 0.5, 'Expected upward vertical crack climbing');

  // Exhaust stamina forces fall release
  pkV.stamina = 0.05;
  const exh = stepParkourController(pkV, pV, makeInput({ moveForward: 1 }), ctxV, 0.1);
  assert.equal(pkV.mode, 'none');
  assert.ok(exh.events.includes('stamina_empty'));
});

// ---------------------------------------------------------------------------
// 2. Smooth 90-Degree Corner Climbing (Inner, Outer, Vertical & Blocked)
// ---------------------------------------------------------------------------

test('SF-1: inner, outer, and vertical 90-degree corner transitions validate geometry and reject blocked paths', () => {
  const fromSouth: ParkourAnchor = {
    id: 'hh_s',
    kind: 'handhold',
    zone: 'Test',
    label: 'South Handhold',
    surface: 'stone',
    x1: -2,
    y1: 4.0,
    z1: 0,
    x2: 2,
    y2: 4.0,
    z2: 0,
    normalX: 0,
    normalY: 0,
    normalZ: 1,
    radiusOrWidth: 0.3,
    height: 1.0,
    linkedAnchorIds: ['hh_e_outer', 'hh_e_inner', 'hh_upper'],
  };

  const outerEast: ParkourAnchor = {
    id: 'hh_e_outer',
    kind: 'handhold',
    zone: 'Test',
    label: 'Outer East',
    surface: 'stone',
    x1: 2,
    y1: 4.0,
    z1: 0,
    x2: 2,
    y2: 4.0,
    z2: -3,
    normalX: 1,
    normalY: 0,
    normalZ: 0,
    radiusOrWidth: 0.3,
    height: 1.0,
  };

  const innerEast: ParkourAnchor = {
    id: 'hh_e_inner',
    kind: 'handhold',
    zone: 'Test',
    label: 'Inner East',
    surface: 'stone',
    x1: 2,
    y1: 4.0,
    z1: 0.4,
    x2: 2,
    y2: 4.0,
    z2: 3.0,
    normalX: -1,
    normalY: 0,
    normalZ: 0,
    radiusOrWidth: 0.3,
    height: 1.0,
  };

  const upperSameFace: ParkourAnchor = {
    id: 'hh_upper',
    kind: 'handhold',
    zone: 'Test',
    label: 'Upper Vertical Hold',
    surface: 'stone',
    x1: 1.5,
    y1: 5.5,
    z1: 0,
    x2: 2.5,
    y2: 5.5,
    z2: 0,
    normalX: 0,
    normalY: 0,
    normalZ: 1,
    radiusOrWidth: 0.3,
    height: 1.0,
  };

  const openEnv = { boxes: [], cylinders: [], groundSampleFn: () => 0 };
  const playerAtEdge = { x: 1.9, y: 2.65, z: 0.34, yaw: Math.PI };

  const outerPlan = computeCornerTransitionPlan(fromSouth, 0.98, playerAtEdge, outerEast, 0.05, openEnv);
  assert.ok(outerPlan);
  assert.equal(outerPlan.kind, 'outer_horizontal');

  const innerPlan = computeCornerTransitionPlan(fromSouth, 0.98, playerAtEdge, innerEast, 0.1, openEnv);
  assert.ok(innerPlan);
  assert.equal(innerPlan.kind, 'inner_horizontal');

  const vertPlan = computeCornerTransitionPlan(fromSouth, 0.98, playerAtEdge, upperSameFace, 0.5, openEnv);
  assert.ok(vertPlan);
  assert.equal(vertPlan.kind, 'vertical');

  // Blocked corner path MUST be rejected (never teleport through wall!)
  const blocker: BoxCollider = {
    id: 'corner_blocker',
    minX: 1.8,
    maxX: 3.2,
    minY: 1.5,
    maxY: 5.5,
    minZ: -1.0,
    maxZ: 1.0,
  };
  const blockedPlan = computeCornerTransitionPlan(fromSouth, 0.98, playerAtEdge, outerEast, 0.05, {
    boxes: [blocker],
    cylinders: [],
    groundSampleFn: () => 0,
  });
  assert.equal(blockedPlan, null, 'Blocked corner path must return null');

  // Live controller smoothly runs corner_wrap with zero teleport
  const pk = createInitialParkourState('player_1');
  pk.mode = 'handhold_climb';
  pk.anchorId = fromSouth.id;
  pk.anchorParamT = 0.98;
  const p = makePlayer({ ...playerAtEdge, grounded: false });
  const ctx = { boxes: [], cylinders: [], anchors: [fromSouth, outerEast], groundSampleFn: () => 0 };
  stepParkourController(pk, p, makeInput({ moveRight: 1 }), ctx, 0.05);
  assert.equal(pk.mode, 'corner_wrap');
  assert.equal(pk.cornerKind, 'outer_horizontal');

  // Step halfway and verify continuous intermediate coordinates
  for (let i = 0; i < 4; i++) {
    stepParkourController(pk, p, makeInput({ moveRight: 1 }), ctx, 0.04);
  }
  assert.equal(pk.mode, 'corner_wrap');
  assert.ok(pk.progress > 0 && pk.progress < 1);

  // Finish wrap onto outerEast
  for (let i = 0; i < 15 && pk.mode === 'corner_wrap'; i++) {
    stepParkourController(pk, p, makeInput({ moveRight: 1 }), ctx, 0.04);
  }
  assert.equal(pk.mode, 'handhold_climb');
  assert.equal(pk.anchorId, outerEast.id);
});

// ---------------------------------------------------------------------------
// 3. Chimney Climbing & Invalid Shaft Rejection
// ---------------------------------------------------------------------------

test('SF-1: chimney climbing alternates wall pushes, exits top safely, and rejects invalid shafts', () => {
  const validShaft: ParkourAnchor = {
    id: 'chimney_ok',
    kind: 'chimney',
    zone: 'Test',
    label: 'Stone Chimney',
    surface: 'stone',
    x1: 0,
    y1: 0,
    z1: 0,
    x2: 0,
    y2: 0,
    z2: 0,
    normalX: 1,
    normalY: 0,
    normalZ: 0,
    opposingNormalX: -1,
    opposingNormalY: 0,
    opposingNormalZ: 0,
    radiusOrWidth: 1.4,
    shaftWidth: 1.4,
    height: 5.0,
  };

  assert.equal(validateChimneyShaft(validShaft).valid, true);
  assert.equal(validateChimneyShaft({ ...validShaft, shaftWidth: 0.4, radiusOrWidth: 0.4 }).reason, 'shaft_too_narrow');
  assert.equal(validateChimneyShaft({ ...validShaft, shaftWidth: 4.0, radiusOrWidth: 4.0 }).reason, 'shaft_too_wide');
  assert.equal(
    validateChimneyShaft({ ...validShaft, opposingNormalX: 0, opposingNormalZ: 1 }).reason,
    'walls_not_opposing'
  );

  const pk = createInitialParkourState('player_1');
  const p = makePlayer({ x: 0.1, y: 1.2, z: 0, grounded: false });
  const ctx = {
    boxes: [],
    cylinders: [],
    anchors: [validShaft],
    groundSampleFn: (_x: number, y: number) => (y > 4.5 ? 5.0 : 0),
    heroId: 'mota' as const,
  };

  const enter = stepParkourController(pk, p, makeInput({ parkourJustPressed: true }), ctx, 0.016);
  assert.equal(pk.mode, 'chimney_climb');
  assert.ok(enter.events.includes('chimney_grab'));

  let sawPush = false;
  const startY = p.y;
  const startStam = pk.stamina;
  for (let i = 0; i < 40 && pk.mode === 'chimney_climb'; i++) {
    const r = stepParkourController(pk, p, makeInput({ moveForward: 1 }), ctx, 0.05);
    if (r.events.includes('chimney_push')) sawPush = true;
  }
  const finalMode = (pk as { mode: ParkourMode }).mode;
  assert.ok(sawPush, 'Expected alternating wall push events during chimney ascent');
  assert.ok(pk.stamina < startStam || finalMode === 'none');
  assert.ok(p.y > startY + 2.5);
  assert.equal(finalMode, 'none', 'Expected clean exit onto top ledge');
  assert.equal(p.grounded, true);
});

// ---------------------------------------------------------------------------
// 4. Hanging Banner Traversal (Decorative Strictly Ignored)
// ---------------------------------------------------------------------------

test('SF-1: traversal banner hangs, slides down, and leaps off while decorative banners remain ungrabbable', () => {
  const decorativeBanner: ParkourAnchor = {
    id: 'banner_decor',
    kind: 'banner',
    zone: 'Test',
    label: 'Decorative Banner',
    surface: 'cloth',
    x1: 0,
    y1: 8,
    z1: 0,
    x2: 0,
    y2: 3,
    z2: 0,
    normalX: 0,
    normalY: 0,
    normalZ: 1,
    radiusOrWidth: 0.8,
    height: 5,
    traversalEnabled: false,
  };
  const travBanner: ParkourAnchor = {
    ...decorativeBanner,
    id: 'banner_trav',
    label: 'Climb Banner',
    x1: 4,
    x2: 4,
    traversalEnabled: true,
  };

  assert.equal(findNearestTraversalBanner({ x: 0, y: 5.0, z: 0.3 }, [decorativeBanner], null), null);
  assert.ok(findNearestTraversalBanner({ x: 4, y: 5.0, z: 0.3 }, [decorativeBanner, travBanner], null));

  const pk = createInitialParkourState('player_1');
  const p = makePlayer({ x: 4, y: 5.2, z: 0.3, grounded: false });
  const ctx = { boxes: [], cylinders: [], anchors: [decorativeBanner, travBanner], groundSampleFn: () => 0 };

  const grab = stepParkourController(pk, p, makeInput(), ctx, 0.016);
  assert.equal(pk.mode, 'banner_hang');
  assert.ok(grab.events.includes('banner_grab'));

  const topY = p.y;
  for (let i = 0; i < 8; i++) {
    stepParkourController(pk, p, makeInput({ moveForward: -1 }), ctx, 0.05);
  }
  assert.ok(p.y < topY - 0.5, 'Expected controlled downward slide on banner');

  const jump = stepParkourController(pk, p, makeInput({ jumpJustPressed: true }), ctx, 0.016);
  assert.equal(pk.mode, 'none');
  assert.ok(jump.events.includes('banner_release'));
  assert.ok(p.vy > 4.0);
});

// ---------------------------------------------------------------------------
// 5. Chain Swinging & Synchronized Visual Link Positions
// ---------------------------------------------------------------------------

test('SF-1: chain swing pumps stably within clamps, syncs link positions, releases, and transfers to linked chain', () => {
  const chainA: ParkourAnchor = {
    id: 'chain_a',
    kind: 'chain',
    zone: 'Test',
    label: 'Chain A',
    surface: 'chain',
    x1: 0,
    y1: 12,
    z1: 0,
    x2: 0,
    y2: 6,
    z2: 0,
    normalX: 0,
    normalY: 0,
    normalZ: 1,
    radiusOrWidth: 0.16,
    height: 6,
    linkedAnchorIds: ['chain_b'],
  };
  const chainB: ParkourAnchor = {
    ...chainA,
    id: 'chain_b',
    label: 'Chain B',
    x1: 0,
    z1: -4.2,
    x2: 0,
    z2: -4.2,
    linkedAnchorIds: ['chain_a'],
  };

  const pk = createInitialParkourState('player_1');
  const p = makePlayer({ x: 0, y: 7.2, z: -0.2, vz: -5.0, grounded: false });
  const ctx = { boxes: [], cylinders: [], anchors: [chainA, chainB], groundSampleFn: () => 0 };

  const grab = stepParkourController(pk, p, makeInput({ moveForward: 1 }), ctx, 0.016);
  assert.equal(pk.mode, 'chain_swing');
  assert.ok(grab.events.includes('chain_grab'));

  // Pump heavily and confirm stability clamps hold
  for (let i = 0; i < 40; i++) {
    stepParkourController(pk, p, makeInput({ moveForward: 1 }), ctx, 0.04);
    assert.ok(Math.abs(pk.swingAngle) <= CHAIN_MAX_ANGLE + 1e-4);
    assert.ok(Math.abs(pk.swingAngularVel) <= CHAIN_MAX_ANGULAR_VEL + 1e-4);
  }

  // Visual chain link positions match authoritative hand coordinates
  const links = computeChainLinkPositions(
    pk.swingPivotX,
    pk.swingPivotY,
    pk.swingPivotZ,
    pk.swingAxisX,
    pk.swingAxisZ,
    pk.swingAngle,
    pk.swingLength,
    6
  );
  assert.equal(links.length, 7);
  const tip = links[links.length - 1];
  assert.ok(Math.hypot(tip.x - p.x, tip.y - (p.y + 1.4), tip.z - p.z) < 0.05);

  // Transfer to authored linked chain while holding parkour + jump
  const xfer = stepParkourController(pk, p, makeInput({ jumpJustPressed: true, parkourHeld: true }), ctx, 0.016);
  assert.equal(pk.mode, 'chain_swing');
  assert.equal(pk.anchorId, 'chain_b');
  assert.ok(xfer.events.includes('chain_transfer'));

  // Release with momentum
  const rel = stepParkourController(pk, p, makeInput({ jumpJustPressed: true, parkourHeld: false }), ctx, 0.016);
  assert.equal(pk.mode, 'none');
  assert.ok(rel.events.includes('chain_release'));
  assert.ok(p.vy > 4.0);
});

// ---------------------------------------------------------------------------
// 6. Climbing Tools Validation
// ---------------------------------------------------------------------------

test('SF-1: climbing tools attach only to compatible owned tool_surface anchors and never block ordinary handholds', () => {
  const toolWall: ParkourAnchor = {
    id: 'tool_rock',
    kind: 'tool_surface',
    zone: 'Test',
    label: 'Sheer Cliff Pick Face',
    surface: 'rock',
    x1: 0,
    y1: 2,
    z1: 0,
    x2: 0,
    y2: 8,
    z2: 0,
    normalX: 0,
    normalY: 0,
    normalZ: 1,
    radiusOrWidth: 0.4,
    height: 6,
    requiresTool: true,
    requiredToolId: 'climbing_pick',
  };
  const incompatibleCloth: ParkourAnchor = { ...toolWall, id: 'tool_cloth', surface: 'cloth' };

  assert.equal(canAttachClimbingTool(toolWall, ['climbing_pick']).allowed, true);
  assert.equal(canAttachClimbingTool(toolWall, []).reason, 'tool_missing');
  assert.equal(canAttachClimbingTool(incompatibleCloth, ['climbing_pick']).reason, 'incompatible_surface');

  // Controller rejects without tool
  const pkNoTool = createInitialParkourState('player_1');
  pkNoTool.availableToolIds = [];
  const p1 = makePlayer({ x: 0, y: 3.0, z: 0.5, grounded: false });
  stepParkourController(
    pkNoTool,
    p1,
    makeInput({ parkourJustPressed: true }),
    { boxes: [], cylinders: [], anchors: [toolWall], groundSampleFn: () => 0, availableToolIds: [] },
    0.016
  );
  assert.equal(pkNoTool.mode, 'none');

  // Controller attaches & climbs with tool owned
  const pkTool = createInitialParkourState('player_1');
  const p2 = makePlayer({ x: 0, y: 3.0, z: 0.5, grounded: false });
  const ctx = { boxes: [], cylinders: [], anchors: [toolWall], groundSampleFn: () => 0, availableToolIds: ['climbing_pick'] };
  const att = stepParkourController(pkTool, p2, makeInput({ parkourJustPressed: true }), ctx, 0.016);
  assert.equal(pkTool.mode, 'tool_climb');
  assert.ok(att.events.includes('tool_attach'));
  const startY = p2.y;
  for (let i = 0; i < 10; i++) {
    stepParkourController(pkTool, p2, makeInput({ moveForward: 1 }), ctx, 0.04);
  }
  assert.ok(p2.y > startY + 0.4);
});

// ---------------------------------------------------------------------------
// 7. Precision / Long Jump & Late-Save Ledge Catch
// ---------------------------------------------------------------------------

test('SF-1: long jump uses ballistic flight without teleporting and triggers late-save ledge catch when reachable', () => {
  const plan = calculateLongJumpPlan(
    { x: 0, y: 0, z: 0, yaw: 0 },
    0,
    -1,
    { boxes: [], cylinders: [], groundSampleFn: () => 0 }
  );
  assert.equal(plan.reachable, true);
  assert.ok(plan.projectedDistance > 4.5);

  const pk = createInitialParkourState('player_1');
  const p = makePlayer({ x: 0, y: 0, z: 0, vz: -6.2, yaw: Math.PI, grounded: true });
  const ctx = { boxes: [], cylinders: [], anchors: [], groundSampleFn: () => 0 };
  const start = stepParkourController(
    pk,
    p,
    makeInput({ moveForward: 1, sprintHeld: true, parkourHeld: true, jumpJustPressed: true }),
    ctx,
    0.016
  );
  assert.equal(pk.mode, 'long_jump');
  assert.ok(start.events.includes('long_jump_start'));
  assert.ok(p.z > -1.0, 'Must launch smoothly rather than teleporting to landing spot');

  // Late-save ledge catch near apex/descent
  const saveLedge: ParkourAnchor = {
    id: 'late_save_ledge',
    kind: 'ledge',
    zone: 'Test',
    label: 'Save Ledge',
    surface: 'stone',
    x1: -2,
    y1: 2.0,
    z1: -3.2,
    x2: 2,
    y2: 2.0,
    z2: -3.2,
    normalX: 0,
    normalY: 0,
    normalZ: 1,
    radiusOrWidth: 0.4,
    height: 2.0,
  };
  const pkSave = createInitialParkourState('player_1');
  pkSave.mode = 'long_jump';
  pkSave.lateSaveWindowTimer = 0.25;
  const pSave = makePlayer({ x: 0, y: 0.8, z: -2.8, vy: -0.4, vz: -5.0, grounded: false });
  const saveRes = stepParkourController(
    pkSave,
    pSave,
    makeInput(),
    { boxes: [], cylinders: [], anchors: [saveLedge], groundSampleFn: () => -10 },
    0.016
  );
  assert.ok(saveRes.events.includes('long_jump_late_save'));
  assert.equal(pkSave.mode, 'ledge_hang');
  assert.equal(pkSave.anchorId, 'late_save_ledge');
});

// ---------------------------------------------------------------------------
// 8. Three-Hero Compatibility, Poses, Analytical Two-Bone IK & Death/Respawn
// ---------------------------------------------------------------------------

test('SF-1: all three heroes (Laringa, Mota Khassi, Chawn) support every SF-1 pose and finite two-bone IK', () => {
  for (const mode of SF1_MODES) {
    assert.equal(mapParkourModeToPose(mode), mode);
    const l = sampleLaringaPose(mode, 0.45);
    const m = sampleMotaPose(mode, 0.45);
    const c = sampleChawnPose(mode, 0.45);
    assert.ok(Number.isFinite(l.hipsPosY) && Number.isFinite(l.leftShoulderRot.x));
    assert.ok(Number.isFinite(m.hipsPosY) && Number.isFinite(m.leftShoulderRot.x));
    assert.ok(Number.isFinite(c.hipsPosY) && Number.isFinite(c.leftShoulderRot.x));
  }

  // Analytical two-bone IK produces strictly finite angles within and outside reach
  const inReach = solveTwoBoneIkAngles(0.1, -0.45, -0.2, 0.34, 0.31, 1);
  assert.equal(inReach.withinReach, true);
  assert.ok(Number.isFinite(inReach.upperPitch) && Number.isFinite(inReach.hingeAngle));

  const outOfReach = solveTwoBoneIkAngles(0.0, 2.0, -5.0, 0.34, 0.31, -1);
  assert.equal(outOfReach.withinReach, false);
  assert.ok(Number.isFinite(outOfReach.upperPitch) && Number.isFinite(outOfReach.hingeAngle));

  // Death/respawn clears all SF-1 fields cleanly
  const pk = createInitialParkourState('player_mota');
  pk.mode = 'chimney_climb';
  pk.chimneySide = -1;
  pk.activeToolId = 'climbing_pick';
  pk.bannerParamT = 0.6;
  pk.ikWeight = 1.0;
  pk.lateSaveWindowTimer = 0.2;
  resetParkourState(pk);
  assert.equal(pk.mode, 'none');
  assert.equal(pk.chimneySide, 0);
  assert.equal(pk.activeToolId, null);
  assert.equal(pk.bannerParamT, 0);
  assert.equal(pk.ikWeight, 0);
  assert.equal(pk.lateSaveWindowTimer, 0);
});

// ---------------------------------------------------------------------------
// 9. Three-Player Co-op Compatibility Foundation, Serialization & Authority
// ---------------------------------------------------------------------------

test('SF-1: co-op identity, 3-human party validation, serialization round-trip, events, and authority validator work cleanly', () => {
  const p1 = createPlayerIdentity('uid_1', 'laringa', false, 'Player 1');
  const p2 = createPlayerIdentity('uid_2', 'mota', true, 'Player 2'); // Local player NOT assumed to be Laringa!
  const p3 = createPlayerIdentity('uid_3', 'chawn', false, 'Player 3');

  assert.equal(COOP_EXACT_HUMAN_PLAYERS, 3);
  assert.equal(validateCoopParty([p1, p2, p3]).valid, true);
  assert.equal(validateCoopParty([p1, p2]).valid, false, 'No solo/2-player fallback allowed');
  assert.equal(validateCoopParty([p1, p1, p3]).valid, false, 'Duplicate IDs rejected');

  const ownership = createLocalControlOwnership(p2);
  assert.equal(ownership.localHeroId, 'mota');
  assert.equal(ownership.allowAiSubstitution, false);

  assert.equal(DEFAULT_WORLD_OWNERSHIP_MAP.enemies, 'host_server');
  assert.equal(DEFAULT_WORLD_OWNERSHIP_MAP.animationState, 'derived_visual_only');

  // Structured event emission during gameplay step
  const emitted: CoopGameplayEvent[] = [];
  const pk = createInitialParkourState(p2.playerId);
  const player = makePlayer({ x: 0, y: 0, z: 0, vz: -6.0, yaw: Math.PI, grounded: true });
  stepParkourController(
    pk,
    player,
    makeInput({ moveForward: 1, sprintHeld: true, parkourHeld: true, jumpJustPressed: true }),
    {
      boxes: [],
      cylinders: [],
      anchors: [],
      groundSampleFn: () => 0,
      heroId: 'mota',
      ownerPlayerId: p2.playerId,
      tick: 42,
      onCoopEvent: (ev) => emitted.push(ev),
    },
    0.016
  );
  assert.ok(emitted.some((e) => e.type === 'parkour_attach' && e.heroId === 'mota' && e.playerId === 'uid_2'));
  assert.ok(emitted.some((e) => e.type === 'jump' && e.kind === 'long'));

  // Round-trip serialization & deserialization
  const frame = serializeParkourNetworkFrame(p2.playerId, 42, player, pk);
  assert.ok(deserializeParkourNetworkFrame(JSON.parse(JSON.stringify(frame))));
  assert.equal(deserializeParkourNetworkFrame({ bad: true }), null);

  const snap1 = serializeMovementSnapshot(p2, 42, player, pk, frame);
  const roundTrip = deserializeMovementSnapshot(JSON.parse(JSON.stringify(snap1)));
  assert.ok(roundTrip);
  assert.equal(roundTrip.heroId, 'mota');
  assert.equal(roundTrip.playerId, 'uid_2');

  // Authority validator accepts normal step & rejects teleportation
  const snapNext = { ...snap1, tick: 43, x: snap1.x + 0.12 };
  assert.equal(DEFAULT_AUTHORITY_VALIDATOR.validateMovement(snap1, snapNext, 0.016).accepted, true);
  const teleport = { ...snap1, tick: 43, x: snap1.x + 25.0 };
  assert.equal(DEFAULT_AUTHORITY_VALIDATOR.validateMovement(snap1, teleport, 0.016).accepted, false);

  // Confirm all 3 heroes are registered and SF-0 fall configs stay distinct
  assert.deepEqual([...PLAYABLE_HERO_IDS], ['laringa', 'mota', 'chawn']);
  assert.equal(DEFAULT_FALL_RULES.fatalFallHeight, 18.5);
  assert.equal(SHADOW_FOREST_FALL_RULES.fatalFallHeight, 12.0);
});

// ---------------------------------------------------------------------------
// 10. Mobile Multitouch Simultaneous Input Compatibility
// ---------------------------------------------------------------------------

test('SF-1: mobile multitouch allows simultaneous parkour X and block Q holds without interfering with SF-0 KeyX', () => {
  const st = createInitialParkourActionInputState();
  setVirtualParkourState(st, true);
  setVirtualBlockState(st, true);
  assert.equal(isParkourHeld(st), true);
  assert.equal(isBlockHeld(st), true);

  setKeyXState(st, true, true);
  setVirtualParkourState(st, false);
  assert.equal(isParkourHeld(st), true);
  setKeyXState(st, false, false);
  assert.equal(isParkourHeld(st), false);
  assert.equal(isBlockHeld(st), true);
  setVirtualBlockState(st, false);
  assert.equal(isBlockHeld(st), false);
});
