import * as THREE from 'three';
import type { ProceduralTextureSet } from './textures';
import {
  type EryndExpression,
  type EryndExpressionParams,
  type EryndForm,
  type EryndMagic,
  type EryndPose,
  type EryndPoseSample,
  lerpEryndExpression,
  lerpEryndPose,
  sampleEryndExpression,
  sampleEryndPose,
} from './eryndPoses';

export interface EryndJoints {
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
  cloakBackLeft: THREE.Group;
  cloakBackRight: THREE.Group;
  lanternPivot: THREE.Group;
}

export interface EryndRig {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  joints: EryndJoints;
  magicGroup: THREE.Group;
  getForm: () => EryndForm;
  setForm: (form: EryndForm, instant?: boolean) => void;
  getPose: () => EryndPose;
  setPose: (pose: EryndPose, instant?: boolean) => void;
  getExpression: () => EryndExpression;
  setExpression: (expr: EryndExpression, instant?: boolean) => void;
  getMagic: () => EryndMagic;
  setMagic: (magic: EryndMagic) => void;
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

function drawBranchingVein(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  angle: number,
  len: number,
  width: number,
  depth: number,
  rand: () => number,
  color: string
): void {
  if (depth <= 0 || len < 5) return;
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  const segs = 4;
  let cx = x0;
  let cy = y0;
  let a = angle;
  for (let i = 0; i < segs; i++) {
    a += (rand() - 0.5) * 0.48;
    cx += Math.cos(a) * (len / segs);
    cy += Math.sin(a) * (len / segs);
    ctx.lineTo(cx, cy);
    if (rand() < 0.58) {
      drawBranchingVein(
        ctx,
        cx,
        cy,
        a + (rand() < 0.5 ? 0.56 : -0.56) * (0.6 + rand() * 0.5),
        len * 0.58,
        Math.max(0.8, width * 0.58),
        depth - 1,
        rand,
        color
      );
    }
  }
  ctx.stroke();
}

interface EryndTextures {
  cloakClean: THREE.CanvasTexture;
  cloakCorruptAlbedo: THREE.CanvasTexture;
  cloakBump: THREE.CanvasTexture;
  cloakCorruptEmissive: THREE.CanvasTexture;
  skinClean: THREE.CanvasTexture;
  skinCorruptAlbedo: THREE.CanvasTexture;
  skinCorruptEmissive: THREE.CanvasTexture;
  armorVeinEmissive: THREE.CanvasTexture;
  runeRing: THREE.CanvasTexture;
  dispose: () => void;
}

function paintCloakBase(cCtx: CanvasRenderingContext2D, rand: () => number): void {
  cCtx.fillStyle = '#e7dfd0';
  cCtx.fillRect(0, 0, 512, 512);

  // Subtle silk-linen vertical weave
  for (let y = 0; y < 512; y += 2) {
    const shade = 224 + Math.floor(rand() * 14);
    cCtx.fillStyle = `rgba(${shade},${shade - 7},${shade - 19},0.26)`;
    cCtx.fillRect(0, y, 512, 1);
  }
  for (let x = 0; x < 512; x += 3) {
    cCtx.fillStyle = `rgba(182,171,152,${0.14 + rand() * 0.08})`;
    cCtx.fillRect(x, 0, 1, 512);
  }
  // Subtle drape fold shading gradients
  const vGrad = cCtx.createLinearGradient(0, 0, 0, 512);
  vGrad.addColorStop(0, 'rgba(255,248,236,0.18)');
  vGrad.addColorStop(0.55, 'rgba(205,193,172,0.10)');
  vGrad.addColorStop(1, 'rgba(116,106,94,0.32)');
  cCtx.fillStyle = vGrad;
  cCtx.fillRect(0, 0, 512, 512);

  // Elegant vertical muted-gold trim pinstripes & hem filigree band
  cCtx.fillStyle = '#ae8c4c';
  cCtx.fillRect(0, 444, 512, 9);
  cCtx.fillRect(0, 480, 512, 12);
  cCtx.fillStyle = '#2d3442';
  cCtx.fillRect(0, 455, 512, 23);
  for (let x = 16; x < 512; x += 32) {
    cCtx.strokeStyle = '#d8b76e';
    cCtx.lineWidth = 2;
    cCtx.beginPath();
    cCtx.moveTo(x, 458);
    cCtx.lineTo(x + 11, 466.5);
    cCtx.lineTo(x, 475);
    cCtx.lineTo(x - 11, 466.5);
    cCtx.closePath();
    cCtx.stroke();
    // Delicate lancet motif ascending from trim
    cCtx.beginPath();
    cCtx.moveTo(x, 440);
    cCtx.quadraticCurveTo(x + 7, 421, x, 405);
    cCtx.quadraticCurveTo(x - 7, 421, x, 440);
    cCtx.stroke();
  }
}

function createEryndTextures(): EryndTextures {
  const rand = mulberry32(90731);

  // 1. Original ivory embroidered fabric
  const [cc, cCtx] = makeCanvas(512, 512);
  paintCloakBase(cCtx, rand);
  const cloakClean = new THREE.CanvasTexture(cc);
  cloakClean.colorSpace = THREE.SRGBColorSpace;
  cloakClean.wrapS = THREE.RepeatWrapping;
  cloakClean.wrapT = THREE.ClampToEdgeWrapping;

  // 2. Abyssal creeping-ash cloak texture (retains ivory upper shoulders while blackening lower hem!)
  const [cca, caCtx] = makeCanvas(512, 512);
  paintCloakBase(caCtx, mulberry32(90731));
  const ashGrad = caCtx.createLinearGradient(0, 140, 0, 512);
  ashGrad.addColorStop(0.0, 'rgba(18,14,22,0.0)');
  ashGrad.addColorStop(0.38, 'rgba(20,16,24,0.46)');
  ashGrad.addColorStop(0.72, 'rgba(16,13,20,0.88)');
  ashGrad.addColorStop(1.0, 'rgba(12,10,16,0.97)');
  caCtx.fillStyle = ashGrad;
  caCtx.fillRect(0, 140, 512, 372);
  // Subtle jagged creeping dark tendrils reaching toward mid-cloak
  const vRand = mulberry32(4211);
  for (let x = 22; x < 512; x += 48) {
    drawBranchingVein(caCtx, x, 495, -Math.PI / 2 + (vRand() - 0.5) * 0.35, 220 + vRand() * 115, 11, 4, vRand, 'rgba(15,12,20,0.72)');
  }
  const cloakCorruptAlbedo = new THREE.CanvasTexture(cca);
  cloakCorruptAlbedo.colorSpace = THREE.SRGBColorSpace;
  cloakCorruptAlbedo.wrapS = THREE.RepeatWrapping;
  cloakCorruptAlbedo.wrapT = THREE.ClampToEdgeWrapping;

  // Fabric weave bump
  const [cb, bCtx] = makeCanvas(256, 256);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2400; i++) {
    const v = 102 + Math.floor(rand() * 52);
    bCtx.fillStyle = `rgb(${v},${v},${v})`;
    bCtx.fillRect(rand() * 256, rand() * 256, 2 + rand() * 4, 1);
  }
  bCtx.fillStyle = '#dfdfdf';
  bCtx.fillRect(0, 222, 256, 5);
  bCtx.fillRect(0, 240, 256, 7);
  const cloakBump = new THREE.CanvasTexture(cb);
  cloakBump.wrapS = THREE.RepeatWrapping;
  cloakBump.wrapT = THREE.ClampToEdgeWrapping;

  // 3. Glowing antique-gold cracks pulsing inside blackened hem
  const [ce, eCtx] = makeCanvas(512, 512);
  eCtx.fillStyle = '#000000';
  eCtx.fillRect(0, 0, 512, 512);
  for (let x = 28; x < 512; x += 64) {
    drawBranchingVein(eCtx, x, 506, -Math.PI / 2 + (rand() - 0.5) * 0.3, 195 + rand() * 105, 4.6, 4, rand, '#c99330');
    drawBranchingVein(eCtx, x + 6, 508, -Math.PI / 2 + (rand() - 0.5) * 0.32, 145 + rand() * 75, 2.0, 3, rand, '#ffe59c');
  }
  const cloakCorruptEmissive = new THREE.CanvasTexture(ce);
  cloakCorruptEmissive.colorSpace = THREE.SRGBColorSpace;
  cloakCorruptEmissive.wrapS = THREE.RepeatWrapping;
  cloakCorruptEmissive.wrapT = THREE.ClampToEdgeWrapping;

  // 4. Clean warm mature skin + Abyssal branching ink veins baked cleanly onto face UV (ZERO muddy blob spheres!)
  const [sc, sCtx] = makeCanvas(256, 256);
  sCtx.fillStyle = '#cca288';
  sCtx.fillRect(0, 0, 256, 256);
  // Soft warm cheekbone blush & gentle tone variation
  for (let i = 0; i < 600; i++) {
    const a = 0.03 + rand() * 0.03;
    sCtx.fillStyle = rand() > 0.5 ? `rgba(162,108,86,${a})` : `rgba(228,194,172,${a})`;
    sCtx.fillRect(rand() * 256, rand() * 256, 6 + rand() * 14, 4 + rand() * 8);
  }
  const skinClean = new THREE.CanvasTexture(sc);
  skinClean.colorSpace = THREE.SRGBColorSpace;

  const [sca, saCtx] = makeCanvas(256, 256);
  saCtx.drawImage(sc, 0, 0);
  // Slightly paler haunted complexion + crisp dark ink markings creeping from neck & right cheek/temple
  saCtx.fillStyle = 'rgba(135,118,118,0.18)';
  saCtx.fillRect(0, 0, 256, 256);
  const fRand = mulberry32(773);
  drawBranchingVein(saCtx, 58, 224, -Math.PI * 0.42, 130, 3.6, 4, fRand, 'rgba(20,16,24,0.86)');
  drawBranchingVein(saCtx, 80, 198, -Math.PI * 0.34, 92, 2.2, 3, fRand, 'rgba(26,20,30,0.78)');
  drawBranchingVein(saCtx, 42, 165, -Math.PI * 0.25, 68, 1.8, 3, fRand, 'rgba(20,16,24,0.72)');
  drawBranchingVein(saCtx, 200, 232, -Math.PI * 0.58, 108, 2.6, 3, fRand, 'rgba(20,16,24,0.68)');
  const skinCorruptAlbedo = new THREE.CanvasTexture(sca);
  skinCorruptAlbedo.colorSpace = THREE.SRGBColorSpace;

