import assert from 'node:assert/strict';
import test from 'node:test';
import { sampleCoastalHeight } from '../coastal/coastalTerrain';
import { resolveCircleVsBoxWithContact } from '../spatialProbes';
import {
  COMBINED_WORLD_BOUNDS,
  getVillageZoneName,
  sampleCombinedWalkableY,
  sampleVillageHeight,
  sampleVillageWalkableY,
  VILLAGE_BOX_COLLIDERS,
  VILLAGE_BUILDINGS,
  VILLAGE_PROGRESSION_GATES,
  VILLAGE_SUBLOCATION_META,
  VILLAGE_WAYPOINTS,
} from './villageLayout';
import {
  COMBINED_CHECKPOINTS,
  createCombinedParkourSpatialIndex,
  VILLAGE_HANGING_BANNERS,
  VILLAGE_PARKOUR_ANCHORS,
  VILLAGE_PARKOUR_ROUTES,
} from './villageParkourMap';
import {
  COOP_PLAYER_SLOTS,
  createInitialGuardState,
  createVillageCaptureSession,
  hasLineOfSight,
  stepGuardPursuit,
  stepHeroRescue,
  triggerHeroCapture,
  VILLAGE_GUARD_PATROLS,
  VILLAGE_HIDING_SPOTS,
} from './villageSecurity';
import { VILLAGE_SUBLOCATIONS } from './villageTypes';

test('All 10 exact PDF-named Village sublocations exist with waypoints and checkpoints', () => {
  assert.equal(VILLAGE_SUBLOCATIONS.length, 10);
  assert.equal(VILLAGE_SUBLOCATION_META.length, 10);
  assert.equal(VILLAGE_WAYPOINTS.length, 10);

  for (const name of VILLAGE_SUBLOCATIONS) {
    assert.ok(name.startsWith('Village – '), `Expected district prefix on ${name}`);
    assert.ok(
      VILLAGE_SUBLOCATION_META.some((m) => m.name === name),
      `Missing metadata for ${name}`
    );
    const wp = VILLAGE_WAYPOINTS.find((w) => w.zone === name);
    assert.ok(wp, `Missing waypoint for ${name}`);
    assert.ok(COMBINED_CHECKPOINTS.some((cp) => cp.zone === name), `Missing checkpoint for ${name}`);
    const resolved = getVillageZoneName(wp!.x, wp!.y, wp!.z);
    assert.equal(resolved, name, `Zone lookup mismatch at ${name} (${wp!.x},${wp!.y},${wp!.z})`);
  }
});

test('Village contains 45-50 distinct medieval structures across diverse archetypes', () => {
  assert.ok(
    VILLAGE_BUILDINGS.length >= 45 && VILLAGE_BUILDINGS.length <= 50,
    `Expected 45..50 buildings, found ${VILLAGE_BUILDINGS.length}`
  );
  const ids = new Set(VILLAGE_BUILDINGS.map((b) => b.id));
  assert.equal(ids.size, VILLAGE_BUILDINGS.length, 'Building IDs must be unique');

  const kinds = new Set(VILLAGE_BUILDINGS.map((b) => b.kind));
  assert.ok(kinds.size >= 12, `Expected diverse archetypes, got ${kinds.size}`);
  for (const req of ['house', 'large_house', 'market_shop', 'workshop', 'blacksmith', 'storehouse', 'watchtower', 'chapel', 'barracks', 'gatehouse', 'bridge_house', 'balcony_house', 'shelter_room', 'crypt_vault']) {
    assert.ok(kinds.has(req as any), `Missing required building archetype: ${req}`);
  }
});

