import test from 'node:test';
import assert from 'node:assert/strict';
import { createCourtyardEncounter } from '../combatSystem';
import { SF5_GATES } from '../shadowForest/sf5/sf5Layout';
import {
  CS_BANNERS,
  CS_BOX_COLLIDERS,
  CS_GATES,
  CS_PLATFORMS,
  CS_RESERVED_SPACES,
  CS_STRUCTURES,
  CS_SUBDISTRICTS,
  CS_WATER_BODIES,
  CS_WAYPOINTS,
  getCSZoneName,
  isInCursedSwamp,
  sampleCSWalkableY,
} from './csLayout';
import {
  ALL_AURELION_WITH_CS_CHECKPOINTS,
  CS_PARKOUR_ANCHORS,
  CS_ROUTES,
  sampleAllWithCSWalkableY,
} from './csParkourMap';
import { createCSHazardSystem } from './csHazards';
import { createCursedSwampEnemies, CS_ENEMY_SPAWNS } from './csEnemies';
import { CURSED_SWAMP_SUBDISTRICTS } from './csTypes';

test('Cursed Swamp contains all 8 exact sub-districts across 3 stages', () => {
  assert.equal(CS_SUBDISTRICTS.length, 8);
  assert.deepEqual(
    CS_SUBDISTRICTS.map((s) => s.name),
    [...CURSED_SWAMP_SUBDISTRICTS]
  );
  assert.equal(CS_SUBDISTRICTS.filter((s) => s.region === 1).length, 3);
  assert.equal(CS_SUBDISTRICTS.filter((s) => s.region === 2).length, 3);
  assert.equal(CS_SUBDISTRICTS.filter((s) => s.region === 3).length, 2);
});

test('SF-5 eastern seal gate stays preserved while breach spur connects cleanly east', () => {
  const sf5Seal = SF5_GATES.find((g) => g.id === 'gate_sf5_eastern_pass_seal');
  assert.ok(sf5Seal, 'SF-5 eastern seal gate must remain intact');
  const spur = CS_PLATFORMS.find((p) => p.id === 'cs_breach_spur');
  assert.ok(spur, 'Breach spur must connect SF-5 to Cursed Swamp');
  assert.ok(spur.minZ > sf5Seal.maxZ, 'Breach spur must bypass south of SF-5 sealed gate');
  assert.equal(CS_GATES.some((g) => g.id === 'gate_cs_exit_seal'), true);
});

test('All signature three-region reference landmarks exist', () => {
  const kinds = new Set(CS_STRUCTURES.map((s) => s.kind));
  for (const required of [
    'hooded_staff_statue',
    'hooded_spear_statue',
    'giant_waterwheel',
    'armillary_astrolabe',
    'settlement_house',
    'citadel_keep',
    'submerged_tower',
    'elder_hollow_tree',
    'blighted_citadel',
    'hanging_cage',
    'iron_seal_gate',
    'puzzle_dais',
  ]) {
    assert.ok(kinds.has(required as never), `Missing reference structure kind: ${required}`);
  }
  assert.equal(CS_WATER_BODIES.length, 3);
  assert.equal(CS_WAYPOINTS.filter((w) => w.isShowcase).length, 3);
});

test('All 15 parkour anchor kinds exist and traversal banners pair 1:1', () => {
  const kinds = new Set(CS_PARKOUR_ANCHORS.map((a) => a.kind));
  for (const k of [
    'vaultable', 'ledge', 'wall_run', 'handhold', 'crack',
    'chimney', 'beam', 'pole', 'rope', 'banner',
    'cliff_climb', 'window', 'tool_surface', 'chain', 'pillar',
  ]) {
    assert.ok(kinds.has(k as never), `Missing parkour anchor kind in CS: ${k}`);
  }
  for (const b of CS_BANNERS.filter((x) => x.traversalEnabled)) {
    const match = CS_PARKOUR_ANCHORS.find((a) => a.id === b.anchorId && a.kind === 'banner');
    assert.ok(match, `Traversal banner ${b.id} must pair with parkour anchor ${b.anchorId}`);
  }
  assert.ok(CS_ROUTES.some((r) => r.kind === 'route_a_precision'));
  assert.ok(CS_ROUTES.some((r) => r.kind === 'route_b_observation'));
});

