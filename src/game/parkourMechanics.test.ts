import assert from 'node:assert/strict';
import test from 'node:test';
import {
  COASTAL_PARKOUR_ANCHORS,
  createCoastalParkourSpatialIndex,
} from './coastal/coastalParkourMap';
import {
  BACKFLIP_DURATION,
  BACKFLIP_HORIZ_SPEED,
  CLIFF_STAMINA_DRAIN_CLIMB,
  LEDGE_CLIMB_DURATION,
  LEDGE_HANG_OFFSET,
  ROLL_DURATION,
  SLIDE_BURST_SPEED,
  SLIDE_MAX_DURATION,
  VAULT_DURATION,
  computeLedgePlacement,
  hasHeadroomToStand,
  stepParkourController,
  validateLedgeClimbUp,
  validateVaultClearance,
  type ParkourStepContext,
} from './parkourController';
import {
  DEFAULT_CAPSULE_HEIGHT,
  DEFAULT_CROUCH_HEIGHT,
  DEFAULT_ROLL_HEIGHT,
  DEFAULT_SLIDE_HEIGHT,
  createInitialParkourState,
  resetParkourState,
  serializeParkourNetworkFrame,
  type ParkourAnchor,
  type ParkourInputSnapshot,
} from './parkourTypes';
import { createInitialPlayerState } from './physics';
import type { BoxCollider, PlayerState } from './types';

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
    cameraYaw: 0, // camera looks along -Z
    ...overrides,
  };
}

function makePlayer(x = 0, y = 0, z = 0, yaw = Math.PI): PlayerState {
  const p = createInitialPlayerState();
  p.x = x;
  p.y = y;
  p.z = z;
  p.groundY = y;
  p.yaw = yaw;
  p.grounded = true;
  return p;
}

function findAnchor(id: string): ParkourAnchor {
  const found = COASTAL_PARKOUR_ANCHORS.find((a) => a.id === id);
  assert.ok(found, `Expected coastal anchor ${id} to exist`);
  return found;
}

function assertFinitePlayer(p: PlayerState, label: string): void {
  for (const [k, v] of [
    ['x', p.x],
    ['y', p.y],
    ['z', p.z],
    ['vx', p.vx],
    ['vy', p.vy],
    ['vz', p.vz],
    ['yaw', p.yaw],
  ] as const) {
    assert.ok(Number.isFinite(v), `${label}: ${k} must be finite, got ${v}`);
  }
}

test('Phase 2.2: Crouch resizes capsule and stands back up when headroom is clear', () => {
  const parkour = createInitialParkourState();
  const player = makePlayer(0, 0, 0);
  const ctx: ParkourStepContext = {
    boxes: [],
    cylinders: [],
    groundSampleFn: () => 0,
  };

  // Press crouch while stationary
  const r1 = stepParkourController(
    parkour,
    player,
    makeInput({ crouchSlideHeld: true, crouchSlideJustPressed: true }),
    ctx,
    0.016
  );
  assert.equal(parkour.mode, 'crouch');
  assert.equal(parkour.capsuleHeight, DEFAULT_CROUCH_HEIGHT);
  assert.ok(r1.overridePhysics);
  assert.ok(r1.events.includes('crouch_start'));

  // Release crouch -> toggle off on next press when headroom clear
  stepParkourController(parkour, player, makeInput({ crouchSlideJustPressed: true }), ctx, 0.016);
  assert.equal(parkour.mode, 'none');
  assert.equal(parkour.capsuleHeight, DEFAULT_CAPSULE_HEIGHT);
});

