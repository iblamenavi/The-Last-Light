import { lerpNum, lerpTriplet, zeroTriplet, type EulerTriplet } from './types';

export type ByakkoStage =
  | 'stage1_dormant'
  | 'stage2_awakened'
  | 'stage3_celestial_wings'
  | 'stage4_ascendant';

export type ByakkoPose =
  | 'idle'
  | 'walk'
  | 'run'
  | 'prowl'
  | 'roar'
  | 'leap'
  | 'sit'
  | 'sleep'
  | 'ability';

export type ByakkoExpression = 'calm' | 'alert' | 'fierce' | 'proud';

export type ByakkoMagic = 'none' | 'spirit_claws' | 'spirit_roar' | 'guardian_wings';

export interface ByakkoPoseSample {
  pelvisY: number;
  pelvisRot: EulerTriplet;
  spineRot: EulerTriplet;
  chestRot: EulerTriplet;
  neckRot: EulerTriplet;
  headRot: EulerTriplet;
  jawOpen: number;
  earRot: EulerTriplet;
  flShoulder: EulerTriplet;
  flElbow: EulerTriplet;
  frShoulder: EulerTriplet;
  frElbow: EulerTriplet;
  blHip: EulerTriplet;
  blKnee: EulerTriplet;
  blHock: EulerTriplet;
  brHip: EulerTriplet;
  brKnee: EulerTriplet;
  brHock: EulerTriplet;
  tailWave: number;
  tailLift: number;
  wingSpread: number;
  wingFlap: number;
  auraWeight: number;
}

export interface ByakkoExpressionParams {
  browTilt: number;
  lidClose: number;
  jawBoost: number;
  earFlatten: number;
  eyeGlow: number;
}

export function getByakkoStageLevel(stage: ByakkoStage): 1 | 2 | 3 | 4 {
  switch (stage) {
    case 'stage1_dormant':
      return 1;
    case 'stage2_awakened':
      return 2;
    case 'stage3_celestial_wings':
      return 3;
    case 'stage4_ascendant':
      return 4;
  }
}

