import assert from 'node:assert/strict';
import test from 'node:test';
import { CASTLE_INTERACTABLES, CASTLE_PUSH_BLOCKS } from './castleLayout';
import { getGroundHeightAt } from './physics';
import {
  activateInteractable,
  buildDynamicColliders,
  buildDynamicTerraces,
  countActiveHeroSeals,
  createInitialCastlePuzzleState,
  isDoorOpen,
  updatePushBlocks,
} from './puzzles';
import { BOX_COLLIDERS, TERRACE_ZONES } from './worldLayout';

const byId = (id: string) => {
  const found = CASTLE_INTERACTABLES.find((i) => i.id === id);
  assert.ok(found, `Missing interactable ${id}`);
  return found;
};

test('Great Hall portcullis requires BOTH West Corridor lever AND ordered Library rune sequence', () => {
  const state = createInitialCastlePuzzleState();
  assert.equal(isDoorOpen(state, 'gate_great_hall'), false);

  // Pull west lever alone -> still locked
  activateInteractable(state, byId('lever_corridor'));
  assert.equal(isDoorOpen(state, 'gate_great_hall'), false);

  // Wrong rune sequence resets cleanly
  const bad = activateInteractable(state, byId('pedestal_moon'));
  assert.equal(bad.kind, 'rune_reset');
  assert.equal(state.librarySequence.length, 0);

  // Correct FLAME -> MOON -> SUN unlocks Great Hall Gate!
  assert.equal(activateInteractable(state, byId('pedestal_flame')).kind, 'rune_ok');
  assert.equal(activateInteractable(state, byId('pedestal_moon')).kind, 'rune_ok');
  assert.equal(activateInteractable(state, byId('pedestal_sun')).kind, 'rune_solved');
  assert.equal(isDoorOpen(state, 'gate_great_hall'), true);

  const colliders = buildDynamicColliders(state, BOX_COLLIDERS);
  assert.equal(colliders.some((c) => c.id === 'gate_great_hall'), false);
});

test('Great Hall drawbridge winch turns the chasm into a walkable bridge deck', () => {
  const state = createInitialCastlePuzzleState();
  const beforeTerraces = buildDynamicTerraces(state, TERRACE_ZONES);
  assert.equal(getGroundHeightAt(0, -273.6, 0.5, beforeTerraces), -6.0, 'Chasm open before winch');

  activateInteractable(state, byId('winch_bridge'));
  const afterTerraces = buildDynamicTerraces(state, TERRACE_ZONES);
  assert.ok(Math.abs(getGroundHeightAt(0, -273.6, 0.5, afterTerraces) - 0.4) < 0.05);
});

test('Royal Chambers secret lever opens bookcase and Prison lever opens Catacombs gate', () => {
  const state = createInitialCastlePuzzleState();
  assert.equal(isDoorOpen(state, 'secret_chamber_door'), false);
  activateInteractable(state, byId('lever_chamber'));
  assert.equal(isDoorOpen(state, 'secret_chamber_door'), true);

  assert.equal(isDoorOpen(state, 'gate_prison_east'), false);
  activateInteractable(state, byId('lever_prison'));
  assert.equal(isDoorOpen(state, 'gate_prison_east'), true);
});

test('movable corridor block slides onto pressure plate and opens secret vault', () => {
  const state = createInitialCastlePuzzleState();
  const def = CASTLE_PUSH_BLOCKS.find((b) => b.id === 'block_corridor')!;
  assert.equal(isDoorOpen(state, 'gate_corridor_vault'), false);

  // Move block onto target plate
  state.blocks.block_corridor.x = def.targetX;
  state.blocks.block_corridor.z = def.targetZ;
  const triggered = updatePushBlocks(state, def.targetX + 4, def.y, def.targetZ, 0.016);
  assert.equal(triggered, true);
  assert.equal(isDoorOpen(state, 'gate_corridor_vault'), true);
});

test('Three-Hero coordination seal (Kael, Erynd, Vaelis) unseals Throne Room & Crypt stairs', () => {
  const state = createInitialCastlePuzzleState();
  assert.equal(isDoorOpen(state, 'gate_catacomb_exit'), false);
  assert.equal(isDoorOpen(state, 'gate_throne_seal'), false);

  activateInteractable(state, byId('pad_kael'));
  assert.equal(countActiveHeroSeals(state), 1);
  assert.equal(isDoorOpen(state, 'gate_throne_seal'), false);

  activateInteractable(state, byId('pad_erynd'));
  assert.equal(countActiveHeroSeals(state), 2);
  assert.equal(isDoorOpen(state, 'gate_throne_seal'), false);

  const solved = activateInteractable(state, byId('pad_vaelis'));
  assert.equal(solved.kind, 'coop_solved');
  assert.equal(isDoorOpen(state, 'gate_catacomb_exit'), true);
  assert.equal(isDoorOpen(state, 'gate_throne_seal'), true);

  const terraces = buildDynamicTerraces(state, TERRACE_ZONES);
  assert.ok(Math.abs(getGroundHeightAt(0, -303.0, 4.4, terraces) - 4.0) < 0.05);
});