test('Phase 2.2: Low ceiling blocks standing up from crouch', () => {
  const parkour = createInitialParkourState();
  const player = makePlayer(0, 0, 0);
  const lowCeiling: BoxCollider = {
    id: 'low_beam',
    minX: -2,
    maxX: 2,
    minY: 1.15,
    maxY: 1.6,
    minZ: -2,
    maxZ: 2,
  };
  const ctx: ParkourStepContext = {
    boxes: [lowCeiling],
    cylinders: [],
    groundSampleFn: () => 0,
  };

  assert.equal(
    hasHeadroomToStand(0, 0, 0, DEFAULT_CROUCH_HEIGHT, DEFAULT_CAPSULE_HEIGHT, 0.42, [lowCeiling], []),
    false
  );

  // Enter crouch under beam
  stepParkourController(
    parkour,
    player,
    makeInput({ crouchSlideHeld: true, crouchSlideJustPressed: true }),
    ctx,
    0.016
  );
  assert.equal(parkour.mode, 'crouch');

  // Attempt to release crouch AND press jump under beam -> must stay crouched!
  const blocked = stepParkourController(
    parkour,
    player,
    makeInput({ crouchSlideHeld: false, crouchSlideJustPressed: true, jumpJustPressed: true }),
    ctx,
    0.016
  );
  assert.equal(parkour.mode, 'crouch');
  assert.equal(parkour.crouchBlocked, true);
  assert.equal(blocked.consumedJump, true);

  // Move out from under beam -> can stand up cleanly
  player.x = 5;
  stepParkourController(parkour, player, makeInput({ crouchSlideHeld: false }), ctx, 0.016);
  assert.equal(parkour.mode, 'none');
  assert.equal(parkour.capsuleHeight, DEFAULT_CAPSULE_HEIGHT);
});

test('Phase 2.2: Sprint-to-slide gives momentum burst, shrinks capsule, decelerates with friction, and recovers', () => {
  const parkour = createInitialParkourState();
  const player = makePlayer(0, 0, 0, Math.PI); // facing -Z
  player.vx = 0;
  player.vz = -7.2;
  player.moveSpeed = 7.2;
  const ctx: ParkourStepContext = {
    boxes: [],
    cylinders: [],
    groundSampleFn: () => 0,
  };

  const enter = stepParkourController(
    parkour,
    player,
    makeInput({ moveForward: 1, sprintHeld: true, crouchSlideHeld: true, crouchSlideJustPressed: true }),
    ctx,
    0.016
  );
  assert.equal(parkour.mode, 'slide');
  assert.equal(parkour.capsuleHeight, DEFAULT_SLIDE_HEIGHT);
  assert.ok(enter.events.includes('slide_start'));
  const startSpeed = Math.hypot(player.vx, player.vz);
  assert.ok(startSpeed >= SLIDE_BURST_SPEED - 0.1, `Expected slide burst >= ${SLIDE_BURST_SPEED}, got ${startSpeed}`);

  // Step halfway through slide: friction must reduce speed while still moving forward (-Z)
  for (let i = 0; i < 16; i++) {
    stepParkourController(parkour, player, makeInput({ moveForward: 1 }), ctx, 0.02);
  }
  assert.ok(player.z < -1.2, 'Player must travel forward during slide');
  assert.ok(Math.hypot(player.vx, player.vz) < startSpeed, 'Slide friction must slow speed');

  // Run past max duration -> recovers cleanly back to normal running state
  const maxSteps = Math.ceil((SLIDE_MAX_DURATION + 0.3) / 0.02);
  for (let i = 0; i < maxSteps; i++) {
    stepParkourController(parkour, player, makeInput({ moveForward: 1 }), ctx, 0.02);
  }
  assert.equal(parkour.mode, 'none');
  assert.equal(parkour.capsuleHeight, DEFAULT_CAPSULE_HEIGHT);
  assertFinitePlayer(player, 'slide-recovery');
});

