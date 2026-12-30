import test from 'node:test';
import assert from 'node:assert/strict';
import {
  COASTAL_BOUNDS,
  COASTAL_BOX_COLLIDERS,
  COASTAL_PLATFORMS,
  COASTAL_SPAWN,
  COASTAL_STRUCTURES,
  COASTAL_WAYPOINTS,
  SEA_LEVEL,
  getCoastalZoneName,
  sampleCoastalHeight,
  sampleCoastalWalkableY,
} from './coastalTerrain';

test('coastal terrain heightfield is continuous, finite, and features true sea-to-cliff relief', () => {
  const seaY = sampleCoastalHeight(-70, 12);
  const beachY = sampleCoastalHeight(-6, 28);
  const spawnY = sampleCoastalHeight(COASTAL_SPAWN.x, COASTAL_SPAWN.z);
  const keepY = sampleCoastalHeight(10, -40);
  const cliffY = sampleCoastalHeight(88, -72);

  for (const h of [seaY, beachY, spawnY, keepY, cliffY]) {
    assert.ok(Number.isFinite(h), `expected finite terrain elevation, got ${h}`);
  }
  assert.ok(seaY < SEA_LEVEL - 2.0, `western open sea should sit well below sea level (${seaY})`);
  assert.ok(beachY > SEA_LEVEL + 0.2 && beachY < 3.5, `beach should sit gently above sea level (${beachY})`);
  assert.ok(keepY > spawnY + 4.0, `Crownwall Keep plateau (${keepY}) must sit higher than spawn (${spawnY})`);
  assert.ok(cliffY > keepY + 5.0, `outer coastal cliffs (${cliffY}) must rise dramatically above keep`);
});

test('spawn point sits cleanly grounded on Moonlit Landing free of solid colliders', () => {
  const y = sampleCoastalWalkableY(COASTAL_SPAWN.x, COASTAL_SPAWN.y, COASTAL_SPAWN.z);
  assert.ok(Math.abs(y - COASTAL_SPAWN.y) < 0.25, `spawn y mismatch: ${y} vs ${COASTAL_SPAWN.y}`);
  for (const box of COASTAL_BOX_COLLIDERS) {
    const inside =
      COASTAL_SPAWN.x >= box.minX - 0.6 &&
      COASTAL_SPAWN.x <= box.maxX + 0.6 &&
      COASTAL_SPAWN.z >= box.minZ - 0.6 &&
      COASTAL_SPAWN.z <= box.maxZ + 0.6;
    assert.equal(inside, false, `spawn must not collide with ${box.id}`);
  }
});

test('multi-tier ramps, piers, rope bridge, sea stack viaduct, and grotto resolve accurately', () => {
  // Causeway midpoint between Moonlit Landing (5.4) and Keep (12.8)
  const midCauseway = sampleCoastalWalkableY(2, 9.5, -13.5);
  assert.ok(midCauseway > 8.5 && midCauseway < 9.8, `causeway midpoint height ${midCauseway}`);

  // Main wooden harbor pier stays cleanly above sea level
  const pierY = sampleCoastalWalkableY(-26, 2.2, 0);
  assert.ok(Math.abs(pierY - 1.9) < 0.15, `pier deck height ${pierY}`);

  // Suspended rope bridge slopes smoothly up to Crimson Ridge Hamlet
  const bridgeStart = sampleCoastalWalkableY(9, 6.0, 5.5);
  const bridgeEnd = sampleCoastalWalkableY(25, 9.2, 5.5);
  assert.ok(bridgeEnd > bridgeStart + 2.8, `bridge must climb toward hamlet (${bridgeStart} -> ${bridgeEnd})`);

  // Sea Stack Spire deck reachable above surf
  const stackY = sampleCoastalWalkableY(-50, 6.5, 8);
  assert.ok(Math.abs(stackY - 6.2) < 0.25, `sea stack deck height ${stackY}`);

  // Tidal Grotto interior floor sits under the eastern headland cliffs
  const grottoY = sampleCoastalWalkableY(20, 2.0, 22);
  assert.ok(Math.abs(grottoY - 1.7) < 0.25, `grotto floor height ${grottoY}`);
});

test('all coastal waypoints lie within bounds, grounded, and map to accurate zone names', () => {
  assert.ok(COASTAL_WAYPOINTS.length >= 6);
  const seenZones = new Set<string>();
  for (const wp of COASTAL_WAYPOINTS) {
    assert.ok(wp.x >= COASTAL_BOUNDS.minX && wp.x <= COASTAL_BOUNDS.maxX);
    assert.ok(wp.z >= COASTAL_BOUNDS.minZ && wp.z <= COASTAL_BOUNDS.maxZ);
    const wy = sampleCoastalWalkableY(wp.x, wp.y + 0.3, wp.z);
    assert.ok(Math.abs(wy - wp.y) < 0.6, `waypoint ${wp.id} grounded delta too large: ${wy} vs ${wp.y}`);
    const zone = getCoastalZoneName(wp.x, wp.y, wp.z);
    assert.equal(zone, wp.zone, `waypoint ${wp.id} expected zone ${wp.zone}, got ${zone}`);
    seenZones.add(zone);
  }
  assert.ok(seenZones.size >= 6, 'all major coastal regions must have distinct zone names');
});

test('coastal world contains deliberate varied structures and interconnected platforms', () => {
  assert.ok(COASTAL_STRUCTURES.length >= 15);
  assert.ok(COASTAL_PLATFORMS.length >= 16);
  const kinds = new Set(COASTAL_STRUCTURES.map((s) => s.kind));
  for (const req of ['keep_hall', 'watchtower', 'gatehouse', 'cottage', 'pier', 'shipwreck', 'rowboat', 'sea_stack_ruin', 'grotto_arch', 'market_stall', 'shrine']) {
    assert.ok(kinds.has(req as any), `missing required structure kind: ${req}`);
  }
});
