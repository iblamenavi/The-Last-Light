import * as THREE from 'three';

/**
 * Procedural PBR Textures for Shadow Forest (SF-4)
 * Matches the Master Composite Reference Board palette:
 *   - Deep moss green
 *   - Slate blue-grey
 *   - Steel / fog grey
 *   - Aged stone brown
 *   - Dark furrowed bark
 *   - Restrained crimson cloth
 *
 * Zero external image URLs / zero 404 risk.
 */

export interface ShadowForestTextureSet {
  mossStoneMap: THREE.CanvasTexture;
  mossStoneBump: THREE.CanvasTexture;
  barkMap: THREE.CanvasTexture;
  barkBump: THREE.CanvasTexture;
  forestFloorMap: THREE.CanvasTexture;
  forestFloorBump: THREE.CanvasTexture;
  darkIronMap: THREE.CanvasTexture;
  crimsonBannerMap: THREE.CanvasTexture;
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
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function finalizeTex(
  canvas: HTMLCanvasElement,
  repeatX: number,
  repeatY: number,
  isColor: boolean,
  maxAniso: number
): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(canvas);
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeatX, repeatY);
  t.anisotropy = Math.max(1, maxAniso);
  t.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.needsUpdate = true;
  return t;
}

export function createShadowForestTextures(maxAniso: number): ShadowForestTextureSet {
  // 1. Weathered Mossy Gothic Stone (albedo + bump)
  const [sc, sctx] = makeCanvas(256);
  const [sb, sbctx] = makeCanvas(256);
  sctx.fillStyle = '#4e5862';
  sctx.fillRect(0, 0, 256, 256);
  sbctx.fillStyle = '#282828';
  sbctx.fillRect(0, 0, 256, 256);

  const rows = 4;
  const rowH = 256 / rows;
  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * 32;
    const cols = 4;
    const colW = 256 / cols;
    for (let c = -1; c <= cols; c++) {
      const bx = c * colW + offset;
      const by = r * rowH;
      const n = hash2(c + 13, r + 7);
      const tone = 104 + Math.floor(n * 42);
      const warm = Math.floor(hash2(r, c * 3) * 16);
      sctx.fillStyle = `rgb(${tone + warm}, ${tone + 8}, ${tone + 14})`;
      sctx.fillRect(bx + 3, by + 3, colW - 6, rowH - 6);

      const bv = 150 + Math.floor(n * 80);
      sbctx.fillStyle = `rgb(${bv},${bv},${bv})`;
      sbctx.fillRect(bx + 3, by + 3, colW - 6, rowH - 6);

      for (let k = 0; k < 12; k++) {
        const sx = bx + 5 + hash2(c * 17 + k, r) * (colW - 10);
        const sy = by + 5 + hash2(r * 19 + k, c) * (rowH - 10);
        const shade = hash2(k, r + c) > 0.5 ? 'rgba(195,210,224,0.16)' : 'rgba(28,34,40,0.20)';
        sctx.fillStyle = shade;
        sctx.fillRect(sx, sy, 5 + (k % 6), 3 + (k % 4));
      }

      if (hash2(c * 5.3, r * 9.7) > 0.34) {
        const mossW = (colW - 8) * (0.35 + hash2(r, c) * 0.65);
        sctx.fillStyle = `rgba(${68 + Math.floor(n * 24)}, ${104 + Math.floor(n * 30)}, ${62 + Math.floor(n * 18)}, 0.78)`;
        sctx.fillRect(bx + 3, by, mossW, 9 + (n * 7));
        sbctx.fillStyle = 'rgb(218,218,218)';
        sbctx.fillRect(bx + 3, by, mossW, 7);
      }
    }
  }

  // 2. Rough Furrowed Ancient Bark (for Fallen Tree Bridge & Forest Trees!)
  const [bc, bctx] = makeCanvas(256);
  const [bb, bbctx] = makeCanvas(256);
  bctx.fillStyle = '#4e3c2f';
  bctx.fillRect(0, 0, 256, 256);
  bbctx.fillStyle = '#484848';
  bbctx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 64; i++) {
    const x = i * 4;
    const n = hash2(i, 3.1);
    const w = 2 + (n > 0.5 ? 2 : 1);
    const bright = 82 + Math.floor(n * 48);
    bctx.fillStyle = `rgb(${bright + 18}, ${bright + 4}, ${Math.max(30, bright - 14)})`;
    bctx.fillRect(x, 0, w, 256);
    const bv = 95 + Math.floor(n * 145);
    bbctx.fillStyle = `rgb(${bv},${bv},${bv})`;
    bbctx.fillRect(x, 0, w, 256);

    for (let j = 0; j < 6; j++) {
      const y = hash2(i * 1.9, j * 7.7) * 256;
      bctx.fillStyle = 'rgba(26,18,14,0.45)';
      bctx.fillRect(x, y, w + 1, 3 + (j % 4));
      bbctx.fillStyle = 'rgb(18,18,18)';
      bbctx.fillRect(x, y, w + 1, 3);
    }

    if (hash2(i * 4.2, 9.1) > 0.58) {
      const y = hash2(i, 12.4) * 210;
      const mh = 24 + hash2(i, 5.5) * 48;
      bctx.fillStyle = 'rgba(72, 108, 60, 0.62)';
      bctx.fillRect(x - 1, y, 5, mh);
    }
  }

  // 3. Damp Forest Loam & Moss Ground (balanced mid-tone so vertexColors sculpt hills cleanly!)
  const [fc, fctx] = makeCanvas(256);
  const [fb, fbctx] = makeCanvas(256);
  fctx.fillStyle = '#8b968a';
  fctx.fillRect(0, 0, 256, 256);
  fbctx.fillStyle = '#707070';
  fbctx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 420; i++) {
    const x = hash2(i, 1.3) * 256;
    const y = hash2(i, 8.7) * 256;
    const r = 4 + hash2(i, 4.1) * 14;
    const n = hash2(i, 2.9);
    if (n < 0.42) {
      fctx.fillStyle = 'rgba(104, 134, 98, 0.42)';
    } else if (n < 0.72) {
      fctx.fillStyle = 'rgba(122, 108, 92, 0.36)';
    } else {
      fctx.fillStyle = 'rgba(128, 142, 156, 0.34)';
    }
    fctx.beginPath();
    fctx.arc(x, y, r, 0, Math.PI * 2);
    fctx.fill();

    const bv = 95 + Math.floor(n * 95);
    fbctx.fillStyle = `rgba(${bv},${bv},${bv},0.35)`;
    fbctx.beginPath();
    fbctx.arc(x, y, r * 0.7, 0, Math.PI * 2);
    fbctx.fill();
  }

  // 4. Hammered Dark Forged Iron
  const [ic, ictx] = makeCanvas(128);
  ictx.fillStyle = '#3a424c';
  ictx.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 180; i++) {
    const x = hash2(i, 6.2) * 128;
    const y = hash2(i, 2.1) * 128;
    const s = 2 + hash2(i, 9.4) * 5;
    ictx.fillStyle = hash2(i, 3.3) > 0.5 ? 'rgba(120,138,156,0.22)' : 'rgba(18,22,28,0.28)';
    ictx.fillRect(x, y, s, s);
  }

  // 5. Restrained Crimson Banner Cloth
  const [cc, cctx] = makeCanvas(128);
  cctx.fillStyle = '#782226';
  cctx.fillRect(0, 0, 128, 128);
  for (let x = 0; x < 128; x += 4) {
    cctx.fillStyle = x % 8 === 0 ? 'rgba(176,56,62,0.18)' : 'rgba(38,10,12,0.18)';
    cctx.fillRect(x, 0, 2, 128);
  }
  cctx.strokeStyle = 'rgba(208, 168, 102, 0.72)';
  cctx.lineWidth = 4;
  cctx.beginPath();
  cctx.moveTo(64, 24);
  cctx.lineTo(94, 62);
  cctx.lineTo(64, 100);
  cctx.lineTo(34, 62);
  cctx.closePath();
  cctx.stroke();

  const mossStoneMap = finalizeTex(sc, 1, 1, true, maxAniso);
  const mossStoneBump = finalizeTex(sb, 1, 1, false, maxAniso);
  const barkMap = finalizeTex(bc, 1, 2, true, maxAniso);
  const barkBump = finalizeTex(bb, 1, 2, false, maxAniso);
  const forestFloorMap = finalizeTex(fc, 34, 9, true, maxAniso);
  const forestFloorBump = finalizeTex(fb, 34, 9, false, maxAniso);
  const darkIronMap = finalizeTex(ic, 2, 2, true, maxAniso);
  const crimsonBannerMap = finalizeTex(cc, 1, 1, true, maxAniso);

  return {
    mossStoneMap,
    mossStoneBump,
    barkMap,
    barkBump,
    forestFloorMap,
    forestFloorBump,
    darkIronMap,
    crimsonBannerMap,
    dispose: () => {
      mossStoneMap.dispose();
      mossStoneBump.dispose();
      barkMap.dispose();
      barkBump.dispose();
      forestFloorMap.dispose();
      forestFloorBump.dispose();
      darkIronMap.dispose();
      crimsonBannerMap.dispose();
    },
  };
}
