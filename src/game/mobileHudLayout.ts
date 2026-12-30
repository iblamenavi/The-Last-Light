/**
 * Data-Driven Mobile HUD Layout Schema & Presets
 *
 * Pure TypeScript (zero React/DOM imports) so layout presets, validation,
 * and serialization can be unit-tested with node:test and seamlessly edited
 * by the planned Phase 2.5 customizable four-finger HUD editor.
 */

export type MobileControlId =
  | 'SPACE'
  | 'SHIFT'
  | 'C'
  | 'X'
  | 'E'
  | 'J'
  | 'K'
  | 'Q'
  | 'SKILL_1'
  | 'SKILL_2'
  | 'SKILL_3'
  | 'SKILL_4';

export type MobileControlAnchor = 'bottom-left' | 'bottom-right' | 'top-left' | 'top-right';

export type MobileControlShape = 'keycap' | 'round';

export interface MobileControlItem {
  id: MobileControlId;
  keyLabel: string;
  actionName: string;
  anchor: MobileControlAnchor;
  offsetX: number;
  offsetY: number;
  /** Base control height in CSS pixels */
  sizePx: number;
  /** Horizontal multiplier for wide mechanical keycaps (e.g., SPACE, SHIFT) */
  widthScale?: number;
  opacity: number;
  visible: boolean;
  holdable: boolean;
  shape: MobileControlShape;
}

export interface MobileHudLayout {
  id: string;
  name: string;
  version: number;
  joystickSizePx: number;
  joystickOpacity: number;
  controls: MobileControlItem[];
}

export const MOBILE_HUD_STORAGE_KEY = 'abyssal_soul_mobile_hud_v1';

export const REQUIRED_PC_KEYCAPS: readonly MobileControlId[] = [
  'SPACE',
  'SHIFT',
  'C',
  'X',
  'E',
  'J',
  'K',
];

function cloneLayout(layout: MobileHudLayout): MobileHudLayout {
  return {
    ...layout,
    controls: layout.controls.map((c) => ({ ...c })),
  };
}

/**
 * Default landscape tablet/phone layout featuring tactile PC-keycap buttons
 * (SPACE, SHIFT, C, X, E, J, K) plus compact radial skill buttons (1, 2, 3, 4).
 */
