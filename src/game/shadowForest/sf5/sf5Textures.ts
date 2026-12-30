import * as THREE from 'three';

export interface SF5TextureSet {
  mossStoneMap: THREE.CanvasTexture;
  mossStoneBump: THREE.CanvasTexture;
  carvedShrineMap: THREE.CanvasTexture;
  carvedShrineBump: THREE.CanvasTexture;
  barkMap: THREE.CanvasTexture;
  barkBump: THREE.CanvasTexture;
  heartwoodMap: THREE.CanvasTexture;
  heartwoodBump: THREE.CanvasTexture;
  wetRockMap: THREE.CanvasTexture;
  forestFloorMap: THREE.CanvasTexture;
  forestFloorBump: THREE.CanvasTexture;
  darkIronMap: THREE.CanvasTexture;
  crimsonBannerMap: THREE.CanvasTexture;
  waterRippleMap: THREE.CanvasTexture;
  dispose: () => void;
}

function hash2(x: number, y: number): number {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

function makeCanvas(size = 256): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  return [c, c.getContext('2d')!];
}

function finalizeTex(canvas: HTMLCanvasElement, repeatX: number, repeatY: number, isColor: boolean, maxAniso: number): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(canvas);
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeatX, repeatY);
  t.anisotropy = Math.max(1, maxAniso);
  t.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.needsUpdate = true;
  return t;
}

