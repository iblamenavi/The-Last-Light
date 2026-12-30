import * as THREE from 'three';
import { mulberry32 } from './types';

export interface CharacterCanvasTextures {
  makeCanvas: (w: number, h: number) => [HTMLCanvasElement, CanvasRenderingContext2D];
  createCrackedSkinTextures: (opts: {
    baseHex: string;
    crackCore: string;
    crackEdge: string;
    seed: number;
    size?: number;
  }) => { albedo: THREE.CanvasTexture; emissive: THREE.CanvasTexture };
  createEmblemTexture: (opts: {
    bgHex: string;
    ringHex: string;
    coreHex: string;
    variant: 'sura' | 'compass' | 'healing';
    size?: number;
  }) => THREE.CanvasTexture;
  createMagicCircleTexture: (opts: {
    primary: string;
    secondary: string;
    size?: number;
  }) => THREE.CanvasTexture;
  createRobeTrimTexture: (opts: {
    baseHex: string;
    trimHex: string;
    runeHex: string;
    seed: number;
    size?: number;
  }) => THREE.CanvasTexture;
}

export function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')!];
}

export function createCrackedSkinTextures(opts: {
  baseHex: string;
  crackCore: string;
  crackEdge: string;
  seed: number;
  size?: number;
}): { albedo: THREE.CanvasTexture; emissive: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
  const size = opts.size ?? 512;
  const rand = mulberry32(opts.seed);
  const [ac, ax] = makeCanvas(size, size);
  const [ec, ex] = makeCanvas(size, size);
  const [bc, bx] = makeCanvas(size, size);

  ax.fillStyle = opts.baseHex;
  ax.fillRect(0, 0, size, size);
  ex.fillStyle = '#000000';
  ex.fillRect(0, 0, size, size);
  bx.fillStyle = '#b0b0b0';
  bx.fillRect(0, 0, size, size);

  // Subtle dark obsidian/charcoal surface variation + micro-relief grain
  for (let i = 0; i < 120; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 8 + rand() * 36;
    const g = ax.createRadialGradient(x, y, 2, x, y, r);
    const bright = rand() > 0.65;
    g.addColorStop(0, bright ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.34)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ax.fillStyle = g;
    ax.beginPath();
    ax.arc(x, y, r, 0, Math.PI * 2);
    ax.fill();

    bx.fillStyle = bright ? 'rgba(220,220,220,0.16)' : 'rgba(95,95,95,0.18)';
    bx.beginPath();
    bx.arc(x, y, r * 0.65, 0, Math.PI * 2);
    bx.fill();
  }

  const drawCrack = (
    ctx: CanvasRenderingContext2D,
    color: string,
    width: number,
    pts: Array<[number, number]>
  ) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let s = 1; s < pts.length; s++) ctx.lineTo(pts[s][0], pts[s][1]);
    ctx.stroke();
  };

  for (let i = 0; i < 34; i++) {
    const pts: Array<[number, number]> = [[rand() * size, rand() * size]];
    let a = rand() * Math.PI * 2;
    const steps = 4 + Math.floor(rand() * 5);
    for (let s = 0; s < steps; s++) {
      a += (rand() - 0.5) * 0.92;
      const len = 14 + rand() * 26;
      const prev = pts[pts.length - 1];
      pts.push([prev[0] + Math.cos(a) * len, prev[1] + Math.sin(a) * len]);
    }
    // Layered soft halo -> hot edge -> bright glowing core
    ex.save();
    ex.globalAlpha = 0.24;
    drawCrack(ex, opts.crackEdge, 14, pts);
    ex.globalAlpha = 0.72;
    drawCrack(ex, opts.crackEdge, 5.8, pts);
    ex.globalAlpha = 1;
    drawCrack(ex, opts.crackCore, 2.0, pts);
    ex.restore();

    drawCrack(ax, 'rgba(0,0,0,0.68)', 8.5, pts);
    drawCrack(ax, opts.crackEdge, 4.2, pts);
    drawCrack(ax, opts.crackCore, 1.6, pts);

    // Carved bump trench with slightly raised charred ridge
    drawCrack(bx, '#e8e8e8', 11.0, pts);
    drawCrack(bx, '#101010', 4.6, pts);
  }

  const albedo = new THREE.CanvasTexture(ac);
  albedo.colorSpace = THREE.SRGBColorSpace;
  albedo.wrapS = albedo.wrapT = THREE.RepeatWrapping;

  const emissive = new THREE.CanvasTexture(ec);
  emissive.colorSpace = THREE.SRGBColorSpace;
  emissive.wrapS = emissive.wrapT = THREE.RepeatWrapping;

  const bump = new THREE.CanvasTexture(bc);
  bump.wrapS = bump.wrapT = THREE.RepeatWrapping;

  return { albedo, emissive, bump };
}

/**
 * Generates smooth Gaussian radial soft-glow sprite/plane texture for layered energy halos.
 */
