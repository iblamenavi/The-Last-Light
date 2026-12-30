import * as THREE from 'three';
import type { BoxCollider, CylinderCollider } from '../../types';
import { createSF5HazardSystem, type SF5HazardSystem } from './sf5Hazards';
import {
  SF5_BANNERS,
  SF5_BOX_COLLIDERS,
  SF5_CYLINDER_COLLIDERS,
  SF5_GATES,
  SF5_LANTERNS,
  SF5_PLATFORMS,
  SF5_ROOT_ARCHES,
  SF5_STRUCTURES,
  SF5_TERRAIN_RECT,
  SF5_TREES,
  SF5_VINES,
  SF5_WATER_BASIN,
  sampleSF5Height,
} from './sf5Layout';
import { SF5_PARKOUR_ANCHORS } from './sf5ParkourMap';
import { createSF5Textures, type SF5TextureSet } from './sf5Textures';
import type { SF5StructureDef } from './sf5Types';
import type { WorldLightDescriptor } from '../../regionVisibility';

export interface SF5WorldHandle {
  group: THREE.Group;
  hazards: SF5HazardSystem;
  boxColliders: BoxCollider[];
  cylinderColliders: CylinderCollider[];
  lightDescriptors: WorldLightDescriptor[];
  update: (time: number, playerX: number, playerY: number, playerZ: number) => void;
  dispose: () => void;
}

interface SF5MatLib {
  tex: SF5TextureSet;
  mossStone: THREE.MeshStandardMaterial;
  carvedShrine: THREE.MeshStandardMaterial;
  bark: THREE.MeshStandardMaterial;
  heartwood: THREE.MeshStandardMaterial;
  heartwoodInner: THREE.MeshStandardMaterial;
  rootMat: THREE.MeshStandardMaterial;
  slate: THREE.MeshStandardMaterial;
  wood: THREE.MeshStandardMaterial;
  dirt: THREE.MeshStandardMaterial;
  wetRock: THREE.MeshStandardMaterial;
  darkIron: THREE.MeshStandardMaterial;
  bladeSteel: THREE.MeshStandardMaterial;
  mossCap: THREE.MeshStandardMaterial;
  foliageDark: THREE.MeshStandardMaterial;
  foliageMid: THREE.MeshStandardMaterial;
  vineMat: THREE.MeshStandardMaterial;
  ropeMat: THREE.MeshStandardMaterial;
  bannerCrimson: THREE.MeshStandardMaterial;
  bannerTattered: THREE.MeshStandardMaterial;
  sapGlowEmerald: THREE.MeshBasicMaterial;
  sapGlowCyan: THREE.MeshBasicMaterial;
  warmWindow: THREE.MeshBasicMaterial;
  waterMat: THREE.MeshStandardMaterial;
  waterfallMat: THREE.MeshBasicMaterial;
  godRayMat: THREE.MeshBasicMaterial;
  allMaterials: THREE.Material[];
}

interface AnimatedBanner {
  mesh: THREE.Mesh;
  baseRotZ: number;
  phase: number;
}

interface AnimatedFlame {
  mesh: THREE.Mesh;
  baseScale: number;
  phase: number;
}

interface AnimatedTrapVisual {
  id: string;
  root: THREE.Group;
  spinMesh?: THREE.Object3D;
  spinAxis?: 'x' | 'y' | 'z';
  swingPivot?: THREE.Group;
  swingAxis?: 'x' | 'z';
  spikeGroup?: THREE.Group;
  baseY: number;
}

interface LanternNode {
  x: number;
  y: number;
  z: number;
  color: THREE.Color;
  baseIntensity: number;
  phase: number;
}

/** Generate a box whose UV coordinates tile strictly in world meters so textures never stretch. */
function makeWorldTiledBox(w: number, h: number, d: number, tileMeters = 4.0): THREE.BoxGeometry {
  const geo = new THREE.BoxGeometry(w, h, d);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const nrm = geo.attributes.normal as THREE.BufferAttribute;
  const uv = geo.attributes.uv as THREE.BufferAttribute;
  const inv = 1 / Math.max(0.5, tileMeters);
  for (let i = 0; i < pos.count; i++) {
    const nx = Math.abs(nrm.getX(i));
    const ny = Math.abs(nrm.getY(i));
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    if (ny > 0.5) {
      uv.setXY(i, x * inv, z * inv);
    } else if (nx > 0.5) {
      uv.setXY(i, z * inv, y * inv);
    } else {
      uv.setXY(i, x * inv, y * inv);
    }
  }
  uv.needsUpdate = true;
  return geo;
}

/** Generate an open or closed cylinder with UVs tiled strictly in world meters (eliminates vertical bark stretch). */
function makeWorldTiledCylinder(
  rTop: number,
  rBot: number,
  height: number,
  radialSegments: number,
  openEnded: boolean,
  tileMeters = 5.5
): THREE.CylinderGeometry {
  const geo = new THREE.CylinderGeometry(rTop, rBot, height, radialSegments, 1, openEnded);
  const uv = geo.attributes.uv as THREE.BufferAttribute;
  const circ = Math.PI * (rTop + rBot);
  const repX = Math.max(1, Math.round(circ / tileMeters));
  const repY = Math.max(1, Math.round(height / tileMeters));
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(i, uv.getX(i) * repX, uv.getY(i) * repY);
  }
  uv.needsUpdate = true;
  return geo;
}

