import * as THREE from 'three';
import {
  BRAZIER_PLACEMENTS,
  PILLAR_PLACEMENTS,
} from './courtyardLayout';
import type { GameMaterialLibrary } from './materials';

export interface BrazierHandle {
  light: THREE.PointLight;
  fireUniforms: { uTime: { value: number } };
  baseIntensity: number;
  phase: number;
  origin: THREE.Vector3;
}

export interface CourtyardWorld {
  group: THREE.Group;
  braziers: BrazierHandle[];
  update: (time: number) => void;
  dispose: () => void;
}

function createSkyDome(): { mesh: THREE.Mesh; dispose: () => void } {
  const geo = new THREE.SphereGeometry(210, 28, 18);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uZenith: { value: new THREE.Color('#0c1220') },
      uMid: { value: new THREE.Color('#1c2740') },
      uHorizon: { value: new THREE.Color('#3b3348') },
      uGlowDir: { value: new THREE.Vector3(-0.18, 0.22, -0.95).normalize() },
      uGlowColor: { value: new THREE.Color('#cc7242') },
      uMoonDir: { value: new THREE.Vector3(0.28, 0.36, -0.89).normalize() },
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

        // Low dusk amber glow behind the distant castle spire
        float dusk = max(dot(normalize(vWorldDir), uGlowDir), 0.0);
        col += uGlowColor * pow(dusk, 6.0) * 0.56;
        col += vec3(0.85, 0.40, 0.26) * pow(dusk, 2.2) * 0.18 * (1.0 - smoothstep(0.0, 0.45, h));

        // Crisp pale twilight moon disc + soft halo
        float moonDot = max(dot(normalize(vWorldDir), uMoonDir), 0.0);
        col += vec3(0.62, 0.74, 0.96) * pow(moonDot, 45.0) * 0.38;
        col += vec3(0.95, 0.94, 0.90) * smoothstep(0.9985, 0.9992, moonDot) * 1.15;

        // Faint horizon band fading softly into fog color (#181f30)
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

  // Stepped square plinth
  const plinth = new THREE.Mesh(
    registerGeo(new THREE.BoxGeometry(radius * 2.7, 0.34, radius * 2.7)),
    mats.flagstoneTrim
  );
  plinth.position.y = 0.17;
  plinth.castShadow = true;
  plinth.receiveShadow = true;
  g.add(plinth);

  const torusBase = new THREE.Mesh(
    registerGeo(new THREE.CylinderGeometry(radius * 1.18, radius * 1.32, 0.22, 16)),
    mats.pillarStone
  );
  torusBase.position.y = 0.45;
  torusBase.castShadow = true;
  torusBase.receiveShadow = true;
  g.add(torusBase);

  // Stacked shaft drums with slight medieval mortar ridges
  const shaftH = height - (broken ? 0.56 : 1.15);
  const drumCount = Math.max(2, Math.floor(shaftH / 1.3));
  const drumH = shaftH / drumCount;

  for (let i = 0; i < drumCount; i++) {
    const t = i / drumCount;
    const rBot = radius * (1 - t * 0.08);
    const rTop = radius * (1 - (t + 1 / drumCount) * 0.08);
    const drum = new THREE.Mesh(
      registerGeo(new THREE.CylinderGeometry(rTop, rBot, drumH - 0.02, 12)),
      mats.pillarStone
    );
    drum.position.y = 0.56 + i * drumH + drumH * 0.5;
    // Slight weathered twist on broken top drums
    if (broken && i === drumCount - 1) {
      drum.rotation.z = 0.06;
      drum.rotation.x = -0.04;
    }
    drum.castShadow = true;
    drum.receiveShadow = true;
    g.add(drum);

    // Subtle stone joint ring
    if (i > 0) {
      const ring = new THREE.Mesh(
        registerGeo(new THREE.CylinderGeometry(rBot * 1.03, rBot * 1.03, 0.04, 12)),
        mats.flagstoneTrim
      );
      ring.position.y = 0.56 + i * drumH;
      g.add(ring);
    }
  }

  if (broken) {
    // Jagged fractured cap stones at top of broken pillar
    for (let k = 0; k < 4; k++) {
      const ang = (k / 4) * Math.PI * 2 + 0.35;
      const chunk = new THREE.Mesh(
        registerGeo(new THREE.DodecahedronGeometry(radius * (0.42 + (k % 2) * 0.12), 0)),
        mats.flagstoneTrim
      );
      chunk.position.set(
        Math.cos(ang) * radius * 0.38,
        height - 0.08 + (k % 2) * 0.18,
        Math.sin(ang) * radius * 0.38
      );
      chunk.scale.set(1.1, 0.7 + (k % 3) * 0.25, 0.9);
      chunk.castShadow = true;
      g.add(chunk);
    }
  } else {
    // Gothic flared capital + abacus block
    const neck = new THREE.Mesh(
      registerGeo(new THREE.CylinderGeometry(radius * 1.38, radius * 0.92, 0.34, 10)),
      mats.flagstoneTrim
    );
    neck.position.y = height - 0.42;
    neck.castShadow = true;
    g.add(neck);

    const abacus = new THREE.Mesh(
      registerGeo(new THREE.BoxGeometry(radius * 2.85, 0.28, radius * 2.85)),
      mats.flagstoneTrim
    );
    abacus.position.y = height - 0.14;
    abacus.castShadow = true;
    abacus.receiveShadow = true;
    g.add(abacus);
  }

  return g;
}

