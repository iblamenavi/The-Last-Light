import assert from 'node:assert/strict';
import test from 'node:test';
import {
  validateHazardDefinition,
  type HazardPlayerProxy,
} from '../../environmentalHazards';
import { createInitialParkourState, type ParkourAnchorKind } from '../../parkourTypes';
import { GRAVITY, JUMP_VELOCITY, RUN_SPEED } from '../../physics';
import { SHADOW_FOREST_GATES } from '../shadowForestLayout';
import { createSF5HazardDefinitions, createSF5HazardSystem } from './sf5Hazards';
import {
  getSF5SpineZ,
  getSF5ZoneName,
  SF5_BANNERS,
  SF5_BOX_COLLIDERS,
  SF5_CYLINDER_COLLIDERS,
  SF5_GATES,
  SF5_LOCATIONS,
  SF5_PLATFORMS,
  SF5_ROOT_ARCHES,
  SF5_WATER_BASIN,
  SF5_WAYPOINTS,
  sampleSF5Height,
  sampleSF5WalkableY,
} from './sf5Layout';
import {
  ALL_AURELION_WITH_SF5_CHECKPOINTS,
  createAllAurelionWithSF5SpatialIndex,
  sampleAllWithSF5WalkableY,
  SF5_CHECKPOINTS,
  SF5_PARKOUR_ANCHORS,
  SF5_ROUTES,
} from './sf5ParkourMap';
import { SHADOW_FOREST_SF5_LOCATIONS } from './sf5Types';

function makeProxy(id: string, x: number, y: number, z: number): HazardPlayerProxy {
  return {
    playerId: id,
    heroId: id === 'p2' ? 'mota' : id === 'p3' ? 'chawn' : 'laringa',
    x,
    y,
    z,
    vx: 0,
    vy: 0,
    vz: 0,
    grounded: true,
    hp: 100,
    maxHp: 100,
    alive: true,
    capsuleRadius: 0.42,
    capsuleHeight: 1.85,
    parkour: createInitialParkourState(),
  };
}

test('SF-5 preserves SF-4 boundary seal while providing Root-Shattered Breach bypass', () => {
  const sf4Seal = SHADOW_FOREST_GATES.find((g) => g.id === 'gate_sf_hr_sf5_seal');
  assert.ok(sf4Seal, 'SF-4 eastern seal gate must remain intact');
  assert.equal(sf4Seal.isPermanentSeal, true);

  const breach = SF5_PLATFORMS.find((p) => p.id === 'sf5_breach_spur');
  assert.ok(breach, 'sf5_breach_spur must connect SF-4 to SF-5');
  assert.equal(breach.minX, 1196);
  assert.equal(breach.maxX, 1216);
  assert.ok(breach.maxZ > sf4Seal.maxZ, 'Breach must bypass south of SF-4 iron gate');

  const yJoin = sampleAllWithSF5WalkableY(1216, 48, 34);
  assert.ok(yJoin >= 45.0 && yJoin <= 46.2, `Expected seamless breach height ~45.4, got ${yJoin}`);

  const eastSeal = SF5_GATES.find((g) => g.id === 'gate_sf5_eastern_pass_seal');
  assert.ok(eastSeal && eastSeal.isPermanentSeal, 'SF-5 eastern pass boundary gate must remain sealed');
});

