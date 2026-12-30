import * as THREE from 'three';

export interface CSTexturePack {
  blackStoneMap: THREE.CanvasTexture;
  blackStoneBump: THREE.CanvasTexture;
  swampCobbleMap: THREE.CanvasTexture;
  darkTimberMap: THREE.CanvasTexture;
  ancientBronzeMap: THREE.CanvasTexture;
  swampBarkMap: THREE.CanvasTexture;
  blightedBarkMap: THREE.CanvasTexture;
  swampWaterMap: THREE.CanvasTexture;
  citadelBannerMap: THREE.CanvasTexture;
  waterfallTex: THREE.CanvasTexture;
  mistAlphaTex: THREE.CanvasTexture;
  dispose: () => void;
}

function seededRand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function finalize(
  canvas: HTMLCanvasElement,
  rx: number,
  ry: number,
  srgb: boolean,
  aniso: number
): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(canvas);
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(rx, ry);
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.anisotropy = Math.max(1, aniso);
  t.needsUpdate = true;
  return t;
}

export function createCSTextures(maxAniso = 2): CSTexturePack {
  const rng = seededRand(88421);

  // 1. Blackened wet carved ashlar stone (matches Regions I/II/III dark masonry)
  const bsC = document.createElement('canvas');
  bsC.width = 256;
  bsC.height = 256;
  const bs = bsC.getContext('2d')!;
  const bsB = document.createElement('canvas');
  bsB.width = 256;
  bsB.height = 256;
  const bsb = bsB.getContext('2d')!;
  bs.fillStyle = '#1b2122';
  bs.fillRect(0, 0, 256, 256);
  bsb.fillStyle = '#202020';
  bsb.fillRect(0, 0, 256, 256);
  for (let row = 0; row < 8; row++) {
    const y = row * 32;
    const off = row % 2 === 0 ? 0 : 32;
    for (let col = -1; col < 5; col++) {
      const x = col * 64 + off;
      const v = Math.floor(38 + rng() * 24);
      const gTint = Math.floor(v + 5 + rng() * 6);
      bs.fillStyle = `rgb(${v},${gTint},${gTint + 1})`;
      bs.fillRect(x + 2, y + 2, 60, 28);
      const bv = Math.floor(145 + rng() * 75);
      bsb.fillStyle = `rgb(${bv},${bv},${bv})`;
      bsb.fillRect(x + 2, y + 2, 60, 28);
      // Damp moss seam specks
      if (rng() < 0.45) {
        bs.fillStyle = `rgba(38, 72, 54, ${0.28 + rng() * 0.35})`;
        bs.fillRect(x + 2, y + 22, 16 + rng() * 34, 8);
      }
      // Subtle chipped corner bevel highlight
      bs.fillStyle = 'rgba(115, 138, 136, 0.14)';
      bs.fillRect(x + 2, y + 2, 60, 2);
      // Vertical fracture
      if (rng() < 0.3) {
        bs.fillStyle = 'rgba(10,14,15,0.55)';
        bs.fillRect(x + 12 + rng() * 38, y + 4, 2, 22);
      }
    }
  }

  // 2. Swamp wet cobblestone / carved pavers
  const cbC = document.createElement('canvas');
  cbC.width = 256;
  cbC.height = 256;
  const cb = cbC.getContext('2d')!;
  cb.fillStyle = '#18201e';
  cb.fillRect(0, 0, 256, 256);
  for (let row = 0; row < 8; row++) {
    const off = (row % 2) * 16;
    for (let col = -1; col < 9; col++) {
      const x = col * 32 + off;
      const y = row * 32;
      const shade = 44 + Math.floor(rng() * 24);
      cb.fillStyle = `rgb(${shade},${shade + 9},${shade + 8})`;
      cb.fillRect(x + 2, y + 2, 28, 28);
      if (rng() < 0.32) {
        cb.fillStyle = `rgba(42, 86, 62, ${0.32 + rng() * 0.35})`;
        cb.fillRect(x + 1, y + 1, 14 + rng() * 14, 10);
      }
    }
  }

  // 3. Aged wet dark timber (docks, waterwheel, bridges, stalls)
  const tmC = document.createElement('canvas');
  tmC.width = 256;
  tmC.height = 256;
  const tm = tmC.getContext('2d')!;
  tm.fillStyle = '#241b16';
  tm.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 8; i++) {
    const y = i * 32;
    const base = 42 + Math.floor(rng() * 18);
    tm.fillStyle = `rgb(${base + 14},${base},${base - 9})`;
    tm.fillRect(0, y + 1, 256, 30);
    for (let s = 0; s < 14; s++) {
      tm.fillStyle = `rgba(20,12,8,${0.12 + rng() * 0.22})`;
      tm.fillRect(0, y + rng() * 30, 256, 1.5);
    }
    if (rng() < 0.4) {
      tm.fillStyle = 'rgba(34,68,48,0.28)';
      tm.fillRect(rng() * 180, y + 18, 45 + rng() * 40, 10);
    }
  }

  // 4. Ancient bronze / faded gold (armillary astrolabe, ornaments, sconces)
  const brC = document.createElement('canvas');
  brC.width = 128;
  brC.height = 128;
  const br = brC.getContext('2d')!;
  const grad = br.createLinearGradient(0, 0, 128, 128);
  grad.addColorStop(0, '#96713f');
  grad.addColorStop(0.5, '#c69956');
  grad.addColorStop(1, '#5e4425');
  br.fillStyle = grad;
  br.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 64; i++) {
    br.fillStyle = `rgba(40,68,58,${rng() * 0.2})`;
    br.fillRect(rng() * 128, rng() * 128, 6 + rng() * 12, 4 + rng() * 10);
  }
  br.strokeStyle = 'rgba(245,212,140,0.28)';
  br.lineWidth = 2;
  br.strokeRect(8, 8, 112, 112);

  // 5. Swamp gnarled bark (Hollowwood)
  const bkC = document.createElement('canvas');
  bkC.width = 256;
  bkC.height = 256;
  const bk = bkC.getContext('2d')!;
  bk.fillStyle = '#25211c';
  bk.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 36; i++) {
    const x = rng() * 256;
    const w = 4 + rng() * 14;
    const v = 32 + Math.floor(rng() * 24);
    bk.fillStyle = `rgb(${v + 8},${v + 6},${v})`;
    bk.fillRect(x, 0, w, 256);
    if (rng() < 0.35) {
      bk.fillStyle = 'rgba(42, 78, 52, 0.38)';
      bk.fillRect(x, rng() * 180, w * 0.9, 40 + rng() * 60);
    }
  }

  // 6. Blighted crimson-veined bark (Region III)
  const blC = document.createElement('canvas');
  blC.width = 256;
  blC.height = 256;
  const bl = blC.getContext('2d')!;
  bl.drawImage(bkC, 0, 0);
  bl.strokeStyle = 'rgba(182, 34, 68, 0.52)';
  bl.lineWidth = 2.4;
  for (let i = 0; i < 16; i++) {
    bl.beginPath();
    let vx = rng() * 256;
    bl.moveTo(vx, 0);
    for (let y = 32; y <= 256; y += 32) {
      vx += (rng() - 0.5) * 26;
      bl.lineTo(vx, y);
    }
    bl.stroke();
  }

  // 7. Dark teal-emerald churning water ripple texture
  const wtC = document.createElement('canvas');
  wtC.width = 256;
  wtC.height = 256;
  const wt = wtC.getContext('2d')!;
  wt.fillStyle = '#183d40';
  wt.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 42; i++) {
    wt.strokeStyle = i % 3 === 0 ? 'rgba(130, 198, 200, 0.22)' : 'rgba(40, 96, 102, 0.38)';
    wt.lineWidth = 2 + rng() * 4;
    wt.beginPath();
    const y = rng() * 256;
    wt.moveTo(0, y);
    wt.bezierCurveTo(85, y + (rng() - 0.5) * 28, 170, y + (rng() - 0.5) * 28, 256, y);
    wt.stroke();
  }

  // 8. Citadel crimson heraldic banner with faded gold emblem
  const bnC = document.createElement('canvas');
  bnC.width = 128;
  bnC.height = 256;
  const bn = bnC.getContext('2d')!;
  bn.fillStyle = '#5e161d';
  bn.fillRect(0, 0, 128, 256);
  bn.fillStyle = '#3f0e13';
  bn.fillRect(0, 0, 12, 256);
  bn.fillRect(116, 0, 12, 256);
  bn.strokeStyle = '#c49650';
  bn.lineWidth = 4;
  bn.strokeRect(18, 18, 92, 214);
  bn.beginPath();
  bn.moveTo(64, 58);
  bn.lineTo(94, 122);
  bn.lineTo(64, 186);
  bn.lineTo(34, 122);
  bn.closePath();
  bn.stroke();
  bn.fillStyle = 'rgba(196,150,80,0.45)';
  bn.beginPath();
  bn.arc(64, 122, 16, 0, Math.PI * 2);
  bn.fill();

  // 9. Vertical waterfall foam streak texture
  const wfC = document.createElement('canvas');
  wfC.width = 128;
  wfC.height = 256;
  const wf = wfC.getContext('2d')!;
  wf.fillStyle = '#2d5c66';
  wf.fillRect(0, 0, 128, 256);
  for (let i = 0; i < 48; i++) {
    const x = rng() * 128;
    wf.fillStyle = `rgba(210, 240, 242, ${0.18 + rng() * 0.45})`;
    wf.fillRect(x, rng() * 180, 2 + rng() * 6, 40 + rng() * 90);
  }

  // 10. Soft radial cloud mist alpha mask
  const msC = document.createElement('canvas');
  msC.width = 256;
  msC.height = 256;
  const ms = msC.getContext('2d')!;
  ms.fillStyle = '#000000';
  ms.fillRect(0, 0, 256, 256);
  for (const [px, py, pr, a] of [
    [128, 128, 120, 0.9],
    [80, 108, 72, 0.55],
    [176, 138, 76, 0.58],
    [140, 82, 64, 0.46],
    [98, 174, 68, 0.48],
  ]) {
    const mg = ms.createRadialGradient(px, py, pr * 0.08, px, py, pr);
    mg.addColorStop(0.0, `rgba(255,255,255,${a})`);
    mg.addColorStop(0.55, `rgba(190,190,190,${a * 0.42})`);
    mg.addColorStop(1.0, 'rgba(0,0,0,0.0)');
    ms.fillStyle = mg;
    ms.fillRect(0, 0, 256, 256);
  }

  const blackStoneMap = finalize(bsC, 1, 1, true, maxAniso);
  const blackStoneBump = finalize(bsB, 1, 1, false, maxAniso);
  const swampCobbleMap = finalize(cbC, 1, 1, true, maxAniso);
  const darkTimberMap = finalize(tmC, 1, 1, true, maxAniso);
  const ancientBronzeMap = finalize(brC, 1, 1, true, maxAniso);
  const swampBarkMap = finalize(bkC, 1, 1, true, maxAniso);
  const blightedBarkMap = finalize(blC, 1, 1, true, maxAniso);
  const swampWaterMap = finalize(wtC, 8, 6, true, maxAniso);
  const citadelBannerMap = finalize(bnC, 1, 1, true, maxAniso);
  const waterfallTex = finalize(wfC, 1, 2, true, maxAniso);
  const mistAlphaTex = finalize(msC, 1, 1, false, 1);

  return {
    blackStoneMap,
    blackStoneBump,
    swampCobbleMap,
    darkTimberMap,
    ancientBronzeMap,
    swampBarkMap,
    blightedBarkMap,
    swampWaterMap,
    citadelBannerMap,
    waterfallTex,
    mistAlphaTex,
    dispose: () => {
      blackStoneMap.dispose();
      blackStoneBump.dispose();
      swampCobbleMap.dispose();
      darkTimberMap.dispose();
      ancientBronzeMap.dispose();
      swampBarkMap.dispose();
      blightedBarkMap.dispose();
      swampWaterMap.dispose();
      citadelBannerMap.dispose();
      waterfallTex.dispose();
      mistAlphaTex.dispose();
    },
  };
}