  const [se, seCtx] = makeCanvas(256, 256);
  seCtx.fillStyle = '#000000';
  seCtx.fillRect(0, 0, 256, 256);
  const gRand = mulberry32(773);
  drawBranchingVein(seCtx, 58, 224, -Math.PI * 0.42, 128, 1.8, 4, gRand, '#d8a238');
  drawBranchingVein(seCtx, 80, 198, -Math.PI * 0.34, 88, 1.1, 3, gRand, '#ffe292');
  const skinCorruptEmissive = new THREE.CanvasTexture(se);
  skinCorruptEmissive.colorSpace = THREE.SRGBColorSpace;

  // 5. Armor gilded abyssal cracks
  const [ae, aeCtx] = makeCanvas(256, 256);
  aeCtx.fillStyle = '#000000';
  aeCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 6; i++) {
    drawBranchingVein(aeCtx, 18 + i * 44, 248, -Math.PI / 2 + (rand() - 0.5) * 0.32, 145, 2.8, 3, rand, '#e0ac42');
  }
  const armorVeinEmissive = new THREE.CanvasTexture(ae);
  armorVeinEmissive.colorSpace = THREE.SRGBColorSpace;

  // 6. Sanctuary / Purification radial rune circle sprite
  const [rc, rCtx] = makeCanvas(512, 512);
  rCtx.clearRect(0, 0, 512, 512);
  rCtx.translate(256, 256);
  rCtx.strokeStyle = 'rgba(255,244,205,0.95)';
  rCtx.lineWidth = 4;
  rCtx.beginPath();
  rCtx.arc(0, 0, 224, 0, Math.PI * 2);
  rCtx.stroke();
  rCtx.lineWidth = 2;
  rCtx.beginPath();
  rCtx.arc(0, 0, 198, 0, Math.PI * 2);
  rCtx.stroke();
  rCtx.beginPath();
  rCtx.arc(0, 0, 138, 0, Math.PI * 2);
  rCtx.stroke();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    rCtx.save();
    rCtx.rotate(a);
    rCtx.beginPath();
    rCtx.moveTo(0, -138);
    rCtx.lineTo(14, -168);
    rCtx.lineTo(0, -198);
    rCtx.lineTo(-14, -168);
    rCtx.closePath();
    rCtx.stroke();
    rCtx.beginPath();
    rCtx.moveTo(0, -206);
    rCtx.lineTo(0, -220);
    rCtx.stroke();
    rCtx.restore();
  }
  const runeRing = new THREE.CanvasTexture(rc);
  runeRing.colorSpace = THREE.SRGBColorSpace;

  return {
    cloakClean,
    cloakCorruptAlbedo,
    cloakBump,
    cloakCorruptEmissive,
    skinClean,
    skinCorruptAlbedo,
    skinCorruptEmissive,
    armorVeinEmissive,
    runeRing,
    dispose: () => {
      cloakClean.dispose();
      cloakCorruptAlbedo.dispose();
      cloakBump.dispose();
      cloakCorruptEmissive.dispose();
      skinClean.dispose();
      skinCorruptAlbedo.dispose();
      skinCorruptEmissive.dispose();
      armorVeinEmissive.dispose();
      runeRing.dispose();
    },
  };
}

/** Closed tapered hair strand (zero hollow pipes) */
function createHairLockGeo(
  points: THREE.Vector3[],
  baseWidth: number,
  baseThick: number,
  segments = 9
): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(points);
  const geo = new THREE.BufferGeometry();
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const upRef = new THREE.Vector3(0, 1, 0);
  const radialSegs = 6;

  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const p = curve.getPoint(t);
    const tangent = curve.getTangent(t).normalize();
    let side = new THREE.Vector3().crossVectors(tangent, upRef);
    if (side.lengthSq() < 0.001) side = new THREE.Vector3(1, 0, 0);
    else side.normalize();
    const normal = new THREE.Vector3().crossVectors(side, tangent).normalize();

    let taper: number;
    if (i === 0 || i === segments) taper = 0.02;
    else if (t < 0.22) taper = 0.52 + (t / 0.22) * 0.48;
    else taper = Math.pow(1 - (t - 0.22) / 0.78, 0.74);

    const w = baseWidth * taper;
    const th = baseThick * taper;
    for (let j = 0; j < radialSegs; j++) {
      const a = (j / radialSegs) * Math.PI * 2;
      positions.push(
        p.x + side.x * Math.cos(a) * w + normal.x * Math.sin(a) * th,
        p.y + side.y * Math.cos(a) * w + normal.y * Math.sin(a) * th,
        p.z + side.z * Math.cos(a) * w + normal.z * Math.sin(a) * th
      );
      uvs.push(j / radialSegs, t);
    }
  }
  for (let i = 0; i < segments; i++) {
    for (let j = 0; j < radialSegs; j++) {
      const jn = (j + 1) % radialSegs;
      const a = i * radialSegs + j;
      const b = i * radialSegs + jn;
      const c = (i + 1) * radialSegs + j;
      const d = (i + 1) * radialSegs + jn;
      indices.push(a, c, b, b, c, d);
    }
  }
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/** Smooth naturally draped cloak panel hugging hips & flowing organically downward */
function createCloakPanelGeo(
  widthTop: number,
  widthBot: number,
  length: number,
  curveBack: number,
  sideCurve: number
): THREE.BufferGeometry {
  const geo = new THREE.PlaneGeometry(1, 1, 12, 16);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const ux = pos.getX(i);
    const vy = 0.5 - pos.getY(i);
    const w = THREE.MathUtils.lerp(widthTop, widthBot, Math.pow(vy, 0.88));
    const pleat = Math.sin(ux * Math.PI * 5) * 0.014 * vy;
    // Gentle S-drape (hugs upper back, softly flares near hem instead of sticking straight out!)
    const zCurve = -Math.pow(vy, 1.35) * curveBack + Math.sin(vy * Math.PI) * 0.025;
    const x = ux * w;
    const y = -vy * length;
    const z = zCurve + Math.pow(Math.abs(ux * 2), 1.65) * sideCurve * (0.4 + vy * 0.6) + pleat;
    pos.setXYZ(i, x, y, z);
  }
  geo.computeVertexNormals();
  return geo;
}

/** Sculpted articulated leather glove hand (NO primitive brown box!) */
function buildSculptedGloveHand(
  side: -1 | 1,
  leatherMat: THREE.MeshStandardMaterial,
  goldMat: THREE.MeshStandardMaterial,
  reg: <T extends THREE.BufferGeometry>(g: T) => T
): THREE.Group {
  const hand = new THREE.Group();
  const palm = new THREE.Mesh(reg(new THREE.SphereGeometry(0.036, 12, 10)), leatherMat);
  palm.scale.set(0.9, 1.16, 0.68);
  palm.position.set(0, -0.032, 0.004);
  hand.add(palm);

  // Subtle gold dorsal knuckle trim
  const knuckleBar = new THREE.Mesh(reg(new THREE.BoxGeometry(0.056, 0.01, 0.012)), goldMat);
  knuckleBar.position.set(0, -0.05, 0.024);
  hand.add(knuckleBar);

  // Graceful curled thumb
  const thumb = new THREE.Mesh(reg(new THREE.CapsuleGeometry(0.011, 0.032, 5, 8)), leatherMat);
  thumb.position.set(-side * 0.03, -0.032, 0.022);
  thumb.rotation.set(0.45, 0, side * 0.55);
  hand.add(thumb);

  // 4 sculpted gently curved fingers
  for (let i = 0; i < 4; i++) {
    const f = new THREE.Mesh(reg(new THREE.CapsuleGeometry(0.0085, 0.032 - Math.abs(i - 1.5) * 0.004, 5, 7)), leatherMat);
    f.position.set((i - 1.5) * 0.0155, -0.074, 0.012);
    f.rotation.x = 0.42;
    hand.add(f);
  }
  return hand;
}

