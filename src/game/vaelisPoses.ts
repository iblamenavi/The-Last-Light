export type VaelisPose =
  | 'idle'
  | 'walk'
  | 'run'
  | 'turn'
  | 'jump'
  | 'land'
  | 'staff_hold'
  | 'prep'
  | 'bolt'
  | 'gravity'
  | 'rift'
  | 'timelock'
  | 'astral'
  | 'hurt';

export type VaelisExpression =
  | 'composed'
  | 'observant'
  | 'smirk'
  | 'focused'
  | 'strained';

export type VaelisMagic =
  | 'none'
  | 'arcane_bolt'
  | 'gravity_shift'
  | 'rift_gate'
  | 'time_lock'
  | 'astral_sight';

export interface VaelisEuler {
  x: number;
  y: number;
  z: number;
}

export interface VaelisPoseSample {
  hipsPosY: number;
  hipsPosX: number;
  hipsPosZ: number;
  hipsRot: VaelisEuler;
  spineRot: VaelisEuler;
  chestRot: VaelisEuler;
  neckRot: VaelisEuler;
  headRot: VaelisEuler;
  leftClavicleRot: VaelisEuler;
  leftShoulderRot: VaelisEuler;
  leftElbowRot: VaelisEuler;
  leftWristRot: VaelisEuler;
  rightClavicleRot: VaelisEuler;
  rightShoulderRot: VaelisEuler;
  rightElbowRot: VaelisEuler;
  rightWristRot: VaelisEuler;
  leftHipRot: VaelisEuler;
  leftKneeRot: VaelisEuler;
  leftAnkleRot: VaelisEuler;
  rightHipRot: VaelisEuler;
  rightKneeRot: VaelisEuler;
  rightAnkleRot: VaelisEuler;
  coatSpread: number;
  coatBillow: number;
  /** Target floating position for the ancient spellbook relative to Vaelis root */
  bookX: number;
  bookY: number;
  bookZ: number;
  bookRotX: number;
  bookRotY: number;
  bookOpen: number;
  staffEnergy: number;
}

export interface VaelisExpressionParams {
  browLeftY: number;
  browRightY: number;
  browLeftTilt: number;
  browRightTilt: number;
  upperLidDrop: number;
  lowerLidLift: number;
  mouthSkew: number;
  mouthCurve: number;
  mouthOpen: number;
  eyeFocusScale: number;
  headBiasX: number;
  headBiasZ: number;
}

export const ALL_VAELIS_POSES: readonly VaelisPose[] = [
  'idle',
  'walk',
  'run',
  'turn',
  'jump',
  'land',
  'staff_hold',
  'prep',
  'bolt',
  'gravity',
  'rift',
  'timelock',
  'astral',
  'hurt',
];

export const ALL_VAELIS_EXPRESSIONS: readonly VaelisExpression[] = [
  'composed',
  'observant',
  'smirk',
  'focused',
  'strained',
];

export const ALL_VAELIS_MAGIC: readonly VaelisMagic[] = [
  'none',
  'arcane_bolt',
  'gravity_shift',
  'rift_gate',
  'time_lock',
  'astral_sight',
];