test('Phase 2.2: Landing roll activates after qualifying fall with forward speed, rotates 360°, and mitigates damage', () => {
  const parkour = createInitialParkourState();
  const player = makePlayer(0, 0, 0, Math.PI);
  player.vz = -6.0;
  player.moveSpeed = 6.0;
  const ctx: ParkourStepContext = {
    boxes: [],
    cylinders: [],
    groundSampleFn: () => 0,
    justLanded: true,
    fallDistance: 5.5,
  };

  const enter = stepParkourController(parkour, player, makeInput({ moveForward: 1 }), ctx, 0.016);
  assert.equal(parkour.mode, 'roll');
  assert.equal(parkour.capsuleHeight, DEFAULT_ROLL_HEIGHT);
  assert.equal(enter.rollMitigatesFall, true);
  assert.ok(enter.events.includes('roll_start'));

  let maxPitch = 0;
  const steps = Math.ceil(ROLL_DURATION / 0.02) + 2;
  for (let i = 0; i < steps; i++) {
    stepParkourController(
      parkour,
      player,
      makeInput({ moveForward: 1 }),
      { boxes: [], cylinders: [], groundSampleFn: () => 0 },
      0.02
    );
    maxPitch = Math.max(maxPitch, parkour.bodyPitch);
  }
  assert.ok(maxPitch > Math.PI * 1.6, `Expected full forward pitch rotation during roll, max=${maxPitch}`);
  assert.equal(parkour.mode, 'none');
  assert.ok(player.z < -1.5, 'Landing roll must preserve forward momentum');
  assert.equal(parkour.capsuleHeight, DEFAULT_CAPSULE_HEIGHT);
});

test('Phase 2.2: Vault clears registered coastal vaultable anchor and lands safely on opposite side', () => {
  const counter = findAnchor('vault_spawn_parapet_w');
  const cx = (counter.x1 + counter.x2) * 0.5;
  const player = makePlayer(cx, counter.y1, counter.z1 + 1.35, Math.PI); // south side facing north (-Z)
  const ctx: ParkourStepContext = {
    boxes: [],
    cylinders: [],
    groundSampleFn: () => counter.y1,
    anchors: [counter],
  };

  const plan = validateVaultClearance(counter, player, 0, -1, ctx);
  assert.ok(plan, 'Expected vault plan on clear parapet');
  assert.ok(plan.targetZ < counter.z1, 'Target landing should be on north side of parapet');

  const parkour = createInitialParkourState();
  const res = stepParkourController(
    parkour,
    player,
    makeInput({ moveForward: 1, parkourJustPressed: true }),
    ctx,
    0.016
  );
  assert.equal(parkour.mode, 'vault');
  assert.ok(res.events.includes('vault_start'));

  let peakY = player.y;
  const steps = Math.ceil(VAULT_DURATION / 0.02) + 4;
  for (let i = 0; i < steps; i++) {
    stepParkourController(parkour, player, makeInput({ moveForward: 1 }), ctx, 0.02);
    peakY = Math.max(peakY, player.y);
  }
  assert.ok(peakY > counter.y1 + counter.height, 'Vault trajectory must clear obstacle top');
  assert.equal(parkour.mode, 'none');
  assert.ok(player.z < counter.z1 - 0.5, 'Player must land on opposite side after vault');
  assert.equal(player.grounded, true);
});

test('Phase 2.2: Blocked vault landing is safely rejected without clipping into solid wall', () => {
  const counter = findAnchor('vault_spawn_parapet_w');
  const cx = (counter.x1 + counter.x2) * 0.5;
  const player = makePlayer(cx, counter.y1, counter.z1 + 1.3, Math.PI);
  const blockingWall: BoxCollider = {
    id: 'vault_blocker',
    minX: cx - 3,
    maxX: cx + 3,
    minY: counter.y1,
    maxY: counter.y1 + 4,
    minZ: counter.z1 - 2.2,
    maxZ: counter.z1 - 0.5,
  };
  const ctx: ParkourStepContext = {
    boxes: [blockingWall],
    cylinders: [],
    groundSampleFn: () => counter.y1,
    anchors: [counter],
  };

  assert.equal(validateVaultClearance(counter, player, 0, -1, ctx), null);

  const parkour = createInitialParkourState();
  stepParkourController(
    parkour,
    player,
    makeInput({ moveForward: 1, parkourJustPressed: true }),
    ctx,
    0.016
  );
  assert.notEqual(parkour.mode, 'vault', 'Blocked vault must not engage');
});

