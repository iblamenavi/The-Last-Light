import { lerpNum, lerpTriplet, zeroTriplet, type EulerTriplet } from './types';

export type LaringaForm = 'base' | 'tiger_resonance' | 'abyssal_avatar';

export type LaringaPose =
  | 'idle'
  | 'walk'
  | 'run'
  | 'jump'
  | 'fall'
  | 'land'
  | 'combat_ready'
  | 'strike'
  | 'ability'
  | 'crouch'
  | 'slide'
  | 'roll'
  | 'vault'
  | 'ledge_grab'
  | 'ledge_hang'
  | 'ledge_shimmy'
  | 'ledge_climb'
  | 'cliff_climb'
  | 'backflip'
  | 'wall_run_left'
  | 'wall_run_right'
  | 'wall_run_up'
  | 'wall_slide'
  | 'wall_jump'
  | 'pillar_grab'
  | 'pillar_perch'
  | 'beam_balance'
  | 'beam_hang'
  | 'pole_swing'
  | 'rope_swing'
  | 'window_traverse'
  | 'handhold_climb'
  | 'corner_wrap'
  | 'chimney_climb'
  | 'banner_hang'
  | 'chain_swing'
  | 'tool_climb'
  | 'long_jump';

export type LaringaExpression = 'calm' | 'serious' | 'arrogant' | 'furious';

export type LaringaMagic = 'none' | 'ember_flare' | 'tiger_aura' | 'abyssal_overdrive';

export interface LaringaPoseSample {
  hipsPosY: number;
  hipsPosZ: number;
  hipsRot: EulerTriplet;
  spineRot: EulerTriplet;
  chestRot: EulerTriplet;
  neckRot: EulerTriplet;
  headRot: EulerTriplet;
  leftShoulderRot: EulerTriplet;
  leftElbowRot: EulerTriplet;
  rightShoulderRot: EulerTriplet;
  rightElbowRot: EulerTriplet;
  leftHipRot: EulerTriplet;
  leftKneeRot: EulerTriplet;
  leftAnkleRot: EulerTriplet;
  rightHipRot: EulerTriplet;
  rightKneeRot: EulerTriplet;
  rightAnkleRot: EulerTriplet;
  extraArmSpread: number;
  wingSpread: number;
  wingFlap: number;
  auraWeight: number;
  robeBillow: number;
  hairSway: number;
}

export interface LaringaExpressionParams {
  browTilt: number;
  browDrop: number;
  lidClose: number;
  jawOpen: number;
  eyeScale: number;
}