test('Physical coast-to-village Highland Stone Viaduct & seam stitch are continuous', () => {
  // Check terrain stitch seam along x = 122..133 matches coastal edge closely
  for (const z of [-40, -15, 0, 15, 40]) {
    const cEdge = sampleCoastalHeight(122.1, z);
    const vEdge = sampleVillageHeight(122.1, z);
    assert.ok(
      Math.abs(cEdge - vEdge) < 0.8,
      `Terrain seam jump too large at z=${z}: coastal=${cEdge.toFixed(2)}, village=${vEdge.toFixed(2)}`
    );
  }

  // Walk smoothly along Highland Stone Viaduct from Crimson Ridge Hamlet (x=48.5) -> Village – Moonlit Approach (x=140)
  let curY = 8.8;
  for (let x = 48.5; x <= 140; x += 2.0) {
    const nextY = sampleCombinedWalkableY(x, curY + 0.6, 0.2);
    const stepDelta = nextY - curY;
    assert.ok(
      stepDelta <= 1.0 && stepDelta >= -0.8,
      `Viaduct step discontinuity at x=${x}: ${curY.toFixed(2)} -> ${nextY.toFixed(2)}`
    );
    curY = nextY;
  }
  assert.ok(curY >= 20.0 && curY <= 21.5, `Expected Approach arrival ~20.5m, got ${curY.toFixed(2)}`);

  // Verify viaduct stays clear above coastal terrain across the crossing
  for (let x = 52; x <= 128; x += 6) {
    const terr = sampleCoastalHeight(x, 0.2);
    const deck = sampleCombinedWalkableY(x, 22.0, 0.2);
    assert.ok(deck >= terr - 0.1, `Viaduct buried inside terrain at x=${x}: deck=${deck.toFixed(2)}, terr=${terr.toFixed(2)}`);
  }
});

test('Ordinary ground streets cannot bypass main Village progression gates', () => {
  assert.ok(VILLAGE_PROGRESSION_GATES.length >= 4);
  for (const gate of VILLAGE_PROGRESSION_GATES) {
    const col = VILLAGE_BOX_COLLIDERS.find((b) => b.id === gate.id);
    assert.ok(col, `Missing solid collider for gate ${gate.id}`);
    const mx = (gate.minX + gate.maxX) * 0.5;
    const mz = (gate.minZ + gate.maxZ) * 0.5;
    const res = resolveCircleVsBoxWithContact(mx, mz, gate.minY + 0.5, 0.4, col!, 1.65);
    assert.equal(res.collided, true, `Gate ${gate.id} must block ordinary ground walk`);
  }
});

test('Subterranean Catacombs, Three-Seal Crypt & Survivor Shelter have walkable interiors', () => {
  const catY = sampleVillageWalkableY(268, 11.0, -26);
  assert.ok(Math.abs(catY - 10.5) < 0.05, `Expected Catacomb floor 10.5m, got ${catY}`);
  assert.equal(getVillageZoneName(268, catY, -26), 'Village – Underground Catacombs');

  const cryptY = sampleVillageWalkableY(298, 9.0, 10);
  assert.ok(Math.abs(cryptY - 8.5) < 0.05, `Expected Three-Seal Crypt floor 8.5m, got ${cryptY}`);
  assert.equal(getVillageZoneName(298, cryptY, 10), 'Village – Three-Seal Crypt');

  const shelterY = sampleVillageWalkableY(192, 19.5, 54);
  assert.ok(Math.abs(shelterY - 19.0) < 0.05, `Expected Survivor Shelter floor 19.0m, got ${shelterY}`);
  assert.equal(getVillageZoneName(192, shelterY, 54), 'Village – Survivor Shelter');
});