function buildGothicArchway(
  mats: GameMaterialLibrary,
  registerGeo: <T extends THREE.BufferGeometry>(g: T) => T
): THREE.Group {
  const g = new THREE.Group();
  g.position.set(0, 0.62, -11.95);

  // Build pointed gothic arch opening via ExtrudeGeometry
  const outer = new THREE.Shape();
  outer.moveTo(-4.4, 0);
  outer.lineTo(-4.4, 7.6);
  outer.lineTo(-2.7, 9.6);
  outer.lineTo(-1.1, 9.8);
  // Broken crenellated top gap
  outer.lineTo(-0.4, 9.2);
  outer.lineTo(0.8, 9.7);
  outer.lineTo(2.9, 9.0);
  outer.lineTo(4.4, 6.8);
  outer.lineTo(4.4, 0);
  outer.closePath();

  const hole = new THREE.Path();
  hole.moveTo(-2.55, 0);
  hole.lineTo(-2.55, 4.4);
  hole.quadraticCurveTo(-2.4, 7.1, 0, 8.2);
  hole.quadraticCurveTo(2.4, 7.1, 2.55, 4.4);
  hole.lineTo(2.55, 0);
  hole.closePath();
  outer.holes.push(hole);

  const archGeo = registerGeo(
    new THREE.ExtrudeGeometry(outer, {
      depth: 1.5,
      bevelEnabled: true,
      bevelThickness: 0.12,
      bevelSize: 0.1,
      bevelSegments: 2,
    })
  );
  archGeo.translate(0, 0, -0.75);
  const archMesh = new THREE.Mesh(archGeo, mats.wallStone);
  archMesh.castShadow = true;
  archMesh.receiveShadow = true;
  g.add(archMesh);

  // Heavy flanking pilasters / buttresses
  for (const side of [-1, 1]) {
    const pil = new THREE.Mesh(
      registerGeo(new THREE.BoxGeometry(1.15, 7.6, 2.15)),
      mats.flagstoneTrim
    );
    pil.position.set(side * 3.7, 3.8, 0);
    pil.castShadow = true;
    pil.receiveShadow = true;
    g.add(pil);

    // Tapered pinnacle turret
    const capBase = new THREE.Mesh(
      registerGeo(new THREE.BoxGeometry(1.42, 0.36, 2.38)),
      mats.pillarStone
    );
    capBase.position.set(side * 3.7, 7.65, 0);
    g.add(capBase);

    if (side === -1) {
      const spire = new THREE.Mesh(
        registerGeo(new THREE.ConeGeometry(0.75, 2.4, 4)),
        mats.flagstoneTrim
      );
      spire.position.set(side * 3.7, 9.0, 0);
      spire.rotation.y = Math.PI / 4;
      spire.castShadow = true;
      g.add(spire);
    }

    // Iron sconce ring accent on inner jamb
    const jambBand = new THREE.Mesh(
      registerGeo(new THREE.BoxGeometry(0.28, 0.18, 1.85)),
      mats.ironForged
    );
    jambBand.position.set(side * 2.55, 4.15, 0);
    g.add(jambBand);
  }

  // Voussoir keystone wedges lining the pointed arch rim
  const archCurveL = new THREE.QuadraticBezierCurve3(
    new THREE.Vector3(-2.62, 4.4, 0),
    new THREE.Vector3(-2.48, 7.2, 0),
    new THREE.Vector3(0, 8.32, 0)
  );
  const vGeo = registerGeo(new THREE.BoxGeometry(0.46, 0.32, 1.88));
  for (let i = 0; i <= 5; i++) {
    const t = i / 5;
    const pL = archCurveL.getPoint(t);
    const tangentL = archCurveL.getTangent(t);
    const angL = Math.atan2(tangentL.y, tangentL.x);

    const vL = new THREE.Mesh(vGeo, i === 5 ? mats.pillarStone : mats.flagstoneTrim);
    vL.position.copy(pL);
    vL.rotation.z = angL + Math.PI * 0.5;
    if (i === 5) vL.scale.set(1.25, 1.35, 1.06);
    vL.castShadow = true;
    g.add(vL);

    if (i < 5) {
      const vR = new THREE.Mesh(vGeo, mats.flagstoneTrim);
      vR.position.set(-pL.x, pL.y, pL.z);
      vR.rotation.z = -(angL + Math.PI * 0.5);
      vR.castShadow = true;
      g.add(vR);
    }
  }

  // Hanging tattered crimson royal banners inside the archway piers
  const bannerGeo = registerGeo(new THREE.PlaneGeometry(0.75, 2.9, 1, 5));
  const bPos = bannerGeo.attributes.position;
  for (let i = 0; i < bPos.count; i++) {
    const y = bPos.getY(i);
    if (y < -1.1) {
      bPos.setX(i, bPos.getX(i) * (0.6 + Math.abs(Math.sin(i * 3.1)) * 0.35));
    }
    bPos.setZ(i, Math.sin((y + 1.45) * 1.4) * 0.08);
  }
  bannerGeo.computeVertexNormals();

  for (const side of [-1, 1]) {
    const rod = new THREE.Mesh(
      registerGeo(new THREE.CylinderGeometry(0.04, 0.04, 0.96, 8)),
      mats.ironForged
    );
    rod.rotation.z = Math.PI / 2;
    rod.position.set(side * 3.7, 5.85, 1.15);
    g.add(rod);

    const banner = new THREE.Mesh(bannerGeo, mats.crimsonScarf);
    banner.position.set(side * 3.7, 4.4, 1.18);
    g.add(banner);
  }

  return g;
}