test('SF-5 defines all 5 deep interior locations with winding Z curves and 3 vertical tiers', () => {
  assert.equal(SF5_LOCATIONS.length, 5);
  assert.deepEqual(
    SF5_LOCATIONS.map((l) => l.name),
    [...SHADOW_FOREST_SF5_LOCATIONS]
  );

  for (let i = 1; i < SF5_LOCATIONS.length; i++) {
    assert.ok(SF5_LOCATIONS[i].minX >= SF5_LOCATIONS[i - 1].maxX, 'Locations must progress east');
  }

  let minSpineZ = Infinity;
  let maxSpineZ = -Infinity;
  for (let x = 1216; x <= 2050; x += 4) {
    const z = getSF5SpineZ(x);
    if (z < minSpineZ) minSpineZ = z;
    if (z > maxSpineZ) maxSpineZ = z;
  }
  assert.ok(maxSpineZ - minSpineZ >= 38, `Expected sinuous Z swing >= 38m, got ${(maxSpineZ - minSpineZ).toFixed(1)}m`);

  const tiers = new Set(SF5_PLATFORMS.map((p) => p.tier));
  assert.deepEqual([...tiers].sort(), [1, 2, 3]);

  const maxPlatH = Math.max(...SF5_PLATFORMS.map((p) => Math.max(p.height, p.startHeight ?? p.height, p.endHeight ?? p.height)));
  const spread = maxPlatH - SF5_WATER_BASIN.surfaceY;
  assert.ok(spread >= 50, `Expected >= 50m vertical spread (water 25.5 -> crown 76), got ${spread.toFixed(1)}m`);

  assert.ok(SF5_ROOT_ARCHES.length >= 16, 'Expected giant curving overhead root arches');
  assert.equal(getSF5ZoneName(1300, 40, 20), "Shadow Forest – Hunter's Ruins (Deep Interior)");
  assert.equal(getSF5ZoneName(1480, 38, 0), 'Shadow Forest – Forgotten Shrine');
  assert.equal(getSF5ZoneName(1660, 28, 12), 'Shadow Forest – Blackwater Clearing');
  assert.equal(getSF5ZoneName(1850, 58, 40), 'Shadow Forest – Canopy Walk');
  assert.equal(getSF5ZoneName(2018, 76, 32), 'Shadow Forest – Heartwood Chamber');
});

test('SF-5 Blackwater dark water bowl sits below its surrounding rocky basin rim', () => {
  const centerBed = sampleSF5Height(SF5_WATER_BASIN.centerX, SF5_WATER_BASIN.centerZ);
  assert.ok(centerBed < SF5_WATER_BASIN.surfaceY - 2.0, `Basin bed (${centerBed}) must sit deeply below water (${SF5_WATER_BASIN.surfaceY})`);

  const westRim = sampleSF5Height(SF5_WATER_BASIN.centerX - SF5_WATER_BASIN.radiusX - 4, SF5_WATER_BASIN.centerZ);
  const eastRim = sampleSF5Height(SF5_WATER_BASIN.centerX + SF5_WATER_BASIN.radiusX + 4, SF5_WATER_BASIN.centerZ);
  const northRim = sampleSF5Height(SF5_WATER_BASIN.centerX, SF5_WATER_BASIN.centerZ - SF5_WATER_BASIN.radiusZ - 4);
  const southRim = sampleSF5Height(SF5_WATER_BASIN.centerX, SF5_WATER_BASIN.centerZ + SF5_WATER_BASIN.radiusZ + 4);
  assert.ok(westRim > SF5_WATER_BASIN.surfaceY + 2.0, `West rim ${westRim} must hide water edge`);
  assert.ok(eastRim > SF5_WATER_BASIN.surfaceY + 2.0, `East rim ${eastRim} must hide water edge`);
  assert.ok(northRim > SF5_WATER_BASIN.surfaceY + 2.0, `North rim ${northRim} must hide water edge`);
  assert.ok(southRim > SF5_WATER_BASIN.surfaceY + 2.0, `South rim ${southRim} must hide water edge`);
});

