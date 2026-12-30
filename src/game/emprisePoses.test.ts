import test from 'node:test';
import assert from 'node:assert/strict';
import {
  lerpEmpriseExpression,
  lerpEmprisePose,
  sampleEmpriseExpression,
  sampleEmprisePose,
  type EmpriseExpression,
  type EmprisePose,
} from './emprisePoses';

const ALL_POSES: EmprisePose[] = ['stand', 'sit', 'walk', 'run', 'stretch', 'sleep'];
const ALL_EXPRS: EmpriseExpression[] = ['curious', 'alert', 'happy', 'angry', 'sad'];

test('all 6 Emprise poses produce finite joint rotations and 6 tail segments', () => {
  for (const pose of ALL_POSES) {
    const s = sampleEmprisePose(pose, 0.5);
    assert.ok(Number.isFinite(s.pelvisPosY), `${pose} pelvisPosY finite`);
    assert.equal(s.tailRot.length, 6, `${pose} has 6 tail segments`);
    for (const seg of s.tailRot) {
      assert.ok(Number.isFinite(seg.x) && Number.isFinite(seg.y) && Number.isFinite(seg.z));
    }
    assert.ok(s.pelvisPosY > 0.05 && s.pelvisPosY < 0.45, `${pose} pelvis height grounded`);
  }
});

test('sit and sleep poses lower pelvis distinctly below stand', () => {
  const stand = sampleEmprisePose('stand', 0);
  const sit = sampleEmprisePose('sit', 0);
  const sleep = sampleEmprisePose('sleep', 0);
  assert.ok(sit.pelvisPosY < stand.pelvisPosY - 0.1, 'sit sits low');
  assert.ok(sleep.pelvisPosY < stand.pelvisPosY - 0.15, 'sleep curls low');
});

test('walk gait alternates opposing forelegs across half-cycle', () => {
  const t0 = sampleEmprisePose('walk', 0.25);
  assert.ok(
    Math.abs(t0.frontLeftShoulderRot.x - t0.frontRightShoulderRot.x) > 0.25,
    'walk alternates left/right forelegs'
  );
});

test('lerpEmprisePose interpolates smoothly between stand and sit', () => {
  const a = sampleEmprisePose('stand', 0);
  const b = sampleEmprisePose('sit', 0);
  const mid = lerpEmprisePose(a, b, 0.5);
  assert.ok(Math.abs(mid.pelvisPosY - (a.pelvisPosY + b.pelvisPosY) * 0.5) < 1e-6);
  assert.ok(Math.abs(mid.pelvisRot.x - (a.pelvisRot.x + b.pelvisRot.x) * 0.5) < 1e-6);
});

test('all 5 Emprise expressions produce distinct ear/eye/pupil states', () => {
  const alert = sampleEmpriseExpression('alert', 0);
  const angry = sampleEmpriseExpression('angry', 0);
  const happy = sampleEmpriseExpression('happy', 0);
  const curious = sampleEmpriseExpression('curious', 0);
  const sad = sampleEmpriseExpression('sad', 0);

  for (const name of ALL_EXPRS) {
    const ex = sampleEmpriseExpression(name, 0.3);
    assert.ok(Number.isFinite(ex.pupilWidth) && ex.pupilWidth > 0.1 && ex.pupilWidth <= 1);
  }
  assert.ok(angry.earLeftRoll > alert.earLeftRoll + 0.5, 'angry pins ears back');
  assert.ok(angry.jawOpen > 0.1, 'angry opens jaw slightly');
  assert.ok(happy.upperLidLeft > alert.upperLidLeft + 0.4, 'happy softens eyes');
  assert.ok(sad.headPitchX > curious.headPitchX + 0.1, 'sad lowers head');

  const sleepEyes = sampleEmpriseExpression('curious', 0, true);
  assert.ok(sleepEyes.upperLidLeft > 0.9, 'sleep closes eyelids');

  const blend = lerpEmpriseExpression(alert, happy, 0.5);
  assert.ok(blend.upperLidLeft > alert.upperLidLeft && blend.upperLidLeft < happy.upperLidLeft);
});
