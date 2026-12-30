export type KaelV2Pose =
  | 'idle'
  | 'walk'
  | 'run'
  | 'turn'
  | 'jump'
  | 'land'
  | 'weapon_ready'
  | 'attack_ready';

export interface EulerTriplet {
  x: number;
  y: number;
  z: number;
}

export interface KaelV2PoseSample {
  hipsPosY: number;
  hipsPosX: number;
  hipsPosZ: number;
  hipsRot: EulerTriplet;
  spineRot: EulerTriplet;
  chestRot: EulerTriplet;
  neckRot: EulerTriplet;
  headRot: EulerTriplet;
  leftClavicleRot: EulerTriplet;
  leftShoulderRot: EulerTriplet;
  leftElbowRot: EulerTriplet;
  leftWristRot: EulerTriplet;
  rightClavicleRot: EulerTriplet;
  rightShoulderRot: EulerTriplet;
  rightElbowRot: EulerTriplet;
  rightWristRot: EulerTriplet;
  leftHipRot: EulerTriplet;
  leftKneeRot: EulerTriplet;
  leftAnkleRot: EulerTriplet;
  rightHipRot: EulerTriplet;
  rightKneeRot: EulerTriplet;
  rightAnkleRot: EulerTriplet;
  chainSwayX: number;
  chainSwayZ: number;
  scarfWind: number;
  corruptionPulse: number;
  echoOffsetX: number;
  echoOffsetY: number;
  echoOffsetZ: number;
  echoOpacity: number;
}

const Z: EulerTriplet = { x: 0, y: 0, z: 0 };