test('Hazards are distributed across all 8 sub-districts, moving, and keep reserved chambers clear', () => {
  const sys = createCSHazardSystem();
  assert.ok(sys.instances.length >= 120, `Expected >=120 distributed hazards, got ${sys.instances.length}`);

  const zonesWithHazards = new Set(sys.instances.map((i) => i.def.zone));
  for (const sd of CURSED_SWAMP_SUBDISTRICTS) {
    assert.ok(zonesWithHazards.has(sd), `Sub-district missing functional hazards: ${sd}`);
  }

  // Iconic Region III suspended viaduct rail grinders exist
  const viaductGrinders = sys.instances.filter((i) => i.def.id.startsWith('hz_cs_be_rail_grinder_'));
  assert.equal(viaductGrinders.length, 5);

  // Reserved puzzle/boss chamber centers strictly zero-hazard
  for (const res of CS_RESERVED_SPACES) {
    const inside = sys.instances.filter(
      (i) => Math.hypot(i.x - res.x, i.z - res.z) <= res.radius - 0.5 && Math.abs(i.y - res.y) <= 8
    );
    assert.equal(inside.length, 0, `Reserved space ${res.id} must have zero hazards inside its center`);
  }

  // Safe clearance around every waypoint spawn
  for (const wp of CS_WAYPOINTS) {
    const near = sys.instances.filter(
      (i) => Math.hypot(i.x - wp.x, i.z - wp.z) < 2.8 && Math.abs(i.y - wp.y) < 3.5
    );
    assert.equal(near.length, 0, `Waypoint ${wp.id} spawn obstructed by hazard`);
  }

  // Verify moving hazards physically travel through space
  const grinderBefore = viaductGrinders[0].x;
  sys.step(1.2, [], { boxes: CS_BOX_COLLIDERS, cylinders: [] });
  assert.notEqual(viaductGrinders[0].x, grinderBefore, 'Track-moving grinder must translate over time');
  sys.resetForCheckpoint();
  assert.equal(viaductGrinders[0].x, grinderBefore, 'Checkpoint reset must restore grinder origin');
});

test('Cursed Swamp enemy prototypes populate all 8 sub-districts and scale above Courtyard husks', () => {
  const enemies = createCursedSwampEnemies();
  const courtyardAvgHp =
    createCourtyardEncounter().reduce((s, e) => s + e.maxHp, 0) / 3;
  const csAvgHp = enemies.reduce((s, e) => s + e.maxHp, 0) / enemies.length;
  assert.ok(csAvgHp > courtyardAvgHp * 1.4, 'CS enemies must be substantially tougher than Courtyard foes');

  const zones = new Set(CS_ENEMY_SPAWNS.map((s) => s.subdistrict));
  for (const sd of CURSED_SWAMP_SUBDISTRICTS) {
    assert.ok(zones.has(sd), `Missing enemy prototypes in ${sd}`);
  }
  assert.ok(enemies.some((e) => e.hasGuard && e.maxGuardHp >= 120));
});

test('Walkable height and combined checkpoints resolve Cursed Swamp seamlessly', () => {
  assert.equal(isInCursedSwamp(2220, 30), true);
  assert.equal(isInCursedSwamp(1500, 30), false);
  assert.equal(getCSZoneName(2350, 35, 25), CURSED_SWAMP_SUBDISTRICTS[1]);
  assert.equal(getCSZoneName(3060, 46, 30), CURSED_SWAMP_SUBDISTRICTS[6]);
  assert.equal(sampleCSWalkableY(2178, 44, 44), 42);
  assert.ok(sampleAllWithCSWalkableY(2178, 44, 44) >= 42);
  assert.ok(ALL_AURELION_WITH_CS_CHECKPOINTS.some((c) => c.id === 'cp_cs_drowned_approach'));
  assert.ok(ALL_AURELION_WITH_CS_CHECKPOINTS.some((c) => c.id === 'cp_cs_blighted_expanse'));
});
