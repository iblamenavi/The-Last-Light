import test from 'node:test';
import assert from 'node:assert/strict';
import {
  COASTAL_BOUNDS,
  COASTAL_BOX_COLLIDERS,
  COASTAL_CYLINDER_COLLIDERS,
  SEA_LEVEL,
  sampleCoastalHeight,
  sampleCoastalWalkableY,
} from './coastal/coastalTerrain';
import {
  COASTAL_CHECKPOINTS,
  COASTAL_PARKOUR_ANCHORS,
  createCoastalParkourSpatialIndex,
  getCoastalParkourSummary,
} from './coastal/coastalParkourMap';
import {
  buildParkourSpatialIndex,
  probeActorSurroundings,
  queryNearbyParkourAnchors,
  raycastAABB,
  raycastCylinder,
  raycastWorldGeometry,
  resolveCircleVsBoxWithContact,
  resolveCircleVsCylinderWithContact,
} from './spatialProbes';
import {
  createInitialParkourState,
  DEFAULT_CAPSULE_HEIGHT,
  resetParkourState,
  serializeParkourNetworkFrame,
  type ParkourInputSnapshot,
} from './parkourTypes';
import { stepParkourFoundation } from './parkourController';
import {
  computeFallDamage,
  createInitialLifeState,
  DROWN_GRACE_SECONDS,
  FATAL_FALL_HEIGHT,
  RESPAWN_DURATION,
  SAFE_FALL_HEIGHT,
  stepPlayerLifeCycle,
} from './lifeCycle';
import { createInitialPlayerState, stepPlayerPhysics } from './physics';
import { stepFollowDistance, type FollowCameraParams } from './camera';
import { applyDamageToPlayer, createInitialCombatState, type CombatEvent } from './combatSystem';
import type { BoxCollider, CylinderCollider, MoveInput } from './types';

const idleMove: MoveInput = {
  right: 0,
  forward: 0,
  run: false,
  jumpHeld: false,
  jumpJustPressed: false,
};

const idleParkourInput: ParkourInputSnapshot = {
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
};

test('ParkourState and ParkourNetworkFrame are strictly JSON-serializable and reset cleanly', () => {
  const parkour = createInitialParkourState();
  parkour.mode = 'wall_run_right';
  parkour.anchorId = 'wall_gate_e_south';
  parkour.progress = 0.42;
  parkour.stamina = 62.5;
  parkour.capsuleHeight = 0.95;

  const roundTrip = JSON.parse(JSON.stringify(parkour));
  assert.deepEqual(roundTrip, parkour);

  const player = createInitialPlayerState();
  const frame = serializeParkourNetworkFrame('player_1', 42, player, parkour);
  const frameTrip = JSON.parse(JSON.stringify(frame));
  assert.deepEqual(frameTrip, frame);
  assert.equal(frame.playerId, 'player_1');
  assert.equal(frame.tick, 42);
  assert.equal(frame.mode, 'wall_run_right');
  assert.equal(frame.anchorId, 'wall_gate_e_south');

  resetParkourState(parkour);
  assert.equal(parkour.mode, 'none');
  assert.equal(parkour.anchorId, null);
  assert.equal(parkour.stamina, parkour.maxStamina);
  assert.equal(parkour.capsuleHeight, DEFAULT_CAPSULE_HEIGHT);
});