export const DEFAULT_TWO_THUMB_PRESET: MobileHudLayout = {
  id: 'default_two_thumb',
  name: 'Standard Keycap',
  version: 1,
  joystickSizePx: 112,
  joystickOpacity: 0.88,
  controls: [
    // Left-side Sprint keycap beside the 8-direction thumb joystick
    {
      id: 'SHIFT',
      keyLabel: 'SHIFT',
      actionName: 'Sprint',
      anchor: 'bottom-left',
      offsetX: 144,
      offsetY: 24,
      sizePx: 46,
      widthScale: 1.78,
      opacity: 0.94,
      visible: true,
      holdable: true,
      shape: 'keycap',
    },
    // Right-side PC keycap cluster (zero overlap, clear center viewport)
    {
      id: 'J',
      keyLabel: 'J',
      actionName: 'Attack',
      anchor: 'bottom-right',
      offsetX: 16,
      offsetY: 16,
      sizePx: 62,
      widthScale: 1.06,
      opacity: 0.96,
      visible: true,
      holdable: true,
      shape: 'keycap',
    },
    {
      id: 'SPACE',
      keyLabel: 'SPACE',
      actionName: 'Jump / Climb',
      anchor: 'bottom-right',
      offsetX: 94,
      offsetY: 16,
      sizePx: 46,
      widthScale: 1.96,
      opacity: 0.95,
      visible: true,
      holdable: true,
      shape: 'keycap',
    },
    {
      id: 'C',
      keyLabel: 'C',
      actionName: 'Crouch / Slide',
      anchor: 'bottom-right',
      offsetX: 196,
      offsetY: 16,
      sizePx: 46,
      widthScale: 1.08,
      opacity: 0.94,
      visible: true,
      holdable: true,
      shape: 'keycap',
    },
    {
      id: 'K',
      keyLabel: 'K',
      actionName: 'Dodge',
      anchor: 'bottom-right',
      offsetX: 16,
      offsetY: 90,
      sizePx: 46,
      widthScale: 1.08,
      opacity: 0.94,
      visible: true,
      holdable: false,
      shape: 'keycap',
    },
    {
      id: 'X',
      keyLabel: 'X',
      actionName: 'Parkour / Grab',
      anchor: 'bottom-right',
      offsetX: 94,
      offsetY: 74,
      sizePx: 46,
      widthScale: 1.08,
      opacity: 0.94,
      visible: true,
      holdable: true,
      shape: 'keycap',
    },
    {
      id: 'E',
      keyLabel: 'E',
      actionName: 'Interact / Pass',
      anchor: 'bottom-right',
      offsetX: 156,
      offsetY: 74,
      sizePx: 46,
      widthScale: 1.08,
      opacity: 0.94,
      visible: true,
      holdable: false,
      shape: 'keycap',
    },
    {
      id: 'Q',
      keyLabel: 'Q',
      actionName: 'Block / Parry',
      anchor: 'bottom-right',
      offsetX: 192,
      offsetY: 132,
      sizePx: 46,
      widthScale: 1.08,
      opacity: 0.92,
      visible: true,
      holdable: true,
      shape: 'keycap',
    },
    // Compact radial skills tucked cleanly along upper rim
    {
      id: 'SKILL_1',
      keyLabel: '1',
      actionName: 'Skill 1',
      anchor: 'bottom-right',
      offsetX: 218,
      offsetY: 74,
      sizePx: 44,
      widthScale: 1,
      opacity: 0.92,
      visible: true,
      holdable: false,
      shape: 'round',
    },
    {
      id: 'SKILL_2',
      keyLabel: '2',
      actionName: 'Skill 2',
      anchor: 'bottom-right',
      offsetX: 16,
      offsetY: 148,
      sizePx: 44,
      widthScale: 1,
      opacity: 0.92,
      visible: true,
      holdable: false,
      shape: 'round',
    },
    {
      id: 'SKILL_3',
      keyLabel: '3',
      actionName: 'Special',
      anchor: 'bottom-right',
      offsetX: 74,
      offsetY: 132,
      sizePx: 44,
      widthScale: 1,
      opacity: 0.92,
      visible: true,
      holdable: false,
      shape: 'round',
    },
    {
      id: 'SKILL_4',
      keyLabel: '4',
      actionName: 'Ultimate',
      anchor: 'bottom-right',
      offsetX: 132,
      offsetY: 132,
      sizePx: 48,
      widthScale: 1,
      opacity: 0.95,
      visible: true,
      holdable: false,
      shape: 'round',
    },
  ],
};

/**
 * Four-finger claw preset for Android tablets (top index triggers for Sprint/Parkour/Crouch,
 * bottom thumbs for Movement/Jump/Attack). Prepared as data for Phase 2.5 editor.
 */
