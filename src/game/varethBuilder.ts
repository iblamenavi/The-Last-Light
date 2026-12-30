import * as THREE from 'three';
import {
  BRAZIER_PLACEMENTS,
  PILLAR_PLACEMENTS,
  SHARD_PLACEMENTS,
} from './worldLayout';
import type { GameMaterialLibrary } from './materials';
import { buildVarethArchitecture } from './architectureBuilder';
import { buildExpandedCastle } from './castleBuilder';
import { buildKingdomExpansion } from './kingdomBuilder';
import type { KingdomProgressionState } from './kingdomProgression';
import type { CastlePuzzleState } from './puzzles';

export interface BrazierHandle {
  light: THREE.PointLight | null;
  fireUniforms: { uTime: { value: number } };
  baseIntensity: number;
  phase: number;
}

export interface ShardHandle {
  id: string;
  mesh: THREE.Group;
  x: number;
  y: number;
  z: number;
  collected: boolean;
}

export interface VarethWorld {
  group: THREE.Group;
  braziers: BrazierHandle[];
  shards: ShardHandle[];
  syncCastle: (state: CastlePuzzleState, time: number) => void;
  syncKingdom: (state: KingdomProgressionState, time: number, px: number, py: number, pz: number) => void;
  syncArchitecture: (dt: number, px: number, py: number, pz: number, camX: number, camY: number, camZ: number, snap?: boolean) => void;
  update: (time: number) => void;
  dispose: () => void;
}