export function sampleByakkoPose(
  pose: ByakkoPose,
  time: number,
  stage: ByakkoStage = 'stage1_dormant'
): ByakkoPoseSample {
  const b = Math.sin(time * 1.8);
  const lvl = getByakkoStageLevel(stage);

  const s: ByakkoPoseSample = {
    pelvisY: 0.94 + b * 0.015,
    pelvisRot: { x: 0.0, y: 0, z: 0 },
    spineRot: { x: b * 0.018, y: 0, z: 0 },
    chestRot: { x: -0.02 + b * 0.02, y: 0, z: 0 },
    neckRot: { x: 0.14 - b * 0.02, y: 0, z: 0 },
    headRot: { x: -0.08, y: Math.sin(time * 0.7) * 0.08, z: 0 },
    jawOpen: 0.04,
    earRot: { x: 0.0, y: 0, z: Math.sin(time * 1.3) * 0.04 },
    flShoulder: { x: 0.1, y: 0, z: 0.02 },
    flElbow: { x: -0.14, y: 0, z: 0 },
    frShoulder: { x: 0.06, y: 0, z: -0.02 },
    frElbow: { x: -0.1, y: 0, z: 0 },
    blHip: { x: -0.22, y: 0, z: 0.02 },
    blKnee: { x: 0.42, y: 0, z: 0 },
    blHock: { x: -0.24, y: 0, z: 0 },
    brHip: { x: -0.22, y: 0, z: -0.02 },
    brKnee: { x: 0.42, y: 0, z: 0 },
    brHock: { x: -0.24, y: 0, z: 0 },
    tailWave: Math.sin(time * 1.6) * 0.18,
    tailLift: 0.25 + b * 0.05,
    wingSpread: lvl === 4 ? 0.85 : 0.68,
    wingFlap: Math.sin(time * 1.5) * 0.14,
    auraWeight: lvl === 1 ? 0.18 : lvl === 2 ? 0.58 : lvl === 3 ? 0.82 : 1.0,
  };

  if (pose === 'walk') {
    const p = time * 4.4;
    const sw1 = Math.sin(p);
    const sw2 = Math.sin(p + Math.PI);
    s.pelvisY = 0.93 + Math.abs(sw1) * 0.035;
    s.spineRot = { x: 0.02, y: sw1 * 0.08, z: 0 };
    s.chestRot = { x: 0.02, y: -sw1 * 0.08, z: 0 };
    s.flShoulder = { x: sw1 * 0.42, y: 0, z: 0 };
    s.flElbow = { x: -Math.max(0.08, -Math.cos(p) * 0.48 + 0.18), y: 0, z: 0 };
    s.frShoulder = { x: sw2 * 0.42, y: 0, z: 0 };
    s.frElbow = { x: -Math.max(0.08, -Math.cos(p + Math.PI) * 0.48 + 0.18), y: 0, z: 0 };
    s.blHip = { x: sw2 * 0.38 - 0.16, y: 0, z: 0 };
    s.blKnee = { x: 0.38 + Math.max(0, sw2) * 0.28, y: 0, z: 0 };
    s.brHip = { x: sw1 * 0.38 - 0.16, y: 0, z: 0 };
    s.brKnee = { x: 0.38 + Math.max(0, sw1) * 0.28, y: 0, z: 0 };
    s.tailLift = 0.35;
    s.tailWave = Math.sin(p * 0.8) * 0.26;
  } else if (pose === 'run') {
    const p = time * 8.2;
    const g = Math.sin(p);
    const gc = Math.cos(p);
    s.pelvisY = 0.9 + Math.max(0, g) * 0.16;
    s.pelvisRot = { x: -gc * 0.2, y: 0, z: 0 };
    s.spineRot = { x: gc * 0.28, y: 0, z: 0 };
    s.chestRot = { x: -gc * 0.16, y: 0, z: 0 };
    s.neckRot = { x: 0.26, y: 0, z: 0 };
    s.headRot = { x: -0.22, y: 0, z: 0 };
    s.flShoulder = { x: g * 0.82, y: 0, z: 0 };
    s.flElbow = { x: -0.45 - Math.max(0, -g) * 0.55, y: 0, z: 0 };
    s.frShoulder = { x: (g + 0.18) * 0.78, y: 0, z: 0 };
    s.frElbow = { x: -0.45 - Math.max(0, -g) * 0.55, y: 0, z: 0 };
    s.blHip = { x: -g * 0.78 - 0.15, y: 0, z: 0 };
    s.blKnee = { x: 0.55 + Math.max(0, g) * 0.38, y: 0, z: 0 };
    s.brHip = { x: -g * 0.78 - 0.15, y: 0, z: 0 };
    s.brKnee = { x: 0.55 + Math.max(0, g) * 0.38, y: 0, z: 0 };
    s.tailLift = 0.14;
    s.tailWave = Math.sin(p * 0.6) * 0.18;
    s.wingFlap = Math.sin(p * 0.5) * 0.34;
    s.wingSpread = 0.96;
  } else if (pose === 'prowl') {
    const p = time * 3.0;
    const sw = Math.sin(p);
    s.pelvisY = 0.74;
    s.pelvisRot = { x: 0.08, y: 0, z: 0 };
    s.spineRot = { x: 0.06, y: sw * 0.06, z: 0 };
    s.chestRot = { x: 0.08, y: -sw * 0.06, z: 0 };
    s.neckRot = { x: 0.38, y: 0, z: 0 };
    s.headRot = { x: -0.34, y: 0, z: 0 };
    s.flShoulder = { x: -0.34 + sw * 0.24, y: 0, z: 0.05 };
    s.flElbow = { x: -0.58, y: 0, z: 0 };
    s.frShoulder = { x: -0.34 - sw * 0.24, y: 0, z: -0.05 };
    s.frElbow = { x: -0.58, y: 0, z: 0 };
    s.blHip = { x: -0.56, y: 0, z: 0.05 };
    s.blKnee = { x: 0.92, y: 0, z: 0 };
    s.blHock = { x: -0.44, y: 0, z: 0 };
    s.brHip = { x: -0.56, y: 0, z: -0.05 };
    s.brKnee = { x: 0.92, y: 0, z: 0 };
    s.brHock = { x: -0.44, y: 0, z: 0 };
    s.tailLift = -0.18;
    s.earRot = { x: -0.25, y: 0, z: 0.32 };
  } else if (pose === 'roar') {
    const pulse = Math.sin(time * 5.0);
    s.pelvisY = 0.9;
    s.pelvisRot = { x: -0.14, y: 0, z: 0 };
    s.chestRot = { x: -0.22, y: 0, z: 0 };
    s.neckRot = { x: -0.18, y: 0, z: 0 };
    s.headRot = { x: -0.24 + pulse * 0.04, y: 0, z: 0 };
    s.jawOpen = 0.62 + pulse * 0.06;
    s.earRot = { x: -0.35, y: 0, z: 0.42 };
    s.flShoulder = { x: -0.38, y: 0, z: 0.14 };
    s.flElbow = { x: -0.22, y: 0, z: 0 };
    s.frShoulder = { x: -0.26, y: 0, z: -0.14 };
    s.frElbow = { x: -0.18, y: 0, z: 0 };
    s.blHip = { x: -0.4, y: 0, z: 0.08 };
    s.blKnee = { x: 0.62, y: 0, z: 0 };
    s.brHip = { x: -0.4, y: 0, z: -0.08 };
    s.brKnee = { x: 0.62, y: 0, z: 0 };
    s.tailLift = 0.65;
    s.wingSpread = 1.0;
    s.wingFlap = -0.22 + pulse * 0.08;
    s.auraWeight = 1.0;
  } else if (pose === 'leap') {
    s.pelvisY = 1.38 + Math.sin(time * 3.0) * 0.05;
    s.pelvisRot = { x: -0.28, y: 0, z: 0 };
    s.spineRot = { x: -0.16, y: 0, z: 0 };
    s.neckRot = { x: 0.24, y: 0, z: 0 };
    s.headRot = { x: -0.08, y: 0, z: 0 };
    s.jawOpen = 0.28;
    s.flShoulder = { x: -0.88, y: 0, z: 0.1 };
    s.flElbow = { x: -0.28, y: 0, z: 0 };
    s.frShoulder = { x: -0.78, y: 0, z: -0.1 };
    s.frElbow = { x: -0.32, y: 0, z: 0 };
    s.blHip = { x: 0.72, y: 0, z: 0.06 };
    s.blKnee = { x: 0.28, y: 0, z: 0 };
    s.brHip = { x: 0.72, y: 0, z: -0.06 };
    s.brKnee = { x: 0.28, y: 0, z: 0 };
    s.tailLift = 0.15;
    s.wingSpread = 1.0;
    s.wingFlap = -0.34;
    s.auraWeight = Math.max(s.auraWeight, 0.85);
  } else if (pose === 'sit') {
    s.pelvisY = 0.56;
    s.pelvisRot = { x: -0.52, y: 0, z: 0 };
    s.spineRot = { x: 0.22, y: 0, z: 0 };
    s.chestRot = { x: 0.18, y: 0, z: 0 };
    s.neckRot = { x: -0.12, y: 0, z: 0 };
    s.headRot = { x: 0.08, y: Math.sin(time * 0.6) * 0.12, z: 0 };
    s.flShoulder = { x: -0.12, y: 0, z: 0.04 };
    s.flElbow = { x: -0.05, y: 0, z: 0 };
    s.frShoulder = { x: -0.12, y: 0, z: -0.04 };
    s.frElbow = { x: -0.05, y: 0, z: 0 };
    s.blHip = { x: -1.18, y: 0, z: 0.2 };
    s.blKnee = { x: 1.56, y: 0, z: 0 };
    s.blHock = { x: -0.38, y: 0, z: 0 };
    s.brHip = { x: -1.18, y: 0, z: -0.2 };
    s.brKnee = { x: 1.56, y: 0, z: 0 };
    s.brHock = { x: -0.38, y: 0, z: 0 };
    s.tailLift = -0.35;
    s.wingSpread = 0.44;
  } else if (pose === 'sleep') {
    s.pelvisY = 0.34;
    s.pelvisRot = { x: 0.04, y: 0, z: 0 };
    s.spineRot = { x: 0.04, y: 0.18, z: 0 };
    s.chestRot = { x: 0.06, y: 0.16, z: 0 };
    s.neckRot = { x: 0.44, y: 0.36, z: 0 };
    s.headRot = { x: 0.22, y: 0.22, z: -0.12 };
    s.flShoulder = { x: -1.06, y: 0, z: 0.12 };
    s.flElbow = { x: -0.42, y: 0, z: 0 };
    s.frShoulder = { x: -1.06, y: 0, z: -0.12 };
    s.frElbow = { x: -0.42, y: 0, z: 0 };
    s.blHip = { x: -1.12, y: 0, z: 0.24 };
    s.blKnee = { x: 1.48, y: 0, z: 0 };
    s.brHip = { x: -1.12, y: 0, z: -0.24 };
    s.brKnee = { x: 1.48, y: 0, z: 0 };
    s.tailLift = -0.45;
    s.wingSpread = 0.25;
    s.wingFlap = 0.18;
    s.auraWeight = 0.12;
  } else if (pose === 'ability') {
    const pulse = Math.sin(time * 3.4);
    s.pelvisY = lvl >= 3 ? 1.24 + pulse * 0.06 : 0.98 + pulse * 0.03;
    s.pelvisRot = { x: -0.12, y: 0, z: 0 };
    s.chestRot = { x: -0.16, y: 0, z: 0 };
    s.neckRot = { x: -0.14, y: 0, z: 0 };
    s.headRot = { x: -0.14, y: 0, z: 0 };
    s.jawOpen = 0.48;
    s.flShoulder = { x: -0.62, y: 0, z: 0.16 };
    s.flElbow = { x: -0.35, y: 0, z: 0 };
    s.frShoulder = { x: -0.36, y: 0, z: -0.16 };
    s.frElbow = { x: -0.42, y: 0, z: 0 };
    s.blHip = { x: 0.18, y: 0, z: 0.08 };
    s.brHip = { x: 0.18, y: 0, z: -0.08 };
    s.tailLift = 0.72;
    s.wingSpread = 1.05;
    s.wingFlap = Math.sin(time * 3.2) * 0.36;
    s.auraWeight = 1.0;
  }

  return s;
}

