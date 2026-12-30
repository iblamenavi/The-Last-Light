import { lerpNum, lerpTriplet, zeroTriplet, type EulerTriplet } from './types';

export type MotaForm = 'base' | 'arcane_overdrive';

export type MotaPose =
  | 'idle'
  | 'walk'
  | 'run'
  | 'jump'
  | 'fall'
  | 'land'
  | 'gravity'
  | 'void_sphere'
  | 'spatial_shift'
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

export type MotaExpression = 'serious' | 'angry' | 'smirking' | 'thinking';

export type MotaMagic = 'none' | 'gravity_command' | 'void_sphere' | 'arcane_seal';

export interface MotaPoseSample {
  hipsPosY: number;
  hipsRot: EulerTriplet;
  spineRot: EulerTriplet;
  chestRot: EulerTriplet;
  headRot: EulerTriplet;
  leftShoulderRot: EulerTriplet;
  leftElbowRot: EulerTriplet;
  rightShoulderRot: EulerTriplet;
  rightElbowRot: EulerTriplet;
  leftHipRot: EulerTriplet;
  leftKneeRot: EulerTriplet;
  rightHipRot: EulerTriplet;
  rightKneeRot: EulerTriplet;
  orbHeight: number;
  circleScale: number;
  rockOrbitSpeed: number;
  robeBillow: number;
}

export interface MotaExpressionParams {
  browTilt: number;
  browDrop: number;
  lidClose: number;
  jawOpen: number;
}