export const FOUR_FINGER_CLAW_PRESET: MobileHudLayout = {
  id: 'four_finger_claw',
  name: 'Four-Finger Claw',
  version: 1,
  joystickSizePx: 118,
  joystickOpacity: 0.85,
  controls: [
    {
      id: 'SHIFT',
      keyLabel: 'SHIFT',
      actionName: 'Sprint',
      anchor: 'top-left',
      offsetX: 20,
      offsetY: 168,
      sizePx: 48,
      widthScale: 1.8,
      opacity: 0.92,
      visible: true,
      holdable: true,
      shape: 'keycap',
    },
    {
      id: 'X',
      keyLabel: 'X',
      actionName: 'Parkour / Grab',
      anchor: 'top-right',
      offsetX: 20,
      offsetY: 110,
      sizePx: 48,
      widthScale: 1.15,
      opacity: 0.92,
      visible: true,
      holdable: true,
      shape: 'keycap',
    },
    {
      id: 'C',
      keyLabel: 'C',
      actionName: 'Crouch / Slide',
      anchor: 'top-right',
      offsetX: 88,
      offsetY: 110,
      sizePx: 48,
      widthScale: 1.15,
      opacity: 0.92,
      visible: true,
      holdable: true,
      shape: 'keycap',
    },
    {
      id: 'E',
      keyLabel: 'E',
      actionName: 'Interact / Pass',
      anchor: 'top-right',
      offsetX: 156,
      offsetY: 110,
      sizePx: 48,
      widthScale: 1.15,
      opacity: 0.92,
      visible: true,
      holdable: false,
      shape: 'keycap',
    },
    {
      id: 'Q',
      keyLabel: 'Q',
      actionName: 'Block / Parry',
      anchor: 'top-right',
      offsetX: 224,
      offsetY: 110,
      sizePx: 48,
      widthScale: 1.15,
      opacity: 0.92,
      visible: true,
      holdable: true,
      shape: 'keycap',
    },
    {
      id: 'J',
      keyLabel: 'J',
      actionName: 'Attack',
      anchor: 'bottom-right',
      offsetX: 20,
      offsetY: 20,
      sizePx: 66,
      widthScale: 1.08,
      opacity: 0.96,
      visible: true,
      holdable: true,
      shape: 'keycap',
    },
    {
      id: 'SPACE',
      keyLabel: 'SPACE',
      actionName: 'Jump / Climb',
      anchor: 'bottom-right',
      offsetX: 102,
      offsetY: 20,
      sizePx: 48,
      widthScale: 2.0,
      opacity: 0.96,
      visible: true,
      holdable: true,
      shape: 'keycap',
    },
    {
      id: 'K',
      keyLabel: 'K',
      actionName: 'Dodge',
      anchor: 'bottom-right',
      offsetX: 20,
      offsetY: 98,
      sizePx: 48,
      widthScale: 1.1,
      opacity: 0.94,
      visible: true,
      holdable: false,
      shape: 'keycap',
    },
    {
      id: 'SKILL_1',
      keyLabel: '1',
      actionName: 'Skill 1',
      anchor: 'bottom-right',
      offsetX: 88,
      offsetY: 82,
      sizePx: 44,
      widthScale: 1,
      opacity: 0.92,
      visible: true,
      holdable: false,
      shape: 'round',
    },
    {
      id: 'SKILL_2',
      keyLabel: '2',
      actionName: 'Skill 2',
      anchor: 'bottom-right',
      offsetX: 142,
      offsetY: 82,
      sizePx: 44,
      widthScale: 1,
      opacity: 0.92,
      visible: true,
      holdable: false,
      shape: 'round',
    },
    {
      id: 'SKILL_3',
      keyLabel: '3',
      actionName: 'Special',
      anchor: 'bottom-right',
      offsetX: 196,
      offsetY: 82,
      sizePx: 44,
      widthScale: 1,
      opacity: 0.92,
      visible: true,
      holdable: false,
      shape: 'round',
    },
    {
      id: 'SKILL_4',
      keyLabel: '4',
      actionName: 'Ultimate',
      anchor: 'bottom-right',
      offsetX: 250,
      offsetY: 80,
      sizePx: 48,
      widthScale: 1,
      opacity: 0.95,
      visible: true,
      holdable: false,
      shape: 'round',
    },
  ],
};

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

const VALID_ANCHORS = new Set<MobileControlAnchor>([
  'bottom-left',
  'bottom-right',
  'top-left',
  'top-right',
]);

/**
 * Validates and clamps any untrusted/persisted HUD layout JSON, ensuring all
 * required control entries exist with safe screen offsets, opacity, and dimensions.
 */
