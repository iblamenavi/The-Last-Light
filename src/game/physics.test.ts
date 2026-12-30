import assert from 'node:assert/strict';
import test from 'node:test';
import {
  createInitialPlayerState,
  getGroundHeightAt,
  getZoneLabel,
  JUMP_VELOCITY,
  resolveCameraDistance,
  resolveCircleVsBox,
  resolveCircleVsCylinder,
  stepPlayerPhysics,
} from './physics';
import { ALL_ZONE_NAMES, BOX_COLLIDERS, PLAYER_RADIUS } from './worldLayout';
import type { BoxCollider, CylinderCollider, MoveInput } from './types';

const neutralInput: MoveInput = {
  right: 0,
  forward: 0,
  run: false,
  jumpHeld: false,
  jumpJustPressed: false,
};

test('spawn position is grounded and clear of obstacles', () => {
  const player = createInitialPlayerState();
  assert.equal(player.grounded, true);
  assert.equal(player.y, 0);
  const res = stepPlayerPhysics(player, neutralInput, 0, 0.016);
  assert.equal(res.justJumped, false);
  assert.equal(player.y, 0);
  assert.equal(player.locomotion, 'idle');
});

test('forward movement accelerates through the archway into Abandoned Streets', () => {
  const player = createInitialPlayerState();
  for (let i = 0; i < 160; i++) {
    stepPlayerPhysics(player, { ...neutralInput, forward: 1, run: true }, 0, 0.016);
  }
  assert.ok(player.z < -12.0, `Expected Kael to pass north archway into Abandoned Streets, got z=${player.z}`);
  assert.equal(getZoneLabel(player.x, player.y, player.z), 'Abandoned Streets');
});

test('jump rises with gravity and lands cleanly', () => {
  const player = createInitialPlayerState();
  const jumpRes = stepPlayerPhysics(
    player,
    { ...neutralInput, jumpHeld: true, jumpJustPressed: true },
    0,
    0.016
  );
  assert.equal(jumpRes.justJumped, true);
  assert.equal(player.grounded, false);
  assert.ok(player.vy > JUMP_VELOCITY * 0.8);

  let maxHeight = player.y;
  let landed = false;
  for (let i = 0; i < 120; i++) {
    const step = stepPlayerPhysics(player, { ...neutralInput, jumpHeld: true }, 0, 0.016);
    if (player.y > maxHeight) maxHeight = player.y;
    if (step.justLanded) {
      landed = true;
      break;
    }
  }
  assert.ok(maxHeight > 1.2);
  assert.equal(landed, true);
  assert.equal(player.grounded, true);
});

test('all 16 sequential Vareth & Royal Castle areas return distinct accurate zone labels', () => {
  assert.equal(getZoneLabel(0, 0, 4.5), 'Ruined Courtyard');
  assert.equal(getZoneLabel(-6.8, 0.62, -38.0), 'Abandoned Streets');
  assert.equal(getZoneLabel(4.0, 1.1, -70.0), 'Old Marketplace');
  assert.equal(getZoneLabel(-8.5, 5.2, -110.0), 'Castle Rooftops');
  assert.equal(getZoneLabel(0, 2.6, -148.0), 'Royal Castle Entrance');
  assert.equal(getZoneLabel(0, -3.6, -176.0), 'Underground Catacombs');
  assert.equal(getZoneLabel(0, -1.3, -201.4), 'Chasm Bridge');
  assert.equal(getZoneLabel(0, 0.4, -241.5), 'Grand Entrance Hall');
  assert.equal(getZoneLabel(-12.0, 0.4, -241.5), 'Royal Corridors');
  assert.equal(getZoneLabel(12.0, 0.4, -241.5), 'Royal Library');
  assert.equal(getZoneLabel(0, 0.4, -260.0), 'Great Hall');
  assert.equal(getZoneLabel(0, 4.0, -221.6), 'Upper Castle Floors');
  assert.equal(getZoneLabel(-14.0, 4.0, -268.0), 'Royal Chambers');
  assert.equal(getZoneLabel(-13.0, -3.8, -296.0), 'Underground Prison');
  assert.equal(getZoneLabel(0, -3.8, -296.0), 'Ancient Catacombs');
  assert.equal(getZoneLabel(0, 4.0, -332.0), 'Throne Room');
  assert.equal(ALL_ZONE_NAMES.length, 35);
});

test('multi-tier route floor heights match continuous castle stairs and vaults', () => {
  assert.ok(Math.abs(getGroundHeightAt(0, 4.5, 0.2) - 0.0) < 0.05);
  assert.ok(Math.abs(getGroundHeightAt(0, -201.4, -0.8) - -1.3) < 0.25, 'Mid Chasm Bridge ramp');
  assert.ok(Math.abs(getGroundHeightAt(0, -234.5, 0.6) - 0.2) < 0.2, 'Mid castle hall entry steps');
  assert.ok(Math.abs(getGroundHeightAt(15.6, -253.5, 2.8) - 2.2) < 0.25, 'Mid Library -> Upper stair');
  assert.ok(Math.abs(getGroundHeightAt(-7.8, -259.6, 2.8) - 2.2) < 0.25, 'Mid Great Hall west stair');
  assert.ok(Math.abs(getGroundHeightAt(7.8, -259.6, 2.8) - 2.2) < 0.25, 'Mid Great Hall east stair');
  assert.ok(Math.abs(getGroundHeightAt(0, -221.6, 4.4) - 4.0) < 0.05, 'Front castle balcony height');
  assert.ok(Math.abs(getGroundHeightAt(0, -221.6, 0.4) - 0.0) < 0.05, 'Castle courtyard below balcony');
  assert.ok(Math.abs(getGroundHeightAt(-17.2, -281.6, 0.8) - 0.1) < 0.45, 'Mid secret descent stair');
  assert.ok(Math.abs(getGroundHeightAt(0, -314.4, 0.8) - 0.1) < 0.45, 'Mid catacombs -> throne stair');
  assert.ok(Math.abs(getGroundHeightAt(0, -336.5, 4.8) - 4.32) < 0.05, 'Throne dais height');
});