export function sampleMotaPose(pose: MotaPose, time: number, form: MotaForm = 'base'): MotaPoseSample {
  const b = Math.sin(time * 1.45);
  const s: MotaPoseSample = {
    hipsPosY: 0.96 + b * 0.012,
    hipsRot: zeroTriplet(),
    spineRot: { x: b * 0.016, y: 0, z: 0 },
    chestRot: { x: -0.02 + b * 0.018, y: 0, z: 0 },
    headRot: { x: 0.02, y: 0.04, z: 0 },
    leftShoulderRot: { x: -0.14 + b * 0.025, y: 0.08, z: 0.34 },
    leftElbowRot: { x: -0.52, y: 0, z: 0 },
    rightShoulderRot: { x: -0.45 + b * 0.025, y: -0.14, z: -0.36 },
    rightElbowRot: { x: -1.05, y: 0, z: 0 },
    leftHipRot: { x: -0.05, y: 0.14, z: 0.1 },
    leftKneeRot: { x: 0.12, y: 0, z: 0 },
    rightHipRot: { x: 0.04, y: -0.14, z: -0.1 },
    rightKneeRot: { x: 0.1, y: 0, z: 0 },
    orbHeight: 0.16 + b * 0.028,
    circleScale: form === 'arcane_overdrive' ? 1.1 : 0.0,
    rockOrbitSpeed: form === 'arcane_overdrive' ? 1.6 : 0.65,
    robeBillow: 0.08 + b * 0.03,
  };

  if (pose === 'walk') {
    const p = time * 3.8;
    const sw = Math.sin(p);
    const cw = Math.cos(p);
    s.hipsPosY = 0.95 + Math.abs(sw) * 0.032;
    s.hipsRot = { x: 0.03, y: sw * 0.1, z: cw * 0.045 };
    s.chestRot = { x: 0.04, y: -sw * 0.12, z: -cw * 0.03 };
    s.leftHipRot = { x: sw * 0.34, y: 0.12, z: 0.1 };
    s.leftKneeRot = { x: Math.max(0.08, -cw * 0.42 + 0.14), y: 0, z: 0 };
    s.rightHipRot = { x: -sw * 0.34, y: -0.12, z: -0.1 };
    s.rightKneeRot = { x: Math.max(0.08, cw * 0.42 + 0.14), y: 0, z: 0 };
    s.leftShoulderRot = { x: -sw * 0.28, y: 0, z: 0.34 };
    s.leftElbowRot = { x: -0.45, y: 0, z: 0 };
    s.rightShoulderRot = { x: sw * 0.22 - 0.25, y: -0.1, z: -0.34 };
    s.rightElbowRot = { x: -0.82, y: 0, z: 0 };
    s.robeBillow = 0.24 + Math.abs(sw) * 0.1;
  } else if (pose === 'run') {
    const p = time * 6.4;
    const sw = Math.sin(p);
    const cw = Math.cos(p);
    s.hipsPosY = 0.92 + Math.abs(sw) * 0.06;
    s.hipsRot = { x: 0.16, y: sw * 0.14, z: cw * 0.06 };
    s.spineRot = { x: 0.14, y: -sw * 0.1, z: 0 };
    s.headRot = { x: -0.2, y: 0, z: 0 };
    s.leftHipRot = { x: sw * 0.62 - 0.08, y: 0.1, z: 0.08 };
    s.leftKneeRot = { x: Math.max(0.14, -cw * 0.72 + 0.28), y: 0, z: 0 };
    s.rightHipRot = { x: -sw * 0.62 - 0.08, y: -0.1, z: -0.08 };
    s.rightKneeRot = { x: Math.max(0.14, cw * 0.72 + 0.28), y: 0, z: 0 };
    s.leftShoulderRot = { x: -sw * 0.56, y: 0, z: 0.36 };
    s.leftElbowRot = { x: -0.85, y: 0, z: 0 };
    s.rightShoulderRot = { x: sw * 0.56, y: 0, z: -0.36 };
    s.rightElbowRot = { x: -0.85, y: 0, z: 0 };
    s.robeBillow = 0.48;
  } else if (pose === 'jump') {
    s.hipsPosY = 1.15;
    s.leftHipRot = { x: -0.45, y: 0.12, z: 0.12 };
    s.leftKneeRot = { x: 0.76, y: 0, z: 0 };
    s.rightHipRot = { x: 0.18, y: -0.12, z: -0.12 };
    s.rightKneeRot = { x: 0.42, y: 0, z: 0 };
    s.leftShoulderRot = { x: -0.5, y: 0, z: 0.58 };
    s.rightShoulderRot = { x: -0.5, y: 0, z: -0.58 };
    s.robeBillow = 0.45;
  } else if (pose === 'land') {
    s.hipsPosY = 0.82;
    s.spineRot = { x: 0.24, y: 0, z: 0 };
    s.leftHipRot = { x: -0.48, y: 0.14, z: 0.14 };
    s.leftKneeRot = { x: 0.88, y: 0, z: 0 };
    s.rightHipRot = { x: -0.42, y: -0.14, z: -0.14 };
    s.rightKneeRot = { x: 0.82, y: 0, z: 0 };
    s.leftShoulderRot = { x: -0.2, y: 0, z: 0.55 };
    s.rightShoulderRot = { x: -0.2, y: 0, z: -0.55 };
    s.robeBillow = 0.4;
  } else if (pose === 'gravity') {
    const pulse = Math.sin(time * 3.0);
    s.hipsPosY = 0.9 + pulse * 0.015;
    s.chestRot = { x: -0.06, y: 0, z: 0 };
    s.leftShoulderRot = { x: -0.82, y: 0.28, z: 0.74 };
    s.leftElbowRot = { x: -0.42, y: 0, z: 0 };
    s.rightShoulderRot = { x: -0.82, y: -0.28, z: -0.74 };
    s.rightElbowRot = { x: -0.42, y: 0, z: 0 };
    s.leftHipRot = { x: -0.18, y: 0.18, z: 0.16 };
    s.leftKneeRot = { x: 0.34, y: 0, z: 0 };
    s.rightHipRot = { x: -0.18, y: -0.18, z: -0.16 };
    s.rightKneeRot = { x: 0.34, y: 0, z: 0 };
    s.circleScale = 1.25;
    s.rockOrbitSpeed = 2.4;
    s.robeBillow = 0.58;
  } else if (pose === 'void_sphere') {
    s.chestRot = { x: -0.08, y: -0.14, z: 0 };
    s.leftShoulderRot = { x: -1.12, y: 0.15, z: 0.46 };
    s.leftElbowRot = { x: -0.32, y: 0, z: 0 };
    s.rightShoulderRot = { x: -1.25, y: -0.2, z: -0.38 };
    s.rightElbowRot = { x: -0.45, y: 0, z: 0 };
    s.orbHeight = 0.34 + Math.sin(time * 4.2) * 0.04;
    s.circleScale = 1.05;
    s.rockOrbitSpeed = 1.9;
    s.robeBillow = 0.46;
  } else if (pose === 'spatial_shift') {
    s.hipsPosY = 1.04 + Math.sin(time * 3.8) * 0.04;
    s.chestRot = { x: -0.1, y: 0.2, z: 0 };
    s.leftShoulderRot = { x: -0.58, y: 0.25, z: 0.92 };
    s.leftElbowRot = { x: -0.62, y: 0, z: 0 };
    s.rightShoulderRot = { x: -0.95, y: -0.22, z: -0.5 };
    s.rightElbowRot = { x: -0.78, y: 0, z: 0 };
    s.circleScale = 1.35;
    s.rockOrbitSpeed = 2.9;
    s.robeBillow = 0.72;
  } else if (pose === 'fall') {
    s.hipsPosY = 1.12;
    s.spineRot = { x: -0.12, y: 0, z: 0 };
    s.leftShoulderRot = { x: -0.78, y: 0.1, z: 0.74 };
    s.rightShoulderRot = { x: -0.78, y: -0.1, z: -0.74 };
    s.leftHipRot = { x: -0.28, y: 0.1, z: 0.12 };
    s.leftKneeRot = { x: 0.56, y: 0, z: 0 };
    s.rightHipRot = { x: 0.1, y: -0.1, z: -0.12 };
    s.rightKneeRot = { x: 0.34, y: 0, z: 0 };
    s.robeBillow = 0.78;
  } else if (pose === 'crouch') {
    s.hipsPosY = 0.6;
    s.spineRot = { x: 0.3, y: 0, z: 0 };
    s.headRot = { x: -0.42, y: 0, z: 0 };
    s.leftHipRot = { x: -1.12, y: 0.14, z: 0.14 };
    s.leftKneeRot = { x: 1.48, y: 0, z: 0 };
    s.rightHipRot = { x: -0.92, y: -0.14, z: -0.14 };
    s.rightKneeRot = { x: 1.38, y: 0, z: 0 };
    s.leftShoulderRot = { x: -0.45, y: 0.1, z: 0.4 };
    s.rightShoulderRot = { x: -0.35, y: -0.1, z: -0.4 };
    s.robeBillow = 0.2;
  } else if (pose === 'slide') {
    s.hipsPosY = 0.6;
    s.spineRot = { x: -0.18, y: 0.12, z: 0 };
    s.leftHipRot = { x: -1.18, y: 0.08, z: 0.12 };
    s.leftKneeRot = { x: 0.22, y: 0, z: 0 };
    s.rightHipRot = { x: -0.92, y: -0.16, z: -0.2 };
    s.rightKneeRot = { x: 1.32, y: 0, z: 0 };
    s.leftShoulderRot = { x: 0.3, y: 0, z: 0.56 };
    s.rightShoulderRot = { x: -0.82, y: -0.15, z: -0.48 };
    s.robeBillow = 0.64;
  } else if (pose === 'roll') {
    s.hipsPosY = 0.7;
    s.spineRot = { x: 0.52, y: 0, z: 0 };
    s.chestRot = { x: 0.45, y: 0, z: 0 };
    s.headRot = { x: 0.44, y: 0, z: 0 };
    s.leftHipRot = { x: -1.36, y: 0.08, z: 0.14 };
    s.leftKneeRot = { x: 1.72, y: 0, z: 0 };
    s.rightHipRot = { x: -1.32, y: -0.08, z: -0.14 };
    s.rightKneeRot = { x: 1.66, y: 0, z: 0 };
    s.leftShoulderRot = { x: -1.26, y: 0.32, z: 0.3 };
    s.rightShoulderRot = { x: -1.26, y: -0.32, z: -0.3 };
  } else if (pose === 'vault') {
    const p = Math.min(1, Math.max(0, time));
    const arch = Math.sin(p * Math.PI);
    s.hipsPosY = 0.92 + arch * 0.22;
    s.hipsRot = { x: 0.18, y: arch * 0.42, z: -arch * 0.28 };
    s.leftShoulderRot = { x: -1.15, y: 0, z: 0.38 };
    s.rightShoulderRot = { x: -0.45, y: -0.22, z: -0.72 };
    s.leftHipRot = { x: -1.05 * arch - 0.2, y: 0.24, z: 0.3 };
    s.leftKneeRot = { x: 1.28 * arch + 0.32, y: 0, z: 0 };
    s.rightHipRot = { x: -0.68 * arch, y: -0.2, z: -0.36 };
    s.rightKneeRot = { x: 0.96 * arch + 0.24, y: 0, z: 0 };
  } else if (pose === 'ledge_grab' || pose === 'ledge_hang' || pose === 'ledge_shimmy') {
    const sw = pose === 'ledge_shimmy' ? Math.sin(time * 6.5) : 0;
    s.hipsPosY = 0.85 + Math.abs(sw) * 0.03;
    s.headRot = { x: -0.38, y: sw * 0.16, z: 0 };
    s.leftShoulderRot = { x: -2.55 + sw * 0.24, y: 0.16, z: 0.34 };
    s.leftElbowRot = { x: -0.28, y: 0, z: 0 };
    s.rightShoulderRot = { x: -2.55 - sw * 0.24, y: -0.16, z: -0.34 };
    s.rightElbowRot = { x: -0.28, y: 0, z: 0 };
    s.leftHipRot = { x: -0.22, y: 0.1, z: 0.12 + sw * 0.12 };
    s.leftKneeRot = { x: 0.48, y: 0, z: 0 };
    s.rightHipRot = { x: -0.16, y: -0.1, z: -0.12 - sw * 0.12 };
    s.rightKneeRot = { x: 0.42, y: 0, z: 0 };
  } else if (pose === 'ledge_climb') {
    const p = Math.min(1, Math.max(0, time));
    s.hipsPosY = 0.8 + p * 0.22;
    s.spineRot = { x: 0.24, y: 0, z: 0 };
    s.leftShoulderRot = { x: -2.3 + p * 1.8, y: 0.14, z: 0.3 };
    s.rightShoulderRot = { x: -2.3 + p * 1.8, y: -0.14, z: -0.3 };
    s.leftHipRot = { x: -1.1 * Math.sin(p * Math.PI * 0.85), y: 0.12, z: 0.14 };
    s.leftKneeRot = { x: 1.4 * Math.sin(p * Math.PI * 0.85), y: 0, z: 0 };
  } else if (pose === 'cliff_climb') {
    const sw = Math.sin(time * 5.8);
    s.hipsPosY = 0.88 + Math.abs(sw) * 0.04;
    s.headRot = { x: -0.34, y: 0, z: 0 };
    s.leftShoulderRot = { x: -2.2 + sw * 0.48, y: 0.14, z: 0.38 };
    s.rightShoulderRot = { x: -2.2 - sw * 0.48, y: -0.14, z: -0.38 };
    s.leftHipRot = { x: -0.62 - sw * 0.32, y: 0.16, z: 0.2 };
    s.leftKneeRot = { x: 0.98 + sw * 0.28, y: 0, z: 0 };
    s.rightHipRot = { x: -0.62 + sw * 0.32, y: -0.16, z: -0.2 };
    s.rightKneeRot = { x: 0.98 - sw * 0.28, y: 0, z: 0 };
  } else if (pose === 'backflip') {
    s.hipsPosY = 0.9;
    s.spineRot = { x: -0.2, y: 0, z: 0 };
    s.leftShoulderRot = { x: -1.08, y: 0.22, z: 0.56 };
    s.rightShoulderRot = { x: -1.08, y: -0.22, z: -0.56 };
    s.leftHipRot = { x: -1.16, y: 0.1, z: 0.12 };
    s.leftKneeRot = { x: 1.56, y: 0, z: 0 };
    s.rightHipRot = { x: -1.1, y: -0.1, z: -0.12 };
    s.rightKneeRot = { x: 1.5, y: 0, z: 0 };
    s.robeBillow = 0.78;
  } else if (pose === 'wall_run_left' || pose === 'wall_run_right') {
    const p = time * 8.4;
    const sw = Math.sin(p);
    const side = pose === 'wall_run_right' ? 1 : -1;
    s.hipsPosY = 0.94 + Math.abs(sw) * 0.06;
    s.hipsRot = { x: 0.2, y: side * -0.14 + sw * 0.14, z: side * -0.24 };
    s.spineRot = { x: 0.16, y: side * 0.1, z: side * 0.08 };
    s.leftHipRot = { x: sw * 0.74 - 0.1, y: 0.08, z: 0.08 };
    s.leftKneeRot = { x: Math.max(0.18, 0.45 - sw * 0.55), y: 0, z: 0 };
    s.rightHipRot = { x: -sw * 0.74 - 0.1, y: -0.08, z: -0.08 };
    s.rightKneeRot = { x: Math.max(0.18, 0.45 + sw * 0.55), y: 0, z: 0 };
    s.leftShoulderRot = { x: side < 0 ? -0.88 : -sw * 0.65, y: 0.1, z: side < 0 ? 0.62 : 0.36 };
    s.rightShoulderRot = { x: side > 0 ? -0.88 : sw * 0.65, y: -0.1, z: side > 0 ? -0.62 : -0.36 };
    s.robeBillow = 0.76;
  } else if (pose === 'wall_run_up') {
    const sw = Math.sin(time * 9.2);
    s.hipsPosY = 0.92 + Math.abs(sw) * 0.04;
    s.spineRot = { x: 0.32, y: 0, z: 0 };
    s.leftHipRot = { x: -0.86 + sw * 0.48, y: 0.1, z: 0.1 };
    s.leftKneeRot = { x: 1.15 - sw * 0.3, y: 0, z: 0 };
    s.rightHipRot = { x: -0.86 - sw * 0.48, y: -0.1, z: -0.1 };
    s.rightKneeRot = { x: 1.15 + sw * 0.3, y: 0, z: 0 };
    s.leftShoulderRot = { x: -1.95 + sw * 0.38, y: 0.14, z: 0.32 };
    s.rightShoulderRot = { x: -1.95 - sw * 0.38, y: -0.14, z: -0.32 };
    s.robeBillow = 0.62;
  } else if (pose === 'wall_slide') {
    s.hipsPosY = 0.84;
    s.leftShoulderRot = { x: -1.88, y: 0.16, z: 0.52 };
    s.rightShoulderRot = { x: -1.48, y: -0.16, z: -0.68 };
    s.leftHipRot = { x: -0.52, y: 0.12, z: 0.14 };
    s.leftKneeRot = { x: 0.94, y: 0, z: 0 };
    s.rightHipRot = { x: -0.3, y: -0.12, z: -0.14 };
    s.rightKneeRot = { x: 0.68, y: 0, z: 0 };
    s.robeBillow = 0.72;
  } else if (pose === 'wall_jump') {
    s.hipsPosY = 1.14;
    s.leftShoulderRot = { x: -0.86, y: 0.14, z: 0.64 };
    s.rightShoulderRot = { x: -0.26, y: -0.14, z: -0.74 };
    s.leftHipRot = { x: -0.68, y: 0.12, z: 0.12 };
    s.leftKneeRot = { x: 1.08, y: 0, z: 0 };
    s.rightHipRot = { x: 0.24, y: -0.1, z: -0.12 };
    s.rightKneeRot = { x: 0.42, y: 0, z: 0 };
    s.robeBillow = 0.74;
  } else if (pose === 'pillar_grab') {
    s.hipsPosY = 0.85;
    s.headRot = { x: -0.38, y: 0, z: 0 };
    s.leftShoulderRot = { x: -2.52, y: 0.18, z: 0.34 };
    s.rightShoulderRot = { x: -2.52, y: -0.18, z: -0.34 };
    s.leftHipRot = { x: -0.3, y: 0.12, z: 0.16 };
    s.leftKneeRot = { x: 0.78, y: 0, z: 0 };
    s.rightHipRot = { x: -0.24, y: -0.12, z: -0.16 };
    s.rightKneeRot = { x: 0.66, y: 0, z: 0 };
  } else if (pose === 'pillar_perch') {
    s.hipsPosY = 0.7;
    s.spineRot = { x: 0.26, y: 0, z: 0 };
    s.leftHipRot = { x: -0.94, y: 0.16, z: 0.16 };
    s.leftKneeRot = { x: 1.38, y: 0, z: 0 };
    s.rightHipRot = { x: -0.74, y: -0.16, z: -0.16 };
    s.rightKneeRot = { x: 1.18, y: 0, z: 0 };
    s.leftShoulderRot = { x: -0.44, y: 0.12, z: 0.68 };
    s.rightShoulderRot = { x: 0.1, y: -0.1, z: -0.72 };
  } else if (pose === 'beam_balance') {
    const wob = Math.sin(time * 2.6) * 0.12;
    s.hipsPosY = 0.9;
    s.spineRot = { x: 0.08, y: 0, z: wob };
    s.leftShoulderRot = { x: -0.14, y: 0, z: 1.16 + wob * 0.45 };
    s.rightShoulderRot = { x: -0.14, y: 0, z: -1.16 + wob * 0.45 };
  } else if (pose === 'beam_hang') {
    const sw = Math.sin(time * 5.6) * 0.16;
    s.hipsPosY = 0.84;
    s.leftShoulderRot = { x: -2.6 + sw, y: 0.12, z: 0.24 };
    s.rightShoulderRot = { x: -2.6 - sw, y: -0.12, z: -0.24 };
    s.leftHipRot = { x: -0.22, y: 0.1, z: 0.1 };
    s.leftKneeRot = { x: 0.5, y: 0, z: 0 };
    s.rightHipRot = { x: -0.12, y: -0.1, z: -0.1 };
    s.rightKneeRot = { x: 0.4, y: 0, z: 0 };
  } else if (pose === 'pole_swing' || pose === 'rope_swing') {
    const sw = Math.sin(time * 3.0);
    s.hipsPosY = 0.88;
    s.leftShoulderRot = { x: -2.64, y: 0.14, z: pose === 'rope_swing' ? 0.12 : 0.36 };
    s.rightShoulderRot = { x: -2.64, y: -0.14, z: pose === 'rope_swing' ? -0.12 : -0.36 };
    s.leftHipRot = { x: -0.36 + sw * 0.24, y: 0.1, z: 0.12 };
    s.leftKneeRot = { x: 0.66, y: 0, z: 0 };
    s.rightHipRot = { x: -0.14 + sw * 0.2, y: -0.1, z: -0.12 };
    s.rightKneeRot = { x: 0.48, y: 0, z: 0 };
    s.robeBillow = 0.78;
  } else if (pose === 'window_traverse') {
    const dive = Math.sin(Math.min(1, Math.max(0, time)) * Math.PI);
    s.hipsPosY = 0.76 + dive * 0.12;
    s.spineRot = { x: 0.44 * dive, y: 0, z: 0 };
    s.leftShoulderRot = { x: -1.35 * dive - 0.3, y: 0.12, z: 0.3 };
    s.rightShoulderRot = { x: -1.35 * dive - 0.3, y: -0.12, z: -0.3 };
    s.leftHipRot = { x: -1.0 * dive, y: 0.1, z: 0.12 };
    s.leftKneeRot = { x: 1.38 * dive, y: 0, z: 0 };
    s.rightHipRot = { x: -0.72 * dive, y: -0.1, z: -0.12 };
    s.rightKneeRot = { x: 1.12 * dive, y: 0, z: 0 };
    s.robeBillow = 0.76;
  } else if (pose === 'handhold_climb') {
    const reach = Math.sin(time * 4.8) * 0.18;
    s.hipsPosY = 0.92 + Math.abs(reach) * 0.03;
    s.spineRot = { x: -0.05, y: reach * 0.28, z: 0 };
    s.leftShoulderRot = { x: -2.32 + reach, y: 0.16, z: 0.4 };
    s.leftElbowRot = { x: -0.72, y: 0, z: 0 };
    s.rightShoulderRot = { x: -2.32 - reach, y: -0.16, z: -0.4 };
    s.rightElbowRot = { x: -0.72, y: 0, z: 0 };
    s.leftHipRot = { x: -0.42, y: 0.1, z: 0.18 };
    s.leftKneeRot = { x: 0.68, y: 0, z: 0 };
    s.rightHipRot = { x: -0.28, y: -0.1, z: -0.18 };
    s.rightKneeRot = { x: 0.54, y: 0, z: 0 };
    s.robeBillow = 0.24;
  } else if (pose === 'corner_wrap') {
    const arc = Math.sin(Math.min(1, Math.max(0, time)) * Math.PI);
    s.hipsPosY = 0.9;
    s.spineRot = { x: -0.06, y: 0.36 * arc, z: 0.14 * arc };
    s.leftShoulderRot = { x: -2.44, y: 0.2, z: 0.5 };
    s.rightShoulderRot = { x: -2.2, y: -0.16, z: -0.58 };
    s.leftHipRot = { x: -0.3, y: 0.12, z: 0.22 };
    s.leftKneeRot = { x: 0.56, y: 0, z: 0 };
    s.rightHipRot = { x: -0.42, y: -0.12, z: -0.14 };
    s.rightKneeRot = { x: 0.78, y: 0, z: 0 };
    s.robeBillow = 0.42;
  } else if (pose === 'chimney_climb') {
    const push = Math.sin(time * 5.2);
    s.hipsPosY = 0.88 + Math.abs(push) * 0.04;
    s.leftShoulderRot = { x: -1.58 - push * 0.2, y: 0.22, z: 0.88 };
    s.leftElbowRot = { x: -0.92, y: 0, z: 0 };
    s.rightShoulderRot = { x: -1.58 + push * 0.2, y: -0.22, z: -0.88 };
    s.rightElbowRot = { x: -0.92, y: 0, z: 0 };
    s.leftHipRot = { x: -0.86 + push * 0.22, y: 0.18, z: 0.26 };
    s.leftKneeRot = { x: 1.24, y: 0, z: 0 };
    s.rightHipRot = { x: -0.86 - push * 0.22, y: -0.18, z: -0.26 };
    s.rightKneeRot = { x: 1.24, y: 0, z: 0 };
    s.robeBillow = 0.3;
  } else if (pose === 'banner_hang') {
    s.hipsPosY = 0.86;
    s.leftShoulderRot = { x: -2.54, y: 0.14, z: 0.24 };
    s.rightShoulderRot = { x: -2.5, y: -0.14, z: -0.24 };
    s.leftHipRot = { x: -0.24, y: 0.1, z: 0.12 };
    s.leftKneeRot = { x: 0.56, y: 0, z: 0 };
    s.rightHipRot = { x: -0.1, y: -0.08, z: -0.1 };
    s.rightKneeRot = { x: 0.38, y: 0, z: 0 };
    s.robeBillow = 0.66;
  } else if (pose === 'chain_swing') {
    const sw = Math.sin(time * 3.1);
    s.hipsPosY = 0.88;
    s.leftShoulderRot = { x: -2.72, y: 0.1, z: 0.08 };
    s.rightShoulderRot = { x: -2.68, y: -0.1, z: -0.08 };
    s.leftHipRot = { x: -0.44 + sw * 0.28, y: 0.1, z: 0.12 };
    s.leftKneeRot = { x: 0.74, y: 0, z: 0 };
    s.rightHipRot = { x: -0.18 + sw * 0.24, y: -0.1, z: -0.12 };
    s.rightKneeRot = { x: 0.54, y: 0, z: 0 };
    s.robeBillow = 0.86;
  } else if (pose === 'tool_climb') {
    const strike = Math.sin(time * 5.6) * 0.24;
    s.hipsPosY = 0.92;
    s.leftShoulderRot = { x: -2.2 + strike, y: 0.14, z: 0.36 };
    s.leftElbowRot = { x: -0.84, y: 0, z: 0 };
    s.rightShoulderRot = { x: -2.2 - strike, y: -0.14, z: -0.36 };
    s.rightElbowRot = { x: -0.84, y: 0, z: 0 };
    s.leftHipRot = { x: -0.48, y: 0.1, z: 0.18 };
    s.leftKneeRot = { x: 0.8, y: 0, z: 0 };
    s.rightHipRot = { x: -0.32, y: -0.1, z: -0.18 };
    s.rightKneeRot = { x: 0.58, y: 0, z: 0 };
    s.robeBillow = 0.34;
  } else if (pose === 'long_jump') {
    const stretch = Math.sin(Math.min(1, Math.max(0, time)) * Math.PI);
    s.hipsPosY = 0.94 + stretch * 0.08;
    s.spineRot = { x: 0.3 * stretch, y: 0, z: 0 };
    s.leftShoulderRot = { x: -1.48 * stretch - 0.28, y: 0.14, z: 0.32 };
    s.rightShoulderRot = { x: -0.82 * stretch + 0.18, y: -0.12, z: -0.3 };
    s.leftHipRot = { x: -0.88 * stretch, y: 0.08, z: 0.1 };
    s.leftKneeRot = { x: 0.52 * stretch, y: 0, z: 0 };
    s.rightHipRot = { x: 0.58 * stretch, y: -0.08, z: -0.1 };
    s.rightKneeRot = { x: 0.38 * stretch, y: 0, z: 0 };
    s.robeBillow = 0.9;
  }

  return s;
}

