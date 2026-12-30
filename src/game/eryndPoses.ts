export type EryndForm = 'original' | 'corrupted';

export type EryndPose =
  | 'idle'
  | 'walk'
  | 'run'
  | 'turn'
  | 'jump'
  | 'land'
  | 'heal'
  | 'sanctuary'
  | 'relic'
  | 'hurt'
  | 'combat';

export type EryndExpression =
  | 'gentle'
  | 'determined'
  | 'sorrow'
  | 'strain'
  | 'abyssal';

export type EryndMagic =
  | 'none'
  | 'healing'
  | 'sanctuary'
  | 'life_thread'
  | 'purification'
  | 'resurrection';

export interface EryndEuler {
  x: number;
  y: number;
  z: number;
}

export interface EryndPoseSample {
  hipsPosY: number;
  hipsPosX: number;
  hipsPosZ: number;
  hipsRot: EryndEuler;
  spineRot: EryndEuler;
  chestRot: EryndEuler;
  neckRot: EryndEuler;
  headRot: EryndEuler;
  leftClavicleRot: EryndEuler;
  leftShoulderRot: EryndEuler;
  leftElbowRot: EryndEuler;
  leftWristRot: EryndEuler;
  rightClavicleRot: EryndEuler;
  rightShoulderRot: EryndEuler;
  rightElbowRot: EryndEuler;
  rightWristRot: EryndEuler;
  leftHipRot: EryndEuler;
  leftKneeRot: EryndEuler;
  leftAnkleRot: EryndEuler;
  rightHipRot: EryndEuler;
  rightKneeRot: EryndEuler;
  rightAnkleRot: EryndEuler;
  cloakBackSpread: number;
  cloakBillow: number;
  lanternSwayX: number;
  lanternSwayZ: number;
  lanternGlow: number;
  auraIntensity: number;
}

export interface EryndExpressionParams {
  browLeftY: number;
  browRightY: number;
  browLeftTilt: number;
  browRightTilt: number;
  upperLidDrop: number;
  lowerLidLift: number;
  mouthCurve: number;
  mouthOpen: number;
  eyeFocusScale: number;
  headBiasX: number;
  headBiasZ: number;
}

export const ALL_ERYND_POSES: readonly EryndPose[] = [
  'idle',
  'walk',
  'run',
  'turn',
  'jump',
  'land',
  'heal',
  'sanctuary',
  'relic',
  'hurt',
  'combat',
];

export const ALL_ERYND_EXPRESSIONS: readonly EryndExpression[] = [
  'gentle',
  'determined',
  'sorrow',
  'strain',
  'abyssal',
];

export const ALL_ERYND_MAGIC: readonly EryndMagic[] = [
  'none',
  'healing',
  'sanctuary',
  'life_thread',
  'purification',
  'resurrection',
];

