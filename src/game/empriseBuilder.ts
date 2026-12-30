import * as THREE from 'three';
import {
  type EmpriseExpression,
  type EmpriseExpressionParams,
  type EmprisePose,
  type EmprisePoseSample,
  lerpEmpriseExpression,
  lerpEmprisePose,
  sampleEmpriseExpression,
  sampleEmprisePose,
} from './emprisePoses';

export interface EmpriseJoints {
  pelvis: THREE.Bone;
  spineMid: THREE.Bone;
  chest: THREE.Bone;
  neck: THREE.Bone;
  head: THREE.Bone;
  leftEar: THREE.Bone;
  rightEar: THREE.Bone;
  jaw: THREE.Bone;
  frontLeftShoulder: THREE.Bone;
  frontLeftElbow: THREE.Bone;
  frontLeftWrist: THREE.Bone;
  frontRightShoulder: THREE.Bone;
  frontRightElbow: THREE.Bone;
  frontRightWrist: THREE.Bone;
  backLeftHip: THREE.Bone;
  backLeftKnee: THREE.Bone;
  backLeftHock: THREE.Bone;
  backLeftAnkle: THREE.Bone;
  backRightHip: THREE.Bone;
  backRightKnee: THREE.Bone;
  backRightHock: THREE.Bone;
  backRightAnkle: THREE.Bone;
  tail0: THREE.Bone;
  tail1: THREE.Bone;
  tail2: THREE.Bone;
  tail3: THREE.Bone;
  tail4: THREE.Bone;
  tail5: THREE.Bone;
  ribbonLeft: THREE.Group;
  ribbonRight: THREE.Group;
  pendant: THREE.Group;
}

export interface EmpriseRig {
  root: THREE.Group;
  joints: EmpriseJoints;
  getPose: () => EmprisePose;
  setPose: (pose: EmprisePose, instant?: boolean) => void;
  getExpression: () => EmpriseExpression;
  setExpression: (expr: EmpriseExpression, instant?: boolean) => void;
  updateAnimation: (time: number, dt: number) => void;
  getJointNames: () => string[];
  getStats: () => { meshes: number; triangles: number };
  dispose: () => void;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = THREE.MathUtils.clamp((x - edge0) / (edge1 - edge0 || 1e-6), 0, 1);
  return t * t * (3 - 2 * t);
}

/**
 * Generates rich velvety obsidian-black fur textures with very subtle silky midnight-indigo
 * directional strands so Emprise reads as lush soft black cat fur (never grey or speckled).
 */
function createVelvetFurTextures(): {
  albedo: THREE.CanvasTexture;
  bump: THREE.CanvasTexture;
} {
  const w = 256;
  const h = 256;

  const aC = document.createElement('canvas');
  aC.width = w;
  aC.height = h;
  const aCtx = aC.getContext('2d')!;

  const bC = document.createElement('canvas');
  bC.width = w;
  bC.height = h;
  const bCtx = bC.getContext('2d')!;

  // Rich true-black velvet base
  aCtx.fillStyle = '#06070c';
  aCtx.fillRect(0, 0, w, h);
  bCtx.fillStyle = '#6e6e6e';
  bCtx.fillRect(0, 0, w, h);

  let seed = 91823;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let i = 0; i < 2400; i++) {
    const x = rand() * w;
    const y = rand() * h;
    const len = 14 + rand() * 22;
    const sway = (rand() - 0.5) * 4.5;
    const tone = rand();

    if (tone > 0.88) {
      aCtx.strokeStyle = 'rgba(26, 30, 46, 0.52)';
      bCtx.strokeStyle = 'rgba(175, 175, 175, 0.34)';
    } else if (tone > 0.42) {
      aCtx.strokeStyle = 'rgba(12, 14, 22, 0.65)';
      bCtx.strokeStyle = 'rgba(126, 126, 126, 0.32)';
    } else {
      aCtx.strokeStyle = 'rgba(3, 4, 7, 0.8)';
      bCtx.strokeStyle = 'rgba(56, 56, 56, 0.36)';
    }
    aCtx.lineWidth = 0.9 + rand() * 1.1;
    aCtx.beginPath();
    aCtx.moveTo(x, y);
    aCtx.quadraticCurveTo(x + sway * 0.5, y + len * 0.5, x + sway, y + len);
    aCtx.stroke();

    bCtx.lineWidth = 0.9;
    bCtx.beginPath();
    bCtx.moveTo(x, y);
    bCtx.quadraticCurveTo(x + sway * 0.5, y + len * 0.5, x + sway, y + len);
    bCtx.stroke();
  }

  const albedo = new THREE.CanvasTexture(aC);
  albedo.colorSpace = THREE.SRGBColorSpace;
  albedo.wrapS = albedo.wrapT = THREE.RepeatWrapping;
  albedo.repeat.set(2, 2);
  albedo.anisotropy = 4;

  const bump = new THREE.CanvasTexture(bC);
  bump.wrapS = bump.wrapT = THREE.RepeatWrapping;
  bump.repeat.set(2, 2);

  return { albedo, bump };
}

/**
 * Warm, luminous, expressive golden-amber feline iris texture — gentle & magical.
 */