function makeMatLib(maxAniso: number): SF5MatLib {
  const tex = createSF5Textures(maxAniso);

  const mossStone = new THREE.MeshStandardMaterial({
    color: 0xc2cbc8,
    map: tex.mossStoneMap,
    bumpMap: tex.mossStoneBump,
    bumpScale: 0.16,
    roughness: 0.88,
    metalness: 0.04,
  });
  const carvedShrine = new THREE.MeshStandardMaterial({
    color: 0xd0dad4,
    map: tex.carvedShrineMap,
    bumpMap: tex.carvedShrineBump,
    bumpScale: 0.18,
    roughness: 0.8,
    metalness: 0.08,
  });
  const bark = new THREE.MeshStandardMaterial({
    color: 0xb8a08a,
    map: tex.barkMap,
    bumpMap: tex.barkBump,
    bumpScale: 0.24,
    roughness: 0.94,
    metalness: 0.0,
  });
  const heartwood = new THREE.MeshStandardMaterial({
    color: 0xc8b29c,
    map: tex.heartwoodMap,
    bumpMap: tex.heartwoodBump,
    bumpScale: 0.26,
    roughness: 0.86,
    metalness: 0.05,
  });
  const heartwoodInner = new THREE.MeshStandardMaterial({
    color: 0xbba48e,
    map: tex.heartwoodMap,
    bumpMap: tex.heartwoodBump,
    bumpScale: 0.26,
    roughness: 0.9,
    metalness: 0.02,
    side: THREE.BackSide,
  });
  const rootMat = new THREE.MeshStandardMaterial({
    color: 0x9b8068,
    map: tex.barkMap,
    bumpMap: tex.barkBump,
    bumpScale: 0.22,
    roughness: 0.92,
    metalness: 0.0,
  });
  const slate = new THREE.MeshStandardMaterial({
    color: 0x8e9ca4,
    map: tex.mossStoneMap,
    bumpMap: tex.mossStoneBump,
    bumpScale: 0.14,
    roughness: 0.72,
    metalness: 0.12,
  });
  const wood = new THREE.MeshStandardMaterial({
    color: 0x8d6c4e,
    map: tex.barkMap,
    roughness: 0.9,
    metalness: 0.02,
  });
  const dirt = new THREE.MeshStandardMaterial({
    color: 0xa89b86,
    map: tex.forestFloorMap,
    roughness: 0.95,
    metalness: 0.0,
  });
  const wetRock = new THREE.MeshStandardMaterial({
    color: 0x62707a,
    map: tex.wetRockMap,
    bumpMap: tex.mossStoneBump,
    bumpScale: 0.24,
    roughness: 0.68,
    metalness: 0.08,
  });
  const darkIron = new THREE.MeshStandardMaterial({
    color: 0x5c6670,
    map: tex.darkIronMap,
    roughness: 0.48,
    metalness: 0.78,
  });
  const bladeSteel = new THREE.MeshStandardMaterial({
    color: 0xc8d4df,
    roughness: 0.22,
    metalness: 0.92,
  });
  const mossCap = new THREE.MeshStandardMaterial({
    color: 0x2c4e35,
    roughness: 0.96,
    metalness: 0.0,
  });
  const foliageDark = new THREE.MeshStandardMaterial({
    color: 0x1c3127,
    roughness: 0.95,
    metalness: 0.0,
  });
  const foliageMid = new THREE.MeshStandardMaterial({
    color: 0x264433,
    roughness: 0.93,
    metalness: 0.0,
  });
  const vineMat = new THREE.MeshStandardMaterial({
    color: 0x365c3b,
    roughness: 0.88,
    metalness: 0.0,
  });
  const ropeMat = new THREE.MeshStandardMaterial({
    color: 0x9b8058,
    roughness: 0.92,
    metalness: 0.0,
  });
  const bannerCrimson = new THREE.MeshStandardMaterial({
    color: 0xc8b2ae,
    map: tex.crimsonBannerMap,
    roughness: 0.82,
    metalness: 0.04,
    side: THREE.DoubleSide,
  });
  const bannerTattered = new THREE.MeshStandardMaterial({
    color: 0x786e60,
    map: tex.crimsonBannerMap,
    roughness: 0.9,
    metalness: 0.02,
    side: THREE.DoubleSide,
  });
  const sapGlowEmerald = new THREE.MeshBasicMaterial({ color: 0x68f0ac });
  const sapGlowCyan = new THREE.MeshBasicMaterial({ color: 0x5cd8ee });
  const warmWindow = new THREE.MeshBasicMaterial({ color: 0xffb35c });
  const waterMat = new THREE.MeshStandardMaterial({
    color: 0x265864,
    map: tex.waterRippleMap,
    roughness: 0.14,
    metalness: 0.42,
    transparent: true,
    opacity: 0.9,
  });
  const waterfallMat = new THREE.MeshBasicMaterial({
    color: 0xaad8e4,
    transparent: true,
    opacity: 0.44,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const rayAlphaCanvas = document.createElement('canvas');
  rayAlphaCanvas.width = 64;
  rayAlphaCanvas.height = 128;
  const rctx = rayAlphaCanvas.getContext('2d');
  if (rctx) {
    const grad = rctx.createLinearGradient(0, 0, 0, 128);
    grad.addColorStop(0.0, 'rgba(255,255,255,0.0)');
    grad.addColorStop(0.18, 'rgba(180,230,220,0.55)');
    grad.addColorStop(0.62, 'rgba(165,218,210,0.22)');
    grad.addColorStop(1.0, 'rgba(165,218,210,0.0)');
    rctx.fillStyle = grad;
    rctx.fillRect(0, 0, 64, 128);
  }
  const godRayAlphaTex = new THREE.CanvasTexture(rayAlphaCanvas);
  godRayAlphaTex.needsUpdate = true;

  const godRayMat = new THREE.MeshBasicMaterial({
    color: 0xaad9ce,
    alphaMap: godRayAlphaTex,
    transparent: true,
    opacity: 0.035,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  const allMaterials: THREE.Material[] = [
    mossStone,
    carvedShrine,
    bark,
    heartwood,
    heartwoodInner,
    rootMat,
    slate,
    wood,
    dirt,
    wetRock,
    darkIron,
    bladeSteel,
    mossCap,
    foliageDark,
    foliageMid,
    vineMat,
    ropeMat,
    bannerCrimson,
    bannerTattered,
    sapGlowEmerald,
    sapGlowCyan,
    warmWindow,
    waterMat,
    waterfallMat,
    godRayMat,
  ];

  return {
    tex,
    mossStone,
    carvedShrine,
    bark,
    heartwood,
    heartwoodInner,
    rootMat,
    slate,
    wood,
    dirt,
    wetRock,
    darkIron,
    bladeSteel,
    mossCap,
    foliageDark,
    foliageMid,
    vineMat,
    ropeMat,
    bannerCrimson,
    bannerTattered,
    sapGlowEmerald,
    sapGlowCyan,
    warmWindow,
    waterMat,
    waterfallMat,
    godRayMat,
    allMaterials,
  };
}

function buildTerrainMesh(mats: SF5MatLib, isSoftwareGl: boolean): THREE.Mesh {
  const { minX, maxX, minZ, maxZ } = SF5_TERRAIN_RECT;
  const segX = isSoftwareGl ? 68 : 112;
  const segZ = isSoftwareGl ? 28 : 44;
  const w = maxX - minX;
  const d = maxZ - minZ;

  const geo = new THREE.PlaneGeometry(w, d, segX, segZ);
  geo.rotateX(-Math.PI / 2);

  const pos = geo.attributes.position as THREE.BufferAttribute;
  const colors = new Float32Array(pos.count * 3);
  const c = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const wx = pos.getX(i) + (minX + maxX) * 0.5;
    const wz = pos.getZ(i) + (minZ + maxZ) * 0.5;
    const wy = sampleSF5Height(wx, wz);
    pos.setXYZ(i, wx, wy, wz);

    // Mid-tone vertex tinting paired cleanly with forestFloorMap (avoids double-darkening)
    const dx = (wx - SF5_WATER_BASIN.centerX) / SF5_WATER_BASIN.radiusX;
    const dz = (wz - SF5_WATER_BASIN.centerZ) / SF5_WATER_BASIN.radiusZ;
    const ell = Math.sqrt(dx * dx + dz * dz);

    if (ell < 1.05 && wx >= 1580 && wx <= 1745) {
      c.setRGB(0.46, 0.58, 0.62); // dark damp river rock bed
    } else if (wy > 58) {
      c.setRGB(0.56, 0.64, 0.66); // misty slate ridge cliffs
    } else if (wy > 46) {
      c.setRGB(0.58, 0.68, 0.58); // mossy high ground
    } else if (wx >= 1940) {
      c.setRGB(0.58, 0.55, 0.50); // ancient heartwood loam
    } else {
      c.setRGB(0.60, 0.70, 0.58); // damp forest loam & moss
    }
    colors[i * 3] = c.r;
    colors[i * 3 + 1] = c.g;
    colors[i * 3 + 2] = c.b;
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();

  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    map: mats.tex.forestFloorMap,
    bumpMap: mats.tex.forestFloorBump,
    bumpScale: 0.28,
    roughness: 0.94,
    metalness: 0.02,
    side: THREE.DoubleSide,
  });
  mats.allMaterials.push(mat);

  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'sf5_terrain';
  mesh.receiveShadow = !isSoftwareGl;
  return mesh;
}

function addBannerMesh(
  parent: THREE.Group,
  mats: SF5MatLib,
  banners: AnimatedBanner[],
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  rotY: number,
  color: 'crimson' | 'tattered',
  phase: number
): void {
  const mat = color === 'crimson' ? mats.bannerCrimson : mats.bannerTattered;
  const pivot = new THREE.Group();
  pivot.position.set(x, y, z);
  pivot.rotation.y = rotY;

  const crossbar = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, w + 0.45, 6), mats.darkIron);
  crossbar.rotation.z = Math.PI / 2;
  pivot.add(crossbar);
  // Real forged iron suspension chains & finials so banners never float unmounted
  for (const side of [-1, 1]) {
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.11, 6, 5), mats.darkIron);
    cap.position.set(side * (w * 0.5 + 0.24), 0, 0);
    pivot.add(cap);
    const hanger = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 3.6, 5), mats.darkIron);
    hanger.position.set(side * (w * 0.36), 1.8, 0);
    pivot.add(hanger);
  }
  const mastBracket = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.22, 1.4), mats.darkIron);
  mastBracket.position.set(0, 0.08, -0.65);
  pivot.add(mastBracket);

  const cloth = new THREE.Mesh(new THREE.PlaneGeometry(w, h, 1, 4), mat);
  cloth.position.y = -h * 0.5;
  pivot.add(cloth);

  parent.add(pivot);
  banners.push({ mesh: cloth, baseRotZ: 0, phase });
}

function addBlackwaterBasin(parent: THREE.Group, mats: SF5MatLib): THREE.Mesh {
  const b = SF5_WATER_BASIN;
  // Elliptical dark abyssal water surface strictly tucked inside the rocky rim
  const waterGeo = new THREE.CircleGeometry(1, 56);
  waterGeo.rotateX(-Math.PI / 2);
  const water = new THREE.Mesh(waterGeo, mats.waterMat);
  water.name = 'sf5_blackwater_surface';
  water.scale.set(b.radiusX - 1.5, 1, b.radiusZ - 1.5);
  water.position.set(b.centerX, b.surfaceY, b.centerZ);
  parent.add(water);

  // Subtle translucent shoreline foam collar hugging the basin perimeter
  const foamMat = new THREE.MeshBasicMaterial({
    color: 0x6ea8b2,
    transparent: true,
    opacity: 0.22,
    depthWrite: false,
  });
  mats.allMaterials.push(foamMat);
  const foamRing = new THREE.Mesh(new THREE.RingGeometry(0.91, 0.99, 52), foamMat);
  foamRing.rotation.x = -Math.PI / 2;
  foamRing.scale.set(b.radiusX - 2.0, b.radiusZ - 2.0, 1);
  foamRing.position.set(b.centerX, b.surfaceY + 0.05, b.centerZ);
  parent.add(foamRing);

  // Dark matte mossy basalt boulder collar ringing the entire ellipse perimeter
  const rimCount = 46;
  const boulderGeo = new THREE.DodecahedronGeometry(1, 1);
  const rimInst = new THREE.InstancedMesh(boulderGeo, mats.wetRock, rimCount);
  rimInst.name = 'sf5_blackwater_rim_boulders';
  const dummy = new THREE.Object3D();
  for (let i = 0; i < rimCount; i++) {
    const ang = (i / rimCount) * Math.PI * 2;
    const jitter = Math.sin(i * 4.37) * 2.2;
    const rx = b.centerX + Math.cos(ang) * (b.radiusX - 2.0 + jitter * 0.45);
    const rz = b.centerZ + Math.sin(ang) * (b.radiusZ - 1.8 + jitter * 0.35);
    const sx = 3.2 + Math.abs(Math.sin(i * 2.13)) * 3.6;
    const sy = 2.2 + Math.abs(Math.cos(i * 1.77)) * 3.2;
    const sz = 3.0 + Math.abs(Math.sin(i * 3.31)) * 3.0;
    dummy.position.set(rx, b.surfaceY + sy * 0.12 - 1.2, rz);
    dummy.rotation.set(i * 0.4, ang + i * 0.7, i * 0.25);
    dummy.scale.set(sx, sy, sz);
    dummy.updateMatrix();
    rimInst.setMatrixAt(i, dummy.matrix);
  }
  rimInst.instanceMatrix.needsUpdate = true;
  parent.add(rimInst);

  // Grounded sunken ruin pillars rising cleanly from the basin floor + foam collars
  const subGeo = new THREE.CylinderGeometry(1.1, 1.38, 6.2, 8);
  const subFoamGeo = new THREE.RingGeometry(1.15, 1.65, 16);
  subFoamGeo.rotateX(-Math.PI / 2);
  const subCoords: Array<[number, number]> = [
    [1626, 12],
    [1640, 22],
    [1648, 8],
    [1672, 26],
    [1682, 16],
    [1636, 4],
  ];
  for (const [sx, sz] of subCoords) {
    const col = new THREE.Mesh(subGeo, mats.mossStone);
    col.position.set(sx, b.surfaceY - 2.1, sz);
    parent.add(col);
    const sf = new THREE.Mesh(subFoamGeo, foamMat);
    sf.position.set(sx, b.surfaceY + 0.06, sz);
    parent.add(sf);
  }

  // Timber mooring posts along the south ferry dock
  const postGeo = new THREE.CylinderGeometry(0.18, 0.22, 6.4, 7);
  for (const [px, pz] of [[1651.2, 28.4], [1658.4, 28.4], [1651.2, 36.8], [1658.4, 36.8]]) {
    const post = new THREE.Mesh(postGeo, mats.wood);
    post.position.set(px, b.surfaceY + 0.8, pz);
    parent.add(post);
  }

  return water;
}

