import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { ArrowLeft, Camera } from 'lucide-react';
import { createProceduralTextures } from '../game/textures';
import { buildKaelV2, type KaelV2Rig } from '../game/kaelV2Builder';
import type { KaelV2Expression, KaelV2Pose } from '../game/kaelV2Poses';
import { buildEmprise, type EmpriseRig } from '../game/empriseBuilder';
import type { EmpriseExpression, EmprisePose } from '../game/emprisePoses';
import { buildErynd, type EryndRig } from '../game/eryndBuilder';
import type { EryndExpression, EryndForm, EryndMagic, EryndPose } from '../game/eryndPoses';
import { buildVaelis, type VaelisRig } from '../game/vaelisBuilder';
import type { VaelisExpression, VaelisMagic, VaelisPose } from '../game/vaelisPoses';
import { buildLaringa, type LaringaRig } from '../game/characters/laringaBuilder';
import type { LaringaExpression, LaringaForm, LaringaMagic, LaringaPose } from '../game/characters/laringaPoses';
import { buildMotaKhassi, type MotaRig } from '../game/characters/motaBuilder';
import type { MotaExpression, MotaForm, MotaMagic, MotaPose } from '../game/characters/motaPoses';
import { buildChawn, type ChawnRig } from '../game/characters/chawnBuilder';
import type { ChawnExpression, ChawnForm, ChawnMagic, ChawnPose } from '../game/characters/chawnPoses';
import { buildByakko, type ByakkoRig } from '../game/characters/byakkoBuilder';
import type { ByakkoExpression, ByakkoMagic, ByakkoPose, ByakkoStage } from '../game/characters/byakkoPoses';
import {
  type AbyssalCameraPreset,
  BYAKKO_EXPR_OPTIONS,
  BYAKKO_MAGIC_OPTIONS,
  BYAKKO_POSE_OPTIONS,
  BYAKKO_PRESETS,
  BYAKKO_STAGE_OPTIONS,
  CHAWN_EXPR_OPTIONS,
  CHAWN_FORM_OPTIONS,
  CHAWN_MAGIC_OPTIONS,
  CHAWN_POSE_OPTIONS,
  CHAWN_PRESETS,
  LARINGA_EXPR_OPTIONS,
  LARINGA_FORM_OPTIONS,
  LARINGA_MAGIC_OPTIONS,
  LARINGA_POSE_OPTIONS,
  LARINGA_PRESETS,
  MOTA_EXPR_OPTIONS,
  MOTA_FORM_OPTIONS,
  MOTA_MAGIC_OPTIONS,
  MOTA_POSE_OPTIONS,
  MOTA_PRESETS,
} from '../game/characters/previewConfig';

export type PreviewCharacter =
  | 'kael'
  | 'emprise'
  | 'erynd'
  | 'vaelis'
  | 'both'
  | 'laringa'
  | 'mota'
  | 'chawn'
  | 'byakko';

export type KaelCameraPreset =
  | 'full'
  | 'front'
  | 'side'
  | 'rear'
  | 'face'
  | 'face34'
  | 'faceSide'
  | 'armor'
  | 'arm';

export type EmpriseCameraPreset = 'full' | 'front' | 'side' | 'rear' | 'face';
export type EryndCameraPreset = 'full' | 'front' | 'side' | 'rear' | 'face' | 'face34' | 'lantern';
export type VaelisCameraPreset = 'full' | 'front' | 'side' | 'rear' | 'face' | 'face34' | 'staff' | 'book';
export type BothCameraPreset = 'full' | 'front' | 'side' | 'rear';

interface PresetSpec {
  label: string;
  yaw: number;
  pitch: number;
  distance: number;
  targetY: number;
  targetX?: number;
  targetZ?: number;
}

// Kael faces +Z; corrupted LEFT arm is +X; RIGHT steel sabre arm is -X
const KAEL_PRESETS: Record<KaelCameraPreset, PresetSpec> = {
  full: { label: 'Full', yaw: 0.42, pitch: 0.12, distance: 3.92, targetY: 0.88 },
  front: { label: 'Front', yaw: 0.0, pitch: 0.08, distance: 3.65, targetY: 0.9 },
  side: { label: 'Side', yaw: Math.PI / 2, pitch: 0.08, distance: 3.6, targetY: 0.9 },
  rear: { label: 'Rear', yaw: Math.PI - 0.18, pitch: 0.12, distance: 3.7, targetY: 0.88 },
  face: { label: 'Face', yaw: 0.04, pitch: 0.03, distance: 0.78, targetY: 1.72 },
  face34: { label: 'Face 3/4', yaw: -0.52, pitch: 0.04, distance: 0.8, targetY: 1.72 },
  faceSide: { label: 'Profile', yaw: 1.48, pitch: 0.02, distance: 0.86, targetY: 1.72 },
  armor: { label: 'Armor', yaw: -0.26, pitch: 0.08, distance: 1.48, targetY: 1.24 },
  arm: { label: 'Arm', yaw: 1.15, pitch: 0.08, distance: 1.42, targetY: 1.18, targetX: 0.22 },
};

// Emprise faces +Z; compact feline scale (~0.32m shoulder, ~0.72m nose-to-tail)
const EMPRISE_PRESETS: Record<EmpriseCameraPreset, PresetSpec> = {
  full: { label: 'Full', yaw: 0.56, pitch: 0.14, distance: 1.12, targetY: 0.25, targetZ: 0.0 },
  front: { label: 'Front', yaw: 0.0, pitch: 0.1, distance: 0.94, targetY: 0.26, targetZ: 0.04 },
  side: { label: 'Side', yaw: Math.PI / 2, pitch: 0.09, distance: 1.16, targetY: 0.25, targetZ: -0.02 },
  rear: { label: 'Rear', yaw: Math.PI - 0.36, pitch: 0.18, distance: 1.14, targetY: 0.25, targetZ: -0.04 },
  face: { label: 'Face', yaw: 0.12, pitch: 0.04, distance: 0.56, targetY: 0.44, targetZ: 0.22 },
};

// Erynd faces +Z; Dawn-Cage lantern relic is anatomical LEFT (+X)
const ERYND_PRESETS: Record<EryndCameraPreset, PresetSpec> = {
  full: { label: 'Full', yaw: 0.42, pitch: 0.09, distance: 4.32, targetY: 0.84 },
  front: { label: 'Front', yaw: 0.0, pitch: 0.07, distance: 4.1, targetY: 0.84 },
  side: { label: 'Side', yaw: Math.PI / 2, pitch: 0.07, distance: 4.0, targetY: 0.84 },
  rear: { label: 'Rear', yaw: Math.PI - 0.16, pitch: 0.1, distance: 4.1, targetY: 0.84 },
  face: { label: 'Face', yaw: 0.04, pitch: 0.02, distance: 0.94, targetY: 1.66 },
  face34: { label: 'Face 3/4', yaw: -0.46, pitch: 0.03, distance: 0.96, targetY: 1.66 },
  lantern: { label: 'Relic', yaw: 0.72, pitch: 0.06, distance: 1.62, targetY: 1.48, targetX: 0.34 },
};

// Vaelis faces +Z; Arcane Staff is anatomical RIGHT (-X); floating Spellbook is LEFT (+X)
const VAELIS_PRESETS: Record<VaelisCameraPreset, PresetSpec> = {
  full: { label: 'Full', yaw: 0.38, pitch: 0.07, distance: 4.88, targetY: 0.94 },
  front: { label: 'Front', yaw: 0.0, pitch: 0.06, distance: 4.68, targetY: 0.94 },
  side: { label: 'Side', yaw: Math.PI / 2, pitch: 0.07, distance: 4.05, targetY: 0.86 },
  rear: { label: 'Rear', yaw: Math.PI - 0.16, pitch: 0.1, distance: 4.15, targetY: 0.86 },
  face: { label: 'Face', yaw: 0.04, pitch: 0.02, distance: 0.94, targetY: 1.68 },
  face34: { label: 'Face 3/4', yaw: -0.46, pitch: 0.03, distance: 0.96, targetY: 1.68 },
  staff: { label: 'Staff', yaw: -0.45, pitch: 0.05, distance: 2.35, targetY: 1.46, targetX: -0.34 },
  book: { label: 'Book', yaw: 0.16, pitch: 0.08, distance: 1.72, targetY: 1.42, targetX: 0.34 },
};

const BOTH_PRESETS: Record<BothCameraPreset, PresetSpec> = {
  full: { label: 'Full', yaw: 0.3, pitch: 0.11, distance: 3.75, targetX: 0.12, targetY: 0.86, targetZ: 0.04 },
  front: { label: 'Front', yaw: 0.0, pitch: 0.08, distance: 3.55, targetX: 0.12, targetY: 0.86, targetZ: 0.04 },
  side: { label: 'Side', yaw: Math.PI / 2, pitch: 0.08, distance: 3.4, targetX: 0.1, targetY: 0.84, targetZ: 0.05 },
  rear: { label: 'Rear', yaw: Math.PI - 0.22, pitch: 0.12, distance: 3.65, targetX: 0.12, targetY: 0.86, targetZ: 0.04 },
};

const KAEL_EXPRESSION_OPTIONS: Array<{ id: KaelV2Expression; label: string }> = [
  { id: 'neutral', label: 'Neutral' },
  { id: 'smirk', label: 'Smirk' },
  { id: 'mocking', label: 'Mocking' },
  { id: 'serious', label: 'Serious' },
  { id: 'battle', label: 'Battle' },
];

const KAEL_POSE_OPTIONS: Array<{ id: KaelV2Pose; label: string }> = [
  { id: 'idle', label: 'Idle' },
  { id: 'walk', label: 'Walk' },
  { id: 'run', label: 'Run' },
  { id: 'turn', label: 'Turn' },
  { id: 'jump', label: 'Jump' },
  { id: 'land', label: 'Land' },
  { id: 'weapon_ready', label: 'Ready' },
  { id: 'attack_ready', label: 'Attack' },
];

const EMPRISE_EXPRESSION_OPTIONS: Array<{ id: EmpriseExpression; label: string }> = [
  { id: 'curious', label: 'Curious' },
  { id: 'alert', label: 'Alert' },
  { id: 'happy', label: 'Happy' },
  { id: 'angry', label: 'Angry' },
  { id: 'sad', label: 'Sad' },
];

const EMPRISE_POSE_OPTIONS: Array<{ id: EmprisePose; label: string }> = [
  { id: 'stand', label: 'Stand' },
  { id: 'sit', label: 'Sit' },
  { id: 'walk', label: 'Walk' },
  { id: 'run', label: 'Run' },
  { id: 'stretch', label: 'Stretch' },
  { id: 'sleep', label: 'Sleep' },
];

const ERYND_EXPRESSION_OPTIONS: Array<{ id: EryndExpression; label: string }> = [
  { id: 'gentle', label: 'Gentle' },
  { id: 'determined', label: 'Determined' },
  { id: 'sorrow', label: 'Sorrow' },
  { id: 'strain', label: 'Strain' },
  { id: 'abyssal', label: 'Abyssal' },
];

const ERYND_POSE_OPTIONS: Array<{ id: EryndPose; label: string }> = [
  { id: 'idle', label: 'Idle' },
  { id: 'walk', label: 'Walk' },
  { id: 'run', label: 'Run' },
  { id: 'turn', label: 'Turn' },
  { id: 'jump', label: 'Jump' },
  { id: 'land', label: 'Land' },
  { id: 'heal', label: 'Heal' },
  { id: 'sanctuary', label: 'Ward' },
  { id: 'relic', label: 'Relic' },
  { id: 'hurt', label: 'Hurt' },
  { id: 'combat', label: 'Combat' },
];

