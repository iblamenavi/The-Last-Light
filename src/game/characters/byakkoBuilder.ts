import * as THREE from 'three';
import {
  buildSculptedHairLockGeo,
  buildSpectralWing,
  buildTaperedLimbGeo,
  createMagicCircleTexture,
  createSoftGlowTexture,
  makeCanvas,
} from './humanoidCommon';
import {
  type ByakkoExpression,
  type ByakkoExpressionParams,
  type ByakkoMagic,
  type ByakkoPose,
  type ByakkoPoseSample,
  type ByakkoStage,
  getByakkoStageLevel,
  lerpByakkoExpression,
  lerpByakkoPose,
  sampleByakkoExpression,
  sampleByakkoPose,
} from './byakkoPoses';
import { applyTriplet, createTrackedResources, mulberry32, type HeroRig } from './types';

export type ByakkoRig = HeroRig<ByakkoPose, ByakkoExpression, ByakkoStage, ByakkoMagic>;

interface TigerFurPBR {
  albedo: THREE.CanvasTexture;
  emissive: THREE.CanvasTexture;
  bump: THREE.CanvasTexture;
  roughness: THREE.CanvasTexture;
}

/**
 * Generates PURE WHITE tiger fur PBR maps (albedo + 3-layer glowing emissive + bump + roughness)
 * with BROAD, BOLD, CURVED, TAPERED, forked asymmetrical icy-blue organic Bengal stripes
 * and warm/cool-grey directional fur shading (NEVER black fur, NEVER blown-out flat white!).
 */
function createWhiteTigerFurPBR(): TigerFurPBR {
  const w = 1024;
  const h = 512;
  const rand = mulberry32(77213);

  const [ac, ax] = makeCanvas(w, h);
  const [ec, ex] = makeCanvas(w, h);
  const [bc, bx] = makeCanvas(w, h);
  const [rc, rx] = makeCanvas(w, h);

  // Calibrated pure-white fur base with subtle cool-silver volume tone so ACES highlights stay sculptural
  const baseGrad = ax.createLinearGradient(0, 0, w, 0);
  baseGrad.addColorStop(0.0, '#c8d3e3'); // Soft dorsal/seam edge wrap
  baseGrad.addColorStop(0.18, '#e3eaf3');
  baseGrad.addColorStop(0.5, '#ecf1f7'); // Crisp pure-white flanks
  baseGrad.addColorStop(0.82, '#e3eaf3');
  baseGrad.addColorStop(1.0, '#c8d3e3');
  ax.fillStyle = baseGrad;
  ax.fillRect(0, 0, w, h);

  // Soft vertical AO darkening toward rump/haunch creases & neck underside
  const vAO = ax.createLinearGradient(0, 0, 0, h);
  vAO.addColorStop(0.0, 'rgba(130, 146, 170, 0.22)');
  vAO.addColorStop(0.16, 'rgba(130, 146, 170, 0.0)');
  vAO.addColorStop(0.82, 'rgba(130, 146, 170, 0.0)');
  vAO.addColorStop(1.0, 'rgba(130, 146, 170, 0.20)');
  ax.fillStyle = vAO;
  ax.fillRect(0, 0, w, h);

  ex.fillStyle = '#000000';
  ex.fillRect(0, 0, w, h);
  bx.fillStyle = '#7e7e7e';
  bx.fillRect(0, 0, w, h);
  // Matte soft fur roughness (~0.88)
  rx.fillStyle = '#e0e0e0';
  rx.fillRect(0, 0, w, h);

  // Layered silky directional white fur tufts with warm/cool grey shadow variation
  for (let i = 0; i < 6800; i++) {
    const x = rand() * w;
    const y = rand() * h;
    const len = 10 + rand() * 24;
    const sway = (rand() - 0.5) * 6;
    const shade = rand();
    ax.strokeStyle =
      shade > 0.68
        ? 'rgba(255,255,255,0.78)'
        : shade > 0.36
        ? 'rgba(218,228,242,0.56)'
        : shade > 0.14
        ? 'rgba(182,196,216,0.44)'
        : 'rgba(154,168,190,0.34)';
    ax.lineWidth = 1.1 + rand() * 1.4;
    ax.beginPath();
    ax.moveTo(x, y);
    ax.quadraticCurveTo(x + sway * 0.5, y + len * 0.5, x + sway, y + len);
    ax.stroke();

    bx.strokeStyle = shade > 0.5 ? 'rgba(222,222,222,0.42)' : 'rgba(54,54,54,0.42)';
    bx.lineWidth = 1.0 + rand() * 1.0;
    bx.beginPath();
    bx.moveTo(x, y);
    bx.lineTo(x + sway, y + len);
    bx.stroke();

    // Gentle fur sheen variation along tufts
    if (i % 3 === 0) {
      rx.strokeStyle = shade > 0.5 ? 'rgba(235,235,235,0.28)' : 'rgba(188,188,188,0.28)';
      rx.lineWidth = 1.8;
      rx.beginPath();
      rx.moveTo(x, y);
      rx.lineTo(x + sway, y + len);
      rx.stroke();
    }
  }

  // Helper to trace a BOLD, CURVED, TAPERED organic tiger flame-stripe polygon
  const traceOrganicStripe = (
    ctx: CanvasRenderingContext2D,
    x0: number,
    y0: number,
    length: number,
    maxW: number,
    curve1: number,
    curve2: number,
    bulgePos: number
  ) => {
    const steps = 12;
    const upperPts: [number, number][] = [];
    const lowerPts: [number, number][] = [];

    for (let s = 0; s <= steps; s++) {
      const t = s / steps;
      const x = x0 + length * t;
      const cy =
        y0 +
        Math.sin(t * Math.PI) * curve1 +
        Math.sin(t * Math.PI * 2) * curve2;
      // Plump tapered organic envelope (pointed tip at both ends, bold swollen belly)
      const env =
        Math.pow(Math.max(0, Math.sin(t * Math.PI)), 0.72) *
        (0.84 + 0.34 * Math.exp(-Math.pow((t - bulgePos) / 0.24, 2)));
      const half = Math.max(0.8, maxW * 0.5 * env);
      upperPts.push([x, cy - half]);
      lowerPts.push([x, cy + half]);
    }

    ctx.beginPath();
    ctx.moveTo(upperPts[0][0], upperPts[0][1]);
    for (let s = 1; s < upperPts.length; s++) {
      ctx.lineTo(upperPts[s][0], upperPts[s][1]);
    }
    for (let s = lowerPts.length - 1; s >= 0; s--) {
      ctx.lineTo(lowerPts[s][0], lowerPts[s][1]);
    }
    ctx.closePath();
    ctx.fill();
  };

  // Paint one organic Bengal stripe across albedo, 3-layer emissive halo, bump groove & glossy roughness
  const paintTigerStripe = (
    x0: number,
    y0: number,
    length: number,
    maxW: number,
    curve1: number,
    curve2: number,
    bulgePos: number
  ) => {
    // 1. Soft blue bounce spill onto adjacent white fur in albedo
    ax.save();
    ax.shadowColor = 'rgba(42, 128, 232, 0.55)';
    ax.shadowBlur = 16;
    ax.fillStyle = '#204d94'; // Deep slate-blue organic border for crisp contrast on white fur
    traceOrganicStripe(ax, x0, y0, length, maxW, curve1, curve2, bulgePos);
    ax.restore();

    // 2. Rich icy-blue stripe body
    ax.fillStyle = '#2a84e8';
    traceOrganicStripe(ax, x0 + length * 0.04, y0, length * 0.92, maxW * 0.72, curve1, curve2, bulgePos);

    // 3. Luminous cyan-white stripe spine
    ax.fillStyle = 'rgba(182, 238, 255, 0.88)';
    traceOrganicStripe(ax, x0 + length * 0.1, y0, length * 0.76, maxW * 0.34, curve1, curve2, bulgePos);

    // 4. Three-layer emissive glow: wide soft blue outer halo -> icy-blue body -> crisp cyan-white core
    ex.save();
    ex.shadowColor = '#1c86ff';
    ex.shadowBlur = 24;
    ex.fillStyle = 'rgba(34, 134, 255, 0.42)';
    traceOrganicStripe(ex, x0, y0, length, maxW * 1.15, curve1, curve2, bulgePos);
    ex.restore();

    ex.fillStyle = '#2aa0ff';
    traceOrganicStripe(ex, x0 + length * 0.04, y0, length * 0.92, maxW * 0.78, curve1, curve2, bulgePos);

    ex.fillStyle = '#e0fbff';
    traceOrganicStripe(ex, x0 + length * 0.1, y0, length * 0.76, maxW * 0.36, curve1, curve2, bulgePos);

    // 5. Subtle tactile fur parting/thickness along stripe center
    bx.fillStyle = 'rgba(98, 98, 98, 0.45)';
    traceOrganicStripe(bx, x0, y0, length, maxW * 1.02, curve1, curve2, bulgePos);
    bx.fillStyle = 'rgba(178, 178, 178, 0.36)';
    traceOrganicStripe(bx, x0 + length * 0.1, y0, length * 0.76, maxW * 0.34, curve1, curve2, bulgePos);

    // 6. Charged glossy sheen on stripe cores (roughness ~0.34 vs matte fur ~0.88)
    rx.fillStyle = '#5c5c5c';
    traceOrganicStripe(rx, x0 + length * 0.04, y0, length * 0.92, maxW * 0.74, curve1, curve2, bulgePos);
  };

  // Paint 11 sleek bold curved asymmetrical primary flank stripes with clean pure-white gaps!
  const stripeCount = 11;
  for (let i = 0; i < stripeCount; i++) {
    const yBase = ((i + 0.5) / stripeCount) * h + (rand() - 0.5) * 14;
    const width = 15 + rand() * 14; // Sleek bold stripes with crisp white breathing room
    const c1 = (rand() - 0.5) * 44;
    const c2 = (rand() - 0.5) * 16;
    const bulge = 0.28 + rand() * 0.4;

    // Left flank band sweeping gracefully downward & back
    const lenL = 260 + rand() * 210;
    const xL = 30 + rand() * 105;
    paintTigerStripe(xL, yBase, lenL, width, c1, c2, bulge);

    // Forked secondary branch sprouting naturally off ~55% of stripes
    if (rand() > 0.42) {
      const fLen = 105 + rand() * 125;
      paintTigerStripe(
        xL + lenL * (0.3 + rand() * 0.2),
        yBase + (rand() > 0.5 ? 1 : -1) * (width * 1.05),
        fLen,
        width * 0.56,
        -c1 * 0.65,
        c2 * 0.5,
        0.35
      );
    }

    // Asymmetrical right flank band
    const yR = yBase + (rand() - 0.5) * 24;
    const lenR = -(240 + rand() * 200);
    const xR = w - 30 - rand() * 105;
    paintTigerStripe(xR, yR, lenR, width * (0.85 + rand() * 0.2), -c1 * 0.85, -c2 * 0.6, bulge);
  }

  // Re-lay a delicate wispy layer of white fur hairs over stripe borders so markings feel IN the fur!
  for (let i = 0; i < 1600; i++) {
    const x = rand() * w;
    const y = rand() * h;
    const len = 7 + rand() * 13;
    const sway = (rand() - 0.5) * 4;
    ax.strokeStyle = rand() > 0.4 ? 'rgba(244,248,255,0.26)' : 'rgba(196,214,238,0.18)';
    ax.lineWidth = 0.9;
    ax.beginPath();
    ax.moveTo(x, y);
    ax.lineTo(x + sway, y + len);
    ax.stroke();
  }

  const albedo = new THREE.CanvasTexture(ac);
  albedo.colorSpace = THREE.SRGBColorSpace;
  albedo.wrapS = albedo.wrapT = THREE.RepeatWrapping;

  const emissive = new THREE.CanvasTexture(ec);
  emissive.colorSpace = THREE.SRGBColorSpace;
  emissive.wrapS = emissive.wrapT = THREE.RepeatWrapping;

  const bump = new THREE.CanvasTexture(bc);
  bump.wrapS = bump.wrapT = THREE.RepeatWrapping;

  const roughness = new THREE.CanvasTexture(rc);
  roughness.wrapS = roughness.wrapT = THREE.RepeatWrapping;

  return { albedo, emissive, bump, roughness };
}