function buildDistantCastle(
  mats: GameMaterialLibrary,
  registerGeo: <T extends THREE.BufferGeometry>(g: T) => T
): THREE.Group {
  const castle = new THREE.Group();
  // Positioned so gothic keep + soaring spires frame cleanly inside the ruined archway
  castle.position.set(0, -13, -72);
  castle.scale.setScalar(0.68);

  // Towering crag base rising from the mist abyss
  const crag = new THREE.Mesh(
    registerGeo(new THREE.ConeGeometry(28, 36, 9)),
    mats.cliffRock
  );
  crag.position.set(0, -10, 0);
  castle.add(crag);

  // Main gothic keep
  const keep = new THREE.Mesh(
    registerGeo(new THREE.BoxGeometry(14, 24, 12)),
    mats.distantCastle
  );
  keep.position.set(0, 14, 0);
  castle.add(keep);

  // Central spire tower
  const spireBase = new THREE.Mesh(
    registerGeo(new THREE.CylinderGeometry(3.4, 4.1, 22, 8)),
    mats.distantCastle
  );
  spireBase.position.set(0, 29, 0);
  castle.add(spireBase);

  const spireRoof = new THREE.Mesh(
    registerGeo(new THREE.ConeGeometry(4.1, 15, 8)),
    mats.distantCastle
  );
  spireRoof.position.set(0, 47.5, 0);
  castle.add(spireRoof);

  // Flanking silhouette towers & flying bridge
  const towerDefs = [
    { x: -11, y: 12, z: 2, r: 2.8, h: 20, roof: 11 },
    { x: 11.5, y: 14, z: -2, r: 3.1, h: 23, roof: 13 },
    { x: -6.8, y: 20, z: -5, r: 2.1, h: 16, roof: 9 },
    { x: 7.4, y: 18, z: 4.5, r: 2.3, h: 14, roof: 8 },
  ];

  for (const td of towerDefs) {
    const shaft = new THREE.Mesh(
      registerGeo(new THREE.CylinderGeometry(td.r * 0.88, td.r, td.h, 8)),
      mats.distantCastle
    );
    shaft.position.set(td.x, td.y, td.z);
    castle.add(shaft);

    const roof = new THREE.Mesh(
      registerGeo(new THREE.ConeGeometry(td.r * 1.15, td.roof, 8)),
      mats.distantCastle
    );
    roof.position.set(td.x, td.y + td.h * 0.5 + td.roof * 0.5, td.z);
    castle.add(roof);
  }

  // Faint warm lantern windows (the "Last Light" silhouette hook)
  const winMat = new THREE.MeshBasicMaterial({ color: 0xe6a15c });
  const winGeo = registerGeo(new THREE.PlaneGeometry(0.95, 2.2));
  const winCoords: Array<[number, number, number]> = [
    [0, 32, 3.65],
    [-2.4, 21, 6.08],
    [2.6, 17, 6.08],
    [11.5, 20, 0.9],
    [-11, 17, 4.7],
  ];
  for (const [wx, wy, wz] of winCoords) {
    const w = new THREE.Mesh(winGeo, winMat);
    w.position.set(wx, wy, wz);
    castle.add(w);
  }

  // Connecting broken viaduct bridge reaching toward courtyard cliffs
  const bridge = new THREE.Mesh(
    registerGeo(new THREE.BoxGeometry(3.8, 1.4, 34)),
    mats.distantCastle
  );
  bridge.position.set(3.5, 6.2, 24);
  bridge.rotation.y = 0.08;
  castle.add(bridge);

  for (let i = 0; i < 4; i++) {
    const pier = new THREE.Mesh(
      registerGeo(new THREE.BoxGeometry(2.8, 18, 2.4)),
      mats.distantCastle
    );
    pier.position.set(3.5 + i * 0.7, -3.5, 14 + i * 7.8);
    castle.add(pier);
  }

  return castle;
}

