import * as THREE from 'three';
import {
  buildSculptedBoot,
  buildSculptedHairLockGeo,
  buildSculptedHand,
  buildSculptedHead,
  buildSpectralWing,
  buildTaperedLimbGeo,
  buildThickDrapedClothGeo,
  createCrackedSkinTextures,
  createEmblemTexture,
  createEngravedMetalTextures,
  createFabricPBRTextures,
  createHairStrandTextures,
  createLeatherPBRTextures,
  createMagicCircleTexture,
  createSculptedTorsoPBR,
  createSkinPBRTextures,
  createSoftGlowTexture,
} from './humanoidCommon';
import {
  lerpLaringaExpression,
  lerpLaringaPose,
  sampleLaringaExpression,
  sampleLaringaPose,
  type LaringaExpression,
  type LaringaExpressionParams,
  type LaringaForm,
  type LaringaMagic,
  type LaringaPose,
  type LaringaPoseSample,
} from './laringaPoses';
import { applyTriplet, createTrackedResources, type HeroRig } from './types';

export type LaringaRig = HeroRig<LaringaPose, LaringaExpression, LaringaForm, LaringaMagic>;

export function buildLaringa(): LaringaRig {
  const root = new THREE.Group();
  root.name = 'hero_laringa';
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const r = createTrackedResources(root);

  // Procedural PBR textures matching Laringa's approved character sheets
  const skinPBR = createSkinPBRTextures({
    skinHex: '#bc8d74',
    shadowHex: '#694030',
    highlightHex: '#dfb89f',
    seed: 1007,
  });
  const torsoPBR = createSculptedTorsoPBR({
    skinHex: '#bc8d74',
    shadowHex: '#633726',
    highlightHex: '#e2bc9f',
    heavy: false,
    seed: 1009,
  });
  const emberCracks = createCrackedSkinTextures({
    baseHex: '#18141a',
    crackCore: '#ffd978',
    crackEdge: '#e85212',
    seed: 1011,
  });
  const blueCracks = createCrackedSkinTextures({
    baseHex: '#101829',
    crackCore: '#e8f9ff',
    crackEdge: '#2ca2ff',
    seed: 2022,
  });
  const darkFabricPBR = createFabricPBRTextures({
    baseHex: '#1c212e',
    trimHex: '#c9a35f',
    runeHex: '#d8b46e',
    seed: 311,
  });
  const whiteFabricPBR = createFabricPBRTextures({
    baseHex: '#ccd3df',
    trimHex: '#b99658',
    runeHex: '#62708a',
    seed: 412,
  });
  const abyssFabricPBR = createFabricPBRTextures({
    baseHex: '#161f33',
    trimHex: '#4b8ad6',
    runeHex: '#7ad8ff',
    seed: 438,
  });
  const goldPBR = createEngravedMetalTextures({
    baseHex: '#cfa558',
    patinaHex: '#5c4119',
    seed: 519,
  });
  const leatherPBR = createLeatherPBRTextures({
    baseHex: '#231f26',
    wearHex: '#685950',
    seed: 615,
  });
  const hairSilverPBR = createHairStrandTextures({
    baseHex: '#ced6e4',
    highlightHex: '#f0f4fc',
    shadowHex: '#8d99b0',
    seed: 711,
  });
  const hairShadePBR = createHairStrandTextures({
    baseHex: '#a3b0c9',
    highlightHex: '#d6dfee',
    shadowHex: '#6e7b94',
    seed: 722,
  });
  [
    skinPBR.map,
    skinPBR.bumpMap,
    skinPBR.roughnessMap,
    torsoPBR.map,
    torsoPBR.bumpMap,
    torsoPBR.roughnessMap,
    emberCracks.albedo,
    emberCracks.emissive,
    emberCracks.bump,
    blueCracks.albedo,
    blueCracks.emissive,
    blueCracks.bump,
    darkFabricPBR.map,
    darkFabricPBR.bumpMap,
    darkFabricPBR.roughnessMap,
    whiteFabricPBR.map,
    whiteFabricPBR.bumpMap,
    whiteFabricPBR.roughnessMap,
    abyssFabricPBR.map,
    abyssFabricPBR.bumpMap,
    abyssFabricPBR.roughnessMap,
    goldPBR.map,
    goldPBR.bumpMap,
    goldPBR.roughnessMap,
    leatherPBR.map,
    leatherPBR.bumpMap,
    leatherPBR.roughnessMap,
    hairSilverPBR.map,
    hairSilverPBR.bumpMap,
    hairSilverPBR.roughnessMap,
    hairShadePBR.map,
    hairShadePBR.bumpMap,
    hairShadePBR.roughnessMap,
  ].forEach((t) => r.tex(t));

  const suraEmblemTex = r.tex(
    createEmblemTexture({
      bgHex: 'transparent',
      ringHex: '#d8b46c',
      coreHex: '#f5d996',
      variant: 'sura',
    })
  );
  const auraCircleTex = r.tex(
    createMagicCircleTexture({
      primary: '#7ce2ff',
      secondary: '#2678ff',
    })
  );

  // Materials — rich physical PBR response across skin, brocade silk, leather, engraved gold, hair & carved magma
  const skinBaseMat = r.mat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: skinPBR.map,
      bumpMap: skinPBR.bumpMap,
      bumpScale: 0.004,
      roughnessMap: skinPBR.roughnessMap,
      roughness: 0.88,
      metalness: 0.02,
    })
  );
  const torsoBaseMat = r.mat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: torsoPBR.map,
      bumpMap: torsoPBR.bumpMap,
      bumpScale: 0.022,
      roughnessMap: torsoPBR.roughnessMap,
      roughness: 0.92,
      metalness: 0.04,
    })
  );
  const skinAbyssMat = r.mat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: blueCracks.albedo,
      bumpMap: blueCracks.bump,
      bumpScale: 0.018,
      emissive: 0x36b4ff,
      emissiveMap: blueCracks.emissive,
      emissiveIntensity: 1.35,
      roughness: 0.44,
      metalness: 0.16,
    })
  );
  const skinAbyssFaceMat = r.mat(
    new THREE.MeshStandardMaterial({
      color: 0x263452,
      bumpMap: skinPBR.bumpMap,
      bumpScale: 0.004,
      emissive: 0x103c72,
      emissiveIntensity: 0.22,
      roughness: 0.48,
      metalness: 0.12,
    })
  );
  const emberArmMat = r.mat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: emberCracks.albedo,
      bumpMap: emberCracks.bump,
      bumpScale: 0.024,
      emissive: 0xff651c,
      emissiveMap: emberCracks.emissive,
      emissiveIntensity: 1.55,
      roughness: 0.46,
      metalness: 0.18,
    })
  );
  const shadowArmMat = r.mat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: blueCracks.albedo,
      bumpMap: blueCracks.bump,
      bumpScale: 0.018,
      emissive: 0x2ea8ff,
      emissiveMap: blueCracks.emissive,
      emissiveIntensity: 1.45,
      roughness: 0.38,
      metalness: 0.22,
    })
  );
  const darkRobeMat = r.mat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: darkFabricPBR.map,
      bumpMap: darkFabricPBR.bumpMap,
      bumpScale: 0.018,
      roughnessMap: darkFabricPBR.roughnessMap,
      roughness: 0.96,
      metalness: 0.14,
    })
  );
  const darkRobeOpenMat = r.mat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: darkFabricPBR.map,
      bumpMap: darkFabricPBR.bumpMap,
      bumpScale: 0.018,
      roughnessMap: darkFabricPBR.roughnessMap,
      roughness: 0.96,
      metalness: 0.14,
      side: THREE.DoubleSide,
    })
  );
  const whiteRobeMat = r.mat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: whiteFabricPBR.map,
      bumpMap: whiteFabricPBR.bumpMap,
      bumpScale: 0.016,
      roughnessMap: whiteFabricPBR.roughnessMap,
      roughness: 0.95,
      metalness: 0.1,
    })
  );
  const whiteRobeOpenMat = r.mat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: whiteFabricPBR.map,
      bumpMap: whiteFabricPBR.bumpMap,
      bumpScale: 0.016,
      roughnessMap: whiteFabricPBR.roughnessMap,
      roughness: 0.95,
      metalness: 0.1,
      side: THREE.DoubleSide,
    })
  );
  const abyssClothMat = r.mat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: abyssFabricPBR.map,
      bumpMap: abyssFabricPBR.bumpMap,
      bumpScale: 0.018,
      roughnessMap: abyssFabricPBR.roughnessMap,
      roughness: 0.92,
      metalness: 0.2,
    })
  );
  const abyssClothOpenMat = r.mat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: abyssFabricPBR.map,
      bumpMap: abyssFabricPBR.bumpMap,
      bumpScale: 0.018,
      roughnessMap: abyssFabricPBR.roughnessMap,
      roughness: 0.92,
      metalness: 0.2,
      side: THREE.DoubleSide,
    })
  );
  const goldMat = r.mat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: goldPBR.map,
      bumpMap: goldPBR.bumpMap,
      bumpScale: 0.014,
      roughnessMap: goldPBR.roughnessMap,
      roughness: 0.85,
      metalness: 0.92,
    })
  );
  const leatherDarkMat = r.mat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: leatherPBR.map,
      bumpMap: leatherPBR.bumpMap,
      bumpScale: 0.014,
      roughnessMap: leatherPBR.roughnessMap,
      roughness: 0.9,
      metalness: 0.16,
    })
  );
  const hairSilverMat = r.mat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: hairSilverPBR.map,
      bumpMap: hairSilverPBR.bumpMap,
      bumpScale: 0.014,
      roughnessMap: hairSilverPBR.roughnessMap,
      roughness: 0.82,
      metalness: 0.16,
    })
  );
  const hairShadeMat = r.mat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: hairShadePBR.map,
      bumpMap: hairShadePBR.bumpMap,
      bumpScale: 0.014,
      roughnessMap: hairShadePBR.roughnessMap,
      roughness: 0.84,
      metalness: 0.14,
    })
  );
  const clawBlueMat = r.mat(
    new THREE.MeshBasicMaterial({
      color: 0x8ce8ff,
    })
  );
  const emberHaloTex = (() => {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    const ctx = c.getContext('2d');
    if (ctx) {
      const grad = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
      grad.addColorStop(0.0, 'rgba(255, 220, 140, 0.95)');
      grad.addColorStop(0.28, 'rgba(255, 118, 36, 0.72)');
      grad.addColorStop(0.62, 'rgba(210, 48, 12, 0.25)');
      grad.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 128, 128);
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return r.tex(t);
  })();
  const emberAuraMat = r.mat(
    new THREE.MeshBasicMaterial({
      map: emberHaloTex,
      color: 0xffa652,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );
  const auraFlameMat = r.mat(
    new THREE.MeshBasicMaterial({
      color: 0x4cc4ff,
      transparent: true,
      opacity: 0.62,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );
  const blueCircleMat = r.mat(
    new THREE.MeshBasicMaterial({
      map: auraCircleTex,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );
  const emblemMat = r.mat(
    new THREE.MeshBasicMaterial({
      map: suraEmblemTex,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );

  // Skeleton hierarchy — athletic commanding warrior (~1.90 m tall)
  const hips = new THREE.Group();
  hips.name = 'hips';
  hips.position.y = 0.99;
  bodyPivot.add(hips);

  const spine = new THREE.Group();
  spine.name = 'spine';
  spine.position.y = 0.06;
  hips.add(spine);

  const chest = new THREE.Group();
  chest.name = 'chest';
  chest.position.y = 0.22;
  spine.add(chest);

  const neck = new THREE.Group();
  neck.name = 'neck';
  neck.position.y = 0.285;
  chest.add(neck);

  const head = new THREE.Group();
  head.name = 'head';
  head.position.y = 0.085;
  neck.add(head);

  // Pelvis + layered warrior hakama belt + ornate gold Sura buckle, sashes & chains
  const pelvisMesh = new THREE.Mesh(
    r.geo(new THREE.CylinderGeometry(0.168, 0.158, 0.21, 18)),
    darkRobeMat
  );
  pelvisMesh.scale.set(1.12, 1, 0.78);
  pelvisMesh.castShadow = true;
  hips.add(pelvisMesh);

  const belt = new THREE.Mesh(
    r.geo(new THREE.TorusGeometry(0.18, 0.036, 12, 26)),
    leatherDarkMat
  );
  belt.rotation.x = Math.PI / 2;
  belt.scale.set(1.06, 0.78, 1.15);
  belt.position.y = 0.06;
  hips.add(belt);

  const whiteSashTie = new THREE.Mesh(
    r.geo(new THREE.TorusGeometry(0.192, 0.022, 10, 24)),
    whiteRobeMat
  );
  whiteSashTie.rotation.x = Math.PI / 2;
  whiteSashTie.scale.set(1.08, 0.8, 1);
  whiteSashTie.position.y = 0.03;
  hips.add(whiteSashTie);

  // Hanging knotted sash tails in front
  const sashTailGeo = r.geo(
    buildThickDrapedClothGeo({
      topW: 0.055,
      botW: 0.072,
      length: 0.34,
      thickness: 0.014,
      foldAmp: 0.008,
      foldCount: 1.5,
      flareZ: 0.05,
      widthSegs: 6,
      heightSegs: 8,
    })
  );
  for (const s of [-1, 1]) {
    const st = new THREE.Mesh(sashTailGeo, whiteRobeMat);
    st.position.set(s * 0.036, 0.035, 0.156);
    st.rotation.set(-0.08, 0, s * 0.14);
    st.castShadow = true;
    hips.add(st);
  }

  // Layered ornate Sura waist buckle
  const buckle = new THREE.Mesh(r.geo(new THREE.CylinderGeometry(0.054, 0.054, 0.022, 20)), goldMat);
  buckle.rotation.x = Math.PI / 2;
  buckle.position.set(0, 0.058, 0.158);
  hips.add(buckle);
  const buckleRim = new THREE.Mesh(r.geo(new THREE.TorusGeometry(0.058, 0.007, 8, 20)), goldMat);
  buckleRim.position.set(0, 0.058, 0.168);
  hips.add(buckleRim);

  const chainGeo = r.geo(new THREE.TorusGeometry(0.076, 0.0085, 8, 18, Math.PI));
  for (const side of [-1, 1]) {
    const ch = new THREE.Mesh(chainGeo, goldMat);
    ch.position.set(side * 0.138, -0.004, 0.114);
    ch.rotation.z = Math.PI;
    ch.rotation.y = side * 0.48;
    hips.add(ch);
  }

  // Flowing layered coat tails / pleated robe panels with REAL cloth thickness
  const skirtPivots: THREE.Group[] = [];
  const makeThickPanel = (
    topW: number,
    botW: number,
    h: number,
    mat: THREE.Material,
    xOff: number,
    zOff: number,
    rotY: number,
    baseTilt = -0.1,
    foldCount = 2.0,
    flareZ = 0.08
  ) => {
    const p = new THREE.Group();
    p.position.set(xOff, 0.032, zOff);
    p.rotation.y = rotY;
    p.rotation.x = baseTilt;
    const m = new THREE.Mesh(
      r.geo(
        buildThickDrapedClothGeo({
          topW,
          botW,
          length: h,
          thickness: 0.018,
          foldAmp: 0.02,
          foldCount,
          flareZ,
          widthSegs: 10,
          heightSegs: 10,
        })
      ),
      mat
    );
    m.castShadow = true;
    m.receiveShadow = true;
    p.add(m);
    hips.add(p);
    skirtPivots.push(p);
    return m;
  };
  const baseSkirtMeshes = [
    makeThickPanel(0.165, 0.25, 0.68, whiteRobeMat, -0.088, 0.138, 0.12, -0.08, 1.5, 0.06),
    makeThickPanel(0.165, 0.27, 0.72, darkRobeMat, 0.088, 0.134, -0.12, -0.08, 1.5, 0.06),
    makeThickPanel(0.25, 0.37, 0.76, whiteRobeMat, 0.192, 0.0, Math.PI * 0.5, -0.12, 2.0, 0.09),
    makeThickPanel(0.25, 0.37, 0.76, darkRobeMat, -0.192, 0.0, -Math.PI * 0.5, -0.12, 2.0, 0.09),
    makeThickPanel(0.3, 0.46, 0.82, darkRobeMat, 0.065, -0.145, Math.PI, -0.15, 2.5, 0.11),
    makeThickPanel(0.26, 0.4, 0.78, whiteRobeMat, -0.105, -0.15, Math.PI - 0.1, -0.14, 2.0, 0.1),
  ];

  // Unified seamless athletic sculpted torso (strictly ascending Y LatheGeometry!)
  const torsoPts = [
    new THREE.Vector2(0.002, -0.04),
    new THREE.Vector2(0.155, -0.03),
    new THREE.Vector2(0.148, 0.08),
    new THREE.Vector2(0.162, 0.22),
    new THREE.Vector2(0.198, 0.36),
    new THREE.Vector2(0.224, 0.46),
    new THREE.Vector2(0.175, 0.52),
    new THREE.Vector2(0.08, 0.54),
    new THREE.Vector2(0.002, 0.545),
  ];
  const torsoGeo = r.geo(new THREE.LatheGeometry(torsoPts, 36));
  // LatheGeometry U=0.5 sits at -Z; rotating by PI brings the sculpted pecs/abs directly to +Z front!
  torsoGeo.rotateY(Math.PI);
  // Sculpt genuine 3D pectoral plates, sternum valley, 6-pack abs & obliques into vertices
  const tPos = torsoGeo.getAttribute('position');
  for (let i = 0; i < tPos.count; i++) {
    const x = tPos.getX(i);
    const y = tPos.getY(i);
    let z = tPos.getZ(i);
    if (z > 0.04) {
      const ax = Math.abs(x);
      // Pectorals (raised slabs + center sternum groove)
      if (y > 0.28 && y < 0.46 && ax < 0.18) {
        const py = Math.sin(((y - 0.28) / 0.18) * Math.PI);
        const px = Math.sin(Math.min(1, ax / 0.14) * Math.PI);
        const sternum = Math.exp(-Math.pow(ax / 0.02, 2));
        z += py * px * 0.028 - sternum * 0.014 * py;
      }
      // 6-pack abdominal blocks
      if (y > 0.06 && y < 0.28 && ax < 0.088) {
        const rowWave = 0.5 + 0.5 * Math.cos(((y - 0.08) / 0.2) * Math.PI * 6);
        const colWave = Math.sin(Math.min(1, ax / 0.082) * Math.PI);
        const linea = Math.exp(-Math.pow(ax / 0.016, 2));
        z += colWave * (0.012 + rowWave * 0.009) - linea * 0.008;
      }
    }
    tPos.setZ(i, z);
  }
  torsoGeo.computeVertexNormals();

  const torsoMesh = new THREE.Mesh(torsoGeo, torsoBaseMat);
  torsoMesh.scale.set(1.08, 1.0, 0.72);
  torsoMesh.position.y = -0.01;
  torsoMesh.castShadow = true;
  torsoMesh.receiveShadow = true;
  spine.add(torsoMesh);

  // Base asymmetric black/white layered open warrior coat (hidden in Abyssal Avatar!)
  const baseCoatGroup = new THREE.Group();
  spine.add(baseCoatGroup);

  // Contoured draped front coat panels (replaces stiff extruded slabs!)
  const frontWingGeo = r.geo(
    buildThickDrapedClothGeo({
      topW: 0.135,
      botW: 0.165,
      length: 0.48,
      thickness: 0.022,
      foldAmp: 0.01,
      foldCount: 1.2,
      flareZ: 0.035,
      widthSegs: 8,
      heightSegs: 10,
    })
  );
  const goldCordGeo = r.geo(new THREE.BoxGeometry(0.014, 0.48, 0.014));
  for (const [side, mat] of [
    [1, darkRobeMat],
    [-1, whiteRobeMat],
  ] as const) {
    const panelGrp = new THREE.Group();
    panelGrp.position.set(side * 0.172, 0.505, 0.118);
    panelGrp.rotation.set(0.06, side * 0.52, side * -0.1);
    const panel = new THREE.Mesh(frontWingGeo, mat);
    panel.castShadow = true;
    panel.receiveShadow = true;
    panelGrp.add(panel);

    const trim = new THREE.Mesh(goldCordGeo, goldMat);
    trim.position.set(side * -0.066, -0.24, 0.015);
    panelGrp.add(trim);
    baseCoatGroup.add(panelGrp);
  }

  // Draped back mantle + gold Sura emblem
  const backMantle = new THREE.Mesh(
    r.geo(new THREE.CylinderGeometry(0.246, 0.215, 0.5, 22, 1, true, Math.PI * 0.58, Math.PI * 0.84)),
    darkRobeOpenMat
  );
  backMantle.scale.set(1.06, 1.0, 0.78);
  backMantle.position.set(0, 0.275, -0.015);
  backMantle.castShadow = true;
  baseCoatGroup.add(backMantle);

  const backEmblem = new THREE.Mesh(r.geo(new THREE.PlaneGeometry(0.23, 0.23)), emblemMat);
  backEmblem.position.set(0, 0.3, -0.192);
  backEmblem.rotation.y = Math.PI;
  baseCoatGroup.add(backEmblem);

  // Elegant sculpted high collar mantle + gold trim rim
  const collarBase = new THREE.Mesh(
    r.geo(new THREE.CylinderGeometry(0.145, 0.172, 0.072, 20, 1, true, Math.PI * 0.28, Math.PI * 1.44)),
    darkRobeOpenMat
  );
  collarBase.position.set(0, 0.52, -0.026);
  baseCoatGroup.add(collarBase);

  const collar = new THREE.Mesh(
    r.geo(new THREE.TorusGeometry(0.145, 0.014, 10, 24, Math.PI * 1.32)),
    goldMat
  );
  collar.rotation.x = Math.PI / 2 - 0.14;
  collar.rotation.z = Math.PI * 0.84;
  collar.position.set(0, 0.55, -0.026);
  baseCoatGroup.add(collar);

  // Sculpted layered shoulder pauldrons (white draped right, dark-gold layered left)
  const rightPauldron = new THREE.Mesh(
    r.geo(new THREE.SphereGeometry(0.106, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.58)),
    whiteRobeOpenMat
  );
  rightPauldron.position.set(-0.242, 0.455, 0);
  rightPauldron.rotation.z = 0.42;
  rightPauldron.castShadow = true;
  baseCoatGroup.add(rightPauldron);
  const rightPauldronRim = new THREE.Mesh(
    r.geo(new THREE.TorusGeometry(0.102, 0.0085, 8, 20)),
    goldMat
  );
  rightPauldronRim.rotation.x = Math.PI / 2;
  rightPauldronRim.position.set(-0.004, -0.02, 0);
  rightPauldron.add(rightPauldronRim);

  const leftPauldron = new THREE.Mesh(
    r.geo(new THREE.SphereGeometry(0.104, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.55)),
    darkRobeOpenMat
  );
  leftPauldron.position.set(0.242, 0.455, 0);
  leftPauldron.rotation.z = -0.42;
  leftPauldron.castShadow = true;
  baseCoatGroup.add(leftPauldron);
  const leftPauldronRim = new THREE.Mesh(
    r.geo(new THREE.TorusGeometry(0.102, 0.0095, 8, 20)),
    goldMat
  );
  leftPauldronRim.rotation.x = Math.PI / 2;
  leftPauldronRim.position.set(0.004, -0.018, 0);
  leftPauldron.add(leftPauldronRim);

  // Abyssal Avatar dark guardian layered shoulder armor & scarf (ONLY visible in Abyssal Avatar!)
  const abyssArmorGroup = new THREE.Group();
  abyssArmorGroup.visible = false;
  spine.add(abyssArmorGroup);
  for (const s of [-1, 1]) {
    const outerPlate = new THREE.Mesh(
      r.geo(new THREE.SphereGeometry(0.118, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.56)),
      abyssClothOpenMat
    );
    outerPlate.scale.set(1.18, 0.78, 1.05);
    outerPlate.position.set(s * 0.255, 0.47, -0.01);
    outerPlate.rotation.z = s * -0.52;
    abyssArmorGroup.add(outerPlate);

    const trimEdge = new THREE.Mesh(
      r.geo(new THREE.TorusGeometry(0.112, 0.008, 6, 18, Math.PI * 1.4)),
      clawBlueMat
    );
    trimEdge.rotation.x = Math.PI / 2;
    trimEdge.rotation.z = s * 0.4;
    trimEdge.position.set(0, -0.025, 0);
    outerPlate.add(trimEdge);
  }
  const abyssScarf = new THREE.Mesh(
    r.geo(new THREE.TorusGeometry(0.145, 0.036, 10, 26)),
    abyssClothMat
  );
  abyssScarf.rotation.x = Math.PI / 2;
  abyssScarf.position.set(0, 0.515, -0.01);
  abyssArmorGroup.add(abyssScarf);

  // Neck
  const neckMesh = new THREE.Mesh(r.geo(new THREE.CylinderGeometry(0.058, 0.068, 0.125, 14)), skinBaseMat);
  neckMesh.position.y = 0.04;
  neck.add(neckMesh);

  // Sculpted handsome commanding face
  const headRig = buildSculptedHead({
    geo: r.geo,
    mat: r.mat,
    tex: r.tex,
    skinColor: 0xc2957d,
    browColor: 0xd0d9ea,
    eyeColor: 0xf2a54a,
    lipColor: 0x8f5b53,
    widthScale: 0.98,
    jawWidth: 0.9,
    cheekWidth: 1.03,
  });
  head.add(headRig.group);

  // Wild layered silver-white hair built from sculpted curved swept locks (NO flat cones!)
  const hairGroup = new THREE.Group();
  head.add(hairGroup);

  const hairCap = new THREE.Mesh(
    r.geo(new THREE.SphereGeometry(0.129, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.6)),
    hairSilverMat
  );
  hairCap.scale.set(1.03, 1.08, 1.11);
  hairCap.position.set(0, 0.11, -0.014);
  hairCap.castShadow = true;
  hairGroup.add(hairCap);

  // Sleek layered flat-blade silver-white anime hair bangs & side locks (NO thick banana tubes!)
  const bangSpecs: Array<{ pts: Array<[number, number, number]>; w: number; t: number; shade?: boolean }> = [
    { pts: [[-0.008, 0.21, 0.088], [-0.036, 0.176, 0.122], [-0.062, 0.126, 0.132], [-0.082, 0.072, 0.118]], w: 0.016, t: 0.0065 },
    { pts: [[0.008, 0.21, 0.088], [0.038, 0.176, 0.122], [0.064, 0.126, 0.132], [0.084, 0.074, 0.118]], w: 0.016, t: 0.0065, shade: true },
    { pts: [[-0.032, 0.215, 0.074], [-0.078, 0.195, 0.104], [-0.114, 0.145, 0.095], [-0.132, 0.082, 0.072]], w: 0.018, t: 0.007, shade: true },
    { pts: [[0.032, 0.215, 0.074], [0.078, 0.195, 0.104], [0.114, 0.145, 0.095], [0.132, 0.082, 0.072]], w: 0.018, t: 0.007 },
    { pts: [[-0.092, 0.165, 0.048], [-0.114, 0.098, 0.07], [-0.118, 0.012, 0.072], [-0.102, -0.092, 0.058]], w: 0.016, t: 0.0065 },
    { pts: [[0.092, 0.165, 0.048], [0.114, 0.098, 0.07], [0.118, 0.012, 0.072], [0.102, -0.092, 0.058]], w: 0.016, t: 0.0065, shade: true },
    // Sweeping back-swept crown crest tufts
    { pts: [[0, 0.228, 0.03], [-0.018, 0.26, -0.025], [-0.04, 0.246, -0.1], [-0.055, 0.195, -0.155]], w: 0.022, t: 0.009 },
    { pts: [[0.022, 0.224, 0.02], [0.05, 0.252, -0.03], [0.076, 0.236, -0.1], [0.09, 0.185, -0.155]], w: 0.02, t: 0.0085, shade: true },
  ];
  for (const spec of bangSpecs) {
    const m = new THREE.Mesh(
      r.geo(
        buildSculptedHairLockGeo({
          points: spec.pts,
          baseWidth: spec.w,
          baseThick: spec.t,
          tipScale: 0.04,
          tubularSegments: 12,
          radialSegments: 8,
        })
      ),
      spec.shade ? hairShadeMat : hairSilverMat
    );
    m.castShadow = true;
    hairGroup.add(m);
  }

  // Lush overlapping wild silver-white back mane over shoulders & upper back
  const backHairPivot = new THREE.Group();
  backHairPivot.position.set(0, 0.165, -0.072);
  hairGroup.add(backHairPivot);

  for (let i = -4; i <= 4; i++) {
    const fx = i / 4;
    const len = 0.66 - Math.abs(fx) * 0.12;
    const xBase = i * 0.026;
    const flare = fx * 0.068;
    const lockGeo = r.geo(
      buildSculptedHairLockGeo({
        points: [
          [xBase, 0.025, -Math.abs(fx) * 0.01],
          [xBase + flare * 0.25, -len * 0.32, -0.055 - Math.abs(fx) * 0.015],
          [xBase + flare * 0.6, -len * 0.68, -0.092 - Math.abs(fx) * 0.012],
          [xBase + flare, -len, -0.118],
        ],
        baseWidth: 0.04 - Math.abs(fx) * 0.004,
        baseThick: 0.014,
        tipScale: 0.08,
        tubularSegments: 14,
        radialSegments: 8,
      })
    );
    const lock = new THREE.Mesh(lockGeo, Math.abs(i) % 2 === 0 ? hairSilverMat : hairShadeMat);
    lock.castShadow = true;
    backHairPivot.add(lock);
  }
  // Outer dynamic mid-length mane tufts for lush anime silhouette
  for (let i = -2; i <= 2; i++) {
    const fx = i / 2;
    const outerGeo = r.geo(
      buildSculptedHairLockGeo({
        points: [
          [fx * 0.08, 0.03, -0.035],
          [fx * 0.14, -0.16, -0.095],
          [fx * 0.19, -0.34, -0.14],
          [fx * 0.23, -0.46, -0.15],
        ],
        baseWidth: 0.028,
        baseThick: 0.015,
        tipScale: 0.04,
        tubularSegments: 12,
        radialSegments: 7,
      })
    );
    const outer = new THREE.Mesh(outerGeo, i % 2 === 0 ? hairSilverMat : hairShadeMat);
    outer.castShadow = true;
    backHairPivot.add(outer);
  }

  // Thick curved open-front dark guardian cowl (ONLY visible in Ultimate Abyssal Avatar!)
  const abyssHood = new THREE.Group();
  abyssHood.visible = false;
  const hoodShellOuter = new THREE.Mesh(
    r.geo(new THREE.CylinderGeometry(0.172, 0.205, 0.31, 22, 1, true, Math.PI * 0.36, Math.PI * 1.28)),
    abyssClothOpenMat
  );
  hoodShellOuter.position.set(0, 0.125, -0.028);
  abyssHood.add(hoodShellOuter);

  const hoodRimCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.175, -0.02, 0.095),
    new THREE.Vector3(-0.18, 0.16, 0.095),
    new THREE.Vector3(0, 0.305, 0.105),
    new THREE.Vector3(0.18, 0.16, 0.095),
    new THREE.Vector3(0.175, -0.02, 0.095),
  ]);
  const hoodRim = new THREE.Mesh(
    r.geo(new THREE.TubeGeometry(hoodRimCurve, 20, 0.024, 8, false)),
    abyssClothMat
  );
  abyssHood.add(hoodRim);

  const hoodTopPeak = new THREE.Mesh(
    r.geo(new THREE.SphereGeometry(0.182, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.56)),
    abyssClothOpenMat
  );
  hoodTopPeak.scale.set(1.02, 0.88, 1.22);
  hoodTopPeak.position.set(0, 0.185, -0.045);
  hoodTopPeak.rotation.x = -0.32;
  abyssHood.add(hoodTopPeak);
  head.add(abyssHood);

  // Arms builder with rounded joint caps + sculpted multi-finger hands!
  const makeArm = (side: -1 | 1, upperMat: THREE.Material, foreMat: THREE.Material, isShadowExtra = false) => {
    const sh = new THREE.Group();
    const uLen = isShadowExtra ? 0.33 : 0.31;
    const fLen = isShadowExtra ? 0.33 : 0.29;
    const shR = isShadowExtra ? 0.044 : 0.062;
    const elR = isShadowExtra ? 0.036 : 0.046;

    const deltoid = new THREE.Mesh(r.geo(new THREE.SphereGeometry(shR * 1.04, 12, 10)), upperMat);
    deltoid.castShadow = true;
    sh.add(deltoid);

    const upper = new THREE.Mesh(
      r.geo(buildTaperedLimbGeo(uLen, shR, isShadowExtra ? 0.039 : 0.055, elR, 0.45, 14)),
      upperMat
    );
    upper.castShadow = true;
    sh.add(upper);

    const el = new THREE.Group();
    el.position.y = -uLen;
    sh.add(el);

    const elbowCap = new THREE.Mesh(r.geo(new THREE.SphereGeometry(elR * 0.96, 10, 8)), foreMat);
    el.add(elbowCap);

    const fore = new THREE.Mesh(
      r.geo(buildTaperedLimbGeo(fLen, elR, isShadowExtra ? 0.033 : 0.043, isShadowExtra ? 0.025 : 0.032, 0.38, 14)),
      foreMat
    );
    fore.castShadow = true;
    el.add(fore);

    const handBuilt = buildSculptedHand({
      side,
      scale: isShadowExtra ? 0.96 : 1.04,
      material: foreMat,
      clawMat: isShadowExtra ? clawBlueMat : undefined,
      geo: r.geo,
      curl: isShadowExtra ? 0.42 : 0.28,
    });
    handBuilt.group.position.y = -fLen + 0.008;
    el.add(handBuilt.group);

    let sleeveMesh: THREE.Mesh | null = null;
    if (!isShadowExtra && side === -1) {
      const sleevePts = [
        new THREE.Vector2(0.118, -0.27),
        new THREE.Vector2(0.114, -0.22),
        new THREE.Vector2(0.088, -0.11),
        new THREE.Vector2(0.068, -0.02),
        new THREE.Vector2(0.062, 0.01),
      ];
      sleeveMesh = new THREE.Mesh(r.geo(new THREE.LatheGeometry(sleevePts, 16)), whiteRobeOpenMat);
      sleeveMesh.position.y = 0.0;
      sleeveMesh.castShadow = true;
      el.add(sleeveMesh);
    } else if (!isShadowExtra && side === 1) {
      const band = new THREE.Mesh(r.geo(new THREE.TorusGeometry(0.042, 0.009, 8, 16)), goldMat);
      band.rotation.x = Math.PI / 2;
      band.position.y = -0.21;
      el.add(band);
    }

    return { sh, el, deltoid, upper, elbowCap, fore, handMeshes: handBuilt.meshes, sleeveMesh };
  };

  const leftArm = makeArm(1, emberArmMat, emberArmMat);
  leftArm.sh.name = 'left_shoulder';
  leftArm.sh.position.set(0.248, 0.2, 0);
  // Subtle soft volumetric ember glow hugging his cracked dark forearm
  const emberGlowTex = r.tex(createSoftGlowTexture('#ffba66', '#ff5410', 128));
  const emberArmGlowMat = r.mat(
    new THREE.SpriteMaterial({
      map: emberGlowTex,
      transparent: true,
      opacity: 0.28,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  const emberArmGlow = new THREE.Sprite(emberArmGlowMat);
  emberArmGlow.position.set(0.02, -0.14, 0.02);
  emberArmGlow.scale.set(0.32, 0.44, 1);
  leftArm.el.add(emberArmGlow);
  chest.add(leftArm.sh);

  const rightArm = makeArm(-1, skinBaseMat, skinBaseMat);
  rightArm.sh.name = 'right_shoulder';
  rightArm.sh.position.set(-0.248, 0.2, 0);
  chest.add(rightArm.sh);

  // FOUR extra articulated clawed shadow arms (total 6 ARMS in Ultimate Abyssal Avatar ONLY!)
  const abyssExtraArms = new THREE.Group();
  abyssExtraArms.visible = false;
  chest.add(abyssExtraArms);

  const extraUpperL = makeArm(1, shadowArmMat, shadowArmMat, true);
  extraUpperL.sh.position.set(0.29, 0.255, -0.085);
  const extraUpperR = makeArm(-1, shadowArmMat, shadowArmMat, true);
  extraUpperR.sh.position.set(-0.29, 0.255, -0.085);
  const extraMidL = makeArm(1, shadowArmMat, shadowArmMat, true);
  extraMidL.sh.position.set(0.275, 0.04, -0.08);
  const extraMidR = makeArm(-1, shadowArmMat, shadowArmMat, true);
  extraMidR.sh.position.set(-0.275, 0.04, -0.08);
  abyssExtraArms.add(extraUpperL.sh, extraUpperR.sh, extraMidL.sh, extraMidR.sh);

  // ENORMOUS dense feathered barb spectral wings (ONLY in Ultimate Abyssal Avatar!)
  const abyssWings = new THREE.Group();
  abyssWings.position.set(0, 0.16, -0.17);
  abyssWings.visible = false;
  chest.add(abyssWings);

  const wingL = buildSpectralWing({
    side: 1,
    span: 1.55,
    baseColor: 0x122b60,
    midColor: 0x1b4c9e,
    tipColor: 0x5cc4ff,
    emissiveColor: 0x1f82ff,
    emissiveIntensity: 0.72,
    featherCount: 12,
    geo: r.geo,
    mat: r.mat,
    tex: r.tex,
  });
  const wingR = buildSpectralWing({
    side: -1,
    span: 1.55,
    baseColor: 0x122b60,
    midColor: 0x1b4c9e,
    tipColor: 0x5cc4ff,
    emissiveColor: 0x1f82ff,
    emissiveIntensity: 0.72,
    featherCount: 12,
    geo: r.geo,
    mat: r.mat,
    tex: r.tex,
  });
  abyssWings.add(wingL.root, wingR.root);

  // Legs (baggy hakama trousers tucked into contoured armored gold-trimmed warrior boots)
  const makeLeg = (side: -1 | 1) => {
    const hip = new THREE.Group();
    hip.position.set(side * 0.108, -0.04, 0);
    hips.add(hip);

    const thigh = new THREE.Mesh(
      r.geo(buildTaperedLimbGeo(0.46, 0.112, 0.124, 0.086, 0.45, 14)),
      darkRobeMat
    );
    thigh.castShadow = true;
    hip.add(thigh);

    const knee = new THREE.Group();
    knee.position.y = -0.45;
    hip.add(knee);

    const kneeCap = new THREE.Mesh(r.geo(new THREE.SphereGeometry(0.072, 10, 8)), leatherDarkMat);
    knee.add(kneeCap);

    const shin = new THREE.Mesh(
      r.geo(buildTaperedLimbGeo(0.44, 0.072, 0.068, 0.052, 0.35, 14)),
      leatherDarkMat
    );
    shin.castShadow = true;
    knee.add(shin);

    // Contoured curved metallic shin greave (replaces flat box!)
    const greave = new THREE.Mesh(
      r.geo(new THREE.CylinderGeometry(0.076, 0.058, 0.28, 12, 1, false, -0.85, 1.7)),
      goldMat
    );
    greave.position.set(0, -0.2, 0.008);
    greave.castShadow = true;
    knee.add(greave);

    const ankle = new THREE.Group();
    ankle.position.y = -0.44;
    knee.add(ankle);

    const boot = buildSculptedBoot({
      width: 0.118,
      height: 0.088,
      length: 0.255,
      upperMat: leatherDarkMat,
      soleMat: abyssClothMat,
      trimMat: goldMat,
      geo: r.geo,
    });
    ankle.add(boot);

    return { hip, knee, ankle };
  };

  const legL = makeLeg(1);
  const legR = makeLeg(-1);

  // Tiger Resonance restrained icy-blue aura wisps (NO extra arms, NO giant wings!)
  const resonanceAura = new THREE.Group();
  resonanceAura.visible = false;
  const wispGeo = r.geo(
    buildSculptedHairLockGeo({
      points: [
        [0, 0, 0],
        [0.02, 0.16, -0.02],
        [-0.015, 0.32, -0.04],
        [0.01, 0.44, -0.03],
      ],
      baseWidth: 0.042,
      baseThick: 0.016,
      tipScale: 0.04,
      tubularSegments: 10,
      radialSegments: 6,
    })
  );
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const w = new THREE.Mesh(wispGeo, auraFlameMat);
    w.position.set(Math.cos(a) * 0.38, -0.14 + (i % 2) * 0.12, Math.sin(a) * 0.22 - 0.1);
    resonanceAura.add(w);
  }
  chest.add(resonanceAura);

  const emberHalo = new THREE.Mesh(r.geo(new THREE.PlaneGeometry(1.18, 1.18)), emberAuraMat);
  emberHalo.position.set(0, 0.14, -0.34);
  emberHalo.visible = false;
  chest.add(emberHalo);

  const blueHalo = new THREE.Mesh(r.geo(new THREE.PlaneGeometry(1.5, 1.5)), blueCircleMat);
  blueHalo.position.set(0, 0.14, -0.38);
  blueHalo.visible = false;
  chest.add(blueHalo);

  const groundAura = new THREE.Mesh(r.geo(new THREE.RingGeometry(0.45, 1.08, 32)), auraFlameMat);
  groundAura.rotation.x = -Math.PI / 2;
  groundAura.position.y = 0.02;
  groundAura.visible = false;
  root.add(groundAura);

  // State machine
  let currentForm: LaringaForm = 'base';
  let currentPose: LaringaPose = 'idle';
  let currentExpr: LaringaExpression = 'calm';
  let currentMagic: LaringaMagic = 'none';
  let blendedPose: LaringaPoseSample = sampleLaringaPose('idle', 0, 'base');
  let blendedExpr: LaringaExpressionParams = sampleLaringaExpression('calm');

  const applyFormVisuals = (form: LaringaForm) => {
    const isRes = form === 'tiger_resonance';
    const isUlt = form === 'abyssal_avatar';

    abyssExtraArms.visible = isUlt;
    abyssWings.visible = isUlt;
    abyssHood.visible = isUlt;
    abyssArmorGroup.visible = isUlt;
    baseCoatGroup.visible = !isUlt;
    resonanceAura.visible = isRes;

    const rMat = isUlt ? skinAbyssMat : skinBaseMat;
    const lMat = isUlt ? shadowArmMat : emberArmMat;
    torsoMesh.material = isUlt ? skinAbyssMat : torsoBaseMat;
    rightArm.deltoid.material = rMat;
    rightArm.upper.material = rMat;
    rightArm.elbowCap.material = rMat;
    rightArm.fore.material = rMat;
    rightArm.handMeshes.forEach((m) => (m.material = rMat));
    if (rightArm.sleeveMesh) rightArm.sleeveMesh.visible = !isUlt;

    leftArm.deltoid.material = lMat;
    leftArm.upper.material = lMat;
    leftArm.elbowCap.material = lMat;
    leftArm.fore.material = lMat;
    leftArm.handMeshes.forEach((m) => (m.material = lMat));
    emberArmGlow.visible = !isUlt;

    neckMesh.material = isUlt ? skinAbyssFaceMat : skinBaseMat;
    headRig.setSkinMaterial(isUlt ? skinAbyssFaceMat : skinBaseMat);
    headRig.setEyeColor(isUlt ? 0x62dcff : isRes ? 0x99dcff : 0xf2a54a);
    headRig.setLipColor(isUlt ? 0x1c283f : 0x8f5b53);

    baseSkirtMeshes.forEach((m, i) => {
      m.material = isUlt ? abyssClothMat : i === 0 || i === 2 || i === 5 ? whiteRobeMat : darkRobeMat;
    });
    groundAura.visible = isRes || isUlt || currentMagic !== 'none';
  };

  applyFormVisuals('base');

  const updateAnimation = (time: number, rawDt: number): void => {
    const dt = Math.min(Math.max(rawDt, 0), 0.05);
    const k = 1 - Math.exp(-dt * 9.5);
    const targetPose = sampleLaringaPose(currentPose, time, currentForm);
    blendedPose = lerpLaringaPose(blendedPose, targetPose, k);
    const targetExpr = sampleLaringaExpression(currentExpr);
    blendedExpr = lerpLaringaExpression(blendedExpr, targetExpr, k);

    hips.position.y = blendedPose.hipsPosY;
    hips.position.z = blendedPose.hipsPosZ;
    applyTriplet(hips, blendedPose.hipsRot);
    applyTriplet(spine, blendedPose.spineRot);
    applyTriplet(chest, blendedPose.chestRot);
    applyTriplet(neck, blendedPose.neckRot);
    applyTriplet(head, blendedPose.headRot);

    applyTriplet(leftArm.sh, blendedPose.leftShoulderRot);
    applyTriplet(leftArm.el, blendedPose.leftElbowRot);
    applyTriplet(rightArm.sh, blendedPose.rightShoulderRot);
    applyTriplet(rightArm.el, blendedPose.rightElbowRot);

    applyTriplet(legL.hip, blendedPose.leftHipRot);
    applyTriplet(legL.knee, blendedPose.leftKneeRot);
    applyTriplet(legL.ankle, blendedPose.leftAnkleRot);
    applyTriplet(legR.hip, blendedPose.rightHipRot);
    applyTriplet(legR.knee, blendedPose.rightKneeRot);
    applyTriplet(legR.ankle, blendedPose.rightAnkleRot);

    backHairPivot.rotation.x = 0.06 + blendedPose.robeBillow * 0.34;
    backHairPivot.rotation.z = blendedPose.hairSway;
    skirtPivots.forEach((p, idx) => {
      p.rotation.x = (idx >= 4 ? -0.14 : -0.08) + Math.sin(time * 2.1 + idx) * 0.032;
    });

    if (abyssExtraArms.visible) {
      const sp = blendedPose.extraArmSpread;
      const sway = Math.sin(time * 2.8) * 0.12;
      extraUpperL.sh.rotation.set(-0.46 + sway, -0.15, 0.72 + sp * 0.48);
      extraUpperL.el.rotation.set(-0.78, 0, 0);
      extraUpperR.sh.rotation.set(-0.46 - sway, 0.15, -0.72 - sp * 0.48);
      extraUpperR.el.rotation.set(-0.78, 0, 0);
      extraMidL.sh.rotation.set(-0.18 - sway, -0.22, 0.96 + sp * 0.32);
      extraMidL.el.rotation.set(-0.92, 0, 0);
      extraMidR.sh.rotation.set(-0.18 + sway, 0.22, -0.96 - sp * 0.32);
      extraMidR.el.rotation.set(-0.92, 0, 0);
    }

    if (abyssWings.visible) {
      wingL.root.rotation.set(0.08, -0.2 - blendedPose.wingFlap * 0.5, blendedPose.wingSpread * 0.22);
      wingL.elbow.rotation.y = -0.12 - blendedPose.wingFlap * 0.4;
      wingR.root.rotation.set(0.08, 0.2 + blendedPose.wingFlap * 0.5, -blendedPose.wingSpread * 0.22);
      wingR.elbow.rotation.y = 0.12 + blendedPose.wingFlap * 0.4;
    }

    if (resonanceAura.visible) {
      resonanceAura.children.forEach((child, i) => {
        child.scale.y = 0.85 + Math.sin(time * 5.6 + i * 1.1) * 0.26;
      });
    }

    const showEmber = currentMagic === 'ember_flare' || (currentForm === 'base' && currentPose === 'ability');
    const showBlue =
      currentMagic === 'tiger_aura' ||
      currentMagic === 'abyssal_overdrive' ||
      currentForm === 'tiger_resonance' ||
      currentForm === 'abyssal_avatar';

    emberHalo.visible = showEmber;
    if (emberHalo.visible) emberHalo.rotation.z = time * 0.8;
    blueHalo.visible = showBlue;
    if (blueHalo.visible) blueHalo.rotation.z = -time * 0.55;

    groundAura.visible = currentMagic !== 'none' || currentForm !== 'base';
    if (groundAura.visible) {
      auraFlameMat.color.setHex(currentMagic === 'ember_flare' ? 0xff7b2c : 0x4cc4ff);
      groundAura.rotation.z = time * 0.65;
    }

    headRig.leftBrow.rotation.z = -0.08 - blendedExpr.browTilt;
    headRig.rightBrow.rotation.z = 0.08 + blendedExpr.browTilt;
    headRig.leftBrow.position.y = 0.128 + blendedExpr.browDrop;
    headRig.rightBrow.position.y = 0.128 + blendedExpr.browDrop;
    headRig.leftLid.position.y = 0.006 - blendedExpr.lidClose * 0.009;
    headRig.rightLid.position.y = 0.006 - blendedExpr.lidClose * 0.009;
    headRig.jaw.rotation.x = blendedExpr.jawOpen;
    headRig.mouthInner.visible = blendedExpr.jawOpen > 0.1;
  };

  updateAnimation(0.25, 0.016);

  const jointNames = [
    'hips',
    'spine',
    'chest',
    'neck',
    'head',
    'left_shoulder',
    'right_shoulder',
    'left_hip',
    'right_hip',
    'extra_upper_l',
    'extra_upper_r',
    'extra_mid_l',
    'extra_mid_r',
    'wing_l',
    'wing_r',
  ];

  return {
    id: 'laringa',
    root,
    bodyPivot,
    getForm: () => currentForm,
    setForm: (form, instant = false) => {
      currentForm = form;
      applyFormVisuals(form);
      if (instant) updateAnimation(0.25, 0.05);
    },
    getPose: () => currentPose,
    setPose: (pose, instant = false) => {
      currentPose = pose;
      if (instant) updateAnimation(0.25, 0.05);
    },
    getExpression: () => currentExpr,
    setExpression: (expr, instant = false) => {
      currentExpr = expr;
      if (instant) updateAnimation(0.25, 0.05);
    },
    getMagic: () => currentMagic,
    setMagic: (magic) => {
      currentMagic = magic;
    },
    updateAnimation,
    getJointNames: () => jointNames,
    getStats: r.getStats,
    dispose: r.dispose,
  };
}