const ERYND_MAGIC_OPTIONS: Array<{ id: EryndMagic; label: string }> = [
  { id: 'none', label: 'None' },
  { id: 'healing', label: 'Healing' },
  { id: 'sanctuary', label: 'Sanctuary' },
  { id: 'life_thread', label: 'Thread' },
  { id: 'purification', label: 'Purify' },
  { id: 'resurrection', label: 'Revive' },
];

const VAELIS_EXPRESSION_OPTIONS: Array<{ id: VaelisExpression; label: string }> = [
  { id: 'composed', label: 'Composed' },
  { id: 'observant', label: 'Observant' },
  { id: 'smirk', label: 'Smirk' },
  { id: 'focused', label: 'Focused' },
  { id: 'strained', label: 'Strained' },
];

const VAELIS_POSE_OPTIONS: Array<{ id: VaelisPose; label: string }> = [
  { id: 'idle', label: 'Idle' },
  { id: 'walk', label: 'Walk' },
  { id: 'run', label: 'Run' },
  { id: 'turn', label: 'Turn' },
  { id: 'jump', label: 'Jump' },
  { id: 'land', label: 'Land' },
  { id: 'staff_hold', label: 'Staff' },
  { id: 'prep', label: 'Prep' },
  { id: 'bolt', label: 'Bolt' },
  { id: 'gravity', label: 'Gravity' },
  { id: 'rift', label: 'Rift' },
  { id: 'timelock', label: 'Time' },
  { id: 'astral', label: 'Astral' },
  { id: 'hurt', label: 'Hurt' },
];

const VAELIS_MAGIC_OPTIONS: Array<{ id: VaelisMagic; label: string }> = [
  { id: 'none', label: 'None' },
  { id: 'arcane_bolt', label: 'Bolt' },
  { id: 'gravity_shift', label: 'Gravity' },
  { id: 'rift_gate', label: 'Rift' },
  { id: 'time_lock', label: 'Time' },
  { id: 'astral_sight', label: 'Astral' },
];

function detectSoftwareGl(): boolean {
  try {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl2') || c.getContext('webgl');
    if (!gl) return false;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    if (!ext) return false;
    const info = String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) || '');
    return /SwiftShader|llvmpipe|Software/i.test(info);
  } catch {
    return false;
  }
}

interface CharacterPreviewProps {
  onBack: () => void;
}

