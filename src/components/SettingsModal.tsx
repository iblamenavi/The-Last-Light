import React, { useState } from 'react';
import {
  Camera,
  Eye,
  Gamepad2,
  Palette,
  RotateCcw,
  SlidersHorizontal,
  Volume2,
  X,
} from 'lucide-react';
import {
  CAMERA_ZOOM_MAX,
  CAMERA_ZOOM_MIN,
  type GameSettings,
  type SettingsTabId,
  type TouchControlsMode,
} from '../game/gameSettings';

interface SettingsModalProps {
  open: boolean;
  settings: GameSettings;
  onClose: () => void;
  onChange: (next: GameSettings) => void;
  onResetCategory: (category: SettingsTabId) => void;
  onResetAll: () => void;
}

const TABS: Array<{ id: SettingsTabId; label: string; icon: React.ReactNode }> = [
  { id: 'camera', label: 'Camera', icon: <Camera className="h-3.5 w-3.5" /> },
  { id: 'graphics', label: 'Graphics', icon: <SlidersHorizontal className="h-3.5 w-3.5" /> },
  { id: 'color', label: 'Color', icon: <Palette className="h-3.5 w-3.5" /> },
  { id: 'audio', label: 'Audio', icon: <Volume2 className="h-3.5 w-3.5" /> },
  { id: 'controls', label: 'Controls', icon: <Gamepad2 className="h-3.5 w-3.5" /> },
  { id: 'access', label: 'Access', icon: <Eye className="h-3.5 w-3.5" /> },
];

interface SliderRowProps {
  id: string;
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  displayValue: string;
  onChange: (value: number) => void;
}

const SliderRow: React.FC<SliderRowProps> = ({
  id,
  label,
  value,
  min,
  max,
  step,
  displayValue,
  onChange,
}) => (
  <div className="flex flex-col gap-1">
    <div className="flex items-center justify-between text-[11px]">
      <label htmlFor={id} className="font-medium tracking-[0.08em] text-[#e6dfd1] uppercase">
        {label}
      </label>
      <span className="font-semibold text-[#ffd268] tabular-nums">{displayValue}</span>
    </div>
    <input
      id={id}
      type="range"
      min={min}
      max={max}
      step={step}
      value={value}
      onChange={(e) => onChange(parseFloat(e.target.value))}
      className="h-1.5 w-full cursor-pointer appearance-none rounded-full bg-[#2a3142] accent-[#c99b62]"
    />
  </div>
);

interface ToggleRowProps {
  label: string;
  description?: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}

const ToggleRow: React.FC<ToggleRowProps> = ({ label, description, checked, onChange }) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    onClick={() => onChange(!checked)}
    className="flex w-full cursor-pointer items-center justify-between border border-[#c8bba4]/20 bg-[#171c28] px-3 py-2 text-left transition-colors hover:border-[#c99b62]/50"
  >
    <div className="min-w-0 pr-2">
      <div className="text-[11px] font-medium tracking-[0.08em] text-[#f0e9da] uppercase">{label}</div>
      {description ? <div className="text-[10px] text-[#b3a893]">{description}</div> : null}
    </div>
    <span
      className={`inline-flex h-5 w-9 shrink-0 items-center rounded-full border p-0.5 transition-colors ${
        checked ? 'border-[#c99b62] bg-[#78232a]' : 'border-[#c8bba4]/30 bg-[#0d111a]'
      }`}
    >
      <span
        className={`h-3.5 w-3.5 rounded-full bg-[#f4ede0] transition-transform ${
          checked ? 'translate-x-4' : 'translate-x-0'
        }`}
      />
    </span>
  </button>
);