export function createSoftGlowTexture(innerHex: string, midHex: string, size = 256): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(size, size);
  const cx = size / 2;
  const cy = size / 2;
  const r = size * 0.49;
  const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
  g.addColorStop(0.0, innerHex);
  g.addColorStop(0.28, `${midHex}b8`);
  g.addColorStop(0.62, `${midHex}38`);
  g.addColorStop(1.0, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Generates organic PBR skin textures with subtle warm/cool mottle, micro-pores & roughness map.
 */
export function createSkinPBRTextures(opts: {
  skinHex: string;
  shadowHex: string;
  highlightHex: string;
  seed: number;
  size?: number;
}): { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture; roughnessMap: THREE.CanvasTexture } {
  const size = opts.size ?? 512;
  const rand = mulberry32(opts.seed);
  const [ac, ax] = makeCanvas(size, size);
  const [bc, bx] = makeCanvas(size, size);
  const [rc, rx] = makeCanvas(size, size);

  ax.fillStyle = opts.skinHex;
  ax.fillRect(0, 0, size, size);
  bx.fillStyle = '#808080';
  bx.fillRect(0, 0, size, size);
  rx.fillStyle = '#a0a0a0'; // ~0.62 base roughness
  rx.fillRect(0, 0, size, size);

  for (let i = 0; i < 220; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const rad = 10 + rand() * 34;
    const isWarm = rand() > 0.48;
    const g = ax.createRadialGradient(x, y, 2, x, y, rad);
    g.addColorStop(0, isWarm ? `${opts.highlightHex}1c` : `${opts.shadowHex}20`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ax.fillStyle = g;
    ax.beginPath();
    ax.arc(x, y, rad, 0, Math.PI * 2);
    ax.fill();

    rx.fillStyle = isWarm ? 'rgba(130,130,130,0.12)' : 'rgba(195,195,195,0.12)';
    rx.beginPath();
    rx.arc(x, y, rad * 0.85, 0, Math.PI * 2);
    rx.fill();
  }

  for (let i = 0; i < 1600; i++) {
    const x = rand() * size;
    const y = rand() * size;
    bx.fillStyle = rand() > 0.5 ? 'rgba(165,165,165,0.22)' : 'rgba(95,95,95,0.22)';
    bx.fillRect(x, y, 2, 2);
  }

  const map = new THREE.CanvasTexture(ac);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  const bumpMap = new THREE.CanvasTexture(bc);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  const roughnessMap = new THREE.CanvasTexture(rc);
  roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;
  return { map, bumpMap, roughnessMap };
}

/**
 * Generates rich woven brocade fabric PBR textures with natural vertical folds, recessed AO,
 * raised metallic hem embroidery (separate roughness & bump!), and zero flat plastic sheen.
 */
export function createFabricPBRTextures(opts: {
  baseHex: string;
  trimHex: string;
  runeHex: string;
  seed: number;
  withHem?: boolean;
  size?: number;
}): { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture; roughnessMap: THREE.CanvasTexture } {
  const size = opts.size ?? 512;
  const rand = mulberry32(opts.seed);
  const withHem = opts.withHem ?? true;
  const [ac, ax] = makeCanvas(size, size);
  const [bc, bx] = makeCanvas(size, size);
  const [rc, rx] = makeCanvas(size, size);

  ax.fillStyle = opts.baseHex;
  ax.fillRect(0, 0, size, size);
  bx.fillStyle = '#808080';
  bx.fillRect(0, 0, size, size);
  rx.fillStyle = '#d4d4d4'; // Matte woven silk/wool ~0.83
  rx.fillRect(0, 0, size, size);

  // Soft vertical draped fold shading + bump height so flat panels read deeply folded
  for (let x = 0; x < size; x += 32) {
    const g = ax.createLinearGradient(x, 0, x + 32, 0);
    g.addColorStop(0.0, 'rgba(0,0,0,0.22)');
    g.addColorStop(0.45, 'rgba(255,255,255,0.09)');
    g.addColorStop(0.55, 'rgba(255,255,255,0.04)');
    g.addColorStop(1.0, 'rgba(0,0,0,0.22)');
    ax.fillStyle = g;
    ax.fillRect(x, 0, 32, size);

    const bg = bx.createLinearGradient(x, 0, x + 32, 0);
    bg.addColorStop(0.0, '#4a4a4a');
    bg.addColorStop(0.5, '#b8b8b8');
    bg.addColorStop(1.0, '#4a4a4a');
    bx.fillStyle = bg;
    bx.fillRect(x, 0, 32, size);
  }

  // Fine woven twill cross-hatch
  for (let y = 0; y < size; y += 3) {
    ax.fillStyle = y % 6 === 0 ? 'rgba(255,255,255,0.032)' : 'rgba(0,0,0,0.055)';
    ax.fillRect(0, y, size, 1.5);
    bx.fillStyle = y % 6 === 0 ? 'rgba(200,200,200,0.24)' : 'rgba(70,70,70,0.24)';
    bx.fillRect(0, y, size, 1.5);
  }
  for (let x = 0; x < size; x += 4) {
    ax.fillStyle = 'rgba(0,0,0,0.025)';
    ax.fillRect(x, 0, 1, size);
  }

  // Subtle fabric slub variation & ambient occlusion darkening near top/bottom seams
  const seamAo = ax.createLinearGradient(0, 0, 0, size);
  seamAo.addColorStop(0.0, 'rgba(0,0,0,0.28)');
  seamAo.addColorStop(0.14, 'rgba(0,0,0,0)');
  seamAo.addColorStop(0.84, 'rgba(0,0,0,0)');
  seamAo.addColorStop(1.0, 'rgba(0,0,0,0.34)');
  ax.fillStyle = seamAo;
  ax.fillRect(0, 0, size, size);

  for (let i = 0; i < 240; i++) {
    ax.fillStyle = `rgba(255,255,255,${(rand() * 0.038).toFixed(3)})`;
    ax.fillRect(rand() * size, rand() * size, 2 + rand() * 9, 1.5);
  }

  if (withHem) {
    // Raised metallic gold/silver/violet hem borders (low roughness = gleams like stitched thread!)
    const drawTrimBand = (y: number, h: number, color: string) => {
      ax.fillStyle = color;
      ax.fillRect(0, y, size, h);
      bx.fillStyle = '#ececec';
      bx.fillRect(0, y, size, h);
      rx.fillStyle = '#484848'; // Shiny metallic thread ~0.28 roughness
      rx.fillRect(0, y, size, h);
    };
    drawTrimBand(size - 24, 10, opts.trimHex);
    drawTrimBand(size - 40, 4, opts.trimHex);
    drawTrimBand(size - 98, 4, opts.trimHex);
    drawTrimBand(14, 5, opts.trimHex);

    // Ornate raised diamond & lotus filigree
    const drawOrn = (ctx: CanvasRenderingContext2D, color: string, lw: number) => {
      ctx.strokeStyle = color;
      ctx.lineWidth = lw;
      for (let x = 16; x < size; x += 48) {
        ctx.beginPath();
        ctx.moveTo(x, size - 68);
        ctx.lineTo(x + 18, size - 90);
        ctx.lineTo(x + 36, size - 68);
        ctx.lineTo(x + 18, size - 46);
        ctx.closePath();
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(x + 18, size - 68, 5.5, 0, Math.PI * 2);
        ctx.stroke();
      }
    };
    drawOrn(ax, opts.runeHex, 3.2);
    drawOrn(bx, '#ffffff', 4.0);
    drawOrn(rx, '#424242', 4.0);
  }

  const map = new THREE.CanvasTexture(ac);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.ClampToEdgeWrapping;
  const bumpMap = new THREE.CanvasTexture(bc);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.ClampToEdgeWrapping;
  const roughnessMap = new THREE.CanvasTexture(rc);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.ClampToEdgeWrapping;
  return { map, bumpMap, roughnessMap };
}

/**
 * Generates pebbled leather PBR textures with edge wear & subtle stitching.
 */
export function createLeatherPBRTextures(opts: {
  baseHex: string;
  wearHex: string;
  seed: number;
  size?: number;
}): { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture; roughnessMap: THREE.CanvasTexture } {
  const size = opts.size ?? 256;
  const rand = mulberry32(opts.seed);
  const [ac, ax] = makeCanvas(size, size);
  const [bc, bx] = makeCanvas(size, size);
  const [rc, rx] = makeCanvas(size, size);

  ax.fillStyle = opts.baseHex;
  ax.fillRect(0, 0, size, size);
  bx.fillStyle = '#787878';
  bx.fillRect(0, 0, size, size);
  rx.fillStyle = '#8e8e8e';
  rx.fillRect(0, 0, size, size);

  for (let i = 0; i < 650; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 1.5 + rand() * 3.2;
    ax.fillStyle = rand() > 0.72 ? `${opts.wearHex}28` : 'rgba(0,0,0,0.22)';
    ax.beginPath();
    ax.arc(x, y, r, 0, Math.PI * 2);
    ax.fill();
    bx.fillStyle = rand() > 0.4 ? '#b8b8b8' : '#4a4a4a';
    bx.beginPath();
    bx.arc(x, y, r * 0.9, 0, Math.PI * 2);
    bx.fill();
    rx.fillStyle = rand() > 0.5 ? '#6e6e6e' : '#b2b2b2';
    rx.fillRect(x, y, r, r);
  }
  const map = new THREE.CanvasTexture(ac);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  const bumpMap = new THREE.CanvasTexture(bc);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  const roughnessMap = new THREE.CanvasTexture(rc);
  roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;
  return { map, bumpMap, roughnessMap };
}

/**
 * Generates brushed, forged, subtly engraved metal PBR maps so gold looks like real metal.
 */
export function createEngravedMetalTextures(opts: {
  baseHex: string;
  patinaHex: string;
  seed: number;
  size?: number;
}): { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture; roughnessMap: THREE.CanvasTexture } {
  const size = opts.size ?? 256;
  const rand = mulberry32(opts.seed);
  const [ac, ax] = makeCanvas(size, size);
  const [bc, bx] = makeCanvas(size, size);
  const [rc, rx] = makeCanvas(size, size);

  ax.fillStyle = opts.baseHex;
  ax.fillRect(0, 0, size, size);
  bx.fillStyle = '#909090';
  bx.fillRect(0, 0, size, size);
  rx.fillStyle = '#484848'; // ~0.28 metallic sheen
  rx.fillRect(0, 0, size, size);

  for (let i = 0; i < 320; i++) {
    const y = rand() * size;
    ax.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.08)' : `${opts.patinaHex}38`;
    ax.fillRect(0, y, size, 1 + rand() * 1.4);
    bx.fillStyle = rand() > 0.5 ? 'rgba(215,215,215,0.3)' : 'rgba(85,85,85,0.3)';
    bx.fillRect(0, y, size, 1);
    rx.fillStyle = rand() > 0.6 ? '#767676' : '#343434';
    rx.fillRect(0, y, size, 1.5);
  }
  // Subtle engraved scroll wave
  ax.strokeStyle = `${opts.patinaHex}66`;
  bx.strokeStyle = '#383838';
  ax.lineWidth = 2;
  bx.lineWidth = 2.4;
  for (let row = 0; row < 4; row++) {
    const cy = (row + 0.5) * (size / 4);
    ax.beginPath();
    bx.beginPath();
    for (let x = 0; x <= size; x += 12) {
      const y = cy + Math.sin((x / size) * Math.PI * 6) * 8;
      if (x === 0) {
        ax.moveTo(x, y);
        bx.moveTo(x, y);
      } else {
        ax.lineTo(x, y);
        bx.lineTo(x, y);
      }
    }
    ax.stroke();
    bx.stroke();
  }

  const map = new THREE.CanvasTexture(ac);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  const bumpMap = new THREE.CanvasTexture(bc);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  const roughnessMap = new THREE.CanvasTexture(rc);
  roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;
  return { map, bumpMap, roughnessMap };
}

/**
 * Generates silky longitudinal hair-strand PBR maps with root-to-tip shading and sheen band.
 */
export function createHairStrandTextures(opts: {
  baseHex: string;
  highlightHex: string;
  shadowHex: string;
  seed: number;
  size?: number;
}): { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture; roughnessMap: THREE.CanvasTexture } {
  const size = opts.size ?? 256;
  const rand = mulberry32(opts.seed);
  const [ac, ax] = makeCanvas(size, size);
  const [bc, bx] = makeCanvas(size, size);
  const [rc, rx] = makeCanvas(size, size);

  const vGrad = ax.createLinearGradient(0, 0, 0, size);
  vGrad.addColorStop(0.0, opts.shadowHex);
  vGrad.addColorStop(0.28, opts.baseHex);
  vGrad.addColorStop(0.55, opts.highlightHex);
  vGrad.addColorStop(0.88, opts.baseHex);
  vGrad.addColorStop(1.0, opts.shadowHex);
  ax.fillStyle = vGrad;
  ax.fillRect(0, 0, size, size);

  bx.fillStyle = '#808080';
  bx.fillRect(0, 0, size, size);
  const rGrad = rx.createLinearGradient(0, 0, 0, size);
  rGrad.addColorStop(0.0, '#b8b8b8');
  rGrad.addColorStop(0.5, '#585858'); // Glossy hair mid-band
  rGrad.addColorStop(1.0, '#b0b0b0');
  rx.fillStyle = rGrad;
  rx.fillRect(0, 0, size, size);

  for (let i = 0; i < 380; i++) {
    const x = rand() * size;
    const isLight = rand() > 0.45;
    ax.strokeStyle = isLight ? `${opts.highlightHex}55` : `${opts.shadowHex}66`;
    ax.lineWidth = 1.0 + rand() * 1.4;
    ax.beginPath();
    ax.moveTo(x, 0);
    ax.lineTo(x + (rand() - 0.5) * 4, size);
    ax.stroke();

    bx.strokeStyle = isLight ? 'rgba(220,220,220,0.45)' : 'rgba(42,42,42,0.45)';
    bx.lineWidth = 1.2;
    bx.beginPath();
    bx.moveTo(x, 0);
    bx.lineTo(x, size);
    bx.stroke();
  }

  const map = new THREE.CanvasTexture(ac);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  const bumpMap = new THREE.CanvasTexture(bc);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  const roughnessMap = new THREE.CanvasTexture(rc);
  roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;
  return { map, bumpMap, roughnessMap };
}

export function createEmblemTexture(opts: {
  bgHex: string;
  ringHex: string;
  coreHex: string;
  variant: 'sura' | 'compass' | 'healing';
  size?: number;
}): THREE.CanvasTexture {
  const size = opts.size ?? 256;
  const [c, ctx] = makeCanvas(size, size);
  const cx = size / 2;
  const cy = size / 2;
  const r = size * 0.42;

  ctx.clearRect(0, 0, size, size);
  if (opts.bgHex !== 'transparent') {
    ctx.fillStyle = opts.bgHex;
    ctx.beginPath();
    ctx.arc(cx, cy, r * 1.08, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.strokeStyle = opts.ringHex;
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.stroke();

  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.78, 0, Math.PI * 2);
  ctx.stroke();

  if (opts.variant === 'sura') {
    ctx.fillStyle = opts.coreHex;
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 - Math.PI / 2;
      const rad = i % 2 === 0 ? r * 0.92 : r * 0.28;
      const px = cx + Math.cos(a) * rad;
      const py = cy + Math.sin(a) * rad;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = opts.ringHex;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.56, 0, Math.PI * 2);
    ctx.stroke();
  } else if (opts.variant === 'compass') {
    ctx.strokeStyle = opts.coreHex;
    ctx.lineWidth = 4;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * r * 0.22, cy + Math.sin(a) * r * 0.22);
      ctx.lineTo(cx + Math.cos(a) * r * 0.95, cy + Math.sin(a) * r * 0.95);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(cx, cy - r * 0.58);
    ctx.lineTo(cx + r * 0.58, cy);
    ctx.lineTo(cx, cy + r * 0.58);
    ctx.lineTo(cx - r * 0.58, cy);
    ctx.closePath();
    ctx.stroke();
  } else {
    ctx.strokeStyle = opts.coreHex;
    ctx.lineWidth = 5;
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      ctx.beginPath();
      ctx.ellipse(cx, cy, r * 0.62, r * 0.24, a, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.fillStyle = opts.coreHex;
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.16, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createMagicCircleTexture(opts: {
  primary: string;
  secondary: string;
  size?: number;
}): THREE.CanvasTexture {
  const size = opts.size ?? 512;
  const [c, ctx] = makeCanvas(size, size);
  const cx = size / 2;
  const cy = size / 2;
  const r = size * 0.44;

  ctx.clearRect(0, 0, size, size);
  const glow = ctx.createRadialGradient(cx, cy, r * 0.08, cx, cy, r * 1.08);
  glow.addColorStop(0, `${opts.primary}38`);
  glow.addColorStop(0.65, `${opts.secondary}18`);
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(cx, cy, r * 1.08, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = opts.primary;
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = opts.secondary;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.84, 0, Math.PI * 2);
  ctx.stroke();

  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.46, 0, Math.PI * 2);
  ctx.stroke();

  for (let rot = 0; rot < 2; rot++) {
    ctx.strokeStyle = rot === 0 ? opts.primary : opts.secondary;
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + (rot * Math.PI) / 4;
      const px = cx + Math.cos(a) * r * 0.82;
      const py = cy + Math.sin(a) * r * 0.82;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.stroke();
  }

  ctx.strokeStyle = opts.primary;
  ctx.lineWidth = 2.5;
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    const len = i % 3 === 0 ? 0.14 : 0.08;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * r * 0.85, cy + Math.sin(a) * r * 0.85);
    ctx.lineTo(cx + Math.cos(a) * r * (0.85 + len), cy + Math.sin(a) * r * (0.85 + len));
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createRobeTrimTexture(opts: {
  baseHex: string;
  trimHex: string;
  runeHex: string;
  seed: number;
  size?: number;
}): THREE.CanvasTexture {
  const size = opts.size ?? 512;
  const rand = mulberry32(opts.seed);
  const [c, ctx] = makeCanvas(size, size);

  ctx.fillStyle = opts.baseHex;
  ctx.fillRect(0, 0, size, size);

  // Subtle woven silk/linen texture + vertical draped shade bands
  for (let x = 0; x < size; x += 24) {
    const g = ctx.createLinearGradient(x, 0, x + 24, 0);
    g.addColorStop(0, 'rgba(0,0,0,0.06)');
    g.addColorStop(0.5, 'rgba(255,255,255,0.04)');
    g.addColorStop(1, 'rgba(0,0,0,0.06)');
    ctx.fillStyle = g;
    ctx.fillRect(x, 0, 24, size);
  }
  for (let y = 0; y < size; y += 3) {
    ctx.fillStyle = y % 6 === 0 ? 'rgba(255,255,255,0.025)' : 'rgba(0,0,0,0.045)';
    ctx.fillRect(0, y, size, 1.5);
  }
  for (let i = 0; i < 120; i++) {
    ctx.fillStyle = `rgba(255,255,255,${(rand() * 0.032).toFixed(3)})`;
    ctx.fillRect(rand() * size, rand() * size, 2 + rand() * 8, 2);
  }

  // Ornate bottom hem border + gold filigree
  ctx.fillStyle = opts.trimHex;
  ctx.fillRect(0, size - 22, size, 8);
  ctx.fillRect(0, size - 36, size, 3);
  ctx.fillRect(0, size - 96, size, 3);

  // Repeated intricate diamond & lotus rune embroidery along hem
  ctx.strokeStyle = opts.runeHex;
  ctx.lineWidth = 3;
  for (let x = 16; x < size; x += 48) {
    ctx.beginPath();
    ctx.moveTo(x, size - 66);
    ctx.lineTo(x + 18, size - 88);
    ctx.lineTo(x + 36, size - 66);
    ctx.lineTo(x + 18, size - 44);
    ctx.closePath();
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(x + 18, size - 66, 5.5, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Subtle vertical embroidered border stripe near top
  ctx.strokeStyle = opts.trimHex;
  ctx.globalAlpha = 0.55;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(0, 18);
  ctx.lineTo(size, 18);
  ctx.stroke();
  ctx.globalAlpha = 1;

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

/**
 * Generates subtle painted iris canvas texture with multi-tone radial depth and dark limbal ring.
 */
function createIrisTexture(hexColor: number): THREE.CanvasTexture {
  const size = 128;
  const [c, ctx] = makeCanvas(size, size);
  const col = new THREE.Color(hexColor);
  const cx = size / 2;
  const cy = size / 2;
  const r = size * 0.48;

  const darkRim = col.clone().multiplyScalar(0.32).getStyle();
  const mid = col.getStyle();
  const bright = col.clone().lerp(new THREE.Color(0xffffff), 0.48).getStyle();

  ctx.fillStyle = darkRim;
  ctx.fillRect(0, 0, size, size);

  const g = ctx.createRadialGradient(cx, cy + 8, r * 0.12, cx, cy, r);
  g.addColorStop(0.0, '#070a12');
  g.addColorStop(0.28, '#090e1a');
  g.addColorStop(0.32, bright);
  g.addColorStop(0.65, mid);
  g.addColorStop(0.92, darkRim);
  g.addColorStop(1.0, '#05080f');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();

  // Radial iris fibers
  ctx.strokeStyle = 'rgba(255,255,255,0.16)';
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 20; i++) {
    const a = (i / 20) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * r * 0.34, cy + Math.sin(a) * r * 0.34);
    ctx.lineTo(cx + Math.cos(a) * r * 0.85, cy + Math.sin(a) * r * 0.85);
    ctx.stroke();
  }

  // Dual anime catchlights
  ctx.fillStyle = 'rgba(255,255,255,0.95)';
  ctx.beginPath();
  ctx.arc(cx - r * 0.28, cy - r * 0.28, r * 0.17, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(cx + r * 0.24, cy + r * 0.26, r * 0.08, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Generates procedural individual feather blade albedo + soft alpha feather barb texture.
 */
function createFeatherTexture(baseHex: number, midHex: number, tipHex: number): {
  map: THREE.CanvasTexture;
  alphaMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const w = 128;
  const h = 256;
  const [ac, ax] = makeCanvas(w, h);
  const [mc, mx] = makeCanvas(w, h);
  const [bc, bx] = makeCanvas(w, h);

  const bCol = new THREE.Color(baseHex).getStyle();
  const mCol = new THREE.Color(midHex).getStyle();
  const tCol = new THREE.Color(tipHex).getStyle();

  const grad = ax.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0.0, bCol);
  grad.addColorStop(0.42, mCol);
  grad.addColorStop(0.84, tCol);
  grad.addColorStop(1.0, tCol);
  ax.fillStyle = grad;
  ax.fillRect(0, 0, w, h);

  mx.fillStyle = '#000000';
  mx.fillRect(0, 0, w, h);
  bx.fillStyle = '#707070';
  bx.fillRect(0, 0, w, h);

  // Soft ROUNDED curved organic feather blade silhouette (NO sharp flat triangle tips!)
  mx.fillStyle = '#ffffff';
  mx.beginPath();
  mx.moveTo(w * 0.5, 4);
  mx.bezierCurveTo(w * 0.88, h * 0.14, w * 0.96, h * 0.62, w * 0.72, h * 0.88);
  mx.quadraticCurveTo(w * 0.5, h * 0.99, w * 0.28, h * 0.88);
  mx.bezierCurveTo(w * 0.04, h * 0.62, w * 0.12, h * 0.14, w * 0.5, 4);
  mx.closePath();
  mx.fill();

  // Delicate curved vane striations & bump shading along barbs
  mx.strokeStyle = 'rgba(0,0,0,0.42)';
  mx.lineWidth = 2.2;
  ax.strokeStyle = 'rgba(255,255,255,0.24)';
  ax.lineWidth = 1.6;
  bx.strokeStyle = 'rgba(220,220,220,0.52)';
  bx.lineWidth = 1.8;
  for (let y = 14; y < h - 18; y += 8) {
    ax.beginPath();
    ax.moveTo(w * 0.5, y);
    ax.quadraticCurveTo(w * 0.28, y + 6, w * 0.12, y + 18);
    ax.moveTo(w * 0.5, y);
    ax.quadraticCurveTo(w * 0.72, y + 6, w * 0.88, y + 18);
    ax.stroke();

    bx.beginPath();
    bx.moveTo(w * 0.5, y);
    bx.lineTo(w * 0.14, y + 16);
    bx.moveTo(w * 0.5, y);
    bx.lineTo(w * 0.86, y + 16);
    bx.stroke();

    if (y % 32 === 14) {
      mx.beginPath();
      mx.moveTo(w * 0.04, y + 10);
      mx.lineTo(w * 0.22, y + 2);
      mx.moveTo(w * 0.96, y + 10);
      mx.lineTo(w * 0.78, y + 2);
      mx.stroke();
    }
  }

  // Luminous rounded central feather shaft (rachis)
  ax.strokeStyle = 'rgba(255,255,255,0.78)';
  ax.lineWidth = 4;
  ax.beginPath();
  ax.moveTo(w * 0.5, 0);
  ax.quadraticCurveTo(w * 0.48, h * 0.5, w * 0.5, h - 14);
  ax.stroke();
  bx.strokeStyle = '#ffffff';
  bx.lineWidth = 5;
  bx.beginPath();
  bx.moveTo(w * 0.5, 0);
  bx.lineTo(w * 0.5, h - 14);
  bx.stroke();

  const map = new THREE.CanvasTexture(ac);
  map.colorSpace = THREE.SRGBColorSpace;
  const alphaMap = new THREE.CanvasTexture(mc);
  const bumpMap = new THREE.CanvasTexture(bc);
  return { map, alphaMap, bumpMap };
}

/**
 * Ensures any LatheGeometry profile strictly ascends in Y (bottom -> top)
 * so Three.js generates 100% outward-facing triangle winding & normals!
 */
export function buildTaperedLimbGeo(
  length: number,
  topRadius: number,
  midRadius: number,
  botRadius: number,
  midPos = 0.42,
  radialSegments = 16
): THREE.LatheGeometry {
  // STRICTLY ascending Y (-length -> 0) so ALL normals face OUTWARD (fixes inside-out bug!)
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.002, -length),
    new THREE.Vector2(botRadius * 0.82, -length * 0.985),
    new THREE.Vector2(botRadius, -length * 0.91),
    new THREE.Vector2((midRadius + botRadius) * 0.49, -length * 0.68),
    new THREE.Vector2(midRadius, -length * midPos),
    new THREE.Vector2((topRadius + midRadius) * 0.52, -length * 0.24),
    new THREE.Vector2(topRadius, -length * 0.09),
    new THREE.Vector2(topRadius * 0.88, -length * 0.015),
    new THREE.Vector2(0.002, 0),
  ];
  const geo = new THREE.LatheGeometry(pts, radialSegments);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a smooth swept elliptical sculpted hair lock along a 3D CatmullRomCurve3.
 * Guarantees outward-facing triangle winding, smooth shading, and ZERO flat cone corners!
 */
export function buildSculptedHairLockGeo(opts: {
  points: Array<[number, number, number]>;
  baseWidth: number;
  baseThick?: number;
  tipScale?: number;
  tubularSegments?: number;
  radialSegments?: number;
  bulgeAt?: number;
}): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(
    opts.points.map(([x, y, z]) => new THREE.Vector3(x, y, z))
  );
  const tSeg = opts.tubularSegments ?? 14;
  const rSeg = opts.radialSegments ?? 8;
  const bW = opts.baseWidth;
  const bT = opts.baseThick ?? bW * 0.55;
  const tipS = opts.tipScale ?? 0.04;
  const bulgeAt = opts.bulgeAt ?? 0.25;

  const frames = curve.computeFrenetFrames(tSeg, false);
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const pt = new THREE.Vector3();
  const v = new THREE.Vector3();

  for (let i = 0; i <= tSeg; i++) {
    const t = i / tSeg;
    curve.getPointAt(t, pt);
    // Smooth organic swell near upper third, graceful taper to sharp tip
    const profile =
      t < bulgeAt
        ? 0.72 + Math.sin((t / bulgeAt) * Math.PI * 0.5) * 0.44
        : (1 - (t - bulgeAt) / (1 - bulgeAt)) ** 0.78 * (1.16 - tipS) + tipS;
    const rx = bW * profile;
    const rz = bT * profile;

    const N = frames.normals[i];
    const B = frames.binormals[i];

    for (let j = 0; j <= rSeg; j++) {
      const a = (j / rSeg) * Math.PI * 2;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      v.copy(pt).addScaledVector(N, ca * rx).addScaledVector(B, sa * rz);
      positions.push(v.x, v.y, v.z);
      uvs.push(j / rSeg, t);
    }
  }

  const stride = rSeg + 1;
  for (let i = 0; i < tSeg; i++) {
    for (let j = 0; j < rSeg; j++) {
      const a = i * stride + j;
      const b = (i + 1) * stride + j;
      const c = (i + 1) * stride + (j + 1);
      const d = i * stride + (j + 1);
      // Outward CCW winding around curve tangent
      indices.push(a, d, b);
      indices.push(b, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Legacy helper kept for aura wisps / flame accents (uses smooth outward cone winding).
 */
export function buildHairStrandGeo(
  length: number,
  rootWidth: number,
  depth = 0.45,
  curveBack = 0.08
): THREE.BufferGeometry {
  return buildSculptedHairLockGeo({
    points: [
      [0, 0, 0],
      [0, -length * 0.35, -curveBack * 0.2],
      [0, -length * 0.72, -curveBack * 0.65],
      [0, -length, -curveBack],
    ],
    baseWidth: rootWidth * 0.9,
    baseThick: rootWidth * depth,
    tipScale: 0.03,
    tubularSegments: 10,
    radialSegments: 7,
  });
}

/**
 * Builds a thick, softly curved, pleated cloth panel with REAL thickness (front, back,
 * side walls, and beveled hem) so robes NEVER look like flat razor-thin paper cutouts!
 */
export function buildThickDrapedClothGeo(opts: {
  topW: number;
  botW: number;
  length: number;
  thickness?: number;
  foldAmp?: number;
  foldCount?: number;
  flareZ?: number;
  widthSegs?: number;
  heightSegs?: number;
}): THREE.BufferGeometry {
  const wSeg = opts.widthSegs ?? 10;
  const hSeg = opts.heightSegs ?? 10;
  const thick = opts.thickness ?? 0.016;
  const foldAmp = opts.foldAmp ?? 0.018;
  const foldCount = opts.foldCount ?? 2.0;
  const flareZ = opts.flareZ ?? 0.06;

  // Build front and back surfaces + side edges cleanly indexed outward
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const evalSurface = (u: number, v: number, zSide: 1 | -1): [number, number, number] => {
    const w = opts.topW + (opts.botW - opts.topW) * Math.pow(v, 0.88);
    const x = (u - 0.5) * w;
    // Graceful pointed hem dip in center
    const centerPoint = Math.sin(u * Math.PI) * 0.04 * v;
    const y = -(v * opts.length + centerPoint);
    const curveBack = Math.pow(v, 1.55) * flareZ;
    const archX = Math.cos((u - 0.5) * Math.PI) * 0.022;
    const fold = Math.sin(u * Math.PI * 2 * foldCount) * foldAmp * (0.25 + 0.75 * v);
    const z = archX + fold + curveBack + zSide * thick * 0.5;
    return [x, y, z];
  };

  const stride = wSeg + 1;
  // Front (+Z) face: index offset 0
  for (let iy = 0; iy <= hSeg; iy++) {
    const v = iy / hSeg;
    for (let ix = 0; ix <= wSeg; ix++) {
      const u = ix / wSeg;
      const [x, y, z] = evalSurface(u, v, 1);
      positions.push(x, y, z);
      uvs.push(u, 1 - v);
    }
  }
  const backOffset = (hSeg + 1) * stride;
  // Back (-Z) face
  for (let iy = 0; iy <= hSeg; iy++) {
    const v = iy / hSeg;
    for (let ix = 0; ix <= wSeg; ix++) {
      const u = ix / wSeg;
      const [x, y, z] = evalSurface(u, v, -1);
      positions.push(x, y, z);
      uvs.push(u, 1 - v);
    }
  }

  for (let iy = 0; iy < hSeg; iy++) {
    for (let ix = 0; ix < wSeg; ix++) {
      const a = iy * stride + ix;
      const b = a + 1;
      const c = (iy + 1) * stride + ix + 1;
      const d = (iy + 1) * stride + ix;
      // Front face CCW facing +Z
      indices.push(a, d, b);
      indices.push(b, d, c);

      // Back face CCW facing -Z
      const ba = backOffset + a;
      const bb = backOffset + b;
      const bc = backOffset + c;
      const bd = backOffset + d;
      indices.push(ba, bb, bd);
      indices.push(bb, bc, bd);
    }
  }

  // Stitch side rims + bottom hem + top cap so the cloth panel is a closed solid manifold!
  for (let iy = 0; iy < hSeg; iy++) {
    // Left edge (ix = 0)
    const lf0 = iy * stride;
    const lf1 = (iy + 1) * stride;
    const lb0 = backOffset + lf0;
    const lb1 = backOffset + lf1;
    indices.push(lf0, lb0, lf1);
    indices.push(lf1, lb0, lb1);
    // Right edge (ix = wSeg)
    const rf0 = iy * stride + wSeg;
    const rf1 = (iy + 1) * stride + wSeg;
    const rb0 = backOffset + rf0;
    const rb1 = backOffset + rf1;
    indices.push(rf0, rf1, rb0);
    indices.push(rf1, rb1, rb0);
  }
  for (let ix = 0; ix < wSeg; ix++) {
    // Bottom edge (iy = hSeg)
    const bf0 = hSeg * stride + ix;
    const bf1 = bf0 + 1;
    const bb0 = backOffset + bf0;
    const bb1 = backOffset + bf1;
    indices.push(bf0, bb0, bf1);
    indices.push(bf1, bb0, bb1);
    // Top edge (iy = 0) so overhead camera angles see closed fabric thickness
    const tf0 = ix;
    const tf1 = tf0 + 1;
    const tb0 = backOffset + tf0;
    const tb1 = backOffset + tf1;
    indices.push(tf0, tf1, tb0);
    indices.push(tf1, tb1, tb0);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a properly sculpted stylized 3D hand with beveled palm, thumb pad,
 * thumb, and 4 curved individual fingers (optional sharp claws for Abyss forms!).
 */
export function buildSculptedHand(opts: {
  side: -1 | 1; // +1 = anatomical left (+X), -1 = anatomical right (-X)
  scale?: number;
  material: THREE.Material;
  clawMat?: THREE.Material;
  geo: <T extends THREE.BufferGeometry>(g: T) => T;
  curl?: number;
}): { group: THREE.Group; meshes: THREE.Mesh[] } {
  const s = opts.side;
  const sc = opts.scale ?? 1.0;
  const curl = opts.curl ?? 0.24;
  const group = new THREE.Group();
  const meshes: THREE.Mesh[] = [];

  const palmGeo = opts.geo(new THREE.BoxGeometry(0.056 * sc, 0.068 * sc, 0.025 * sc, 2, 2, 2));
  // Round palm corners softly
  const pPos = palmGeo.getAttribute('position');
  for (let i = 0; i < pPos.count; i++) {
    const x = pPos.getX(i);
    const y = pPos.getY(i);
    const z = pPos.getZ(i);
    const nx = x / (0.028 * sc);
    const ny = y / (0.034 * sc);
    const bevel = 1 - Math.max(0, Math.abs(nx) * Math.abs(ny) - 0.5) * 0.25;
    pPos.setXYZ(i, x * bevel, y, z * (1 - 0.2 * nx * nx));
  }
  palmGeo.computeVertexNormals();

  const palm = new THREE.Mesh(palmGeo, opts.material);
  palm.position.set(0, -0.034 * sc, 0);
  palm.castShadow = true;
  group.add(palm);
  meshes.push(palm);

  // Knuckle ridge bridge
  const knuckle = new THREE.Mesh(
    opts.geo(new THREE.CylinderGeometry(0.011 * sc, 0.011 * sc, 0.056 * sc, 8)),
    opts.material
  );
  knuckle.rotation.z = Math.PI / 2;
  knuckle.position.set(0, -0.066 * sc, 0.002 * sc);
  group.add(knuckle);
  meshes.push(knuckle);

  // 4 individually sculpted two-segment fingers (Index, Middle, Ring, Pinky)
  const fingerSpecs = [
    { x: -s * 0.02, len1: 0.028, len2: 0.024, r: 0.0068 }, // Index (toward thumb)
    { x: -s * 0.0065, len1: 0.032, len2: 0.026, r: 0.007 }, // Middle
    { x: s * 0.0075, len1: 0.029, len2: 0.024, r: 0.0066 }, // Ring
    { x: s * 0.02, len1: 0.022, len2: 0.019, r: 0.0056 }, // Pinky
  ];
  const clawGeo = opts.clawMat
    ? opts.geo(new THREE.ConeGeometry(0.0055 * sc, 0.038 * sc, 5))
    : null;

  fingerSpecs.forEach((fp, idx) => {
    const fBase = new THREE.Group();
    fBase.position.set(fp.x * sc, -0.068 * sc, 0.002 * sc);
    fBase.rotation.x = curl + idx * 0.06;
    fBase.rotation.z = s * (idx - 1) * 0.04;
    group.add(fBase);

    const seg1 = new THREE.Mesh(
      opts.geo(new THREE.CapsuleGeometry(fp.r * sc, fp.len1 * sc, 4, 6)),
      opts.material
    );
    seg1.position.y = -fp.len1 * 0.55 * sc;
    fBase.add(seg1);
    meshes.push(seg1);

    const fTip = new THREE.Group();
    fTip.position.y = -fp.len1 * 1.05 * sc;
    fTip.rotation.x = curl * 0.95 + 0.14;
    fBase.add(fTip);

    const seg2 = new THREE.Mesh(
      opts.geo(new THREE.CapsuleGeometry(fp.r * 0.86 * sc, fp.len2 * sc, 4, 6)),
      opts.material
    );
    seg2.position.y = -fp.len2 * 0.55 * sc;
    fTip.add(seg2);
    meshes.push(seg2);

    if (clawGeo && opts.clawMat) {
      const cl = new THREE.Mesh(clawGeo, opts.clawMat);
      cl.rotation.x = Math.PI;
      cl.position.y = -(fp.len2 + 0.018) * sc;
      fTip.add(cl);
    }
  });

  // Opposable sculpted thumb emerging from inner palm edge
  const thumbGrp = new THREE.Group();
  thumbGrp.position.set(-s * 0.03 * sc, -0.026 * sc, 0.01 * sc);
  thumbGrp.rotation.set(0.32, s * -0.45, -s * 0.58);
  group.add(thumbGrp);

  const thumbSeg1 = new THREE.Mesh(
    opts.geo(new THREE.CapsuleGeometry(0.0082 * sc, 0.024 * sc, 4, 6)),
    opts.material
  );
  thumbSeg1.position.y = -0.015 * sc;
  thumbGrp.add(thumbSeg1);
  meshes.push(thumbSeg1);

  const thumbSeg2 = new THREE.Mesh(
    opts.geo(new THREE.CapsuleGeometry(0.007 * sc, 0.02 * sc, 4, 6)),
    opts.material
  );
  thumbSeg2.position.set(0, -0.038 * sc, 0.005 * sc);
  thumbSeg2.rotation.x = 0.35;
  thumbGrp.add(thumbSeg2);
  meshes.push(thumbSeg2);

  if (clawGeo && opts.clawMat) {
    const cl = new THREE.Mesh(clawGeo, opts.clawMat);
    cl.rotation.x = Math.PI + 0.3;
    cl.position.set(0, -0.064 * sc, 0.012 * sc);
    thumbGrp.add(cl);
  }

  return { group, meshes };
}

/**
 * Builds a properly sculpted fantasy boot/sandal with rounded toe box, raised arch,
 * heel counter, and outsole lip (replaces brick-like BoxGeometry feet!).
 */
export function buildSculptedBoot(opts: {
  width: number;
  height: number;
  length: number;
  upperMat: THREE.Material;
  soleMat: THREE.Material;
  trimMat?: THREE.Material;
  geo: <T extends THREE.BufferGeometry>(g: T) => T;
}): THREE.Group {
  const g = new THREE.Group();
  const { width, height, length } = opts;

  // Sculpted upper rounded vamp & toe
  const upperGeo = opts.geo(new THREE.SphereGeometry(0.5, 14, 10));
  const pos = upperGeo.getAttribute('position');
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i) * width;
    let y = pos.getY(i) * height * 1.1;
    let z = pos.getZ(i) * length;
    if (y < -height * 0.28) y = -height * 0.28; // Flat sole bottom
    if (z > 0) x *= 1 - (z / length) * 0.3; // Elegant tapered toe
    pos.setXYZ(i, x, y, z);
  }
  upperGeo.computeVertexNormals();

  const upper = new THREE.Mesh(upperGeo, opts.upperMat);
  upper.position.set(0, -height * 0.36, length * 0.22);
  upper.castShadow = true;
  g.add(upper);

  // Raised sole plate
  const sole = new THREE.Mesh(
    opts.geo(new THREE.BoxGeometry(width * 0.94, height * 0.22, length * 0.92)),
    opts.soleMat
  );
  sole.position.set(0, -height * 0.72, length * 0.22);
  g.add(sole);

  // Ankle collar cuff
  const cuff = new THREE.Mesh(
    opts.geo(new THREE.CylinderGeometry(width * 0.48, width * 0.46, height * 0.65, 12)),
    opts.trimMat ?? opts.upperMat
  );
  cuff.position.set(0, -height * 0.04, 0);
  g.add(cuff);

  return g;
}

/**
 * Builds a sculpted stylized mature anime-fantasy head with defined cheekbones,
 * angular jawline, chin, brow ridge, nose with nostrils, expressive sculpted lips,
 * ears with inner curvature, and layered eyes with radial iris textures.
 */
export interface SculptedHeadRig {
  group: THREE.Group;
  leftBrow: THREE.Group;
  rightBrow: THREE.Group;
  leftLid: THREE.Mesh;
  rightLid: THREE.Mesh;
  leftEyeGlow: THREE.Mesh;
  rightEyeGlow: THREE.Mesh;
  jaw: THREE.Group;
  faceMat: THREE.MeshStandardMaterial;
  eyeIrisMat: THREE.MeshBasicMaterial;
  mouthInner: THREE.Mesh;
  setSkinMaterial: (m: THREE.MeshStandardMaterial) => void;
  setEyeColor: (hex: number) => void;
  setLipColor: (hex: number) => void;
}

export function buildSculptedHead(opts: {
  geo: <T extends THREE.BufferGeometry>(g: T) => T;
  mat: <T extends THREE.Material>(m: T) => T;
  tex?: <T extends THREE.Texture>(t: T) => T;
  skinColor: number;
  browColor: number;
  eyeColor: number;
  lipColor: number;
  widthScale?: number;
  jawWidth?: number;
  cheekWidth?: number;
  lengthScale?: number;
}): SculptedHeadRig {
  const wS = opts.widthScale ?? 1.0;
  const jW = opts.jawWidth ?? 0.92;
  const cW = opts.cheekWidth ?? 1.0;
  const lS = opts.lengthScale ?? 1.0;
  const trackTex = opts.tex ?? (<T extends THREE.Texture>(t: T) => t);

  const group = new THREE.Group();
  const faceSkinPBR = createSkinPBRTextures({
    skinHex: `#${opts.skinColor.toString(16).padStart(6, '0')}`,
    shadowHex: '#5a392e',
    highlightHex: '#f4d9c8',
    seed: opts.skinColor ^ 0x45a3,
  });
  trackTex(faceSkinPBR.map);
  trackTex(faceSkinPBR.bumpMap);
  trackTex(faceSkinPBR.roughnessMap);

  const faceMat = opts.mat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: faceSkinPBR.map,
      bumpMap: faceSkinPBR.bumpMap,
      bumpScale: 0.004,
      roughnessMap: faceSkinPBR.roughnessMap,
      roughness: 0.9,
      metalness: 0.02,
    })
  );
  const browMat = opts.mat(
    new THREE.MeshStandardMaterial({
      color: opts.browColor,
      roughness: 0.68,
      metalness: 0.04,
    })
  );
  const lipMat = opts.mat(
    new THREE.MeshStandardMaterial({
      color: opts.lipColor,
      roughness: 0.48,
      metalness: 0.02,
    })
  );
  const scleraMat = opts.mat(
    new THREE.MeshStandardMaterial({ color: 0xf4f6fb, roughness: 0.18, metalness: 0 })
  );
  const irisCache = new Map<number, THREE.CanvasTexture>();
  const getIrisTex = (hex: number) => {
    let t = irisCache.get(hex);
    if (!t) {
      t = trackTex(createIrisTexture(hex));
      irisCache.set(hex, t);
    }
    return t;
  };
  const eyeIrisMat = opts.mat(
    new THREE.MeshBasicMaterial({ color: 0xffffff, map: getIrisTex(opts.eyeColor) })
  );
  const mouthInnerMat = opts.mat(new THREE.MeshBasicMaterial({ color: 0x261217 }));

  // Higher-resolution sculpted anime-fantasy cranium
  const headGeo = opts.geo(new THREE.SphereGeometry(0.118, 28, 22));
  const pos = headGeo.getAttribute('position');
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);

    x *= wS;
    y *= 1.12 * lS;
    z *= 1.05;

    if (y < 0) {
      const t = Math.min(1, -y / (0.132 * lS));
      // Smooth sculpted jaw taper to refined heroic chin (less elongated/egg-shaped)
      x *= 1 - Math.pow(t, 1.16) * (1 - jW * 0.54);
      if (z > 0) {
        // Cheek fullness + crisp defined chin forward projection
        const cheekFull = Math.sin(Math.min(1, t / 0.52) * Math.PI) * 0.011;
        z += cheekFull + (t > 0.54 ? (t - 0.54) * 0.018 : 0);
      } else {
        z *= 0.85;
      }
      if (t > 0.28 && t < 0.65 && Math.abs(x) > 0.042) {
        x *= 1 + (cW - 0.9) * 0.18;
      }
    } else if (z > 0.03 && y < 0.055) {
      // Sculpted brow ridge plane
      z += 0.013 * (1 - Math.min(1, Math.abs(x) * 6));
    }
    if (z > 0.04 && y > -0.02 && y < 0.032 && Math.abs(x) > 0.03) {
      x *= cW;
    }
    pos.setXYZ(i, x, y, z);
  }
  headGeo.computeVertexNormals();

  const cranium = new THREE.Mesh(headGeo, faceMat);
  cranium.position.y = 0.088 * lS;
  cranium.castShadow = true;
  cranium.receiveShadow = true;
  group.add(cranium);

  // Sculpted ears with gentle outward rim
  const earGeo = opts.geo(new THREE.SphereGeometry(0.024, 10, 10));
  const ears: THREE.Mesh[] = [];
  for (const side of [-1, 1]) {
    const ear = new THREE.Mesh(earGeo, faceMat);
    ear.scale.set(0.42, 1.32, 0.85);
    ear.position.set(side * 0.114 * wS, 0.084 * lS, -0.008);
    ear.rotation.z = side * -0.14;
    ear.rotation.y = side * 0.18;
    group.add(ear);
    ears.push(ear);
  }

  // Sleek sculpted anime nose bridge tapering subtly without stick/bulb look
  const noseBridgePts = [
    new THREE.Vector2(0.002, -0.019),
    new THREE.Vector2(0.0085, -0.014),
    new THREE.Vector2(0.0062, 0.002),
    new THREE.Vector2(0.0042, 0.018),
    new THREE.Vector2(0.002, 0.022),
  ];
  const noseBridgeGeo = opts.geo(new THREE.LatheGeometry(noseBridgePts, 8));
  const noseBridge = new THREE.Mesh(noseBridgeGeo, faceMat);
  noseBridge.scale.set(0.84, 0.92, 1.18);
  noseBridge.position.set(0, 0.072 * lS, 0.128);
  noseBridge.rotation.x = 0.24;
  group.add(noseBridge);

  const eyeY = 0.1 * lS;
  const eyeZ = 0.122;
  const eyeSep = 0.044 * wS;

  const scleraGeo = opts.geo(new THREE.SphereGeometry(0.018, 16, 12));
  const irisGeo = opts.geo(new THREE.CircleGeometry(0.0112, 20));

  const browGeo = opts.geo(
    buildSculptedHairLockGeo({
      points: [
        [-0.023, 0, -0.002],
        [-0.006, 0.003, 0.003],
        [0.012, 0.001, 0.001],
        [0.025, -0.004, -0.006],
      ],
      baseWidth: 0.0044,
      baseThick: 0.0028,
      tipScale: 0.25,
      tubularSegments: 8,
      radialSegments: 6,
    })
  );

  const eyeMeshes: THREE.Mesh[] = [];
  const lids: THREE.Mesh[] = [];
  const brows: THREE.Group[] = [];

  for (const side of [-1, 1]) {
    const eyeGrp = new THREE.Group();
    eyeGrp.position.set(side * eyeSep, eyeY, eyeZ);

    const sclera = new THREE.Mesh(scleraGeo, scleraMat);
    sclera.scale.set(1.3, 0.62, 0.56);
    eyeGrp.add(sclera);

    const iris = new THREE.Mesh(irisGeo, eyeIrisMat);
    iris.position.set(0, -0.001, 0.0108);
    eyeGrp.add(iris);
    eyeMeshes.push(iris);

    // Flush curved upper eyelid arc framing calm focused dark-fantasy eyes
    const lidCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-side * 0.023, 0.0005, 0.0055),
      new THREE.Vector3(0, 0.0078, 0.0098),
      new THREE.Vector3(side * 0.023, 0.0022, 0.004),
    ]);
    const lid = new THREE.Mesh(
      opts.geo(new THREE.TubeGeometry(lidCurve, 10, 0.0048, 6, false)),
      faceMat
    );
    lid.position.set(0, 0.0052, 0.001);
    eyeGrp.add(lid);
    lids.push(lid);

    // Sleek crisp upper eyelash arch framing almond anime eye
    const lashCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-side * 0.023, 0.002, 0.0085),
      new THREE.Vector3(0, 0.0105, 0.012),
      new THREE.Vector3(side * 0.024, 0.0045, 0.0065),
    ]);
    const lash = new THREE.Mesh(
      opts.geo(new THREE.TubeGeometry(lashCurve, 10, 0.0024, 5, false)),
      browMat
    );
    eyeGrp.add(lash);

    group.add(eyeGrp);

    const browPivot = new THREE.Group();
    browPivot.position.set(side * eyeSep, eyeY + 0.024, eyeZ + 0.011);
    const brow = new THREE.Mesh(browGeo, browMat);
    brow.scale.x = side;
    brow.rotation.z = side * -0.08;
    browPivot.add(brow);
    group.add(browPivot);
    brows.push(browPivot);
  }

  // Subtle clean anime closed mouth line + jaw pivot for open/battle expressions
  const jaw = new THREE.Group();
  jaw.position.set(0, 0.041 * lS, 0.104);

  const mouthLineCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.018, -0.001, -0.002),
    new THREE.Vector3(0, 0.0015, 0.003),
    new THREE.Vector3(0.018, -0.001, -0.002),
  ]);
  const upperLip = new THREE.Mesh(
    opts.geo(new THREE.TubeGeometry(mouthLineCurve, 8, 0.0018, 5, false)),
    lipMat
  );
  upperLip.position.set(0, 0.041 * lS, 0.126);
  group.add(upperLip);

  const lowerLipCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.012, 0.0, -0.001),
    new THREE.Vector3(0, -0.0015, 0.002),
    new THREE.Vector3(0.012, 0.0, -0.001),
  ]);
  const lowerLip = new THREE.Mesh(
    opts.geo(new THREE.TubeGeometry(lowerLipCurve, 8, 0.0016, 5, false)),
    lipMat
  );
  lowerLip.position.set(0, -0.004, 0.021);
  jaw.add(lowerLip);

  const mouthInner = new THREE.Mesh(opts.geo(new THREE.PlaneGeometry(0.028, 0.013)), mouthInnerMat);
  mouthInner.position.set(0, -0.001, 0.021);
  mouthInner.visible = false;
  jaw.add(mouthInner);
  group.add(jaw);

  return {
    group,
    leftBrow: brows[0],
    rightBrow: brows[1],
    leftLid: lids[0],
    rightLid: lids[1],
    leftEyeGlow: eyeMeshes[0],
    rightEyeGlow: eyeMeshes[1],
    jaw,
    faceMat,
    eyeIrisMat,
    mouthInner,
    setSkinMaterial: (m) => {
      cranium.material = m;
      noseBridge.material = m;
      lids[0].material = m;
      lids[1].material = m;
      ears.forEach((e) => {
        e.material = m;
      });
    },
    setEyeColor: (hex) => {
      eyeIrisMat.color.setHex(0xffffff);
      eyeIrisMat.map = getIrisTex(hex);
      eyeIrisMat.needsUpdate = true;
    },
    setLipColor: (hex) => {
      lipMat.color.setHex(hex);
    },
  };
}