export const CharacterPreview: React.FC<CharacterPreviewProps> = ({ onBack }) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [character, setCharacter] = useState<PreviewCharacter>(() => {
    const ch = new URLSearchParams(window.location.search).get('char');
    if (ch === 'emprise') return 'emprise';
    if (ch === 'erynd') return 'erynd';
    if (ch === 'vaelis') return 'vaelis';
    if (ch === 'both') return 'both';
    if (ch === 'laringa') return 'laringa';
    if (ch === 'mota') return 'mota';
    if (ch === 'chawn') return 'chawn';
    if (ch === 'byakko') return 'byakko';
    return 'kael';
  });

  const [kaelPreset, setKaelPreset] = useState<KaelCameraPreset>(() => {
    const v = new URLSearchParams(window.location.search).get('view') as KaelCameraPreset | null;
    return v && v in KAEL_PRESETS ? v : 'full';
  });
  const [emprisePreset, setEmprisePreset] = useState<EmpriseCameraPreset>(() => {
    const v = new URLSearchParams(window.location.search).get('view') as EmpriseCameraPreset | null;
    return v && v in EMPRISE_PRESETS ? v : 'full';
  });
  const [eryndPreset, setEryndPreset] = useState<EryndCameraPreset>(() => {
    const v = new URLSearchParams(window.location.search).get('view') as EryndCameraPreset | null;
    return v && v in ERYND_PRESETS ? v : 'full';
  });
  const [vaelisPreset, setVaelisPreset] = useState<VaelisCameraPreset>(() => {
    const v = new URLSearchParams(window.location.search).get('view') as VaelisCameraPreset | null;
    return v && v in VAELIS_PRESETS ? v : 'full';
  });
  const [bothPreset, setBothPreset] = useState<BothCameraPreset>(() => {
    const v = new URLSearchParams(window.location.search).get('view') as BothCameraPreset | null;
    return v && v in BOTH_PRESETS ? v : 'full';
  });

  const [kaelPose, setKaelPose] = useState<KaelV2Pose>('idle');
  const [kaelExpr, setKaelExpr] = useState<KaelV2Expression>('neutral');

  const [emprisePose, setEmprisePose] = useState<EmprisePose>('stand');
  const [empriseExpr, setEmpriseExpr] = useState<EmpriseExpression>('curious');

  const [eryndForm, setEryndForm] = useState<EryndForm>(() =>
    new URLSearchParams(window.location.search).get('form') === 'corrupted' ? 'corrupted' : 'original'
  );
  const [eryndPose, setEryndPose] = useState<EryndPose>(() => {
    const p = new URLSearchParams(window.location.search).get('pose') as EryndPose | null;
    return p && ERYND_POSE_OPTIONS.some((o) => o.id === p) ? p : 'idle';
  });
  const [eryndExpr, setEryndExpr] = useState<EryndExpression>(() =>
    new URLSearchParams(window.location.search).get('form') === 'corrupted' ? 'abyssal' : 'gentle'
  );
  const [eryndMagic, setEryndMagic] = useState<EryndMagic>(() => {
    const m = new URLSearchParams(window.location.search).get('magic') as EryndMagic | null;
    return m && ERYND_MAGIC_OPTIONS.some((o) => o.id === m) ? m : 'none';
  });

  const [vaelisPose, setVaelisPose] = useState<VaelisPose>(() => {
    const p = new URLSearchParams(window.location.search).get('pose') as VaelisPose | null;
    return p && VAELIS_POSE_OPTIONS.some((o) => o.id === p) ? p : 'idle';
  });
  const [vaelisExpr, setVaelisExpr] = useState<VaelisExpression>(() => {
    const e = new URLSearchParams(window.location.search).get('expr') as VaelisExpression | null;
    return e && VAELIS_EXPRESSION_OPTIONS.some((o) => o.id === e) ? e : 'composed';
  });
  const [vaelisMagic, setVaelisMagic] = useState<VaelisMagic>(() => {
    const m = new URLSearchParams(window.location.search).get('magic') as VaelisMagic | null;
    return m && VAELIS_MAGIC_OPTIONS.some((o) => o.id === m) ? m : 'none';
  });

  const [laringaPreset, setLaringaPreset] = useState<AbyssalCameraPreset>(() => {
    const v = new URLSearchParams(window.location.search).get('view') as AbyssalCameraPreset | null;
    return v && v in LARINGA_PRESETS ? v : 'full';
  });
  const [laringaForm, setLaringaForm] = useState<LaringaForm>(() => {
    const f = new URLSearchParams(window.location.search).get('form') as LaringaForm | null;
    return f && LARINGA_FORM_OPTIONS.some((o) => o.id === f) ? f : 'base';
  });
  const [laringaPose, setLaringaPose] = useState<LaringaPose>(() => {
    const p = new URLSearchParams(window.location.search).get('pose') as LaringaPose | null;
    return p && LARINGA_POSE_OPTIONS.some((o) => o.id === p) ? p : 'idle';
  });
  const [laringaExpr, setLaringaExpr] = useState<LaringaExpression>(() => {
    const e = new URLSearchParams(window.location.search).get('expr') as LaringaExpression | null;
    return e && LARINGA_EXPR_OPTIONS.some((o) => o.id === e) ? e : 'calm';
  });
  const [laringaMagic, setLaringaMagic] = useState<LaringaMagic>(() => {
    const m = new URLSearchParams(window.location.search).get('magic') as LaringaMagic | null;
    return m && LARINGA_MAGIC_OPTIONS.some((o) => o.id === m) ? m : 'none';
  });

  const [motaPreset, setMotaPreset] = useState<AbyssalCameraPreset>(() => {
    const v = new URLSearchParams(window.location.search).get('view') as AbyssalCameraPreset | null;
    return v && v in MOTA_PRESETS ? v : 'full';
  });
  const [motaForm, setMotaForm] = useState<MotaForm>(() => {
    const f = new URLSearchParams(window.location.search).get('form') as MotaForm | null;
    return f && MOTA_FORM_OPTIONS.some((o) => o.id === f) ? f : 'base';
  });
  const [motaPose, setMotaPose] = useState<MotaPose>(() => {
    const p = new URLSearchParams(window.location.search).get('pose') as MotaPose | null;
    return p && MOTA_POSE_OPTIONS.some((o) => o.id === p) ? p : 'idle';
  });
  const [motaExpr, setMotaExpr] = useState<MotaExpression>(() => {
    const e = new URLSearchParams(window.location.search).get('expr') as MotaExpression | null;
    return e && MOTA_EXPR_OPTIONS.some((o) => o.id === e) ? e : 'serious';
  });
  const [motaMagic, setMotaMagic] = useState<MotaMagic>(() => {
    const m = new URLSearchParams(window.location.search).get('magic') as MotaMagic | null;
    return m && MOTA_MAGIC_OPTIONS.some((o) => o.id === m) ? m : 'none';
  });

  const [chawnPreset, setChawnPreset] = useState<AbyssalCameraPreset>(() => {
    const v = new URLSearchParams(window.location.search).get('view') as AbyssalCameraPreset | null;
    return v && v in CHAWN_PRESETS ? v : 'full';
  });
  const [chawnForm, setChawnForm] = useState<ChawnForm>(() => {
    const f = new URLSearchParams(window.location.search).get('form') as ChawnForm | null;
    return f && CHAWN_FORM_OPTIONS.some((o) => o.id === f) ? f : 'healer';
  });
  const [chawnPose, setChawnPose] = useState<ChawnPose>(() => {
    const p = new URLSearchParams(window.location.search).get('pose') as ChawnPose | null;
    return p && CHAWN_POSE_OPTIONS.some((o) => o.id === p) ? p : 'idle';
  });
  const [chawnExpr, setChawnExpr] = useState<ChawnExpression>(() => {
    const e = new URLSearchParams(window.location.search).get('expr') as ChawnExpression | null;
    return e && CHAWN_EXPR_OPTIONS.some((o) => o.id === e)
      ? e
      : new URLSearchParams(window.location.search).get('form') === 'abyss_boss'
        ? 'abyss'
        : 'calm';
  });
  const [chawnMagic, setChawnMagic] = useState<ChawnMagic>(() => {
    const m = new URLSearchParams(window.location.search).get('magic') as ChawnMagic | null;
    return m && CHAWN_MAGIC_OPTIONS.some((o) => o.id === m) ? m : 'none';
  });

  const [byakkoPreset, setByakkoPreset] = useState<AbyssalCameraPreset>(() => {
    const v = new URLSearchParams(window.location.search).get('view') as AbyssalCameraPreset | null;
    return v && v in BYAKKO_PRESETS ? v : 'full';
  });
  const [byakkoStage, setByakkoStage] = useState<ByakkoStage>(() => {
    const f = new URLSearchParams(window.location.search).get('form') as ByakkoStage | null;
    return f && BYAKKO_STAGE_OPTIONS.some((o) => o.id === f) ? f : 'stage1_dormant';
  });
  const [byakkoPose, setByakkoPose] = useState<ByakkoPose>(() => {
    const p = new URLSearchParams(window.location.search).get('pose') as ByakkoPose | null;
    return p && BYAKKO_POSE_OPTIONS.some((o) => o.id === p) ? p : 'idle';
  });
  const [byakkoExpr, setByakkoExpr] = useState<ByakkoExpression>(() => {
    const e = new URLSearchParams(window.location.search).get('expr') as ByakkoExpression | null;
    return e && BYAKKO_EXPR_OPTIONS.some((o) => o.id === e) ? e : 'calm';
  });
  const [byakkoMagic, setByakkoMagic] = useState<ByakkoMagic>(() => {
    const m = new URLSearchParams(window.location.search).get('magic') as ByakkoMagic | null;
    return m && BYAKKO_MAGIC_OPTIONS.some((o) => o.id === m) ? m : 'none';
  });

  const [kaelStats, setKaelStats] = useState<{ meshes: number; triangles: number } | null>(null);
  const [empriseStats, setEmpriseStats] = useState<{ meshes: number; triangles: number } | null>(null);
  const [eryndStats, setEryndStats] = useState<{ meshes: number; triangles: number } | null>(null);
  const [vaelisStats, setVaelisStats] = useState<{ meshes: number; triangles: number } | null>(null);
  const [laringaStats, setLaringaStats] = useState<{ meshes: number; triangles: number } | null>(null);
  const [motaStats, setMotaStats] = useState<{ meshes: number; triangles: number } | null>(null);
  const [chawnStats, setChawnStats] = useState<{ meshes: number; triangles: number } | null>(null);
  const [byakkoStats, setByakkoStats] = useState<{ meshes: number; triangles: number } | null>(null);

  const activeCharRef = useRef<PreviewCharacter>(character);
  const kaelRigRef = useRef<KaelV2Rig | null>(null);
  const empriseRigRef = useRef<EmpriseRig | null>(null);
  const eryndRigRef = useRef<EryndRig | null>(null);
  const vaelisRigRef = useRef<VaelisRig | null>(null);
  const laringaRigRef = useRef<LaringaRig | null>(null);
  const motaRigRef = useRef<MotaRig | null>(null);
  const chawnRigRef = useRef<ChawnRig | null>(null);
  const byakkoRigRef = useRef<ByakkoRig | null>(null);
  const contactRef = useRef<THREE.Mesh | null>(null);
  const fillLeftRef = useRef<THREE.PointLight | null>(null);
  const faceFillRef = useRef<THREE.DirectionalLight | null>(null);

  const getActiveSpec = (): PresetSpec => {
    if (character === 'emprise') return EMPRISE_PRESETS[emprisePreset];
    if (character === 'erynd') return ERYND_PRESETS[eryndPreset];
    if (character === 'vaelis') return VAELIS_PRESETS[vaelisPreset];
    if (character === 'both') return BOTH_PRESETS[bothPreset];
    if (character === 'laringa') {
      const base = LARINGA_PRESETS[laringaPreset];
      if (laringaForm === 'abyssal_avatar' && laringaPreset !== 'face') {
        return { ...base, distance: Math.max(base.distance, 6.2), targetY: Math.max(base.targetY, 1.18) };
      }
      return base;
    }
    if (character === 'mota') return MOTA_PRESETS[motaPreset];
    if (character === 'chawn') return CHAWN_PRESETS[chawnPreset];
    if (character === 'byakko') {
      const base = BYAKKO_PRESETS[byakkoPreset];
      if ((byakkoStage === 'stage3_celestial_wings' || byakkoStage === 'stage4_ascendant') && byakkoPreset !== 'face') {
        return { ...base, distance: Math.max(base.distance, 5.75), targetY: Math.max(base.targetY, 1.18) };
      }
      return base;
    }
    return KAEL_PRESETS[kaelPreset];
  };

  const initialSpec = getActiveSpec();
  const targetCamRef = useRef<PresetSpec>(initialSpec);
  const curCamRef = useRef({
    yaw: initialSpec.yaw,
    pitch: initialSpec.pitch,
    distance: initialSpec.distance,
    targetX: initialSpec.targetX ?? 0,
    targetY: initialSpec.targetY,
    targetZ: initialSpec.targetZ ?? 0,
  });

  useEffect(() => {
    activeCharRef.current = character;
    document.body.dataset.previewChar = character;
    if (kaelRigRef.current) {
      kaelRigRef.current.root.visible = character === 'kael' || character === 'both';
      if (character === 'both') {
        kaelRigRef.current.root.position.set(-0.2, 0, -0.06);
        kaelRigRef.current.root.rotation.y = 0.14;
      } else {
        kaelRigRef.current.root.position.set(0, 0, 0);
        kaelRigRef.current.root.rotation.y = 0;
      }
    }
    if (empriseRigRef.current) {
      empriseRigRef.current.root.visible = character === 'emprise' || character === 'both';
      if (character === 'both') {
        empriseRigRef.current.root.position.set(0.46, 0, 0.24);
        empriseRigRef.current.root.rotation.y = -0.28;
      } else {
        empriseRigRef.current.root.position.set(0, 0, 0);
        empriseRigRef.current.root.rotation.y = 0;
      }
    }
    if (eryndRigRef.current) {
      eryndRigRef.current.root.visible = character === 'erynd';
    }
    if (vaelisRigRef.current) {
      vaelisRigRef.current.root.visible = character === 'vaelis';
    }
    if (laringaRigRef.current) {
      laringaRigRef.current.root.visible = character === 'laringa';
    }
    if (motaRigRef.current) {
      motaRigRef.current.root.visible = character === 'mota';
    }
    if (chawnRigRef.current) {
      chawnRigRef.current.root.visible = character === 'chawn';
    }
    if (byakkoRigRef.current) {
      byakkoRigRef.current.root.visible = character === 'byakko';
    }
    if (contactRef.current) {
      if (character === 'emprise') {
        contactRef.current.scale.setScalar(0.56);
        contactRef.current.position.set(0, 0.004, 0);
      } else if (character === 'both') {
        contactRef.current.scale.set(1.45, 1.15, 1.0);
        contactRef.current.position.set(0.08, 0.004, 0.06);
      } else if (character === 'byakko') {
        contactRef.current.scale.set(1.65, 2.05, 1.0);
        contactRef.current.position.set(0, 0.004, 0);
      } else if (character === 'mota') {
        contactRef.current.scale.setScalar(1.32);
        contactRef.current.position.set(0, 0.004, 0);
      } else {
        contactRef.current.scale.setScalar(1.0);
        contactRef.current.position.set(0, 0.004, 0);
      }
    }
    if (fillLeftRef.current) {
      if (character === 'emprise') {
        fillLeftRef.current.color.setHex(0xdfb368);
        fillLeftRef.current.intensity = 0.36;
        fillLeftRef.current.position.set(1.3, 0.52, 0.85);
      } else if (character === 'erynd') {
        fillLeftRef.current.color.setHex(eryndForm === 'corrupted' ? 0xd9a138 : 0xd8c89e);
        fillLeftRef.current.intensity = eryndForm === 'corrupted' ? 0.65 : 0.42;
        fillLeftRef.current.position.set(2.2, 1.15, 1.2);
      } else if (character === 'vaelis') {
        fillLeftRef.current.color.setHex(0x88a2f8);
        fillLeftRef.current.intensity = 0.52;
        fillLeftRef.current.position.set(2.1, 1.35, 1.25);
      } else if (character === 'laringa') {
        fillLeftRef.current.color.setHex(laringaForm === 'base' ? 0xf27d3c : 0x45b8ff);
        fillLeftRef.current.intensity = laringaForm === 'abyssal_avatar' ? 0.72 : 0.58;
        fillLeftRef.current.position.set(2.4, 1.25, 1.1);
      } else if (character === 'mota') {
        fillLeftRef.current.color.setHex(0x9e5eff);
        fillLeftRef.current.intensity = 0.62;
        fillLeftRef.current.position.set(2.5, 1.3, 1.25);
      } else if (character === 'chawn') {
        fillLeftRef.current.color.setHex(chawnForm === 'abyss_boss' ? 0x3eb8ff : 0x6cd6f8);
        fillLeftRef.current.intensity = chawnForm === 'abyss_boss' ? 0.68 : 0.46;
        fillLeftRef.current.position.set(-2.0, 1.35, 1.2);
      } else if (character === 'byakko') {
        fillLeftRef.current.color.setHex(0x52c8ff);
        fillLeftRef.current.intensity = 0.54;
        fillLeftRef.current.position.set(2.4, 0.9, 1.4);
      } else {
        fillLeftRef.current.color.setHex(0xd96b62);
        fillLeftRef.current.intensity = 0.56;
        fillLeftRef.current.position.set(2.2, 1.05, 1.0);
      }
    }
    if (faceFillRef.current) {
      faceFillRef.current.intensity =
        character === 'emprise'
          ? 0.22
          : character === 'erynd'
            ? eryndForm === 'corrupted'
              ? 0.24
              : 0.3
            : character === 'byakko'
              ? 0.24
              : character === 'laringa' || character === 'mota' || character === 'chawn'
                ? 0.28
                : 0.48;
    }
    targetCamRef.current = getActiveSpec();
  }, [
    character,
    kaelPreset,
    emprisePreset,
    eryndPreset,
    vaelisPreset,
    bothPreset,
    eryndForm,
    laringaPreset,
    laringaForm,
    motaPreset,
    chawnPreset,
    chawnForm,
    byakkoPreset,
    byakkoStage,
  ]);

  useEffect(() => {
    document.body.dataset.previewView =
      character === 'emprise'
        ? emprisePreset
        : character === 'erynd'
          ? eryndPreset
          : character === 'vaelis'
            ? vaelisPreset
            : character === 'both'
              ? bothPreset
              : character === 'laringa'
                ? laringaPreset
                : character === 'mota'
                  ? motaPreset
                  : character === 'chawn'
                    ? chawnPreset
                    : character === 'byakko'
                      ? byakkoPreset
                      : kaelPreset;
  }, [character, kaelPreset, emprisePreset, eryndPreset, vaelisPreset, bothPreset, laringaPreset, motaPreset, chawnPreset, byakkoPreset]);

  useEffect(() => {
    document.body.dataset.previewForm =
      character === 'laringa'
        ? laringaForm
        : character === 'mota'
          ? motaForm
          : character === 'chawn'
            ? chawnForm
            : character === 'byakko'
              ? byakkoStage
              : eryndForm;
    eryndRigRef.current?.setForm(eryndForm);
    laringaRigRef.current?.setForm(laringaForm);
    motaRigRef.current?.setForm(motaForm);
    chawnRigRef.current?.setForm(chawnForm);
    byakkoRigRef.current?.setForm(byakkoStage);
  }, [character, eryndForm, laringaForm, motaForm, chawnForm, byakkoStage]);

  useEffect(() => {
    document.body.dataset.previewMagic =
      character === 'vaelis'
        ? vaelisMagic
        : character === 'laringa'
          ? laringaMagic
          : character === 'mota'
            ? motaMagic
            : character === 'chawn'
              ? chawnMagic
              : character === 'byakko'
                ? byakkoMagic
                : eryndMagic;
    eryndRigRef.current?.setMagic(eryndMagic);
    vaelisRigRef.current?.setMagic(vaelisMagic);
    laringaRigRef.current?.setMagic(laringaMagic);
    motaRigRef.current?.setMagic(motaMagic);
    chawnRigRef.current?.setMagic(chawnMagic);
    byakkoRigRef.current?.setMagic(byakkoMagic);
  }, [character, eryndMagic, vaelisMagic, laringaMagic, motaMagic, chawnMagic, byakkoMagic]);

  useEffect(() => {
    document.body.dataset.previewPose =
      character === 'emprise'
        ? emprisePose
        : character === 'erynd'
          ? eryndPose
          : character === 'vaelis'
            ? vaelisPose
            : character === 'laringa'
              ? laringaPose
              : character === 'mota'
                ? motaPose
                : character === 'chawn'
                  ? chawnPose
                  : character === 'byakko'
                    ? byakkoPose
                    : kaelPose;
    kaelRigRef.current?.setPose(kaelPose);
    empriseRigRef.current?.setPose(emprisePose);
    eryndRigRef.current?.setPose(eryndPose);
    vaelisRigRef.current?.setPose(vaelisPose);
    laringaRigRef.current?.setPose(laringaPose);
    motaRigRef.current?.setPose(motaPose);
    chawnRigRef.current?.setPose(chawnPose);
    byakkoRigRef.current?.setPose(byakkoPose);
  }, [character, kaelPose, emprisePose, eryndPose, vaelisPose, laringaPose, motaPose, chawnPose, byakkoPose]);

  useEffect(() => {
    document.body.dataset.previewExpr =
      character === 'emprise'
        ? empriseExpr
        : character === 'erynd'
          ? eryndExpr
          : character === 'vaelis'
            ? vaelisExpr
            : character === 'laringa'
              ? laringaExpr
              : character === 'mota'
                ? motaExpr
                : character === 'chawn'
                  ? chawnExpr
                  : character === 'byakko'
                    ? byakkoExpr
                    : kaelExpr;
    kaelRigRef.current?.setExpression(kaelExpr);
    empriseRigRef.current?.setExpression(empriseExpr);
    eryndRigRef.current?.setExpression(eryndExpr);
    vaelisRigRef.current?.setExpression(vaelisExpr);
    laringaRigRef.current?.setExpression(laringaExpr);
    motaRigRef.current?.setExpression(motaExpr);
    chawnRigRef.current?.setExpression(chawnExpr);
    byakkoRigRef.current?.setExpression(byakkoExpr);
  }, [character, kaelExpr, empriseExpr, eryndExpr, vaelisExpr, laringaExpr, motaExpr, chawnExpr, byakkoExpr]);

  // Adjust Emprise face camera framing dynamically when she sits or sleeps
  useEffect(() => {
    if (character !== 'emprise' || emprisePreset !== 'face') return;
    const faceY = emprisePose === 'sit' ? 0.43 : emprisePose === 'sleep' ? 0.14 : emprisePose === 'stretch' ? 0.16 : 0.44;
    const faceZ = emprisePose === 'sit' ? 0.16 : emprisePose === 'stretch' ? 0.24 : 0.22;
    targetCamRef.current = { ...EMPRISE_PRESETS.face, targetY: faceY, targetZ: faceZ };
  }, [character, emprisePreset, emprisePose]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoft = detectSoftwareGl();
    const width = Math.max(container.clientWidth, 1);
    const height = Math.max(container.clientHeight, 1);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoft,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: true,
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isSoft ? 1 : 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = !isSoft;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.96;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.domElement.setAttribute('data-testid', 'preview-canvas');
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x11151e);
    scene.fog = new THREE.FogExp2(0x11151e, 0.082);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    scene.environmentIntensity = 0.48;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(36, width / height, 0.05, 45);

    // Sculpted dark-fantasy 3-point studio lighting (high contrast, zero blown-out whites!)
    const hemi = new THREE.HemisphereLight(0x7d9ed4, 0x2d2320, 0.46);
    scene.add(hemi);

    const key = new THREE.DirectionalLight(0xffe6c8, 2.35);
    key.position.set(3.4, 4.4, 2.5);
    key.castShadow = !isSoft;
    key.shadow.mapSize.set(2048, 2048);
    key.shadow.camera.near = 0.5;
    key.shadow.camera.far = 14;
    key.shadow.camera.left = -2.2;
    key.shadow.camera.right = 2.2;
    key.shadow.camera.top = 2.8;
    key.shadow.camera.bottom = -1.2;
    key.shadow.bias = -0.00035;
    key.shadow.normalBias = 0.024;
    scene.add(key);

    // Cool moonlight rear rim light defining hair locks, silk edges, wings & muscular silhouettes
    const rim = new THREE.DirectionalLight(0x8bbcff, 1.85);
    rim.position.set(-2.8, 2.9, -3.2);
    scene.add(rim);

    // Subtle secondary magical accent bounce (character-reactive)
    const fillLeft = new THREE.PointLight(
      activeCharRef.current === 'emprise' ? 0xe8be72 : 0xd96b62,
      activeCharRef.current === 'emprise' ? 0.36 : 0.54,
      5.5,
      1.8
    );
    fillLeft.position.set(2.4, 1.15, 1.1);
    scene.add(fillLeft);
    fillLeftRef.current = fillLeft;

    // Restrained front fill so facial features stay clear without flattening anatomical shadows
    const faceFill = new THREE.DirectionalLight(0xcddbf2, activeCharRef.current === 'emprise' ? 0.22 : 0.28);
    faceFill.position.set(-1.1, 1.65, 3.8);
    scene.add(faceFill);
    faceFillRef.current = faceFill;

    const tex = createProceduralTextures(isSoft ? 1 : 4);
    const localGeos: THREE.BufferGeometry[] = [];
    const localMats: THREE.Material[] = [];

    const daisMat = new THREE.MeshStandardMaterial({
      color: 0x3f4552,
      map: tex.flagstoneAlbedo,
      bumpMap: tex.flagstoneBump,
      bumpScale: 0.04,
      roughness: 0.78,
      metalness: 0.12,
    });
    const ringMat = new THREE.MeshStandardMaterial({
      color: 0x9c7646,
      roughness: 0.34,
      metalness: 0.84,
    });
    const backdropMat = new THREE.MeshBasicMaterial({
      color: 0x1d2230,
      side: THREE.BackSide,
    });
    localMats.push(daisMat, ringMat, backdropMat);

    const floorGeo = new THREE.CylinderGeometry(1.55, 1.72, 0.18, 40);
    const floorMesh = new THREE.Mesh(floorGeo, daisMat);
    floorMesh.position.y = -0.09;
    floorMesh.receiveShadow = true;
    scene.add(floorMesh);

    const rimGeo = new THREE.TorusGeometry(1.52, 0.022, 8, 48);
    const rimMesh = new THREE.Mesh(rimGeo, ringMat);
    rimMesh.rotation.x = Math.PI / 2;
    rimMesh.position.y = 0.005;
    scene.add(rimMesh);

    const innerRimGeo = new THREE.TorusGeometry(0.95, 0.009, 6, 40);
    const innerRim = new THREE.Mesh(innerRimGeo, ringMat);
    innerRim.rotation.x = Math.PI / 2;
    innerRim.position.y = 0.003;
    scene.add(innerRim);

    const wideFloorGeo = new THREE.PlaneGeometry(40, 40);
    const wideFloorMat = new THREE.MeshStandardMaterial({
      color: 0x12161f,
      roughness: 0.94,
      metalness: 0.05,
    });
    localMats.push(wideFloorMat);
    const wideFloor = new THREE.Mesh(wideFloorGeo, wideFloorMat);
    wideFloor.rotation.x = -Math.PI / 2;
    wideFloor.position.y = -0.18;
    scene.add(wideFloor);

    const contactGeo = new THREE.PlaneGeometry(1.35, 1.35);
    const contactMat = new THREE.MeshBasicMaterial({
      map: tex.contactShadow,
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
    });
    localMats.push(contactMat);
    const contact = new THREE.Mesh(contactGeo, contactMat);
    contact.rotation.x = -Math.PI / 2;
    contact.position.y = 0.004;
    contact.scale.setScalar(activeCharRef.current === 'emprise' ? 0.56 : 1.0);
    scene.add(contact);
    contactRef.current = contact;

    const domeGeo = new THREE.SphereGeometry(18, 20, 14);
    const dome = new THREE.Mesh(domeGeo, backdropMat);
    scene.add(dome);
    localGeos.push(floorGeo, rimGeo, innerRimGeo, wideFloorGeo, contactGeo, domeGeo);

    // Mount both 3D character rigs inside ONE WebGL context & toggle visibility
    const kaelRig = buildKaelV2(tex);
    kaelRig.root.visible = activeCharRef.current === 'kael' || activeCharRef.current === 'both';
    if (activeCharRef.current === 'both') {
      kaelRig.root.position.set(-0.2, 0, -0.06);
      kaelRig.root.rotation.y = 0.14;
    }
    kaelRig.setPose(kaelPose, true);
    kaelRig.setExpression(kaelExpr, true);
    scene.add(kaelRig.root);
    kaelRigRef.current = kaelRig;
    setKaelStats(kaelRig.getStats());

    const empriseRig = buildEmprise();
    empriseRig.root.visible = activeCharRef.current === 'emprise' || activeCharRef.current === 'both';
    if (activeCharRef.current === 'both') {
      empriseRig.root.position.set(0.46, 0, 0.24);
      empriseRig.root.rotation.y = -0.28;
    }
    empriseRig.setPose(emprisePose, true);
    empriseRig.setExpression(empriseExpr, true);
    scene.add(empriseRig.root);
    empriseRigRef.current = empriseRig;
    setEmpriseStats(empriseRig.getStats());

    const eryndRig = buildErynd(tex);
    eryndRig.root.visible = activeCharRef.current === 'erynd';
    eryndRig.setForm(eryndForm, true);
    eryndRig.setPose(eryndPose, true);
    eryndRig.setExpression(eryndExpr, true);
    eryndRig.setMagic(eryndMagic);
    scene.add(eryndRig.root);
    eryndRigRef.current = eryndRig;
    setEryndStats(eryndRig.getStats());

    const vaelisRig = buildVaelis(tex);
    vaelisRig.root.visible = activeCharRef.current === 'vaelis';
    vaelisRig.setPose(vaelisPose, true);
    vaelisRig.setExpression(vaelisExpr, true);
    vaelisRig.setMagic(vaelisMagic);
    scene.add(vaelisRig.root);
    vaelisRigRef.current = vaelisRig;
    setVaelisStats(vaelisRig.getStats());

    const laringaRig = buildLaringa();
    laringaRig.root.visible = activeCharRef.current === 'laringa';
    laringaRig.setForm(laringaForm, true);
    laringaRig.setPose(laringaPose, true);
    laringaRig.setExpression(laringaExpr, true);
    laringaRig.setMagic(laringaMagic);
    scene.add(laringaRig.root);
    laringaRigRef.current = laringaRig;
    setLaringaStats(laringaRig.getStats());

    const motaRig = buildMotaKhassi();
    motaRig.root.visible = activeCharRef.current === 'mota';
    motaRig.setForm(motaForm, true);
    motaRig.setPose(motaPose, true);
    motaRig.setExpression(motaExpr, true);
    motaRig.setMagic(motaMagic);
    scene.add(motaRig.root);
    motaRigRef.current = motaRig;
    setMotaStats(motaRig.getStats());

    const chawnRig = buildChawn();
    chawnRig.root.visible = activeCharRef.current === 'chawn';
    chawnRig.setForm(chawnForm, true);
    chawnRig.setPose(chawnPose, true);
    chawnRig.setExpression(chawnExpr, true);
    chawnRig.setMagic(chawnMagic);
    scene.add(chawnRig.root);
    chawnRigRef.current = chawnRig;
    setChawnStats(chawnRig.getStats());

    const byakkoRig = buildByakko();
    byakkoRig.root.visible = activeCharRef.current === 'byakko';
    byakkoRig.setForm(byakkoStage, true);
    byakkoRig.setPose(byakkoPose, true);
    byakkoRig.setExpression(byakkoExpr, true);
    byakkoRig.setMagic(byakkoMagic);
    scene.add(byakkoRig.root);
    byakkoRigRef.current = byakkoRig;
    setByakkoStats(byakkoRig.getStats());

    // Pointer drag orbit & wheel zoom
    let dragging = false;
    let lastX = 0;
    let lastY = 0;

    const onPointerDown = (e: PointerEvent) => {
      dragging = true;
      lastX = e.clientX;
      lastY = e.clientY;
    };
    const onPointerMove = (e: PointerEvent) => {
      if (!dragging) return;
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      lastX = e.clientX;
      lastY = e.clientY;
      targetCamRef.current = {
        ...targetCamRef.current,
        yaw: targetCamRef.current.yaw - dx * 0.0075,
        pitch: THREE.MathUtils.clamp(targetCamRef.current.pitch + dy * 0.0055, -0.25, 0.95),
      };
    };
    const onPointerUp = () => {
      dragging = false;
    };
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const ch = activeCharRef.current;
      const minD = ch === 'emprise' ? 0.34 : 0.7;
      const maxD = ch === 'emprise' ? 2.6 : ch === 'laringa' || ch === 'byakko' || ch === 'mota' ? 8.2 : 5.4;
      targetCamRef.current = {
        ...targetCamRef.current,
        distance: THREE.MathUtils.clamp(
          targetCamRef.current.distance + e.deltaY * (ch === 'emprise' ? 0.0008 : 0.002),
          minD,
          maxD
        ),
      };
    };

    const dom = renderer.domElement;
    dom.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    dom.addEventListener('wheel', onWheel, { passive: false });

    function updateCamera(dt: number, instant = false): void {
      const t = targetCamRef.current;
      const c = curCamRef.current;
      const k = instant ? 1 : 1 - Math.exp(-Math.min(dt, 0.1) * 8.5);
      c.yaw += (t.yaw - c.yaw) * k;
      c.pitch += (t.pitch - c.pitch) * k;
      c.distance += (t.distance - c.distance) * k;
      c.targetX += ((t.targetX ?? 0) - c.targetX) * k;
      c.targetY += (t.targetY - c.targetY) * k;
      c.targetZ += ((t.targetZ ?? 0) - c.targetZ) * k;

      const sinP = Math.sin(c.pitch);
      const cosP = Math.cos(c.pitch);
      camera.position.set(
        c.targetX + Math.sin(c.yaw) * cosP * c.distance,
        c.targetY + sinP * c.distance,
        c.targetZ + Math.cos(c.yaw) * cosP * c.distance
      );
      camera.lookAt(c.targetX, c.targetY, c.targetZ);
    }

    updateCamera(0.016, true);
    kaelRig.updateAnimation(0.25, 0.016);
    empriseRig.updateAnimation(0.25, 0.016);
    eryndRig.updateAnimation(0.25, 0.016);
    vaelisRig.updateAnimation(0.25, 0.016);
    laringaRig.updateAnimation(0.25, 0.016);
    motaRig.updateAnimation(0.25, 0.016);
    chawnRig.updateAnimation(0.25, 0.016);
    byakkoRig.updateAnimation(0.25, 0.016);
    renderer.render(scene, camera);

    const resizeObserver = new ResizeObserver(() => {
      const nw = Math.max(container.clientWidth, 1);
      const nh = Math.max(container.clientHeight, 1);
      camera.aspect = nw / nh;
      camera.updateProjectionMatrix();
      renderer.setSize(nw, nh);
      renderer.render(scene, camera);
    });
    resizeObserver.observe(container);

    let disposed = false;
    let rafId = 0;
    let lastNow = performance.now();
    let elapsed = 0.25;

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (!gl || !gl.fenceSync) {
        rafId = requestAnimationFrame(cb);
        return;
      }
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      if (!sync) {
        rafId = requestAnimationFrame(cb);
        return;
      }
      gl.flush();
      const poll = () => {
        if (disposed) {
          gl.deleteSync(sync);
          return;
        }
        const status = gl.clientWaitSync(sync, 0, 0);
        if (status === gl.ALREADY_SIGNALED || status === gl.CONDITION_SATISFIED || status === gl.WAIT_FAILED) {
          gl.deleteSync(sync);
          rafId = requestAnimationFrame(cb);
        } else {
          setTimeout(poll, 1);
        }
      };
      setTimeout(poll, 1);
    };

    const tick = () => {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min((now - lastNow) / 1000, 0.1);
      lastNow = now;
      elapsed += dt;

      if (activeCharRef.current === 'emprise') {
        empriseRig.updateAnimation(elapsed, dt);
      } else if (activeCharRef.current === 'erynd') {
        eryndRig.updateAnimation(elapsed, dt);
      } else if (activeCharRef.current === 'vaelis') {
        vaelisRig.updateAnimation(elapsed, dt);
      } else if (activeCharRef.current === 'laringa') {
        laringaRig.updateAnimation(elapsed, dt);
      } else if (activeCharRef.current === 'mota') {
        motaRig.updateAnimation(elapsed, dt);
      } else if (activeCharRef.current === 'chawn') {
        chawnRig.updateAnimation(elapsed, dt);
      } else if (activeCharRef.current === 'byakko') {
        byakkoRig.updateAnimation(elapsed, dt);
      } else if (activeCharRef.current === 'both') {
        kaelRig.updateAnimation(elapsed, dt);
        empriseRig.updateAnimation(elapsed, dt);
      } else {
        kaelRig.updateAnimation(elapsed, dt);
      }
      updateCamera(dt);
      renderer.render(scene, camera);

      if (isSoft) {
        afterDraw(tick);
      } else {
        rafId = requestAnimationFrame(tick);
      }
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      dom.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      dom.removeEventListener('wheel', onWheel);
      kaelRig.dispose();
      empriseRig.dispose();
      eryndRig.dispose();
      vaelisRig.dispose();
      laringaRig.dispose();
      motaRig.dispose();
      chawnRig.dispose();
      byakkoRig.dispose();
      kaelRigRef.current = null;
      empriseRigRef.current = null;
      eryndRigRef.current = null;
      vaelisRigRef.current = null;
      laringaRigRef.current = null;
      motaRigRef.current = null;
      chawnRigRef.current = null;
      byakkoRigRef.current = null;
      contactRef.current = null;
      fillLeftRef.current = null;
      faceFillRef.current = null;
      for (const g of localGeos) g.dispose();
      for (const m of localMats) m.dispose();
      tex.dispose();
      envTex.dispose();
      renderer.dispose();
      if (dom.parentElement === container) {
        container.removeChild(dom);
      }
      delete document.body.dataset.previewChar;
      delete document.body.dataset.previewView;
      delete document.body.dataset.previewPose;
      delete document.body.dataset.previewExpr;
      delete document.body.dataset.previewForm;
      delete document.body.dataset.previewMagic;
    };
  }, []);

  const activeStats =
    character === 'emprise'
      ? empriseStats
      : character === 'erynd'
        ? eryndStats
        : character === 'vaelis'
          ? vaelisStats
          : character === 'laringa'
            ? laringaStats
            : character === 'mota'
              ? motaStats
              : character === 'chawn'
                ? chawnStats
                : character === 'byakko'
                  ? byakkoStats
                  : kaelStats;
  const activeJointCount =
    character === 'emprise'
      ? 31
      : character === 'erynd'
        ? 22
        : character === 'vaelis'
          ? 25
          : character === 'laringa'
            ? (laringaRigRef.current?.getJointNames().length ?? 28)
            : character === 'mota'
              ? (motaRigRef.current?.getJointNames().length ?? 21)
              : character === 'chawn'
                ? (chawnRigRef.current?.getJointNames().length ?? 18)
                : character === 'byakko'
                  ? (byakkoRigRef.current?.getJointNames().length ?? 28)
                  : 21;

  return (
    <main className="relative h-full w-full overflow-hidden bg-[#161a24] text-[#f0e9da]">
      <div ref={mountRef} className="absolute inset-0 h-full w-full cursor-grab active:cursor-grabbing" />

      {/* Top minimal header with Character Switcher + Camera Presets */}
      <div className="pointer-events-none fixed top-0 right-0 left-0 z-10 flex items-start justify-between gap-2 p-4 sm:p-5">
        <div className="pointer-events-auto flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex cursor-pointer items-center gap-2 border border-[#c99b62]/55 bg-[#12161f]/90 px-3 py-2 text-xs font-semibold tracking-[0.14em] text-[#f0e9da] uppercase transition-colors hover:border-[#c9413b] hover:bg-[#5f1c21]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back
          </button>

          {/* Character switcher tabs */}
          <div className="flex border border-[#c99b62]/35 bg-[#10141d]/90 p-0.5">
            <button
              type="button"
              data-char="kael"
              onClick={() => setCharacter('kael')}
              className={`cursor-pointer px-3 py-1.5 text-[10px] font-semibold tracking-[0.14em] uppercase transition-colors sm:text-[11px] ${
                character === 'kael'
                  ? 'bg-[#5f1c21] text-[#f6efe2]'
                  : 'text-[#d2c8b6] hover:text-[#f5ede0]'
              }`}
            >
              Kael
            </button>
            <button
              type="button"
              data-char="emprise"
              onClick={() => setCharacter('emprise')}
              className={`cursor-pointer px-3 py-1.5 text-[10px] font-semibold tracking-[0.14em] uppercase transition-colors sm:text-[11px] ${
                character === 'emprise'
                  ? 'bg-[#5f4318] text-[#ffe8ad]'
                  : 'text-[#d2c8b6] hover:text-[#f5ede0]'
              }`}
            >
              Emprise
            </button>
            <button
              type="button"
              data-char="erynd"
              onClick={() => setCharacter('erynd')}
              className={`cursor-pointer px-3 py-1.5 text-[10px] font-semibold tracking-[0.14em] uppercase transition-colors sm:text-[11px] ${
                character === 'erynd'
                  ? 'bg-[#d8ceb8] text-[#1a1816]'
                  : 'text-[#d2c8b6] hover:text-[#f5ede0]'
              }`}
            >
              Erynd
            </button>
            <button
              type="button"
              data-char="vaelis"
              onClick={() => setCharacter('vaelis')}
              className={`cursor-pointer px-3 py-1.5 text-[10px] font-semibold tracking-[0.14em] uppercase transition-colors sm:text-[11px] ${
                character === 'vaelis'
                  ? 'bg-[#2a3b6e] text-[#dce8ff]'
                  : 'text-[#d2c8b6] hover:text-[#f5ede0]'
              }`}
            >
              Vaelis
            </button>
            <button
              type="button"
              data-char="both"
              onClick={() => setCharacter('both')}
              className={`cursor-pointer px-3 py-1.5 text-[10px] font-semibold tracking-[0.14em] uppercase transition-colors sm:text-[11px] ${
                character === 'both'
                  ? 'bg-[#3c2d42] text-[#f6efe2]'
                  : 'text-[#d2c8b6] hover:text-[#f5ede0]'
              }`}
            >
              Both
            </button>
            <span className="mx-0.5 self-stretch border-l border-[#c99b62]/30" aria-hidden="true" />
            <button
              type="button"
              data-char="laringa"
              onClick={() => setCharacter('laringa')}
              className={`cursor-pointer px-2.5 py-1.5 text-[10px] font-semibold tracking-[0.14em] uppercase transition-colors sm:text-[11px] ${
                character === 'laringa'
                  ? 'bg-[#1f426e] text-[#ccecff]'
                  : 'text-[#a8cde8] hover:text-[#ffffff]'
              }`}
            >
              Laringa
            </button>
            <button
              type="button"
              data-char="mota"
              onClick={() => setCharacter('mota')}
              className={`cursor-pointer px-2.5 py-1.5 text-[10px] font-semibold tracking-[0.14em] uppercase transition-colors sm:text-[11px] ${
                character === 'mota'
                  ? 'bg-[#432669] text-[#ecd8ff]'
                  : 'text-[#cbb0ea] hover:text-[#ffffff]'
              }`}
            >
              Mota
            </button>
            <button
              type="button"
              data-char="chawn"
              onClick={() => setCharacter('chawn')}
              className={`cursor-pointer px-2.5 py-1.5 text-[10px] font-semibold tracking-[0.14em] uppercase transition-colors sm:text-[11px] ${
                character === 'chawn'
                  ? 'bg-[#25557a] text-[#dff6ff]'
                  : 'text-[#a8dcf2] hover:text-[#ffffff]'
              }`}
            >
              Chawn
            </button>
            <button
              type="button"
              data-char="byakko"
              onClick={() => setCharacter('byakko')}
              className={`cursor-pointer px-2.5 py-1.5 text-[10px] font-semibold tracking-[0.14em] uppercase transition-colors sm:text-[11px] ${
                character === 'byakko'
                  ? 'bg-[#d8ecff] text-[#0c213d]'
                  : 'text-[#d8ecff] hover:text-[#ffffff]'
              }`}
            >
              Byakko
            </button>
          </div>

          <div className="hidden xl:block">
            <h1 className="font-display text-sm font-bold tracking-[0.18em] text-[#f0e9da] uppercase">
              {character === 'emprise'
                ? 'Emprise · Feline Companion'
                : character === 'erynd'
                  ? eryndForm === 'corrupted'
                    ? 'Abyssal Erynd · Fallen Healer'
                    : 'Erynd · Fallen Healer'
                  : character === 'vaelis'
                    ? 'Vaelis · Arcane Mage'
                    : character === 'both'
                      ? 'Kael & Emprise · Together'
                      : character === 'laringa'
                        ? laringaForm === 'abyssal_avatar'
                          ? 'Laringa · Ultimate Abyssal Avatar'
                          : laringaForm === 'tiger_resonance'
                            ? 'Laringa · Tiger Resonance'
                            : 'Laringa · The Sura'
                        : character === 'mota'
                          ? 'Mota Khassi · Arcane Mage'
                          : character === 'chawn'
                            ? chawnForm === 'abyss_boss'
                              ? 'Chawn · Abyss Boss Form'
                              : 'Chawn · The Soul Guardian'
                            : character === 'byakko'
                              ? `Byakko · White Tiger (${byakkoStage.replace(/_/g, ' ')})`
                              : 'Kael Veyron · Original Design'}
            </h1>
            <p className="text-[10px] tracking-[0.12em] text-[#c5b9a3] uppercase tabular-nums">
              {character === 'both' && kaelStats && empriseStats
                ? `${kaelStats.meshes + empriseStats.meshes} parts · ${(kaelStats.triangles + empriseStats.triangles).toLocaleString()} tris · 52 joints`
                : activeStats
                  ? `${activeStats.meshes} parts · ${activeStats.triangles.toLocaleString()} tris · ${activeJointCount} joints`
                  : 'Loading 3D rig…'}
            </p>
          </div>
        </div>

        {/* Camera angle presets tailored to active character */}
        <div className="pointer-events-auto flex flex-wrap justify-end gap-1.5">
          <span className="mr-1 hidden items-center text-[#c99b62] md:inline-flex" aria-hidden="true">
            <Camera className="h-3.5 w-3.5" />
          </span>
          {character === 'kael'
            ? (Object.keys(KAEL_PRESETS) as KaelCameraPreset[]).map((key) => {
                const active = kaelPreset === key;
                return (
                  <button
                    key={key}
                    type="button"
                    data-view={key}
                    onClick={() => setKaelPreset(key)}
                    className={`cursor-pointer border px-2.5 py-1.5 text-[10px] font-semibold tracking-[0.12em] uppercase transition-colors sm:text-[11px] ${
                      active
                        ? 'border-[#c99b62] bg-[#5f1c21] text-[#f6efe2]'
                        : 'border-[#c8bba4]/25 bg-[#12161f]/86 text-[#d8cfbe] hover:border-[#c99b62]/60'
                    }`}
                  >
                    {KAEL_PRESETS[key].label}
                  </button>
                );
              })
            : character === 'erynd'
              ? (Object.keys(ERYND_PRESETS) as EryndCameraPreset[]).map((key) => {
                  const active = eryndPreset === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      data-view={key}
                      onClick={() => setEryndPreset(key)}
                      className={`cursor-pointer border px-2.5 py-1.5 text-[10px] font-semibold tracking-[0.12em] uppercase transition-colors sm:text-[11px] ${
                        active
                          ? 'border-[#d8c492] bg-[#3b3326] text-[#fff3d6]'
                          : 'border-[#c8bba4]/25 bg-[#12161f]/86 text-[#d8cfbe] hover:border-[#d8c492]/60'
                      }`}
                    >
                      {ERYND_PRESETS[key].label}
                    </button>
                  );
                })
              : character === 'vaelis'
                ? (Object.keys(VAELIS_PRESETS) as VaelisCameraPreset[]).map((key) => {
                    const active = vaelisPreset === key;
                    return (
                      <button
                        key={key}
                        type="button"
                        data-view={key}
                        onClick={() => setVaelisPreset(key)}
                        className={`cursor-pointer border px-2.5 py-1.5 text-[10px] font-semibold tracking-[0.12em] uppercase transition-colors sm:text-[11px] ${
                          active
                            ? 'border-[#8fa8ff] bg-[#21305c] text-[#e6efff]'
                            : 'border-[#c8bba4]/25 bg-[#12161f]/86 text-[#d8cfbe] hover:border-[#8fa8ff]/60'
                        }`}
                      >
                        {VAELIS_PRESETS[key].label}
                      </button>
                    );
                  })
              : character === 'both'
              ? (Object.keys(BOTH_PRESETS) as BothCameraPreset[]).map((key) => {
                  const active = bothPreset === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      data-view={key}
                      onClick={() => setBothPreset(key)}
                      className={`cursor-pointer border px-2.5 py-1.5 text-[10px] font-semibold tracking-[0.12em] uppercase transition-colors sm:text-[11px] ${
                        active
                          ? 'border-[#c99b62] bg-[#3c2d42] text-[#f6efe2]'
                          : 'border-[#c8bba4]/25 bg-[#12161f]/86 text-[#d8cfbe] hover:border-[#c99b62]/60'
                      }`}
                    >
                      {BOTH_PRESETS[key].label}
                    </button>
                  );
                })
              : character === 'laringa'
                ? (Object.keys(LARINGA_PRESETS) as AbyssalCameraPreset[]).map((key) => {
                    const active = laringaPreset === key;
                    return (
                      <button
                        key={key}
                        type="button"
                        data-view={key}
                        onClick={() => setLaringaPreset(key)}
                        className={`cursor-pointer border px-2.5 py-1.5 text-[10px] font-semibold tracking-[0.12em] uppercase transition-colors sm:text-[11px] ${
                          active
                            ? 'border-[#64c8ff] bg-[#1f426e] text-[#e6f7ff]'
                            : 'border-[#c8bba4]/25 bg-[#12161f]/86 text-[#d8cfbe] hover:border-[#64c8ff]/60'
                        }`}
                      >
                        {LARINGA_PRESETS[key].label}
                      </button>
                    );
                  })
                : character === 'mota'
                  ? (Object.keys(MOTA_PRESETS) as AbyssalCameraPreset[]).map((key) => {
                      const active = motaPreset === key;
                      return (
                        <button
                          key={key}
                          type="button"
                          data-view={key}
                          onClick={() => setMotaPreset(key)}
                          className={`cursor-pointer border px-2.5 py-1.5 text-[10px] font-semibold tracking-[0.12em] uppercase transition-colors sm:text-[11px] ${
                            active
                              ? 'border-[#c28aff] bg-[#432669] text-[#f2e8ff]'
                              : 'border-[#c8bba4]/25 bg-[#12161f]/86 text-[#d8cfbe] hover:border-[#c28aff]/60'
                          }`}
                        >
                          {MOTA_PRESETS[key].label}
                        </button>
                      );
                    })
                  : character === 'chawn'
                    ? (Object.keys(CHAWN_PRESETS) as AbyssalCameraPreset[]).map((key) => {
                        const active = chawnPreset === key;
                        return (
                          <button
                            key={key}
                            type="button"
                            data-view={key}
                            onClick={() => setChawnPreset(key)}
                            className={`cursor-pointer border px-2.5 py-1.5 text-[10px] font-semibold tracking-[0.12em] uppercase transition-colors sm:text-[11px] ${
                              active
                                ? 'border-[#74e0ff] bg-[#25557a] text-[#e8fbff]'
                                : 'border-[#c8bba4]/25 bg-[#12161f]/86 text-[#d8cfbe] hover:border-[#74e0ff]/60'
                            }`}
                          >
                            {CHAWN_PRESETS[key].label}
                          </button>
                        );
                      })
                    : character === 'byakko'
                      ? (Object.keys(BYAKKO_PRESETS) as AbyssalCameraPreset[]).map((key) => {
                          const active = byakkoPreset === key;
                          return (
                            <button
                              key={key}
                              type="button"
                              data-view={key}
                              onClick={() => setByakkoPreset(key)}
                              className={`cursor-pointer border px-2.5 py-1.5 text-[10px] font-semibold tracking-[0.12em] uppercase transition-colors sm:text-[11px] ${
                                active
                                  ? 'border-[#b8e8ff] bg-[#d8ecff] text-[#0c213d]'
                                  : 'border-[#c8bba4]/25 bg-[#12161f]/86 text-[#d8cfbe] hover:border-[#b8e8ff]/60'
                              }`}
                            >
                              {BYAKKO_PRESETS[key].label}
                            </button>
                          );
                        })
              : (Object.keys(EMPRISE_PRESETS) as EmpriseCameraPreset[]).map((key) => {
                  const active = emprisePreset === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      data-view={key}
                      onClick={() => setEmprisePreset(key)}
                      className={`cursor-pointer border px-2.5 py-1.5 text-[10px] font-semibold tracking-[0.12em] uppercase transition-colors sm:text-[11px] ${
                        active
                          ? 'border-[#e0b25c] bg-[#4a3513] text-[#ffedc2]'
                          : 'border-[#c8bba4]/25 bg-[#12161f]/86 text-[#d8cfbe] hover:border-[#e0b25c]/60'
                      }`}
                    >
                      {EMPRISE_PRESETS[key].label}
                    </button>
                  );
                })}
        </div>
      </div>

      {/* Bottom compact expression + pose bars (plus Erynd Form & Magic VFX / Vaelis Magic VFX) */}
      <div className="pointer-events-none fixed right-0 bottom-0 left-0 z-10 flex flex-col items-center gap-1 p-2.5 sm:p-3">
        {character === 'erynd' && (
          <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-1.5">
            <div className="flex items-center gap-1 border border-[#c8bba4]/25 bg-[#10141d]/92 p-0.5">
              <span className="px-1.5 text-[9px] font-semibold tracking-[0.16em] text-[#c99b62] uppercase">
                Form
              </span>
              <button
                type="button"
                data-form="original"
                onClick={() => {
                  setEryndForm('original');
                  if (eryndExpr === 'abyssal') setEryndExpr('gentle');
                }}
                className={`cursor-pointer border px-2 py-0.5 text-[10px] font-semibold tracking-[0.12em] uppercase transition-colors ${
                  eryndForm === 'original'
                    ? 'border-[#e3d4ae] bg-[#d8ceb8] text-[#191714]'
                    : 'border-transparent text-[#d2c8b6] hover:border-[#e3d4ae]/45'
                }`}
              >
                Original
              </button>
              <button
                type="button"
                data-form="corrupted"
                onClick={() => {
                  setEryndForm('corrupted');
                  if (eryndExpr === 'gentle') setEryndExpr('abyssal');
                }}
                className={`cursor-pointer border px-2 py-0.5 text-[10px] font-semibold tracking-[0.12em] uppercase transition-colors ${
                  eryndForm === 'corrupted'
                    ? 'border-[#d6a33c] bg-[#1e181d] text-[#ffd77a]'
                    : 'border-transparent text-[#d2c8b6] hover:border-[#d6a33c]/45'
                }`}
              >
                Abyssal
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-0.5 border border-[#c8bba4]/20 bg-[#10141d]/92 p-0.5">
              <span className="px-1.5 text-[9px] font-semibold tracking-[0.16em] text-[#c99b62] uppercase">
                Magic
              </span>
              {ERYND_MAGIC_OPTIONS.map((item) => {
                const active = eryndMagic === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    data-magic={item.id}
                    onClick={() => {
                      setEryndMagic(item.id);
                      if (item.id === 'healing' && eryndPose === 'idle') setEryndPose('heal');
                      else if (item.id === 'sanctuary' && eryndPose === 'idle') setEryndPose('sanctuary');
                      else if (
                        (item.id === 'purification' || item.id === 'resurrection') &&
                        eryndPose === 'idle'
                      ) {
                        setEryndPose('relic');
                      }
                    }}
                    className={`cursor-pointer border px-2 py-0.5 text-[10px] font-semibold tracking-[0.1em] uppercase transition-colors ${
                      active
                        ? 'border-[#dfb456] bg-[#3d3017] text-[#ffe9b5]'
                        : 'border-transparent text-[#d2c8b6] hover:border-[#dfb456]/45'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {character === 'laringa' && (
          <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-1.5">
            <div className="flex flex-wrap items-center gap-0.5 border border-[#64c8ff]/30 bg-[#10141d]/92 p-0.5">
              <span className="px-1.5 text-[9px] font-semibold tracking-[0.16em] text-[#7ed2ff] uppercase">Form</span>
              {LARINGA_FORM_OPTIONS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  data-form={item.id}
                  onClick={() => setLaringaForm(item.id)}
                  className={`cursor-pointer border px-2 py-0.5 text-[10px] font-semibold tracking-[0.1em] uppercase transition-colors ${
                    laringaForm === item.id
                      ? 'border-[#64c8ff] bg-[#1f426e] text-[#e6f7ff]'
                      : 'border-transparent text-[#d2c8b6] hover:border-[#64c8ff]/45'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-0.5 border border-[#c8bba4]/20 bg-[#10141d]/92 p-0.5">
              <span className="px-1.5 text-[9px] font-semibold tracking-[0.16em] text-[#f0a462] uppercase">Magic</span>
              {LARINGA_MAGIC_OPTIONS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  data-magic={item.id}
                  onClick={() => setLaringaMagic(item.id)}
                  className={`cursor-pointer border px-2 py-0.5 text-[10px] font-semibold tracking-[0.1em] uppercase transition-colors ${
                    laringaMagic === item.id
                      ? 'border-[#f0a462] bg-[#52301a] text-[#ffe9ce]'
                      : 'border-transparent text-[#d2c8b6] hover:border-[#f0a462]/45'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {character === 'mota' && (
          <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-1.5">
            <div className="flex flex-wrap items-center gap-0.5 border border-[#c28aff]/30 bg-[#10141d]/92 p-0.5">
              <span className="px-1.5 text-[9px] font-semibold tracking-[0.16em] text-[#cfa0ff] uppercase">Form</span>
              {MOTA_FORM_OPTIONS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  data-form={item.id}
                  onClick={() => setMotaForm(item.id)}
                  className={`cursor-pointer border px-2 py-0.5 text-[10px] font-semibold tracking-[0.1em] uppercase transition-colors ${
                    motaForm === item.id
                      ? 'border-[#c28aff] bg-[#432669] text-[#f2e8ff]'
                      : 'border-transparent text-[#d2c8b6] hover:border-[#c28aff]/45'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-0.5 border border-[#c8bba4]/20 bg-[#10141d]/92 p-0.5">
              <span className="px-1.5 text-[9px] font-semibold tracking-[0.16em] text-[#cfa0ff] uppercase">Magic</span>
              {MOTA_MAGIC_OPTIONS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  data-magic={item.id}
                  onClick={() => setMotaMagic(item.id)}
                  className={`cursor-pointer border px-2 py-0.5 text-[10px] font-semibold tracking-[0.1em] uppercase transition-colors ${
                    motaMagic === item.id
                      ? 'border-[#c28aff] bg-[#432669] text-[#f2e8ff]'
                      : 'border-transparent text-[#d2c8b6] hover:border-[#c28aff]/45'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {character === 'chawn' && (
          <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-1.5">
            <div className="flex flex-wrap items-center gap-0.5 border border-[#74e0ff]/30 bg-[#10141d]/92 p-0.5">
              <span className="px-1.5 text-[9px] font-semibold tracking-[0.16em] text-[#74e0ff] uppercase">Form</span>
              {CHAWN_FORM_OPTIONS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  data-form={item.id}
                  onClick={() => {
                    setChawnForm(item.id);
                    if (item.id === 'abyss_boss' && chawnExpr === 'calm') setChawnExpr('abyss');
                    else if (item.id === 'healer' && chawnExpr === 'abyss') setChawnExpr('calm');
                  }}
                  className={`cursor-pointer border px-2 py-0.5 text-[10px] font-semibold tracking-[0.1em] uppercase transition-colors ${
                    chawnForm === item.id
                      ? 'border-[#74e0ff] bg-[#25557a] text-[#e8fbff]'
                      : 'border-transparent text-[#d2c8b6] hover:border-[#74e0ff]/45'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-0.5 border border-[#c8bba4]/20 bg-[#10141d]/92 p-0.5">
              <span className="px-1.5 text-[9px] font-semibold tracking-[0.16em] text-[#74e0ff] uppercase">Magic</span>
              {CHAWN_MAGIC_OPTIONS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  data-magic={item.id}
                  onClick={() => setChawnMagic(item.id)}
                  className={`cursor-pointer border px-2 py-0.5 text-[10px] font-semibold tracking-[0.1em] uppercase transition-colors ${
                    chawnMagic === item.id
                      ? 'border-[#74e0ff] bg-[#25557a] text-[#e8fbff]'
                      : 'border-transparent text-[#d2c8b6] hover:border-[#74e0ff]/45'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {character === 'byakko' && (
          <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-1.5">
            <div className="flex flex-wrap items-center gap-0.5 border border-[#b8e8ff]/35 bg-[#10141d]/92 p-0.5">
              <span className="px-1.5 text-[9px] font-semibold tracking-[0.16em] text-[#b8e8ff] uppercase">Evolution</span>
              {BYAKKO_STAGE_OPTIONS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  data-form={item.id}
                  onClick={() => setByakkoStage(item.id)}
                  className={`cursor-pointer border px-2 py-0.5 text-[10px] font-semibold tracking-[0.1em] uppercase transition-colors ${
                    byakkoStage === item.id
                      ? 'border-[#b8e8ff] bg-[#d8ecff] text-[#0c213d]'
                      : 'border-transparent text-[#d2c8b6] hover:border-[#b8e8ff]/45'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-0.5 border border-[#c8bba4]/20 bg-[#10141d]/92 p-0.5">
              <span className="px-1.5 text-[9px] font-semibold tracking-[0.16em] text-[#84d8ff] uppercase">Magic</span>
              {BYAKKO_MAGIC_OPTIONS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  data-magic={item.id}
                  onClick={() => setByakkoMagic(item.id)}
                  className={`cursor-pointer border px-2 py-0.5 text-[10px] font-semibold tracking-[0.1em] uppercase transition-colors ${
                    byakkoMagic === item.id
                      ? 'border-[#84d8ff] bg-[#1e4a73] text-[#e6f7ff]'
                      : 'border-transparent text-[#d2c8b6] hover:border-[#84d8ff]/45'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-1.5">
          {character === 'vaelis' && (
            <div className="flex flex-wrap items-center gap-0.5 border border-[#8fa8ff]/25 bg-[#10141d]/92 p-0.5">
              <span className="px-1.5 text-[9px] font-semibold tracking-[0.16em] text-[#9eb6ff] uppercase">
                Magic
              </span>
              {VAELIS_MAGIC_OPTIONS.map((item) => {
                const active = vaelisMagic === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    data-magic={item.id}
                    onClick={() => {
                      setVaelisMagic(item.id);
                      if (item.id === 'arcane_bolt' && vaelisPose === 'idle') setVaelisPose('bolt');
                      else if (item.id === 'gravity_shift' && vaelisPose === 'idle') setVaelisPose('gravity');
                      else if (item.id === 'rift_gate' && vaelisPose === 'idle') setVaelisPose('rift');
                      else if (item.id === 'time_lock' && vaelisPose === 'idle') setVaelisPose('timelock');
                      else if (item.id === 'astral_sight' && vaelisPose === 'idle') setVaelisPose('astral');
                    }}
                    className={`cursor-pointer border px-2 py-0.5 text-[10px] font-semibold tracking-[0.1em] uppercase transition-colors ${
                      active
                        ? 'border-[#8fa8ff] bg-[#21305c] text-[#e6efff]'
                        : 'border-transparent text-[#d2c8b6] hover:border-[#8fa8ff]/45'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-center gap-0.5 border border-[#c8bba4]/20 bg-[#10141d]/90 px-1 py-0.5">
            <span className="px-1.5 text-[9px] font-semibold tracking-[0.16em] text-[#c99b62] uppercase">
              {character === 'emprise' ? 'Mood' : 'Face'}
            </span>
            {character === 'kael'
              ? KAEL_EXPRESSION_OPTIONS.map((item) => {
                  const active = kaelExpr === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      data-expr={item.id}
                      onClick={() => setKaelExpr(item.id)}
                      className={`cursor-pointer border px-2 py-0.5 text-[10px] font-semibold tracking-[0.12em] uppercase transition-colors ${
                        active
                          ? 'border-[#c99b62] bg-[#5f1c21] text-[#f6efe2]'
                          : 'border-transparent bg-transparent text-[#d2c8b6] hover:border-[#c99b62]/45 hover:text-[#f5ede0]'
                      }`}
                    >
                      {item.label}
                    </button>
                  );
                })
              : character === 'erynd'
                ? ERYND_EXPRESSION_OPTIONS.map((item) => {
                    const active = eryndExpr === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        data-expr={item.id}
                        onClick={() => setEryndExpr(item.id)}
                        className={`cursor-pointer border px-2 py-0.5 text-[10px] font-semibold tracking-[0.12em] uppercase transition-colors ${
                          active
                            ? 'border-[#d8c492] bg-[#3b3326] text-[#fff3d6]'
                            : 'border-transparent bg-transparent text-[#d2c8b6] hover:border-[#d8c492]/45 hover:text-[#f5ede0]'
                        }`}
                      >
                        {item.label}
                      </button>
                    );
                  })
                : character === 'vaelis'
                  ? VAELIS_EXPRESSION_OPTIONS.map((item) => {
                      const active = vaelisExpr === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          data-expr={item.id}
                          onClick={() => setVaelisExpr(item.id)}
                          className={`cursor-pointer border px-2 py-0.5 text-[10px] font-semibold tracking-[0.12em] uppercase transition-colors ${
                            active
                              ? 'border-[#8fa8ff] bg-[#21305c] text-[#e6efff]'
                              : 'border-transparent bg-transparent text-[#d2c8b6] hover:border-[#8fa8ff]/45 hover:text-[#f5ede0]'
                          }`}
                        >
                          {item.label}
                        </button>
                      );
                    })
                  : character === 'laringa'
                    ? LARINGA_EXPR_OPTIONS.map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          data-expr={item.id}
                          onClick={() => setLaringaExpr(item.id)}
                          className={`cursor-pointer border px-2 py-0.5 text-[10px] font-semibold tracking-[0.12em] uppercase transition-colors ${
                            laringaExpr === item.id
                              ? 'border-[#64c8ff] bg-[#1f426e] text-[#e6f7ff]'
                              : 'border-transparent bg-transparent text-[#d2c8b6] hover:border-[#64c8ff]/45 hover:text-[#f5ede0]'
                          }`}
                        >
                          {item.label}
                        </button>
                      ))
                    : character === 'mota'
                      ? MOTA_EXPR_OPTIONS.map((item) => (
                          <button
                            key={item.id}
                            type="button"
                            data-expr={item.id}
                            onClick={() => setMotaExpr(item.id)}
                            className={`cursor-pointer border px-2 py-0.5 text-[10px] font-semibold tracking-[0.12em] uppercase transition-colors ${
                              motaExpr === item.id
                                ? 'border-[#c28aff] bg-[#432669] text-[#f2e8ff]'
                                : 'border-transparent bg-transparent text-[#d2c8b6] hover:border-[#c28aff]/45 hover:text-[#f5ede0]'
                            }`}
                          >
                            {item.label}
                          </button>
                        ))
                      : character === 'chawn'
                        ? CHAWN_EXPR_OPTIONS.map((item) => (
                            <button
                              key={item.id}
                              type="button"
                              data-expr={item.id}
                              onClick={() => setChawnExpr(item.id)}
                              className={`cursor-pointer border px-2 py-0.5 text-[10px] font-semibold tracking-[0.12em] uppercase transition-colors ${
                                chawnExpr === item.id
                                  ? 'border-[#74e0ff] bg-[#25557a] text-[#e8fbff]'
                                  : 'border-transparent bg-transparent text-[#d2c8b6] hover:border-[#74e0ff]/45 hover:text-[#f5ede0]'
                              }`}
                            >
                              {item.label}
                            </button>
                          ))
                        : character === 'byakko'
                          ? BYAKKO_EXPR_OPTIONS.map((item) => (
                              <button
                                key={item.id}
                                type="button"
                                data-expr={item.id}
                                onClick={() => setByakkoExpr(item.id)}
                                className={`cursor-pointer border px-2 py-0.5 text-[10px] font-semibold tracking-[0.12em] uppercase transition-colors ${
                                  byakkoExpr === item.id
                                    ? 'border-[#b8e8ff] bg-[#d8ecff] text-[#0c213d]'
                                    : 'border-transparent bg-transparent text-[#d2c8b6] hover:border-[#b8e8ff]/45 hover:text-[#f5ede0]'
                                }`}
                              >
                                {item.label}
                              </button>
                            ))
                  : EMPRISE_EXPRESSION_OPTIONS.map((item) => {
                      const active = empriseExpr === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          data-expr={item.id}
                          onClick={() => setEmpriseExpr(item.id)}
                          className={`cursor-pointer border px-2 py-0.5 text-[10px] font-semibold tracking-[0.12em] uppercase transition-colors ${
                            active
                              ? 'border-[#e0b25c] bg-[#4a3513] text-[#ffedc2]'
                              : 'border-transparent bg-transparent text-[#d2c8b6] hover:border-[#e0b25c]/45 hover:text-[#f5ede0]'
                          }`}
                        >
                          {item.label}
                        </button>
                      );
                    })}
          </div>
        </div>

        <div className="pointer-events-auto flex flex-wrap justify-center gap-0.5 border border-[#c8bba4]/20 bg-[#10141d]/90 p-0.5">
          {character === 'kael'
            ? KAEL_POSE_OPTIONS.map((item) => {
                const active = kaelPose === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    data-pose={item.id}
                    onClick={() => setKaelPose(item.id)}
                    className={`cursor-pointer border px-2 py-0.5 text-[10px] font-semibold tracking-[0.11em] uppercase transition-colors sm:px-2.5 ${
                      active
                        ? 'border-[#c99b62] bg-[#5f1c21] text-[#f6efe2]'
                        : 'border-transparent bg-transparent text-[#d2c8b6] hover:border-[#c99b62]/45 hover:text-[#f5ede0]'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })
            : character === 'erynd'
              ? ERYND_POSE_OPTIONS.map((item) => {
                  const active = eryndPose === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      data-pose={item.id}
                      onClick={() => setEryndPose(item.id)}
                      className={`cursor-pointer border px-2 py-0.5 text-[10px] font-semibold tracking-[0.11em] uppercase transition-colors sm:px-2.5 ${
                        active
                          ? 'border-[#d8c492] bg-[#3b3326] text-[#fff3d6]'
                          : 'border-transparent bg-transparent text-[#d2c8b6] hover:border-[#d8c492]/45 hover:text-[#f5ede0]'
                      }`}
                    >
                      {item.label}
                    </button>
                  );
                })
              : character === 'vaelis'
                ? VAELIS_POSE_OPTIONS.map((item) => {
                    const active = vaelisPose === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        data-pose={item.id}
                        onClick={() => setVaelisPose(item.id)}
                        className={`cursor-pointer border px-1.5 py-0.5 text-[10px] font-semibold tracking-[0.1em] uppercase transition-colors sm:px-2 ${
                          active
                            ? 'border-[#8fa8ff] bg-[#21305c] text-[#e6efff]'
                            : 'border-transparent bg-transparent text-[#d2c8b6] hover:border-[#8fa8ff]/45 hover:text-[#f5ede0]'
                        }`}
                      >
                        {item.label}
                      </button>
                    );
                  })
                : character === 'laringa'
                  ? LARINGA_POSE_OPTIONS.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        data-pose={item.id}
                        onClick={() => setLaringaPose(item.id)}
                        className={`cursor-pointer border px-2 py-0.5 text-[10px] font-semibold tracking-[0.11em] uppercase transition-colors sm:px-2.5 ${
                          laringaPose === item.id
                            ? 'border-[#64c8ff] bg-[#1f426e] text-[#e6f7ff]'
                            : 'border-transparent bg-transparent text-[#d2c8b6] hover:border-[#64c8ff]/45 hover:text-[#f5ede0]'
                        }`}
                      >
                        {item.label}
                      </button>
                    ))
                  : character === 'mota'
                    ? MOTA_POSE_OPTIONS.map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          data-pose={item.id}
                          onClick={() => setMotaPose(item.id)}
                          className={`cursor-pointer border px-2 py-0.5 text-[10px] font-semibold tracking-[0.11em] uppercase transition-colors sm:px-2.5 ${
                            motaPose === item.id
                              ? 'border-[#c28aff] bg-[#432669] text-[#f2e8ff]'
                              : 'border-transparent bg-transparent text-[#d2c8b6] hover:border-[#c28aff]/45 hover:text-[#f5ede0]'
                          }`}
                        >
                          {item.label}
                        </button>
                      ))
                    : character === 'chawn'
                      ? CHAWN_POSE_OPTIONS.map((item) => (
                          <button
                            key={item.id}
                            type="button"
                            data-pose={item.id}
                            onClick={() => setChawnPose(item.id)}
                            className={`cursor-pointer border px-2 py-0.5 text-[10px] font-semibold tracking-[0.11em] uppercase transition-colors sm:px-2.5 ${
                              chawnPose === item.id
                                ? 'border-[#74e0ff] bg-[#25557a] text-[#e8fbff]'
                                : 'border-transparent bg-transparent text-[#d2c8b6] hover:border-[#74e0ff]/45 hover:text-[#f5ede0]'
                            }`}
                          >
                            {item.label}
                          </button>
                        ))
                      : character === 'byakko'
                        ? BYAKKO_POSE_OPTIONS.map((item) => (
                            <button
                              key={item.id}
                              type="button"
                              data-pose={item.id}
                              onClick={() => setByakkoPose(item.id)}
                              className={`cursor-pointer border px-2 py-0.5 text-[10px] font-semibold tracking-[0.11em] uppercase transition-colors sm:px-2.5 ${
                                byakkoPose === item.id
                                  ? 'border-[#b8e8ff] bg-[#d8ecff] text-[#0c213d]'
                                  : 'border-transparent bg-transparent text-[#d2c8b6] hover:border-[#b8e8ff]/45 hover:text-[#f5ede0]'
                              }`}
                            >
                              {item.label}
                            </button>
                          ))
                : EMPRISE_POSE_OPTIONS.map((item) => {
                    const active = emprisePose === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        data-pose={item.id}
                        onClick={() => setEmprisePose(item.id)}
                        className={`cursor-pointer border px-2 py-0.5 text-[10px] font-semibold tracking-[0.11em] uppercase transition-colors sm:px-2.5 ${
                          active
                            ? 'border-[#e0b25c] bg-[#4a3513] text-[#ffedc2]'
                            : 'border-transparent bg-transparent text-[#d2c8b6] hover:border-[#e0b25c]/45 hover:text-[#f5ede0]'
                        }`}
                      >
                        {item.label}
                      </button>
                    );
                  })}
        </div>

        <p className="text-[9px] tracking-[0.12em] text-[#c5b9a3]/85 uppercase">
          Drag to orbit · Scroll to zoom · Real-time 3D preview
        </p>
      </div>
    </main>
  );
};