function buildStructure(
  s: SF5StructureDef,
  parent: THREE.Group,
  mats: SF5MatLib,
  banners: AnimatedBanner[],
  isSoftwareGl: boolean
): void {
  const g = new THREE.Group();
  g.name = s.id;
  g.position.set(s.x, s.y, s.z);
  g.rotation.y = s.rotY;

  switch (s.kind) {
    case 'colossal_trunk': {
      const r = s.width * 0.46;
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.84, r * 1.16, s.height, 14), mats.bark);
      trunk.position.y = s.height * 0.5;
      trunk.castShadow = !isSoftwareGl;
      g.add(trunk);

      // Flared buttress roots grounding the elder trunk
      for (let i = 0; i < 6; i++) {
        const ang = (i / 6) * Math.PI * 2;
        const buttress = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.22, r * 0.5, 16, 7), mats.rootMat);
        buttress.position.set(Math.cos(ang) * r * 1.1, 5.5, Math.sin(ang) * r * 1.1);
        buttress.rotation.z = -Math.cos(ang) * 0.48;
        buttress.rotation.x = Math.sin(ang) * 0.48;
        g.add(buttress);
      }

      // Mossy band rings
      const crown = new THREE.Mesh(new THREE.DodecahedronGeometry(r * 3.1, 1), mats.foliageDark);
      crown.position.y = s.height + 2.0;
      crown.scale.set(1.25, 0.55, 1.25);
      g.add(crown);
      break;
    }

    case 'hollow_trunk_arch': {
      const r = s.depth * 0.48;
      const arch = new THREE.Mesh(new THREE.TorusGeometry(r, s.width * 0.36, 9, 20, Math.PI), mats.bark);
      arch.position.y = s.height * 0.38;
      arch.rotation.y = Math.PI / 2;
      g.add(arch);

      for (const side of [-1, 1]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(s.width * 0.32, s.width * 0.48, s.height * 0.58, 9), mats.bark);
        leg.position.set(0, s.height * 0.24, side * r);
        g.add(leg);
      }
      if (s.hasBanner) {
        addBannerMesh(g, mats, banners, 0, s.height * 0.72, -r * 0.42, 1.6, 5.2, 0, s.bannerColor ?? 'tattered', s.x * 0.13);
      }
      break;
    }

    case 'root_tunnel_arch': {
      const ribCount = 7;
      for (let i = 0; i < ribCount; i++) {
        const t = ribCount > 1 ? i / (ribCount - 1) - 0.5 : 0;
        const rx = t * (s.width - 2.4);
        const rib = new THREE.Mesh(
          new THREE.TorusGeometry(s.depth * 0.52, 0.85, 7, 16, Math.PI),
          i % 2 === 0 ? mats.rootMat : mats.bark
        );
        rib.position.set(rx, 0, 0);
        rib.rotation.y = Math.PI / 2;
        rib.scale.set(1, s.height / (s.depth * 0.65), 1);
        g.add(rib);
      }
      // Mossy canopy shell draping across top of ribs
      const cap = new THREE.Mesh(makeWorldTiledBox(s.width, 1.6, s.depth * 0.75, 5), mats.mossCap);
      cap.position.y = s.height * 0.76;
      g.add(cap);
      break;
    }

    case 'ruin_tower_split': {
      const w = s.width;
      const d = s.depth;
      const masonryH = s.height * 0.68;
      // Split masonry halves flanking an enormous living trunk erupting up the core
      const halfL = new THREE.Mesh(makeWorldTiledBox(w * 0.42, masonryH, d, 4), mats.mossStone);
      halfL.position.set(-w * 0.3, masonryH * 0.5, 0);
      halfL.rotation.z = 0.05;
      g.add(halfL);

      const halfR = new THREE.Mesh(makeWorldTiledBox(w * 0.42, masonryH * 0.86, d * 0.92, 4), mats.mossStone);
      halfR.position.set(w * 0.32, masonryH * 0.43, 0.3);
      halfR.rotation.z = -0.06;
      g.add(halfR);

      const coreTree = new THREE.Mesh(new THREE.CylinderGeometry(w * 0.28, w * 0.38, s.height, 10), mats.bark);
      coreTree.position.set(0, s.height * 0.5, 0);
      g.add(coreTree);

      const foliage = new THREE.Mesh(new THREE.DodecahedronGeometry(w * 0.95, 1), mats.foliageMid);
      foliage.position.set(0, s.height - 1.5, 0);
      foliage.scale.set(1.2, 0.55, 1.2);
      g.add(foliage);
      break;
    }

    case 'overgrown_gate': {
      const pillarW = s.width * 0.72;
      const pillarH = s.height * 0.88;
      const halfSpan = s.depth * 0.44;
      for (const side of [-1, 1]) {
        const pillar = new THREE.Mesh(makeWorldTiledBox(pillarW, pillarH, 2.2, 3.5), mats.mossStone);
        pillar.position.set(0, pillarH * 0.5, side * halfSpan);
        g.add(pillar);
        const cap = new THREE.Mesh(makeWorldTiledBox(pillarW + 0.5, 0.8, 2.7, 3), mats.mossCap);
        cap.position.set(0, pillarH + 0.3, side * halfSpan);
        g.add(cap);
      }
      const lintel = new THREE.Mesh(makeWorldTiledBox(pillarW + 0.4, 2.2, s.depth + 0.6, 3.8), mats.mossStone);
      lintel.position.set(0, pillarH + 0.4, 0);
      g.add(lintel);
      const rootWrap = new THREE.Mesh(new THREE.TorusGeometry(halfSpan * 0.92, 0.55, 7, 14, Math.PI), mats.rootMat);
      rootWrap.position.set(0, pillarH * 0.65, 0);
      rootWrap.rotation.y = Math.PI / 2;
      g.add(rootWrap);
      break;
    }

    case 'ruin_wall': {
      const wall = new THREE.Mesh(makeWorldTiledBox(s.width, s.height, s.depth, 4), mats.mossStone);
      wall.position.y = s.height * 0.5;
      g.add(wall);
      break;
    }

    case 'shrine_pillar': {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(s.width * 0.42, s.width * 0.48, s.height, 10), mats.carvedShrine);
      col.position.y = s.height * 0.5;
      g.add(col);
      break;
    }

    case 'shrine_altar_dais': {
      const base = new THREE.Mesh(new THREE.CylinderGeometry(s.width * 0.54, s.width * 0.62, s.height * 0.6, 8), mats.carvedShrine);
      base.position.y = s.height * 0.25;
      g.add(base);
      const top = new THREE.Mesh(new THREE.CylinderGeometry(s.width * 0.42, s.width * 0.46, s.height * 0.45, 8), mats.slate);
      top.position.y = s.height * 0.72;
      g.add(top);
      // Carved dark-iron rune collar recessed around subtle emerald-cyan sacred ring (NO puzzles placed)
      const collar = new THREE.Mesh(new THREE.TorusGeometry(s.width * 0.35, 0.24, 6, 32), mats.darkIron);
      collar.rotation.x = Math.PI / 2;
      collar.position.y = s.height + 0.02;
      g.add(collar);
      const runeRing = new THREE.Mesh(new THREE.TorusGeometry(s.width * 0.34, 0.08, 6, 32), mats.sapGlowCyan);
      runeRing.rotation.x = Math.PI / 2;
      runeRing.position.y = s.height + 0.08;
      g.add(runeRing);
      const innerRing = new THREE.Mesh(new THREE.TorusGeometry(s.width * 0.18, 0.06, 6, 24), mats.sapGlowEmerald);
      innerRing.rotation.x = Math.PI / 2;
      innerRing.position.y = s.height + 0.08;
      g.add(innerRing);
      // 4 grounded corner stone brazier pedestals framing the reserved altar space
      for (let k = 0; k < 4; k++) {
        const ang = (k / 4) * Math.PI * 2 + Math.PI / 4;
        const ped = new THREE.Mesh(makeWorldTiledBox(0.95, 1.8, 0.95, 2.0), mats.carvedShrine);
        ped.position.set(Math.cos(ang) * (s.width * 0.48), 0.9, Math.sin(ang) * (s.width * 0.48));
        g.add(ped);
        const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.26, 0.42, 6), mats.darkIron);
        cap.position.set(Math.cos(ang) * (s.width * 0.48), 2.0, Math.sin(ang) * (s.width * 0.48));
        g.add(cap);
      }
      const stonePlinth = new THREE.Mesh(makeWorldTiledBox(2.8, 1.5, 2.2, 2.5), mats.carvedShrine);
      stonePlinth.position.y = s.height + 0.75;
      g.add(stonePlinth);
      break;
    }

    case 'shrine_hall_shell': {
      const sideThick = 1.25;
      // North wall
      const nw = new THREE.Mesh(makeWorldTiledBox(s.width, s.height, sideThick, 4.5), mats.mossStone);
      nw.position.set(0, s.height * 0.5, -s.depth * 0.5 - sideThick * 0.5);
      g.add(nw);
      // South wall (split for alcove entry if narrow cloister)
      const sw = new THREE.Mesh(makeWorldTiledBox(s.width, s.height, sideThick, 4.5), mats.mossStone);
      sw.position.set(0, s.height * 0.5, s.depth * 0.5 + sideThick * 0.5);
      g.add(sw);
      // Transverse stone arch ribs overhead framing interior sightlines with skylight gaps
      const ribs = Math.max(3, Math.floor(s.width / 8.5));
      for (let i = 0; i < ribs; i++) {
        const rx = -s.width * 0.44 + (i / Math.max(1, ribs - 1)) * (s.width * 0.88);
        const beam = new THREE.Mesh(makeWorldTiledBox(1.4, 1.5, s.depth + sideThick * 2, 4), mats.mossStone);
        beam.position.set(rx, s.height - 0.8, 0);
        g.add(beam);
      }
      // Partial ceiling slabs leaving central misty light wells
      for (const side of [-1, 1]) {
        const slab = new THREE.Mesh(makeWorldTiledBox(s.width, 0.9, s.depth * 0.28, 4.5), mats.mossCap);
        slab.position.set(0, s.height + 0.25, side * s.depth * 0.36);
        g.add(slab);
      }
      break;
    }

    case 'guardian_statue': {
      const plinth = new THREE.Mesh(makeWorldTiledBox(s.width, s.height * 0.28, s.depth, 3), mats.carvedShrine);
      plinth.position.y = s.height * 0.14;
      g.add(plinth);
      const torso = new THREE.Mesh(new THREE.CylinderGeometry(s.width * 0.26, s.width * 0.36, s.height * 0.46, 7), mats.mossStone);
      torso.position.y = s.height * 0.51;
      g.add(torso);
      const hood = new THREE.Mesh(new THREE.ConeGeometry(s.width * 0.3, s.height * 0.28, 7), mats.mossStone);
      hood.position.y = s.height * 0.84;
      g.add(hood);
      const rootWrap = new THREE.Mesh(new THREE.TorusGeometry(s.width * 0.35, 0.24, 6, 12), mats.rootMat);
      rootWrap.position.set(0, s.height * 0.45, 0);
      rootWrap.rotation.set(0.6, 0.3, 0.5);
      g.add(rootWrap);
      break;
    }

    case 'waterfall_cliff': {
      const rockWall = new THREE.Mesh(makeWorldTiledBox(s.width, s.height, s.depth, 6), mats.wetRock);
      rockWall.position.y = s.height * 0.5;
      g.add(rockWall);
      // Twin foaming waterfall curtains spilling into Blackwater Clearing
      for (const ox of [-s.width * 0.22, s.width * 0.16]) {
        const sheet = new THREE.Mesh(new THREE.PlaneGeometry(s.width * 0.22, s.height * 0.92), mats.waterfallMat);
        sheet.position.set(ox, s.height * 0.47, s.depth * 0.5 + 0.35);
        g.add(sheet);
      }
      const mist = new THREE.Mesh(new THREE.CylinderGeometry(s.width * 0.36, s.width * 0.48, 3.2, 12), mats.waterfallMat);
      mist.position.set(0, 5.2, s.depth * 0.5 + 1.8);
      g.add(mist);
      break;
    }

    case 'canopy_treehouse': {
      // Elevated platform hut with warm amber lit windows perched on colossal trunks
      const deck = new THREE.Mesh(makeWorldTiledBox(s.width, 0.9, s.depth, 3), mats.wood);
      deck.position.y = 0;
      g.add(deck);
      const body = new THREE.Mesh(makeWorldTiledBox(s.width * 0.72, s.height * 0.56, s.depth * 0.72, 3), mats.wood);
      body.position.y = s.height * 0.32;
      g.add(body);
      const roof = new THREE.Mesh(new THREE.ConeGeometry(s.width * 0.68, s.height * 0.48, 4), mats.mossCap);
      roof.position.y = s.height * 0.82;
      roof.rotation.y = Math.PI / 4;
      g.add(roof);
      // Glowing warm amber windows for depth & contrast against misty emerald abyss
      for (const side of [-1, 1]) {
        const win = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1.5), mats.warmWindow);
        win.position.set(side * (s.width * 0.36 + 0.08), s.height * 0.34, 0);
        win.rotation.y = side > 0 ? Math.PI / 2 : -Math.PI / 2;
        g.add(win);
      }
      for (const side of [-1, 1]) {
        const winZ = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1.5), mats.warmWindow);
        winZ.position.set(0, s.height * 0.34, side * (s.depth * 0.36 + 0.08));
        if (side < 0) winZ.rotation.y = Math.PI;
        g.add(winZ);
      }
      break;
    }

    case 'heartwood_rotunda': {
      const radius = 36.0;
      // Monumental hollow titan tree interior shell with WORLD-METER UVs (zero vertical stretching)
      const innerWall = new THREE.Mesh(
        makeWorldTiledCylinder(radius, radius + 2.5, s.height, 28, true, 10.0),
        mats.heartwoodInner
      );
      innerWall.position.y = s.height * 0.5;
      g.add(innerWall);

      // Exterior bark silhouette with world-meter UVs
      const outerWall = new THREE.Mesh(
        makeWorldTiledCylinder(radius + 2.2, radius + 5.6, s.height, 24, true, 9.0),
        mats.bark
      );
      outerWall.position.y = s.height * 0.5;
      g.add(outerWall);

      // Organic root buttress arches flaring around exterior base
      for (let b = 0; b < 8; b++) {
        const ang = (b / 8) * Math.PI * 2;
        const pts = [
          new THREE.Vector3(Math.cos(ang) * (radius + 11.5), -2, Math.sin(ang) * (radius + 11.5)),
          new THREE.Vector3(Math.cos(ang) * (radius + 6.5), 14, Math.sin(ang) * (radius + 6.5)),
          new THREE.Vector3(Math.cos(ang) * (radius + 2.6), 34, Math.sin(ang) * (radius + 2.6)),
        ];
        const buttress = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 10, 2.3, 6, false), mats.bark);
        g.add(buttress);
      }

      // 12 towering interior living ribs + glowing emerald/cyan sap veins
      const ribCount = 12;
      for (let i = 0; i < ribCount; i++) {
        const ang = (i / ribCount) * Math.PI * 2;
        const rx = Math.cos(ang) * (radius - 1.1);
        const rz = Math.sin(ang) * (radius - 1.1);
        const rib = new THREE.Mesh(
          makeWorldTiledCylinder(1.15, 2.0, s.height, 7, false, 6.0),
          mats.heartwood
        );
        rib.position.set(rx, s.height * 0.5, rz);
        g.add(rib);

        const vein = new THREE.Mesh(
          new THREE.CylinderGeometry(0.18, 0.24, s.height * 0.9, 5),
          i % 2 === 0 ? mats.sapGlowEmerald : mats.sapGlowCyan
        );
        vein.position.set(Math.cos(ang) * (radius - 2.3), s.height * 0.5, Math.sin(ang) * (radius - 2.3));
        g.add(vein);
      }

      // Living crown oculus framing the sky shaft at top of the chamber
      const oculus = new THREE.Mesh(new THREE.TorusGeometry(radius * 0.72, 4.4, 9, 28), mats.heartwood);
      oculus.rotation.x = Math.PI / 2;
      oculus.position.y = s.height - 2.5;
      g.add(oculus);

      // Heartwood Sanctuary Crown carved perimeter balustrade & radial stone inlay (center stays empty!)
      const crownRing = new THREE.Mesh(new THREE.TorusGeometry(14.5, 0.55, 6, 36), mats.carvedShrine);
      crownRing.rotation.x = Math.PI / 2;
      crownRing.position.set(6, 50.6, 0);
      g.add(crownRing);
      const crownGlow = new THREE.Mesh(new THREE.TorusGeometry(10.5, 0.14, 6, 32), mats.sapGlowEmerald);
      crownGlow.rotation.x = Math.PI / 2;
      crownGlow.position.set(6, 50.1, 0);
      g.add(crownGlow);
      for (let p = 0; p < 8; p++) {
        const ang = (p / 8) * Math.PI * 2;
        if (Math.abs(Math.cos(ang) + 1) < 0.25) continue; // Keep west bridge entry clear
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.9, 2.0, 0.9), mats.carvedShrine);
        post.position.set(6 + Math.cos(ang) * 14.5, 51.0, Math.sin(ang) * 14.5);
        g.add(post);
      }

      // Dark living forest floor well inside the hollow rotunda
      const wellFloor = new THREE.Mesh(new THREE.CircleGeometry(radius + 1.5, 28), mats.dirt);
      wellFloor.rotation.x = -Math.PI / 2;
      wellFloor.position.y = 4.2;
      g.add(wellFloor);
      break;
    }

    case 'heartwood_core_pillar': {
      const r = s.width * 0.46;
      const core = new THREE.Mesh(
        makeWorldTiledCylinder(r * 0.92, r * 1.18, s.height, 16, false, 6.5),
        mats.heartwood
      );
      core.position.y = s.height * 0.5;
      g.add(core);

      // Spiraling bioluminescent sap tubes embracing the monumental core column
      for (let t = 0; t < 4; t++) {
        const pts: THREE.Vector3[] = [];
        for (let k = 0; k <= 12; k++) {
          const frac = k / 12;
          const ang = t * (Math.PI / 2) + frac * Math.PI * 2.2;
          pts.push(new THREE.Vector3(Math.cos(ang) * (r * 1.04), frac * s.height, Math.sin(ang) * (r * 1.04)));
        }
        const curve = new THREE.CatmullRomCurve3(pts);
        const tube = new THREE.Mesh(
          new THREE.TubeGeometry(curve, 24, 0.24, 6, false),
          t % 2 === 0 ? mats.sapGlowEmerald : mats.sapGlowCyan
        );
        g.add(tube);
      }

      // Flared base root collar gripping the rotunda floor
      const collar = new THREE.Mesh(new THREE.TorusGeometry(r * 1.25, 1.5, 8, 20), mats.rootMat);
      collar.rotation.x = Math.PI / 2;
      collar.position.y = 4.0;
      g.add(collar);
      break;
    }

    case 'iron_seal_gate': {
      const frameL = new THREE.Mesh(makeWorldTiledBox(s.width, s.height, 2.2, 3), mats.mossStone);
      frameL.position.set(0, s.height * 0.5, -s.depth * 0.5);
      g.add(frameL);
      const frameR = new THREE.Mesh(makeWorldTiledBox(s.width, s.height, 2.2, 3), mats.mossStone);
      frameR.position.set(0, s.height * 0.5, s.depth * 0.5);
      g.add(frameR);
      const lintel = new THREE.Mesh(makeWorldTiledBox(s.width + 0.6, 2.8, s.depth + 2.6, 3.5), mats.mossStone);
      lintel.position.set(0, s.height - 1.0, 0);
      g.add(lintel);

      const barGeo = new THREE.CylinderGeometry(0.18, 0.18, s.height - 2.2, 6);
      for (let z = -s.depth * 0.4; z <= s.depth * 0.4 + 0.01; z += 1.05) {
        const bar = new THREE.Mesh(barGeo, mats.darkIron);
        bar.position.set(0, s.height * 0.45, z);
        g.add(bar);
      }
      for (const yBar of [s.height * 0.28, s.height * 0.56, s.height * 0.78]) {
        const cross = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.42, s.depth * 0.92), mats.darkIron);
        cross.position.set(0, yBar, 0);
        g.add(cross);
      }
      const sigil = new THREE.Mesh(new THREE.TorusGeometry(1.4, 0.16, 6, 16), mats.sapGlowCyan);
      sigil.rotation.y = Math.PI / 2;
      sigil.position.set(-0.35, s.height * 0.56, 0);
      g.add(sigil);
      break;
    }

    case 'ceiling_root_web': {
      for (let i = 0; i < 6; i++) {
        const zOff = (i - 2.5) * (s.depth / 6);
        const curve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(-s.width * 0.5, 0, zOff),
          new THREE.Vector3(-s.width * 0.15, -s.height * 0.45, zOff + Math.sin(i * 1.9) * 2.2),
          new THREE.Vector3(s.width * 0.2, -s.height * 0.35, zOff - Math.cos(i * 1.3) * 2.4),
          new THREE.Vector3(s.width * 0.5, 0.5, zOff),
        ]);
        const mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, 14, 0.72 + (i % 2) * 0.28, 7, false), mats.rootMat);
        g.add(mesh);
      }
      break;
    }
  }

  parent.add(g);
}

