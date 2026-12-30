import * as THREE from 'three';
import { createCoastalMaterials, type CoastalMaterialLib } from '../coastal/coastalArchitecture';
import { fbm2 } from '../coastal/coastalTerrain';
import { createCoastalTextures, type CoastalTextureSet } from '../coastal/coastalTextures';
import { buildVillageArchitecture } from './villageArchitecture';
import {
  getVillageZoneName,
  sampleVillageHeight,
  sampleVillageWalkableY,
  VILLAGE_BOX_COLLIDERS,
  VILLAGE_CYLINDER_COLLIDERS,
  VILLAGE_TERRAIN_RECT,
  VILLAGE_WAYPOINTS,
} from './villageLayout';
import type { WorldLightDescriptor } from '../regionVisibility';
import { batchStaticGroupByMaterial } from '../staticBatcher';

/**
 * Aurelion Abandoned Village — Master Three.js District Assembler
 *
 * Seamlessly extends east of the untouched Coastal Opening across:
 *   - Highland Stone Viaduct & Crownwall Keep High Trail
 *   - 48 distinct medieval buildings across 10 exact named sublocations
 *   - Authored physical parkour props (poles, banners, beams, ropes, windows, pillars)
 *   - Subterranean Underground Catacombs & Three-Seal Crypt
 *   - Distant dark Shadow Forest ridge silhouette ONLY (next district NOT built yet!)
 *   - Budgeted real PointLights (6 total) for strong Android/tablet performance.
 */

export interface VillageWorldHandle {
  group: THREE.Group;
  sampleWalkableY: (x: number, currentY: number, z: number) => number;
  getZoneLabel: (x: number, y: number, z: number) => string | null;
  boxColliders: typeof VILLAGE_BOX_COLLIDERS;
  cylinderColliders: typeof VILLAGE_CYLINDER_COLLIDERS;
  waypoints: typeof VILLAGE_WAYPOINTS;
  lightDescriptors: WorldLightDescriptor[];
  update: (time: number) => void;
  dispose: () => void;
}

function buildVillageTerrainMesh(
  tex: CoastalTextureSet,
  isSoftwareGl: boolean
): { mesh: THREE.Mesh; geo: THREE.PlaneGeometry; mat: THREE.MeshStandardMaterial } {
  const { minX, maxX, minZ, maxZ } = VILLAGE_TERRAIN_RECT;
  const width = maxX - minX;
  const depth = maxZ - minZ;
  const segs = isSoftwareGl ? 68 : 104;

  const geo = new THREE.PlaneGeometry(width, depth, segs, segs);
  geo.rotateX(-Math.PI / 2);
  geo.translate((minX + maxX) * 0.5, 0, (minZ + maxZ) * 0.5);

  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    pos.setY(i, sampleVillageHeight(x, z));
  }
  geo.computeVertexNormals();

  // Per-vertex sRGB biome shading: mossy earth -> dark weathered loam -> slate cliff rock -> alpine ridge
  const norm = geo.attributes.normal as THREE.BufferAttribute;
  const colors = new Float32Array(pos.count * 3);
  const c = new THREE.Color();
  const cMoss = new THREE.Color('#2f3d32');
  const cLoam = new THREE.Color('#3f3b33');
  const cCliff = new THREE.Color('#3a424d');
  const cCrest = new THREE.Color('#535c68');

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const slope = 1 - Math.max(0, norm.getY(i));
    const grain = fbm2(x * 0.08, z * 0.08, 2) * 0.08;

    const t = Math.max(0, Math.min(1, (y - 18.0) / 18.0));
    c.copy(cMoss).lerp(cLoam, Math.min(1, t * 1.25));
    if (y > 30) {
      c.lerp(cCrest, Math.min(1, (y - 30) / 20));
    }
    if (slope > 0.16) {
      c.lerp(cCliff, Math.min(1, (slope - 0.16) / 0.32));
    }
    c.offsetHSL(0, 0, grain * 0.3);
    colors[i * 3] = c.r;
    colors[i * 3 + 1] = c.g;
    colors[i * 3 + 2] = c.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

  const mat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    vertexColors: true,
    map: tex.beachRockMap,
    bumpMap: tex.basaltBump,
    bumpScale: 0.16,
    roughness: 0.94,
    metalness: 0.04,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'aurelion_village_terrain';
  mesh.receiveShadow = !isSoftwareGl;
  return { mesh, geo, mat };
}

