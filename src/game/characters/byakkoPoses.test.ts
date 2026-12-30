import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getByakkoStageLevel,
  lerpByakkoExpression,
  lerpByakkoPose,
  sampleByakkoExpression,
  sampleByakkoPose,
  type ByakkoExpression,
  type ByakkoPose,
  type ByakkoStage,
} from './byakkoPoses';
import { isFiniteTriplet } from './types';

const STAGES: ByakkoStage[] = [
  'stage1_dormant',
  'stage2_awakened',
  'stage3_celestial_wings',
  'stage4_ascendant',
];

const POSES: ByakkoPose[] = [
  'idle',
  'walk',
  'run',
  'prowl',
  'roar',
  'leap',
  'sit',
  'sleep',
  'ability',
];

const EXPRESSIONS: ByakkoExpression[] = ['calm', 'alert', 'fierce', 'proud'];

test('Byakko has 4 distinct strictly escalating evolution stages', () => {
  const levels = STAGES.map((s) => getByakkoStageLevel(s));
  assert.deepEqual(levels, [1, 2, 3, 4]);
  const auras = STAGES.map((s) => sampleByakkoPose('idle', 0, s).auraWeight);
  assert.ok(auras[0] < auras[1] && auras[1] < auras[2] && auras[2] < auras[3]);
});

test('sampleByakkoPose produces finite values across all stages and poses', () => {
  for (const stage of STAGES) {
    for (const pose of POSES) {
      for (const t of [0, 0.4, 1.35]) {
        const s = sampleByakkoPose(pose, t, stage);
        assert.ok(Number.isFinite(s.pelvisY), `${stage}/${pose} pelvisY finite`);
        assert.ok(isFiniteTriplet(s.pelvisRot));
        assert.ok(isFiniteTriplet(s.chestRot));
        assert.ok(isFiniteTriplet(s.flShoulder));
        assert.ok(isFiniteTriplet(s.blHip));
        assert.ok(Number.isFinite(s.wingSpread));
      }
    }
  }
});

test('Byakko winged stages elevate in ability pose and roar opens jaw widely', () => {
  const roar = sampleByakkoPose('roar', 0, 'stage3_celestial_wings');
  const idle = sampleByakkoPose('idle', 0, 'stage3_celestial_wings');
  assert.ok(roar.jawOpen > idle.jawOpen + 0.4);

  const dormantAbility = sampleByakkoPose('ability', 0, 'stage1_dormant');
  const ascAbility = sampleByakkoPose('ability', 0, 'stage4_ascendant');
  assert.ok(ascAbility.pelvisY > dormantAbility.pelvisY);
});

test('lerpByakkoPose and lerpByakkoExpression interpolate cleanly', () => {
  const a = sampleByakkoPose('idle', 0, 'stage1_dormant');
  const b = sampleByakkoPose('leap', 0, 'stage4_ascendant');
  const mid = lerpByakkoPose(a, b, 0.5);
  assert.ok(Math.abs(mid.pelvisY - (a.pelvisY + b.pelvisY) * 0.5) < 1e-6);

  for (const e of EXPRESSIONS) {
    const p = sampleByakkoExpression(e);
    assert.ok(p.eyeGlow > 0 && Number.isFinite(p.jawBoost));
  }
  const em = lerpByakkoExpression(
    sampleByakkoExpression('calm'),
    sampleByakkoExpression('fierce'),
    0.5
  );
  assert.ok(em.eyeGlow > sampleByakkoExpression('calm').eyeGlow);
  assert.ok(em.eyeGlow < sampleByakkoExpression('fierce').eyeGlow);
});
