import * as THREE from 'three';
import type { BoxCollider, CylinderCollider } from '../types';
import { createCSHazardSystem, type CSHazardSystem } from './csHazards';
import {
  CS_BANNERS,
  CS_BOX_COLLIDERS,
  CS_CYLINDER_COLLIDERS,
  CS_GATES,
  CS_LANTERNS,
  CS_PLATFORMS,
  CS_ROOT_ARCHES,
  CS_STRUCTURES,
  CS_WATER_BODIES,
  CS_WATERFALLS,
} from './csLayout';
import { CS_PARKOUR_ANCHORS } from './csParkourMap';
import { createCSTextures, type CSTexturePack } from './csTextures';
import type { CSStructureDef, CSSurface } from './csTypes';
import type { WorldLightDescriptor } from '../regionVisibility';
import { batchStaticGroupByMaterial } from '../staticBatcher';

export interface CSWorldHandle {
  group: THREE.Group;
  hazards: CSHazardSystem;
  boxColliders: BoxCollider[];
  cylinderColliders: CylinderCollider[];
  lightDescriptors: WorldLightDescriptor[];
  update: (time: number, playerX: number, playerY: number, playerZ: number) => void;
  dispose: () => void;
}

interface CSAnimatedTrap {
  id: string;
  root: THREE.Group;
  spinMeshes: Array<{ obj: THREE.Object3D; axis: 'x' | 'y' | 'z'; speed: number }>;
  swingPivot?: THREE.Group;
  swingAxis?: 'x' | 'z';
  spikeGroup?: THREE.Group;
  baseY: number;
  cx: number;
  cz: number;
}

interface CSMatLib {
  tex: CSTexturePack;
  blackStone: THREE.MeshStandardMaterial;
  swampCobble: THREE.MeshStandardMaterial;
  wetRock: THREE.MeshStandardMaterial;
  darkTimber: THREE.MeshStandardMaterial;
  ancientBronze: THREE.MeshStandardMaterial;
  swampBark: THREE.MeshStandardMaterial;
  blightedBark: THREE.MeshStandardMaterial;
  darkIron: THREE.MeshStandardMaterial;
  bladeSteel: THREE.MeshStandardMaterial;
  mossSlate: THREE.MeshStandardMaterial;
  statueStone: THREE.MeshStandardMaterial;
  cavernRock: THREE.MeshStandardMaterial;
  foliageEmerald: THREE.MeshStandardMaterial;
  foliagePlum: THREE.MeshStandardMaterial;
  bannerCrimson: THREE.MeshStandardMaterial;
  bannerTattered: THREE.MeshStandardMaterial;
  amberWindow: THREE.MeshBasicMaterial;
  crimsonWindow: THREE.MeshBasicMaterial;
  furnaceCore: THREE.MeshBasicMaterial;
  cyanRune: THREE.MeshBasicMaterial;
  emeraldGlow: THREE.MeshBasicMaterial;
  waterfallR12: THREE.MeshBasicMaterial;
  waterfallMat: THREE.MeshBasicMaterial;
  waterR1: THREE.MeshStandardMaterial;
  waterR2: THREE.MeshStandardMaterial;
  waterR3: THREE.MeshStandardMaterial;
  ropeMat: THREE.MeshStandardMaterial;
  mistTeal: THREE.MeshBasicMaterial;
  mistCrimson: THREE.MeshBasicMaterial;
  all: THREE.Material[];
}

function makeWorldBox(w: number, h: number, d: number, tile = 4.5): THREE.BoxGeometry {
  const geo = new THREE.BoxGeometry(w, h, d);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const nrm = geo.attributes.normal as THREE.BufferAttribute;
  const uv = geo.attributes.uv as THREE.BufferAttribute;
  const inv = 1 / Math.max(0.5, tile);
  for (let i = 0; i < pos.count; i++) {
    const nx = Math.abs(nrm.getX(i));
    const ny = Math.abs(nrm.getY(i));
    if (ny > 0.5) uv.setXY(i, pos.getX(i) * inv, pos.getZ(i) * inv);
    else if (nx > 0.5) uv.setXY(i, pos.getZ(i) * inv, pos.getY(i) * inv);
    else uv.setXY(i, pos.getX(i) * inv, pos.getY(i) * inv);
  }
  uv.needsUpdate = true;
  return geo;
}

