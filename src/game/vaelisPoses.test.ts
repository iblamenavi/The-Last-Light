import assert from 'node:assert/strict';
import test from 'node:test';
import {
  ALL_VAELIS_EXPRESSIONS,
  ALL_VAELIS_MAGIC,
  ALL_VAELIS_POSES,
  lerpVaelisExpression,
  lerpVaelisPose,
  sampleVaelisExpression,
  sampleVaelisPose,
} from './vaelisPoses';

function assertFiniteEuler(e: { x: number; y: number; z: number }, label: string): void {
  assert.ok(Number.isFinite(e.x) && Number.isFinite(e.y) && Number.isFinite(e.z), `Non-finite euler in ${label}`);
}

test('all Vaelis poses produce finite joints and keep floating spellbook clear of torso', () => {
  for (const pose of ALL_VAELIS_POSES) {
    const s = sampleVaelisPose(pose, 0.65);
    assert.ok(Number.isFinite(s.hipsPosY), `${pose} hipsPosY`);
    assertFiniteEuler(s.hipsRot, `${pose}.hipsRot`);
    assertFiniteEuler(s.leftShoulderRot, `${pose}.leftShoulderRot`);
    assertFiniteEuler(s.rightShoulderRot, `${pose}.rightShoulderRot`);
    assert.ok(s.bookX >= 0.4, `${pose} spellbook should stay clear of body center (got x=${s.bookX})`);
    assert.ok(s.bookY >= 1.1 && s.bookY <= 1.9, `${pose} spellbook height reasonable (got y=${s.bookY})`);
    assert.ok(s.bookOpen >= 0 && s.bookOpen <= 1, `${pose} bookOpen range`);
    assert.ok(s.staffEnergy > 0, `${pose} staffEnergy positive`);
  }
});

test('walk and run cycles alternate legs and billow coat distinctly', () => {
  const w0 = sampleVaelisPose('walk', 0.1);
  const w1 = sampleVaelisPose('walk', 0.75);
  assert.notEqual(w0.leftHipRot.x, w1.leftHipRot.x);
  assert.ok(Math.abs(w0.leftHipRot.x + w0.rightHipRot.x) < 0.05);
  const r0 = sampleVaelisPose('run', 0.25);
  assert.ok(r0.coatBillow > w0.coatBillow);
});

test('casting poses energize staff higher than idle and lerp smoothly', () => {
  const idle = sampleVaelisPose('idle', 0);
  const bolt = sampleVaelisPose('bolt', 0);
  const mid = lerpVaelisPose(idle, bolt, 0.5);
  assert.ok(bolt.staffEnergy > idle.staffEnergy);
  assert.ok(mid.rightShoulderRot.x < idle.rightShoulderRot.x && mid.rightShoulderRot.x > bolt.rightShoulderRot.x);

  const comp = sampleVaelisExpression('composed');
  const smirk = sampleVaelisExpression('smirk');
  const midExpr = lerpVaelisExpression(comp, smirk, 0.5);
  assert.ok(midExpr.mouthSkew > comp.mouthSkew && midExpr.mouthSkew < smirk.mouthSkew);
  assert.equal(ALL_VAELIS_EXPRESSIONS.length, 5);
  assert.equal(ALL_VAELIS_MAGIC.length, 6);
});