function buildParkourProps(parent: THREE.Group, mats: SF5MatLib): void {
  for (const a of SF5_PARKOUR_ANCHORS) {
    const mx = (a.x1 + a.x2) * 0.5;
    const my = (a.y1 + a.y2) * 0.5;
    const mz = (a.z1 + a.z2) * 0.5;
    const len = Math.max(0.4, Math.hypot(a.x2 - a.x1, a.y2 - a.y1, a.z2 - a.z1));

    if (a.kind === 'pole') {
      const mesh = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, len, 8), mats.bladeSteel);
      mesh.position.set(mx, my, mz);
      const dir = new THREE.Vector3(a.x2 - a.x1, a.y2 - a.y1, a.z2 - a.z1).normalize();
      mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
      parent.add(mesh);
    } else if (a.kind === 'rope') {
      const topY = Math.max(a.y1, a.y2);
      const botY = Math.min(a.y1, a.y2);
      const h = Math.max(1.5, topY - botY);
      const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, h, 7), mats.ropeMat);
      rope.position.set(mx, (topY + botY) * 0.5, mz);
      parent.add(rope);
      const knot = new THREE.Mesh(new THREE.SphereGeometry(0.18, 7, 6), mats.ropeMat);
      knot.position.set(mx, botY + 0.1, mz);
      parent.add(knot);
    } else if (a.kind === 'chain') {
      const topY = Math.max(a.y1, a.y2);
      const botY = Math.min(a.y1, a.y2);
      const h = Math.max(1.5, topY - botY);
      const step = 0.28;
      const links = Math.max(6, Math.min(48, Math.ceil(h / step)));
      const linkGeo = new THREE.TorusGeometry(0.14, 0.04, 5, 8);
      for (let i = 0; i < links; i++) {
        const link = new THREE.Mesh(linkGeo, mats.darkIron);
        link.position.set(mx, topY - (i + 0.5) * (h / links), mz);
        if (i % 2 === 1) link.rotation.y = Math.PI / 2;
        parent.add(link);
      }
      // Top anchor shackle & bottom heavy ring
      const shackle = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.35, 0.45), mats.darkIron);
      shackle.position.set(mx, topY + 0.12, mz);
      parent.add(shackle);
      const botRing = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.06, 6, 10), mats.darkIron);
      botRing.position.set(mx, botY, mz);
      parent.add(botRing);
    } else if (a.kind === 'handhold' || a.kind === 'crack') {
      const steps = Math.max(4, Math.floor(len / 1.4));
      for (let i = 0; i < steps; i++) {
        const t = steps > 1 ? i / (steps - 1) : 0.5;
        const hx = a.x1 + (a.x2 - a.x1) * t;
        const hy = a.y1 + (a.y2 - a.y1) * t;
        const hz = a.z1 + (a.z2 - a.z1) * t;
        const bar = new THREE.Mesh(
          new THREE.BoxGeometry(a.kind === 'crack' ? 0.24 : 0.72, 0.18, 0.28),
          a.kind === 'crack' ? mats.sapGlowCyan : mats.wood
        );
        bar.position.set(hx, hy, hz);
        parent.add(bar);
      }
    } else if (a.kind === 'tool_surface') {
      const w = Math.max(1.4, Math.hypot(a.x2 - a.x1, a.z2 - a.z1));
      const h = Math.max(2.0, Math.abs(a.y2 - a.y1));
      const face = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.35), mats.wetRock);
      face.position.set(mx, my, mz);
      parent.add(face);
      const streak = new THREE.Mesh(new THREE.BoxGeometry(w * 0.75, 0.16, 0.42), mats.sapGlowEmerald);
      streak.position.set(mx, my + h * 0.2, mz);
      parent.add(streak);
    } else if (a.kind === 'ledge') {
      const w = Math.max(1.2, Math.abs(a.x2 - a.x1));
      const d = Math.max(0.7, Math.abs(a.z2 - a.z1));
      const lip = new THREE.Mesh(new THREE.BoxGeometry(Math.max(w, 1.0), 0.26, Math.max(d, 0.55)), mats.carvedShrine);
      lip.position.set(mx, my, mz);
      parent.add(lip);
    } else if (a.kind === 'vaultable') {
      const w = Math.max(0.65, Math.abs(a.x2 - a.x1));
      const d = Math.max(0.65, Math.abs(a.z2 - a.z1));
      // Ground firmly with a solid plinth resting beneath the vault bar/wall
      const box = new THREE.Mesh(makeWorldTiledBox(w, a.height + 0.8, d, 2.2), a.surface === 'wood' ? mats.wood : mats.mossStone);
      box.position.set(mx, my + a.height * 0.5 - 0.9, mz);
      parent.add(box);
      const baseFoot = new THREE.Mesh(makeWorldTiledBox(w + 0.35, 0.45, d + 0.35, 2.0), mats.slate);
      baseFoot.position.set(mx, my - 1.1, mz);
      parent.add(baseFoot);
    } else if (a.kind === 'window') {
      // Full grounded stone/heartwood portal wall with jambs, lintel & sill framing the window opening
      const isXNorm = Math.abs(a.normalX) > 0.5;
      const wg = new THREE.Group();
      wg.position.set(mx, my - 0.5, mz);
      if (isXNorm) wg.rotation.y = Math.PI / 2;
      const sill = new THREE.Mesh(makeWorldTiledBox(8.4, 2.6, 2.2, 3.0), mats.mossStone);
      sill.position.set(0, -0.6, 0);
      wg.add(sill);
      for (const side of [-1, 1]) {
        const jamb = new THREE.Mesh(makeWorldTiledBox(2.4, 9.6, 2.2, 3.0), mats.heartwood);
        jamb.position.set(side * 3.0, 4.6, 0);
        wg.add(jamb);
      }
      const lintel = new THREE.Mesh(makeWorldTiledBox(8.8, 2.6, 2.5, 3.0), mats.carvedShrine);
      lintel.position.set(0, 8.2, 0);
      wg.add(lintel);
      const sillIron = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.18, 2.3), mats.darkIron);
      sillIron.position.set(0, 0.72, 0);
      wg.add(sillIron);
      for (const side of [-1, 1]) {
        const mullion = new THREE.Mesh(new THREE.BoxGeometry(0.22, 6.2, 2.25), mats.darkIron);
        mullion.position.set(side * 1.85, 3.82, 0);
        wg.add(mullion);
      }
      const headerIron = new THREE.Mesh(new THREE.BoxGeometry(3.9, 0.24, 2.35), mats.darkIron);
      headerIron.position.set(0, 6.95, 0);
      wg.add(headerIron);
      parent.add(wg);
    } else if (a.kind === 'beam') {
      // Visual trim marking beam traversal spine above its walkable platform deck
      const beam = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.14, len), mats.wood);
      beam.position.set(mx, my + 0.04, mz);
      const dir = new THREE.Vector3(a.x2 - a.x1, a.y2 - a.y1, a.z2 - a.z1).normalize();
      beam.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), dir);
      parent.add(beam);
    } else if (a.kind === 'chimney') {
      // Opposing vertical masonry slabs guiding the +16m Forgotten Shrine chimney climb
      for (const side of [-1, 1]) {
        const wall = new THREE.Mesh(makeWorldTiledBox(1.1, a.height, a.shaftWidth ?? 4.8, 3.5), mats.wetRock);
        wall.position.set(mx + side * 3.1, Math.min(a.y1, a.y2) + a.height * 0.5, mz);
        parent.add(wall);
      }
    }
  }
}

