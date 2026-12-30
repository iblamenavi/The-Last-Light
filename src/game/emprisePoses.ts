export type EmprisePose =
  | 'stand'
  | 'sit'
  | 'walk'
  | 'run'
  | 'stretch'
  | 'sleep'
  | 'groom'
  | 'yawn'
  | 'rub'
  | 'affection'
  | 'jump'
  | 'mount_prep'
  | 'shoulder_sit'
  | 'alert_hiss'
  | 'play';

export type EmpriseExpression = 'curious' | 'alert' | 'happy' | 'angry' | 'sad';

export interface EmpriseEuler {
  x: number;
  y: number;
  z: number;
}

export interface EmprisePoseSample {
  pelvisPosY: number;
  pelvisPosZ: number;
  pelvisRot: EmpriseEuler;
  spineMidRot: EmpriseEuler;
  chestRot: EmpriseEuler;
  neckRot: EmpriseEuler;
  headRot: EmpriseEuler;
  frontLeftShoulderRot: EmpriseEuler;
  frontLeftElbowRot: EmpriseEuler;
  frontLeftWristRot: EmpriseEuler;
  frontRightShoulderRot: EmpriseEuler;
  frontRightElbowRot: EmpriseEuler;
  frontRightWristRot: EmpriseEuler;
  backLeftHipRot: EmpriseEuler;
  backLeftKneeRot: EmpriseEuler;
  backLeftHockRot: EmpriseEuler;
  backLeftAnkleRot: EmpriseEuler;
  backRightHipRot: EmpriseEuler;
  backRightKneeRot: EmpriseEuler;
  backRightHockRot: EmpriseEuler;
  backRightAnkleRot: EmpriseEuler;
  tailRot: [EmpriseEuler, EmpriseEuler, EmpriseEuler, EmpriseEuler, EmpriseEuler, EmpriseEuler];
  ribbonSway: number;
  runeGlow: number;
}

export interface EmpriseExpressionParams {
  upperLidLeft: number;
  upperLidRight: number;
  lowerLidSquint: number;
  pupilWidth: number;
  earLeftPitch: number;
  earLeftRoll: number;
  earRightPitch: number;
  earRightRoll: number;
  jawOpen: number;
  headTiltZ: number;
  headPitchX: number;
}