export function lerpByakkoPose(
  a: ByakkoPoseSample,
  b: ByakkoPoseSample,
  t: number
): ByakkoPoseSample {
  return {
    pelvisY: lerpNum(a.pelvisY, b.pelvisY, t),
    pelvisRot: lerpTriplet(a.pelvisRot, b.pelvisRot, t),
    spineRot: lerpTriplet(a.spineRot, b.spineRot, t),
    chestRot: lerpTriplet(a.chestRot, b.chestRot, t),
    neckRot: lerpTriplet(a.neckRot, b.neckRot, t),
    headRot: lerpTriplet(a.headRot, b.headRot, t),
    jawOpen: lerpNum(a.jawOpen, b.jawOpen, t),
    earRot: lerpTriplet(a.earRot, b.earRot, t),
    flShoulder: lerpTriplet(a.flShoulder, b.flShoulder, t),
    flElbow: lerpTriplet(a.flElbow, b.flElbow, t),
    frShoulder: lerpTriplet(a.frShoulder, b.frShoulder, t),
    frElbow: lerpTriplet(a.frElbow, b.frElbow, t),
    blHip: lerpTriplet(a.blHip, b.blHip, t),
    blKnee: lerpTriplet(a.blKnee, b.blKnee, t),
    blHock: lerpTriplet(a.blHock, b.blHock, t),
    brHip: lerpTriplet(a.brHip, b.brHip, t),
    brKnee: lerpTriplet(a.brKnee, b.brKnee, t),
    brHock: lerpTriplet(a.brHock, b.brHock, t),
    tailWave: lerpNum(a.tailWave, b.tailWave, t),
    tailLift: lerpNum(a.tailLift, b.tailLift, t),
    wingSpread: lerpNum(a.wingSpread, b.wingSpread, t),
    wingFlap: lerpNum(a.wingFlap, b.wingFlap, t),
    auraWeight: lerpNum(a.auraWeight, b.auraWeight, t),
  };
}

