import * as THREE from 'three';

/**
 * Procedural PBR Texture Library for Aurelion (Zero External Assets Required)
 *
 * Generates rich weathered dark-fantasy textures in sRGB color space paired with
 * matching grayscale bump maps for:
 *   - Ashlar stone walls & cracked ruined masonry
 *   - Soot-stained brick masonry
 *   - Dark oak timber planks & half-timbered plaster walls
 *   - Curved overlapping slate & terracotta roof tiles with lichen/moss
 *   - Stratified mountain cliff rock
 *   - Mossy loam terrain detail & worn cobblestone paths
 */

export interface AurelionTextureSet {
  stoneWallMap: THREE.CanvasTexture;
  stoneWallBump: THREE.CanvasTexture;
  brickWallMap: THREE.CanvasTexture;
  brickWallBump: THREE.CanvasTexture;
  plasterTimberMap: THREE.CanvasTexture;
  plasterTimberBump: THREE.CanvasTexture;
  timberMap: THREE.CanvasTexture;
  timberBump: THREE.CanvasTexture;
  ruinWallMap: THREE.CanvasTexture;
  roofTileMap: THREE.CanvasTexture;
  roofTileBump: THREE.CanvasTexture;
  cliffRockMap: THREE.CanvasTexture;
  cliffRockBump: THREE.CanvasTexture;
  cobbleMap: THREE.CanvasTexture;
  cobbleBump: THREE.CanvasTexture;
  terrainDetailMap: THREE.CanvasTexture;
  dispose: () => void;
}

function rng(seed: number): () => number {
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

function toTex(
  c: HTMLCanvasElement,
  isColor: boolean,
  rx = 1,
  ry = 1
): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(rx, ry);
  if (isColor) t.colorSpace = THREE.SRGBColorSpace;
  t.needsUpdate = true;
  return t;
}

function addSpeckle(
  ctx: CanvasRenderingContext2D,
  size: number,
  rand: () => number,
  count: number,
  alpha = 0.08
): void {
  for (let i = 0; i < count; i++) {
    const v = rand() > 0.5 ? 255 : 0;
    ctx.fillStyle = `rgba(${v},${v},${v},${alpha * (0.4 + rand() * 0.8)})`;
    const w = 1 + rand() * 3;
    ctx.fillRect(rand() * size, rand() * size, w, w);
  }
}

