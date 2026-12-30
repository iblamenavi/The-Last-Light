import * as THREE from 'three';

export interface ProceduralTextureSet {
  flagstoneAlbedo: THREE.CanvasTexture;
  flagstoneBump: THREE.CanvasTexture;
  flagstoneRough: THREE.CanvasTexture;
  wallAlbedo: THREE.CanvasTexture;
  wallBump: THREE.CanvasTexture;
  cliffAlbedo: THREE.CanvasTexture;
  armorAlbedo: THREE.CanvasTexture;
  armorBump: THREE.CanvasTexture;
  shadowArmAlbedo: THREE.CanvasTexture;
  shadowArmEmissive: THREE.CanvasTexture;
  clothAlbedo: THREE.CanvasTexture;
  clothBump: THREE.CanvasTexture;
  woodAlbedo: THREE.CanvasTexture;
  woodBump: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  emberSprite: THREE.CanvasTexture;
  dispose: () => void;
}

/** Deterministic PRNG so procedural textures are crisp and consistent across runs */
function mulberry32(seed: number): () => number {
  let s = seed | 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeCanvas(size: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function configureTexture(
  canvas: HTMLCanvasElement,
  isColor: boolean,
  repeatX: number,
  repeatY: number,
  anisotropy: number
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = anisotropy;
  if (isColor) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  tex.needsUpdate = true;
  return tex;
}

function buildFlagstoneSet(size: number, anisotropy: number) {
  const rand = mulberry32(4109);
  const [albedoC, aCtx] = makeCanvas(size);
  const [bumpC, bCtx] = makeCanvas(size);
  const [roughC, rCtx] = makeCanvas(size);

  // Dark mossy mortar base
  aCtx.fillStyle = '#25282c';
  aCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#1d1d1d';
  bCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#e8e8e8';
  rCtx.fillRect(0, 0, size, size);

  const rows = 4;
  const rowH = size / rows;

  for (let r = 0; r < rows; r++) {
    const cols = 4;
    const offset = (r % 2) * (size / cols / 2);
    const colW = size / cols;

    for (let c = -1; c <= cols; c++) {
      const gap = 5 + rand() * 3;
      const x = c * colW + offset + gap * 0.5;
      const y = r * rowH + gap * 0.5;
      const w = colW - gap;
      const h = rowH - gap;

      // Subtle cool-warm weathered slate variation (readable, never pitch black)
      const base = 74 + Math.floor(rand() * 30);
      const warm = Math.floor(rand() * 14) - 4;
      const cr = Math.min(255, base + warm);
      const cg = Math.min(255, base + Math.floor(warm * 0.4) + 3);
      const cb = Math.min(255, base + 12 - Math.floor(warm * 0.25));

      aCtx.fillStyle = `rgb(${cr},${cg},${cb})`;
      aCtx.fillRect(x, y, w, h);

      // Highlight bevel edge (top-left) and shadowed bevel (bottom-right)
      aCtx.strokeStyle = `rgba(180,188,200,0.22)`;
      aCtx.lineWidth = 3;
      aCtx.beginPath();
      aCtx.moveTo(x + 2, y + h - 2);
      aCtx.lineTo(x + 2, y + 2);
      aCtx.lineTo(x + w - 2, y + 2);
      aCtx.stroke();

      aCtx.strokeStyle = `rgba(18,22,28,0.45)`;
      aCtx.beginPath();
      aCtx.moveTo(x + w - 2, y + 2);
      aCtx.lineTo(x + w - 2, y + h - 2);
      aCtx.lineTo(x + 2, y + h - 2);
      aCtx.stroke();

      // Bump height per stone slab
      const bVal = 165 + Math.floor(rand() * 65);
      bCtx.fillStyle = `rgb(${bVal},${bVal},${bVal})`;
      bCtx.fillRect(x + 1, y + 1, w - 2, h - 2);

      // Roughness per slab (slight sheen variation for damp stone)
      const rVal = 165 + Math.floor(rand() * 58);
      rCtx.fillStyle = `rgb(${rVal},${rVal},${rVal})`;
      rCtx.fillRect(x + 1, y + 1, w - 2, h - 2);

      // Surface grain & flecks
      for (let g = 0; g < 65; g++) {
        const gx = x + rand() * w;
        const gy = y + rand() * h;
        const gs = 1 + rand() * 3.5;
        const dark = rand() > 0.45;
        aCtx.fillStyle = dark ? 'rgba(20,24,28,0.16)' : 'rgba(170,175,180,0.11)';
        aCtx.fillRect(gx, gy, gs, gs);
        bCtx.fillStyle = dark ? 'rgba(90,90,90,0.2)' : 'rgba(235,235,235,0.15)';
        bCtx.fillRect(gx, gy, gs, gs);
      }

      // Occasional hairline crack
      if (rand() > 0.58) {
        let cx = x + rand() * w * 0.7 + w * 0.15;
        let cy = y + rand() * h * 0.3;
        aCtx.strokeStyle = 'rgba(22,26,30,0.58)';
        aCtx.lineWidth = 1.6;
        bCtx.strokeStyle = '#383838';
        bCtx.lineWidth = 2;
        aCtx.beginPath();
        bCtx.beginPath();
        aCtx.moveTo(cx, cy);
        bCtx.moveTo(cx, cy);
        for (let seg = 0; seg < 4; seg++) {
          cx += (rand() - 0.5) * 24;
          cy += rand() * 18 + 6;
          aCtx.lineTo(Math.min(x + w - 4, Math.max(x + 4, cx)), Math.min(y + h - 4, cy));
          bCtx.lineTo(Math.min(x + w - 4, Math.max(x + 4, cx)), Math.min(y + h - 4, cy));
        }
        aCtx.stroke();
        bCtx.stroke();
      }
    }
  }

  // Subtle moss creeping along mortar joints
  for (let m = 0; m < 120; m++) {
    const mx = rand() * size;
    const my = Math.floor(rand() * rows) * rowH + (rand() - 0.5) * 14;
    const mr = 4 + rand() * 14;
    aCtx.fillStyle = `rgba(${42 + Math.floor(rand() * 20)}, ${64 + Math.floor(rand() * 22)}, ${44 + Math.floor(rand() * 14)}, ${0.18 + rand() * 0.22})`;
    aCtx.beginPath();
    aCtx.ellipse(mx, my, mr * 1.4, mr * 0.65, rand() * Math.PI, 0, Math.PI * 2);
    aCtx.fill();
  }

  return {
    flagstoneAlbedo: configureTexture(albedoC, true, 6, 6, anisotropy),
    flagstoneBump: configureTexture(bumpC, false, 6, 6, anisotropy),
    flagstoneRough: configureTexture(roughC, false, 6, 6, anisotropy),
  };
}

function buildWallMasonrySet(size: number, anisotropy: number) {
  const rand = mulberry32(9203);
  const [albedoC, aCtx] = makeCanvas(size);
  const [bumpC, bCtx] = makeCanvas(size);

  aCtx.fillStyle = '#24262b';
  aCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#181818';
  bCtx.fillRect(0, 0, size, size);

  const rows = 8;
  const rowH = size / rows;
  for (let r = 0; r < rows; r++) {
    const cols = 4;
    const colW = size / cols;
    const offset = (r % 2) * (colW * 0.5);
    for (let c = -1; c <= cols; c++) {
      const gap = 4;
      const x = c * colW + offset + gap * 0.5;
      const y = r * rowH + gap * 0.5;
      const w = colW - gap;
      const h = rowH - gap;

      const base = 78 + Math.floor(rand() * 28);
      const tint = Math.floor(rand() * 14);
      aCtx.fillStyle = `rgb(${base + tint},${base + Math.floor(tint * 0.7)},${base + 8})`;
      aCtx.fillRect(x, y, w, h);

      // Aged grime gradient downward
      const grad = aCtx.createLinearGradient(x, y, x, y + h);
      grad.addColorStop(0, 'rgba(200,206,214,0.12)');
      grad.addColorStop(1, 'rgba(18,20,24,0.28)');
      aCtx.fillStyle = grad;
      aCtx.fillRect(x, y, w, h);

      const bVal = 150 + Math.floor(rand() * 85);
      bCtx.fillStyle = `rgb(${bVal},${bVal},${bVal})`;
      bCtx.fillRect(x + 1, y + 1, w - 2, h - 2);

      // Chisel pits
      for (let p = 0; p < 22; p++) {
        const px = x + rand() * w;
        const py = y + rand() * h;
        const pw = 2 + rand() * 5;
        aCtx.fillStyle = rand() > 0.5 ? 'rgba(20,22,26,0.18)' : 'rgba(185,190,196,0.10)';
        aCtx.fillRect(px, py, pw, 2);
      }
    }
  }

  return {
    wallAlbedo: configureTexture(albedoC, true, 2, 1.5, anisotropy),
    wallBump: configureTexture(bumpC, false, 2, 1.5, anisotropy),
  };
}

function buildCliffTexture(size: number, anisotropy: number) {
  const rand = mulberry32(3311);
  const [c, ctx] = makeCanvas(size);
  ctx.fillStyle = '#33373f';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 420; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const w = 14 + rand() * 68;
    const h = 6 + rand() * 24;
    const l = 36 + Math.floor(rand() * 34);
    ctx.fillStyle = `rgba(${l},${l + 3},${l + 10},${0.35 + rand() * 0.35})`;
    ctx.fillRect(x, y, w, h);
  }
  return configureTexture(c, true, 4, 4, anisotropy);
}

function buildArmorTexture(size: number, anisotropy: number) {
  const rand = mulberry32(7751);
  const [aC, aCtx] = makeCanvas(size);
  const [bC, bCtx] = makeCanvas(size);

  // Hammered blackened royal steel
  aCtx.fillStyle = '#2d3138';
  aCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#909090';
  bCtx.fillRect(0, 0, size, size);

  // Subtle brushed horizontal sheen + hammered dimples
  for (let i = 0; i < 240; i++) {
    const y = rand() * size;
    aCtx.strokeStyle = rand() > 0.5 ? 'rgba(130,142,160,0.09)' : 'rgba(15,18,22,0.16)';
    aCtx.lineWidth = 1 + rand() * 1.5;
    aCtx.beginPath();
    aCtx.moveTo(0, y);
    aCtx.lineTo(size, y + (rand() - 0.5) * 6);
    aCtx.stroke();
  }

  for (let d = 0; d < 90; d++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 6 + rand() * 16;
    const g = bCtx.createRadialGradient(x, y, 1, x, y, r);
    g.addColorStop(0, 'rgba(60,60,60,0.35)');
    g.addColorStop(1, 'rgba(145,145,145,0)');
    bCtx.fillStyle = g;
    bCtx.beginPath();
    bCtx.arc(x, y, r, 0, Math.PI * 2);
    bCtx.fill();
  }

  // Fine combat scratches
  for (let s = 0; s < 35; s++) {
    const x = rand() * size;
    const y = rand() * size;
    const ang = rand() * Math.PI * 2;
    const len = 10 + rand() * 38;
    aCtx.strokeStyle = 'rgba(185,194,208,0.28)';
    aCtx.lineWidth = 1;
    aCtx.beginPath();
    aCtx.moveTo(x, y);
    aCtx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
    aCtx.stroke();
    bCtx.strokeStyle = '#383838';
    bCtx.beginPath();
    bCtx.moveTo(x, y);
    bCtx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
    bCtx.stroke();
  }

  return {
    armorAlbedo: configureTexture(aC, true, 1, 1, anisotropy),
    armorBump: configureTexture(bC, false, 1, 1, anisotropy),
  };
}

function buildShadowArmTextures(size: number, anisotropy: number) {
  const rand = mulberry32(6019);
  const [aC, aCtx] = makeCanvas(size);
  const [eC, eCtx] = makeCanvas(size);

  aCtx.fillStyle = '#18141a';
  aCtx.fillRect(0, 0, size, size);
  eCtx.fillStyle = '#000000';
  eCtx.fillRect(0, 0, size, size);

  // Chitin/obsidian dark striations
  for (let i = 0; i < 60; i++) {
    const y = (i / 60) * size;
    aCtx.strokeStyle = `rgba(${38 + Math.floor(rand() * 18)}, ${30 + Math.floor(rand() * 12)}, ${42 + Math.floor(rand() * 16)}, 0.45)`;
    aCtx.lineWidth = 2 + rand() * 3;
    aCtx.beginPath();
    aCtx.moveTo(0, y);
    aCtx.bezierCurveTo(size * 0.3, y + (rand() - 0.5) * 18, size * 0.7, y + (rand() - 0.5) * 18, size, y);
    aCtx.stroke();
  }

  // Restrained crimson corruption veins
  for (let v = 0; v < 9; v++) {
    let x = rand() * size;
    let y = 0;
    aCtx.strokeStyle = '#a6262a';
    aCtx.lineWidth = 2.2;
    eCtx.strokeStyle = '#d93232';
    eCtx.lineWidth = 3.0;
    aCtx.beginPath();
    eCtx.beginPath();
    aCtx.moveTo(x, y);
    eCtx.moveTo(x, y);
    for (let s = 0; s < 10; s++) {
      x += (rand() - 0.5) * 32;
      y += size / 10;
      aCtx.lineTo(x, y);
      eCtx.lineTo(x, y);
    }
    aCtx.stroke();
    eCtx.stroke();
  }

  return {
    shadowArmAlbedo: configureTexture(aC, true, 1, 1, anisotropy),
    shadowArmEmissive: configureTexture(eC, true, 1, 1, anisotropy),
  };
}

function buildClothTexture(size: number, anisotropy: number) {
  const rand = mulberry32(1187);
  const [aC, aCtx] = makeCanvas(size);
  const [bC, bCtx] = makeCanvas(size);

  aCtx.fillStyle = '#7e1e24';
  aCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);

  // Fine woven threads
  for (let i = 0; i < size; i += 4) {
    aCtx.fillStyle = i % 8 === 0 ? 'rgba(155,36,42,0.22)' : 'rgba(58,12,16,0.22)';
    aCtx.fillRect(0, i, size, 2);
    aCtx.fillRect(i, 0, 2, size);
    bCtx.fillStyle = i % 8 === 0 ? 'rgba(180,180,180,0.35)' : 'rgba(90,90,90,0.35)';
    bCtx.fillRect(0, i, size, 2);
  }

  // Subtle soot/weathering near edges
  for (let w = 0; w < 90; w++) {
    const x = rand() * size;
    const y = rand() * size;
    aCtx.fillStyle = 'rgba(28,12,14,0.12)';
    aCtx.fillRect(x, y, 8 + rand() * 20, 4 + rand() * 14);
  }

  return {
    clothAlbedo: configureTexture(aC, true, 1, 2, anisotropy),
    clothBump: configureTexture(bC, false, 1, 2, anisotropy),
  };
}