function makeMatLib(maxAniso: number): CSMatLib {
  const tex = createCSTextures(maxAniso);
  const blackStone = new THREE.MeshStandardMaterial({
    color: 0xaab8b6,
    map: tex.blackStoneMap,
    bumpMap: tex.blackStoneBump,
    bumpScale: 0.22,
    roughness: 0.78,
    metalness: 0.08,
  });
  const swampCobble = new THREE.MeshStandardMaterial({
    color: 0xa8b8b2,
    map: tex.swampCobbleMap,
    bumpMap: tex.blackStoneBump,
    bumpScale: 0.16,
    roughness: 0.82,
    metalness: 0.05,
  });
  const wetRock = new THREE.MeshStandardMaterial({
    color: 0x5c7274,
    map: tex.blackStoneMap,
    bumpMap: tex.blackStoneBump,
    bumpScale: 0.28,
    roughness: 0.58,
    metalness: 0.12,
  });
  const cavernRock = new THREE.MeshStandardMaterial({
    color: 0x2a3638,
    map: tex.blackStoneMap,
    bumpMap: tex.blackStoneBump,
    bumpScale: 0.34,
    roughness: 0.94,
    metalness: 0.02,
    side: THREE.DoubleSide,
  });
  const darkTimber = new THREE.MeshStandardMaterial({
    color: 0x8e6b4f,
    map: tex.darkTimberMap,
    roughness: 0.88,
    metalness: 0.04,
  });
  const ancientBronze = new THREE.MeshStandardMaterial({
    color: 0xe6be78,
    map: tex.ancientBronzeMap,
    roughness: 0.34,
    metalness: 0.84,
    emissive: 0x3b260c,
    emissiveIntensity: 0.25,
  });
  const swampBark = new THREE.MeshStandardMaterial({
    color: 0x887d6d,
    map: tex.swampBarkMap,
    roughness: 0.92,
    metalness: 0.02,
  });
  const blightedBark = new THREE.MeshStandardMaterial({
    color: 0x9b6676,
    map: tex.blightedBarkMap,
    emissive: 0x450d20,
    emissiveIntensity: 0.38,
    roughness: 0.86,
    metalness: 0.04,
  });
  const darkIron = new THREE.MeshStandardMaterial({
    color: 0x4b535c,
    roughness: 0.44,
    metalness: 0.82,
  });
  const bladeSteel = new THREE.MeshStandardMaterial({
    color: 0xc2ccd4,
    roughness: 0.24,
    metalness: 0.92,
  });
  const mossSlate = new THREE.MeshStandardMaterial({
    color: 0x5c716b,
    map: tex.blackStoneMap,
    roughness: 0.82,
    metalness: 0.08,
  });
  const statueStone = new THREE.MeshStandardMaterial({
    color: 0x8ea0a4,
    map: tex.blackStoneMap,
    bumpMap: tex.blackStoneBump,
    bumpScale: 0.16,
    roughness: 0.72,
    metalness: 0.1,
  });
  const foliageEmerald = new THREE.MeshStandardMaterial({
    color: 0x1e4334,
    roughness: 0.92,
    metalness: 0.0,
    side: THREE.DoubleSide,
  });
  const foliagePlum = new THREE.MeshStandardMaterial({
    color: 0x5c233f,
    emissive: 0x29081a,
    emissiveIntensity: 0.32,
    roughness: 0.88,
    metalness: 0.0,
    side: THREE.DoubleSide,
  });
  const bannerCrimson = new THREE.MeshStandardMaterial({
    color: 0xd9a8a4,
    map: tex.citadelBannerMap,
    roughness: 0.78,
    metalness: 0.06,
    side: THREE.DoubleSide,
  });
  const bannerTattered = new THREE.MeshStandardMaterial({
    color: 0x625a55,
    map: tex.citadelBannerMap,
    roughness: 0.92,
    metalness: 0.02,
    side: THREE.DoubleSide,
  });
  const amberWindow = new THREE.MeshBasicMaterial({ color: 0xffb352 });
  const crimsonWindow = new THREE.MeshBasicMaterial({ color: 0xff3b52 });
  const furnaceCore = new THREE.MeshBasicMaterial({ color: 0xff5a2e });
  const cyanRune = new THREE.MeshBasicMaterial({ color: 0x52e0d4 });
  const emeraldGlow = new THREE.MeshBasicMaterial({ color: 0x45e08f });
  const waterfallMat = new THREE.MeshBasicMaterial({
    map: tex.waterfallTex,
    color: 0xaee8ec,
    transparent: true,
    opacity: 0.72,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const waterfallR12 = waterfallMat;
  const waterR1 = new THREE.MeshStandardMaterial({
    color: 0x1d4d52,
    map: tex.swampWaterMap,
    roughness: 0.24,
    metalness: 0.36,
    transparent: true,
    opacity: 0.88,
  });
  const waterR2 = new THREE.MeshStandardMaterial({
    color: 0x153e48,
    map: tex.swampWaterMap,
    roughness: 0.22,
    metalness: 0.42,
    transparent: true,
    opacity: 0.88,
  });
  const waterR3 = new THREE.MeshStandardMaterial({
    color: 0x2a1422,
    map: tex.swampWaterMap,
    roughness: 0.26,
    metalness: 0.36,
    emissive: 0x2a0814,
    emissiveIntensity: 0.28,
    transparent: true,
    opacity: 0.9,
  });
  const ropeMat = new THREE.MeshStandardMaterial({ color: 0x9b8058, roughness: 0.92, metalness: 0.0 });
  const mistTeal = new THREE.MeshBasicMaterial({
    color: 0x5eb8bc,
    alphaMap: tex.mistAlphaTex,
    transparent: true,
    opacity: 0.2,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const mistCrimson = new THREE.MeshBasicMaterial({
    color: 0xc23462,
    alphaMap: tex.mistAlphaTex,
    transparent: true,
    opacity: 0.24,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  const all: THREE.Material[] = [
    blackStone, swampCobble, wetRock, cavernRock, darkTimber, ancientBronze,
    swampBark, blightedBark, darkIron, bladeSteel, mossSlate, statueStone,
    foliageEmerald, foliagePlum, bannerCrimson, bannerTattered, amberWindow,
    crimsonWindow, furnaceCore, cyanRune, emeraldGlow, waterfallMat,
    waterR1, waterR2, waterR3, ropeMat, mistTeal, mistCrimson,
  ];
  return {
    tex, blackStone, swampCobble, wetRock, darkTimber, ancientBronze,
    swampBark, blightedBark, darkIron, bladeSteel, mossSlate, statueStone,
    cavernRock, foliageEmerald, foliagePlum, bannerCrimson, bannerTattered,
    amberWindow, crimsonWindow, furnaceCore, cyanRune, emeraldGlow,
    waterfallR12, waterfallMat, waterR1, waterR2, waterR3, ropeMat,
    mistTeal, mistCrimson, all,
  };
}

function surfaceToMat(m: CSMatLib, s: CSSurface): THREE.MeshStandardMaterial {
  switch (s) {
    case 'swamp_cobble': return m.swampCobble;
    case 'wet_rock': return m.wetRock;
    case 'dark_timber': return m.darkTimber;
    case 'ancient_bronze': return m.ancientBronze;
    case 'swamp_bark': return m.swampBark;
    case 'blighted_bark': return m.blightedBark;
    case 'dark_iron': return m.darkIron;
    case 'moss_slate': return m.mossSlate;
    default: return m.blackStone;
  }
}

function buildHoodedStatue(s: CSStructureDef, m: CSMatLib, isSpear: boolean): THREE.Group {
  const g = new THREE.Group();
  g.position.set(s.x, s.y, s.z);
  g.rotation.y = s.rotY;
  const H = s.height;
  const pedH = H * 0.2;

  // Tiered carved pedestal
  const base1 = new THREE.Mesh(makeWorldBox(s.width * 1.15, pedH * 0.55, s.depth * 1.15), m.blackStone);
  base1.position.y = pedH * 0.275;
  const base2 = new THREE.Mesh(makeWorldBox(s.width * 0.88, pedH * 0.45, s.depth * 0.88), m.statueStone);
  base2.position.y = pedH * 0.775;
  g.add(base1, base2);

  // Flowing monolithic cloaked robe
  const robeBot = new THREE.Mesh(new THREE.CylinderGeometry(s.width * 0.26, s.width * 0.42, H * 0.48, 10), m.statueStone);
  robeBot.position.y = pedH + H * 0.24;
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(s.width * 0.34, s.width * 0.27, H * 0.22, 10), m.statueStone);
  torso.position.y = pedH + H * 0.56;
  // Shoulder mantle / draped cowl
  const mantle = new THREE.Mesh(new THREE.ConeGeometry(s.width * 0.42, H * 0.22, 10), m.statueStone);
  mantle.position.y = pedH + H * 0.64;
  mantle.rotation.z = 0.04;
  g.add(robeBot, torso, mantle);

  // Deep hooded cowl head with dark recessed shadow face
  const hood = new THREE.Mesh(new THREE.ConeGeometry(s.width * 0.22, H * 0.2, 8), m.statueStone);
  hood.position.set(0, pedH + H * 0.76, s.depth * 0.02);
  hood.rotation.x = 0.16;
  const voidFace = new THREE.Mesh(new THREE.SphereGeometry(s.width * 0.11, 8, 8), new THREE.MeshBasicMaterial({ color: 0x090c0e }));
  voidFace.position.set(0, pedH + H * 0.71, s.depth * 0.11);
  g.add(hood, voidFace);

  // Raised arm holding monumental staff or spear
  const weapon = new THREE.Group();
  weapon.position.set(s.width * 0.34, pedH + H * 0.42, s.depth * 0.18);
  weapon.rotation.z = isSpear ? -0.18 : 0.04;
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.2, H * 0.78, 8), m.darkIron);
  weapon.add(shaft);
  if (isSpear) {
    const head = new THREE.Mesh(new THREE.ConeGeometry(0.55, 2.8, 6), m.bladeSteel);
    head.position.y = H * 0.44;
    weapon.add(head);
  } else {
    const finial = new THREE.Mesh(new THREE.OctahedronGeometry(0.68, 0), m.ancientBronze);
    finial.position.y = H * 0.41;
    weapon.add(finial);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(s.width * 0.28, 1.3, 1.2), m.statueStone);
    arm.position.set(-s.width * 0.12, 1.6, -0.3);
    arm.rotation.z = -0.35;
    weapon.add(arm);
  }
  g.add(weapon);
  return g;
}

function buildWaterwheel(s: CSStructureDef, m: CSMatLib): { group: THREE.Group; wheel: THREE.Group } {
  const g = new THREE.Group();
  g.position.set(s.x, s.y, s.z);
  const wheel = new THREE.Group();
  const R = s.height * 0.48;

  // Dual wooden outer rims
  for (const dz of [-1.8, 1.8]) {
    const rim = new THREE.Mesh(new THREE.TorusGeometry(R, 0.46, 8, 24), m.darkTimber);
    rim.position.z = dz;
    wheel.add(rim);
    const innerRim = new THREE.Mesh(new THREE.TorusGeometry(R * 0.65, 0.28, 6, 20), m.darkIron);
    innerRim.position.z = dz;
    wheel.add(innerRim);
  }
  // Spokes + bucket paddles
  const spokeCount = 12;
  for (let i = 0; i < spokeCount; i++) {
    const a = (i / spokeCount) * Math.PI * 2;
    const spoke = new THREE.Mesh(new THREE.BoxGeometry(R * 1.96, 0.4, 0.36), m.darkTimber);
    spoke.rotation.z = a;
    wheel.add(spoke);
    const paddle = new THREE.Mesh(new THREE.BoxGeometry(0.45, 2.2, 4.2), m.darkTimber);
    paddle.position.set(Math.cos(a) * R, Math.sin(a) * R, 0);
    paddle.rotation.z = a;
    wheel.add(paddle);
  }
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.4, 6.2, 10), m.darkIron);
  hub.rotation.x = Math.PI / 2;
  wheel.add(hub);
  g.add(wheel);

  // Stone axle piers framing the wheel
  for (const dz of [-3.4, 3.4]) {
    const pier = new THREE.Mesh(makeWorldBox(4.0, 14, 2.0), m.blackStone);
    pier.position.set(0, -5.0, dz);
    g.add(pier);
  }
  return { group: g, wheel };
}

