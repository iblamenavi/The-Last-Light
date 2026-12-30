import * as THREE from 'three';
import { fbm2 } from '../coastal/coastalTerrain';
import {
  createShadowForestHazardSystem,
  type ShadowForestHazardSystem,
} from './shadowForestHazards';
import {
  getShadowForestZoneName,
  sampleShadowForestHeight,
  sampleShadowForestWalkableY,
  SHADOW_FOREST_BANNERS,
  SHADOW_FOREST_BOX_COLLIDERS,
  SHADOW_FOREST_CYLINDER_COLLIDERS,
  SHADOW_FOREST_GATES,
  SHADOW_FOREST_LANTERNS,
  SHADOW_FOREST_PLATFORMS,
  SHADOW_FOREST_STRUCTURES,
  SHADOW_FOREST_TERRAIN_RECT,
  SHADOW_FOREST_TREES,
  SHADOW_FOREST_WAYPOINTS,
} from './shadowForestLayout';
import { SHADOW_FOREST_PARKOUR_ANCHORS } from './shadowForestParkourMap';
import { createShadowForestTextures } from './shadowForestTextures';
import type { ShadowForestStructureDef } from './shadowForestTypes';
import type { WorldLightDescriptor } from '../regionVisibility';

/**
 * Aurelion District 2: Shadow Forest (SF-4, Locations 1–5)
 * Three.js World Assembler & Live SF-2 Trap Mesh Synchronizer
 *
 * Visual Direction: Master Composite Reference Board
 *   - Deep moss green, slate blue-grey, fog steel grey, aged stone brown,
 *     dark bark, restrained crimson banners, cool overcast/moonlight key,
 *     small warm amber lanterns/braziers.
 *
 * Performance for Android / Tablet WebGL:
 *   - Shared BufferGeometries & PBR Materials (disposed cleanly on unmount)
 *   - InstancedMesh for repeated twisted trees, canopy foliage & cliff rocks
 *   - Budgeted 6 real PointLights dynamically reassigned to the 6 nearest
 *     lanterns around the player (zero light spam across 900m!)
 *   - Additive soft god-ray shafts (0 multi-pass/post-processing overhead)
 */

export interface ShadowForestWorldHandle {
  group: THREE.Group;
  hazards: ShadowForestHazardSystem;
  sampleWalkableY: (x: number, currentY: number, z: number) => number;
  getZoneLabel: (x: number, y: number, z: number) => string | null;
  boxColliders: typeof SHADOW_FOREST_BOX_COLLIDERS;
  cylinderColliders: typeof SHADOW_FOREST_CYLINDER_COLLIDERS;
  waypoints: typeof SHADOW_FOREST_WAYPOINTS;
  lightDescriptors: WorldLightDescriptor[];
  update: (time: number, playerX: number, playerY: number, playerZ: number) => void;
  dispose: () => void;
}

interface AnimatedTrapVisual {
  id: string;
  root: THREE.Group;
  swingPivot?: THREE.Group;
  spinMesh?: THREE.Mesh;
  spikeGroup?: THREE.Group;
  baseY: number;
}

interface AnimatedBanner {
  mesh: THREE.Mesh;
  baseRotX: number;
  phase: number;
}

interface AnimatedFlame {
  outer: THREE.Mesh;
  inner: THREE.Mesh;
  phase: number;
}