export function sampleLaringaPose(
  pose: LaringaPose,
  time: number,
  form: LaringaForm = 'base'
): LaringaPoseSample {
  const b = Math.sin(time * 1.9);
  const b2 = Math.cos(time * 1.9);
  const s: LaringaPoseSample = {
    hipsPosY: 1.0 + b * 0.014,
    hipsPosZ: 0,
    hipsRot: zeroTriplet(),
    spineRot: { x: b * 0.018, y: 0, z: 0 },
    chestRot: { x: -0.02 + b * 0.022, y: 0, z: 0 },
    neckRot: zeroTriplet(),
    headRot: { x: 0.02 - b * 0.015, y: 0.04, z: 0 },
    leftShoulderRot: { x: 0.08 + b * 0.025, y: 0, z: 0.2 },
    leftElbowRot: { x: -0.26, y: 0, z: 0 },
    rightShoulderRot: { x: 0.04 + b * 0.025, y: 0, z: -0.22 },
    rightElbowRot: { x: -0.22, y: 0, z: 0 },
    leftHipRot: { x: -0.04, y: 0.06, z: 0.05 },
    leftKneeRot: { x: 0.08, y: 0, z: 0 },
    leftAnkleRot: { x: -0.04, y: 0, z: 0 },
    rightHipRot: { x: 0.03, y: -0.08, z: -0.05 },
    rightKneeRot: { x: 0.05, y: 0, z: 0 },
    rightAnkleRot: { x: -0.03, y: 0, z: 0 },
    extraArmSpread: 0.55 + b * 0.05,
    wingSpread: 0.42 + b * 0.04,
    wingFlap: Math.sin(time * 1.6) * 0.14,
    auraWeight: form === 'base' ? 0.08 : form === 'tiger_resonance' ? 0.65 : 1.0,
    robeBillow: 0.08 + b2 * 0.04,
    hairSway: Math.sin(time * 1.55) * 0.06,
  };

  if (pose === 'walk') {
    const p = time * 5.2;
    const sw = Math.sin(p);
    const cw = Math.cos(p);
    s.hipsPosY = 0.99 + Math.abs(sw) * 0.045;
    s.hipsRot = { x: 0.03, y: sw * 0.12, z: cw * 0.025 };
    s.chestRot = { x: 0.05, y: -sw * 0.14, z: 0 };
    s.leftHipRot = { x: sw * 0.46, y: 0, z: 0.03 };
    s.leftKneeRot = { x: Math.max(0.06, -cw * 0.55 + 0.14), y: 0, z: 0 };
    s.leftAnkleRot = { x: -sw * 0.14, y: 0, z: 0 };
    s.rightHipRot = { x: -sw * 0.46, y: 0, z: -0.03 };
    s.rightKneeRot = { x: Math.max(0.06, cw * 0.55 + 0.14), y: 0, z: 0 };
    s.rightAnkleRot = { x: sw * 0.14, y: 0, z: 0 };
    s.leftShoulderRot = { x: -sw * 0.36, y: 0, z: 0.18 };
    s.leftElbowRot = { x: -0.32 - Math.max(0, -sw) * 0.25, y: 0, z: 0 };
    s.rightShoulderRot = { x: sw * 0.36, y: 0, z: -0.18 };
    s.rightElbowRot = { x: -0.32 - Math.max(0, sw) * 0.25, y: 0, z: 0 };
    s.robeBillow = 0.28 + Math.abs(sw) * 0.14;
    s.hairSway = Math.sin(p - 0.8) * 0.16;
  } else if (pose === 'run') {
    const p = time * 8.6;
    const sw = Math.sin(p);
    const cw = Math.cos(p);
    s.hipsPosY = 0.96 + Math.abs(sw) * 0.085;
    s.hipsRot = { x: 0.18, y: sw * 0.2, z: cw * 0.04 };
    s.spineRot = { x: 0.16, y: -sw * 0.14, z: 0 };
    s.chestRot = { x: 0.12, y: -sw * 0.16, z: 0 };
    s.headRot = { x: -0.22, y: 0, z: 0 };
    s.leftHipRot = { x: sw * 0.82 - 0.12, y: 0, z: 0.03 };
    s.leftKneeRot = { x: Math.max(0.14, -cw * 0.95 + 0.35), y: 0, z: 0 };
    s.rightHipRot = { x: -sw * 0.82 - 0.12, y: 0, z: -0.03 };
    s.rightKneeRot = { x: Math.max(0.14, cw * 0.95 + 0.35), y: 0, z: 0 };
    s.leftShoulderRot = { x: -sw * 0.72 + 0.12, y: 0, z: 0.24 };
    s.leftElbowRot = { x: -0.88, y: 0, z: 0 };
    s.rightShoulderRot = { x: sw * 0.72 + 0.12, y: 0, z: -0.24 };
    s.rightElbowRot = { x: -0.88, y: 0, z: 0 };
    s.robeBillow = 0.58 + Math.abs(sw) * 0.18;
    s.hairSway = Math.sin(p - 0.9) * 0.22;
    s.wingFlap = Math.sin(p * 0.5) * 0.26;
  } else if (pose === 'jump') {
    s.hipsPosY = 1.24 + Math.sin(time * 3.0) * 0.04;
    s.chestRot = { x: -0.1, y: 0, z: 0 };
    s.leftHipRot = { x: -0.58, y: 0.1, z: 0.12 };
    s.leftKneeRot = { x: 0.98, y: 0, z: 0 };
    s.rightHipRot = { x: 0.24, y: -0.06, z: -0.08 };
    s.rightKneeRot = { x: 0.52, y: 0, z: 0 };
    s.leftShoulderRot = { x: -0.55, y: 0, z: 0.55 };
    s.leftElbowRot = { x: -0.55, y: 0, z: 0 };
    s.rightShoulderRot = { x: -0.35, y: 0, z: -0.62 };
    s.rightElbowRot = { x: -0.45, y: 0, z: 0 };
    s.wingSpread = 0.72;
    s.wingFlap = -0.28;
    s.robeBillow = 0.5;
  } else if (pose === 'land') {
    s.hipsPosY = 0.84;
    s.spineRot = { x: 0.26, y: 0, z: 0 };
    s.chestRot = { x: 0.18, y: 0, z: 0 };
    s.headRot = { x: -0.26, y: 0, z: 0 };
    s.leftHipRot = { x: -0.56, y: 0.12, z: 0.14 };
    s.leftKneeRot = { x: 1.06, y: 0, z: 0 };
    s.rightHipRot = { x: -0.42, y: -0.12, z: -0.12 };
    s.rightKneeRot = { x: 0.88, y: 0, z: 0 };
    s.leftShoulderRot = { x: -0.42, y: 0, z: 0.45 };
    s.rightShoulderRot = { x: 0.28, y: 0, z: -0.55 };
    s.robeBillow = 0.4;
  } else if (pose === 'combat_ready') {
    s.hipsPosY = 0.94 + b * 0.018;
    s.hipsRot = { x: 0.06, y: -0.26, z: 0 };
    s.chestRot = { x: 0.08, y: 0.28, z: 0 };
    s.headRot = { x: 0.06, y: -0.04, z: 0 };
    s.leftHipRot = { x: -0.26, y: 0.16, z: 0.14 };
    s.leftKneeRot = { x: 0.42, y: 0, z: 0 };
    s.rightHipRot = { x: 0.22, y: -0.22, z: -0.16 };
    s.rightKneeRot = { x: 0.28, y: 0, z: 0 };
    s.leftShoulderRot = { x: -0.78, y: 0.28, z: 0.42 };
    s.leftElbowRot = { x: -0.92, y: 0, z: 0 };
    s.rightShoulderRot = { x: -0.34, y: -0.22, z: -0.52 };
    s.rightElbowRot = { x: -0.82, y: 0, z: 0 };
    s.extraArmSpread = 0.78;
    s.wingSpread = 0.65;
    s.auraWeight = Math.max(s.auraWeight, 0.45);
    s.robeBillow = 0.24;
  } else if (pose === 'strike') {
    const sw = Math.sin(time * 5.0);
    s.hipsPosY = 0.93;
    s.hipsRot = { x: 0.12, y: sw * 0.36, z: 0 };
    s.chestRot = { x: 0.14, y: sw * 0.42, z: 0 };
    s.leftHipRot = { x: -0.45, y: 0.15, z: 0.12 };
    s.leftKneeRot = { x: 0.56, y: 0, z: 0 };
    s.rightHipRot = { x: 0.32, y: -0.2, z: -0.15 };
    s.rightKneeRot = { x: 0.24, y: 0, z: 0 };
    s.leftShoulderRot = { x: -1.18 + sw * 0.48, y: 0.35 - sw * 0.5, z: 0.36 };
    s.leftElbowRot = { x: -0.45, y: 0, z: 0 };
    s.rightShoulderRot = { x: -0.85 - sw * 0.52, y: -0.22, z: -0.45 };
    s.rightElbowRot = { x: -0.55, y: 0, z: 0 };
    s.extraArmSpread = 0.92;
    s.wingSpread = 0.8;
    s.wingFlap = sw * 0.28;
    s.auraWeight = 1.0;
    s.robeBillow = 0.56;
  } else if (pose === 'ability') {
    const pulse = Math.sin(time * 4.2);
    s.hipsPosY = form === 'abyssal_avatar' ? 1.12 + pulse * 0.04 : 0.98 + pulse * 0.02;
    s.spineRot = { x: -0.06, y: 0, z: 0 };
    s.chestRot = { x: -0.12, y: 0, z: 0 };
    s.headRot = { x: -0.14, y: 0, z: 0 };
    s.leftShoulderRot = { x: -1.32, y: 0.25, z: 0.58 + pulse * 0.08 };
    s.leftElbowRot = { x: -0.52, y: 0, z: 0 };
    s.rightShoulderRot = { x: -0.95, y: -0.25, z: -0.68 - pulse * 0.08 };
    s.rightElbowRot = { x: -0.68, y: 0, z: 0 };
    s.leftHipRot = { x: -0.16, y: 0.14, z: 0.14 };
    s.leftKneeRot = { x: 0.22, y: 0, z: 0 };
    s.rightHipRot = { x: 0.12, y: -0.16, z: -0.12 };
    s.rightKneeRot = { x: 0.18, y: 0, z: 0 };
    s.extraArmSpread = 1.0;
    s.wingSpread = 0.95;
    s.wingFlap = Math.sin(time * 3.0) * 0.24;
    s.auraWeight = 1.0;
    s.robeBillow = 0.65;
    s.hairSway = Math.sin(time * 4.0) * 0.2;
  } else if (pose === 'fall') {
    const fl = Math.sin(time * 7.5);
    s.hipsPosY = 1.18 + fl * 0.03;
    s.spineRot = { x: -0.14, y: 0, z: 0 };
    s.chestRot = { x: -0.12, y: 0, z: 0 };
    s.headRot = { x: 0.26, y: 0, z: 0 };
    s.leftShoulderRot = { x: -0.82, y: 0.12, z: 0.78 + fl * 0.08 };
    s.leftElbowRot = { x: -0.42, y: 0, z: 0 };
    s.rightShoulderRot = { x: -0.76, y: -0.12, z: -0.82 - fl * 0.08 };
    s.rightElbowRot = { x: -0.45, y: 0, z: 0 };
    s.leftHipRot = { x: -0.34, y: 0.08, z: 0.12 };
    s.leftKneeRot = { x: 0.64, y: 0, z: 0 };
    s.rightHipRot = { x: 0.12, y: -0.08, z: -0.12 };
    s.rightKneeRot = { x: 0.36, y: 0, z: 0 };
    s.robeBillow = 0.85;
  } else if (pose === 'crouch') {
    const p = time * 4.2;
    const sw = Math.sin(p) * 0.22;
    s.hipsPosY = 0.62 + Math.abs(sw) * 0.04;
    s.spineRot = { x: 0.34, y: 0, z: 0 };
    s.chestRot = { x: 0.24, y: -sw * 0.35, z: 0 };
    s.headRot = { x: -0.48, y: 0, z: 0 };
    s.leftHipRot = { x: -1.18 + sw * 0.6, y: 0.12, z: 0.14 };
    s.leftKneeRot = { x: 1.56, y: 0, z: 0 };
    s.leftAnkleRot = { x: -0.38, y: 0, z: 0 };
    s.rightHipRot = { x: -0.92 - sw * 0.6, y: -0.12, z: -0.14 };
    s.rightKneeRot = { x: 1.44, y: 0, z: 0 };
    s.rightAnkleRot = { x: -0.34, y: 0, z: 0 };
    s.leftShoulderRot = { x: -0.48 - sw * 0.4, y: 0.12, z: 0.38 };
    s.leftElbowRot = { x: -0.92, y: 0, z: 0 };
    s.rightShoulderRot = { x: -0.32 + sw * 0.4, y: -0.12, z: -0.42 };
    s.rightElbowRot = { x: -0.84, y: 0, z: 0 };
    s.robeBillow = 0.22;
  } else if (pose === 'slide') {
    s.hipsPosY = 0.62;
    s.hipsPosZ = -0.06;
    s.spineRot = { x: -0.18, y: 0.12, z: 0 };
    s.chestRot = { x: -0.12, y: 0.16, z: 0 };
    s.headRot = { x: 0.42, y: -0.12, z: 0 };
    s.leftHipRot = { x: -1.25, y: 0.08, z: 0.1 };
    s.leftKneeRot = { x: 0.22, y: 0, z: 0 };
    s.rightHipRot = { x: -0.95, y: -0.18, z: -0.22 };
    s.rightKneeRot = { x: 1.38, y: 0, z: 0 };
    s.leftShoulderRot = { x: 0.35, y: 0, z: 0.56 };
    s.leftElbowRot = { x: -0.45, y: 0, z: 0 };
    s.rightShoulderRot = { x: -0.88, y: -0.18, z: -0.48 };
    s.rightElbowRot = { x: -0.58, y: 0, z: 0 };
    s.robeBillow = 0.72;
  } else if (pose === 'roll') {
    s.hipsPosY = 0.72;
    s.spineRot = { x: 0.55, y: 0, z: 0 };
    s.chestRot = { x: 0.48, y: 0, z: 0 };
    s.headRot = { x: 0.46, y: 0, z: 0 };
    s.leftHipRot = { x: -1.42, y: 0.08, z: 0.12 };
    s.leftKneeRot = { x: 1.85, y: 0, z: 0 };
    s.rightHipRot = { x: -1.36, y: -0.08, z: -0.12 };
    s.rightKneeRot = { x: 1.78, y: 0, z: 0 };
    s.leftShoulderRot = { x: -1.32, y: 0.35, z: 0.28 };
    s.leftElbowRot = { x: -1.35, y: 0, z: 0 };
    s.rightShoulderRot = { x: -1.32, y: -0.35, z: -0.28 };
    s.rightElbowRot = { x: -1.35, y: 0, z: 0 };
    s.robeBillow = 0.65;
  } else if (pose === 'vault') {
    const p = Math.min(1, Math.max(0, time));
    const arch = Math.sin(p * Math.PI);
    s.hipsPosY = 0.96 + arch * 0.24;
    s.hipsRot = { x: 0.18, y: arch * 0.48, z: -arch * 0.32 };
    s.chestRot = { x: 0.32, y: -arch * 0.36, z: 0 };
    s.headRot = { x: -0.28, y: 0, z: 0 };
    s.leftShoulderRot = { x: -1.18, y: 0, z: 0.35 };
    s.leftElbowRot = { x: -0.25, y: 0, z: 0 };
    s.rightShoulderRot = { x: -0.42, y: -0.25, z: -0.78 };
    s.rightElbowRot = { x: -0.62, y: 0, z: 0 };
    s.leftHipRot = { x: -1.15 * arch - 0.25, y: 0.28, z: 0.35 };
    s.leftKneeRot = { x: 1.38 * arch + 0.35, y: 0, z: 0 };
    s.rightHipRot = { x: -0.72 * arch, y: -0.22, z: -0.42 };
    s.rightKneeRot = { x: 1.05 * arch + 0.25, y: 0, z: 0 };
    s.robeBillow = 0.72;
  } else if (pose === 'ledge_grab' || pose === 'ledge_hang') {
    const sway = Math.sin(time * 2.4) * 0.04;
    s.hipsPosY = 0.88 + sway;
    s.spineRot = { x: -0.06, y: 0, z: 0 };
    s.chestRot = { x: -0.1, y: 0, z: 0 };
    s.headRot = { x: -0.42, y: 0, z: 0 };
    s.leftShoulderRot = { x: -2.65, y: 0.14, z: 0.22 };
    s.leftElbowRot = { x: -0.24, y: 0, z: 0 };
    s.rightShoulderRot = { x: -2.65, y: -0.14, z: -0.22 };
    s.rightElbowRot = { x: -0.24, y: 0, z: 0 };
    s.leftHipRot = { x: -0.22 + sway, y: 0.06, z: 0.06 };
    s.leftKneeRot = { x: 0.52, y: 0, z: 0 };
    s.rightHipRot = { x: -0.12 - sway, y: -0.06, z: -0.06 };
    s.rightKneeRot = { x: 0.38, y: 0, z: 0 };
    s.robeBillow = 0.28;
  } else if (pose === 'ledge_shimmy') {
    const p = time * 6.8;
    const sw = Math.sin(p);
    s.hipsPosY = 0.88 + Math.abs(sw) * 0.035;
    s.hipsRot = { x: 0, y: sw * 0.16, z: sw * 0.08 };
    s.headRot = { x: -0.38, y: sw * 0.18, z: 0 };
    s.leftShoulderRot = { x: -2.58 + sw * 0.26, y: 0.18, z: 0.32 + Math.max(0, sw) * 0.25 };
    s.leftElbowRot = { x: -0.32 - Math.max(0, -sw) * 0.28, y: 0, z: 0 };
    s.rightShoulderRot = { x: -2.58 - sw * 0.26, y: -0.18, z: -0.32 - Math.max(0, -sw) * 0.25 };
    s.rightElbowRot = { x: -0.32 - Math.max(0, sw) * 0.28, y: 0, z: 0 };
    s.leftHipRot = { x: -0.25, y: 0.08, z: 0.12 + sw * 0.14 };
    s.leftKneeRot = { x: 0.56, y: 0, z: 0 };
    s.rightHipRot = { x: -0.18, y: -0.08, z: -0.12 - sw * 0.14 };
    s.rightKneeRot = { x: 0.44, y: 0, z: 0 };
    s.robeBillow = 0.35;
  } else if (pose === 'ledge_climb') {
    const p = Math.min(1, Math.max(0, time));
    s.hipsPosY = 0.82 + p * 0.24;
    s.spineRot = { x: 0.22 + (1 - p) * 0.18, y: 0, z: 0 };
    s.chestRot = { x: 0.18, y: 0, z: 0 };
    s.headRot = { x: -0.36 * (1 - p), y: 0, z: 0 };
    s.leftShoulderRot = { x: -2.4 + p * 1.9, y: 0.15, z: 0.28 };
    s.leftElbowRot = { x: -0.95 * (1 - p * 0.5), y: 0, z: 0 };
    s.rightShoulderRot = { x: -2.4 + p * 1.9, y: -0.15, z: -0.28 };
    s.rightElbowRot = { x: -0.95 * (1 - p * 0.5), y: 0, z: 0 };
    s.leftHipRot = { x: -1.18 * Math.sin(p * Math.PI * 0.85), y: 0.12, z: 0.14 };
    s.leftKneeRot = { x: 1.48 * Math.sin(p * Math.PI * 0.85), y: 0, z: 0 };
    s.rightHipRot = { x: -0.45 * p, y: -0.08, z: -0.12 };
    s.rightKneeRot = { x: 0.65 * p, y: 0, z: 0 };
    s.robeBillow = 0.42;
  } else if (pose === 'cliff_climb') {
    const p = time * 6.4;
    const sw = Math.sin(p);
    s.hipsPosY = 0.9 + Math.abs(sw) * 0.04;
    s.spineRot = { x: 0.16, y: 0, z: sw * 0.06 };
    s.headRot = { x: -0.36, y: 0, z: 0 };
    s.leftShoulderRot = { x: -2.25 + sw * 0.55, y: 0.12, z: 0.34 };
    s.leftElbowRot = { x: -0.58 - Math.max(0, sw) * 0.45, y: 0, z: 0 };
    s.rightShoulderRot = { x: -2.25 - sw * 0.55, y: -0.12, z: -0.34 };
    s.rightElbowRot = { x: -0.58 - Math.max(0, -sw) * 0.45, y: 0, z: 0 };
    s.leftHipRot = { x: -0.68 - sw * 0.38, y: 0.18, z: 0.22 };
    s.leftKneeRot = { x: 1.05 + sw * 0.35, y: 0, z: 0 };
    s.rightHipRot = { x: -0.68 + sw * 0.38, y: -0.18, z: -0.22 };
    s.rightKneeRot = { x: 1.05 - sw * 0.35, y: 0, z: 0 };
    s.robeBillow = 0.32;
  } else if (pose === 'backflip') {
    s.hipsPosY = 0.94;
    s.spineRot = { x: -0.22, y: 0, z: 0 };
    s.chestRot = { x: -0.18, y: 0, z: 0 };
    s.headRot = { x: -0.28, y: 0, z: 0 };
    s.leftShoulderRot = { x: -1.15, y: 0.25, z: 0.55 };
    s.leftElbowRot = { x: -0.78, y: 0, z: 0 };
    s.rightShoulderRot = { x: -1.15, y: -0.25, z: -0.55 };
    s.rightElbowRot = { x: -0.78, y: 0, z: 0 };
    s.leftHipRot = { x: -1.22, y: 0.08, z: 0.1 };
    s.leftKneeRot = { x: 1.68, y: 0, z: 0 };
    s.rightHipRot = { x: -1.16, y: -0.08, z: -0.1 };
    s.rightKneeRot = { x: 1.62, y: 0, z: 0 };
    s.robeBillow = 0.85;
  } else if (pose === 'wall_run_left' || pose === 'wall_run_right') {
    const p = time * 10.4;
    const sw = Math.sin(p);
    const cw = Math.cos(p);
    const side = pose === 'wall_run_right' ? 1 : -1;
    s.hipsPosY = 0.98 + Math.abs(sw) * 0.08;
    s.hipsRot = { x: 0.22, y: side * -0.18 + sw * 0.16, z: side * -0.26 };
    s.spineRot = { x: 0.18, y: side * 0.14 - sw * 0.12, z: side * 0.08 };
    s.chestRot = { x: 0.14, y: -sw * 0.14, z: 0 };
    s.headRot = { x: -0.22, y: side * -0.14, z: side * 0.14 };
    s.leftHipRot = { x: sw * 0.88 - 0.14, y: 0.06, z: 0.08 };
    s.leftKneeRot = { x: Math.max(0.18, -cw * 0.95 + 0.36), y: 0, z: 0 };
    s.rightHipRot = { x: -sw * 0.88 - 0.14, y: -0.06, z: -0.08 };
    s.rightKneeRot = { x: Math.max(0.18, cw * 0.95 + 0.36), y: 0, z: 0 };
    s.leftShoulderRot = { x: side < 0 ? -0.95 : -sw * 0.78, y: 0.12, z: side < 0 ? 0.65 : 0.32 };
    s.leftElbowRot = { x: -0.78, y: 0, z: 0 };
    s.rightShoulderRot = { x: side > 0 ? -0.95 : sw * 0.78, y: -0.12, z: side > 0 ? -0.65 : -0.32 };
    s.rightElbowRot = { x: -0.78, y: 0, z: 0 };
    s.robeBillow = 0.82;
    s.hairSway = Math.sin(p - 0.6) * 0.28;
  } else if (pose === 'wall_run_up') {
    const p = time * 11.2;
    const sw = Math.sin(p);
    s.hipsPosY = 0.94 + Math.abs(sw) * 0.05;
    s.spineRot = { x: 0.36, y: 0, z: 0 };
    s.headRot = { x: -0.52, y: 0, z: 0 };
    s.leftHipRot = { x: -0.95 + sw * 0.58, y: 0.08, z: 0.08 };
    s.leftKneeRot = { x: 1.25 - sw * 0.35, y: 0, z: 0 };
    s.rightHipRot = { x: -0.95 - sw * 0.58, y: -0.08, z: -0.08 };
    s.rightKneeRot = { x: 1.25 + sw * 0.35, y: 0, z: 0 };
    s.leftShoulderRot = { x: -2.05 + sw * 0.42, y: 0.14, z: 0.28 };
    s.rightShoulderRot = { x: -2.05 - sw * 0.42, y: -0.14, z: -0.28 };
    s.robeBillow = 0.68;
  } else if (pose === 'wall_slide') {
    s.hipsPosY = 0.86;
    s.spineRot = { x: 0.12, y: 0, z: 0 };
    s.headRot = { x: -0.18, y: 0, z: 0 };
    s.leftShoulderRot = { x: -1.95, y: 0.18, z: 0.48 };
    s.leftElbowRot = { x: -0.65, y: 0, z: 0 };
    s.rightShoulderRot = { x: -1.55, y: -0.18, z: -0.68 };
    s.rightElbowRot = { x: -0.52, y: 0, z: 0 };
    s.leftHipRot = { x: -0.58, y: 0.1, z: 0.12 };
    s.leftKneeRot = { x: 1.02, y: 0, z: 0 };
    s.rightHipRot = { x: -0.32, y: -0.1, z: -0.12 };
    s.rightKneeRot = { x: 0.72, y: 0, z: 0 };
    s.robeBillow = 0.76;
  } else if (pose === 'wall_jump') {
    s.hipsPosY = 1.22;
    s.spineRot = { x: 0.18, y: 0.16, z: 0 };
    s.headRot = { x: -0.18, y: 0, z: 0 };
    s.leftShoulderRot = { x: -0.92, y: 0.16, z: 0.62 };
    s.rightShoulderRot = { x: -0.28, y: -0.14, z: -0.78 };
    s.leftHipRot = { x: -0.76, y: 0.1, z: 0.1 };
    s.leftKneeRot = { x: 1.18, y: 0, z: 0 };
    s.rightHipRot = { x: 0.28, y: -0.08, z: -0.1 };
    s.rightKneeRot = { x: 0.44, y: 0, z: 0 };
    s.robeBillow = 0.78;
  } else if (pose === 'pillar_grab') {
    s.hipsPosY = 0.88;
    s.headRot = { x: -0.44, y: 0, z: 0 };
    s.leftShoulderRot = { x: -2.62, y: 0.18, z: 0.28 };
    s.leftElbowRot = { x: -0.28, y: 0, z: 0 };
    s.rightShoulderRot = { x: -2.62, y: -0.18, z: -0.28 };
    s.rightElbowRot = { x: -0.28, y: 0, z: 0 };
    s.leftHipRot = { x: -0.34, y: 0.12, z: 0.16 };
    s.leftKneeRot = { x: 0.84, y: 0, z: 0 };
    s.rightHipRot = { x: -0.28, y: -0.12, z: -0.16 };
    s.rightKneeRot = { x: 0.72, y: 0, z: 0 };
    s.robeBillow = 0.34;
  } else if (pose === 'pillar_perch') {
    s.hipsPosY = 0.72 + b * 0.015;
    s.spineRot = { x: 0.28, y: 0, z: 0 };
    s.headRot = { x: -0.32, y: 0, z: 0 };
    s.leftHipRot = { x: -0.98, y: 0.18, z: 0.18 };
    s.leftKneeRot = { x: 1.46, y: 0, z: 0 };
    s.rightHipRot = { x: -0.78, y: -0.16, z: -0.14 };
    s.rightKneeRot = { x: 1.24, y: 0, z: 0 };
    s.leftShoulderRot = { x: -0.48, y: 0.14, z: 0.68 };
    s.leftElbowRot = { x: -0.46, y: 0, z: 0 };
    s.rightShoulderRot = { x: 0.12, y: -0.1, z: -0.74 };
    s.rightElbowRot = { x: -0.52, y: 0, z: 0 };
    s.robeBillow = 0.32;
  } else if (pose === 'beam_balance') {
    const wob = Math.sin(time * 2.8) * 0.14;
    s.hipsPosY = 0.94 + Math.abs(wob) * 0.02;
    s.spineRot = { x: 0.08, y: 0, z: wob };
    s.leftShoulderRot = { x: -0.14, y: 0, z: 1.18 + wob * 0.5 };
    s.leftElbowRot = { x: -0.22, y: 0, z: 0 };
    s.rightShoulderRot = { x: -0.14, y: 0, z: -1.18 + wob * 0.5 };
    s.rightElbowRot = { x: -0.22, y: 0, z: 0 };
    s.leftHipRot = { x: -0.14, y: 0.04, z: 0.04 };
    s.leftKneeRot = { x: 0.24, y: 0, z: 0 };
    s.rightHipRot = { x: 0.1, y: -0.04, z: -0.04 };
    s.rightKneeRot = { x: 0.22, y: 0, z: 0 };
    s.robeBillow = 0.28;
  } else if (pose === 'beam_hang') {
    const sw = Math.sin(time * 6.0) * 0.18;
    s.hipsPosY = 0.86 + Math.abs(sw) * 0.03;
    s.headRot = { x: -0.4, y: sw * 0.2, z: 0 };
    s.leftShoulderRot = { x: -2.68 + sw, y: 0.1, z: 0.18 };
    s.leftElbowRot = { x: -0.24, y: 0, z: 0 };
    s.rightShoulderRot = { x: -2.68 - sw, y: -0.1, z: -0.18 };
    s.rightElbowRot = { x: -0.24, y: 0, z: 0 };
    s.leftHipRot = { x: -0.24, y: 0.06, z: 0.06 };
    s.leftKneeRot = { x: 0.54, y: 0, z: 0 };
    s.rightHipRot = { x: -0.12, y: -0.06, z: -0.06 };
    s.rightKneeRot = { x: 0.42, y: 0, z: 0 };
    s.robeBillow = 0.34;
  } else if (pose === 'pole_swing' || pose === 'rope_swing') {
    const sw = Math.sin(time * 3.2);
    s.hipsPosY = 0.92;
    s.spineRot = { x: -0.14 + sw * 0.1, y: 0, z: 0 };
    s.chestRot = { x: -0.12, y: 0, z: 0 };
    s.headRot = { x: -0.32, y: 0, z: 0 };
    s.leftShoulderRot = { x: -2.72, y: 0.12, z: pose === 'rope_swing' ? 0.08 : 0.32 };
    s.leftElbowRot = { x: -0.22, y: 0, z: 0 };
    s.rightShoulderRot = { x: -2.72, y: -0.12, z: pose === 'rope_swing' ? -0.08 : -0.32 };
    s.rightElbowRot = { x: -0.22, y: 0, z: 0 };
    s.leftHipRot = { x: -0.42 + sw * 0.28, y: 0.06, z: 0.08 };
    s.leftKneeRot = { x: 0.72, y: 0, z: 0 };
    s.rightHipRot = { x: -0.18 + sw * 0.24, y: -0.06, z: -0.08 };
    s.rightKneeRot = { x: 0.54, y: 0, z: 0 };
    s.robeBillow = 0.84;
  } else if (pose === 'window_traverse') {
    const p = Math.min(1, Math.max(0, time));
    const dive = Math.sin(p * Math.PI);
    s.hipsPosY = 0.78 + dive * 0.14;
    s.spineRot = { x: 0.48 * dive, y: 0, z: 0 };
    s.chestRot = { x: 0.32 * dive, y: 0, z: 0 };
    s.headRot = { x: -0.34 * dive, y: 0, z: 0 };
    s.leftShoulderRot = { x: -1.45 * dive - 0.35, y: 0.12, z: 0.26 };
    s.leftElbowRot = { x: -0.42, y: 0, z: 0 };
    s.rightShoulderRot = { x: -1.45 * dive - 0.35, y: -0.12, z: -0.26 };
    s.rightElbowRot = { x: -0.42, y: 0, z: 0 };
    s.leftHipRot = { x: -1.1 * dive, y: 0.08, z: 0.1 };
    s.leftKneeRot = { x: 1.48 * dive, y: 0, z: 0 };
    s.rightHipRot = { x: -0.78 * dive, y: -0.08, z: -0.1 };
    s.rightKneeRot = { x: 1.2 * dive, y: 0, z: 0 };
    s.robeBillow = 0.82;
  } else if (pose === 'handhold_climb') {
    const reach = Math.sin(time * 5.2) * 0.22;
    s.hipsPosY = 0.94 + Math.abs(reach) * 0.04;
    s.spineRot = { x: -0.06, y: reach * 0.35, z: 0 };
    s.headRot = { x: -0.34, y: 0, z: 0 };
    s.leftShoulderRot = { x: -2.42 + reach, y: 0.14, z: 0.38 };
    s.leftElbowRot = { x: -0.68, y: 0, z: 0 };
    s.rightShoulderRot = { x: -2.42 - reach, y: -0.14, z: -0.38 };
    s.rightElbowRot = { x: -0.68, y: 0, z: 0 };
    s.leftHipRot = { x: -0.46 - reach * 0.5, y: 0.08, z: 0.16 };
    s.leftKneeRot = { x: 0.72, y: 0, z: 0 };
    s.rightHipRot = { x: -0.32 + reach * 0.5, y: -0.08, z: -0.16 };
    s.rightKneeRot = { x: 0.58, y: 0, z: 0 };
    s.robeBillow = 0.26;
  } else if (pose === 'corner_wrap') {
    const t = Math.min(1, Math.max(0, time));
    const arc = Math.sin(t * Math.PI);
    s.hipsPosY = 0.92;
    s.spineRot = { x: -0.08, y: 0.42 * arc, z: 0.16 * arc };
    s.headRot = { x: -0.26, y: -0.32 * arc, z: 0 };
    s.leftShoulderRot = { x: -2.55, y: 0.22, z: 0.52 };
    s.leftElbowRot = { x: -0.58, y: 0, z: 0 };
    s.rightShoulderRot = { x: -2.28, y: -0.18, z: -0.62 };
    s.rightElbowRot = { x: -0.74, y: 0, z: 0 };
    s.leftHipRot = { x: -0.34, y: 0.1, z: 0.22 };
    s.leftKneeRot = { x: 0.62, y: 0, z: 0 };
    s.rightHipRot = { x: -0.48, y: -0.1, z: -0.14 };
    s.rightKneeRot = { x: 0.84, y: 0, z: 0 };
    s.robeBillow = 0.46;
  } else if (pose === 'chimney_climb') {
    const push = Math.sin(time * 5.6);
    s.hipsPosY = 0.9 + Math.abs(push) * 0.05;
    s.spineRot = { x: 0.12, y: push * 0.18, z: 0 };
    s.headRot = { x: -0.36, y: 0, z: 0 };
    s.leftShoulderRot = { x: -1.65 - push * 0.22, y: 0.25, z: 0.92 };
    s.leftElbowRot = { x: -0.95, y: 0, z: 0 };
    s.rightShoulderRot = { x: -1.65 + push * 0.22, y: -0.25, z: -0.92 };
    s.rightElbowRot = { x: -0.95, y: 0, z: 0 };
    s.leftHipRot = { x: -0.92 + push * 0.25, y: 0.18, z: 0.28 };
    s.leftKneeRot = { x: 1.32, y: 0, z: 0 };
    s.rightHipRot = { x: -0.92 - push * 0.25, y: -0.18, z: -0.28 };
    s.rightKneeRot = { x: 1.32, y: 0, z: 0 };
    s.robeBillow = 0.34;
  } else if (pose === 'banner_hang') {
    const sw = Math.sin(time * 4.4) * 0.08;
    s.hipsPosY = 0.88;
    s.spineRot = { x: -0.1, y: 0, z: sw };
    s.headRot = { x: -0.24, y: 0, z: 0 };
    s.leftShoulderRot = { x: -2.62, y: 0.14, z: 0.2 };
    s.leftElbowRot = { x: -0.38, y: 0, z: 0 };
    s.rightShoulderRot = { x: -2.56, y: -0.14, z: -0.2 };
    s.rightElbowRot = { x: -0.44, y: 0, z: 0 };
    s.leftHipRot = { x: -0.28, y: 0.08, z: 0.1 };
    s.leftKneeRot = { x: 0.62, y: 0, z: 0 };
    s.rightHipRot = { x: -0.12, y: -0.06, z: -0.08 };
    s.rightKneeRot = { x: 0.42, y: 0, z: 0 };
    s.robeBillow = 0.72;
  } else if (pose === 'chain_swing') {
    const sw = Math.sin(time * 3.4);
    s.hipsPosY = 0.91;
    s.spineRot = { x: -0.18 + sw * 0.14, y: 0, z: 0 };
    s.headRot = { x: -0.3, y: 0, z: 0 };
    s.leftShoulderRot = { x: -2.8, y: 0.08, z: 0.06 };
    s.leftElbowRot = { x: -0.18, y: 0, z: 0 };
    s.rightShoulderRot = { x: -2.74, y: -0.08, z: -0.06 };
    s.rightElbowRot = { x: -0.22, y: 0, z: 0 };
    s.leftHipRot = { x: -0.5 + sw * 0.34, y: 0.06, z: 0.08 };
    s.leftKneeRot = { x: 0.82, y: 0, z: 0 };
    s.rightHipRot = { x: -0.22 + sw * 0.3, y: -0.06, z: -0.08 };
    s.rightKneeRot = { x: 0.6, y: 0, z: 0 };
    s.robeBillow = 0.92;
  } else if (pose === 'tool_climb') {
    const strike = Math.sin(time * 6.0) * 0.28;
    s.hipsPosY = 0.94;
    s.spineRot = { x: -0.08, y: strike * 0.22, z: 0 };
    s.headRot = { x: -0.32, y: 0, z: 0 };
    s.leftShoulderRot = { x: -2.28 + strike, y: 0.12, z: 0.34 };
    s.leftElbowRot = { x: -0.82, y: 0, z: 0 };
    s.rightShoulderRot = { x: -2.28 - strike, y: -0.12, z: -0.34 };
    s.rightElbowRot = { x: -0.82, y: 0, z: 0 };
    s.leftHipRot = { x: -0.52, y: 0.08, z: 0.18 };
    s.leftKneeRot = { x: 0.86, y: 0, z: 0 };
    s.rightHipRot = { x: -0.36, y: -0.08, z: -0.18 };
    s.rightKneeRot = { x: 0.64, y: 0, z: 0 };
    s.robeBillow = 0.38;
  } else if (pose === 'long_jump') {
    const p = Math.min(1, Math.max(0, time));
    const stretch = Math.sin(p * Math.PI);
    s.hipsPosY = 0.98 + stretch * 0.08;
    s.spineRot = { x: 0.34 * stretch, y: 0, z: 0 };
    s.chestRot = { x: 0.18 * stretch, y: 0, z: 0 };
    s.headRot = { x: -0.24 * stretch, y: 0, z: 0 };
    s.leftShoulderRot = { x: -1.6 * stretch - 0.3, y: 0.12, z: 0.3 };
    s.leftElbowRot = { x: -0.32, y: 0, z: 0 };
    s.rightShoulderRot = { x: -0.9 * stretch + 0.2, y: -0.1, z: -0.28 };
    s.rightElbowRot = { x: -0.45, y: 0, z: 0 };
    s.leftHipRot = { x: -0.95 * stretch, y: 0.04, z: 0.06 };
    s.leftKneeRot = { x: 0.56 * stretch, y: 0, z: 0 };
    s.rightHipRot = { x: 0.65 * stretch, y: -0.04, z: -0.06 };
    s.rightKneeRot = { x: 0.42 * stretch, y: 0, z: 0 };
    s.robeBillow = 0.96;
  }

  return s;
}