/** Builds Erynd's signature ancient healing relic: The Dawn-Cage Lantern */
function buildDawnCageLantern(
  goldMat: THREE.MeshStandardMaterial,
  darkBronzeMat: THREE.MeshStandardMaterial,
  coreMat: THREE.MeshStandardMaterial,
  flameOuterMat: THREE.MeshBasicMaterial,
  flameInnerMat: THREE.MeshBasicMaterial,
  reg: <T extends THREE.BufferGeometry>(g: T) => T
): {
  handleGroup: THREE.Group;
  hangPivot: THREE.Group;
  flameOuter: THREE.Mesh;
  flameInner: THREE.Mesh;
  haloRing: THREE.Mesh;
  relicLight: THREE.PointLight;
} {
  const handleGroup = new THREE.Group();
  handleGroup.name = 'dawn_cage_handle';

  // Sculpted dark-bronze carrying rod extending diagonally forward/upward from palm
  const rodCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, -0.02, -0.06),
    new THREE.Vector3(0, 0.03, 0.1),
    new THREE.Vector3(0, 0.14, 0.25),
    new THREE.Vector3(0, 0.26, 0.34),
    new THREE.Vector3(0, 0.22, 0.42),
    new THREE.Vector3(0, 0.16, 0.4),
  ]);
  const rod = new THREE.Mesh(reg(new THREE.TubeGeometry(rodCurve, 20, 0.01, 7, false)), darkBronzeMat);
  handleGroup.add(rod);

  const gripWrap = new THREE.Mesh(reg(new THREE.CylinderGeometry(0.016, 0.016, 0.12, 10)), goldMat);
  gripWrap.position.set(0, 0.01, 0.03);
  gripWrap.rotation.x = 1.18;
  handleGroup.add(gripWrap);

  const hangPivot = new THREE.Group();
  hangPivot.name = 'lantern_hang_pivot';
  hangPivot.position.set(0, 0.16, 0.4);
  handleGroup.add(hangPivot);

  // Delicate vertical suspension chain links
  for (let i = 0; i < 3; i++) {
    const link = new THREE.Mesh(reg(new THREE.TorusGeometry(0.011, 0.0024, 5, 10)), goldMat);
    link.position.y = -0.014 - i * 0.02;
    link.rotation.y = i % 2 === 0 ? 0 : Math.PI / 2;
    hangPivot.add(link);
  }

  // Ornate relic crown cap
  const crownTop = new THREE.Mesh(reg(new THREE.ConeGeometry(0.072, 0.072, 8)), goldMat);
  crownTop.position.y = -0.102;
  hangPivot.add(crownTop);

  const crownRim = new THREE.Mesh(reg(new THREE.TorusGeometry(0.074, 0.009, 6, 8)), darkBronzeMat);
  crownRim.rotation.x = Math.PI / 2;
  crownRim.position.y = -0.136;
  hangPivot.add(crownRim);

  // Translucent alabaster lantern crystal chamber + inner living flame
  const chamber = new THREE.Mesh(reg(new THREE.OctahedronGeometry(0.056, 1)), coreMat);
  chamber.scale.set(0.96, 1.38, 0.96);
  chamber.position.y = -0.224;
  hangPivot.add(chamber);

  const flameOuter = new THREE.Mesh(reg(new THREE.OctahedronGeometry(0.044, 0)), flameOuterMat);
  flameOuter.scale.set(0.85, 1.58, 0.85);
  flameOuter.position.y = -0.224;
  hangPivot.add(flameOuter);

  const flameInner = new THREE.Mesh(reg(new THREE.SphereGeometry(0.022, 10, 10)), flameInnerMat);
  flameInner.scale.set(0.85, 1.45, 0.85);
  flameInner.position.y = -0.228;
  hangPivot.add(flameInner);

  for (let i = 0; i < 4; i++) {
    const ang = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const ribCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(Math.cos(ang) * 0.068, -0.136, Math.sin(ang) * 0.068),
      new THREE.Vector3(Math.cos(ang) * 0.096, -0.224, Math.sin(ang) * 0.096),
      new THREE.Vector3(Math.cos(ang) * 0.064, -0.308, Math.sin(ang) * 0.064),
    ]);
    hangPivot.add(new THREE.Mesh(reg(new THREE.TubeGeometry(ribCurve, 10, 0.0062, 5, false)), goldMat));
  }

  const baseRim = new THREE.Mesh(reg(new THREE.TorusGeometry(0.066, 0.008, 6, 8)), darkBronzeMat);
  baseRim.rotation.x = Math.PI / 2;
  baseRim.position.y = -0.308;
  hangPivot.add(baseRim);

  const finial = new THREE.Mesh(reg(new THREE.ConeGeometry(0.042, 0.088, 8)), goldMat);
  finial.rotation.x = Math.PI;
  finial.position.y = -0.352;
  hangPivot.add(finial);

  const haloRing = new THREE.Mesh(reg(new THREE.TorusGeometry(0.128, 0.0045, 6, 32)), flameOuterMat);
  haloRing.position.y = -0.224;
  hangPivot.add(haloRing);

  const relicLight = new THREE.PointLight(0xffe09c, 0.9, 3.0, 1.8);
  relicLight.position.set(0, -0.224, 0);
  hangPivot.add(relicLight);

  return { handleGroup, hangPivot, flameOuter, flameInner, haloRing, relicLight };
}