test('Phase 2.2: Ledge grab, hang stability, endpoint-clamped shimmy, connected seam transfer, and climb-up validation', () => {
  const pierWest = findAnchor('ledge_pier_main_west');
  const pierNorth = findAnchor('ledge_pier_main_north');
  const parkour = createInitialParkourState();
  const midZ = (pierWest.z1 + pierWest.z2) * 0.5;
  const player = makePlayer(pierWest.x1 - 0.72, pierWest.y1 - 1.5, midZ, Math.PI / 2);
  player.grounded = false;
  player.vy = -1.2;

  const ctx: ParkourStepContext = {
    boxes: [],
    cylinders: [],
    groundSampleFn: () => pierWest.y1,
    anchors: [pierWest, pierNorth],
  };

  // Auto-grab reachable coastal ledge while airborne
  const grab = stepParkourController(parkour, player, makeInput(), ctx, 0.016);
  assert.equal(parkour.mode, 'ledge_grab');
  assert.equal(parkour.anchorId, pierWest.id);
  assert.ok(grab.events.includes('ledge_grab'));

  // Finish grab lerp -> enters stable ledge_hang facing inward normal (+X)
  for (let i = 0; i < 15; i++) {
    stepParkourController(parkour, player, makeInput(), ctx, 0.02);
  }
  assert.equal(parkour.mode, 'ledge_hang');
  const expected = computeLedgePlacement(pierWest, parkour.anchorParamT);
  assert.ok(Math.abs(player.x - expected.x) < 0.05, 'Stable hang offset outward from wall');
  assert.ok(Math.abs(player.x - (pierWest.x1 - LEDGE_HANG_OFFSET)) < 0.08);
  assert.ok(Math.sin(player.yaw) > 0.9, 'Player must face inward toward ledge normal (+X)');

  // Shimmy left (toward z = -3.5 corner connecting to pierNorth!)
  // Facing +X (east), player's left is -Z (north). Camera yaw -Math.PI/2 faces east so moveRight = -1 moves left.
  for (let i = 0; i < 110; i++) {
    stepParkourController(
      parkour,
      player,
      makeInput({ cameraYaw: -Math.PI / 2, moveRight: -1 }),
      ctx,
      0.025
    );
  }
  assert.equal(
    parkour.anchorId,
    pierNorth.id,
    'Shimmying past shared pier corner must transfer cleanly to connected ledge_pier_main_north'
  );

  // Blocked climb-up overhead check prevents clipping through ceiling
  const roofBlock: BoxCollider = {
    id: 'ledge_head_block',
    minX: player.x - 2,
    maxX: player.x + 2,
    minY: pierNorth.y1 + 0.1,
    maxY: pierNorth.y1 + 2.5,
    minZ: pierNorth.z1 - 0.5,
    maxZ: pierNorth.z1 + 2.0,
  };
  assert.equal(
    validateLedgeClimbUp(pierNorth, parkour.anchorParamT, {
      boxes: [roofBlock],
      cylinders: [],
      groundSampleFn: () => pierNorth.y1,
    }),
    null
  );

  // Clear climb-up succeeds with Jump
  stepParkourController(parkour, player, makeInput({ jumpJustPressed: true }), ctx, 0.016);
  assert.equal(parkour.mode, 'ledge_climb');
  const climbSteps = Math.ceil(LEDGE_CLIMB_DURATION / 0.02) + 4;
  for (let i = 0; i < climbSteps; i++) {
    stepParkourController(parkour, player, makeInput(), ctx, 0.02);
  }
  assert.equal(parkour.mode, 'none');
  assert.equal(player.grounded, true);
  assert.ok(Math.abs(player.y - pierNorth.y1) < 0.15, 'Player must stand cleanly on pier deck');
  assert.ok(player.z > pierNorth.z1 + 0.2, 'Player must finish inside deck behind ledge lip');
});