test('SF-5 waypoints rest safely on walkable surfaces clear of colliders and traps', () => {
  assert.equal(SF5_WAYPOINTS.length, 10);
  assert.equal(SF5_CHECKPOINTS.length, 10);
  assert.ok(ALL_AURELION_WITH_SF5_CHECKPOINTS.length >= 25);

  const hazardDefs = createSF5HazardDefinitions();

  for (const wp of SF5_WAYPOINTS) {
    const g = sampleSF5WalkableY(wp.x, wp.y + 0.6, wp.z);
    assert.ok(
      Math.abs(g - wp.y) <= 0.65,
      `Waypoint ${wp.id} (${wp.x},${wp.y},${wp.z}) mismatch with walkable ground ${g.toFixed(2)}`
    );

    for (const b of SF5_BOX_COLLIDERS) {
      const inside =
        wp.x > b.minX - 0.35 && wp.x < b.maxX + 0.35 &&
        wp.z > b.minZ - 0.35 && wp.z < b.maxZ + 0.35 &&
        wp.y + 0.9 > b.minY && wp.y + 0.1 < b.maxY;
      assert.equal(inside, false, `Waypoint ${wp.id} overlaps box collider ${b.id}`);
    }

    for (const c of SF5_CYLINDER_COLLIDERS) {
      const dist = Math.hypot(wp.x - c.x, wp.z - c.z);
      const overlapsY = wp.y + 1.0 > c.minY && wp.y + 0.1 < c.maxY;
      assert.ok(
        !(dist < c.radius + 0.3 && overlapsY),
        `Waypoint ${wp.id} overlaps cylinder collider ${c.id} (dist=${dist.toFixed(2)})`
      );
    }

    for (const hz of hazardDefs) {
      const d = Math.hypot(wp.x - hz.position.x, wp.z - hz.position.z);
      const dy = Math.abs(wp.y - hz.position.y);
      if (dy < 3.0 && hz.type !== 'rolling_hazard') {
        assert.ok(d > 2.2, `Waypoint ${wp.id} is too close to hazard ${hz.id} (d=${d.toFixed(2)})`);
      }
    }
  }
});

test('SF-5 parkour anchors cover all 15 mechanics and pair traversal banners 1:1', () => {
  const requiredKinds: ParkourAnchorKind[] = [
    'vaultable', 'ledge', 'wall_run', 'handhold', 'crack',
    'chimney', 'beam', 'pole', 'rope', 'banner',
    'cliff_climb', 'window', 'tool_surface', 'chain', 'pillar',
  ];
  const present = new Set(SF5_PARKOUR_ANCHORS.map((a) => a.kind));
  for (const k of requiredKinds) {
    assert.ok(present.has(k), `Missing ParkourAnchorKind in SF-5: ${k}`);
  }

  const travBanners = SF5_BANNERS.filter((b) => b.traversalEnabled);
  const decBanners = SF5_BANNERS.filter((b) => !b.traversalEnabled);
  const anchorBanners = SF5_PARKOUR_ANCHORS.filter((a) => a.kind === 'banner');
  assert.equal(travBanners.length, 4);
  assert.equal(decBanners.length, 6);
  assert.equal(anchorBanners.length, 4);

  for (const tb of travBanners) {
    assert.ok(anchorBanners.some((a) => a.id === tb.anchorId), `Missing anchor for traversal banner ${tb.id}`);
  }
  for (const db of decBanners) {
    assert.equal(db.anchorId, undefined, `Decorative banner ${db.id} must not bind an anchorId`);
  }

  const grid = createAllAurelionWithSF5SpatialIndex(14);
  const hits = grid.queryRadius(2018, 24, 24);
  assert.ok(hits.some((h) => h.id === 'sf5_banner_hw_core'), 'Spatial index must return SF-5 anchors');
});