export function buildErynd(tex: ProceduralTextureSet): EryndRig {
  const geos: THREE.BufferGeometry[] = [];
  const matsToDispose: THREE.Material[] = [];
  const regGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geos.push(g);
    return g;
  };
  const regMat = <T extends THREE.Material>(m: T): T => {
    matsToDispose.push(m);
    return m;
  };

  const eTex = createEryndTextures();

  // === MORPHABLE MATERIALS (Same exact Erynd identity!) ===
  const skinMat = regMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: eTex.skinClean,
      emissiveMap: eTex.skinCorruptEmissive,
      emissive: new THREE.Color(0xe0aa3e),
      emissiveIntensity: 0.0,
      roughness: 0.58,
      metalness: 0.0,
    })
  );
  const skinShadowMat = regMat(
    new THREE.MeshStandardMaterial({
      color: 0x9b7159,
      roughness: 0.66,
      metalness: 0.0,
    })
  );
  const lipMat = regMat(
    new THREE.MeshStandardMaterial({
      color: 0x8f5750,
      roughness: 0.52,
      metalness: 0.0,
    })
  );
  const scleraMat = regMat(
    new THREE.MeshStandardMaterial({
      color: 0xf0eae0,
      roughness: 0.24,
      metalness: 0.0,
    })
  );
  const irisMat = regMat(
    new THREE.MeshStandardMaterial({
      color: 0x6ea39f,
      emissive: 0x244240,
      emissiveIntensity: 0.35,
      roughness: 0.16,
      metalness: 0.08,
    })
  );
  const pupilMat = regMat(new THREE.MeshBasicMaterial({ color: 0x0b0c10 }));
  const catchMat = regMat(new THREE.MeshBasicMaterial({ color: 0xfffaf0 }));
  const lashMat = regMat(new THREE.MeshStandardMaterial({ color: 0x211814, roughness: 0.78 }));

  const hairMainMat = regMat(
    new THREE.MeshStandardMaterial({
      color: 0x3b2c25,
      roughness: 0.48,
      metalness: 0.12,
    })
  );
  const hairStreakMat = regMat(
    new THREE.MeshStandardMaterial({
      color: 0x6e6058,
      roughness: 0.44,
      metalness: 0.16,
    })
  );

  // Ivory embroidered cloak & surcoat (smoothly swaps to blackened-hem cloak texture in Abyssal form!)
  const ivoryMat = regMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: eTex.cloakClean,
      bumpMap: eTex.cloakBump,
      bumpScale: 0.024,
      emissiveMap: eTex.cloakCorruptEmissive,
      emissive: new THREE.Color(0xdca73e),
      emissiveIntensity: 0.0,
      roughness: 0.78,
      metalness: 0.04,
      side: THREE.DoubleSide,
    })
  );
  const ivoryLiningMat = regMat(
    new THREE.MeshStandardMaterial({
      color: 0xdad0be,
      bumpMap: eTex.cloakBump,
      bumpScale: 0.02,
      emissiveMap: eTex.cloakCorruptEmissive,
      emissive: new THREE.Color(0xc99632),
      emissiveIntensity: 0.0,
      roughness: 0.82,
      metalness: 0.04,
      side: THREE.DoubleSide,
    })
  );
  const goldMat = regMat(
    new THREE.MeshStandardMaterial({
      color: 0xc8a35a,
      roughness: 0.3,
      metalness: 0.84,
    })
  );
  const darkBronzeMat = regMat(
    new THREE.MeshStandardMaterial({
      color: 0x5c4732,
      roughness: 0.36,
      metalness: 0.8,
    })
  );
  const steelMat = regMat(
    new THREE.MeshStandardMaterial({
      color: 0x7a8391,
      map: tex.armorAlbedo,
      bumpMap: tex.armorBump,
      bumpScale: 0.03,
      emissiveMap: eTex.armorVeinEmissive,
      emissive: new THREE.Color(0xdfb043),
      emissiveIntensity: 0.0,
      roughness: 0.34,
      metalness: 0.76,
    })
  );
  const tunicDarkMat = regMat(
    new THREE.MeshStandardMaterial({
      color: 0x2c3342,
      bumpMap: tex.clothBump,
      bumpScale: 0.022,
      roughness: 0.84,
      metalness: 0.04,
    })
  );
  const leatherMat = regMat(
    new THREE.MeshStandardMaterial({
      color: 0x3e2a1f,
      roughness: 0.66,
      metalness: 0.08,
    })
  );
  const lanternCoreMat = regMat(
    new THREE.MeshStandardMaterial({
      color: 0xfff3d4,
      emissive: 0xffd57d,
      emissiveIntensity: 0.68,
      roughness: 0.16,
      metalness: 0.05,
      transparent: true,
      opacity: 0.76,
    })
  );
  const flameOuterMat = regMat(
    new THREE.MeshBasicMaterial({
      color: 0xffde8a,
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  const flameInnerMat = regMat(
    new THREE.MeshBasicMaterial({
      color: 0xfffaf0,
      transparent: true,
      opacity: 0.94,
      depthWrite: false,
    })
  );
  const auraWispMat = regMat(
    new THREE.MeshBasicMaterial({
      color: 0x16101b,
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
    })
  );
  const auraGoldMat = regMat(
    new THREE.MeshBasicMaterial({
      color: 0xe6b44d,
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );

  // === SKELETAL HIERARCHY ===
  const root = new THREE.Group();
  root.name = 'erynd_root';
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const hips = new THREE.Group();
  hips.name = 'hips';
  hips.position.set(0, 0.945, 0);
  bodyPivot.add(hips);

  const spine = new THREE.Group();
  spine.name = 'spine';
  spine.position.set(0, 0.12, 0);
  hips.add(spine);

  const chest = new THREE.Group();
  chest.name = 'chest';
  chest.position.set(0, 0.2, 0);
  spine.add(chest);

  const neck = new THREE.Group();
  neck.name = 'neck';
  neck.position.set(0, 0.265, 0.01);
  chest.add(neck);

  const head = new THREE.Group();
  head.name = 'head';
  head.position.set(0, 0.115, 0.01);
  neck.add(head);

  // === PELVIS, BELT & TAILORED DRAPED SURCOAT ===
  const pelvis = new THREE.Mesh(regGeo(new THREE.CylinderGeometry(0.142, 0.158, 0.19, 16)), tunicDarkMat);
  pelvis.scale.set(1.06, 1.0, 0.84);
  pelvis.position.y = 0.02;
  pelvis.castShadow = true;
  hips.add(pelvis);

  // Front tailored surcoat panels hugging hips cleanly (no stiff outward cardboard gap!)
  for (const side of [-1, 1]) {
    const tab = new THREE.Mesh(regGeo(createCloakPanelGeo(0.122, 0.175, 0.56, -0.01, 0.032)), ivoryMat);
    tab.position.set(side * 0.072, 0.068, 0.116);
    tab.rotation.set(-0.04, side * 0.18, side * 0.02);
    tab.castShadow = true;
    hips.add(tab);
  }
  // Curved side tassets hugging thighs over tunic
  for (const side of [-1, 1]) {
    const sideDrape = new THREE.Mesh(regGeo(createCloakPanelGeo(0.14, 0.2, 0.44, 0.01, 0.04)), ivoryLiningMat);
    sideDrape.position.set(side * 0.148, 0.068, 0.01);
    sideDrape.rotation.y = side * (Math.PI / 2 - 0.12);
    sideDrape.castShadow = true;
    hips.add(sideDrape);
  }

  const belt = new THREE.Mesh(regGeo(new THREE.TorusGeometry(0.156, 0.022, 10, 28)), leatherMat);
  belt.rotation.x = Math.PI / 2;
  belt.scale.set(1.08, 0.86, 1.0);
  belt.position.y = 0.088;
  hips.add(belt);

  const buckle = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.064, 0.052, 0.02)), goldMat);
  buckle.position.set(0, 0.088, 0.146);
  hips.add(buckle);

  const buckleGem = new THREE.Mesh(regGeo(new THREE.OctahedronGeometry(0.015, 0)), lanternCoreMat);
  buckleGem.position.set(0, 0.088, 0.16);
  hips.add(buckleGem);

  // Leather apothecary pouch + glowing glass phials
  const pouch = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.052, 0.088, 0.08)), leatherMat);
  pouch.position.set(-0.172, 0.02, 0.02);
  pouch.rotation.z = 0.14;
  hips.add(pouch);

  const pouchFlap = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.06, 0.038, 0.088)), goldMat);
  pouchFlap.position.set(-0.175, 0.054, 0.02);
  pouchFlap.rotation.z = 0.14;
  hips.add(pouchFlap);

  for (let i = 0; i < 2; i++) {
    const vial = new THREE.Mesh(regGeo(new THREE.CylinderGeometry(0.011, 0.011, 0.066, 8)), lanternCoreMat);
    vial.position.set(-0.118 - i * 0.03, 0.035, 0.115 - i * 0.014);
    vial.rotation.z = 0.12;
    hips.add(vial);
  }

  // === TORSO, SCULPTED BREASTPLATE, LOW CLEAN COLLAR & FULL MANTLE CLOAK ===
  const waistMesh = new THREE.Mesh(regGeo(new THREE.CylinderGeometry(0.142, 0.132, 0.22, 16)), tunicDarkMat);
  waistMesh.scale.set(1.06, 1.0, 0.8);
  waistMesh.position.y = 0.09;
  waistMesh.castShadow = true;
  spine.add(waistMesh);

  // Sculpted fitted steel brigandine chest cuirass
  const chestCore = new THREE.Mesh(regGeo(new THREE.CylinderGeometry(0.188, 0.145, 0.3, 18)), steelMat);
  chestCore.scale.set(1.06, 1.0, 0.78);
  chestCore.position.y = 0.12;
  chestCore.castShadow = true;
  chest.add(chestCore);

  // Fitted chest harness hugging cuirass curvature (never floating in mid-air!)
  const strapCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.135, 0.235, 0.105),
    new THREE.Vector3(-0.02, 0.165, 0.156),
    new THREE.Vector3(0.09, 0.085, 0.136),
    new THREE.Vector3(0.145, 0.015, 0.092),
  ]);
  chest.add(new THREE.Mesh(regGeo(new THREE.TubeGeometry(strapCurve, 14, 0.015, 6, false)), leatherMat));

  // Tailored ivory stole lapels framing breastplate
  for (const side of [-1, 1]) {
    const lapel = new THREE.Mesh(regGeo(createCloakPanelGeo(0.082, 0.07, 0.28, -0.015, 0.02)), ivoryMat);
    lapel.position.set(side * 0.102, 0.245, 0.118);
    lapel.rotation.set(0.06, side * 0.2, side * 0.03);
    lapel.castShadow = true;
    chest.add(lapel);

    const trim = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.011, 0.275, 0.012)), goldMat);
    trim.position.set(side * 0.064, 0.108, 0.138);
    trim.rotation.z = side * -0.04;
    chest.add(trim);
  }

  // Low, sculpted collar gorget leaving Erynd's full jawline & neck crisp and noble!
  const collarBase = new THREE.Mesh(
    regGeo(new THREE.CylinderGeometry(0.105, 0.136, 0.056, 18, 1, true)),
    ivoryLiningMat
  );
  collarBase.position.set(0, 0.258, -0.004);
  chest.add(collarBase);

  const collarGold = new THREE.Mesh(regGeo(new THREE.TorusGeometry(0.106, 0.0075, 6, 26)), goldMat);
  collarGold.rotation.x = Math.PI / 2;
  collarGold.position.set(0, 0.285, -0.004);
  chest.add(collarGold);

  // Elegant sun-drop cloak clasp positioned cleanly on sternum below collar
  const clasp = new THREE.Mesh(regGeo(new THREE.OctahedronGeometry(0.024, 0)), goldMat);
  clasp.scale.set(0.95, 1.32, 0.52);
  clasp.position.set(0, 0.228, 0.146);
  chest.add(clasp);

  const claspCore = new THREE.Mesh(regGeo(new THREE.OctahedronGeometry(0.012, 0)), lanternCoreMat);
  claspCore.position.set(0, 0.228, 0.156);
  chest.add(claspCore);

  // Draped shoulder mantle sitting BELOW neck/chin line (clean silhouette!)
  const mantleGeo = regGeo(new THREE.SphereGeometry(0.24, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.36));
  const mantle = new THREE.Mesh(mantleGeo, ivoryLiningMat);
  mantle.scale.set(1.24, 0.44, 0.86);
  mantle.position.set(0, 0.142, -0.018);
  mantle.castShadow = true;
  chest.add(mantle);

  const mantleTrim = new THREE.Mesh(regGeo(new THREE.TorusGeometry(0.172, 0.0068, 6, 30)), goldMat);
  mantleTrim.rotation.x = Math.PI / 2;
  mantleTrim.scale.set(1.14, 0.78, 1.0);
  mantleTrim.position.set(0, 0.168, -0.018);
  chest.add(mantleTrim);

  // Continuous seamless back cloak mantle (overlapping center yoke -> ZERO rear black triangle gap!)
  const backYoke = new THREE.Mesh(regGeo(createCloakPanelGeo(0.32, 0.46, 0.68, 0.06, 0.11)), ivoryLiningMat);
  backYoke.position.set(0, 0.246, -0.128);
  backYoke.rotation.y = Math.PI;
  chest.add(backYoke);

  const cloakBackLeft = new THREE.Group();
  cloakBackLeft.position.set(0.032, 0.242, -0.126);
  const cbLMesh = new THREE.Mesh(regGeo(createCloakPanelGeo(0.32, 0.52, 1.24, 0.08, 0.12)), ivoryMat);
  cbLMesh.rotation.y = 0.04;
  cbLMesh.castShadow = true;
  cloakBackLeft.add(cbLMesh);
  chest.add(cloakBackLeft);

  const cloakBackRight = new THREE.Group();
  cloakBackRight.position.set(-0.032, 0.242, -0.126);
  const cbRMesh = new THREE.Mesh(regGeo(createCloakPanelGeo(0.32, 0.52, 1.24, 0.08, 0.12)), ivoryMat);
  cbRMesh.rotation.y = -0.04;
  cbRMesh.castShadow = true;
  cloakBackRight.add(cbRMesh);
  chest.add(cloakBackRight);

  const neckMesh = new THREE.Mesh(regGeo(new THREE.CylinderGeometry(0.054, 0.066, 0.135, 14)), skinMat);
  neckMesh.position.y = 0.045;
  neck.add(neckMesh);

  // === HEAD: MATURE, HANDSOME, COMPASSIONATE, RECOGNISABLE ERYND ===
  const skullGeo = regGeo(new THREE.SphereGeometry(0.11, 30, 26));
  const sp = skullGeo.attributes.position;
  for (let i = 0; i < sp.count; i++) {
    let x = sp.getX(i);
    let y = sp.getY(i);
    let z = sp.getZ(i);
    y *= 1.19;
    // Noble cheekbones & refined masculine jaw
    if (y < -0.01) {
      const jt = THREE.MathUtils.clamp((-y - 0.01) / 0.125, 0, 1);
      x *= 1 - jt * 0.41;
      if (z > 0) z += jt * 0.022 * (1 - Math.min(1, Math.abs(x) / 0.072));
      else z *= 1 - jt * 0.24;
    }
    if (y > -0.01 && y < 0.032 && z > 0.04) {
      z += Math.exp(-Math.pow((Math.abs(x) - 0.052) / 0.028, 2)) * 0.012;
    }
    if (y > 0.03 && y < 0.058 && z > 0.07) {
      z += 0.009 * Math.exp(-Math.pow(x / 0.068, 2));
    }
    // Gentle orbital socket hollows give compassionate eyes real sculptural depth!
    if (y > 0.0 && y < 0.034 && z > 0.064 && Math.abs(x) > 0.014 && Math.abs(x) < 0.058) {
      z -= 0.015;
    }
    if (z < -0.03 && y > -0.02) z *= 1.07;
    sp.setXYZ(i, x, y + 0.032, z);
  }
  skullGeo.computeVertexNormals();
  const faceMesh = new THREE.Mesh(skullGeo, skinMat);
  faceMesh.castShadow = true;
  head.add(faceMesh);

  for (const s of [-1, 1]) {
    const ear = new THREE.Mesh(regGeo(new THREE.SphereGeometry(0.02, 10, 10)), skinShadowMat);
    ear.scale.set(0.42, 1.28, 0.72);
    ear.position.set(s * 0.097, 0.034, -0.01);
    ear.rotation.set(0.08, s * -0.28, s * -0.12);
    head.add(ear);
  }

  // Smooth tapered nose bridge, rounded tip & delicate nostril shadows
  const noseBridge = new THREE.Mesh(regGeo(new THREE.CylinderGeometry(0.007, 0.011, 0.05, 8)), skinMat);
  noseBridge.scale.set(0.95, 1.0, 1.35);
  noseBridge.position.set(0, 0.029, 0.106);
  noseBridge.rotation.x = -0.24;
  head.add(noseBridge);

  const noseTip = new THREE.Mesh(regGeo(new THREE.SphereGeometry(0.0125, 12, 10)), skinMat);
  noseTip.scale.set(1.08, 0.72, 1.08);
  noseTip.position.set(0, 0.005, 0.119);
  head.add(noseTip);

  for (const s of [-1, 1]) {
    const nostril = new THREE.Mesh(regGeo(new THREE.SphereGeometry(0.0046, 6, 6)), skinShadowMat);
    nostril.position.set(s * 0.0075, 0.001, 0.114);
    head.add(nostril);
  }

  // Expressive sculpted eyes with CURVED almond upper lids & tapered arch brows (ZERO boxy stickers!)
  const browGroups: THREE.Group[] = [];
  const upperLidGroups: THREE.Group[] = [];
  const lowerLidGroups: THREE.Group[] = [];
  const irisMeshes: THREE.Mesh[] = [];

  for (const side of [-1, 1] as const) {
    const eg = new THREE.Group();
    eg.position.set(side * 0.034, 0.048, 0.09);
    eg.rotation.y = side * 0.15;

    const sclera = new THREE.Mesh(regGeo(new THREE.SphereGeometry(0.0182, 14, 12)), scleraMat);
    sclera.scale.set(1.18, 0.62, 0.64);
    eg.add(sclera);

    const iris = new THREE.Mesh(regGeo(new THREE.CylinderGeometry(0.009, 0.009, 0.0042, 16)), irisMat);
    iris.rotation.x = Math.PI / 2;
    iris.position.set(-side * 0.0005, 0, 0.0108);
    eg.add(iris);
    irisMeshes.push(iris);

    const pupil = new THREE.Mesh(regGeo(new THREE.CylinderGeometry(0.0042, 0.0042, 0.0048, 12)), pupilMat);
    pupil.rotation.x = Math.PI / 2;
    pupil.position.set(-side * 0.0005, 0, 0.0114);
    eg.add(pupil);

    const glint = new THREE.Mesh(regGeo(new THREE.SphereGeometry(0.0024, 6, 6)), catchMat);
    glint.position.set(0.0036, 0.0032, 0.0136);
    eg.add(glint);

    // Smoothly curved upper lash/lid arc hugging eye socket
    const uLidGroup = new THREE.Group();
    const uCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.022, -0.001, 0.005),
      new THREE.Vector3(0, 0.0095, 0.0135),
      new THREE.Vector3(0.022, -0.001, 0.005),
    ]);
    uLidGroup.add(new THREE.Mesh(regGeo(new THREE.TubeGeometry(uCurve, 12, 0.0034, 6, false)), lashMat));
    eg.add(uLidGroup);
    upperLidGroups.push(uLidGroup);

    const lLidGroup = new THREE.Group();
    const lCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.019, -0.004, 0.005),
      new THREE.Vector3(0, -0.0095, 0.012),
      new THREE.Vector3(0.019, -0.004, 0.005),
    ]);
    lLidGroup.add(new THREE.Mesh(regGeo(new THREE.TubeGeometry(lCurve, 10, 0.0018, 5, false)), skinShadowMat));
    eg.add(lLidGroup);
    lowerLidGroups.push(lLidGroup);

    head.add(eg);

    // Naturally tapered curved eyebrow
    const bg = new THREE.Group();
    bg.position.set(side * 0.035, 0.072, 0.102);
    bg.rotation.y = side * 0.16;
    const browPts = [
      new THREE.Vector3(-side * 0.023, -0.001, 0.006),
      new THREE.Vector3(0, 0.0042, 0.011),
      new THREE.Vector3(side * 0.025, -0.0025, -0.001),
    ];
    bg.add(new THREE.Mesh(regGeo(createHairLockGeo(browPts, 0.0045, 0.0035, 6)), hairMainMat));
    head.add(bg);
    browGroups.push(bg);
  }

  // Refined sculpted compassionate mouth + gentle chin shadow
  const mouthGroup = new THREE.Group();
  mouthGroup.position.set(0, -0.024, 0.1);
  const mCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.026, 0.0008, -0.002),
    new THREE.Vector3(0, -0.0008, 0.0065),
    new THREE.Vector3(0.026, 0.0008, -0.002),
  ]);
  const mouthLine = new THREE.Mesh(regGeo(new THREE.TubeGeometry(mCurve, 10, 0.0034, 6, false)), lipMat);
  mouthGroup.add(mouthLine);
  head.add(mouthGroup);

  const chinShadow = new THREE.Mesh(regGeo(new THREE.SphereGeometry(0.012, 10, 6)), skinShadowMat);
  chinShadow.scale.set(1.22, 0.28, 0.52);
  chinShadow.position.set(0, -0.035, 0.1);
  head.add(chinShadow);

  // Carefully styled medium-length chestnut-ash hair (hugging crown snugly — ZERO top knobs!)
  const hairCapGeo = regGeo(new THREE.SphereGeometry(0.116, 24, 20));
  const hp = hairCapGeo.attributes.position;
  for (let i = 0; i < hp.count; i++) {
    let x = hp.getX(i);
    let y = hp.getY(i);
    let z = hp.getZ(i);
    y *= 1.15;
    if (z > 0.02 && y < 0.062) z *= 0.84;
    if (y < -0.008 && z > -0.02) y = -0.008;
    hp.setXYZ(i, x * 1.03, y + 0.049, z - 0.012);
  }
  hairCapGeo.computeVertexNormals();
  const hairCap = new THREE.Mesh(hairCapGeo, hairMainMat);
  hairCap.castShadow = true;
  head.add(hairCap);

  const eryndLocks: Array<{ pts: [number, number, number][]; w: number; th: number; silver?: boolean }> = [
    // Soft off-center parted front curtains framing calm intelligent forehead
    { pts: [[-0.008, 0.148, 0.038], [-0.048, 0.132, 0.098], [-0.094, 0.084, 0.104], [-0.116, 0.016, 0.078]], w: 0.026, th: 0.014, silver: true },
    { pts: [[0.012, 0.148, 0.038], [0.056, 0.129, 0.098], [0.098, 0.079, 0.102], [0.116, 0.012, 0.075]], w: 0.027, th: 0.014 },
    { pts: [[-0.022, 0.15, 0.02], [-0.076, 0.128, 0.07], [-0.114, 0.062, 0.064], [-0.118, -0.024, 0.044]], w: 0.025, th: 0.014 },
    { pts: [[0.026, 0.148, 0.02], [0.082, 0.124, 0.07], [0.114, 0.058, 0.062], [0.118, -0.026, 0.04]], w: 0.025, th: 0.014, silver: true },
    // Jaw-framing side waves
    { pts: [[-0.076, 0.12, -0.008], [-0.122, 0.058, 0.02], [-0.12, -0.028, 0.022], [-0.106, -0.098, 0.012]], w: 0.026, th: 0.014 },
    { pts: [[0.078, 0.12, -0.008], [0.122, 0.058, 0.018], [0.12, -0.028, 0.02], [0.106, -0.098, 0.01]], w: 0.026, th: 0.014 },
    // Smooth combed crown flow hugging head sphere tightly (NO protruding buns!)
    { pts: [[0.0, 0.145, 0.032], [0.0, 0.168, -0.026], [0.0, 0.148, -0.096], [0.0, 0.096, -0.138]], w: 0.038, th: 0.015 },
    { pts: [[-0.036, 0.142, 0.026], [-0.048, 0.162, -0.028], [-0.056, 0.138, -0.096], [-0.064, 0.086, -0.136]], w: 0.034, th: 0.014, silver: true },
    { pts: [[0.038, 0.142, 0.026], [0.052, 0.162, -0.028], [0.058, 0.138, -0.096], [0.066, 0.086, -0.135]], w: 0.034, th: 0.014 },
    // Layered medium-length waves curving elegantly down across collar
    { pts: [[0.0, 0.112, -0.066], [0.0, 0.032, -0.132], [0.0, -0.06, -0.132], [0.0, -0.142, -0.108]], w: 0.036, th: 0.016 },
    { pts: [[-0.048, 0.11, -0.062], [-0.058, 0.03, -0.124], [-0.062, -0.06, -0.124], [-0.066, -0.136, -0.098]], w: 0.032, th: 0.015 },
    { pts: [[0.048, 0.11, -0.062], [0.058, 0.03, -0.124], [0.062, -0.06, -0.124], [0.066, -0.136, -0.098]], w: 0.032, th: 0.015, silver: true },
    { pts: [[-0.082, 0.1, -0.04], [-0.106, 0.022, -0.088], [-0.112, -0.064, -0.086], [-0.11, -0.128, -0.066]], w: 0.028, th: 0.014 },
    { pts: [[0.082, 0.1, -0.04], [0.106, 0.022, -0.088], [0.112, -0.064, -0.086], [0.11, -0.128, -0.066]], w: 0.028, th: 0.014 },
  ];
  for (const lk of eryndLocks) {
    const geo = regGeo(
      createHairLockGeo(lk.pts.map(([x, y, z]) => new THREE.Vector3(x, y, z)), lk.w, lk.th, 9)
    );
    const m = new THREE.Mesh(geo, lk.silver ? hairStreakMat : hairMainMat);
    m.castShadow = true;
    head.add(m);
  }

  // === ARMS, SNUG PAULDRONS, VAMBRACES, SCULPTED HANDS & DAWN-CAGE LANTERN ===
  const makeArm = (side: -1 | 1) => {
    const clavicle = new THREE.Group();
    clavicle.position.set(side * 0.118, 0.21, 0);
    chest.add(clavicle);

    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.112, -0.015, 0);
    clavicle.add(shoulder);

    // Shoulder socket sphere closes any gap between torso and upper arm
    const shoulderJoint = new THREE.Mesh(regGeo(new THREE.SphereGeometry(0.062, 12, 10)), tunicDarkMat);
    shoulderJoint.position.set(side * 0.015, -0.015, 0);
    shoulder.add(shoulderJoint);

    // Sleek layered flared steel pauldron hugging shoulder cap cleanly
    const pauldron = new THREE.Mesh(
      regGeo(new THREE.SphereGeometry(0.098, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.56)),
      steelMat
    );
    pauldron.position.set(side * 0.018, 0.012, 0);
    pauldron.rotation.z = side * -0.34;
    pauldron.castShadow = true;
    shoulder.add(pauldron);

    const pTrim = new THREE.Mesh(regGeo(new THREE.TorusGeometry(0.092, 0.0085, 6, 20)), goldMat);
    pTrim.rotation.x = Math.PI / 2;
    pTrim.rotation.y = side * 0.3;
    pTrim.position.set(side * 0.018, -0.014, 0);
    shoulder.add(pTrim);

    const upperArm = new THREE.Mesh(regGeo(new THREE.CylinderGeometry(0.056, 0.048, 0.27, 12)), tunicDarkMat);
    upperArm.position.set(side * 0.022, -0.145, 0);
    upperArm.castShadow = true;
    shoulder.add(upperArm);

    const elbow = new THREE.Group();
    elbow.position.set(side * 0.022, -0.272, 0);
    shoulder.add(elbow);

    const elbowJoint = new THREE.Mesh(regGeo(new THREE.SphereGeometry(0.046, 10, 8)), tunicDarkMat);
    elbow.add(elbowJoint);

    const vambrace = new THREE.Mesh(regGeo(new THREE.CylinderGeometry(0.048, 0.039, 0.24, 12)), steelMat);
    vambrace.position.y = -0.125;
    vambrace.castShadow = true;
    elbow.add(vambrace);

    const cuff = new THREE.Mesh(regGeo(new THREE.TorusGeometry(0.042, 0.0065, 6, 16)), goldMat);
    cuff.rotation.x = Math.PI / 2;
    cuff.position.y = -0.22;
    elbow.add(cuff);

    const wrist = new THREE.Group();
    wrist.position.set(0, -0.252, 0);
    elbow.add(wrist);

    const hand = buildSculptedGloveHand(side, leatherMat, goldMat, regGeo);
    wrist.add(hand);

    return { clavicle, shoulder, elbow, wrist };
  };

  const leftArm = makeArm(1);
  const rightArm = makeArm(-1);

  const lantern = buildDawnCageLantern(
    goldMat,
    darkBronzeMat,
    lanternCoreMat,
    flameOuterMat,
    flameInnerMat,
    regGeo
  );
  lantern.handleGroup.position.set(0, -0.052, 0.01);
  leftArm.wrist.add(lantern.handleGroup);

  // === LEGS & SCULPTED BUCKLED KNEE BOOTS ===
  const makeLeg = (side: -1 | 1) => {
    const hip = new THREE.Group();
    hip.position.set(side * 0.098, -0.02, 0);
    hips.add(hip);

    const thigh = new THREE.Mesh(regGeo(new THREE.CylinderGeometry(0.072, 0.058, 0.42, 12)), tunicDarkMat);
    thigh.position.y = -0.21;
    thigh.castShadow = true;
    hip.add(thigh);

    const knee = new THREE.Group();
    knee.position.set(0, -0.43, 0);
    hip.add(knee);

    const kneeGuard = new THREE.Mesh(regGeo(new THREE.SphereGeometry(0.05, 12, 10)), steelMat);
    kneeGuard.scale.set(0.95, 1.0, 0.65);
    kneeGuard.position.set(0, 0, 0.04);
    knee.add(kneeGuard);

    const calf = new THREE.Mesh(regGeo(new THREE.CylinderGeometry(0.06, 0.047, 0.42, 12)), leatherMat);
    calf.position.y = -0.22;
    calf.castShadow = true;
    knee.add(calf);

    const bootCuff = new THREE.Mesh(regGeo(new THREE.CylinderGeometry(0.068, 0.062, 0.068, 12)), leatherMat);
    bootCuff.position.y = -0.058;
    knee.add(bootCuff);

    const bootBuckle = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.032, 0.022, 0.014)), goldMat);
    bootBuckle.position.set(side * 0.056, -0.058, 0.024);
    knee.add(bootBuckle);

    const ankle = new THREE.Group();
    ankle.position.set(0, -0.44, 0);
    knee.add(ankle);

    // Sculpted arched boot vamp + steel toe cap + sole heel (NO flat brick feet!)
    const vamp = new THREE.Mesh(regGeo(new THREE.CapsuleGeometry(0.046, 0.14, 6, 10)), leatherMat);
    vamp.rotation.x = Math.PI / 2;
    vamp.scale.set(1.06, 1.0, 0.72);
    vamp.position.set(0, -0.016, 0.048);
    vamp.castShadow = true;
    ankle.add(vamp);

    const sole = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.098, 0.024, 0.225)), darkBronzeMat);
    sole.position.set(0, -0.046, 0.046);
    ankle.add(sole);

    const toeCap = new THREE.Mesh(regGeo(new THREE.SphereGeometry(0.044, 12, 10)), steelMat);
    toeCap.scale.set(1.02, 0.62, 1.05);
    toeCap.position.set(0, -0.026, 0.132);
    ankle.add(toeCap);

    return { hip, knee, ankle };
  };

  const leftLeg = makeLeg(1);
  const rightLeg = makeLeg(-1);

  // Subtle refined corruption wisps (slender vertical embers instead of bulky gray diamonds!)
  const auraWisps: Array<{ mesh: THREE.Mesh; baseAngle: number; speed: number; radius: number; baseY: number }> = [];
  for (let i = 0; i < 12; i++) {
    const isGold = i % 2 === 0;
    const wm = new THREE.Mesh(
      regGeo(new THREE.OctahedronGeometry(isGold ? 0.014 : 0.026, 0)),
      isGold ? auraGoldMat : auraWispMat
    );
    wm.scale.set(0.45, 2.2, 0.45);
    root.add(wm);
    auraWisps.push({
      mesh: wm,
      baseAngle: (i / 12) * Math.PI * 2,
      speed: 0.7 + (i % 4) * 0.22,
      radius: 0.3 + (i % 3) * 0.14,
      baseY: 0.28 + (i % 5) * 0.28,
    });
  }

  // === 5 MAGIC VISUAL IDENTITY FOUNDATIONS ===
  const magicGroup = new THREE.Group();
  magicGroup.name = 'erynd_magic_vfx';
  root.add(magicGroup);

  const magicPrimaryMat = regMat(
    new THREE.MeshBasicMaterial({
      color: 0xffeba8,
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    })
  );
  const magicAccentMat = regMat(
    new THREE.MeshBasicMaterial({
      color: 0xfff8e2,
      transparent: true,
      opacity: 0.62,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    })
  );
  const magicDarkMat = regMat(
    new THREE.MeshBasicMaterial({
      color: 0x16101c,
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );

  // 1. Healing
  const healingVfx = new THREE.Group();
  const healMotes: THREE.Mesh[] = [];
  for (let i = 0; i < 18; i++) {
    const mote = new THREE.Mesh(regGeo(new THREE.OctahedronGeometry(0.019, 0)), magicAccentMat);
    mote.scale.set(0.55, 1.8, 0.55);
    healingVfx.add(mote);
    healMotes.push(mote);
  }
  const runeFloorMat = regMat(
    new THREE.MeshBasicMaterial({
      map: eTex.runeRing,
      color: 0xffe8a3,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    })
  );
  const healBaseRing = new THREE.Mesh(regGeo(new THREE.PlaneGeometry(1.5, 1.5)), runeFloorMat);
  healBaseRing.rotation.x = -Math.PI / 2;
  healBaseRing.position.y = 0.02;
  healingVfx.add(healBaseRing);
  magicGroup.add(healingVfx);

  // 2. Sanctuary
  const sanctuaryVfx = new THREE.Group();
  const sanctFloor = new THREE.Mesh(regGeo(new THREE.PlaneGeometry(2.65, 2.65)), runeFloorMat);
  sanctFloor.rotation.x = -Math.PI / 2;
  sanctFloor.position.y = 0.025;
  sanctuaryVfx.add(sanctFloor);

  const sanctDomeMat = regMat(
    new THREE.MeshBasicMaterial({
      color: 0xffe7a8,
      transparent: true,
      opacity: 0.14,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    })
  );
  const sanctDome = new THREE.Mesh(
    regGeo(new THREE.SphereGeometry(1.26, 28, 18, 0, Math.PI * 2, 0, Math.PI * 0.52)),
    sanctDomeMat
  );
  sanctuaryVfx.add(sanctDome);

  const sanctRim = new THREE.Mesh(regGeo(new THREE.TorusGeometry(1.26, 0.016, 8, 48)), magicPrimaryMat);
  sanctRim.rotation.x = Math.PI / 2;
  sanctRim.position.y = 0.03;
  sanctuaryVfx.add(sanctRim);

  const sanctMidRing = new THREE.Mesh(regGeo(new THREE.TorusGeometry(1.16, 0.009, 6, 48)), magicAccentMat);
  sanctMidRing.rotation.x = Math.PI / 2;
  sanctMidRing.position.y = 0.65;
  sanctuaryVfx.add(sanctMidRing);
  magicGroup.add(sanctuaryVfx);

  // 3. Life Thread
  const threadVfx = new THREE.Group();
  const threadConfigs = [
    new THREE.Vector3(-1.2, 1.08, 0.72),
    new THREE.Vector3(1.15, 0.96, 0.85),
  ];
  const threadOrbs: THREE.Mesh[] = [];
  for (const end of threadConfigs) {
    const mid = new THREE.Vector3(end.x * 0.45, 1.55, end.z * 0.52);
    const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(0, 1.18, 0.18), mid, end]);
    threadVfx.add(new THREE.Mesh(regGeo(new THREE.TubeGeometry(curve, 24, 0.01, 6, false)), magicPrimaryMat));
    threadVfx.add(new THREE.Mesh(regGeo(new THREE.TubeGeometry(curve, 24, 0.004, 5, false)), magicAccentMat));
    const anchor = new THREE.Mesh(regGeo(new THREE.SphereGeometry(0.068, 12, 12)), magicAccentMat);
    anchor.position.copy(end);
    threadVfx.add(anchor);
    threadOrbs.push(anchor);
  }
  magicGroup.add(threadVfx);

  // 4. Purification
  const purifyVfx = new THREE.Group();
  const purifyRings: THREE.Mesh[] = [];
  for (let i = 0; i < 3; i++) {
    const r = new THREE.Mesh(regGeo(new THREE.TorusGeometry(0.85, 0.016, 8, 42)), magicPrimaryMat);
    r.rotation.x = Math.PI / 2;
    purifyVfx.add(r);
    purifyRings.push(r);
  }
  const purifyRune = new THREE.Mesh(regGeo(new THREE.PlaneGeometry(2.15, 2.15)), runeFloorMat);
  purifyRune.rotation.x = -Math.PI / 2;
  purifyRune.position.y = 0.025;
  purifyVfx.add(purifyRune);
  magicGroup.add(purifyVfx);

  // 5. Resurrection
  const reviveVfx = new THREE.Group();
  const revivePillarMat = regMat(
    new THREE.MeshBasicMaterial({
      color: 0xffe8a6,
      transparent: true,
      opacity: 0.24,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    })
  );
  const revivePillar = new THREE.Mesh(
    regGeo(new THREE.CylinderGeometry(0.62, 0.88, 3.6, 28, 1, true)),
    revivePillarMat
  );
  revivePillar.position.y = 1.8;
  reviveVfx.add(revivePillar);

  const reviveDarkCore = new THREE.Mesh(
    regGeo(new THREE.CylinderGeometry(0.28, 0.42, 3.5, 20, 1, true)),
    magicDarkMat
  );
  reviveDarkCore.position.y = 1.75;
  reviveVfx.add(reviveDarkCore);

  const reviveHaloA = new THREE.Mesh(regGeo(new THREE.TorusGeometry(0.82, 0.016, 8, 42)), magicPrimaryMat);
  reviveHaloA.position.y = 1.98;
  reviveVfx.add(reviveHaloA);

  const reviveHaloB = new THREE.Mesh(regGeo(new THREE.TorusGeometry(1.05, 0.012, 8, 42)), magicAccentMat);
  reviveHaloB.rotation.x = Math.PI / 2;
  reviveHaloB.position.y = 0.08;
  reviveVfx.add(reviveHaloB);

  const reviveFloor = new THREE.Mesh(regGeo(new THREE.PlaneGeometry(2.5, 2.5)), runeFloorMat);
  reviveFloor.rotation.x = -Math.PI / 2;
  reviveFloor.position.y = 0.025;
  reviveVfx.add(reviveFloor);
  magicGroup.add(reviveVfx);

  // === STATE & ANIMATION ===
  let form: EryndForm = 'original';
  let corruptionAmt = 0;
  let lastTexCorrupt = false;
  let targetPose: EryndPose = 'idle';
  let curPoseSample: EryndPoseSample = sampleEryndPose('idle', 0, 'original');
  let targetExpr: EryndExpression = 'gentle';
  let curExpr: EryndExpressionParams = sampleEryndExpression('gentle');
  let magic: EryndMagic = 'none';
  const _invQ = new THREE.Quaternion();
  const _parentQ = new THREE.Quaternion();

  const applyFormVisuals = (c: number, time: number, auraPower: number, lanternPower: number) => {
    const useCorruptTex = c > 0.35;
    if (useCorruptTex !== lastTexCorrupt) {
      lastTexCorrupt = useCorruptTex;
      skinMat.map = useCorruptTex ? eTex.skinCorruptAlbedo : eTex.skinClean;
      skinMat.needsUpdate = true;
      ivoryMat.map = useCorruptTex ? eTex.cloakCorruptAlbedo : eTex.cloakClean;
      ivoryMat.needsUpdate = true;
    }

    skinMat.emissiveIntensity = c * (0.48 + Math.sin(time * 3.8) * 0.14);

    // Keep upper cloak unmistakably ivory-gold while lower hem turns blackened-ash via cloakCorruptAlbedo!
    ivoryMat.color.setRGB(
      THREE.MathUtils.lerp(1.0, 0.88, c),
      THREE.MathUtils.lerp(1.0, 0.85, c),
      THREE.MathUtils.lerp(1.0, 0.82, c)
    );
    ivoryMat.emissiveIntensity = c * (0.72 + Math.sin(time * 4.2) * 0.16);

    ivoryLiningMat.color.setRGB(
      THREE.MathUtils.lerp(0.86, 0.24, c),
      THREE.MathUtils.lerp(0.82, 0.21, c),
      THREE.MathUtils.lerp(0.75, 0.23, c)
    );
    ivoryLiningMat.emissiveIntensity = c * 0.45;

    steelMat.color.setRGB(
      THREE.MathUtils.lerp(0.48, 0.16, c),
      THREE.MathUtils.lerp(0.51, 0.15, c),
      THREE.MathUtils.lerp(0.57, 0.19, c)
    );
    steelMat.emissiveIntensity = c * 0.78;

    // Gentle sage eyes transform into haunting luminous molten-gold Abyssal eyes!
    irisMat.color.setRGB(
      THREE.MathUtils.lerp(0.43, 0.96, c),
      THREE.MathUtils.lerp(0.64, 0.7, c),
      THREE.MathUtils.lerp(0.62, 0.16, c)
    );
    irisMat.emissive.setRGB(
      THREE.MathUtils.lerp(0.14, 0.78, c),
      THREE.MathUtils.lerp(0.26, 0.48, c),
      THREE.MathUtils.lerp(0.25, 0.05, c)
    );
    irisMat.emissiveIntensity = THREE.MathUtils.lerp(0.35, 1.4, c);

    scleraMat.color.setRGB(
      THREE.MathUtils.lerp(0.94, 0.66, c),
      THREE.MathUtils.lerp(0.92, 0.61, c),
      THREE.MathUtils.lerp(0.88, 0.56, c)
    );

    lanternCoreMat.color.setRGB(
      THREE.MathUtils.lerp(1.0, 0.22, c),
      THREE.MathUtils.lerp(0.95, 0.16, c),
      THREE.MathUtils.lerp(0.83, 0.18, c)
    );
    lanternCoreMat.emissive.setRGB(
      THREE.MathUtils.lerp(1.0, 0.88, c),
      THREE.MathUtils.lerp(0.84, 0.62, c),
      THREE.MathUtils.lerp(0.49, 0.14, c)
    );
    lanternCoreMat.emissiveIntensity = (0.65 + lanternPower * 0.35) * THREE.MathUtils.lerp(1.0, 1.15, c);

    flameOuterMat.color.setRGB(
      THREE.MathUtils.lerp(1.0, 0.88, c),
      THREE.MathUtils.lerp(0.87, 0.62, c),
      THREE.MathUtils.lerp(0.54, 0.14, c)
    );
    flameInnerMat.color.setRGB(
      THREE.MathUtils.lerp(1.0, 0.09, c),
      THREE.MathUtils.lerp(0.98, 0.06, c),
      THREE.MathUtils.lerp(0.94, 0.1, c)
    );
    lantern.relicLight.color.setRGB(
      THREE.MathUtils.lerp(1.0, 0.92, c),
      THREE.MathUtils.lerp(0.88, 0.66, c),
      THREE.MathUtils.lerp(0.61, 0.2, c)
    );
    lantern.relicLight.intensity = 0.78 * lanternPower;

    auraWispMat.opacity = c * Math.min(0.48, auraPower * 0.38);
    auraGoldMat.opacity = c * Math.min(0.72, auraPower * 0.56);
    for (const w of auraWisps) {
      const a = w.baseAngle + time * w.speed;
      const rise = ((time * 0.38 + w.baseAngle) % 1) * 1.45;
      w.mesh.position.set(
        Math.cos(a) * (w.radius + Math.sin(time * 2.5 + w.baseAngle) * 0.05),
        0.16 + ((w.baseY + rise) % 1.65),
        Math.sin(a) * (w.radius * 0.85)
      );
      w.mesh.rotation.y = a;
      w.mesh.visible = c > 0.04;
    }

    magicPrimaryMat.color.setRGB(
      THREE.MathUtils.lerp(1.0, 0.92, c),
      THREE.MathUtils.lerp(0.92, 0.68, c),
      THREE.MathUtils.lerp(0.66, 0.18, c)
    );
    magicAccentMat.color.setRGB(
      THREE.MathUtils.lerp(1.0, 0.96, c),
      THREE.MathUtils.lerp(0.97, 0.8, c),
      THREE.MathUtils.lerp(0.88, 0.36, c)
    );
    runeFloorMat.color.setRGB(
      THREE.MathUtils.lerp(1.0, 0.92, c),
      THREE.MathUtils.lerp(0.91, 0.68, c),
      THREE.MathUtils.lerp(0.64, 0.18, c)
    );
    sanctDomeMat.color.setRGB(
      THREE.MathUtils.lerp(1.0, 0.18, c),
      THREE.MathUtils.lerp(0.91, 0.13, c),
      THREE.MathUtils.lerp(0.66, 0.14, c)
    );
    sanctDomeMat.blending = c > 0.5 ? THREE.NormalBlending : THREE.AdditiveBlending;
    sanctDomeMat.opacity = THREE.MathUtils.lerp(0.14, 0.24, c);
    revivePillarMat.color.setRGB(
      THREE.MathUtils.lerp(1.0, 0.88, c),
      THREE.MathUtils.lerp(0.91, 0.64, c),
      THREE.MathUtils.lerp(0.65, 0.16, c)
    );
    magicDarkMat.opacity = c * 0.64;
  };

  const updateMagic = (time: number) => {
    healingVfx.visible = magic === 'healing';
    sanctuaryVfx.visible = magic === 'sanctuary';
    threadVfx.visible = magic === 'life_thread';
    purifyVfx.visible = magic === 'purification';
    reviveVfx.visible = magic === 'resurrection';

    if (magic === 'healing') {
      healBaseRing.rotation.z = time * 0.38;
      for (let i = 0; i < healMotes.length; i++) {
        const t = (time * 0.42 + i / healMotes.length) % 1;
        const a = t * Math.PI * 3.5 + i * 1.1;
        const r = 0.28 + Math.sin(t * Math.PI) * 0.34;
        healMotes[i].position.set(Math.cos(a) * r, 0.16 + t * 1.65, Math.sin(a) * r);
        healMotes[i].rotation.set(0, time * 1.8, 0);
        healMotes[i].scale.set(0.55, 1.8 * (Math.sin(t * Math.PI) + 0.15), 0.55);
      }
    } else if (magic === 'sanctuary') {
      sanctFloor.rotation.z = -time * 0.25;
      sanctMidRing.rotation.z = time * 0.45;
      sanctMidRing.position.y = 0.68 + Math.sin(time * 1.9) * 0.22;
      sanctDome.scale.setScalar(1 + Math.sin(time * 2.2) * 0.018);
    } else if (magic === 'life_thread') {
      for (let i = 0; i < threadOrbs.length; i++) {
        threadOrbs[i].scale.setScalar(0.9 + Math.sin(time * 3.6 + i * 1.8) * 0.24);
      }
    } else if (magic === 'purification') {
      purifyRune.rotation.z = time * 0.55;
      for (let i = 0; i < purifyRings.length; i++) {
        const t = (time * 0.62 + i / purifyRings.length) % 1;
        purifyRings[i].position.y = 0.08 + t * 1.85;
        purifyRings[i].scale.setScalar(0.55 + t * 0.92);
      }
    } else if (magic === 'resurrection') {
      reviveFloor.rotation.z = time * 0.42;
      reviveHaloA.rotation.x = Math.PI * 0.28 + Math.sin(time * 1.3) * 0.22;
      reviveHaloA.rotation.y = time * 0.9;
      reviveHaloB.rotation.z = -time * 0.65;
      revivePillar.scale.set(1 + Math.sin(time * 3.2) * 0.05, 1, 1 + Math.sin(time * 3.2) * 0.05);
    }
  };

  const applySample = (s: EryndPoseSample, ex: EryndExpressionParams, time: number) => {
    hips.position.set(s.hipsPosX, s.hipsPosY, s.hipsPosZ);
    hips.rotation.set(s.hipsRot.x, s.hipsRot.y, s.hipsRot.z);
    spine.rotation.set(s.spineRot.x, s.spineRot.y, s.spineRot.z);
    chest.rotation.set(s.chestRot.x, s.chestRot.y, s.chestRot.z);
    neck.rotation.set(s.neckRot.x, s.neckRot.y, s.neckRot.z);
    head.rotation.set(s.headRot.x + ex.headBiasX, s.headRot.y, s.headRot.z + ex.headBiasZ);

    leftArm.clavicle.rotation.set(s.leftClavicleRot.x, s.leftClavicleRot.y, s.leftClavicleRot.z);
    leftArm.shoulder.rotation.set(s.leftShoulderRot.x, s.leftShoulderRot.y, s.leftShoulderRot.z);
    leftArm.elbow.rotation.set(s.leftElbowRot.x, s.leftElbowRot.y, s.leftElbowRot.z);
    leftArm.wrist.rotation.set(s.leftWristRot.x, s.leftWristRot.y, s.leftWristRot.z);

    rightArm.clavicle.rotation.set(s.rightClavicleRot.x, s.rightClavicleRot.y, s.rightClavicleRot.z);
    rightArm.shoulder.rotation.set(s.rightShoulderRot.x, s.rightShoulderRot.y, s.rightShoulderRot.z);
    rightArm.elbow.rotation.set(s.rightElbowRot.x, s.rightElbowRot.y, s.rightElbowRot.z);
    rightArm.wrist.rotation.set(s.rightWristRot.x, s.rightWristRot.y, s.rightWristRot.z);

    leftLeg.hip.rotation.set(s.leftHipRot.x, s.leftHipRot.y, s.leftHipRot.z);
    leftLeg.knee.rotation.set(s.leftKneeRot.x, s.leftKneeRot.y, s.leftKneeRot.z);
    leftLeg.ankle.rotation.set(s.leftAnkleRot.x, s.leftAnkleRot.y, s.leftAnkleRot.z);

    rightLeg.hip.rotation.set(s.rightHipRot.x, s.rightHipRot.y, s.rightHipRot.z);
    rightLeg.knee.rotation.set(s.rightKneeRot.x, s.rightKneeRot.y, s.rightKneeRot.z);
    rightLeg.ankle.rotation.set(s.rightAnkleRot.x, s.rightAnkleRot.y, s.rightAnkleRot.z);

    // Subtle organic drape (stays grounded close to body during idle, billows during walk/run!)
    cloakBackLeft.rotation.set(s.cloakBillow * 0.65 + Math.sin(time * 2.1) * 0.025, 0, s.cloakBackSpread * 0.34);
    cloakBackRight.rotation.set(s.cloakBillow * 0.65 + Math.sin(time * 2.1 + 0.5) * 0.025, 0, -s.cloakBackSpread * 0.34);

    // Gravity-compensated lantern hang so it ALWAYS dangles straight down realistically!
    lantern.handleGroup.updateWorldMatrix(true, false);
    lantern.handleGroup.getWorldQuaternion(_parentQ);
    _invQ.copy(_parentQ).invert();
    lantern.hangPivot.quaternion.copy(_invQ);
    lantern.hangPivot.rotateX(s.lanternSwayX);
    lantern.hangPivot.rotateZ(s.lanternSwayZ);

    const flicker = 1 + Math.sin(time * 9.5) * 0.08 + Math.sin(time * 17.2) * 0.04;
    lantern.flameOuter.scale.set(0.85 * flicker, 1.58 * flicker, 0.85 * flicker);
    lantern.haloRing.rotation.x = Math.PI * 0.35 + time * 0.9;
    lantern.haloRing.rotation.y = time * 1.15;
    lantern.haloRing.visible = s.lanternGlow > 1.2 || magic !== 'none';

    // Curved brows & lids expressions
    const blinkCycle = (time * 0.28 + 0.4) % 1;
    const blink = blinkCycle > 0.972 ? Math.sin(((blinkCycle - 0.972) / 0.028) * Math.PI) : 0;
    browGroups[0].position.y = 0.072 + ex.browRightY;
    browGroups[0].rotation.z = ex.browRightTilt;
    browGroups[1].position.y = 0.072 + ex.browLeftY;
    browGroups[1].rotation.z = ex.browLeftTilt;
    for (const u of upperLidGroups) u.position.y = -ex.upperLidDrop - blink * 0.011;
    for (const l of lowerLidGroups) l.position.y = ex.lowerLidLift + blink * 0.004;
    for (const ir of irisMeshes) ir.scale.set(ex.eyeFocusScale, 1, ex.eyeFocusScale);
    mouthGroup.position.y = -0.025 + ex.mouthCurve * 0.45;
    mouthGroup.scale.y = 1 + ex.mouthOpen * 45;
  };

  const updateAnimation = (time: number, dt: number) => {
    const safeDt = Math.min(Math.max(dt, 0), 0.1);
    const blendK = 1 - Math.exp(-safeDt * 8.0);
    const targetC = form === 'corrupted' ? 1 : 0;
    corruptionAmt += (targetC - corruptionAmt) * (1 - Math.exp(-safeDt * 3.8));

    curPoseSample = lerpEryndPose(curPoseSample, sampleEryndPose(targetPose, time, form), blendK);
    curExpr = lerpEryndExpression(curExpr, sampleEryndExpression(targetExpr), blendK);

    applySample(curPoseSample, curExpr, time);
    applyFormVisuals(corruptionAmt, time, curPoseSample.auraIntensity, curPoseSample.lanternGlow);
    updateMagic(time);
  };

  updateAnimation(0.2, 0.016);

  return {
    root,
    bodyPivot,
    joints: {
      hips,
      spine,
      chest,
      neck,
      head,
      leftClavicle: leftArm.clavicle,
      leftShoulder: leftArm.shoulder,
      leftElbow: leftArm.elbow,
      leftWrist: leftArm.wrist,
      rightClavicle: rightArm.clavicle,
      rightShoulder: rightArm.shoulder,
      rightElbow: rightArm.elbow,
      rightWrist: rightArm.wrist,
      leftHip: leftLeg.hip,
      leftKnee: leftLeg.knee,
      leftAnkle: leftLeg.ankle,
      rightHip: rightLeg.hip,
      rightKnee: rightLeg.knee,
      rightAnkle: rightLeg.ankle,
      cloakBackLeft,
      cloakBackRight,
      lanternPivot: lantern.hangPivot,
    },
    magicGroup,
    getForm: () => form,
    setForm: (f, instant) => {
      form = f;
      if (instant) {
        corruptionAmt = f === 'corrupted' ? 1 : 0;
        applyFormVisuals(corruptionAmt, 0.2, curPoseSample.auraIntensity, curPoseSample.lanternGlow);
      }
    },
    getPose: () => targetPose,
    setPose: (p, instant) => {
      targetPose = p;
      if (instant) {
        curPoseSample = sampleEryndPose(p, 0.2, form);
        applySample(curPoseSample, curExpr, 0.2);
      }
    },
    getExpression: () => targetExpr,
    setExpression: (ex, instant) => {
      targetExpr = ex;
      if (instant) {
        curExpr = sampleEryndExpression(ex);
        applySample(curPoseSample, curExpr, 0.2);
      }
    },
    getMagic: () => magic,
    setMagic: (m) => {
      magic = m;
      updateMagic(0.2);
    },
    updateAnimation,
    getJointNames: () => [
      'hips', 'spine', 'chest', 'neck', 'head',
      'leftClavicle', 'leftShoulder', 'leftElbow', 'leftWrist',
      'rightClavicle', 'rightShoulder', 'rightElbow', 'rightWrist',
      'leftHip', 'leftKnee', 'leftAnkle',
      'rightHip', 'rightKnee', 'rightAnkle',
      'cloakBackLeft', 'cloakBackRight', 'lanternPivot',
    ],
    getStats: () => {
      let meshes = 0;
      let triangles = 0;
      root.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          meshes += 1;
          const g = (obj as THREE.Mesh).geometry;
          triangles += g.index ? g.index.count / 3 : (g.attributes.position?.count ?? 0) / 3;
        }
      });
      return { meshes, triangles: Math.round(triangles) };
    },
    dispose: () => {
      for (const g of geos) g.dispose();
      for (const m of matsToDispose) m.dispose();
      eTex.dispose();
    },
  };
}
