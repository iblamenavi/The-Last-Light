import assert from 'node:assert/strict';
import test from 'node:test';
import {
  clampFollowPitch,
  computeSprintPullback,
  FOLLOW_CAMERA_DEFAULT_DIST,
  FOLLOW_CAMERA_DEFAULT_PITCH,
  FOLLOW_CAMERA_MAX_PITCH,
  FOLLOW_CAMERA_MIN_PITCH,
  FOLLOW_CAMERA_SPRINT_PULLBACK,
  stepAutoFollowYaw,
  stepFollowDistance,
  type FollowCameraParams,
} from './camera';
import type { BoxCollider } from './types';

test('default elevated follow pitch stays within 35–50 degrees downward', () => {
  const deg = (FOLLOW_CAMERA_DEFAULT_PITCH * 180) / Math.PI;
  assert.ok(deg >= 35 && deg <= 50, `Expected pitch in 35..50 deg, got ${deg.toFixed(1)}`);
  assert.equal(clampFollowPitch(0.1), FOLLOW_CAMERA_MIN_PITCH);
  assert.equal(clampFollowPitch(1.3), FOLLOW_CAMERA_MAX_PITCH);
});

test('sprint pullback smoothly expands distance at running speed', () => {
  assert.equal(computeSprintPullback(0), 0);
  assert.equal(computeSprintPullback(3.5), 0);
  const runOffset = computeSprintPullback(7.65);
  assert.ok(
    Math.abs(runOffset - FOLLOW_CAMERA_SPRINT_PULLBACK) < 0.05,
    `Expected full sprint pullback ~${FOLLOW_CAMERA_SPRINT_PULLBACK}, got ${runOffset}`
  );
});

test('auto-follow yaw gradually follows lateral turns without fighting manual drag or backing up', () => {
  // Running east (+X): travel camera yaw should turn smoothly negative toward -PI/2
  const turned = stepAutoFollowYaw(0, { vx: 5.5, vz: 0, moveSpeed: 5.5 }, { forward: 0, right: 1 }, 0, 0.05);
  assert.ok(turned < 0 && turned > -0.25, `Expected gentle negative yaw shift, got ${turned}`);

  // Manual drag cooldown freezes auto-follow completely
  const frozen = stepAutoFollowYaw(0, { vx: 5.5, vz: 0, moveSpeed: 5.5 }, { forward: 0, right: 1 }, 1.2, 0.05);
  assert.equal(frozen, 0);

  // Walking straight backward toward camera suppresses whip rotation
  const backing = stepAutoFollowYaw(0, { vx: 0, vz: 4.1, moveSpeed: 4.1 }, { forward: -1, right: 0 }, 0, 0.05);
  assert.equal(backing, 0);
});

test('look-ahead offsets target ahead of player and pulls camera clear of blocking walls', () => {
  const cam: FollowCameraParams = {
    yaw: 0,
    pitch: FOLLOW_CAMERA_DEFAULT_PITCH,
    baseDistance: FOLLOW_CAMERA_DEFAULT_DIST,
    currentSafeDistance: FOLLOW_CAMERA_DEFAULT_DIST,
    sprintOffset: 0,
    manualCooldown: 0,
  };

  const openRes = stepFollowDistance(cam, { x: 0, y: 0, z: 4.5, moveSpeed: 0 }, 0.016, [], []);
  // Facing north (-Z), look-ahead target should be north of player (smaller Z)
  assert.ok(openRes.lookAt.z < 4.5, `Expected lookAt ahead of player (-Z), got ${openRes.lookAt.z}`);
  assert.ok(openRes.targetPos.y > 6.5, `Expected elevated camera height, got ${openRes.targetPos.y}`);

  // Place a solid tall wall directly behind player at z=9..10
  const wall: BoxCollider = { id: 'behind_wall', minX: -10, maxX: 10, minZ: 9.0, maxZ: 10.0, minY: 0, maxY: 12, blocksCamera: true };
  const blockedRes = stepFollowDistance(cam, { x: 0, y: 0, z: 4.5, moveSpeed: 0 }, 0.05, [wall], []);
  assert.ok(
    blockedRes.safeDistance < FOLLOW_CAMERA_DEFAULT_DIST - 3.0,
    `Expected camera pulled clear of wall, got safeDistance=${blockedRes.safeDistance}`
  );
  assert.ok(blockedRes.targetPos.z < 9.0, `Expected camera z in front of wall (z<9), got ${blockedRes.targetPos.z}`);
});

test('catacomb ceiling clamp keeps camera underground beneath street floor', () => {
  const cam: FollowCameraParams = {
    yaw: 0,
    pitch: FOLLOW_CAMERA_DEFAULT_PITCH,
    baseDistance: FOLLOW_CAMERA_DEFAULT_DIST,
    currentSafeDistance: 7.0,
    sprintOffset: 0,
    manualCooldown: 0,
  };

  const res = stepFollowDistance(cam, { x: -16.5, y: -3.8, z: -22.0, moveSpeed: 0 }, 0.05, [], []);
  assert.ok(res.targetPos.y <= -0.18, `Expected catacomb camera below street ceiling, got y=${res.targetPos.y}`);
});
