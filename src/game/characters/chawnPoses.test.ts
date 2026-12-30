import test from 'node:test';
import assert from 'node:assert/strict';
import {
  lerpChawnExpression,
  lerpChawnPose,
  sampleChawnExpression,
  sampleChawnPose,
  type ChawnExpression,
  type ChawnPose,
} from './chawnPoses';
import { isFiniteTriplet } from './types';

const POSES: ChawnPose[] = [
  'idle',
  'walk',
  'run',
  'jump',
  'land',
  'soul_heal',
  'barrier',
  'purify',
  'abyss_cast',
];

const EXPRESSIONS: ChawnExpression[] = ['calm', 'smiling', 'serious', 'abyss'];

test('sampleChawnPose produces finite values across all poses and forms', () => {
  for (const form of ['healer', 'abyss_boss'] as const) {
    for (const pose of POSES) {
      for (const t of [0, 0.35, 1.2, 2.75]) {
        const s = sampleChawnPose(pose, t, form);
        assert.ok(Number.isFinite(s.hipsPosY), `${form}/${pose} hipsPosY finite`);
        assert.ok(isFiniteTriplet(s.hipsRot));
        assert.ok(isFiniteTriplet(s.chestRot));
        assert.ok(isFiniteTriplet(s.leftShoulderRot));
        assert.ok(isFiniteTriplet(s.rightShoulderRot));
        assert.ok(isFiniteTriplet(s.leftHipRot));
        assert.ok(isFiniteTriplet(s.rightHipRot));
        assert.ok(s.orbScale > 0 && Number.isFinite(s.orbScale));
        assert.ok(s.auraWeight >= 0 && s.auraWeight <= 1.01);
      }
    }
  }
});

test('Chawn abyss_boss idle elevates aura and floating stance vs healer', () => {
  const healer = sampleChawnPose('idle', 0.2, 'healer');
  const abyss = sampleChawnPose('idle', 0.2, 'abyss_boss');
  assert.ok(abyss.auraWeight > healer.auraWeight);
  assert.ok(abyss.hipsPosY > healer.hipsPosY);
  assert.ok(abyss.ribbonSpeed > healer.ribbonSpeed);
});

test('Chawn healing and casting poses raise orb above idle', () => {
  const idle = sampleChawnPose('idle', 0, 'healer');
  const heal = sampleChawnPose('soul_heal', 0, 'healer');
  const purify = sampleChawnPose('purify', 0, 'healer');
  const abyssCast = sampleChawnPose('abyss_cast', 0, 'abyss_boss');
  assert.ok(heal.orbScale > idle.orbScale);
  assert.ok(purify.orbHeight > idle.orbHeight);
  assert.ok(abyssCast.auraWeight === 1.0);
});

test('lerpChawnPose and lerpChawnExpression interpolate endpoints cleanly', () => {
  const a = sampleChawnPose('idle', 0, 'healer');
  const b = sampleChawnPose('purify', 0.4, 'healer');
  const mid = lerpChawnPose(a, b, 0.5);
  assert.ok(Math.abs(mid.orbHeight - (a.orbHeight + b.orbHeight) * 0.5) < 1e-6);

  for (const expr of EXPRESSIONS) {
    const p = sampleChawnExpression(expr);
    assert.ok(Number.isFinite(p.browTilt) && Number.isFinite(p.lidClose));
  }
  const em = lerpChawnExpression(
    sampleChawnExpression('calm'),
    sampleChawnExpression('abyss'),
    0.5
  );
  assert.ok(em.browTilt > sampleChawnExpression('calm').browTilt);
  assert.ok(em.browTilt < sampleChawnExpression('abyss').browTilt);
});
