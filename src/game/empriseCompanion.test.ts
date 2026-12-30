import assert from 'node:assert/strict';
import test from 'node:test';
import { createInitialPlayerState } from './physics';
import {
  createInitialEmpriseState,
  getCompanionPrompt,
  requestShoulderToggle,
  stepEmpriseCompanion,
  triggerPetOrCall,
  type CompanionContext,
} from './empriseCompanion';
import type { BoxCollider } from './types';

const groundTerrace = {
  id: 'test_floor',
  minX: -20,
  maxX: 20,
  minZ: -20,
  maxZ: 20,
  height: 0,
};

const emptyCtx: CompanionContext = {
  boxes: [],
  cylinders: [],
  terraces: [groundTerrace],
};

test('Emprise follows Kael when he moves forward and avoids walking through him', () => {
  const player = createInitialPlayerState();
  const emprise = createInitialEmpriseState(player.x, player.y, player.z);
  const startZ = emprise.z;

  // Move Kael 6 meters north (-Z)
  player.z -= 6.0;
  player.moveSpeed = 5.0;
  for (let i = 0; i < 60; i++) {
    stepEmpriseCompanion(emprise, player, emptyCtx, 1 / 30);
  }

  const movedDist = Math.abs(emprise.z - startZ);
  assert.ok(movedDist > 2.5, `Expected Emprise to follow Kael north (moved ${movedDist.toFixed(2)}m)`);
  const sep = Math.hypot(emprise.x - player.x, emprise.z - player.z);
  assert.ok(sep >= 0.5, `Expected separation from Kael (${sep.toFixed(2)}m)`);
});

test('Emprise steers around blocking walls without clipping inside box colliders', () => {
  const player = createInitialPlayerState();
  const emprise = createInitialEmpriseState(player.x, player.y, player.z);
  emprise.x = 0;
  emprise.z = 0;

  const wall: BoxCollider = {
    id: 'test_wall',
    minX: -1.1,
    maxX: 1.1,
    minZ: -2.2,
    maxZ: -1.4,
    minY: 0,
    maxY: 3,
  };
  const ctx: CompanionContext = { boxes: [wall], cylinders: [], terraces: [groundTerrace] };

  player.x = 0;
  player.z = -4.2;
  player.moveSpeed = 4.0;
  emprise.mode = 'follow';

  for (let i = 0; i < 120; i++) {
    stepEmpriseCompanion(emprise, player, ctx, 1 / 30);
    const insideX = emprise.x > wall.minX && emprise.x < wall.maxX;
    const insideZ = emprise.z > wall.minZ && emprise.z < wall.maxZ;
    assert.ok(!(insideX && insideZ), `Emprise clipped inside wall at (${emprise.x.toFixed(2)}, ${emprise.z.toFixed(2)})`);
  }
});

test('Emprise transitions smoothly through shoulder mount approach, prep, jump, sit, and dismount', () => {
  const player = createInitialPlayerState();
  const emprise = createInitialEmpriseState(player.x, player.y, player.z);
  emprise.x = player.x - 0.85;
  emprise.z = player.z;

  requestShoulderToggle(emprise, player);
  assert.equal(emprise.mode, 'mount_approach');

  let sawPrep = false;
  let sawJump = false;
  let sawMounted = false;
  for (let i = 0; i < 120; i++) {
    stepEmpriseCompanion(emprise, player, emptyCtx, 1 / 30);
    const curMode: string = emprise.mode;
    if (curMode === 'mount_prep') sawPrep = true;
    if (curMode === 'mount_jump') sawJump = true;
    if (curMode === 'shoulder_sit') {
      sawMounted = true;
      break;
    }
  }
  assert.ok(sawPrep, 'Expected mount_prep crouch');
  assert.ok(sawJump, 'Expected mount_jump arc');
  assert.ok(sawMounted, 'Expected shoulder_sit attachment');
  assert.equal(emprise.kaelReaction.shoulderMounted, true);

  // Move Kael while mounted and verify Emprise rides with him
  player.x += 3.0;
  player.z -= 2.0;
  stepEmpriseCompanion(emprise, player, emptyCtx, 1 / 30);
  assert.ok(Math.hypot(emprise.x - player.x, emprise.z - player.z) < 0.6, 'Emprise should stay attached to shoulder');

  // Toggle dismount
  requestShoulderToggle(emprise, player);
  assert.equal(emprise.mode, 'dismount_jump');
  for (let i = 0; i < 40; i++) {
    stepEmpriseCompanion(emprise, player, emptyCtx, 1 / 30);
  }
  assert.equal(emprise.grounded, true);
  assert.notEqual(emprise.mode, 'shoulder_sit');
});

test('Pet interaction triggers happy reaction and Kael petting weight', () => {
  const player = createInitialPlayerState();
  const emprise = createInitialEmpriseState(player.x, player.y, player.z);
  emprise.x = player.x + 1.1;
  emprise.z = player.z;

  const prompt = getCompanionPrompt(emprise, player);
  assert.equal(prompt.primaryLabel, 'Pet');

  triggerPetOrCall(emprise, player);
  assert.equal(emprise.mode, 'petted');
  assert.equal(emprise.expression, 'happy');

  for (let i = 0; i < 20; i++) {
    stepEmpriseCompanion(emprise, player, emptyCtx, 1 / 30);
  }
  assert.ok(emprise.kaelReaction.petWeight > 0.5, 'Expected Kael to lower hand to pet Emprise');
  assert.ok(emprise.kaelReaction.lookDownWeight > 0.5, 'Expected Kael to look down at Emprise');
});

test('Threat proximity triggers alert/retreat and auto-dismounts Emprise from shoulder', () => {
  const player = createInitialPlayerState();
  const emprise = createInitialEmpriseState(player.x, player.y, player.z);
  emprise.mode = 'shoulder_sit';

  const ctx: CompanionContext = {
    boxes: [],
    cylinders: [],
    terraces: [groundTerrace],
    threats: [{ id: 'shadow_beast', x: player.x + 2.0, y: player.y, z: player.z - 2.0 }],
  };

  stepEmpriseCompanion(emprise, player, ctx, 1 / 30);
  assert.equal(emprise.mode, 'dismount_jump', 'Expected immediate dismount when danger approaches');

  for (let i = 0; i < 30; i++) {
    stepEmpriseCompanion(emprise, player, ctx, 1 / 30);
  }
  assert.ok(
    emprise.mode === 'alert' || emprise.mode === 'retreat',
    `Expected alert or retreat near threat, got ${emprise.mode}`
  );
  assert.equal(emprise.expression, 'angry');
});