function makeMatLib(maxAniso: number) {
  const tex = createShadowForestTextures(maxAniso);

  const mossStone = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: tex.mossStoneMap,
    bumpMap: tex.mossStoneBump,
    bumpScale: 0.16,
    roughness: 0.88,
    metalness: 0.06,
  });
  const slate = new THREE.MeshStandardMaterial({
    color: 0x626c76,
    map: tex.mossStoneMap,
    bumpMap: tex.mossStoneBump,
    bumpScale: 0.14,
    roughness: 0.72,
    metalness: 0.14,
  });
  const wetRock = new THREE.MeshStandardMaterial({
    color: 0x3b444c,
    bumpMap: tex.mossStoneBump,
    bumpScale: 0.22,
    roughness: 0.48,
    metalness: 0.12,
  });
  const bark = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: tex.barkMap,
    bumpMap: tex.barkBump,
    bumpScale: 0.24,
    roughness: 0.94,
    metalness: 0.03,
  });
  const ancientWood = new THREE.MeshStandardMaterial({
    color: 0x564334,
    map: tex.barkMap,
    bumpMap: tex.barkBump,
    bumpScale: 0.12,
    roughness: 0.86,
    metalness: 0.04,
  });
  const mossCap = new THREE.MeshStandardMaterial({
    color: 0x354d34,
    roughness: 0.96,
    metalness: 0.02,
  });
  const foliageDark = new THREE.MeshStandardMaterial({
    color: 0x26382b,
    roughness: 0.92,
    metalness: 0.02,
  });
  const dirt = new THREE.MeshStandardMaterial({
    color: 0x3d362c,
    map: tex.forestFloorMap,
    bumpMap: tex.forestFloorBump,
    bumpScale: 0.16,
    roughness: 0.95,
    metalness: 0.02,
  });
  const darkIron = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: tex.darkIronMap,
    roughness: 0.38,
    metalness: 0.82,
  });
  const bladeSteel = new THREE.MeshStandardMaterial({
    color: 0x8ea0b2,
    roughness: 0.24,
    metalness: 0.9,
  });
  const crimsonCloth = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: tex.crimsonBannerMap,
    side: THREE.DoubleSide,
    roughness: 0.88,
    metalness: 0.05,
  });
  const tatteredCloth = new THREE.MeshStandardMaterial({
    color: 0x6b5c58,
    map: tex.crimsonBannerMap,
    side: THREE.DoubleSide,
    roughness: 0.94,
    metalness: 0.02,
  });
  const ropeMat = new THREE.MeshStandardMaterial({
    color: 0x6a573d,
    roughness: 0.95,
    metalness: 0.02,
  });
  const flameOuter = new THREE.MeshBasicMaterial({
    color: 0xff852b,
    transparent: true,
    opacity: 0.88,
  });
  const flameInner = new THREE.MeshBasicMaterial({
    color: 0xffe09c,
  });
  const runeGlowBlue = new THREE.MeshBasicMaterial({
    color: 0x5ab8ff,
    transparent: true,
    opacity: 0.86,
  });
  const waterMat = new THREE.MeshStandardMaterial({
    color: 0x264852,
    roughness: 0.18,
    metalness: 0.25,
    transparent: true,
    opacity: 0.82,
  });
  const waterfallMat = new THREE.MeshBasicMaterial({
    color: 0x7da4bd,
    transparent: true,
    opacity: 0.42,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const godRayMat = new THREE.MeshBasicMaterial({
    color: 0x8fb4d4,
    transparent: true,
    opacity: 0.075,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  const all = [
    mossStone, slate, wetRock, bark, ancientWood, mossCap, foliageDark,
    dirt, darkIron, bladeSteel, crimsonCloth, tatteredCloth, ropeMat,
    flameOuter, flameInner, runeGlowBlue, waterMat, waterfallMat, godRayMat,
  ];

  return {
    mossStone, slate, wetRock, bark, ancientWood, mossCap, foliageDark,
    dirt, darkIron, bladeSteel, crimsonCloth, tatteredCloth, ropeMat,
    flameOuter, flameInner, runeGlowBlue, waterMat, waterfallMat, godRayMat,
    dispose: () => {
      all.forEach((m) => m.dispose());
      tex.dispose();
    },
  };
}

type SFMatLib = ReturnType<typeof makeMatLib>;

/** Scale BoxGeometry UVs to real world meters so masonry blocks never stretch into thin stripes. */
function makeWorldTiledBox(w: number, h: number, d: number, tileSize = 4.2): THREE.BoxGeometry {
  const geo = new THREE.BoxGeometry(w, h, d);
  const uv = geo.attributes.uv as THREE.BufferAttribute;
  // Face order in Three.js BoxGeometry (4 verts per face): +X, -X, +Y, -Y, +Z, -Z
  const scales: Array<[number, number]> = [
    [d / tileSize, h / tileSize], // +X
    [d / tileSize, h / tileSize], // -X
    [w / tileSize, d / tileSize], // +Y
    [w / tileSize, d / tileSize], // -Y
    [w / tileSize, h / tileSize], // +Z
    [w / tileSize, h / tileSize], // -Z
  ];
  for (let f = 0; f < 6; f++) {
    const [su, sv] = scales[f];
    for (let v = 0; v < 4; v++) {
      const idx = f * 4 + v;
      uv.setXY(idx, uv.getX(idx) * su, uv.getY(idx) * sv);
    }
  }
  uv.needsUpdate = true;
  return geo;
}

function buildTerrainMesh(
  maxAniso: number,
  isSoftwareGl: boolean
): { mesh: THREE.Mesh; geo: THREE.PlaneGeometry; mat: THREE.MeshStandardMaterial; texDispose: () => void } {
  const { minX, maxX, minZ, maxZ } = SHADOW_FOREST_TERRAIN_RECT;
  const width = maxX - minX;
  const depth = maxZ - minZ;
  const segX = isSoftwareGl ? 92 : 140;
  const segZ = isSoftwareGl ? 30 : 44;

  const geo = new THREE.PlaneGeometry(width, depth, segX, segZ);
  geo.rotateX(-Math.PI / 2);
  geo.translate((minX + maxX) * 0.5, 0, (minZ + maxZ) * 0.5);

  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    pos.setY(i, sampleShadowForestHeight(pos.getX(i), pos.getZ(i)));
  }
  geo.computeVertexNormals();

  const norm = geo.attributes.normal as THREE.BufferAttribute;
  const colors = new Float32Array(pos.count * 3);
  const c = new THREE.Color();
  // Balanced mid-tone tints so vertexColors * forestFloorMap stay crisp and readable under moonlight!
  const cMoss = new THREE.Color('#749474');
  const cLoam = new THREE.Color('#8c7f6c');
  const cCliff = new THREE.Color('#6c7c8e');
  const cRavine = new THREE.Color('#42596b');

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const slope = 1 - Math.max(0, norm.getY(i));
    const grain = fbm2(x * 0.06, z * 0.06, 2) * 0.08;

    c.copy(cMoss);
    if (y < 18) {
      c.lerp(cRavine, Math.min(1, (18 - y) / 22));
    } else if (y > 38) {
      c.lerp(cLoam, Math.min(1, (y - 38) / 22));
    }
    if (slope > 0.14) {
      c.lerp(cCliff, Math.min(1, (slope - 0.14) / 0.30));
    }
    c.offsetHSL(0, 0, grain * 0.35);
    colors[i * 3] = c.r;
    colors[i * 3 + 1] = c.g;
    colors[i * 3 + 2] = c.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

  const tex = createShadowForestTextures(maxAniso);
  const mat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    vertexColors: true,
    map: tex.forestFloorMap,
    bumpMap: tex.forestFloorBump,
    bumpScale: 0.2,
    roughness: 0.92,
    metalness: 0.04,
    side: THREE.DoubleSide,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'shadow_forest_terrain';
  mesh.receiveShadow = !isSoftwareGl;
  return { mesh, geo, mat, texDispose: tex.dispose };
}

/** Composite Gothic Mossy Stone Archway (multi-part: plinths, piers, lintel, voussoirs, moss cap). */
function addStoneArch(
  parent: THREE.Group,
  s: ShadowForestStructureDef,
  mats: SFMatLib
): void {
  const g = new THREE.Group();
  g.position.set(s.x, s.y, s.z);
  g.rotation.y = s.rotY;

  const openHalfZ = Math.min(3.8, s.depth * 0.28);
  const pierD = Math.max(2.2, (s.depth - openHalfZ * 2) * 0.5);
  const pierH = s.height * 0.72;
  const thickX = Math.max(3.0, s.width);

  for (const side of [-1, 1] as const) {
    const pz = side * (openHalfZ + pierD * 0.5);
    const plinth = new THREE.Mesh(makeWorldTiledBox(thickX + 0.8, 1.4, pierD + 0.8, 3.6), mats.slate);
    plinth.position.set(0, 0.7, pz);
    g.add(plinth);
    const pier = new THREE.Mesh(makeWorldTiledBox(thickX, pierH, pierD, 3.8), mats.mossStone);
    pier.position.set(0, pierH * 0.5, pz);
    pier.receiveShadow = true;
    g.add(pier);
    const rib = new THREE.Mesh(makeWorldTiledBox(thickX + 0.5, pierH * 0.82, 0.7, 3.6), mats.slate);
    rib.position.set(0, pierH * 0.42, pz - side * (pierD * 0.5 - 0.3));
    g.add(rib);
    const corn = new THREE.Mesh(makeWorldTiledBox(thickX + 1.0, 0.9, pierD + 0.9, 3.6), mats.slate);
    corn.position.set(0, pierH + 0.2, pz);
    g.add(corn);
    const moss = new THREE.Mesh(new THREE.BoxGeometry(thickX * 0.9, 0.35, pierD * 0.9), mats.mossCap);
    moss.position.set(0, pierH + 0.78, pz);
    g.add(moss);
  }

  const lintelY = pierH + 1.2;
  const lintel = new THREE.Mesh(makeWorldTiledBox(thickX + 0.4, 2.2, s.depth * 0.92, 3.8), mats.mossStone);
  lintel.position.set(0, lintelY, 0);
  g.add(lintel);

  const keystone = new THREE.Mesh(makeWorldTiledBox(thickX + 0.9, 2.6, 2.1, 3.2), mats.slate);
  keystone.position.set(0, lintelY + 0.4, 0);
  g.add(keystone);

  const mossTop = new THREE.Mesh(new THREE.BoxGeometry(thickX * 0.95, 0.45, s.depth * 0.85), mats.mossCap);
  mossTop.position.set(0, lintelY + 1.32, 0);
  g.add(mossTop);

  for (const side of [-1, 1] as const) {
    const corb = new THREE.Mesh(makeWorldTiledBox(thickX * 0.9, 1.4, 2.2, 3.4), mats.slate);
    corb.position.set(0, pierH - 0.4, side * (openHalfZ - 0.55));
    corb.rotation.x = side * 0.52;
    g.add(corb);
  }

  parent.add(g);
}

/** Composite Colossal Fallen Ancient Tree Bridge (120m long trunk + giant roots + broken limbs!). */
function buildFallenTreeBridge(parent: THREE.Group, mats: SFMatLib): void {
  const g = new THREE.Group();
  g.name = 'colossal_fallen_tree_bridge';

  // Exact spline matching walkable collision segments:
  // (896,34.0,26) -> (934,37.8,26) -> (963,40.5,26) -> (975,40.6,26) -> (1008,45.0,26)
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(890, 32.0, 26),
    new THREE.Vector3(900, 32.4, 26),
    new THREE.Vector3(934, 35.9, 26),
    new THREE.Vector3(963, 39.0, 26),
    new THREE.Vector3(975, 38.8, 26),
    new THREE.Vector3(1008, 43.2, 26),
    new THREE.Vector3(1018, 43.6, 26),
  ]);

  const segs = 36;
  const radSegs = 12;
  const trunkGeo = new THREE.TubeGeometry(curve, segs, 1.0, radSegs, false);
  const pos = trunkGeo.attributes.position as THREE.BufferAttribute;
  // Taper thickness organically: wide root base (2.7m) -> narrow spine (1.55m) -> knot bulge -> east crown (2.1m)
  const tmpPt = new THREE.Vector3();
  const v = new THREE.Vector3();
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    curve.getPointAt(t, tmpPt);
    let r = 2.6 - t * 0.7;
    if (t > 0.34 && t < 0.56) {
      // dramatic taper under the narrow bark balance spine!
      const k = Math.sin(((t - 0.34) / 0.22) * Math.PI);
      r -= k * 0.85;
    } else if (t >= 0.56 && t <= 0.68) {
      r += 0.45; // gnarly branch knot rest bulge
    }
    for (let j = 0; j <= radSegs; j++) {
      const idx = i * (radSegs + 1) + j;
      v.fromBufferAttribute(pos, idx).sub(tmpPt);
      const ridge = 1 + Math.sin(j * 2.1 + t * 18) * 0.09;
      v.multiplyScalar(r * ridge);
      // Flatten top slightly so walking surface feels broad, believable & grounded
      if (v.y > 0.35 * r) v.y *= 0.82;
      pos.setXYZ(idx, tmpPt.x + v.x, tmpPt.y + v.y, tmpPt.z + v.z);
    }
  }
  trunkGeo.computeVertexNormals();
  const trunk = new THREE.Mesh(trunkGeo, mats.bark);
  trunk.receiveShadow = true;
  g.add(trunk);

  // Moss carpet crest strips hugging the flattened upper walkable spine
  const mossPoints = [
    { x: 912, y: 34.72, z: 26, len: 24, w: 2.2, pitch: 0.1 },
    { x: 948, y: 38.48, z: 26, len: 25, w: 1.05, pitch: 0.09 },
    { x: 969, y: 40.32, z: 26, len: 11, w: 2.4, pitch: 0.01 },
    { x: 991, y: 42.15, z: 26, len: 28, w: 2.0, pitch: 0.13 },
  ];
  for (const mp of mossPoints) {
    const strip = new THREE.Mesh(new THREE.BoxGeometry(mp.len, 0.12, mp.w), mats.mossCap);
    strip.position.set(mp.x, mp.y, mp.z);
    strip.rotation.z = mp.pitch;
    g.add(strip);
  }

  // Giant splayed West Cliff Root-Ball clasping downward into the abyss rim
  const rootDefs = [
    { dx: -6, dy: -6, dz: -5.5, r: 0.9 },
    { dx: -4, dy: -8, dz: 5.5, r: 0.95 },
    { dx: 3, dy: -11, dz: -6.2, r: 0.85 },
    { dx: 5, dy: -12, dz: 6.4, r: 0.8 },
    { dx: -5.5, dy: -5.5, dz: -4.6, r: 0.72 },
    { dx: -5.0, dy: -6.2, dz: 4.9, r: 0.7 },
    { dx: 0, dy: -14, dz: -2.0, r: 1.1 },
    { dx: 2, dy: -15, dz: 2.5, r: 1.0 },
  ];
  for (const rd of rootDefs) {
    const rootCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(899, 32.8, 26),
      new THREE.Vector3(899 + rd.dx * 0.55, 32.8 + rd.dy * 0.45, 26 + rd.dz * 0.6),
      new THREE.Vector3(899 + rd.dx, 32.8 + rd.dy, 26 + rd.dz),
    ]);
    const rg = new THREE.TubeGeometry(rootCurve, 8, rd.r * 0.68, 7, false);
    g.add(new THREE.Mesh(rg, mats.bark));
  }

  // East Cliff anchoring root claws
  for (let i = 0; i < 6; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const ec = new THREE.CatmullRomCurve3([
      new THREE.Vector3(1004, 43.2, 26),
      new THREE.Vector3(1009 + (i % 3) * 2.5, 42.0 - i * 1.4, 26 + side * (3.2 + (i % 3) * 1.8)),
      new THREE.Vector3(1013 + (i % 3) * 3.0, 38.5 - i * 2.0, 26 + side * (5.2 + (i % 3) * 2.2)),
    ]);
    g.add(new THREE.Mesh(new THREE.TubeGeometry(ec, 8, 0.55, 6, false), mats.bark));
  }

  // Broken massive limbs & dead overhanging branches (including obstacle branch at x=968.5!)
  const branchSpecs = [
    { x: 922, y: 36.2, z: 26, len: 9.5, dz: -5.5, dy: 4.5, r: 0.45 },
    { x: 928, y: 35.8, z: 26, len: 8.5, dz: 6.2, dy: -3.2, r: 0.42 },
    { x: 968.5, y: 41.2, z: 26, len: 3.4, dz: 0.0, dy: 0.55, r: 0.52, isCross: true },
    { x: 984, y: 48.2, z: 26, len: 10.5, dz: -6.8, dy: 1.5, r: 0.48 }, // holds hanging rope!
    { x: 984, y: 49.0, z: 20.5, len: 6.0, dz: 5.5, dy: -0.6, r: 0.35 },
    { x: 952, y: 37.8, z: 26, len: 7.5, dz: 5.8, dy: -2.8, r: 0.38 },
  ];
  for (const br of branchSpecs) {
    if (br.isCross) {
      const log = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.56, 3.6, 8), mats.bark);
      log.position.set(br.x, br.y, br.z);
      log.rotation.x = Math.PI / 2;
      g.add(log);
    } else {
      const bc = new THREE.CatmullRomCurve3([
        new THREE.Vector3(br.x, br.y, br.z),
        new THREE.Vector3(br.x + br.len * 0.45, br.y + br.dy * 0.65, br.z + br.dz * 0.55),
        new THREE.Vector3(br.x + br.len * 0.85, br.y + br.dy, br.z + br.dz),
      ]);
      g.add(new THREE.Mesh(new THREE.TubeGeometry(bc, 8, br.r, 6, false), mats.bark));
    }
  }

  // Hanging chasm vines dangling straight down beneath the giant log into the mist
  for (let x = 906; x <= 998; x += 8) {
    const t = (x - 896) / 112;
    const baseY = 32.0 + t * 11.2;
    const vh = 7 + ((x * 5) % 9);
    const vine = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.04, vh, 5), mats.ropeMat);
    vine.position.set(x, baseY - vh * 0.5, 26 + ((x % 3) - 1) * 1.4);
    g.add(vine);
  }

  parent.add(g);
}