function addWeatheringGradient(ctx: CanvasRenderingContext2D, size: number, mossAlpha = 0.3): void {
  const g = ctx.createLinearGradient(0, size * 0.55, 0, size);
  g.addColorStop(0, 'rgba(30,42,26,0)');
  g.addColorStop(1, `rgba(28,42,24,${mossAlpha})`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
}

export function createAurelionTextures(): AurelionTextureSet {
  const S = 256;
  const created: THREE.CanvasTexture[] = [];
  const track = (t: THREE.CanvasTexture) => {
    created.push(t);
    return t;
  };

  // 1. Weathered Ashlar Stone Wall
  const [stC, st] = makeCanvas(S);
  const [stBC, stB] = makeCanvas(S);
  {
    const r = rng(1001);
    st.fillStyle = '#252423';
    st.fillRect(0, 0, S, S);
    stB.fillStyle = '#202020';
    stB.fillRect(0, 0, S, S);
    const rows = 8;
    const rh = S / rows;
    for (let y = 0; y < rows; y++) {
      const cols = 4 + (y % 2);
      const cw = S / cols;
      const off = (y % 2) * (cw * 0.45);
      for (let x = -1; x <= cols; x++) {
        const bx = x * cw + off + 2;
        const by = y * rh + 2;
        const bw = cw - 4;
        const bh = rh - 4;
        const v = 92 + Math.floor(r() * 40);
        const warm = Math.floor(r() * 14) - 6;
        st.fillStyle = `rgb(${v + warm},${v + 2},${v + 4 - warm * 0.4})`;
        st.fillRect(bx, by, bw, bh);
        const bv = 155 + Math.floor(r() * 70);
        stB.fillStyle = `rgb(${bv},${bv},${bv})`;
        stB.fillRect(bx, by, bw, bh);
        if (r() < 0.25) {
          st.strokeStyle = 'rgba(20,20,22,0.55)';
          st.lineWidth = 1.2;
          st.beginPath();
          st.moveTo(bx + r() * bw, by);
          st.lineTo(bx + r() * bw, by + bh);
          st.stroke();
        }
      }
    }
    addSpeckle(st, S, r, 420, 0.1);
    addWeatheringGradient(st, S, 0.36);
  }

  // 2. Aged Soot-Stained Brickwork
  const [brC, br] = makeCanvas(S);
  const [brBC, brB] = makeCanvas(S);
  {
    const r = rng(2002);
    br.fillStyle = '#36322f';
    br.fillRect(0, 0, S, S);
    brB.fillStyle = '#282828';
    brB.fillRect(0, 0, S, S);
    const rows = 12;
    const rh = S / rows;
    for (let y = 0; y < rows; y++) {
      const cols = 6;
      const cw = S / cols;
      const off = (y % 2) * (cw * 0.5);
      for (let x = -1; x <= cols; x++) {
        const rr = 112 + Math.floor(r() * 44);
        const gg = 62 + Math.floor(r() * 24);
        const bb = 48 + Math.floor(r() * 18);
        br.fillStyle = `rgb(${rr},${gg},${bb})`;
        br.fillRect(x * cw + off + 1.5, y * rh + 1.5, cw - 3, rh - 3);
        const bv = 165 + Math.floor(r() * 65);
        brB.fillStyle = `rgb(${bv},${bv},${bv})`;
        brB.fillRect(x * cw + off + 1.5, y * rh + 1.5, cw - 3, rh - 3);
      }
    }
    addSpeckle(br, S, r, 380, 0.1);
    addWeatheringGradient(br, S, 0.28);
  }

  // 3. Half-Timbered Aged Plaster (Signature Tudor / Dark-Fantasy Cottage!)
  const [plC, pl] = makeCanvas(S);
  const [plBC, plB] = makeCanvas(S);
  {
    const r = rng(3003);
    pl.fillStyle = '#a89a82';
    pl.fillRect(0, 0, S, S);
    plB.fillStyle = '#a0a0a0';
    plB.fillRect(0, 0, S, S);
    addSpeckle(pl, S, r, 550, 0.08);
    // Subtle plaster cracks
    pl.strokeStyle = 'rgba(55,48,38,0.45)';
    for (let i = 0; i < 6; i++) {
      let cx = r() * S;
      let cy = r() * S;
      pl.beginPath();
      pl.moveTo(cx, cy);
      for (let k = 0; k < 5; k++) {
        cx += (r() - 0.5) * 26;
        cy += r() * 18;
        pl.lineTo(cx, cy);
      }
      pl.stroke();
    }
    addWeatheringGradient(pl, S, 0.34);
    // Heavy dark oak framing beams
    const beam = '#36271b';
    const bBeam = '#e8e8e8';
    pl.fillStyle = beam;
    plB.fillStyle = bBeam;
    for (const y of [0, 118, 240]) {
      pl.fillRect(0, y, S, 16);
      plB.fillRect(0, y, S, 16);
    }
    for (const x of [0, 120, 240]) {
      pl.fillRect(x, 0, 16, S);
      plB.fillRect(x, 0, 16, S);
    }
    // Diagonal timber braces
    pl.strokeStyle = beam;
    pl.lineWidth = 11;
    pl.beginPath();
    pl.moveTo(10, 126);
    pl.lineTo(124, 10);
    pl.moveTo(246, 126);
    pl.lineTo(132, 10);
    pl.stroke();
  }

  // 4. Dark Oak Timber Planks
  const [tmC, tm] = makeCanvas(S);
  const [tmBC, tmB] = makeCanvas(S);
  {
    const r = rng(4004);
    const planks = 8;
    const pw = S / planks;
    for (let i = 0; i < planks; i++) {
      const rr = 82 + Math.floor(r() * 28);
      const gg = 58 + Math.floor(r() * 20);
      const bb = 38 + Math.floor(r() * 14);
      tm.fillStyle = `rgb(${rr},${gg},${bb})`;
      tm.fillRect(i * pw, 0, pw - 2, S);
      tm.fillStyle = '#1f160f';
      tm.fillRect((i + 1) * pw - 2, 0, 2, S);
      tmB.fillStyle = `rgb(${155 + Math.floor(r() * 50)},${155 + Math.floor(r() * 50)},${155 + Math.floor(r() * 50)})`;
      tmB.fillRect(i * pw, 0, pw - 2, S);
      // Wood grain streaks
      tm.fillStyle = 'rgba(28,18,10,0.22)';
      for (let g = 0; g < 6; g++) {
        tm.fillRect(i * pw + r() * (pw - 4), 0, 1.5, S);
      }
    }
    addWeatheringGradient(tm, S, 0.25);
  }

  // 5. Cracked Ruined Masonry
  const [ruC, ru] = makeCanvas(S);
  {
    const r = rng(5005);
    ru.drawImage(stC, 0, 0);
    ru.fillStyle = 'rgba(32,48,26,0.34)';
    for (let i = 0; i < 16; i++) {
      ru.beginPath();
      ru.arc(r() * S, r() * S, 10 + r() * 26, 0, Math.PI * 2);
      ru.fill();
    }
    ru.strokeStyle = 'rgba(12,12,14,0.8)';
    ru.lineWidth = 2.6;
    for (let i = 0; i < 7; i++) {
      let cx = r() * S;
      let cy = r() * S * 0.4;
      ru.beginPath();
      ru.moveTo(cx, cy);
      for (let k = 0; k < 6; k++) {
        cx += (r() - 0.5) * 28;
        cy += 22 + r() * 20;
        ru.lineTo(cx, cy);
      }
      ru.stroke();
    }
  }

  // 6. Overlapping Roof Tiles / Shingles (neutral greyscale tinted per material color!)
  const [rfC, rf] = makeCanvas(S);
  const [rfBC, rfB] = makeCanvas(S);
  {
    const r = rng(6006);
    rf.fillStyle = '#404040';
    rf.fillRect(0, 0, S, S);
    rfB.fillStyle = '#242424';
    rfB.fillRect(0, 0, S, S);
    const rows = 10;
    const cols = 8;
    const rh = S / rows;
    const cw = S / cols;
    for (let y = 0; y < rows; y++) {
      const off = (y % 2) * (cw * 0.5);
      for (let x = -1; x <= cols; x++) {
        const v = 138 + Math.floor(r() * 58);
        const cx = x * cw + off;
        const cy = y * rh;
        rf.fillStyle = `rgb(${v},${v},${v})`;
        rf.beginPath();
        rf.roundRect(cx + 1, cy + 1, cw - 2, rh + 3, [0, 0, 6, 6]);
        rf.fill();
        rf.strokeStyle = 'rgba(20,20,22,0.55)';
        rf.lineWidth = 1.5;
        rf.stroke();
        const bv = 160 + Math.floor(r() * 75);
        rfB.fillStyle = `rgb(${bv},${bv},${bv})`;
        rfB.fillRect(cx + 2, cy + 2, cw - 4, rh - 2);
      }
    }
    addSpeckle(rf, S, r, 320, 0.12);
  }

  // 7. Stratified Mountain Cliff Rock
  const [clC, cl] = makeCanvas(S);
  const [clBC, clB] = makeCanvas(S);
  {
    const r = rng(7007);
    cl.fillStyle = '#3c4048';
    cl.fillRect(0, 0, S, S);
    clB.fillStyle = '#606060';
    clB.fillRect(0, 0, S, S);
    for (let y = 0; y < 24; y++) {
      const bandY = (y / 24) * S;
      const bandH = 8 + r() * 14;
      const v = 54 + Math.floor(r() * 44);
      const moss = r() > 0.72 ? 12 : 0;
      cl.fillStyle = `rgb(${v},${v + moss + 2},${v + 8 - moss * 0.4})`;
      cl.fillRect(0, bandY, S, bandH);
      const bv = 90 + Math.floor(r() * 120);
      clB.fillStyle = `rgb(${bv},${bv},${bv})`;
      clB.fillRect(0, bandY, S, bandH);
    }
    addSpeckle(cl, S, r, 600, 0.14);
  }

  // 8. Worn Cobblestone Path
  const [cbC, cb] = makeCanvas(S);
  const [cbBC, cbB] = makeCanvas(S);
  {
    const r = rng(8008);
    cb.fillStyle = '#2d2822';
    cb.fillRect(0, 0, S, S);
    cbB.fillStyle = '#242424';
    cbB.fillRect(0, 0, S, S);
    const rows = 9;
    const cols = 7;
    const rh = S / rows;
    const cw = S / cols;
    for (let y = 0; y < rows; y++) {
      const off = (y % 2) * (cw * 0.48);
      for (let x = -1; x <= cols; x++) {
        const v = 96 + Math.floor(r() * 42);
        const warm = Math.floor(r() * 16) - 4;
        const cx = x * cw + off + 2;
        const cy = y * rh + 2;
        cb.fillStyle = `rgb(${v + warm},${v + 2},${v - 4})`;
        cb.beginPath();
        cb.roundRect(cx, cy, cw - 4, rh - 4, 5);
        cb.fill();
        cbB.fillStyle = `rgb(${165 + Math.floor(r() * 60)},${165 + Math.floor(r() * 60)},${165 + Math.floor(r() * 60)})`;
        cbB.beginPath();
        cbB.roundRect(cx, cy, cw - 4, rh - 4, 5);
        cbB.fill();
      }
    }
    addSpeckle(cb, S, r, 360, 0.12);
  }

  // 9. Mossy Loam Terrain Detail Map (multiplies softly over terrain vertexColors)
  const [tdC, td] = makeCanvas(S);
  {
    const r = rng(9009);
    td.fillStyle = '#b8b8b8';
    td.fillRect(0, 0, S, S);
    for (let i = 0; i < 60; i++) {
      const shade = 135 + Math.floor(r() * 75);
      td.fillStyle = `rgba(${shade},${shade},${shade},0.28)`;
      td.beginPath();
      td.arc(r() * S, r() * S, 8 + r() * 28, 0, Math.PI * 2);
      td.fill();
    }
    addSpeckle(td, S, r, 900, 0.16);
  }

  return {
    stoneWallMap: track(toTex(stC, true, 1.5, 1.2)),
    stoneWallBump: track(toTex(stBC, false, 1.5, 1.2)),
    brickWallMap: track(toTex(brC, true, 1.5, 1.2)),
    brickWallBump: track(toTex(brBC, false, 1.5, 1.2)),
    plasterTimberMap: track(toTex(plC, true, 1.2, 1.0)),
    plasterTimberBump: track(toTex(plBC, false, 1.2, 1.0)),
    timberMap: track(toTex(tmC, true, 1.5, 1.0)),
    timberBump: track(toTex(tmBC, false, 1.5, 1.0)),
    ruinWallMap: track(toTex(ruC, true, 1.5, 1.2)),
    roofTileMap: track(toTex(rfC, true, 2.0, 2.0)),
    roofTileBump: track(toTex(rfBC, false, 2.0, 2.0)),
    cliffRockMap: track(toTex(clC, true, 4, 3)),
    cliffRockBump: track(toTex(clBC, false, 4, 3)),
    cobbleMap: track(toTex(cbC, true, 1, 1)),
    cobbleBump: track(toTex(cbBC, false, 1, 1)),
    terrainDetailMap: track(toTex(tdC, true, 18, 26)),
    dispose: () => {
      for (const t of created) t.dispose();
    },
  };
}