function createCatIrisTexture(): THREE.CanvasTexture {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const cx = size / 2;
  const cy = size / 2;

  ctx.fillStyle = '#0c0703';
  ctx.fillRect(0, 0, size, size);

  const grad = ctx.createRadialGradient(cx, cy, size * 0.06, cx, cy, size * 0.49);
  grad.addColorStop(0.0, '#fff4b0');
  grad.addColorStop(0.28, '#ffbe38');
  grad.addColorStop(0.58, '#de8210');
  grad.addColorStop(0.84, '#6e3404');
  grad.addColorStop(0.95, '#190d04');
  grad.addColorStop(1.0, '#070403');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.49, 0, Math.PI * 2);
  ctx.fill();

  for (let i = 0; i < 64; i++) {
    const a = (i / 64) * Math.PI * 2;
    ctx.strokeStyle = i % 2 === 0 ? 'rgba(255,246,188,0.34)' : 'rgba(92,40,6,0.35)';
    ctx.lineWidth = i % 3 === 0 ? 2.0 : 1.0;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * size * 0.14, cy + Math.sin(a) * size * 0.14);
    ctx.lineTo(cx + Math.cos(a) * size * 0.46, cy + Math.sin(a) * size * 0.46);
    ctx.stroke();
  }

  // Gentle upper-eyelid ambient shadow for depth & warmth
  const topSh = ctx.createLinearGradient(0, 0, 0, size * 0.42);
  topSh.addColorStop(0, 'rgba(8,5,3,0.48)');
  topSh.addColorStop(1, 'rgba(8,5,3,0)');
  ctx.fillStyle = topSh;
  ctx.fillRect(0, 0, size, size * 0.42);

  // Lower warm honey crescent bounce light
  const botGlow = ctx.createRadialGradient(cx, cy + size * 0.18, 4, cx, cy + size * 0.18, size * 0.28);
  botGlow.addColorStop(0, 'rgba(255, 232, 130, 0.35)');
  botGlow.addColorStop(1, 'rgba(255, 232, 130, 0)');
  ctx.fillStyle = botGlow;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createGoldRuneTexture(): THREE.CanvasTexture {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);

  const cx = size / 2;
  const cy = size / 2;

  ctx.save();
  ctx.strokeStyle = '#dfb054';
  ctx.shadowColor = '#f0a224';
  ctx.shadowBlur = 10;
  ctx.lineWidth = 7;

  ctx.beginPath();
  ctx.moveTo(cx, cy - 82);
  ctx.lineTo(cx + 48, cy);
  ctx.lineTo(cx, cy + 82);
  ctx.lineTo(cx - 48, cy);
  ctx.closePath();
  ctx.stroke();

  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(cx, cy - 108);
  ctx.lineTo(cx, cy + 108);
  ctx.moveTo(cx - 70, cy);
  ctx.lineTo(cx + 70, cy);
  ctx.stroke();

  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(cx - 30, cy - 42);
  ctx.quadraticCurveTo(cx - 72, cy - 16, cx - 60, cy + 30);
  ctx.moveTo(cx + 30, cy - 42);
  ctx.quadraticCurveTo(cx + 72, cy - 16, cx + 60, cy + 30);
  ctx.stroke();

  ctx.fillStyle = '#ffe59c';
  ctx.beginPath();
  ctx.arc(cx, cy, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

interface TubeProfileRing {
  center: THREE.Vector3;
  rx: number;
  ry: number;
  /** Weight distribution across bones array (normalized automatically). */
  weights: Array<{ boneIdx: number; weight: number }>;
}

/**
 * Builds a single seamless closed organic SkinnedMesh tube lofted through profile rings
 * using a rotation-minimizing frame so ZERO seams, creases, or bead joints appear anywhere!
 */
function createSeamlessSkinnedTube(
  rings: TubeProfileRing[],
  radialSegs: number,
  uvRepeatY: number,
  refHint = new THREE.Vector3(1, 0, 0)
): THREE.BufferGeometry {
  const geo = new THREE.BufferGeometry();
  const positions: number[] = [];
  const uvs: number[] = [];
  const skinIndices: number[] = [];
  const skinWeights: number[] = [];
  const indices: number[] = [];

  const n = rings.length;
  const tangents: THREE.Vector3[] = [];
  for (let i = 0; i < n; i++) {
    const prev = rings[Math.max(0, i - 1)].center;
    const next = rings[Math.min(n - 1, i + 1)].center;
    const tan = new THREE.Vector3().subVectors(next, prev);
    if (tan.lengthSq() < 1e-10) tan.set(0, 1, 0);
    tangents.push(tan.normalize());
  }

  let side = new THREE.Vector3().copy(refHint);
  if (Math.abs(side.dot(tangents[0])) > 0.9) {
    side.set(0, 0, 1);
  }
  side.addScaledVector(tangents[0], -side.dot(tangents[0])).normalize();
  let up = new THREE.Vector3().crossVectors(tangents[0], side).normalize();

  for (let i = 0; i < n; i++) {
    if (i > 0) {
      const q = new THREE.Quaternion().setFromUnitVectors(tangents[i - 1], tangents[i]);
      side.applyQuaternion(q).normalize();
      up.crossVectors(tangents[i], side).normalize();
      side.crossVectors(up, tangents[i]).normalize();
    }

    const r = rings[i];
    // Pack up to 4 bone influences cleanly
    const sorted = [...r.weights].sort((a, b) => b.weight - a.weight).slice(0, 4);
    const sum = sorted.reduce((acc, w) => acc + w.weight, 0) || 1;
    const bIdx = [0, 0, 0, 0];
    const bW = [0, 0, 0, 0];
    for (let k = 0; k < sorted.length; k++) {
      bIdx[k] = sorted[k].boneIdx;
      bW[k] = sorted[k].weight / sum;
    }

    const vCoord = (i / (n - 1)) * uvRepeatY;
    for (let j = 0; j < radialSegs; j++) {
      const ang = (j / radialSegs) * Math.PI * 2;
      const ca = Math.cos(ang);
      const sa = Math.sin(ang);
      const p = r.center
        .clone()
        .addScaledVector(side, ca * r.rx)
        .addScaledVector(up, sa * r.ry);
      positions.push(p.x, p.y, p.z);
      uvs.push(j / radialSegs, vCoord);
      skinIndices.push(bIdx[0], bIdx[1], bIdx[2], bIdx[3]);
      skinWeights.push(bW[0], bW[1], bW[2], bW[3]);
    }
  }

  for (let i = 0; i < n - 1; i++) {
    for (let j = 0; j < radialSegs; j++) {
      const jn = (j + 1) % radialSegs;
      const a = i * radialSegs + j;
      const b = i * radialSegs + jn;
      const c = (i + 1) * radialSegs + jn;
      const d = (i + 1) * radialSegs + j;
      indices.push(a, b, c, a, c, d);
    }
  }

  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(skinIndices, 4));
  geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(skinWeights, 4));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Generates smooth rounded plush ear geometry — curved soft outer shell, rounded apex,
 * plump base melting cleanly into the head (zero sharp 8-sided spears!).
 */
function createSoftFelineEarGeo(isInner = false): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(isInner ? 0.021 : 0.032, 20, 16);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);
    const t = THREE.MathUtils.clamp((y + (isInner ? 0.021 : 0.032)) / (isInner ? 0.042 : 0.064), 0, 1);

    // Taper smoothly toward a soft rounded feline tip (never needle-sharp!)
    const widthTaper = Math.pow(1 - t * 0.86, 0.72);
    const depthTaper = Math.pow(1 - t * 0.78, 0.82);
    x *= widthTaper * (isInner ? 0.82 : 0.96);
    y = t * (isInner ? 0.05 : 0.068) - 0.008;
    z *= depthTaper * (isInner ? 0.24 : 0.5);

    // Gentle forward scoop cup along front face so ear looks warm and plush
    if (!isInner && z > 0) {
      z *= 0.62;
    }
    const cup = Math.sin(t * Math.PI) * 0.0065 * (1 - Math.min(1, Math.abs(x) / 0.024));
    z += isInner ? 0.0055 - cup * 0.5 : -cup * 0.35;

    // Very subtle natural outward bow along outer ear edge
    x *= 1 + Math.sin(t * Math.PI) * 0.08;

    pos.setXYZ(i, x, y, z);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Generates smooth curved soft cushion fur tuft (rounded organic pillow, never spiky fin!).
 */
function createSoftPlushCushionGeo(wx: number, wy: number, wz: number, droop = 0.008): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(1, 14, 12);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const ox = pos.getX(i);
    const oy = pos.getY(i);
    const oz = pos.getZ(i);
    const t = (oy + 1) * 0.5;
    const taper = Math.sin(t * Math.PI) * 0.45 + 0.55 * (1 - t * 0.55);
    pos.setXYZ(i, ox * wx * taper, oy * wy, oz * wz * taper - (1 - t) * droop);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a cute rounded kitten-like feline paw ("mitten" proportions with 4 soft toes & velvet pads).
 */