function e(x: number, y: number, z: number): EmpriseEuler {
  return { x, y, z };
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function lerpE(a: EmpriseEuler, b: EmpriseEuler, t: number): EmpriseEuler {
  return {
    x: lerp(a.x, b.x, t),
    y: lerp(a.y, b.y, t),
    z: lerp(a.z, b.z, t),
  };
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

/**
 * Pure feline skeletal pose sampler for Emprise.
 * Coordinate convention: cat faces +Z, +Y up, +X cat's LEFT, -X cat's RIGHT.
 * Leg segments hang down (-Y): rx < 0 swings forward (+Z), rx > 0 swings backward (-Z).
 * Tail segments extend backward (-Z): rx > 0 curls tail UP (+Y), ry swings side-to-side.
 */
export function sampleEmprisePose(pose: EmprisePose, time: number): EmprisePoseSample {
  const breathe = Math.sin(time * 2.3);
  const glow = 0.72 + Math.sin(time * 1.9) * 0.16;

  if (pose === 'stand') {
    const tWave = Math.sin(time * 1.6);
    const tTip = Math.sin(time * 2.3 - 1.1);
    return {
      pelvisPosY: 0.278 + breathe * 0.003,
      pelvisPosZ: 0,
      pelvisRot: e(0.02, Math.sin(time * 0.65) * 0.02, 0),
      spineMidRot: e(0.02 + breathe * 0.01, Math.sin(time * 0.55) * 0.018, 0),
      chestRot: e(-0.04 + breathe * 0.012, 0, 0),
      neckRot: e(-0.12 - breathe * 0.01, Math.sin(time * 0.48) * 0.05, 0),
      headRot: e(0.1, Math.sin(time * 0.52) * 0.08, Math.sin(time * 0.37) * 0.04),
      frontLeftShoulderRot: e(0.18, 0.02, 0.015),
      frontLeftElbowRot: e(-0.18, 0, 0),
      frontLeftWristRot: e(0.0, 0, 0),
      frontRightShoulderRot: e(0.18, -0.02, -0.015),
      frontRightElbowRot: e(-0.18, 0, 0),
      frontRightWristRot: e(0.0, 0, 0),
      backLeftHipRot: e(-0.56, 0.02, 0.015),
      backLeftKneeRot: e(1.12, 0, 0),
      backLeftHockRot: e(-0.67, 0, 0),
      backLeftAnkleRot: e(0.11, 0, 0),
      backRightHipRot: e(-0.56, -0.02, -0.015),
      backRightKneeRot: e(1.12, 0, 0),
      backRightHockRot: e(-0.67, 0, 0),
      backRightAnkleRot: e(0.11, 0, 0),
      tailRot: [
        e(0.32, tWave * 0.08, 0),
        e(0.34, tWave * 0.12, 0),
        e(0.28, tWave * 0.14, 0),
        e(0.1, tTip * 0.16, 0),
        e(-0.22, tTip * 0.2, 0),
        e(-0.26, tTip * 0.16, 0),
      ],
      ribbonSway: 0.35 + Math.sin(time * 1.9) * 0.14,
      runeGlow: glow,
    };
  }

  if (pose === 'sit') {
    // Graceful upright seated silhouette — front paws & tucked haunches resting cleanly on dais
    const sw = Math.sin(time * 1.35);
    return {
      pelvisPosY: 0.126 + breathe * 0.002,
      pelvisPosZ: -0.04,
      pelvisRot: e(-0.72, 0, 0),
      spineMidRot: e(0.2 + breathe * 0.012, 0, 0),
      chestRot: e(0.18 + breathe * 0.014, 0, 0),
      neckRot: e(0.22, Math.sin(time * 0.5) * 0.045, 0),
      headRot: e(0.1, Math.sin(time * 0.55) * 0.08, Math.sin(time * 0.4) * 0.035),
      frontLeftShoulderRot: e(0.34, -0.04, 0.04),
      frontLeftElbowRot: e(-0.04, 0, 0),
      frontLeftWristRot: e(0.0, 0, -0.02),
      frontRightShoulderRot: e(0.34, 0.04, -0.04),
      frontRightElbowRot: e(-0.04, 0, 0),
      frontRightWristRot: e(0.0, 0, 0.02),
      backLeftHipRot: e(-0.88, 0.24, 0.12),
      backLeftKneeRot: e(1.82, 0, 0),
      backLeftHockRot: e(-0.22, 0, 0),
      backLeftAnkleRot: e(0.02, 0, 0),
      backRightHipRot: e(-0.88, -0.24, -0.12),
      backRightKneeRot: e(1.82, 0, 0),
      backRightHockRot: e(-0.22, 0, 0),
      backRightAnkleRot: e(0.02, 0, 0),
      tailRot: [
        e(0.66, 0.2, 0),
        e(0.04, 0.42 + sw * 0.05, 0),
        e(0.0, 0.44 + sw * 0.06, 0),
        e(0.02, 0.38 + sw * 0.07, 0),
        e(0.04, 0.28 + sw * 0.08, 0),
        e(0.06, 0.2 + sw * 0.09, 0),
      ],
      ribbonSway: 0.42 + Math.sin(time * 1.6) * 0.14,
      runeGlow: glow * 1.05,
    };
  }

  if (pose === 'walk') {
    const ph = time * 4.8;
    const fl = Math.sin(ph);
    const fr = Math.sin(ph + Math.PI);
    const bl = Math.sin(ph + Math.PI * 0.5);
    const br = Math.sin(ph + Math.PI * 1.5);
    const bob = Math.abs(Math.sin(ph)) * 0.012;
    return {
      pelvisPosY: 0.285 + bob,
      pelvisPosZ: 0,
      pelvisRot: e(0.02, br * 0.06, bl * 0.03),
      spineMidRot: e(0.03, -br * 0.08, -bl * 0.025),
      chestRot: e(-0.02, fl * 0.06, 0),
      neckRot: e(-0.2, -fl * 0.04, 0),
      headRot: e(0.18, 0, 0),
      frontLeftShoulderRot: e(0.36 - fl * 0.38, 0, 0),
      frontLeftElbowRot: e(-0.36 - Math.max(0, fl) * 0.45, 0, 0),
      frontLeftWristRot: e(Math.max(0, fl) * 0.25, 0, 0),
      frontRightShoulderRot: e(0.36 - fr * 0.38, 0, 0),
      frontRightElbowRot: e(-0.36 - Math.max(0, fr) * 0.45, 0, 0),
      frontRightWristRot: e(Math.max(0, fr) * 0.25, 0, 0),
      backLeftHipRot: e(-0.52 - bl * 0.34, 0, 0),
      backLeftKneeRot: e(1.05 + Math.max(0, -bl) * 0.35, 0, 0),
      backLeftHockRot: e(-0.62 - Math.max(0, bl) * 0.22, 0, 0),
      backLeftAnkleRot: e(0.09, 0, 0),
      backRightHipRot: e(-0.52 - br * 0.34, 0, 0),
      backRightKneeRot: e(1.05 + Math.max(0, -br) * 0.35, 0, 0),
      backRightHockRot: e(-0.62 - Math.max(0, br) * 0.22, 0, 0),
      backRightAnkleRot: e(0.09, 0, 0),
      tailRot: [
        e(0.5, Math.sin(ph * 0.5) * 0.14, 0),
        e(0.28, Math.sin(ph * 0.5 - 0.5) * 0.18, 0),
        e(0.16, Math.sin(ph * 0.5 - 1.0) * 0.2, 0),
        e(-0.14, Math.sin(ph * 0.5 - 1.5) * 0.22, 0),
        e(-0.22, Math.sin(ph * 0.5 - 2.0) * 0.18, 0),
        e(-0.18, Math.sin(ph * 0.5 - 2.4) * 0.14, 0),
      ],
      ribbonSway: 0.95 + Math.sin(ph) * 0.2,
      runeGlow: glow * 1.12,
    };
  }

  if (pose === 'run') {
    const ph = time * 9.2;
    const g = Math.sin(ph);
    const flex = Math.cos(ph);
    return {
      pelvisPosY: 0.285 + Math.max(0, g) * 0.045,
      pelvisPosZ: 0.02,
      pelvisRot: e(0.18 * flex, 0, 0),
      spineMidRot: e(-0.28 * flex, 0, 0),
      chestRot: e(-0.12 * flex, 0, 0),
      neckRot: e(-0.24, 0, 0),
      headRot: e(0.22, 0, 0),
      frontLeftShoulderRot: e(0.25 - g * 0.72, 0, 0.04),
      frontLeftElbowRot: e(-0.42 - Math.max(0, -g) * 0.55, 0, 0),
      frontLeftWristRot: e(Math.max(0, g) * 0.2, 0, 0),
      frontRightShoulderRot: e(0.25 - Math.sin(ph - 0.35) * 0.72, 0, -0.04),
      frontRightElbowRot: e(-0.42 - Math.max(0, -Math.sin(ph - 0.35)) * 0.55, 0, 0),
      frontRightWristRot: e(Math.max(0, Math.sin(ph - 0.35)) * 0.2, 0, 0),
      backLeftHipRot: e(-0.45 + g * 0.68, 0, 0.04),
      backLeftKneeRot: e(0.92 + Math.max(0, g) * 0.45, 0, 0),
      backLeftHockRot: e(-0.48 - Math.max(0, g) * 0.25, 0, 0),
      backLeftAnkleRot: e(0.12, 0, 0),
      backRightHipRot: e(-0.45 + Math.sin(ph - 0.35) * 0.68, 0, -0.04),
      backRightKneeRot: e(0.92 + Math.max(0, Math.sin(ph - 0.35)) * 0.45, 0, 0),
      backRightHockRot: e(-0.48 - Math.max(0, Math.sin(ph - 0.35)) * 0.25, 0, 0),
      backRightAnkleRot: e(0.12, 0, 0),
      tailRot: [
        e(0.16, flex * 0.06, 0),
        e(0.08, flex * 0.08, 0),
        e(-0.04, -flex * 0.1, 0),
        e(-0.1, -flex * 0.12, 0),
        e(-0.06, -flex * 0.14, 0),
        e(-0.04, -flex * 0.1, 0),
      ],
      ribbonSway: 1.9 + Math.sin(ph * 1.2) * 0.28,
      runeGlow: glow * 1.28,
    };
  }

  if (pose === 'stretch') {
    // Classic feline bow stretch from reference sheet: chest low, front paws extended forward, haunches high!
    const hold = Math.sin(time * 1.4) * 0.03;
    return {
      pelvisPosY: 0.31 + hold * 0.15,
      pelvisPosZ: -0.06,
      pelvisRot: e(0.28, 0, 0),
      spineMidRot: e(0.24, 0, 0),
      chestRot: e(0.14, 0, 0),
      neckRot: e(-0.62, 0, 0),
      headRot: e(-0.18, 0, 0),
      frontLeftShoulderRot: e(-0.78, 0.04, 0.05),
      frontLeftElbowRot: e(-0.42, 0, 0),
      frontLeftWristRot: e(0.54, 0, 0),
      frontRightShoulderRot: e(-0.78, -0.04, -0.05),
      frontRightElbowRot: e(-0.42, 0, 0),
      frontRightWristRot: e(0.54, 0, 0),
      backLeftHipRot: e(-0.68, 0, 0.02),
      backLeftKneeRot: e(0.92, 0, 0),
      backLeftHockRot: e(-0.56, 0, 0),
      backLeftAnkleRot: e(0.06, 0, 0),
      backRightHipRot: e(-0.68, 0, -0.02),
      backRightKneeRot: e(0.92, 0, 0),
      backRightHockRot: e(-0.56, 0, 0),
      backRightAnkleRot: e(0.06, 0, 0),
      tailRot: [
        e(0.75, hold, 0),
        e(0.32, hold * 1.5, 0),
        e(0.12, hold * 2, 0),
        e(-0.16, 0, 0),
        e(-0.24, 0, 0),
        e(-0.2, 0, 0),
      ],
      ribbonSway: 0.25,
      runeGlow: glow * 1.05,
    };
  }

  if (pose === 'groom') {
    const lick = Math.sin(time * 5.2);
    return {
      pelvisPosY: 0.126,
      pelvisPosZ: -0.04,
      pelvisRot: e(-0.72, 0, 0),
      spineMidRot: e(0.22, 0.08, 0),
      chestRot: e(0.22, 0.12, 0.04),
      neckRot: e(0.38 + lick * 0.08, 0.24, -0.08),
      headRot: e(0.32 + lick * 0.1, 0.18, -0.14),
      // Left front paw raised near cheek washing face!
      frontLeftShoulderRot: e(-0.48 + lick * 0.14, 0.16, -0.22),
      frontLeftElbowRot: e(-1.42 + lick * 0.18, 0, 0),
      frontLeftWristRot: e(0.55 + lick * 0.15, 0, 0.18),
      frontRightShoulderRot: e(0.32, 0.04, -0.04),
      frontRightElbowRot: e(-0.04, 0, 0),
      frontRightWristRot: e(0.0, 0, 0.02),
      backLeftHipRot: e(-0.88, 0.24, 0.12),
      backLeftKneeRot: e(1.82, 0, 0),
      backLeftHockRot: e(-0.22, 0, 0),
      backLeftAnkleRot: e(0.02, 0, 0),
      backRightHipRot: e(-0.88, -0.24, -0.12),
      backRightKneeRot: e(1.82, 0, 0),
      backRightHockRot: e(-0.22, 0, 0),
      backRightAnkleRot: e(0.02, 0, 0),
      tailRot: [
        e(0.66, 0.24, 0),
        e(0.04, 0.44 + Math.sin(time * 1.4) * 0.06, 0),
        e(0.0, 0.42, 0),
        e(0.02, 0.36, 0),
        e(0.04, 0.26, 0),
        e(0.06, 0.18, 0),
      ],
      ribbonSway: 0.26,
      runeGlow: glow * 0.92,
    };
  }

  if (pose === 'yawn') {
    const yw = 0.5 + 0.5 * Math.sin(time * 2.2);
    return {
      pelvisPosY: 0.126,
      pelvisPosZ: -0.04,
      pelvisRot: e(-0.72, 0, 0),
      spineMidRot: e(0.18 + yw * 0.05, 0, 0),
      chestRot: e(0.14 + yw * 0.06, 0, 0),
      neckRot: e(0.08 - yw * 0.14, 0, 0),
      headRot: e(-0.24 - yw * 0.18, 0, 0.04),
      frontLeftShoulderRot: e(0.36, -0.04, 0.04),
      frontLeftElbowRot: e(-0.04, 0, 0),
      frontLeftWristRot: e(0, 0, -0.02),
      frontRightShoulderRot: e(0.36, 0.04, -0.04),
      frontRightElbowRot: e(-0.04, 0, 0),
      frontRightWristRot: e(0, 0, 0.02),
      backLeftHipRot: e(-0.88, 0.24, 0.12),
      backLeftKneeRot: e(1.82, 0, 0),
      backLeftHockRot: e(-0.22, 0, 0),
      backLeftAnkleRot: e(0.02, 0, 0),
      backRightHipRot: e(-0.88, -0.24, -0.12),
      backRightKneeRot: e(1.82, 0, 0),
      backRightHockRot: e(-0.22, 0, 0),
      backRightAnkleRot: e(0.02, 0, 0),
      tailRot: [
        e(0.66, 0.2, 0),
        e(0.04, 0.4, 0),
        e(0.0, 0.42, 0),
        e(0.02, 0.36, 0),
        e(0.04, 0.26, 0),
        e(0.06, 0.18, 0),
      ],
      ribbonSway: 0.18,
      runeGlow: glow * 0.85,
    };
  }

  if (pose === 'rub') {
    const sw = Math.sin(time * 3.1);
    return {
      pelvisPosY: 0.268,
      pelvisPosZ: 0,
      pelvisRot: e(0.06, sw * 0.12, 0.14),
      spineMidRot: e(0.08, -sw * 0.16, 0.16),
      chestRot: e(0.04, 0.12, 0.18),
      neckRot: e(-0.22, 0.24, -0.14),
      headRot: e(-0.08, 0.28, -0.22 + sw * 0.08),
      frontLeftShoulderRot: e(0.24, 0, 0.08),
      frontLeftElbowRot: e(-0.24, 0, 0),
      frontLeftWristRot: e(0, 0, 0),
      frontRightShoulderRot: e(0.24, 0, -0.06),
      frontRightElbowRot: e(-0.24, 0, 0),
      frontRightWristRot: e(0, 0, 0),
      backLeftHipRot: e(-0.6, 0, 0.08),
      backLeftKneeRot: e(1.18, 0, 0),
      backLeftHockRot: e(-0.68, 0, 0),
      backLeftAnkleRot: e(0.1, 0, 0),
      backRightHipRot: e(-0.6, 0, -0.08),
      backRightKneeRot: e(1.18, 0, 0),
      backRightHockRot: e(-0.68, 0, 0),
      backRightAnkleRot: e(0.1, 0, 0),
      // Tail arched high brushing tenderly against Kael's leg!
      tailRot: [
        e(0.68, sw * 0.22, 0.12),
        e(0.42, sw * 0.26, 0.1),
        e(0.22, sw * 0.28, 0.08),
        e(-0.08, sw * 0.24, 0),
        e(-0.22, sw * 0.2, 0),
        e(-0.18, sw * 0.16, 0),
      ],
      ribbonSway: 0.55,
      runeGlow: glow * 1.15,
    };
  }

  if (pose === 'affection') {
    const reach = Math.sin(time * 3.4) * 0.06;
    return {
      pelvisPosY: 0.175,
      pelvisPosZ: -0.03,
      pelvisRot: e(-0.92, 0, 0),
      spineMidRot: e(0.08, 0, 0),
      chestRot: e(0.06, 0, 0),
      neckRot: e(0.45, 0, 0),
      headRot: e(0.28, 0, 0.06),
      frontLeftShoulderRot: e(-0.55 + reach, 0.12, -0.14),
      frontLeftElbowRot: e(-0.32, 0, 0),
      frontLeftWristRot: e(0.45, 0, 0),
      frontRightShoulderRot: e(-0.58 - reach, -0.12, 0.14),
      frontRightElbowRot: e(-0.32, 0, 0),
      frontRightWristRot: e(0.45, 0, 0),
      backLeftHipRot: e(-0.62, 0.12, 0.08),
      backLeftKneeRot: e(1.42, 0, 0),
      backLeftHockRot: e(-0.28, 0, 0),
      backLeftAnkleRot: e(0.05, 0, 0),
      backRightHipRot: e(-0.62, -0.12, -0.08),
      backRightKneeRot: e(1.42, 0, 0),
      backRightHockRot: e(-0.28, 0, 0),
      backRightAnkleRot: e(0.05, 0, 0),
      tailRot: [
        e(0.75, Math.sin(time * 2.2) * 0.16, 0),
        e(0.32, Math.sin(time * 2.2 - 0.5) * 0.2, 0),
        e(0.1, 0, 0),
        e(-0.18, 0, 0),
        e(-0.22, 0, 0),
        e(-0.14, 0, 0),
      ],
      ribbonSway: 0.65,
      runeGlow: glow * 1.18,
    };
  }

  if (pose === 'mount_prep') {
    const wiggle = Math.sin(time * 16.0) * 0.035;
    return {
      pelvisPosY: 0.215,
      pelvisPosZ: -0.04,
      pelvisRot: e(0.16, wiggle, 0),
      spineMidRot: e(0.18, -wiggle, 0),
      chestRot: e(0.08, 0, 0),
      neckRot: e(-0.48, 0, 0),
      headRot: e(-0.28, 0, 0),
      frontLeftShoulderRot: e(0.65, 0, 0.05),
      frontLeftElbowRot: e(-1.12, 0, 0),
      frontLeftWristRot: e(0.42, 0, 0),
      frontRightShoulderRot: e(0.65, 0, -0.05),
      frontRightElbowRot: e(-1.12, 0, 0),
      frontRightWristRot: e(0.42, 0, 0),
      backLeftHipRot: e(-0.98, 0.05, 0.06),
      backLeftKneeRot: e(1.88, 0, 0),
      backLeftHockRot: e(-1.02, 0, 0),
      backLeftAnkleRot: e(0.18, 0, 0),
      backRightHipRot: e(-0.98, -0.05, -0.06),
      backRightKneeRot: e(1.88, 0, 0),
      backRightHockRot: e(-1.02, 0, 0),
      backRightAnkleRot: e(0.18, 0, 0),
      tailRot: [
        e(0.18, wiggle * 2.5, 0),
        e(0.14, wiggle * 3.0, 0),
        e(0.08, 0, 0),
        e(-0.12, 0, 0),
        e(-0.18, 0, 0),
        e(-0.12, 0, 0),
      ],
      ribbonSway: 0.45,
      runeGlow: glow * 1.24,
    };
  }

  if (pose === 'jump') {
    return {
      pelvisPosY: 0.28,
      pelvisPosZ: 0,
      pelvisRot: e(-0.26, 0, 0),
      spineMidRot: e(-0.16, 0, 0),
      chestRot: e(-0.08, 0, 0),
      neckRot: e(0.18, 0, 0),
      headRot: e(0.12, 0, 0),
      frontLeftShoulderRot: e(-0.82, 0, 0.04),
      frontLeftElbowRot: e(-0.32, 0, 0),
      frontLeftWristRot: e(0.28, 0, 0),
      frontRightShoulderRot: e(-0.78, 0, -0.04),
      frontRightElbowRot: e(-0.36, 0, 0),
      frontRightWristRot: e(0.28, 0, 0),
      backLeftHipRot: e(0.54, 0, 0.04),
      backLeftKneeRot: e(0.45, 0, 0),
      backLeftHockRot: e(-0.48, 0, 0),
      backLeftAnkleRot: e(0.18, 0, 0),
      backRightHipRot: e(0.54, 0, -0.04),
      backRightKneeRot: e(0.45, 0, 0),
      backRightHockRot: e(-0.48, 0, 0),
      backRightAnkleRot: e(0.18, 0, 0),
      tailRot: [
        e(0.08, 0, 0),
        e(0.04, 0, 0),
        e(-0.06, 0, 0),
        e(-0.1, 0, 0),
        e(-0.06, 0, 0),
        e(-0.02, 0, 0),
      ],
      ribbonSway: 1.8,
      runeGlow: glow * 1.28,
    };
  }

  if (pose === 'shoulder_sit') {
    const sw = Math.sin(time * 1.8);
    return {
      pelvisPosY: 0.092 + breathe * 0.004,
      pelvisPosZ: -0.03,
      pelvisRot: e(-0.44, 0, 0),
      spineMidRot: e(0.22 + breathe * 0.015, 0, 0),
      chestRot: e(0.18 + breathe * 0.014, 0, 0),
      neckRot: e(0.06, Math.sin(time * 0.65) * 0.14, 0),
      headRot: e(0.02, Math.sin(time * 0.58) * 0.2, Math.sin(time * 0.42) * 0.06),
      // Paws curled neatly gripping Kael's pauldron curve
      frontLeftShoulderRot: e(0.72, -0.06, 0.08),
      frontLeftElbowRot: e(-1.32, 0, 0),
      frontLeftWristRot: e(0.58, 0, 0),
      frontRightShoulderRot: e(0.72, 0.06, -0.08),
      frontRightElbowRot: e(-1.32, 0, 0),
      frontRightWristRot: e(0.58, 0, 0),
      backLeftHipRot: e(-1.12, 0.2, 0.14),
      backLeftKneeRot: e(2.04, 0, 0),
      backLeftHockRot: e(-0.34, 0, 0),
      backLeftAnkleRot: e(0.14, 0, 0),
      backRightHipRot: e(-1.12, -0.2, -0.14),
      backRightKneeRot: e(2.04, 0, 0),
      backRightHockRot: e(-0.34, 0, 0),
      backRightAnkleRot: e(0.14, 0, 0),
      // Tail draped gently downward behind Kael's shoulder blade for balance!
      tailRot: [
        e(-0.45, -0.14 + sw * 0.06, 0),
        e(-0.38, -0.12 + sw * 0.08, 0),
        e(-0.24, -0.08 + sw * 0.1, 0),
        e(-0.1, 0.04 + sw * 0.12, 0),
        e(0.08, 0.12 + sw * 0.1, 0),
        e(0.14, 0.08 + sw * 0.08, 0),
      ],
      ribbonSway: 0.72,
      runeGlow: glow * 1.12,
    };
  }

  if (pose === 'alert_hiss') {
    return {
      pelvisPosY: 0.245,
      pelvisPosZ: -0.02,
      pelvisRot: e(0.24, 0, 0),
      spineMidRot: e(-0.34, 0, 0),
      chestRot: e(0.22, 0, 0),
      neckRot: e(0.08, 0, 0),
      headRot: e(-0.14, 0, 0),
      frontLeftShoulderRot: e(0.36, 0.06, 0.08),
      frontLeftElbowRot: e(-0.48, 0, 0),
      frontLeftWristRot: e(0.12, 0, 0),
      frontRightShoulderRot: e(0.36, -0.06, -0.08),
      frontRightElbowRot: e(-0.48, 0, 0),
      frontRightWristRot: e(0.12, 0, 0),
      backLeftHipRot: e(-0.72, 0.04, 0.08),
      backLeftKneeRot: e(1.28, 0, 0),
      backLeftHockRot: e(-0.68, 0, 0),
      backLeftAnkleRot: e(0.12, 0, 0),
      backRightHipRot: e(-0.72, -0.04, -0.08),
      backRightKneeRot: e(1.28, 0, 0),
      backRightHockRot: e(-0.68, 0, 0),
      backRightAnkleRot: e(0.12, 0, 0),
      tailRot: [
        e(0.88, 0, 0),
        e(0.45, 0, 0),
        e(0.12, 0, 0),
        e(-0.14, 0, 0),
        e(-0.22, 0, 0),
        e(-0.12, 0, 0),
      ],
      ribbonSway: 0.9,
      runeGlow: 0.98,
    };
  }

  if (pose === 'play') {
    const bat = Math.sin(time * 7.2);
    return {
      pelvisPosY: 0.255,
      pelvisPosZ: -0.02,
      pelvisRot: e(0.24, bat * 0.08, 0),
      spineMidRot: e(0.14, -bat * 0.1, 0),
      chestRot: e(0.08, bat * 0.08, 0),
      neckRot: e(-0.42, 0, 0),
      headRot: e(0.08, bat * 0.14, bat * 0.08),
      frontLeftShoulderRot: e(-0.65 - Math.max(0, bat) * 0.42, 0.14, 0.08),
      frontLeftElbowRot: e(-0.42 + Math.max(0, bat) * 0.25, 0, 0),
      frontLeftWristRot: e(0.42, 0, 0),
      frontRightShoulderRot: e(0.32 - Math.max(0, -bat) * 0.35, -0.04, -0.04),
      frontRightElbowRot: e(-0.32, 0, 0),
      frontRightWristRot: e(0.0, 0, 0),
      backLeftHipRot: e(-0.74, 0.04, 0.04),
      backLeftKneeRot: e(1.36, 0, 0),
      backLeftHockRot: e(-0.72, 0, 0),
      backLeftAnkleRot: e(0.12, 0, 0),
      backRightHipRot: e(-0.74, -0.04, -0.04),
      backRightKneeRot: e(1.36, 0, 0),
      backRightHockRot: e(-0.72, 0, 0),
      backRightAnkleRot: e(0.12, 0, 0),
      tailRot: [
        e(0.62, bat * 0.28, 0),
        e(0.34, bat * 0.34, 0),
        e(0.12, -bat * 0.24, 0),
        e(-0.18, -bat * 0.3, 0),
        e(-0.22, -bat * 0.24, 0),
        e(-0.16, -bat * 0.18, 0),
      ],
      ribbonSway: 1.35,
      runeGlow: glow * 1.25,
    };
  }

  // sleep — peaceful curled loaf matching the Emprise reference sheet
  const slow = Math.sin(time * 1.2);
  return {
    pelvisPosY: 0.088 + slow * 0.004,
    pelvisPosZ: -0.04,
    pelvisRot: e(0.05, 0.14, 0),
    spineMidRot: e(0.08 + slow * 0.02, 0.22, 0),
    chestRot: e(0.1 + slow * 0.025, 0.26, 0),
    neckRot: e(0.28, 0.36, 0),
    headRot: e(0.24, 0.32, -0.14),
    frontLeftShoulderRot: e(0.9, 0.15, 0.14),
    frontLeftElbowRot: e(-1.72, 0, 0),
    frontLeftWristRot: e(0.76, 0, 0),
    frontRightShoulderRot: e(0.86, -0.12, -0.12),
    frontRightElbowRot: e(-1.66, 0, 0),
    frontRightWristRot: e(0.72, 0, 0),
    backLeftHipRot: e(-1.25, 0.22, 0.16),
    backLeftKneeRot: e(2.05, 0, 0),
    backLeftHockRot: e(-0.35, 0, 0),
    backLeftAnkleRot: e(0.12, 0, 0),
    backRightHipRot: e(-1.25, -0.22, -0.16),
    backRightKneeRot: e(2.05, 0, 0),
    backRightHockRot: e(-0.35, 0, 0),
    backRightAnkleRot: e(0.12, 0, 0),
    tailRot: [
      e(0.08, 0.56, 0),
      e(0.02, 0.52, 0),
      e(0.0, 0.44, 0),
      e(0.0, 0.38, 0),
      e(0.02, 0.32, 0),
      e(0.04, 0.26, 0),
    ],
    ribbonSway: 0.12,
    runeGlow: 0.58 + slow * 0.18,
  };
}

export function lerpEmprisePose(
  a: EmprisePoseSample,
  b: EmprisePoseSample,
  rawT: number
): EmprisePoseSample {
  const t = clamp01(rawT);
  return {
    pelvisPosY: lerp(a.pelvisPosY, b.pelvisPosY, t),
    pelvisPosZ: lerp(a.pelvisPosZ, b.pelvisPosZ, t),
    pelvisRot: lerpE(a.pelvisRot, b.pelvisRot, t),
    spineMidRot: lerpE(a.spineMidRot, b.spineMidRot, t),
    chestRot: lerpE(a.chestRot, b.chestRot, t),
    neckRot: lerpE(a.neckRot, b.neckRot, t),
    headRot: lerpE(a.headRot, b.headRot, t),
    frontLeftShoulderRot: lerpE(a.frontLeftShoulderRot, b.frontLeftShoulderRot, t),
    frontLeftElbowRot: lerpE(a.frontLeftElbowRot, b.frontLeftElbowRot, t),
    frontLeftWristRot: lerpE(a.frontLeftWristRot, b.frontLeftWristRot, t),
    frontRightShoulderRot: lerpE(a.frontRightShoulderRot, b.frontRightShoulderRot, t),
    frontRightElbowRot: lerpE(a.frontRightElbowRot, b.frontRightElbowRot, t),
    frontRightWristRot: lerpE(a.frontRightWristRot, b.frontRightWristRot, t),
    backLeftHipRot: lerpE(a.backLeftHipRot, b.backLeftHipRot, t),
    backLeftKneeRot: lerpE(a.backLeftKneeRot, b.backLeftKneeRot, t),
    backLeftHockRot: lerpE(a.backLeftHockRot, b.backLeftHockRot, t),
    backLeftAnkleRot: lerpE(a.backLeftAnkleRot, b.backLeftAnkleRot, t),
    backRightHipRot: lerpE(a.backRightHipRot, b.backRightHipRot, t),
    backRightKneeRot: lerpE(a.backRightKneeRot, b.backRightKneeRot, t),
    backRightHockRot: lerpE(a.backRightHockRot, b.backRightHockRot, t),
    backRightAnkleRot: lerpE(a.backRightAnkleRot, b.backRightAnkleRot, t),
    tailRot: [
      lerpE(a.tailRot[0], b.tailRot[0], t),
      lerpE(a.tailRot[1], b.tailRot[1], t),
      lerpE(a.tailRot[2], b.tailRot[2], t),
      lerpE(a.tailRot[3], b.tailRot[3], t),
      lerpE(a.tailRot[4], b.tailRot[4], t),
      lerpE(a.tailRot[5], b.tailRot[5], t),
    ],
    ribbonSway: lerp(a.ribbonSway, b.ribbonSway, t),
    runeGlow: lerp(a.runeGlow, b.runeGlow, t),
  };
}

/**
 * Pure feline facial expression sampler matching Emprise reference sheet:
 * curious, alert, happy, angry, sad — complete with ear flicks & natural blinking.
 */
export function sampleEmpriseExpression(
  expr: EmpriseExpression,
  time: number,
  isSleeping = false
): EmpriseExpressionParams {
  if (isSleeping) {
    return {
      upperLidLeft: 0.96,
      upperLidRight: 0.96,
      lowerLidSquint: 0.55,
      pupilWidth: 0.45,
      earLeftPitch: 0.14,
      earLeftRoll: 0.14,
      earRightPitch: 0.14,
      earRightRoll: -0.14,
      jawOpen: 0.0,
      headTiltZ: -0.06,
      headPitchX: 0.12,
    };
  }

  const blinkCycle = time % 5.2;
  const blink =
    blinkCycle > 4.98 && blinkCycle < 5.14
      ? Math.sin(((blinkCycle - 4.98) / 0.16) * Math.PI) * 0.92
      : 0;
  // Subtle independent feline ear twitch
  const earTwitch = Math.max(0, Math.sin(time * 3.8) * Math.sin(time * 0.7)) > 0.92 ? 0.14 : 0;

  if (expr === 'curious') {
    return {
      upperLidLeft: 0.16 + blink,
      upperLidRight: 0.16 + blink,
      lowerLidSquint: 0.14,
      pupilWidth: 0.62,
      earLeftPitch: 0.18 + earTwitch,
      earLeftRoll: -0.05,
      earRightPitch: 0.12,
      earRightRoll: 0.06,
      jawOpen: 0.0,
      headTiltZ: -0.12,
      headPitchX: -0.04,
    };
  }

  if (expr === 'alert') {
    return {
      upperLidLeft: 0.02 + blink * 0.3,
      upperLidRight: 0.02 + blink * 0.3,
      lowerLidSquint: 0.0,
      pupilWidth: 0.36, // Sharp narrow alert hunter slit
      earLeftPitch: 0.24,
      earLeftRoll: -0.1,
      earRightPitch: 0.24,
      earRightRoll: 0.1,
      jawOpen: 0.0,
      headTiltZ: 0.0,
      headPitchX: -0.1,
    };
  }

  if (expr === 'happy') {
    // Content slow-blink affectionate feline warmth
    return {
      upperLidLeft: 0.58 + blink * 0.35,
      upperLidRight: 0.58 + blink * 0.35,
      lowerLidSquint: 0.42,
      pupilWidth: 0.72,
      earLeftPitch: 0.06 + earTwitch * 0.5,
      earLeftRoll: 0.08,
      earRightPitch: 0.06,
      earRightRoll: -0.08,
      jawOpen: 0.0,
      headTiltZ: 0.08,
      headPitchX: -0.05,
    };
  }

  if (expr === 'angry') {
    // Flattened airplane ears, fierce narrowed golden glare, subtle hiss/parted jaw
    return {
      upperLidLeft: 0.4 + blink * 0.2,
      upperLidRight: 0.4 + blink * 0.2,
      lowerLidSquint: 0.46,
      pupilWidth: 0.24, // Razor-thin fierce slit
      earLeftPitch: -0.32,
      earLeftRoll: 0.72,
      earRightPitch: -0.32,
      earRightRoll: -0.72,
      jawOpen: 0.28,
      headTiltZ: 0.0,
      headPitchX: 0.14,
    };
  }

  // sad
  return {
    upperLidLeft: 0.46 + blink * 0.5,
    upperLidRight: 0.46 + blink * 0.5,
    lowerLidSquint: 0.18,
    pupilWidth: 0.78,
    earLeftPitch: -0.14,
    earLeftRoll: 0.42,
    earRightPitch: -0.14,
    earRightRoll: -0.42,
    jawOpen: 0.0,
    headTiltZ: -0.06,
    headPitchX: 0.18,
  };
}

export function lerpEmpriseExpression(
  a: EmpriseExpressionParams,
  b: EmpriseExpressionParams,
  rawT: number
): EmpriseExpressionParams {
  const t = clamp01(rawT);
  return {
    upperLidLeft: lerp(a.upperLidLeft, b.upperLidLeft, t),
    upperLidRight: lerp(a.upperLidRight, b.upperLidRight, t),
    lowerLidSquint: lerp(a.lowerLidSquint, b.lowerLidSquint, t),
    pupilWidth: lerp(a.pupilWidth, b.pupilWidth, t),
    earLeftPitch: lerp(a.earLeftPitch, b.earLeftPitch, t),
    earLeftRoll: lerp(a.earLeftRoll, b.earLeftRoll, t),
    earRightPitch: lerp(a.earRightPitch, b.earRightPitch, t),
    earRightRoll: lerp(a.earRightRoll, b.earRightRoll, t),
    jawOpen: lerp(a.jawOpen, b.jawOpen, t),
    headTiltZ: lerp(a.headTiltZ, b.headTiltZ, t),
    headPitchX: lerp(a.headPitchX, b.headPitchX, t),
  };
}