export function sampleByakkoExpression(expr: ByakkoExpression): ByakkoExpressionParams {
  switch (expr) {
    case 'alert':
      return { browTilt: 0.14, lidClose: 0.05, jawBoost: 0.06, earFlatten: 0.04, eyeGlow: 1.35 };
    case 'fierce':
      return { browTilt: 0.36, lidClose: 0.22, jawBoost: 0.42, earFlatten: 0.42, eyeGlow: 1.85 };
    case 'proud':
      return { browTilt: 0.08, lidClose: 0.26, jawBoost: 0.0, earFlatten: 0.0, eyeGlow: 1.5 };
    case 'calm':
    default:
      return { browTilt: 0.04, lidClose: 0.12, jawBoost: 0.0, earFlatten: 0.0, eyeGlow: 1.15 };
  }
}

export function lerpByakkoExpression(
  a: ByakkoExpressionParams,
  b: ByakkoExpressionParams,
  t: number
): ByakkoExpressionParams {
  return {
    browTilt: lerpNum(a.browTilt, b.browTilt, t),
    lidClose: lerpNum(a.lidClose, b.lidClose, t),
    jawBoost: lerpNum(a.jawBoost, b.jawBoost, t),
    earFlatten: lerpNum(a.earFlatten, b.earFlatten, t),
    eyeGlow: lerpNum(a.eyeGlow, b.eyeGlow, t),
  };
}
