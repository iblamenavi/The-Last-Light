import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DEVELOPER_LOCATIONS,
  filterDevLocations,
  findNearestCheckpoint,
} from './devLocations';
import {
  applyNoFallGuard,
  applySafeTeleport,
  createInitialDevModeState,
  disableAllDevOverrides,
  stepFreeCamera,
  stepFreeFly,
} from './devMode';
import { createInitialPlayerState, resolveCircleVsBox } from './physics';
import { BOX_COLLIDERS, PLAYER_RADIUS, TERRACE_ZONES } from './worldLayout';

test('every developer location marker sits safely on walkable space clear of static walls', () => {
  assert.ok(DEVELOPER_LOCATIONS.length >= 45, `Expected >= 45 dev markers, got ${DEVELOPER_LOCATIONS.length}`);
  for (const loc of DEVELOPER_LOCATIONS) {
    for (const box of BOX_COLLIDERS) {
      const res = resolveCircleVsBox(loc.x, loc.z, loc.y, PLAYER_RADIUS, box);
      assert.equal(
        res.collided,
        false,
        `Dev marker "${loc.name}" (${loc.x}, ${loc.y}, ${loc.z}) collides with "${box.id}"`
      );
    }
  }
});

test('safe teleport moves player to exact floor height and saves previous position for undo', () => {
  const dev = createInitialDevModeState();
  const player = createInitialPlayerState();
  const obs = DEVELOPER_LOCATIONS.find((l) => l.id === 'cp_observatory')!;

  applySafeTeleport(dev, player, obs, TERRACE_ZONES);
  assert.equal(player.x, obs.x);
  assert.equal(player.z, obs.z);
  assert.equal(player.y, obs.y);
  assert.ok(dev.previousPosition !== null);
  assert.equal(dev.previousPosition!.z, 4.5);

  // Teleport back to previous position
  applySafeTeleport(dev, player, dev.previousPosition!, TERRACE_ZONES);
  assert.equal(player.x, 0);
  assert.equal(player.z, 4.5);
});

test('No-Fall Mode rescues player from cliff falls without losing progress', () => {
  const dev = createInitialDevModeState();
  const player = createInitialPlayerState();
  dev.noFallMode = true;
  dev.lastSafePosition = { x: -189, y: 0, z: -116, yaw: Math.PI };

  // Simulate walking off the Great Bridge deep into the gorge
  player.x = -205;
  player.y = -5.4;
  player.z = -116;
  player.grounded = false;

  const rescued = applyNoFallGuard(dev, player);
  assert.equal(rescued, true);
  assert.equal(dev.preventedFalls, 1);
  assert.equal(player.x, -189);
  assert.ok(player.y >= 0 && player.y <= 0.2, `Expected safe rescued Y near 0, got ${player.y}`);
  assert.equal(player.z, -116);
  assert.equal(player.grounded, true);
});

test('Free-Fly moves freely in 3D ignoring gravity and collisions', () => {
  const player = createInitialPlayerState();
  const startY = player.y;
  for (let i = 0; i < 20; i++) {
    stepFreeFly(
      player,
      { right: 0, forward: 1, run: false, jumpHeld: false, jumpJustPressed: false },
      0,
      1, // Ascend vertically!
      2.0,
      0.05
    );
  }
  assert.ok(player.y > startY + 10, `Expected Free-Fly ascent > 10m, got ${player.y}`);
  assert.ok(player.z < -10, `Expected Free-Fly forward travel beyond walls, got ${player.z}`);
});

test('Free-Camera flies independently without moving the player', () => {
  const dev = createInitialDevModeState();
  const player = createInitialPlayerState();
  const camStartZ = dev.freeCam.z;
  stepFreeCamera(
    dev.freeCam,
    { right: 1, forward: 1, run: true, jumpHeld: false, jumpJustPressed: false },
    1,
    1.5,
    0.05
  );
  assert.ok(dev.freeCam.z < camStartZ);
  assert.ok(dev.freeCam.y > 8.5);
  // Player MUST remain stationary
  assert.equal(player.x, 0);
  assert.equal(player.y, 0);
  assert.equal(player.z, 4.5);
});

test('location search/filter, nearest checkpoint, and disabling dev mode work accurately', () => {
  const hospitals = filterDevLocations('hospital', 'All', 'All');
  assert.ok(hospitals.length >= 1);
  assert.equal(findNearestCheckpoint(-190, 0, -143).id, 'cp_observatory');

  const dev = createInitialDevModeState();
  dev.noFallMode = true;
  dev.godMode = true;
  dev.freeFly = true;
  dev.freeCamera = true;
  dev.showColliders = true;
  dev.disableFog = true;
  dev.speedMultiplier = 3.0;
  disableAllDevOverrides(dev);

  assert.equal(dev.noFallMode, false);
  assert.equal(dev.godMode, false);
  assert.equal(dev.freeFly, false);
  assert.equal(dev.freeCamera, false);
  assert.equal(dev.showColliders, false);
  assert.equal(dev.disableFog, false);
  assert.equal(dev.speedMultiplier, 1.0);
});
