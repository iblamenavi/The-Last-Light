import assert from 'node:assert/strict';
import test from 'node:test';
import {
  ALL_ERYND_EXPRESSIONS,
  ALL_ERYND_MAGIC,
  ALL_ERYND_POSES,
  lerpEryndExpression,
  lerpEryndPose,
  sampleEryndExpression,
  sampleEryndPose,
} from './eryndPoses';

function assertFiniteEuler(e: { x: number; y: number; z: number }, label: string): void {
  assert.ok(Number.isFinite(e.x) && Number.isFinite(e.y) && Number.isFinite(e.z), `Non-finite euler in ${label}`);
}

test('all Erynd poses produce finite transforms in both original and corrupted forms', () => {
  for (const form of ['original', 'corrupted'] as const) {
    for (const pose of ALL_ERYND_POSES) {
      const s = sampleEryndPose(pose, 0.7, form);
      assert.ok(Number.isFinite(s.hipsPosY), `${form}/${pose} hipsPosY`);
      assert.ok(Number.isFinite(s.lanternGlow) && s.lanternGlow > 0, `${form}/${pose} lanternGlow`);
      assert.ok(Number.isFinite(s.auraIntensity) && s.auraIntensity >= 0, `${form}/${pose} auraIntensity`);
      assertFiniteEuler(s.hipsRot, `${form}/${pose}.hipsRot`);
      assertFiniteEuler(s.spineRot, `${form}/${pose}.spineRot`);
      assertFiniteEuler(s.chestRot, `${form}/${pose}.chestRot`);
      assertFiniteEuler(s.headRot, `${form}/${pose}.headRot`);
      assertFiniteEuler(s.leftShoulderRot, `${form}/${pose}.leftShoulderRot`);
      assertFiniteEuler(s.rightShoulderRot, `${form}/${pose}.rightShoulderRot`);
      assertFiniteEuler(s.leftHipRot, `${form}/${pose}.leftHipRot`);
      assertFiniteEuler(s.rightHipRot, `${form}/${pose}.rightHipRot`);
    }
  }
});

test('corrupted Abyssal Erynd displays distinct heavier posture and higher unstable aura than original', () => {
  const orig = sampleEryndPose('idle', 0.4, 'original');
  const corr = sampleEryndPose('idle', 0.4, 'corrupted');
  assert.ok(corr.hipsPosY < orig.hipsPosY, 'Corrupted posture should sit heavier');
  assert.ok(corr.headRot.x > orig.headRot.x, 'Corrupted head should tilt subtly lower');
  assert.ok(corr.auraIntensity > orig.auraIntensity, 'Corrupted form should emit stronger unstable aura');
});

test('walk and run gaits animate opposing legs and swing the lantern relic', () => {
  const w0 = sampleEryndPose('walk', 0.1, 'original');
  const w1 = sampleEryndPose('walk', 0.8, 'original');
  assert.notEqual(w0.leftHipRot.x, w1.leftHipRot.x);
  assert.ok(Math.abs(w0.leftHipRot.x + w0.rightHipRot.x) < 0.05, 'Legs should swing opposite');

  const r0 = sampleEryndPose('run', 0.2, 'original');
  assert.ok(r0.cloakBillow > w0.cloakBillow, 'Run should billow cloak more strongly than walk');
});

test('lerpEryndPose and lerpEryndExpression interpolate smoothly', () => {
  const idle = sampleEryndPose('idle', 0, 'original');
  const heal = sampleEryndPose('heal', 0, 'original');
  const mid = lerpEryndPose(idle, heal, 0.5);
  assert.ok(mid.rightShoulderRot.x < idle.rightShoulderRot.x && mid.rightShoulderRot.x > heal.rightShoulderRot.x);

  const gentle = sampleEryndExpression('gentle');
  const abyssal = sampleEryndExpression('abyssal');
  const midExpr = lerpEryndExpression(gentle, abyssal, 0.5);
  assert.ok(midExpr.browLeftTilt > gentle.browLeftTilt && midExpr.browLeftTilt < abyssal.browLeftTilt);
  assert.equal(ALL_ERYND_EXPRESSIONS.length, 5);
  assert.equal(ALL_ERYND_MAGIC.length, 6);
});
