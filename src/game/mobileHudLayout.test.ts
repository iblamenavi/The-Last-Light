import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DEFAULT_TWO_THUMB_PRESET,
  FOUR_FINGER_CLAW_PRESET,
  loadMobileHudLayout,
  MOBILE_HUD_STORAGE_KEY,
  REQUIRED_PC_KEYCAPS,
  resetMobileHudLayout,
  saveMobileHudLayout,
  validateMobileHudLayout,
  type StorageLike,
} from './mobileHudLayout';

function makeMemoryStorage(): StorageLike {
  const map = new Map<string, string>();
  return {
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => {
      map.set(k, v);
    },
    removeItem: (k) => {
      map.delete(k);
    },
  };
}

test('Both mobile HUD presets include all 7 required visible PC-keycap buttons (SPACE, SHIFT, C, X, E, J, K)', () => {
  for (const preset of [DEFAULT_TWO_THUMB_PRESET, FOUR_FINGER_CLAW_PRESET]) {
    const ids = new Set(preset.controls.map((c) => c.id));
    for (const keyId of REQUIRED_PC_KEYCAPS) {
      assert.equal(ids.has(keyId), true, `Preset ${preset.id} must include ${keyId}`);
      const item = preset.controls.find((c) => c.id === keyId)!;
      assert.equal(item.keyLabel, keyId);
      assert.equal(item.visible, true);
      assert.equal(item.shape, 'keycap');
    }
    const qItem = preset.controls.find((c) => c.id === 'Q');
    assert.ok(qItem, `Preset ${preset.id} must include Q (Block / Parry) foundation keycap`);
    assert.equal(qItem.keyLabel, 'Q');
    assert.equal(qItem.visible, true);
    assert.equal(qItem.shape, 'keycap');
  }
});

test('Default bottom-right keycap and skill buttons do not overlap each other', () => {
  const rightItems = DEFAULT_TWO_THUMB_PRESET.controls.filter((c) => c.anchor === 'bottom-right');
  const rects = rightItems.map((c) => {
    const w = Math.round(c.sizePx * (c.widthScale ?? 1));
    const h = c.sizePx;
    return { id: c.id, x1: c.offsetX, x2: c.offsetX + w, y1: c.offsetY, y2: c.offsetY + h };
  });

  for (let i = 0; i < rects.length; i++) {
    for (let j = i + 1; j < rects.length; j++) {
      const a = rects[i];
      const b = rects[j];
      const overlaps = a.x1 < b.x2 && a.x2 > b.x1 && a.y1 < b.y2 && a.y2 > b.y1;
      assert.equal(overlaps, false, `Buttons ${a.id} and ${b.id} must not overlap`);
    }
  }
});

test('validateMobileHudLayout clamps corrupt values and restores missing controls safely', () => {
  const sanitized = validateMobileHudLayout({
    id: 'custom_test',
    joystickSizePx: 999,
    joystickOpacity: -2,
    controls: [
      { id: 'SPACE', offsetX: -50, offsetY: 9999, sizePx: 12, opacity: 5.0, visible: false, anchor: 'invalid' },
    ],
  });
  assert.equal(sanitized.joystickSizePx, 156);
  assert.equal(sanitized.joystickOpacity, 0.3);
  assert.equal(sanitized.controls.length, DEFAULT_TWO_THUMB_PRESET.controls.length);

  const space = sanitized.controls.find((c) => c.id === 'SPACE')!;
  assert.equal(space.offsetX, 0);
  assert.equal(space.offsetY, 420);
  assert.equal(space.sizePx, 36);
  assert.equal(space.opacity, 1.0);
  assert.equal(space.visible, false);
  assert.equal(space.anchor, 'bottom-right');
});

test('save/load/reset round-trip cleanly with storage interface', () => {
  const storage = makeMemoryStorage();
  const saved = saveMobileHudLayout(FOUR_FINGER_CLAW_PRESET, storage);
  assert.equal(saved.id, 'four_finger_claw');
  assert.ok(storage.getItem(MOBILE_HUD_STORAGE_KEY));

  const loaded = loadMobileHudLayout(storage);
  assert.equal(loaded.id, 'four_finger_claw');
  assert.equal(loaded.controls.find((c) => c.id === 'SHIFT')?.anchor, 'top-left');

  const reset = resetMobileHudLayout(storage);
  assert.equal(reset.id, DEFAULT_TWO_THUMB_PRESET.id);
  assert.equal(storage.getItem(MOBILE_HUD_STORAGE_KEY), null);
});