function buildWallSegment(
  x: number,
  z: number,
  width: number,
  depth: number,
  baseHeight: number,
  crenels: boolean,
  mats: GameMaterialLibrary,
  registerGeo: <T extends THREE.BufferGeometry>(g: T) => T
): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, 0, z);

  // Solid base masonry wall
  const body = new THREE.Mesh(
    registerGeo(new THREE.BoxGeometry(width, baseHeight, depth)),
    mats.wallStone
  );
  body.position.y = baseHeight * 0.5;
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);

  // Stone coping trim ledge along wall top
  const ledge = new THREE.Mesh(
    registerGeo(new THREE.BoxGeometry(width + 0.24, 0.26, depth + 0.24)),
    mats.flagstoneTrim
  );
  ledge.position.y = baseHeight + 0.05;
  ledge.castShadow = true;
  ledge.receiveShadow = true;
  g.add(ledge);

  // Broken battlements / merlons
  if (crenels) {
    const alongX = width > depth;
    const len = alongX ? width : depth;
    const step = 1.65;
    const count = Math.max(2, Math.floor(len / step));
    for (let i = 0; i < count; i++) {
      // Leave random-feeling weathered gaps so walls look authentically ruined
      if ((i + Math.floor(Math.abs(x + z))) % 4 === 2) continue;
      const offset = -len * 0.5 + (i + 0.5) * (len / count);
      const mh = 0.65 + ((i * 7 + Math.floor(Math.abs(x))) % 3) * 0.22;
      const merlon = new THREE.Mesh(
        registerGeo(
          new THREE.BoxGeometry(alongX ? 0.92 : depth + 0.04, mh, alongX ? depth + 0.04 : 0.92)
        ),
        mats.flagstoneTrim
      );
      merlon.position.set(alongX ? offset : 0, baseHeight + 0.18 + mh * 0.5, alongX ? 0 : offset);
      merlon.castShadow = true;
      merlon.receiveShadow = true;
      g.add(merlon);
    }
  }

  return g;
}

