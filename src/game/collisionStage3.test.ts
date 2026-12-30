import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  createInitialPlayerState,
  resolveEntityDisplacement,
  stepPlayerPhysics,
} from './physics';
import { resolveCircleVsBoxWithContact } from './spatialProbes';
import {
  CS_BOX_COLLIDERS,
  CS_STEP_UP,
  sampleCSWalkableY,
} from './cursedSwamp/csLayout';
import { VILLAGE_BOX_COLLIDERS } from './village/villageLayout';
import {
  createInitialCombatState,
  createInitialCombatWorld,
  stepCombatSystem,
  type CombatEvent,
} from './combatSystem';
import type { BoxCollider } from './types';

describe('Stage 3 — Collision Reliability', () => {
  it('prevents thin-wall tunneling via movement sub-stepping at high speed & max dt', () => {
    const thinWall: BoxCollider = {
      id: 'thin_wall',
      minX: 1.0,
      maxX: 1.18,
      minY: 0,
      maxY: 4,
      minZ: -5,
      maxZ: 5,
      blocksCamera: true,
    };
    const p = createInitialPlayerState();
    p.x = 0.2;
    p.y = 0;
    p.z = 0;
    p.vx = 18.0; // would move 0.90m in 0.05s straight past the 0.18m wall without sub-stepping
    p.grounded = true;

    for (let i = 0; i < 6; i++) {
      stepPlayerPhysics(
        p,
        { right: 1, forward: 0, run: true, jumpHeld: false, jumpJustPressed: false },
        0,
        0.05,
        [thinWall],
        [],
        [],
        { bounds: { minX: -10, maxX: 10, minZ: -10, maxZ: 10 }, extraGroundY: () => 0 }
      );
    }
    assert.ok(p.x < thinWall.minX, `Player tunneled through thin wall: x=${p.x}`);
  });

  it('resolves exact rotated OBB collision for 45° walls and Village vb_market_balcony_e (rotY=pi/2)', () => {
    // 45° rotated 6x2 beam at origin
    const diagBox: BoxCollider = {
      id: 'diag',
      minX: -3,
      maxX: 3,
      minY: 0,
      maxY: 4,
      minZ: -1,
      maxZ: 1,
      rotY: Math.PI / 4,
    };
    // Empty corner of unrotated AABB (at x=2.5, z=-2.2) should NOT collide? Wait: rotated by +pi/4, +x goes toward -z!
    // Check world point along rotated local Z normal at (0, 0) + radius along (0, 1) rotated:
    const hitCenter = resolveCircleVsBoxWithContact(0, 0, 0, 0.4, diagBox);
    assert.equal(hitCenter.collided, true);

    // Check far corner outside the 45° rotated box (local x=2.8, local z=2.8 -> outside!)
    const missOutside = resolveCircleVsBoxWithContact(2.5, 2.5, 0, 0.4, diagBox);
    assert.equal(missOutside.collided, false);

    // Verify Village vb_market_balcony_e carries exact rotY = PI/2 with unswapped width/depth
    const balcony = VILLAGE_BOX_COLLIDERS.find((b) => b.id === 'col_vb_market_balcony_e');
    assert.ok(balcony, 'Missing col_vb_market_balcony_e');
    assert.ok(balcony.rotY && Math.abs(balcony.rotY - Math.PI / 2) < 0.01);
    assert.ok(Math.abs((balcony.maxX - balcony.minX) - 8.6) < 0.05);
    assert.ok(Math.abs((balcony.maxZ - balcony.minZ) - 10.2) < 0.05);
  });

  it('clamps upward jumps against overhanging box undersides (vertical ceiling collision)', () => {
    const lintel: BoxCollider = {
      id: 'lintel',
      minX: -4,
      maxX: 4,
      minY: 2.2,
      maxY: 4.0,
      minZ: -4,
      maxZ: 4,
    };
    const p = createInitialPlayerState();
    p.x = 0;
    p.y = 0;
    p.z = 0;
    p.grounded = true;
    p.vy = 10;
    p.grounded = false;

    for (let i = 0; i < 8; i++) {
      stepPlayerPhysics(
        p,
        { right: 0, forward: 0, run: false, jumpHeld: true, jumpJustPressed: false },
        0,
        0.04,
        [lintel],
        [],
        [],
        { bounds: { minX: -10, maxX: 10, minZ: -10, maxZ: 10 }, extraGroundY: () => 0 }
      );
      assert.ok(p.y + 1.65 <= lintel.minY + 0.02, `Player head clipped into ceiling: headY=${p.y + 1.65}, minY=${lintel.minY}`);
    }
  });

  it('lands players solidly on top of solid box colliders above ground', () => {
    const crate: BoxCollider = {
      id: 'crate',
      minX: -2,
      maxX: 2,
      minY: 0,
      maxY: 1.5,
      minZ: -2,
      maxZ: 2,
    };
    const p = createInitialPlayerState();
    p.x = 0;
    p.y = 2.1;
    p.z = 0;
    p.vy = -2;
    p.grounded = false;

    for (let i = 0; i < 20; i++) {
      stepPlayerPhysics(
        p,
        { right: 0, forward: 0, run: false, jumpHeld: false, jumpJustPressed: false },
        0,
        0.03,
        [crate],
        [],
        [],
        { bounds: { minX: -10, maxX: 10, minZ: -10, maxZ: 10 }, extraGroundY: () => 0 }
      );
    }
    assert.equal(p.grounded, true);
    assert.ok(Math.abs(p.y - crate.maxY) < 0.05, `Expected landing on crate top ${crate.maxY}, got ${p.y}`);
  });

  it('blocks dodge/dash and enemy chasing against solid walls via resolveCollision', () => {
    const wall: BoxCollider = {
      id: 'arena_wall',
      minX: 2.0,
      maxX: 3.0,
      minY: 0,
      maxY: 5,
      minZ: -6,
      maxZ: 6,
    };
    const resolveFn = (
      sx: number,
      sy: number,
      sz: number,
      tx: number,
      tz: number,
      r: number,
      h: number,
      forEnemy: boolean
    ) => resolveEntityDisplacement(sx, sy, sz, tx, tz, r, h, [wall], [], forEnemy);

    // Dodge through wall stops cleanly before wall.minX
    const state = createInitialCombatState('laringa');
    state.activeKind = 'dodge';
    state.activeTimer = 0;
    state.dodgeDirX = 1;
    state.dodgeDirZ = 0;
    state.dodgeSpeed = 18;
    const player = createInitialPlayerState();
    player.x = 1.2;
    player.y = 0;
    player.z = 0;
    const world = createInitialCombatWorld();
    // Place one enemy on the east side of the wall chasing player on west side
    const e0 = world.enemies[0];
    e0.state = 'chase';
    e0.x = 3.8;
    e0.y = 0;
    e0.z = 0;
    e0.vx = 0;
    e0.vz = 0;
    e0.speed = 6;
    const events: CombatEvent[] = [];

    for (let i = 0; i < 6; i++) {
      stepCombatSystem(
        state,
        player,
        world,
        0.04,
        events,
        { minX: -20, maxX: 20, minZ: -20, maxZ: 20 },
        { resolveCollision: resolveFn }
      );
    }
    assert.ok(player.x < wall.minX, `Player dodged through wall: x=${player.x}`);
    assert.ok(e0.x > wall.maxX, `Enemy walked through wall: x=${e0.x}`);
  });

  it('repairs Cursed Swamp missing colliders, gate piers, bridge parapets, entry bridge, and abutments', () => {
    const ids = new Set(CS_BOX_COLLIDERS.map((b) => b.id));
    // Previously skipped solid tenement & missing structures
    assert.ok(ids.has('cs_col_cs_st_house_2'), 'cs_st_house_2 must have a collider');
    assert.ok(ids.has('cs_col_entry_gate_pier_n') && ids.has('cs_col_entry_gate_pier_s'));
    assert.ok(ids.has('cs_col_citadel_gate_pier_n') && ids.has('cs_col_citadel_gate_pier_s'));
    assert.ok(ids.has('cs_col_exit_gate_seal'));
    assert.ok(ids.has('cs_col_waterwheel_hub'));
    assert.ok(ids.has('cs_col_armillary_base'));
    assert.ok(ids.has('cs_col_cs_st_stall_1') && ids.has('cs_col_cs_st_stall_2'));
    assert.ok(ids.has('cs_col_cs_st_puzzle_dais_1') && ids.has('cs_col_cs_st_puzzle_dais_2'));

    // Arched bridge parapets
    for (const bid of ['cs_ss_canal_bridge', 'cs_rc_bridge_west', 'cs_fd_aqueduct', 'cs_be_viaduct']) {
      assert.ok(ids.has(`cs_parapet_n_${bid}`), `Missing north parapet on ${bid}`);
      assert.ok(ids.has(`cs_parapet_s_${bid}`), `Missing south parapet on ${bid}`);
    }

    // Center passage through entry gate remains open
    const gatePass = resolveCircleVsBoxWithContact(2226, 33, 38.5, 0.42, CS_BOX_COLLIDERS.find((b) => b.id === 'cs_col_entry_gate_pier_n')!);
    assert.equal(gatePass.collided, false);

    // Arched bridge end-abutment ramp walkable check (just west of cs_ss_canal_bridge minX=2324)
    const abutY = sampleCSWalkableY(2322, 36.2, 27);
    assert.ok(abutY >= 35.8 && abutY <= 37.2, `Expected walkable abutment ramp near cs_ss_canal_bridge, got ${abutY}`);

    // cs_da_entry_bridge transitions smoothly from cs_da_lookout (42 -> 41.5)
    const entryStart = sampleCSWalkableY(2196.5, 42.0, 33);
    assert.ok(Math.abs(entryStart - 41.5) < 0.25, `Expected smooth entry bridge start ~41.5, got ${entryStart}`);

    // Tightened CS_STEP_UP does not snap onto a surface CS_STEP_UP + 0.4m above player
    const tooHigh = sampleCSWalkableY(2175, 42 - (CS_STEP_UP + 0.4), 44);
    assert.ok(tooHigh < 41.5, `Expected CS_STEP_UP not to snap > CS_STEP_UP, got ${tooHigh}`);

    // cs_st_house_2 uses full 1.0x width (16m) instead of 0.96x
    const h2 = CS_BOX_COLLIDERS.find((b) => b.id === 'cs_col_cs_st_house_2')!;
    assert.ok(Math.abs((h2.maxX - h2.minX) - 16) < 0.01);
  });
});