function createSkyDome(): { mesh: THREE.Mesh; dispose: () => void } {
  const geo = new THREE.SphereGeometry(560, 28, 18);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uZenith: { value: new THREE.Color('#0c1220') },
      uMid: { value: new THREE.Color('#1c2740') },
      uHorizon: { value: new THREE.Color('#3b3348') },
      uGlowDir: { value: new THREE.Vector3(-0.18, 0.22, -0.95).normalize() },
      uGlowColor: { value: new THREE.Color('#cc7242') },
      uMoonDir: { value: new THREE.Vector3(0.14, 0.34, -0.93).normalize() },
    },
    vertexShader: `
      varying vec3 vWorldDir;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldDir = normalize(position);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 uZenith;
      uniform vec3 uMid;
      uniform vec3 uHorizon;
      uniform vec3 uGlowDir;
      uniform vec3 uGlowColor;
      uniform vec3 uMoonDir;
      varying vec3 vWorldDir;
      void main() {
        float h = clamp(vWorldDir.y, 0.0, 1.0);
        vec3 col = mix(uHorizon, uMid, smoothstep(0.0, 0.28, h));
        col = mix(col, uZenith, smoothstep(0.22, 0.85, h));

        float dusk = max(dot(normalize(vWorldDir), uGlowDir), 0.0);
        col += uGlowColor * pow(dusk, 6.0) * 0.56;
        col += vec3(0.85, 0.40, 0.26) * pow(dusk, 2.2) * 0.18 * (1.0 - smoothstep(0.0, 0.45, h));

        float moonDot = max(dot(normalize(vWorldDir), uMoonDir), 0.0);
        col += vec3(0.58, 0.72, 0.94) * pow(moonDot, 55.0) * 0.34;
        col += vec3(0.92, 0.91, 0.88) * smoothstep(0.9989, 0.99945, moonDot) * 0.92;

        float mistBand = 1.0 - smoothstep(-0.08, 0.14, vWorldDir.y);
        col = mix(col, vec3(0.094, 0.122, 0.188), mistBand * 0.72);

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  return {
    mesh,
    dispose: () => {
      geo.dispose();
      mat.dispose();
    },
  };
}

function buildFlutedPillar(
  mats: GameMaterialLibrary,
  radius: number,
  height: number,
  broken: boolean,
  registerGeo: <T extends THREE.BufferGeometry>(g: T) => T
): THREE.Group {
  const g = new THREE.Group();

  const plinth = new THREE.Mesh(
    registerGeo(new THREE.BoxGeometry(radius * 2.6, 0.34, radius * 2.6)),
    mats.flagstoneTrim
  );
  plinth.position.y = 0.17;
  plinth.castShadow = true;
  plinth.receiveShadow = true;
  g.add(plinth);

  const torusBase = new THREE.Mesh(
    registerGeo(new THREE.CylinderGeometry(radius * 1.18, radius * 1.32, 0.22, 12)),
    mats.pillarStone
  );
  torusBase.position.y = 0.45;
  g.add(torusBase);

  const shaftH = Math.max(0.8, height - (broken ? 0.56 : 1.15));
  const drumCount = Math.max(2, Math.floor(shaftH / 1.4));
  const drumH = shaftH / drumCount;

  for (let i = 0; i < drumCount; i++) {
    const t = i / drumCount;
    const rBot = radius * (1 - t * 0.08);
    const rTop = radius * (1 - (t + 1 / drumCount) * 0.08);
    const drum = new THREE.Mesh(
      registerGeo(new THREE.CylinderGeometry(rTop, rBot, drumH - 0.02, 10)),
      mats.pillarStone
    );
    drum.position.y = 0.56 + i * drumH + drumH * 0.5;
    if (broken && i === drumCount - 1) {
      drum.rotation.z = 0.05;
      drum.rotation.x = -0.04;
    }
    drum.castShadow = true;
    drum.receiveShadow = true;
    g.add(drum);
  }

  if (broken) {
    for (let k = 0; k < 3; k++) {
      const ang = (k / 3) * Math.PI * 2 + 0.35;
      const chunk = new THREE.Mesh(
        registerGeo(new THREE.DodecahedronGeometry(radius * 0.42, 0)),
        mats.flagstoneTrim
      );
      chunk.position.set(
        Math.cos(ang) * radius * 0.34,
        height - 0.08 + (k % 2) * 0.14,
        Math.sin(ang) * radius * 0.34
      );
      chunk.scale.set(1.1, 0.72, 0.9);
      g.add(chunk);
    }
  } else {
    const neck = new THREE.Mesh(
      registerGeo(new THREE.CylinderGeometry(radius * 1.38, radius * 0.92, 0.34, 8)),
      mats.flagstoneTrim
    );
    neck.position.y = height - 0.42;
    g.add(neck);
    const cap = new THREE.Mesh(
      registerGeo(new THREE.BoxGeometry(radius * 2.7, 0.28, radius * 2.7)),
      mats.flagstoneTrim
    );
    cap.position.y = height - 0.14;
    g.add(cap);
  }
  return g;
}

function buildWallSegment(
  x: number,
  yBase: number,
  z: number,
  w: number,
  d: number,
  h: number,
  battlements: boolean,
  mats: GameMaterialLibrary,
  registerGeo: <T extends THREE.BufferGeometry>(g: T) => T
): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, yBase, z);

  const wall = new THREE.Mesh(registerGeo(new THREE.BoxGeometry(w, h, d)), mats.wallStone);
  wall.position.y = h * 0.5;
  wall.castShadow = true;
  wall.receiveShadow = true;
  g.add(wall);

  const cope = new THREE.Mesh(
    registerGeo(new THREE.BoxGeometry(w + 0.16, 0.22, d + 0.16)),
    mats.flagstoneTrim
  );
  cope.position.y = h + 0.08;
  g.add(cope);

  if (battlements) {
    const longX = w >= d;
    const span = longX ? w : d;
    const count = Math.max(2, Math.floor(span / 1.85));
    const merlonGeo = registerGeo(
      new THREE.BoxGeometry(longX ? 0.85 : w * 0.96, 0.72, longX ? d * 0.96 : 0.85)
    );
    for (let i = 0; i < count; i++) {
      const frac = count === 1 ? 0 : i / (count - 1) - 0.5;
      const merlon = new THREE.Mesh(merlonGeo, mats.flagstoneTrim);
      if (longX) merlon.position.set(frac * (span - 1.1), h + 0.52, 0);
      else merlon.position.set(0, h + 0.52, frac * (span - 1.1));
      g.add(merlon);
    }
  }

  return g;
}

function buildSlopedRampMesh(
  minX: number,
  maxX: number,
  minZ: number,
  maxZ: number,
  rampAxis: 'x' | 'z',
  rampStart: number,
  rampEnd: number,
  startH: number,
  endH: number,
  mat: THREE.Material,
  registerGeo: <T extends THREE.BufferGeometry>(g: T) => T,
  steps = 8,
  supportStyle: 'none' | 'stone' | 'timber' = 'none'
): THREE.Group {
  const g = new THREE.Group();
  const w = maxX - minX;
  const d = maxZ - minZ;
  const cx = (minX + maxX) * 0.5;
  const cz = (minZ + maxZ) * 0.5;
  const baseFloor = Math.min(startH, endH);

  for (let i = 0; i < steps; i++) {
    const t0 = i / steps;
    const t1 = (i + 1) / steps;
    const tm = (t0 + t1) * 0.5;
    const yTop = startH + (endH - startH) * tm;
    const minThick = Math.max(0.32, Math.abs(endH - startH) / steps + 0.26);
    const thickness = supportStyle === 'stone' ? Math.max(minThick, yTop - baseFloor) : minThick;

    if (rampAxis === 'z') {
      const z0 = rampStart + (rampEnd - rampStart) * t0;
      const z1 = rampStart + (rampEnd - rampStart) * t1;
      const segLen = Math.abs(z1 - z0) + 0.08;
      const stepMesh = new THREE.Mesh(registerGeo(new THREE.BoxGeometry(w, thickness, segLen)), mat);
      stepMesh.position.set(cx, yTop - thickness * 0.5, (z0 + z1) * 0.5);
      stepMesh.receiveShadow = true;
      stepMesh.castShadow = true;
      g.add(stepMesh);
    } else {
      const x0 = rampStart + (rampEnd - rampStart) * t0;
      const x1 = rampStart + (rampEnd - rampStart) * t1;
      const segLen = Math.abs(x1 - x0) + 0.08;
      const stepMesh = new THREE.Mesh(registerGeo(new THREE.BoxGeometry(segLen, thickness, d)), mat);
      stepMesh.position.set((x0 + x1) * 0.5, yTop - thickness * 0.5, cz);
      stepMesh.receiveShadow = true;
      stepMesh.castShadow = true;
      g.add(stepMesh);
    }
  }

  if (supportStyle === 'timber') {
    const span = Math.abs(rampEnd - rampStart);
    const rise = endH - startH;
    const diagLen = Math.hypot(span, rise);
    const pitch = Math.atan2(rise, rampEnd - rampStart);
    const midPos = (rampStart + rampEnd) * 0.5;
    const midY = (startH + endH) * 0.5 - 0.24;

    if (rampAxis === 'z') {
      for (const side of [-1, 1]) {
        const beam = new THREE.Mesh(registerGeo(new THREE.BoxGeometry(0.24, 0.34, diagLen)), mat);
        beam.position.set(cx + side * (w * 0.5 - 0.14), midY, midPos);
        beam.rotation.x = -pitch;
        g.add(beam);
      }
      for (const frac of [0.3, 0.68]) {
        const pZ = rampStart + (rampEnd - rampStart) * frac;
        const pTop = startH + (endH - startH) * frac;
        const colH = Math.max(0.4, pTop - baseFloor);
        for (const side of [-1, 1]) {
          const post = new THREE.Mesh(registerGeo(new THREE.BoxGeometry(0.24, colH, 0.24)), mat);
          post.position.set(cx + side * (w * 0.5 - 0.16), baseFloor + colH * 0.5, pZ);
          g.add(post);
        }
      }
    }
  }

  return g;
}

function buildGothicArchway(
  x: number,
  y: number,
  z: number,
  mats: GameMaterialLibrary,
  registerGeo: <T extends THREE.BufferGeometry>(g: T) => T,
  withBanners = true
): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, y, z);

  const outer = new THREE.Shape();
  outer.moveTo(-4.0, 0);
  outer.lineTo(-4.0, 4.78);
  outer.lineTo(4.0, 4.78);
  outer.lineTo(4.0, 0);
  outer.closePath();

  const hole = new THREE.Path();
  hole.moveTo(-2.45, 0);
  hole.lineTo(-2.45, 2.7);
  hole.quadraticCurveTo(-2.25, 4.1, 0, 4.42);
  hole.quadraticCurveTo(2.25, 4.1, 2.45, 2.7);
  hole.lineTo(2.45, 0);
  hole.closePath();
  outer.holes.push(hole);

  const archGeo = registerGeo(
    new THREE.ExtrudeGeometry(outer, {
      depth: 1.4,
      bevelEnabled: true,
      bevelThickness: 0.08,
      bevelSize: 0.06,
      bevelSegments: 2,
    })
  );
  archGeo.translate(0, 0, -0.7);
  const archMesh = new THREE.Mesh(archGeo, mats.wallStone);
  archMesh.castShadow = true;
  archMesh.receiveShadow = true;
  g.add(archMesh);

  for (const side of [-1, 1]) {
    const pil = new THREE.Mesh(
      registerGeo(new THREE.BoxGeometry(1.1, 4.88, 2.05)),
      mats.flagstoneTrim
    );
    pil.position.set(side * 3.45, 2.44, 0);
    pil.castShadow = true;
    pil.receiveShadow = true;
    g.add(pil);

    const spire = new THREE.Mesh(
      registerGeo(new THREE.ConeGeometry(0.62, 1.9, 4)),
      mats.flagstoneTrim
    );
    spire.position.set(side * 3.45, 6.1, -0.65);
    spire.rotation.y = Math.PI / 4;
    g.add(spire);
  }

  if (withBanners) {
    const bannerGeo = registerGeo(new THREE.PlaneGeometry(0.7, 2.5, 1, 5));
    const bPos = bannerGeo.attributes.position;
    for (let i = 0; i < bPos.count; i++) {
      const yy = bPos.getY(i);
      if (yy < -0.95) bPos.setX(i, bPos.getX(i) * (0.62 + Math.abs(Math.sin(i * 3.1)) * 0.32));
      bPos.setZ(i, Math.sin((yy + 1.3) * 1.4) * 0.06);
    }
    bannerGeo.computeVertexNormals();
    for (const side of [-1, 1]) {
      const rod = new THREE.Mesh(
        registerGeo(new THREE.CylinderGeometry(0.04, 0.04, 0.9, 6)),
        mats.ironForged
      );
      rod.rotation.z = Math.PI / 2;
      rod.position.set(side * 3.45, 4.2, 1.08);
      g.add(rod);
      const banner = new THREE.Mesh(bannerGeo, mats.crimsonScarf);
      banner.position.set(side * 3.45, 2.95, 1.12);
      g.add(banner);
    }
  }

  return g;
}

function buildTownhouse(
  w: number,
  h: number,
  d: number,
  mats: GameMaterialLibrary,
  registerGeo: <T extends THREE.BufferGeometry>(g: T) => T,
  slateMat: THREE.Material,
  windowGlowMat: THREE.Material
): THREE.Group {
  const g = new THREE.Group();
  const base = new THREE.Mesh(registerGeo(new THREE.BoxGeometry(w, h, d)), mats.wallStone);
  base.position.y = h * 0.5;
  base.castShadow = true;
  base.receiveShadow = true;
  g.add(base);

  const beam = new THREE.Mesh(
    registerGeo(new THREE.BoxGeometry(w + 0.2, 0.26, d + 0.2)),
    mats.woodAged
  );
  beam.position.y = h * 0.56;
  g.add(beam);

  const postGeo = registerGeo(new THREE.BoxGeometry(0.24, h, 0.24));
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const p = new THREE.Mesh(postGeo, mats.woodAged);
      p.position.set(sx * (w * 0.5 + 0.03), h * 0.5, sz * (d * 0.5 + 0.03));
      g.add(p);
    }
  }

  const roofH = Math.max(2.0, Math.min(3.0, Math.min(w, d) * 0.42));
  const roof = new THREE.Mesh(
    registerGeo(new THREE.CylinderGeometry(0.15, Math.max(w, d) * 0.68, roofH, 4)),
    slateMat
  );
  roof.rotation.y = Math.PI / 4;
  roof.scale.set(w / Math.max(w, d), 1, d / Math.max(w, d));
  roof.position.y = h + roofH * 0.5;
  g.add(roof);

  const winGeo = registerGeo(new THREE.PlaneGeometry(0.76, 1.12));
  for (const sx of [-1, 1]) {
    const win = new THREE.Mesh(winGeo, windowGlowMat);
    win.position.set(sx * (w * 0.5 + 0.04), h * 0.72, 0);
    win.rotation.y = sx > 0 ? Math.PI / 2 : -Math.PI / 2;
    g.add(win);
  }
  const winF = new THREE.Mesh(winGeo, windowGlowMat);
  winF.position.set(0, h * 0.72, d * 0.5 + 0.04);
  g.add(winF);

  return g;
}

function buildMarketStall(
  awningMat: THREE.Material,
  mats: GameMaterialLibrary,
  registerGeo: <T extends THREE.BufferGeometry>(g: T) => T
): THREE.Group {
  const g = new THREE.Group();
  const table = new THREE.Mesh(registerGeo(new THREE.BoxGeometry(1.75, 0.92, 3.1)), mats.woodAged);
  table.position.y = 0.46;
  table.castShadow = true;
  g.add(table);

  const postGeo = registerGeo(new THREE.BoxGeometry(0.14, 2.35, 0.14));
  for (const sx of [-0.78, 0.78]) {
    for (const sz of [-1.42, 1.42]) {
      const p = new THREE.Mesh(postGeo, mats.woodAged);
      p.position.set(sx, 1.17, sz);
      g.add(p);
    }
  }
  const roof = new THREE.Mesh(registerGeo(new THREE.BoxGeometry(2.1, 0.12, 3.55)), awningMat);
  roof.position.y = 2.4;
  roof.rotation.z = 0.14;
  g.add(roof);
  return g;
}

function buildRoyalGatehouse(
  mats: GameMaterialLibrary,
  slateMat: THREE.Material,
  windowGlowMat: THREE.Material,
  registerGeo: <T extends THREE.BufferGeometry>(g: T) => T
): THREE.Group {
  const g = new THREE.Group();
  g.position.set(0, 2.6, -158.0);

  // Flanking massive stone gate piers
  for (const sx of [-1, 1]) {
    const flank = new THREE.Mesh(registerGeo(new THREE.BoxGeometry(sx < 0 ? 6.4 : 1.4, 12.2, 3.0)), mats.wallStone);
    flank.position.set(sx < 0 ? -7.4 : 4.9, 6.1, 0);
    flank.castShadow = true;
    flank.receiveShadow = true;
    g.add(flank);
  }
  // Upper bridge header spanning iron portcullis
  const header = new THREE.Mesh(registerGeo(new THREE.BoxGeometry(10.0, 4.6, 3.2)), mats.wallStone);
  header.position.set(0, 10.1, 0);
  g.add(header);

  // Twin gothic corner watchtowers
  for (const side of [-1, 1]) {
    const tx = side * 9.8;
    const tw = new THREE.Mesh(registerGeo(new THREE.CylinderGeometry(2.1, 2.45, 16.5, 10)), mats.wallStone);
    tw.position.set(tx, 8.2, -0.5);
    g.add(tw);
    const roof = new THREE.Mesh(registerGeo(new THREE.ConeGeometry(2.65, 6.4, 10)), slateMat);
    roof.position.set(tx, 19.6, -0.5);
    g.add(roof);
    const win = new THREE.Mesh(registerGeo(new THREE.PlaneGeometry(0.85, 2.0)), windowGlowMat);
    win.position.set(tx, 12.0, 1.9);
    g.add(win);
  }

  // Heavy forged iron portcullis bars
  const vBar = registerGeo(new THREE.BoxGeometry(0.18, 7.6, 0.22));
  for (let i = -3.8; i <= 3.8; i += 0.95) {
    const bar = new THREE.Mesh(vBar, mats.ironForged);
    bar.position.set(i, 3.8, 0.2);
    g.add(bar);
  }
  const hBar = registerGeo(new THREE.BoxGeometry(8.4, 0.22, 0.22));
  for (let yy = 1.4; yy <= 7.0; yy += 1.4) {
    const bar = new THREE.Mesh(hBar, mats.ironForged);
    bar.position.set(0, yy, 0.2);
    g.add(bar);
  }

  return g;
}

function buildBrazier(
  x: number,
  y: number,
  z: number,
  scale: number,
  phase: number,
  colorHex: number,
  hasLight: boolean,
  mats: GameMaterialLibrary,
  registerGeo: <T extends THREE.BufferGeometry>(g: T) => T,
  isSoftwareGl: boolean
): { group: THREE.Group; handle: BrazierHandle } {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.scale.setScalar(scale);

  const ped = new THREE.Mesh(
    registerGeo(new THREE.CylinderGeometry(0.35, 0.46, 0.42, 8)),
    mats.flagstoneTrim
  );
  ped.position.y = 0.21;
  g.add(ped);

  const legGeo = registerGeo(new THREE.CylinderGeometry(0.045, 0.055, 0.85, 6));
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    const leg = new THREE.Mesh(legGeo, mats.ironForged);
    leg.position.set(Math.cos(a) * 0.22, 0.72, Math.sin(a) * 0.22);
    leg.rotation.z = -Math.cos(a) * 0.18;
    leg.rotation.x = Math.sin(a) * 0.18;
    g.add(leg);
  }

  const bowl = new THREE.Mesh(
    registerGeo(
      new THREE.LatheGeometry(
        [
          new THREE.Vector2(0.0, 0.92),
          new THREE.Vector2(0.24, 0.95),
          new THREE.Vector2(0.42, 1.14),
          new THREE.Vector2(0.47, 1.24),
          new THREE.Vector2(0.39, 1.25),
          new THREE.Vector2(0.22, 1.04),
          new THREE.Vector2(0.0, 1.0),
        ],
        10
      )
    ),
    mats.ironForged
  );
  g.add(bowl);

  const isSpectral = colorHex !== 0xff8a38;
  const coalMat = new THREE.MeshBasicMaterial({ color: isSpectral ? 0x3b8fb8 : 0xcc4418 });
  const coals = new THREE.Mesh(registerGeo(new THREE.SphereGeometry(0.32, 8, 6)), coalMat);
  coals.scale.set(1, 0.32, 1);
  coals.position.y = 1.15;
  g.add(coals);

  const fireUniforms = { uTime: { value: phase } };
  const fireColorCore = isSpectral ? 'vec3(0.76, 0.96, 1.0)' : 'vec3(1.0, 0.92, 0.65)';
  const fireColorMid = isSpectral ? 'vec3(0.26, 0.68, 0.92)' : 'vec3(1.0, 0.48, 0.14)';
  const fireColorTip = isSpectral ? 'vec3(0.14, 0.28, 0.62)' : 'vec3(0.68, 0.12, 0.08)';

  const fireMat = new THREE.ShaderMaterial({
    uniforms: fireUniforms,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    vertexShader: `
      uniform float uTime;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec3 p = position;
        p.x += sin(uTime * 6.5 + uv.y * 5.0) * 0.08 * uv.y;
        p.z += cos(uTime * 5.2 + uv.y * 4.2) * 0.05 * uv.y;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      varying vec2 vUv;
      void main() {
        float x = (vUv.x - 0.5) * 2.0;
        float y = vUv.y;
        float flicker = 0.08 * sin(uTime * 11.0 - y * 10.0);
        float width = max(0.02, (1.0 - pow(y, 0.85)) * 0.88 + flicker);
        float shape = smoothstep(width, width * 0.18, abs(x));
        float vertical = smoothstep(0.0, 0.14, y) * (1.0 - smoothstep(0.68, 1.0, y));
        float alpha = shape * vertical;
        if (alpha < 0.03) discard;
        vec3 col = mix(${fireColorCore}, ${fireColorMid}, smoothstep(0.08, 0.52, y));
        col = mix(col, ${fireColorTip}, smoothstep(0.45, 0.95, y));
        gl_FragColor = vec4(col * alpha * 1.45, alpha * 0.92);
      }
    `,
  });

  const flameGeo = registerGeo(new THREE.PlaneGeometry(0.76, 1.1, 1, 6));
  for (let p = 0; p < 2; p++) {
    const plane = new THREE.Mesh(flameGeo, fireMat);
    plane.position.y = 1.6;
    plane.rotation.y = (p / 2) * Math.PI;
    g.add(plane);
  }

  let light: THREE.PointLight | null = null;
  const baseIntensity = isSoftwareGl ? 10.5 : 14.0;
  if (hasLight) {
    light = new THREE.PointLight(colorHex, baseIntensity, 20, 1.5);
    light.position.set(0, 1.9, 0);
    g.add(light);
  }

  return { group: g, handle: { light, fireUniforms, baseIntensity, phase } };
}

function buildLightShardMesh(
  registerGeo: <T extends THREE.BufferGeometry>(g: T) => T,
  shardMat: THREE.Material,
  haloMat: THREE.Material
): THREE.Group {
  const g = new THREE.Group();
  const crystal = new THREE.Mesh(registerGeo(new THREE.OctahedronGeometry(0.28, 0)), shardMat);
  crystal.scale.set(0.78, 1.45, 0.78);
  g.add(crystal);
  const ring = new THREE.Mesh(registerGeo(new THREE.TorusGeometry(0.46, 0.032, 6, 18)), haloMat);
  ring.rotation.x = Math.PI * 0.35;
  g.add(ring);
  return g;
}

export function buildVarethWorld(
  mats: GameMaterialLibrary,
  isSoftwareGl: boolean
): VarethWorld {
  const group = new THREE.Group();
  const geos: THREE.BufferGeometry[] = [];
  const localMats: THREE.Material[] = [];
  const extraDisposables: Array<() => void> = [];

  const registerGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geos.push(g);
    return g;
  };
  const registerMat = <T extends THREE.Material>(m: T): T => {
    localMats.push(m);
    return m;
  };

  const addSlab = (
    minX: number,
    maxX: number,
    minZ: number,
    maxZ: number,
    topY: number,
    thick: number,
    mat: THREE.Material
  ) => {
    const m = new THREE.Mesh(registerGeo(new THREE.BoxGeometry(maxX - minX, thick, maxZ - minZ)), mat);
    m.position.set((minX + maxX) * 0.5, topY - thick * 0.5, (minZ + maxZ) * 0.5);
    m.receiveShadow = true;
    group.add(m);
  };

  const slateRoofMat = registerMat(
    new THREE.MeshStandardMaterial({ color: 0x262e40, roughness: 0.78, metalness: 0.14 })
  );
  const ochreAwningMat = registerMat(
    new THREE.MeshStandardMaterial({ color: 0x9b6e35, roughness: 0.92, side: THREE.DoubleSide })
  );
  const waterBasinMat = registerMat(
    new THREE.MeshStandardMaterial({ color: 0x1e404e, roughness: 0.18, metalness: 0.35 })
  );
  const windowGlowMat = registerMat(new THREE.MeshBasicMaterial({ color: 0xe6a65d }));
  const catacombWallMat = registerMat(
    new THREE.MeshStandardMaterial({ color: 0x3b4152, roughness: 0.92, metalness: 0.04 })
  );
  const shardMat = registerMat(new THREE.MeshBasicMaterial({ color: 0xffd782 }));
  const shardHaloMat = registerMat(
    new THREE.MeshBasicMaterial({ color: 0xff7b42, transparent: true, opacity: 0.75 })
  );

  // Sky Dome + Horizon Canyon + Distant Citadel framing the northern vista
  const sky = createSkyDome();
  group.add(sky.mesh);
  extraDisposables.push(sky.dispose);

  const cliffFlanks: Array<[number, number, number, number, number]> = [
    [-46, -12, -45, 22, 62],
    [46, -12, -62, 24, 66],
    [-48, -10, -118, 25, 68],
    [48, -10, -128, 24, 64],
    [-44, -8, -176, 28, 72],
    [46, -8, -182, 26, 70],
  ];
  for (const [cx, cy, cz, r, h] of cliffFlanks) {
    const crag = new THREE.Mesh(registerGeo(new THREE.ConeGeometry(r, h, 7)), mats.cliffRock);
    crag.position.set(cx, cy, cz);
    crag.rotation.y = cx * 0.1;
    group.add(crag);
  }
  const castleHandles = buildExpandedCastle(
    mats,
    slateRoofMat,
    windowGlowMat,
    registerGeo,
    registerMat,
    addSlab,
    buildWallSegment,
    buildSlopedRampMesh,
    buildGothicArchway
  );
  group.add(castleHandles.group);

  const kingdomHandles = buildKingdomExpansion(mats, slateRoofMat, windowGlowMat);
  group.add(kingdomHandles.group);

  const archHandles = buildVarethArchitecture(mats);
  group.add(archHandles.group);

  // =========================================================
  // 1. RUINED COURTYARD (compact framed opening beat, z = +10 .. -16)
  // =========================================================
  addSlab(-6.0, 6.0, -5.6, 10.6, 0.0, 1.4, mats.flagstone);
  addSlab(-6.0, -3.2, -12.2, -5.4, 0.62, 1.4, mats.flagstone);
  addSlab(3.2, 6.0, -12.2, -5.4, 0.62, 1.4, mats.flagstone);
  addSlab(-3.2, 3.2, -12.2, -7.8, 0.62, 1.4, mats.flagstone);
  addSlab(-3.8, 3.8, -16.2, -12.0, 0.62, 1.4, mats.flagstone);

  // Grounded central seal dais
  const daisPlinth = new THREE.Mesh(registerGeo(new THREE.CylinderGeometry(2.35, 2.52, 0.06, 18)), mats.wallStone);
  daisPlinth.position.set(0, 0.03, 0.4);
  group.add(daisPlinth);
  const dais = new THREE.Mesh(registerGeo(new THREE.CylinderGeometry(1.98, 2.25, 0.14, 16)), mats.flagstoneTrim);
  dais.position.set(0, 0.07, 0.4);
  group.add(dais);
  const daisRing = new THREE.Mesh(registerGeo(new THREE.TorusGeometry(1.45, 0.04, 6, 26)), mats.royalArmorTrim);
  daisRing.rotation.x = Math.PI / 2;
  daisRing.position.set(0, 0.145, 0.4);
  group.add(daisRing);
  const daisEmblem = new THREE.Mesh(registerGeo(new THREE.RingGeometry(0.36, 0.52, 6)), mats.crimsonAccent);
  daisEmblem.rotation.x = -Math.PI / 2;
  daisEmblem.position.set(0, 0.148, 0.4);
  group.add(daisEmblem);

  // West optional balcony ledge (Shard 1)
  addSlab(-5.8, -3.4, -4.6, -1.0, 0.65, 0.65, mats.flagstoneTrim);
  // Stairs up to Grand Ruined Archway
  group.add(buildSlopedRampMesh(-3.2, 3.2, -7.8, -5.2, 'z', -5.2, -7.8, 0.0, 0.62, mats.flagstoneTrim, registerGeo, 5, 'stone'));
  group.add(buildGothicArchway(0, 0.62, -11.95, mats, registerGeo, true));
  // Tight framing sanctuary side walls + low ruined south parapet
  group.add(buildWallSegment(-6.35, 0, -2.5, 1.1, 27.6, 4.6, true, mats, registerGeo));
  group.add(buildWallSegment(6.35, 0, -2.5, 1.1, 27.6, 4.6, true, mats, registerGeo));
  // Open south doorway seam (x: -3.2..3.2) leading physically onto City Entrance plaza!
  group.add(buildWallSegment(-5.05, 0, 10.9, 3.7, 1.0, 1.15, false, mats, registerGeo));
  group.add(buildWallSegment(5.05, 0, 10.9, 3.7, 1.0, 1.15, false, mats, registerGeo));
  group.add(buildWallSegment(-4.85, 0, -11.95, 3.9, 1.25, 5.4, true, mats, registerGeo));
  group.add(buildWallSegment(4.85, 0, -11.95, 3.9, 1.25, 5.4, true, mats, registerGeo));

  // =========================================================
  // 2. ABANDONED STREETS (narrow winding S-curve canyon, z = -16 .. -56)
  // =========================================================
  addSlab(-3.6, 3.6, -28.0, -16.0, 0.62, 1.2, mats.flagstone);
  addSlab(-10.0, 3.6, -33.6, -27.4, 0.62, 1.2, mats.flagstone);
  addSlab(-10.2, -3.6, -47.0, -33.0, 0.62, 1.2, mats.flagstone);
  addSlab(-15.2, -9.8, -43.5, -33.5, 0.92, 1.2, mats.flagstoneTrim); // Optional Shadow Alley porch
  addSlab(-10.2, 7.0, -51.6, -45.4, 0.62, 1.2, mats.flagstone);
  group.add(buildSlopedRampMesh(0.8, 6.8, -56.0, -51.2, 'z', -51.2, -56.0, 0.62, 1.1, mats.flagstoneTrim, registerGeo, 5, 'stone'));

  // Enclosing medieval half-timber townhouses shaping the narrow S-curve
  const h1 = buildTownhouse(6.2, 5.4, 11.4, mats, registerGeo, slateRoofMat, windowGlowMat);
  h1.position.set(-6.7, 0.62, -21.8);
  group.add(h1);
  const h2 = buildTownhouse(6.4, 5.8, 18.0, mats, registerGeo, slateRoofMat, windowGlowMat);
  h2.position.set(6.8, 0.62, -25.0);
  group.add(h2);
  const h3 = buildTownhouse(13.6, 5.5, 11.8, mats, registerGeo, slateRoofMat, windowGlowMat);
  h3.position.set(3.2, 0.62, -39.6);
  group.add(h3);

  group.add(buildWallSegment(-15.7, 0.62, -38.6, 1.0, 11.2, 4.8, true, mats, registerGeo));
  group.add(buildWallSegment(-13.0, 0.62, -33.1, 6.4, 1.0, 4.8, true, mats, registerGeo));
  group.add(buildWallSegment(-13.0, 0.62, -43.8, 6.4, 1.0, 4.8, true, mats, registerGeo));
  group.add(buildWallSegment(-10.5, 0.62, -47.8, 1.0, 8.8, 5.2, true, mats, registerGeo));
  group.add(buildWallSegment(-5.2, 0.62, -52.0, 11.8, 1.0, 5.2, true, mats, registerGeo));
  group.add(buildWallSegment(8.4, 0.62, -50.8, 3.0, 10.6, 5.2, true, mats, registerGeo));

  // Street turn archway framing entrance to Old Marketplace
  group.add(buildGothicArchway(3.8, 1.1, -55.9, mats, registerGeo, false));

  // Abandoned supply cart narrowing lane slightly
  const cart = new THREE.Group();
  cart.position.set(-1.95, 0.62, -23.9);
  cart.rotation.y = 0.22;
  const cartBed = new THREE.Mesh(registerGeo(new THREE.BoxGeometry(1.5, 0.28, 1.8)), mats.woodAged);
  cartBed.position.y = 0.56;
  cart.add(cartBed);
  const wheelGeo = registerGeo(new THREE.TorusGeometry(0.38, 0.05, 6, 12));
  for (const sx of [-0.78, 0.78]) {
    const wh = new THREE.Mesh(wheelGeo, mats.ironForged);
    wh.rotation.y = Math.PI / 2;
    wh.position.set(sx, 0.4, 0);
    cart.add(wh);
  }
  group.add(cart);

  // =========================================================
  // 3. OLD MARKETPLACE (focused bazaar court, z = -56 .. -86)
  // =========================================================
  addSlab(-2.8, 10.8, -86.2, -55.8, 1.1, 1.4, mats.flagstone);
  addSlab(10.4, 15.8, -72.2, -63.4, 1.4, 1.4, mats.flagstoneTrim); // Optional Hidden Vendor alcove

  // Perimeter market walls
  group.add(buildWallSegment(-3.2, 1.1, -71.0, 1.2, 30.8, 5.4, true, mats, registerGeo));
  group.add(buildWallSegment(-1.6, 1.1, -56.0, 4.4, 1.2, 4.8, true, mats, registerGeo));
  group.add(buildWallSegment(9.2, 1.1, -56.0, 4.8, 1.2, 4.8, true, mats, registerGeo));
  group.add(buildWallSegment(11.2, 1.1, -59.7, 1.2, 7.8, 5.0, true, mats, registerGeo));
  group.add(buildWallSegment(11.2, 1.1, -79.1, 1.2, 14.8, 5.0, true, mats, registerGeo));
  group.add(buildWallSegment(16.1, 1.1, -67.8, 1.0, 9.6, 4.4, false, mats, registerGeo));
  group.add(buildWallSegment(13.6, 1.1, -63.1, 6.0, 1.0, 4.4, false, mats, registerGeo));
  group.add(buildWallSegment(13.6, 1.1, -72.3, 6.0, 1.0, 4.4, false, mats, registerGeo));
  group.add(buildWallSegment(0.3, 1.1, -86.4, 8.2, 1.2, 5.4, true, mats, registerGeo));
  group.add(buildWallSegment(10.5, 1.1, -86.4, 2.5, 1.2, 5.4, true, mats, registerGeo));

  // Central carved fountain centerpiece
  const fBase = new THREE.Mesh(registerGeo(new THREE.CylinderGeometry(2.1, 2.3, 0.28, 12)), mats.flagstoneTrim);
  fBase.position.set(4.0, 1.24, -70.9);
  group.add(fBase);
  const fRim = new THREE.Mesh(registerGeo(new THREE.CylinderGeometry(1.38, 1.48, 0.72, 12, 1, true)), mats.pillarStone);
  fRim.position.set(4.0, 1.72, -70.9);
  group.add(fRim);
  const fWater = new THREE.Mesh(registerGeo(new THREE.CircleGeometry(1.34, 16)), waterBasinMat);
  fWater.rotation.x = -Math.PI / 2;
  fWater.position.set(4.0, 1.84, -70.9);
  group.add(fWater);
  const fSpire = new THREE.Mesh(registerGeo(new THREE.CylinderGeometry(0.16, 0.3, 1.7, 8)), mats.flagstoneTrim);
  fSpire.position.set(4.0, 2.08, -70.9);
  group.add(fSpire);

  // Market stalls with crimson & ochre awnings
  const stW = buildMarketStall(mats.crimsonScarf, mats, registerGeo);
  stW.position.set(-0.7, 1.1, -64.4);
  group.add(stW);
  const stE = buildMarketStall(ochreAwningMat, mats, registerGeo);
  stE.position.set(8.4, 1.1, -77.5);
  group.add(stE);

  // Timber scaffold ascent rising from Marketplace north exit -> Castle Rooftops (y=1.1 -> 5.2)
  group.add(buildSlopedRampMesh(4.5, 9.2, -92.5, -83.5, 'z', -83.5, -92.5, 1.1, 3.25, mats.woodAged, registerGeo, 10, 'timber'));
  addSlab(4.2, 9.8, -97.0, -92.2, 3.25, 0.38, mats.woodAged);
  group.add(buildSlopedRampMesh(4.5, 9.2, -103.0, -96.8, 'z', -96.8, -103.0, 3.25, 5.2, mats.woodAged, registerGeo, 8, 'timber'));

  // =========================================================
  // 4. CASTLE ROOFTOPS (narrow elevated skybridges, z = -96 .. -128)
  // =========================================================
  addSlab(3.5, 9.8, -108.5, -102.5, 5.2, 0.45, mats.flagstoneTrim);
  addSlab(-10.8, 4.0, -108.5, -103.8, 5.2, 0.45, mats.flagstoneTrim); // Skybridge 1
  addSlab(-11.2, -6.4, -123.5, -103.8, 5.2, 0.45, mats.woodAged); // West Rooftop lane
  addSlab(-16.8, -11.0, -116.5, -111.5, 5.8, 0.45, mats.flagstoneTrim); // Optional High Spire perch
  addSlab(-10.8, 3.2, -124.2, -119.4, 5.2, 0.45, mats.flagstoneTrim); // Skybridge 2
  group.add(buildSlopedRampMesh(-2.8, 2.8, -133.5, -123.8, 'z', -123.8, -133.5, 5.2, 2.6, mats.flagstoneTrim, registerGeo, 10, 'stone'));

  // Parapet stone railings flanking the elevated skybridges
  for (const [rx, rz, rw, rd] of [
    [-3.6, -108.75, 14.4, 0.4],
    [-1.2, -103.55, 10.4, 0.4],
    [-6.15, -114.0, 0.4, 10.9],
    [-3.8, -124.4, 14.0, 0.4],
  ] as Array<[number, number, number, number]>) {
    group.add(buildWallSegment(rx, 5.2, rz, rw, rd, 0.72, false, mats, registerGeo));
  }

  // Tall supporting stone buttresses descending from skybridges into the chasm mist
  for (const [bx, bz] of [
    [6.6, -105.5],
    [-8.8, -106.2],
    [-8.8, -121.6],
    [0.0, -121.8],
  ] as Array<[number, number]>) {
    const col = new THREE.Mesh(registerGeo(new THREE.BoxGeometry(2.6, 18, 2.6)), mats.wallStone);
    col.position.set(bx, -4.0, bz);
    group.add(col);
  }

  // =========================================================
  // 5. ROYAL CASTLE ENTRANCE (viaduct -> focused story arena, z = -133 .. -158)
  // =========================================================
  addSlab(-3.2, 3.2, -139.0, -133.0, 2.6, 1.4, mats.flagstone);
  // Carve arena floor open around East Gatehouse Catacomb Stairwell (x: 5.6..9.2, z: -158..-149.5)
  addSlab(-9.6, 5.6, -158.2, -138.8, 2.6, 2.6, mats.flagstone);
  addSlab(5.6, 9.6, -149.5, -138.8, 2.6, 2.6, mats.flagstone);
  addSlab(-5.2, 5.2, -157.8, -152.5, 3.0, 0.4, mats.flagstoneTrim);

  group.add(buildWallSegment(-10.0, 2.6, -148.6, 1.2, 20.0, 5.6, true, mats, registerGeo));
  group.add(buildWallSegment(10.0, 2.6, -148.6, 1.2, 20.0, 5.6, true, mats, registerGeo));
  group.add(buildWallSegment(-6.9, 2.6, -138.7, 7.2, 1.0, 1.4, true, mats, registerGeo));
  group.add(buildWallSegment(6.9, 2.6, -138.7, 7.2, 1.0, 1.4, true, mats, registerGeo));
  group.add(buildRoyalGatehouse(mats, slateRoofMat, windowGlowMat, registerGeo));

  // Open carved cellar portal marking the descending stairwell beneath the East Watchtower!
  const cellGlowMat = registerMat(new THREE.MeshBasicMaterial({ color: 0x67d2eb }));
  const cellBeacon = new THREE.Mesh(registerGeo(new THREE.OctahedronGeometry(0.2, 0)), cellGlowMat);
  cellBeacon.position.set(5.6, 4.6, -149.4);
  group.add(cellBeacon);
  group.add(buildSlopedRampMesh(5.6, 9.2, -162.5, -149.5, 'z', -149.5, -162.5, 2.6, -3.6, mats.flagstoneTrim, registerGeo, 14, 'stone'));

  // =========================================================
  // 6. UNDERGROUND CATACOMBS (winding vaulted crypt, z = -160 .. -189)
  // =========================================================
  addSlab(4.8, 10.4, -169.8, -161.8, -3.6, 0.8, mats.flagstone);
  addSlab(-6.6, 5.2, -169.2, -163.0, -3.6, 0.8, mats.flagstone);
  addSlab(-14.4, -6.2, -170.6, -161.4, -3.6, 0.8, mats.flagstone); // Hidden Ossuary Crypt
  addSlab(-3.4, 3.4, -183.6, -168.4, -3.6, 0.8, mats.flagstone);
  group.add(buildSlopedRampMesh(-3.2, 3.2, -188.8, -183.2, 'z', -183.2, -188.8, -3.6, -2.6, mats.flagstoneTrim, registerGeo, 5, 'stone'));

  // Catacomb enclosing walls
  const cm = { ...mats, wallStone: catacombWallMat };
  group.add(buildWallSegment(10.8, -3.6, -164.0, 1.2, 12.2, 4.4, false, cm, registerGeo));
  group.add(buildWallSegment(7.7, -3.6, -169.6, 6.2, 1.2, 4.4, false, cm, registerGeo));
  group.add(buildWallSegment(-4.8, -3.6, -162.6, 20.6, 1.2, 4.4, false, cm, registerGeo));
  group.add(buildWallSegment(-9.0, -3.6, -169.6, 11.6, 1.2, 4.4, false, cm, registerGeo));
  group.add(buildWallSegment(-14.7, -3.6, -166.0, 1.0, 9.6, 4.4, false, cm, registerGeo));
  group.add(buildWallSegment(-3.8, -3.6, -179.2, 1.2, 20.4, 4.8, false, cm, registerGeo));
  group.add(buildWallSegment(3.8, -3.6, -179.2, 1.2, 20.4, 4.8, false, cm, registerGeo));

  // Stone sarcophagus inside Ossuary Crypt
  const sarc = new THREE.Mesh(registerGeo(new THREE.BoxGeometry(1.4, 1.15, 2.8)), mats.flagstoneTrim);
  sarc.position.set(-10.3, -3.02, -166.0);
  group.add(sarc);

  // Subtle gothic overhead ribs framing the north crypt corridor
  const ribGeo = registerGeo(new THREE.BoxGeometry(7.2, 0.45, 0.72));
  for (const rz of [-172, -177, -182]) {
    const rib = new THREE.Mesh(ribGeo, mats.flagstoneTrim);
    rib.position.set(0, 0.45, rz);
    group.add(rib);
  }

  // Open Northern Cliff Gate leading physically out onto the Chasm Bridge & Expanded Royal Castle!
  const exitArch = buildGothicArchway(0, -2.6, -189.0, mats, registerGeo, true);
  group.add(exitArch);

  // Pillars, Braziers & 6 Light Shards
  for (const p of PILLAR_PLACEMENTS) {
    const pil = buildFlutedPillar(mats, p.radius, p.height, !!p.broken, registerGeo);
    pil.position.set(p.x, p.y, p.z);
    group.add(pil);
    if (p.hasFallenDrum) {
      const fallen = new THREE.Mesh(
        registerGeo(new THREE.CylinderGeometry(p.radius * 0.9, p.radius * 0.94, 1.15, 10)),
        mats.pillarStone
      );
      fallen.rotation.z = Math.PI / 2;
      fallen.rotation.y = p.fallenRotY ?? 0.5;
      fallen.position.set(p.x + (p.fallenOffsetX ?? 1.2), p.radius * 0.8, p.z + (p.fallenOffsetZ ?? 0.7));
      group.add(fallen);
    }
  }

  const braziers: BrazierHandle[] = [];
  BRAZIER_PLACEMENTS.forEach((b, idx) => {
    const { group: bg, handle } = buildBrazier(
      b.x,
      b.y,
      b.z,
      b.scale ?? 1,
      idx * 1.47,
      b.color ?? 0xff8a38,
      !!b.hasLight,
      mats,
      registerGeo,
      isSoftwareGl
    );
    group.add(bg);
    braziers.push(handle);
  });

  const shards: ShardHandle[] = SHARD_PLACEMENTS.map((sp) => {
    const mesh = buildLightShardMesh(registerGeo, shardMat, shardHaloMat);
    mesh.position.set(sp.x, sp.y, sp.z);
    group.add(mesh);
    return { id: sp.id, mesh, x: sp.x, y: sp.y, z: sp.z, collected: false };
  });

  // Grounded stone rubble placed thoughtfully along corridor edges (clear of spawn dais)
  const rubblePts: Array<[number, number, number]> = [
    [-3.8, 0.08, 3.2], [3.6, 0.08, 3.8], [4.1, 0.08, -3.2], [-3.5, 0.08, -4.2],
    [2.4, 0.7, -19.2], [-2.2, 0.7, -21.0], [-7.4, 0.7, -36.0], [-4.8, 0.7, -42.5],
    [-1.4, 1.18, -60.5], [8.8, 1.18, -62.0], [1.2, 1.18, -81.0], [-1.8, 1.18, -76.5],
    [-7.5, 2.68, -142.0], [7.2, 2.68, -145.0], [-5.8, 2.68, -154.0],
    [8.2, -3.52, -166.5], [-1.9, -3.52, -172.0], [2.1, -3.52, -180.5],
    [-2.5, -1.78, -195.8], [2.6, -0.68, -206.8],
    [-6.4, 0.08, -223.2], [6.4, 0.08, -224.8], [-6.6, 0.08, -231.2], [6.6, 0.08, -231.5],
  ];
  const rubbleGeo = registerGeo(new THREE.DodecahedronGeometry(0.22, 0));
  const rubbleMesh = new THREE.InstancedMesh(rubbleGeo, mats.flagstoneTrim, rubblePts.length);
  const dummy = new THREE.Object3D();
  rubblePts.forEach(([rx, ry, rz], i) => {
    dummy.position.set(rx, ry, rz);
    dummy.rotation.set(i * 0.5, i * 1.2, i * 0.3);
    dummy.scale.set(0.65 + (i % 3) * 0.2, 0.4 + (i % 2) * 0.16, 0.7 + (i % 3) * 0.15);
    dummy.updateMatrix();
    rubbleMesh.setMatrixAt(i, dummy.matrix);
  });
  rubbleMesh.instanceMatrix.needsUpdate = true;
  rubbleMesh.computeBoundingSphere();
  group.add(rubbleMesh);

  const update = (time: number) => {
    for (let i = 0; i < braziers.length; i++) {
      const b = braziers[i];
      b.fireUniforms.uTime.value = time + b.phase;
      if (b.light) {
        const flicker = 0.88 + Math.sin(time * 8.2 + b.phase) * 0.08 + Math.sin(time * 13.7 + b.phase * 1.9) * 0.05;
        b.light.intensity = b.baseIntensity * flicker;
      }
    }
    for (let i = 0; i < shards.length; i++) {
      const s = shards[i];
      if (s.collected) continue;
      s.mesh.rotation.y = time * 1.35 + i;
      s.mesh.position.y = s.y + Math.sin(time * 2.6 + i * 1.2) * 0.14;
    }
  };

  return {
    group,
    braziers,
    shards,
    syncCastle: castleHandles.sync,
    syncKingdom: kingdomHandles.sync,
    syncArchitecture: archHandles.sync,
    update,
    dispose: () => {
      castleHandles.dispose();
      kingdomHandles.dispose();
      archHandles.dispose();
      for (const g of geos) g.dispose();
      for (const m of localMats) m.dispose();
      for (const fn of extraDisposables) fn();
    },
  };
}
