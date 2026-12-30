import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  computeMinPlayerDistSq,
  computeRegionVisibility,
  getActiveCameraFar,
  selectGlobalLights,
  type WorldLightDescriptor,
  type WorldPoint,
} from './regionVisibility';

describe('regionVisibility — Stage 1', () => {
  it('hides distant regions when a single player is on the coast', () => {
    const vis = computeRegionVisibility([{ x: 0, y: 4, z: 0 }], 'gameplay');
    assert.equal(vis.coastal, true);
    assert.equal(vis.village, true); // within overlap margin of coast (90 - 165 = -75)
    assert.equal(vis.shadowForest, false);
    assert.equal(vis.sf5, false);
    assert.equal(vis.cursedSwamp, false);
  });

  it('keeps both neighboring regions visible across every world seam', () => {
    const seams = [
      { x: 100, a: 'coastal', b: 'village' },
      { x: 350, a: 'village', b: 'shadowForest' },
      { x: 1214, a: 'shadowForest', b: 'sf5' },
      { x: 2104, a: 'sf5', b: 'cursedSwamp' },
    ] as const;

    for (const s of seams) {
      const vis = computeRegionVisibility([{ x: s.x, y: 30, z: 0 }], 'gameplay');
      assert.equal(vis[s.a], true, `Expected ${s.a} visible at seam x=${s.x}`);
      assert.equal(vis[s.b], true, `Expected ${s.b} visible at seam x=${s.x}`);
    }
  });

  it('keeps distant regions visible when 3 co-op players are split across the map', () => {
    const players: WorldPoint[] = [
      { x: -10, y: 4, z: 0 },   // Laringa: Coast
      { x: 800, y: 30, z: 20 }, // Mota Khassi: SF-4
      { x: 2900, y: 40, z: 0 }, // Chawn: Cursed Swamp
    ];
    const vis = computeRegionVisibility(players, 'gameplay');
    assert.equal(vis.coastal, true);
    assert.equal(vis.shadowForest, true);
    assert.equal(vis.cursedSwamp, true);
  });

  it('hides unrelated far regions when all 3 players are deep in Cursed Swamp', () => {
    const players: WorldPoint[] = [
      { x: 2780, y: 36, z: 0 },
      { x: 2820, y: 38, z: 12 },
      { x: 2910, y: 42, z: -8 },
    ];
    const vis = computeRegionVisibility(players, 'gameplay');
    assert.equal(vis.cursedSwamp, true);
    assert.equal(vis.coastal, false);
    assert.equal(vis.village, false);
    assert.equal(vis.shadowForest, false);
    assert.equal(vis.sf5, false);
  });

  it('expands visibility around overviewTarget when cameraMode is overview', () => {
    const vis = computeRegionVisibility(
      [{ x: 0, y: 4, z: 0 }],
      'overview',
      { x: 1660, y: 28, z: 18 }
    );
    assert.equal(vis.sf5, true);
    assert.equal(vis.coastal, false);
    assert.equal(vis.cursedSwamp, false);
  });

  it('never hides all regions even if activePlayers is empty', () => {
    const vis = computeRegionVisibility([], 'gameplay');
    assert.equal(vis.coastal, true);
  });

  it('adapts camera far distance to the active region enclosure', () => {
    const csVis = computeRegionVisibility([{ x: 2900, y: 40, z: 0 }], 'gameplay');
    assert.equal(getActiveCameraFar([{ x: 2900, y: 40, z: 0 }], 'gameplay', csVis), 560);

    const sfVis = computeRegionVisibility([{ x: 800, y: 30, z: 0 }], 'gameplay');
    assert.equal(getActiveCameraFar([{ x: 800, y: 30, z: 0 }], 'gameplay', sfVis), 1050);

    const coastVis = computeRegionVisibility([{ x: 0, y: 4, z: 0 }], 'gameplay');
    assert.equal(getActiveCameraFar([{ x: 0, y: 4, z: 0 }], 'gameplay', coastVis), 2200);

    assert.equal(getActiveCameraFar([{ x: 2900, y: 40, z: 0 }], 'overview', csVis), 2200);
  });

  it('computes minimum 3D squared distance across all active players', () => {
    const d2 = computeMinPlayerDistSq(10, 0, 0, [
      { x: 100, y: 0, z: 0 },
      { x: 13, y: 4, z: 0 },
      { x: -20, y: 0, z: 0 },
    ]);
    assert.equal(d2, 25); // 3^2 + 4^2
  });

  it('selects top lights across 3 active players while respecting region visibility, maxActiveDist, and priorityBias', () => {
    const lights: WorldLightDescriptor[] = [
      // Player 1 nearby coast light
      { x: 5, y: 4, z: 0, color: 0xffaa66, intensity: 2, distance: 20, decay: 2, phase: 0, pulseSpeed: 1, pulseAmp: 0.1, region: 'coastal' },
      // Far coastal light beyond maxActiveDist
      { x: 120, y: 4, z: 0, color: 0xffaa66, intensity: 2, distance: 20, decay: 2, phase: 0, pulseSpeed: 1, pulseAmp: 0.1, region: 'coastal', maxActiveDist: 50 },
      // Hidden region light
      { x: 10, y: 4, z: 0, color: 0xffaa66, intensity: 2, distance: 20, decay: 2, phase: 0, pulseSpeed: 1, pulseAmp: 0.1, region: 'village' },
      // Player 2 nearby CS landmark light with priorityBias
      { x: 2940, y: 40, z: 0, color: 0xe8486e, intensity: 6, distance: 60, decay: 1.5, phase: 0, pulseSpeed: 1, pulseAmp: 0.1, region: 'cursedSwamp', priorityBias: 85, maxActiveDist: 260 },
      // Player 3 nearby CS lantern farther away without bias
      { x: 2925, y: 40, z: 0, color: 0x76d4d0, intensity: 3, distance: 30, decay: 2, phase: 0, pulseSpeed: 1, pulseAmp: 0.1, region: 'cursedSwamp' },
    ];
    const vis = { coastal: true, village: false, shadowForest: false, sf5: false, cursedSwamp: true };
    const players: WorldPoint[] = [
      { x: 0, y: 4, z: 0 },
      { x: 2900, y: 40, z: 0 },
    ];
    const out = [-1, -1, -1];
    const scores = new Float64Array(lights.length);
    const chosen = selectGlobalLights(lights, vis, players, 3, out, scores);

    assert.equal(chosen, 3);
    // Priority-biased CS landmark (score 0) and nearby coast light (score 5) come before unbiased CS lantern (score 25)
    assert.deepEqual(out.slice(0, 2).sort(), [0, 3]);
    assert.equal(out[2], 4);
  });
});
