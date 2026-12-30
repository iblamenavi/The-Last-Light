import assert from 'node:assert/strict';
import test from 'node:test';
import {
  createRoofOcclusionState,
  segmentIntersectsAABB,
  stepRoofOpacity,
  updateRoofTargets,
  type RoofZoneDescriptor,
} from './roofOcclusion.ts';

const SAMPLE_ZONES: RoofZoneDescriptor[] = [
  {
    id: 'house_a',
    minX: -10,
    maxX: 0,
    minZ: -10,
    maxZ: 0,
    floorY: 0,
    wallHeight: 4.4,
    roofTopY: 7.4,
    doorSide: 'south',
    doorCenter: -5,
    doorWidth: 3.6,
  },
  {
    id: 'house_b',
    minX: 12,
    maxX: 24,
    minZ: -10,
    maxZ: 0,
    floorY: 0,
    wallHeight: 4.6,
    roofTopY: 7.8,
    doorSide: 'south',
    doorCenter: 18,
    doorWidth: 3.6,
  },
  {
    id: 'crypt_c',
    minX: -8,
    maxX: 8,
    minZ: -40,
    maxZ: -20,
    floorY: -3.8,
    wallHeight: 4.0,
    roofTopY: 0.2,
    isUnderground: true,
  },
];

test('entering one building fades only its roof while neighboring roofs stay solid', () => {
  const st = createRoofOcclusionState(SAMPLE_ZONES);
  updateRoofTargets(SAMPLE_ZONES, st, -5, 0, -5, -5, 11, 8);

  assert.equal(st.get('house_a')?.target, 0);
  assert.equal(st.get('house_a')?.reason, 'inside');
  assert.equal(st.get('house_b')?.target, 1);
  assert.equal(st.get('house_b')?.reason, 'none');
  assert.equal(st.get('crypt_c')?.target, 1);
});

test('camera sightline passing through a roof hides only that obstructing roof', () => {
  const st = createRoofOcclusionState(SAMPLE_ZONES);
  // Player stands behind house_a (north of it), camera south of house_a looking north
  updateRoofTargets(SAMPLE_ZONES, st, -5, 0, -14, -5, 9, 8);

  assert.equal(st.get('house_a')?.target, 0);
  assert.equal(st.get('house_a')?.reason, 'sightline');
  assert.equal(st.get('house_b')?.target, 1);
  assert.equal(st.get('house_b')?.reason, 'none');
});

test('smooth opacity stepping restores roofs to opaque and hides fully faded roofs', () => {
  const st = createRoofOcclusionState(SAMPLE_ZONES);
  const a = st.get('house_a')!;
  a.target = 0;

  for (let i = 0; i < 40; i++) stepRoofOpacity(a, 0.03);
  assert.equal(a.opacity, 0);
  assert.equal(a.visible, false);

  a.target = 1;
  for (let i = 0; i < 50; i++) stepRoofOpacity(a, 0.03);
  assert.equal(a.opacity, 1);
  assert.equal(a.visible, true);
  assert.equal(a.transparent, false);
});

test('doorway approach smoothly clears roof before player crosses wall plane', () => {
  const st = createRoofOcclusionState(SAMPLE_ZONES);
  updateRoofTargets(SAMPLE_ZONES, st, -5, 0, 1.5, -5, 11, 13);

  assert.equal(st.get('house_a')?.target, 0);
  assert.equal(st.get('house_a')?.reason, 'doorway');
});

test('underground roofs remain sealed from surface and fade only when descending inside', () => {
  const st = createRoofOcclusionState(SAMPLE_ZONES);
  updateRoofTargets(SAMPLE_ZONES, st, 0, 0, -30, 0, 12, -18);
  assert.equal(st.get('crypt_c')?.target, 1);

  updateRoofTargets(SAMPLE_ZONES, st, 0, -3.8, -30, 0, 4, -20);
  assert.equal(st.get('crypt_c')?.target, 0);
  assert.equal(st.get('crypt_c')?.reason, 'underground');
});

test('segmentIntersectsAABB accurately distinguishes hits and misses', () => {
  assert.equal(
    segmentIntersectsAABB(-5, 9, 8, -5, 1, -14, -10, 2, -10, 0, 8, 0),
    true
  );
  assert.equal(
    segmentIntersectsAABB(50, 9, 8, 50, 1, -14, -10, 2, -10, 0, 8, 0),
    false
  );
});