/**
 * Generates sculpted anatomical torso PBR maps (albedo + bump relief + roughness sheen)
 * so Laringa shows deep sculpted pectorals, sternum, six-pack abs & obliques,
 * while Mota Khassi shows convincing heavy barrel-belly mass, natural folds & navel depth.
 */
export function createSculptedTorsoPBR(opts: {
  skinHex: string;
  shadowHex: string;
  highlightHex: string;
  heavy?: boolean;
  seed?: number;
  size?: number;
}): { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture; roughnessMap: THREE.CanvasTexture } {
  const size = opts.size ?? 512;
  const rand = mulberry32(opts.seed ?? 9912);
  const [ac, ax] = makeCanvas(size, size);
  const [bc, bx] = makeCanvas(size, size);
  const [rc, rx] = makeCanvas(size, size);

  ax.fillStyle = opts.skinHex;
  ax.fillRect(0, 0, size, size);
  bx.fillStyle = '#808080';
  bx.fillRect(0, 0, size, size);
  rx.fillStyle = '#aeaeae'; // ~0.68 matte base
  rx.fillRect(0, 0, size, size);

  // Subtle organic skin pore & warm/cool tone mottle
  for (let i = 0; i < 160; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 10 + rand() * 34;
    const g = ax.createRadialGradient(x, y, 2, x, y, r);
    g.addColorStop(0, rand() > 0.5 ? `${opts.highlightHex}18` : `${opts.shadowHex}1c`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ax.fillStyle = g;
    ax.beginPath();
    ax.arc(x, y, r, 0, Math.PI * 2);
    ax.fill();
  }

  const cx = size * 0.5;
  const sideGrad = ax.createLinearGradient(0, 0, size, 0);
  sideGrad.addColorStop(0.0, 'rgba(0,0,0,0.42)');
  sideGrad.addColorStop(0.22, 'rgba(0,0,0,0.08)');
  sideGrad.addColorStop(0.5, 'rgba(255,255,255,0.08)');
  sideGrad.addColorStop(0.78, 'rgba(0,0,0,0.08)');
  sideGrad.addColorStop(1.0, 'rgba(0,0,0,0.42)');
  ax.fillStyle = sideGrad;
  ax.fillRect(0, 0, size, size);

  const highlightPad = (x: number, y: number, rX: number, rY: number, strength = 0.55) => {
    const g = ax.createRadialGradient(x, y, 4, x, y, Math.max(rX, rY));
    g.addColorStop(0.0, opts.highlightHex);
    g.addColorStop(0.55, `${opts.highlightHex}44`);
    g.addColorStop(1.0, 'rgba(0,0,0,0)');
    ax.save();
    ax.globalAlpha = strength;
    ax.translate(x, y);
    ax.scale(1, rY / rX);
    ax.fillStyle = g;
    ax.beginPath();
    ax.arc(0, 0, rX, 0, Math.PI * 2);
    ax.fill();
    ax.restore();

    const bg = bx.createRadialGradient(x, y, 2, x, y, Math.max(rX, rY));
    bg.addColorStop(0.0, '#f0f0f0');
    bg.addColorStop(0.7, '#b0b0b0');
    bg.addColorStop(1.0, 'rgba(128,128,128,0)');
    bx.save();
    bx.translate(x, y);
    bx.scale(1, rY / rX);
    bx.fillStyle = bg;
    bx.beginPath();
    bx.arc(0, 0, rX, 0, Math.PI * 2);
    bx.fill();
    bx.restore();

    // Raised muscles / belly top get natural satin sheen
    const rg = rx.createRadialGradient(x, y, 2, x, y, Math.max(rX, rY));
    rg.addColorStop(0.0, '#6c6c6c');
    rg.addColorStop(1.0, 'rgba(174,174,174,0)');
    rx.save();
    rx.translate(x, y);
    rx.scale(1, rY / rX);
    rx.fillStyle = rg;
    rx.beginPath();
    rx.arc(0, 0, rX, 0, Math.PI * 2);
    rx.fill();
    rx.restore();
  };

  const groove = (fn: (c: CanvasRenderingContext2D) => void, lw: number, alpha = 0.78) => {
    ax.save();
    ax.strokeStyle = opts.shadowHex;
    ax.lineCap = 'round';
    ax.lineWidth = lw;
    ax.globalAlpha = alpha;
    fn(ax);
    ax.restore();

    bx.save();
    bx.strokeStyle = '#1d1d1d';
    bx.lineCap = 'round';
    bx.lineWidth = lw * 1.15;
    bx.globalAlpha = alpha * 0.9;
    fn(bx);
    bx.restore();
  };

  if (opts.heavy) {
    // Broad heavy chest + thick rounded barrel belly + soft natural folds (NO six-pack!)
    highlightPad(cx - 48, size * 0.25, 58, 38, 0.42);
    highlightPad(cx + 48, size * 0.25, 58, 38, 0.42);
    highlightPad(cx, size * 0.56, 128, 108, 0.55);

    // Heavy under-chest crease
    groove((c) => {
      c.beginPath();
      c.moveTo(cx - 98, size * 0.29);
      c.quadraticCurveTo(cx - 42, size * 0.38, cx - 6, size * 0.31);
      c.moveTo(cx + 98, size * 0.29);
      c.quadraticCurveTo(cx + 42, size * 0.38, cx + 6, size * 0.31);
      c.stroke();
    }, 14, 0.72);

    // Soft side waist/belly weight folds
    groove((c) => {
      c.beginPath();
      c.moveTo(cx - 118, size * 0.5);
      c.quadraticCurveTo(cx - 92, size * 0.59, cx - 102, size * 0.67);
      c.moveTo(cx + 118, size * 0.5);
      c.quadraticCurveTo(cx + 92, size * 0.59, cx + 102, size * 0.67);
      c.moveTo(cx - 92, size * 0.73);
      c.quadraticCurveTo(cx, size * 0.81, cx + 92, size * 0.73);
      c.stroke();
    }, 13, 0.55);

    // Deep recessed navel shadow
    ax.fillStyle = opts.shadowHex;
    ax.globalAlpha = 0.85;
    ax.beginPath();
    ax.ellipse(cx, size * 0.67, 11, 7, 0, 0, Math.PI * 2);
    ax.fill();
    ax.globalAlpha = 1;
    bx.fillStyle = '#0c0c0c';
    bx.beginPath();
    bx.ellipse(cx, size * 0.67, 12, 8, 0, 0, Math.PI * 2);
    bx.fill();
  } else {
    // Sculpted warrior physique: broad pecs, clavicles, sternum valley, 6-pack abs & obliques!
    highlightPad(cx - 44, size * 0.26, 46, 36, 0.68);
    highlightPad(cx + 44, size * 0.26, 46, 36, 0.68);
    for (let row = 0; row < 3; row++) {
      const y = size * (0.43 + row * 0.115);
      highlightPad(cx - 23, y, 22, 24, 0.64);
      highlightPad(cx + 23, y, 22, 24, 0.64);
    }
    // Clavicles + sternum groove
    groove((c) => {
      c.beginPath();
      c.moveTo(cx - 88, size * 0.155);
      c.quadraticCurveTo(cx - 42, size * 0.19, cx - 8, size * 0.195);
      c.moveTo(cx + 88, size * 0.155);
      c.quadraticCurveTo(cx + 42, size * 0.19, cx + 8, size * 0.195);
      c.stroke();
    }, 7.5, 0.72);
    groove((c) => {
      c.beginPath();
      c.moveTo(cx, size * 0.19);
      c.lineTo(cx, size * 0.8);
      c.stroke();
    }, 8.5, 0.8);

    // Bold pectoral lower ridges
    groove((c) => {
      c.beginPath();
      c.moveTo(cx - 92, size * 0.29);
      c.quadraticCurveTo(cx - 48, size * 0.39, cx - 6, size * 0.325);
      c.moveTo(cx + 92, size * 0.29);
      c.quadraticCurveTo(cx + 48, size * 0.39, cx + 6, size * 0.325);
      c.stroke();
    }, 10.5, 0.88);

    // Defined 6-pack abdominal intersections
    groove((c) => {
      for (let row = 0; row < 3; row++) {
        const y = size * (0.48 + row * 0.11);
        c.beginPath();
        c.moveTo(cx - 44, y - 4);
        c.quadraticCurveTo(cx - 22, y + 6, cx - 4, y - 1);
        c.moveTo(cx + 4, y - 1);
        c.quadraticCurveTo(cx + 22, y + 6, cx + 44, y - 4);
        c.stroke();
      }
    }, 7.5, 0.82);

    // Oblique/serratus flank cuts defining V-taper waist
    groove((c) => {
      c.beginPath();
      c.moveTo(cx - 56, size * 0.38);
      c.quadraticCurveTo(cx - 48, size * 0.56, cx - 44, size * 0.76);
      c.moveTo(cx + 56, size * 0.38);
      c.quadraticCurveTo(cx + 48, size * 0.56, cx + 44, size * 0.76);
      c.stroke();
    }, 8.5, 0.68);
  }

  const map = new THREE.CanvasTexture(ac);
  map.colorSpace = THREE.SRGBColorSpace;
  const bumpMap = new THREE.CanvasTexture(bc);
  const roughnessMap = new THREE.CanvasTexture(rc);
  return { map, bumpMap, roughnessMap };
}

export function createSculptedTorsoTexture(opts: {
  skinHex: string;
  shadowHex: string;
  highlightHex: string;
  heavy?: boolean;
  size?: number;
}): THREE.CanvasTexture {
  return createSculptedTorsoPBR(opts).map;
}

/**
 * Builds an articulated, dense, overlapping curved organic feathered spectral wing
 * with rounded feather blades, embossed barb texture, and soft tip energy sheen!
 */
export function buildSpectralWing(opts: {
  side: -1 | 1;
  span: number;
  baseColor: number;
  midColor: number;
  tipColor: number;
  emissiveColor: number;
  emissiveIntensity: number;
  featherCount?: number;
  geo: <T extends THREE.BufferGeometry>(g: T) => T;
  mat: <T extends THREE.Material>(m: T) => T;
  tex?: <T extends THREE.Texture>(t: T) => T;
}): { root: THREE.Group; elbow: THREE.Group } {
  const s = opts.side;
  const span = opts.span;
  const fCount = opts.featherCount ?? 13;
  const trackTex = opts.tex ?? (<T extends THREE.Texture>(t: T) => t);

  const root = new THREE.Group();
  const elbow = new THREE.Group();
  elbow.position.set(s * span * 0.36, span * 0.28, -span * 0.04);
  root.add(elbow);

  const featTex = createFeatherTexture(opts.baseColor, opts.midColor, opts.tipColor);
  trackTex(featTex.map);
  trackTex(featTex.alphaMap);
  trackTex(featTex.bumpMap);

  const boneMat = opts.mat(
    new THREE.MeshStandardMaterial({
      color: opts.baseColor,
      emissive: opts.emissiveColor,
      emissiveIntensity: opts.emissiveIntensity * 0.3,
      roughness: 0.42,
      metalness: 0.16,
    })
  );
  const featherMat = opts.mat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: featTex.map,
      alphaMap: featTex.alphaMap,
      bumpMap: featTex.bumpMap,
      bumpScale: 0.015,
      alphaTest: 0.24,
      emissive: opts.emissiveColor,
      emissiveMap: featTex.map,
      emissiveIntensity: opts.emissiveIntensity * 0.56,
      roughness: 0.42,
      metalness: 0.06,
      side: THREE.DoubleSide,
    })
  );

  // Tapered sculpted arched leading wing bones
  const bone1Curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(s * span * 0.17, span * 0.21, -span * 0.015),
    new THREE.Vector3(s * span * 0.36, span * 0.28, -span * 0.04),
  ]);
  const bone1 = new THREE.Mesh(
    opts.geo(new THREE.TubeGeometry(bone1Curve, 12, span * 0.028, 8, false)),
    boneMat
  );
  bone1.castShadow = true;
  root.add(bone1);

  const bone2Curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(s * span * 0.28, span * 0.12, -span * 0.02),
    new THREE.Vector3(s * span * 0.62, span * 0.03, -span * 0.06),
  ]);
  const bone2 = new THREE.Mesh(
    opts.geo(new THREE.TubeGeometry(bone2Curve, 12, span * 0.018, 7, false)),
    boneMat
  );
  bone2.castShadow = true;
  elbow.add(bone2);

  // Shared curved organic feather blade plane geometry with natural sweep & camber
  const makeFeatherPlane = (len: number, width: number) => {
    const geo = new THREE.PlaneGeometry(width, len, 3, 6);
    geo.translate(0, -len * 0.5, 0);
    const p = geo.getAttribute('position');
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i);
      const t = Math.max(0, Math.min(1, -y / (len || 1)));
      const x = p.getX(i);
      const sweepX = Math.pow(t, 1.8) * s * len * 0.1;
      const camberZ = -Math.pow(t, 1.55) * len * 0.12 + Math.abs(x) * 0.14;
      p.setXYZ(i, x + sweepX, y, camberZ);
    }
    geo.computeVertexNormals();
    return opts.geo(geo);
  };

  // Row 1: Lush inner secondary feathers
  const innerCount = 9;
  for (let i = 0; i < innerCount; i++) {
    const t = i / (innerCount - 1);
    const p = bone1Curve.getPoint(t);
    const len = span * (0.44 + Math.sin(t * Math.PI * 0.85) * 0.25);
    const f = new THREE.Mesh(makeFeatherPlane(len, span * 0.19), featherMat);
    f.position.set(p.x, p.y, p.z - i * 0.006);
    f.rotation.z = s * (-0.12 + t * 0.22);
    f.rotation.x = 0.06;
    f.castShadow = true;
    root.add(f);
  }

  // Row 2: Upper covert layered shoulder plumes
  const upperCount = 7;
  for (let i = 0; i < upperCount; i++) {
    const t = i / (upperCount - 1);
    const p = bone2Curve.getPoint(t * 0.85);
    const len = span * (0.36 - t * 0.1);
    const f = new THREE.Mesh(makeFeatherPlane(len, span * 0.175), featherMat);
    f.position.set(p.x, p.y + span * 0.015, p.z + 0.014 - i * 0.004);
    f.rotation.z = s * (0.32 + t * 0.44);
    f.castShadow = true;
    elbow.add(f);
  }

  // Row 3: Outer sweeping primary flight feathers
  for (let i = 0; i < fCount; i++) {
    const t = i / (fCount - 1 || 1);
    const p = bone2Curve.getPoint(t);
    const len = span * (0.58 + Math.sin(t * Math.PI * 0.72) * 0.36) * (0.94 + t * 0.14);
    const width = span * (0.19 - t * 0.045);
    const f = new THREE.Mesh(makeFeatherPlane(len, width), featherMat);
    f.position.set(p.x, p.y, p.z - i * 0.006);
    f.rotation.z = s * (0.2 + t * 0.96);
    f.rotation.x = 0.08 - t * 0.06;
    f.castShadow = true;
    elbow.add(f);
  }

  return { root, elbow };
}
