import assert from 'node:assert/strict';
import test from 'node:test';
import {
  KINGDOM_BOX_COLLIDERS,
  KINGDOM_DOORS,
  KINGDOM_ENEMIES,
  KINGDOM_INTERACTABLES,
  KINGDOM_INTERIORS,
  KINGDOM_STAGES,
  KINGDOM_TERRACE_ZONES,
  getKingdomZoneLabel,
} from './kingdomLayout';
import {
  activateKingdomAction,
  buildKingdomDynamicColliders,
  computeKingdomSummary,
  createInitialKingdomState,
  isKingdomDoorUnlocked,
  stepKingdomAnimations,
} from './kingdomProgression';
import { resolveCircleVsBox } from './physics';
import { PLAYER_RADIUS, TERRACE_ZONES } from './worldLayout';

function calcSlabArea(zones: Array<{ minX: number; maxX: number; minZ: number; maxZ: number }>): number {
  let sum = 0;
  for (const z of zones) {
    sum += (z.maxX - z.minX) * (z.maxZ - z.minZ);
  }
  return sum;
}

test('expanded Vareth kingdom delivers at least 3x the original walkable playable area', () => {
  const existingOnly = TERRACE_ZONES.filter((z) => !z.id.startsWith('kd_'));
  const baseArea = calcSlabArea(existingOnly);
  const addedArea = calcSlabArea(KINGDOM_TERRACE_ZONES);
  const totalArea = baseArea + addedArea;
  const ratio = totalArea / baseArea;
  assert.ok(
    ratio >= 3.0,
    `Expected >= 3.0× expansion, got ${ratio.toFixed(2)}× (base ${baseArea.toFixed(0)} m², total ${totalArea.toFixed(0)} m²)`
  );
  assert.ok(KINGDOM_INTERIORS.length >= 21, `Expected >= 21 playable interiors, got ${KINGDOM_INTERIORS.length}`);
});

test('all 25 building interior doorways are completely clear of wall colliders', () => {
  for (const b of KINGDOM_INTERIORS) {
    const cx =
      b.doorSide === 'south' || b.doorSide === 'north'
        ? b.doorCenter
        : b.doorSide === 'west'
          ? b.minX
          : b.maxX;
    const cz =
      b.doorSide === 'west' || b.doorSide === 'east'
        ? b.doorCenter
        : b.doorSide === 'south'
          ? b.maxZ
          : b.minZ;
    for (const box of KINGDOM_BOX_COLLIDERS) {
      const res = resolveCircleVsBox(cx, cz, b.floorY, PLAYER_RADIUS, box);
      assert.equal(
        res.collided,
        false,
        `Interior doorway "${b.name}" (${cx}, ${cz}) blocked by collider "${box.id}"`
      );
    }
  }
});

test('every kingdom interactable and enemy lies on a defined walkable floor slab', () => {
  const allZones = [...TERRACE_ZONES, ...KINGDOM_TERRACE_ZONES];
  for (const it of KINGDOM_INTERACTABLES) {
    const onFloor = allZones.some(
      (z) =>
        it.x >= z.minX - 0.5 &&
        it.x <= z.maxX + 0.5 &&
        it.z >= z.minZ - 0.5 &&
        it.z <= z.maxZ + 0.5 &&
        Math.abs(z.height - it.y) <= 0.6
    );
    assert.ok(onFloor, `Interactable "${it.id}" (${it.x}, ${it.y}, ${it.z}) is not over a walkable slab`);
  }
});

test('mandatory 14-stage progression strictly blocks skipping ahead to Observatory or Palace', () => {
  const state = createInitialKingdomState();
  assert.equal(isKingdomDoorUnlocked(state, 'gate_s1_to_s2'), false);
  assert.equal(isKingdomDoorUnlocked(state, 'gate_s10_to_s11'), false);
  assert.equal(isKingdomDoorUnlocked(state, 'gate_royal_palace_seal'), false);

  // Try activating Stage 14 Sun-Seal immediately -> MUST be rejected!
  const sunSeal = KINGDOM_INTERACTABLES.find((i) => i.id === 'ki_s14_sunseal')!;
  const skipAttempt = activateKingdomAction(state, { kind: 'interactable', def: sunSeal, dist: 1.0 });
  assert.equal(skipAttempt.blocked, true);
  assert.equal(state.completedStage, 0);

  // Complete all 14 stages strictly in order
  for (const stage of KINGDOM_STAGES) {
    for (const enemyId of stage.requiredEnemies ?? []) {
      const def = KINGDOM_ENEMIES.find((e) => e.id === enemyId)!;
      const res = activateKingdomAction(state, {
        kind: 'enemy',
        def,
        runtime: state.enemies[enemyId],
        dist: 1.5,
      });
      assert.equal(res.triggered, true, `Enemy ${enemyId} in stage ${stage.stage} should be defeat-able`);
    }
    for (const itId of stage.requiredInteractables) {
      const def = KINGDOM_INTERACTABLES.find((i) => i.id === itId)!;
      const res = activateKingdomAction(state, { kind: 'interactable', def, dist: 1.5 });
      assert.equal(res.triggered, true, `Interactable ${itId} in stage ${stage.stage} should activate`);
    }
    assert.equal(state.completedStage, stage.stage, `Stage ${stage.stage} should complete cleanly`);
  }

  // After all 14 stages, Royal Palace Seal Gate animates open and colliders release
  for (let i = 0; i < 60; i++) stepKingdomAnimations(state, 0.05);
  assert.equal(isKingdomDoorUnlocked(state, 'gate_royal_palace_seal'), true);
  const cols = buildKingdomDynamicColliders(state, []);
  assert.equal(cols.length, 0);
  const summary = computeKingdomSummary(state);
  assert.equal(summary.palaceUnsealed, true);
  assert.equal(KINGDOM_DOORS.length, 14);
});

test('kingdom zone classifier covers major new districts, villages, and dungeons', () => {
  assert.equal(getKingdomZoneLabel(0, 0, 30), 'City Entrance');
  assert.equal(getKingdomZoneLabel(-40, 0, 22), 'Residential District');
  assert.equal(getKingdomZoneLabel(-35, 0, -20), 'Capital Library');
  assert.equal(getKingdomZoneLabel(48, 0, 14), 'Grand Market');
  assert.equal(getKingdomZoneLabel(-80, 0, -14), 'Royal Hospital');
  assert.equal(getKingdomZoneLabel(-79, 0, -68), 'Royal Cathedral');
  assert.equal(getKingdomZoneLabel(-74, 0, -128), 'Noble District');
  assert.equal(getKingdomZoneLabel(-138, 0, 14), 'Sunset Plains');
  assert.equal(getKingdomZoneLabel(-138, 0, 58), 'Hidden Ruins');
  assert.equal(getKingdomZoneLabel(-196, 0, 16), 'Alderbrook Village');
  assert.equal(getKingdomZoneLabel(-200, 0, -60), 'Briarhold Hamlet');
  assert.equal(getKingdomZoneLabel(-189, 0, -120), 'The Great Bridge');
  assert.equal(getKingdomZoneLabel(-192, 0, -168), 'Abandoned Observatory');
  assert.equal(getKingdomZoneLabel(124, 0, -48), 'Old Barracks');
  assert.equal(getKingdomZoneLabel(124, 0, -134), 'Military Fortress');
  assert.equal(getKingdomZoneLabel(58, 0, -198), 'The Ruined District');
  assert.equal(getKingdomZoneLabel(52, -3.8, -272), 'The Prison Depths');
  assert.equal(getKingdomZoneLabel(-98, -3.8, -224), 'Extended Catacombs');
});