/**
 * Generates cleaner, sparser pure-white tiger fur for legs, head, shoulders & tail
 * so small limbs never look crowded or over-striped!
 */
function createLimbWhiteFurPBR(): TigerFurPBR {
  const w = 512;
  const h = 512;
  const rand = mulberry32(99107);

  const [ac, ax] = makeCanvas(w, h);
  const [ec, ex] = makeCanvas(w, h);
  const [bc, bx] = makeCanvas(w, h);
  const [rc, rx] = makeCanvas(w, h);

  ax.fillStyle = '#e7edf5';
  ax.fillRect(0, 0, w, h);
  ex.fillStyle = '#000000';
  ex.fillRect(0, 0, w, h);
  bx.fillStyle = '#808080';
  bx.fillRect(0, 0, w, h);
  rx.fillStyle = '#e2e2e2';
  rx.fillRect(0, 0, w, h);

  // Fine directional white fur sheen
  for (let i = 0; i < 2800; i++) {
    const x = rand() * w;
    const y = rand() * h;
    const len = 8 + rand() * 16;
    const sway = (rand() - 0.5) * 4;
    const s = rand();
    ax.strokeStyle =
      s > 0.62 ? 'rgba(255,255,255,0.72)' : s > 0.28 ? 'rgba(216,226,240,0.5)' : 'rgba(176,192,214,0.36)';
    ax.lineWidth = 1.0 + rand() * 0.9;
    ax.beginPath();
    ax.moveTo(x, y);
    ax.lineTo(x + sway, y + len);
    ax.stroke();

    bx.strokeStyle = s > 0.5 ? 'rgba(216,216,216,0.35)' : 'rgba(64,64,64,0.35)';
    bx.lineWidth = 1.0;
    bx.beginPath();
    bx.moveTo(x, y);
    bx.lineTo(x + sway, y + len);
    bx.stroke();
  }

  // Sparse sleek tapered icy-blue accent stripes (leaving crisp pure-white gaps!)
  const drawBand = (ctx: CanvasRenderingContext2D, x0: number, y0: number, len: number, maxW: number, curve: number) => {
    const steps = 10;
    const up: [number, number][] = [];
    const lo: [number, number][] = [];
    for (let s = 0; s <= steps; s++) {
      const t = s / steps;
      const x = x0 + len * t;
      const cy = y0 + Math.sin(t * Math.PI) * curve;
      const hw = Math.max(0.6, maxW * 0.5 * Math.pow(Math.max(0, Math.sin(t * Math.PI)), 0.78));
      up.push([x, cy - hw]);
      lo.push([x, cy + hw]);
    }
    ctx.beginPath();
    ctx.moveTo(up[0][0], up[0][1]);
    for (let s = 1; s < up.length; s++) ctx.lineTo(up[s][0], up[s][1]);
    for (let s = lo.length - 1; s >= 0; s--) ctx.lineTo(lo[s][0], lo[s][1]);
    ctx.closePath();
    ctx.fill();
  };

  for (let i = 0; i < 6; i++) {
    const y = ((i + 0.5) / 6) * h + (rand() - 0.5) * 18;
    const x0 = rand() * 140;
    const len = 160 + rand() * 170;
    const mw = 9 + rand() * 10;
    const cv = (rand() - 0.5) * 28;

    ax.save();
    ax.shadowColor = 'rgba(42,128,232,0.45)';
    ax.shadowBlur = 10;
    ax.fillStyle = '#24529a';
    drawBand(ax, x0, y, len, mw, cv);
    ax.restore();
    ax.fillStyle = '#3390f0';
    drawBand(ax, x0 + len * 0.05, y, len * 0.9, mw * 0.68, cv);
    ax.fillStyle = 'rgba(195,244,255,0.85)';
    drawBand(ax, x0 + len * 0.12, y, len * 0.72, mw * 0.3, cv);

    ex.save();
    ex.shadowColor = '#1c86ff';
    ex.shadowBlur = 14;
    ex.fillStyle = 'rgba(34,134,255,0.38)';
    drawBand(ex, x0, y, len, mw * 1.1, cv);
    ex.restore();
    ex.fillStyle = '#2aa0ff';
    drawBand(ex, x0 + len * 0.05, y, len * 0.9, mw * 0.74, cv);
    ex.fillStyle = '#e0fbff';
    drawBand(ex, x0 + len * 0.12, y, len * 0.72, mw * 0.32, cv);

    rx.fillStyle = '#606060';
    drawBand(rx, x0 + len * 0.05, y, len * 0.9, mw * 0.7, cv);
  }

  const albedo = new THREE.CanvasTexture(ac);
  albedo.colorSpace = THREE.SRGBColorSpace;
  albedo.wrapS = albedo.wrapT = THREE.RepeatWrapping;
  const emissive = new THREE.CanvasTexture(ec);
  emissive.colorSpace = THREE.SRGBColorSpace;
  emissive.wrapS = emissive.wrapT = THREE.RepeatWrapping;
  const bump = new THREE.CanvasTexture(bc);
  bump.wrapS = bump.wrapT = THREE.RepeatWrapping;
  const roughness = new THREE.CanvasTexture(rc);
  roughness.wrapS = roughness.wrapT = THREE.RepeatWrapping;

  return { albedo, emissive, bump, roughness };
}