export function buildVillageWorld(isSoftwareGl: boolean, maxAniso: number): VillageWorldHandle {
  const group = new THREE.Group();
  group.name = 'aurelion_abandoned_village';

  const tex: CoastalTextureSet = createCoastalTextures(maxAniso);
  const mats: CoastalMaterialLib = createCoastalMaterials(tex);

  // 1. Continuous stitched hillside terrain
  const terrain = buildVillageTerrainMesh(tex, isSoftwareGl);
  group.add(terrain.mesh);

  // 2. Viaducts, 48 distinct medieval structures, parkour props, underground & instanced props
  const arch = buildVillageArchitecture(mats, isSoftwareGl);
  group.add(
    arch.viaducts,
    arch.buildings,
    arch.parkourProps,
    arch.underground,
    arch.foliageAndProps
  );

  // 3. Distant Shadow Forest ridge horizon context beyond Eastern Exit (silhouette only — NOT built yet)
  const horizonGroup = new THREE.Group();
  horizonGroup.name = 'shadow_forest_horizon_ridge';
  const ridgeGeo = new THREE.ConeGeometry(54, 78, 7);
  const ridgeMat = new THREE.MeshBasicMaterial({ color: 0x111a28 });
  for (let i = 0; i < 6; i++) {
    const m = new THREE.Mesh(ridgeGeo, ridgeMat);
    m.position.set(420 + (i % 2) * 38, 28 + (i % 3) * 12, -90 + i * 48);
    m.scale.set(1.2, 0.9 + (i % 3) * 0.25, 1.3);
    horizonGroup.add(m);
  }
  group.add(horizonGroup);

  // Batch static Village geometry by material in 90m spatial chunks (exclude animated banners/flames)
  const villageExclude = new Set<THREE.Object3D>();
  for (const b of arch.banners) villageExclude.add(b.mesh);
  for (const f of arch.flames) {
    villageExclude.add(f.outer);
    villageExclude.add(f.inner);
  }
  const removedBatchGeos: THREE.BufferGeometry[] = [];
  for (const res of [
    batchStaticGroupByMaterial(arch.viaducts, 90, villageExclude),
    batchStaticGroupByMaterial(arch.buildings, 90, villageExclude),
    batchStaticGroupByMaterial(arch.parkourProps, 90, villageExclude),
    batchStaticGroupByMaterial(arch.underground, 90, villageExclude),
    batchStaticGroupByMaterial(arch.foliageAndProps, 90, villageExclude),
    batchStaticGroupByMaterial(horizonGroup, 90),
  ]) {
    for (const g of res.removedSourceGeometries) removedBatchGeos.push(g);
  }

  // 4. Export light descriptors to the global engine proximity lighting pool
  const lightDescriptors: WorldLightDescriptor[] = [
    { x: 148, y: 25.0, z: 0, color: 0xff9244, intensity: 46, distance: 42, decay: 1.7, phase: 0, pulseSpeed: 4.8, pulseAmp: 0.1, region: 'village' },
    { x: 186, y: 26.5, z: 0, color: 0xff8b3d, intensity: 42, distance: 38, decay: 1.7, phase: 1.4, pulseSpeed: 4.8, pulseAmp: 0.1, region: 'village' },
    { x: 238, y: 30.0, z: 0, color: 0xff994a, intensity: 52, distance: 48, decay: 1.7, phase: 2.8, pulseSpeed: 4.8, pulseAmp: 0.1, region: 'village' },
    { x: 246, y: 56.8, z: -80, color: 0xff7f36, intensity: 48, distance: 46, decay: 1.7, phase: 4.2, pulseSpeed: 4.8, pulseAmp: 0.1, region: 'village' },
    { x: 192, y: 22.0, z: 54, color: 0xffa04a, intensity: 36, distance: 30, decay: 1.7, phase: 5.6, pulseSpeed: 4.8, pulseAmp: 0.1, region: 'village' },
    { x: 298, y: 12.5, z: 10, color: 0x45b8ff, intensity: 48, distance: 36, decay: 1.7, phase: 7.0, pulseSpeed: 1.8, pulseAmp: 0.1, region: 'village' },
  ];

  const disposeGroupGeos = (root: THREE.Object3D) => {
    const seen = new Set<THREE.BufferGeometry>();
    root.traverse((obj) => {
      const m = obj as THREE.Mesh;
      if (m.geometry && !seen.has(m.geometry)) {
        seen.add(m.geometry);
        m.geometry.dispose();
      }
    });
  };

  return {
    group,
    sampleWalkableY: sampleVillageWalkableY,
    getZoneLabel: getVillageZoneName,
    boxColliders: VILLAGE_BOX_COLLIDERS,
    cylinderColliders: VILLAGE_CYLINDER_COLLIDERS,
    waypoints: VILLAGE_WAYPOINTS,
    lightDescriptors,
    update: (time: number) => {
      // Gentle wind sway on hanging medieval crimson/azure banners
      for (let i = 0; i < arch.banners.length; i++) {
        const b = arch.banners[i];
        b.mesh.rotation.x = b.baseRotX + Math.sin(time * 2.1 + b.phase) * 0.14;
      }
      // Subtle flickering brazier flames
      for (let i = 0; i < arch.flames.length; i++) {
        const f = arch.flames[i];
        const flick = 0.88 + Math.sin(time * 8.2 + f.phase) * 0.12;
        f.outer.scale.set(0.95, flick, 0.95);
        f.inner.scale.setScalar(0.9 + Math.cos(time * 10.6 + f.phase) * 0.1);
      }
    },
    dispose: () => {
      terrain.geo.dispose();
      terrain.mat.dispose();
      ridgeGeo.dispose();
      ridgeMat.dispose();
      disposeGroupGeos(arch.viaducts);
      disposeGroupGeos(arch.buildings);
      disposeGroupGeos(arch.parkourProps);
      disposeGroupGeos(arch.underground);
      disposeGroupGeos(arch.foliageAndProps);
      for (const g of removedBatchGeos) g.dispose();
      arch.dispose();
      mats.dispose();
      tex.dispose();
    },
  };
}
