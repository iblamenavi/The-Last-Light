import * as THREE from 'three';
import type { ProceduralTextureSet } from './textures';
import {
  type VaelisExpression,
  type VaelisExpressionParams,
  type VaelisMagic,
  type VaelisPose,
  type VaelisPoseSample,
  lerpVaelisExpression,
  lerpVaelisPose,
  sampleVaelisExpression,
  sampleVaelisPose,
} from './vaelisPoses';

export interface VaelisJoints {
  hips: THREE.Group;
  spine: THREE.Group;
  chest: THREE.Group;
  neck: THREE.Group;
  head: THREE.Group;
  leftClavicle: THREE.Group;
  leftShoulder: THREE.Group;
  leftElbow: THREE.Group;
  leftWrist: THREE.Group;
  rightClavicle: THREE.Group;
  rightShoulder: THREE.Group;
  rightElbow: THREE.Group;
  rightWrist: THREE.Group;
  leftHip: THREE.Group;
  leftKnee: THREE.Group;
  leftAnkle: THREE.Group;
  rightHip: THREE.Group;
  rightKnee: THREE.Group;
  rightAnkle: THREE.Group;
  coatBackLeft: THREE.Group;
  coatBackRight: THREE.Group;
  coatFrontLeft: THREE.Group;
  coatFrontRight: THREE.Group;
  spellbookRoot: THREE.Group;
  staffTip: THREE.Group;
}

export interface VaelisRig {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  joints: VaelisJoints;
  magicGroup: THREE.Group;
  getPose: () => VaelisPose;
  setPose: (pose: VaelisPose, instant?: boolean) => void;
  getExpression: () => VaelisExpression;
  setExpression: (expr: VaelisExpression, instant?: boolean) => void;
  getMagic: () => VaelisMagic;
  setMagic: (magic: VaelisMagic) => void;
  updateAnimation: (time: number, dt: number) => void;
  getJointNames: () => string[];
  getStats: () => { meshes: number; triangles: number };
  dispose: () => void;
}

function mulberry32(seed: number): () => number {
  let s = seed | 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')!];
}

interface VaelisTextures {
  coatAlbedo: THREE.CanvasTexture;
  coatBump: THREE.CanvasTexture;
  coatEmissive: THREE.CanvasTexture;
  skinAlbedo: THREE.CanvasTexture;
  bookCover: THREE.CanvasTexture;
  bookPage: THREE.CanvasTexture;
  bookPageEmissive: THREE.CanvasTexture;
  arcaneDial: THREE.CanvasTexture;
  riftTex: THREE.CanvasTexture;
  dispose: () => void;
}

