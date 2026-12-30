import * as THREE from 'three';

/**
 * Procedural PBR Texture Library for Aurelion Coastal World
 * Zero external files / 404s. Color textures use SRGBColorSpace; bump/data maps stay linear.
 */

export interface CoastalTextureSet {
  basaltMap: THREE.CanvasTexture;
  basaltBump: THREE.CanvasTexture;
  castleStoneMap: THREE.CanvasTexture;
  castleStoneBump: THREE.CanvasTexture;
  cobbleMap: THREE.CanvasTexture;
  cobbleBump: THREE.CanvasTexture;
  timberMap: THREE.CanvasTexture;
  timberBump: THREE.CanvasTexture;
  slateRoofMap: THREE.CanvasTexture;
  slateRoofBump: THREE.CanvasTexture;
  beachRockMap: THREE.CanvasTexture;
  plasterMap: THREE.CanvasTexture;
  crimsonLeafMap: THREE.CanvasTexture;
  runeGlowMap: THREE.CanvasTexture;
  softSprite: THREE.CanvasTexture;
  dispose: () => void;
}

function makeRng(seed: number): () => number {
  let s = seed | 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeCanvas(size = 256): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  return [c, c.getContext('2d')!];
}

function buildTex(
  canvas: HTMLCanvasElement,
  isColor: boolean,
  rx: number,
  ry: number,
  maxAniso: number
): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(canvas);
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(rx, ry);
  t.anisotropy = Math.max(1, maxAniso);
  if (isColor) t.colorSpace = THREE.SRGBColorSpace;
  t.needsUpdate = true;
  return t;
}

function noiseSpeckle(
  ctx: CanvasRenderingContext2D,
  size: number,
  rng: () => number,
  count: number,
  alpha = 0.08
): void {
  for (let i = 0; i < count; i++) {
    const shade = rng() > 0.5 ? 255 : 0;
    ctx.fillStyle = `rgba(${shade},${shade},${shade},${alpha * (0.35 + rng() * 0.8)})`;
    const r = 1 + rng() * 3.2;
    ctx.fillRect(rng() * size, rng() * size, r, r);
  }
}