function buildSoftCatPaw(
  furMat: THREE.Material,
  padMat: THREE.Material,
  reg: <T extends THREE.BufferGeometry>(g: T) => T,
  scale = 1.0
): THREE.Group {
  const paw = new THREE.Group();
  const base = new THREE.Mesh(reg(new THREE.SphereGeometry(0.024 * scale, 16, 12)), furMat);
  base.scale.set(1.06, 0.72, 1.32);
  base.position.set(0, -0.003 * scale, 0.013 * scale);
  base.castShadow = true;
  paw.add(base);

  const toeXs = [-0.0135, -0.0046, 0.0046, 0.0135];
  const toeZs = [0.028, 0.035, 0.035, 0.028];
  for (let i = 0; i < 4; i++) {
    const toe = new THREE.Mesh(reg(new THREE.SphereGeometry(0.0092 * scale, 10, 8)), furMat);
    toe.scale.set(0.88, 0.78, 1.2);
    toe.position.set(toeXs[i] * scale, -0.006 * scale, toeZs[i] * scale);
    paw.add(toe);
  }

  const pad = new THREE.Mesh(reg(new THREE.SphereGeometry(0.0145 * scale, 10, 8)), padMat);
  pad.scale.set(1.05, 0.32, 1.12);
  pad.position.set(0, -0.017 * scale, 0.013 * scale);
  paw.add(pad);

  return paw;
}

/**
 * Builds a delicate, refined antique-gold diamond collar emblem (proportional, NOT oversized!).
 */
function buildDelicateGoldEmblem(
  goldMat: THREE.Material,
  reg: <T extends THREE.BufferGeometry>(g: T) => T
): THREE.Group {
  const g = new THREE.Group();
  const shape = new THREE.Shape();
  shape.moveTo(0, 0.016);
  shape.lineTo(0.011, 0);
  shape.lineTo(0, -0.022);
  shape.lineTo(-0.011, 0);
  shape.closePath();

  const hole = new THREE.Path();
  hole.moveTo(0, 0.0085);
  hole.lineTo(0.0052, 0);
  hole.lineTo(0, -0.011);
  hole.lineTo(-0.0052, 0);
  hole.closePath();
  shape.holes.push(hole);

  const frameGeo = reg(
    new THREE.ExtrudeGeometry(shape, {
      depth: 0.0032,
      bevelEnabled: true,
      bevelThickness: 0.0014,
      bevelSize: 0.0012,
      bevelSegments: 2,
    })
  );
  frameGeo.translate(0, 0, -0.0016);
  g.add(new THREE.Mesh(frameGeo, goldMat));

  const inner = new THREE.Mesh(reg(new THREE.OctahedronGeometry(0.0044, 0)), goldMat);
  inner.scale.set(0.68, 1.32, 0.45);
  inner.position.y = -0.0018;
  g.add(inner);

  const ring = new THREE.Mesh(reg(new THREE.TorusGeometry(0.0042, 0.0012, 8, 16)), goldMat);
  ring.position.y = 0.0175;
  g.add(ring);

  return g;
}

/**
 * Helper to create a curved gold decal patch that hugs a rounded thigh cleanly.
 */
function createCurvedPatchGeo(radius: number, width: number, height: number): THREE.BufferGeometry {
  const geo = new THREE.PlaneGeometry(width, height, 6, 4);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const u = pos.getX(i);
    const v = pos.getY(i);
    const zCurve = -(u * u) / (2 * radius) - (v * v) / (3.2 * radius);
    pos.setZ(i, zCurve);
  }
  geo.computeVertexNormals();
  return geo;
}