function buildBrazier(
  x: number,
  y: number,
  z: number,
  scale: number,
  phase: number,
  mats: GameMaterialLibrary,
  registerGeo: <T extends THREE.BufferGeometry>(g: T) => T,
  isSoftwareGl: boolean
): { group: THREE.Group; handle: BrazierHandle } {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.scale.setScalar(scale);

  // Octagonal stone pedestal
  const ped = new THREE.Mesh(
    registerGeo(new THREE.CylinderGeometry(0.36, 0.48, 0.42, 8)),
    mats.flagstoneTrim
  );
  ped.position.y = 0.21;
  ped.castShadow = true;
  ped.receiveShadow = true;
  g.add(ped);

  // Forged iron tripod legs
  const legGeo = registerGeo(new THREE.CylinderGeometry(0.045, 0.055, 0.85, 6));
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    const leg = new THREE.Mesh(legGeo, mats.ironForged);
    leg.position.set(Math.cos(a) * 0.22, 0.72, Math.sin(a) * 0.22);
    leg.rotation.z = -Math.cos(a) * 0.18;
    leg.rotation.x = Math.sin(a) * 0.18;
    leg.castShadow = true;
    g.add(leg);
  }

  // Iron fire bowl + rim ring
  const bowl = new THREE.Mesh(
    registerGeo(new THREE.LatheGeometry([
      new THREE.Vector2(0.0, 0.92),
      new THREE.Vector2(0.24, 0.95),
      new THREE.Vector2(0.42, 1.14),
      new THREE.Vector2(0.47, 1.24),
      new THREE.Vector2(0.39, 1.25),
      new THREE.Vector2(0.22, 1.04),
      new THREE.Vector2(0.0, 1.0),
    ], 12)),
    mats.ironForged
  );
  bowl.castShadow = true;
  g.add(bowl);

  // Glowing coal bed
  const coals = new THREE.Mesh(
    registerGeo(new THREE.SphereGeometry(0.32, 10, 6)),
    new THREE.MeshBasicMaterial({ color: 0xcc4418 })
  );
  coals.scale.set(1, 0.32, 1);
  coals.position.y = 1.15;
  g.add(coals);

  // Soft crossed-plane animated GLSL flame tongues (no solid orange traffic cones!)
  const fireUniforms = { uTime: { value: phase } };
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
        float sway = sin(uTime * 6.5 + uv.y * 5.0) * 0.08 * uv.y;
        p.x += sway;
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

        vec3 core = vec3(1.0, 0.92, 0.65);
        vec3 mid = vec3(1.0, 0.48, 0.14);
        vec3 tip = vec3(0.68, 0.12, 0.08);
        vec3 col = mix(core, mid, smoothstep(0.08, 0.52, y));
        col = mix(col, tip, smoothstep(0.45, 0.95, y));
        gl_FragColor = vec4(col * alpha * 1.45, alpha * 0.92);
      }
    `,
  });

  const flameGeo = registerGeo(new THREE.PlaneGeometry(0.76, 1.12, 1, 8));
  for (let p = 0; p < 3; p++) {
    const plane = new THREE.Mesh(flameGeo, fireMat);
    plane.position.y = 1.62;
    plane.rotation.y = (p / 3) * Math.PI;
    g.add(plane);
  }

  // Dramatic warm amber firelight pool casting onto twilight stone
  const baseIntensity = isSoftwareGl ? 10.5 : 14.0;
  const light = new THREE.PointLight(0xff8a38, baseIntensity, 16, 1.65);
  light.position.set(0, 1.85, 0);
  g.add(light);

  return {
    group: g,
    handle: {
      light,
      fireUniforms,
      baseIntensity,
      phase,
      origin: new THREE.Vector3(x, y + 1.42 * scale, z),
    },
  };
}

function buildCrate(
  mats: GameMaterialLibrary,
  size: number,
  registerGeo: <T extends THREE.BufferGeometry>(g: T) => T
): THREE.Group {
  const g = new THREE.Group();
  const box = new THREE.Mesh(
    registerGeo(new THREE.BoxGeometry(size, size, size)),
    mats.woodAged
  );
  box.position.y = size * 0.5;
  box.castShadow = true;
  box.receiveShadow = true;
  g.add(box);

  // Iron corner straps
  const strap = new THREE.Mesh(
    registerGeo(new THREE.BoxGeometry(size + 0.03, 0.07, size + 0.03)),
    mats.ironForged
  );
  strap.position.y = size * 0.16;
  g.add(strap);

  const strapTop = strap.clone();
  strapTop.position.y = size * 0.84;
  g.add(strapTop);

  return g;
}

function buildBarrel(
  mats: GameMaterialLibrary,
  registerGeo: <T extends THREE.BufferGeometry>(g: T) => T
): THREE.Group {
  const g = new THREE.Group();
  const body = new THREE.Mesh(
    registerGeo(new THREE.LatheGeometry([
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.28, 0.0),
      new THREE.Vector2(0.36, 0.25),
      new THREE.Vector2(0.38, 0.45),
      new THREE.Vector2(0.36, 0.65),
      new THREE.Vector2(0.28, 0.9),
      new THREE.Vector2(0.0, 0.9),
    ], 12)),
    mats.woodAged
  );
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);

  for (const hy of [0.16, 0.45, 0.74]) {
    const r = hy === 0.45 ? 0.39 : 0.34;
    const hoop = new THREE.Mesh(
      registerGeo(new THREE.TorusGeometry(r, 0.02, 6, 14)),
      mats.ironForged
    );
    hoop.rotation.x = Math.PI / 2;
    hoop.position.y = hy;
    g.add(hoop);
  }
  return g;
}

export function buildCourtyard(
  mats: GameMaterialLibrary,
  isSoftwareGl: boolean
): CourtyardWorld {
  const group = new THREE.Group();
  const geos: THREE.BufferGeometry[] = [];
  const extraDisposables: Array<() => void> = [];
  const registerGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geos.push(g);
    return g;
  };

  // Sky dome
  const sky = createSkyDome();
  group.add(sky.mesh);
  extraDisposables.push(sky.dispose);

  // Main stone courtyard floor (thick bevel slab so edge never paper-thin)
  const floor = new THREE.Mesh(
    registerGeo(new THREE.BoxGeometry(26.4, 1.4, 29.0)),
    mats.flagstone
  );
  floor.position.set(0, -0.7, -1.5);
  floor.receiveShadow = true;
  group.add(floor);

  // Low central circular carved seal / dais at (0, 0, 0)
  const dais = new THREE.Mesh(
    registerGeo(new THREE.CylinderGeometry(2.55, 2.85, 0.14, 16)),
    mats.flagstoneTrim
  );
  dais.position.set(0, 0.07, 0);
  dais.receiveShadow = true;
  group.add(dais);

  const daisRing = new THREE.Mesh(
    registerGeo(new THREE.TorusGeometry(1.85, 0.045, 6, 28)),
    mats.royalArmorTrim
  );
  daisRing.rotation.x = Math.PI / 2;
  daisRing.position.set(0, 0.145, 0);
  group.add(daisRing);

  const daisEmblem = new THREE.Mesh(
    registerGeo(new THREE.RingGeometry(0.45, 0.62, 6)),
    mats.crimsonAccent
  );
  daisEmblem.rotation.x = -Math.PI / 2;
  daisEmblem.position.set(0, 0.148, 0);
  group.add(daisEmblem);

  // Raised sanctuary terrace & broad stone stairs leading to the archway
  const terrace = new THREE.Mesh(
    registerGeo(new THREE.BoxGeometry(11.6, 0.62, 7.2)),
    mats.flagstone
  );
  terrace.position.set(0, 0.31, -11.2);
  terrace.receiveShadow = true;
  terrace.castShadow = true;
  group.add(terrace);

  // Visual stone steps matching the collision ramp from z=-5.1 to -7.6
  const stepCount = 4;
  for (let s = 0; s < stepCount; s++) {
    const t = (s + 1) / stepCount;
    const h = 0.62 * t;
    const zPos = -5.1 - s * (2.5 / stepCount) - (2.5 / stepCount) * 0.5;
    const step = new THREE.Mesh(
      registerGeo(new THREE.BoxGeometry(6.4, h, 2.5 / stepCount + 0.06)),
      mats.flagstoneTrim
    );
    step.position.set(0, h * 0.5, zPos);
    step.receiveShadow = true;
    step.castShadow = true;
    group.add(step);
  }

  // Side climbable / jumpable ledges matching layout colliders
  const westLedge = new THREE.Mesh(
    registerGeo(new THREE.BoxGeometry(3.6, 0.72, 5.0)),
    mats.flagstoneTrim
  );
  westLedge.position.set(-9.0, 0.36, -1.0);
  westLedge.castShadow = true;
  westLedge.receiveShadow = true;
  group.add(westLedge);

  const eastStepLow = new THREE.Mesh(
    registerGeo(new THREE.BoxGeometry(2.2, 0.56, 2.2)),
    mats.flagstoneTrim
  );
  eastStepLow.position.set(7.5, 0.28, 2.1);
  eastStepLow.castShadow = true;
  eastStepLow.receiveShadow = true;
  group.add(eastStepLow);

  const eastLedgeHigh = new THREE.Mesh(
    registerGeo(new THREE.BoxGeometry(3.2, 1.15, 4.8)),
    mats.flagstoneTrim
  );
  eastLedgeHigh.position.set(9.0, 0.575, -1.8);
  eastLedgeHigh.castShadow = true;
  eastLedgeHigh.receiveShadow = true;
  group.add(eastLedgeHigh);

  // Extended rocky plateau beneath courtyard & surrounding mountain ridges (no floating box!)
  const cliffUnder = new THREE.Mesh(
    registerGeo(new THREE.CylinderGeometry(19.5, 29, 26, 12)),
    mats.cliffRock
  );
  cliffUnder.position.set(0, -13.6, -1.5);
  group.add(cliffUnder);

  // Outer atmospheric mountain peaks ringing the horizon
  const ridgeDefs = [
    { x: -58, y: -6, z: -64, r: 28, h: 48 },
    { x: 48, y: -8, z: -72, r: 34, h: 52 },
    { x: -72, y: -9, z: -12, r: 30, h: 40 },
    { x: 74, y: -10, z: -16, r: 32, h: 44 },
    { x: -52, y: -11, z: 54, r: 28, h: 36 },
    { x: 56, y: -11, z: 52, r: 30, h: 34 },
  ];
  for (const rd of ridgeDefs) {
    const peak = new THREE.Mesh(
      registerGeo(new THREE.ConeGeometry(rd.r, rd.h, 7)),
      mats.cliffRock
    );
    peak.position.set(rd.x, rd.y, rd.z);
    peak.rotation.y = rd.x * 0.13;
    group.add(peak);
  }

  // Grand Ruined Gothic Archway landmark
  group.add(buildGothicArchway(mats, registerGeo));

  // Distant Castle Citadel visible right through the archway
  group.add(buildDistantCastle(mats, registerGeo));

  // Perimeter ruined walls matching BOX_COLLIDERS
  group.add(buildWallSegment(-7.9, -11.95, 10.1, 1.25, 5.4, true, mats, registerGeo));
  group.add(buildWallSegment(7.9, -11.95, 10.1, 1.25, 4.9, true, mats, registerGeo));

  group.add(buildWallSegment(-12.4, -6.5, 1.2, 10.0, 4.5, true, mats, registerGeo));
  group.add(buildWallSegment(-12.4, 5.5, 1.2, 14.0, 2.75, false, mats, registerGeo));

  group.add(buildWallSegment(12.4, -5.0, 1.2, 13.0, 4.8, true, mats, registerGeo));
  group.add(buildWallSegment(12.4, 7.0, 1.2, 11.0, 2.65, false, mats, registerGeo));

  group.add(buildWallSegment(-8.3, 12.2, 9.0, 1.2, 2.45, false, mats, registerGeo));
  group.add(buildWallSegment(8.3, 12.2, 9.0, 1.2, 3.05, true, mats, registerGeo));

  // Low cracked parapet curb across south gate opening so sightline stays open
  const southCurb = new THREE.Mesh(
    registerGeo(new THREE.BoxGeometry(7.8, 0.34, 0.72)),
    mats.flagstoneTrim
  );
  southCurb.position.set(0, 0.17, 12.85);
  southCurb.receiveShadow = true;
  group.add(southCurb);

  // Pillars & fallen drums
  for (const p of PILLAR_PLACEMENTS) {
    const pillar = buildFlutedPillar(mats, p.radius, p.height, !!p.broken, registerGeo);
    pillar.position.set(p.x, p.y, p.z);
    group.add(pillar);

    if (p.hasFallenDrum) {
      const fallen = new THREE.Mesh(
        registerGeo(new THREE.CylinderGeometry(p.radius * 0.92, p.radius * 0.96, 1.25, 12)),
        mats.pillarStone
      );
      fallen.rotation.z = Math.PI / 2;
      fallen.rotation.y = p.fallenRotY ?? 0.5;
      fallen.position.set(
        p.x + (p.fallenOffsetX ?? 1.4),
        p.radius * 0.82,
        p.z + (p.fallenOffsetZ ?? 0.7)
      );
      fallen.castShadow = true;
      fallen.receiveShadow = true;
      group.add(fallen);
    }
  }

  // Flickering fire braziers (only enable point lights on first 4 braziers on GPU / 3 on softwareGl for clean perf)
  const braziers: BrazierHandle[] = [];
  BRAZIER_PLACEMENTS.forEach((b, idx) => {
    const { group: bGroup, handle } = buildBrazier(
      b.x,
      b.y,
      b.z,
      b.scale ?? 1,
      idx * 1.73,
      mats,
      registerGeo,
      isSoftwareGl
    );
    if (idx >= 4) {
      // Keep distant entry braziers visually lit without extra point lights
      handle.light.intensity = 0;
      handle.light.visible = false;
    }
    group.add(bGroup);
    braziers.push(handle);
  });

  // Reliquary / cracked stone altar plinth on archway terrace left
  const reliquary = new THREE.Group();
  reliquary.position.set(-4.35, 0.62, -10.4);
  const altBase = new THREE.Mesh(registerGeo(new THREE.BoxGeometry(1.05, 0.24, 0.95)), mats.flagstoneTrim);
  altBase.position.y = 0.12;
  altBase.castShadow = true;
  reliquary.add(altBase);
  const altBody = new THREE.Mesh(registerGeo(new THREE.BoxGeometry(0.76, 0.72, 0.68)), mats.wallStone);
  altBody.position.y = 0.6;
  altBody.castShadow = true;
  reliquary.add(altBody);
  const altShard = new THREE.Mesh(registerGeo(new THREE.OctahedronGeometry(0.18, 0)), mats.crimsonAccent);
  altShard.position.y = 1.24;
  reliquary.add(altShard);
  group.add(reliquary);

  // Environmental wooden props grounded along walls
  const crateA = buildCrate(mats, 0.92, registerGeo);
  crateA.position.set(-10.5, 0, 3.6);
  crateA.rotation.y = 0.22;
  group.add(crateA);

  const crateB = buildCrate(mats, 0.76, registerGeo);
  crateB.position.set(-10.1, 0, 4.55);
  crateB.rotation.y = -0.34;
  group.add(crateB);

  const barrelA = buildBarrel(mats, registerGeo);
  barrelA.position.set(10.0, 0, 4.8);
  group.add(barrelA);

  const barrelB = buildBarrel(mats, registerGeo);
  barrelB.position.set(10.55, 0, 5.55);
  group.add(barrelB);

  const barrelC = buildBarrel(mats, registerGeo);
  barrelC.position.set(9.72, 0, 5.68);
  group.add(barrelC);

  // Instanced rubble debris & moss tufts around walls and pillar bases
  const rubbleCount = 54;
  const rubbleGeo = registerGeo(new THREE.DodecahedronGeometry(0.24, 0));
  const rubbleMesh = new THREE.InstancedMesh(rubbleGeo, mats.flagstoneTrim, rubbleCount);
  const dummy = new THREE.Object3D();
  const c = new THREE.Color();

  for (let i = 0; i < rubbleCount; i++) {
    const a = (i * 2.39996) % (Math.PI * 2);
    const ring = 6.2 + (i % 5) * 1.15;
    const rx = Math.cos(a) * ring * (i % 2 === 0 ? 1.15 : 0.92);
    const rz = Math.sin(a) * ring * 0.98 - 1.2;
    // Keep stairs & center seal clean
    const clampedX = Math.max(-11.4, Math.min(11.4, rx));
    const clampedZ = Math.max(-10.8, Math.min(10.8, rz));
    const sx = 0.55 + ((i * 13) % 10) * 0.09;
    const sy = 0.35 + ((i * 7) % 8) * 0.07;
    const sz = 0.55 + ((i * 11) % 9) * 0.08;
    dummy.position.set(clampedX, sy * 0.14, clampedZ);
    dummy.rotation.set(i * 0.4, i * 1.3, i * 0.2);
    dummy.scale.set(sx, sy, sz);
    dummy.updateMatrix();
    rubbleMesh.setMatrixAt(i, dummy.matrix);
    const shade = 0.72 + ((i * 17) % 10) * 0.03;
    c.setRGB(shade, shade * 1.02, shade * 1.06);
    rubbleMesh.setColorAt(i, c);
  }
  rubbleMesh.instanceMatrix.needsUpdate = true;
  if (rubbleMesh.instanceColor) rubbleMesh.instanceColor.needsUpdate = true;
  rubbleMesh.computeBoundingSphere();
  rubbleMesh.receiveShadow = true;
  group.add(rubbleMesh);

  // Subtle moss patches near pillars & perimeter walls
  const mossCount = 26;
  const mossGeo = registerGeo(new THREE.CylinderGeometry(0.45, 0.62, 0.05, 7));
  const mossMesh = new THREE.InstancedMesh(mossGeo, mats.mossStone, mossCount);
  for (let i = 0; i < mossCount; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const mx = side * (7.2 + (i % 4) * 1.35);
    const mz = -9.5 + (i * 0.78);
    dummy.position.set(Math.max(-11.4, Math.min(11.4, mx)), 0.02, Math.min(10.6, mz));
    dummy.rotation.set(0, i * 1.1, 0);
    dummy.scale.set(0.7 + (i % 3) * 0.35, 1, 0.65 + ((i * 3) % 4) * 0.28);
    dummy.updateMatrix();
    mossMesh.setMatrixAt(i, dummy.matrix);
  }
  mossMesh.instanceMatrix.needsUpdate = true;
  mossMesh.computeBoundingSphere();
  group.add(mossMesh);

  const update = (time: number) => {
    for (let i = 0; i < braziers.length; i++) {
      const b = braziers[i];
      b.fireUniforms.uTime.value = time + b.phase;
      const f1 = Math.sin(time * 8.2 + b.phase);
      const f2 = Math.sin(time * 13.7 + b.phase * 1.9);
      const flicker = 0.88 + f1 * 0.08 + f2 * 0.05;
      if (b.light.visible) {
        b.light.intensity = b.baseIntensity * flicker;
      }
    }
    // Gentle hover on the reliquary shard
    altShard.rotation.y = time * 0.9;
    altShard.position.y = 1.24 + Math.sin(time * 2.1) * 0.06;
  };

  return {
    group,
    braziers,
    update,
    dispose: () => {
      for (const g of geos) g.dispose();
      for (const fn of extraDisposables) fn();
    },
  };
}
