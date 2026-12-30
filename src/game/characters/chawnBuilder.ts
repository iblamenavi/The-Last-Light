import * as THREE from 'three';
import {
  buildSculptedBoot,
  buildSculptedHairLockGeo,
  buildSculptedHand,
  buildSculptedHead,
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
  type ChawnExpression,
  type ChawnExpressionParams,
  type ChawnForm,
  type ChawnMagic,
  type ChawnPose,
  type ChawnPoseSample,
  lerpChawnExpression,
  lerpChawnPose,
  sampleChawnExpression,
  sampleChawnPose,
} from './chawnPoses';
import { applyTriplet, createTrackedResources, type HeroRig } from './types';

export type ChawnRig = HeroRig<ChawnPose, ChawnExpression, ChawnForm, ChawnMagic>;

export function buildChawn(): ChawnRig {
  const root = new THREE.Group();
  root.name = 'chawn_root';
  const res = createTrackedResources(root);

  const jointNames: string[] = [];
  const registerJoint = <T extends THREE.Object3D>(name: string, obj: T): T => {
    obj.name = name;
    jointNames.push(name);
    return obj;
  };

  // Procedural PBR textures — rich ivory silk, woven navy/obsidian, forged metals, hair strands
  const healerSkinPBR = createSkinPBRTextures({
    skinHex: '#c6aea2',
    shadowHex: '#6c5048',
    highlightHex: '#e6d4ca',
    seed: 4401,
  });
  const healerRobePBR = createFabricPBRTextures({
    baseHex: '#cfd9e8',
    trimHex: '#6f99cf',
    runeHex: '#355f9e',
    seed: 4412,
  });
  const navyTrimPBR = createFabricPBRTextures({
    baseHex: '#1b2640',
    trimHex: '#8cb6ea',
    runeHex: '#63d1ff',
    seed: 4419,
  });
  const abyssRobePBR = createFabricPBRTextures({
    baseHex: '#141a2b',
    trimHex: '#3e7db8',
    runeHex: '#68ddff',
    seed: 4491,
  });
  const hairMainPBR = createHairStrandTextures({
    baseHex: '#182138',
    highlightHex: '#344975',
    shadowHex: '#0b0f1b',
    seed: 4501,
  });
  const hairHlPBR = createHairStrandTextures({
    baseHex: '#253459',
    highlightHex: '#4f6ea6',
    shadowHex: '#121a30',
    seed: 4502,
  });
  const silverPBR = createEngravedMetalTextures({
    baseHex: '#bcc9dc',
    patinaHex: '#4a5a75',
    seed: 4511,
  });
  const goldPBR = createEngravedMetalTextures({
    baseHex: '#c4ab75',
    patinaHex: '#594a2c',
    seed: 4519,
  });
  const bootPBR = createLeatherPBRTextures({
    baseHex: '#1f2636',
    wearHex: '#4f6180',
    seed: 4529,
  });
  const abyssCracks = createCrackedSkinTextures({
    baseHex: '#20293b',
    crackCore: '#d8f8ff',
    crackEdge: '#3aa8ff',
    seed: 9012,
  });
  const abyssTorsoPBR = createSculptedTorsoPBR({
    skinHex: '#263044',
    shadowHex: '#101726',
    highlightHex: '#4e6180',
    heavy: false,
    seed: 9022,
  });
  [
    healerSkinPBR.map,
    healerSkinPBR.bumpMap,
    healerSkinPBR.roughnessMap,
    healerRobePBR.map,
    healerRobePBR.bumpMap,
    healerRobePBR.roughnessMap,
    navyTrimPBR.map,
    navyTrimPBR.bumpMap,
    navyTrimPBR.roughnessMap,
    abyssRobePBR.map,
    abyssRobePBR.bumpMap,
    abyssRobePBR.roughnessMap,
    hairMainPBR.map,
    hairMainPBR.bumpMap,
    hairMainPBR.roughnessMap,
    hairHlPBR.map,
    hairHlPBR.bumpMap,
    hairHlPBR.roughnessMap,
    silverPBR.map,
    silverPBR.bumpMap,
    silverPBR.roughnessMap,
    goldPBR.map,
    goldPBR.bumpMap,
    goldPBR.roughnessMap,
    bootPBR.map,
    bootPBR.bumpMap,
    bootPBR.roughnessMap,
    abyssCracks.albedo,
    abyssCracks.emissive,
    abyssCracks.bump,
    abyssTorsoPBR.map,
    abyssTorsoPBR.bumpMap,
    abyssTorsoPBR.roughnessMap,
  ].forEach((t) => res.tex(t));

  const healingEmblemTex = res.tex(
    createEmblemTexture({
      bgHex: '#18243c',
      ringHex: '#cfd9ea',
      coreHex: '#64d8ff',
      variant: 'healing',
    })
  );
  const healerCircleTex = res.tex(
    createMagicCircleTexture({
      primary: '#7ce4ff',
      secondary: '#3c88e0',
    })
  );
  const abyssCircleTex = res.tex(
    createMagicCircleTexture({
      primary: '#66dcff',
      secondary: '#1d4588',
    })
  );

  // Materials — refined PBR separation across skin, silk brocade, engraved metal, hair & cracked Abyss stone
  const healerSkinMat = res.mat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: healerSkinPBR.map,
      bumpMap: healerSkinPBR.bumpMap,
      bumpScale: 0.004,
      roughnessMap: healerSkinPBR.roughnessMap,
      roughness: 0.88,
      metalness: 0.02,
    })
  );
  const abyssSkinFaceMat = res.mat(
    new THREE.MeshStandardMaterial({
      color: 0x354059,
      bumpMap: healerSkinPBR.bumpMap,
      bumpScale: 0.004,
      roughness: 0.5,
      metalness: 0.12,
    })
  );
  const abyssSkinMat = res.mat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: abyssCracks.albedo,
      bumpMap: abyssCracks.bump,
      bumpScale: 0.02,
      emissive: 0x35c0ff,
      emissiveMap: abyssCracks.emissive,
      emissiveIntensity: 1.35,
      roughness: 0.48,
      metalness: 0.16,
    })
  );
  const abyssChestMat = res.mat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: abyssTorsoPBR.map,
      bumpMap: abyssTorsoPBR.bumpMap,
      bumpScale: 0.02,
      roughnessMap: abyssTorsoPBR.roughnessMap,
      emissive: 0x2698e8,
      emissiveMap: abyssCracks.emissive,
      emissiveIntensity: 0.88,
      roughness: 0.82,
      metalness: 0.14,
    })
  );
  const hairMat = res.mat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: hairMainPBR.map,
      bumpMap: hairMainPBR.bumpMap,
      bumpScale: 0.015,
      roughnessMap: hairMainPBR.roughnessMap,
      roughness: 0.8,
      metalness: 0.16,
    })
  );
  const hairHighlightMat = res.mat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: hairHlPBR.map,
      bumpMap: hairHlPBR.bumpMap,
      bumpScale: 0.015,
      roughnessMap: hairHlPBR.roughnessMap,
      roughness: 0.78,
      metalness: 0.18,
    })
  );
  const whiteRobeMat = res.mat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: healerRobePBR.map,
      bumpMap: healerRobePBR.bumpMap,
      bumpScale: 0.018,
      roughnessMap: healerRobePBR.roughnessMap,
      roughness: 0.96,
      metalness: 0.1,
    })
  );
  const whiteRobeOpenMat = res.mat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: healerRobePBR.map,
      bumpMap: healerRobePBR.bumpMap,
      bumpScale: 0.018,
      roughnessMap: healerRobePBR.roughnessMap,
      roughness: 0.96,
      metalness: 0.1,
      side: THREE.DoubleSide,
    })
  );
  const paleBlueMat = res.mat(
    new THREE.MeshStandardMaterial({
      color: 0x7ea8d8,
      bumpMap: healerRobePBR.bumpMap,
      bumpScale: 0.01,
      roughness: 0.68,
      metalness: 0.1,
    })
  );
  const paleBlueOpenMat = res.mat(
    new THREE.MeshStandardMaterial({
      color: 0x7ea8d8,
      bumpMap: healerRobePBR.bumpMap,
      bumpScale: 0.01,
      roughness: 0.68,
      metalness: 0.1,
      side: THREE.DoubleSide,
    })
  );
  const navyClothMat = res.mat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: navyTrimPBR.map,
      bumpMap: navyTrimPBR.bumpMap,
      bumpScale: 0.018,
      roughnessMap: navyTrimPBR.roughnessMap,
      roughness: 0.96,
      metalness: 0.12,
    })
  );
  const silverTrimMat = res.mat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: silverPBR.map,
      bumpMap: silverPBR.bumpMap,
      bumpScale: 0.012,
      roughnessMap: silverPBR.roughnessMap,
      roughness: 0.82,
      metalness: 0.92,
    })
  );
  const goldAccentMat = res.mat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: goldPBR.map,
      bumpMap: goldPBR.bumpMap,
      bumpScale: 0.012,
      roughnessMap: goldPBR.roughnessMap,
      roughness: 0.84,
      metalness: 0.9,
    })
  );
  const darkIronMat = res.mat(
    new THREE.MeshStandardMaterial({
      color: 0x1a1e2c,
      bumpMap: silverPBR.bumpMap,
      bumpScale: 0.012,
      roughness: 0.34,
      metalness: 0.84,
    })
  );
  const emblemMat = res.mat(
    new THREE.MeshStandardMaterial({
      map: healingEmblemTex,
      roughness: 0.3,
      metalness: 0.65,
      side: THREE.DoubleSide,
    })
  );
  const beadMat = res.mat(
    new THREE.MeshStandardMaterial({
      color: 0x6baee8,
      roughness: 0.2,
      metalness: 0.28,
      emissive: 0x1e60a8,
      emissiveIntensity: 0.36,
    })
  );
  const bootMat = res.mat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: bootPBR.map,
      bumpMap: bootPBR.bumpMap,
      bumpScale: 0.014,
      roughnessMap: bootPBR.roughnessMap,
      roughness: 0.9,
      metalness: 0.16,
    })
  );
  const abyssRobeMat = rMap(abyssRobePBR, false);
  const abyssRobeOpenMat = rMap(abyssRobePBR, true);
  function rMap(
    pbr: { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture; roughnessMap: THREE.CanvasTexture },
    doubleSide: boolean
  ) {
    return res.mat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: pbr.map,
        bumpMap: pbr.bumpMap,
        bumpScale: 0.02,
        roughnessMap: pbr.roughnessMap,
        roughness: 0.94,
        metalness: 0.16,
        side: doubleSide ? THREE.DoubleSide : THREE.FrontSide,
      })
    );
  }
  const cyanOrbMat = res.mat(
    new THREE.MeshBasicMaterial({
      color: 0x9cf2ff,
      transparent: true,
      opacity: 0.92,
    })
  );
  const cyanShellMat = res.mat(
    new THREE.MeshBasicMaterial({
      color: 0x3ebeff,
      transparent: true,
      opacity: 0.3,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );
  const ribbonMat = res.mat(
    new THREE.MeshBasicMaterial({
      color: 0x68deff,
      transparent: true,
      opacity: 0.42,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );
  const magicCircleMat = res.mat(
    new THREE.MeshBasicMaterial({
      map: healerCircleTex,
      transparent: true,
      opacity: 0.0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );
  const barrierMat = res.mat(
    new THREE.MeshBasicMaterial({
      color: 0x6de4ff,
      transparent: true,
      opacity: 0.0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );
  const thornMat = res.mat(
    new THREE.MeshStandardMaterial({
      color: 0x0c101b,
      emissive: 0x2278c4,
      emissiveIntensity: 0.65,
      roughness: 0.32,
      metalness: 0.84,
    })
  );
  const thornTipMat = res.mat(
    new THREE.MeshBasicMaterial({
      color: 0x76eaff,
    })
  );

  // Skeleton hierarchy — graceful slender 1.84m healer silhouette
  const bodyPivot = registerJoint('bodyPivot', new THREE.Group());
  root.add(bodyPivot);

  const hips = registerJoint('hips', new THREE.Group());
  hips.position.set(0, 0.99, 0);
  bodyPivot.add(hips);

  const pelvisMesh = new THREE.Mesh(
    res.geo(new THREE.CylinderGeometry(0.145, 0.135, 0.19, 18)),
    navyClothMat
  );
  pelvisMesh.scale.set(1.06, 1, 0.78);
  pelvisMesh.castShadow = true;
  hips.add(pelvisMesh);

  // Layered waist sash + belt healing emblem + spirit beads on braided cord
  const sash = new THREE.Mesh(
    res.geo(new THREE.TorusGeometry(0.155, 0.032, 10, 24)),
    navyClothMat
  );
  sash.rotation.x = Math.PI / 2;
  sash.scale.set(1.08, 0.84, 1.3);
  sash.position.y = 0.05;
  hips.add(sash);

  const sashSilverTrim = new THREE.Mesh(
    res.geo(new THREE.TorusGeometry(0.16, 0.008, 8, 24)),
    silverTrimMat
  );
  sashSilverTrim.rotation.x = Math.PI / 2;
  sashSilverTrim.scale.set(1.08, 0.84, 1);
  sashSilverTrim.position.y = 0.025;
  hips.add(sashSilverTrim);

  const beltEmblemGroup = new THREE.Group();
  beltEmblemGroup.position.set(0.055, 0.02, 0.145);
  const beltDisc = new THREE.Mesh(res.geo(new THREE.CylinderGeometry(0.045, 0.045, 0.014, 20)), emblemMat);
  beltDisc.rotation.x = Math.PI / 2;
  beltEmblemGroup.add(beltDisc);
  const beltRim = new THREE.Mesh(res.geo(new THREE.TorusGeometry(0.047, 0.0065, 8, 20)), silverTrimMat);
  beltEmblemGroup.add(beltRim);
  hips.add(beltEmblemGroup);

  const spiritBeadsGroup = new THREE.Group();
  hips.add(spiritBeadsGroup);
  const beadPts: THREE.Vector3[] = [];
  const beadGeo = res.geo(new THREE.SphereGeometry(0.0145, 10, 8));
  for (let i = 0; i < 11; i++) {
    const t = i / 10;
    const angle = -0.85 + t * 2.1;
    const pos = new THREE.Vector3(
      Math.sin(angle) * 0.168,
      -0.02 - Math.sin(t * Math.PI) * 0.095,
      Math.cos(angle) * 0.145
    );
    beadPts.push(pos);
    const bead = new THREE.Mesh(beadGeo, beadMat);
    bead.position.copy(pos);
    spiritBeadsGroup.add(bead);
  }
  const beadCord = new THREE.Mesh(
    res.geo(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(beadPts), 22, 0.0042, 6, false)),
    silverTrimMat
  );
  spiritBeadsGroup.add(beadCord);

  const tasselCap = new THREE.Mesh(res.geo(new THREE.CylinderGeometry(0.014, 0.019, 0.022, 10)), silverTrimMat);
  tasselCap.position.set(-0.08, -0.092, 0.135);
  hips.add(tasselCap);
  const tassel = new THREE.Mesh(res.geo(new THREE.ConeGeometry(0.02, 0.11, 10)), paleBlueMat);
  tassel.position.set(-0.08, -0.155, 0.135);
  hips.add(tassel);

  // Flowing multi-panel THICK pleated skirts (REAL depth & folds for both Healer and Abyss Boss!)
  const skirtPivots: THREE.Group[] = [];
  const healerSkirtGroup = new THREE.Group();
  hips.add(healerSkirtGroup);
  const abyssSkirtGroup = new THREE.Group();
  abyssSkirtGroup.visible = false;
  hips.add(abyssSkirtGroup);

  const panelConfigs = [
    { x: -0.11, z: 0.118, ry: 0.25, rx: -0.11, tw: 0.145, bw: 0.26, len: 0.72, mat: whiteRobeMat, folds: 1.5 },
    { x: 0.11, z: 0.118, ry: -0.25, rx: -0.11, tw: 0.145, bw: 0.26, len: 0.72, mat: whiteRobeMat, folds: 1.5 },
    { x: -0.168, z: 0, ry: -Math.PI / 2, rx: -0.15, tw: 0.22, bw: 0.36, len: 0.78, mat: paleBlueMat, folds: 2.0 },
    { x: 0.168, z: 0, ry: Math.PI / 2, rx: -0.15, tw: 0.22, bw: 0.36, len: 0.78, mat: paleBlueMat, folds: 2.0 },
    { x: 0, z: -0.128, ry: Math.PI, rx: -0.18, tw: 0.27, bw: 0.49, len: 0.84, mat: whiteRobeMat, folds: 2.5 },
    { x: 0, z: -0.112, ry: Math.PI, rx: -0.12, tw: 0.165, bw: 0.25, len: 0.88, mat: navyClothMat, folds: 1.5 },
  ];

  for (const cfg of panelConfigs) {
    const pv = new THREE.Group();
    pv.position.set(cfg.x, 0.032, cfg.z);
    pv.rotation.y = cfg.ry;
    pv.rotation.x = cfg.rx;
    const mesh = new THREE.Mesh(
      res.geo(
        buildThickDrapedClothGeo({
          topW: cfg.tw,
          botW: cfg.bw,
          length: cfg.len,
          thickness: 0.016,
          foldAmp: 0.018,
          foldCount: cfg.folds,
          flareZ: 0.075,
          widthSegs: 10,
          heightSegs: 10,
        })
      ),
      cfg.mat
    );
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    pv.add(mesh);
    healerSkirtGroup.add(pv);
    skirtPivots.push(pv);

    const apv = new THREE.Group();
    apv.position.set(cfg.x, 0.032, cfg.z);
    apv.rotation.y = cfg.ry;
    apv.rotation.x = cfg.rx - 0.08;
    const amesh = new THREE.Mesh(
      res.geo(
        buildThickDrapedClothGeo({
          topW: cfg.tw * 0.96,
          botW: cfg.bw * 1.18,
          length: cfg.len * 1.04,
          thickness: 0.018,
          foldAmp: 0.026,
          foldCount: cfg.folds + 0.5,
          flareZ: 0.11,
          widthSegs: 10,
          heightSegs: 10,
        })
      ),
      abyssRobeMat
    );
    amesh.castShadow = true;
    apv.add(amesh);
    abyssSkirtGroup.add(apv);
    skirtPivots.push(apv);
  }

  // Spine & slender sculpted torso
  const spine = registerJoint('spine', new THREE.Group());
  spine.position.set(0, 0.06, 0);
  hips.add(spine);

  const chest = registerJoint('chest', new THREE.Group());
  chest.position.set(0, 0.21, 0);
  spine.add(chest);

  // Strictly ascending Y LatheGeometry torso
  const torsoPts = [
    new THREE.Vector2(0.002, -0.02),
    new THREE.Vector2(0.132, -0.01),
    new THREE.Vector2(0.128, 0.12),
    new THREE.Vector2(0.148, 0.28),
    new THREE.Vector2(0.175, 0.42),
    new THREE.Vector2(0.15, 0.48),
    new THREE.Vector2(0.065, 0.5),
    new THREE.Vector2(0.002, 0.51),
  ];
  const torsoGeo = res.geo(new THREE.LatheGeometry(torsoPts, 24));
  torsoGeo.rotateY(Math.PI);

  const healerTorsoGroup = new THREE.Group();
  spine.add(healerTorsoGroup);

  const innerTunic = new THREE.Mesh(torsoGeo, navyClothMat);
  innerTunic.scale.set(1.06, 1.0, 0.72);
  innerTunic.castShadow = true;
  healerTorsoGroup.add(innerTunic);

  // Draped white open outer robe fronts with REAL thickness + flowing pale-blue stoles
  const lapelGeo = res.geo(
    buildThickDrapedClothGeo({
      topW: 0.115,
      botW: 0.148,
      length: 0.45,
      thickness: 0.02,
      foldAmp: 0.01,
      foldCount: 1.2,
      flareZ: 0.032,
      widthSegs: 8,
      heightSegs: 10,
    })
  );
  for (const s of [-1, 1]) {
    const panelGrp = new THREE.Group();
    panelGrp.position.set(s * 0.132, 0.472, 0.105);
    panelGrp.rotation.set(0.05, s * 0.46, s * -0.09);
    const panel = new THREE.Mesh(lapelGeo, whiteRobeMat);
    panel.castShadow = true;
    panelGrp.add(panel);

    const stole = new THREE.Mesh(res.geo(new THREE.BoxGeometry(0.032, 0.44, 0.014)), paleBlueMat);
    stole.position.set(s * -0.044, -0.22, 0.018);
    panelGrp.add(stole);
    healerTorsoGroup.add(panelGrp);

    // Soft draped shoulder wrap cap
    const cap = new THREE.Mesh(
      res.geo(new THREE.SphereGeometry(0.096, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.56)),
      whiteRobeOpenMat
    );
    cap.position.set(s * 0.215, 0.44, 0);
    cap.rotation.z = s * -0.4;
    cap.castShadow = true;
    healerTorsoGroup.add(cap);
  }

  // Draped back coat shell + round healing emblem
  const backDrape = new THREE.Mesh(
    res.geo(new THREE.CylinderGeometry(0.196, 0.175, 0.46, 20, 1, true, Math.PI * 0.56, Math.PI * 0.88)),
    whiteRobeOpenMat
  );
  backDrape.scale.set(1.06, 1.0, 0.74);
  backDrape.position.set(0, 0.255, -0.015);
  backDrape.castShadow = true;
  healerTorsoGroup.add(backDrape);

  const collar = new THREE.Mesh(
    res.geo(new THREE.TorusGeometry(0.108, 0.015, 8, 22, Math.PI * 1.44)),
    silverTrimMat
  );
  collar.rotation.x = Math.PI / 2 - 0.15;
  collar.rotation.z = Math.PI * 0.78;
  collar.position.set(0, 0.495, -0.008);
  healerTorsoGroup.add(collar);

  const backEmblem = new THREE.Mesh(res.geo(new THREE.CylinderGeometry(0.088, 0.088, 0.014, 22)), emblemMat);
  backEmblem.rotation.x = Math.PI / 2;
  backEmblem.position.set(0, 0.34, -0.152);
  healerTorsoGroup.add(backEmblem);
  const backRim = new THREE.Mesh(res.geo(new THREE.TorusGeometry(0.089, 0.008, 8, 24)), goldAccentMat);
  backRim.position.set(0, 0.34, -0.152);
  healerTorsoGroup.add(backRim);

  // Abyss form chest (unified dark cracked supernatural obsidian torso + layered armor mantles)
  const abyssTorsoGroup = new THREE.Group();
  abyssTorsoGroup.visible = false;
  spine.add(abyssTorsoGroup);

  const abyssChestMesh = new THREE.Mesh(torsoGeo, abyssChestMat);
  abyssChestMesh.scale.set(1.06, 1.0, 0.72);
  abyssChestMesh.castShadow = true;
  abyssTorsoGroup.add(abyssChestMesh);

  for (const s of [-1, 1]) {
    const mantle = new THREE.Mesh(
      res.geo(new THREE.SphereGeometry(0.108, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.56)),
      abyssRobeOpenMat
    );
    mantle.scale.set(1.22, 0.8, 1.05);
    mantle.position.set(s * 0.205, 0.44, -0.015);
    mantle.rotation.z = s * -0.52;
    abyssTorsoGroup.add(mantle);
    const fin = new THREE.Mesh(res.geo(new THREE.TorusGeometry(0.102, 0.007, 6, 16, Math.PI * 1.4)), thornTipMat);
    fin.rotation.x = Math.PI / 2;
    fin.rotation.z = s * 0.4;
    fin.position.y = -0.02;
    mantle.add(fin);
  }

  // Neck & Head — EXACT SAME graceful handsome face & cascading long dark hair across BOTH forms
  const neck = registerJoint('neck', new THREE.Group());
  neck.position.set(0, 0.275, 0);
  chest.add(neck);

  const neckMesh = new THREE.Mesh(
    res.geo(new THREE.CylinderGeometry(0.052, 0.062, 0.115, 14)),
    healerSkinMat
  );
  neckMesh.position.y = 0.045;
  neck.add(neckMesh);

  const head = registerJoint('head', new THREE.Group());
  head.position.set(0, 0.092, 0);
  neck.add(head);

  const headRig = buildSculptedHead({
    geo: res.geo,
    mat: res.mat,
    tex: res.tex,
    skinColor: 0xcab5ab,
    browColor: 0x101624,
    eyeColor: 0x4fb4ff,
    lipColor: 0x996d6b,
    widthScale: 0.94,
    jawWidth: 0.84,
    cheekWidth: 0.96,
    lengthScale: 1.03,
  });
  head.add(headRig.group);

  // Chawn's signature long dark blue-black hair built from curved sculpted locks + half-up bun!
  const hairCap = new THREE.Mesh(
    res.geo(new THREE.SphereGeometry(0.125, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.56)),
    hairMat
  );
  hairCap.scale.set(0.98, 1.06, 1.08);
  hairCap.position.set(0, 0.11, -0.015);
  hairCap.castShadow = true;
  head.add(hairCap);

  // Sculpted half-up topknot bun + silver-blue hairpin
  const bun = new THREE.Mesh(res.geo(new THREE.SphereGeometry(0.049, 14, 10)), hairMat);
  bun.position.set(0, 0.242, -0.048);
  bun.scale.set(1.06, 0.9, 1.0);
  head.add(bun);
  const bunTie = new THREE.Mesh(res.geo(new THREE.TorusGeometry(0.036, 0.0085, 8, 16)), paleBlueMat);
  bunTie.position.set(0, 0.214, -0.044);
  bunTie.rotation.x = Math.PI * 0.42;
  head.add(bunTie);
  const hairpin = new THREE.Mesh(res.geo(new THREE.CylinderGeometry(0.004, 0.0025, 0.155, 6)), silverTrimMat);
  hairpin.rotation.z = 1.24;
  hairpin.position.set(0.005, 0.236, -0.048);
  head.add(hairpin);

  // Delicate slim flat-blade forehead bangs & cheek-hugging side locks (NO thick bowed arcs!)
  const frontSpecs: Array<{ pts: Array<[number, number, number]>; w: number; t: number; hl?: boolean }> = [
    { pts: [[-0.008, 0.212, 0.086], [-0.036, 0.178, 0.12], [-0.06, 0.126, 0.13], [-0.075, 0.068, 0.118]], w: 0.014, t: 0.006 },
    { pts: [[0.008, 0.212, 0.086], [0.036, 0.178, 0.12], [0.06, 0.126, 0.13], [0.075, 0.068, 0.118]], w: 0.014, t: 0.006, hl: true },
    { pts: [[-0.084, 0.162, 0.048], [-0.104, 0.092, 0.068], [-0.108, -0.012, 0.068], [-0.094, -0.14, 0.056]], w: 0.015, t: 0.0065, hl: true },
    { pts: [[0.084, 0.162, 0.048], [0.104, 0.092, 0.068], [0.108, -0.012, 0.068], [0.094, -0.14, 0.056]], w: 0.015, t: 0.0065 },
  ];
  for (const spec of frontSpecs) {
    head.add(
      new THREE.Mesh(
        res.geo(
          buildSculptedHairLockGeo({
            points: spec.pts,
            baseWidth: spec.w,
            baseThick: spec.t,
            tipScale: 0.05,
            tubularSegments: 12,
            radialSegments: 7,
          })
        ),
        spec.hl ? hairHighlightMat : hairMat
      )
    );
  }

  // Lush overlapping blue-black back hair cascade down over shoulders & waist
  const hairBackPivot = new THREE.Group();
  hairBackPivot.position.set(0, 0.155, -0.074);
  head.add(hairBackPivot);

  for (let i = -4; i <= 4; i++) {
    const fx = i / 4;
    const len = 0.78 - Math.abs(fx) * 0.12;
    const xBase = i * 0.023;
    const flare = fx * 0.052;
    const lock = new THREE.Mesh(
      res.geo(
        buildSculptedHairLockGeo({
          points: [
            [xBase, 0.02, -Math.abs(fx) * 0.008],
            [xBase + flare * 0.25, -len * 0.34, -0.052],
            [xBase + flare * 0.62, -len * 0.68, -0.088],
            [xBase + flare, -len, -0.114],
          ],
          baseWidth: 0.036 - Math.abs(fx) * 0.004,
          baseThick: 0.013,
          tipScale: 0.08,
          tubularSegments: 14,
          radialSegments: 8,
        })
      ),
      Math.abs(i) % 2 === 0 ? hairMat : hairHighlightMat
    );
    lock.castShadow = true;
    hairBackPivot.add(lock);
  }

  // Floating barbed THORN HALO for Abyss Boss form ONLY
  const abyssHalo = new THREE.Group();
  abyssHalo.name = 'chawn_abyss_thorn_halo';
  abyssHalo.position.set(0, 0.16, -0.18);
  abyssHalo.visible = false;
  head.add(abyssHalo);

  const outerRing = new THREE.Mesh(res.geo(new THREE.TorusGeometry(0.25, 0.011, 8, 32)), thornMat);
  abyssHalo.add(outerRing);
  const innerRing = new THREE.Mesh(res.geo(new THREE.TorusGeometry(0.195, 0.008, 6, 28)), thornMat);
  innerRing.rotation.z = 0.25;
  abyssHalo.add(innerRing);

  const spikeGeo = res.geo(new THREE.ConeGeometry(0.014, 0.135, 6));
  const smallSpikeGeo = res.geo(new THREE.ConeGeometry(0.009, 0.082, 5));
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const isMajor = i % 2 === 0;
    const sp = new THREE.Mesh(isMajor ? spikeGeo : smallSpikeGeo, thornMat);
    const rad = isMajor ? 0.3 : 0.255;
    sp.position.set(Math.cos(a) * rad, Math.sin(a) * rad, (i % 3 - 1) * 0.015);
    sp.rotation.z = a - Math.PI / 2;
    abyssHalo.add(sp);
    if (isMajor) {
      const tip = new THREE.Mesh(res.geo(new THREE.SphereGeometry(0.011, 6, 6)), thornTipMat);
      tip.position.set(Math.cos(a) * 0.36, Math.sin(a) * 0.36, (i % 3 - 1) * 0.015);
      abyssHalo.add(tip);
    }
  }

  // Arms with graceful wide open ascending-Y bell sleeves, rounded joints & sculpted multi-finger hands!
  const buildArm = (side: -1 | 1) => {
    const sideName = side === 1 ? 'left' : 'right';
    const shoulder = registerJoint(`${sideName}Shoulder`, new THREE.Group());
    shoulder.position.set(side * 0.228, 0.21, 0);
    chest.add(shoulder);

    const deltoid = new THREE.Mesh(res.geo(new THREE.SphereGeometry(0.048, 12, 10)), healerSkinMat);
    shoulder.add(deltoid);

    const upperGeo = res.geo(buildTaperedLimbGeo(0.28, 0.044, 0.04, 0.034, 0.45, 14));
    const foreGeo = res.geo(buildTaperedLimbGeo(0.26, 0.034, 0.03, 0.024, 0.35, 14));

    const upperSkin = new THREE.Mesh(upperGeo, healerSkinMat);
    upperSkin.castShadow = true;
    shoulder.add(upperSkin);

    const upperSleevePts = [
      new THREE.Vector2(0.098, -0.27),
      new THREE.Vector2(0.088, -0.18),
      new THREE.Vector2(0.068, -0.08),
      new THREE.Vector2(0.056, 0.01),
    ];
    const healerSleeveUpper = new THREE.Mesh(
      res.geo(new THREE.LatheGeometry(upperSleevePts, 16)),
      whiteRobeOpenMat
    );
    healerSleeveUpper.castShadow = true;
    shoulder.add(healerSleeveUpper);

    const elbow = registerJoint(`${sideName}Elbow`, new THREE.Group());
    elbow.position.set(0, -0.27, 0);
    shoulder.add(elbow);

    const elbowCap = new THREE.Mesh(res.geo(new THREE.SphereGeometry(0.035, 10, 8)), healerSkinMat);
    elbow.add(elbowCap);

    const foreSkin = new THREE.Mesh(foreGeo, healerSkinMat);
    foreSkin.castShadow = true;
    elbow.add(foreSkin);

    const cuffSleevePts = [
      new THREE.Vector2(0.136, -0.24),
      new THREE.Vector2(0.125, -0.18),
      new THREE.Vector2(0.096, -0.08),
      new THREE.Vector2(0.082, 0.01),
    ];
    const healerSleeveCuff = new THREE.Mesh(
      res.geo(new THREE.LatheGeometry(cuffSleevePts, 16)),
      whiteRobeOpenMat
    );
    healerSleeveCuff.position.set(side * 0.018, 0.0, -0.012);
    healerSleeveCuff.rotation.z = side * 0.1;
    healerSleeveCuff.castShadow = true;
    elbow.add(healerSleeveCuff);

    const sleeveLining = new THREE.Mesh(
      res.geo(new THREE.TorusGeometry(0.13, 0.0085, 8, 18)),
      paleBlueOpenMat
    );
    sleeveLining.rotation.x = Math.PI / 2;
    sleeveLining.position.set(side * 0.018, -0.238, -0.012);
    elbow.add(sleeveLining);

    const sleeveRibbon = new THREE.Mesh(
      res.geo(
        buildThickDrapedClothGeo({
          topW: 0.04,
          botW: 0.048,
          length: 0.28,
          thickness: 0.008,
          foldAmp: 0.007,
          foldCount: 1.5,
          flareZ: 0.04,
          widthSegs: 4,
          heightSegs: 8,
        })
      ),
      paleBlueMat
    );
    sleeveRibbon.position.set(side * 0.036, -0.12, -0.04);
    sleeveRibbon.rotation.z = side * 0.16;
    elbow.add(sleeveRibbon);

    const bracer = new THREE.Mesh(res.geo(new THREE.CylinderGeometry(0.038, 0.03, 0.11, 12)), darkIronMat);
    bracer.position.y = -0.18;
    elbow.add(bracer);

    const handBuilt = buildSculptedHand({
      side,
      scale: 0.94,
      material: healerSkinMat,
      geo: res.geo,
      curl: 0.3,
    });
    handBuilt.group.position.y = -0.252;
    elbow.add(handBuilt.group);

    return {
      shoulder,
      elbow,
      deltoid,
      upperSkin,
      elbowCap,
      foreSkin,
      handMeshes: handBuilt.meshes,
      healerSleeveUpper,
      healerSleeveCuff,
      sleeveLining,
      sleeveRibbon,
    };
  };

  const leftArm = buildArm(1);
  const rightArm = buildArm(-1);

  // Legs & sculpted dark healer boots
  const buildLeg = (side: -1 | 1) => {
    const sideName = side === 1 ? 'left' : 'right';
    const hip = registerJoint(`${sideName}Hip`, new THREE.Group());
    hip.position.set(side * 0.095, -0.04, 0);
    hips.add(hip);

    const thigh = new THREE.Mesh(
      res.geo(buildTaperedLimbGeo(0.45, 0.074, 0.068, 0.052, 0.38, 14)),
      navyClothMat
    );
    thigh.castShadow = true;
    hip.add(thigh);

    const knee = registerJoint(`${sideName}Knee`, new THREE.Group());
    knee.position.set(0, -0.44, 0);
    hip.add(knee);

    const kneeCap = new THREE.Mesh(res.geo(new THREE.SphereGeometry(0.052, 10, 8)), navyClothMat);
    knee.add(kneeCap);

    const shin = new THREE.Mesh(
      res.geo(buildTaperedLimbGeo(0.44, 0.056, 0.048, 0.038, 0.42, 14)),
      navyClothMat
    );
    shin.castShadow = true;
    knee.add(shin);

    const bootShaft = new THREE.Mesh(
      res.geo(buildTaperedLimbGeo(0.28, 0.056, 0.048, 0.042, 0.4, 14)),
      bootMat
    );
    bootShaft.position.y = -0.16;
    bootShaft.castShadow = true;
    knee.add(bootShaft);

    const ankle = registerJoint(`${sideName}Ankle`, new THREE.Group());
    ankle.position.set(0, -0.44, 0);
    knee.add(ankle);

    const foot = buildSculptedBoot({
      width: 0.092,
      height: 0.068,
      length: 0.215,
      upperMat: bootMat,
      soleMat: darkIronMat,
      trimMat: silverTrimMat,
      geo: res.geo,
    });
    ankle.add(foot);

    return { hip, knee, ankle };
  };

  const leftLeg = buildLeg(1);
  const rightLeg = buildLeg(-1);

  // Floating Healing Orb (held cleanly above raised RIGHT palm at -X!)
  const orbGroup = new THREE.Group();
  orbGroup.position.set(-0.44, 1.48, 0.28);
  bodyPivot.add(orbGroup);

  const orbCore = new THREE.Mesh(res.geo(new THREE.SphereGeometry(0.072, 16, 14)), cyanOrbMat);
  orbGroup.add(orbCore);
  const orbShell = new THREE.Mesh(res.geo(new THREE.SphereGeometry(0.112, 16, 14)), cyanShellMat);
  orbGroup.add(orbShell);
  const orbRing1 = new THREE.Mesh(res.geo(new THREE.TorusGeometry(0.132, 0.006, 8, 28)), cyanOrbMat);
  orbGroup.add(orbRing1);
  const orbRing2 = new THREE.Mesh(res.geo(new THREE.TorusGeometry(0.155, 0.004, 8, 28)), cyanShellMat);
  orbRing2.rotation.x = Math.PI * 0.42;
  orbGroup.add(orbRing2);
  const orbGlowTex = res.tex(createSoftGlowTexture('#d8fbff', '#28a8ff', 256));
  const orbHalo = new THREE.Sprite(
    res.mat(
      new THREE.SpriteMaterial({
        map: orbGlowTex,
        transparent: true,
        opacity: 0.62,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    )
  );
  orbHalo.scale.set(0.46, 0.46, 1);
  orbGroup.add(orbHalo);

  // Delicate thin translucent cyan energy ribbons curving softly behind/around waist
  const ribbonGroup = new THREE.Group();
  ribbonGroup.position.set(0, 1.08, -0.05);
  bodyPivot.add(ribbonGroup);

  for (let i = 0; i < 2; i++) {
    const pts: THREE.Vector3[] = [];
    for (let j = 0; j <= 16; j++) {
      const t = j / 16;
      const a = t * Math.PI * 1.4 + i * Math.PI;
      const rad = 0.62 + Math.sin(t * Math.PI) * 0.14;
      const y = -0.26 + t * 0.56 + Math.sin(t * Math.PI * 2 + i) * 0.06;
      pts.push(new THREE.Vector3(Math.cos(a) * rad, y, Math.sin(a) * rad - 0.1));
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    const tube = new THREE.Mesh(res.geo(new THREE.TubeGeometry(curve, 20, 0.0065, 5, false)), ribbonMat);
    ribbonGroup.add(tube);
  }

  // Ground magic circle & protective barrier dome
  const magicCircle = new THREE.Mesh(res.geo(new THREE.PlaneGeometry(2.3, 2.3)), magicCircleMat);
  magicCircle.rotation.x = -Math.PI / 2;
  magicCircle.position.y = 0.025;
  root.add(magicCircle);

  const barrierDome = new THREE.Mesh(
    res.geo(new THREE.SphereGeometry(1.18, 20, 16)),
    barrierMat
  );
  barrierDome.position.y = 1.02;
  root.add(barrierDome);

  // State machine
  let currentForm: ChawnForm = 'healer';
  let currentPose: ChawnPose = 'idle';
  let currentExpr: ChawnExpression = 'calm';
  let currentMagic: ChawnMagic = 'none';
  let activePose: ChawnPoseSample = sampleChawnPose('idle', 0, 'healer');
  let activeExpr: ChawnExpressionParams = sampleChawnExpression('calm');

  const applyFormVisuals = (form: ChawnForm) => {
    const isAbyss = form === 'abyss_boss';
    healerSkirtGroup.visible = !isAbyss;
    abyssSkirtGroup.visible = isAbyss;
    healerTorsoGroup.visible = !isAbyss;
    abyssTorsoGroup.visible = isAbyss;
    abyssHalo.visible = isAbyss;
    beltEmblemGroup.visible = !isAbyss;
    spiritBeadsGroup.visible = !isAbyss;
    tassel.visible = !isAbyss;
    tasselCap.visible = !isAbyss;

    const skinM = isAbyss ? abyssSkinMat : healerSkinMat;
    const faceM = isAbyss ? abyssSkinFaceMat : healerSkinMat;
    neckMesh.material = faceM;
    headRig.setSkinMaterial(faceM);

    for (const arm of [leftArm, rightArm]) {
      arm.deltoid.material = skinM;
      arm.upperSkin.material = skinM;
      arm.elbowCap.material = skinM;
      arm.foreSkin.material = skinM;
      arm.handMeshes.forEach((m) => (m.material = skinM));
      arm.healerSleeveUpper.visible = !isAbyss;
      arm.healerSleeveCuff.visible = !isAbyss;
      arm.sleeveLining.visible = !isAbyss;
      arm.sleeveRibbon.visible = !isAbyss;
    }

    headRig.setEyeColor(isAbyss ? 0x6aeaff : 0x4fb4ff);
    headRig.setLipColor(isAbyss ? 0x263248 : 0x996d6b);
    magicCircleMat.map = isAbyss ? abyssCircleTex : healerCircleTex;
    magicCircleMat.needsUpdate = true;
    cyanOrbMat.color.setHex(isAbyss ? 0x52dcff : 0x9cf2ff);
    ribbonMat.color.setHex(isAbyss ? 0x3aaaff : 0x68deff);
  };

  applyFormVisuals('healer');

  const applyPoseToRig = (p: ChawnPoseSample, t: number) => {
    hips.position.set(0, p.hipsPosY, p.hipsPosZ);
    applyTriplet(hips, p.hipsRot);
    applyTriplet(spine, p.spineRot);
    applyTriplet(chest, p.chestRot);
    applyTriplet(neck, p.neckRot);
    applyTriplet(head, p.headRot);

    applyTriplet(leftArm.shoulder, p.leftShoulderRot);
    applyTriplet(leftArm.elbow, p.leftElbowRot);
    applyTriplet(rightArm.shoulder, p.rightShoulderRot);
    applyTriplet(rightArm.elbow, p.rightElbowRot);

    applyTriplet(leftLeg.hip, p.leftHipRot);
    applyTriplet(leftLeg.knee, p.leftKneeRot);
    applyTriplet(leftLeg.ankle, p.leftAnkleRot);
    applyTriplet(rightLeg.hip, p.rightHipRot);
    applyTriplet(rightLeg.knee, p.rightKneeRot);
    applyTriplet(rightLeg.ankle, p.rightAnkleRot);

    hairBackPivot.rotation.x = 0.06 + p.robeBillow * 0.25;
    hairBackPivot.rotation.z = p.hairSway;

    for (let i = 0; i < skirtPivots.length; i++) {
      const pv = skirtPivots[i];
      const wave = Math.sin(t * 2.1 + i * 0.9) * 0.036;
      pv.rotation.x = -0.12 - p.robeBillow * 0.2 + wave;
    }

    // FIX: Orb floats cleanly above raised RIGHT palm at -0.44 (-X), not +0.44!
    const isCentered = currentPose === 'soul_heal' || currentPose === 'barrier' || currentPose === 'purify';
    orbGroup.position.set(
      isCentered ? 0 : -0.44,
      p.orbHeight + Math.sin(t * 2.6) * 0.035,
      isCentered ? 0.42 : 0.28
    );
    orbGroup.scale.setScalar(p.orbScale);
    orbRing1.rotation.z = t * 1.4 * p.ribbonSpeed;
    orbRing1.rotation.y = t * 0.8;
    orbRing2.rotation.y = -t * 1.8 * p.ribbonSpeed;

    ribbonGroup.rotation.y = t * 0.65 * p.ribbonSpeed;
    ribbonGroup.position.y = p.hipsPosY + 0.08;
    ribbonMat.opacity = 0.2 + p.auraWeight * 0.3;

    if (abyssHalo.visible) {
      abyssHalo.rotation.z = t * 0.24;
      abyssHalo.position.y = 0.16 + Math.sin(t * 2.0) * 0.015;
    }

    const magicActive = currentMagic !== 'none' || p.auraWeight > 0.75;
    magicCircleMat.opacity =
      currentMagic === 'divine_light' || currentMagic === 'abyss_burst'
        ? 0.88
        : currentMagic === 'soul_heal' || currentMagic === 'barrier'
        ? 0.68
        : magicActive
        ? 0.35
        : 0.0;
    magicCircle.rotation.z = -t * (currentForm === 'abyss_boss' ? 0.7 : 0.35);

    barrierMat.opacity =
      currentMagic === 'barrier' || currentPose === 'barrier'
        ? 0.14 + Math.sin(t * 3.0) * 0.04
        : 0.0;
    barrierDome.visible = barrierMat.opacity > 0.01;
  };

  const applyExprToRig = (e: ChawnExpressionParams) => {
    headRig.leftBrow.rotation.z = e.browTilt;
    headRig.rightBrow.rotation.z = -e.browTilt;
    headRig.leftBrow.position.y = 0.128 + e.browDrop;
    headRig.rightBrow.position.y = 0.128 + e.browDrop;
    headRig.leftLid.position.y = 0.006 - e.lidClose * 0.009;
    headRig.rightLid.position.y = 0.006 - e.lidClose * 0.009;
    headRig.leftEyeGlow.scale.setScalar(e.eyeScale);
    headRig.rightEyeGlow.scale.setScalar(e.eyeScale);
    headRig.jaw.rotation.x = e.jawOpen;
    headRig.mouthInner.visible = e.jawOpen > 0.12;
  };

  applyPoseToRig(activePose, 0);
  applyExprToRig(activeExpr);

  return {
    id: 'chawn',
    root,
    bodyPivot,
    getForm: () => currentForm,
    setForm: (form, instant = false) => {
      currentForm = form;
      applyFormVisuals(form);
      if (form === 'abyss_boss' && currentExpr === 'calm') {
        currentExpr = 'abyss';
      } else if (form === 'healer' && currentExpr === 'abyss') {
        currentExpr = 'calm';
      }
      if (instant) {
        activePose = sampleChawnPose(currentPose, 0, currentForm);
        activeExpr = sampleChawnExpression(currentExpr);
        applyPoseToRig(activePose, 0);
        applyExprToRig(activeExpr);
      }
    },
    getPose: () => currentPose,
    setPose: (pose, instant = false) => {
      currentPose = pose;
      if (instant) {
        activePose = sampleChawnPose(pose, 0, currentForm);
        applyPoseToRig(activePose, 0);
      }
    },
    getExpression: () => currentExpr,
    setExpression: (expr, instant = false) => {
      currentExpr = expr;
      if (instant) {
        activeExpr = sampleChawnExpression(expr);
        applyExprToRig(activeExpr);
      }
    },
    getMagic: () => currentMagic,
    setMagic: (magic) => {
      currentMagic = magic;
    },
    updateAnimation: (time, dt) => {
      const targetPose = sampleChawnPose(currentPose, time, currentForm);
      const blend = 1 - Math.exp(-Math.min(0.1, Math.max(0.001, dt)) * 9);
      activePose = lerpChawnPose(activePose, targetPose, blend);
      applyPoseToRig(activePose, time);

      const targetExpr = sampleChawnExpression(currentExpr);
      activeExpr = lerpChawnExpression(activeExpr, targetExpr, blend);
      applyExprToRig(activeExpr);
    },
    getJointNames: () => [...jointNames],
    getStats: res.getStats,
    dispose: res.dispose,
  };
}
