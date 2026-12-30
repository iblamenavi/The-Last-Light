import test from 'node:test';
import assert from 'node:assert/strict';
import {
  lerpLaringaPose,
  sampleLaringaExpression,
  sampleLaringaPose,
  type LaringaForm,
  type LaringaPose,
} from './laringaPoses';
import { isFiniteTriplet } from './types';

const FORMS: LaringaForm[] = ['base', 'tiger_resonance', 'abyssal_avatar'];
const POSES: LaringaPose[] = [
  'idle',
  'walk',
  'run',
  'jump',
  'land',
  'combat_ready',
  'strike',
  'ability',
];

test('Laringa poses produce finite joint rotations across all 3 forms', () => {
  for (const form of FORMS) {
    for (const pose of POSES) {
      const s = sampleLaringaPose(pose, 0.85, form);
      assert.ok(Number.isFinite(s.hipsPosY));
      assert.ok(isFiniteTriplet(s.chestRot));
      assert.ok(isFiniteTriplet(s.leftShoulderRot));
      assert.ok(isFiniteTriplet(s.rightShoulderRot));
      assert.ok(isFiniteTriplet(s.leftHipRot));
      assert.ok(isFiniteTriplet(s.rightHipRot));
      assert.ok(s.wingSpread >= 0 && s.wingSpread <= 1);
    }
  }
});

test('Laringa aura weight escalates distinctly from base to tiger resonance to abyssal avatar', () => {
  const base = sampleLaringaPose('idle', 0, 'base');
  const res = sampleLaringaPose('idle', 0, 'tiger_resonance');
  const ult = sampleLaringaPose('idle', 0, 'abyssal_avatar');
  assert.ok(base.auraWeight < res.auraWeight);
  assert.ok(res.auraWeight < ult.auraWeight);
});

test('Laringa interpolation and expressions behave cleanly', () => {
  const a = sampleLaringaPose('idle', 0, 'base');
  const b = sampleLaringaPose('run', 0.4, 'base');
  const mid = lerpLaringaPose(a, b, 0.5);
  assert.ok(mid.robeBillow > a.robeBillow && mid.robeBillow < b.robeBillow);

  const calm = sampleLaringaExpression('calm');
  const furious = sampleLaringaExpression('furious');
  assert.ok(furious.jawOpen > calm.jawOpen);
  assert.ok(furious.browTilt > calm.browTilt);
});