export function lerpMotaPose(a: MotaPoseSample, b: MotaPoseSample, t: number): MotaPoseSample {
  return {
    hipsPosY: lerpNum(a.hipsPosY, b.hipsPosY, t),
    hipsRot: lerpTriplet(a.hipsRot, b.hipsRot, t),
    spineRot: lerpTriplet(a.spineRot, b.spineRot, t),
    chestRot: lerpTriplet(a.chestRot, b.chestRot, t),
    headRot: lerpTriplet(a.headRot, b.headRot, t),
    leftShoulderRot: lerpTriplet(a.leftShoulderRot, b.leftShoulderRot, t),
    leftElbowRot: lerpTriplet(a.leftElbowRot, b.leftElbowRot, t),
    rightShoulderRot: lerpTriplet(a.rightShoulderRot, b.rightShoulderRot, t),
    rightElbowRot: lerpTriplet(a.rightElbowRot, b.rightElbowRot, t),
    leftHipRot: lerpTriplet(a.leftHipRot, b.leftHipRot, t),
    leftKneeRot: lerpTriplet(a.leftKneeRot, b.leftKneeRot, t),
    rightHipRot: lerpTriplet(a.rightHipRot, b.rightHipRot, t),
    rightKneeRot: lerpTriplet(a.rightKneeRot, b.rightKneeRot, t),
    orbHeight: lerpNum(a.orbHeight, b.orbHeight, t),
    circleScale: lerpNum(a.circleScale, b.circleScale, t),
    rockOrbitSpeed: lerpNum(a.rockOrbitSpeed, b.rockOrbitSpeed, t),
    robeBillow: lerpNum(a.robeBillow, b.robeBillow, t),
  };
}

export function sampleMotaExpression(expr: MotaExpression): MotaExpressionParams {
  switch (expr) {
    case 'angry':
      return { browTilt: 0.38, browDrop: -0.008, lidClose: 0.14, jawOpen: 0.28 };
    case 'smirking':
      return { browTilt: 0.1, browDrop: 0.002, lidClose: 0.32, jawOpen: 0.04 };
    case 'thinking':
      return { browTilt: 0.16, browDrop: -0.004, lidClose: 0.26, jawOpen: 0 };
    case 'serious':
    default:
      return { browTilt: 0.22, browDrop: -0.005, lidClose: 0.2, jawOpen: 0 };
  }
}

export function lerpMotaExpression(
  a: MotaExpressionParams,
  b: MotaExpressionParams,
  t: number
): MotaExpressionParams {
  return {
    browTilt: lerpNum(a.browTilt, b.browTilt, t),
    browDrop: lerpNum(a.browDrop, b.browDrop, t),
    lidClose: lerpNum(a.lidClose, b.lidClose, t),
    jawOpen: lerpNum(a.jawOpen, b.jawOpen, t),
  };
}
