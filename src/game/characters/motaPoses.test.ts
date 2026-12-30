import test from 'node:test';
import assert from 'node:assert/strict';
import {
  lerpMotaPose,
  sampleMotaExpression,
  sampleMotaPose,
  type MotaPose,
} from './motaPoses';
import { isFiniteTriplet } from './types';

const POSES: MotaPose[] = [
  'idle',
  'walk',
  'run',
  'jump',
  'land',
  'gravity',
  'void_sphere',
  'spatial_shift',
];

test('Mota Khassi poses produce finite transforms and heavier casting magic circles', () => {
  for (const pose of POSES) {
    const s = sampleMotaPose(pose, 0.7, 'base');
    assert.ok(Number.isFinite(s.hipsPosY));
    assert.ok(isFiniteTriplet(s.chestRot));
    assert.ok(isFiniteTriplet(s.leftShoulderRot));
    assert.ok(isFiniteTriplet(s.rightShoulderRot));
  }
  const idle = sampleMotaPose('idle', 0, 'base');
  const grav = sampleMotaPose('gravity', 0, 'base');
  assert.ok(grav.circleScale > idle.circleScale);
  assert.ok(grav.rockOrbitSpeed > idle.rockOrbitSpeed);
});

test('Mota interpolation and expressions remain smooth and distinct', () => {
  const a = sampleMotaPose('idle', 0, 'base');
  const b = sampleMotaPose('spatial_shift', 0.2, 'arcane_overdrive');
  const mid = lerpMotaPose(a, b, 0.5);
  assert.ok(mid.circleScale > 0 && mid.circleScale < b.circleScale);
  assert.ok(sampleMotaExpression('angry').jawOpen > sampleMotaExpression('serious').jawOpen);
});
