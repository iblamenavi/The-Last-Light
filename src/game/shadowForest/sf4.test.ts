import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { validateHazardDefinition, type HazardPlayerProxy } from '../environmentalHazards';
import {
  computeFallDamage,
  createInitialLifeState,
  DEFAULT_FALL_RULES,
  SHADOW_FOREST_FALL_RULES,
  stepPlayerLifeCycle,
} from '../lifeCycle';
import { createInitialParkourState } from '../parkourTypes';
import type { PlayerState } from '../types';
import { VILLAGE_WAYPOINTS } from '../village/villageLayout';
import {
  getShadowForestZoneName,
  isInShadowForest,
  sampleAllAurelionWalkableY,
  sampleShadowForestHeight,
  sampleShadowForestWalkableY,
  SHADOW_FOREST_BANNERS,
  SHADOW_FOREST_BOX_COLLIDERS,
  SHADOW_FOREST_CYLINDER_COLLIDERS,
  SHADOW_FOREST_GATES,
  SHADOW_FOREST_LOCATIONS,
  SHADOW_FOREST_PLATFORMS,
  SHADOW_FOREST_STRUCTURES,
  SHADOW_FOREST_WAYPOINTS,
} from './shadowForestLayout';
import {
  ALL_AURELION_CHECKPOINTS,
  ALL_AURELION_PARKOUR_ANCHORS,
  SHADOW_FOREST_CHECKPOINTS,
  SHADOW_FOREST_PARKOUR_ANCHORS,
  SHADOW_FOREST_ROUTES,
} from './shadowForestParkourMap';
import { createShadowForestHazardDefinitions, createShadowForestHazardSystem } from './shadowForestHazards';
import { SHADOW_FOREST_SF4_LOCATIONS } from './shadowForestTypes';

function makeProxy(
  id: string,
  heroId: 'laringa' | 'mota' | 'chawn',
  x: number,
  y: number,
  z: number
): HazardPlayerProxy {
  return {
    playerId: id,
    heroId,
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
    capsuleRadius: 0.45,
    capsuleHeight: 1.85,
    parkour: createInitialParkourState(),
  };
}

function makePlayerState(x: number, y: number, z: number): PlayerState {
  return {
    x,
    y,
    z,
    vx: 0,
    vy: 0,
    vz: 0,
    yaw: 0,
    pitch: 0,
    groundY: y,
    grounded: true,
    coyoteTimer: 0,
    jumpBuffer: 0,
    crouching: false,
    sprinting: false,
    isSwimming: false,
    submerged: false,
    action: 'idle',
    animTime: 0,
    speed: 0,
    stepPhase: 0,
    weaponDrawn: true,
    weaponType: 'spear',
  } as unknown as PlayerState;
}