function e(x: number, y: number, z: number): VaelisEuler {
  return { x, y, z };
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function lerpEuler(a: VaelisEuler, b: VaelisEuler, t: number): VaelisEuler {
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
 * Pure humanoid skeletal pose + floating spellbook orbit generator for Vaelis, The Arcane Mage.
 * Coordinate convention: character faces +Z, +Y is up,
 * -X is Vaelis's anatomical RIGHT (holds Arcane Staff),
 * +X is Vaelis's anatomical LEFT (casting gesture hand & floating spellbook side).
 */
export function sampleVaelisPose(pose: VaelisPose, time: number): VaelisPoseSample {
  const breathe = Math.sin(time * 1.75);
  const floatWave = Math.sin(time * 1.45);
  const drift = Math.sin(time * 0.9);

  if (pose === 'walk') {
    const ph = time * 4.5;
    const s = Math.sin(ph);
    const c = Math.cos(ph);
    const lift = Math.abs(s);
    return {
      hipsPosY: 0.96 + lift * 0.03,
      hipsPosX: c * 0.018,
      hipsPosZ: 0,
      hipsRot: e(0.03, -s * 0.09, c * 0.03),
      spineRot: e(0.05, s * 0.05, -c * 0.02),
      chestRot: e(0.03, s * 0.08, -c * 0.018),
      neckRot: e(-0.03, -s * 0.03, 0),
      headRot: e(-0.02, -s * 0.05, 0),
      // Left casting hand swings calmly
      leftClavicleRot: e(0, 0, 0.02),
      leftShoulderRot: e(s * 0.3, 0.06, 0.14),
      leftElbowRot: e(-0.28 - Math.max(0, -s) * 0.18, 0, 0),
      leftWristRot: e(0, 0, 0),
      // Right staff hand keeps staff poised diagonally upright
      rightClavicleRot: e(0, 0, -0.02),
      rightShoulderRot: e(-0.18 + s * 0.1, -0.08, -0.18),
      rightElbowRot: e(-0.56 + c * 0.06, -0.06, 0),
      rightWristRot: e(0.14, 0, 0),
      leftHipRot: e(-s * 0.42, 0.04, 0.03),
      leftKneeRot: e(Math.max(0, s) * 0.56 + 0.06, 0, 0),
      leftAnkleRot: e(s * 0.1, 0, 0),
      rightHipRot: e(s * 0.42, -0.04, -0.03),
      rightKneeRot: e(Math.max(0, -s) * 0.56 + 0.06, 0, 0),
      rightAnkleRot: e(-s * 0.1, 0, 0),
      coatSpread: 0.14 + lift * 0.08,
      coatBillow: 0.24 + lift * 0.12,
      bookX: 0.56,
      bookY: 1.44 + Math.sin(ph * 0.5) * 0.045,
      bookZ: -0.18,
      bookRotX: 0.18,
      bookRotY: -0.35 + c * 0.08,
      bookOpen: 0.58,
      staffEnergy: 0.55,
    };
  }

  if (pose === 'run') {
    const ph = time * 8.6;
    const s = Math.sin(ph);
    const c = Math.cos(ph);
    return {
      hipsPosY: 0.93 + Math.abs(s) * 0.072,
      hipsPosX: c * 0.024,
      hipsPosZ: 0.04,
      hipsRot: e(0.15, -s * 0.15, c * 0.045),
      spineRot: e(0.14, s * 0.1, -c * 0.035),
      chestRot: e(0.1, s * 0.12, -c * 0.028),
      neckRot: e(-0.14, -s * 0.06, 0),
      headRot: e(-0.1, -s * 0.07, 0),
      leftClavicleRot: e(0.02, 0.04, 0.04),
      leftShoulderRot: e(s * 0.68, 0.08, 0.18),
      leftElbowRot: e(-0.86 - Math.max(0, -s) * 0.22, 0, 0),
      leftWristRot: e(0, 0, 0),
      rightClavicleRot: e(0.04, -0.04, -0.04),
      rightShoulderRot: e(0.28 + s * 0.14, -0.14, -0.26),
      rightElbowRot: e(-0.68, -0.08, 0),
      rightWristRot: e(0.28, 0, 0),
      leftHipRot: e(-s * 0.78 - 0.1, 0.04, 0.04),
      leftKneeRot: e(Math.max(0, -c) * 0.94 + 0.2, 0, 0),
      leftAnkleRot: e(s * 0.18, 0, 0),
      rightHipRot: e(s * 0.78 - 0.1, -0.04, -0.04),
      rightKneeRot: e(Math.max(0, c) * 0.94 + 0.2, 0, 0),
      rightAnkleRot: e(-s * 0.18, 0, 0),
      coatSpread: 0.28,
      coatBillow: 0.62 + Math.abs(c) * 0.14,
      bookX: 0.64,
      bookY: 1.48 + floatWave * 0.05,
      bookZ: -0.34,
      bookRotX: 0.34,
      bookRotY: -0.22,
      bookOpen: 0.35,
      staffEnergy: 0.78,
    };
  }

  if (pose === 'turn') {
    const sw = Math.sin(time * 2.1);
    return {
      hipsPosY: 0.955,
      hipsPosX: sw * 0.02,
      hipsPosZ: 0,
      hipsRot: e(0.02, sw * 0.36, 0),
      spineRot: e(0.02, sw * 0.24, 0),
      chestRot: e(0.02, sw * 0.26, 0),
      neckRot: e(-0.02, sw * 0.14, 0),
      headRot: e(0, sw * 0.22, 0),
      leftClavicleRot: e(0, 0, 0.02),
      leftShoulderRot: e(0.08, 0.18, 0.22),
      leftElbowRot: e(-0.42, 0.08, 0),
      leftWristRot: e(0, -0.1, 0),
      rightClavicleRot: e(0, 0, -0.02),
      rightShoulderRot: e(-0.24, -0.16, -0.22),
      rightElbowRot: e(-0.62, -0.08, 0),
      rightWristRot: e(0.18, 0, 0),
      leftHipRot: e(-0.12, 0.22, 0.06),
      leftKneeRot: e(0.18, 0, 0),
      leftAnkleRot: e(-0.06, -0.08, -0.04),
      rightHipRot: e(0.1, -0.16, -0.06),
      rightKneeRot: e(0.14, 0, 0),
      rightAnkleRot: e(-0.16, 0.06, 0.04),
      coatSpread: 0.18 + Math.abs(sw) * 0.14,
      coatBillow: 0.22 + Math.abs(sw) * 0.24,
      bookX: 0.54 + sw * 0.12,
      bookY: 1.46 + floatWave * 0.05,
      bookZ: -0.12 + sw * 0.1,
      bookRotX: 0.16,
      bookRotY: -0.45 - sw * 0.35,
      bookOpen: 0.72,
      staffEnergy: 0.62,
    };
  }

  if (pose === 'jump') {
    return {
      hipsPosY: 1.2 + Math.sin(time * 2.2) * 0.04,
      hipsPosX: 0,
      hipsPosZ: 0.02,
      hipsRot: e(-0.05, 0.08, 0),
      spineRot: e(-0.08, -0.04, 0),
      chestRot: e(-0.06, -0.06, 0),
      neckRot: e(0.05, 0.02, 0),
      headRot: e(0.05, 0, 0),
      leftClavicleRot: e(-0.04, 0, 0.08),
      leftShoulderRot: e(-0.56, 0.18, 0.42),
      leftElbowRot: e(-0.58, 0, 0),
      leftWristRot: e(0.22, 0, 0),
      rightClavicleRot: e(-0.04, 0, -0.08),
      rightShoulderRot: e(-0.74, -0.18, -0.36),
      rightElbowRot: e(-0.46, 0, 0),
      rightWristRot: e(0.2, 0, 0),
      leftHipRot: e(-0.62, 0.08, 0.08),
      leftKneeRot: e(0.9, 0, 0),
      leftAnkleRot: e(0.32, 0, 0),
      rightHipRot: e(0.16, -0.06, -0.08),
      rightKneeRot: e(0.56, 0, 0),
      rightAnkleRot: e(0.36, 0, 0),
      coatSpread: 0.34,
      coatBillow: 0.54,
      bookX: 0.62,
      bookY: 1.72 + floatWave * 0.06,
      bookZ: -0.2,
      bookRotX: 0.24,
      bookRotY: -0.3,
      bookOpen: 0.82,
      staffEnergy: 0.92,
    };
  }

  if (pose === 'land') {
    return {
      hipsPosY: 0.8 + breathe * 0.008,
      hipsPosX: 0,
      hipsPosZ: 0.05,
      hipsRot: e(0.2, -0.06, 0),
      spineRot: e(0.2, 0.04, 0),
      chestRot: e(0.14, 0.06, 0),
      neckRot: e(-0.2, 0, 0),
      headRot: e(-0.16, 0.04, 0),
      leftClavicleRot: e(0.05, 0, 0.05),
      leftShoulderRot: e(-0.32, 0.16, 0.3),
      leftElbowRot: e(-0.78, 0, 0),
      leftWristRot: e(0.18, 0, 0),
      rightClavicleRot: e(0.05, 0, -0.05),
      rightShoulderRot: e(-0.22, -0.18, -0.3),
      rightElbowRot: e(-0.68, 0, 0),
      rightWristRot: e(0.22, 0, 0),
      leftHipRot: e(-0.68, 0.16, 0.1),
      leftKneeRot: e(1.02, 0, 0),
      leftAnkleRot: e(-0.32, 0, -0.05),
      rightHipRot: e(-0.48, -0.14, -0.1),
      rightKneeRot: e(0.88, 0, 0),
      rightAnkleRot: e(-0.36, 0, 0.05),
      coatSpread: 0.26,
      coatBillow: 0.34,
      bookX: 0.56,
      bookY: 1.26,
      bookZ: -0.14,
      bookRotX: 0.18,
      bookRotY: -0.4,
      bookOpen: 0.65,
      staffEnergy: 0.6,
    };
  }

  if (pose === 'staff_hold') {
    return {
      hipsPosY: 0.96 + breathe * 0.008,
      hipsPosX: -0.012,
      hipsPosZ: 0,
      hipsRot: e(0.01, -0.12, 0),
      spineRot: e(0.01, 0.06, 0),
      chestRot: e(0.0, 0.1, 0),
      neckRot: e(-0.01, -0.04, 0),
      headRot: e(-0.02, -0.06, 0.02),
      leftClavicleRot: e(0, 0, 0.02),
      leftShoulderRot: e(-0.18, 0.38, 0.2),
      leftElbowRot: e(-0.96, 0.22, 0),
      leftWristRot: e(0.18, 0, 0),
      // Right arm plants staff firmly beside right shoulder
      rightClavicleRot: e(0, 0, -0.04),
      rightShoulderRot: e(-0.38, -0.14, -0.26),
      rightElbowRot: e(-0.68, -0.08, 0),
      rightWristRot: e(0.26, 0, 0),
      leftHipRot: e(-0.1, 0.16, 0.06),
      leftKneeRot: e(0.12, 0, 0),
      leftAnkleRot: e(-0.02, -0.04, -0.04),
      rightHipRot: e(0.04, -0.14, -0.06),
      rightKneeRot: e(0.08, 0, 0),
      rightAnkleRot: e(-0.12, 0.04, 0.04),
      coatSpread: 0.1,
      coatBillow: 0.12 + breathe * 0.03,
      bookX: 0.48,
      bookY: 1.46 + floatWave * 0.05,
      bookZ: 0.06,
      bookRotX: 0.28,
      bookRotY: -0.52,
      bookOpen: 0.94,
      staffEnergy: 0.9,
    };
  }

  if (pose === 'prep') {
    const p = Math.sin(time * 3.0);
    return {
      hipsPosY: 0.93 + p * 0.01,
      hipsPosX: 0.018,
      hipsPosZ: -0.02,
      hipsRot: e(0.04, -0.28, 0),
      spineRot: e(0.05, 0.16, 0),
      chestRot: e(0.04, 0.22, 0),
      neckRot: e(-0.06, -0.1, 0),
      headRot: e(-0.04, -0.14, 0),
      // Left hand hovers over open floating spellbook drawing runes
      leftClavicleRot: e(-0.02, 0, 0.06),
      leftShoulderRot: e(-0.76 + p * 0.05, 0.26, 0.34),
      leftElbowRot: e(-0.78, 0.16, 0),
      leftWristRot: e(0.35, -0.15, 0),
      // Right arm angles staff ready diagonally forward
      rightClavicleRot: e(-0.04, -0.06, -0.06),
      rightShoulderRot: e(-0.62 + p * 0.04, -0.26, -0.34),
      rightElbowRot: e(-0.52, -0.12, 0),
      rightWristRot: e(0.32, 0, 0),
      leftHipRot: e(-0.24, 0.22, 0.1),
      leftKneeRot: e(0.36, 0, 0),
      leftAnkleRot: e(-0.12, -0.06, -0.06),
      rightHipRot: e(0.16, -0.22, -0.1),
      rightKneeRot: e(0.24, 0, 0),
      rightAnkleRot: e(-0.28, 0.06, 0.06),
      coatSpread: 0.2,
      coatBillow: 0.26 + p * 0.06,
      bookX: 0.44,
      bookY: 1.38 + floatWave * 0.04,
      bookZ: 0.32,
      bookRotX: 0.42,
      bookRotY: -0.6,
      bookOpen: 1.0,
      staffEnergy: 1.25,
    };
  }

  if (pose === 'bolt') {
    const p = Math.sin(time * 4.2);
    return {
      hipsPosY: 0.92 + p * 0.008,
      hipsPosX: -0.02,
      hipsPosZ: 0.04,
      hipsRot: e(0.06, 0.26, 0),
      spineRot: e(0.06, 0.14, 0),
      chestRot: e(0.05, 0.18, 0),
      neckRot: e(-0.08, -0.18, 0),
      headRot: e(-0.05, -0.2, 0),
      leftClavicleRot: e(0.02, 0, 0.04),
      leftShoulderRot: e(0.18, 0.2, 0.34),
      leftElbowRot: e(-0.48, 0.1, 0),
      leftWristRot: e(0.2, 0, 0),
      // Aim staff straight forward firing concentrated Arcane Bolt!
      rightClavicleRot: e(-0.06, -0.1, -0.04),
      rightShoulderRot: e(-1.46 + p * 0.03, -0.12, -0.12),
      rightElbowRot: e(-0.18, 0, 0),
      rightWristRot: e(0.56, 0, 0),
      leftHipRot: e(-0.28, 0.22, 0.1),
      leftKneeRot: e(0.4, 0, 0),
      leftAnkleRot: e(-0.12, -0.06, -0.06),
      rightHipRot: e(0.18, -0.24, -0.1),
      rightKneeRot: e(0.26, 0, 0),
      rightAnkleRot: e(-0.3, 0.06, 0.06),
      coatSpread: 0.22,
      coatBillow: 0.34,
      bookX: 0.56,
      bookY: 1.5 + floatWave * 0.04,
      bookZ: 0.06,
      bookRotX: 0.36,
      bookRotY: -0.45,
      bookOpen: 1.0,
      staffEnergy: 1.85,
    };
  }

  if (pose === 'gravity') {
    const lift = Math.sin(time * 2.2);
    return {
      hipsPosY: 0.96 + lift * 0.02,
      hipsPosX: 0,
      hipsPosZ: 0,
      hipsRot: e(-0.02, 0, 0),
      spineRot: e(-0.06, 0, 0),
      chestRot: e(-0.08, 0, 0),
      neckRot: e(-0.08, 0, 0),
      headRot: e(-0.1, 0, 0),
      // Left hand lifts upward turning palm toward the sky (lifting gravity!)
      leftClavicleRot: e(-0.06, -0.04, 0.16),
      leftShoulderRot: e(-1.12 + lift * 0.06, 0.2, 0.58),
      leftElbowRot: e(-0.48, 0.14, 0),
      leftWristRot: e(0.62, 0, 0),
      // Staff swept outward/upward channeling distortion field
      rightClavicleRot: e(-0.04, 0.04, -0.12),
      rightShoulderRot: e(-0.86 - lift * 0.06, -0.18, -0.68),
      rightElbowRot: e(-0.38, 0, 0),
      rightWristRot: e(0.32, 0, 0),
      leftHipRot: e(-0.12, 0.18, 0.1),
      leftKneeRot: e(0.18, 0, 0),
      leftAnkleRot: e(-0.06, -0.04, -0.06),
      rightHipRot: e(-0.12, -0.18, -0.1),
      rightKneeRot: e(0.18, 0, 0),
      rightAnkleRot: e(-0.06, 0.04, 0.06),
      coatSpread: 0.34,
      coatBillow: 0.42 + lift * 0.08,
      bookX: 0.58,
      bookY: 1.78 + lift * 0.06,
      bookZ: 0.12,
      bookRotX: 0.52,
      bookRotY: -0.35,
      bookOpen: 1.0,
      staffEnergy: 1.65,
    };
  }

  if (pose === 'rift') {
    const p = Math.sin(time * 2.4);
    return {
      hipsPosY: 0.94 + breathe * 0.008,
      hipsPosX: -0.02,
      hipsPosZ: 0,
      hipsRot: e(0.02, -0.22, 0),
      spineRot: e(0.02, 0.14, 0),
      chestRot: e(0.0, 0.18, 0),
      neckRot: e(-0.02, -0.12, 0),
      headRot: e(-0.02, -0.14, 0),
      // Left hand pulls spatial rift open sideways
      leftClavicleRot: e(-0.04, 0, 0.14),
      leftShoulderRot: e(-0.92, 0.34, 0.72 + p * 0.06),
      leftElbowRot: e(-0.36, 0.1, 0),
      leftWristRot: e(0.24, 0.3, 0),
      // Right staff draws tearing arc across space
      rightClavicleRot: e(-0.04, 0, -0.1),
      rightShoulderRot: e(-0.96, -0.26, -0.52 - p * 0.05),
      rightElbowRot: e(-0.42, 0, 0),
      rightWristRot: e(0.38, 0, 0),
      leftHipRot: e(-0.16, 0.2, 0.08),
      leftKneeRot: e(0.22, 0, 0),
      leftAnkleRot: e(-0.06, -0.06, -0.05),
      rightHipRot: e(0.1, -0.2, -0.08),
      rightKneeRot: e(0.14, 0, 0),
      rightAnkleRot: e(-0.16, 0.06, 0.05),
      coatSpread: 0.32,
      coatBillow: 0.44,
      bookX: 0.62,
      bookY: 1.54 + floatWave * 0.05,
      bookZ: -0.28,
      bookRotX: 0.2,
      bookRotY: -0.78,
      bookOpen: 1.0,
      staffEnergy: 1.75,
    };
  }

  if (pose === 'timelock') {
    const tick = Math.sin(time * 3.14);
    return {
      hipsPosY: 0.955,
      hipsPosX: 0,
      hipsPosZ: 0,
      hipsRot: e(0, 0.18, 0),
      spineRot: e(-0.02, 0.08, 0),
      chestRot: e(-0.02, 0.1, 0),
      neckRot: e(-0.02, -0.1, 0),
      headRot: e(-0.02, -0.12, 0),
      // Left palm held crisp forward in commanding STOP gesture
      leftClavicleRot: e(-0.04, 0, 0.08),
      leftShoulderRot: e(-1.32, 0.18, 0.22),
      leftElbowRot: e(-0.24, 0.1, 0),
      leftWristRot: e(0.95, 0, 0),
      // Staff held vertically like a clockwork pendulum anchor
      rightClavicleRot: e(-0.02, 0, -0.06),
      rightShoulderRot: e(-0.68, -0.18, -0.32),
      rightElbowRot: e(-0.62, 0, 0),
      rightWristRot: e(0.32, 0, 0),
      leftHipRot: e(-0.1, 0.16, 0.08),
      leftKneeRot: e(0.14, 0, 0),
      leftAnkleRot: e(-0.04, -0.04, -0.05),
      rightHipRot: e(0.06, -0.16, -0.08),
      rightKneeRot: e(0.1, 0, 0),
      rightAnkleRot: e(-0.14, 0.04, 0.05),
      coatSpread: 0.18,
      coatBillow: 0.16,
      bookX: 0.42,
      bookY: 1.56 + tick * 0.02,
      bookZ: 0.24,
      bookRotX: 0.12,
      bookRotY: -0.25,
      bookOpen: 1.0,
      staffEnergy: 1.6,
    };
  }

  if (pose === 'astral') {
    return {
      hipsPosY: 0.96 + breathe * 0.006,
      hipsPosX: 0,
      hipsPosZ: 0,
      hipsRot: e(0, -0.08, 0),
      spineRot: e(-0.02, 0.04, 0),
      chestRot: e(-0.02, 0.06, 0),
      neckRot: e(-0.03, -0.04, 0),
      headRot: e(-0.06, 0.02, -0.03),
      // Left fingers raised near brow/temple activating Astral Sight
      leftClavicleRot: e(-0.04, 0, 0.08),
      leftShoulderRot: e(-1.42, 0.44, 0.34),
      leftElbowRot: e(-1.58, 0.24, 0),
      leftWristRot: e(0.18, 0, 0),
      // Staff held calmly aside illuminating unseen runes
      rightClavicleRot: e(0, 0, -0.04),
      rightShoulderRot: e(-0.46, -0.14, -0.26),
      rightElbowRot: e(-0.62, 0, 0),
      rightWristRot: e(0.24, 0, 0),
      leftHipRot: e(-0.08, 0.16, 0.06),
      leftKneeRot: e(0.1, 0, 0),
      leftAnkleRot: e(-0.02, -0.04, -0.04),
      rightHipRot: e(0.06, -0.16, -0.06),
      rightKneeRot: e(0.08, 0, 0),
      rightAnkleRot: e(-0.12, 0.04, 0.04),
      coatSpread: 0.14,
      coatBillow: 0.16 + breathe * 0.04,
      bookX: 0.48,
      bookY: 1.62 + floatWave * 0.04,
      bookZ: 0.22,
      bookRotX: 0.3,
      bookRotY: -0.45,
      bookOpen: 1.0,
      staffEnergy: 1.45,
    };
  }

  if (pose === 'hurt') {
    const flinch = Math.sin(time * 9.0) * 0.02;
    return {
      hipsPosY: 0.87,
      hipsPosX: -0.032,
      hipsPosZ: -0.08,
      hipsRot: e(-0.14, -0.22, -0.07),
      spineRot: e(0.24, -0.14, 0.08),
      chestRot: e(0.18, -0.14, 0.08),
      neckRot: e(0.14, 0.12, 0.06),
      headRot: e(0.16, 0.14, 0.08 + flinch),
      leftClavicleRot: e(0.05, 0, 0.04),
      leftShoulderRot: e(-0.78, 0.48, 0.26),
      leftElbowRot: e(-1.32, 0.2, 0),
      leftWristRot: e(0.14, 0, 0),
      rightClavicleRot: e(0.04, 0, -0.04),
      rightShoulderRot: e(-0.34, -0.32, -0.38),
      rightElbowRot: e(-0.88, 0, 0),
      rightWristRot: e(0.22, 0, 0),
      leftHipRot: e(-0.32, 0.16, 0.1),
      leftKneeRot: e(0.54, 0, 0),
      leftAnkleRot: e(-0.22, 0, -0.06),
      rightHipRot: e(0.18, -0.2, -0.1),
      rightKneeRot: e(0.32, 0, 0),
      rightAnkleRot: e(-0.32, 0, 0.06),
      coatSpread: 0.24,
      coatBillow: 0.46,
      bookX: 0.68,
      bookY: 1.32,
      bookZ: -0.26,
      bookRotX: -0.18,
      bookRotY: -0.15,
      bookOpen: 0.24,
      staffEnergy: 0.35,
    };
  }

  // Default calm, confident, slightly aloof 'idle'
  return {
    hipsPosY: 0.96 + breathe * 0.008,
    hipsPosX: drift * 0.012,
    hipsPosZ: 0,
    hipsRot: e(0.01, -0.12 + drift * 0.02, drift * 0.012),
    spineRot: e(0.01 + breathe * 0.014, 0.06, -drift * 0.01),
    chestRot: e(0.01 + breathe * 0.016, 0.1, -drift * 0.008),
    neckRot: e(-0.02 - breathe * 0.008, -0.04, 0.012),
    headRot: e(-0.02 + Math.sin(time * 0.6) * 0.018, -0.08 + Math.sin(time * 0.42) * 0.05, -0.02),
    // Left arm calmly poised near torso
    leftClavicleRot: e(0, 0, 0.02),
    leftShoulderRot: e(0.06 + breathe * 0.02, 0.14, 0.18),
    leftElbowRot: e(-0.46, 0.08, 0),
    leftWristRot: e(-0.08, -0.1, 0),
    // Right arm gracefully grips dark-ironwood Arcane Staff
    rightClavicleRot: e(0, 0, -0.03),
    rightShoulderRot: e(-0.28 + breathe * 0.02, -0.14, -0.24),
    rightElbowRot: e(-0.62, -0.08, 0),
    rightWristRot: e(0.22, 0, 0),
    leftHipRot: e(-0.08, 0.16, 0.06),
    leftKneeRot: e(0.1, 0, 0),
    leftAnkleRot: e(-0.02, -0.04, -0.04),
    rightHipRot: e(0.04, -0.14, -0.06),
    rightKneeRot: e(0.08, 0, 0),
    rightAnkleRot: e(-0.12, 0.04, 0.04),
    coatSpread: 0.1,
    coatBillow: 0.1 + breathe * 0.03,
    // Spellbook floats gently beside/behind left shoulder without ever clipping torso!
    bookX: 0.56 + Math.sin(time * 0.72) * 0.04,
    bookY: 1.48 + floatWave * 0.055,
    bookZ: -0.12 + Math.cos(time * 0.68) * 0.04,
    bookRotX: 0.24 + Math.sin(time * 1.1) * 0.04,
    bookRotY: -0.44 + Math.sin(time * 0.55) * 0.08,
    bookOpen: 0.86,
    staffEnergy: 0.75,
  };
}

export function lerpVaelisPose(
  a: VaelisPoseSample,
  b: VaelisPoseSample,
  rawT: number
): VaelisPoseSample {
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
    coatSpread: lerp(a.coatSpread, b.coatSpread, t),
    coatBillow: lerp(a.coatBillow, b.coatBillow, t),
    bookX: lerp(a.bookX, b.bookX, t),
    bookY: lerp(a.bookY, b.bookY, t),
    bookZ: lerp(a.bookZ, b.bookZ, t),
    bookRotX: lerp(a.bookRotX, b.bookRotX, t),
    bookRotY: lerp(a.bookRotY, b.bookRotY, t),
    bookOpen: lerp(a.bookOpen, b.bookOpen, t),
    staffEnergy: lerp(a.staffEnergy, b.staffEnergy, t),
  };
}

export function sampleVaelisExpression(expr: VaelisExpression): VaelisExpressionParams {
  switch (expr) {
    case 'observant':
      return {
        browLeftY: 0.004,
        browRightY: -0.002,
        browLeftTilt: -0.05,
        browRightTilt: -0.1,
        upperLidDrop: 0.001,
        lowerLidLift: 0.0015,
        mouthSkew: 0.0,
        mouthCurve: 0.0008,
        mouthOpen: 0.0,
        eyeFocusScale: 0.94,
        headBiasX: -0.02,
        headBiasZ: 0.03,
      };
    case 'smirk':
      return {
        browLeftY: 0.005,
        browRightY: -0.003,
        browLeftTilt: -0.06,
        browRightTilt: -0.16,
        upperLidDrop: 0.0024,
        lowerLidLift: 0.0014,
        mouthSkew: 0.0036,
        mouthCurve: 0.0025,
        mouthOpen: 0.0,
        eyeFocusScale: 0.92,
        headBiasX: -0.03,
        headBiasZ: -0.03,
      };
    case 'focused':
      return {
        browLeftY: -0.005,
        browRightY: -0.005,
        browLeftTilt: 0.16,
        browRightTilt: -0.16,
        upperLidDrop: 0.0032,
        lowerLidLift: 0.002,
        mouthSkew: 0.0,
        mouthCurve: -0.001,
        mouthOpen: 0.0,
        eyeFocusScale: 0.88,
        headBiasX: 0.03,
        headBiasZ: 0.0,
      };
    case 'strained':
      return {
        browLeftY: -0.002,
        browRightY: 0.002,
        browLeftTilt: -0.16,
        browRightTilt: 0.18,
        upperLidDrop: 0.0048,
        lowerLidLift: 0.0028,
        mouthSkew: -0.002,
        mouthCurve: -0.004,
        mouthOpen: 0.0055,
        eyeFocusScale: 0.84,
        headBiasX: 0.06,
        headBiasZ: 0.04,
      };
    case 'composed':
    default:
      return {
        browLeftY: 0.001,
        browRightY: 0.001,
        browLeftTilt: 0.04,
        browRightTilt: -0.04,
        upperLidDrop: 0.0012,
        lowerLidLift: 0.0005,
        mouthSkew: 0.001,
        mouthCurve: 0.0012,
        mouthOpen: 0.0,
        eyeFocusScale: 1.0,
        headBiasX: 0.0,
        headBiasZ: 0.0,
      };
  }
}

export function lerpVaelisExpression(
  a: VaelisExpressionParams,
  b: VaelisExpressionParams,
  rawT: number
): VaelisExpressionParams {
  const t = clamp01(rawT);
  return {
    browLeftY: lerp(a.browLeftY, b.browLeftY, t),
    browRightY: lerp(a.browRightY, b.browRightY, t),
    browLeftTilt: lerp(a.browLeftTilt, b.browLeftTilt, t),
    browRightTilt: lerp(a.browRightTilt, b.browRightTilt, t),
    upperLidDrop: lerp(a.upperLidDrop, b.upperLidDrop, t),
    lowerLidLift: lerp(a.lowerLidLift, b.lowerLidLift, t),
    mouthSkew: lerp(a.mouthSkew, b.mouthSkew, t),
    mouthCurve: lerp(a.mouthCurve, b.mouthCurve, t),
    mouthOpen: lerp(a.mouthOpen, b.mouthOpen, t),
    eyeFocusScale: lerp(a.eyeFocusScale, b.eyeFocusScale, t),
    headBiasX: lerp(a.headBiasX, b.headBiasX, t),
    headBiasZ: lerp(a.headBiasZ, b.headBiasZ, t),
  };
}
