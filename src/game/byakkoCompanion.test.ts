import assert from 'node:assert/strict';
import test from 'node:test';
import {
  BYAKKO_ALERT_RANGE,
  BYAKKO_RADIUS,
  BYAKKO_SCALE,
  BYAKKO_SIT_AFTER_IDLE,
  BYAKKO_SLEEP_AFTER_IDLE,
  createInitialByakkoState,
  getByakkoPrompt,
  stepByakkoCompanion,
  triggerByakkoCall,
  triggerByakkoRestToggle,
  triggerByakkoRoar,
} from './byakkoCompanion';
import { createInitialPlayerState } from './physics';
import type { BoxCollider, TerraceZone } from './types';

const FLAT_GROUND: TerraceZone[] = [
  { id: 'flat', minX: -100, maxX: 100, minZ: -100, maxZ: 100, height: 0 },
];

test('Byakko spawns full-sized at ground level locked to Stage 1 Dormant with zero shoulder mount', () => {
  const player = createInitialPlayerState();
  const state = createInitialByakkoState(player.x, player.y, player.z, player.yaw);

  assert.equal(state.stage, 'stage1_dormant');
  assert.equal(state.y, player.y);
  assert.ok(BYAKKO_SCALE >= 1.0, 'Byakko must be full tiger scale, never a tiny cat');
  assert.ok(BYAKKO_RADIUS >= 0.45 && BYAKKO_RADIUS <= 0.65);
  const dist = Math.hypot(state.x - player.x, state.z - player.z);
  assert.ok(dist >= 1.5 && dist <= 3.5, `Expected regal follow distance, got ${dist}`);
});

test('Byakko runs to follow player, respects box obstacle colliders, and teleports cleanly if far', () => {
  const player = createInitialPlayerState();
  const state = createInitialByakkoState(player.x, player.y, player.z, player.yaw);

  // Move player 10m forward along -Z
  player.z -= 10;
  player.moveSpeed = 6.2;
  for (let i = 0; i < 60; i++) {
    stepByakkoCompanion(state, player, { boxes: [], cylinders: [], terraces: FLAT_GROUND }, 0.03);
  }
  const distAfter = Math.hypot(state.x - player.x, state.z - player.z);
  assert.ok(distAfter < 4.0, `Expected Byakko to catch up, got ${distAfter}`);

  // Wall obstacle blocks direct path without pushing Byakko inside the collider
  const wall: BoxCollider = {
    id: 'wall',
    minX: -1,
    maxX: 1,
    minZ: state.z - 2,
    maxZ: state.z - 1,
    minY: 0,
    maxY: 4,
  };
  player.x = 0;
  player.z = state.z - 5;
  state.x = 0;
  for (let i = 0; i < 20; i++) {
    stepByakkoCompanion(state, player, { boxes: [wall], cylinders: [], terraces: FLAT_GROUND }, 0.03);
    const insideWall =
      state.x > wall.minX - 0.1 &&
      state.x < wall.maxX + 0.1 &&
      state.z > wall.minZ - 0.1 &&
      state.z < wall.maxZ + 0.1;
    assert.equal(insideWall, false, 'Byakko must never penetrate solid wall colliders');
  }

  // Far teleport rescue
  player.x = 50;
  player.z = 50;
  stepByakkoCompanion(state, player, { boxes: [], cylinders: [], terraces: FLAT_GROUND }, 0.016);
  assert.ok(Math.hypot(state.x - player.x, state.z - player.z) < 4.0);
});

test('Byakko detects nearby threats with alert prowl, rests when player idles, and responds to Call/Sit/Roar', () => {
  const player = createInitialPlayerState();
  const state = createInitialByakkoState(player.x, player.y, player.z, player.yaw);

  // Threat triggers alert prowl
  stepByakkoCompanion(
    state,
    player,
    {
      boxes: [],
      cylinders: [],
      terraces: FLAT_GROUND,
      threats: [{ x: state.x + BYAKKO_ALERT_RANGE * 0.5, y: 0, z: state.z, active: true }],
    },
    0.05
  );
  assert.equal(state.mode, 'alert');
  assert.equal(state.pose, 'prowl');
  assert.equal(state.expression, 'alert');

  // Clear threat and idle past rest / sleep thresholds
  state.playerIdleTimer = BYAKKO_SIT_AFTER_IDLE + 0.5;
  stepByakkoCompanion(state, player, { boxes: [], cylinders: [], terraces: FLAT_GROUND }, 0.05);
  assert.equal(state.mode, 'resting');
  assert.equal(state.pose, 'sit');

  state.playerIdleTimer = BYAKKO_SLEEP_AFTER_IDLE + 0.5;
  stepByakkoCompanion(state, player, { boxes: [], cylinders: [], terraces: FLAT_GROUND }, 0.05);
  assert.equal(state.mode, 'sleeping');
  assert.equal(state.pose, 'sleep');

  // Manual controls: Roar, Sit toggle, Call
  triggerByakkoRoar(state);
  assert.equal(state.mode, 'roar');
  assert.equal(state.pose, 'roar');
  assert.equal(state.expression, 'fierce');

  triggerByakkoRestToggle(state);
  assert.equal(state.manualRest, true);
  assert.equal(state.pose, 'sit');
  assert.equal(getByakkoPrompt(state, player).resting, true);

  triggerByakkoCall(state, player);
  assert.equal(state.manualRest, false);
});