test('contact-normal collision helpers return exact outward normals, penetration, and height culling', () => {
  const box: BoxCollider = {
    id: 'test_wall',
    minX: -2,
    maxX: 2,
    minZ: -2,
    maxZ: 2,
    minY: 0,
    maxY: 4,
    blocksCamera: true,
  };

  // Hit from +Z face
  const hitZ = resolveCircleVsBoxWithContact(0, 2.2, 0.5, 0.45, box);
  assert.equal(hitZ.collided, true);
  assert.equal(hitZ.colliderId, 'test_wall');
  assert.ok(Math.abs(hitZ.normalX) < 1e-4);
  assert.ok(Math.abs(hitZ.normalZ - 1) < 1e-4);
  assert.ok(Math.abs(hitZ.penetration - 0.25) < 1e-4);
  assert.ok(hitZ.z >= 2.45 - 1e-4);

  // Shorter crouch capsule clears underneath elevated overhang box
  const overhang: BoxCollider = {
    id: 'low_beam',
    minX: -2,
    maxX: 2,
    minZ: -1,
    maxZ: 1,
    minY: 1.2,
    maxY: 3,
  };
  assert.equal(resolveCircleVsBoxWithContact(0, 0, 0, 0.4, overhang, 1.65).collided, true);
  assert.equal(resolveCircleVsBoxWithContact(0, 0, 0, 0.4, overhang, 1.0).collided, false);

  // Cylinder outward radial normal
  const cyl: CylinderCollider = { id: 'col', x: 0, z: 0, radius: 1.0, minY: 0, maxY: 6 };
  const hitCyl = resolveCircleVsCylinderWithContact(1.2, 0, 0.5, 0.4, cyl);
  assert.equal(hitCyl.collided, true);
  assert.equal(hitCyl.colliderId, 'col');
  assert.ok(Math.abs(hitCyl.normalX - 1) < 1e-4);
  assert.ok(Math.abs(hitCyl.normalZ) < 1e-4);
});

test('3D raycast helpers hit boxes, cylinders, and nearest world geometry accurately', () => {
  const wall: BoxCollider = { id: 'w', minX: -5, maxX: 5, minZ: 4, maxZ: 6, minY: 0, maxY: 5 };
  const cyl: CylinderCollider = { id: 'p', x: 0, z: 2.5, radius: 0.6, minY: 0, maxY: 5 };

  const boxHit = raycastAABB(0, 1.5, 0, 0, 0, 1, 10, wall);
  assert.equal(boxHit.hit, true);
  assert.ok(Math.abs(boxHit.distance - 4.0) < 1e-4);
  assert.ok(Math.abs(boxHit.normalZ - -1) < 1e-4);

  const cylHit = raycastCylinder(0, 1.5, 0, 0, 0, 1, 10, cyl);
  assert.equal(cylHit.hit, true);
  assert.ok(Math.abs(cylHit.distance - 1.9) < 1e-4);
  assert.ok(Math.abs(cylHit.normalZ - -1) < 1e-4);

  const nearest = raycastWorldGeometry(0, 1.5, 0, 0, 0, 1, 10, [wall], [cyl]);
  assert.equal(nearest.hit, true);
  assert.equal(nearest.colliderId, 'p');
});

test('probeActorSurroundings and SpatialGrid2D detect walls, side surfaces, and nearby anchors', () => {
  const gateAnchorGrid = createCoastalParkourSpatialIndex(14);
  const probes = probeActorSurroundings(
    12,
    12.8,
    -22.7,
    Math.PI, // Facing north (-Z) directly toward east curtain wall
    COASTAL_BOX_COLLIDERS,
    COASTAL_CYLINDER_COLLIDERS,
    sampleCoastalWalkableY,
    gateAnchorGrid,
    { anchorRadius: 3.5 }
  );

  assert.equal(probes.forwardChestHit.hit, true);
  assert.equal(probes.forwardChestHit.colliderId, 'gate_wall_e');
  assert.ok(probes.nearbyAnchors.some((a) => a.id === 'wall_gate_e_south'));

  const parkour = createInitialParkourState();
  parkour.stamina = 40;
  const player = createInitialPlayerState();
  player.x = 12;
  player.y = 12.8;
  player.z = -22.7;
  player.yaw = Math.PI;
  player.grounded = true;

  const res = stepParkourFoundation(
    parkour,
    player,
    idleParkourInput,
    {
      boxes: COASTAL_BOX_COLLIDERS,
      cylinders: COASTAL_CYLINDER_COLLIDERS,
      groundSampleFn: sampleCoastalWalkableY,
      anchorGrid: gateAnchorGrid,
    },
    0.05
  );
  assert.equal(res.overridePhysics, false);
  assert.ok(parkour.stamina > 40, 'grounded passive stamina regen must run');
  assert.ok(Math.abs(parkour.wallNormalZ - 1) < 1e-3, 'cached forward wall normal should face +Z');
});

