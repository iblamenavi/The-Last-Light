import assert from 'node:assert/strict';
import test from 'node:test';
import {
  type KaelV2Pose,
  lerpKaelV2Pose,
  sampleKaelV2Pose,
} from './kaelV2Poses.ts';

const ALL_POSES: KaelV2Pose[] = [
  'idle',
  'walk',
  'run',
  'turn',
  'jump',
  'land',
  'weapon_ready',
  'attack_ready',
];

test('All Kael V2 poses produce finite skeletal transforms and valid echo/pulse ranges', () => {
  for (const pose of ALL_POSES) {
    for (const t of [0, 0.25, 0.8, 1.5, 3.2]) {
      const s = sampleKaelV2Pose(pose, t);
      assert.ok(Number.isFinite(s.hipsPosY), `${pose} hipsPosY finite`);
      assert.ok(s.hipsPosY > 0.7 && s.hipsPosY < 1.3, `${pose} hipsPosY plausible (${s.hipsPosY})`);
      assert.ok(s.corruptionPulse > 0.4 && s.corruptionPulse < 2.2, `${pose} corruptionPulse in range`);
      assert.ok(s.echoOpacity >= 0 && s.echoOpacity <= 0.45, `${pose} shadow echo stays subtle`);
      assert.ok(s.echoOffsetZ > 0, `${pose} shadow echo drifts fractionally ahead (+Z)`);
    }
  }
});

test('Walk and run cycles animate opposite arms and legs over time', () => {
  const walkA = sampleKaelV2Pose('walk', 0.35);
  const walkB = sampleKaelV2Pose('walk', 0.35 + Math.PI / 4.4);
  assert.ok(Math.abs(walkA.leftHipRot.x - walkB.leftHipRot.x) > 0.5, 'walk stride changes leg angle');
  assert.ok(Math.sign(walkA.leftHipRot.x) !== Math.sign(walkA.rightHipRot.x) || Math.abs(walkA.leftHipRot.x) < 0.08);
  assert.ok(Math.abs(walkA.leftShoulderRot.x - walkB.leftShoulderRot.x) > 0.4, 'walk swings arms');

  const runA = sampleKaelV2Pose('run', 0.2);
  const idleA = sampleKaelV2Pose('idle', 0.2);
  assert.ok(runA.scarfWind > idleA.scarfWind, 'run drives stronger scarf wind than idle');
});

test('Pose interpolation smoothly transitions between idle and attack_ready', () => {
  const a = sampleKaelV2Pose('idle', 0.4);
  const b = sampleKaelV2Pose('attack_ready', 0.4);
  const mid = lerpKaelV2Pose(a, b, 0.5);
  assert.ok(mid.hipsPosY < a.hipsPosY && mid.hipsPosY > b.hipsPosY, 'mid crouch sits between idle and attack');
  assert.ok(mid.corruptionPulse >= Math.min(a.corruptionPulse, b.corruptionPulse));
  assert.ok(mid.corruptionPulse <= Math.max(a.corruptionPulse, b.corruptionPulse));
  const clampedStart = lerpKaelV2Pose(a, b, -2);
  const clampedEnd = lerpKaelV2Pose(a, b, 2);
  assert.equal(clampedStart.hipsPosY, a.hipsPosY);
  assert.equal(clampedEnd.hipsPosY, b.hipsPosY);
});

test('Jump lifts hips and tucks knees higher than land compression', () => {
  const jump = sampleKaelV2Pose('jump', 0.5);
  const land = sampleKaelV2Pose('land', 0.5);
  assert.ok(jump.hipsPosY > land.hipsPosY + 0.25, 'jump elevates hips clearly above landing crouch');
  assert.ok(jump.leftKneeRot.x > 1.0, 'jump tucks lead knee');
});

test('All 5 facial expressions are distinct, finite, and blend smoothly', async () => {
  const { sampleKaelV2Expression, lerpKaelV2Expression } = await import('./kaelV2Poses.ts');
  const neutral = sampleKaelV2Expression('neutral', 0.5);
  const smirk = sampleKaelV2Expression('smirk', 0.5);
  const mocking = sampleKaelV2Expression('mocking', 0.5);
  const serious = sampleKaelV2Expression('serious', 0.5);
  const battle = sampleKaelV2Expression('battle', 0.5);

  assert.ok(smirk.mouthCornerLeftY > neutral.mouthCornerLeftY, 'smirk lifts left mouth corner');
  assert.ok(mocking.browLeftY > mocking.browRightY + 0.01, 'mocking arches one brow distinctly');
  assert.ok(serious.browLeftY < neutral.browLeftY, 'serious lowers brows intently');
  assert.ok(battle.mouthPart > neutral.mouthPart, 'battle subtly parts lips in controlled tension');

  const mid = lerpKaelV2Expression(neutral, mocking, 0.5);
  assert.ok(mid.browLeftY > neutral.browLeftY && mid.browLeftY < mocking.browLeftY);
});
