import type { LaringaExpression, LaringaForm, LaringaMagic, LaringaPose } from './laringaPoses';
import type { MotaExpression, MotaForm, MotaMagic, MotaPose } from './motaPoses';
import type { ChawnExpression, ChawnForm, ChawnMagic, ChawnPose } from './chawnPoses';
import type { ByakkoExpression, ByakkoMagic, ByakkoPose, ByakkoStage } from './byakkoPoses';

export interface PreviewPresetSpec {
  label: string;
  yaw: number;
  pitch: number;
  distance: number;
  targetY: number;
  targetX?: number;
  targetZ?: number;
}

export type AbyssalCameraPreset = 'full' | 'front' | 'side' | 'rear' | 'face' | 'special';

export const LARINGA_PRESETS: Record<AbyssalCameraPreset, PreviewPresetSpec> = {
  full: { label: 'Full', yaw: 0.42, pitch: 0.08, distance: 4.5, targetY: 0.96 },
  front: { label: 'Front', yaw: 0.0, pitch: 0.06, distance: 4.25, targetY: 0.96 },
  side: { label: 'Side', yaw: Math.PI / 2, pitch: 0.06, distance: 4.2, targetY: 0.96 },
  rear: { label: 'Back', yaw: Math.PI, pitch: 0.08, distance: 4.45, targetY: 0.98 },
  face: { label: 'Face', yaw: 0.06, pitch: 0.03, distance: 0.88, targetY: 1.72 },
  special: { label: 'Wings', yaw: 0.34, pitch: 0.1, distance: 6.1, targetY: 1.18 },
};

export const MOTA_PRESETS: Record<AbyssalCameraPreset, PreviewPresetSpec> = {
  full: { label: 'Full', yaw: 0.44, pitch: 0.1, distance: 4.75, targetY: 0.98 },
  front: { label: 'Front', yaw: 0.0, pitch: 0.07, distance: 4.45, targetY: 0.98 },
  side: { label: 'Side', yaw: Math.PI / 2, pitch: 0.07, distance: 4.35, targetY: 0.98 },
  rear: { label: 'Back', yaw: Math.PI, pitch: 0.08, distance: 4.55, targetY: 0.98 },
  face: { label: 'Face', yaw: 0.06, pitch: 0.03, distance: 1.05, targetY: 1.78 },
  special: { label: 'Magic', yaw: 0.48, pitch: 0.16, distance: 5.25, targetY: 1.06 },
};

export const CHAWN_PRESETS: Record<AbyssalCameraPreset, PreviewPresetSpec> = {
  full: { label: 'Full', yaw: 0.4, pitch: 0.08, distance: 4.35, targetY: 0.94 },
  front: { label: 'Front', yaw: 0.0, pitch: 0.06, distance: 4.15, targetY: 0.94 },
  side: { label: 'Side', yaw: Math.PI / 2, pitch: 0.06, distance: 4.05, targetY: 0.94 },
  rear: { label: 'Back', yaw: Math.PI, pitch: 0.08, distance: 4.25, targetY: 0.94 },
  face: { label: 'Face', yaw: 0.05, pitch: 0.03, distance: 0.88, targetY: 1.71 },
  special: { label: 'Orb', yaw: -0.48, pitch: 0.08, distance: 2.25, targetY: 1.44, targetX: -0.2 },
};

export const BYAKKO_PRESETS: Record<AbyssalCameraPreset, PreviewPresetSpec> = {
  full: { label: 'Full', yaw: 0.62, pitch: 0.14, distance: 4.1, targetY: 0.82 },
  front: { label: 'Front', yaw: 0.0, pitch: 0.08, distance: 3.7, targetY: 0.82, targetZ: 0.15 },
  side: { label: 'Side', yaw: Math.PI / 2, pitch: 0.07, distance: 4.25, targetY: 0.82 },
  rear: { label: 'Back', yaw: Math.PI, pitch: 0.14, distance: 4.25, targetY: 0.84 },
  face: { label: 'Face', yaw: 0.14, pitch: 0.04, distance: 1.35, targetY: 1.15, targetZ: 0.68 },
  special: { label: 'Wings', yaw: 0.52, pitch: 0.18, distance: 5.95, targetY: 1.24 },
};

export const LARINGA_FORM_OPTIONS: Array<{ id: LaringaForm; label: string }> = [
  { id: 'base', label: 'Base' },
  { id: 'tiger_resonance', label: 'Tiger Resonance' },
  { id: 'abyssal_avatar', label: 'Abyssal Avatar' },
];

export const LARINGA_POSE_OPTIONS: Array<{ id: LaringaPose; label: string }> = [
  { id: 'idle', label: 'Idle' },
  { id: 'walk', label: 'Walk' },
  { id: 'run', label: 'Run' },
  { id: 'jump', label: 'Jump' },
  { id: 'land', label: 'Land' },
  { id: 'combat_ready', label: 'Ready' },
  { id: 'strike', label: 'Strike' },
  { id: 'ability', label: 'Ability' },
];