test('coastalParkourMap registers every required anchor kind within verified world bounds', () => {
  const summary = getCoastalParkourSummary();
  for (const kind of [
    'wall_run',
    'ledge',
    'pillar',
    'beam',
    'pole',
    'rope',
    'window',
    'vaultable',
    'cliff_climb',
  ] as const) {
    assert.ok(summary[kind] > 0, `expected at least 1 anchor of kind ${kind}`);
  }

  const seenIds = new Set<string>();
  for (const a of COASTAL_PARKOUR_ANCHORS) {
    assert.equal(seenIds.has(a.id), false, `duplicate anchor id: ${a.id}`);
    seenIds.add(a.id);
    for (const val of [a.x1, a.y1, a.z1, a.x2, a.y2, a.z2, a.normalX, a.normalY, a.normalZ, a.radiusOrWidth, a.height]) {
      assert.ok(Number.isFinite(val), `non-finite value in anchor ${a.id}`);
    }
    assert.ok(a.x1 >= COASTAL_BOUNDS.minX && a.x1 <= COASTAL_BOUNDS.maxX, `x1 out of bounds: ${a.id}`);
    assert.ok(a.x2 >= COASTAL_BOUNDS.minX && a.x2 <= COASTAL_BOUNDS.maxX, `x2 out of bounds: ${a.id}`);
    assert.ok(a.z1 >= COASTAL_BOUNDS.minZ && a.z1 <= COASTAL_BOUNDS.maxZ, `z1 out of bounds: ${a.id}`);
    assert.ok(a.z2 >= COASTAL_BOUNDS.minZ && a.z2 <= COASTAL_BOUNDS.maxZ, `z2 out of bounds: ${a.id}`);
    assert.ok(a.height > 0 && a.radiusOrWidth > 0, `degenerate dimensions in ${a.id}`);
  }

  // Crane hoist rope top must attach right onto crane boom tip
  const boom = COASTAL_PARKOUR_ANCHORS.find((a) => a.id === 'beam_dock_crane_boom');
  const rope = COASTAL_PARKOUR_ANCHORS.find((a) => a.id === 'rope_dock_crane_hoist');
  assert.ok(boom && rope);
  assert.ok(Math.hypot(boom.x2 - rope.x2, boom.y2 - rope.y2, boom.z2 - rope.z2) < 0.05);

  // Spatial query returns nearby rope anchor accurately
  const grid = buildParkourSpatialIndex(COASTAL_PARKOUR_ANCHORS, 14);
  const nearRope = queryNearbyParkourAnchors(grid, rope.x2, rope.y2 - 1.5, rope.z2, 2.0, ['rope']);
  assert.ok(nearRope.some((a) => a.id === 'rope_dock_crane_hoist'));
});

test('all coastal checkpoints are grounded, distinct, and clear of solid colliders', () => {
  assert.ok(COASTAL_CHECKPOINTS.length >= 6);
  const seen = new Set<string>();
  for (const cp of COASTAL_CHECKPOINTS) {
    assert.equal(seen.has(cp.id), false);
    seen.add(cp.id);
    const groundY = sampleCoastalWalkableY(cp.x, cp.y + 0.5, cp.z);
    assert.ok(Math.abs(groundY - cp.y) < 0.65, `checkpoint ${cp.id} ground mismatch: ${groundY} vs ${cp.y}`);
    for (const box of COASTAL_BOX_COLLIDERS) {
      assert.equal(
        resolveCircleVsBoxWithContact(cp.x, cp.z, cp.y, 0.42, box).collided,
        false,
        `checkpoint ${cp.id} blocked by ${box.id}`
      );
    }
  }
});