function buildArmillaryAstrolabe(s: CSStructureDef, m: CSMatLib): { group: THREE.Group; rings: THREE.Mesh[] } {
  const g = new THREE.Group();
  g.position.set(s.x, s.y, s.z);

  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(3.8, 4.6, 4.2, 8), m.blackStone);
  plinth.position.y = 2.1;
  g.add(plinth);
  const cradle = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 2.0, 2.0, 8), m.ancientBronze);
  cradle.position.y = 5.0;
  g.add(cradle);

  const centerY = 10.6;
  const radii = [5.1, 4.3, 3.5, 2.6];
  const rings: THREE.Mesh[] = [];
  radii.forEach((r, idx) => {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(r, 0.24 - idx * 0.025, 8, 28), m.ancientBronze);
    ring.position.y = centerY;
    ring.rotation.set(idx * 0.6, idx * 0.85, idx * 0.35);
    g.add(ring);
    rings.push(ring);
  });

  const core = new THREE.Mesh(new THREE.SphereGeometry(0.92, 12, 10), m.amberWindow);
  core.position.y = centerY;
  g.add(core);
  return { group: g, rings };
}

function buildBuilding(s: CSStructureDef, m: CSMatLib): THREE.Group {
  const g = new THREE.Group();
  g.position.set(s.x, s.y, s.z);
  g.rotation.y = s.rotY;

  const isBlighted = s.kind === 'blighted_citadel' || s.hasCrimsonWindows;
  const isTower = s.kind === 'watch_tower' || s.kind === 'citadel_tower' || s.kind === 'submerged_tower';
  const body = new THREE.Mesh(makeWorldBox(s.width, s.height, s.depth, 5.0), m.blackStone);
  body.position.y = s.height * 0.5;
  g.add(body);

  // Corner buttress pilasters
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const pil = new THREE.Mesh(makeWorldBox(1.5, s.height * 1.02, 1.5, 4.0), m.wetRock);
      pil.position.set(sx * (s.width * 0.48), s.height * 0.5, sz * (s.depth * 0.48));
      g.add(pil);
    }
  }

  // Roof style matching reference architecture
  if (s.roofStyle === 'pitched') {
    const roof = new THREE.Mesh(new THREE.ConeGeometry(Math.max(s.width, s.depth) * 0.72, isTower ? 11 : 6.5, 4), m.mossSlate);
    roof.rotation.y = Math.PI / 4;
    roof.position.y = s.height + (isTower ? 5.5 : 3.25);
    g.add(roof);
  } else if (s.roofStyle === 'domed') {
    const dome = new THREE.Mesh(new THREE.SphereGeometry(s.width * 0.48, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.52), m.mossSlate);
    dome.position.y = s.height;
    g.add(dome);
  } else if (s.roofStyle === 'battlement') {
    const stepX = Math.max(2.4, s.width / 6);
    for (let x = -s.width * 0.45; x <= s.width * 0.46; x += stepX) {
      for (const sz of [-1, 1]) {
        const merlon = new THREE.Mesh(new THREE.BoxGeometry(1.4, 2.2, 1.2), m.blackStone);
        merlon.position.set(x, s.height + 1.1, sz * (s.depth * 0.46));
        g.add(merlon);
      }
    }
  }

  // Glowing amber (Regions I/II) or furnace-crimson (Region III) arched windows
  if (s.hasAmberWindows || s.hasCrimsonWindows) {
    const winMat = isBlighted ? m.crimsonWindow : m.amberWindow;
    const cols = Math.max(2, Math.floor(s.width / 5.5));
    const rows = Math.max(2, Math.floor(s.height / 8.5));
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (r === 0 && c === Math.floor(cols / 2) && s.kind === 'blighted_citadel') {
          // Monumental furnace-lit crimson portal arch matching Region III center!
          const portal = new THREE.Mesh(new THREE.BoxGeometry(6.8, 10.5, 0.8), m.furnaceCore);
          portal.position.set(0, 8.2, s.depth * 0.5 + 0.2);
          g.add(portal);
          continue;
        }
        const wx = -s.width * 0.34 + (cols === 1 ? 0 : (c / (cols - 1)) * s.width * 0.68);
        const wy = s.height * 0.22 + r * (s.height * 0.66 / Math.max(1, rows));
        const w = isBlighted ? 1.8 : 1.35;
        const h = isBlighted ? 3.2 : 2.3;
        const win = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.45), winMat);
        win.position.set(wx, wy, s.depth * 0.5 + 0.14);
        g.add(win);
        if (isTower || s.kind === 'settlement_house') {
          const sideWin = new THREE.Mesh(new THREE.BoxGeometry(0.45, h, w), winMat);
          sideWin.position.set(s.width * 0.5 + 0.14, wy, wx * 0.55);
          g.add(sideWin);
        }
      }
    }
  }

  return g;
}

