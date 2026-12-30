import assert from 'node:assert/strict';
import test from 'node:test';
import {
  getAvailableFormsForHero,
  getDefaultFormForHero,
  getHeroDisplayName,
  mapLocomotionToPose,
  mapParkourModeToPose,
  PLAYABLE_HERO_IDS,
} from './heroController';

test('Playable hero registry exposes Laringa, Mota Khassi, and Chawn with approved default forms and dormant transformation slots', () => {
  assert.deepEqual(PLAYABLE_HERO_IDS, ['laringa', 'mota', 'chawn']);

  assert.equal(getHeroDisplayName('laringa'), 'Laringa the Sura');
  assert.equal(getHeroDisplayName('mota'), 'Mota Khassi');
  assert.equal(getHeroDisplayName('chawn'), 'Chawn');

  assert.equal(getDefaultFormForHero('laringa'), 'base');
  assert.equal(getDefaultFormForHero('mota'), 'base');
  assert.equal(getDefaultFormForHero('chawn'), 'healer');

  assert.deepEqual(getAvailableFormsForHero('laringa'), [
    'base',
    'tiger_resonance',
    'abyssal_avatar',
  ]);
  assert.deepEqual(getAvailableFormsForHero('mota'), ['base', 'arcane_overdrive']);
  assert.deepEqual(getAvailableFormsForHero('chawn'), ['healer', 'abyss_boss']);
});

test('mapLocomotionToPose maps every locomotion state cleanly for all three heroes', () => {
  for (const id of PLAYABLE_HERO_IDS) {
    assert.equal(mapLocomotionToPose(id, 'idle'), 'idle');
    assert.equal(mapLocomotionToPose(id, 'walk'), 'walk');
    assert.equal(mapLocomotionToPose(id, 'run'), 'run');
    assert.equal(mapLocomotionToPose(id, 'jump'), 'jump');
    assert.equal(mapLocomotionToPose(id, 'fall'), 'fall');
    assert.equal(mapLocomotionToPose(id, 'land'), 'land');
  }
});

test('mapParkourModeToPose maps all active Phase 2.2 & 2.3 traversal modes cleanly', () => {
  for (const mode of [
    'crouch',
    'slide',
    'roll',
    'vault',
    'ledge_grab',
    'ledge_hang',
    'ledge_shimmy',
    'ledge_climb',
    'cliff_climb',
    'backflip',
    'wall_run_left',
    'wall_run_right',
    'wall_run_up',
    'wall_slide',
    'wall_jump',
    'pillar_grab',
    'pillar_perch',
    'beam_balance',
    'beam_hang',
    'pole_swing',
    'rope_swing',
    'window_traverse',
  ] as const) {
    assert.equal(mapParkourModeToPose(mode), mode);
  }
  assert.equal(mapParkourModeToPose('none'), null);
});