function createVaelisTextures(): VaelisTextures {
  const rand = mulberry32(41729);
  const allTex: THREE.CanvasTexture[] = [];
  const finish = (c: HTMLCanvasElement, isColor: boolean, repeatX = 1, repeatY = 1) => {
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(repeatX, repeatY);
    t.anisotropy = 4;
    allTex.push(t);
    return t;
  };

  // 1. Tailored dark navy & charcoal coat fabric with delicate silver filigree & restrained arcane hem sigils
  const [coatC, cc] = makeCanvas(512, 512);
  cc.fillStyle = '#182034';
  cc.fillRect(0, 0, 512, 512);
  for (let y = 0; y < 512; y += 2) {
    const sh = 22 + Math.floor(rand() * 11);
    cc.fillStyle = `rgba(${sh},${sh + 7},${sh + 24},0.28)`;
    cc.fillRect(0, y, 512, 1);
  }
  for (let x = 0; x < 512; x += 3) {
    cc.fillStyle = `rgba(12,16,28,${0.18 + rand() * 0.14})`;
    cc.fillRect(x, 0, 1, 512);
  }
  // Vertical subtle charcoal-to-navy depth gradient
  const grad = cc.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, 'rgba(54,68,102,0.16)');
  grad.addColorStop(0.55, 'rgba(18,24,40,0.08)');
  grad.addColorStop(1, 'rgba(8,10,18,0.48)');
  cc.fillStyle = grad;
  cc.fillRect(0, 0, 512, 512);

  // Subtle vertical piping & silver borders
  cc.fillStyle = '#b4c2d9';
  cc.fillRect(0, 446, 512, 6);
  cc.fillRect(0, 486, 512, 9);
  cc.fillStyle = '#0f1422';
  cc.fillRect(0, 454, 512, 30);

  // Emissive arcane hem trace (very restrained!)
  const [emC, ec] = makeCanvas(512, 512);
  ec.fillStyle = '#000000';
  ec.fillRect(0, 0, 512, 512);

  for (let x = 16; x < 512; x += 32) {
    // Silver geometric astrolabe diamond trim
    cc.strokeStyle = '#c8d6eb';
    cc.lineWidth = 1.6;
    cc.beginPath();
    cc.moveTo(x, 458);
    cc.lineTo(x + 10, 469);
    cc.lineTo(x, 480);
    cc.lineTo(x - 10, 469);
    cc.closePath();
    cc.stroke();

    // Tall delicate lancet spires rising gently from hem
    cc.strokeStyle = 'rgba(184,200,228,0.72)';
    cc.lineWidth = 1.4;
    cc.beginPath();
    cc.moveTo(x, 442);
    cc.quadraticCurveTo(x + 8, 420, x, 396);
    cc.quadraticCurveTo(x - 8, 420, x, 442);
    cc.stroke();

    // Tiny restrained arcane dot inside each diamond
    ec.fillStyle = '#5c7fe0';
    ec.beginPath();
    ec.arc(x, 469, 2.2, 0, Math.PI * 2);
    ec.fill();
    ec.strokeStyle = 'rgba(116,102,235,0.45)';
    ec.lineWidth = 1.0;
    ec.beginPath();
    ec.moveTo(x, 434);
    ec.lineTo(x, 404);
    ec.stroke();
  }

  // Subtle fabric bump
  const [bumpC, bc] = makeCanvas(256, 256);
  bc.fillStyle = '#808080';
  bc.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 2) {
    const v = 112 + Math.floor(rand() * 28);
    bc.fillStyle = `rgb(${v},${v},${v})`;
    bc.fillRect(0, y, 256, 1);
  }
  for (let x = 0; x < 256; x += 2) {
    bc.fillStyle = `rgba(100,100,100,${0.18 + rand() * 0.16})`;
    bc.fillRect(x, 0, 1, 256);
  }

  // 2. Sculpted fair-cool aristocratic skin texture
  const [skinC, sc] = makeCanvas(256, 256);
  sc.fillStyle = '#d9bea8';
  sc.fillRect(0, 0, 256, 256);
  const sGrad = sc.createRadialGradient(128, 108, 16, 128, 128, 140);
  sGrad.addColorStop(0, 'rgba(244,218,198,0.42)');
  sGrad.addColorStop(0.65, 'rgba(204,169,146,0.16)');
  sGrad.addColorStop(1, 'rgba(148,118,104,0.44)');
  sc.fillStyle = sGrad;
  sc.fillRect(0, 0, 256, 256);
  // Very subtle cool jaw/temple contour shadows
  for (let i = 0; i < 650; i++) {
    const px = rand() * 256;
    const py = rand() * 256;
    const r = 1 + rand() * 2.5;
    sc.fillStyle = rand() < 0.5 ? 'rgba(255,232,216,0.06)' : 'rgba(142,108,98,0.06)';
    sc.beginPath();
    sc.arc(px, py, r, 0, Math.PI * 2);
    sc.fill();
  }

  // 3. Midnight-indigo leather spellbook cover with silver astrolabe emblem
  const [covC, cv] = makeCanvas(256, 384);
  cv.fillStyle = '#14192b';
  cv.fillRect(0, 0, 256, 384);
  for (let i = 0; i < 1600; i++) {
    const px = rand() * 256;
    const py = rand() * 384;
    cv.fillStyle = rand() < 0.5 ? 'rgba(255,255,255,0.025)' : 'rgba(0,0,0,0.09)';
    cv.fillRect(px, py, 2, 2);
  }
  cv.strokeStyle = '#c2d2ea';
  cv.lineWidth = 4;
  cv.strokeRect(18, 18, 220, 348);
  cv.strokeStyle = 'rgba(176,196,232,0.55)';
  cv.lineWidth = 1.8;
  cv.strokeRect(28, 28, 200, 328);
  // Central silver astrolabe star
  cv.save();
  cv.translate(128, 192);
  cv.strokeStyle = '#d3e0f5';
  cv.lineWidth = 2.4;
  cv.beginPath();
  cv.arc(0, 0, 56, 0, Math.PI * 2);
  cv.stroke();
  cv.beginPath();
  cv.arc(0, 0, 42, 0, Math.PI * 2);
  cv.stroke();
  for (let k = 0; k < 8; k++) {
    const a = (k * Math.PI) / 4;
    const inner = k % 2 === 0 ? 16 : 24;
    const outer = k % 2 === 0 ? 74 : 46;
    cv.beginPath();
    cv.moveTo(Math.cos(a) * inner, Math.sin(a) * inner);
    cv.lineTo(Math.cos(a) * outer, Math.sin(a) * outer);
    cv.stroke();
  }
  cv.fillStyle = '#7e99ff';
  cv.beginPath();
  cv.arc(0, 0, 10, 0, Math.PI * 2);
  cv.fill();
  cv.restore();

  // 4. Open parchment spellbook page + restrained arcane script emissive
  const [pgC, pg] = makeCanvas(256, 384);
  const [pgEC, pge] = makeCanvas(256, 384);
  pg.fillStyle = '#dfd8c8';
  pg.fillRect(0, 0, 256, 384);
  pge.fillStyle = '#000000';
  pge.fillRect(0, 0, 256, 384);
  const pGrad = pg.createLinearGradient(0, 0, 256, 0);
  pGrad.addColorStop(0, 'rgba(90,78,66,0.34)');
  pGrad.addColorStop(0.14, 'rgba(255,250,240,0.0)');
  pGrad.addColorStop(0.92, 'rgba(130,114,92,0.14)');
  pGrad.addColorStop(1, 'rgba(72,62,52,0.35)');
  pg.fillStyle = pGrad;
  pg.fillRect(0, 0, 256, 384);

  pg.strokeStyle = 'rgba(42,50,74,0.72)';
  pg.lineWidth = 1.6;
  pg.strokeRect(20, 24, 216, 336);
  // Central geometric celestial diagram
  pg.save();
  pg.translate(128, 128);
  pg.strokeStyle = '#334c91';
  pg.lineWidth = 1.8;
  pg.beginPath();
  pg.arc(0, 0, 52, 0, Math.PI * 2);
  pg.stroke();
  pg.beginPath();
  pg.arc(0, 0, 32, 0, Math.PI * 2);
  pg.stroke();
  pg.beginPath();
  pg.moveTo(0, -60);
  pg.lineTo(52, 30);
  pg.lineTo(-52, 30);
  pg.closePath();
  pg.stroke();
  pg.restore();

  pge.save();
  pge.translate(128, 128);
  pge.strokeStyle = '#6f8eff';
  pge.lineWidth = 2.0;
  pge.beginPath();
  pge.arc(0, 0, 52, 0, Math.PI * 2);
  pge.stroke();
  pge.strokeStyle = '#9a7bff';
  pge.beginPath();
  pge.moveTo(0, -60);
  pge.lineTo(52, 30);
  pge.lineTo(-52, 30);
  pge.closePath();
  pge.stroke();
  pge.restore();

  // Neat arcane script rows
  pg.fillStyle = 'rgba(32,38,56,0.72)';
  for (let row = 0; row < 10; row++) {
    const yy = 212 + row * 14;
    let xx = 34;
    while (xx < 214) {
      const seg = 10 + rand() * 22;
      if (xx + seg > 218) break;
      pg.fillRect(xx, yy, seg, 2.2);
      if (rand() < 0.22) {
        pge.fillStyle = rand() < 0.5 ? '#5b82ff' : '#8a69f0';
        pge.fillRect(xx, yy, seg, 2.2);
      }
      xx += seg + 6 + rand() * 6;
    }
  }

  // 5. Crisp transparent silver-blue-violet arcane dial / clockwork astrolabe
  const [dialC, dc] = makeCanvas(512, 512);
  dc.clearRect(0, 0, 512, 512);
  dc.save();
  dc.translate(256, 256);
  const drawRing = (r: number, lw: number, color: string, dash: number[] = []) => {
    dc.strokeStyle = color;
    dc.lineWidth = lw;
    dc.setLineDash(dash);
    dc.beginPath();
    dc.arc(0, 0, r, 0, Math.PI * 2);
    dc.stroke();
    dc.setLineDash([]);
  };
  drawRing(240, 2.5, 'rgba(186,210,255,0.88)');
  drawRing(226, 1.4, 'rgba(136,158,255,0.58)', [10, 8]);
  drawRing(190, 2.2, 'rgba(164,132,255,0.78)');
  drawRing(138, 1.6, 'rgba(196,218,255,0.68)');
  drawRing(86, 1.8, 'rgba(142,174,255,0.62)', [6, 6]);
  // Clockwork radial ticks
  for (let i = 0; i < 48; i++) {
    const a = (i * Math.PI * 2) / 48;
    const isMajor = i % 4 === 0;
    dc.strokeStyle = isMajor ? 'rgba(218,232,255,0.92)' : 'rgba(138,164,255,0.45)';
    dc.lineWidth = isMajor ? 2.6 : 1.3;
    dc.beginPath();
    dc.moveTo(Math.cos(a) * (isMajor ? 202 : 216), Math.sin(a) * (isMajor ? 202 : 216));
    dc.lineTo(Math.cos(a) * 238, Math.sin(a) * 238);
    dc.stroke();
  }
  // Hexagram / sacred arcane star
  dc.strokeStyle = 'rgba(166,188,255,0.64)';
  dc.lineWidth = 1.9;
  for (let rot = 0; rot < 2; rot++) {
    dc.beginPath();
    for (let k = 0; k < 3; k++) {
      const a = (k * Math.PI * 2) / 3 + rot * Math.PI / 3 - Math.PI / 2;
      const px = Math.cos(a) * 188;
      const py = Math.sin(a) * 188;
      if (k === 0) dc.moveTo(px, py);
      else dc.lineTo(px, py);
    }
    dc.closePath();
    dc.stroke();
  }
  dc.restore();

  // 6. Swirling midnight-indigo spatial Rift vortex texture
  const [riftC, rc] = makeCanvas(256, 256);
  rc.clearRect(0, 0, 256, 256);
  rc.save();
  rc.translate(128, 128);
  const rvGrad = rc.createRadialGradient(0, 0, 6, 0, 0, 122);
  rvGrad.addColorStop(0, 'rgba(6,8,20,0.96)');
  rvGrad.addColorStop(0.45, 'rgba(32,26,76,0.88)');
  rvGrad.addColorStop(0.75, 'rgba(92,72,196,0.62)');
  rvGrad.addColorStop(0.92, 'rgba(170,198,255,0.45)');
  rvGrad.addColorStop(1, 'rgba(100,130,255,0.0)');
  rc.fillStyle = rvGrad;
  rc.beginPath();
  rc.arc(0, 0, 124, 0, Math.PI * 2);
  rc.fill();
  for (let s = 0; s < 5; s++) {
    rc.strokeStyle = s % 2 === 0 ? 'rgba(156,192,255,0.55)' : 'rgba(164,122,255,0.48)';
    rc.lineWidth = 2.0;
    rc.beginPath();
    for (let t = 0; t < 1; t += 0.04) {
      const a = t * Math.PI * 2.4 + (s * Math.PI * 2) / 5;
      const r = 18 + t * 94;
      const px = Math.cos(a) * r;
      const py = Math.sin(a) * r;
      if (t === 0) rc.moveTo(px, py);
      else rc.lineTo(px, py);
    }
    rc.stroke();
  }
  rc.restore();

  const coatAlbedo = finish(coatC, true, 1, 1);
  coatAlbedo.wrapS = THREE.ClampToEdgeWrapping;
  coatAlbedo.wrapT = THREE.ClampToEdgeWrapping;
  const coatEmissive = finish(emC, true, 1, 1);
  coatEmissive.wrapS = THREE.ClampToEdgeWrapping;
  coatEmissive.wrapT = THREE.ClampToEdgeWrapping;
  const coatBump = finish(bumpC, false, 3, 3);
  const skinAlbedo = finish(skinC, true, 1, 1);
  skinAlbedo.wrapS = THREE.ClampToEdgeWrapping;
  skinAlbedo.wrapT = THREE.ClampToEdgeWrapping;
  const bookCover = finish(covC, true, 1, 1);
  bookCover.wrapS = THREE.ClampToEdgeWrapping;
  bookCover.wrapT = THREE.ClampToEdgeWrapping;
  const bookPage = finish(pgC, true, 1, 1);
  bookPage.wrapS = THREE.ClampToEdgeWrapping;
  bookPage.wrapT = THREE.ClampToEdgeWrapping;
  const bookPageEmissive = finish(pgEC, true, 1, 1);
  bookPageEmissive.wrapS = THREE.ClampToEdgeWrapping;
  bookPageEmissive.wrapT = THREE.ClampToEdgeWrapping;
  const arcaneDial = finish(dialC, true, 1, 1);
  arcaneDial.wrapS = THREE.ClampToEdgeWrapping;
  arcaneDial.wrapT = THREE.ClampToEdgeWrapping;
  const riftTex = finish(riftC, true, 1, 1);
  riftTex.wrapS = THREE.ClampToEdgeWrapping;
  riftTex.wrapT = THREE.ClampToEdgeWrapping;

  return {
    coatAlbedo,
    coatBump,
    coatEmissive,
    skinAlbedo,
    bookCover,
    bookPage,
    bookPageEmissive,
    arcaneDial,
    riftTex,
    dispose: () => {
      for (const t of allTex) t.dispose();
    },
  };
}