export function validateMobileHudLayout(input: unknown): MobileHudLayout {
  const fallback = cloneLayout(DEFAULT_TWO_THUMB_PRESET);
  if (!input || typeof input !== 'object') return fallback;
  const raw = input as Partial<MobileHudLayout>;
  if (!Array.isArray(raw.controls)) return fallback;

  const byId = new Map<string, Partial<MobileControlItem>>();
  for (const item of raw.controls) {
    if (item && typeof item === 'object' && typeof item.id === 'string') {
      byId.set(item.id, item);
    }
  }

  const controls: MobileControlItem[] = fallback.controls.map((def) => {
    const saved = byId.get(def.id);
    if (!saved) return def;
    const anchor =
      saved.anchor && VALID_ANCHORS.has(saved.anchor) ? saved.anchor : def.anchor;
    return {
      ...def,
      anchor,
      offsetX:
        typeof saved.offsetX === 'number' && Number.isFinite(saved.offsetX)
          ? clamp(saved.offsetX, 0, 520)
          : def.offsetX,
      offsetY:
        typeof saved.offsetY === 'number' && Number.isFinite(saved.offsetY)
          ? clamp(saved.offsetY, 0, 420)
          : def.offsetY,
      sizePx:
        typeof saved.sizePx === 'number' && Number.isFinite(saved.sizePx)
          ? clamp(saved.sizePx, 36, 96)
          : def.sizePx,
      widthScale:
        typeof saved.widthScale === 'number' && Number.isFinite(saved.widthScale)
          ? clamp(saved.widthScale, 0.85, 2.8)
          : def.widthScale,
      opacity:
        typeof saved.opacity === 'number' && Number.isFinite(saved.opacity)
          ? clamp(saved.opacity, 0.25, 1.0)
          : def.opacity,
      visible: typeof saved.visible === 'boolean' ? saved.visible : def.visible,
      shape: saved.shape === 'round' || saved.shape === 'keycap' ? saved.shape : def.shape,
    };
  });

  return {
    id: typeof raw.id === 'string' && raw.id.length > 0 ? raw.id : fallback.id,
    name: typeof raw.name === 'string' && raw.name.length > 0 ? raw.name : fallback.name,
    version: 1,
    joystickSizePx:
      typeof raw.joystickSizePx === 'number' && Number.isFinite(raw.joystickSizePx)
        ? clamp(raw.joystickSizePx, 80, 156)
        : fallback.joystickSizePx,
    joystickOpacity:
      typeof raw.joystickOpacity === 'number' && Number.isFinite(raw.joystickOpacity)
        ? clamp(raw.joystickOpacity, 0.3, 1.0)
        : fallback.joystickOpacity,
    controls,
  };
}

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

function getDefaultStorage(): StorageLike | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    // Ignore storage access errors in private/restricted browsers
  }
  return null;
}

export function loadMobileHudLayout(storage: StorageLike | null = getDefaultStorage()): MobileHudLayout {
  if (!storage) return cloneLayout(DEFAULT_TWO_THUMB_PRESET);
  try {
    const raw = storage.getItem(MOBILE_HUD_STORAGE_KEY);
    if (!raw) return cloneLayout(DEFAULT_TWO_THUMB_PRESET);
    return validateMobileHudLayout(JSON.parse(raw));
  } catch {
    return cloneLayout(DEFAULT_TWO_THUMB_PRESET);
  }
}

export function saveMobileHudLayout(
  layout: MobileHudLayout,
  storage: StorageLike | null = getDefaultStorage()
): MobileHudLayout {
  const validated = validateMobileHudLayout(layout);
  if (storage) {
    try {
      storage.setItem(MOBILE_HUD_STORAGE_KEY, JSON.stringify(validated));
    } catch {
      // Ignore quota errors
    }
  }
  return validated;
}

export function resetMobileHudLayout(
  storage: StorageLike | null = getDefaultStorage()
): MobileHudLayout {
  if (storage) {
    try {
      storage.removeItem(MOBILE_HUD_STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
  }
  return cloneLayout(DEFAULT_TWO_THUMB_PRESET);
}
