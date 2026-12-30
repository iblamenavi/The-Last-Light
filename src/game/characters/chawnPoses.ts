import { lerpNum, lerpTriplet, zeroTriplet, type EulerTriplet } from './types';

export type ChawnForm = 'healer' | 'abyss_boss';

export type ChawnPose =
  | 'idle'
  | 'walk'
  | 'run'
  | 'jump'
  | 'fall'
  | 'land'
  | 'soul_heal'
  | 'barrier'
  | 'purify'
  | 'abyss_cast'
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

export type ChawnExpression = 'calm' | 'smiling' | 'serious' | 'abyss';

export type ChawnMagic = 'none' | 'soul_heal' | 'barrier' | 'divine_light' | 'abyss_burst';

export interface ChawnPoseSample {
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
  orbHeight: number;
  orbScale: number;
  ribbonSpeed: number;
  auraWeight: number;
  robeBillow: number;
  hairSway: number;
}

export interface ChawnExpressionParams {
  browTilt: number;
  browDrop: number;
  lidClose: number;
  jawOpen: number;
  eyeScale: number;
}

export function sampleChawnPose(
  pose: ChawnPose,
  time: number,
  form: ChawnForm = 'healer'
): ChawnPoseSample {
  const b = Math.sin(time * 1.65);
  const b2 = Math.cos(time * 1.65);
  const isAbyss = form === 'abyss_boss';

  const s: ChawnPoseSample = {
    hipsPosY: (isAbyss ? 1.03 : 0.99) + b * (isAbyss ? 0.025 : 0.012),
    hipsPosZ: 0,
    hipsRot: zeroTriplet(),
    spineRot: { x: b * 0.015, y: 0, z: 0 },
    chestRot: { x: -0.02 + b * 0.02, y: 0, z: 0 },
    neckRot: zeroTriplet(),
    headRot: { x: 0.02 - b * 0.012, y: isAbyss ? -0.06 : 0.05, z: isAbyss ? 0.03 : -0.02 },
    leftShoulderRot: { x: 0.04 + b * 0.02, y: 0, z: 0.34 },
    leftElbowRot: { x: -0.22, y: 0, z: 0 },
    rightShoulderRot: { x: -0.36 + b * 0.025, y: 0.14, z: -0.44 },
    rightElbowRot: { x: -0.58, y: 0, z: 0 },
    leftHipRot: { x: -0.03, y: 0.05, z: 0.03 },
    leftKneeRot: { x: 0.06, y: 0, z: 0 },
    leftAnkleRot: { x: -0.03, y: 0, z: 0 },
    rightHipRot: { x: 0.02, y: -0.06, z: -0.03 },
    rightKneeRot: { x: 0.04, y: 0, z: 0 },
    rightAnkleRot: { x: -0.02, y: 0, z: 0 },
    orbHeight: 1.48 + b * 0.05,
    orbScale: isAbyss ? 1.15 : 0.95,
    ribbonSpeed: isAbyss ? 1.5 : 0.85,
    auraWeight: isAbyss ? 0.85 : 0.35,
    robeBillow: (isAbyss ? 0.22 : 0.1) + b2 * 0.04,
    hairSway: Math.sin(time * 1.4) * (isAbyss ? 0.14 : 0.06),
  };

  if (pose === 'walk') {
    const p = time * 4.8;
    const sw = Math.sin(p);
    const cw = Math.cos(p);
    s.hipsPosY = 0.98 + Math.abs(sw) * 0.035;
    s.hipsRot = { x: 0.02, y: sw * 0.1, z: cw * 0.02 };
    s.chestRot = { x: 0.04, y: -sw * 0.11, z: 0 };
    s.leftHipRot = { x: sw * 0.38, y: 0, z: 0.02 };
    s.leftKneeRot = { x: Math.max(0.05, -cw * 0.45 + 0.12), y: 0, z: 0 };
    s.leftAnkleRot = { x: -sw * 0.12, y: 0, z: 0 };
    s.rightHipRot = { x: -sw * 0.38, y: 0, z: -0.02 };
    s.rightKneeRot = { x: Math.max(0.05, cw * 0.45 + 0.12), y: 0, z: 0 };
    s.rightAnkleRot = { x: sw * 0.12, y: 0, z: 0 };
    s.leftShoulderRot = { x: -sw * 0.28, y: 0, z: 0.22 };
    s.leftElbowRot = { x: -0.34, y: 0, z: 0 };
    s.rightShoulderRot = { x: -0.24 + sw * 0.2, y: -0.1, z: -0.24 };
    s.rightElbowRot = { x: -0.58, y: 0, z: 0 };
    s.robeBillow = 0.32 + Math.abs(sw) * 0.12;
    s.hairSway = Math.sin(p - 0.7) * 0.14;
  } else if (pose === 'run') {
    const p = time * 8.2;
    const sw = Math.sin(p);
    const cw = Math.cos(p);
    s.hipsPosY = 0.96 + Math.abs(sw) * 0.075;
    s.hipsRot = { x: 0.14, y: sw * 0.16, z: cw * 0.03 };
    s.spineRot = { x: 0.12, y: -sw * 0.12, z: 0 };
    s.chestRot = { x: 0.1, y: -sw * 0.14, z: 0 };
    s.headRot = { x: -0.16, y: 0, z: 0 };
    s.leftHipRot = { x: sw * 0.72 - 0.08, y: 0, z: 0.02 };
    s.leftKneeRot = { x: Math.max(0.12, -cw * 0.85 + 0.3), y: 0, z: 0 };
    s.rightHipRot = { x: -sw * 0.72 - 0.08, y: 0, z: -0.02 };
    s.rightKneeRot = { x: Math.max(0.12, cw * 0.85 + 0.3), y: 0, z: 0 };
    s.leftShoulderRot = { x: -sw * 0.58 + 0.08, y: 0, z: 0.28 };
    s.leftElbowRot = { x: -0.78, y: 0, z: 0 };
    s.rightShoulderRot = { x: sw * 0.58 + 0.08, y: 0, z: -0.28 };
    s.rightElbowRot = { x: -0.78, y: 0, z: 0 };
    s.robeBillow = 0.62 + Math.abs(sw) * 0.16;
    s.hairSway = Math.sin(p - 0.8) * 0.24;
    s.ribbonSpeed = 1.8;
  } else if (pose === 'jump') {
    s.hipsPosY = 1.24 + Math.sin(time * 2.8) * 0.04;
    s.chestRot = { x: -0.08, y: 0, z: 0 };
    s.leftHipRot = { x: -0.46, y: 0.08, z: 0.08 };
    s.leftKneeRot = { x: 0.84, y: 0, z: 0 };
    s.rightHipRot = { x: 0.18, y: -0.05, z: -0.06 };
    s.rightKneeRot = { x: 0.42, y: 0, z: 0 };
    s.leftShoulderRot = { x: -0.42, y: 0, z: 0.54 };
    s.rightShoulderRot = { x: -0.52, y: 0, z: -0.58 };
    s.robeBillow = 0.56;
    s.hairSway = 0.18;
  } else if (pose === 'land') {
    s.hipsPosY = 0.86;
    s.spineRot = { x: 0.18, y: 0, z: 0 };
    s.chestRot = { x: 0.14, y: 0, z: 0 };
    s.headRot = { x: -0.18, y: 0, z: 0 };
    s.leftHipRot = { x: -0.46, y: 0.08, z: 0.1 };
    s.leftKneeRot = { x: 0.9, y: 0, z: 0 };
    s.rightHipRot = { x: -0.34, y: -0.08, z: -0.08 };
    s.rightKneeRot = { x: 0.72, y: 0, z: 0 };
    s.leftShoulderRot = { x: -0.22, y: 0, z: 0.44 };
    s.rightShoulderRot = { x: -0.22, y: 0, z: -0.44 };
    s.robeBillow = 0.42;
  } else if (pose === 'soul_heal') {
    const pulse = Math.sin(time * 2.8);
    s.hipsPosY = 1.0 + pulse * 0.02;
    s.chestRot = { x: -0.08, y: 0, z: 0 };
    s.headRot = { x: 0.06, y: 0, z: 0 };
    s.leftShoulderRot = { x: -0.92, y: -0.32, z: 0.24 };
    s.leftElbowRot = { x: -0.68, y: 0, z: 0 };
    s.rightShoulderRot = { x: -0.92, y: 0.32, z: -0.24 };
    s.rightElbowRot = { x: -0.68, y: 0, z: 0 };
    s.orbHeight = 1.56 + pulse * 0.05;
    s.orbScale = 1.38 + pulse * 0.12;
    s.ribbonSpeed = 2.0;
    s.auraWeight = 0.95;
    s.robeBillow = 0.36;
  } else if (pose === 'barrier') {
    const pulse = Math.sin(time * 2.4);
    s.hipsPosY = 0.97 + pulse * 0.015;
    s.chestRot = { x: -0.04, y: 0, z: 0 };
    s.leftHipRot = { x: -0.14, y: 0.1, z: 0.08 };
    s.leftKneeRot = { x: 0.22, y: 0, z: 0 };
    s.rightHipRot = { x: 0.12, y: -0.12, z: -0.08 };
    s.rightKneeRot = { x: 0.18, y: 0, z: 0 };
    s.leftShoulderRot = { x: -1.16, y: 0.12, z: 0.38 };
    s.leftElbowRot = { x: -0.26, y: 0, z: 0 };
    s.rightShoulderRot = { x: -1.16, y: -0.12, z: -0.38 };
    s.rightElbowRot = { x: -0.26, y: 0, z: 0 };
    s.orbHeight = 1.48;
    s.orbScale = 1.5;
    s.ribbonSpeed = 2.4;
    s.auraWeight = 1.0;
    s.robeBillow = 0.44;
  } else if (pose === 'purify') {
    const pulse = Math.sin(time * 3.4);
    s.hipsPosY = 1.08 + pulse * 0.03;
    s.chestRot = { x: -0.14, y: 0, z: 0 };
    s.headRot = { x: -0.18, y: 0, z: 0 };
    s.leftShoulderRot = { x: -1.62, y: 0.2, z: 0.52 };
    s.leftElbowRot = { x: -0.2, y: 0, z: 0 };
    s.rightShoulderRot = { x: -1.62, y: -0.2, z: -0.52 };
    s.rightElbowRot = { x: -0.2, y: 0, z: 0 };
    s.orbHeight = 1.92 + pulse * 0.06;
    s.orbScale = 1.65;
    s.ribbonSpeed = 2.8;
    s.auraWeight = 1.0;
    s.robeBillow = 0.58;
    s.hairSway = Math.sin(time * 3.2) * 0.18;
  } else if (pose === 'abyss_cast') {
    const pulse = Math.sin(time * 3.8);
    s.hipsPosY = 1.12 + pulse * 0.04;
    s.chestRot = { x: -0.1, y: 0.12, z: 0 };
    s.headRot = { x: -0.06, y: -0.1, z: 0.04 };
    s.leftShoulderRot = { x: -1.04, y: 0.34, z: 0.58 + pulse * 0.08 };
    s.leftElbowRot = { x: -0.45, y: 0, z: 0 };
    s.rightShoulderRot = { x: -1.28, y: -0.26, z: -0.48 - pulse * 0.08 };
    s.rightElbowRot = { x: -0.34, y: 0, z: 0 };
    s.leftHipRot = { x: -0.2, y: 0.1, z: 0.12 };
    s.leftKneeRot = { x: 0.36, y: 0, z: 0 };
    s.rightHipRot = { x: 0.16, y: -0.1, z: -0.1 };
    s.rightKneeRot = { x: 0.24, y: 0, z: 0 };
    s.orbHeight = 1.68 + pulse * 0.06;
    s.orbScale = 1.7;
    s.ribbonSpeed = 3.2;
    s.auraWeight = 1.0;
    s.robeBillow = 0.68;
    s.hairSway = Math.sin(time * 3.8) * 0.24;
  } else if (pose === 'fall') {
    const fl = Math.sin(time * 7.2);
    s.hipsPosY = 1.18 + fl * 0.03;
    s.spineRot = { x: -0.14, y: 0, z: 0 };
    s.headRot = { x: 0.24, y: 0, z: 0 };
    s.leftShoulderRot = { x: -0.78, y: 0.1, z: 0.78 + fl * 0.07 };
    s.rightShoulderRot = { x: -0.74, y: -0.1, z: -0.78 - fl * 0.07 };
    s.leftHipRot = { x: -0.32, y: 0.06, z: 0.1 };
    s.leftKneeRot = { x: 0.6, y: 0, z: 0 };
    s.rightHipRot = { x: 0.1, y: -0.06, z: -0.1 };
    s.rightKneeRot = { x: 0.34, y: 0, z: 0 };
    s.robeBillow = 0.88;
  } else if (pose === 'crouch') {
    s.hipsPosY = 0.64;
    s.spineRot = { x: 0.3, y: 0, z: 0 };
    s.chestRot = { x: 0.2, y: 0, z: 0 };
    s.headRot = { x: -0.44, y: 0, z: 0 };
    s.leftHipRot = { x: -1.14, y: 0.1, z: 0.12 };
    s.leftKneeRot = { x: 1.5, y: 0, z: 0 };
    s.rightHipRot = { x: -0.92, y: -0.1, z: -0.12 };
    s.rightKneeRot = { x: 1.4, y: 0, z: 0 };
    s.leftShoulderRot = { x: -0.42, y: 0.08, z: 0.36 };
    s.rightShoulderRot = { x: -0.34, y: -0.08, z: -0.38 };
    s.robeBillow = 0.24;
  } else if (pose === 'slide') {
    s.hipsPosY = 0.62;
    s.spineRot = { x: -0.16, y: 0.1, z: 0 };
    s.leftHipRot = { x: -1.22, y: 0.06, z: 0.08 };
    s.leftKneeRot = { x: 0.2, y: 0, z: 0 };
    s.rightHipRot = { x: -0.94, y: -0.14, z: -0.18 };
    s.rightKneeRot = { x: 1.34, y: 0, z: 0 };
    s.leftShoulderRot = { x: 0.34, y: 0, z: 0.54 };
    s.rightShoulderRot = { x: -0.84, y: -0.16, z: -0.44 };
    s.robeBillow = 0.74;
  } else if (pose === 'roll') {
    s.hipsPosY = 0.72;
    s.spineRot = { x: 0.54, y: 0, z: 0 };
    s.chestRot = { x: 0.46, y: 0, z: 0 };
    s.headRot = { x: 0.44, y: 0, z: 0 };
    s.leftHipRot = { x: -1.4, y: 0.06, z: 0.1 };
    s.leftKneeRot = { x: 1.82, y: 0, z: 0 };
    s.rightHipRot = { x: -1.34, y: -0.06, z: -0.1 };
    s.rightKneeRot = { x: 1.74, y: 0, z: 0 };
    s.leftShoulderRot = { x: -1.3, y: 0.3, z: 0.26 };
    s.rightShoulderRot = { x: -1.3, y: -0.3, z: -0.26 };
    s.robeBillow = 0.66;
  } else if (pose === 'vault') {
    const p = Math.min(1, Math.max(0, time));
    const arch = Math.sin(p * Math.PI);
    s.hipsPosY = 0.96 + arch * 0.22;
    s.hipsRot = { x: 0.16, y: arch * 0.46, z: -arch * 0.3 };
    s.leftShoulderRot = { x: -1.16, y: 0, z: 0.34 };
    s.rightShoulderRot = { x: -0.42, y: -0.22, z: -0.76 };
    s.leftHipRot = { x: -1.1 * arch - 0.22, y: 0.26, z: 0.32 };
    s.leftKneeRot = { x: 1.32 * arch + 0.32, y: 0, z: 0 };
    s.rightHipRot = { x: -0.7 * arch, y: -0.2, z: -0.38 };
    s.rightKneeRot = { x: 1.0 * arch + 0.24, y: 0, z: 0 };
    s.robeBillow = 0.74;
  } else if (pose === 'ledge_grab' || pose === 'ledge_hang' || pose === 'ledge_shimmy') {
    const sw = pose === 'ledge_shimmy' ? Math.sin(time * 6.8) : 0;
    s.hipsPosY = 0.88 + Math.abs(sw) * 0.03;
    s.headRot = { x: -0.4, y: sw * 0.18, z: 0 };
    s.leftShoulderRot = { x: -2.62 + sw * 0.25, y: 0.16, z: 0.28 };
    s.leftElbowRot = { x: -0.26, y: 0, z: 0 };
    s.rightShoulderRot = { x: -2.62 - sw * 0.25, y: -0.16, z: -0.28 };
    s.rightElbowRot = { x: -0.26, y: 0, z: 0 };
    s.leftHipRot = { x: -0.22, y: 0.08, z: 0.1 + sw * 0.14 };
    s.leftKneeRot = { x: 0.5, y: 0, z: 0 };
    s.rightHipRot = { x: -0.16, y: -0.08, z: -0.1 - sw * 0.14 };
    s.rightKneeRot = { x: 0.42, y: 0, z: 0 };
    s.robeBillow = 0.36;
  } else if (pose === 'ledge_climb') {
    const p = Math.min(1, Math.max(0, time));
    s.hipsPosY = 0.82 + p * 0.24;
    s.spineRot = { x: 0.24, y: 0, z: 0 };
    s.leftShoulderRot = { x: -2.36 + p * 1.85, y: 0.14, z: 0.26 };
    s.rightShoulderRot = { x: -2.36 + p * 1.85, y: -0.14, z: -0.26 };
    s.leftHipRot = { x: -1.14 * Math.sin(p * Math.PI * 0.85), y: 0.1, z: 0.12 };
    s.leftKneeRot = { x: 1.44 * Math.sin(p * Math.PI * 0.85), y: 0, z: 0 };
    s.robeBillow = 0.45;
  } else if (pose === 'cliff_climb') {
    const sw = Math.sin(time * 6.2);
    s.hipsPosY = 0.9 + Math.abs(sw) * 0.04;
    s.headRot = { x: -0.34, y: 0, z: 0 };
    s.leftShoulderRot = { x: -2.22 + sw * 0.5, y: 0.12, z: 0.32 };
    s.rightShoulderRot = { x: -2.22 - sw * 0.5, y: -0.12, z: -0.32 };
    s.leftHipRot = { x: -0.64 - sw * 0.34, y: 0.16, z: 0.2 };
    s.leftKneeRot = { x: 1.02 + sw * 0.3, y: 0, z: 0 };
    s.rightHipRot = { x: -0.64 + sw * 0.34, y: -0.16, z: -0.2 };
    s.rightKneeRot = { x: 1.02 - sw * 0.3, y: 0, z: 0 };
    s.robeBillow = 0.34;
  } else if (pose === 'backflip') {
    s.hipsPosY = 0.94;
    s.spineRot = { x: -0.2, y: 0, z: 0 };
    s.leftShoulderRot = { x: -1.12, y: 0.24, z: 0.54 };
    s.rightShoulderRot = { x: -1.12, y: -0.24, z: -0.54 };
    s.leftHipRot = { x: -1.2, y: 0.08, z: 0.1 };
    s.leftKneeRot = { x: 1.64, y: 0, z: 0 };
    s.rightHipRot = { x: -1.14, y: -0.08, z: -0.1 };
    s.rightKneeRot = { x: 1.58, y: 0, z: 0 };
    s.robeBillow = 0.88;
  } else if (pose === 'wall_run_left' || pose === 'wall_run_right') {
    const p = time * 10.0;
    const sw = Math.sin(p);
    const side = pose === 'wall_run_right' ? 1 : -1;
    s.hipsPosY = 0.98 + Math.abs(sw) * 0.075;
    s.hipsRot = { x: 0.2, y: side * -0.16 + sw * 0.14, z: side * -0.26 };
    s.spineRot = { x: 0.16, y: side * 0.12 - sw * 0.1, z: side * 0.08 };
    s.headRot = { x: -0.18, y: side * -0.12, z: side * 0.12 };
    s.leftHipRot = { x: sw * 0.82 - 0.12, y: 0.06, z: 0.06 };
    s.leftKneeRot = { x: Math.max(0.16, 0.42 - sw * 0.58), y: 0, z: 0 };
    s.rightHipRot = { x: -sw * 0.82 - 0.12, y: -0.06, z: -0.06 };
    s.rightKneeRot = { x: Math.max(0.16, 0.42 + sw * 0.58), y: 0, z: 0 };
    s.leftShoulderRot = { x: side < 0 ? -0.92 : -sw * 0.72, y: 0.12, z: side < 0 ? 0.62 : 0.3 };
    s.rightShoulderRot = { x: side > 0 ? -0.92 : sw * 0.72, y: -0.12, z: side > 0 ? -0.62 : -0.3 };
    s.robeBillow = 0.88;
    s.hairSway = Math.sin(p - 0.6) * 0.28;
  } else if (pose === 'wall_run_up') {
    const sw = Math.sin(time * 10.6);
    s.hipsPosY = 0.94 + Math.abs(sw) * 0.05;
    s.spineRot = { x: 0.34, y: 0, z: 0 };
    s.leftHipRot = { x: -0.92 + sw * 0.52, y: 0.06, z: 0.06 };
    s.leftKneeRot = { x: 1.2 - sw * 0.32, y: 0, z: 0 };
    s.rightHipRot = { x: -0.92 - sw * 0.52, y: -0.06, z: -0.06 };
    s.rightKneeRot = { x: 1.2 + sw * 0.32, y: 0, z: 0 };
    s.leftShoulderRot = { x: -2.0 + sw * 0.4, y: 0.12, z: 0.26 };
    s.rightShoulderRot = { x: -2.0 - sw * 0.4, y: -0.12, z: -0.26 };
    s.robeBillow = 0.74;
  } else if (pose === 'wall_slide') {
    s.hipsPosY = 0.86;
    s.leftShoulderRot = { x: -1.92, y: 0.16, z: 0.46 };
    s.rightShoulderRot = { x: -1.52, y: -0.16, z: -0.64 };
    s.leftHipRot = { x: -0.54, y: 0.08, z: 0.1 };
    s.leftKneeRot = { x: 0.98, y: 0, z: 0 };
    s.rightHipRot = { x: -0.3, y: -0.08, z: -0.1 };
    s.rightKneeRot = { x: 0.7, y: 0, z: 0 };
    s.robeBillow = 0.82;
  } else if (pose === 'wall_jump') {
    s.hipsPosY = 1.2;
    s.leftShoulderRot = { x: -0.88, y: 0.14, z: 0.58 };
    s.rightShoulderRot = { x: -0.26, y: -0.12, z: -0.74 };
    s.leftHipRot = { x: -0.72, y: 0.08, z: 0.08 };
    s.leftKneeRot = { x: 1.12, y: 0, z: 0 };
    s.rightHipRot = { x: 0.26, y: -0.08, z: -0.08 };
    s.rightKneeRot = { x: 0.42, y: 0, z: 0 };
    s.robeBillow = 0.86;
  } else if (pose === 'pillar_grab') {
    s.hipsPosY = 0.88;
    s.headRot = { x: -0.4, y: 0, z: 0 };
    s.leftShoulderRot = { x: -2.58, y: 0.16, z: 0.26 };
    s.rightShoulderRot = { x: -2.58, y: -0.16, z: -0.26 };
    s.leftHipRot = { x: -0.32, y: 0.1, z: 0.12 };
    s.leftKneeRot = { x: 0.8, y: 0, z: 0 };
    s.rightHipRot = { x: -0.26, y: -0.1, z: -0.12 };
    s.rightKneeRot = { x: 0.68, y: 0, z: 0 };
    s.robeBillow = 0.36;
  } else if (pose === 'pillar_perch') {
    s.hipsPosY = 0.72 + b * 0.015;
    s.spineRot = { x: 0.26, y: 0, z: 0 };
    s.leftHipRot = { x: -0.96, y: 0.14, z: 0.14 };
    s.leftKneeRot = { x: 1.42, y: 0, z: 0 };
    s.rightHipRot = { x: -0.76, y: -0.14, z: -0.14 };
    s.rightKneeRot = { x: 1.2, y: 0, z: 0 };
    s.leftShoulderRot = { x: -0.46, y: 0.12, z: 0.64 };
    s.rightShoulderRot = { x: 0.1, y: -0.1, z: -0.7 };
    s.robeBillow = 0.38;
  } else if (pose === 'beam_balance') {
    const wob = Math.sin(time * 2.8) * 0.14;
    s.hipsPosY = 0.94;
    s.spineRot = { x: 0.08, y: 0, z: wob };
    s.leftShoulderRot = { x: -0.12, y: 0, z: 1.18 + wob * 0.45 };
    s.rightShoulderRot = { x: -0.12, y: 0, z: -1.18 + wob * 0.45 };
    s.robeBillow = 0.32;
  } else if (pose === 'beam_hang') {
    const sw = Math.sin(time * 5.8) * 0.16;
    s.hipsPosY = 0.86;
    s.leftShoulderRot = { x: -2.66 + sw, y: 0.1, z: 0.18 };
    s.rightShoulderRot = { x: -2.66 - sw, y: -0.1, z: -0.18 };
    s.leftHipRot = { x: -0.22, y: 0.06, z: 0.06 };
    s.leftKneeRot = { x: 0.52, y: 0, z: 0 };
    s.rightHipRot = { x: -0.12, y: -0.06, z: -0.06 };
    s.rightKneeRot = { x: 0.42, y: 0, z: 0 };
    s.robeBillow = 0.38;
  } else if (pose === 'pole_swing' || pose === 'rope_swing') {
    const sw = Math.sin(time * 3.2);
    s.hipsPosY = 0.92;
    s.leftShoulderRot = { x: -2.7, y: 0.1, z: pose === 'rope_swing' ? 0.08 : 0.3 };
    s.rightShoulderRot = { x: -2.7, y: -0.1, z: pose === 'rope_swing' ? -0.08 : -0.3 };
    s.leftHipRot = { x: -0.4 + sw * 0.26, y: 0.06, z: 0.08 };
    s.leftKneeRot = { x: 0.7, y: 0, z: 0 };
    s.rightHipRot = { x: -0.16 + sw * 0.22, y: -0.06, z: -0.08 };
    s.rightKneeRot = { x: 0.52, y: 0, z: 0 };
    s.robeBillow = 0.88;
  } else if (pose === 'window_traverse') {
    const dive = Math.sin(Math.min(1, Math.max(0, time)) * Math.PI);
    s.hipsPosY = 0.78 + dive * 0.14;
    s.spineRot = { x: 0.46 * dive, y: 0, z: 0 };
    s.leftShoulderRot = { x: -1.4 * dive - 0.32, y: 0.12, z: 0.24 };
    s.rightShoulderRot = { x: -1.4 * dive - 0.32, y: -0.12, z: -0.24 };
    s.leftHipRot = { x: -1.06 * dive, y: 0.06, z: 0.08 };
    s.leftKneeRot = { x: 1.44 * dive, y: 0, z: 0 };
    s.rightHipRot = { x: -0.76 * dive, y: -0.06, z: -0.08 };
    s.rightKneeRot = { x: 1.18 * dive, y: 0, z: 0 };
    s.robeBillow = 0.86;
  } else if (pose === 'handhold_climb') {
    const reach = Math.sin(time * 5.6) * 0.24;
    s.hipsPosY = 0.94 + Math.abs(reach) * 0.04;
    s.spineRot = { x: -0.06, y: reach * 0.38, z: 0 };
    s.leftShoulderRot = { x: -2.48 + reach, y: 0.12, z: 0.34 };
    s.leftElbowRot = { x: -0.62, y: 0, z: 0 };
    s.rightShoulderRot = { x: -2.48 - reach, y: -0.12, z: -0.34 };
    s.rightElbowRot = { x: -0.62, y: 0, z: 0 };
    s.leftHipRot = { x: -0.48 - reach * 0.5, y: 0.06, z: 0.14 };
    s.leftKneeRot = { x: 0.74, y: 0, z: 0 };
    s.rightHipRot = { x: -0.34 + reach * 0.5, y: -0.06, z: -0.14 };
    s.rightKneeRot = { x: 0.6, y: 0, z: 0 };
    s.robeBillow = 0.3;
  } else if (pose === 'corner_wrap') {
    const arc = Math.sin(Math.min(1, Math.max(0, time)) * Math.PI);
    s.hipsPosY = 0.92;
    s.spineRot = { x: -0.08, y: 0.44 * arc, z: 0.18 * arc };
    s.leftShoulderRot = { x: -2.58, y: 0.2, z: 0.48 };
    s.rightShoulderRot = { x: -2.32, y: -0.18, z: -0.58 };
    s.leftHipRot = { x: -0.36, y: 0.08, z: 0.2 };
    s.leftKneeRot = { x: 0.64, y: 0, z: 0 };
    s.rightHipRot = { x: -0.5, y: -0.08, z: -0.12 };
    s.rightKneeRot = { x: 0.86, y: 0, z: 0 };
    s.robeBillow = 0.5;
  } else if (pose === 'chimney_climb') {
    const push = Math.sin(time * 5.8);
    s.hipsPosY = 0.9 + Math.abs(push) * 0.05;
    s.leftShoulderRot = { x: -1.68 - push * 0.24, y: 0.24, z: 0.9 };
    s.leftElbowRot = { x: -0.94, y: 0, z: 0 };
    s.rightShoulderRot = { x: -1.68 + push * 0.24, y: -0.24, z: -0.9 };
    s.rightElbowRot = { x: -0.94, y: 0, z: 0 };
    s.leftHipRot = { x: -0.94 + push * 0.26, y: 0.16, z: 0.26 };
    s.leftKneeRot = { x: 1.34, y: 0, z: 0 };
    s.rightHipRot = { x: -0.94 - push * 0.26, y: -0.16, z: -0.26 };
    s.rightKneeRot = { x: 1.34, y: 0, z: 0 };
    s.robeBillow = 0.36;
  } else if (pose === 'banner_hang') {
    s.hipsPosY = 0.88;
    s.leftShoulderRot = { x: -2.66, y: 0.12, z: 0.18 };
    s.rightShoulderRot = { x: -2.6, y: -0.12, z: -0.18 };
    s.leftHipRot = { x: -0.28, y: 0.06, z: 0.08 };
    s.leftKneeRot = { x: 0.64, y: 0, z: 0 };
    s.rightHipRot = { x: -0.14, y: -0.06, z: -0.08 };
    s.rightKneeRot = { x: 0.44, y: 0, z: 0 };
    s.robeBillow = 0.78;
  } else if (pose === 'chain_swing') {
    const sw = Math.sin(time * 3.5);
    s.hipsPosY = 0.92;
    s.leftShoulderRot = { x: -2.82, y: 0.08, z: 0.06 };
    s.rightShoulderRot = { x: -2.76, y: -0.08, z: -0.06 };
    s.leftHipRot = { x: -0.52 + sw * 0.32, y: 0.06, z: 0.08 };
    s.leftKneeRot = { x: 0.84, y: 0, z: 0 };
    s.rightHipRot = { x: -0.22 + sw * 0.28, y: -0.06, z: -0.08 };
    s.rightKneeRot = { x: 0.62, y: 0, z: 0 };
    s.robeBillow = 0.94;
  } else if (pose === 'tool_climb') {
    const strike = Math.sin(time * 6.2) * 0.28;
    s.hipsPosY = 0.94;
    s.leftShoulderRot = { x: -2.32 + strike, y: 0.12, z: 0.32 };
    s.leftElbowRot = { x: -0.8, y: 0, z: 0 };
    s.rightShoulderRot = { x: -2.32 - strike, y: -0.12, z: -0.32 };
    s.rightElbowRot = { x: -0.8, y: 0, z: 0 };
    s.leftHipRot = { x: -0.54, y: 0.06, z: 0.16 };
    s.leftKneeRot = { x: 0.88, y: 0, z: 0 };
    s.rightHipRot = { x: -0.36, y: -0.06, z: -0.16 };
    s.rightKneeRot = { x: 0.66, y: 0, z: 0 };
    s.robeBillow = 0.42;
  } else if (pose === 'long_jump') {
    const stretch = Math.sin(Math.min(1, Math.max(0, time)) * Math.PI);
    s.hipsPosY = 0.98 + stretch * 0.1;
    s.spineRot = { x: 0.32 * stretch, y: 0, z: 0 };
    s.leftShoulderRot = { x: -1.64 * stretch - 0.3, y: 0.12, z: 0.28 };
    s.rightShoulderRot = { x: -0.92 * stretch + 0.2, y: -0.1, z: -0.26 };
    s.leftHipRot = { x: -0.98 * stretch, y: 0.04, z: 0.06 };
    s.leftKneeRot = { x: 0.58 * stretch, y: 0, z: 0 };
    s.rightHipRot = { x: 0.66 * stretch, y: -0.04, z: -0.06 };
    s.rightKneeRot = { x: 0.44 * stretch, y: 0, z: 0 };
    s.robeBillow = 0.98;
  }

  return s;
}