/**
 * Generates soft pure-white ruff/mane/muzzle/paw fur PBR maps with subtle warm/cool grey volume shadows.
 */
function createWhiteRuffFurPBR(): {
  albedo: THREE.CanvasTexture;
  bump: THREE.CanvasTexture;
  roughness: THREE.CanvasTexture;
} {
  const s = 256;
  const rand = mulberry32(41901);
  const [ac, ax] = makeCanvas(s, s);
  const [bc, bx] = makeCanvas(s, s);
  const [rc, rx] = makeCanvas(s, s);

  const g = ax.createLinearGradient(0, 0, 0, s);
  g.addColorStop(0.0, '#c6d1e0'); // Deep root shadow
  g.addColorStop(0.35, '#e2e9f3');
  g.addColorStop(0.75, '#eef3f8'); // Soft bright fur tips
  g.addColorStop(1.0, '#d8e2ef');
  ax.fillStyle = g;
  ax.fillRect(0, 0, s, s);

  bx.fillStyle = '#808080';
  bx.fillRect(0, 0, s, s);
  rx.fillStyle = '#dcdcdc';
  rx.fillRect(0, 0, s, s);

  for (let i = 0; i < 2400; i++) {
    const x = rand() * s;
    const y = rand() * s;
    const len = 10 + rand() * 20;
    const sway = (rand() - 0.5) * 4;
    const shade = rand();
    ax.strokeStyle =
      shade > 0.6
        ? 'rgba(255,255,255,0.72)'
        : shade > 0.25
        ? 'rgba(212,224,240,0.52)'
        : 'rgba(170,184,206,0.38)';
    ax.lineWidth = 1.0 + rand() * 1.1;
    ax.beginPath();
    ax.moveTo(x, y);
    ax.lineTo(x + sway, y + len);
    ax.stroke();

    bx.strokeStyle = shade > 0.5 ? 'rgba(220,220,220,0.4)' : 'rgba(58,58,58,0.4)';
    bx.lineWidth = 1.0;
    bx.beginPath();
    bx.moveTo(x, y);
    bx.lineTo(x + sway, y + len);
    bx.stroke();
  }

  const albedo = new THREE.CanvasTexture(ac);
  albedo.colorSpace = THREE.SRGBColorSpace;
  albedo.wrapS = albedo.wrapT = THREE.RepeatWrapping;

  const bump = new THREE.CanvasTexture(bc);
  bump.wrapS = bump.wrapT = THREE.RepeatWrapping;

  const roughness = new THREE.CanvasTexture(rc);
  roughness.wrapS = roughness.wrapT = THREE.RepeatWrapping;

  return { albedo, bump, roughness };
}

