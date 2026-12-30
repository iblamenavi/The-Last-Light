export const GAME_SETTINGS_STORAGE_KEY = 'abyssal_soul_settings_v1';

export const CAMERA_ZOOM_MIN = 3.8;
export const CAMERA_ZOOM_MAX = 20.0;
export const CAMERA_ZOOM_DEFAULT = 11.4;
export const CAMERA_ZOOM_STEP = 1.4;

export type SettingsTabId =
  | 'camera'
  | 'graphics'
  | 'color'
  | 'audio'
  | 'controls'
  | 'access';

export type TouchControlsMode = 'auto' | 'always' | 'off';

export interface CameraSettings {
  zoomDistance: number;
  sensitivity: number; // 0.4 .. 2.0
  invertY: boolean;
  autoFollow: boolean;
}

export interface GraphicsSettings {
  pixelRatioCap: number; // 0.75 .. 2.0
  fogDensityScale: number; // 0.4 .. 1.6
  shadowsEnabled: boolean;
}

export interface ColorGradingSettings {
  brightness: number; // 0.5 .. 1.6 (1.0 default)
  contrast: number; // 0.5 .. 1.8 (1.0 default)
  saturation: number; // 0.0 .. 2.0 (1.0 default)
  hue: number; // -180 .. 180 deg (0 default)
  sharpness: number; // 0.0 .. 1.0 (0 default)
  gamma: number; // 0.6 .. 1.6 (1.0 default)
  temperature: number; // -1.0 cool .. +1.0 warm (0 default)
}

export interface AudioSettings {
  muted: boolean;
  masterVolume: number; // 0.0 .. 1.0 (0.85 default)
}

export interface ControlsSettings {
  touchControlsMode: TouchControlsMode;
}

export interface AccessibilitySettings {
  reduceCameraShake: boolean;
  highContrastMarkers: boolean;
}

export interface GameSettings {
  version: 1;
  camera: CameraSettings;
  graphics: GraphicsSettings;
  colorGrading: ColorGradingSettings;
  audio: AudioSettings;
  controls: ControlsSettings;
  accessibility: AccessibilitySettings;
}

export function createDefaultGameSettings(): GameSettings {
  return {
    version: 1,
    camera: {
      zoomDistance: CAMERA_ZOOM_DEFAULT,
      sensitivity: 1.0,
      invertY: false,
      autoFollow: true,
    },
    graphics: {
      pixelRatioCap: 1.5,
      fogDensityScale: 1.0,
      shadowsEnabled: true,
    },
    colorGrading: {
      brightness: 1.0,
      contrast: 1.0,
      saturation: 1.0,
      hue: 0,
      sharpness: 0.0,
      gamma: 1.0,
      temperature: 0.0,
    },
    audio: {
      muted: false,
      masterVolume: 0.85,
    },
    controls: {
      touchControlsMode: 'auto',
    },
    accessibility: {
      reduceCameraShake: false,
      highContrastMarkers: false,
    },
  };
}

function clampNum(value: unknown, fallback: number, min: number, max: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  return Math.max(min, Math.min(max, value));
}

function clampBool(value: unknown, fallback: boolean): boolean {
  return typeof value === 'boolean' ? value : fallback;
}

function clampTouchMode(value: unknown, fallback: TouchControlsMode): TouchControlsMode {
  return value === 'auto' || value === 'always' || value === 'off' ? value : fallback;
}

export function sanitizeGameSettings(raw: unknown): GameSettings {
  const def = createDefaultGameSettings();
  if (!raw || typeof raw !== 'object') return def;
  const obj = raw as Record<string, unknown>;
  const cam = (obj.camera && typeof obj.camera === 'object' ? obj.camera : {}) as Record<string, unknown>;
  const gfx = (obj.graphics && typeof obj.graphics === 'object' ? obj.graphics : {}) as Record<string, unknown>;
  const col = (obj.colorGrading && typeof obj.colorGrading === 'object' ? obj.colorGrading : {}) as Record<string, unknown>;
  const aud = (obj.audio && typeof obj.audio === 'object' ? obj.audio : {}) as Record<string, unknown>;
  const ctl = (obj.controls && typeof obj.controls === 'object' ? obj.controls : {}) as Record<string, unknown>;
  const acc = (obj.accessibility && typeof obj.accessibility === 'object' ? obj.accessibility : {}) as Record<string, unknown>;

  return {
    version: 1,
    camera: {
      zoomDistance: clampNum(cam.zoomDistance, def.camera.zoomDistance, CAMERA_ZOOM_MIN, CAMERA_ZOOM_MAX),
      sensitivity: clampNum(cam.sensitivity, def.camera.sensitivity, 0.4, 2.0),
      invertY: clampBool(cam.invertY, def.camera.invertY),
      autoFollow: clampBool(cam.autoFollow, def.camera.autoFollow),
    },
    graphics: {
      pixelRatioCap: clampNum(gfx.pixelRatioCap, def.graphics.pixelRatioCap, 0.75, 2.0),
      fogDensityScale: clampNum(gfx.fogDensityScale, def.graphics.fogDensityScale, 0.4, 1.6),
      shadowsEnabled: clampBool(gfx.shadowsEnabled, def.graphics.shadowsEnabled),
    },
    colorGrading: {
      brightness: clampNum(col.brightness, def.colorGrading.brightness, 0.5, 1.6),
      contrast: clampNum(col.contrast, def.colorGrading.contrast, 0.5, 1.8),
      saturation: clampNum(col.saturation, def.colorGrading.saturation, 0.0, 2.0),
      hue: clampNum(col.hue, def.colorGrading.hue, -180, 180),
      sharpness: clampNum(col.sharpness, def.colorGrading.sharpness, 0.0, 1.0),
      gamma: clampNum(col.gamma, def.colorGrading.gamma, 0.6, 1.6),
      temperature: clampNum(col.temperature, def.colorGrading.temperature, -1.0, 1.0),
    },
    audio: {
      muted: clampBool(aud.muted, def.audio.muted),
      masterVolume: clampNum(aud.masterVolume, def.audio.masterVolume, 0.0, 1.0),
    },
    controls: {
      touchControlsMode: clampTouchMode(ctl.touchControlsMode, def.controls.touchControlsMode),
    },
    accessibility: {
      reduceCameraShake: clampBool(acc.reduceCameraShake, def.accessibility.reduceCameraShake),
      highContrastMarkers: clampBool(acc.highContrastMarkers, def.accessibility.highContrastMarkers),
    },
  };
}