export function createSF5Textures(maxAniso: number): SF5TextureSet {
  const [sc, sctx] = makeCanvas(256);
  const [sb, sbctx] = makeCanvas(256);
  sctx.fillStyle = '#475259';
  sctx.fillRect(0, 0, 256, 256);
  sbctx.fillStyle = '#242424';
  sbctx.fillRect(0, 0, 256, 256);
  for (let r = 0; r < 4; r++) {
    const off = (r % 2) * 32;
    for (let c = -1; c <= 4; c++) {
      const bx = c * 64 + off;
      const by = r * 64;
      const n = hash2(c + 21, r + 9);
      const tone = 96 + Math.floor(n * 42);
      sctx.fillStyle = `rgb(${tone + 4}, ${tone + 10}, ${tone + 12})`;
      sctx.fillRect(bx + 3, by + 3, 58, 58);
      const bv = 148 + Math.floor(n * 84);
      sbctx.fillStyle = `rgb(${bv},${bv},${bv})`;
      sbctx.fillRect(bx + 3, by + 3, 58, 58);
      if (n > 0.28) {
        sctx.fillStyle = `rgba(${56 + Math.floor(n * 24)}, ${98 + Math.floor(n * 34)}, ${58 + Math.floor(n * 18)}, 0.80)`;
        sctx.fillRect(bx + 3, by, 58 * (0.45 + n * 0.5), 11 + n * 7);
      }
    }
  }

  const [cc, cctx] = makeCanvas(256);
  const [cb, cbctx] = makeCanvas(256);
  cctx.fillStyle = '#5f686a';
  cctx.fillRect(0, 0, 256, 256);
  cbctx.fillStyle = '#707070';
  cbctx.fillRect(0, 0, 256, 256);
  for (let r = 0; r < 4; r++) {
    const y = r * 64;
    cctx.fillStyle = r % 2 === 0 ? '#727c7a' : '#636c6e';
    cctx.fillRect(0, y + 2, 256, 60);
    cctx.strokeStyle = 'rgba(26,34,36,0.58)';
    cctx.lineWidth = 3;
    cctx.strokeRect(4, y + 6, 248, 52);
    cbctx.strokeStyle = '#1d1d1d';
    cbctx.lineWidth = 5;
    cbctx.strokeRect(4, y + 6, 248, 52);
    for (let x = 16; x < 256; x += 32) {
      cctx.strokeStyle = 'rgba(195,212,202,0.28)';
      cctx.lineWidth = 2;
      cctx.beginPath();
      cctx.moveTo(x, y + 18); cctx.lineTo(x + 12, y + 32); cctx.lineTo(x, y + 46); cctx.lineTo(x - 12, y + 32);
      cctx.closePath(); cctx.stroke();
      cbctx.strokeStyle = '#ececec';
      cbctx.lineWidth = 3;
      cbctx.beginPath();
      cbctx.moveTo(x, y + 18); cbctx.lineTo(x + 12, y + 32); cbctx.lineTo(x, y + 46); cbctx.lineTo(x - 12, y + 32);
      cbctx.closePath(); cbctx.stroke();
    }
    if (hash2(r, 4.4) > 0.4) {
      cctx.fillStyle = 'rgba(72, 114, 78, 0.42)';
      cctx.fillRect(0, y, 256, 12);
    }
  }

  const [bc, bctx] = makeCanvas(256);
  const [bb, bbctx] = makeCanvas(256);
  bctx.fillStyle = '#47362a'; bctx.fillRect(0, 0, 256, 256);
  bbctx.fillStyle = '#404040'; bbctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 64; i++) {
    const x = i * 4;
    const n = hash2(i, 7.1);
    const bright = 74 + Math.floor(n * 52);
    bctx.fillStyle = `rgb(${bright + 16}, ${bright + 2}, ${Math.max(26, bright - 14)})`;
    bctx.fillRect(x, 0, 2 + (n > 0.5 ? 2 : 1), 256);
    const bv = 90 + Math.floor(n * 150);
    bbctx.fillStyle = `rgb(${bv},${bv},${bv})`;
    bbctx.fillRect(x, 0, 3, 256);
    if (n > 0.62) {
      bctx.fillStyle = 'rgba(62, 102, 58, 0.58)';
      bctx.fillRect(x - 1, hash2(i, 12.1) * 190, 5, 36 + n * 42);
    }
  }

  const [hc, hctx] = makeCanvas(256);
  const [hb, hbctx] = makeCanvas(256);
  hctx.fillStyle = '#5a4334'; hctx.fillRect(0, 0, 256, 256);
  hbctx.fillStyle = '#505050'; hbctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 48; i++) {
    const x = i * 5.4;
    const n = hash2(i, 3.7);
    const v = 96 + Math.floor(n * 44);
    hctx.fillStyle = `rgb(${v + 18}, ${v + 4}, ${v - 14})`;
    hctx.fillRect(x, 0, 4, 256);
    const bv = 110 + Math.floor(n * 120);
    hbctx.fillStyle = `rgb(${bv},${bv},${bv})`;
    hbctx.fillRect(x, 0, 4, 256);
  }
  for (let v = 0; v < 5; v++) {
    hctx.strokeStyle = v % 2 === 0 ? 'rgba(104, 232, 168, 0.42)' : 'rgba(96, 210, 234, 0.34)';
    hctx.lineWidth = 2.2;
    hctx.beginPath();
    let vx = 24 + v * 50;
    hctx.moveTo(vx, 0);
    for (let y = 32; y <= 256; y += 32) {
      vx += Math.sin(y * 0.05 + v * 1.9) * 10;
      hctx.lineTo(vx, y);
    }
    hctx.stroke();
  }

  // Wet rock / matte basalt with fine mineral grain
  const [wc, wctx] = makeCanvas(256);
  wctx.fillStyle = '#2e353a'; wctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 650; i++) {
    const n = hash2(i, 5.1);
    const sz = 2 + hash2(i, 9.1) * 9;
    wctx.fillStyle =
      n < 0.25 ? 'rgba(52, 74, 54, 0.34)'
      : n < 0.65 ? 'rgba(20, 25, 29, 0.42)'
      : 'rgba(84, 96, 108, 0.24)';
    wctx.fillRect(hash2(i, 2.2) * 256, hash2(i, 6.9) * 256, sz, sz * 0.65);
  }
  for (let i = 0; i < 24; i++) {
    wctx.strokeStyle = 'rgba(14, 18, 22, 0.46)';
    wctx.lineWidth = 1.4;
    wctx.beginPath();
    let fx = hash2(i, 11.4) * 256;
    let fy = hash2(i, 3.3) * 256;
    wctx.moveTo(fx, fy);
    for (let s = 0; s < 5; s++) {
      fx += (hash2(i * 7 + s, 1.1) - 0.5) * 28;
      fy += hash2(i * 5 + s, 2.3) * 20;
      wctx.lineTo(fx, fy);
    }
    wctx.stroke();
  }

  // Forest floor — crisp dark mossy loam, root fibers, stone grit & fallen needles (NO giant blotches!)
  const [fc, fctx] = makeCanvas(256);
  const [fb, fbctx] = makeCanvas(256);
  fctx.fillStyle = '#3b4238'; fctx.fillRect(0, 0, 256, 256);
  fbctx.fillStyle = '#686868'; fbctx.fillRect(0, 0, 256, 256);
  // Subtle directional soil strata
  for (let i = 0; i < 160; i++) {
    const x = hash2(i, 1.9) * 256;
    const y = hash2(i, 8.3) * 256;
    const w = 10 + hash2(i, 4.7) * 26;
    const h = 3 + hash2(i, 6.3) * 7;
    const n = hash2(i, 2.1);
    fctx.fillStyle =
      n < 0.42 ? 'rgba(54, 76, 52, 0.28)'
      : n < 0.72 ? 'rgba(62, 50, 40, 0.30)'
      : 'rgba(72, 78, 82, 0.24)';
    fctx.fillRect(x, y, w, h);
  }
  // Fine grit, gravel & fallen needle speckles
  for (let i = 0; i < 1400; i++) {
    const x = hash2(i * 1.3, 3.7) * 256;
    const y = hash2(i * 1.7, 9.1) * 256;
    const n = hash2(i, 4.9);
    const sz = 1 + (n > 0.78 ? 2 : 1);
    fctx.fillStyle =
      n < 0.34 ? 'rgba(78, 108, 66, 0.45)'
      : n < 0.68 ? 'rgba(34, 30, 26, 0.50)'
      : 'rgba(116, 122, 114, 0.32)';
    fctx.fillRect(x, y, sz, sz);
    const bv = 80 + Math.floor(n * 110);
    fbctx.fillStyle = `rgb(${bv},${bv},${bv})`;
    fbctx.fillRect(x, y, sz, sz);
  }
  // Interwoven fine dark rootlets across soil
  for (let r = 0; r < 22; r++) {
    fctx.strokeStyle = 'rgba(32, 24, 18, 0.42)';
    fctx.lineWidth = 1.2 + hash2(r, 8.2) * 1.4;
    fctx.beginPath();
    let rx = hash2(r, 1.4) * 256;
    let ry = hash2(r, 5.8) * 256;
    fctx.moveTo(rx, ry);
    for (let s = 0; s < 5; s++) {
      rx += (hash2(r * 11 + s, 2.2) - 0.5) * 32;
      ry += (hash2(r * 13 + s, 7.7) - 0.5) * 24;
      fctx.lineTo(rx, ry);
    }
    fctx.stroke();
  }

  // Dark forged iron
  const [ic, ictx] = makeCanvas(128);
  ictx.fillStyle = '#2d343d'; ictx.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 220; i++) {
    ictx.fillStyle = hash2(i, 3.1) > 0.5 ? 'rgba(130,146,164,0.22)' : 'rgba(12,15,20,0.38)';
    ictx.fillRect(hash2(i, 6.4) * 128, hash2(i, 2.7) * 128, 3, 3);
  }

  // Crimson Shadow Forest banner with aged gilt heraldry
  const [bc2, bctx2] = makeCanvas(128);
  bctx2.fillStyle = '#6c181e'; bctx2.fillRect(0, 0, 128, 128);
  for (let x = 0; x < 128; x += 3) {
    bctx2.fillStyle = x % 6 === 0 ? 'rgba(164,42,48,0.22)' : 'rgba(26,8,10,0.28)';
    bctx2.fillRect(x, 0, 2, 128);
  }
  bctx2.strokeStyle = 'rgba(216, 174, 104, 0.85)'; bctx2.lineWidth = 3.5;
  bctx2.beginPath(); bctx2.moveTo(64, 18); bctx2.lineTo(94, 58); bctx2.lineTo(64, 98); bctx2.lineTo(34, 58); bctx2.closePath(); bctx2.stroke();
  bctx2.strokeStyle = 'rgba(216, 174, 104, 0.45)'; bctx2.lineWidth = 2;
  bctx2.beginPath(); bctx2.moveTo(64, 10); bctx2.lineTo(64, 118); bctx2.moveTo(22, 58); bctx2.lineTo(106, 58); bctx2.stroke();

  // Multi-scale abyssal blackwater ripple map with subtle sheen
  const [rc, rctx] = makeCanvas(256);
  rctx.fillStyle = '#0f2228'; rctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 160; i++) {
    const rad = 8 + hash2(i, 1.4) * 32;
    const isBright = hash2(i, 9.3) > 0.65;
    rctx.strokeStyle = isBright ? 'rgba(116, 178, 188, 0.28)' : 'rgba(42, 82, 92, 0.30)';
    rctx.lineWidth = isBright ? 1.4 : 2.0;
    rctx.beginPath();
    rctx.ellipse(hash2(i, 5.2) * 256, hash2(i, 8.8) * 256, rad, rad * 0.28, 0, 0, Math.PI * 2);
    rctx.stroke();
  }

  const mossStoneMap = finalizeTex(sc, 1, 1, true, maxAniso);
  const mossStoneBump = finalizeTex(sb, 1, 1, false, maxAniso);
  const carvedShrineMap = finalizeTex(cc, 1, 1, true, maxAniso);
  const carvedShrineBump = finalizeTex(cb, 1, 1, false, maxAniso);
  const barkMap = finalizeTex(bc, 1, 2, true, maxAniso);
  const barkBump = finalizeTex(bb, 1, 2, false, maxAniso);
  const heartwoodMap = finalizeTex(hc, 1, 2, true, maxAniso);
  const heartwoodBump = finalizeTex(hb, 1, 2, false, maxAniso);
  const wetRockMap = finalizeTex(wc, 1, 1, true, maxAniso);
  const forestFloorMap = finalizeTex(fc, 48, 18, true, maxAniso);
  const forestFloorBump = finalizeTex(fb, 48, 18, false, maxAniso);
  const darkIronMap = finalizeTex(ic, 2, 2, true, maxAniso);
  const crimsonBannerMap = finalizeTex(bc2, 1, 1, true, maxAniso);
  const waterRippleMap = finalizeTex(rc, 6, 4, true, maxAniso);

  const all = [
    mossStoneMap, mossStoneBump, carvedShrineMap, carvedShrineBump,
    barkMap, barkBump, heartwoodMap, heartwoodBump, wetRockMap,
    forestFloorMap, forestFloorBump, darkIronMap, crimsonBannerMap, waterRippleMap,
  ];
  return {
    mossStoneMap, mossStoneBump, carvedShrineMap, carvedShrineBump,
    barkMap, barkBump, heartwoodMap, heartwoodBump, wetRockMap,
    forestFloorMap, forestFloorBump, darkIronMap, crimsonBannerMap, waterRippleMap,
    dispose: () => all.forEach((t) => t.dispose()),
  };
}