function buildHazardVisuals(hazards: SF5HazardSystem, parent: THREE.Group, mats: SF5MatLib): AnimatedTrapVisual[] {
  const visuals: AnimatedTrapVisual[] = [];
  // Shared BufferGeometries across ~190 traps to keep draw/memory lean on mobile & software WebGL
  const sharedHubGeo = new THREE.CylinderGeometry(0.28, 0.28, 0.5, 8);
  const sharedBladeDiscGeo = new THREE.CylinderGeometry(1.0, 1.0, 0.14, 12);
  const sharedArmGeo = new THREE.CylinderGeometry(0.09, 0.09, 1.0, 6);
  const sharedRimGeo = new THREE.BoxGeometry(0.32, 1.0, 0.32);
  const sharedSpikeGeo = new THREE.ConeGeometry(0.11, 1.0, 5);
  const sharedBoulderGeo = new THREE.DodecahedronGeometry(1.0, 1);
  const sharedBarGeo = new THREE.CylinderGeometry(0.08, 0.08, 1.0, 6);
  const sharedUnitBoxGeo = new THREE.BoxGeometry(1, 1, 1);

  for (const inst of hazards.instances) {
    const d = inst.def;
    const root = new THREE.Group();
    root.name = `sf5_hz_vis_${d.id}`;
    root.position.set(inst.x, inst.y, inst.z);

    const vis: AnimatedTrapVisual = { id: d.id, root, baseY: inst.y };

    if (d.type === 'blade_cutter') {
      const he = d.bladeHalfExtents;
      const rad = Math.max(he.x, he.z, he.y);
      const hub = new THREE.Mesh(sharedHubGeo, mats.darkIron);
      if (d.orientation === 'vertical') hub.rotation.z = Math.PI / 2;
      root.add(hub);

      const blade = new THREE.Mesh(sharedBladeDiscGeo, mats.bladeSteel);
      blade.scale.set(rad, 1, rad);
      if (d.orientation === 'vertical') blade.rotation.z = Math.PI / 2;
      root.add(blade);
      vis.spinMesh = blade;
      vis.spinAxis = d.orientation === 'vertical' ? 'x' : 'y';

      const railLen = d.travelDistance + 0.9;
      const rail = new THREE.Mesh(sharedUnitBoxGeo, mats.darkIron);
      rail.scale.set(
        Math.abs(d.axis.x) > 0.5 ? railLen : 0.26,
        Math.abs(d.axis.y) > 0.5 ? railLen : 0.14,
        Math.abs(d.axis.z) > 0.5 ? railLen : 0.26
      );
      rail.position.set(
        d.position.x + d.axis.x * d.travelDistance * 0.5,
        d.position.y + d.axis.y * d.travelDistance * 0.5 - (d.orientation === 'horizontal' ? 0.95 : 0),
        d.position.z + d.axis.z * d.travelDistance * 0.5
      );
      parent.add(rail);
    } else if (d.type === 'pendulum') {
      root.position.set(d.position.x, d.position.y, d.position.z);
      const mountBar = new THREE.Mesh(sharedUnitBoxGeo, mats.darkIron);
      mountBar.scale.set(d.swingAxis === 'x' ? 3.2 : 0.42, 0.34, d.swingAxis === 'z' ? 3.2 : 0.42);
      mountBar.position.set(0, 0.14, 0);
      root.add(mountBar);
      const mountAxle = new THREE.Mesh(sharedHubGeo, mats.darkIron);
      mountAxle.scale.set(1.1, 1.35, 1.1);
      if (d.swingAxis === 'x') mountAxle.rotation.z = Math.PI / 2;
      else mountAxle.rotation.x = Math.PI / 2;
      root.add(mountAxle);
      const pivot = new THREE.Group();
      const arm = new THREE.Mesh(sharedArmGeo, mats.darkIron);
      arm.scale.set(1, d.armLength, 1);
      arm.position.set(0, -d.armLength * 0.5, 0);
      pivot.add(arm);
      const axeBlade = new THREE.Mesh(sharedBladeDiscGeo, mats.bladeSteel);
      const axeR = d.bobRadius * 1.45;
      axeBlade.scale.set(axeR, 1.25, axeR);
      axeBlade.position.set(0, -d.armLength, 0);
      if (d.swingAxis === 'x') axeBlade.rotation.x = Math.PI / 2;
      else axeBlade.rotation.z = Math.PI / 2;
      pivot.add(axeBlade);
      const rim = new THREE.Mesh(sharedRimGeo, mats.darkIron);
      rim.scale.set(1, d.bobHalfHeight * 1.6, 1);
      rim.position.set(0, -d.armLength, 0);
      pivot.add(rim);
      root.add(pivot);
      vis.swingPivot = pivot;
      vis.swingAxis = d.swingAxis;
    } else if (d.type === 'floor_spikes') {
      const grate = new THREE.Mesh(sharedUnitBoxGeo, mats.darkIron);
      grate.scale.set(d.footprintHalfExtents.x * 2, 0.12, d.footprintHalfExtents.z * 2);
      grate.position.y = 0.02;
      root.add(grate);
      const sg = new THREE.Group();
      for (const sx of [-0.75, 0, 0.75]) {
        for (const sz of [-0.75, 0, 0.75]) {
          const sp = new THREE.Mesh(sharedSpikeGeo, mats.bladeSteel);
          sp.scale.set(1, d.spikeHeight, 1);
          sp.position.set(sx, d.spikeHeight * 0.5 - d.spikeHeight, sz);
          sg.add(sp);
        }
      }
      root.add(sg);
      vis.spikeGroup = sg;
    } else if (d.type === 'rolling_hazard') {
      if (d.variant === 'log') {
        const logGroup = new THREE.Group();
        const logGeo = new THREE.CylinderGeometry(1, 1, 1, 12);
        logGeo.rotateX(Math.PI / 2);
        const logMesh = new THREE.Mesh(logGeo, mats.bark);
        logMesh.scale.set(d.radius, d.radius, d.halfWidth * 2);
        logGroup.add(logMesh);
        for (const bz of [-d.halfWidth * 0.72, d.halfWidth * 0.72]) {
          const band = new THREE.Mesh(new THREE.CylinderGeometry(1.04, 1.04, 0.14, 12), mats.darkIron);
          band.rotation.x = Math.PI / 2;
          band.scale.set(d.radius, 1, d.radius);
          band.position.z = bz;
          logGroup.add(band);
        }
        root.add(logGroup);
        vis.spinMesh = logGroup;
        vis.spinAxis = Math.abs(d.direction.x) >= Math.abs(d.direction.z) ? 'z' : 'x';
      } else {
        const boulder = new THREE.Mesh(sharedBoulderGeo, mats.wetRock);
        boulder.scale.setScalar(d.radius);
        root.add(boulder);
        vis.spinMesh = boulder;
        vis.spinAxis = Math.abs(d.direction.x) >= Math.abs(d.direction.z) ? 'z' : 'x';
      }
    } else if (d.type === 'crusher') {
      const he = d.blockHalfExtents;
      const block = new THREE.Mesh(sharedUnitBoxGeo, mats.mossStone);
      block.scale.set(he.x * 2, he.y * 2, he.z * 2);
      root.add(block);
      const face = new THREE.Mesh(sharedUnitBoxGeo, mats.darkIron);
      face.scale.set(he.x * 2 + 0.14, he.y * 1.82, 0.24);
      face.position.set(0, 0, he.z);
      root.add(face);
    } else if (d.type === 'platform') {
      const he = d.halfExtents;
      const slabMat = d.variant === 'collapsing_ledge' ? mats.wood : mats.slate;
      const slab = new THREE.Mesh(sharedUnitBoxGeo, slabMat);
      slab.scale.set(he.x * 2, he.y * 2, he.z * 2);
      root.add(slab);
      const trim = new THREE.Mesh(sharedUnitBoxGeo, mats.darkIron);
      trim.scale.set(he.x * 2 + 0.15, he.y * 0.7, he.z * 2 + 0.15);
      trim.position.y = -he.y * 0.5;
      root.add(trim);
    } else if (d.type === 'mechanical_gate') {
      const he = d.halfExtents;
      const frameTop = new THREE.Mesh(sharedUnitBoxGeo, mats.darkIron);
      frameTop.scale.set(0.9, 0.9, he.z * 2 + 0.8);
      frameTop.position.set(d.position.x, d.position.y + he.y + 0.6, d.position.z);
      parent.add(frameTop);
      const bars = new THREE.Group();
      for (let z = -he.z + 0.35; z <= he.z - 0.35; z += 0.58) {
        const bar = new THREE.Mesh(sharedBarGeo, mats.darkIron);
        bar.scale.set(1, he.y * 2, 1);
        bar.position.set(0, 0, z);
        bars.add(bar);
      }
      const cross = new THREE.Mesh(sharedUnitBoxGeo, mats.darkIron);
      cross.scale.set(0.24, 0.26, he.z * 2);
      bars.add(cross);
      root.add(bars);
    }

    parent.add(root);
    visuals.push(vis);
  }

  return visuals;
}