function e(x: number, y: number, z: number): EryndEuler {
  return { x, y, z };
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function lerpEuler(a: EryndEuler, b: EryndEuler, t: number): EryndEuler {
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
 * Pure humanoid skeletal pose generator for Erynd, The Fallen Healer.
 * Coordinate convention: character faces +Z, +Y is up,
 * +X is Erynd's anatomical LEFT (Dawn-Cage lantern relic hand),
 * -X is Erynd's anatomical RIGHT (casting / healing palm hand).
 */
export function sampleEryndPose(
  pose: EryndPose,
  time: number,
  form: EryndForm = 'original'
): EryndPoseSample {
  const breathe = Math.sin(time * 1.85);
  const corrupt = form === 'corrupted';
  // Corrupted form introduces a subtle tragic tremor & heavier protective posture
  const tremor = corrupt ? Math.sin(time * 14.5) * 0.012 + Math.sin(time * 23.0) * 0.006 : 0;
  const weightDrop = corrupt ? -0.016 : 0;
  const headHunch = corrupt ? 0.07 : 0;
  const glowBase = corrupt ? 1.15 + Math.sin(time * 6.2) * 0.25 : 0.9 + Math.sin(time * 2.4) * 0.1;

  if (pose === 'walk') {
    const ph = time * 4.4;
    const s = Math.sin(ph);
    const c = Math.cos(ph);
    const stepLift = Math.abs(s);
    return {
      hipsPosY: 0.94 + stepLift * 0.032 + weightDrop,
      hipsPosX: c * 0.02,
      hipsPosZ: 0,
      hipsRot: e(0.04, -s * 0.1, c * 0.035),
      spineRot: e(0.06 + headHunch * 0.5, s * 0.06, -c * 0.025),
      chestRot: e(0.04, s * 0.09, -c * 0.02),
      neckRot: e(-0.04, -s * 0.04, 0),
      headRot: e(-0.03 + headHunch, -s * 0.06, tremor),
      // Left hand (+X) carries lantern steady ahead
      leftClavicleRot: e(0.02, 0, 0.02),
      leftShoulderRot: e(-0.34 + s * 0.08, 0.08, 0.16),
      leftElbowRot: e(-0.78 + c * 0.06, 0.05, 0),
      leftWristRot: e(0.18, 0, 0),
      // Right hand (-X) swings naturally, cloak flowing
      rightClavicleRot: e(0, 0, -0.02),
      rightShoulderRot: e(s * 0.34, -0.06, -0.14),
      rightElbowRot: e(-0.24 - Math.max(0, -s) * 0.22, -0.04, 0),
      rightWristRot: e(0, 0, 0),
      leftHipRot: e(-s * 0.44, 0.04, 0.03),
      leftKneeRot: e(Math.max(0, s) * 0.58 + 0.08, 0, 0),
      leftAnkleRot: e(s * 0.12, 0, 0),
      rightHipRot: e(s * 0.44, -0.04, -0.03),
      rightKneeRot: e(Math.max(0, -s) * 0.58 + 0.08, 0, 0),
      rightAnkleRot: e(-s * 0.12, 0, 0),
      cloakBackSpread: 0.14 + Math.abs(s) * 0.08,
      cloakBillow: 0.26 + stepLift * 0.14,
      lanternSwayX: -s * 0.16 + tremor * 2.0,
      lanternSwayZ: c * 0.09,
      lanternGlow: glowBase,
      auraIntensity: corrupt ? 0.85 : 0.25,
    };
  }

  if (pose === 'run') {
    const ph = time * 8.4;
    const s = Math.sin(ph);
    const c = Math.cos(ph);
    return {
      hipsPosY: 0.91 + Math.abs(s) * 0.075 + weightDrop,
      hipsPosX: c * 0.028,
      hipsPosZ: 0.04,
      hipsRot: e(0.16, -s * 0.16, c * 0.05),
      spineRot: e(0.14 + headHunch * 0.5, s * 0.11, -c * 0.04),
      chestRot: e(0.1, s * 0.14, -c * 0.03),
      neckRot: e(-0.14, -s * 0.08, 0),
      headRot: e(-0.12 + headHunch, -s * 0.08, 0),
      leftClavicleRot: e(0.05, 0.04, 0.05),
      leftShoulderRot: e(-0.56 + s * 0.18, 0.12, 0.22),
      leftElbowRot: e(-1.05 + c * 0.1, 0.08, 0),
      leftWristRot: e(0.32, 0, 0),
      rightClavicleRot: e(0.02, -0.04, -0.04),
      rightShoulderRot: e(s * 0.72, -0.1, -0.18),
      rightElbowRot: e(-0.88 - Math.max(0, -s) * 0.24, -0.06, 0),
      rightWristRot: e(0, 0, 0),
      leftHipRot: e(-s * 0.78 - 0.12, 0.04, 0.04),
      leftKneeRot: e(Math.max(0, -c) * 0.95 + 0.22, 0, 0),
      leftAnkleRot: e(s * 0.2, 0, 0),
      rightHipRot: e(s * 0.78 - 0.12, -0.04, -0.04),
      rightKneeRot: e(Math.max(0, c) * 0.95 + 0.22, 0, 0),
      rightAnkleRot: e(-s * 0.2, 0, 0),
      cloakBackSpread: 0.26,
      cloakBillow: 0.68 + Math.abs(c) * 0.16,
      lanternSwayX: -0.45 - s * 0.18,
      lanternSwayZ: c * 0.12,
      lanternGlow: glowBase * 1.15,
      auraIntensity: corrupt ? 1.05 : 0.35,
    };
  }

  if (pose === 'turn') {
    const sw = Math.sin(time * 2.1);
    return {
      hipsPosY: 0.93 + weightDrop,
      hipsPosX: sw * 0.025,
      hipsPosZ: 0,
      hipsRot: e(0.04, sw * 0.34, 0),
      spineRot: e(0.04, sw * 0.22, 0),
      chestRot: e(0.03, sw * 0.26, 0),
      neckRot: e(-0.02, sw * 0.16, 0),
      headRot: e(headHunch, sw * 0.22, tremor),
      leftClavicleRot: e(0, 0.04, 0.02),
      leftShoulderRot: e(-0.26, 0.16, 0.2),
      leftElbowRot: e(-0.82, 0.1, 0),
      leftWristRot: e(0.2, 0, 0),
      rightClavicleRot: e(0, -0.04, -0.02),
      rightShoulderRot: e(0.08, -0.18, -0.22),
      rightElbowRot: e(-0.34, -0.08, 0),
      rightWristRot: e(0, 0.1, 0),
      leftHipRot: e(-0.14, 0.22, 0.06),
      leftKneeRot: e(0.2, 0, 0),
      leftAnkleRot: e(-0.06, -0.08, -0.05),
      rightHipRot: e(0.12, -0.16, -0.06),
      rightKneeRot: e(0.16, 0, 0),
      rightAnkleRot: e(-0.18, 0.06, 0.05),
      cloakBackSpread: 0.18 + Math.abs(sw) * 0.14,
      cloakBillow: 0.22 + Math.abs(sw) * 0.28,
      lanternSwayX: Math.sin(time * 2.1 - 0.5) * 0.16,
      lanternSwayZ: sw * 0.26,
      lanternGlow: glowBase,
      auraIntensity: corrupt ? 0.85 : 0.22,
    };
  }

  if (pose === 'jump') {
    return {
      hipsPosY: 1.18 + Math.sin(time * 2.4) * 0.04,
      hipsPosX: 0,
      hipsPosZ: 0.02,
      hipsRot: e(-0.06, 0.08, 0),
      spineRot: e(-0.08, -0.04, 0),
      chestRot: e(-0.08, -0.06, 0),
      neckRot: e(0.06, 0.02, 0),
      headRot: e(0.06 + headHunch * 0.4, 0, tremor),
      leftClavicleRot: e(-0.04, 0, 0.08),
      leftShoulderRot: e(-0.78, 0.16, 0.42),
      leftElbowRot: e(-0.62, 0.1, 0),
      leftWristRot: e(0.24, 0, 0),
      rightClavicleRot: e(-0.04, 0, -0.08),
      rightShoulderRot: e(-0.46, -0.22, -0.48),
      rightElbowRot: e(-0.5, 0, 0),
      rightWristRot: e(-0.1, 0.1, 0),
      leftHipRot: e(-0.64, 0.08, 0.08),
      leftKneeRot: e(0.92, 0, 0),
      leftAnkleRot: e(0.32, 0, 0),
      rightHipRot: e(0.18, -0.06, -0.08),
      rightKneeRot: e(0.58, 0, 0),
      rightAnkleRot: e(0.38, 0, 0),
      cloakBackSpread: 0.34,
      cloakBillow: 0.52,
      lanternSwayX: -0.28,
      lanternSwayZ: 0.08,
      lanternGlow: glowBase * 1.18,
      auraIntensity: corrupt ? 1.0 : 0.42,
    };
  }

  if (pose === 'land') {
    return {
      hipsPosY: 0.78 + breathe * 0.008,
      hipsPosX: 0,
      hipsPosZ: 0.06,
      hipsRot: e(0.22, -0.06, 0),
      spineRot: e(0.22, 0.04, 0),
      chestRot: e(0.16, 0.06, 0),
      neckRot: e(-0.22, 0, 0),
      headRot: e(-0.18 + headHunch, 0.04, tremor),
      leftClavicleRot: e(0.06, 0, 0.05),
      leftShoulderRot: e(-0.42, 0.18, 0.32),
      leftElbowRot: e(-0.9, 0.08, 0),
      leftWristRot: e(0.22, 0, 0),
      rightClavicleRot: e(0.06, 0, -0.05),
      rightShoulderRot: e(-0.28, -0.18, -0.34),
      rightElbowRot: e(-0.74, 0, 0),
      rightWristRot: e(0, 0.12, 0),
      leftHipRot: e(-0.72, 0.18, 0.12),
      leftKneeRot: e(1.06, 0, 0),
      leftAnkleRot: e(-0.34, 0, -0.06),
      rightHipRot: e(-0.52, -0.16, -0.12),
      rightKneeRot: e(0.92, 0, 0),
      rightAnkleRot: e(-0.38, 0, 0.06),
      cloakBackSpread: 0.28,
      cloakBillow: 0.36,
      lanternSwayX: 0.12,
      lanternSwayZ: 0.06,
      lanternGlow: glowBase * 0.95,
      auraIntensity: corrupt ? 0.9 : 0.28,
    };
  }

  if (pose === 'heal') {
    const pulse = Math.sin(time * 2.6);
    return {
      hipsPosY: 0.94 + breathe * 0.006 + weightDrop,
      hipsPosX: -0.01,
      hipsPosZ: 0.01,
      hipsRot: e(0.02, -0.14, 0),
      spineRot: e(0.04 + pulse * 0.015, 0.08, 0),
      chestRot: e(0.02 + pulse * 0.02, 0.1, 0),
      neckRot: e(-0.04, -0.04, 0),
      headRot: e(0.04 + headHunch * 0.5, -0.08, 0.04 + tremor),
      // Left hand holds lantern elevated beside heart/shoulder
      leftClavicleRot: e(-0.02, 0, 0.06),
      leftShoulderRot: e(-0.62 + pulse * 0.04, 0.2, 0.28),
      leftElbowRot: e(-0.88, 0.16, 0),
      leftWristRot: e(0.28, -0.1, 0),
      // Right hand extends forward palm-up channeling warm healing grace
      rightClavicleRot: e(-0.04, -0.08, -0.04),
      rightShoulderRot: e(-1.02 + pulse * 0.05, -0.22, -0.18),
      rightElbowRot: e(-0.42 + pulse * 0.04, -0.1, 0),
      rightWristRot: e(0.55, 0.24, 0.08),
      leftHipRot: e(-0.1, 0.16, 0.06),
      leftKneeRot: e(0.14, 0, 0),
      leftAnkleRot: e(-0.04, -0.04, -0.04),
      rightHipRot: e(0.04, -0.14, -0.06),
      rightKneeRot: e(0.1, 0, 0),
      rightAnkleRot: e(-0.12, 0.04, 0.04),
      cloakBackSpread: 0.18,
      cloakBillow: 0.24 + pulse * 0.08,
      lanternSwayX: -0.08 + pulse * 0.04,
      lanternSwayZ: 0.04 + tremor * 3,
      lanternGlow: glowBase * 1.48,
      auraIntensity: corrupt ? 1.25 : 0.72,
    };
  }

  if (pose === 'sanctuary') {
    const sway = Math.sin(time * 2.1);
    return {
      hipsPosY: 0.935 + breathe * 0.008 + weightDrop,
      hipsPosX: 0,
      hipsPosZ: 0,
      hipsRot: e(0.0, 0.0, 0),
      spineRot: e(-0.06, 0, 0),
      chestRot: e(-0.08 + sway * 0.02, 0, 0),
      neckRot: e(-0.06, 0, 0),
      headRot: e(-0.1 + headHunch * 0.4, 0, tremor),
      // Arms swept gracefully outward projecting protective ward dome
      leftClavicleRot: e(-0.04, -0.06, 0.14),
      leftShoulderRot: e(-0.76, 0.14, 0.94 + sway * 0.04),
      leftElbowRot: e(-0.38, 0.1, 0),
      leftWristRot: e(0.28, 0, 0),
      rightClavicleRot: e(-0.04, 0.06, -0.14),
      rightShoulderRot: e(-0.78, -0.14, -0.94 - sway * 0.04),
      rightElbowRot: e(-0.36, -0.1, 0),
      rightWristRot: e(0.32, 0.2, 0),
      leftHipRot: e(-0.08, 0.18, 0.12),
      leftKneeRot: e(0.16, 0, 0),
      leftAnkleRot: e(-0.08, -0.04, -0.08),
      rightHipRot: e(-0.08, -0.18, -0.12),
      rightKneeRot: e(0.16, 0, 0),
      rightAnkleRot: e(-0.08, 0.04, 0.08),
      cloakBackSpread: 0.36,
      cloakBillow: 0.44 + sway * 0.12,
      lanternSwayX: Math.sin(time * 3.1) * 0.06,
      lanternSwayZ: 0.12 + tremor * 3,
      lanternGlow: glowBase * 1.65,
      auraIntensity: corrupt ? 1.4 : 0.92,
    };
  }

  if (pose === 'relic') {
    const pulse = Math.sin(time * 2.3);
    return {
      hipsPosY: 0.94 + breathe * 0.006 + weightDrop,
      hipsPosX: 0.015,
      hipsPosZ: 0,
      hipsRot: e(0.02, 0.14, 0),
      spineRot: e(0.02, 0.08, 0),
      chestRot: e(-0.02, 0.12, 0),
      neckRot: e(-0.02, 0.06, 0),
      headRot: e(-0.08 + headHunch * 0.5, 0.16, -0.04 + tremor),
      // Raise Dawn-Cage lantern forward and high as a luminous beacon
      leftClavicleRot: e(-0.08, -0.06, 0.12),
      leftShoulderRot: e(-1.42 + pulse * 0.03, 0.14, 0.24),
      leftElbowRot: e(-0.46, 0.12, 0),
      leftWristRot: e(0.42, 0, 0),
      // Right hand gently raised toward chest/heart in quiet oath
      rightClavicleRot: e(0, 0, -0.02),
      rightShoulderRot: e(-0.56, 0.42, -0.14),
      rightElbowRot: e(-1.26, 0.24, 0),
      rightWristRot: e(0.16, -0.2, 0),
      leftHipRot: e(-0.1, 0.14, 0.06),
      leftKneeRot: e(0.14, 0, 0),
      leftAnkleRot: e(-0.04, -0.04, -0.04),
      rightHipRot: e(0.08, -0.18, -0.06),
      rightKneeRot: e(0.12, 0, 0),
      rightAnkleRot: e(-0.16, 0.06, 0.04),
      cloakBackSpread: 0.16,
      cloakBillow: 0.22 + pulse * 0.06,
      lanternSwayX: Math.sin(time * 2.0) * 0.05,
      lanternSwayZ: Math.cos(time * 1.6) * 0.05 + tremor * 2.5,
      lanternGlow: glowBase * 1.85,
      auraIntensity: corrupt ? 1.45 : 0.88,
    };
  }

  if (pose === 'hurt') {
    const flinch = Math.sin(time * 9.0) * 0.025;
    return {
      hipsPosY: 0.86 + weightDrop,
      hipsPosX: -0.035,
      hipsPosZ: -0.08,
      hipsRot: e(-0.14, -0.24, -0.08),
      spineRot: e(0.26, -0.14, 0.08),
      chestRot: e(0.18, -0.16, 0.1),
      neckRot: e(0.16, 0.12, 0.08),
      headRot: e(0.18 + headHunch, 0.14, 0.1 + flinch),
      leftClavicleRot: e(0.06, 0, 0.04),
      leftShoulderRot: e(-0.56, 0.44, 0.36),
      leftElbowRot: e(-1.12, 0.22, 0),
      leftWristRot: e(0.12, 0, 0),
      rightClavicleRot: e(0.04, 0, -0.04),
      rightShoulderRot: e(-0.88, 0.56, -0.28),
      rightElbowRot: e(-1.38, 0.18, 0),
      rightWristRot: e(0.2, 0, 0),
      leftHipRot: e(-0.34, 0.16, 0.1),
      leftKneeRot: e(0.56, 0, 0),
      leftAnkleRot: e(-0.22, 0, -0.06),
      rightHipRot: e(0.18, -0.22, -0.1),
      rightKneeRot: e(0.32, 0, 0),
      rightAnkleRot: e(-0.32, 0, 0.06),
      cloakBackSpread: 0.26,
      cloakBillow: 0.46,
      lanternSwayX: 0.32,
      lanternSwayZ: -0.22,
      lanternGlow: glowBase * 0.65,
      auraIntensity: corrupt ? 1.55 : 0.18,
    };
  }

  if (pose === 'combat') {
    const bob = Math.sin(time * 2.8);
    return {
      hipsPosY: 0.89 + bob * 0.014 + weightDrop,
      hipsPosX: 0.02,
      hipsPosZ: -0.02,
      hipsRot: e(0.08, -0.28, 0),
      spineRot: e(0.08 + headHunch * 0.4, 0.18, 0),
      chestRot: e(0.06, 0.22, 0),
      neckRot: e(-0.08, -0.08, 0),
      headRot: e(-0.06 + headHunch * 0.5, -0.08, -0.03 + tremor),
      // Lantern held forward like a guiding ward shield
      leftClavicleRot: e(-0.04, 0, 0.06),
      leftShoulderRot: e(-0.88 + bob * 0.04, 0.18, 0.28),
      leftElbowRot: e(-0.62, 0.12, 0),
      leftWristRot: e(0.24, 0, 0),
      // Right casting arm poised low/back, ready to conjure Sanctuary or Purification
      rightClavicleRot: e(0.02, -0.06, -0.08),
      rightShoulderRot: e(-0.24 - bob * 0.04, -0.28, -0.46),
      rightElbowRot: e(-0.92, -0.18, 0),
      rightWristRot: e(0.32, 0.22, 0),
      leftHipRot: e(-0.32, 0.24, 0.12),
      leftKneeRot: e(0.46, 0, 0),
      leftAnkleRot: e(-0.14, -0.08, -0.08),
      rightHipRot: e(0.22, -0.26, -0.12),
      rightKneeRot: e(0.32, 0, 0),
      rightAnkleRot: e(-0.36, 0.08, 0.08),
      cloakBackSpread: 0.24,
      cloakBillow: 0.34 + bob * 0.08,
      lanternSwayX: -0.1 + bob * 0.05,
      lanternSwayZ: 0.08 + tremor * 2.5,
      lanternGlow: glowBase * 1.25,
      auraIntensity: corrupt ? 1.2 : 0.45,
    };
  }

  // Default: calm, dignified, contemplative 'idle'
  const shift = Math.sin(time * 0.85);
  return {
    hipsPosY: 0.945 + breathe * 0.008 + weightDrop,
    hipsPosX: shift * 0.012,
    hipsPosZ: 0,
    hipsRot: e(0.02, -0.1 + shift * 0.02, shift * 0.014),
    spineRot: e(0.02 + breathe * 0.016 + headHunch * 0.5, 0.06, -shift * 0.012),
    chestRot: e(0.015 + breathe * 0.018, 0.08, -shift * 0.01),
    neckRot: e(-0.02 - breathe * 0.01, -0.03, 0.015),
    headRot: e(headHunch + Math.sin(time * 0.65) * 0.02, -0.06 + Math.sin(time * 0.48) * 0.05, -0.02 + tremor),
    // Left arm gently supports Dawn-Cage lantern slightly away from ivory robe
    leftClavicleRot: e(0.01, 0, 0.04),
    leftShoulderRot: e(-0.32 + breathe * 0.02, 0.14, 0.22),
    leftElbowRot: e(-0.84 + breathe * 0.02, 0.08, 0),
    leftWristRot: e(0.2, 0, 0),
    // Right arm relaxed gracefully near cloak lapel
    rightClavicleRot: e(0, 0, -0.02),
    rightShoulderRot: e(0.06 + breathe * 0.02, -0.08, -0.18),
    rightElbowRot: e(-0.38, -0.06, 0),
    rightWristRot: e(-0.1, 0.08, 0),
    leftHipRot: e(-0.08, 0.16, 0.06),
    leftKneeRot: e(0.12, 0, 0),
    leftAnkleRot: e(-0.04, -0.04, -0.04),
    rightHipRot: e(0.05, -0.14, -0.06),
    rightKneeRot: e(0.08, 0, 0),
    rightAnkleRot: e(-0.13, 0.04, 0.04),
    cloakBackSpread: 0.12,
    cloakBillow: 0.12 + Math.sin(time * 1.45) * 0.05,
    lanternSwayX: Math.sin(time * 1.35) * 0.045,
    lanternSwayZ: Math.sin(time * 1.05 + 0.5) * 0.04 + tremor * 2.0,
    lanternGlow: glowBase,
    auraIntensity: corrupt ? 0.72 : 0.16,
  };
}

export function lerpEryndPose(
  a: EryndPoseSample,
  b: EryndPoseSample,
  rawT: number
): EryndPoseSample {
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
    cloakBackSpread: lerp(a.cloakBackSpread, b.cloakBackSpread, t),
    cloakBillow: lerp(a.cloakBillow, b.cloakBillow, t),
    lanternSwayX: lerp(a.lanternSwayX, b.lanternSwayX, t),
    lanternSwayZ: lerp(a.lanternSwayZ, b.lanternSwayZ, t),
    lanternGlow: lerp(a.lanternGlow, b.lanternGlow, t),
    auraIntensity: lerp(a.auraIntensity, b.auraIntensity, t),
  };
}

export function sampleEryndExpression(expr: EryndExpression): EryndExpressionParams {
  switch (expr) {
    case 'determined':
      return {
        browLeftY: -0.004,
        browRightY: -0.004,
        browLeftTilt: 0.14,
        browRightTilt: -0.14,
        upperLidDrop: 0.0018,
        lowerLidLift: 0.0012,
        mouthCurve: 0.0,
        mouthOpen: 0.0,
        eyeFocusScale: 0.94,
        headBiasX: 0.02,
        headBiasZ: 0.0,
      };
    case 'sorrow':
      return {
        browLeftY: 0.002,
        browRightY: 0.002,
        browLeftTilt: -0.18,
        browRightTilt: 0.18,
        upperLidDrop: 0.0036,
        lowerLidLift: 0.001,
        mouthCurve: -0.0055,
        mouthOpen: 0.0,
        eyeFocusScale: 1.0,
        headBiasX: 0.09,
        headBiasZ: -0.04,
      };
    case 'strain':
      return {
        browLeftY: -0.002,
        browRightY: 0.003,
        browLeftTilt: -0.12,
        browRightTilt: 0.2,
        upperLidDrop: 0.0048,
        lowerLidLift: 0.0026,
        mouthCurve: -0.0045,
        mouthOpen: 0.006,
        eyeFocusScale: 0.85,
        headBiasX: 0.06,
        headBiasZ: 0.04,
      };
    case 'abyssal':
      return {
        browLeftY: -0.0065,
        browRightY: -0.0055,
        browLeftTilt: 0.24,
        browRightTilt: -0.22,
        upperLidDrop: 0.0042,
        lowerLidLift: 0.002,
        mouthCurve: -0.0032,
        mouthOpen: 0.0015,
        eyeFocusScale: 0.88,
        headBiasX: 0.08,
        headBiasZ: -0.03,
      };
    case 'gentle':
    default:
      return {
        browLeftY: 0.002,
        browRightY: 0.002,
        browLeftTilt: -0.04,
        browRightTilt: 0.04,
        upperLidDrop: 0.0,
        lowerLidLift: 0.0,
        mouthCurve: 0.0028,
        mouthOpen: 0.0,
        eyeFocusScale: 1.0,
        headBiasX: 0.0,
        headBiasZ: 0.0,
      };
  }
}

export function lerpEryndExpression(
  a: EryndExpressionParams,
  b: EryndExpressionParams,
  rawT: number
): EryndExpressionParams {
  const t = clamp01(rawT);
  return {
    browLeftY: lerp(a.browLeftY, b.browLeftY, t),
    browRightY: lerp(a.browRightY, b.browRightY, t),
    browLeftTilt: lerp(a.browLeftTilt, b.browLeftTilt, t),
    browRightTilt: lerp(a.browRightTilt, b.browRightTilt, t),
    upperLidDrop: lerp(a.upperLidDrop, b.upperLidDrop, t),
    lowerLidLift: lerp(a.lowerLidLift, b.lowerLidLift, t),
    mouthCurve: lerp(a.mouthCurve, b.mouthCurve, t),
    mouthOpen: lerp(a.mouthOpen, b.mouthOpen, t),
    eyeFocusScale: lerp(a.eyeFocusScale, b.eyeFocusScale, t),
    headBiasX: lerp(a.headBiasX, b.headBiasX, t),
    headBiasZ: lerp(a.headBiasZ, b.headBiasZ, t),
  };
}