export const SettingsModal: React.FC<SettingsModalProps> = ({
  open,
  settings,
  onClose,
  onChange,
  onResetCategory,
  onResetAll,
}) => {
  const [tab, setTab] = useState<SettingsTabId>('color');

  if (!open) return null;

  const updateCamera = (patch: Partial<GameSettings['camera']>) =>
    onChange({ ...settings, camera: { ...settings.camera, ...patch } });
  const updateGraphics = (patch: Partial<GameSettings['graphics']>) =>
    onChange({ ...settings, graphics: { ...settings.graphics, ...patch } });
  const updateColor = (patch: Partial<GameSettings['colorGrading']>) =>
    onChange({ ...settings, colorGrading: { ...settings.colorGrading, ...patch } });
  const updateAudio = (patch: Partial<GameSettings['audio']>) =>
    onChange({ ...settings, audio: { ...settings.audio, ...patch } });
  const updateControls = (patch: Partial<GameSettings['controls']>) =>
    onChange({ ...settings, controls: { ...settings.controls, ...patch } });
  const updateAccess = (patch: Partial<GameSettings['accessibility']>) =>
    onChange({ ...settings, accessibility: { ...settings.accessibility, ...patch } });

  return (
    <div
      role="dialog"
      aria-label="Game Settings"
      data-settings-modal="true"
      className="pointer-events-auto fixed top-14 right-3 bottom-3 z-40 flex w-[min(340px,92vw)] flex-col border border-[#c99b62]/55 bg-[#0f131c]/95 shadow-[0_18px_48px_rgba(0,0,0,0.82)] [@media(max-height:500px)]:top-2 [@media(max-height:500px)]:bottom-2"
    >
      {/* Header */}
      <div className="flex items-center justify-between border-b border-[#c99b62]/30 px-3.5 py-2.5">
        <h2 className="font-display text-sm font-bold tracking-[0.18em] text-[#f4ede0] uppercase">
          Settings
        </h2>
        <button
          type="button"
          aria-label="Close settings"
          onClick={onClose}
          className="flex h-7 w-7 cursor-pointer items-center justify-center border border-[#c8bba4]/25 bg-[#181d29] text-[#e6dfd1] hover:border-[#c99b62]"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Category Tabs */}
      <div role="tablist" aria-label="Settings categories" className="grid grid-cols-3 gap-1 border-b border-[#c8bba4]/15 bg-[#0b0e15] p-1.5">
        {TABS.map((t) => {
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={active}
              data-settings-tab={t.id}
              onClick={() => setTab(t.id)}
              className={`flex cursor-pointer items-center justify-center gap-1 border px-1.5 py-1.5 text-[10px] font-semibold tracking-[0.06em] uppercase transition-colors ${
                active
                  ? 'border-[#c99b62] bg-[#2a191c] text-[#ffd268]'
                  : 'border-transparent bg-[#131823] text-[#c7bfae] hover:border-[#c8bba4]/30 hover:text-[#f4ede0]'
              }`}
            >
              {t.icon}
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {/* Scrollable tab body */}
      <div className="flex-1 space-y-3 overflow-y-auto px-3.5 py-3">
        {tab === 'camera' && (
          <>
            <SliderRow
              id="set-cam-zoom"
              label="Zoom Distance"
              value={settings.camera.zoomDistance}
              min={CAMERA_ZOOM_MIN}
              max={CAMERA_ZOOM_MAX}
              step={0.1}
              displayValue={`${settings.camera.zoomDistance.toFixed(1)}m`}
              onChange={(zoomDistance) => updateCamera({ zoomDistance })}
            />
            <SliderRow
              id="set-cam-sens"
              label="Orbit Sensitivity"
              value={settings.camera.sensitivity}
              min={0.4}
              max={2.0}
              step={0.05}
              displayValue={`${Math.round(settings.camera.sensitivity * 100)}%`}
              onChange={(sensitivity) => updateCamera({ sensitivity })}
            />
            <ToggleRow
              label="Invert Vertical Look"
              checked={settings.camera.invertY}
              onChange={(invertY) => updateCamera({ invertY })}
            />
            <ToggleRow
              label="Auto-Follow Behind Hero"
              description="Smoothly aligns camera with movement"
              checked={settings.camera.autoFollow}
              onChange={(autoFollow) => updateCamera({ autoFollow })}
            />
          </>
        )}

        {tab === 'graphics' && (
          <>
            <SliderRow
              id="set-gfx-dpr"
              label="Resolution Scale"
              value={settings.graphics.pixelRatioCap}
              min={0.75}
              max={2.0}
              step={0.25}
              displayValue={`${settings.graphics.pixelRatioCap.toFixed(2)}×`}
              onChange={(pixelRatioCap) => updateGraphics({ pixelRatioCap })}
            />
            <SliderRow
              id="set-gfx-fog"
              label="Mist Density"
              value={settings.graphics.fogDensityScale}
              min={0.4}
              max={1.6}
              step={0.05}
              displayValue={`${Math.round(settings.graphics.fogDensityScale * 100)}%`}
              onChange={(fogDensityScale) => updateGraphics({ fogDensityScale })}
            />
            <ToggleRow
              label="Dynamic Shadows"
              description="Disable for smoother mobile framerate"
              checked={settings.graphics.shadowsEnabled}
              onChange={(shadowsEnabled) => updateGraphics({ shadowsEnabled })}
            />
          </>
        )}

        {tab === 'color' && (
          <>
            <p className="text-[10px] leading-snug text-[#bfb49d]">
              Live preview adjusts the 3D scene directly without affecting HUD clarity.
            </p>
            <SliderRow
              id="set-col-bright"
              label="Brightness"
              value={settings.colorGrading.brightness}
              min={0.5}
              max={1.6}
              step={0.02}
              displayValue={`${Math.round(settings.colorGrading.brightness * 100)}%`}
              onChange={(brightness) => updateColor({ brightness })}
            />
            <SliderRow
              id="set-col-contrast"
              label="Contrast"
              value={settings.colorGrading.contrast}
              min={0.5}
              max={1.8}
              step={0.02}
              displayValue={`${Math.round(settings.colorGrading.contrast * 100)}%`}
              onChange={(contrast) => updateColor({ contrast })}
            />
            <SliderRow
              id="set-col-sat"
              label="Saturation"
              value={settings.colorGrading.saturation}
              min={0.0}
              max={2.0}
              step={0.02}
              displayValue={`${Math.round(settings.colorGrading.saturation * 100)}%`}
              onChange={(saturation) => updateColor({ saturation })}
            />
            <SliderRow
              id="set-col-hue"
              label="Hue Shift"
              value={settings.colorGrading.hue}
              min={-180}
              max={180}
              step={2}
              displayValue={`${Math.round(settings.colorGrading.hue)}°`}
              onChange={(hue) => updateColor({ hue })}
            />
            <SliderRow
              id="set-col-sharp"
              label="Sharpness"
              value={settings.colorGrading.sharpness}
              min={0.0}
              max={1.0}
              step={0.05}
              displayValue={`${Math.round(settings.colorGrading.sharpness * 100)}%`}
              onChange={(sharpness) => updateColor({ sharpness })}
            />
            <SliderRow
              id="set-col-gamma"
              label="Gamma"
              value={settings.colorGrading.gamma}
              min={0.6}
              max={1.6}
              step={0.02}
              displayValue={settings.colorGrading.gamma.toFixed(2)}
              onChange={(gamma) => updateColor({ gamma })}
            />
            <SliderRow
              id="set-col-temp"
              label="Color Temperature"
              value={settings.colorGrading.temperature}
              min={-1.0}
              max={1.0}
              step={0.05}
              displayValue={
                settings.colorGrading.temperature > 0.02
                  ? `Warm +${Math.round(settings.colorGrading.temperature * 100)}`
                  : settings.colorGrading.temperature < -0.02
                    ? `Cool ${Math.round(settings.colorGrading.temperature * 100)}`
                    : 'Neutral'
              }
              onChange={(temperature) => updateColor({ temperature })}
            />
          </>
        )}

        {tab === 'audio' && (
          <>
            <ToggleRow
              label="Mute All Audio"
              checked={settings.audio.muted}
              onChange={(muted) => updateAudio({ muted })}
            />
            <SliderRow
              id="set-aud-vol"
              label="Master Volume"
              value={settings.audio.masterVolume}
              min={0}
              max={1}
              step={0.05}
              displayValue={`${Math.round(settings.audio.masterVolume * 100)}%`}
              onChange={(masterVolume) => updateAudio({ masterVolume })}
            />
          </>
        )}

        {tab === 'controls' && (
          <div className="space-y-2">
            <div className="text-[11px] font-medium tracking-[0.08em] text-[#e6dfd1] uppercase">
              Touch Controls
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {(['auto', 'always', 'off'] as TouchControlsMode[]).map((mode) => {
                const active = settings.controls.touchControlsMode === mode;
                return (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => updateControls({ touchControlsMode: mode })}
                    className={`cursor-pointer border py-2 text-[10px] font-semibold tracking-[0.08em] uppercase ${
                      active
                        ? 'border-[#c99b62] bg-[#5f1c21] text-[#f4ede0]'
                        : 'border-[#c8bba4]/25 bg-[#171c28] text-[#c7bfae] hover:border-[#c99b62]/60'
                    }`}
                  >
                    {mode}
                  </button>
                );
              })}
            </div>
            <p className="text-[10px] leading-snug text-[#bfb49d]">
              Mouse wheel or two-finger pinch zooms the camera smoothly. Mobile +/- buttons are shown beside the utility bar.
            </p>
          </div>
        )}

        {tab === 'access' && (
          <>
            <ToggleRow
              label="Reduce Camera Roll / Shake"
              description="Minimizes parkour tilt and impact bob"
              checked={settings.accessibility.reduceCameraShake}
              onChange={(reduceCameraShake) => updateAccess({ reduceCameraShake })}
            />
            <ToggleRow
              label="High-Contrast Markers"
              description="Brighter focus outlines on controls"
              checked={settings.accessibility.highContrastMarkers}
              onChange={(highContrastMarkers) => updateAccess({ highContrastMarkers })}
            />
          </>
        )}
      </div>

      {/* Footer Resets */}
      <div className="flex items-center justify-between gap-2 border-t border-[#c99b62]/25 bg-[#0b0e15] px-3 py-2">
        <button
          type="button"
          data-settings-reset-tab="true"
          onClick={() => onResetCategory(tab)}
          className="inline-flex cursor-pointer items-center gap-1 border border-[#c8bba4]/25 bg-[#161b26] px-2.5 py-1.5 text-[10px] font-semibold tracking-[0.08em] text-[#e6dfd1] uppercase hover:border-[#c99b62]"
        >
          <RotateCcw className="h-3 w-3" />
          Reset {tab}
        </button>
        <button
          type="button"
          data-settings-reset-all="true"
          onClick={onResetAll}
          className="cursor-pointer border border-[#c9413b]/45 bg-[#2a1518] px-2.5 py-1.5 text-[10px] font-semibold tracking-[0.08em] text-[#f5c2be] uppercase hover:border-[#f87171]"
        >
          Reset All
        </button>
      </div>
    </div>
  );
};