describe('SF-4: Shadow Forest Locations 1–5', () => {
  it('defines all 5 exact required SF-4 sublocations in linear west-to-east order', () => {
    assert.deepEqual(
      SHADOW_FOREST_LOCATIONS.map((l) => l.name),
      [...SHADOW_FOREST_SF4_LOCATIONS]
    );
    for (let i = 1; i < SHADOW_FOREST_LOCATIONS.length; i++) {
      assert.equal(SHADOW_FOREST_LOCATIONS[i].order, i + 1);
      assert.ok(
        SHADOW_FOREST_LOCATIONS[i].minX >= SHADOW_FOREST_LOCATIONS[i - 1].maxX,
        `Location ${SHADOW_FOREST_LOCATIONS[i].name} must sit east of previous location`
      );
    }
    const totalSpanX =
      SHADOW_FOREST_LOCATIONS[SHADOW_FOREST_LOCATIONS.length - 1].maxX -
      SHADOW_FOREST_LOCATIONS[0].minX;
    assert.ok(totalSpanX >= 850 && totalSpanX <= 920, `Expected ~860m SF-4 span, got ${totalSpanX}`);
  });

  it('provides deep verticality (~64m+ elevation spread) including a lethal -4m chasm under Fallen Tree Bridge', () => {
    const ravineFloorY = sampleShadowForestHeight(950, 26);
    assert.ok(ravineFloorY < -2.0, `Expected deep chasm floor below -2m, got ${ravineFloorY}`);
    const bellCrown = SHADOW_FOREST_PLATFORMS.find((p) => p.id === 'sf_hr_bell_crown');
    assert.ok(bellCrown, 'Bell-Tower Upper Crown platform must exist');
    assert.ok(bellCrown.height >= 60.0);
    assert.ok(bellCrown.height - ravineFloorY >= 62.0, 'Total vertical span must exceed 62m');
  });

  it('stitches seamlessly east of Village – Eastern Exit (x=300..316, y=25.0, z=30)', () => {
    const eastExit = VILLAGE_WAYPOINTS.find((wp) => wp.id === 'village_exit');
    assert.ok(eastExit, 'Village Eastern Exit waypoint (village_exit) must remain intact');
    const yAtExit = sampleAllAurelionWalkableY(316, 25.4, 30);
    const yOnBridge = sampleAllAurelionWalkableY(336, 25.4, 30);
    const yAtTreeline = sampleAllAurelionWalkableY(358, 25.4, 30);
    assert.ok(Math.abs(yAtExit - 25.0) < 0.25, `Expected ~25.0 at Village exit, got ${yAtExit}`);
    assert.ok(Math.abs(yOnBridge - 25.0) < 0.25, `Expected ~25.0 on Frontier Causeway, got ${yOnBridge}`);
    assert.ok(Math.abs(yAtTreeline - 25.0) < 0.25, `Expected ~25.0 at Western Treeline, got ${yAtTreeline}`);
  });

  it('places every Shadow Forest waypoint on walkable ground clear of blocking colliders', () => {
    assert.ok(SHADOW_FOREST_WAYPOINTS.length >= 9);
    for (const wp of SHADOW_FOREST_WAYPOINTS) {
      const groundY = sampleShadowForestWalkableY(wp.x, wp.y + 0.5, wp.z);
      assert.ok(
        Math.abs(groundY - wp.y) <= 0.35,
        `Waypoint ${wp.id} (${wp.x},${wp.y},${wp.z}) ground mismatch: ${groundY}`
      );
      assert.equal(getShadowForestZoneName(wp.x, wp.y, wp.z), wp.zone);
      for (const b of SHADOW_FOREST_BOX_COLLIDERS) {
        const inside =
          wp.x > b.minX + 0.1 &&
          wp.x < b.maxX - 0.1 &&
          wp.z > b.minZ + 0.1 &&
          wp.z < b.maxZ - 0.1 &&
          wp.y + 0.9 > b.minY &&
          wp.y + 0.9 < b.maxY;
        assert.equal(inside, false, `Waypoint ${wp.id} overlaps box collider ${b.id}`);
      }
      for (const c of SHADOW_FOREST_CYLINDER_COLLIDERS) {
        const d = Math.hypot(wp.x - c.x, wp.z - c.z);
        const inside = d < c.radius + 0.3 && wp.y + 0.9 > c.minY && wp.y + 0.9 < c.maxY;
        assert.equal(inside, false, `Waypoint ${wp.id} overlaps cylinder collider ${c.id}`);
      }
    }
  });

  it('enforces linear progression gates and permanently seals the SF-5 exit boundary', () => {
    const sf5Seal = SHADOW_FOREST_GATES.find((g) => g.id === 'gate_sf_hr_sf5_seal');
    assert.ok(sf5Seal && sf5Seal.isPermanentSeal, 'SF-5 frontier gate must be permanently sealed');
    assert.ok(sf5Seal.minZ <= 21 && sf5Seal.maxZ >= 27, 'SF-5 seal must span full exit rampart width');
    const bypassGate = SHADOW_FOREST_GATES.find((g) => g.id === 'gate_sf_wt_wall_bypass');
    assert.ok(bypassGate, 'Western Treeline bypass barrier must exist');
    const futureChamber = SHADOW_FOREST_PLATFORMS.find((p) => p.id === 'sf_hr_future_chamber');
    assert.ok(futureChamber, 'Reserved hollow Sanctum Chamber (Future Space) must exist');
    const futureShell = SHADOW_FOREST_STRUCTURES.find((s) => s.id === 'st_hr_future_shell');
    assert.ok(futureShell, 'Sanctum Chamber shell structure must exist');
  });

  it('registers valid SF-1 parkour anchors and excludes decorative banners from climbing', () => {
    assert.ok(SHADOW_FOREST_PARKOUR_ANCHORS.length >= 25);
    const ids = new Set<string>();
    const requiredKinds = new Set([
      'vaultable',
      'ledge',
      'wall_run',
      'handhold',
      'crack',
      'chimney',
      'beam',
      'pole',
      'rope',
      'banner',
      'cliff_climb',
      'window',
      'tool_surface',
      'chain',
      'pillar',
    ]);
    const foundKinds = new Set<string>();
    for (const a of SHADOW_FOREST_PARKOUR_ANCHORS) {
      assert.equal(ids.has(a.id), false, `Duplicate anchor id ${a.id}`);
      ids.add(a.id);
      foundKinds.add(a.kind);
      for (const n of [a.x1, a.y1, a.z1, a.x2, a.y2, a.z2, a.normalX, a.normalY, a.normalZ]) {
        assert.ok(Number.isFinite(n), `Anchor ${a.id} has non-finite coordinate`);
      }
    }
    for (const k of requiredKinds) {
      assert.ok(foundKinds.has(k), `Missing SF-1 anchor kind '${k}' in Shadow Forest`);
    }

    const decorativeBanners = SHADOW_FOREST_BANNERS.filter((b) => !b.traversalEnabled);
    const traversalBanners = SHADOW_FOREST_BANNERS.filter((b) => b.traversalEnabled);
    assert.ok(decorativeBanners.length >= 6);
    assert.equal(traversalBanners.length, 3);
    for (const b of decorativeBanners) {
      assert.equal(b.anchorId, undefined, `Decorative banner ${b.id} must not link to a parkour anchor`);
    }
    for (const b of traversalBanners) {
      assert.ok(b.anchorId && ids.has(b.anchorId), `Traversal banner ${b.id} must pair with valid anchor`);
    }

    assert.ok(ALL_AURELION_CHECKPOINTS.length >= SHADOW_FOREST_CHECKPOINTS.length + 10);
    assert.ok(ALL_AURELION_PARKOUR_ANCHORS.length > SHADOW_FOREST_PARKOUR_ANCHORS.length);
    assert.equal(SHADOW_FOREST_ROUTES.length, 5);
  });

  it('validates all 13 SF-2 traps, SINGLE_PLAYER capacity invariants, and deterministic 3-player timing', () => {
    const defs = createShadowForestHazardDefinitions();
    assert.equal(defs.length, 13);
    for (const d of defs) {
      const res = validateHazardDefinition(d);
      assert.equal(res.valid, true, `Hazard ${d.id} invalid: ${res.errors.join('; ')}`);
    }

    const rollingLog = defs.find((d) => d.id === 'hz_ww_rolling_log');
    assert.ok(rollingLog && rollingLog.traversalCapacity === 'MULTI_PLAYER');
    for (const d of defs) {
      if (d.id === 'hz_ww_rolling_log') continue;
      assert.equal(
        d.traversalCapacity,
        'SINGLE_PLAYER',
        `Precision hazard ${d.id} must enforce SINGLE_PLAYER capacity`
      );
    }

    const soloSys = createShadowForestHazardSystem();
    const trioSys = createShadowForestHazardSystem();
    const env = { boxes: [], cylinders: [] };
    const soloPlayers = [makeProxy('p1', 'laringa', 1140, 45, 24)];
    const trioPlayers = [
      makeProxy('p1', 'laringa', 1140, 45, 24),
      makeProxy('p2', 'mota', 1120, 45, 28.4),
      makeProxy('p3', 'chawn', 1138, 45, 19.6),
    ];

    for (let tick = 0; tick < 120; tick++) {
      soloSys.step(1 / 60, soloPlayers, env);
      trioSys.step(1 / 60, trioPlayers, env);
    }
    const soloGate = soloSys.instances.find((i) => i.def.id === 'hz_hr_timed_gate')!;
    const trioGate = trioSys.instances.find((i) => i.def.id === 'hz_hr_timed_gate')!;
    assert.ok(soloGate.phaseTimer > 0, 'Timed gate should be actively cycling');
    assert.equal(soloGate.phaseTimer, trioGate.phaseTimer, 'Gate timing must never stretch for 3 players');
    assert.equal(soloGate.openFraction, trioGate.openFraction);

    const resetEvents = trioSys.resetForCheckpoint();
    assert.ok(Array.isArray(resetEvents));
  });

  it('scopes SHADOW_FOREST_FALL_RULES strictly inside Shadow Forest without altering Coast/Village', () => {
    assert.equal(isInShadowForest(0, 0), false);
    assert.equal(isInShadowForest(220, 20), false);
    assert.equal(isInShadowForest(358, 30), true);
    assert.equal(isInShadowForest(956, 26), true);
    assert.equal(isInShadowForest(1200, 24), true);

    assert.ok(SHADOW_FOREST_FALL_RULES.fatalFallHeight < DEFAULT_FALL_RULES.fatalFallHeight);

    const forestDmg = computeFallDamage(14.0, SHADOW_FOREST_FALL_RULES);
    const coastDmg = computeFallDamage(14.0, DEFAULT_FALL_RULES);
    assert.equal(forestDmg.fatal, true);
    assert.equal(coastDmg.fatal, false);

    // Verify stepPlayerLifeCycle applies scoped fallRules
    const pForest = makePlayerState(950, 40, 26);
    const lifeForest = createInitialLifeState({ id: 'cp_ft', x: 886, y: 34, z: 26, yaw: 0 });
    lifeForest.isAirborne = true;
    lifeForest.fallApexY = 54;
    const evForest = stepPlayerLifeCycle(lifeForest, pForest, 0.05, {
      seaLevel: -10,
      checkpoints: SHADOW_FOREST_CHECKPOINTS,
      justLanded: true,
      fellBelowFailsafe: false,
      fallRules: SHADOW_FOREST_FALL_RULES,
    });
    assert.equal(evForest.died, true);

    const pCoast = makePlayerState(0, 10, 0);
    const lifeCoast = createInitialLifeState({ id: 'cp_c', x: 0, y: 10, z: 0, yaw: 0 });
    lifeCoast.isAirborne = true;
    lifeCoast.fallApexY = 24;
    const evCoast = stepPlayerLifeCycle(lifeCoast, pCoast, 0.05, {
      seaLevel: -10,
      checkpoints: [],
      justLanded: true,
      fellBelowFailsafe: false,
      fallRules: DEFAULT_FALL_RULES,
    });
    assert.equal(evCoast.died, false);
  });

  it('provides safe 3-human-player resting ledges and waiting alcoves across all 5 locations', () => {
    for (const r of SHADOW_FOREST_ROUTES) {
      assert.ok(r.restSpots.length >= 2, `Route ${r.id} needs >=2 resting/waiting spots for 3-hero co-op`);
    }
    const waitBayA = SHADOW_FOREST_PLATFORMS.find((p) => p.id === 'sf_hr_wait_bay_1');
    const waitBayB = SHADOW_FOREST_PLATFORMS.find((p) => p.id === 'sf_hr_wait_bay_2');
    assert.ok(waitBayA && waitBayA.isRestLedge);
    assert.ok(waitBayB && waitBayB.isRestLedge);
    const alcoveN = SHADOW_FOREST_PLATFORMS.find((p) => p.id === 'sf_ww_alcove_n');
    const alcoveS = SHADOW_FOREST_PLATFORMS.find((p) => p.id === 'sf_ww_alcove_s');
    assert.ok(alcoveN && alcoveN.isRestLedge);
    assert.ok(alcoveS && alcoveS.isRestLedge);
  });

  it('verifies mandatory gaps and vertical climbs are reachable using real physics constants', async () => {
    const { GRAVITY, JUMP_VELOCITY, RUN_SPEED } = await import('../physics');
    const byId = Object.fromEntries(SHADOW_FOREST_PLATFORMS.map((p) => [p.id, p]));
    const maxReach = (dy: number): number => {
      const disc = JUMP_VELOCITY * JUMP_VELOCITY - 2 * GRAVITY * dy;
      if (disc < 0) return -1;
      return RUN_SPEED * ((JUMP_VELOCITY + Math.sqrt(disc)) / GRAVITY);
    };

    // Seamless ground/ramp spine transitions (zero unexpected sheer vertical walls!)
    const continuousPairs: Array<[string, string]> = [
      ['sf_bridge_frontier_entry', 'sf_wt_trail_1'],
      ['sf_wt_trail_1', 'sf_wt_trail_2'],
      ['sf_wt_trail_2', 'sf_wt_wall_ledge_top'],
      ['sf_wt_wall_ledge_top', 'sf_wt_trail_3'],
      ['sf_wt_trail_3', 'sf_wt_trail_4'],
      ['sf_wt_trail_4', 'sf_wt_trail_5'],
      ['sf_wt_trail_5', 'sf_lt_entry_viaduct'],
      ['sf_lt_wallrun_landing', 'sf_lt_chimney_floor'],
      ['sf_lt_chimney_upper_step', 'sf_lt_upper_viaduct_1'],
      ['sf_lt_handhold_stair', 'sf_lt_high_terrace'],
      ['sf_lt_high_terrace', 'sf_lt_balance_beam'],
      ['sf_lt_balance_beam', 'sf_lt_beam_landing'],
      ['sf_lt_exit_tunnel', 'sf_ww_entry'],
      ['sf_ww_pre_clearing', 'sf_ww_clearing'],
      ['sf_ww_clearing', 'sf_ww_exit_curve'],
      ['sf_ww_to_bridge', 'sf_ft_west_terrace'],
      ['sf_ft_west_terrace', 'sf_ft_trunk_west'],
      ['sf_ft_trunk_west', 'sf_ft_trunk_spine'],
      ['sf_ft_trunk_spine', 'sf_ft_branch_knot'],
      ['sf_ft_branch_knot', 'sf_ft_trunk_east'],
      ['sf_ft_trunk_east', 'sf_ft_east_terrace'],
      ['sf_ft_east_terrace', 'sf_hr_causeway'],
      ['sf_hr_courtyard', 'sf_hr_gauntlet_hall'],
      ['sf_hr_gauntlet_hall', 'sf_hr_bell_base'],
      ['sf_hr_bell_base', 'sf_hr_exit_walk'],
    ];

    for (const [aId, bId] of continuousPairs) {
      const a = byId[aId];
      const b = byId[bId];
      assert.ok(a && b, `Missing platform pair ${aId} -> ${bId}`);
      const gapX = Math.max(0, b.minX - a.maxX, a.minX - b.maxX);
      const gapZ = Math.max(0, b.minZ - a.maxZ, a.minZ - b.maxZ);
      const dy = (b.startHeight ?? b.height) - (a.endHeight ?? a.height);
      const dist = Math.hypot(gapX, gapZ);
      assert.ok(
        dist <= maxReach(dy) - 0.5,
        `Transition ${aId} -> ${bId} unreachable: dist=${dist.toFixed(2)}, dy=${dy.toFixed(2)}, reach=${maxReach(dy).toFixed(2)}`
      );
    }

    // Laringa's Trail collapsing plank bridge (546 -> 547.8..550.2 -> 552 -> 558 -> 559)
    const defs = createShadowForestHazardDefinitions();
    const collapse = defs.find((d) => d.id === 'hz_lt_collapse_1')!;
    assert.ok(collapse.type === 'platform');
    const cMinX = collapse.position.x - collapse.halfExtents.x;
    const cMaxX = collapse.position.x + collapse.halfExtents.x;
    assert.ok(cMinX - byId['sf_lt_entry_viaduct'].maxX <= maxReach(0.2) - 2.0);
    assert.ok(byId['sf_lt_mid_step_1'].minX - cMaxX <= maxReach(0.0) - 2.0);
    assert.ok(
      byId['sf_lt_wallrun_landing'].minX - byId['sf_lt_mid_step_1'].maxX <= maxReach(0.8) - 2.0
    );

    // Laringa's Trail moving stone slab spans the 12m gap (635 -> 647) cleanly at both ends
    const slab = defs.find((d) => d.id === 'hz_lt_moving_slab')!;
    assert.ok(slab.type === 'platform' && slab.waypoints.length >= 2);
    const wStart = slab.waypoints[0];
    const wEnd = slab.waypoints[slab.waypoints.length - 1];
    assert.ok(wStart.x - slab.halfExtents.x <= byId['sf_lt_beam_landing'].maxX + 0.1);
    assert.ok(wEnd.x + slab.halfExtents.x >= byId['sf_lt_far_landing'].minX - 0.1);
  });
});