test('All Village parkour anchors, hanging banners & 8 authored routes are valid and indexed', () => {
  assert.ok(VILLAGE_PARKOUR_ANCHORS.length >= 45, `Expected dense parkour anchor map, got ${VILLAGE_PARKOUR_ANCHORS.length}`);
  assert.ok(VILLAGE_HANGING_BANNERS.length >= 8);
  assert.equal(VILLAGE_PARKOUR_ROUTES.length, 8);

  const ids = new Set(VILLAGE_PARKOUR_ANCHORS.map((a) => a.id));
  assert.equal(ids.size, VILLAGE_PARKOUR_ANCHORS.length, 'Parkour anchor IDs must be unique');

  for (const a of VILLAGE_PARKOUR_ANCHORS) {
    assert.ok(a.x1 >= COMBINED_WORLD_BOUNDS.minX && a.x1 <= COMBINED_WORLD_BOUNDS.maxX, `Anchor x1 out of bounds: ${a.id}`);
    assert.ok(a.z1 >= COMBINED_WORLD_BOUNDS.minZ && a.z1 <= COMBINED_WORLD_BOUNDS.maxZ, `Anchor z1 out of bounds: ${a.id}`);
    const nLen = Math.hypot(a.normalX, a.normalY, a.normalZ);
    assert.ok(Math.abs(nLen - 1) < 0.02, `Non-unit normal on anchor ${a.id}: ${nLen}`);
  }

  for (const r of VILLAGE_PARKOUR_ROUTES) {
    assert.ok(r.anchorIds.length >= 2);
    for (const aid of r.anchorIds) {
      assert.ok(ids.has(aid), `Route ${r.id} references unknown anchor ${aid}`);
    }
  }

  const grid = createCombinedParkourSpatialIndex(14);
  const nearMarket = grid.queryRadius(230, -12, 16);
  assert.ok(nearMarket.length >= 2, 'Combined spatial index must return village anchors');
});

test('Guard LOS occlusion, non-teleporting pursuit & arrest transition work accurately', () => {
  assert.ok(VILLAGE_GUARD_PATROLS.length >= 5);
  assert.ok(VILLAGE_HIDING_SPOTS.length >= 8);

  const def = VILLAGE_GUARD_PATROLS[0];
  const g = createInitialGuardState(def);

  // Wall occludes line of sight
  const blocked = hasLineOfSight(0, 1.5, 0, 10, 1.5, 0, [
    { id: 'wall', minX: 4, maxX: 6, minY: 0, maxY: 4, minZ: -5, maxZ: 5 },
  ]);
  assert.equal(blocked, false);

  // Clear LOS raises suspicion, alarm & continuous non-teleporting pursuit
  g.yaw = 0; // looking +Z
  let alarmSeen = false;
  let arrested = false;
  const startZ = g.z;
  for (let i = 0; i < 60 && !arrested; i++) {
    const res = stepGuardPursuit(g, def, g.x, g.y, startZ + 4.0, false, [], 0.1);
    if (res.alarmTriggered) alarmSeen = true;
    if (res.arrested) arrested = true;
  }
  assert.equal(alarmSeen, true, 'Guard should raise alarm after sustained sight');
  assert.equal(arrested, true, 'Guard should catch/arrest target when reaching melee range');
  assert.equal(g.alertState, 'capturing');
});

test('Three-player human co-op capture & rescue state machine (no AI heroes, no instant death)', () => {
  assert.equal(COOP_PLAYER_SLOTS, 3);
  const session = createVillageCaptureSession(['p1', 'p2', 'p3'], 'cp_village_approach');
  assert.ok(session.slots.every((s) => s.isHumanControlled === true));

  // Capture p1 -> enters captured (NOT instant death)
  assert.equal(triggerHeroCapture(session, 'p1', 'guard_market_warden', 238, 24.5, 0), true);
  assert.equal(session.slots[0].captureState, 'captured');

  // Cannot rescue if teammate is too far away
  let r = stepHeroRescue(session, 'p1', 'p2', 8.0, true, 1.0);
  assert.equal(r.rescued, false);
  assert.equal(session.slots[0].captureState, 'captured');

  // Free human teammate p2 reaches p1 and holds interact to rescue
  let rescued = false;
  for (let i = 0; i < 40 && !rescued; i++) {
    r = stepHeroRescue(session, 'p1', 'p2', 1.8, true, 0.1);
    rescued = r.rescued;
  }
  assert.equal(rescued, true);
  assert.equal(session.slots[0].captureState, 'active');

  // Timeout without rescue transitions to escape_sequence (not instant death)
  triggerHeroCapture(session, 'p3', 'guard_exit_warden', 300, 25, 30);
  const timeoutRes = stepHeroRescue(session, 'p3', null, 99, false, 65.0);
  assert.equal(timeoutRes.enteredEscapeSequence, true);
  assert.equal(session.slots[2].captureState, 'escape_sequence');
});