test('Phase 2.2: Cliff climbing drains stamina, climbs vertically, and drops safely when stamina depletes', () => {
  const cliff = findAnchor('cliff_seastack_east_face');
  const midZ = (cliff.z1 + cliff.z2) * 0.5;
  const parkour = createInitialParkourState();
  const player = makePlayer(cliff.x1 + 0.8, cliff.y1 + 0.8, midZ, -Math.PI / 2);
  player.grounded = false;

  const ctx: ParkourStepContext = {
    boxes: [],
    cylinders: [],
    groundSampleFn: () => cliff.y1,
    anchors: [cliff],
  };

  // Approach cliff while holding parkour (camera yaw +Math.PI/2 faces west -X into cliff)
  const attach = stepParkourController(
    parkour,
    player,
    makeInput({ cameraYaw: Math.PI / 2, moveForward: 1, parkourHeld: true }),
    ctx,
    0.016
  );
  assert.equal(parkour.mode, 'cliff_climb');
  assert.equal(parkour.anchorId, cliff.id);
  assert.ok(attach.events.includes('cliff_grab'));

  const startY = player.y;
  const startStam = parkour.stamina;
  for (let i = 0; i < 15; i++) {
    stepParkourController(
      parkour,
      player,
      makeInput({ cameraYaw: Math.PI / 2, moveForward: 1 }),
      ctx,
      0.02
    );
  }
  assert.ok(player.y > startY + 0.3, 'Player must ascend cliff vertically');
  assert.ok(parkour.stamina < startStam - CLIFF_STAMINA_DRAIN_CLIMB * 0.2, 'Climbing must drain stamina');

  // Drain stamina fully -> safe fail-safe release with stamina_empty event
  parkour.stamina = 0.05;
  const drop = stepParkourController(
    parkour,
    player,
    makeInput({ cameraYaw: Math.PI / 2, moveForward: 1 }),
    ctx,
    0.05
  );
  assert.equal(parkour.mode, 'none');
  assert.equal(player.grounded, false);
  assert.ok(drop.events.includes('stamina_empty'));
});

test('Phase 2.2: Contextual backflip from ledge launches backward arc and finishes full 360° pitch rotation', () => {
  const ledge = findAnchor('ledge_keep_west_rampart');
  const parkour = createInitialParkourState();
  const cx = (ledge.x1 + ledge.x2) * 0.5;
  const player = makePlayer(cx, ledge.y1 - 1.48, ledge.z1 + LEDGE_HANG_OFFSET, Math.PI);
  player.grounded = false;

  const ctx: ParkourStepContext = {
    boxes: [],
    cylinders: [],
    groundSampleFn: () => ledge.y1 - 3.6,
    anchors: [ledge],
  };

  // Start directly on ledge hang via auto-grab
  stepParkourController(parkour, player, makeInput(), ctx, 0.016);
  for (let i = 0; i < 12; i++) {
    stepParkourController(parkour, player, makeInput(), ctx, 0.02);
  }
  assert.equal(parkour.mode, 'ledge_hang');

  // Pull away (+Z = backward from cameraYaw 0 facing -Z) + Jump => Backflip off ledge!
  const bf = stepParkourController(
    parkour,
    player,
    makeInput({ cameraYaw: 0, moveForward: -1, jumpJustPressed: true }),
    ctx,
    0.016
  );
  assert.equal(parkour.mode, 'backflip');
  assert.equal(bf.consumedJump, true);
  assert.ok(bf.events.includes('backflip_start'));
  assert.ok(player.vz >= BACKFLIP_HORIZ_SPEED - 0.1, 'Backflip must launch backward along ledge normal (+Z)');

  let minPitch = 0;
  const startZ = player.z;
  const steps = Math.ceil(BACKFLIP_DURATION / 0.02) + 2;
  for (let i = 0; i < steps; i++) {
    stepParkourController(parkour, player, makeInput(), ctx, 0.02);
    minPitch = Math.min(minPitch, parkour.bodyPitch);
  }
  assert.ok(minPitch < -Math.PI * 1.6, `Expected full backward pitch flip, got ${minPitch}`);
  assert.ok(player.z > startZ + 1.5, 'Backflip must displace actor cleanly backward');
  assert.equal(parkour.mode, 'none');
});