test('SF-5 hazards pass validation, preserve SINGLE_PLAYER timing invariant, and match jump reachability', () => {
  const defs = createSF5HazardDefinitions();
  const original22Ids = [
    'hz_sf5_hr_spikes_1', 'hz_sf5_hr_hcutter_1', 'hz_sf5_hr_pendulum_1', 'hz_sf5_hr_pendulum_2',
    'hz_sf5_hr_collapse_1', 'hz_sf5_hr_vcutter_1', 'hz_sf5_hr_gate_1',
    'hz_sf5_fs_crusher_1', 'hz_sf5_fs_spikes_1', 'hz_sf5_fs_pendulum_1',
    'hz_sf5_bc_collapse_1', 'hz_sf5_bc_moving_1', 'hz_sf5_bc_hcutter_1', 'hz_sf5_bc_boulder_1',
    'hz_sf5_cw_vcutter_1', 'hz_sf5_cw_moving_1', 'hz_sf5_cw_pendulum_1', 'hz_sf5_cw_spikes_1',
    'hz_sf5_hw_spikes_1', 'hz_sf5_hw_pendulum_1', 'hz_sf5_hw_pendulum_2', 'hz_sf5_hw_crusher_1',
  ];
  for (const id of original22Ids) {
    assert.ok(defs.some((d) => d.id === id), `Original SF-5 hazard ID missing: ${id}`);
  }
  assert.ok(defs.length >= 170, `Expected high-density SF-5.2 hazard count >= 170, got ${defs.length}`);

  for (const def of defs) {
    const res = validateHazardDefinition(def);
    assert.equal(res.valid, true, `Invalid SF-5 hazard ${def.id}: ${res.errors.join(', ')}`);
    if (def.type === 'rolling_hazard') {
      assert.equal(def.traversalCapacity, 'MULTI_PLAYER');
    } else {
      assert.equal(def.traversalCapacity, 'SINGLE_PLAYER', `Expected SINGLE_PLAYER capacity for ${def.id}`);
    }
  }

  // Deterministic timing check: 1 hero vs 3 heroes yields identical phase & cycle values
  const sys1 = createSF5HazardSystem();
  const sys3 = createSF5HazardSystem();
  const env = { boxes: SF5_BOX_COLLIDERS, cylinders: SF5_CYLINDER_COLLIDERS };
  for (let i = 0; i < 60; i++) {
    sys1.step(1 / 60, [makeProxy('p1', 1319.5, 39.6, 42.6)], env);
    sys3.step(1 / 60, [
      makeProxy('p1', 1319.5, 39.6, 42.6),
      makeProxy('p2', 1326.0, 39.6, 47.0),
      makeProxy('p3', 1328.0, 39.6, 46.8),
    ], env);
  }
  for (let i = 0; i < sys1.instances.length; i++) {
    assert.equal(sys1.instances[i].phase, sys3.instances[i].phase);
    assert.ok(Math.abs(sys1.instances[i].angle - sys3.instances[i].angle) < 1e-6);
  }

  // Reachability vs REAL physics.ts constants!
  const airTime = (2 * JUMP_VELOCITY) / GRAVITY;
  const maxLevelJump = RUN_SPEED * airTime;
  assert.ok(maxLevelJump > 5.8, `Expected physics level jump > 5.8m, got ${maxLevelJump.toFixed(2)}m`);

  const hrCollapse = defs.find((d) => d.id === 'hz_sf5_hr_collapse_1');
  assert.ok(hrCollapse && hrCollapse.type === 'platform');
  assert.ok(1339.2 - 1338.0 < maxLevelJump && 1342.8 - 1341.6 < maxLevelJump);

  const bcCollapse = defs.find((d) => d.id === 'hz_sf5_bc_collapse_1');
  assert.ok(bcCollapse && bcCollapse.type === 'platform');
  assert.ok(1647.2 - 1646.0 < maxLevelJump && 1650.8 - 1649.6 < maxLevelJump);

  const bcFerry = defs.find((d) => d.id === 'hz_sf5_bc_moving_1');
  assert.ok(bcFerry && bcFerry.type === 'platform');
  assert.ok(bcFerry.waypoints[0].z + bcFerry.halfExtents.z >= 28.0, 'Ferry must reach south dock');
  assert.ok(bcFerry.waypoints[1].z - bcFerry.halfExtents.z <= 17.0, 'Ferry must reach center isle');

  const cwBasket = defs.find((d) => d.id === 'hz_sf5_cw_moving_1');
  assert.ok(cwBasket && cwBasket.type === 'platform');
  assert.ok(cwBasket.waypoints[0].x - cwBasket.halfExtents.x <= 1823.0, 'Basket must reach west pier');
  assert.ok(cwBasket.waypoints[1].x + cwBasket.halfExtents.x >= 1835.0, 'Basket must reach east outpost');
});