function createIcyTigerIrisTexture(): THREE.CanvasTexture {
  const size = 256;
  const [c, ctx] = makeCanvas(size, size);
  const cx = size / 2;
  const cy = size / 2;

  ctx.fillStyle = '#041226';
  ctx.fillRect(0, 0, size, size);

  const g = ctx.createRadialGradient(cx, cy, size * 0.05, cx, cy, size * 0.48);
  g.addColorStop(0.0, '#ffffff');
  g.addColorStop(0.28, '#9ef4ff');
  g.addColorStop(0.6, '#289aff');
  g.addColorStop(0.88, '#0c44a6');
  g.addColorStop(1.0, '#041432');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.48, 0, Math.PI * 2);
  ctx.fill();

  // Radial iris striations
  ctx.strokeStyle = 'rgba(210, 248, 255, 0.35)';
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 28; i++) {
    const a = (i / 28) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * size * 0.14, cy + Math.sin(a) * size * 0.14);
    ctx.lineTo(cx + Math.cos(a) * size * 0.44, cy + Math.sin(a) * size * 0.44);
    ctx.stroke();
  }

  ctx.fillStyle = '#020814';
  ctx.beginPath();
  ctx.ellipse(cx, cy, size * 0.088, size * 0.3, 0, 0, Math.PI * 2);
  ctx.fill();

  // Crisp feline catchlight
  ctx.fillStyle = 'rgba(255,255,255,0.96)';
  ctx.beginPath();
  ctx.arc(cx - size * 0.14, cy - size * 0.14, size * 0.065, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function buildByakko(): ByakkoRig {
  const root = new THREE.Group();
  root.name = 'byakko_root';
  const res = createTrackedResources(root);

  const jointNames: string[] = [];
  const registerJoint = <T extends THREE.Object3D>(name: string, obj: T): T => {
    obj.name = name;
    jointNames.push(name);
    return obj;
  };

  const furTex = createWhiteTigerFurPBR();
  res.tex(furTex.albedo);
  res.tex(furTex.emissive);
  res.tex(furTex.bump);
  res.tex(furTex.roughness);

  const limbFurTex = createLimbWhiteFurPBR();
  res.tex(limbFurTex.albedo);
  res.tex(limbFurTex.emissive);
  res.tex(limbFurTex.bump);
  res.tex(limbFurTex.roughness);

  const ruffTex = createWhiteRuffFurPBR();
  res.tex(ruffTex.albedo);
  res.tex(ruffTex.bump);
  res.tex(ruffTex.roughness);

  const irisTex = res.tex(createIcyTigerIrisTexture());
  const glowTex = res.tex(createSoftGlowTexture('#c8f8ff', '#1c84ff', 256));
  const eyeGlowTex = res.tex(createSoftGlowTexture('#ebffff', '#28a4ff', 128));
  const circleTex = res.tex(
    createMagicCircleTexture({
      primary: '#8eeeff',
      secondary: '#2678ff',
    })
  );

  // Materials — PURE WHITE tiger fur with layered volumetric icy-blue glowing stripes!
  const furMat = res.mat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: furTex.albedo,
      bumpMap: furTex.bump,
      bumpScale: 0.022,
      roughnessMap: furTex.roughness,
      roughness: 0.92,
      metalness: 0.05,
      emissive: 0x3ec0ff,
      emissiveMap: furTex.emissive,
      emissiveIntensity: 0.48,
    })
  );
  const limbFurMat = res.mat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: limbFurTex.albedo,
      bumpMap: limbFurTex.bump,
      bumpScale: 0.016,
      roughnessMap: limbFurTex.roughness,
      roughness: 0.92,
      metalness: 0.04,
      emissive: 0x3ec0ff,
      emissiveMap: limbFurTex.emissive,
      emissiveIntensity: 0.44,
    })
  );
  const pureWhiteRuffMat = res.mat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: ruffTex.albedo,
      bumpMap: ruffTex.bump,
      bumpScale: 0.018,
      roughnessMap: ruffTex.roughness,
      roughness: 0.92,
      metalness: 0.02,
      emissive: 0x1a56b0,
      emissiveIntensity: 0.05,
    })
  );
  const pawPadMat = res.mat(
    new THREE.MeshStandardMaterial({
      color: 0x2d4e7c,
      emissive: 0x124c9e,
      emissiveIntensity: 0.22,
      roughness: 0.48,
      metalness: 0.1,
    })
  );
  const clawMat = res.mat(
    new THREE.MeshStandardMaterial({
      color: 0xb2f2ff,
      emissive: 0x2494ff,
      emissiveIntensity: 0.85,
      roughness: 0.18,
      metalness: 0.42,
    })
  );
  const noseMat = res.mat(
    new THREE.MeshStandardMaterial({
      color: 0x1c3456,
      roughness: 0.22,
      metalness: 0.18,
    })
  );
  const earInnerMat = res.mat(
    new THREE.MeshStandardMaterial({
      color: 0xb8d2f0,
      map: ruffTex.albedo,
      roughness: 0.82,
    })
  );
  const whiskerMat = res.mat(
    new THREE.MeshBasicMaterial({
      color: 0xe6f4ff,
      transparent: true,
      opacity: 0.72,
    })
  );
  const eyeMat = res.mat(
    new THREE.MeshBasicMaterial({
      map: irisTex,
    })
  );
  const fangMat = res.mat(
    new THREE.MeshStandardMaterial({
      color: 0xf2f7fc,
      roughness: 0.18,
      metalness: 0.06,
    })
  );
  const tongueMat = res.mat(
    new THREE.MeshStandardMaterial({
      color: 0x52c4ff,
      emissive: 0x1c7be0,
      emissiveIntensity: 0.56,
      roughness: 0.36,
    })
  );
  const spiritFlameMat = res.mat(
    new THREE.MeshBasicMaterial({
      color: 0x52cfff,
      transparent: true,
      opacity: 0.58,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );
  const spiritCoreMat = res.mat(
    new THREE.MeshBasicMaterial({
      color: 0xd8faff,
      transparent: true,
      opacity: 0.84,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );
  const eyeGlowMat = res.mat(
    new THREE.MeshBasicMaterial({
      map: eyeGlowTex,
      transparent: true,
      opacity: 0.36,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );
  const pawAuraMat = res.mat(
    new THREE.MeshBasicMaterial({
      map: glowTex,
      transparent: true,
      opacity: 0.22,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );
  const flankHaloMat = res.mat(
    new THREE.MeshBasicMaterial({
      map: glowTex,
      transparent: true,
      opacity: 0.08,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );
  const groundSpillMat = res.mat(
    new THREE.MeshBasicMaterial({
      map: glowTex,
      transparent: true,
      opacity: 0.24,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );
  const haloMat = res.mat(
    new THREE.MeshBasicMaterial({
      map: circleTex,
      transparent: true,
      opacity: 0.0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );
  const groundCircleMat = res.mat(
    new THREE.MeshBasicMaterial({
      map: circleTex,
      transparent: true,
      opacity: 0.0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );

  // Articulated quadruped THREE.Bone skeleton (~1.05m shoulder, ~2.3m nose-to-tail white tiger)
  const bodyPivot = registerJoint('bodyPivot', new THREE.Group());
  root.add(bodyPivot);

  const pelvis = registerJoint('pelvis', new THREE.Bone());
  pelvis.position.set(0, 0.94, -0.46);
  bodyPivot.add(pelvis);

  // High-resolution smooth sculpted big-cat torso (36 radial segments — ZERO boxy/angular silhouette!)
  const torsoPts = [
    new THREE.Vector2(0.002, -0.32), // Smooth rounded rump
    new THREE.Vector2(0.16, -0.28),
    new THREE.Vector2(0.245, -0.18),
    new THREE.Vector2(0.288, -0.02), // Rounded powerful haunches
    new THREE.Vector2(0.284, 0.16),
    new THREE.Vector2(0.254, 0.4),   // Sleek tucked athletic waist
    new THREE.Vector2(0.278, 0.62),
    new THREE.Vector2(0.328, 0.84),  // Deep muscular tiger ribcage
    new THREE.Vector2(0.308, 1.0),
    new THREE.Vector2(0.225, 1.12),
    new THREE.Vector2(0.11, 1.18),
    new THREE.Vector2(0.002, 1.2),
  ];
  const torsoGeo = res.geo(new THREE.LatheGeometry(torsoPts, 36));
  torsoGeo.rotateX(Math.PI / 2);

  // Organic vertex shaping: subtle muscular crest along spine, gentle rib fullness, flat tucked underside
  const tPos = torsoGeo.getAttribute('position');
  for (let i = 0; i < tPos.count; i++) {
    let x = tPos.getX(i);
    let y = tPos.getY(i);
    const z = tPos.getZ(i);
    // Slight muscular lateral flattening (natural big-cat profile)
    x *= 0.92;
    y *= 1.02;
    // Gentle curved thoracic hump over shoulders
    if (y > 0.08 && z > 0.56 && z < 1.04) {
      const shoulderArc = Math.sin(((z - 0.56) / 0.48) * Math.PI);
      y += shoulderArc * 0.042 * Math.max(0, 1 - Math.abs(x) / 0.24);
    }
    // Slight sleek upward tuck under the waist
    if (y < -0.08 && z > 0.18 && z < 0.62) {
      const tuckArc = Math.sin(((z - 0.18) / 0.44) * Math.PI);
      y += tuckArc * 0.036;
    }
    tPos.setXYZ(i, x, y, z);
  }
  torsoGeo.computeVertexNormals();

  const bodyMesh = new THREE.Mesh(torsoGeo, furMat);
  bodyMesh.position.set(0, 0.02, 0.04);
  bodyMesh.castShadow = true;
  bodyMesh.receiveShadow = true;
  pelvis.add(bodyMesh);

  // Soft shaded white underbelly fur blending smoothly beneath ribcage & waist
  const underbelly = new THREE.Mesh(
    res.geo(new THREE.CapsuleGeometry(0.175, 0.72, 12, 20)),
    pureWhiteRuffMat
  );
  underbelly.rotation.x = Math.PI / 2;
  underbelly.scale.set(0.94, 1.0, 0.62);
  underbelly.position.set(0, -0.145, 0.56);
  pelvis.add(underbelly);

  const spineMid = registerJoint('spineMid', new THREE.Bone());
  spineMid.position.set(0, 0.03, 0.36);
  pelvis.add(spineMid);

  const chest = registerJoint('chest', new THREE.Bone());
  chest.position.set(0, 0.03, 0.44);
  spineMid.add(chest);

  // Smooth muscular shoulder blades blended seamlessly into ribcage & neck
  for (const s of [-1, 1]) {
    const blade = new THREE.Mesh(res.geo(new THREE.SphereGeometry(0.205, 22, 16)), limbFurMat);
    blade.scale.set(0.76, 1.12, 1.18);
    blade.position.set(s * 0.19, 0.068, 0.14);
    blade.rotation.x = -0.18;
    blade.castShadow = true;
    blade.receiveShadow = true;
    chest.add(blade);
  }

  // Gentle soft translucent flank aura planes for subtle blue light bloom right over ribs/shoulders
  const flankHalos: THREE.Mesh[] = [];
  for (const s of [-1, 1]) {
    const fh = new THREE.Mesh(res.geo(new THREE.PlaneGeometry(0.92, 0.56)), flankHaloMat);
    fh.position.set(s * 0.33, 0.02, 0.46);
    fh.rotation.y = s * Math.PI * 0.5;
    pelvis.add(fh);
    flankHalos.push(fh);
  }

  // Lush pure-white tiger chest mane built from soft curved layered fur locks
  for (let i = -4; i <= 4; i++) {
    const f = i / 4;
    const x = f * 0.21;
    const len = 0.22 + (1 - Math.abs(f)) * 0.095;
    const lock = new THREE.Mesh(
      res.geo(
        buildSculptedHairLockGeo({
          points: [
            [x, 0.13 - Math.abs(f) * 0.04, 0.28 - Math.abs(f) * 0.04],
            [x * 1.06, -0.02 - Math.abs(f) * 0.02, 0.345 - Math.abs(f) * 0.03],
            [x * 1.02, -len + 0.08, 0.28 - Math.abs(f) * 0.03],
          ],
          baseWidth: 0.062 - Math.abs(f) * 0.012,
          baseThick: 0.042,
          tipScale: 0.08,
          tubularSegments: 12,
          radialSegments: 8,
        })
      ),
      pureWhiteRuffMat
    );
    lock.castShadow = true;
    lock.receiveShadow = true;
    chest.add(lock);
  }

  // Thick organic muscular neck & bold rounded tiger head
  const neck = registerJoint('neck', new THREE.Bone());
  neck.position.set(0, 0.14, 0.32);
  chest.add(neck);

  const neckMesh = new THREE.Mesh(
    res.geo(new THREE.CapsuleGeometry(0.2, 0.27, 16, 22)),
    limbFurMat
  );
  neckMesh.rotation.x = Math.PI * 0.34;
  neckMesh.position.set(0, 0.06, 0.085);
  neckMesh.castShadow = true;
  neckMesh.receiveShadow = true;
  neck.add(neckMesh);

  const head = registerJoint('head', new THREE.Bone());
  head.position.set(0, 0.13, 0.24);
  neck.add(head);

  // Smooth organic tiger cranium (higher segs, plump rounded cheek flow, subtle flat crown)
  const skullGeo = res.geo(new THREE.SphereGeometry(0.232, 28, 22));
  const sPos = skullGeo.getAttribute('position');
  for (let i = 0; i < sPos.count; i++) {
    let x = sPos.getX(i) * 1.12;
    let y = sPos.getY(i) * 0.91;
    let z = sPos.getZ(i) * 1.08;
    if (y > 0.09) y = 0.09 + (y - 0.09) * 0.68; // Rounded muscular flat tiger forehead
    if (z > 0.02 && y < 0.06 && Math.abs(x) > 0.08) x *= 1.06; // Smooth rounded zygomatic cheeks
    if (z < -0.06) y *= 1.04; // Plump occiput transition into thick neck
    sPos.setXYZ(i, x, y, z);
  }
  skullGeo.computeVertexNormals();
  const skull = new THREE.Mesh(skullGeo, limbFurMat);
  skull.position.set(0, 0.032, 0.055);
  skull.castShadow = true;
  skull.receiveShadow = true;
  head.add(skull);

  // Sweeping layered curved white cheek ruffs tucked sleekly back along jawline
  for (const s of [-1, 1]) {
    for (let k = 0; k < 3; k++) {
      const ruff = new THREE.Mesh(
        res.geo(
          buildSculptedHairLockGeo({
            points: [
              [s * 0.155, 0.036 - k * 0.038, 0.07 - k * 0.016],
              [s * 0.248, 0.012 - k * 0.042, 0.008 - k * 0.018],
              [s * (0.29 - k * 0.02), -0.038 - k * 0.034, -0.092 - k * 0.016],
            ],
            baseWidth: 0.056 - k * 0.008,
            baseThick: 0.034,
            tipScale: 0.08,
            tubularSegments: 10,
            radialSegments: 8,
          })
        ),
        pureWhiteRuffMat
      );
      ruff.castShadow = true;
      head.add(ruff);
    }
  }

  // Smoothly blended rounded feline muzzle, whisker pads, nose bridge & curved whiskers
  const muzzle = new THREE.Mesh(res.geo(new THREE.SphereGeometry(0.122, 22, 16)), pureWhiteRuffMat);
  muzzle.scale.set(0.96, 0.72, 1.1);
  muzzle.position.set(0, -0.022, 0.24);
  muzzle.castShadow = true;
  muzzle.receiveShadow = true;
  head.add(muzzle);

  for (const s of [-1, 1]) {
    const pad = new THREE.Mesh(res.geo(new THREE.SphereGeometry(0.068, 18, 12)), pureWhiteRuffMat);
    pad.scale.set(1.12, 0.82, 1.08);
    pad.position.set(s * 0.066, -0.044, 0.278);
    head.add(pad);

    for (let w = 0; w < 3; w++) {
      const yOff = -0.03 - w * 0.015;
      const wc = new THREE.CatmullRomCurve3([
        new THREE.Vector3(s * 0.1, yOff, 0.285),
        new THREE.Vector3(s * 0.22, yOff - 0.012 - w * 0.006, 0.27 - w * 0.018),
        new THREE.Vector3(s * 0.34, yOff - 0.045 - w * 0.014, 0.22 - w * 0.028),
      ]);
      head.add(new THREE.Mesh(res.geo(new THREE.TubeGeometry(wc, 8, 0.0028, 4, false)), whiskerMat));
    }
  }

  const snoutBridge = new THREE.Mesh(res.geo(new THREE.SphereGeometry(0.095, 18, 14)), limbFurMat);
  snoutBridge.scale.set(0.9, 0.56, 1.52);
  snoutBridge.position.set(0, 0.036, 0.22);
  snoutBridge.rotation.x = 0.22;
  head.add(snoutBridge);

  const nose = new THREE.Mesh(res.geo(new THREE.SphereGeometry(0.044, 16, 12)), noseMat);
  nose.scale.set(1.36, 0.8, 0.88);
  nose.position.set(0, -0.002, 0.354);
  head.add(nose);

  // Fierce glowing icy-blue feline eyes + soft additive eye glow discs
  const leftLidMeshes: THREE.Mesh[] = [];
  const leftBrowMeshes: THREE.Mesh[] = [];
  for (const s of [-1, 1]) {
    const rim = new THREE.Mesh(res.geo(new THREE.SphereGeometry(0.052, 16, 12)), noseMat);
    rim.position.set(s * 0.114, 0.078, 0.232);
    rim.scale.set(1.24, 0.78, 0.56);
    rim.rotation.z = s * 0.16;
    head.add(rim);

    const eye = new THREE.Mesh(res.geo(new THREE.SphereGeometry(0.044, 18, 14)), eyeMat);
    eye.position.set(s * 0.114, 0.078, 0.244);
    eye.scale.set(1.12, 0.78, 0.62);
    head.add(eye);

    // Subtle soft additive Gaussian eye bloom halo
    const eyeHalo = new THREE.Mesh(res.geo(new THREE.PlaneGeometry(0.16, 0.12)), eyeGlowMat);
    eyeHalo.position.set(s * 0.114, 0.078, 0.285);
    eyeHalo.rotation.z = s * 0.12;
    head.add(eyeHalo);

    const lidCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-s * 0.048, -0.008, 0.008),
      new THREE.Vector3(0, 0.014, 0.014),
      new THREE.Vector3(s * 0.05, 0.01, -0.004),
    ]);
    const lid = new THREE.Mesh(
      res.geo(new THREE.TubeGeometry(lidCurve, 10, 0.01, 6, false)),
      noseMat
    );
    lid.position.set(s * 0.114, 0.095, 0.242);
    head.add(lid);
    leftLidMeshes.push(lid);

    const brow = new THREE.Mesh(
      res.geo(
        buildSculptedHairLockGeo({
          points: [
            [-s * 0.052, -0.012, 0.004],
            [0, 0.008, 0.01],
            [s * 0.068, 0.006, -0.012],
          ],
          baseWidth: 0.022,
          baseThick: 0.014,
          tipScale: 0.24,
          tubularSegments: 8,
          radialSegments: 6,
        })
      ),
      pureWhiteRuffMat
    );
    brow.position.set(s * 0.115, 0.125, 0.244);
    brow.rotation.z = s * 0.12;
    head.add(brow);
    leftBrowMeshes.push(brow);
  }

  // Smooth rounded sculpted tiger ears with soft pale icy-blue inner fur
  const leftEar = registerJoint('leftEar', new THREE.Bone());
  leftEar.position.set(-0.168, 0.168, 0.0);
  head.add(leftEar);
  const rightEar = registerJoint('rightEar', new THREE.Bone());
  rightEar.position.set(0.168, 0.168, 0.0);
  head.add(rightEar);

  for (const [earBone, s] of [
    [leftEar, -1],
    [rightEar, 1],
  ] as const) {
    const outer = new THREE.Mesh(res.geo(new THREE.SphereGeometry(0.066, 18, 14)), limbFurMat);
    outer.scale.set(0.84, 1.18, 0.46);
    outer.position.set(0, 0.048, -0.01);
    outer.rotation.z = s * -0.44;
    outer.rotation.x = -0.18;
    outer.castShadow = true;
    earBone.add(outer);
    const inner = new THREE.Mesh(res.geo(new THREE.SphereGeometry(0.042, 14, 10)), earInnerMat);
    inner.scale.set(0.76, 1.02, 0.36);
    inner.position.set(0, 0.044, 0.014);
    inner.rotation.z = s * -0.44;
    inner.rotation.x = -0.18;
    earBone.add(inner);
  }

  // Articulated roaring jaw + glowing cyan tongue + smooth curved fangs
  const jaw = registerJoint('jaw', new THREE.Bone());
  jaw.position.set(0, -0.078, 0.12);
  head.add(jaw);

  const jawMesh = new THREE.Mesh(res.geo(new THREE.SphereGeometry(0.09, 18, 14)), pureWhiteRuffMat);
  jawMesh.scale.set(0.96, 0.46, 1.44);
  jawMesh.position.set(0, -0.028, 0.118);
  jaw.add(jawMesh);

  const tongue = new THREE.Mesh(res.geo(new THREE.CapsuleGeometry(0.032, 0.085, 6, 10)), tongueMat);
  tongue.rotation.x = Math.PI / 2;
  tongue.scale.set(1.0, 1.0, 0.36);
  tongue.position.set(0, 0.008, 0.128);
  jaw.add(tongue);

  const fangCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.0, 0.0),
    new THREE.Vector3(0, -0.035, 0.004),
    new THREE.Vector3(0, -0.068, -0.01),
  ]);
  const fangGeo = res.geo(new THREE.TubeGeometry(fangCurve, 8, 0.012, 8, false));
  for (const s of [-1, 1]) {
    const uf = new THREE.Mesh(fangGeo, fangMat);
    uf.position.set(s * 0.06, -0.076, 0.304);
    head.add(uf);

    const lf = new THREE.Mesh(fangGeo, fangMat);
    lf.scale.setScalar(0.76);
    lf.rotation.x = Math.PI;
    lf.position.set(s * 0.05, 0.002, 0.185);
    jaw.add(lf);
  }

  // Plump rounded sculpted big-cat paws + curved glowing claws + subtle blue paw aura glow!
  const pawAuraGeo = res.geo(new THREE.PlaneGeometry(0.36, 0.36));
  const makePaw = (parent: THREE.Object3D, pawY: number) => {
    const pawGrp = new THREE.Group();
    pawGrp.position.set(0, pawY, 0.04);
    parent.add(pawGrp);

    const base = new THREE.Mesh(res.geo(new THREE.SphereGeometry(0.098, 18, 12)), pureWhiteRuffMat);
    base.scale.set(1.12, 0.58, 1.06);
    base.position.set(0, 0.0, -0.01);
    base.castShadow = true;
    base.receiveShadow = true;
    pawGrp.add(base);

    const mainPad = new THREE.Mesh(res.geo(new THREE.SphereGeometry(0.058, 12, 8)), pawPadMat);
    mainPad.scale.set(1.18, 0.34, 0.96);
    mainPad.position.set(0, -0.045, -0.012);
    pawGrp.add(mainPad);

    // Subtle soft additive icy-blue paw glow right beneath the paw
    const pAura = new THREE.Mesh(pawAuraGeo, pawAuraMat);
    pAura.rotation.x = -Math.PI / 2;
    pAura.position.set(0, -0.048, 0.02);
    pawGrp.add(pAura);

    const toeOffsets = [-0.066, -0.022, 0.022, 0.066];
    const toeZOff = [0.072, 0.092, 0.092, 0.072];
    const curvedClawCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.008, 0),
      new THREE.Vector3(0, 0.004, 0.036),
      new THREE.Vector3(0, -0.028, 0.058),
    ]);
    const curvedClawGeo = res.geo(new THREE.TubeGeometry(curvedClawCurve, 6, 0.009, 6, false));

    for (let t = 0; t < 4; t++) {
      const tx = toeOffsets[t];
      const tz = toeZOff[t];
      const toe = new THREE.Mesh(res.geo(new THREE.SphereGeometry(0.038, 12, 10)), pureWhiteRuffMat);
      toe.scale.set(0.86, 0.82, 1.32);
      toe.position.set(tx, -0.01, tz);
      toe.castShadow = true;
      pawGrp.add(toe);

      const bean = new THREE.Mesh(res.geo(new THREE.SphereGeometry(0.019, 8, 6)), pawPadMat);
      bean.scale.set(0.95, 0.45, 1.05);
      bean.position.set(tx, -0.038, tz + 0.008);
      pawGrp.add(bean);

      const cl = new THREE.Mesh(curvedClawGeo, clawMat);
      cl.position.set(tx, -0.01, tz + 0.03);
      pawGrp.add(cl);
    }
  };

  // Front Legs (sleeker cleaner limb fur, smooth blended joints)
  const buildFrontLeg = (side: -1 | 1) => {
    const prefix = side === -1 ? 'fl' : 'fr';
    const shoulder = registerJoint(`${prefix}Shoulder`, new THREE.Bone());
    shoulder.position.set(side * 0.22, -0.02, 0.16);
    chest.add(shoulder);

    const upperJoint = new THREE.Mesh(res.geo(new THREE.SphereGeometry(0.128, 18, 14)), limbFurMat);
    upperJoint.castShadow = true;
    shoulder.add(upperJoint);

    const upper = new THREE.Mesh(
      res.geo(buildTaperedLimbGeo(0.44, 0.126, 0.118, 0.09, 0.36, 22)),
      limbFurMat
    );
    upper.castShadow = true;
    upper.receiveShadow = true;
    shoulder.add(upper);

    const elbow = registerJoint(`${prefix}Elbow`, new THREE.Bone());
    elbow.position.set(0, -0.42, 0.02);
    shoulder.add(elbow);

    const elbowJoint = new THREE.Mesh(res.geo(new THREE.SphereGeometry(0.092, 16, 12)), limbFurMat);
    elbow.add(elbowJoint);

    const lower = new THREE.Mesh(
      res.geo(buildTaperedLimbGeo(0.45, 0.094, 0.084, 0.074, 0.44, 22)),
      limbFurMat
    );
    lower.castShadow = true;
    lower.receiveShadow = true;
    elbow.add(lower);

    makePaw(elbow, -0.45);
    return { shoulder, elbow };
  };

  const flLeg = buildFrontLeg(-1);
  const frLeg = buildFrontLeg(1);

  // Back Legs (deep rounded tiger thighs/haunches -> knee -> slender hock -> pastern -> paw)
  const buildBackLeg = (side: -1 | 1) => {
    const prefix = side === -1 ? 'bl' : 'br';
    const hip = registerJoint(`${prefix}Hip`, new THREE.Bone());
    hip.position.set(side * 0.205, -0.01, -0.02);
    pelvis.add(hip);

    const hipJoint = new THREE.Mesh(res.geo(new THREE.SphereGeometry(0.148, 18, 14)), limbFurMat);
    hipJoint.castShadow = true;
    hip.add(hipJoint);

    const thigh = new THREE.Mesh(
      res.geo(buildTaperedLimbGeo(0.42, 0.156, 0.14, 0.094, 0.42, 22)),
      limbFurMat
    );
    thigh.scale.set(0.86, 1.0, 1.24);
    thigh.castShadow = true;
    thigh.receiveShadow = true;
    hip.add(thigh);

    const knee = registerJoint(`${prefix}Knee`, new THREE.Bone());
    knee.position.set(0, -0.38, 0.06);
    hip.add(knee);

    const kneeJoint = new THREE.Mesh(res.geo(new THREE.SphereGeometry(0.094, 16, 12)), limbFurMat);
    knee.add(kneeJoint);

    const shin = new THREE.Mesh(
      res.geo(buildTaperedLimbGeo(0.36, 0.094, 0.086, 0.07, 0.36, 22)),
      limbFurMat
    );
    shin.castShadow = true;
    shin.receiveShadow = true;
    knee.add(shin);

    const hock = registerJoint(`${prefix}Hock`, new THREE.Bone());
    hock.position.set(0, -0.34, -0.03);
    knee.add(hock);

    const hockJoint = new THREE.Mesh(res.geo(new THREE.SphereGeometry(0.074, 14, 10)), pureWhiteRuffMat);
    hock.add(hockJoint);

    const metatarsus = new THREE.Mesh(
      res.geo(buildTaperedLimbGeo(0.28, 0.074, 0.068, 0.07, 0.45, 20)),
      pureWhiteRuffMat
    );
    metatarsus.castShadow = true;
    metatarsus.receiveShadow = true;
    hock.add(metatarsus);

    makePaw(hock, -0.26);
    return { hip, knee, hock };
  };

  const blLeg = buildBackLeg(-1);
  const brLeg = buildBackLeg(1);

  // Smooth thick 6-bone articulated striped tiger tail (18 radial segs, rounded overlapping caps)
  const tailBones: THREE.Bone[] = [];
  let prevTailParent: THREE.Object3D = pelvis;
  for (let i = 0; i < 6; i++) {
    const tb = registerJoint(`tail${i}`, new THREE.Bone());
    tb.position.set(0, i === 0 ? 0.1 : 0, i === 0 ? -0.22 : -0.185);
    prevTailParent.add(tb);
    const r0 = 0.074 - i * 0.0062;
    const r1 = 0.068 - i * 0.0062;
    const seg = new THREE.Mesh(
      res.geo(new THREE.CylinderGeometry(r1, r0, 0.23, 18)),
      i === 5 ? pureWhiteRuffMat : limbFurMat
    );
    seg.rotation.x = -Math.PI / 2;
    seg.position.set(0, 0, -0.095);
    seg.castShadow = true;
    tb.add(seg);
    const cap = new THREE.Mesh(
      res.geo(new THREE.SphereGeometry(r0, 16, 12)),
      i === 5 ? pureWhiteRuffMat : limbFurMat
    );
    tb.add(cap);
    tailBones.push(tb);
    prevTailParent = tb;
  }
  const tailEndTip = new THREE.Mesh(res.geo(new THREE.SphereGeometry(0.039, 14, 10)), pureWhiteRuffMat);
  tailEndTip.scale.set(1.0, 1.0, 1.25);
  tailEndTip.position.set(0, 0, -0.21);
  tailBones[5].add(tailEndTip);

  // Evolution Stage VFX: Curved spirit flame wisps (stage 2+)
  const awakenedFlames = new THREE.Group();
  awakenedFlames.name = 'byakko_awakened_flames';
  chest.add(awakenedFlames);

  const flameLockGeo = res.geo(
    buildSculptedHairLockGeo({
      points: [
        [0, 0, 0],
        [0.03, 0.14, -0.05],
        [-0.02, 0.28, -0.14],
        [0.015, 0.4, -0.22],
      ],
      baseWidth: 0.052,
      baseThick: 0.022,
      tipScale: 0.04,
      tubularSegments: 10,
      radialSegments: 6,
    })
  );
  const flameOffsets = [
    { x: -0.26, y: 0.16, z: 0.16, rz: 0.45, rx: -0.18 },
    { x: 0.26, y: 0.16, z: 0.16, rz: -0.45, rx: -0.18 },
    { x: -0.14, y: 0.24, z: 0.02, rz: 0.25, rx: -0.28 },
    { x: 0.14, y: 0.24, z: 0.02, rz: -0.25, rx: -0.28 },
  ];
  const flameMeshes: THREE.Mesh[] = [];
  for (const fo of flameOffsets) {
    const fm = new THREE.Mesh(flameLockGeo, spiritFlameMat);
    fm.position.set(fo.x, fo.y, fo.z);
    fm.rotation.set(fo.rx, 0, fo.rz);
    awakenedFlames.add(fm);
    flameMeshes.push(fm);
  }
  const browFlames = new THREE.Group();
  head.add(browFlames);
  for (const s of [-1, 1]) {
    const bf = new THREE.Mesh(
      res.geo(
        buildSculptedHairLockGeo({
          points: [
            [s * 0.14, 0.1, 0.16],
            [s * 0.22, 0.14, 0.06],
            [s * 0.26, 0.22, -0.08],
          ],
          baseWidth: 0.026,
          baseThick: 0.012,
          tipScale: 0.04,
          tubularSegments: 8,
          radialSegments: 6,
        })
      ),
      spiritCoreMat
    );
    browFlames.add(bf);
  }

  const tailFlame = new THREE.Mesh(flameLockGeo, spiritFlameMat);
  tailFlame.position.set(0, 0.02, -0.2);
  tailFlame.rotation.x = -Math.PI * 0.42;
  tailFlame.scale.setScalar(0.82);
  tailBones[5].add(tailFlame);

  // Magnificent curved rounded-tip feathered spectral WINGS (stage 3 & stage 4 ONLY)
  const wingsPivot = registerJoint('wingsPivot', new THREE.Group());
  wingsPivot.position.set(0, 0.24, 0.12);
  chest.add(wingsPivot);

  const leftWing = buildSpectralWing({
    side: -1,
    span: 1.58,
    baseColor: 0xdce8f8,
    midColor: 0x5ca4f2,
    tipColor: 0x164ac4,
    emissiveColor: 0x3ec0ff,
    emissiveIntensity: 0.56,
    featherCount: 13,
    geo: res.geo,
    mat: res.mat,
    tex: res.tex,
  });
  wingsPivot.add(leftWing.root);

  const rightWing = buildSpectralWing({
    side: 1,
    span: 1.58,
    baseColor: 0xdce8f8,
    midColor: 0x5ca4f2,
    tipColor: 0x164ac4,
    emissiveColor: 0x3ec0ff,
    emissiveIntensity: 0.56,
    featherCount: 13,
    geo: res.geo,
    mat: res.mat,
    tex: res.tex,
  });
  wingsPivot.add(rightWing.root);

  // Stage 4 Divine Floating Halo framed cleanly behind arched shoulders/head
  const ascHalo = new THREE.Mesh(res.geo(new THREE.PlaneGeometry(1.82, 1.82)), haloMat);
  ascHalo.position.set(0, 0.78, -0.44);
  chest.add(ascHalo);

  // Soft icy-blue light bounce spill onto floor directly beneath Byakko (all stages, scales with level)
  const groundSpill = new THREE.Mesh(res.geo(new THREE.PlaneGeometry(2.5, 3.1)), groundSpillMat);
  groundSpill.rotation.x = -Math.PI / 2;
  groundSpill.position.set(0, 0.015, 0.06);
  root.add(groundSpill);

  const groundCircle = new THREE.Mesh(res.geo(new THREE.PlaneGeometry(2.8, 2.8)), groundCircleMat);
  groundCircle.rotation.x = -Math.PI / 2;
  groundCircle.position.y = 0.025;
  root.add(groundCircle);

  // State machine
  let currentStage: ByakkoStage = 'stage1_dormant';
  let currentPose: ByakkoPose = 'idle';
  let currentExpr: ByakkoExpression = 'calm';
  let currentMagic: ByakkoMagic = 'none';
  let activePose: ByakkoPoseSample = sampleByakkoPose('idle', 0, 'stage1_dormant');
  let activeExpr: ByakkoExpressionParams = sampleByakkoExpression('calm');

  const applyStageVisuals = (stage: ByakkoStage) => {
    const lvl = getByakkoStageLevel(stage);
    // Layered glow ramps up cleanly WITHOUT washing out pure white fur!
    furMat.emissiveIntensity = lvl === 1 ? 0.48 : lvl === 2 ? 0.94 : lvl === 3 ? 1.24 : 1.56;
    limbFurMat.emissiveIntensity = lvl === 1 ? 0.44 : lvl === 2 ? 0.86 : lvl === 3 ? 1.15 : 1.44;
    pureWhiteRuffMat.emissiveIntensity = lvl === 1 ? 0.05 : lvl === 2 ? 0.1 : lvl === 3 ? 0.18 : 0.28;
    eyeGlowMat.opacity = lvl === 1 ? 0.34 : lvl === 2 ? 0.5 : lvl === 3 ? 0.62 : 0.72;
    pawAuraMat.opacity = lvl === 1 ? 0.18 : lvl === 2 ? 0.34 : lvl === 3 ? 0.46 : 0.58;
    flankHaloMat.opacity = lvl === 1 ? 0.07 : lvl === 2 ? 0.13 : lvl === 3 ? 0.18 : 0.22;
    groundSpillMat.opacity = lvl === 1 ? 0.18 : lvl === 2 ? 0.3 : lvl === 3 ? 0.4 : 0.48;

    awakenedFlames.visible = lvl >= 2;
    browFlames.visible = lvl >= 2;
    tailFlame.visible = lvl >= 2;

    wingsPivot.visible = lvl >= 3;
    wingsPivot.scale.setScalar(lvl === 4 ? 1.18 : 0.96);

    ascHalo.visible = lvl === 4;
    haloMat.opacity = lvl === 4 ? 0.56 : 0.0;
  };

  applyStageVisuals('stage1_dormant');

  const applyPoseToRig = (p: ByakkoPoseSample, t: number) => {
    pelvis.position.set(0, p.pelvisY, -0.46);
    applyTriplet(pelvis, p.pelvisRot);
    applyTriplet(spineMid, p.spineRot);
    applyTriplet(chest, p.chestRot);
    applyTriplet(neck, p.neckRot);
    applyTriplet(head, p.headRot);

    applyTriplet(flLeg.shoulder, p.flShoulder);
    applyTriplet(flLeg.elbow, p.flElbow);
    applyTriplet(frLeg.shoulder, p.frShoulder);
    applyTriplet(frLeg.elbow, p.frElbow);

    applyTriplet(blLeg.hip, p.blHip);
    applyTriplet(blLeg.knee, p.blKnee);
    applyTriplet(blLeg.hock, p.blHock);
    applyTriplet(brLeg.hip, p.brHip);
    applyTriplet(brLeg.knee, p.brKnee);
    applyTriplet(brLeg.hock, p.brHock);

    leftEar.rotation.set(p.earRot.x - activeExpr.earFlatten * 0.4, p.earRot.y, p.earRot.z + activeExpr.earFlatten * 0.3);
    rightEar.rotation.set(p.earRot.x - activeExpr.earFlatten * 0.4, p.earRot.y, -p.earRot.z - activeExpr.earFlatten * 0.3);

    jaw.rotation.x = Math.min(0.82, p.jawOpen + activeExpr.jawBoost);

    const sCurve = [-0.42, -0.18, 0.12, 0.28, 0.34, 0.26];
    for (let i = 0; i < tailBones.length; i++) {
      const tb = tailBones[i];
      const wave = Math.sin(t * 2.2 - i * 0.65) * 0.14;
      tb.rotation.x = p.tailLift * (i === 0 ? 0.85 : 0.16) + sCurve[i];
      tb.rotation.y = p.tailWave * 0.5 + wave;
    }

    if (wingsPivot.visible) {
      const sweep = 0.16 + p.wingSpread * 0.34;
      const flap = p.wingFlap;
      leftWing.root.rotation.set(0.24 + flap * 0.2, -sweep, -0.14 + flap);
      leftWing.elbow.rotation.z = -0.14 - flap * 0.4;
      rightWing.root.rotation.set(0.24 + flap * 0.2, sweep, 0.14 - flap);
      rightWing.elbow.rotation.z = 0.14 + flap * 0.4;
    }

    if (awakenedFlames.visible) {
      for (let i = 0; i < flameMeshes.length; i++) {
        flameMeshes[i].scale.y = 0.85 + Math.sin(t * 6.5 + i * 1.4) * 0.25;
      }
      spiritFlameMat.opacity = 0.36 + p.auraWeight * 0.32;
    }

    if (ascHalo.visible) {
      ascHalo.rotation.z = t * 0.42;
      haloMat.opacity = 0.46 + Math.sin(t * 2.4) * 0.12;
    }

    const showCircle = currentMagic !== 'none' || currentPose === 'ability' || currentPose === 'roar';
    groundCircleMat.opacity = showCircle ? 0.66 + Math.sin(t * 3.0) * 0.12 : 0.0;
    groundCircle.rotation.z = t * 0.45;
  };

  const applyExprToRig = (e: ByakkoExpressionParams) => {
    for (let i = 0; i < 2; i++) {
      const s = i === 0 ? -1 : 1;
      leftLidMeshes[i].position.y = 0.095 - e.lidClose * 0.018;
      leftBrowMeshes[i].rotation.z = s * (0.12 + e.browTilt * 0.6);
    }
  };

  applyPoseToRig(activePose, 0);
  applyExprToRig(activeExpr);

  return {
    id: 'byakko',
    root,
    bodyPivot,
    getForm: () => currentStage,
    setForm: (stage, instant = false) => {
      currentStage = stage;
      applyStageVisuals(stage);
      if (instant) {
        activePose = sampleByakkoPose(currentPose, 0, currentStage);
        applyPoseToRig(activePose, 0);
      }
    },
    getPose: () => currentPose,
    setPose: (pose, instant = false) => {
      currentPose = pose;
      if (instant) {
        activePose = sampleByakkoPose(pose, 0, currentStage);
        applyPoseToRig(activePose, 0);
      }
    },
    getExpression: () => currentExpr,
    setExpression: (expr, instant = false) => {
      currentExpr = expr;
      if (instant) {
        activeExpr = sampleByakkoExpression(expr);
        applyExprToRig(activeExpr);
      }
    },
    getMagic: () => currentMagic,
    setMagic: (magic) => {
      currentMagic = magic;
    },
    updateAnimation: (time, dt) => {
      const targetPose = sampleByakkoPose(currentPose, time, currentStage);
      const blend = 1 - Math.exp(-Math.min(0.1, Math.max(0.001, dt)) * 9);
      activePose = lerpByakkoPose(activePose, targetPose, blend);
      const targetExpr = sampleByakkoExpression(currentExpr);
      activeExpr = lerpByakkoExpression(activeExpr, targetExpr, blend);
      applyPoseToRig(activePose, time);
      applyExprToRig(activeExpr);
    },
    getJointNames: () => [...jointNames],
    getStats: res.getStats,
    dispose: res.dispose,
  };
}