test('every static castle passage, doorway, balcony, stair, and secret vault is unblocked', () => {
  const checkpoints: Array<{ name: string; x: number; y: number; z: number }> = [
    { name: 'Courtyard -> Abandoned Streets Archway', x: 0, y: 0.62, z: -12.0 },
    { name: 'Street A -> West Turn B', x: -3.5, y: 0.62, z: -30.5 },
    { name: 'Street C -> Optional Shadow Alley', x: -10.5, y: 0.92, z: -38.5 },
    { name: 'Street D -> Old Marketplace Steps', x: 3.8, y: 0.9, z: -53.8 },
    { name: 'Marketplace -> Hidden Vendor Alcove', x: 11.4, y: 1.4, z: -67.8 },
    { name: 'Marketplace -> Roof Timber Scaffold', x: 6.8, y: 2.0, z: -86.2 },
    { name: 'Rooftops Skybridge 1 Crossing', x: -2.0, y: 5.2, z: -106.0 },
    { name: 'Rooftops Skybridge 2 -> Castle Descent', x: 0, y: 4.0, z: -128.0 },
    { name: 'Castle East Gate -> Catacomb Descent', x: 7.4, y: -0.5, z: -158.0 },
    { name: 'Northern Cliff Gate Open Exit', x: 0, y: -2.6, z: -189.0 },
    { name: 'Chasm Bridge Midpoint Crossing', x: 0, y: -1.3, z: -201.4 },
    { name: 'Castle Main Gatehouse Entrance', x: 0, y: 0.0, z: -217.5 },
    { name: 'Courtyard -> Grand Entrance Hall Steps', x: 0, y: 0.2, z: -234.5 },
    { name: 'Grand Hall -> Royal Corridors West Door', x: -6.4, y: 0.4, z: -241.4 },
    { name: 'Royal Corridors -> Secret Vault Opening', x: -17.4, y: 0.4, z: -241.5 },
    { name: 'Grand Hall -> Royal Library East Door', x: 6.4, y: 0.4, z: -241.4 },
    { name: 'Royal Library -> Upper Castle Stair', x: 15.6, y: 2.2, z: -253.5 },
    { name: 'Grand Hall -> Great Hall Threshold', x: 0, y: 0.4, z: -252.0 },
    { name: 'Great Hall West Stair -> Upper Balcony', x: -7.8, y: 4.0, z: -264.2 },
    { name: 'Great Hall Balcony -> Royal Chambers', x: -9.8, y: 4.0, z: -268.0 },
    { name: 'Upper Gallery West -> Front Balcony', x: -5.2, y: 4.0, z: -233.6 },
    { name: 'Upper Gallery East -> Front Balcony', x: 5.2, y: 4.0, z: -233.6 },
    { name: 'Royal Chambers -> Secret Bookcase Exit', x: -17.3, y: 4.0, z: -275.4 },
    { name: 'Secret Stair -> Underground Prison Floor', x: -17.3, y: -3.8, z: -288.0 },
    { name: 'Prison -> Warden Vault Cell Opening', x: -19.6, y: -3.8, z: -296.0 },
    { name: 'Prison -> Ancient Catacombs Iron Gate', x: -7.2, y: -3.8, z: -295.0 },
    { name: 'Ancient Catacombs -> Throne Sanctum Stair', x: 0, y: -3.8, z: -309.4 },
    { name: 'Throne Room Forecourt -> Sovereign Dais', x: 0, y: 4.0, z: -328.0 },
  ];

  for (const cp of checkpoints) {
    for (const box of BOX_COLLIDERS) {
      const res = resolveCircleVsBox(cp.x, cp.z, cp.y, PLAYER_RADIUS, box);
      assert.equal(res.collided, false, `Passage "${cp.name}" blocked by static collider "${box.id}"`);
    }
  }
});

test('camera ray pull-in stops before walls and box/cylinder collision pushes actor clear', () => {
  const box: BoxCollider = { id: 'wall', minX: -1, maxX: 1, minZ: -1, maxZ: 1, minY: 0, maxY: 4, blocksCamera: true };
  assert.equal(resolveCircleVsBox(1.2, 0, 0, 0.5, box).collided, true);

  const cyl: CylinderCollider = { id: 'pillar', x: 0, z: 0, radius: 0.6, minY: 0, maxY: 5 };
  assert.equal(resolveCircleVsCylinder(0.4, 0, 0, 0.4, cyl).collided, true);

  const wall: BoxCollider = { id: 'n_wall', minX: -10, maxX: 10, minZ: -5, maxZ: -4, minY: 0, maxY: 5, blocksCamera: true };
  const safeDist = resolveCameraDistance(0, 1.5, 0, 0, 0, -1, 7.0, 1.5, [wall], []);
  assert.ok(safeDist < 4.0 && safeDist >= 1.5);
});