test('Phase 2.2: Distant/invalid anchors are rejected and resetParkourState clears all traversal state', () => {
  const parkour = createInitialParkourState();
  const grid = createCoastalParkourSpatialIndex(14);
  const player = makePlayer(0, 5.4, 1.5, Math.PI);
  player.grounded = false;
  player.vy = -1;

  stepParkourController(
    parkour,
    player,
    makeInput({ parkourJustPressed: true }),
    { boxes: [], cylinders: [], groundSampleFn: () => 5.4, anchorGrid: grid },
    0.016
  );
  assert.equal(parkour.mode, 'none');
  assert.equal(parkour.anchorId, null);

  // Dirty state & verify clean death/respawn reset + network serialization
  parkour.mode = 'cliff_climb';
  parkour.anchorId = 'cliff_seastack_east_face';
  parkour.bodyPitch = -1.2;
  parkour.capsuleHeight = DEFAULT_SLIDE_HEIGHT;
  parkour.stamina = 12;

  const frame = serializeParkourNetworkFrame('p1', 42, player, parkour);
  assert.equal(frame.mode, 'cliff_climb');
  assert.equal(frame.bodyPitch, -1.2);
  assert.doesNotThrow(() => JSON.stringify(frame));

  resetParkourState(parkour);
  assert.equal(parkour.mode, 'none');
  assert.equal(parkour.anchorId, null);
  assert.equal(parkour.bodyPitch, 0);
  assert.equal(parkour.capsuleHeight, DEFAULT_CAPSULE_HEIGHT);
  assert.equal(parkour.stamina, parkour.maxStamina);
});

test('Phase 2.2: Full chained sequence — Jump -> Ledge Grab -> Hang -> Shimmy -> Climb-Up -> Run stays continuous with zero NaNs', () => {
  const rampart = findAnchor('ledge_keep_west_rampart');
  const parkour = createInitialParkourState();
  const player = makePlayer(-2.5, rampart.y1 - 1.55, rampart.z1 + 0.9, Math.PI);
  player.grounded = false;
  player.vy = 1.1;

  const ctx: ParkourStepContext = {
    boxes: [],
    cylinders: [],
    groundSampleFn: () => rampart.y1,
    anchors: [rampart],
  };

  let prevX = player.x;
  let prevY = player.y;
  let prevZ = player.z;
  const maxStepJump = (dx: number, dy: number, dz: number, label: string) => {
    const d = Math.hypot(dx, dy, dz);
    assert.ok(d < 0.95, `${label}: teleport jump detected (${d.toFixed(3)}m)`);
  };

  // 1. Grab
  stepParkourController(parkour, player, makeInput(), ctx, 0.016);
  assert.equal(parkour.mode, 'ledge_grab');

  // 2. Settle into hang
  for (let i = 0; i < 12; i++) {
    stepParkourController(parkour, player, makeInput(), ctx, 0.02);
    assertFinitePlayer(player, 'hang-settle');
    maxStepJump(player.x - prevX, player.y - prevY, player.z - prevZ, 'hang-settle');
    prevX = player.x; prevY = player.y; prevZ = player.z;
  }
  assert.equal(parkour.mode, 'ledge_hang');

  // 3. Shimmy right (+X)
  const beforeShimmyX = player.x;
  for (let i = 0; i < 30; i++) {
    stepParkourController(parkour, player, makeInput({ cameraYaw: 0, moveRight: 1 }), ctx, 0.02);
    assertFinitePlayer(player, 'shimmy');
    maxStepJump(player.x - prevX, player.y - prevY, player.z - prevZ, 'shimmy');
    prevX = player.x; prevY = player.y; prevZ = player.z;
  }
  assert.ok(player.x > beforeShimmyX + 0.5, 'Shimmy right must advance along rampart');

  // 4. Climb-up
  stepParkourController(parkour, player, makeInput({ jumpJustPressed: true }), ctx, 0.016);
  assert.equal(parkour.mode, 'ledge_climb');
  for (let i = 0; i < 36; i++) {
    stepParkourController(parkour, player, makeInput(), ctx, 0.02);
    assertFinitePlayer(player, 'climb-up');
    maxStepJump(player.x - prevX, player.y - prevY, player.z - prevZ, 'climb-up');
    prevX = player.x; prevY = player.y; prevZ = player.z;
  }
  assert.equal(parkour.mode, 'none');
  assert.equal(player.grounded, true);
  assert.ok(Math.abs(player.y - rampart.y1) < 0.1);
});