function buildElderTree(s: CSStructureDef, m: CSMatLib, isBlighted: boolean): THREE.Group {
  const g = new THREE.Group();
  g.position.set(s.x, s.y, s.z);
  const bark = isBlighted ? m.blightedBark : m.swampBark;
  const foliage = isBlighted ? m.foliagePlum : m.foliageEmerald;

  // Massive buttressed trunk
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(s.width * 0.16, s.width * 0.32, s.height * 0.72, 10), bark);
  trunk.position.y = s.height * 0.34;
  g.add(trunk);

  // Flared root buttresses
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const pts = [
      new THREE.Vector3(Math.cos(a) * s.width * 0.18, s.height * 0.32, Math.sin(a) * s.width * 0.18),
      new THREE.Vector3(Math.cos(a) * s.width * 0.42, s.height * 0.12, Math.sin(a) * s.width * 0.42),
      new THREE.Vector3(Math.cos(a) * s.width * 0.72, 0, Math.sin(a) * s.width * 0.72),
    ];
    const root = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 10, 1.4, 7, false), bark);
    g.add(root);
  }

  // Sweeping spreading canopy boughs pressing toward cavern ceiling
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 + 0.3;
    const spread = s.width * (1.2 + (i % 2) * 0.45);
    const pts = [
      new THREE.Vector3(0, s.height * 0.56, 0),
      new THREE.Vector3(Math.cos(a) * spread * 0.55, s.height * 0.74, Math.sin(a) * spread * 0.55),
      new THREE.Vector3(Math.cos(a) * spread, s.height * 0.8 + (i % 3) * 2.5, Math.sin(a) * spread),
    ];
    const limb = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 12, 1.35, 7, false), bark);
    g.add(limb);

    const crown = new THREE.Mesh(new THREE.DodecahedronGeometry(8.5 + (i % 3) * 2.4, 1), foliage);
    crown.scale.set(1.5, 0.55, 1.4);
    crown.position.copy(pts[2]).add(new THREE.Vector3(0, 2.2, 0));
    g.add(crown);
  }
  const topCrown = new THREE.Mesh(new THREE.DodecahedronGeometry(12.5, 1), foliage);
  topCrown.scale.set(1.7, 0.52, 1.5);
  topCrown.position.y = s.height * 0.86;
  g.add(topCrown);

  return g;
}