test('bug fix: physics abyss failsafe uses explicit respawnPoint instead of legacy SPAWN_POINT', () => {
  const player = createInitialPlayerState();
  player.x = 32;
  player.y = -20;
  player.z = 9;
  player.grounded = false;

  const customRespawn = { x: 32, y: 8.8, z: 9, yaw: 1.2 };
  const step = stepPlayerPhysics(player, idleMove, 0, 0.016, [], [], [], {
    bounds: COASTAL_BOUNDS,
    extraGroundY: () => -30,
    minFailsafeY: -12,
    respawnPoint: customRespawn,
  });

  assert.equal(step.fellBelowFailsafe, true);
  assert.equal(player.x, customRespawn.x);
  assert.equal(player.y, customRespawn.y);
  assert.equal(player.z, customRespawn.z);
  assert.equal(player.yaw, customRespawn.yaw);
  assert.equal(player.grounded, true);

  // Explicit run-only mode keeps full stick deflection at walking speed unless Shift/run is held
  const walkActor = createInitialPlayerState();
  walkActor.y = 5.4;
  walkActor.groundY = 5.4;
  for (let i = 0; i < 40; i++) {
    stepPlayerPhysics(walkActor, { ...idleMove, forward: 1, run: false }, 0, 0.016, [], [], [], {
      bounds: COASTAL_BOUNDS,
      extraGroundY: () => 5.4,
      explicitRunOnly: true,
    });
  }
  assert.ok(walkActor.moveSpeed <= 4.25, `explicitRunOnly should stay at walk speed, got ${walkActor.moveSpeed}`);
});

test('bug fix: coastal camera stepFollowDistance uses raycast collision and Tidal Grotto ceiling clamp', () => {
  const cam: FollowCameraParams = {
    yaw: 0,
    pitch: 0.44,
    baseDistance: 12.2,
    currentSafeDistance: 12.2,
    sprintOffset: 0,
    manualCooldown: 0,
  };

  // Player standing just north of Keep east curtain wall (z = -26.5) looking north (-Z):
  // camera ray extends south (+Z) straight into gate_wall_e (z: -26.5..-23.5) -> must pull in!
  const res = stepFollowDistance(
    cam,
    { x: 12, y: 12.8, z: -29.0, moveSpeed: 0 },
    0.05,
    COASTAL_BOX_COLLIDERS,
    COASTAL_CYLINDER_COLLIDERS,
    {
      useCoastalMode: true,
      extraGroundY: sampleCoastalWalkableY,
      minSafeDistance: 2.0,
    }
  );
  assert.ok(res.safeDistance < 4.5, `camera must pull clear before curtain wall, got ${res.safeDistance}`);

  // Tidal Grotto camera clamps cleanly below rock vault ceiling (y <= 6.0)
  const grottoCam: FollowCameraParams = {
    yaw: 0,
    pitch: 0.65,
    baseDistance: 12.2,
    currentSafeDistance: 12.2,
    sprintOffset: 0,
    manualCooldown: 0,
  };
  const gRes = stepFollowDistance(
    grottoCam,
    { x: 20, y: 1.7, z: 22, moveSpeed: 0 },
    0.05,
    COASTAL_BOX_COLLIDERS,
    COASTAL_CYLINDER_COLLIDERS,
    {
      useCoastalMode: true,
      extraGroundY: sampleCoastalWalkableY,
      ceilingY: 6.0,
      minSafeDistance: 2.4,
    }
  );
  assert.ok(gRes.targetPos.y <= 6.0, `grotto camera must respect ceilingY <= 6.0, got ${gRes.targetPos.y}`);
});

test('bug fix: fatal combat death fires player_died without silent SECOND WIND auto-heal', () => {
  const combat = createInitialCombatState('laringa');
  const player = createInitialPlayerState();
  const events: CombatEvent[] = [];

  applyDamageToPlayer(combat, player, 9999, 0, 0, events, { allowFatalDeath: true });
  assert.equal(combat.hp, 0);
  assert.equal(events.some((e) => e.kind === 'player_died'), true);
  assert.equal(events.some((e) => e.label === 'SECOND WIND'), false);
});

