import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildBoxSpatialIndex,
  buildCylinderSpatialIndex,
} from './spatialProbes';
import {
  createInitialCombatState,
  createInitialCombatWorld,
  stepCombatSystem,
  type CombatEvent,
} from './combatSystem';
import { createInitialPlayerState } from './physics';
import type { BoxCollider, CylinderCollider } from './types';

describe('Stage 2 — CPU, SpatialGrid2D & Multi-Player Enemy Sleep', () => {
  it('indexes and queries BoxColliders accurately including negative coords and multi-cell boxes', () => {
    const boxes: BoxCollider[] = [
      { id: 'neg', minX: -40, maxX: -20, minY: 0, maxY: 6, minZ: -30, maxZ: -10, blocksCamera: true },
      { id: 'big', minX: -5, maxX: 55, minY: 0, maxY: 10, minZ: -5, maxZ: 5, blocksCamera: true },
      { id: 'far', minX: 2200, maxX: 2240, minY: 20, maxY: 40, minZ: -10, maxZ: 10, blocksCamera: true },
    ];
    const grid = buildBoxSpatialIndex(boxes, 20);
    const out: BoxCollider[] = [];

    grid.queryRadiusInto(10, 0, 8, out);
    assert.deepEqual(out.map((b) => b.id), ['big']);

    grid.queryRadiusInto(-25, -15, 6, out);
    assert.ok(out.some((b) => b.id === 'neg'));
    assert.ok(!out.some((b) => b.id === 'far'));

    // Reusing out clears previous entries and finds only nearby CS box
    grid.queryRadiusInto(2210, 0, 12, out);
    assert.deepEqual(out.map((b) => b.id), ['far']);
  });

  it('indexes and queries CylinderColliders accurately with zero duplicates', () => {
    const cyls: CylinderCollider[] = [
      { id: 'c1', x: 0, z: 0, radius: 22, minY: 0, maxY: 10, blocksCamera: true },
      { id: 'c2', x: 100, z: 100, radius: 2, minY: 0, maxY: 10, blocksCamera: true },
    ];
    const grid = buildCylinderSpatialIndex(cyls, 14);
    const out: CylinderCollider[] = [];
    grid.queryRadiusInto(0, 0, 20, out);
    assert.deepEqual(out.map((c) => c.id), ['c1']);
  });

  it('sleeps enemies far from ALL active players in 3D, and wakes when ANY of 3 players is nearby', () => {
    const state = createInitialCombatState('laringa');
    const player = createInitialPlayerState();
    player.x = 0;
    player.y = 0;
    player.z = 0;

    const world = createInitialCombatWorld();
    assert.ok(world.enemies.length > 0);
    const e0 = world.enemies[0];
    e0.state = 'idle';
    e0.x = 200;
    e0.y = 0;
    e0.z = 0;
    e0.attackTimer = 5;

    const events: CombatEvent[] = [];
    // All 3 players far away -> e0 sleeps (attackTimer does NOT decrement)
    stepCombatSystem(state, player, world, 0.05, events, { minX: -500, maxX: 500, minZ: -500, maxZ: 500 }, {
      activePlayers: [
        { x: 0, y: 0, z: 0 },
        { x: -100, y: 0, z: 0 },
        { x: 400, y: 0, z: 0 },
      ],
    });
    assert.equal(e0.attackTimer, 5);

    // Vertically distant (dy = 90m) -> e0 still sleeps in 3D
    stepCombatSystem(state, player, world, 0.05, events, { minX: -500, maxX: 500, minZ: -500, maxZ: 500 }, {
      activePlayers: [{ x: 200, y: 90, z: 0 }],
    });
    assert.equal(e0.attackTimer, 5);

    // 3rd co-op player moves within 68m -> e0 wakes (attackTimer decrements!)
    stepCombatSystem(state, player, world, 0.05, events, { minX: -500, maxX: 500, minZ: -500, maxZ: 500 }, {
      activePlayers: [
        { x: 0, y: 0, z: 0 },
        { x: -100, y: 0, z: 0 },
        { x: 220, y: 0, z: 0 },
      ],
    });
    assert.ok(e0.attackTimer < 5, `Expected enemy to wake when 3rd player is nearby, got timer=${e0.attackTimer}`);
  });
});