export function buildEmprise(): EmpriseRig {
  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];
  const texs: THREE.Texture[] = [];
  const skels: THREE.Skeleton[] = [];
  const regGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geos.push(g);
    return g;
  };
  const regMat = <T extends THREE.Material>(m: T): T => {
    mats.push(m);
    return m;
  };

  const furTex = createVelvetFurTextures();
  const irisTex = createCatIrisTexture();
  const runeTex = createGoldRuneTexture();
  texs.push(furTex.albedo, furTex.bump, irisTex, runeTex);

  // Lush velvety true-black fur with gentle midnight-blue grazing sheen (never dusty grey or plastic!)
  const furMainMat = regMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: furTex.albedo,
      bumpMap: furTex.bump,
      bumpScale: 0.006,
      roughness: 0.9,
      metalness: 0.0,
      sheen: 0.58,
      sheenRoughness: 0.62,
      sheenColor: new THREE.Color(0x4b5c82),
      envMapIntensity: 0.14,
    })
  );
  const furPlushMat = regMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x0b0c13,
      bumpMap: furTex.bump,
      bumpScale: 0.005,
      roughness: 0.92,
      metalness: 0.0,
      sheen: 0.65,
      sheenRoughness: 0.58,
      sheenColor: new THREE.Color(0x52658e),
      envMapIntensity: 0.16,
    })
  );
  const earInnerMat = regMat(
    new THREE.MeshStandardMaterial({
      color: 0x4c343e,
      roughness: 0.94,
      metalness: 0.0,
      envMapIntensity: 0.12,
    })
  );
  // Soft dainty plum-charcoal feline nose leather
  const noseMat = regMat(
    new THREE.MeshStandardMaterial({
      color: 0x2b1e25,
      roughness: 0.34,
      metalness: 0.02,
      envMapIntensity: 0.3,
    })
  );
  const padMat = regMat(
    new THREE.MeshStandardMaterial({
      color: 0x1e161d,
      roughness: 0.72,
      metalness: 0.0,
    })
  );
  const irisMat = regMat(
    new THREE.MeshStandardMaterial({
      map: irisTex,
      emissive: 0xd9830a,
      emissiveIntensity: 0.42,
      roughness: 0.12,
      metalness: 0.02,
    })
  );
  const slitMat = regMat(new THREE.MeshBasicMaterial({ color: 0x070507 }));
  const catchMat = regMat(new THREE.MeshBasicMaterial({ color: 0xfffaf0 }));
  const lidMat = regMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x07080d,
      roughness: 0.88,
      metalness: 0.0,
      sheen: 0.38,
      sheenColor: new THREE.Color(0x414f70),
      envMapIntensity: 0.14,
    })
  );
  // Delicate wispy charcoal-silver whiskers (subtle & natural, NOT bright white sticks!)
  const whiskerMat = regMat(
    new THREE.MeshStandardMaterial({
      color: 0x7e8499,
      roughness: 0.5,
      metalness: 0.0,
      transparent: true,
      opacity: 0.58,
    })
  );
  const collarMat = regMat(
    new THREE.MeshStandardMaterial({
      color: 0x191522,
      roughness: 0.62,
      metalness: 0.08,
      envMapIntensity: 0.28,
    })
  );
  const ribbonMat = regMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x101320,
      roughness: 0.78,
      metalness: 0.04,
      sheen: 0.45,
      sheenColor: new THREE.Color(0x4c5878),
      side: THREE.DoubleSide,
      envMapIntensity: 0.2,
    })
  );
  const goldMat = regMat(
    new THREE.MeshStandardMaterial({
      color: 0x9e7834,
      emissive: 0x261804,
      emissiveIntensity: 0.1,
      roughness: 0.32,
      metalness: 0.84,
      envMapIntensity: 0.6,
    })
  );
  const runeMat = regMat(
    new THREE.MeshBasicMaterial({
      map: runeTex,
      color: 0xf2c262,
      transparent: true,
      opacity: 0.84,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );

  const root = new THREE.Group();
  root.name = 'emprise_root';

  // === BUILD FULL 31-JOINT FELINE BONE HIERARCHY (rest pose at origin for exact SkinnedMesh bind!) ===
  const pelvis = new THREE.Bone();
  pelvis.name = 'pelvis';
  pelvis.position.set(0, 0.278, -0.128);
  root.add(pelvis);

  const spineMid = new THREE.Bone();
  spineMid.name = 'spineMid';
  spineMid.position.set(0, 0.004, 0.104);
  pelvis.add(spineMid);

  const chest = new THREE.Bone();
  chest.name = 'chest';
  chest.position.set(0, 0.006, 0.116);
  spineMid.add(chest);

  const neck = new THREE.Bone();
  neck.name = 'neck';
  neck.position.set(0, 0.036, 0.068);
  chest.add(neck);

  const head = new THREE.Bone();
  head.name = 'head';
  head.position.set(0, 0.094, 0.032);
  neck.add(head);

  // Foreleg chains (exact total vertical drop 0.256 from shoulder to paw bottom!)
  function createFrontBones(side: -1 | 1) {
    const label = side === 1 ? 'frontLeft' : 'frontRight';
    const shoulder = new THREE.Bone();
    shoulder.name = `${label}Shoulder`;
    shoulder.position.set(side * 0.048, -0.026, 0.022);
    chest.add(shoulder);

    const elbow = new THREE.Bone();
    elbow.name = `${label}Elbow`;
    elbow.position.set(0, -0.108, 0);
    shoulder.add(elbow);

    const wrist = new THREE.Bone();
    wrist.name = `${label}Wrist`;
    wrist.position.set(0, -0.128, 0);
    elbow.add(wrist);

    return { shoulder, elbow, wrist };
  }

  // Hind leg chains (exact articulated digitigrade proportions!)
  function createBackBones(side: -1 | 1) {
    const label = side === 1 ? 'backLeft' : 'backRight';
    const hip = new THREE.Bone();
    hip.name = `${label}Hip`;
    hip.position.set(side * 0.054, -0.006, -0.01);
    pelvis.add(hip);

    const knee = new THREE.Bone();
    knee.name = `${label}Knee`;
    knee.position.set(0, -0.102, 0);
    hip.add(knee);

    const hock = new THREE.Bone();
    hock.name = `${label}Hock`;
    hock.position.set(0, -0.105, 0);
    knee.add(hock);

    const ankle = new THREE.Bone();
    ankle.name = `${label}Ankle`;
    ankle.position.set(0, -0.078, 0);
    hock.add(ankle);

    return { hip, knee, hock, ankle };
  }

  const frontLeft = createFrontBones(1);
  const frontRight = createFrontBones(-1);
  const backLeft = createBackBones(1);
  const backRight = createBackBones(-1);

  // 6-segment articulated curved tail bone chain
  const tailSegs: THREE.Bone[] = [];
  const segLen = 0.068;
  let parentTail: THREE.Object3D = pelvis;
  for (let i = 0; i < 6; i++) {
    const b = new THREE.Bone();
    b.name = `tail${i}`;
    b.position.set(0, i === 0 ? 0.026 : 0, i === 0 ? -0.068 : -segLen);
    parentTail.add(b);
    tailSegs.push(b);
    parentTail = b;
  }

  // Ensure world matrices reflect exact neutral bind pose before building Skeletons
  root.updateMatrixWorld(true);

  const worldPos = (obj: THREE.Object3D) => obj.getWorldPosition(new THREE.Vector3());

  // === 1. SEAMLESS SINGLE-MESH TORSO + RUMP + CHEST + SHOULDERS + NECK ===
  const bodyBones = [pelvis, spineMid, chest, neck];
  const bp0 = worldPos(pelvis); // (0, 0.278, -0.128)
  const bp1 = worldPos(spineMid); // (0, 0.282, -0.024)
  const bp2 = worldPos(chest); // (0, 0.288, +0.092)
  const bp3 = worldPos(neck); // (0, 0.324, +0.160)
  const bp4 = worldPos(head); // (0, 0.418, +0.192)

  // Smooth organic feline silhouette curve from rear tip of rump → waist → deep chest → soft tapered neck
  const bodyStations: Array<{ p: THREE.Vector3; rx: number; ry: number; s: number }> = [
    { p: bp0.clone().add(new THREE.Vector3(0, 0.0, -0.088)), rx: 0.008, ry: 0.008, s: 0.0 },
    { p: bp0.clone().add(new THREE.Vector3(0, 0.006, -0.066)), rx: 0.048, ry: 0.046, s: 0.05 },
    { p: bp0.clone().add(new THREE.Vector3(0, 0.008, -0.028)), rx: 0.072, ry: 0.068, s: 0.14 },
    { p: bp0.clone().add(new THREE.Vector3(0, 0.006, 0.018)), rx: 0.074, ry: 0.07, s: 0.26 },
    { p: bp1.clone().add(new THREE.Vector3(0, -0.004, -0.015)), rx: 0.064, ry: 0.062, s: 0.42 },
    { p: bp1.clone().add(new THREE.Vector3(0, -0.006, 0.045)), rx: 0.062, ry: 0.064, s: 0.56 },
    { p: bp2.clone().add(new THREE.Vector3(0, -0.012, -0.025)), rx: 0.074, ry: 0.076, s: 0.68 },
    { p: bp2.clone().add(new THREE.Vector3(0, -0.012, 0.03)), rx: 0.076, ry: 0.078, s: 0.78 },
    { p: bp3.clone().add(new THREE.Vector3(0, -0.002, -0.005)), rx: 0.058, ry: 0.064, s: 0.87 },
    { p: bp3.clone().lerp(bp4, 0.38), rx: 0.046, ry: 0.048, s: 0.93 },
    { p: bp3.clone().lerp(bp4, 0.78), rx: 0.043, ry: 0.044, s: 0.97 },
    { p: bp4.clone().add(new THREE.Vector3(0, 0.008, -0.004)), rx: 0.02, ry: 0.02, s: 1.0 },
  ];

  const bodyCurve = new THREE.CatmullRomCurve3(bodyStations.map((st) => st.p));
  const bodyRingCount = 34;
  const bodyRings: TubeProfileRing[] = [];
  for (let i = 0; i < bodyRingCount; i++) {
    const t = i / (bodyRingCount - 1);
    const center = bodyCurve.getPoint(t);
    // Interpolate radii smoothly from stations
    let idx = 0;
    while (idx < bodyStations.length - 2 && t > bodyStations[idx + 1].s) idx++;
    const a = bodyStations[idx];
    const b = bodyStations[idx + 1];
    const lt = THREE.MathUtils.clamp((t - a.s) / (b.s - a.s || 1e-5), 0, 1);
    const st = smoothstep(0, 1, lt);
    const rx = THREE.MathUtils.lerp(a.rx, b.rx, st);
    const ry = THREE.MathUtils.lerp(a.ry, b.ry, st);

    // Smooth bone weights across [pelvis(0), spineMid(1), chest(2), neck(3)]
    const w0 = 1 - smoothstep(0.18, 0.44, t);
    const w1 = smoothstep(0.18, 0.44, t) * (1 - smoothstep(0.5, 0.72, t));
    const w2 = smoothstep(0.5, 0.72, t) * (1 - smoothstep(0.76, 0.9, t));
    const w3 = smoothstep(0.76, 0.9, t);

    bodyRings.push({
      center,
      rx,
      ry,
      weights: [
        { boneIdx: 0, weight: w0 },
        { boneIdx: 1, weight: w1 },
        { boneIdx: 2, weight: w2 },
        { boneIdx: 3, weight: w3 },
      ],
    });
  }
  const bodyGeo = regGeo(createSeamlessSkinnedTube(bodyRings, 24, 3.0, new THREE.Vector3(1, 0, 0)));
  const bodySkel = new THREE.Skeleton(bodyBones);
  skels.push(bodySkel);
  const bodyMesh = new THREE.SkinnedMesh(bodyGeo, furMainMat);
  bodyMesh.bind(bodySkel);
  bodyMesh.castShadow = true;
  bodyMesh.receiveShadow = true;
  bodyMesh.frustumCulled = false;
  root.add(bodyMesh);

  // === SOFT PLUSH CHEST RUFF (smooth layered pillows nestled gently into chest front — ZERO icicle spikes!) ===
  const ruffBaseGeo = regGeo(createSoftPlushCushionGeo(0.036, 0.044, 0.022, 0.008));
  const ruffCenter = new THREE.Mesh(ruffBaseGeo, furPlushMat);
  ruffCenter.position.set(0, -0.002, 0.072);
  ruffCenter.rotation.x = 0.28;
  chest.add(ruffCenter);
  for (const s of [-1, 1]) {
    const ruffSide = new THREE.Mesh(ruffBaseGeo, furPlushMat);
    ruffSide.scale.set(0.88, 0.92, 0.85);
    ruffSide.position.set(s * 0.028, 0.004, 0.06);
    ruffSide.rotation.set(0.24, s * 0.42, s * -0.14);
    chest.add(ruffSide);
  }

  // === 2. SEAMLESS SKINNED FORELEG BUILDER ===
  function buildSkinnedFrontLeg(side: -1 | 1, bones: { shoulder: THREE.Bone; elbow: THREE.Bone; wrist: THREE.Bone }): void {
    const chain = [bones.shoulder, bones.elbow, bones.wrist];
    const pS = worldPos(bones.shoulder);
    const pE = worldPos(bones.elbow);
    const pW = worldPos(bones.wrist);

    const pts = [
      pS.clone().add(new THREE.Vector3(0, 0.032, 0.0)),
      pS.clone(),
      pS.clone().lerp(pE, 0.5),
      pE.clone(),
      pE.clone().lerp(pW, 0.52),
      pW.clone(),
      pW.clone().add(new THREE.Vector3(0, -0.008, 0.004)),
    ];
    const radii: Array<[number, number]> = [
      [0.012, 0.012],
      [0.038, 0.042],
      [0.031, 0.033],
      [0.026, 0.027],
      [0.023, 0.024],
      [0.021, 0.022],
      [0.014, 0.014],
    ];
    const curve = new THREE.CatmullRomCurve3(pts);
    const ringCount = 18;
    const rings: TubeProfileRing[] = [];
    for (let i = 0; i < ringCount; i++) {
      const t = i / (ringCount - 1);
      const center = curve.getPoint(t);
      const f = t * (radii.length - 1);
      const i0 = Math.min(radii.length - 2, Math.floor(f));
      const lt = f - i0;
      const rx = THREE.MathUtils.lerp(radii[i0][0], radii[i0 + 1][0], lt);
      const ry = THREE.MathUtils.lerp(radii[i0][1], radii[i0 + 1][1], lt);

      const w0 = 1 - smoothstep(0.32, 0.56, t);
      const w1 = smoothstep(0.32, 0.56, t) * (1 - smoothstep(0.76, 0.94, t));
      const w2 = smoothstep(0.76, 0.94, t);
      rings.push({
        center,
        rx,
        ry,
        weights: [
          { boneIdx: 0, weight: w0 },
          { boneIdx: 1, weight: w1 },
          { boneIdx: 2, weight: w2 },
        ],
      });
    }
    const geo = regGeo(createSeamlessSkinnedTube(rings, 18, 2.0, new THREE.Vector3(1, 0, 0)));
    const skel = new THREE.Skeleton(chain);
    skels.push(skel);
    const mesh = new THREE.SkinnedMesh(geo, furMainMat);
    mesh.bind(skel);
    mesh.castShadow = true;
    mesh.frustumCulled = false;
    root.add(mesh);

    // Cute soft paw attached to wrist bone
    bones.wrist.add(buildSoftCatPaw(furMainMat, padMat, regGeo, 1.0));
  }

  // === 3. SEAMLESS SKINNED HIND LEG BUILDER ===
  function buildSkinnedBackLeg(
    side: -1 | 1,
    bones: { hip: THREE.Bone; knee: THREE.Bone; hock: THREE.Bone; ankle: THREE.Bone }
  ): void {
    const chain = [bones.hip, bones.knee, bones.hock, bones.ankle];
    const pH = worldPos(bones.hip);
    const pK = worldPos(bones.knee);
    const pHk = worldPos(bones.hock);
    const pA = worldPos(bones.ankle);

    const pts = [
      pH.clone().add(new THREE.Vector3(0, 0.036, 0)),
      pH.clone(),
      pH.clone().lerp(pK, 0.45),
      pK.clone(),
      pK.clone().lerp(pHk, 0.52),
      pHk.clone(),
      pHk.clone().lerp(pA, 0.55),
      pA.clone(),
      pA.clone().add(new THREE.Vector3(0, -0.008, 0.003)),
    ];
    const radii: Array<[number, number]> = [
      [0.015, 0.015],
      [0.044, 0.056],
      [0.038, 0.046],
      [0.029, 0.032],
      [0.025, 0.027],
      [0.022, 0.023],
      [0.02, 0.021],
      [0.02, 0.02],
      [0.014, 0.014],
    ];
    const curve = new THREE.CatmullRomCurve3(pts);
    const ringCount = 22;
    const rings: TubeProfileRing[] = [];
    for (let i = 0; i < ringCount; i++) {
      const t = i / (ringCount - 1);
      const center = curve.getPoint(t);
      const f = t * (radii.length - 1);
      const i0 = Math.min(radii.length - 2, Math.floor(f));
      const lt = f - i0;
      const rx = THREE.MathUtils.lerp(radii[i0][0], radii[i0 + 1][0], lt);
      const ry = THREE.MathUtils.lerp(radii[i0][1], radii[i0 + 1][1], lt);

      const w0 = 1 - smoothstep(0.24, 0.44, t);
      const w1 = smoothstep(0.24, 0.44, t) * (1 - smoothstep(0.56, 0.72, t));
      const w2 = smoothstep(0.56, 0.72, t) * (1 - smoothstep(0.82, 0.95, t));
      const w3 = smoothstep(0.82, 0.95, t);
      rings.push({
        center,
        rx,
        ry,
        weights: [
          { boneIdx: 0, weight: w0 },
          { boneIdx: 1, weight: w1 },
          { boneIdx: 2, weight: w2 },
          { boneIdx: 3, weight: w3 },
        ],
      });
    }
    const geo = regGeo(createSeamlessSkinnedTube(rings, 18, 2.2, new THREE.Vector3(1, 0, 0)));
    const skel = new THREE.Skeleton(chain);
    skels.push(skel);
    const mesh = new THREE.SkinnedMesh(geo, furMainMat);
    mesh.bind(skel);
    mesh.castShadow = true;
    mesh.frustumCulled = false;
    root.add(mesh);

    // Subtle antique-gold thigh rune hugging outer curve of haunch cleanly
    const runeGeo = regGeo(createCurvedPatchGeo(0.055, 0.05, 0.064));
    const runeMesh = new THREE.Mesh(runeGeo, runeMat);
    runeMesh.position.set(side * 0.043, -0.032, 0.004);
    runeMesh.rotation.y = side * (Math.PI / 2);
    bones.hip.add(runeMesh);

    bones.ankle.add(buildSoftCatPaw(furMainMat, padMat, regGeo, 1.02));
  }

  buildSkinnedFrontLeg(1, frontLeft);
  buildSkinnedFrontLeg(-1, frontRight);
  buildSkinnedBackLeg(1, backLeft);
  buildSkinnedBackLeg(-1, backRight);

  // === 4. SEAMLESS SILKY FLUFFY PLUME TAIL (zero caterpillar beads!) ===
  const tailTipWorld = worldPos(tailSegs[5]).add(new THREE.Vector3(0, 0, -segLen));
  const tailPts = [...tailSegs.map((b) => worldPos(b)), tailTipWorld];
  const tailCurve = new THREE.CatmullRomCurve3(tailPts);
  const tailRingCount = 26;
  const tailRings: TubeProfileRing[] = [];
  for (let i = 0; i < tailRingCount; i++) {
    const t = i / (tailRingCount - 1);
    const center = tailCurve.getPoint(t);
    // Smooth plush feline tail silhouette: medium root -> lush silky mid-plume -> soft tapered tip
    const baseR =
      0.022 +
      Math.sin(Math.pow(t, 0.72) * Math.PI) * 0.02 -
      Math.pow(t, 3.2) * 0.019;
    const r = Math.max(0.005, baseR);

    const bf = t * 5;
    const i0 = Math.min(4, Math.floor(bf));
    const lt = smoothstep(0.15, 0.85, bf - i0);
    tailRings.push({
      center,
      rx: r * 0.96,
      ry: r * 1.08,
      weights: [
        { boneIdx: i0, weight: 1 - lt },
        { boneIdx: i0 + 1, weight: lt },
      ],
    });
  }
  const tailGeo = regGeo(createSeamlessSkinnedTube(tailRings, 18, 2.5, new THREE.Vector3(1, 0, 0)));
  const tailSkel = new THREE.Skeleton(tailSegs);
  skels.push(tailSkel);
  const tailMesh = new THREE.SkinnedMesh(tailGeo, furPlushMat);
  tailMesh.bind(tailSkel);
  tailMesh.castShadow = true;
  tailMesh.frustumCulled = false;
  root.add(tailMesh);

  // === 5. SNUG DARK COLLAR, DELICATE GOLD EMBLEM & FLOWING SILK RIBBONS ===
  const collarGroup = new THREE.Group();
  collarGroup.position.set(0, 0.028, 0.016);
  collarGroup.rotation.x = Math.PI / 2 + 0.3;
  neck.add(collarGroup);

  const collarBand = new THREE.Mesh(regGeo(new THREE.TorusGeometry(0.063, 0.0082, 12, 32)), collarMat);
  collarBand.scale.set(1.02, 1.06, 0.95);
  collarGroup.add(collarBand);

  const goldTrimTop = new THREE.Mesh(regGeo(new THREE.TorusGeometry(0.0645, 0.0019, 8, 32)), goldMat);
  goldTrimTop.scale.set(1.02, 1.06, 1.0);
  goldTrimTop.position.z = -0.0052;
  collarGroup.add(goldTrimTop);

  const goldTrimBot = new THREE.Mesh(regGeo(new THREE.TorusGeometry(0.0655, 0.0019, 8, 32)), goldMat);
  goldTrimBot.scale.set(1.02, 1.06, 1.0);
  goldTrimBot.position.z = 0.0052;
  collarGroup.add(goldTrimBot);

  const pendant = buildDelicateGoldEmblem(goldMat, regGeo);
  pendant.name = 'pendant';
  pendant.position.set(0, 0.002, 0.088);
  pendant.rotation.x = -0.22;
  neck.add(pendant);

  const makeRibbonGeo = (len: number, wTop: number, wBot: number) => {
    const geo = new THREE.PlaneGeometry(1, 1, 2, 10);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const ux = pos.getX(i);
      const vy = 0.5 - pos.getY(i);
      const w = THREE.MathUtils.lerp(wTop, wBot, Math.pow(vy, 0.72));
      const z = -vy * len;
      const y = -vy * 0.044 - Math.sin(vy * Math.PI) * 0.015;
      pos.setXYZ(i, ux * w, y, z);
    }
    geo.computeVertexNormals();
    return geo;
  };

  const ribbonLeft = new THREE.Group();
  ribbonLeft.name = 'ribbonLeft';
  ribbonLeft.position.set(0.032, 0.018, -0.044);
  const ribLMesh = new THREE.Mesh(regGeo(makeRibbonGeo(0.22, 0.018, 0.005)), ribbonMat);
  ribLMesh.rotation.set(-0.24, 0.14, 0.04);
  ribbonLeft.add(ribLMesh);
  neck.add(ribbonLeft);

  const ribbonRight = new THREE.Group();
  ribbonRight.name = 'ribbonRight';
  ribbonRight.position.set(-0.032, 0.018, -0.044);
  const ribRMesh = new THREE.Mesh(regGeo(makeRibbonGeo(0.18, 0.016, 0.004)), ribbonMat);
  ribRMesh.rotation.set(-0.2, -0.14, -0.04);
  ribbonRight.add(ribRMesh);
  neck.add(ribbonRight);

  // === 6. ADORABLE, SOFT, GENTLY ROUNDED HEAD & FACE ===
  const skullGeo = regGeo(new THREE.SphereGeometry(0.068, 36, 30));
  const sp = skullGeo.attributes.position;
  for (let i = 0; i < sp.count; i++) {
    let x = sp.getX(i);
    let y = sp.getY(i);
    let z = sp.getZ(i);

    const nx = x / 0.068;
    const ny = y / 0.068;
    const nz = z / 0.068;

    // Gentle sweet rounded proportions (soft fuller cheeks, domed forehead, dainty chin!)
    x *= 1.08;
    y *= 0.94;
    z *= 1.03;

    // Slightly fuller plush lower cheeks seamlessly sculpted right into the skull!
    if (ny < 0.08 && ny > -0.68 && nz > -0.25) {
      const ch = Math.exp(-Math.pow((Math.abs(nx) - 0.72) / 0.36, 2) - Math.pow((ny + 0.22) / 0.34, 2));
      x += Math.sign(nx) * ch * 0.011;
      z += ch * 0.006;
    }
    // Soft gentle forehead dome & very subtle muzzle taper (no sharp wedge!)
    if (nz > 0.22) {
      const f = smoothstep(0.22, 0.95, nz);
      y *= 1 - f * 0.06;
      if (ny < -0.15) {
        x *= 1 - f * 0.16;
      }
    }
    // Clean soft underside meeting neck smoothly
    if (ny < -0.55) {
      y *= 0.92;
    }

    sp.setXYZ(i, x, y + 0.014, z);
  }
  skullGeo.computeVertexNormals();
  const skull = new THREE.Mesh(skullGeo, furMainMat);
  skull.castShadow = true;
  head.add(skull);

  // Subtle soft cheek fluff tucked smoothly behind cheeks (zero protruding nubs!)
  const softCheekGeo = regGeo(createSoftPlushCushionGeo(0.017, 0.026, 0.016, 0.005));
  for (const s of [-1, 1]) {
    const sc = new THREE.Mesh(softCheekGeo, furPlushMat);
    sc.position.set(s * 0.052, -0.004, 0.006);
    sc.rotation.set(0.18, s * -0.45, s * 0.24);
    head.add(sc);
  }

  // Subtle antique-gold forehead diamond marking gently hugging forehead dome
  const browRuneGeo = regGeo(createCurvedPatchGeo(0.068, 0.022, 0.027));
  const browRune = new THREE.Mesh(browRuneGeo, runeMat);
  browRune.position.set(0, 0.044, 0.063);
  browRune.rotation.x = -0.38;
  head.add(browRune);

  // Soft dainty rounded muzzle & adorable whisker pads (blended seamlessly with black fur!)
  const muzzleBridge = new THREE.Mesh(regGeo(new THREE.SphereGeometry(0.018, 16, 12)), furMainMat);
  muzzleBridge.scale.set(0.92, 0.64, 1.18);
  muzzleBridge.position.set(0, 0.001, 0.062);
  head.add(muzzleBridge);

  for (const s of [-1, 1]) {
    const pad = new THREE.Mesh(regGeo(new THREE.SphereGeometry(0.0128, 14, 12)), furMainMat);
    pad.scale.set(1.06, 0.78, 0.96);
    pad.position.set(s * 0.0102, -0.009, 0.069);
    head.add(pad);
  }

  // Tiny cute softly rounded plum-charcoal feline nose (NO sharp grey triangle!)
  const noseButton = new THREE.Mesh(regGeo(new THREE.SphereGeometry(0.0062, 14, 12)), noseMat);
  noseButton.scale.set(1.25, 0.82, 0.72);
  noseButton.position.set(0, -0.0025, 0.0805);
  head.add(noseButton);

  // Articulated dainty soft chin/jaw
  const jaw = new THREE.Bone();
  jaw.name = 'jaw';
  jaw.position.set(0, -0.017, 0.036);
  const chin = new THREE.Mesh(regGeo(new THREE.SphereGeometry(0.0135, 12, 10)), furMainMat);
  chin.scale.set(1.04, 0.56, 1.14);
  chin.position.set(0, -0.002, 0.029);
  jaw.add(chin);
  head.add(jaw);

  // Delicate ultra-fine slightly drooping whiskers
  for (const s of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const yOff = -0.006 - i * 0.0046;
      const spread = (i - 1) * 0.012;
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(s * 0.016, yOff, 0.072),
        new THREE.Vector3(s * 0.048, yOff + spread * 0.2 - 0.002, 0.069),
        new THREE.Vector3(s * 0.082, yOff + spread - 0.011, 0.052),
      ]);
      head.add(new THREE.Mesh(regGeo(new THREE.TubeGeometry(curve, 8, 0.00042, 4, false)), whiskerMat));
    }
    const bCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(s * 0.022, 0.038, 0.056),
      new THREE.Vector3(s * 0.038, 0.052, 0.058),
      new THREE.Vector3(s * 0.054, 0.059, 0.046),
    ]);
    head.add(new THREE.Mesh(regGeo(new THREE.TubeGeometry(bCurve, 6, 0.00038, 4, false)), whiskerMat));
  }

  // Soft gently curved rounded-tip ears with warm dusky-rose inner recess
  const buildSoftEar = (side: -1 | 1): THREE.Bone => {
    const ear = new THREE.Bone();
    ear.name = side === 1 ? 'leftEar' : 'rightEar';
    ear.position.set(side * 0.04, 0.05, 0.004);

    const outer = new THREE.Mesh(regGeo(createSoftFelineEarGeo(false)), furMainMat);
    outer.castShadow = true;
    ear.add(outer);

    const inner = new THREE.Mesh(regGeo(createSoftFelineEarGeo(true)), earInnerMat);
    inner.position.set(0, 0.001, 0.003);
    ear.add(inner);

    return ear;
  };
  const leftEar = buildSoftEar(1);
  const rightEar = buildSoftEar(-1);
  head.add(leftEar, rightEar);

  // Expressive warm luminous golden-amber eyes (soft adorable oval-almond with twin catchlights!)
  interface CatEyeRig {
    slit: THREE.Mesh;
    upperLid: THREE.Group;
    lowerLid: THREE.Group;
  }
  const catEyes: CatEyeRig[] = [];

  for (const s of [-1, 1] as const) {
    const socket = new THREE.Group();
    socket.position.set(s * 0.028, 0.017, 0.0575);
    socket.rotation.y = s * 0.25;
    socket.rotation.z = s * 0.1; // Gentle sweet upward tilt (friendly & graceful, never angry!)

    const irisBall = new THREE.Mesh(regGeo(new THREE.SphereGeometry(0.0155, 22, 16)), irisMat);
    irisBall.scale.set(1.06, 0.96, 0.72);
    socket.add(irisBall);

    // Expressive soft-edged dark vertical oval-slit pupil
    const slit = new THREE.Mesh(regGeo(new THREE.CircleGeometry(0.0102, 20)), slitMat);
    slit.scale.set(0.54, 0.98, 1.0);
    slit.position.set(0, 0, 0.0114);
    socket.add(slit);

    // Primary + tiny secondary catchlight give immediate warmth & lovable life!
    const glint1 = new THREE.Mesh(regGeo(new THREE.CircleGeometry(0.003, 12)), catchMat);
    glint1.position.set(0.004, 0.0046, 0.0119);
    socket.add(glint1);

    const glint2 = new THREE.Mesh(regGeo(new THREE.CircleGeometry(0.0014, 10)), catchMat);
    glint2.position.set(-0.0036, -0.0034, 0.0119);
    socket.add(glint2);

    const upperLid = new THREE.Group();
    const uShell = new THREE.Mesh(
      regGeo(new THREE.SphereGeometry(0.0178, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.52)),
      lidMat
    );
    uShell.scale.set(1.11, 1.0, 0.8);
    upperLid.add(uShell);
    socket.add(upperLid);

    const lowerLid = new THREE.Group();
    const lShell = new THREE.Mesh(
      regGeo(new THREE.SphereGeometry(0.0175, 18, 12, 0, Math.PI * 2, Math.PI * 0.54, Math.PI * 0.46)),
      lidMat
    );
    lShell.scale.set(1.11, 1.0, 0.8);
    lowerLid.add(lShell);
    socket.add(lowerLid);

    head.add(socket);
    catEyes.push({ slit, upperLid, lowerLid });
  }

  const joints: EmpriseJoints = {
    pelvis,
    spineMid,
    chest,
    neck,
    head,
    leftEar,
    rightEar,
    jaw,
    frontLeftShoulder: frontLeft.shoulder,
    frontLeftElbow: frontLeft.elbow,
    frontLeftWrist: frontLeft.wrist,
    frontRightShoulder: frontRight.shoulder,
    frontRightElbow: frontRight.elbow,
    frontRightWrist: frontRight.wrist,
    backLeftHip: backLeft.hip,
    backLeftKnee: backLeft.knee,
    backLeftHock: backLeft.hock,
    backLeftAnkle: backLeft.ankle,
    backRightHip: backRight.hip,
    backRightKnee: backRight.knee,
    backRightHock: backRight.hock,
    backRightAnkle: backRight.ankle,
    tail0: tailSegs[0],
    tail1: tailSegs[1],
    tail2: tailSegs[2],
    tail3: tailSegs[3],
    tail4: tailSegs[4],
    tail5: tailSegs[5],
    ribbonLeft,
    ribbonRight,
    pendant,
  };

  let targetPose: EmprisePose = 'stand';
  let currentSample: EmprisePoseSample = sampleEmprisePose('stand', 0);
  let targetExpr: EmpriseExpression = 'curious';
  let currentExpr: EmpriseExpressionParams = sampleEmpriseExpression('curious', 0, false);

  function applyPose(s: EmprisePoseSample, time: number): void {
    pelvis.position.set(0, s.pelvisPosY, s.pelvisPosZ);
    pelvis.rotation.set(s.pelvisRot.x, s.pelvisRot.y, s.pelvisRot.z);
    spineMid.rotation.set(s.spineMidRot.x, s.spineMidRot.y, s.spineMidRot.z);
    chest.rotation.set(s.chestRot.x, s.chestRot.y, s.chestRot.z);
    neck.rotation.set(s.neckRot.x, s.neckRot.y, s.neckRot.z);
    head.rotation.set(s.headRot.x, s.headRot.y, s.headRot.z);

    frontLeft.shoulder.rotation.set(s.frontLeftShoulderRot.x, s.frontLeftShoulderRot.y, s.frontLeftShoulderRot.z);
    frontLeft.elbow.rotation.set(s.frontLeftElbowRot.x, s.frontLeftElbowRot.y, s.frontLeftElbowRot.z);
    frontLeft.wrist.rotation.set(s.frontLeftWristRot.x, s.frontLeftWristRot.y, s.frontLeftWristRot.z);

    frontRight.shoulder.rotation.set(s.frontRightShoulderRot.x, s.frontRightShoulderRot.y, s.frontRightShoulderRot.z);
    frontRight.elbow.rotation.set(s.frontRightElbowRot.x, s.frontRightElbowRot.y, s.frontRightElbowRot.z);
    frontRight.wrist.rotation.set(s.frontRightWristRot.x, s.frontRightWristRot.y, s.frontRightWristRot.z);

    backLeft.hip.rotation.set(s.backLeftHipRot.x, s.backLeftHipRot.y, s.backLeftHipRot.z);
    backLeft.knee.rotation.set(s.backLeftKneeRot.x, s.backLeftKneeRot.y, s.backLeftKneeRot.z);
    backLeft.hock.rotation.set(s.backLeftHockRot.x, s.backLeftHockRot.y, s.backLeftHockRot.z);
    backLeft.ankle.rotation.set(s.backLeftAnkleRot.x, s.backLeftAnkleRot.y, s.backLeftAnkleRot.z);

    backRight.hip.rotation.set(s.backRightHipRot.x, s.backRightHipRot.y, s.backRightHipRot.z);
    backRight.knee.rotation.set(s.backRightKneeRot.x, s.backRightKneeRot.y, s.backRightKneeRot.z);
    backRight.hock.rotation.set(s.backRightHockRot.x, s.backRightHockRot.y, s.backRightHockRot.z);
    backRight.ankle.rotation.set(s.backRightAnkleRot.x, s.backRightAnkleRot.y, s.backRightAnkleRot.z);

    for (let i = 0; i < 6; i++) {
      const r = s.tailRot[i];
      tailSegs[i].rotation.set(r.x, r.y, r.z);
    }

    const rWave = Math.sin(time * 2.6) * 0.12 * s.ribbonSway;
    ribbonLeft.rotation.set(rWave * 0.6, rWave * 0.45, 0);
    ribbonRight.rotation.set(-rWave * 0.5, -rWave * 0.35, 0);
    pendant.rotation.z = Math.sin(time * 1.9) * 0.06 * s.ribbonSway;
    runeMat.opacity = THREE.MathUtils.clamp(s.runeGlow, 0.38, 0.96);
  }

  function applyExpression(ex: EmpriseExpressionParams): void {
    leftEar.rotation.set(ex.earLeftPitch, -0.18, -0.26 - ex.earLeftRoll);
    rightEar.rotation.set(ex.earRightPitch, 0.18, 0.26 + ex.earRightRoll);
    jaw.rotation.x = ex.jawOpen;

    catEyes[0].upperLid.rotation.x = -0.62 + ex.upperLidRight * 0.94;
    catEyes[1].upperLid.rotation.x = -0.62 + ex.upperLidLeft * 0.94;
    catEyes[0].lowerLid.rotation.x = 0.46 - ex.lowerLidSquint * 0.4;
    catEyes[1].lowerLid.rotation.x = 0.46 - ex.lowerLidSquint * 0.4;

    catEyes[0].slit.scale.x = ex.pupilWidth * 0.86;
    catEyes[1].slit.scale.x = ex.pupilWidth * 0.86;

    head.rotation.z += ex.headTiltZ;
    head.rotation.x += ex.headPitchX;
  }

  applyPose(currentSample, 0);
  applyExpression(currentExpr);

  return {
    root,
    joints,
    getPose: () => targetPose,
    setPose: (pose: EmprisePose, instant = false) => {
      targetPose = pose;
      if (instant) {
        currentSample = sampleEmprisePose(pose, 0.25);
        applyPose(currentSample, 0.25);
      }
    },
    getExpression: () => targetExpr,
    setExpression: (expr: EmpriseExpression, instant = false) => {
      targetExpr = expr;
      if (instant) {
        currentExpr = sampleEmpriseExpression(expr, 0.25, targetPose === 'sleep');
        applyExpression(currentExpr);
      }
    },
    updateAnimation: (time: number, dt: number) => {
      const goal = sampleEmprisePose(targetPose, time);
      const blend = 1 - Math.exp(-Math.min(dt, 0.1) * 9.0);
      currentSample = lerpEmprisePose(currentSample, goal, blend);
      applyPose(currentSample, time);

      const eGoal = sampleEmpriseExpression(targetExpr, time, targetPose === 'sleep');
      const eBlend = 1 - Math.exp(-Math.min(dt, 0.1) * 11.0);
      currentExpr = lerpEmpriseExpression(currentExpr, eGoal, eBlend);
      applyExpression(currentExpr);
    },
    getJointNames: () => Object.keys(joints),
    getStats: () => {
      let meshes = 0;
      let triangles = 0;
      root.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          meshes++;
          const idx = obj.geometry.index;
          if (idx) {
            triangles += Math.floor(idx.count / 3);
          } else {
            const p = obj.geometry.attributes.position;
            if (p) triangles += Math.floor(p.count / 3);
          }
        }
      });
      return { meshes, triangles };
    },
    dispose: () => {
      for (const sk of skels) sk.dispose();
      for (const g of geos) g.dispose();
      for (const m of mats) m.dispose();
      for (const t of texs) t.dispose();
    },
  };
}