test('lifeCycle handles checkpoint discovery, fall damage, drowning, and clean respawn', () => {
  const spawnCp = COASTAL_CHECKPOINTS[0];
  const keepCp = COASTAL_CHECKPOINTS.find((c) => c.id === 'cp_keep')!;
  const life = createInitialLifeState(spawnCp);
  const player = createInitialPlayerState();

  // 1. Discover Keep checkpoint when grounded nearby
  player.x = keepCp.x + 1.0;
  player.y = keepCp.y;
  player.z = keepCp.z;
  player.grounded = true;
  const cpEv = stepPlayerLifeCycle(life, player, 0.05, {
    seaLevel: SEA_LEVEL,
    checkpoints: COASTAL_CHECKPOINTS,
    justLanded: false,
    fellBelowFailsafe: false,
    terrainHeightAt: sampleCoastalHeight,
    currentHp: 200,
  });
  assert.equal(cpEv.activatedCheckpoint?.id, keepCp.id);
  assert.equal(life.activeCheckpointId, keepCp.id);
  assert.ok(life.unlockedCheckpoints.includes(keepCp.id));

  // 2. Non-lethal fall damage scaling
  assert.equal(computeFallDamage(SAFE_FALL_HEIGHT - 0.5).damage, 0);
  assert.ok(computeFallDamage(SAFE_FALL_HEIGHT + 3).damage > 0);
  assert.equal(computeFallDamage(FATAL_FALL_HEIGHT + 1).fatal, true);

  let damageTaken = 0;
  life.isAirborne = true;
  life.fallApexY = keepCp.y + 11;
  player.grounded = true;
  player.y = keepCp.y;
  const fallEv = stepPlayerLifeCycle(life, player, 0.05, {
    seaLevel: SEA_LEVEL,
    checkpoints: COASTAL_CHECKPOINTS,
    justLanded: true,
    fellBelowFailsafe: false,
    terrainHeightAt: sampleCoastalHeight,
    currentHp: 200,
    onFallDamage: (amt) => {
      damageTaken = amt;
    },
  });
  assert.ok(fallEv.fallDamage > 0 && damageTaken === fallEv.fallDamage);
  assert.equal(life.status, 'alive');

  // 3. Ocean drowning after grace window
  player.x = -70;
  player.z = 12;
  player.y = SEA_LEVEL - 0.55;
  player.grounded = true;
  let drowned = false;
  for (let i = 0; i < Math.ceil((DROWN_GRACE_SECONDS + 0.2) / 0.05); i++) {
    const dEv = stepPlayerLifeCycle(life, player, 0.05, {
      seaLevel: SEA_LEVEL,
      checkpoints: COASTAL_CHECKPOINTS,
      justLanded: false,
      fellBelowFailsafe: false,
      terrainHeightAt: sampleCoastalHeight,
      currentHp: 200,
    });
    if (dEv.died) {
      assert.equal(dEv.deathCause, 'drowning');
      drowned = true;
      break;
    }
  }
  assert.equal(drowned, true);
  assert.equal(life.status, 'dying');

  // 4. Respawn completes at active Keep checkpoint with invulnerability shield
  let callbackRan = false;
  for (let i = 0; i < Math.ceil((RESPAWN_DURATION + 0.2) / 0.05); i++) {
    const rEv = stepPlayerLifeCycle(life, player, 0.05, {
      seaLevel: SEA_LEVEL,
      checkpoints: COASTAL_CHECKPOINTS,
      justLanded: false,
      fellBelowFailsafe: false,
      onRespawnComplete: () => {
        callbackRan = true;
      },
    });
    if (rEv.respawned) break;
  }
  assert.equal(callbackRan, true);
  assert.equal(life.status, 'alive');
  assert.equal(player.x, keepCp.x);
  assert.equal(player.y, keepCp.y);
  assert.equal(player.z, keepCp.z);
  assert.ok(life.invulnTimer > 1.0);
});