export const LARINGA_EXPR_OPTIONS: Array<{ id: LaringaExpression; label: string }> = [
  { id: 'calm', label: 'Calm' },
  { id: 'serious', label: 'Serious' },
  { id: 'arrogant', label: 'Arrogant' },
  { id: 'furious', label: 'Furious' },
];

export const LARINGA_MAGIC_OPTIONS: Array<{ id: LaringaMagic; label: string }> = [
  { id: 'none', label: 'None' },
  { id: 'ember_flare', label: 'Ember' },
  { id: 'tiger_aura', label: 'Tiger Aura' },
  { id: 'abyssal_overdrive', label: 'Overdrive' },
];

export const MOTA_FORM_OPTIONS: Array<{ id: MotaForm; label: string }> = [
  { id: 'base', label: 'Base Mage' },
  { id: 'arcane_overdrive', label: 'Overdrive' },
];

export const MOTA_POSE_OPTIONS: Array<{ id: MotaPose; label: string }> = [
  { id: 'idle', label: 'Idle' },
  { id: 'walk', label: 'Walk' },
  { id: 'run', label: 'Run' },
  { id: 'jump', label: 'Jump' },
  { id: 'land', label: 'Land' },
  { id: 'gravity', label: 'Gravity' },
  { id: 'void_sphere', label: 'Void' },
  { id: 'spatial_shift', label: 'Spatial' },
];

export const MOTA_EXPR_OPTIONS: Array<{ id: MotaExpression; label: string }> = [
  { id: 'serious', label: 'Serious' },
  { id: 'angry', label: 'Angry' },
  { id: 'smirking', label: 'Smirk' },
  { id: 'thinking', label: 'Thinking' },
];

export const MOTA_MAGIC_OPTIONS: Array<{ id: MotaMagic; label: string }> = [
  { id: 'none', label: 'None' },
  { id: 'gravity_command', label: 'Gravity' },
  { id: 'void_sphere', label: 'Void' },
  { id: 'arcane_seal', label: 'Seal' },
];

export const CHAWN_FORM_OPTIONS: Array<{ id: ChawnForm; label: string }> = [
  { id: 'healer', label: 'Healer' },
  { id: 'abyss_boss', label: 'Abyss Boss' },
];

export const CHAWN_POSE_OPTIONS: Array<{ id: ChawnPose; label: string }> = [
  { id: 'idle', label: 'Idle' },
  { id: 'walk', label: 'Walk' },
  { id: 'run', label: 'Run' },
  { id: 'jump', label: 'Jump' },
  { id: 'land', label: 'Land' },
  { id: 'soul_heal', label: 'Heal' },
  { id: 'barrier', label: 'Barrier' },
  { id: 'purify', label: 'Purify' },
  { id: 'abyss_cast', label: 'Abyss' },
];

export const CHAWN_EXPR_OPTIONS: Array<{ id: ChawnExpression; label: string }> = [
  { id: 'calm', label: 'Calm' },
  { id: 'smiling', label: 'Smiling' },
  { id: 'serious', label: 'Serious' },
  { id: 'abyss', label: 'Abyss' },
];

export const CHAWN_MAGIC_OPTIONS: Array<{ id: ChawnMagic; label: string }> = [
  { id: 'none', label: 'None' },
  { id: 'soul_heal', label: 'Heal' },
  { id: 'barrier', label: 'Barrier' },
  { id: 'divine_light', label: 'Light' },
  { id: 'abyss_burst', label: 'Abyss' },
];

export const BYAKKO_STAGE_OPTIONS: Array<{ id: ByakkoStage; label: string }> = [
  { id: 'stage1_dormant', label: 'Stage 1' },
  { id: 'stage2_awakened', label: 'Stage 2' },
  { id: 'stage3_celestial_wings', label: 'Stage 3 Wings' },
  { id: 'stage4_ascendant', label: 'Stage 4 Ascendant' },
];

export const BYAKKO_POSE_OPTIONS: Array<{ id: ByakkoPose; label: string }> = [
  { id: 'idle', label: 'Idle' },
  { id: 'walk', label: 'Walk' },
  { id: 'run', label: 'Run' },
  { id: 'prowl', label: 'Prowl' },
  { id: 'roar', label: 'Roar' },
  { id: 'leap', label: 'Leap' },
  { id: 'sit', label: 'Sit' },
  { id: 'sleep', label: 'Sleep' },
  { id: 'ability', label: 'Ability' },
];

export const BYAKKO_EXPR_OPTIONS: Array<{ id: ByakkoExpression; label: string }> = [
  { id: 'calm', label: 'Calm' },
  { id: 'alert', label: 'Alert' },
  { id: 'fierce', label: 'Fierce' },
  { id: 'proud', label: 'Proud' },
];

export const BYAKKO_MAGIC_OPTIONS: Array<{ id: ByakkoMagic; label: string }> = [
  { id: 'none', label: 'None' },
  { id: 'spirit_claws', label: 'Claws' },
  { id: 'spirit_roar', label: 'Roar' },
  { id: 'guardian_wings', label: 'Wings' },
];
