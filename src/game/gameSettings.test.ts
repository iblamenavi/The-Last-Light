import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildColorGradingCssFilter,
  CAMERA_ZOOM_DEFAULT,
  CAMERA_ZOOM_MAX,
  CAMERA_ZOOM_MIN,
  computeSharpnessKernel,
  computeTemperatureColorMatrix,
  computeToneExposureFromGamma,
  createDefaultGameSettings,
  isColorGradingNeutral,
  loadGameSettings,
  needsColorSvgFilter,
  resetSettingsCategory,
  sanitizeGameSettings,
  saveGameSettings,
} from './gameSettings';

test('gameSettings defaults are neutral and valid', () => {
  const def = createDefaultGameSettings();
  assert.equal(def.camera.zoomDistance, CAMERA_ZOOM_DEFAULT);
  assert.ok(CAMERA_ZOOM_MIN < CAMERA_ZOOM_DEFAULT && CAMERA_ZOOM_DEFAULT < CAMERA_ZOOM_MAX);
  assert.equal(CAMERA_ZOOM_MIN, 3.8);
  assert.equal(CAMERA_ZOOM_MAX, 20.0);
  assert.equal(isColorGradingNeutral(def.colorGrading), true);
  assert.equal(needsColorSvgFilter(def.colorGrading), false);
  assert.equal(buildColorGradingCssFilter(def.colorGrading), 'none');
});

test('sanitizeGameSettings clamps out-of-range values and recovers from malformed input', () => {
  const clean = sanitizeGameSettings({
    camera: { zoomDistance: 999, sensitivity: -2, invertY: 'yes', autoFollow: false },
    colorGrading: { brightness: 10, contrast: 0.1, saturation: 5, hue: -999, sharpness: 2, gamma: 0.01, temperature: 5 },
    graphics: { pixelRatioCap: 9, fogDensityScale: -1, shadowsEnabled: false },
    audio: { muted: true, masterVolume: 3 },
    controls: { touchControlsMode: 'invalid' },
  });
  assert.equal(clean.camera.zoomDistance, CAMERA_ZOOM_MAX);
  assert.equal(clean.camera.sensitivity, 0.4);
  assert.equal(clean.camera.invertY, false);
  assert.equal(clean.camera.autoFollow, false);
  assert.equal(clean.colorGrading.brightness, 1.6);
  assert.equal(clean.colorGrading.contrast, 0.5);
  assert.equal(clean.colorGrading.saturation, 2.0);
  assert.equal(clean.colorGrading.hue, -180);
  assert.equal(clean.colorGrading.sharpness, 1.0);
  assert.equal(clean.colorGrading.gamma, 0.6);
  assert.equal(clean.colorGrading.temperature, 1.0);
  assert.equal(clean.graphics.pixelRatioCap, 2.0);
  assert.equal(clean.graphics.fogDensityScale, 0.4);
  assert.equal(clean.graphics.shadowsEnabled, false);
  assert.equal(clean.audio.muted, true);
  assert.equal(clean.audio.masterVolume, 1.0);
  assert.equal(clean.controls.touchControlsMode, 'auto');

  const fallback = sanitizeGameSettings('garbage');
  assert.deepEqual(fallback, createDefaultGameSettings());
});

test('saveGameSettings and loadGameSettings round-trip cleanly via storage adapter', () => {
  const mem = new Map<string, string>();
  const storage = {
    getItem: (k: string) => mem.get(k) ?? null,
    setItem: (k: string, v: string) => {
      mem.set(k, v);
    },
  };
  const custom = createDefaultGameSettings();
  custom.camera.zoomDistance = 16.5;
  custom.colorGrading.contrast = 1.25;
  custom.colorGrading.temperature = 0.45;
  custom.colorGrading.sharpness = 0.5;
  assert.equal(saveGameSettings(custom, storage), true);

  const loaded = loadGameSettings(storage);
  assert.equal(loaded.camera.zoomDistance, 16.5);
  assert.equal(loaded.colorGrading.contrast, 1.25);
  assert.equal(loaded.colorGrading.temperature, 0.45);
  assert.equal(loaded.colorGrading.sharpness, 0.5);

  const resetCol = resetSettingsCategory(loaded, 'color');
  assert.equal(isColorGradingNeutral(resetCol.colorGrading), true);
  assert.equal(resetCol.camera.zoomDistance, 16.5);
});

test('color grading filter builders produce expected CSS, exposure, temperature and sharpness outputs', () => {
  const cg = {
    brightness: 1.15,
    contrast: 1.2,
    saturation: 0.85,
    hue: 15,
    sharpness: 0.4,
    gamma: 1.25,
    temperature: -0.5,
  };
  const css = buildColorGradingCssFilter(cg, 'test-grade');
  assert.ok(css.includes('brightness(1.150)'));
  assert.ok(css.includes('contrast(1.200)'));
  assert.ok(css.includes('saturate(0.850)'));
  assert.ok(css.includes('hue-rotate(15deg)'));
  assert.ok(css.includes('url(#test-grade)'));

  assert.ok(computeToneExposureFromGamma(0.96, 1.25) > 0.96);
  assert.ok(computeToneExposureFromGamma(0.96, 0.8) < 0.96);

  const coolMatrix = computeTemperatureColorMatrix(-0.5);
  const nums = coolMatrix.trim().split(/\s+/).map(Number);
  assert.ok(nums[0] < 1 && nums[12] > 1, 'Cool temperature should lower red and raise blue');

  const kernel = computeSharpnessKernel(0.5);
  const kNums = kernel.trim().split(/\s+/).map(Number);
  const sum = kNums.reduce((a, b) => a + b, 0);
  assert.ok(Math.abs(sum - 1.0) < 0.01, 'Sharpness kernel must preserve average luminance');
});