function createHairLockGeo(
  points: [number, number, number][],
  baseRadius: number,
  flattenZ = 0.44
): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(p[0], p[1], p[2])));
  const tubular = 11;
  const radial = 6;
  const pos: number[] = [];
  const idx: number[] = [];
  const frames = curve.computeFrenetFrames(tubular, false);

  for (let i = 0; i <= tubular; i++) {
    const t = i / tubular;
    const pt = curve.getPointAt(t);
    // Smooth tapered tip & slightly narrowed root
    const taper = Math.pow(Math.sin(t * Math.PI * 0.96 + 0.08), 0.72) * (1 - t * 0.42);
    const rx = baseRadius * Math.max(0.08, taper);
    const ry = rx * flattenZ;
    const N = frames.normals[i];
    const B = frames.binormals[i];
    for (let j = 0; j < radial; j++) {
      const a = (j / radial) * Math.PI * 2;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      pos.push(
        pt.x + N.x * ca * rx + B.x * sa * ry,
        pt.y + N.y * ca * rx + B.y * sa * ry,
        pt.z + N.z * ca * rx + B.z * sa * ry
      );
    }
  }
  for (let i = 0; i < tubular; i++) {
    for (let j = 0; j < radial; j++) {
      const nj = (j + 1) % radial;
      const a = i * radial + j;
      const b = (i + 1) * radial + j;
      const c = (i + 1) * radial + nj;
      const d = i * radial + nj;
      idx.push(a, b, d, b, c, d);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

function createCoatPanelGeo(
  widthTop: number,
  widthBot: number,
  length: number,
  curveBack: number,
  archZ = 0.032,
  sideTwist = 0
): THREE.BufferGeometry {
  const segX = 7;
  const segY = 10;
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  for (let iy = 0; iy <= segY; iy++) {
    const v = iy / segY;
    const w = widthTop + (widthBot - widthTop) * Math.pow(v, 0.92);
    const y = -v * length;
    const zBase = curveBack * v * v;
    for (let ix = 0; ix <= segX; ix++) {
      const u = ix / segX;
      const nx = (u - 0.5) * 2;
      const x = nx * w * 0.5 + sideTwist * v * v;
      const fold = Math.sin(u * Math.PI * 3.0) * 0.011 * v;
      const arch = (1 - nx * nx) * archZ * (0.4 + 0.6 * v);
      pos.push(x, y, zBase - arch + fold);
      uv.push(u, 1 - v);
    }
  }
  for (let iy = 0; iy < segY; iy++) {
    for (let ix = 0; ix < segX; ix++) {
      const a = iy * (segX + 1) + ix;
      const b = a + 1;
      const c = a + segX + 1;
      const d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

function createSculptedHeadGeo(): THREE.BufferGeometry {
  const g = new THREE.SphereGeometry(0.118, 28, 24);
  const pos = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);

    // Slim refined aristocratic male skull proportions
    x *= 0.855;
    y *= 1.12;
    z *= 0.96;

    // Slight sculpted cheekbone prominence & refined hollow lower cheeks
    if (z > 0.01 && y < 0.025 && y > -0.045) {
      const cheek = Math.exp(-Math.pow((y - 0.002) / 0.028, 2));
      const side = Math.min(1, Math.abs(x) / 0.065);
      x += Math.sign(x) * cheek * side * 0.008;
      z += cheek * (1 - side * 0.35) * 0.007;
    }

    // Crisp angular lower jaw tapering gently to a mature sculpted chin
    if (y < -0.02) {
      const t = Math.min(1, (-y - 0.02) / 0.11);
      if (z > -0.02) {
        const taperX = 1 - t * 0.42;
        x *= taperX;
        z += Math.sin(t * Math.PI * 0.85) * 0.016;
      } else {
        x *= 1 - t * 0.28;
      }
      // Slight jaw hollow beneath cheekbones
      if (Math.abs(x) > 0.032 && z > 0.01 && y < -0.025 && y > -0.075) {
        x *= 0.94;
      }
    }

    // Subtle brow ridge & eye socket recess for natural deep shadows
    if (z > 0.045 && y > 0.004 && y < 0.048) {
      const eyeMask = Math.exp(-Math.pow((Math.abs(x) - 0.034) / 0.02, 2));
      const sockY = Math.exp(-Math.pow((y - 0.018) / 0.015, 2));
      z -= eyeMask * sockY * 0.0085;
      const browY = Math.exp(-Math.pow((y - 0.04) / 0.012, 2));
      z += browY * 0.0065;
    }

    pos.setXYZ(i, x, y, z);
  }
  g.computeVertexNormals();
  return g;
}

function applyEuler(obj: THREE.Object3D, e: { x: number; y: number; z: number }): void {
  obj.rotation.set(e.x, e.y, e.z);
}

/**
 * Builds VAELIS, The Arcane Mage — slim, noble, mysterious arcane controller.
 * Coordinate convention: faces +Z, +Y up,
 * -X is anatomical RIGHT (holds Arcane Staff),
 * +X is anatomical LEFT (casting gesture hand & floating Spellbook side).
 * Character Preview rig only (separate geometry, rig, textures, materials & animations).
 */
export function buildVaelis(_sharedTex?: ProceduralTextureSet): VaelisRig {
  const root = new THREE.Group();
  root.name = 'vaelis_root';
  const bodyPivot = new THREE.Group();
  bodyPivot.name = 'vaelis_body_pivot';
  root.add(bodyPivot);

  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];
  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geos.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    mats.push(m);
    return m;
  };
  const addMesh = (
    parent: THREE.Object3D,
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    pos?: [number, number, number],
    rot?: [number, number, number],
    scale?: [number, number, number],
    castShadow = true
  ): THREE.Mesh => {
    const m = new THREE.Mesh(geo, mat);
    if (pos) m.position.set(pos[0], pos[1], pos[2]);
    if (rot) m.rotation.set(rot[0], rot[1], rot[2]);
    if (scale) m.scale.set(scale[0], scale[1], scale[2]);
    m.castShadow = castShadow;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  };

  const vt = createVaelisTextures();

  // Materials — refined matte fabrics, cool brushed silver, dark ironwood, restrained crystal glow
  const coatMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: vt.coatAlbedo,
      bumpMap: vt.coatBump,
      bumpScale: 0.015,
      emissive: 0xffffff,
      emissiveMap: vt.coatEmissive,
      emissiveIntensity: 0.55,
      roughness: 0.78,
      metalness: 0.08,
      side: THREE.DoubleSide,
    })
  );
  const navySolidMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x161f33,
      bumpMap: vt.coatBump,
      bumpScale: 0.012,
      roughness: 0.76,
      metalness: 0.1,
    })
  );
  const charcoalMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x20242f,
      bumpMap: vt.coatBump,
      bumpScale: 0.014,
      roughness: 0.82,
      metalness: 0.08,
    })
  );
  const darkLeatherMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x171a22,
      roughness: 0.58,
      metalness: 0.18,
    })
  );
  const gloveLeatherMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x1a1e29,
      roughness: 0.52,
      metalness: 0.22,
    })
  );
  const silverMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xc2cee0,
      roughness: 0.26,
      metalness: 0.88,
    })
  );
  const darkSilverMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x5c687e,
      roughness: 0.34,
      metalness: 0.78,
    })
  );
  const woodMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x22202b,
      roughness: 0.52,
      metalness: 0.28,
    })
  );
  const skinMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: vt.skinAlbedo,
      roughness: 0.58,
      metalness: 0.02,
    })
  );
  const hairMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x151926,
      roughness: 0.44,
      metalness: 0.18,
    })
  );
  const browMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x1a1e2c,
      roughness: 0.56,
      metalness: 0.08,
    })
  );
  const lashMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x11141c,
      roughness: 0.52,
      metalness: 0.06,
    })
  );
  const lipMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xa47c70,
      roughness: 0.62,
      metalness: 0.02,
    })
  );
  const scleraMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xe6eaf0,
      roughness: 0.22,
      metalness: 0.02,
    })
  );
  const irisMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x597ec9,
      emissive: 0x243b82,
      emissiveIntensity: 0.42,
      roughness: 0.16,
      metalness: 0.14,
    })
  );
  const pupilMat = trackMat(
    new THREE.MeshBasicMaterial({ color: 0x0c1020 })
  );
  const catchlightMat = trackMat(
    new THREE.MeshBasicMaterial({ color: 0xf4f8ff })
  );
  const crystalMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xaec8ff,
      emissive: 0x627dff,
      emissiveIntensity: 0.92,
      roughness: 0.14,
      metalness: 0.32,
      transparent: true,
      opacity: 0.92,
    })
  );
  const bookCoverMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: vt.bookCover,
      roughness: 0.54,
      metalness: 0.26,
    })
  );
  const bookPageMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: vt.bookPage,
      emissive: 0xffffff,
      emissiveMap: vt.bookPageEmissive,
      emissiveIntensity: 0.55,
      roughness: 0.72,
      metalness: 0.04,
      side: THREE.DoubleSide,
    })
  );
  const pageBlockMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xd6cebe,
      roughness: 0.85,
      metalness: 0.02,
    })
  );

  // Subtle magic VFX materials (deep blue, violet, silver — restrained!)
  const vfxDialMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: vt.arcaneDial,
      color: 0xb6ccff,
      transparent: true,
      opacity: 0.76,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );
  const vfxVioletRingMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0x8e6bff,
      transparent: true,
      opacity: 0.65,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );
  const vfxBlueMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0x5c94ff,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  const vfxSilverMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xd8e6ff,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );
  const vfxRiftMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: vt.riftTex,
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );
  const shardMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x262c3d,
      roughness: 0.68,
      metalness: 0.35,
    })
  );

  // Skeleton joint hierarchy (slim agile ~1.86m build, feet grounded at y = 0)
  const hips = new THREE.Group();
  hips.name = 'hips';
  hips.position.set(0, 0.96, 0);
  bodyPivot.add(hips);

  const spine = new THREE.Group();
  spine.name = 'spine';
  spine.position.set(0, 0.08, 0);
  hips.add(spine);

  const chest = new THREE.Group();
  chest.name = 'chest';
  chest.position.set(0, 0.17, 0);
  spine.add(chest);

  const neck = new THREE.Group();
  neck.name = 'neck';
  neck.position.set(0, 0.25, 0.005);
  chest.add(neck);

  const head = new THREE.Group();
  head.name = 'head';
  head.position.set(0, 0.115, 0.008);
  neck.add(head);

  const leftClavicle = new THREE.Group();
  leftClavicle.name = 'left_clavicle';
  leftClavicle.position.set(0.068, 0.205, 0);
  chest.add(leftClavicle);
  const leftShoulder = new THREE.Group();
  leftShoulder.name = 'left_shoulder';
  leftShoulder.position.set(0.118, -0.015, 0);
  leftClavicle.add(leftShoulder);
  const leftElbow = new THREE.Group();
  leftElbow.name = 'left_elbow';
  leftElbow.position.set(0.015, -0.265, 0);
  leftShoulder.add(leftElbow);
  const leftWrist = new THREE.Group();
  leftWrist.name = 'left_wrist';
  leftWrist.position.set(0.0, -0.245, 0.005);
  leftElbow.add(leftWrist);

  const rightClavicle = new THREE.Group();
  rightClavicle.name = 'right_clavicle';
  rightClavicle.position.set(-0.068, 0.205, 0);
  chest.add(rightClavicle);
  const rightShoulder = new THREE.Group();
  rightShoulder.name = 'right_shoulder';
  rightShoulder.position.set(-0.118, -0.015, 0);
  rightClavicle.add(rightShoulder);
  const rightElbow = new THREE.Group();
  rightElbow.name = 'right_elbow';
  rightElbow.position.set(-0.015, -0.265, 0);
  rightShoulder.add(rightElbow);
  const rightWrist = new THREE.Group();
  rightWrist.name = 'right_wrist';
  rightWrist.position.set(0.0, -0.245, 0.005);
  rightElbow.add(rightWrist);

  const leftHip = new THREE.Group();
  leftHip.name = 'left_hip';
  leftHip.position.set(0.09, -0.035, 0);
  hips.add(leftHip);
  const leftKnee = new THREE.Group();
  leftKnee.name = 'left_knee';
  leftKnee.position.set(0, -0.425, 0);
  leftHip.add(leftKnee);
  const leftAnkle = new THREE.Group();
  leftAnkle.name = 'left_ankle';
  leftAnkle.position.set(0, -0.415, 0);
  leftKnee.add(leftAnkle);

  const rightHip = new THREE.Group();
  rightHip.name = 'right_hip';
  rightHip.position.set(-0.09, -0.035, 0);
  hips.add(rightHip);
  const rightKnee = new THREE.Group();
  rightKnee.name = 'right_knee';
  rightKnee.position.set(0, -0.425, 0);
  rightHip.add(rightKnee);
  const rightAnkle = new THREE.Group();
  rightAnkle.name = 'right_ankle';
  rightAnkle.position.set(0, -0.415, 0);
  rightKnee.add(rightAnkle);

  // ---------------- PELVIS, BELT & TAILORED SPLIT COAT-TAILS ----------------
  addMesh(hips, trackGeo(new THREE.CylinderGeometry(0.118, 0.132, 0.15, 16)), charcoalMat, [0, 0.01, 0], undefined, [1.0, 1, 0.72]);
  // Layered dark leather arcane waist belt + silver filigree buckle
  addMesh(hips, trackGeo(new THREE.CylinderGeometry(0.126, 0.129, 0.056, 18)), darkLeatherMat, [0, 0.045, 0], undefined, [1.02, 1, 0.76]);
  addMesh(hips, trackGeo(new THREE.TorusGeometry(0.126, 0.008, 6, 24)), silverMat, [0, 0.068, 0], [Math.PI / 2, 0, 0], [1.02, 0.76, 1]);
  // Sculpted astrolabe diamond buckle
  addMesh(hips, trackGeo(new THREE.OctahedronGeometry(0.025, 0)), silverMat, [0, 0.045, 0.102], [0, 0, 0], [0.95, 1.25, 0.42]);
  addMesh(hips, trackGeo(new THREE.OctahedronGeometry(0.012, 0)), crystalMat, [0, 0.045, 0.11], undefined, [1, 1.2, 0.5], false);
  // Subtle left-hip silver tether pouch / astrolabe charm
  addMesh(hips, trackGeo(new THREE.CylinderGeometry(0.028, 0.024, 0.055, 8)), darkLeatherMat, [0.132, -0.025, 0.02], [0, 0, -0.2], [0.7, 1, 1]);
  addMesh(hips, trackGeo(new THREE.TorusGeometry(0.02, 0.004, 6, 14)), silverMat, [-0.128, -0.015, 0.045], [0, Math.PI / 2, 0]);

  // Split coat-tails (flowing asymmetric layered navy outer coat)
  const coatBackLeft = new THREE.Group();
  coatBackLeft.name = 'coat_back_left';
  coatBackLeft.position.set(0.055, 0.02, -0.088);
  hips.add(coatBackLeft);
  addMesh(coatBackLeft, trackGeo(createCoatPanelGeo(0.24, 0.34, 0.84, -0.075, 0.036, 0.05)), coatMat, [0, 0, 0]);

  const coatBackRight = new THREE.Group();
  coatBackRight.name = 'coat_back_right';
  coatBackRight.position.set(-0.055, 0.02, -0.088);
  hips.add(coatBackRight);
  addMesh(coatBackRight, trackGeo(createCoatPanelGeo(0.24, 0.34, 0.84, -0.075, 0.036, -0.05)), coatMat, [0, 0, 0]);

  const coatFrontLeft = new THREE.Group();
  coatFrontLeft.name = 'coat_front_left';
  coatFrontLeft.position.set(0.095, 0.02, 0.055);
  hips.add(coatFrontLeft);
  addMesh(coatFrontLeft, trackGeo(createCoatPanelGeo(0.145, 0.22, 0.68, 0.03, -0.025, 0.04)), coatMat, [0, 0, 0], [0, 0.72, 0]);

  const coatFrontRight = new THREE.Group();
  coatFrontRight.name = 'coat_front_right';
  coatFrontRight.position.set(-0.095, 0.02, 0.055);
  hips.add(coatFrontRight);
  addMesh(coatFrontRight, trackGeo(createCoatPanelGeo(0.145, 0.22, 0.68, 0.03, -0.025, -0.04)), coatMat, [0, 0, 0], [0, -0.72, 0]);

  // ---------------- SLIM AGILE TORSO, VEST & CHEST HARNESS ----------------
  addMesh(spine, trackGeo(new THREE.CylinderGeometry(0.12, 0.118, 0.2, 16)), charcoalMat, [0, 0.075, 0], undefined, [1.0, 1, 0.72]);
  // Inner structured dark navy double-breasted coat torso
  addMesh(chest, trackGeo(new THREE.CylinderGeometry(0.144, 0.12, 0.26, 18)), navySolidMat, [0, 0.1, 0], undefined, [1.04, 1, 0.74]);
  // Sculpted lightweight dark-silver front placket trim (sleek, seated flush against navy coat)
  addMesh(chest, trackGeo(new THREE.CylinderGeometry(0.138, 0.114, 0.16, 12, 1, false, -0.58, 1.16)), darkSilverMat, [0, 0.125, 0.008], undefined, [1.0, 1, 0.74]);
  // Crisp silver lapel chevrons hugging torso contour
  for (const side of [-1, 1]) {
    addMesh(chest, trackGeo(new THREE.BoxGeometry(0.011, 0.22, 0.01)), silverMat, [side * 0.036, 0.112, 0.091], [0.09, 0, side * 0.13]);
  }
  // Curved diagonal chest harness strap hugging torso seamlessly
  const strapCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.118, 0.215, 0.015),
    new THREE.Vector3(-0.068, 0.172, 0.098),
    new THREE.Vector3(0.022, 0.078, 0.096),
    new THREE.Vector3(0.108, 0.015, 0.02),
  ]);
  addMesh(chest, trackGeo(new THREE.TubeGeometry(strapCurve, 18, 0.01, 6, false)), darkLeatherMat);
  // Subtle silver chest astrolabe medallion seated firmly on strap
  addMesh(chest, trackGeo(new THREE.TorusGeometry(0.019, 0.004, 6, 16)), silverMat, [-0.024, 0.132, 0.104]);
  addMesh(chest, trackGeo(new THREE.OctahedronGeometry(0.01, 0)), crystalMat, [-0.024, 0.132, 0.107], undefined, [1, 1, 0.5], false);

  // Seamless solid-navy tailored back yoke (no duplicate hem stripe across mid-back!)
  addMesh(chest, trackGeo(createCoatPanelGeo(0.28, 0.34, 0.36, -0.028, 0.036)), navySolidMat, [0, 0.228, -0.08]);
  // Sleek fitted shoulder mantle hugging torso closely (not a wide flat shelf)
  addMesh(chest, trackGeo(new THREE.SphereGeometry(0.175, 22, 12, 0, Math.PI * 2, 0, Math.PI * 0.34)), navySolidMat, [0, 0.165, -0.006], undefined, [1.05, 0.52, 0.74]);
  addMesh(chest, trackGeo(new THREE.TorusGeometry(0.158, 0.0055, 6, 26)), silverMat, [0, 0.205, -0.006], [Math.PI / 2, 0, 0], [1.04, 0.74, 1]);
  // Low silver-trimmed mandarin collar leaving full jawline and neck clearly visible
  addMesh(chest, trackGeo(new THREE.CylinderGeometry(0.068, 0.086, 0.052, 16, 1, true)), navySolidMat, [0, 0.256, -0.002], undefined, [1, 1, 0.96]);
  addMesh(chest, trackGeo(new THREE.TorusGeometry(0.069, 0.0048, 6, 20)), silverMat, [0, 0.28, -0.002], [Math.PI / 2, 0, 0], [1, 0.96, 1]);

  // Smooth rounded neck
  addMesh(neck, trackGeo(new THREE.CylinderGeometry(0.048, 0.055, 0.14, 14)), skinMat, [0, 0.045, 0]);

  // ---------------- SCULPTED HEAD, FACE & MEDIUM-LENGTH DARK HAIR ----------------
  addMesh(head, trackGeo(createSculptedHeadGeo()), skinMat, [0, 0.015, 0]);
  // Subtle sculpted ears
  for (const side of [-1, 1]) {
    addMesh(head, trackGeo(new THREE.SphereGeometry(0.022, 10, 8)), skinMat, [side * 0.093, 0.008, -0.006], [0, side * -0.18, side * 0.08], [0.42, 1.08, 0.74]);
  }
  // Smooth tapered noble nose bridge + tip + delicate alar wings (seated clearly ahead of face mesh!)
  addMesh(head, trackGeo(new THREE.CylinderGeometry(0.0085, 0.0138, 0.048, 10)), skinMat, [0, 0.012, 0.115], [0.24, 0, 0], [0.76, 1, 0.92]);
  addMesh(head, trackGeo(new THREE.SphereGeometry(0.0112, 10, 8)), skinMat, [0, -0.009, 0.125], undefined, [0.95, 0.78, 0.92]);
  for (const side of [-1, 1]) {
    addMesh(head, trackGeo(new THREE.SphereGeometry(0.0072, 8, 6)), skinMat, [side * 0.0115, -0.012, 0.116], undefined, [0.85, 0.65, 0.85]);
  }

  // Expressive eyes, curved eyelids, arched tapered brows & refined lips (positioned clear of skull front!)
  const eyeLeftGroup = new THREE.Group();
  eyeLeftGroup.position.set(0.032, 0.028, 0.104);
  head.add(eyeLeftGroup);
  const eyeRightGroup = new THREE.Group();
  eyeRightGroup.position.set(-0.032, 0.028, 0.104);
  head.add(eyeRightGroup);

  const upperLids: THREE.Mesh[] = [];
  const lowerLids: THREE.Mesh[] = [];
  const irises: THREE.Mesh[] = [];
  [eyeLeftGroup, eyeRightGroup].forEach((eg, idx) => {
    const sign = idx === 0 ? 1 : -1;
    addMesh(eg, trackGeo(new THREE.SphereGeometry(0.0145, 14, 12)), scleraMat, [0, 0, 0], undefined, [1.08, 0.82, 0.72], false);
    const iris = addMesh(eg, trackGeo(new THREE.SphereGeometry(0.0078, 12, 10)), irisMat, [0, 0, 0.0098], undefined, [1, 1, 0.45], false);
    irises.push(iris);
    addMesh(eg, trackGeo(new THREE.SphereGeometry(0.004, 8, 8)), pupilMat, [0, 0, 0.0126], undefined, [1, 1, 0.35], false);
    addMesh(eg, trackGeo(new THREE.SphereGeometry(0.0021, 6, 6)), catchlightMat, [-0.0024, 0.0028, 0.0138], undefined, undefined, false);

    // Curved TubeGeometry upper eyelid / lash line (zero rectangular boxes!)
    const ulCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-sign * 0.016, -0.0005, 0.006),
      new THREE.Vector3(-sign * 0.004, 0.0085, 0.0138),
      new THREE.Vector3(sign * 0.014, 0.0044, 0.0108),
      new THREE.Vector3(sign * 0.019, -0.001, 0.003),
    ]);
    const uLid = addMesh(eg, trackGeo(new THREE.TubeGeometry(ulCurve, 12, 0.0028, 6, false)), lashMat, [0, 0.0012, 0], undefined, undefined, false);
    upperLids.push(uLid);

    // Subtle soft lower lid contour
    const llCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-sign * 0.012, -0.0032, 0.008),
      new THREE.Vector3(0, -0.0076, 0.012),
      new THREE.Vector3(sign * 0.014, -0.0038, 0.0075),
    ]);
    const lLid = addMesh(eg, trackGeo(new THREE.TubeGeometry(llCurve, 10, 0.0017, 6, false)), skinMat, [0, 0, 0], undefined, undefined, false);
    lowerLids.push(lLid);
  });

  // Tapered natural arched eyebrows (left = +X, right = -X)
  const leftBrowPivot = new THREE.Group();
  leftBrowPivot.position.set(0.032, 0.054, 0.111);
  head.add(leftBrowPivot);
  addMesh(
    leftBrowPivot,
    trackGeo(
      createHairLockGeo(
        [
          [-0.02, -0.0015, 0.004],
          [-0.002, 0.0048, 0.007],
          [0.016, 0.0028, 0.002],
          [0.025, -0.0025, -0.007],
        ],
        0.0056,
        0.58
      )
    ),
    browMat,
    undefined,
    undefined,
    undefined,
    false
  );

  const rightBrowPivot = new THREE.Group();
  rightBrowPivot.position.set(-0.032, 0.054, 0.111);
  head.add(rightBrowPivot);
  addMesh(
    rightBrowPivot,
    trackGeo(
      createHairLockGeo(
        [
          [0.02, -0.0015, 0.004],
          [0.002, 0.0048, 0.007],
          [-0.016, 0.0028, 0.002],
          [-0.025, -0.0025, -0.007],
        ],
        0.0056,
        0.58
      )
    ),
    browMat,
    undefined,
    undefined,
    undefined,
    false
  );

  // Refined subtle lips with calm smirk control
  const mouthPivot = new THREE.Group();
  mouthPivot.position.set(0, -0.044, 0.109);
  head.add(mouthPivot);
  const lipCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.022, 0.0005, -0.005),
    new THREE.Vector3(-0.009, 0.002, 0.003),
    new THREE.Vector3(0.0, 0.001, 0.004),
    new THREE.Vector3(0.009, 0.0024, 0.003),
    new THREE.Vector3(0.022, 0.0015, -0.004),
  ]);
  const upperLip = addMesh(mouthPivot, trackGeo(new THREE.TubeGeometry(lipCurve, 12, 0.0034, 6, false)), lipMat, [0, 0.0012, 0], undefined, undefined, false);
  const mouthLine = addMesh(mouthPivot, trackGeo(new THREE.TubeGeometry(lipCurve, 12, 0.0016, 5, false)), lashMat, [0, -0.0012, 0.0015], undefined, undefined, false);
  const lowerLipCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.015, -0.0035, -0.002),
    new THREE.Vector3(0.0, -0.0048, 0.004),
    new THREE.Vector3(0.015, -0.0035, -0.002),
  ]);
  const lowerLip = addMesh(mouthPivot, trackGeo(new THREE.TubeGeometry(lowerLipCurve, 10, 0.0034, 6, false)), lipMat, [0, -0.0012, 0], undefined, undefined, false);

  // Medium-length sleek ink-navy-dark hair with parted bangs hugging skull tightly (zero knobs or brow overhang!)
  addMesh(head, trackGeo(new THREE.SphereGeometry(0.112, 22, 18)), hairMat, [0, 0.068, -0.026], undefined, [0.92, 1.0, 1.02]);

  const hairStrands: Array<{ pts: [number, number, number][]; r: number; flat?: number }> = [
    // Asymmetric parted sweeping front bangs framing sharp forehead & cheekbone
    { pts: [[-0.018, 0.132, 0.056], [-0.056, 0.098, 0.1], [-0.084, 0.042, 0.098], [-0.094, -0.025, 0.072]], r: 0.028, flat: 0.36 },
    { pts: [[-0.01, 0.138, 0.052], [0.026, 0.112, 0.098], [0.068, 0.068, 0.1], [0.086, 0.008, 0.078]], r: 0.027, flat: 0.36 },
    { pts: [[0.004, 0.142, 0.038], [0.052, 0.108, 0.086], [0.094, 0.054, 0.068], [0.102, -0.028, 0.036]], r: 0.026, flat: 0.4 },
    { pts: [[-0.03, 0.132, 0.042], [-0.08, 0.094, 0.072], [-0.102, 0.028, 0.05], [-0.104, -0.056, 0.016]], r: 0.026, flat: 0.4 },
    // Soft wispy inner forehead locks softening parting line naturally
    { pts: [[-0.015, 0.125, 0.078], [-0.032, 0.095, 0.106], [-0.046, 0.062, 0.108]], r: 0.016, flat: 0.32 },
    { pts: [[0.005, 0.126, 0.078], [0.026, 0.096, 0.106], [0.042, 0.065, 0.108]], r: 0.015, flat: 0.32 },
    // Sleek fine temple tendrils
    { pts: [[0.078, 0.065, 0.068], [0.092, 0.01, 0.065], [0.088, -0.06, 0.048]], r: 0.015, flat: 0.34 },
    { pts: [[-0.078, 0.065, 0.068], [-0.092, 0.01, 0.062], [-0.088, -0.055, 0.044]], r: 0.015, flat: 0.34 },
    // Crown & swept-back layers falling softly toward collar
    { pts: [[0.0, 0.146, 0.0], [0.0, 0.115, -0.086], [0.0, 0.035, -0.118], [0.0, -0.085, -0.11]], r: 0.034, flat: 0.42 },
    { pts: [[0.036, 0.142, -0.005], [0.062, 0.1, -0.082], [0.076, 0.018, -0.108], [0.082, -0.092, -0.096]], r: 0.03, flat: 0.42 },
    { pts: [[-0.036, 0.142, -0.005], [-0.062, 0.1, -0.082], [-0.076, 0.018, -0.108], [-0.082, -0.092, -0.096]], r: 0.03, flat: 0.42 },
    { pts: [[0.062, 0.124, -0.015], [0.094, 0.072, -0.06], [0.104, -0.018, -0.074], [0.096, -0.105, -0.062]], r: 0.025, flat: 0.4 },
    { pts: [[-0.062, 0.124, -0.015], [-0.094, 0.072, -0.06], [-0.104, -0.018, -0.074], [-0.096, -0.105, -0.062]], r: 0.025, flat: 0.4 },
    // Lower nape swept ends curving softly around collar
    { pts: [[0.022, 0.02, -0.115], [0.028, -0.07, -0.112], [0.044, -0.145, -0.09]], r: 0.024, flat: 0.36 },
    { pts: [[-0.022, 0.02, -0.115], [-0.028, -0.07, -0.112], [-0.044, -0.145, -0.09]], r: 0.024, flat: 0.36 },
    { pts: [[0.058, 0.01, -0.096], [0.068, -0.078, -0.09], [0.078, -0.142, -0.064]], r: 0.02, flat: 0.36 },
    { pts: [[-0.058, 0.01, -0.096], [-0.068, -0.078, -0.09], [-0.078, -0.142, -0.064]], r: 0.02, flat: 0.36 },
  ];
  for (const s of hairStrands) {
    addMesh(head, trackGeo(createHairLockGeo(s.pts, s.r, s.flat ?? 0.4)), hairMat);
  }

  // ---------------- ARMS, SLIM PAULDRONS & SCULPTED GLOVED HANDS ----------------
  const buildArm = (
    shoulder: THREE.Group,
    elbow: THREE.Group,
    wrist: THREE.Group,
    side: 1 | -1
  ) => {
    // Low-profile lightweight arcane shoulder pauldron (sleek layered silver over navy)
    addMesh(shoulder, trackGeo(new THREE.SphereGeometry(0.066, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.56)), darkSilverMat, [side * 0.02, 0.018, 0], [0, 0, side * -0.45], [1.05, 0.85, 1.15]);
    addMesh(shoulder, trackGeo(new THREE.TorusGeometry(0.064, 0.0055, 6, 18, Math.PI * 1.15)), silverMat, [side * 0.022, 0.012, 0], [Math.PI / 2, side * 0.45, -Math.PI / 2]);

    // Smooth shoulder socket + slim fitted sleeve
    addMesh(shoulder, trackGeo(new THREE.SphereGeometry(0.048, 12, 10)), navySolidMat, [0, 0, 0]);
    addMesh(shoulder, trackGeo(new THREE.CylinderGeometry(0.045, 0.039, 0.255, 14)), navySolidMat, [side * 0.008, -0.128, 0], [0, 0, side * 0.045]);
    // Smooth elbow joint sphere
    addMesh(elbow, trackGeo(new THREE.SphereGeometry(0.04, 12, 10)), charcoalMat, [0, 0, 0]);
    // Fitted forearm sleeve + slender silver-trimmed leather vambrace
    addMesh(elbow, trackGeo(new THREE.CylinderGeometry(0.038, 0.031, 0.23, 14)), charcoalMat, [0, -0.115, 0]);
    addMesh(elbow, trackGeo(new THREE.CylinderGeometry(0.039, 0.033, 0.145, 12)), darkLeatherMat, [0, -0.145, 0.002]);
    addMesh(elbow, trackGeo(new THREE.TorusGeometry(0.037, 0.0045, 6, 18)), silverMat, [0, -0.075, 0.002], [Math.PI / 2, 0, 0]);
    addMesh(elbow, trackGeo(new THREE.TorusGeometry(0.032, 0.0045, 6, 18)), silverMat, [0, -0.215, 0.002], [Math.PI / 2, 0, 0]);

    // Sculpted dark gloved hand: rounded palm + silver knuckle bar + thumb + 4 curled fingers
    const hand = new THREE.Group();
    hand.position.set(0, -0.015, 0.004);
    wrist.add(hand);
    addMesh(hand, trackGeo(new THREE.SphereGeometry(0.029, 12, 10)), gloveLeatherMat, [0, -0.028, 0], undefined, [0.82, 1.12, 0.56]);
    addMesh(hand, trackGeo(new THREE.BoxGeometry(0.042, 0.006, 0.008)), silverMat, [0, -0.042, 0.014]);
    // Opposable thumb
    addMesh(hand, trackGeo(new THREE.CapsuleGeometry(0.0072, 0.028, 4, 8)), gloveLeatherMat, [-side * 0.022, -0.03, 0.016], [0.55, 0, -side * 0.42]);
    // Four articulated-looking curled fingers
    const fXs = [-0.018, -0.006, 0.006, 0.017];
    const fLens = [0.03, 0.036, 0.034, 0.025];
    const curl = side === -1 ? 0.85 : 0.38; // Right hand grips staff tighter; left casts gracefully
    for (let i = 0; i < 4; i++) {
      addMesh(
        hand,
        trackGeo(new THREE.CapsuleGeometry(0.0062, fLens[i], 4, 8)),
        gloveLeatherMat,
        [fXs[i], -0.068 + (i === 3 ? 0.005 : 0), 0.008 + curl * 0.012],
        [curl, 0, 0]
      );
    }
  };
  buildArm(leftShoulder, leftElbow, leftWrist, 1);
  buildArm(rightShoulder, rightElbow, rightWrist, -1);

  // ---------------- LEGS & SCULPTED MAGE-WALKER BOOTS ----------------
  const buildLeg = (hip: THREE.Group, knee: THREE.Group, ankle: THREE.Group, side: 1 | -1) => {
    addMesh(hip, trackGeo(new THREE.CylinderGeometry(0.068, 0.056, 0.42, 14)), charcoalMat, [0, -0.21, 0], undefined, [1, 1, 0.96]);
    addMesh(knee, trackGeo(new THREE.SphereGeometry(0.055, 12, 10)), charcoalMat, [0, 0, 0]);
    // Tall slim dark leather boot rising cleanly over knee cuff
    addMesh(knee, trackGeo(new THREE.CylinderGeometry(0.054, 0.044, 0.4, 14)), darkLeatherMat, [0, -0.2, 0]);
    // Silver knee guard diamond & shin spine trim
    addMesh(knee, trackGeo(new THREE.OctahedronGeometry(0.022, 0)), silverMat, [0, -0.015, 0.048], [0, 0, 0], [0.85, 1.3, 0.32]);
    addMesh(knee, trackGeo(new THREE.TorusGeometry(0.052, 0.005, 6, 18)), silverMat, [0, -0.048, 0], [Math.PI / 2, 0, 0]);
    addMesh(knee, trackGeo(new THREE.BoxGeometry(0.01, 0.24, 0.008)), darkSilverMat, [0, -0.2, 0.046]);

    // Sculpted arched boot vamp + flat grounded sole + heel + silver toe cap (y=0 bottom!)
    addMesh(ankle, trackGeo(new THREE.CapsuleGeometry(0.036, 0.132, 6, 10)), darkLeatherMat, [0, -0.048, 0.058], [Math.PI / 2, 0, 0], [0.98, 1, 0.72]);
    addMesh(ankle, trackGeo(new THREE.CylinderGeometry(0.042, 0.045, 0.022, 12)), charcoalMat, [0, -0.072, -0.006], undefined, [0.92, 1, 1.15]);
    addMesh(ankle, trackGeo(new THREE.CapsuleGeometry(0.038, 0.145, 4, 8)), charcoalMat, [0, -0.072, 0.062], [Math.PI / 2, 0, 0], [1.0, 1, 0.3]);
    addMesh(ankle, trackGeo(new THREE.SphereGeometry(0.034, 10, 8)), silverMat, [0, -0.05, 0.125], undefined, [0.92, 0.56, 0.85]);
    // Subtle ankle strap
    addMesh(ankle, trackGeo(new THREE.TorusGeometry(0.044, 0.005, 6, 16)), silverMat, [0, 0.006, 0.002], [Math.PI / 2, 0, side * 0.05]);
  };
  buildLeg(leftHip, leftKnee, leftAnkle, 1);
  buildLeg(rightHip, rightKnee, rightAnkle, -1);

  // ---------------- SIGNATURE OBJECT 1: ARCANE STAFF (RIGHT HAND, -X) ----------------
  const staffGroup = new THREE.Group();
  staffGroup.name = 'vaelis_arcane_staff';
  // Gripped cleanly through palm with crescent crystal focus towering UP & forward!
  staffGroup.position.set(0.002, -0.052, 0.032);
  staffGroup.rotation.set(Math.PI / 2 - 0.26, 0, 0);
  rightWrist.add(staffGroup);

  // Long dark ironwood shaft
  addMesh(staffGroup, trackGeo(new THREE.CylinderGeometry(0.0155, 0.0125, 1.88, 12)), woodMat, [0, 0.18, 0]);
  // Stepped silver base ferrule
  addMesh(staffGroup, trackGeo(new THREE.ConeGeometry(0.018, 0.11, 10)), darkSilverMat, [0, -0.79, 0], [Math.PI, 0, 0]);
  addMesh(staffGroup, trackGeo(new THREE.TorusGeometry(0.016, 0.004, 6, 14)), silverMat, [0, -0.72, 0], [Math.PI / 2, 0, 0]);
  // Spiral silver grip collars around hand zone
  for (const gy of [-0.14, 0.0, 0.14, 0.62, 0.92]) {
    addMesh(staffGroup, trackGeo(new THREE.TorusGeometry(0.0185, 0.0045, 6, 14)), silverMat, [0, gy, 0], [Math.PI / 2, 0, 0]);
  }
  // Ornate twin curved silver crescent head cradling the focus crystal
  const staffTip = new THREE.Group();
  staffTip.name = 'staff_tip';
  staffTip.position.set(0, 1.18, 0);
  staffGroup.add(staffTip);

  for (const side of [-1, 1]) {
    const prongCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, -0.14, 0),
      new THREE.Vector3(side * 0.052, -0.09, 0),
      new THREE.Vector3(side * 0.095, -0.01, 0),
      new THREE.Vector3(side * 0.078, 0.095, 0),
      new THREE.Vector3(side * 0.025, 0.155, 0),
    ]);
    addMesh(staffTip, trackGeo(new THREE.TubeGeometry(prongCurve, 16, 0.0105, 8, false)), silverMat);
  }
  // Back vertical spine crest accent
  const spineCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, -0.14, 0),
    new THREE.Vector3(0, -0.06, -0.045),
    new THREE.Vector3(0, 0.04, -0.052),
    new THREE.Vector3(0, 0.135, -0.025),
  ]);
  addMesh(staffTip, trackGeo(new THREE.TubeGeometry(spineCurve, 12, 0.007, 6, false)), darkSilverMat);

  // Inner counter-rotating astrolabe ring & focus crystal
  const staffOrbitRing = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.112, 0.0045, 6, 28)), silverMat);
  staffOrbitRing.rotation.set(0.45, 0.25, 0);
  staffTip.add(staffOrbitRing);
  const staffCrystal = addMesh(
    staffTip,
    trackGeo(new THREE.OctahedronGeometry(0.058, 0)),
    crystalMat,
    [0, 0.018, 0],
    undefined,
    [0.72, 1.48, 0.72],
    false
  );
  const staffLight = new THREE.PointLight(0x7c98ff, 0.65, 2.4, 2);
  staffLight.position.set(0, 0.02, 0);
  staffTip.add(staffLight);

  // ---------------- SIGNATURE OBJECT 2: FLOATING SPELLBOOK (LEFT SIDE, +X) ----------------
  const spellbookRoot = new THREE.Group();
  spellbookRoot.name = 'vaelis_floating_spellbook';
  spellbookRoot.position.set(0.56, 1.48, -0.12);
  root.add(spellbookRoot);

  // Spine core
  addMesh(spellbookRoot, trackGeo(new THREE.BoxGeometry(0.036, 0.28, 0.028)), darkLeatherMat, [0, 0, 0]);
  addMesh(spellbookRoot, trackGeo(new THREE.BoxGeometry(0.042, 0.024, 0.032)), silverMat, [0, 0.1, 0]);
  addMesh(spellbookRoot, trackGeo(new THREE.BoxGeometry(0.042, 0.024, 0.032)), silverMat, [0, -0.1, 0]);

  const leftCoverPivot = new THREE.Group();
  leftCoverPivot.position.set(-0.018, 0, 0);
  spellbookRoot.add(leftCoverPivot);
  addMesh(leftCoverPivot, trackGeo(new THREE.BoxGeometry(0.195, 0.285, 0.014)), bookCoverMat, [-0.098, 0, -0.004]);
  // Corner silver bosses
  for (const cy of [-0.126, 0.126]) {
    addMesh(leftCoverPivot, trackGeo(new THREE.BoxGeometry(0.032, 0.032, 0.018)), silverMat, [-0.184, cy, -0.004]);
  }
  // Left parchment page stack + active face
  addMesh(leftCoverPivot, trackGeo(new THREE.BoxGeometry(0.182, 0.264, 0.018)), pageBlockMat, [-0.092, 0, 0.011]);
  addMesh(leftCoverPivot, trackGeo(new THREE.PlaneGeometry(0.178, 0.258)), bookPageMat, [-0.092, 0, 0.021], undefined, undefined, false);

  const rightCoverPivot = new THREE.Group();
  rightCoverPivot.position.set(0.018, 0, 0);
  spellbookRoot.add(rightCoverPivot);
  addMesh(rightCoverPivot, trackGeo(new THREE.BoxGeometry(0.195, 0.285, 0.014)), bookCoverMat, [0.098, 0, -0.004]);
  for (const cy of [-0.126, 0.126]) {
    addMesh(rightCoverPivot, trackGeo(new THREE.BoxGeometry(0.032, 0.032, 0.018)), silverMat, [0.184, cy, -0.004]);
  }
  addMesh(rightCoverPivot, trackGeo(new THREE.BoxGeometry(0.182, 0.264, 0.018)), pageBlockMat, [0.092, 0, 0.011]);
  addMesh(rightCoverPivot, trackGeo(new THREE.PlaneGeometry(0.178, 0.258)), bookPageMat, [0.092, 0, 0.021], undefined, undefined, false);

  // Subtle fluttering turned page leaf between halves
  const flutteringLeafPivot = new THREE.Group();
  flutteringLeafPivot.position.set(0, 0, 0.022);
  spellbookRoot.add(flutteringLeafPivot);
  addMesh(flutteringLeafPivot, trackGeo(new THREE.PlaneGeometry(0.172, 0.252)), bookPageMat, [0.086, 0, 0.001], undefined, undefined, false);

  // Delicate floating silver-blue rune halo beneath spellbook
  const bookHalo = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(0.46, 0.46)), vfxDialMat);
  bookHalo.rotation.x = -Math.PI / 2;
  bookHalo.position.set(0, -0.22, 0);
  spellbookRoot.add(bookHalo);

  // ---------------- 5 RESTRAINED ARCANE MAGIC VFX GROUPS ----------------
  const magicGroup = new THREE.Group();
  magicGroup.name = 'vaelis_magic_vfx';
  root.add(magicGroup);

  // 1. Arcane Bolt: forward-oriented crystal spear + slipstream rings
  const boltVfx = new THREE.Group();
  boltVfx.visible = false;
  magicGroup.add(boltVfx);
  addMesh(boltVfx, trackGeo(new THREE.OctahedronGeometry(0.068, 0)), crystalMat, [-0.28, 1.38, 0.96], [Math.PI / 2, 0, 0], [0.65, 2.8, 0.65], false);
  const boltRings: THREE.Mesh[] = [];
  for (let i = 0; i < 3; i++) {
    const rm = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.095 + i * 0.036, 0.006, 6, 24)), vfxBlueMat);
    rm.position.set(-0.28, 1.38, 0.78 - i * 0.14);
    boltVfx.add(rm);
    boltRings.push(rm);
  }
  const boltTrail = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(0.46, 0.46)), vfxDialMat);
  boltTrail.position.set(-0.28, 1.38, 0.65);
  boltVfx.add(boltTrail);

  // 2. Gravity Shift: orbiting levitating stone shards + upward distortion rings
  const gravityVfx = new THREE.Group();
  gravityVfx.visible = false;
  magicGroup.add(gravityVfx);
  const gravShards: Array<{ mesh: THREE.Mesh; angle: number; r: number; yBase: number; spd: number }> = [];
  const shardGeo = trackGeo(new THREE.DodecahedronGeometry(0.048, 0));
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const r = 0.76 + (i % 2) * 0.18;
    const sm = addMesh(gravityVfx, shardGeo, shardMat, [Math.cos(a) * r, 0.45 + (i % 3) * 0.34, Math.sin(a) * r], [i * 0.4, i * 0.7, 0], [1.1, 0.72, 1.25], false);
    gravShards.push({ mesh: sm, angle: a, r, yBase: 0.45 + (i % 3) * 0.34, spd: 0.8 + (i % 3) * 0.28 });
  }
  const gravRings: THREE.Mesh[] = [];
  for (let i = 0; i < 3; i++) {
    const gr = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.86 - i * 0.12, 0.008, 6, 40)), vfxVioletRingMat);
    gr.rotation.x = Math.PI / 2;
    gr.position.y = 0.25 + i * 0.55;
    gravityVfx.add(gr);
    gravRings.push(gr);
  }

  // 3. Rift Gate: vertical swirling midnight-indigo portal hovering cleanly beside casting hand
  const riftVfx = new THREE.Group();
  riftVfx.visible = false;
  riftVfx.position.set(0.88, 1.24, 0.56);
  riftVfx.rotation.y = -0.35;
  magicGroup.add(riftVfx);
  const riftPlane = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(0.58, 32)), vfxRiftMat);
  riftPlane.scale.set(0.76, 1.28, 1);
  riftVfx.add(riftPlane);
  const riftDial = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(1.3, 1.3)), vfxDialMat);
  riftDial.scale.set(0.8, 1.28, 1);
  riftDial.position.z = 0.015;
  riftVfx.add(riftDial);

  // 4. Time Lock: crisp floating clockwork astrolabe dial framing Vaelis heroically behind shoulders
  const timeVfx = new THREE.Group();
  timeVfx.visible = false;
  timeVfx.position.set(0, 1.38, -0.34);
  magicGroup.add(timeVfx);
  const timeDial = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(1.78, 1.78)), vfxDialMat);
  timeVfx.add(timeDial);
  const handHour = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(0.022, 0.44)), vfxSilverMat);
  handHour.position.set(0, 0.18, 0.01);
  const hourPivot = new THREE.Group();
  hourPivot.add(handHour);
  timeVfx.add(hourPivot);
  const handMin = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(0.014, 0.62)), vfxSilverMat);
  handMin.position.set(0, 0.28, 0.015);
  const minPivot = new THREE.Group();
  minPivot.add(handMin);
  timeVfx.add(minPivot);

  // 5. Astral Sight: sweeping silver-cyan geometric compass rings + trace diamonds
  const astralVfx = new THREE.Group();
  astralVfx.visible = false;
  magicGroup.add(astralVfx);
  const astralFloor = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(1.9, 1.9)), vfxDialMat);
  astralFloor.rotation.x = -Math.PI / 2;
  astralFloor.position.y = 0.028;
  astralVfx.add(astralFloor);
  const astralEyeRing = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.46, 0.006, 6, 36)), vfxSilverMat);
  astralEyeRing.position.set(0, 1.66, 0.18);
  astralEyeRing.rotation.x = Math.PI / 2;
  astralVfx.add(astralEyeRing);
  const astralDiamonds: THREE.Mesh[] = [];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const dm = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.032, 0)), vfxBlueMat);
    dm.position.set(Math.cos(a) * 0.72, 1.25 + (i % 2) * 0.42, Math.sin(a) * 0.72);
    astralVfx.add(dm);
    astralDiamonds.push(dm);
  }

  // ---------------- ANIMATION STATE & SMOOTH TRANSITIONS ----------------
  let currentPoseName: VaelisPose = 'idle';
  let currentExprName: VaelisExpression = 'composed';
  let currentMagic: VaelisMagic = 'none';
  let curPose: VaelisPoseSample = sampleVaelisPose('idle', 0);
  let curExpr: VaelisExpressionParams = sampleVaelisExpression('composed');
  // Smooth damped floating book state so it never jitters or snaps
  let bookPosX = curPose.bookX;
  let bookPosY = curPose.bookY;
  let bookPosZ = curPose.bookZ;
  let bookRotX = curPose.bookRotX;
  let bookRotY = curPose.bookRotY;
  let bookOpenAmt = curPose.bookOpen;

  const setMagic = (magic: VaelisMagic) => {
    currentMagic = magic;
    boltVfx.visible = magic === 'arcane_bolt';
    gravityVfx.visible = magic === 'gravity_shift';
    riftVfx.visible = magic === 'rift_gate';
    timeVfx.visible = magic === 'time_lock';
    astralVfx.visible = magic === 'astral_sight';
  };

  const applySample = (p: VaelisPoseSample, ex: VaelisExpressionParams, time: number, dt: number) => {
    hips.position.set(p.hipsPosX, p.hipsPosY, p.hipsPosZ);
    applyEuler(hips, p.hipsRot);
    applyEuler(spine, p.spineRot);
    applyEuler(chest, p.chestRot);
    applyEuler(neck, p.neckRot);
    head.rotation.set(p.headRot.x + ex.headBiasX, p.headRot.y, p.headRot.z + ex.headBiasZ);
    applyEuler(leftClavicle, p.leftClavicleRot);
    applyEuler(leftShoulder, p.leftShoulderRot);
    applyEuler(leftElbow, p.leftElbowRot);
    applyEuler(leftWrist, p.leftWristRot);
    applyEuler(rightClavicle, p.rightClavicleRot);
    applyEuler(rightShoulder, p.rightShoulderRot);
    applyEuler(rightElbow, p.rightElbowRot);
    applyEuler(rightWrist, p.rightWristRot);
    applyEuler(leftHip, p.leftHipRot);
    applyEuler(leftKnee, p.leftKneeRot);
    applyEuler(leftAnkle, p.leftAnkleRot);
    applyEuler(rightHip, p.rightHipRot);
    applyEuler(rightKnee, p.rightKneeRot);
    applyEuler(rightAnkle, p.rightAnkleRot);

    // Coat-tails breathe & billow cleanly without intersecting legs
    const sway = Math.sin(time * 1.9) * 0.032;
    coatBackLeft.rotation.set(-p.coatBillow * 0.36 + sway * 0.6, 0.08, p.coatSpread * 0.24);
    coatBackRight.rotation.set(-p.coatBillow * 0.36 - sway * 0.6, -0.08, -p.coatSpread * 0.24);
    coatFrontLeft.rotation.set(-0.08 - p.coatBillow * 0.14, 0.72, p.coatSpread * 0.42 + sway * 0.4);
    coatFrontRight.rotation.set(-0.08 - p.coatBillow * 0.14, -0.72, -p.coatSpread * 0.42 - sway * 0.4);

    // Facial expressions
    leftBrowPivot.position.y = 0.054 + ex.browLeftY;
    leftBrowPivot.rotation.z = ex.browLeftTilt;
    rightBrowPivot.position.y = 0.054 + ex.browRightY;
    rightBrowPivot.rotation.z = ex.browRightTilt;
    upperLids.forEach((l) => (l.position.y = 0.0012 - ex.upperLidDrop));
    lowerLids.forEach((l) => (l.position.y = ex.lowerLidLift));
    irises.forEach((ir) => ir.scale.set(ex.eyeFocusScale, ex.eyeFocusScale, 0.45));
    mouthPivot.rotation.z = ex.mouthSkew * 18;
    upperLip.position.y = 0.0012 + ex.mouthCurve * 0.6;
    mouthLine.position.y = -0.0012 + ex.mouthCurve * 0.4;
    lowerLip.position.y = -0.0012 - ex.mouthOpen;

    // Arcane staff focus crystal & orbital ring subtle motion
    staffOrbitRing.rotation.y = time * 1.45;
    staffOrbitRing.rotation.x = 0.45 + Math.sin(time * 0.9) * 0.2;
    staffCrystal.rotation.y = -time * 1.1;
    crystalMat.emissiveIntensity = 0.62 + p.staffEnergy * 0.42;
    staffLight.intensity = 0.4 + p.staffEnergy * 0.36;

    // Floating Spellbook smooth spring-damped motion
    const bk = 1 - Math.exp(-Math.min(Math.max(dt, 0.001), 0.1) * 6.5);
    bookPosX += (p.bookX - bookPosX) * bk;
    bookPosY += (p.bookY - bookPosY) * bk;
    bookPosZ += (p.bookZ - bookPosZ) * bk;
    bookRotX += (p.bookRotX - bookRotX) * bk;
    bookRotY += (p.bookRotY - bookRotY) * bk;
    bookOpenAmt += (p.bookOpen - bookOpenAmt) * bk;

    spellbookRoot.position.set(bookPosX, bookPosY + Math.sin(time * 2.0) * 0.015, bookPosZ);
    spellbookRoot.rotation.set(bookRotX, bookRotY, Math.sin(time * 1.1) * 0.035);
    // Wing covers hinge from closed (~0.18 rad) to graceful open V (~0.52 rad)
    const openAngle = 0.08 + bookOpenAmt * 0.5;
    leftCoverPivot.rotation.y = openAngle;
    rightCoverPivot.rotation.y = -openAngle;
    flutteringLeafPivot.rotation.y = -openAngle * 0.55 + Math.sin(time * 2.6) * 0.28 * bookOpenAmt;
    bookHalo.rotation.z = time * 0.65;
    (bookHalo.material as THREE.MeshBasicMaterial).opacity = 0.2 + bookOpenAmt * 0.36;

    // Animate visible magic VFX foundation
    if (boltVfx.visible) {
      boltRings.forEach((rm, i) => {
        rm.rotation.z = time * (2.6 + i * 0.6);
        const s = 0.88 + Math.sin(time * 5.0 + i * 1.2) * 0.14;
        rm.scale.setScalar(s);
      });
      boltTrail.rotation.z = -time * 2.2;
    }
    if (gravityVfx.visible) {
      gravShards.forEach((gs) => {
        const a = gs.angle + time * gs.spd * 0.55;
        gs.mesh.position.set(Math.cos(a) * gs.r, gs.yBase + Math.sin(time * 2.2 + gs.angle) * 0.16, Math.sin(a) * gs.r);
        gs.mesh.rotation.x = time * 0.9 + gs.angle;
        gs.mesh.rotation.y = time * 1.2;
      });
      gravRings.forEach((gr, i) => {
        gr.position.y = ((time * 0.45 + i * 0.55) % 1.65) + 0.14;
        const s = 0.82 + Math.sin(time * 2.0 + i) * 0.1;
        gr.scale.setScalar(s);
      });
    }
    if (riftVfx.visible) {
      riftPlane.rotation.z = -time * 0.9;
      riftDial.rotation.z = time * 0.45;
    }
    if (timeVfx.visible) {
      timeDial.rotation.z = -time * 0.18;
      hourPivot.rotation.z = -time * 0.25;
      minPivot.rotation.z = -time * 1.1;
    }
    if (astralVfx.visible) {
      astralFloor.rotation.z = time * 0.22;
      astralEyeRing.rotation.z = -time * 0.85;
      astralDiamonds.forEach((dm, i) => {
        const a = (i / 6) * Math.PI * 2 + time * 0.5;
        dm.position.set(Math.cos(a) * 0.72, 1.25 + Math.sin(time * 2.4 + i) * 0.18, Math.sin(a) * 0.72);
        dm.rotation.y = time * 1.8 + i;
      });
    }
  };

  const setPose = (pose: VaelisPose, instant = false) => {
    currentPoseName = pose;
    if (instant) {
      curPose = sampleVaelisPose(pose, 0.25);
      bookPosX = curPose.bookX;
      bookPosY = curPose.bookY;
      bookPosZ = curPose.bookZ;
      bookRotX = curPose.bookRotX;
      bookRotY = curPose.bookRotY;
      bookOpenAmt = curPose.bookOpen;
    }
  };

  const setExpression = (expr: VaelisExpression, instant = false) => {
    currentExprName = expr;
    if (instant) {
      curExpr = sampleVaelisExpression(expr);
    }
  };

  const updateAnimation = (time: number, dt: number) => {
    const safeDt = Math.min(Math.max(dt, 0.001), 0.1);
    const blend = 1 - Math.exp(-safeDt * 9.0);
    const targetPose = sampleVaelisPose(currentPoseName, time);
    const targetExpr = sampleVaelisExpression(currentExprName);
    curPose = lerpVaelisPose(curPose, targetPose, blend);
    curExpr = lerpVaelisExpression(curExpr, targetExpr, blend);
    applySample(curPose, curExpr, time, safeDt);
  };

  const joints: VaelisJoints = {
    hips,
    spine,
    chest,
    neck,
    head,
    leftClavicle,
    leftShoulder,
    leftElbow,
    leftWrist,
    rightClavicle,
    rightShoulder,
    rightElbow,
    rightWrist,
    leftHip,
    leftKnee,
    leftAnkle,
    rightHip,
    rightKnee,
    rightAnkle,
    coatBackLeft,
    coatBackRight,
    coatFrontLeft,
    coatFrontRight,
    spellbookRoot,
    staffTip,
  };

  const getJointNames = () => Object.keys(joints);

  const getStats = () => {
    let meshes = 0;
    let triangles = 0;
    root.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        meshes++;
        const geo = (obj as THREE.Mesh).geometry;
        if (geo.index) triangles += geo.index.count / 3;
        else if (geo.attributes.position) triangles += geo.attributes.position.count / 3;
      }
    });
    return { meshes, triangles: Math.round(triangles) };
  };

  const dispose = () => {
    for (const g of geos) g.dispose();
    for (const m of mats) m.dispose();
    vt.dispose();
  };

  // Seed initial calm idle frame
  applySample(curPose, curExpr, 0.25, 0.016);

  return {
    root,
    bodyPivot,
    joints,
    magicGroup,
    getPose: () => currentPoseName,
    setPose,
    getExpression: () => currentExprName,
    setExpression,
    getMagic: () => currentMagic,
    setMagic,
    updateAnimation,
    getJointNames,
    getStats,
    dispose,
  };
}
