import * as THREE from 'three';
import {
  buildCoastalArchitecture,
  createCoastalMaterials,
  type CoastalMaterialLib,
} from './coastalArchitecture';
import { buildCoastalEnvironment, type CoastalEnvironmentResult } from './coastalEnvironment';
import {
  COASTAL_BOX_COLLIDERS,
  COASTAL_CYLINDER_COLLIDERS,
  COASTAL_TERRAIN_SIZE,
  COASTAL_WAYPOINTS,
  SEA_LEVEL,
  fbm2,
  getCoastalZoneName,
  sampleCoastalHeight,
  sampleCoastalWalkableY,
} from './coastalTerrain';
import { createCoastalTextures, type CoastalTextureSet } from './coastalTextures';
import { createCoastalOcean, type CoastalOceanHandle } from './coastalWater';
import type { WorldLightDescriptor } from '../regionVisibility';
import { batchStaticGroupByMaterial } from '../staticBatcher';

/**
 * Aurelion Coastal World — Master Three.js World Assembler
 *
 * Logical Scene Groups:
 *   - aurelion_sky_moon
 *   - aurelion_coastal_terrain
 *   - aurelion_coastal_ocean
 *   - aurelion_fortifications
 *   - aurelion_docks_and_ships
 *   - aurelion_settlement
 *   - aurelion_cave_and_stacks
 *   - aurelion_foliage_and_props
 *   - aurelion_magic_and_fx
 *   - aurelion_coastal_lights
 */

export interface CoastalWorldHandle {
  group: THREE.Group;
  horizonColorHex: string;
  sampleWalkableY: (x: number, currentY: number, z: number) => number;
  getZoneLabel: (x: number, y: number, z: number) => string;
  boxColliders: typeof COASTAL_BOX_COLLIDERS;
  cylinderColliders: typeof COASTAL_CYLINDER_COLLIDERS;
  waypoints: typeof COASTAL_WAYPOINTS;
  lightDescriptors: WorldLightDescriptor[];
  update: (time: number, dt: number, camPos: THREE.Vector3, focusX: number, focusY: number, focusZ: number) => void;
  dispose: () => void;
}

function buildCoastalTerrainMesh(
  tex: CoastalTextureSet,
  isSoftwareGl: boolean
): { mesh: THREE.Mesh; geo: THREE.PlaneGeometry; mat: THREE.MeshStandardMaterial } {
  const segs = isSoftwareGl ? 96 : 136;
  const geo = new THREE.PlaneGeometry(COASTAL_TERRAIN_SIZE, COASTAL_TERRAIN_SIZE, segs, segs);
  geo.rotateX(-Math.PI / 2);

  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    pos.setY(i, sampleCoastalHeight(x, z));
  }
  geo.computeVertexNormals();

  // Per-vertex sRGB biome shading: seabed -> wet shore -> pebble beach -> moss cliff -> alpine ridge
  const norm = geo.attributes.normal as THREE.BufferAttribute;
  const colors = new Float32Array(pos.count * 3);
  const c = new THREE.Color();
  const cSeabed = new THREE.Color('#13222e');
  const cWetSand = new THREE.Color('#2d3136');
  const cBeach = new THREE.Color('#535455');
  const cMoss = new THREE.Color('#324234');
  const cLoam = new THREE.Color('#423f38');
  const cCliff = new THREE.Color('#3c434d');
  const cCrest = new THREE.Color('#565e69');

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const slope = 1 - Math.max(0, norm.getY(i));
    const grain = fbm2(x * 0.09, z * 0.09, 2) * 0.1;

    if (y < SEA_LEVEL - 0.6) {
      c.copy(cSeabed);
    } else if (y < SEA_LEVEL + 0.65) {
      const t = Math.max(0, Math.min(1, (y - (SEA_LEVEL - 0.6)) / 1.25));
      c.copy(cSeabed).lerp(cWetSand, t);
    } else if (y < 2.6) {
      const t = Math.max(0, Math.min(1, (y - 0.65) / 1.95));
      c.copy(cWetSand).lerp(cBeach, t);
    } else if (y < 14.5) {
      const t = Math.max(0, Math.min(1, (y - 2.6) / 10.5));
      c.copy(cBeach).lerp(cMoss, Math.min(1, t * 1.4));
      if (t > 0.35) c.lerp(cLoam, (t - 0.35) * 0.72);
    } else {
      const t = Math.max(0, Math.min(1, (y - 14.5) / 18.0));
      c.copy(cLoam).lerp(cCrest, t);
    }

    // Steep cliff faces reveal layered slate-blue basalt rock strata
    if (slope > 0.16 && y > 0.1) {
      const rockMix = Math.max(0, Math.min(1, (slope - 0.16) / 0.34));
      c.lerp(cCliff, rockMix * 0.92);
    }

    // Subtle organic variation so broad surfaces never look painted
    c.offsetHSL(0, 0, grain * 0.25);

    colors[i * 3] = c.r;
    colors[i * 3 + 1] = c.g;
    colors[i * 3 + 2] = c.b;
  }

  // Three.js Color converts hex to linear; vertexColors work directly in linear space!
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

  const mat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    vertexColors: true,
    map: tex.beachRockMap,
    bumpMap: tex.basaltBump,
    bumpScale: 0.14,
    roughness: 0.94,
    metalness: 0.04,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'aurelion_coastal_terrain';
  mesh.receiveShadow = !isSoftwareGl;
  return { mesh, geo, mat };
}