export function lerpLaringaPose(
  a: LaringaPoseSample,
  b: LaringaPoseSample,
  t: number
): LaringaPoseSample {
  return {
    hipsPosY: lerpNum(a.hipsPosY, b.hipsPosY, t),
    hipsPosZ: lerpNum(a.hipsPosZ, b.hipsPosZ, t),
    hipsRot: lerpTriplet(a.hipsRot, b.hipsRot, t),
    spineRot: lerpTriplet(a.spineRot, b.spineRot, t),
    chestRot: lerpTriplet(a.chestRot, b.chestRot, t),
    neckRot: lerpTriplet(a.neckRot, b.neckRot, t),
    headRot: lerpTriplet(a.headRot, b.headRot, t),
    leftShoulderRot: lerpTriplet(a.leftShoulderRot, b.leftShoulderRot, t),
    leftElbowRot: lerpTriplet(a.leftElbowRot, b.leftElbowRot, t),
    rightShoulderRot: lerpTriplet(a.rightShoulderRot, b.rightShoulderRot, t),
    rightElbowRot: lerpTriplet(a.rightElbowRot, b.rightElbowRot, t),
    leftHipRot: lerpTriplet(a.leftHipRot, b.leftHipRot, t),
    leftKneeRot: lerpTriplet(a.leftKneeRot, b.leftKneeRot, t),
    leftAnkleRot: lerpTriplet(a.leftAnkleRot, b.leftAnkleRot, t),
    rightHipRot: lerpTriplet(a.rightHipRot, b.rightHipRot, t),
    rightKneeRot: lerpTriplet(a.rightKneeRot, b.rightKneeRot, t),
    rightAnkleRot: lerpTriplet(a.rightAnkleRot, b.rightAnkleRot, t),
    extraArmSpread: lerpNum(a.extraArmSpread, b.extraArmSpread, t),
    wingSpread: lerpNum(a.wingSpread, b.wingSpread, t),
    wingFlap: lerpNum(a.wingFlap, b.wingFlap, t),
    auraWeight: lerpNum(a.auraWeight, b.auraWeight, t),
    robeBillow: lerpNum(a.robeBillow, b.robeBillow, t),
    hairSway: lerpNum(a.hairSway, b.hairSway, t),
  };
}