/** Build live 3D meshes synced directly to every SF-2 HazardInstance. */
function buildHazardVisuals(
  hazards: ShadowForestHazardSystem,
  parent: THREE.Group,
  mats: SFMatLib
): AnimatedTrapVisual[] {
  const visuals: AnimatedTrapVisual[] = [];

  for (const inst of hazards.instances) {
    const d = inst.def;
    const root = new THREE.Group();
    root.name = `sf_hz_vis_${d.id}`;
    root.position.set(inst.x, inst.y, inst.z);

    const vis: AnimatedTrapVisual = { id: d.id, root, baseY: inst.y };

    if (d.type === 'blade_cutter') {
      const he = d.bladeHalfExtents;
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.5, 8), mats.darkIron);
      // CylinderGeometry default axis is Y (disc in XZ = horizontal). Rotate Z for vertical saws.
      if (d.orientation === 'vertical') hub.rotation.z = Math.PI / 2;
      root.add(hub);
      const blade = new THREE.Mesh(new THREE.CylinderGeometry(Math.max(he.x, he.z, he.y), Math.max(he.x, he.z, he.y), 0.14, 14), mats.bladeSteel);
      if (d.orientation === 'vertical') blade.rotation.z = Math.PI / 2;
      root.add(blade);
      vis.spinMesh = blade;

      // Subtle guide rail slot on ground/wall for honest telegraphing (Refs #10, #23)
      const railLen = d.travelDistance + 0.8;
      const rail = new THREE.Mesh(
        new THREE.BoxGeometry(
          Math.abs(d.axis.x) > 0.5 ? railLen : 0.25,
          Math.abs(d.axis.y) > 0.5 ? railLen : 0.14,
          Math.abs(d.axis.z) > 0.5 ? railLen : 0.25
        ),
        mats.darkIron
      );
      rail.position.set(
        d.position.x + d.axis.x * d.travelDistance * 0.5,
        d.position.y + d.axis.y * d.travelDistance * 0.5 - (d.orientation === 'horizontal' ? 0.95 : 0),
        d.position.z + d.axis.z * d.travelDistance * 0.5
      );
      parent.add(rail);
    } else if (d.type === 'pendulum') {
      root.position.set(d.position.x, d.position.y, d.position.z);
      const pivot = new THREE.Group();
      const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, d.armLength, 7), mats.darkIron);
      arm.position.set(0, -d.armLength * 0.5, 0);
      pivot.add(arm);
      const axeBlade = new THREE.Mesh(new THREE.CylinderGeometry(d.bobRadius * 1.45, d.bobRadius * 1.45, 0.18, 12), mats.bladeSteel);
      axeBlade.position.set(0, -d.armLength, 0);
      if (d.swingAxis === 'x') axeBlade.rotation.x = Math.PI / 2;
      else axeBlade.rotation.z = Math.PI / 2;
      pivot.add(axeBlade);
      const rim = new THREE.Mesh(new THREE.BoxGeometry(0.32, d.bobHalfHeight * 1.6, 0.32), mats.darkIron);
      rim.position.set(0, -d.armLength, 0);
      pivot.add(rim);
      root.add(pivot);
      vis.swingPivot = pivot;
    } else if (d.type === 'floor_spikes') {
      const grate = new THREE.Mesh(
        new THREE.BoxGeometry(d.footprintHalfExtents.x * 2, 0.12, d.footprintHalfExtents.z * 2),
        mats.darkIron
      );
      grate.position.y = 0.02;
      root.add(grate);
      const sg = new THREE.Group();
      const spikeGeo = new THREE.ConeGeometry(0.11, d.spikeHeight, 5);
      for (const sx of [-0.75, 0, 0.75]) {
        for (const sz of [-0.75, 0, 0.75]) {
          const sp = new THREE.Mesh(spikeGeo, mats.bladeSteel);
          sp.position.set(sx, d.spikeHeight * 0.5 - d.spikeHeight, sz);
          sg.add(sp);
        }
      }
      root.add(sg);
      vis.spikeGroup = sg;
    } else if (d.type === 'rolling_hazard') {
      const log = new THREE.Mesh(new THREE.CylinderGeometry(d.radius, d.radius, d.halfWidth * 2, 12), mats.bark);
      log.rotation.x = Math.PI / 2;
      root.add(log);
      vis.spinMesh = log;
    } else if (d.type === 'crusher') {
      const he = d.blockHalfExtents;
      const block = new THREE.Mesh(new THREE.BoxGeometry(he.x * 2, he.y * 2, he.z * 2), mats.mossStone);
      root.add(block);
      const face = new THREE.Mesh(new THREE.BoxGeometry(he.x * 2 + 0.12, he.y * 1.85, 0.24), mats.darkIron);
      face.position.set(0, 0, he.z);
      root.add(face);
    } else if (d.type === 'platform') {
      const he = d.halfExtents;
      const slabMat = d.variant === 'collapsing_ledge' ? mats.ancientWood : mats.slate;
      const slab = new THREE.Mesh(new THREE.BoxGeometry(he.x * 2, he.y * 2, he.z * 2), slabMat);
      root.add(slab);
      const trim = new THREE.Mesh(new THREE.BoxGeometry(he.x * 2 + 0.15, he.y * 0.7, he.z * 2 + 0.15), mats.darkIron);
      trim.position.y = -he.y * 0.5;
      root.add(trim);
    } else if (d.type === 'mechanical_gate') {
      const he = d.halfExtents;
      const frameTop = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.9, he.z * 2 + 0.8), mats.darkIron);
      frameTop.position.set(d.position.x, d.position.y + he.y + 0.6, d.position.z);
      parent.add(frameTop);
      const bars = new THREE.Group();
      const barGeo = new THREE.CylinderGeometry(0.08, 0.08, he.y * 2, 6);
      for (let z = -he.z + 0.35; z <= he.z - 0.35; z += 0.58) {
        const bar = new THREE.Mesh(barGeo, mats.darkIron);
        bar.position.set(0, 0, z);
        bars.add(bar);
      }
      const cross = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.26, he.z * 2), mats.darkIron);
      bars.add(cross);
      root.add(bars);
    }

    parent.add(root);
    visuals.push(vis);
  }

  return visuals;
}