export function lerpChawnPose(
  a: ChawnPoseSample,
  b: ChawnPoseSample,
  t: number
): ChawnPoseSample {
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
    orbHeight: lerpNum(a.orbHeight, b.orbHeight, t),
    orbScale: lerpNum(a.orbScale, b.orbScale, t),
    ribbonSpeed: lerpNum(a.ribbonSpeed, b.ribbonSpeed, t),
    auraWeight: lerpNum(a.auraWeight, b.auraWeight, t),
    robeBillow: lerpNum(a.robeBillow, b.robeBillow, t),
    hairSway: lerpNum(a.hairSway, b.hairSway, t),
  };
}

export function sampleChawnExpression(expr: ChawnExpression): ChawnExpressionParams {
  switch (expr) {
    case 'smiling':
      return { browTilt: -0.04, browDrop: 0.004, lidClose: 0.62, jawOpen: 0.02, eyeScale: 0.94 };
    case 'serious':
      return { browTilt: 0.2, browDrop: -0.004, lidClose: 0.24, jawOpen: 0, eyeScale: 1.0 };
    case 'abyss':
      return { browTilt: 0.34, browDrop: -0.007, lidClose: 0.16, jawOpen: 0.06, eyeScale: 1.1 };
    case 'calm':
    default:
      return { browTilt: 0.02, browDrop: 0.001, lidClose: 0.16, jawOpen: 0, eyeScale: 1.0 };
  }
}

export function lerpChawnExpression(
  a: ChawnExpressionParams,
  b: ChawnExpressionParams,
  t: number
): ChawnExpressionParams {
  return {
    browTilt: lerpNum(a.browTilt, b.browTilt, t),
    browDrop: lerpNum(a.browDrop, b.browDrop, t),
    lidClose: lerpNum(a.lidClose, b.lidClose, t),
    jawOpen: lerpNum(a.jawOpen, b.jawOpen, t),
    eyeScale: lerpNum(a.eyeScale, b.eyeScale, t),
  };
}