export function buildSF5World(isSoftwareGl: boolean, maxAniso: number): SF5WorldHandle {
  const group = new THREE.Group();
  group.name = 'aurelion_shadow_forest_sf5';

  const mats = makeMatLib(maxAniso);
  const ownedGeos: THREE.BufferGeometry[] = [];

  // Terrain heightfield
  const terrainMesh = buildTerrainMesh(mats, isSoftwareGl);
  group.add(terrainMesh);

  const deckGroup = new THREE.Group();
  deckGroup.name = 'sf5_platforms';
  const archGroup = new THREE.Group();
  archGroup.name = 'sf5_architecture';
  const parkourGroup = new THREE.Group();
  parkourGroup.name = 'sf5_parkour_props';
  const floraGroup = new THREE.Group();
  floraGroup.name = 'sf5_flora';
  const fxGroup = new THREE.Group();
  fxGroup.name = 'sf5_atmosphere_fx';
  const trapGroup = new THREE.Group();
  trapGroup.name = 'sf5_hazards';
  group.add(deckGroup, archGroup, parkourGroup, floraGroup, fxGroup, trapGroup);

  const banners: AnimatedBanner[] = [];
  const flames: AnimatedFlame[] = [];

  // 1. Walkable Platforms, Ramps & Rope Rails
  for (const p of SF5_PLATFORMS) {
    if (p.skipMesh) continue;
    const w = p.maxX - p.minX;
    const d = p.maxZ - p.minZ;
    const cx = (p.minX + p.maxX) * 0.5;
    const cz = (p.minZ + p.maxZ) * 0.5;
    const thick = p.thickness ?? 2.0;

    const mat =
      p.surface === 'wood' ? mats.wood :
      p.surface === 'bark' ? mats.bark :
      p.surface === 'root' ? mats.rootMat :
      p.surface === 'heartwood' ? mats.heartwood :
      p.surface === 'carved_shrine' ? mats.carvedShrine :
      p.surface === 'slate' ? mats.slate :
      p.surface === 'wet_rock' ? mats.wetRock :
      p.surface === 'dirt' ? mats.dirt :
      mats.mossStone;

    const tile = p.surface === 'wood' || p.surface === 'root' ? 3.2 : 4.2;
    if (p.rampAxis && p.startHeight !== undefined && p.endHeight !== undefined) {
      const sh = p.startHeight;
      const eh = p.endHeight;
      const dy = eh - sh;
      const dirSign = (p.rampEnd ?? 1) >= (p.rampStart ?? 0) ? 1 : -1;
      const run = p.rampAxis === 'x' ? w : d;
      const len = Math.hypot(run, dy);
      const ang = Math.atan2(dy, run) * dirSign;
      const mesh = new THREE.Mesh(
        makeWorldTiledBox(p.rampAxis === 'x' ? len : w, thick, p.rampAxis === 'z' ? len : d, tile),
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
    }

    // Canopy Walk suspension & east bridge rigging: exact quaternion rope rails, posts & underside trusses
    if (p.id === 'sf5_cw_susp_bridge_1' || p.id === 'sf5_cw_east_bridge') {
      const sh = p.startHeight ?? p.height;
      const eh = p.endHeight ?? p.height;
      const dy = eh - sh;
      const len = Math.hypot(w, dy);
      const dir = new THREE.Vector3(w, dy, 0).normalize();
      const postGeo = new THREE.CylinderGeometry(0.11, 0.13, 1.9, 6);
      for (const side of [-1, 1]) {
        const rz = cz + side * (d * 0.5 - 0.22);
        // Handrail using exact quaternion alignment (fixes inverted tilt bug!)
        const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, len, 6), mats.ropeMat);
        rail.position.set(cx, (sh + eh) * 0.5 + 1.08, rz);
        rail.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
        deckGroup.add(rail);
        // Lower safety cable
        const lowCable = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, len, 5), mats.ropeMat);
        lowCable.position.set(cx, (sh + eh) * 0.5 + 0.55, rz);
        lowCable.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
        deckGroup.add(lowCable);
        // Underside suspension catenary cable for monumental depth
        const sagCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(p.minX, sh - 0.3, rz),
          new THREE.Vector3(cx, (sh + eh) * 0.5 - 2.9, rz),
          new THREE.Vector3(p.maxX, eh - 0.3, rz),
        ]);
        deckGroup.add(new THREE.Mesh(new THREE.TubeGeometry(sagCurve, 12, 0.08, 5, false), mats.darkIron));
        // Vertical stanchion posts along deck edges
        const postCount = Math.max(4, Math.floor(w / 6.5));
        for (let k = 0; k <= postCount; k++) {
          const frac = k / postCount;
          const px = p.minX + frac * w;
          const py = sh + frac * dy;
          const post = new THREE.Mesh(postGeo, mats.wood);
          post.position.set(px, py + 0.35, rz);
          deckGroup.add(post);
        }
      }
    }
    // Gnarled organic living branch underside wrapping the 42m colossal branch highway
    if (p.id === 'sf5_cw_branch_highway') {
      const sh = p.startHeight ?? p.height;
      const eh = p.endHeight ?? p.height;
      const branchPts = [
        new THREE.Vector3(cx - 0.5, sh - 2.2, p.maxZ + 2.0),
        new THREE.Vector3(cx + 1.2, (sh + eh) * 0.5 - 1.6, cz + 8.0),
        new THREE.Vector3(cx - 1.1, (sh + eh) * 0.5 - 1.4, cz - 7.0),
        new THREE.Vector3(cx + 0.4, eh - 2.1, p.minZ - 2.0),
      ];
      const trunkTube = new THREE.Mesh(
        new THREE.TubeGeometry(new THREE.CatmullRomCurve3(branchPts), 22, 2.45, 9, false),
        mats.bark
      );
      deckGroup.add(trunkTube);
    }
    // Masonry support arches & balustrades under Forgotten Shrine spiral stairs & root tunnel sleepers
    if (p.id === 'sf5_fs_spiral_stair_1' || p.id === 'sf5_fs_spiral_stair_2') {
      const sh = p.startHeight ?? p.height;
      const eh = p.endHeight ?? p.height;
      const midY = (sh + eh) * 0.5;
      const pillar = new THREE.Mesh(makeWorldTiledBox(w * 0.72, midY - 34.0, d * 0.25, 3.8), mats.mossStone);
      pillar.position.set(cx, 34.0 + (midY - 34.0) * 0.5, cz);
      deckGroup.add(pillar);
    }
  }

  // 2. Enclosed Elliptical Blackwater Basin
  const waterMesh = addBlackwaterBasin(archGroup, mats);

  // 3. Structures Across Locations 6–10
  for (const s of SF5_STRUCTURES) {
    buildStructure(s, archGroup, mats, banners, isSoftwareGl);
  }

  // 4. Visual gate barrier for non-permanent SF5 gates
  for (const g of SF5_GATES) {
    if (g.isPermanentSeal) continue; // rendered by sf5_st_hw_east_seal
    const w = g.maxX - g.minX;
    const h = g.maxY - g.minY;
    const d = g.maxZ - g.minZ;
    const barrier = new THREE.Mesh(makeWorldTiledBox(w, h, d, 2.4), mats.darkIron);
    barrier.name = `sf5_gate_vis_${g.id}`;
    barrier.position.set((g.minX + g.maxX) * 0.5, (g.minY + g.maxY) * 0.5, (g.minZ + g.maxZ) * 0.5);
    archGroup.add(barrier);
  }

  // 5. 18 Curving Root Arches
  for (const ra of SF5_ROOT_ARCHES) {
    const pts = ra.points.map(([x, y, z]) => new THREE.Vector3(x, y, z));
    const curve = new THREE.CatmullRomCurve3(pts);
    const mat = ra.material === 'heartwood' ? mats.heartwood : ra.material === 'bark' ? mats.bark : mats.rootMat;
    const mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, 18, ra.radius, 8, false), mat);
    mesh.name = ra.id;
    archGroup.add(mesh);
  }

  // 6. Parkour Props Synced to All 36 SF-5 Anchors
  buildParkourProps(parkourGroup, mats);

  // 7. 10 Animated Cloth Banners (with real iron mounting brackets)
  SF5_BANNERS.forEach((b, i) => {
    addBannerMesh(archGroup, mats, banners, b.x, b.y, b.z, b.width, b.height, b.rotY, b.color, i * 0.91);
  });

  // 8. Grounded Instanced Colossal Forest Trees + Multi-Tier Irregular Canopy Clusters (NO mushroom spheres!)
  const treeCount = SF5_TREES.length;
  const trunkGeo = makeWorldTiledCylinder(0.66, 1.24, 1, 9, false, 6.0);
  trunkGeo.translate(0, 0.5, 0);
  const trunkInst = new THREE.InstancedMesh(trunkGeo, mats.bark, treeCount);
  const dummy = new THREE.Object3D();

  SF5_TREES.forEach((t, i) => {
    dummy.position.set(t.x, t.y, t.z);
    dummy.rotation.set(t.leanX, t.rotY, t.leanZ);
    dummy.scale.set(t.radius, t.height, t.radius);
    dummy.updateMatrix();
    trunkInst.setMatrixAt(i, dummy.matrix);
  });
  trunkInst.instanceMatrix.needsUpdate = true;
  floraGroup.add(trunkInst);

  // 3 irregular layered canopy tufts per tree (creates an enclosed, craggy dark forest ceiling!)
  const canopyTrees = SF5_TREES.filter((t) => t.hasCanopy);
  const lobeGeo = new THREE.IcosahedronGeometry(1, 0);
  const canopyLobeMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.96,
    metalness: 0.0,
  });
  mats.allMaterials.push(canopyLobeMat);
  const canopyInst = new THREE.InstancedMesh(lobeGeo, canopyLobeMat, Math.max(1, canopyTrees.length * 3));
  const tintPalette = [
    new THREE.Color(0x162921),
    new THREE.Color(0x1d3428),
    new THREE.Color(0x233d2e),
    new THREE.Color(0x14221d),
  ];
  let cIdx = 0;
  canopyTrees.forEach((t, i) => {
    const cr = t.radius * 3.8;
    for (let k = 0; k < 3; k++) {
      const ang = t.rotY + k * 2.15;
      const ox = Math.cos(ang) * cr * (0.35 + k * 0.14);
      const oz = Math.sin(ang) * cr * (0.35 + k * 0.14);
      const oy = t.y + t.height - 2.6 + (k - 1) * 2.2;
      dummy.position.set(t.x + ox, oy, t.z + oz);
      dummy.rotation.set(k * 0.4, ang, (k - 1) * 0.25);
      const sc = k === 0 ? 1.0 : k === 1 ? 0.82 : 0.72;
      dummy.scale.set(cr * sc, cr * 0.34 * sc, cr * 0.88 * sc);
      dummy.updateMatrix();
      canopyInst.setMatrixAt(cIdx, dummy.matrix);
      canopyInst.setColorAt(cIdx, tintPalette[(i + k) % tintPalette.length]);
      cIdx++;
    }
  });
  canopyInst.instanceMatrix.needsUpdate = true;
  if (canopyInst.instanceColor) canopyInst.instanceColor.needsUpdate = true;
  floraGroup.add(canopyInst);

  // Overhead dark canopy bridge boughs crossing the path to enclose sky views (SF-5.2)
  const roofBoughPositions: Array<[number, number, number, number]> = [
    [1260, 56, 16, 26], [1338, 57, 42, 32], [1420, 56, 19, 28],
    [1642, 54, 18, 38], [1798, 72, 38, 36], [1855, 75, 22, 42],
    [1912, 76, 12, 32],
  ];
  for (const [bx, by, bz, span] of roofBoughPositions) {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(bx - 4, by - 2.5, bz - span * 0.55),
      new THREE.Vector3(bx + 2, by + 2.8, bz),
      new THREE.Vector3(bx - 3, by - 2.0, bz + span * 0.55),
    ]);
    floraGroup.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 12, 1.85, 6, false), mats.bark));
  }

  // Dense ground undergrowth: instanced dark fern clusters & mossy rocks flanking SF-5
  const fernGeo = new THREE.ConeGeometry(1.1, 1.6, 5);
  fernGeo.translate(0, 0.7, 0);
  const fernCount = 96;
  const fernInst = new THREE.InstancedMesh(fernGeo, mats.foliageMid, fernCount);
  for (let i = 0; i < fernCount; i++) {
    const fx = 1222 + ((i * 8.9) % 800);
    const side = i % 2 === 0 ? -1 : 1;
    const fz = (fx >= 1580 && fx <= 1755 ? 18 : fx >= 1940 ? 24 : 20) + side * (11.5 + (i % 7) * 2.8);
    const fy = sampleSF5Height(fx, fz);
    dummy.position.set(fx, Math.max(22, fy - 0.35), fz);
    dummy.rotation.set((i % 3) * 0.14, i * 1.4, (i % 5) * 0.08);
    const fs = 0.8 + (i % 4) * 0.42;
    dummy.scale.set(fs * 1.35, fs * 0.75, fs * 1.35);
    dummy.updateMatrix();
    fernInst.setMatrixAt(i, dummy.matrix);
  }
  fernInst.instanceMatrix.needsUpdate = true;
  floraGroup.add(fernInst);

  // 8b. Stratified soft-edged Crimson Abyss Fog planes beneath elevated paths (matching SF-5 master collage)
  const mistCanvas = document.createElement('canvas');
  mistCanvas.width = 256;
  mistCanvas.height = 256;
  const mctx = mistCanvas.getContext('2d');
  if (mctx) {
    mctx.fillStyle = '#000000';
    mctx.fillRect(0, 0, 256, 256);
    const puffs = [
      [128, 128, 122, 0.92],
      [82, 108, 72, 0.55],
      [174, 142, 76, 0.58],
      [148, 86, 62, 0.45],
      [96, 168, 66, 0.48],
    ];
    for (const [px, py, pr, a] of puffs) {
      const g = mctx.createRadialGradient(px, py, pr * 0.08, px, py, pr);
      g.addColorStop(0.0, `rgba(255,255,255,${a})`);
      g.addColorStop(0.55, `rgba(200,200,200,${a * 0.45})`);
      g.addColorStop(1.0, 'rgba(0,0,0,0.0)');
      mctx.fillStyle = g;
      mctx.fillRect(0, 0, 256, 256);
    }
  }
  const mistAlphaTex = new THREE.CanvasTexture(mistCanvas);
  mistAlphaTex.needsUpdate = true;

  const crimsonMistMat = new THREE.MeshBasicMaterial({
    color: 0x8f1f26,
    alphaMap: mistAlphaTex,
    transparent: true,
    opacity: 0.34,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const deepCrimsonMistMat = new THREE.MeshBasicMaterial({
    color: 0x420b14,
    alphaMap: mistAlphaTex,
    transparent: true,
    opacity: 0.5,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  mats.allMaterials.push(crimsonMistMat, deepCrimsonMistMat);
  const mistZones: Array<[number, number, number, number, number]> = [
    [1308, 30.0, 26, 200, 96],   // Hunter's Ruins gorge
    [1490, 30.5, 4, 185, 82],    // Forgotten Shrine chasm
    [1850, 39.0, 24, 195, 118],  // Canopy Walk abyss
    [1850, 29.0, 24, 210, 130],  // Canopy Walk deep crimson floor
    [2018, 41.0, 24, 72, 72],    // Heartwood Chamber interior abyss
  ];
  mistZones.forEach(([mx, my, mz, mw, md], idx) => {
    const plane = new THREE.Mesh(
      new THREE.PlaneGeometry(mw, md),
      idx === 3 || idx === 4 ? deepCrimsonMistMat : crimsonMistMat
    );
    plane.rotation.x = -Math.PI / 2;
    plane.position.set(mx, my, mz);
    fxGroup.add(plane);
  });

  // 9. Instanced Hanging Vines (anchored cleanly to overhead root arches!)
  const vineGeo = new THREE.CylinderGeometry(0.08, 0.05, 1, 5);
  vineGeo.translate(0, -0.5, 0);
  const vineInst = new THREE.InstancedMesh(vineGeo, mats.vineMat, SF5_VINES.length);
  SF5_VINES.forEach((v, i) => {
    dummy.position.set(v.x, v.topY, v.z);
    dummy.rotation.set(0, 0, Math.sin(v.phase) * 0.06);
    dummy.scale.set(1, v.length, 1);
    dummy.updateMatrix();
    vineInst.setMatrixAt(i, dummy.matrix);
  });
  vineInst.instanceMatrix.needsUpdate = true;
  floraGroup.add(vineInst);

  // 10. Volumetric God-Ray Cones at Key Skylights & Heartwood Oculus
  const rayPositions: Array<[number, number, number, number, number]> = [
    [1296, 56, 17, 10, 32],
    [1504, 62, 0, 14, 42],
    [1662, 54, 14, 18, 46],
    [1854, 80, 22, 16, 48],
    [2018, 86, 24, 22, 58],
    [2018, 74, 24, 14, 34],
  ];
  for (const [rx, ry, rz, rad, h] of rayPositions) {
    const ray = new THREE.Mesh(new THREE.ConeGeometry(rad * 0.85, h * 0.85, 14, 1, true), mats.godRayMat);
    ray.position.set(rx, ry + h * 0.02, rz);
    ray.rotation.z = 0.08;
    fxGroup.add(ray);
  }

  // 11. 28 Lanterns / Braziers / Forge-Caged Hanging Lanterns / Sap Crystals + 6-Light Dynamic Pool
  const lanternNodes: LanternNode[] = [];
  SF5_LANTERNS.forEach((l, i) => {
    const color = new THREE.Color(l.colorHex);
    const holderMat = l.kind === 'sap_crystal' ? (l.colorHex === 0x62d8e8 ? mats.sapGlowCyan : mats.sapGlowEmerald) : mats.darkIron;
    if (l.kind === 'brazier') {
      const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.36, 2.2, 6), mats.darkIron);
      stand.position.set(l.x, l.y - 1.55, l.z);
      fxGroup.add(stand);
      const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.24, 0.58, 7), mats.darkIron);
      bowl.position.set(l.x, l.y - 0.38, l.z);
      fxGroup.add(bowl);
    } else if (l.kind === 'sap_crystal') {
      const shard = new THREE.Mesh(new THREE.OctahedronGeometry(0.52, 0), holderMat);
      shard.scale.set(0.65, 1.45, 0.65);
      shard.position.set(l.x, l.y, l.z);
      fxGroup.add(shard);
    } else if (l.kind === 'hanging_chain') {
      const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 5.2, 5), mats.darkIron);
      cord.position.set(l.x, l.y + 2.9, l.z);
      fxGroup.add(cord);
      // Forged iron octagonal lantern cage housing the glowing flame
      const cap = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.32, 6), mats.darkIron);
      cap.position.set(l.x, l.y + 0.44, l.z);
      fxGroup.add(cap);
      const bot = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.14, 0.22, 6), mats.darkIron);
      bot.position.set(l.x, l.y - 0.38, l.z);
      fxGroup.add(bot);
      for (let b = 0; b < 4; b++) {
        const ang = (b / 4) * Math.PI * 2;
        const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.65, 4), mats.darkIron);
        bar.position.set(l.x + Math.cos(ang) * 0.28, l.y + 0.02, l.z + Math.sin(ang) * 0.28);
        fxGroup.add(bar);
      }
    }
    const flameMat = new THREE.MeshBasicMaterial({ color: l.colorHex });
    mats.allMaterials.push(flameMat);
    const flame = new THREE.Mesh(new THREE.SphereGeometry(l.kind === 'sap_crystal' ? 0.22 : 0.24, 7, 6), flameMat);
    flame.position.set(l.x, l.y + (l.kind === 'brazier' ? -0.1 : 0.02), l.z);
    fxGroup.add(flame);
    flames.push({ mesh: flame, baseScale: 1.0, phase: i * 1.13 });
    lanternNodes.push({
      x: l.x,
      y: l.y,
      z: l.z,
      color,
      baseIntensity: l.kind === 'sap_crystal' ? 2.4 : 2.9,
      phase: i * 1.13,
    });
  });

  const lightDescriptors: WorldLightDescriptor[] = lanternNodes.map((ln) => ({
    x: ln.x,
    y: ln.y,
    z: ln.z,
    color: ln.color.getHex(),
    intensity: ln.baseIntensity,
    distance: 26,
    decay: 1.4,
    phase: ln.phase,
    pulseSpeed: 5.2,
    pulseAmp: 0.12,
    region: 'sf5',
    maxActiveDist: 90,
  }));

  // 12. Live SF-2 Mechanical Hazards & Visual Sync
  const hazards = createSF5HazardSystem();
  const trapVisuals = buildHazardVisuals(hazards, trapGroup, mats);

  // Track unique geometries created under group for deterministic dispose()
  group.traverse((obj) => {
    if (obj instanceof THREE.Mesh || obj instanceof THREE.InstancedMesh) {
      ownedGeos.push(obj.geometry);
    }
  });

  // Update uses global proximity lighting pool in engine.ts (no per-world sort)

  const update = (time: number, playerX: number, playerY: number, playerZ: number) => {
    // Scroll dark water ripples subtly
    mats.tex.waterRippleMap.offset.x = (time * 0.015) % 1;
    mats.tex.waterRippleMap.offset.y = (time * 0.008) % 1;
    waterMesh.position.y = SF5_WATER_BASIN.surfaceY + Math.sin(time * 0.7) * 0.04;

    // Gentle banner breeze sway
    for (let i = 0; i < banners.length; i++) {
      const b = banners[i];
      b.mesh.rotation.x = 0.06 + Math.sin(time * 1.8 + b.phase) * 0.08;
      b.mesh.rotation.z = b.baseRotZ + Math.cos(time * 1.3 + b.phase) * 0.04;
    }

    // Flame & sap crystal pulse
    for (let i = 0; i < flames.length; i++) {
      const f = flames[i];
      const s = f.baseScale * (0.9 + Math.sin(time * 6.0 + f.phase) * 0.14);
      f.mesh.scale.setScalar(s);
    }

    // Subtle vine sway via instance matrix update
    for (let i = 0; i < SF5_VINES.length; i++) {
      const v = SF5_VINES[i];
      dummy.position.set(v.x, v.topY, v.z);
      dummy.rotation.set(Math.sin(time * 0.9 + v.phase) * 0.05, 0, Math.cos(time * 0.7 + v.phase) * 0.06);
      dummy.scale.set(1, v.length, 1);
      dummy.updateMatrix();
      vineInst.setMatrixAt(i, dummy.matrix);
    }
    vineInst.instanceMatrix.needsUpdate = true;

    void playerY;

    // Sync live SF-2 mechanical trap visuals (distance-culled beyond 95m for lean mobile frame times)
    const cullDistSq = 95 * 95;
    for (let i = 0; i < hazards.instances.length; i++) {
      const inst = hazards.instances[i];
      const vis = trapVisuals[i];
      if (!vis) continue;
      const hx = inst.x - playerX;
      const hz = inst.z - playerZ;
      if (hx * hx + hz * hz > cullDistSq) continue;
      if (inst.def.type === 'pendulum' && vis.swingPivot) {
        if (inst.def.swingAxis === 'x') vis.swingPivot.rotation.x = inst.angle;
        else vis.swingPivot.rotation.z = inst.angle;
      } else {
        vis.root.position.set(inst.x, inst.y, inst.z);
        if (inst.def.type === 'blade_cutter' && vis.spinMesh) {
          if (inst.def.orientation === 'horizontal') vis.spinMesh.rotation.y = time * 8.0;
          else vis.spinMesh.rotation.x = time * 8.0;
        } else if (inst.def.type === 'rolling_hazard' && vis.spinMesh) {
          vis.root.visible = inst.phase !== 'respawning';
          if (vis.spinAxis === 'x') vis.spinMesh.rotation.x = -inst.angle;
          else vis.spinMesh.rotation.z = -inst.angle;
        } else if (inst.def.type === 'floor_spikes' && vis.spikeGroup) {
          vis.spikeGroup.position.y = inst.spikeExtension;
        } else if (inst.def.type === 'platform') {
          vis.root.visible = inst.phase !== 'collapsed';
          if (inst.phase === 'triggered') {
            vis.root.position.x = inst.x + Math.sin(time * 55) * 0.08;
          }
        }
      }
    }
  };

  const dispose = () => {
    const seen = new Set<THREE.BufferGeometry>();
    for (const geo of ownedGeos) {
      if (!seen.has(geo)) {
        seen.add(geo);
        geo.dispose();
      }
    }
    for (const m of mats.allMaterials) m.dispose();
    mats.tex.dispose();
  };

  return {
    group,
    hazards,
    boxColliders: SF5_BOX_COLLIDERS,
    cylinderColliders: SF5_CYLINDER_COLLIDERS,
    lightDescriptors,
    update,
    dispose,
  };
}