function buildWoodTexture(size: number, anisotropy: number) {
  const rand = mulberry32(5521);
  const [aC, aCtx] = makeCanvas(size);
  const [bC, bCtx] = makeCanvas(size);

  aCtx.fillStyle = '#533c2a';
  aCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);

  for (let y = 0; y < size; y += 3) {
    const shade = 52 + Math.floor(rand() * 32);
    aCtx.fillStyle = `rgb(${shade + 22},${shade + 4},${Math.max(10, shade - 14)})`;
    aCtx.fillRect(0, y, size, 3);
    const bv = 100 + Math.floor(rand() * 75);
    bCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
    bCtx.fillRect(0, y, size, 2);
  }

  // Plank seams
  for (let p = 0; p < 4; p++) {
    const py = p * (size / 4);
    aCtx.fillStyle = '#24180f';
    aCtx.fillRect(0, py, size, 4);
    bCtx.fillStyle = '#202020';
    bCtx.fillRect(0, py, size, 4);
  }

  return {
    woodAlbedo: configureTexture(aC, true, 1, 1, anisotropy),
    woodBump: configureTexture(bC, false, 1, 1, anisotropy),
  };
}

function buildRadialShadow(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(128);
  const g = ctx.createRadialGradient(64, 64, 4, 64, 64, 60);
  g.addColorStop(0, 'rgba(6,8,12,0.72)');
  g.addColorStop(0.55, 'rgba(6,8,12,0.34)');
  g.addColorStop(1, 'rgba(6,8,12,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

function buildEmberSprite(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(64);
  const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  g.addColorStop(0, 'rgba(255,245,215,1)');
  g.addColorStop(0.35, 'rgba(255,148,72,0.85)');
  g.addColorStop(0.75, 'rgba(180,65,30,0.25)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createProceduralTextures(anisotropy: number): ProceduralTextureSet {
  const flags = buildFlagstoneSet(512, anisotropy);
  const wall = buildWallMasonrySet(512, anisotropy);
  const cliffAlbedo = buildCliffTexture(256, anisotropy);
  const armor = buildArmorTexture(256, anisotropy);
  const shadowArm = buildShadowArmTextures(256, anisotropy);
  const cloth = buildClothTexture(256, anisotropy);
  const wood = buildWoodTexture(256, anisotropy);
  const contactShadow = buildRadialShadow();
  const emberSprite = buildEmberSprite();

  const all: THREE.Texture[] = [
    flags.flagstoneAlbedo,
    flags.flagstoneBump,
    flags.flagstoneRough,
    wall.wallAlbedo,
    wall.wallBump,
    cliffAlbedo,
    armor.armorAlbedo,
    armor.armorBump,
    shadowArm.shadowArmAlbedo,
    shadowArm.shadowArmEmissive,
    cloth.clothAlbedo,
    cloth.clothBump,
    wood.woodAlbedo,
    wood.woodBump,
    contactShadow,
    emberSprite,
  ];

  return {
    ...flags,
    ...wall,
    cliffAlbedo,
    ...armor,
    ...shadowArm,
    ...cloth,
    ...wood,
    contactShadow,
    emberSprite,
    dispose: () => {
      for (const t of all) t.dispose();
    },
  };
}