export function buildCursedSwampWorld(isSoftwareGl: boolean, maxAniso: number): CSWorldHandle {
  const group = new THREE.Group();
  group.name = 'cursed_swamp_district';
  const m = makeMatLib(maxAniso);
  const hazards = createCSHazardSystem();

  // =========================================================================
  // 1. STRICTLY ENCLOSED UNDERGROUND CAVERN SHELL (NO OUTDOOR SKY!)
  // =========================================================================
  const cavernShell = new THREE.Group();
  cavernShell.name = 'cs_enclosed_cavern_shell';

  // Continuous curved stone vault ceiling covering x=2090..3330, z=-78..92
  const vaultGeo = new THREE.CylinderGeometry(86, 86, 1250, 18, 1, true, 0, Math.PI);
  vaultGeo.rotateZ(Math.PI / 2);
  vaultGeo.scale(1, 0.55, 1);
  const vault = new THREE.Mesh(vaultGeo, m.cavernRock);
  vault.position.set(2710, 68, 8);
  cavernShell.add(vault);

  // North, South, East & West enclosing subterranean rock cliff walls
  const northCliff = new THREE.Mesh(makeWorldBox(1260, 120, 18, 14), m.cavernRock);
  northCliff.position.set(2710, 56, -70);
  const southCliff = new THREE.Mesh(makeWorldBox(1260, 120, 18, 14), m.cavernRock);
  southCliff.position.set(2710, 56, 86);
  const eastEndWall = new THREE.Mesh(makeWorldBox(20, 110, 170, 14), m.cavernRock);
  eastEndWall.position.set(3318, 55, 8);
  // Subtle west seam bulkhead framing SF-5 -> Cursed Swamp breach spur without blocking z=34..46
  const westBulkheadN = new THREE.Mesh(makeWorldBox(14, 90, 96, 12), m.cavernRock);
  westBulkheadN.position.set(2106, 62, -16);
  cavernShell.add(northCliff, southCliff, eastEndWall, westBulkheadN);

  // Massive ceiling ribs & stalactites giving monumental underground depth
  const ribGeo = new THREE.TorusGeometry(82, 4.4, 7, 16, Math.PI);
  const stalGeo = new THREE.ConeGeometry(2.6, 16, 6);
  for (let x = 2160; x <= 3280; x += 64) {
    const rib = new THREE.Mesh(ribGeo, x >= 2980 ? m.blightedBark : m.cavernRock);
    rib.position.set(x, 66, 8);
    rib.rotation.y = Math.PI / 2;
    rib.scale.set(1, 0.56, 1);
    cavernShell.add(rib);

    for (let s = 0; s < 3; s++) {
      const st = new THREE.Mesh(stalGeo, m.wetRock);
      const zOff = -36 + ((x * 7 + s * 37) % 82);
      st.position.set(x + (s - 1) * 14, 98 - (s % 2) * 4, zOff);
      st.rotation.x = Math.PI;
      const sc = 0.8 + ((x + s) % 4) * 0.28;
      st.scale.set(sc, sc * 1.15, sc);
      cavernShell.add(st);
    }
  }
  group.add(cavernShell);

  // =========================================================================
  // 2. PLAYABLE PLATFORMS, ARCHED BRIDGES, RAMPS & VIADUCTS
  // =========================================================================
  const platGroup = new THREE.Group();
  platGroup.name = 'cs_platforms';
  for (const p of CS_PLATFORMS) {
    const w = p.maxX - p.minX;
    const d = p.maxZ - p.minZ;
    const cx = (p.minX + p.maxX) * 0.5;
    const cz = (p.minZ + p.maxZ) * 0.5;
    const thick = p.thickness ?? 2.4;
    const mat = surfaceToMat(m, p.surface);

    if (p.rampAxis && p.startHeight !== undefined && p.endHeight !== undefined) {
      const dy = p.endHeight - p.startHeight;
      const len = p.rampAxis === 'x' ? w : d;
      const hypot = Math.hypot(len, dy);
      const angle = Math.atan2(dy, len);
      const rampGeo = p.rampAxis === 'x' ? makeWorldBox(hypot, thick, d, 4.0) : makeWorldBox(w, thick, hypot, 4.0);
      const mesh = new THREE.Mesh(rampGeo, mat);
      mesh.position.set(cx, (p.startHeight + p.endHeight) * 0.5 - thick * 0.5, cz);
      if (p.rampAxis === 'x') mesh.rotation.z = angle;
      else mesh.rotation.x = -angle;
      platGroup.add(mesh);
    } else if (p.isArchedBridge) {
      const segs = 12;
      const segW = w / segs;
      for (let i = 0; i < segs; i++) {
        const t0 = i / segs;
        const t1 = (i + 1) / segs;
        const tm = (t0 + t1) * 0.5;
        const y0 = Math.sin(t0 * Math.PI) * 2.4;
        const y1 = Math.sin(t1 * Math.PI) * 2.4;
        const ym = (y0 + y1) * 0.5;
        const segLen = Math.hypot(segW + 0.25, y1 - y0);
        const tilt = Math.atan2(y1 - y0, segW);
        const deck = new THREE.Mesh(makeWorldBox(segLen, 2.2, d, 4.0), mat);
        deck.position.set(p.minX + tm * w, p.height + ym - 1.1, cz);
        deck.rotation.z = tilt;
        platGroup.add(deck);
        if (i % 4 === 0 || i === segs - 1) {
          const pier = new THREE.Mesh(makeWorldBox(2.8, 28, d * 0.94, 4.5), m.blackStone);
          pier.position.set(p.minX + tm * w, p.height + ym - 15.2, cz);
          platGroup.add(pier);
        }
        for (const sz of [-1, 1]) {
          const rail = new THREE.Mesh(makeWorldBox(segLen + 0.08, 0.85, 0.58, 3.5), m.blackStone);
          rail.position.set(p.minX + tm * w, p.height + ym + 0.42, cz + sz * (d * 0.5 - 0.28));
          rail.rotation.z = tilt;
          platGroup.add(rail);
        }
      }
      // Smooth abutment ramps down to neighbouring streets
      for (const side of [-1, 1]) {
        const abut = new THREE.Mesh(makeWorldBox(4.8, 2.2, d * 0.98, 4.0), mat);
        abut.position.set(side < 0 ? p.minX - 1.6 : p.maxX + 1.6, p.height - 1.7, cz);
        abut.rotation.z = side < 0 ? 0.28 : -0.28;
        platGroup.add(abut);
      }
      // Iconic Region III overhead suspended grinder rail frame spanning the stone viaduct!
      if (p.id === 'cs_be_viaduct') {
        const railY = p.height + 10.5;
        const beam = new THREE.Mesh(makeWorldBox(w + 14, 1.1, 1.3, 4.0), m.darkIron);
        beam.position.set(cx, railY, cz);
        platGroup.add(beam);
        for (let rx = p.minX + 10; rx <= p.maxX - 10; rx += 30) {
          for (const sz of [-1, 1]) {
            const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 34, 6), m.darkIron);
            chain.position.set(rx, railY + 17, cz + sz * 2.2);
            platGroup.add(chain);
          }
          // Overhead gantry cross-bracket
          const gantry = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.1, 5.2), m.darkIron);
          gantry.position.set(rx, railY + 1.0, cz);
          platGroup.add(gantry);
        }
      }
    } else {
      const box = new THREE.Mesh(makeWorldBox(w, thick, d, 4.5), mat);
      box.position.set(cx, p.height - thick * 0.5, cz);
      platGroup.add(box);
    }
  }
  group.add(platGroup);

  // =========================================================================
  // 3. SIGNATURE STRUCTURES (Statues, Waterwheel, Astrolabe, Citadels, Houses)
  // =========================================================================
  const structGroup = new THREE.Group();
  structGroup.name = 'cs_structures';
  let waterwheelMesh: THREE.Group | null = null;
  let armillaryRings: THREE.Mesh[] = [];
  const hangingCages: THREE.Group[] = [];

  for (const s of CS_STRUCTURES) {
    if (s.kind === 'hooded_staff_statue') {
      structGroup.add(buildHoodedStatue(s, m, false));
    } else if (s.kind === 'hooded_spear_statue') {
      structGroup.add(buildHoodedStatue(s, m, true));
    } else if (s.kind === 'giant_waterwheel') {
      const { group: wg, wheel } = buildWaterwheel(s, m);
      waterwheelMesh = wheel;
      structGroup.add(wg);
    } else if (s.kind === 'armillary_astrolabe') {
      const { group: ag, rings } = buildArmillaryAstrolabe(s, m);
      armillaryRings = rings;
      structGroup.add(ag);
    } else if (s.kind === 'elder_hollow_tree') {
      structGroup.add(buildElderTree(s, m, s.region === 3));
    } else if (s.kind === 'arch_gate') {
      const gg = new THREE.Group();
      gg.position.set(s.x, s.y, s.z);
      gg.rotation.y = s.rotY;
      for (const sx of [-1, 1]) {
        const col = new THREE.Mesh(makeWorldBox(3.4, s.height, s.depth, 4.5), m.blackStone);
        col.position.set(sx * (s.width * 0.45), s.height * 0.5, 0);
        gg.add(col);
      }
      const lintel = new THREE.Mesh(makeWorldBox(s.width + 2.5, 3.8, s.depth + 0.8, 4.5), m.blackStone);
      lintel.position.y = s.height;
      gg.add(lintel);
      structGroup.add(gg);
    } else if (s.kind === 'sanctuary_pillar') {
      const pg = new THREE.Group();
      pg.position.set(s.x, s.y, s.z);
      const col = new THREE.Mesh(new THREE.CylinderGeometry(s.width * 0.44, s.width * 0.52, s.height, 8), m.blackStone);
      col.position.y = s.height * 0.5;
      const cap = new THREE.Mesh(makeWorldBox(s.width * 1.4, 2.2, s.depth * 1.4, 3.5), m.ancientBronze);
      cap.position.y = s.height + 0.6;
      pg.add(col, cap);
      structGroup.add(pg);
    } else if (s.kind === 'market_stall') {
      const sg = new THREE.Group();
      sg.position.set(s.x, s.y, s.z);
      sg.rotation.y = s.rotY;
      const counter = new THREE.Mesh(makeWorldBox(s.width, 1.0, s.depth, 2.5), m.darkTimber);
      counter.position.y = 0.5;
      const roof = new THREE.Mesh(makeWorldBox(s.width + 0.6, 0.3, s.depth + 0.8, 2.5), m.bannerTattered);
      roof.position.y = s.height;
      roof.rotation.x = 0.22;
      sg.add(counter, roof);
      structGroup.add(sg);
    } else if (s.kind === 'puzzle_dais') {
      const dg = new THREE.Group();
      dg.position.set(s.x, s.y, s.z);
      const step = new THREE.Mesh(new THREE.CylinderGeometry(s.width * 0.5, s.width * 0.56, s.height, 12), m.blackStone);
      step.position.y = s.height * 0.5;
      const runeRing = new THREE.Mesh(
        new THREE.RingGeometry(s.width * 0.3, s.width * 0.38, 24),
        s.region === 2 ? m.cyanRune : m.emeraldGlow
      );
      runeRing.rotation.x = -Math.PI / 2;
      runeRing.position.y = s.height + 0.05;
      dg.add(step, runeRing);
      structGroup.add(dg);
    } else if (s.kind === 'hanging_cage') {
      const cg = new THREE.Group();
      cg.position.set(s.x, s.y, s.z);
      const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 30, 6), m.darkIron);
      chain.position.y = 15;
      const box = new THREE.Mesh(new THREE.BoxGeometry(s.width, s.height, s.depth), m.darkIron);
      cg.add(chain, box);
      hangingCages.push(cg);
      structGroup.add(cg);
    } else if (s.kind === 'iron_seal_gate') {
      const ig = new THREE.Group();
      ig.position.set(s.x, s.y, s.z);
      const frame = new THREE.Mesh(makeWorldBox(s.width, s.height, s.depth, 3.0), m.darkIron);
      frame.position.y = s.height * 0.5;
      const seal = new THREE.Mesh(new THREE.TorusGeometry(4.2, 0.48, 8, 20), m.crimsonWindow);
      seal.rotation.y = Math.PI / 2;
      seal.position.set(-s.width * 0.5 - 0.25, s.height * 0.5, 0);
      ig.add(frame, seal);
      structGroup.add(ig);
    } else {
      structGroup.add(buildBuilding(s, m));
    }
  }
  group.add(structGroup);

  // =========================================================================
  // 4. GIANT ROOT ARCHES, WATER BODIES, WATERFALLS, BANNERS & LANTERNS
  // =========================================================================
  const staticDecorGroup = new THREE.Group();
  staticDecorGroup.name = 'cs_static_decor';
  const lanternSolidMats = new Map<number, THREE.MeshBasicMaterial>();
  const lanternGlowMats = new Map<number, THREE.MeshBasicMaterial>();
  const getLanternSolidMat = (hex: number) => {
    let mat = lanternSolidMats.get(hex);
    if (!mat) {
      mat = new THREE.MeshBasicMaterial({ color: hex });
      lanternSolidMats.set(hex, mat);
    }
    return mat;
  };
  const getLanternGlowMat = (hex: number) => {
    let mat = lanternGlowMats.get(hex);
    if (!mat) {
      mat = new THREE.MeshBasicMaterial({ color: hex, transparent: true, opacity: 0.2, depthWrite: false });
      lanternGlowMats.set(hex, mat);
    }
    return mat;
  };

  for (const ra of CS_ROOT_ARCHES) {
    const curve = new THREE.CatmullRomCurve3(ra.points.map((p) => new THREE.Vector3(p[0], p[1], p[2])));
    const mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, 18, ra.radius, 8, false), ra.blighted ? m.blightedBark : m.swampBark);
    staticDecorGroup.add(mesh);
  }

  for (const w of CS_WATER_BODIES) {
    const wm = w.region === 3 ? m.waterR3 : w.region === 2 ? m.waterR2 : m.waterR1;
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(w.maxX - w.minX, w.maxZ - w.minZ), wm);
    plane.rotation.x = -Math.PI / 2;
    plane.position.set((w.minX + w.maxX) * 0.5, w.surfaceY, (w.minZ + w.maxZ) * 0.5);
    staticDecorGroup.add(plane);
  }

  const waterfallMeshes: THREE.Mesh[] = [];
  for (const wf of CS_WATERFALLS) {
    const h = wf.topY - wf.bottomY;
    const sheet = new THREE.Mesh(new THREE.PlaneGeometry(wf.width, h), m.waterfallMat);
    sheet.position.set(wf.x, (wf.topY + wf.bottomY) * 0.5, wf.z);
    sheet.rotation.y = wf.rotY;
    staticDecorGroup.add(sheet);
    waterfallMeshes.push(sheet);
    // Mist foam collar at splash base
    const foam = new THREE.Mesh(new THREE.PlaneGeometry(wf.width * 2.2, 11), m.mistTeal);
    foam.position.set(wf.x, wf.bottomY + 3.2, wf.z + 2.2);
    foam.rotation.y = wf.rotY;
    staticDecorGroup.add(foam);
  }

  const animatedBanners: Array<{ mesh: THREE.Mesh; phase: number }> = [];
  for (let i = 0; i < CS_BANNERS.length; i++) {
    const b = CS_BANNERS[i];
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, b.width + 0.8, 6), m.darkIron);
    bar.rotation.z = Math.PI / 2;
    bar.position.set(b.x, b.y, b.z);
    bar.rotation.y = b.rotY;
    const cloth = new THREE.Mesh(new THREE.PlaneGeometry(b.width, b.height), b.color === 'crimson' ? m.bannerCrimson : m.bannerTattered);
    cloth.position.set(b.x, b.y - b.height * 0.5, b.z);
    cloth.rotation.y = b.rotY;
    cloth.userData.dynamic = true;
    staticDecorGroup.add(bar);
    group.add(cloth);
    animatedBanners.push({ mesh: cloth, phase: i * 1.4 });
  }

  // Lanterns, forged iron braziers & exported global light descriptors
  const lightDescriptors: WorldLightDescriptor[] = [];
  const brazierBowlGeo = new THREE.CylinderGeometry(0.62, 0.36, 0.46, 8);
  const flameConeGeo = new THREE.ConeGeometry(0.32, 0.95, 6);
  for (let i = 0; i < CS_LANTERNS.length; i++) {
    const lt = CS_LANTERNS[i];
    if (lt.kind === 'brazier' || lt.kind === 'post_lamp') {
      const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.36, 1.35, 7), m.darkIron);
      stand.position.set(lt.x, lt.y + 0.15, lt.z);
      const bowl = new THREE.Mesh(brazierBowlGeo, m.darkIron);
      bowl.position.set(lt.x, lt.y + 0.82, lt.z);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.06, 6, 12), m.ancientBronze);
      rim.rotation.x = Math.PI / 2;
      rim.position.set(lt.x, lt.y + 1.04, lt.z);
      const flame = new THREE.Mesh(flameConeGeo, getLanternSolidMat(lt.colorHex));
      flame.position.set(lt.x, lt.y + 1.32, lt.z);
      const glow = new THREE.Mesh(
        new THREE.SphereGeometry(0.92, 8, 8),
        getLanternGlowMat(lt.colorHex)
      );
      glow.position.set(lt.x, lt.y + 1.25, lt.z);
      staticDecorGroup.add(stand, bowl, rim, flame, glow);
    } else {
      const bulb = new THREE.Mesh(
        new THREE.OctahedronGeometry(lt.kind === 'crimson_rift' ? 1.5 : 0.48, 0),
        getLanternSolidMat(lt.colorHex)
      );
      bulb.position.set(lt.x, lt.y + 0.9, lt.z);
      staticDecorGroup.add(bulb);
    }
    if (i % 2 === 0) {
      lightDescriptors.push({
        x: lt.x,
        y: lt.y + 2.4,
        z: lt.z,
        color: lt.colorHex,
        intensity: lt.kind === 'crimson_rift' ? 110 : 62,
        distance: 58,
        decay: 1.45,
        phase: i * 1.9,
        pulseSpeed: 5.2,
        pulseAmp: 0.12,
        region: 'cursedSwamp',
        maxActiveDist: 165,
      });
    }
  }
  // Key showcase landmark fill lights (prioritized inside enclosed Cursed Swamp!)
  const landmarkLights: Array<[number, number, number, number, number, number]> = [
    [2214, 58, 22, 0x8ad8d6, 140, 125],   // Staff statue & approach teal key
    [2354, 48, 8, 0xffaa4d, 190, 130],    // Sunken Settlement amber glow
    [2486, 62, 8, 0x5ee0a5, 165, 125],    // Hollowwood elder emerald glow
    [2664, 68, -6, 0xff9b48, 240, 155],   // Rotting Citadel & banners key
    [2862, 54, 18, 0xe8c474, 185, 135],   // Armillary astrolabe & spear statue gold
    [3088, 56, -4, 0xff3b58, 280, 165],   // Blighted Furnace Citadel crimson glow
  ];
  for (let i = 0; i < landmarkLights.length; i++) {
    const [lx, ly, lz, hex, inten, dist] = landmarkLights[i];
    lightDescriptors.push({
      x: lx,
      y: ly,
      z: lz,
      color: hex,
      intensity: inten,
      distance: dist,
      decay: 1.25,
      phase: i * 0.9,
      pulseSpeed: 0,
      pulseAmp: 0,
      region: 'cursedSwamp',
      priorityBias: 85,
      maxActiveDist: 260,
    });
  }

  // Soft underground mist layers (teal-emerald Regions I/II, crimson-magenta Region III!)
  for (let i = 0; i < 16; i++) {
    const x = 2190 + i * 74;
    const isR3 = x >= 2980;
    const mist = new THREE.Mesh(new THREE.PlaneGeometry(88, 34), isR3 ? m.mistCrimson : m.mistTeal);
    mist.position.set(x, isR3 ? 31 : 29, 8 + (i % 3) * 14);
    mist.rotation.x = -Math.PI / 2;
    staticDecorGroup.add(mist);
  }
  group.add(staticDecorGroup);

  // Drifting underground falling leaves (strictly beneath cavern ceiling in Hollowwood & Blighted Expanse!)
  const leafCount = isSoftwareGl ? 60 : 120;
  const leafGeo = new THREE.PlaneGeometry(0.55, 0.35);
  const leafMat = new THREE.MeshBasicMaterial({ color: 0x628c68, side: THREE.DoubleSide });
  const leafMesh = new THREE.InstancedMesh(leafGeo, leafMat, leafCount);
  const leafSeeds = Array.from({ length: leafCount }, (_, i) => ({
    x: i < leafCount * 0.65 ? 2430 + ((i * 73) % 130) : 2990 + ((i * 61) % 140),
    y0: 36 + ((i * 29) % 42),
    z: -24 + ((i * 41) % 72),
    sp: 1.2 + (i % 5) * 0.35,
    ph: i * 0.9,
  }));
  const dummy = new THREE.Object3D();
  group.add(leafMesh);

  // Visual markers for Cursed Swamp parkour anchors (poles, ropes, chains, handholds, tool faces)
  const anchorGroup = new THREE.Group();
  for (const a of CS_PARKOUR_ANCHORS) {
    if (a.kind === 'pole' || a.kind === 'rope' || a.kind === 'chain') {
      const p1 = new THREE.Vector3(a.x1, a.y1, a.z1);
      const p2 = new THREE.Vector3(a.x2, a.y2, a.z2);
      const dir = p2.clone().sub(p1);
      const len = Math.max(0.4, dir.length());
      const geo = new THREE.CylinderGeometry(a.kind === 'pole' ? 0.14 : 0.11, a.kind === 'pole' ? 0.14 : 0.11, len, 6);
      const mesh = new THREE.Mesh(geo, a.kind === 'rope' ? m.ropeMat : m.darkIron);
      mesh.position.copy(p1).add(p2).multiplyScalar(0.5);
      mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
      anchorGroup.add(mesh);
    } else if (a.kind === 'vaultable' || a.kind === 'beam') {
      const p1 = new THREE.Vector3(a.x1, a.y1, a.z1);
      const p2 = new THREE.Vector3(a.x2, a.y2, a.z2);
      const len = Math.max(0.8, p1.distanceTo(p2));
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(len, a.kind === 'vaultable' ? 1.05 : 0.45, 0.75), a.surface === 'stone' ? m.blackStone : m.darkTimber);
      mesh.position.copy(p1).add(p2).multiplyScalar(0.5);
      mesh.lookAt(p2.x, mesh.position.y, p2.z);
      mesh.rotateY(Math.PI / 2);
      anchorGroup.add(mesh);
    }
  }
  group.add(anchorGroup);

  // =========================================================================
  // 5. LIVE MOVING HAZARD VISUALS (Shared Geometries + Signature Viaduct Twin-Gear!)
  // =========================================================================
  const trapGroup = new THREE.Group();
  trapGroup.name = 'cs_hazards';
  const animatedTraps: CSAnimatedTrap[] = [];
  const gearBladeGeo = new THREE.CylinderGeometry(1.45, 1.45, 0.22, 16);
  gearBladeGeo.rotateX(Math.PI / 2);
  const viaductGearGeo = new THREE.CylinderGeometry(2.6, 2.6, 0.35, 18);
  viaductGearGeo.rotateX(Math.PI / 2);
  const crusherGeo = new THREE.BoxGeometry(1.3, 4.0, 3.2);
  const spikeConeGeo = new THREE.ConeGeometry(0.18, 1.25, 5);
  const boulderGeo = new THREE.DodecahedronGeometry(1.12, 1);

  for (const inst of hazards.instances) {
    const def = inst.def;
    const root = new THREE.Group();
    root.position.set(inst.x, inst.y, inst.z);
    const anim: CSAnimatedTrap = { id: def.id, root, spinMeshes: [], baseY: inst.y, cx: inst.x, cz: inst.z };

    if (def.type === 'blade_cutter') {
      const isViaductGear = def.id.startsWith('hz_cs_be_rail_grinder_');
      const buildToothedGear = (radius: number, mat: THREE.MeshStandardMaterial) => {
        const gg = new THREE.Group();
        const disc = new THREE.Mesh(isViaductGear ? viaductGearGeo : gearBladeGeo, mat);
        const rim = new THREE.Mesh(new THREE.TorusGeometry(radius * 0.92, isViaductGear ? 0.22 : 0.14, 6, 16), m.darkIron);
        gg.add(disc, rim);
        const toothCount = isViaductGear ? 12 : 8;
        const toothGeo = new THREE.ConeGeometry(isViaductGear ? 0.42 : 0.26, isViaductGear ? 0.9 : 0.56, 4);
        for (let t = 0; t < toothCount; t++) {
          const ang = (t / toothCount) * Math.PI * 2;
          const tooth = new THREE.Mesh(toothGeo, m.bladeSteel);
          tooth.position.set(Math.cos(ang) * radius, Math.sin(ang) * radius, 0);
          tooth.rotation.z = ang - Math.PI / 2;
          gg.add(tooth);
        }
        return gg;
      };
      if (isViaductGear) {
        // Signature Region III overhead suspended twin-gear rail grinder!
        const arm = new THREE.Mesh(new THREE.BoxGeometry(0.48, 8.2, 0.48), m.darkIron);
        arm.position.y = 4.1;
        const bar = new THREE.Mesh(new THREE.BoxGeometry(5.8, 0.44, 0.52), m.darkIron);
        bar.position.y = 1.4;
        const g1 = buildToothedGear(2.55, m.bladeSteel);
        g1.position.set(-1.85, 0.0, 0);
        const g2 = buildToothedGear(2.15, m.ancientBronze);
        g2.position.set(1.85, 1.9, 0);
        const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.48, 0.96, 8), m.crimsonWindow);
        hub.rotation.x = Math.PI / 2;
        hub.position.set(-1.85, 0.0, 0);
        root.add(arm, bar, g1, g2, hub);
        anim.spinMeshes.push({ obj: g1, axis: 'z', speed: 4.8 }, { obj: g2, axis: 'z', speed: -3.6 });
      } else {
        const gear = buildToothedGear(1.42, m.bladeSteel);
        const axle = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 1.1, 8), m.darkIron);
        axle.rotation.x = Math.PI / 2;
        root.add(gear, axle);
        anim.spinMeshes.push({ obj: gear, axis: 'z', speed: 6.2 });
      }
    } else if (def.type === 'pendulum') {
      const pivot = new THREE.Group();
      const beam = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.35, 0.35), m.darkIron);
      const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, def.armLength, 6), m.darkIron);
      rod.position.y = -def.armLength * 0.5;
      const axe = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.5, 2.2), m.bladeSteel);
      axe.position.y = -def.armLength;
      pivot.add(beam, rod, axe);
      root.add(pivot);
      anim.swingPivot = pivot;
      anim.swingAxis = def.swingAxis;
    } else if (def.type === 'crusher') {
      const block = new THREE.Mesh(crusherGeo, m.blackStone);
      const face = new THREE.Mesh(new THREE.BoxGeometry(1.38, 3.6, 2.8), m.darkIron);
      root.add(block, face);
    } else if (def.type === 'floor_spikes') {
      const base = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.16, 2.2), m.darkIron);
      const sg = new THREE.Group();
      for (let r = -1; r <= 1; r++) {
        for (let c = -1; c <= 1; c++) {
          const sp = new THREE.Mesh(spikeConeGeo, m.bladeSteel);
          sp.position.set(r * 0.65, 0.6, c * 0.65);
          sg.add(sp);
        }
      }
      root.add(base, sg);
      anim.spikeGroup = sg;
    } else if (def.type === 'rolling_hazard') {
      const roll = new THREE.Mesh(boulderGeo, def.variant === 'log' ? m.swampBark : m.wetRock);
      root.add(roll);
      anim.spinMeshes.push({ obj: roll, axis: 'z', speed: -4.2 });
    } else if (def.type === 'platform') {
      const he = def.halfExtents;
      const slab = new THREE.Mesh(
        new THREE.BoxGeometry(he.x * 2, he.y * 2, he.z * 2),
        def.variant === 'collapsing_ledge' ? m.darkTimber : m.blackStone
      );
      root.add(slab);
    } else if (def.type === 'mechanical_gate') {
      const he = def.halfExtents;
      const gate = new THREE.Mesh(new THREE.BoxGeometry(he.x * 2, he.y * 2, he.z * 2), m.darkIron);
      root.add(gate);
    }

    trapGroup.add(root);
    animatedTraps.push(anim);
  }
  group.add(trapGroup);

  // Batch static world geometry into 90m spatial chunks by material to cut draw calls
  const structExclude = new Set<THREE.Object3D>();
  if (waterwheelMesh) structExclude.add(waterwheelMesh);
  for (const r of armillaryRings) structExclude.add(r);
  for (const c of hangingCages) structExclude.add(c);
  const removedBatchGeos: THREE.BufferGeometry[] = [];
  for (const res of [
    batchStaticGroupByMaterial(cavernShell, 90),
    batchStaticGroupByMaterial(platGroup, 90),
    batchStaticGroupByMaterial(structGroup, 90, structExclude),
    batchStaticGroupByMaterial(anchorGroup, 90),
    batchStaticGroupByMaterial(staticDecorGroup, 90),
  ]) {
    for (const g of res.removedSourceGeometries) removedBatchGeos.push(g);
  }

  // =========================================================================
  // 6. PER-FRAME ANIMATION UPDATE (Culled to <= 135m for Software WebGL!)
  // =========================================================================
  const update = (time: number, px: number, _py: number, pz: number) => {
    if (waterwheelMesh) waterwheelMesh.rotation.z = -time * 0.42;
    for (let i = 0; i < armillaryRings.length; i++) {
      armillaryRings[i].rotation.y = time * (0.28 + i * 0.14) * (i % 2 === 0 ? 1 : -1);
      armillaryRings[i].rotation.x = Math.sin(time * 0.35 + i) * 0.65 + i * 0.45;
    }
    for (let i = 0; i < hangingCages.length; i++) {
      hangingCages[i].rotation.z = Math.sin(time * 0.7 + i * 2.1) * 0.08;
    }
    m.tex.waterfallTex.offset.y = -(time * 0.85) % 1;
    m.tex.swampWaterMap.offset.x = (time * 0.06) % 1;
    for (let i = 0; i < animatedBanners.length; i++) {
      const bn = animatedBanners[i];
      bn.mesh.rotation.x = Math.sin(time * 1.8 + bn.phase) * 0.08;
    }
    // Gentle falling underground leaves
    for (let i = 0; i < leafCount; i++) {
      const ls = leafSeeds[i];
      const y = 29 + (((ls.y0 - time * ls.sp) % 44) + 44) % 44;
      dummy.position.set(
        ls.x + Math.sin(time * 0.9 + ls.ph) * 2.2,
        y,
        ls.z + Math.cos(time * 0.7 + ls.ph) * 1.8
      );
      dummy.rotation.set(time + ls.ph, time * 0.6, Math.sin(time + ls.ph));
      dummy.updateMatrix();
      leafMesh.setMatrixAt(i, dummy.matrix);
    }
    leafMesh.instanceMatrix.needsUpdate = true;

    // Update moving hazards (strict distance culling when player is outside CS or far away)
    for (let i = 0; i < animatedTraps.length; i++) {
      const tr = animatedTraps[i];
      const inst = hazards.instances[i];
      const distSq = (inst.x - px) ** 2 + (inst.z - pz) ** 2;
      if (distSq > 140 * 140) {
        tr.root.visible = false;
        continue;
      }
      tr.root.visible =
        inst.def.type === 'floor_spikes' || (inst.phase !== 'collapsed' && inst.phase !== 'hidden');
      tr.root.position.set(inst.x, inst.y, inst.z);
      for (let s = 0; s < tr.spinMeshes.length; s++) {
        const sm = tr.spinMeshes[s];
        sm.obj.rotation[sm.axis] = time * sm.speed;
      }
      if (tr.swingPivot && tr.swingAxis) {
        tr.swingPivot.rotation[tr.swingAxis] = inst.angle;
      }
      if (tr.spikeGroup && inst.def.type === 'floor_spikes') {
        const ext = Math.max(0, Math.min(1, inst.spikeExtension / Math.max(0.1, inst.def.spikeHeight)));
        tr.spikeGroup.position.y = -1.15 + ext * 1.15;
        tr.spikeGroup.visible = ext > 0.04;
      }
    }
    void waterfallMeshes;
  };

  const dispose = () => {
    m.tex.dispose();
    for (const mat of m.all) mat.dispose();
    for (const mat of lanternSolidMats.values()) mat.dispose();
    for (const mat of lanternGlowMats.values()) mat.dispose();
    leafGeo.dispose();
    leafMat.dispose();
    gearBladeGeo.dispose();
    viaductGearGeo.dispose();
    crusherGeo.dispose();
    spikeConeGeo.dispose();
    boulderGeo.dispose();
    for (const g of removedBatchGeos) g.dispose();
    group.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (mesh.isMesh && mesh.geometry) mesh.geometry.dispose();
    });
  };

  return {
    group,
    hazards,
    boxColliders: CS_BOX_COLLIDERS,
    cylinderColliders: CS_CYLINDER_COLLIDERS,
    lightDescriptors,
    update,
    dispose,
  };
}