function buildMoonlitSkyDome(horizonHex: string): {
  group: THREE.Group;
  dispose: () => void;
} {
  const g = new THREE.Group();
  g.name = 'aurelion_sky_moon';

  const skyGeo = new THREE.SphereGeometry(920, 24, 16);
  const skyMat = new THREE.ShaderMaterial({
    uniforms: {
      uZenith: { value: new THREE.Color('#0c172a') },
      uMid: { value: new THREE.Color('#192c47') },
      uHorizon: { value: new THREE.Color(horizonHex) },
      uMoonDir: { value: new THREE.Vector3(-0.66, 0.34, -0.66).normalize() },
    },
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uZenith;
      uniform vec3 uMid;
      uniform vec3 uHorizon;
      uniform vec3 uMoonDir;
      varying vec3 vDir;

      void main() {
        float h = clamp(vDir.y, 0.0, 1.0);
        vec3 col = mix(uHorizon, uMid, smoothstep(0.0, 0.28, h));
        col = mix(col, uZenith, smoothstep(0.24, 0.85, h));

        // Soft atmospheric moonlight halo & crisp moon disc over ocean horizon
        float md = max(dot(normalize(vDir), uMoonDir), 0.0);
        float halo = pow(md, 14.0) * 0.34 + pow(md, 120.0) * 0.52;
        float disc = smoothstep(0.9968, 0.9980, md);
        col += vec3(0.62, 0.78, 1.0) * halo;
        col = mix(col, vec3(0.94, 0.97, 1.0), disc);

        gl_FragColor = vec4(col, 1.0);
      }
    `,
    side: THREE.BackSide,
    depthWrite: false,
  });
  const sky = new THREE.Mesh(skyGeo, skyMat);
  g.add(sky);

  // Subtle distant mountain silhouette ring around North-East horizon (cheap low-poly context)
  const silGeo = new THREE.ConeGeometry(72, 95, 7);
  const silMat = new THREE.MeshBasicMaterial({ color: 0x16243a });
  const sils: THREE.Mesh[] = [];
  for (let i = 0; i < 9; i++) {
    const a = -0.3 + i * 0.42;
    const rad = 290 + (i % 3) * 45;
    const m = new THREE.Mesh(silGeo, silMat);
    m.position.set(Math.sin(a) * rad + 95, 22 + (i % 4) * 10, -Math.cos(a) * rad - 45);
    m.scale.set(1.4 + (i % 3) * 0.4, 0.85 + (i % 4) * 0.3, 1.1);
    m.rotation.y = a * 2;
    g.add(m);
    sils.push(m);
  }

  return {
    group: g,
    dispose: () => {
      skyGeo.dispose();
      skyMat.dispose();
      silGeo.dispose();
      silMat.dispose();
    },
  };
}

export function buildCoastalWorld(isSoftwareGl: boolean, maxAniso: number): CoastalWorldHandle {
  const horizonColorHex = '#1c2a42';
  const group = new THREE.Group();
  group.name = 'aurelion_coastal_world';

  const tex: CoastalTextureSet = createCoastalTextures(maxAniso);
  const mats: CoastalMaterialLib = createCoastalMaterials(tex);

  // 1. Sky Dome & Moon
  const sky = buildMoonlitSkyDome(horizonColorHex);
  group.add(sky.group);

  // 2. Sculpted 3D Coastal Terrain Mesh
  const terrain = buildCoastalTerrainMesh(tex, isSoftwareGl);
  group.add(terrain.mesh);

  // 3. Vast Animated Dark-Fantasy Ocean with Depth-Baked Surf Foam
  const ocean: CoastalOceanHandle = createCoastalOcean(isSoftwareGl, horizonColorHex);
  group.add(ocean.mesh);

  // 4. Composite Architecture (Keep, Gatehouse, Watchtowers, Piers, Shipwreck, Hamlet, Cave, Sea Stack)
  const arch = buildCoastalArchitecture(mats, isSoftwareGl);
  group.add(arch.fortifications, arch.docksAndShips, arch.settlement, arch.caveAndStacks);

  const coastalExclude = new Set<THREE.Object3D>();
  for (const f of arch.flames) {
    coastalExclude.add(f.flame);
    coastalExclude.add(f.inner);
  }
  const removedBatchGeos: THREE.BufferGeometry[] = [];
  for (const res of [
    batchStaticGroupByMaterial(arch.fortifications, 90, coastalExclude),
    batchStaticGroupByMaterial(arch.docksAndShips, 90, coastalExclude),
    batchStaticGroupByMaterial(arch.settlement, 90, coastalExclude),
    batchStaticGroupByMaterial(arch.caveAndStacks, 90, coastalExclude),
  ]) {
    for (const g of res.removedSourceGeometries) removedBatchGeos.push(g);
  }

  // 5. Twisted Crimson Trees, Basalt Sea Stacks, Crystals, Mist & Arcane/Ember Motes
  const env: CoastalEnvironmentResult = buildCoastalEnvironment(mats, tex);
  group.add(env.foliageAndProps, env.magicAndFx);

  // 6. Export light descriptors to the global engine proximity lighting pool
  const lightDescriptors: WorldLightDescriptor[] = [
    { x: 0, y: 8.6, z: -1.5, color: 0xff9342, intensity: 28, distance: 28, decay: 1.8, phase: 0, pulseSpeed: 5.4, pulseAmp: 0.1, region: 'coastal' },
    { x: 2, y: 18.0, z: -23.0, color: 0xff8538, intensity: 40, distance: 38, decay: 1.8, phase: 1.3, pulseSpeed: 5.4, pulseAmp: 0.1, region: 'coastal' },
    { x: 10, y: 16.0, z: -36.0, color: 0x45b8ff, intensity: 36, distance: 34, decay: 1.8, phase: 2.6, pulseSpeed: 1.8, pulseAmp: 0.1, region: 'coastal' },
    { x: 28.0, y: 11.4, z: 8.8, color: 0xff8f40, intensity: 32, distance: 30, decay: 1.8, phase: 3.9, pulseSpeed: 5.4, pulseAmp: 0.1, region: 'coastal' },
    { x: 20.0, y: 4.2, z: 22.0, color: 0x3db5ff, intensity: 38, distance: 30, decay: 1.8, phase: 5.2, pulseSpeed: 1.8, pulseAmp: 0.1, region: 'coastal' },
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
    horizonColorHex,
    sampleWalkableY: sampleCoastalWalkableY,
    getZoneLabel: getCoastalZoneName,
    boxColliders: COASTAL_BOX_COLLIDERS,
    cylinderColliders: COASTAL_CYLINDER_COLLIDERS,
    waypoints: COASTAL_WAYPOINTS,
    lightDescriptors,
    update: (time: number, dt: number, camPos: THREE.Vector3, focusX: number, focusY: number, focusZ: number) => {
      ocean.update(time, camPos);
      env.update(time, dt, focusX, focusY, focusZ);
      // Organic warm torch flame flicker
      for (let i = 0; i < arch.flames.length; i++) {
        const f = arch.flames[i];
        const flick = 0.88 + Math.sin(time * 8.5 + f.phase) * 0.12 + Math.cos(time * 13.7 + f.phase) * 0.06;
        f.flame.scale.set(0.94 + Math.sin(time * 6.2 + f.phase) * 0.08, flick, 0.94 + Math.cos(time * 7.1 + f.phase) * 0.08);
        f.inner.scale.setScalar(0.9 + Math.sin(time * 11.2 + f.phase) * 0.1);
      }
    },
    dispose: () => {
      sky.dispose();
      terrain.geo.dispose();
      terrain.mat.dispose();
      ocean.dispose();
      disposeGroupGeos(arch.fortifications);
      disposeGroupGeos(arch.docksAndShips);
      disposeGroupGeos(arch.settlement);
      disposeGroupGeos(arch.caveAndStacks);
      disposeGroupGeos(env.foliageAndProps);
      disposeGroupGeos(env.magicAndFx);
      for (const g of removedBatchGeos) g.dispose();
      env.dispose();
      mats.dispose();
      tex.dispose();
    },
  };
}