export function buildShadowForestWorld(isSoftwareGl: boolean, maxAniso: number): ShadowForestWorldHandle {
  const group = new THREE.Group();
  group.name = 'aurelion_shadow_forest_sf4';

  const mats = makeMatLib(maxAniso);
  const terrain = buildTerrainMesh(maxAniso, isSoftwareGl);
  group.add(terrain.mesh);

  const deckGroup = new THREE.Group();
  deckGroup.name = 'sf_platforms';
  const archGroup = new THREE.Group();
  archGroup.name = 'sf_architecture';
  const parkourGroup = new THREE.Group();
  parkourGroup.name = 'sf_parkour_props';
  const floraGroup = new THREE.Group();
  floraGroup.name = 'sf_flora';
  const fxGroup = new THREE.Group();
  fxGroup.name = 'sf_atmosphere_fx';
  const trapGroup = new THREE.Group();
  trapGroup.name = 'sf_hazards';

  group.add(deckGroup, archGroup, parkourGroup, floraGroup, fxGroup, trapGroup);

  const banners: AnimatedBanner[] = [];
  const flames: AnimatedFlame[] = [];

  // 1. Walkable Decks, Stone Viaducts, Beams & Stairs
  for (const p of SHADOW_FOREST_PLATFORMS) {
    if (p.skipMesh) continue;
    const w = p.maxX - p.minX;
    const d = p.maxZ - p.minZ;
    const cx = (p.minX + p.maxX) * 0.5;
    const cz = (p.minZ + p.maxZ) * 0.5;
    const thick = p.thickness ?? 1.8;
    const mat =
      p.surface === 'wood' ? mats.ancientWood :
      p.surface === 'dirt' ? mats.dirt :
      p.surface === 'slate' ? mats.slate :
      p.surface === 'wet_rock' ? mats.wetRock :
      mats.mossStone;

    const tile = p.surface === 'wood' ? 3.2 : 4.2;
    if (p.rampAxis && p.startHeight !== undefined && p.endHeight !== undefined) {
      const sh = p.startHeight;
      const eh = p.endHeight;
      const dy = eh - sh;
      const run = p.rampAxis === 'x' ? w : d;
      const len = Math.hypot(run, dy);
      const ang = Math.atan2(dy, run);
      const mesh = new THREE.Mesh(
        makeWorldTiledBox(
          p.rampAxis === 'x' ? len : w,
          thick,
          p.rampAxis === 'z' ? len : d,
          tile
        ),
        mat
      );
      mesh.position.set(cx, (sh + eh) * 0.5 - thick * 0.5, cz);
      if (p.rampAxis === 'x') mesh.rotation.z = ang;
      else mesh.rotation.x = -ang;
      mesh.receiveShadow = !isSoftwareGl;
      deckGroup.add(mesh);
    } else {
      const mesh = new THREE.Mesh(makeWorldTiledBox(w, thick, d, tile), mat);
      mesh.position.set(cx, p.height - thick * 0.5, cz);
      mesh.receiveShadow = !isSoftwareGl;
      deckGroup.add(mesh);

      if (p.surface === 'moss_stone' && !p.isInterior && w >= 6) {
        const mossTrim = new THREE.Mesh(new THREE.BoxGeometry(w, 0.14, 0.55), mats.mossCap);
        mossTrim.position.set(cx, p.height + 0.04, p.minZ + 0.25);
        deckGroup.add(mossTrim);
      }
    }
  }

  // 2. Signature Fallen Tree Bridge (Location 4!)
  buildFallenTreeBridge(archGroup, mats);

  // 3. Composite Architecture Across All 5 Locations
  for (const s of SHADOW_FOREST_STRUCTURES) {
    if (s.kind === 'stone_arch') {
      addStoneArch(archGroup, s, mats);
    } else if (s.kind === 'gatehouse_twin') {
      addStoneArch(archGroup, s, mats);
      // Add twin soaring gothic spires flanking the Hunter's Ruins entrance
      for (const side of [-1, 1] as const) {
        const spireBase = new THREE.Mesh(new THREE.BoxGeometry(6.8, s.height, 5.2), mats.mossStone);
        spireBase.position.set(s.x, s.y + s.height * 0.5, s.z + side * 7.2);
        archGroup.add(spireBase);
        const roof = new THREE.Mesh(new THREE.ConeGeometry(4.2, 8.5, 4), mats.slate);
        roof.position.set(s.x, s.y + s.height + 4.2, s.z + side * 7.2);
        roof.rotation.y = Math.PI / 4;
        archGroup.add(roof);
      }
    } else if (s.kind === 'gothic_tower') {
      // Hollow Bell Tower shell with corner buttresses, arched openings, pitched spire & crossbeam!
      const h = s.height;
      const hw = s.width * 0.5;
      const hd = s.depth * 0.5;
      for (const cx of [-hw + 1.1, hw - 1.1]) {
        for (const cz of [-hd + 1.1, hd - 1.1]) {
          const pier = new THREE.Mesh(new THREE.BoxGeometry(2.6, h, 2.6), mats.mossStone);
          pier.position.set(s.x + cx, s.y + h * 0.5, s.z + cz);
          archGroup.add(pier);
          const cap = new THREE.Mesh(new THREE.ConeGeometry(1.8, 3.8, 4), mats.slate);
          cap.position.set(s.x + cx, s.y + h + 1.9, s.z + cz);
          cap.rotation.y = Math.PI / 4;
          archGroup.add(cap);
        }
      }
      // Crown battlement ring
      const crown = new THREE.Mesh(new THREE.BoxGeometry(s.width + 1.2, 2.2, s.depth + 1.2), mats.slate);
      crown.position.set(s.x, s.y + h - 0.8, s.z);
      archGroup.add(crown);
      // Giant bronze-iron silent bell hanging overhead
      const bell = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 2.1, 2.8, 12), mats.darkIron);
      bell.position.set(s.x, s.y + h - 5.2, s.z);
      archGroup.add(bell);
    } else if (s.kind === 'collapsed_tower') {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(s.width * 0.45, s.width * 0.52, s.height, 8), mats.mossStone);
      m.position.set(s.x, s.y + s.height * 0.5, s.z);
      archGroup.add(m);
      const top = new THREE.Mesh(new THREE.BoxGeometry(s.width * 0.72, 2.8, s.width * 0.72), mats.slate);
      top.position.set(s.x - 0.8, s.y + s.height - 0.6, s.z + 0.6);
      top.rotation.z = 0.22;
      archGroup.add(top);
    } else if (s.kind === 'crypt_corridor') {
      // Enclosed narrow Trap Gauntlet Hall (Refs #10, #13, #16/#23!) with overhead ceiling & light slits
      const segLen = 48;
      const wallH = s.height;
      const roof = new THREE.Mesh(makeWorldTiledBox(segLen, 1.4, s.depth, 4.0), mats.slate);
      roof.position.set(s.x, s.y + wallH - 0.5, s.z);
      archGroup.add(roof);
      const n1 = new THREE.Mesh(makeWorldTiledBox(30, wallH, 1.2, 4.0), mats.mossStone);
      n1.position.set(1121, s.y + wallH * 0.5, 20.8);
      const n2 = new THREE.Mesh(makeWorldTiledBox(13, wallH, 1.2, 4.0), mats.mossStone);
      n2.position.set(1147.5, s.y + wallH * 0.5, 20.8);
      const s1 = new THREE.Mesh(makeWorldTiledBox(12, wallH, 1.2, 4.0), mats.mossStone);
      s1.position.set(1112, s.y + wallH * 0.5, 27.2);
      const s2 = new THREE.Mesh(makeWorldTiledBox(31, wallH, 1.2, 4.0), mats.mossStone);
      s2.position.set(1138.5, s.y + wallH * 0.5, 27.2);
      archGroup.add(n1, n2, s1, s2);
      for (let x = 1108; x <= 1152; x += 6) {
        const rib = new THREE.Mesh(makeWorldTiledBox(0.85, wallH, 0.9, 3.6), mats.slate);
        rib.position.set(x, s.y + wallH * 0.5, 21.6);
        const ribS = new THREE.Mesh(makeWorldTiledBox(0.85, wallH, 0.9, 3.6), mats.slate);
        ribS.position.set(x, s.y + wallH * 0.5, 26.4);
        const beam = new THREE.Mesh(makeWorldTiledBox(0.85, 0.95, s.depth - 0.4, 3.6), mats.slate);
        beam.position.set(x, s.y + wallH - 1.15, s.z);
        archGroup.add(rib, ribS, beam);
      }
    } else if (s.kind === 'waterfall_cliff') {
      // Dramatic cliff backing + foaming translucent waterfall sheet + pool mist!
      const cliff = new THREE.Mesh(makeWorldTiledBox(s.width, s.height, s.depth, 5.5), mats.wetRock);
      cliff.position.set(s.x, s.y + s.height * 0.5, s.z);
      archGroup.add(cliff);
      const wf = new THREE.Mesh(new THREE.PlaneGeometry(s.width * 0.45, s.height * 0.92), mats.waterfallMat);
      wf.position.set(s.x, s.y + s.height * 0.48, s.z + s.depth * 0.5 + 0.4);
      fxGroup.add(wf);
      const wfPool = new THREE.Mesh(new THREE.PlaneGeometry(42, 22), mats.waterMat);
      wfPool.rotation.x = -Math.PI / 2;
      wfPool.position.set(s.x, 4.1, s.z + 18);
      fxGroup.add(wfPool);
    } else if (s.kind === 'puzzle_chamber_shell') {
      // Reserved hollow architectural space for future puzzles (ZERO interactive puzzle props!)
      const wWall = new THREE.Mesh(makeWorldTiledBox(1.2, s.height, s.depth, 4.0), mats.mossStone);
      wWall.position.set(s.x - s.width * 0.5, s.y + s.height * 0.5, s.z);
      const eWall = new THREE.Mesh(makeWorldTiledBox(1.2, s.height, s.depth, 4.0), mats.mossStone);
      eWall.position.set(s.x + s.width * 0.5, s.y + s.height * 0.5, s.z);
      const nWall = new THREE.Mesh(makeWorldTiledBox(s.width, s.height, 1.2, 4.0), mats.mossStone);
      nWall.position.set(s.x, s.y + s.height * 0.5, s.z - s.depth * 0.5);
      const dais = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 4.8, 0.55, 8), mats.slate);
      dais.position.set(s.x, s.y + 0.25, s.z);
      archGroup.add(wWall, eWall, nWall, dais);
    } else if (s.kind === 'iron_gate_frame') {
      addStoneArch(archGroup, s, mats);
      // Massive closed wrought-iron SF-5 Frontier boundary gate
      for (let z = -3.6; z <= 3.6; z += 0.68) {
        const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 10.2, 6), mats.darkIron);
        bar.position.set(s.x, s.y + 5.1, s.z + z);
        archGroup.add(bar);
      }
      for (const yOff of [2.4, 5.2, 8.0]) {
        const cross = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.35, 7.6), mats.darkIron);
        cross.position.set(s.x, s.y + yOff, s.z);
        archGroup.add(cross);
      }
    } else {
      const m = new THREE.Mesh(makeWorldTiledBox(s.width, s.height, s.depth, 4.0), mats.mossStone);
      m.position.set(s.x, s.y + s.height * 0.5, s.z);
      m.receiveShadow = !isSoftwareGl;
      archGroup.add(m);
      const cap = new THREE.Mesh(new THREE.BoxGeometry(s.width + 0.4, 0.5, s.depth + 0.4), mats.mossCap);
      cap.position.set(s.x, s.y + s.height + 0.2, s.z);
      archGroup.add(cap);
    }
  }

  // Flooded mossy corner basin inside Hunter's Ruins Courtyard (Refs #20/#22!)
  const hrBasin = new THREE.Mesh(new THREE.PlaneGeometry(11.5, 9.5), mats.waterMat);
  hrBasin.rotation.x = -Math.PI / 2;
  hrBasin.position.set(1096, 45.08, 30.5);
  fxGroup.add(hrBasin);

  // Subtle steel-blue ravine mist sheets floating in deep chasms (Laringa's Trail & Fallen Tree Bridge)
  const chasmMistMat = new THREE.MeshBasicMaterial({
    color: 0x3b5369,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
  });
  const ltMist = new THREE.Mesh(new THREE.PlaneGeometry(170, 68), chasmMistMat);
  ltMist.rotation.x = -Math.PI / 2;
  ltMist.position.set(600, 8.2, 30);
  const ftMist = new THREE.Mesh(new THREE.PlaneGeometry(126, 78), chasmMistMat);
  ftMist.rotation.x = -Math.PI / 2;
  ftMist.position.set(952, 2.2, 26);
  fxGroup.add(ltMist, ftMist);

  // Courtyard & Bell-Tower cylindrical pillars matching SHADOW_FOREST_CYLINDER_COLLIDERS
  for (const col of SHADOW_FOREST_CYLINDER_COLLIDERS) {
    const ch = col.maxY - col.minY;
    const pil = new THREE.Mesh(new THREE.CylinderGeometry(col.radius, col.radius * 1.08, ch, 10), mats.mossStone);
    pil.position.set(col.x, col.minY + ch * 0.5, col.z);
    archGroup.add(pil);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(col.radius * 2.4, 0.55, col.radius * 2.4), mats.slate);
    cap.position.set(col.x, col.maxY + 0.1, col.z);
    archGroup.add(cap);
  }

  // Progression Gate visual walls
  for (const gate of SHADOW_FOREST_GATES) {
    if (gate.isPermanentSeal) continue; // rendered by iron_gate_frame
    const gw = gate.maxX - gate.minX;
    const gh = gate.maxY - gate.minY;
    const gd = gate.maxZ - gate.minZ;
    const m = new THREE.Mesh(new THREE.BoxGeometry(gw, gh, gd), mats.mossStone);
    m.position.set((gate.minX + gate.maxX) * 0.5, (gate.minY + gate.maxY) * 0.5, (gate.minZ + gate.maxZ) * 0.5);
    archGroup.add(m);
  }

  // 4. Physical Parkour Props (1:1 aligned to SHADOW_FOREST_PARKOUR_ANCHORS!)
  for (const a of SHADOW_FOREST_PARKOUR_ANCHORS) {
    if (a.kind === 'rope') {
      const topY = Math.max(a.y1, a.y2);
      const botY = Math.min(a.y1, a.y2);
      const len = Math.max(0.8, topY - botY);
      const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, len, 6), mats.ropeMat);
      rope.position.set(a.x1, botY + len * 0.5, a.z1);
      parkourGroup.add(rope);
    } else if (a.kind === 'chain') {
      const topY = Math.max(a.y1, a.y2);
      const botY = Math.min(a.y1, a.y2);
      const segs = a.chainSegments ?? 10;
      const step = (topY - botY) / segs;
      for (let i = 0; i < segs; i++) {
        const link = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.055, 6, 10), mats.darkIron);
        link.position.set(a.x1, botY + (i + 0.5) * step, a.z1);
        link.rotation.y = (i % 2) * (Math.PI / 2);
        parkourGroup.add(link);
      }
    } else if (a.kind === 'pole') {
      const len = Math.hypot(a.x2 - a.x1, a.z2 - a.z1);
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, Math.max(1.2, len), 8), mats.darkIron);
      pole.position.set((a.x1 + a.x2) * 0.5, a.y1, (a.z1 + a.z2) * 0.5);
      if (Math.abs(a.z2 - a.z1) > Math.abs(a.x2 - a.x1)) pole.rotation.x = Math.PI / 2;
      else pole.rotation.z = Math.PI / 2;
      parkourGroup.add(pole);
    } else if (a.kind === 'vaultable') {
      const len = Math.hypot(a.x2 - a.x1, a.z2 - a.z1);
      const box = new THREE.Mesh(
        new THREE.BoxGeometry(
          Math.abs(a.z2 - a.z1) > 0.4 ? 0.72 : len,
          0.95,
          Math.abs(a.z2 - a.z1) > 0.4 ? len : 0.72
        ),
        a.surface === 'wood' ? mats.ancientWood : mats.mossStone
      );
      box.position.set((a.x1 + a.x2) * 0.5, a.y1 - 0.48, (a.z1 + a.z2) * 0.5);
      parkourGroup.add(box);
    } else if (a.kind === 'pillar' && !a.id.startsWith('sf_pillar_hr_bt')) {
      const pil = new THREE.Mesh(new THREE.CylinderGeometry(a.radiusOrWidth * 0.9, a.radiusOrWidth, a.height, 8), mats.mossStone);
      pil.position.set(a.x1, a.y1 + a.height * 0.5, a.z1);
      parkourGroup.add(pil);
    } else if (a.kind === 'handhold' || a.kind === 'crack' || a.kind === 'tool_surface') {
      // Subtle visual stone/lichen/iron grip bands so climbables are genuinely readable!
      const len = Math.max(0.9, Math.hypot(a.x2 - a.x1, a.z2 - a.z1));
      const holdMat = a.kind === 'tool_surface' ? mats.slate : mats.mossCap;
      for (let i = 0; i < 4; i++) {
        const t = i / 3;
        const hx = a.x1 + (a.x2 - a.x1) * t;
        const hy = a.y1 + (a.y2 - a.y1) * t;
        const hz = a.z1 + (a.z2 - a.z1) * t;
        const grip = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.24, 0.35), holdMat);
        grip.position.set(hx + a.normalX * 0.14, hy + 0.1, hz + a.normalZ * 0.14);
        if (Math.abs(a.normalX) > 0.5) grip.rotation.y = Math.PI / 2;
        if (len > 0) parkourGroup.add(grip);
      }
    }
  }

  // 5. Banners (strictly distinguishing decorative vs traversal-enabled!)
  for (let i = 0; i < SHADOW_FOREST_BANNERS.length; i++) {
    const b = SHADOW_FOREST_BANNERS[i];
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, b.width + 0.4, 6), mats.darkIron);
    rod.position.set(b.x, b.y, b.z);
    rod.rotation.set(0, b.rotY, Math.PI / 2);
    parkourGroup.add(rod);

    const clothGeo = new THREE.PlaneGeometry(b.width, b.height, 1, 2);
    clothGeo.translate(0, -b.height * 0.5, 0);
    const cloth = new THREE.Mesh(clothGeo, b.color === 'crimson' ? mats.crimsonCloth : mats.tatteredCloth);
    cloth.position.set(b.x, b.y, b.z);
    cloth.rotation.y = b.rotY;
    parkourGroup.add(cloth);
    banners.push({ mesh: cloth, baseRotX: 0, phase: i * 1.15 });
  }

  // 6. Instanced Twisted Forest Trees & 2-Tier Canopy Foliage (grounded deep into slopes!)
  const treeCount = SHADOW_FOREST_TREES.length;
  const trunkGeo = new THREE.CylinderGeometry(0.38, 1.05, 16.5, 7);
  trunkGeo.translate(0, 6.2, 0); // extends down to -2.05m so trunks anchor firmly on slopes
  const canopyLowGeo = new THREE.ConeGeometry(4.8, 9.5, 7);
  canopyLowGeo.translate(0, 11.4, 0);
  const canopyTopGeo = new THREE.ConeGeometry(3.4, 9.8, 7);
  canopyTopGeo.translate(0, 16.2, 0);

  const trunkIM = new THREE.InstancedMesh(trunkGeo, mats.bark, treeCount);
  const canopyLowIM = new THREE.InstancedMesh(canopyLowGeo, mats.foliageDark, treeCount);
  const canopyTopIM = new THREE.InstancedMesh(canopyTopGeo, mats.foliageDark, treeCount);
  const dummy = new THREE.Object3D();
  const tint = new THREE.Color();

  for (let i = 0; i < treeCount; i++) {
    const tr = SHADOW_FOREST_TREES[i];
    dummy.position.set(tr.x, tr.y, tr.z);
    dummy.rotation.set(tr.lean, tr.rotY, tr.lean * 0.5);
    const hScale = tr.variant === 'ancient_pine' ? tr.scale * 1.25 : tr.variant === 'dead_snag' ? tr.scale * 0.92 : tr.scale;
    dummy.scale.set(tr.scale * 0.94, hScale, tr.scale * 0.94);
    dummy.updateMatrix();
    trunkIM.setMatrixAt(i, dummy.matrix);

    if (tr.variant === 'dead_snag') {
      dummy.scale.setScalar(0.001);
    } else {
      dummy.scale.set(tr.scale * 1.15, hScale * 0.96, tr.scale * 1.15);
    }
    dummy.updateMatrix();
    canopyLowIM.setMatrixAt(i, dummy.matrix);
    canopyTopIM.setMatrixAt(i, dummy.matrix);
    tint.setHSL(0.35 + ((i * 7) % 10) * 0.006, 0.22, 0.85 + ((i * 3) % 5) * 0.06);
    canopyLowIM.setColorAt(i, tint);
    tint.offsetHSL(0, 0, 0.08);
    canopyTopIM.setColorAt(i, tint);
  }
  trunkIM.instanceMatrix.needsUpdate = true;
  canopyLowIM.instanceMatrix.needsUpdate = true;
  canopyTopIM.instanceMatrix.needsUpdate = true;
  if (canopyLowIM.instanceColor) canopyLowIM.instanceColor.needsUpdate = true;
  if (canopyTopIM.instanceColor) canopyTopIM.instanceColor.needsUpdate = true;
  trunkIM.computeBoundingSphere();
  canopyLowIM.computeBoundingSphere();
  canopyTopIM.computeBoundingSphere();
  floraGroup.add(trunkIM, canopyLowIM, canopyTopIM);

  // Subtle volumetric forest god-ray shafts (Refs #1, #22, #24, #25 — zero GPU pass overhead)
  const rayGeo = new THREE.ConeGeometry(4.8, 22, 8, 1, true);
  for (const rx of [396, 476, 598, 730, 774, 838, 956, 1087, 1170]) {
    const rz = rx < 700 ? 30 : rx < 800 ? 14 : rx < 1030 ? 26 : 24;
    const ry = rx < 520 ? 36 : rx < 700 ? 44 : rx < 1030 ? 46 : 56;
    const ray = new THREE.Mesh(rayGeo, mats.godRayMat);
    ray.position.set(rx, ry, rz);
    ray.rotation.z = 0.24;
    fxGroup.add(ray);
  }

  // 7. Lanterns, Braziers & Rune Pillars + Budgeted 6-Light Dynamic Pool!
  for (let i = 0; i < SHADOW_FOREST_LANTERNS.length; i++) {
    const l = SHADOW_FOREST_LANTERNS[i];
    const base = new THREE.Mesh(
      l.kind === 'brazier'
        ? new THREE.CylinderGeometry(0.45, 0.34, 1.35, 7)
        : new THREE.BoxGeometry(0.55, 0.85, 0.55),
      mats.darkIron
    );
    base.position.set(l.x, l.y - 0.65, l.z);
    fxGroup.add(base);

    const isBlue = l.colorHex === 0x5ab8ff;
    const outer = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.72, 6), isBlue ? mats.runeGlowBlue : mats.flameOuter);
    outer.position.set(l.x, l.y + 0.15, l.z);
    const inner = new THREE.Mesh(new THREE.SphereGeometry(0.16, 6, 6), isBlue ? mats.runeGlowBlue : mats.flameInner);
    inner.position.set(l.x, l.y + 0.08, l.z);
    fxGroup.add(outer, inner);
    flames.push({ outer, inner, phase: i * 0.9 });
  }

  const lightDescriptors: WorldLightDescriptor[] = SHADOW_FOREST_LANTERNS.map((l, idx) => ({
    x: l.x,
    y: l.y + 0.35,
    z: l.z,
    color: l.colorHex,
    intensity: l.colorHex === 0x5ab8ff ? 44 : 42,
    distance: 38,
    decay: 1.7,
    phase: idx * 1.3,
    pulseSpeed: 4.5,
    pulseAmp: 0.08,
    region: 'shadowForest',
    maxActiveDist: 95,
  }));

  // 8. SF-2 Live Trap System & Visual Sync
  const hazards = createShadowForestHazardSystem();
  const trapVisuals = buildHazardVisuals(hazards, trapGroup, mats);

  const disposeGeos = (root: THREE.Object3D) => {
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
    hazards,
    sampleWalkableY: sampleShadowForestWalkableY,
    getZoneLabel: getShadowForestZoneName,
    boxColliders: SHADOW_FOREST_BOX_COLLIDERS,
    cylinderColliders: SHADOW_FOREST_CYLINDER_COLLIDERS,
    waypoints: SHADOW_FOREST_WAYPOINTS,
    lightDescriptors,
    update: (time: number, playerX: number, playerY: number, playerZ: number) => {
      // Gentle wind sway on hanging banners
      for (let i = 0; i < banners.length; i++) {
        const b = banners[i];
        b.mesh.rotation.x = b.baseRotX + Math.sin(time * 1.9 + b.phase) * 0.14;
      }
      // Subtle warm brazier flame flicker
      for (let i = 0; i < flames.length; i++) {
        const f = flames[i];
        const flick = 0.88 + Math.sin(time * 7.8 + f.phase) * 0.12;
        f.outer.scale.set(0.95, flick, 0.95);
        f.inner.scale.setScalar(0.9 + Math.cos(time * 10.2 + f.phase) * 0.1);
      }

      void playerY;

      // Synchronize live SF-2 trap meshes 1:1 with authoritative simulation state (culled beyond 110m)
      for (let i = 0; i < trapVisuals.length; i++) {
        const tv = trapVisuals[i];
        const inst = hazards.instances[i];
        if (!inst) continue;
        const dx = inst.x - playerX;
        const dz = inst.z - playerZ;
        if (dx * dx + dz * dz > 110 * 110) {
          tv.root.visible = false;
          continue;
        }
        tv.root.visible = inst.def.type === 'rolling_hazard'
          ? inst.phase !== 'respawning'
          : inst.def.type === 'platform'
            ? inst.phase !== 'collapsed'
            : true;

        if (inst.def.type === 'pendulum' && tv.swingPivot) {
          if (inst.def.swingAxis === 'x') tv.swingPivot.rotation.x = inst.angle;
          else tv.swingPivot.rotation.z = inst.angle;
        } else {
          tv.root.position.set(inst.x, inst.y, inst.z);
          if (inst.def.type === 'blade_cutter' && tv.spinMesh) {
            if (inst.def.orientation === 'horizontal') tv.spinMesh.rotation.y = time * 8.0;
            else tv.spinMesh.rotation.x = time * 8.0;
          } else if (inst.def.type === 'rolling_hazard' && tv.spinMesh) {
            tv.root.visible = inst.phase !== 'respawning';
            tv.spinMesh.rotation.z = -inst.angle;
          } else if (inst.def.type === 'floor_spikes' && tv.spikeGroup) {
            tv.spikeGroup.position.y = inst.spikeExtension;
          } else if (inst.def.type === 'platform') {
            tv.root.visible = inst.phase !== 'collapsed';
            if (inst.phase === 'triggered') {
              tv.root.position.x = inst.x + Math.sin(time * 55) * 0.08;
            }
          }
        }
      }
    },
    dispose: () => {
      terrain.geo.dispose();
      terrain.mat.dispose();
      terrain.texDispose();
      disposeGeos(deckGroup);
      disposeGeos(archGroup);
      disposeGeos(parkourGroup);
      disposeGeos(floraGroup);
      disposeGeos(fxGroup);
      disposeGeos(trapGroup);
      chasmMistMat.dispose();
      mats.dispose();
    },
  };
}