export function resetSettingsCategory(
  current: GameSettings,
  category: SettingsTabId
): GameSettings {
  const def = createDefaultGameSettings();
  switch (category) {
    case 'camera':
      return { ...current, camera: { ...def.camera } };
    case 'graphics':
      return { ...current, graphics: { ...def.graphics } };
    case 'color':
      return { ...current, colorGrading: { ...def.colorGrading } };
    case 'audio':
      return { ...current, audio: { ...def.audio } };
    case 'controls':
      return { ...current, controls: { ...def.controls } };
    case 'access':
      return { ...current, accessibility: { ...def.accessibility } };
  }
}

export function loadGameSettings(storage?: Pick<Storage, 'getItem'> | null): GameSettings {
  try {
    const store = storage === undefined ? (typeof window !== 'undefined' ? window.localStorage : null) : storage;
    if (!store) return createDefaultGameSettings();
    const raw = store.getItem(GAME_SETTINGS_STORAGE_KEY);
    if (!raw) return createDefaultGameSettings();
    return sanitizeGameSettings(JSON.parse(raw));
  } catch {
    return createDefaultGameSettings();
  }
}

export function saveGameSettings(
  settings: GameSettings,
  storage?: Pick<Storage, 'setItem'> | null
): boolean {
  try {
    const store = storage === undefined ? (typeof window !== 'undefined' ? window.localStorage : null) : storage;
    if (!store) return false;
    store.setItem(GAME_SETTINGS_STORAGE_KEY, JSON.stringify(sanitizeGameSettings(settings)));
    return true;
  } catch {
    return false;
  }
}

export function isColorGradingNeutral(cg: ColorGradingSettings): boolean {
  return (
    Math.abs(cg.brightness - 1.0) < 0.005 &&
    Math.abs(cg.contrast - 1.0) < 0.005 &&
    Math.abs(cg.saturation - 1.0) < 0.005 &&
    Math.abs(cg.hue) < 0.5 &&
    Math.abs(cg.sharpness) < 0.01 &&
    Math.abs(cg.gamma - 1.0) < 0.005 &&
    Math.abs(cg.temperature) < 0.01
  );
}

export function needsColorSvgFilter(cg: ColorGradingSettings): boolean {
  return Math.abs(cg.sharpness) >= 0.02 || Math.abs(cg.temperature) >= 0.02;
}

/**
 * Computes WebGL ACES tone-mapping exposure from gamma slider.
 * Higher gamma lifts midtones smoothly without extra GPU render passes.
 */
export function computeToneExposureFromGamma(baseExposure: number, gamma: number): number {
  const g = clampNum(gamma, 1.0, 0.6, 1.6);
  // Perceptual lift centered at 1.0 -> 0.96 exposure
  return baseExposure * Math.pow(g, 0.72);
}

/**
 * Generates an SVG 5x4 color-matrix string for subtle cool/warm white balance.
 */
export function computeTemperatureColorMatrix(temperature: number): string {
  const t = clampNum(temperature, 0, -1, 1);
  const r = 1 + t * 0.14;
  const g = 1 + t * 0.025;
  const b = 1 - t * 0.16;
  return `${r.toFixed(3)} 0 0 0 0  0 ${g.toFixed(3)} 0 0 0  0 0 ${b.toFixed(3)} 0 0  0 0 0 1 0`;
}

/**
 * Generates a 3x3 unsharp-mask convolution kernel string for SVG feConvolveMatrix.
 */
export function computeSharpnessKernel(sharpness: number): string {
  const s = clampNum(sharpness, 0, 0, 1) * 0.85;
  const edge = -s;
  const center = 1 + 4 * s;
  return `0 ${edge.toFixed(3)} 0 ${edge.toFixed(3)} ${center.toFixed(3)} ${edge.toFixed(3)} 0 ${edge.toFixed(3)} 0`;
}

/**
 * Builds the zero-pass CSS filter applied strictly to the WebGL <canvas> element
 * (never to the HUD overlays). Uses SVG filter for sharpness/temperature only when non-neutral.
 */
export function buildColorGradingCssFilter(
  cg: ColorGradingSettings,
  svgFilterId = 'abyssal-color-grade'
): string {
  const parts: string[] = [];
  if (Math.abs(cg.brightness - 1.0) >= 0.005) {
    parts.push(`brightness(${cg.brightness.toFixed(3)})`);
  }
  if (Math.abs(cg.contrast - 1.0) >= 0.005) {
    parts.push(`contrast(${cg.contrast.toFixed(3)})`);
  }
  if (Math.abs(cg.saturation - 1.0) >= 0.005) {
    parts.push(`saturate(${cg.saturation.toFixed(3)})`);
  }
  if (Math.abs(cg.hue) >= 0.5) {
    parts.push(`hue-rotate(${Math.round(cg.hue)}deg)`);
  }
  if (needsColorSvgFilter(cg)) {
    parts.push(`url(#${svgFilterId})`);
  }
  return parts.length > 0 ? parts.join(' ') : 'none';
}