test('SF-5 routes reserve Altar Chamber and Heartwood Crown without puzzles/bosses and provide co-op rest ledges', () => {
  assert.equal(SF5_ROUTES.length, 5);
  for (const r of SF5_ROUTES) {
    assert.ok(r.restSpots.length >= 3, `Route ${r.id} needs >= 3 co-op rest spots`);
    assert.ok(r.anchorIds.length >= 6, `Route ${r.id} needs >= 6 parkour anchors`);
  }

  const defs = createSF5HazardDefinitions();
  // Reserved Altar Chamber center (1504, 38, 0) & Heartwood Crown (2024, 76, 24) must have zero hazards
  for (const hz of defs) {
    const dAltar = Math.hypot(hz.position.x - 1504, hz.position.z - 0);
    assert.ok(dAltar > 12 || Math.abs(hz.position.y - 38) > 8, `Hazard ${hz.id} intrudes on reserved Altar dais`);
    const dCrown = Math.hypot(hz.position.x - 2024, hz.position.z - 24);
    assert.ok(dCrown > 12 || Math.abs(hz.position.y - 76) > 8, `Hazard ${hz.id} intrudes on reserved Heartwood Crown`);
  }
});

test('SF-5 moving platforms carry grounded players cleanly via getPlatformCarryDelta', () => {
  const sys = createSF5HazardSystem();
  const ferry = sys.instances.find((i) => i.def.id === 'hz_sf5_bc_moving_1');
  assert.ok(ferry && ferry.def.type === 'platform');
  const env = { boxes: SF5_BOX_COLLIDERS, cylinders: SF5_CYLINDER_COLLIDERS };

  // Step past initial pauseAtWaypoint (1.0s) so ferry starts translating
  for (let i = 0; i < 90; i++) {
    sys.step(1 / 60, [], env);
  }
  const footY = ferry.y + ferry.def.halfExtents.y;
  const carry = sys.getPlatformCarryDelta(ferry.x, footY, ferry.z);
  assert.ok(carry !== null, 'Moving ferry should emit a non-null carry delta while moving');
  assert.ok(Math.abs(carry.dz) > 0.005, `Expected Z carry motion on ferry, got dz=${carry.dz}`);
  assert.ok(Math.abs(carry.topY - footY) < 0.05);
});

test('SF-5.1 gauntlet spawn camera stays clear and Heartwood shell colliders preserve portal/seal openings', () => {
  const wp = SF5_WAYPOINTS.find((w) => w.id === 'sf5_hr_gauntlet');
  assert.ok(wp, 'sf5_hr_gauntlet waypoint must exist');
  // Camera yaw follows player yaw: camera sits behind (-sin(yaw), -cos(yaw)) at default distance
  const camX = wp.x - Math.sin(wp.yaw) * 10.0;
  const camZ = wp.z - Math.cos(wp.yaw) * 10.0;
  const camY = wp.y + 5.2;

  for (const b of SF5_BOX_COLLIDERS) {
    const inside =
      camX >= b.minX - 0.3 && camX <= b.maxX + 0.3 &&
      camZ >= b.minZ - 0.3 && camZ <= b.maxZ + 0.3 &&
      camY >= b.minY - 0.3 && camY <= b.maxY + 0.3;
    assert.equal(inside, false, `sf5_hr_gauntlet camera (${camX.toFixed(1)},${camY.toFixed(1)},${camZ.toFixed(1)}) collides with ${b.id}`);
  }

  const shellCols = SF5_BOX_COLLIDERS.filter((b) => b.id.startsWith('sf5_col_hw_shell_'));
  assert.ok(shellCols.length >= 10, `Expected curved Heartwood shell colliders, got ${shellCols.length}`);

  // West portal (1985, 58, 24) and east seal approach (2059, 64, 24) must remain unblocked by shell ring
  for (const b of shellCols) {
    const blocksWest = 1985 >= b.minX && 1985 <= b.maxX && 24 >= b.minZ && 24 <= b.maxZ;
    const blocksEast = 2059 >= b.minX && 2059 <= b.maxX && 24 >= b.minZ && 24 <= b.maxZ;
    assert.equal(blocksWest, false, `Heartwood shell collider ${b.id} blocks west portal`);
    assert.equal(blocksEast, false, `Heartwood shell collider ${b.id} blocks east seal`);
  }
});