export function createCoastalTextures(maxAniso = 4): CoastalTextureSet {
  const S = 256;
  const all: THREE.CanvasTexture[] = [];
  const reg = (t: THREE.CanvasTexture) => {
    all.push(t);
    return t;
  };

  // 1. Stratified Coastal Basalt Cliff Rock
  const [bc, bctx] = makeCanvas(S);
  const [bb, bbctx] = makeCanvas(S);
  {
    const rng = makeRng(101);
    bctx.fillStyle = '#363b42';
    bctx.fillRect(0, 0, S, S);
    bbctx.fillStyle = '#787878';
    bbctx.fillRect(0, 0, S, S);

    for (let y = 0; y < S; y += 8) {
      const tone = 42 + Math.floor(rng() * 36);
      const blue = tone + 8;
      const green = tone + 4;
      bctx.fillStyle = `rgba(${tone},${green},${blue},0.55)`;
      bctx.fillRect(0, y, S, 5 + rng() * 9);
      const bv = 80 + Math.floor(rng() * 110);
      bbctx.fillStyle = `rgba(${bv},${bv},${bv},0.65)`;
      bbctx.fillRect(0, y, S, 4 + rng() * 7);
    }
    // Vertical fracture veins
    for (let i = 0; i < 48; i++) {
      const vx = rng() * S;
      const vy = rng() * S;
      const vh = 22 + rng() * 68;
      bctx.fillStyle = 'rgba(18,22,28,0.48)';
      bctx.fillRect(vx, vy, 1.5 + rng() * 2.5, vh);
      bbctx.fillStyle = 'rgba(30,30,30,0.65)';
      bbctx.fillRect(vx, vy, 1.5 + rng() * 2, vh);
    }
    // Subtle moss & salt-spray pockets
    for (let i = 0; i < 26; i++) {
      bctx.fillStyle = rng() > 0.45 ? 'rgba(54,70,48,0.28)' : 'rgba(110,122,134,0.16)';
      bctx.beginPath();
      bctx.ellipse(rng() * S, rng() * S, 10 + rng() * 20, 4 + rng() * 10, rng() * Math.PI, 0, Math.PI * 2);
      bctx.fill();
    }
    noiseSpeckle(bctx, S, rng, 1400, 0.08);
    noiseSpeckle(bbctx, S, rng, 1400, 0.14);
  }

  // 2. Ancient Castle Ashlar Stone Masonry (moss crevices + weathering)
  const [sc, sctx] = makeCanvas(S);
  const [sb, sbctx] = makeCanvas(S);
  {
    const rng = makeRng(202);
    sctx.fillStyle = '#252930';
    sctx.fillRect(0, 0, S, S);
    sbctx.fillStyle = '#282828';
    sbctx.fillRect(0, 0, S, S);
    const rows = 8;
    const rh = S / rows;
    for (let r = 0; r < rows; r++) {
      const cols = 4;
      const cw = S / cols;
      const offset = (r % 2) * (cw * 0.5);
      for (let c = -1; c <= cols; c++) {
        const bx = c * cw + offset + 2;
        const by = r * rh + 2;
        const v = 64 + Math.floor(rng() * 34);
        sctx.fillStyle = `rgb(${v},${v + 2},${v + 6})`;
        sctx.fillRect(bx, by, cw - 4, rh - 4);
        const bv = 135 + Math.floor(rng() * 75);
        sbctx.fillStyle = `rgb(${bv},${bv},${bv})`;
        sbctx.fillRect(bx, by, cw - 4, rh - 4);
        if (rng() > 0.72) {
          sctx.fillStyle = 'rgba(46,64,42,0.28)';
          sctx.fillRect(bx, by + rh - 11, cw - 4, 8);
        }
      }
    }
    noiseSpeckle(sctx, S, rng, 1100, 0.09);
    noiseSpeckle(sbctx, S, rng, 900, 0.11);
  }

  // 3. Mossy Cobblestone Causeway
  const [cc, cctx] = makeCanvas(S);
  const [cb, cbctx] = makeCanvas(S);
  {
    const rng = makeRng(303);
    cctx.fillStyle = '#232a24';
    cctx.fillRect(0, 0, S, S);
    cbctx.fillStyle = '#222222';
    cbctx.fillRect(0, 0, S, S);
    const rows = 10;
    const rh = S / rows;
    for (let r = 0; r < rows; r++) {
      const cols = 6;
      const cw = S / cols;
      const off = (r % 2) * (cw * 0.5);
      for (let c = -1; c <= cols; c++) {
        const sx = c * cw + off + 2;
        const sy = r * rh + 2;
        const v = 66 + Math.floor(rng() * 32);
        cctx.fillStyle = `rgb(${v},${v + 1},${v + 3})`;
        cctx.beginPath();
        cctx.roundRect(sx, sy, cw - 4.5, rh - 4.5, 4);
        cctx.fill();
        const bv = 140 + Math.floor(rng() * 70);
        cbctx.fillStyle = `rgb(${bv},${bv},${bv})`;
        cbctx.beginPath();
        cbctx.roundRect(sx, sy, cw - 4.5, rh - 4.5, 4);
        cbctx.fill();
      }
    }
    noiseSpeckle(cctx, S, rng, 900, 0.08);
  }

  // 4. Sea-Soaked Dark Oak Timber Planks
  const [tc, tctx] = makeCanvas(S);
  const [tb, tbctx] = makeCanvas(S);
  {
    const rng = makeRng(404);
    tctx.fillStyle = '#2c221b';
    tctx.fillRect(0, 0, S, S);
    tbctx.fillStyle = '#363636';
    tbctx.fillRect(0, 0, S, S);
    const planks = 6;
    const pw = S / planks;
    for (let i = 0; i < planks; i++) {
      const px = i * pw + 2;
      const r = 68 + Math.floor(rng() * 28);
      const g = 50 + Math.floor(rng() * 20);
      const b = 36 + Math.floor(rng() * 14);
      tctx.fillStyle = `rgb(${r},${g},${b})`;
      tctx.fillRect(px, 0, pw - 4, S);
      tbctx.fillStyle = `rgb(${150 + Math.floor(rng() * 50)},${150 + Math.floor(rng() * 50)},${150 + Math.floor(rng() * 50)})`;
      tbctx.fillRect(px, 0, pw - 4, S);
      // Grain lines
      for (let gIdx = 0; gIdx < 10; gIdx++) {
        const gx = px + rng() * (pw - 5);
        tctx.fillStyle = rng() > 0.5 ? 'rgba(20,14,10,0.34)' : 'rgba(130,104,78,0.18)';
        tctx.fillRect(gx, 0, 1 + rng() * 1.4, S);
        tbctx.fillStyle = 'rgba(60,60,60,0.45)';
        tbctx.fillRect(gx, 0, 1, S);
      }
      // Plank seam nails
      tctx.fillStyle = '#1b1d22';
      tctx.fillRect(px + 4, 24, 3, 3);
      tctx.fillRect(px + pw - 11, 24, 3, 3);
      tctx.fillRect(px + 4, S - 28, 3, 3);
      tctx.fillRect(px + pw - 11, S - 28, 3, 3);
    }
    noiseSpeckle(tctx, S, rng, 700, 0.06);
  }

  // 5. Dark Slate Roof Tiles with Coastal Lichen
  const [rc, rctx] = makeCanvas(S);
  const [rb, rbctx] = makeCanvas(S);
  {
    const rng = makeRng(505);
    rctx.fillStyle = '#1f2530';
    rctx.fillRect(0, 0, S, S);
    rbctx.fillStyle = '#404040';
    rbctx.fillRect(0, 0, S, S);
    const rows = 10;
    const rh = S / rows;
    for (let r = 0; r < rows; r++) {
      const cols = 8;
      const cw = S / cols;
      const off = (r % 2) * (cw * 0.5);
      for (let c = -1; c <= cols; c++) {
        const sx = c * cw + off;
        const sy = r * rh;
        const v = 42 + Math.floor(rng() * 24);
        rctx.fillStyle = `rgb(${v},${v + 7},${v + 17})`;
        rctx.fillRect(sx + 1, sy + 1, cw - 2, rh - 2);
        rctx.fillStyle = 'rgba(10,12,18,0.48)';
        rctx.fillRect(sx, sy + rh - 2, cw, 2);
        const bv = 120 + Math.floor(rng() * 80);
        rbctx.fillStyle = `rgb(${bv},${bv},${bv})`;
        rbctx.fillRect(sx + 1, sy + 1, cw - 2, rh - 2);
        if (rng() > 0.78) {
          rctx.fillStyle = 'rgba(62,84,58,0.34)';
          rctx.fillRect(sx + 3, sy + rh - 8, cw * 0.55, 5);
        }
      }
    }
  }

  // 6. Wet Coastal Pebble / Terrain Detail Grain
  const [gc, gctx] = makeCanvas(S);
  {
    const rng = makeRng(606);
    gctx.fillStyle = '#9aa0a6';
    gctx.fillRect(0, 0, S, S);
    for (let i = 0; i < 600; i++) {
      const v = 115 + Math.floor(rng() * 110);
      gctx.fillStyle = `rgba(${v},${v},${v},0.28)`;
      gctx.beginPath();
      gctx.ellipse(rng() * S, rng() * S, 2 + rng() * 5, 1.5 + rng() * 4, rng() * Math.PI, 0, Math.PI * 2);
      gctx.fill();
    }
    noiseSpeckle(gctx, S, rng, 1500, 0.08);
  }

  // 7. Weathered Half-Timber Plaster Wall
  const [pc, pctx] = makeCanvas(S);
  {
    const rng = makeRng(707);
    pctx.fillStyle = '#6c6860';
    pctx.fillRect(0, 0, S, S);
    noiseSpeckle(pctx, S, rng, 1200, 0.07);
    // Dark oak timber framing
    pctx.fillStyle = '#2d2219';
    pctx.fillRect(0, 0, S, 18);
    pctx.fillRect(0, S - 22, S, 22);
    pctx.fillRect(0, 0, 18, S);
    pctx.fillRect(S - 18, 0, 18, S);
    pctx.fillRect(S * 0.5 - 8, 0, 16, S);
    pctx.fillRect(0, S * 0.5 - 8, S, 16);
    pctx.strokeStyle = '#2d2219';
    pctx.lineWidth = 12;
    pctx.beginPath();
    pctx.moveTo(12, S * 0.5);
    pctx.lineTo(S * 0.5, 12);
    pctx.moveTo(S - 12, S * 0.5);
    pctx.lineTo(S * 0.5, 12);
    pctx.stroke();
  }

  // 8. Twisted Crimson Foliage Cluster Texture
  const [fc, fctx] = makeCanvas(S);
  {
    const rng = makeRng(808);
    fctx.fillStyle = '#5c1418';
    fctx.fillRect(0, 0, S, S);
    for (let i = 0; i < 420; i++) {
      const r = 110 + Math.floor(rng() * 88);
      const g = 18 + Math.floor(rng() * 28);
      const b = 22 + Math.floor(rng() * 24);
      fctx.fillStyle = `rgb(${r},${g},${b})`;
      fctx.beginPath();
      fctx.ellipse(rng() * S, rng() * S, 6 + rng() * 12, 3 + rng() * 7, rng() * Math.PI, 0, Math.PI * 2);
      fctx.fill();
    }
  }

  // 9. Ancient Glowing Blue Rune Pattern
  const [rnc, rnctx] = makeCanvas(S);
  {
    rnctx.fillStyle = '#141926';
    rnctx.fillRect(0, 0, S, S);
    rnctx.strokeStyle = '#5cd6ff';
    rnctx.lineWidth = 5;
    rnctx.strokeRect(24, 24, S - 48, S - 48);
    rnctx.beginPath();
    rnctx.arc(S * 0.5, S * 0.5, 62, 0, Math.PI * 2);
    rnctx.moveTo(S * 0.5, 34);
    rnctx.lineTo(S * 0.5, S - 34);
    rnctx.moveTo(54, S * 0.5);
    rnctx.lineTo(S - 54, S * 0.5);
    rnctx.moveTo(S * 0.5, 60);
    rnctx.lineTo(S * 0.5 + 48, S * 0.5);
    rnctx.lineTo(S * 0.5, S - 60);
    rnctx.lineTo(S * 0.5 - 48, S * 0.5);
    rnctx.closePath();
    rnctx.stroke();
  }

  // 10. Soft Radial Glow Sprite (embers, arcane motes, sea mist)
  const [spC, sp] = makeCanvas(64);
  {
    const g = sp.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.35, 'rgba(255,255,255,0.55)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    sp.fillStyle = g;
    sp.fillRect(0, 0, 64, 64);
  }

  return {
    basaltMap: reg(buildTex(bc, true, 3, 3, maxAniso)),
    basaltBump: reg(buildTex(bb, false, 3, 3, maxAniso)),
    castleStoneMap: reg(buildTex(sc, true, 2.5, 2.5, maxAniso)),
    castleStoneBump: reg(buildTex(sb, false, 2.5, 2.5, maxAniso)),
    cobbleMap: reg(buildTex(cc, true, 4, 4, maxAniso)),
    cobbleBump: reg(buildTex(cb, false, 4, 4, maxAniso)),
    timberMap: reg(buildTex(tc, true, 2, 2, maxAniso)),
    timberBump: reg(buildTex(tb, false, 2, 2, maxAniso)),
    slateRoofMap: reg(buildTex(rc, true, 3, 2, maxAniso)),
    slateRoofBump: reg(buildTex(rb, false, 3, 2, maxAniso)),
    beachRockMap: reg(buildTex(gc, true, 16, 16, maxAniso)),
    plasterMap: reg(buildTex(pc, true, 1, 1, maxAniso)),
    crimsonLeafMap: reg(buildTex(fc, true, 2, 2, maxAniso)),
    runeGlowMap: reg(buildTex(rnc, true, 1, 1, maxAniso)),
    softSprite: reg(buildTex(spC, true, 1, 1, 1)),
    dispose: () => {
      for (const t of all) t.dispose();
    },
  };
}