function e(x: number, y: number, z: number): EulerTriplet {
  return { x, y, z };
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function lerpEuler(a: EulerTriplet, b: EulerTriplet, t: number): EulerTriplet {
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
 * Pure humanoid skeletal pose generator for Kael Veyron V2.
 * Coordinate convention: character faces +Z, +Y is up, +X is Kael's anatomical LEFT (corrupted shadow arm),
 * -X is Kael's anatomical RIGHT (regal steel sabre arm).
 */
export function sampleKaelV2Pose(pose: KaelV2Pose, time: number): KaelV2PoseSample {
  const breathe = Math.sin(time * 2.0);
  const pulseBase = 0.95 + Math.sin(time * 2.8) * 0.25 + Math.sin(time * 5.7) * 0.08;

  // Living shadow echo drifts subtly ahead fractionally on a slow uneven beat
  const echoCycle = Math.max(0, Math.sin(time * 0.92) * 0.8 + Math.sin(time * 2.13) * 0.25);

  if (pose === 'idle') {
    const shift = Math.sin(time * 0.95);
    return {
      hipsPosY: 0.945 + breathe * 0.008,
      hipsPosX: shift * 0.014,
      hipsPosZ: 0,
      hipsRot: e(0.02, -0.14 + shift * 0.025, shift * 0.018),
      spineRot: e(0.03 + breathe * 0.018, 0.08, -shift * 0.015),
      chestRot: e(0.02 + breathe * 0.022, 0.12, -shift * 0.012),
      neckRot: e(-0.02 - breathe * 0.01, -0.04, 0.02),
      headRot: e(-0.02 + Math.sin(time * 0.7) * 0.02, -0.08 + Math.sin(time * 0.55) * 0.06, -0.025),
      // Left corrupted arm (+X) hangs slightly forward, dangerous & poised
      leftClavicleRot: e(0.02, -0.04, 0.04),
      leftShoulderRot: e(0.14 + breathe * 0.03, 0.12, 0.2 + breathe * 0.02),
      leftElbowRot: e(-0.46 + Math.sin(time * 1.9) * 0.04, 0.08, 0),
      leftWristRot: e(-0.12, -0.16, -0.08),
      // Right steel sabre arm (-X) relaxed outward with blade angled away from thigh
      rightClavicleRot: e(0, 0.04, -0.03),
      rightShoulderRot: e(0.08 + breathe * 0.025, -0.1, -0.18 - breathe * 0.02),
      rightElbowRot: e(-0.34, -0.08, 0),
      rightWristRot: e(-0.22, 0.12, 0.06),
      // Subtle heroic wide-stance grounding
      leftHipRot: e(-0.12, 0.18, 0.07),
      leftKneeRot: e(0.16, 0, 0),
      leftAnkleRot: e(-0.04, -0.04, -0.05),
      rightHipRot: e(0.06, -0.16, -0.07),
      rightKneeRot: e(0.1, 0, 0),
      rightAnkleRot: e(-0.16, 0.04, 0.05),
      chainSwayX: Math.sin(time * 1.45) * 0.05,
      chainSwayZ: Math.sin(time * 1.05 + 0.6) * 0.035,
      scarfWind: 0.45 + Math.sin(time * 1.8) * 0.18,
      corruptionPulse: pulseBase,
      echoOffsetX: Math.sin(time * 0.8) * 0.04,
      echoOffsetY: 0.015,
      echoOffsetZ: 0.14 + echoCycle * 0.12,
      echoOpacity: 0.08 + echoCycle * 0.14,
    };
  }

  if (pose === 'walk') {
    const ph = time * 4.4;
    const s = Math.sin(ph);
    const c = Math.cos(ph);
    const bounce = Math.abs(Math.sin(ph)) * 0.042;
    return {
      hipsPosY: 0.91 + bounce,
      hipsPosX: s * 0.018,
      hipsPosZ: 0,
      hipsRot: e(0.04, s * 0.16, s * 0.035),
      spineRot: e(0.06, -s * 0.12, -s * 0.025),
      chestRot: e(0.05, -s * 0.14, -s * 0.02),
      neckRot: e(-0.04, s * 0.04, 0),
      headRot: e(-0.04, s * 0.06, 0),
      leftClavicleRot: e(0, -s * 0.06, 0.03),
      leftShoulderRot: e(-s * 0.42 + 0.08, 0.08, 0.16),
      leftElbowRot: e(-0.48 - Math.max(0, s) * 0.25, 0.06, 0),
      leftWristRot: e(-0.1, -0.1, -0.05),
      rightClavicleRot: e(0, s * 0.06, -0.03),
      rightShoulderRot: e(s * 0.36 + 0.06, -0.08, -0.18),
      rightElbowRot: e(-0.38 - Math.max(0, -s) * 0.22, -0.06, 0),
      rightWristRot: e(-0.24, 0.08, 0.08),
      leftHipRot: e(s * 0.56 - 0.04, 0.06, 0.04),
      leftKneeRot: e(Math.max(0, -c) * 0.68 + 0.06, 0, 0),
      leftAnkleRot: e(c * 0.18 - 0.04, 0, -0.03),
      rightHipRot: e(-s * 0.56 - 0.04, -0.06, -0.04),
      rightKneeRot: e(Math.max(0, c) * 0.68 + 0.06, 0, 0),
      rightAnkleRot: e(-c * 0.18 - 0.04, 0, 0.03),
      chainSwayX: Math.sin(ph - 0.5) * 0.18,
      chainSwayZ: c * 0.1,
      scarfWind: 0.95 + Math.sin(ph * 1.3) * 0.22,
      corruptionPulse: pulseBase * 1.08,
      echoOffsetX: -s * 0.03,
      echoOffsetY: 0.02,
      echoOffsetZ: 0.2 + echoCycle * 0.1,
      echoOpacity: 0.12 + echoCycle * 0.1,
    };
  }

  if (pose === 'run') {
    const ph = time * 8.4;
    const s = Math.sin(ph);
    const c = Math.cos(ph);
    const bounce = Math.abs(Math.sin(ph)) * 0.075;
    return {
      hipsPosY: 0.875 + bounce,
      hipsPosX: s * 0.025,
      hipsPosZ: 0.05,
      hipsRot: e(0.18, s * 0.24, s * 0.05),
      spineRot: e(0.18, -s * 0.18, -s * 0.03),
      chestRot: e(0.12, -s * 0.18, -s * 0.03),
      neckRot: e(-0.18, s * 0.06, 0),
      headRot: e(-0.16, s * 0.08, 0),
      leftClavicleRot: e(0.05, -s * 0.1, 0.06),
      leftShoulderRot: e(-s * 0.62 - 0.28, 0.12, 0.26),
      leftElbowRot: e(-0.92 + Math.max(0, -s) * 0.22, 0.1, 0),
      leftWristRot: e(-0.18, -0.2, -0.08),
      rightClavicleRot: e(0.04, s * 0.08, -0.05),
      rightShoulderRot: e(s * 0.52 - 0.34, -0.14, -0.28),
      rightElbowRot: e(-0.68 - Math.max(0, s) * 0.2, -0.1, 0),
      rightWristRot: e(-0.36, 0.18, 0.1),
      leftHipRot: e(s * 0.82 - 0.12, 0.05, 0.04),
      leftKneeRot: e(Math.max(0, -c) * 1.1 + 0.12, 0, 0),
      leftAnkleRot: e(c * 0.28 - 0.08, 0, -0.02),
      rightHipRot: e(-s * 0.82 - 0.12, -0.05, -0.04),
      rightKneeRot: e(Math.max(0, c) * 1.1 + 0.12, 0, 0),
      rightAnkleRot: e(-c * 0.28 - 0.08, 0, 0.02),
      chainSwayX: Math.sin(ph - 0.7) * 0.34 + 0.26,
      chainSwayZ: c * 0.16,
      scarfWind: 1.85 + Math.sin(ph * 1.1) * 0.35,
      corruptionPulse: pulseBase * 1.24,
      echoOffsetX: -s * 0.04,
      echoOffsetY: 0.03,
      echoOffsetZ: 0.28 + echoCycle * 0.14,
      echoOpacity: 0.16 + echoCycle * 0.12,
    };
  }

  if (pose === 'turn') {
    const sw = Math.sin(time * 2.2);
    return {
      hipsPosY: 0.905 + Math.abs(sw) * 0.015,
      hipsPosX: sw * 0.025,
      hipsPosZ: 0,
      hipsRot: e(0.06, sw * 0.32, sw * 0.05),
      spineRot: e(0.06, sw * 0.26, 0.03),
      chestRot: e(0.05, sw * 0.34, 0.02),
      neckRot: e(-0.02, sw * 0.2, 0),
      headRot: e(-0.03, sw * 0.28, -sw * 0.05),
      leftClavicleRot: e(0, 0.06, 0.05),
      leftShoulderRot: e(0.24, 0.18 + sw * 0.2, 0.28),
      leftElbowRot: e(-0.76, 0.12, 0),
      leftWristRot: e(-0.18, -0.22, -0.06),
      rightClavicleRot: e(0, -0.06, -0.04),
      rightShoulderRot: e(0.18, -0.18 + sw * 0.18, -0.28),
      rightElbowRot: e(-0.62, -0.1, 0),
      rightWristRot: e(-0.28, 0.16, 0.08),
      leftHipRot: e(-0.24, 0.22 + sw * 0.14, 0.1),
      leftKneeRot: e(0.32, 0, 0),
      leftAnkleRot: e(-0.08, -0.05, -0.06),
      rightHipRot: e(0.12, -0.22 + sw * 0.12, -0.1),
      rightKneeRot: e(0.22, 0, 0),
      rightAnkleRot: e(-0.34, 0.05, 0.06),
      chainSwayX: Math.sin(time * 2.2 - 0.5) * 0.16,
      chainSwayZ: Math.cos(time * 2.2) * 0.22,
      scarfWind: 1.25 + Math.abs(sw) * 0.45,
      corruptionPulse: pulseBase * 1.12,
      echoOffsetX: -sw * 0.16,
      echoOffsetY: 0.02,
      echoOffsetZ: 0.16,
      echoOpacity: 0.18,
    };
  }

  if (pose === 'jump') {
    const hover = Math.sin(time * 3.0) * 0.035;
    return {
      hipsPosY: 1.14 + hover,
      hipsPosX: 0,
      hipsPosZ: -0.02,
      hipsRot: e(-0.12, -0.12, 0.04),
      spineRot: e(0.14, 0.08, 0),
      chestRot: e(0.12, 0.1, 0),
      neckRot: e(-0.1, -0.06, 0),
      headRot: e(-0.06, -0.08, 0),
      leftClavicleRot: e(0.06, 0, 0.08),
      leftShoulderRot: e(-0.55, 0.24, 0.56),
      leftElbowRot: e(-0.92, 0.1, 0),
      leftWristRot: e(-0.2, -0.25, -0.1),
      rightClavicleRot: e(0.04, 0, -0.06),
      rightShoulderRot: e(-0.38, -0.24, -0.58),
      rightElbowRot: e(-0.62, -0.12, 0),
      rightWristRot: e(-0.32, 0.16, 0.1),
      leftHipRot: e(-0.88, 0.14, 0.12),
      leftKneeRot: e(1.26, 0, 0),
      leftAnkleRot: e(0.32, 0, -0.05),
      rightHipRot: e(0.28, -0.14, -0.08),
      rightKneeRot: e(0.66, 0, 0),
      rightAnkleRot: e(0.38, 0, 0.05),
      chainSwayX: 0.42 + Math.sin(time * 4.0) * 0.08,
      chainSwayZ: 0.12,
      scarfWind: 2.0 + Math.sin(time * 3.5) * 0.25,
      corruptionPulse: pulseBase * 1.28,
      echoOffsetX: 0.02,
      echoOffsetY: -0.14,
      echoOffsetZ: 0.16,
      echoOpacity: 0.2,
    };
  }

  if (pose === 'land') {
    return {
      hipsPosY: 0.78 + breathe * 0.008,
      hipsPosX: 0,
      hipsPosZ: 0.06,
      hipsRot: e(0.28, -0.12, 0),
      spineRot: e(0.24, 0.08, 0),
      chestRot: e(0.18, 0.06, 0),
      neckRot: e(-0.24, -0.04, 0),
      headRot: e(-0.22, -0.06, 0),
      leftClavicleRot: e(0.08, 0, 0.04),
      leftShoulderRot: e(0.55, 0.22, 0.42),
      leftElbowRot: e(-0.98, 0.15, 0),
      leftWristRot: e(-0.18, -0.2, -0.1),
      rightClavicleRot: e(0.06, 0, -0.04),
      rightShoulderRot: e(0.42, -0.2, -0.44),
      rightElbowRot: e(-0.74, -0.14, 0),
      rightWristRot: e(-0.34, 0.14, 0.1),
      leftHipRot: e(-0.76, 0.2, 0.14),
      leftKneeRot: e(1.06, 0, 0),
      leftAnkleRot: e(-0.3, -0.05, -0.08),
      rightHipRot: e(-0.42, -0.22, -0.14),
      rightKneeRot: e(0.92, 0, 0),
      rightAnkleRot: e(-0.5, 0.05, 0.08),
      chainSwayX: -0.22,
      chainSwayZ: 0.08,
      scarfWind: 1.4,
      corruptionPulse: pulseBase * 1.18,
      echoOffsetX: 0,
      echoOffsetY: 0.08,
      echoOffsetZ: 0.18,
      echoOpacity: 0.16,
    };
  }

  if (pose === 'weapon_ready') {
    return {
      hipsPosY: 0.905 + breathe * 0.008,
      hipsPosX: -0.015,
      hipsPosZ: 0,
      hipsRot: e(0.06, -0.28, 0.02),
      spineRot: e(0.08 + breathe * 0.015, 0.14, 0),
      chestRot: e(0.06 + breathe * 0.018, 0.18, 0),
      neckRot: e(-0.06, -0.08, 0),
      headRot: e(-0.04, -0.12, -0.02),
      leftClavicleRot: e(0.06, 0.12, 0.04),
      leftShoulderRot: e(-0.48 + breathe * 0.025, 0.26, 0.28),
      leftElbowRot: e(-1.12, 0.2, 0),
      leftWristRot: e(-0.18, -0.35, -0.12),
      rightClavicleRot: e(0.04, -0.12, -0.04),
      rightShoulderRot: e(-0.24 + breathe * 0.02, -0.32, -0.36),
      rightElbowRot: e(-0.78, -0.18, 0),
      rightWristRot: e(-0.42, 0.24, 0.1),
      leftHipRot: e(-0.34, 0.28, 0.1),
      leftKneeRot: e(0.38, 0, 0),
      leftAnkleRot: e(-0.04, -0.06, -0.06),
      rightHipRot: e(0.18, -0.26, -0.1),
      rightKneeRot: e(0.24, 0, 0),
      rightAnkleRot: e(-0.42, 0.06, 0.06),
      chainSwayX: Math.sin(time * 2.1) * 0.08,
      chainSwayZ: Math.cos(time * 1.7) * 0.05,
      scarfWind: 0.92 + Math.sin(time * 2.4) * 0.22,
      corruptionPulse: pulseBase * 1.25,
      echoOffsetX: 0.03,
      echoOffsetY: 0.015,
      echoOffsetZ: 0.18 + echoCycle * 0.08,
      echoOpacity: 0.15 + echoCycle * 0.12,
    };
  }

  // attack_ready — coiled predator dual-blade stance
  const coil = Math.sin(time * 3.1) * 0.022;
  return {
    hipsPosY: 0.835 + coil,
    hipsPosX: -0.02,
    hipsPosZ: 0.04,
    hipsRot: e(0.14, -0.46, 0.03),
    spineRot: e(0.16, 0.22, 0.02),
    chestRot: e(0.12, 0.28, 0.03),
    neckRot: e(-0.1, -0.12, 0),
    headRot: e(-0.08, -0.16 + Math.sin(time * 1.3) * 0.03, -0.04),
    // Corrupted left shadow arm cocked forward-high across chest guard
    leftClavicleRot: e(0.08, 0.18, 0.06),
    leftShoulderRot: e(-0.82 + coil, 0.36, 0.38),
    leftElbowRot: e(-1.32, 0.24, 0),
    leftWristRot: e(-0.24, -0.42, -0.14),
    // Right steel sabre drawn back low-outward ready to slash across
    rightClavicleRot: e(0.04, -0.18, -0.06),
    rightShoulderRot: e(0.32 - coil, -0.52, -0.58),
    rightElbowRot: e(-0.86, -0.22, 0),
    rightWristRot: e(-0.48, 0.32, 0.12),
    // Deep balanced lunge
    leftHipRot: e(-0.56, 0.36, 0.12),
    leftKneeRot: e(0.68, 0, 0),
    leftAnkleRot: e(-0.12, -0.06, -0.08),
    rightHipRot: e(0.34, -0.34, -0.12),
    rightKneeRot: e(0.42, 0, 0),
    rightAnkleRot: e(-0.76, 0.06, 0.08),
    chainSwayX: 0.14 + Math.sin(time * 2.9) * 0.08,
    chainSwayZ: Math.cos(time * 2.3) * 0.08,
    scarfWind: 1.55 + Math.sin(time * 3.1) * 0.32,
    corruptionPulse: pulseBase * 1.4,
    echoOffsetX: -0.04,
    echoOffsetY: 0.02,
    echoOffsetZ: 0.28 + echoCycle * 0.12,
    echoOpacity: 0.22 + echoCycle * 0.12,
  };
}

export function lerpKaelV2Pose(
  a: KaelV2PoseSample,
  b: KaelV2PoseSample,
  rawT: number
): KaelV2PoseSample {
  const t = clamp01(rawT);
  return {
    hipsPosY: lerp(a.hipsPosY, b.hipsPosY, t),
    hipsPosX: lerp(a.hipsPosX, b.hipsPosX, t),
    hipsPosZ: lerp(a.hipsPosZ, b.hipsPosZ, t),
    hipsRot: lerpEuler(a.hipsRot, b.hipsRot, t),
    spineRot: lerpEuler(a.spineRot, b.spineRot, t),
    chestRot: lerpEuler(a.chestRot, b.chestRot, t),
    neckRot: lerpEuler(a.neckRot, b.neckRot, t),
    headRot: lerpEuler(a.headRot, b.headRot, t),
    leftClavicleRot: lerpEuler(a.leftClavicleRot, b.leftClavicleRot, t),
    leftShoulderRot: lerpEuler(a.leftShoulderRot, b.leftShoulderRot, t),
    leftElbowRot: lerpEuler(a.leftElbowRot, b.leftElbowRot, t),
    leftWristRot: lerpEuler(a.leftWristRot, b.leftWristRot, t),
    rightClavicleRot: lerpEuler(a.rightClavicleRot, b.rightClavicleRot, t),
    rightShoulderRot: lerpEuler(a.rightShoulderRot, b.rightShoulderRot, t),
    rightElbowRot: lerpEuler(a.rightElbowRot, b.rightElbowRot, t),
    rightWristRot: lerpEuler(a.rightWristRot, b.rightWristRot, t),
    leftHipRot: lerpEuler(a.leftHipRot, b.leftHipRot, t),
    leftKneeRot: lerpEuler(a.leftKneeRot, b.leftKneeRot, t),
    leftAnkleRot: lerpEuler(a.leftAnkleRot, b.leftAnkleRot, t),
    rightHipRot: lerpEuler(a.rightHipRot, b.rightHipRot, t),
    rightKneeRot: lerpEuler(a.rightKneeRot, b.rightKneeRot, t),
    rightAnkleRot: lerpEuler(a.rightAnkleRot, b.rightAnkleRot, t),
    chainSwayX: lerp(a.chainSwayX, b.chainSwayX, t),
    chainSwayZ: lerp(a.chainSwayZ, b.chainSwayZ, t),
    scarfWind: lerp(a.scarfWind, b.scarfWind, t),
    corruptionPulse: lerp(a.corruptionPulse, b.corruptionPulse, t),
    echoOffsetX: lerp(a.echoOffsetX, b.echoOffsetX, t),
    echoOffsetY: lerp(a.echoOffsetY, b.echoOffsetY, t),
    echoOffsetZ: lerp(a.echoOffsetZ, b.echoOffsetZ, t),
    echoOpacity: lerp(a.echoOpacity, b.echoOpacity, t),
  };
}

export const KAEL_V2_ZERO_EULER: EulerTriplet = Z;

export type KaelV2Expression = 'neutral' | 'smirk' | 'mocking' | 'serious' | 'battle';

export interface KaelV2ExpressionParams {
  browLeftY: number;
  browRightY: number;
  browLeftTilt: number;
  browRightTilt: number;
  browPinch: number;
  upperLidLeft: number;
  upperLidRight: number;
  lowerLidSquint: number;
  gazeX: number;
  gazeY: number;
  mouthCornerLeftY: number;
  mouthCornerRightY: number;
  mouthWidth: number;
  mouthPart: number;
  mouthCurveBias: number;
  headTiltZ: number;
  headPitchX: number;
}

function lerpNum(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/**
 * Pure facial expression controller for Kael Veyron V2.
 * Character faces +Z; +X is Kael's anatomical LEFT, -X is Kael's anatomical RIGHT.
 * Positive brow tilt raises outer brow downward-inward (fierce/confident); negative tilts gently.
 */
export function sampleKaelV2Expression(
  expr: KaelV2Expression,
  time: number
): KaelV2ExpressionParams {
  // Subtle natural living blink every ~4.6 seconds (quick clean closure)
  const blinkPhase = time % 4.6;
  const blink = blinkPhase > 4.38 && blinkPhase < 4.54
    ? Math.sin(((blinkPhase - 4.38) / 0.16) * Math.PI) * 0.85
    : 0;
  const micro = Math.sin(time * 1.15) * 0.0012;

  if (expr === 'neutral') {
    // Calm, composed, supreme confidence — subtly hooded steady gaze, effortless poise
    return {
      browLeftY: micro,
      browRightY: micro,
      browLeftTilt: 0.14,
      browRightTilt: -0.14,
      browPinch: 0.0024,
      upperLidLeft: 0.3 + blink,
      upperLidRight: 0.3 + blink,
      lowerLidSquint: 0.2,
      gazeX: Math.sin(time * 0.45) * 0.012,
      gazeY: -0.02,
      mouthCornerLeftY: 0.0014,
      mouthCornerRightY: 0.0002,
      mouthWidth: 1.0,
      mouthPart: 0.0,
      mouthCurveBias: 0.0004,
      headTiltZ: -0.018,
      headPitchX: -0.025,
    };
  }

  if (expr === 'smirk') {
    // Subtle arrogant half-smirk: restrained sharp unilateral lift, cool hooded gaze
    return {
      browLeftY: 0.0022 + micro,
      browRightY: -0.0024 + micro,
      browLeftTilt: 0.08,
      browRightTilt: -0.19,
      browPinch: 0.003,
      upperLidLeft: 0.36 + blink,
      upperLidRight: 0.33 + blink,
      lowerLidSquint: 0.3,
      gazeX: -0.018,
      gazeY: -0.025,
      mouthCornerLeftY: 0.005,
      mouthCornerRightY: -0.0014,
      mouthWidth: 1.03,
      mouthPart: 0.0,
      mouthCurveBias: 0.0012,
      headTiltZ: -0.04,
      headPitchX: -0.04,
    };
  }

  if (expr === 'mocking') {
    // One brow distinctly raised in cool amusement over a weaker opponent (restrained, never goofy)
    return {
      browLeftY: 0.0076 + micro,
      browRightY: -0.0036 + micro,
      browLeftTilt: -0.1,
      browRightTilt: -0.22,
      browPinch: 0.0022,
      upperLidLeft: 0.24 + blink,
      upperLidRight: 0.4 + blink,
      lowerLidSquint: 0.38,
      gazeX: 0.042,
      gazeY: -0.03,
      mouthCornerLeftY: 0.0064,
      mouthCornerRightY: -0.0022,
      mouthWidth: 1.05,
      mouthPart: 0.0008,
      mouthCurveBias: 0.0022,
      headTiltZ: 0.055,
      headPitchX: -0.045,
    };
  }

  if (expr === 'serious') {
    // Intimidating, sharply focused, deeply calculating gaze
    return {
      browLeftY: -0.0058 + micro * 0.5,
      browRightY: -0.0058 + micro * 0.5,
      browLeftTilt: 0.22,
      browRightTilt: -0.22,
      browPinch: 0.005,
      upperLidLeft: 0.38 + blink * 0.6,
      upperLidRight: 0.38 + blink * 0.6,
      lowerLidSquint: 0.42,
      gazeX: 0.0,
      gazeY: -0.01,
      mouthCornerLeftY: -0.0026,
      mouthCornerRightY: -0.0026,
      mouthWidth: 0.96,
      mouthPart: 0.0,
      mouthCurveBias: -0.0015,
      headTiltZ: 0.0,
      headPitchX: 0.06,
    };
  }

  // battle — controlled lethal aggression without exaggerated yelling/anger
  return {
    browLeftY: -0.0076 + micro * 0.4,
    browRightY: -0.0076 + micro * 0.4,
    browLeftTilt: 0.28,
    browRightTilt: -0.28,
    browPinch: 0.0068,
    upperLidLeft: 0.26 + blink * 0.3,
    upperLidRight: 0.26 + blink * 0.3,
    lowerLidSquint: 0.54,
    gazeX: 0.0,
    gazeY: 0.02,
    mouthCornerLeftY: -0.0038,
    mouthCornerRightY: -0.0014,
    mouthWidth: 1.08,
    mouthPart: 0.0056,
    mouthCurveBias: -0.0018,
    headTiltZ: -0.025,
    headPitchX: 0.085,
  };
}

export function lerpKaelV2Expression(
  a: KaelV2ExpressionParams,
  b: KaelV2ExpressionParams,
  rawT: number
): KaelV2ExpressionParams {
  const t = clamp01(rawT);
  return {
    browLeftY: lerpNum(a.browLeftY, b.browLeftY, t),
    browRightY: lerpNum(a.browRightY, b.browRightY, t),
    browLeftTilt: lerpNum(a.browLeftTilt, b.browLeftTilt, t),
    browRightTilt: lerpNum(a.browRightTilt, b.browRightTilt, t),
    browPinch: lerpNum(a.browPinch, b.browPinch, t),
    upperLidLeft: lerpNum(a.upperLidLeft, b.upperLidLeft, t),
    upperLidRight: lerpNum(a.upperLidRight, b.upperLidRight, t),
    lowerLidSquint: lerpNum(a.lowerLidSquint, b.lowerLidSquint, t),
    gazeX: lerpNum(a.gazeX, b.gazeX, t),
    gazeY: lerpNum(a.gazeY, b.gazeY, t),
    mouthCornerLeftY: lerpNum(a.mouthCornerLeftY, b.mouthCornerLeftY, t),
    mouthCornerRightY: lerpNum(a.mouthCornerRightY, b.mouthCornerRightY, t),
    mouthWidth: lerpNum(a.mouthWidth, b.mouthWidth, t),
    mouthPart: lerpNum(a.mouthPart, b.mouthPart, t),
    mouthCurveBias: lerpNum(a.mouthCurveBias, b.mouthCurveBias, t),
    headTiltZ: lerpNum(a.headTiltZ, b.headTiltZ, t),
    headPitchX: lerpNum(a.headPitchX, b.headPitchX, t),
  };
}