export function sampleLaringaExpression(expr: LaringaExpression): LaringaExpressionParams {
  switch (expr) {
    case 'serious':
      return { browTilt: 0.24, browDrop: -0.005, lidClose: 0.22, jawOpen: 0, eyeScale: 1.0 };
    case 'arrogant':
      return { browTilt: 0.14, browDrop: -0.002, lidClose: 0.34, jawOpen: 0.02, eyeScale: 0.96 };
    case 'furious':
      return { browTilt: 0.42, browDrop: -0.009, lidClose: 0.1, jawOpen: 0.24, eyeScale: 1.12 };
    case 'calm':
    default:
      return { browTilt: 0.06, browDrop: 0, lidClose: 0.12, jawOpen: 0, eyeScale: 1.0 };
  }
}

export function lerpLaringaExpression(
  a: LaringaExpressionParams,
  b: LaringaExpressionParams,
  t: number
): LaringaExpressionParams {
  return {
    browTilt: lerpNum(a.browTilt, b.browTilt, t),
    browDrop: lerpNum(a.browDrop, b.browDrop, t),
    lidClose: lerpNum(a.lidClose, b.lidClose, t),
    jawOpen: lerpNum(a.jawOpen, b.jawOpen, t),
    eyeScale: lerpNum(a.eyeScale, b.eyeScale, t),
  };
}
