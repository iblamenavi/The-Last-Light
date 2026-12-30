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
  lerpMotaExpression,
  lerpMotaPose,
  sampleMotaExpression,
  sampleMotaPose,
  type MotaExpression,
  type MotaExpressionParams,
  type MotaForm,
  type MotaMagic,
  type MotaPose,
  type MotaPoseSample,
} from './motaPoses';
import { applyTriplet, createTrackedResources, type HeroRig } from './types';

export type MotaRig = HeroRig<MotaPose, MotaExpression, MotaForm, MotaMagic>;

export function buildMotaKhassi(): MotaRig {
  const root = new THREE.Group();
  root.name = 'hero_mota_khassi';
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const r = createTrackedResources(root);

  const skinPBR = createSkinPBRTextures({
    skinHex: '#b8866b',
    shadowHex: '#633c2c',
    highlightHex: '#dbb095',
    seed: 505,
  });
  const torsoHeavyPBR = createSculptedTorsoPBR({
    skinHex: '#b8866b',
    shadowHex: '#603524',
    highlightHex: '#dbb095',
    heavy: true,
    seed: 509,
  });
  const purpleRobePBR = createFabricPBRTextures({
    baseHex: '#332052',
    trimHex: '#d4a65e',
    runeHex: '#b97aff',
    seed: 511,
  });
  const darkRobePBR = createFabricPBRTextures({
    baseHex: '#1b1628',
    trimHex: '#9d6fe8',
    runeHex: '#d2a45b',
    seed: 612,
  });
  const armTattooTex = createCrackedSkinTextures({
    baseHex: '#b8866b',
    crackCore: '#e2b8ff',
    crackEdge: '#7d3fe0',
    seed: 713,
  });
  const goldPBR = createEngravedMetalTextures({
    baseHex: '#cca054',
    patinaHex: '#593c18',
    seed: 721,
  });
  const leatherPBR = createLeatherPBRTextures({
    baseHex: '#3c261f',
    wearHex: '#8a624a',
    seed: 731,
  });
  const hairDarkPBR = createHairStrandTextures({
    baseHex: '#1d1924',
    highlightHex: '#41394f',
    shadowHex: '#0d0b12',
    seed: 741,
  });
  [
    skinPBR.map,
    skinPBR.bumpMap,
    skinPBR.roughnessMap,
    torsoHeavyPBR.map,
    torsoHeavyPBR.bumpMap,
    torsoHeavyPBR.roughnessMap,
    purpleRobePBR.map,
    purpleRobePBR.bumpMap,
    purpleRobePBR.roughnessMap,
    darkRobePBR.map,
    darkRobePBR.bumpMap,
    darkRobePBR.roughnessMap,
    armTattooTex.albedo,
    armTattooTex.emissive,
    armTattooTex.bump,
    goldPBR.map,
    goldPBR.bumpMap,
    goldPBR.roughnessMap,
    leatherPBR.map,
    leatherPBR.bumpMap,
    leatherPBR.roughnessMap,
    hairDarkPBR.map,
    hairDarkPBR.bumpMap,
    hairDarkPBR.roughnessMap,
  ].forEach((t) => r.tex(t));

  const backSealTex = r.tex(
    createEmblemTexture({
      bgHex: 'transparent',
      ringHex: '#cfa15a',
      coreHex: '#c88cff',
      variant: 'compass',
    })
  );
  const magicCircleTex = r.tex(
    createMagicCircleTexture({
      primary: '#ca94ff',
      secondary: '#6b32d6',
    })
  );

  // Materials — rich PBR contrast: matte woven brocade, oiled wood beads, pebbled leather, forged gold, silky dark hair
  const skinMat = r.mat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: skinPBR.map,
      bumpMap: skinPBR.bumpMap,
      bumpScale: 0.005,
      roughnessMap: skinPBR.roughnessMap,
      roughness: 0.9,
      metalness: 0.02,
    })
  );
  const torsoHeavyMat = r.mat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: torsoHeavyPBR.map,
      bumpMap: torsoHeavyPBR.bumpMap,
      bumpScale: 0.02,
      roughnessMap: torsoHeavyPBR.roughnessMap,
      roughness: 0.92,
      metalness: 0.03,
    })
  );
  const armTattooMat = r.mat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: armTattooTex.albedo,
      bumpMap: armTattooTex.bump,
      bumpScale: 0.012,
      emissive: 0xa45eff,
      emissiveMap: armTattooTex.emissive,
      emissiveIntensity: 0.92,
      roughness: 0.56,
      metalness: 0.06,
    })
  );
  const purpleRobeMat = r.mat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: purpleRobePBR.map,
      bumpMap: purpleRobePBR.bumpMap,
      bumpScale: 0.02,
      roughnessMap: purpleRobePBR.roughnessMap,
      roughness: 0.96,
      metalness: 0.14,
    })
  );
  const purpleRobeOpenMat = r.mat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: purpleRobePBR.map,
      bumpMap: purpleRobePBR.bumpMap,
      bumpScale: 0.02,
      roughnessMap: purpleRobePBR.roughnessMap,
      roughness: 0.96,
      metalness: 0.14,
      side: THREE.DoubleSide,
    })
  );
  const darkRobeMat = r.mat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: darkRobePBR.map,
      bumpMap: darkRobePBR.bumpMap,
      bumpScale: 0.018,
      roughnessMap: darkRobePBR.roughnessMap,
      roughness: 0.96,
      metalness: 0.12,
    })
  );
  const leatherMat = r.mat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: leatherPBR.map,
      bumpMap: leatherPBR.bumpMap,
      bumpScale: 0.016,
      roughnessMap: leatherPBR.roughnessMap,
      roughness: 0.88,
      metalness: 0.12,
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
  const beadMat = r.mat(
    new THREE.MeshStandardMaterial({
      color: 0x5c3626,
      bumpMap: leatherPBR.bumpMap,
      bumpScale: 0.006,
      roughness: 0.34,
      metalness: 0.18,
    })
  );
  const cordMat = r.mat(
    new THREE.MeshStandardMaterial({
      color: 0x9b723a,
      roughness: 0.74,
      metalness: 0.22,
    })
  );
  const scrollMat = r.mat(
    new THREE.MeshStandardMaterial({
      color: 0xd8c6a6,
      bumpMap: leatherPBR.bumpMap,
      bumpScale: 0.004,
      roughness: 0.88,
      metalness: 0.02,
    })
  );
  const waxSealMat = r.mat(
    new THREE.MeshStandardMaterial({
      color: 0x8e2430,
      roughness: 0.32,
      metalness: 0.1,
    })
  );
  const hairDarkMat = r.mat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: hairDarkPBR.map,
      bumpMap: hairDarkPBR.bumpMap,
      bumpScale: 0.016,
      roughnessMap: hairDarkPBR.roughnessMap,
      roughness: 0.82,
      metalness: 0.14,
    })
  );
  const voidCoreMat = r.mat(
    new THREE.MeshBasicMaterial({
      color: 0x260842,
    })
  );
  const voidRimMat = r.mat(
    new THREE.MeshBasicMaterial({
      color: 0xc278ff,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );
  const circleMat = r.mat(
    new THREE.MeshBasicMaterial({
      map: magicCircleTex,
      transparent: true,
      opacity: 0.82,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );
  const backSealMat = r.mat(
    new THREE.MeshBasicMaterial({
      map: backSealTex,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );
  const rockMat = r.mat(
    new THREE.MeshStandardMaterial({
      color: 0x443952,
      emissive: 0x622bc4,
      emissiveIntensity: 0.45,
      roughness: 0.78,
      metalness: 0.14,
    })
  );

  // Skeleton hierarchy — HUGE imposing chubby bulky arcane mage (~2.02 m tall)
  const hips = new THREE.Group();
  hips.name = 'hips';
  hips.position.y = 0.94;
  bodyPivot.add(hips);

  const spine = new THREE.Group();
  spine.name = 'spine';
  spine.position.y = 0.06;
  hips.add(spine);

  const chest = new THREE.Group();
  chest.name = 'chest';
  chest.position.y = 0.28;
  spine.add(chest);

  const neck = new THREE.Group();
  neck.name = 'neck';
  neck.position.y = 0.34;
  chest.add(neck);

  const head = new THREE.Group();
  head.name = 'head';
  head.position.y = 0.085;
  neck.add(head);

  // Wide heavy hips & ornate braided gold/rope waist sash
  const pelvisMesh = new THREE.Mesh(
    r.geo(new THREE.CylinderGeometry(0.32, 0.3, 0.24, 22)),
    darkRobeMat
  );
  pelvisMesh.scale.set(1.12, 1, 0.94);
  pelvisMesh.castShadow = true;
  hips.add(pelvisMesh);

  const ropeBelt = new THREE.Mesh(
    r.geo(new THREE.TorusGeometry(0.322, 0.048, 12, 28)),
    goldMat
  );
  ropeBelt.rotation.x = Math.PI / 2;
  ropeBelt.scale.set(1.1, 0.96, 1);
  ropeBelt.position.y = 0.07;
  hips.add(ropeBelt);

  const waistSeal = new THREE.Mesh(r.geo(new THREE.CylinderGeometry(0.088, 0.088, 0.03, 20)), goldMat);
  waistSeal.rotation.x = Math.PI / 2;
  waistSeal.position.set(0, 0.065, 0.332);
  hips.add(waistSeal);
  const waistSealRim = new THREE.Mesh(r.geo(new THREE.TorusGeometry(0.09, 0.009, 8, 20)), cordMat);
  waistSealRim.position.set(0, 0.065, 0.346);
  hips.add(waistSealRim);
  const waistInnerBoss = new THREE.Mesh(r.geo(new THREE.TorusGeometry(0.048, 0.008, 8, 16)), darkRobeMat);
  waistInnerBoss.position.set(0, 0.065, 0.349);
  hips.add(waistInnerBoss);

  // Detailed belt mage accessories: sealed arcane parchment scroll + leather reagent satchel
  const scrollGrp = new THREE.Group();
  scrollGrp.position.set(-0.34, 0.0, 0.16);
  scrollGrp.rotation.set(0.25, 0.12, 0.42);
  const scrollRoll = new THREE.Mesh(r.geo(new THREE.CylinderGeometry(0.038, 0.038, 0.27, 12)), scrollMat);
  scrollGrp.add(scrollRoll);
  for (const s of [-1, 1]) {
    const cap = new THREE.Mesh(r.geo(new THREE.CylinderGeometry(0.042, 0.042, 0.026, 12)), goldMat);
    cap.position.y = s * 0.135;
    scrollGrp.add(cap);
  }
  const sealBand = new THREE.Mesh(r.geo(new THREE.TorusGeometry(0.04, 0.009, 8, 16)), waxSealMat);
  sealBand.rotation.x = Math.PI / 2;
  scrollGrp.add(sealBand);
  hips.add(scrollGrp);

  const pouchGrp = new THREE.Group();
  pouchGrp.position.set(0.34, -0.05, 0.14);
  const pouchBody = new THREE.Mesh(r.geo(new THREE.SphereGeometry(0.09, 14, 10)), leatherMat);
  pouchBody.scale.set(0.9, 1.12, 0.72);
  pouchBody.castShadow = true;
  pouchGrp.add(pouchBody);
  const pouchFlap = new THREE.Mesh(
    r.geo(new THREE.SphereGeometry(0.088, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.48)),
    darkRobeMat
  );
  pouchFlap.scale.set(0.94, 0.72, 0.78);
  pouchFlap.position.y = 0.035;
  pouchGrp.add(pouchFlap);
  const clasp = new THREE.Mesh(r.geo(new THREE.CylinderGeometry(0.018, 0.018, 0.018, 10)), goldMat);
  clasp.rotation.x = Math.PI / 2;
  clasp.position.set(0, 0.015, 0.068);
  pouchGrp.add(clasp);
  hips.add(pouchGrp);

  // Heavy thick pleated purple & charcoal mage robe panels with REAL depth
  const skirtPivots: THREE.Group[] = [];
  const makeThickSkirt = (
    topW: number,
    botW: number,
    h: number,
    mat: THREE.Material,
    x: number,
    z: number,
    ry: number,
    baseTilt = 0.04
  ) => {
    const p = new THREE.Group();
    p.position.set(x, 0.04, z);
    p.rotation.y = ry;
    p.rotation.x = baseTilt;
    const m = new THREE.Mesh(
      r.geo(
        buildThickDrapedClothGeo({
          topW,
          botW,
          length: h,
          thickness: 0.022,
          foldAmp: 0.022,
          foldCount: 2.0,
          flareZ: 0.065,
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
  };
  makeThickSkirt(0.28, 0.42, 0.68, purpleRobeMat, -0.145, 0.285, 0.1, -0.06);
  makeThickSkirt(0.28, 0.42, 0.68, darkRobeMat, 0.145, 0.285, -0.1, -0.06);
  makeThickSkirt(0.36, 0.5, 0.72, purpleRobeMat, 0.34, 0.0, Math.PI * 0.5, -0.08);
  makeThickSkirt(0.36, 0.5, 0.72, purpleRobeMat, -0.34, 0.0, -Math.PI * 0.5, -0.08);
  makeThickSkirt(0.46, 0.64, 0.76, darkRobeMat, 0, -0.28, Math.PI, -0.12);

  // Unified VERY LARGE heavyset chubby bulky mage torso (strictly ascending Y!)
  const heavyPts = [
    new THREE.Vector2(0.002, -0.04),
    new THREE.Vector2(0.3, -0.02),
    new THREE.Vector2(0.365, 0.14), // Prominent rounded barrel belly
    new THREE.Vector2(0.355, 0.29),
    new THREE.Vector2(0.33, 0.44),
    new THREE.Vector2(0.312, 0.54),
    new THREE.Vector2(0.24, 0.6),
    new THREE.Vector2(0.11, 0.62),
    new THREE.Vector2(0.002, 0.625),
  ];
  const heavyTorsoGeo = r.geo(new THREE.LatheGeometry(heavyPts, 36));
  // LatheGeometry U=0.5 sits at -Z; rotating by PI puts belly volume shading on +Z front!
  heavyTorsoGeo.rotateY(Math.PI);
  // Sculpt heavy convex barrel belly weight & soft chest mass (NO six-pack!)
  const htPos = heavyTorsoGeo.getAttribute('position');
  for (let i = 0; i < htPos.count; i++) {
    const x = htPos.getX(i);
    const y = htPos.getY(i);
    let z = htPos.getZ(i);
    if (z > 0.05) {
      const bellyBand = Math.sin(Math.max(0, Math.min(1, (y - 0.02) / 0.34)) * Math.PI);
      const centerW = Math.exp(-Math.pow(x / 0.28, 2));
      z += bellyBand * centerW * 0.052;
      if (y > 0.34 && y < 0.52) {
        const chestW = Math.sin(((y - 0.34) / 0.18) * Math.PI);
        z += chestW * Math.sin(Math.min(1, Math.abs(x) / 0.26) * Math.PI) * 0.02;
      }
    }
    htPos.setZ(i, z);
  }
  heavyTorsoGeo.computeVertexNormals();

  const heavyTorso = new THREE.Mesh(heavyTorsoGeo, torsoHeavyMat);
  heavyTorso.scale.set(1.06, 1.0, 0.94);
  heavyTorso.position.y = -0.01;
  heavyTorso.castShadow = true;
  heavyTorso.receiveShadow = true;
  spine.add(heavyTorso);

  // Draped open deep-purple rune mage outer coat & curved shoulder shawl (wraps cleanly around sides!)
  const backCoat = new THREE.Mesh(
    r.geo(new THREE.CylinderGeometry(0.332, 0.365, 0.62, 26, 1, true, Math.PI * 0.41, Math.PI * 1.18)),
    purpleRobeOpenMat
  );
  backCoat.scale.set(1.06, 1.0, 0.95);
  backCoat.position.set(0, 0.27, -0.02);
  backCoat.castShadow = true;
  spine.add(backCoat);

  const backSeal = new THREE.Mesh(r.geo(new THREE.PlaneGeometry(0.36, 0.36)), backSealMat);
  backSeal.position.set(0, 0.31, -0.362);
  backSeal.rotation.y = Math.PI;
  spine.add(backSeal);

  // Curved thick draped front robe lapels with gold trim (replaces boxy slabs!)
  const lapelGeo = r.geo(
    buildThickDrapedClothGeo({
      topW: 0.14,
      botW: 0.18,
      length: 0.54,
      thickness: 0.026,
      foldAmp: 0.012,
      foldCount: 1.5,
      flareZ: 0.04,
      widthSegs: 8,
      heightSegs: 10,
    })
  );
  for (const side of [-1, 1]) {
    const lapelGrp = new THREE.Group();
    lapelGrp.position.set(side * 0.232, 0.56, 0.258);
    lapelGrp.rotation.set(0.08, side * 0.48, side * -0.09);
    const lapel = new THREE.Mesh(lapelGeo, purpleRobeMat);
    lapel.castShadow = true;
    lapel.receiveShadow = true;
    lapelGrp.add(lapel);

    const trim = new THREE.Mesh(r.geo(new THREE.BoxGeometry(0.022, 0.54, 0.018)), goldMat);
    trim.position.set(side * -0.068, -0.27, 0.022);
    lapelGrp.add(trim);
    spine.add(lapelGrp);

    // Curved shoulder mantle bridging torso edge smoothly over upper arm root
    const shawl = new THREE.Mesh(
      r.geo(new THREE.SphereGeometry(0.155, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.52)),
      purpleRobeOpenMat
    );
    shawl.scale.set(1.12, 0.72, 1.25);
    shawl.position.set(side * 0.3, 0.54, -0.01);
    shawl.rotation.z = side * -0.38;
    shawl.castShadow = true;
    spine.add(shawl);

    const shawlTrim = new THREE.Mesh(
      r.geo(new THREE.TorusGeometry(0.15, 0.011, 8, 22)),
      goldMat
    );
    shawlTrim.rotation.x = Math.PI / 2;
    shawlTrim.position.set(0, -0.02, 0);
    shawl.add(shawlTrim);
  }

  // Thick mystic shoulder collar rim (sitting cleanly around base of neck)
  const mysticCollar = new THREE.Mesh(
    r.geo(new THREE.TorusGeometry(0.212, 0.04, 10, 24, Math.PI * 1.44)),
    purpleRobeMat
  );
  mysticCollar.rotation.x = Math.PI / 2 - 0.15;
  mysticCollar.rotation.z = Math.PI * 0.78;
  mysticCollar.position.set(0, 0.595, -0.02);
  spine.add(mysticCollar);

  // Oversized wooden prayer bead necklace threaded on a REAL braided cord across chest!
  const beadPts: THREE.Vector3[] = [];
  const beadGeo = r.geo(new THREE.SphereGeometry(0.036, 12, 10));
  const beadCount = 13;
  for (let i = 0; i < beadCount; i++) {
    const t = i / (beadCount - 1);
    const a = (t - 0.5) * Math.PI * 1.05;
    const pos = new THREE.Vector3(
      Math.sin(a) * 0.215,
      0.56 - Math.cos(a) * 0.125,
      Math.cos(a) * 0.312 + 0.042
    );
    beadPts.push(pos);
    const bead = new THREE.Mesh(beadGeo, beadMat);
    bead.position.copy(pos);
    bead.castShadow = true;
    spine.add(bead);
  }
  const beadCordCurve = new THREE.CatmullRomCurve3(beadPts);
  const beadCord = new THREE.Mesh(
    r.geo(new THREE.TubeGeometry(beadCordCurve, 24, 0.0085, 6, false)),
    cordMat
  );
  spine.add(beadCord);

  // Thick muscular neck cleanly rising above torso
  const neckMesh = new THREE.Mesh(r.geo(new THREE.CylinderGeometry(0.095, 0.122, 0.13, 16)), skinMat);
  neckMesh.position.y = 0.04;
  neck.add(neckMesh);

  // Broad imposing bearded mature arcane mage face (100% VISIBLE!)
  const headRig = buildSculptedHead({
    geo: r.geo,
    mat: r.mat,
    tex: r.tex,
    skinColor: 0xbc8d72,
    browColor: 0x1b1720,
    eyeColor: 0xd09cff,
    lipColor: 0x80544e,
    widthScale: 1.14,
    jawWidth: 1.1,
    cheekWidth: 1.08,
    lengthScale: 1.0,
  });
  head.add(headRig.group);

  // Sculpted full beard made of curved hair locks (NO ball-on-chin!) — eyes/nose/cheeks 100% clear!
  const beardSpecs: Array<Array<[number, number, number]>> = [
    [[0, -0.02, 0.032], [0, -0.075, 0.045], [0, -0.145, 0.038]],
    [[-0.036, -0.015, 0.026], [-0.042, -0.07, 0.035], [-0.024, -0.132, 0.026]],
    [[0.036, -0.015, 0.026], [0.042, -0.07, 0.035], [0.024, -0.132, 0.026]],
    [[-0.074, 0.008, 0.008], [-0.082, -0.052, 0.014], [-0.058, -0.105, 0.008]],
    [[0.074, 0.008, 0.008], [0.082, -0.052, 0.014], [0.058, -0.105, 0.008]],
  ];
  beardSpecs.forEach((pts, idx) => {
    const b = new THREE.Mesh(
      r.geo(
        buildSculptedHairLockGeo({
          points: pts,
          baseWidth: idx === 0 ? 0.044 : 0.034,
          baseThick: 0.026,
          tipScale: 0.16,
          tubularSegments: 10,
          radialSegments: 7,
        })
      ),
      hairDarkMat
    );
    headRig.jaw.add(b);
  });

  // Sweeping curved thick handlebar mustache neatly below nose
  for (const side of [-1, 1]) {
    const stacheGeo = r.geo(
      buildSculptedHairLockGeo({
        points: [
          [0, 0.056, 0.134],
          [side * 0.036, 0.052, 0.128],
          [side * 0.068, 0.038, 0.112],
          [side * 0.084, 0.018, 0.095],
        ],
        baseWidth: 0.016,
        baseThick: 0.012,
        tipScale: 0.14,
        tubularSegments: 10,
        radialSegments: 6,
      })
    );
    head.add(new THREE.Mesh(stacheGeo, hairDarkMat));
  }

  // Dark swept hair cap lifted cleanly above brows + sculpted topknot & flowing back locks
  const hairCap = new THREE.Mesh(
    r.geo(new THREE.SphereGeometry(0.141, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.54)),
    hairDarkMat
  );
  hairCap.scale.set(1.13, 1.02, 1.07);
  hairCap.position.set(0, 0.125, -0.018);
  head.add(hairCap);

  // Swept temple sideburns framing broad face
  for (const s of [-1, 1]) {
    const sb = new THREE.Mesh(
      r.geo(
        buildSculptedHairLockGeo({
          points: [
            [s * 0.116, 0.145, 0.03],
            [s * 0.128, 0.095, 0.032],
            [s * 0.118, 0.035, 0.02],
          ],
          baseWidth: 0.026,
          baseThick: 0.016,
          tipScale: 0.25,
          tubularSegments: 8,
          radialSegments: 6,
        })
      ),
      hairDarkMat
    );
    head.add(sb);
  }

  const topKnot = new THREE.Mesh(r.geo(new THREE.SphereGeometry(0.062, 14, 12)), hairDarkMat);
  topKnot.scale.set(1.05, 0.92, 1.05);
  topKnot.position.set(0, 0.272, -0.048);
  head.add(topKnot);

  const knotTie = new THREE.Mesh(r.geo(new THREE.TorusGeometry(0.042, 0.011, 8, 18)), goldMat);
  knotTie.rotation.x = Math.PI / 2;
  knotTie.position.set(0, 0.242, -0.045);
  head.add(knotTie);

  // Layered dark back hair locks cascading smoothly behind neck with zero skull gap
  for (let i = -2; i <= 2; i++) {
    const lock = new THREE.Mesh(
      r.geo(
        buildSculptedHairLockGeo({
          points: [
            [i * 0.036, 0.175, -0.088],
            [i * 0.044, 0.04, -0.125],
            [i * 0.052, -0.11, -0.148],
            [i * 0.055, -0.22, -0.16],
          ],
          baseWidth: 0.042,
          baseThick: 0.02,
          tipScale: 0.1,
          tubularSegments: 10,
          radialSegments: 7,
        })
      ),
      hairDarkMat
    );
    lock.castShadow = true;
    head.add(lock);
  }

  // Massive muscular arcane-tattooed arms with SEAMLESS sculpted deltoid caps & multi-finger hands!
  const makeArm = (side: -1 | 1) => {
    const sh = new THREE.Group();
    sh.position.set(side * 0.395, 0.245, 0.015);
    chest.add(sh);

    // Rounded deltoid shoulder cap bridging torso smoothly into bicep (eliminates hollow seam!)
    const deltoid = new THREE.Mesh(r.geo(new THREE.SphereGeometry(0.116, 14, 12)), armTattooMat);
    deltoid.scale.set(1.12, 0.96, 1.0);
    deltoid.position.set(side * -0.012, 0.0, 0);
    deltoid.castShadow = true;
    sh.add(deltoid);

    const upper = new THREE.Mesh(
      r.geo(buildTaperedLimbGeo(0.34, 0.11, 0.104, 0.084, 0.45, 16)),
      armTattooMat
    );
    upper.castShadow = true;
    sh.add(upper);

    const el = new THREE.Group();
    el.position.y = -0.32;
    sh.add(el);

    const elbowCap = new THREE.Mesh(r.geo(new THREE.SphereGeometry(0.082, 12, 10)), armTattooMat);
    el.add(elbowCap);

    const fore = new THREE.Mesh(
      r.geo(buildTaperedLimbGeo(0.32, 0.084, 0.078, 0.062, 0.4, 16)),
      armTattooMat
    );
    fore.castShadow = true;
    el.add(fore);

    const cuff = new THREE.Mesh(r.geo(new THREE.CylinderGeometry(0.084, 0.074, 0.145, 14)), darkRobeMat);
    cuff.position.y = -0.22;
    el.add(cuff);
    const cuffTrim = new THREE.Mesh(r.geo(new THREE.TorusGeometry(0.084, 0.011, 8, 18)), goldMat);
    cuffTrim.rotation.x = Math.PI / 2;
    cuffTrim.position.y = -0.155;
    el.add(cuffTrim);

    const handBuilt = buildSculptedHand({
      side,
      scale: 1.32,
      material: skinMat,
      geo: r.geo,
      curl: 0.24,
    });
    handBuilt.group.position.y = -0.31;
    el.add(handBuilt.group);

    return { sh, el };
  };

  const armL = makeArm(1);
  const armR = makeArm(-1);

  // Sturdy powerful legs & wide grounded sculpted mage boots
  const makeLeg = (side: -1 | 1) => {
    const hip = new THREE.Group();
    hip.position.set(side * 0.17, -0.06, 0);
    hips.add(hip);

    const thigh = new THREE.Mesh(
      r.geo(buildTaperedLimbGeo(0.42, 0.155, 0.165, 0.12, 0.46, 16)),
      darkRobeMat
    );
    thigh.castShadow = true;
    hip.add(thigh);

    const knee = new THREE.Group();
    knee.position.y = -0.4;
    hip.add(knee);

    const kneeCap = new THREE.Mesh(r.geo(new THREE.SphereGeometry(0.106, 10, 8)), darkRobeMat);
    knee.add(kneeCap);

    const shin = new THREE.Mesh(
      r.geo(buildTaperedLimbGeo(0.44, 0.106, 0.102, 0.082, 0.36, 16)),
      darkRobeMat
    );
    shin.castShadow = true;
    knee.add(shin);

    const wrap = new THREE.Mesh(r.geo(new THREE.TorusGeometry(0.096, 0.012, 8, 16)), goldMat);
    wrap.rotation.x = Math.PI / 2;
    wrap.position.y = -0.18;
    knee.add(wrap);

    const ankle = new THREE.Group();
    ankle.position.y = -0.44;
    knee.add(ankle);

    const boot = buildSculptedBoot({
      width: 0.16,
      height: 0.095,
      length: 0.285,
      upperMat: darkRobeMat,
      soleMat: leatherMat,
      trimMat: goldMat,
      geo: r.geo,
    });
    ankle.add(boot);

    return { hip, knee, ankle };
  };

  const legL = makeLeg(1);
  const legR = makeLeg(-1);

  // Arcane Magic VFX: Void Sphere (floating cleanly clear of shoulder!), Seal Circle & Gravity Crystals
  const voidSphereGrp = new THREE.Group();
  voidSphereGrp.position.set(1.0, 1.42, 0.5);
  voidSphereGrp.visible = false;
  const vCore = new THREE.Mesh(r.geo(new THREE.SphereGeometry(0.145, 18, 14)), voidCoreMat);
  const vRim = new THREE.Mesh(r.geo(new THREE.SphereGeometry(0.185, 18, 14)), voidRimMat);
  const vRing = new THREE.Mesh(r.geo(new THREE.TorusGeometry(0.25, 0.016, 8, 28)), voidRimMat);
  vRing.rotation.x = Math.PI * 0.35;
  const voidGlowTex = r.tex(createSoftGlowTexture('#e6b8ff', '#6a24d8', 256));
  const voidHalo = new THREE.Sprite(
    r.mat(
      new THREE.SpriteMaterial({
        map: voidGlowTex,
        transparent: true,
        opacity: 0.68,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    )
  );
  voidHalo.scale.set(0.76, 0.76, 1);
  voidSphereGrp.add(vCore, vRim, vRing, voidHalo);
  root.add(voidSphereGrp);

  const sealCircle = new THREE.Mesh(r.geo(new THREE.PlaneGeometry(1.72, 1.72)), circleMat);
  sealCircle.position.set(0, 1.35, -0.58);
  sealCircle.visible = false;
  root.add(sealCircle);

  const rocksGrp = new THREE.Group();
  rocksGrp.position.set(0, 1.25, 0);
  rocksGrp.visible = false;
  const rockGeo = r.geo(new THREE.DodecahedronGeometry(0.11, 0));
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const rk = new THREE.Mesh(rockGeo, rockMat);
    rk.position.set(Math.cos(a) * 0.92, ((i % 3) - 1) * 0.28, Math.sin(a) * 0.92);
    rk.scale.set(1.0 + (i % 2) * 0.35, 0.9 + (i % 3) * 0.25, 1.1);
    rocksGrp.add(rk);
  }
  root.add(rocksGrp);

  // State machine
  let currentForm: MotaForm = 'base';
  let currentPose: MotaPose = 'idle';
  let currentExpr: MotaExpression = 'serious';
  let currentMagic: MotaMagic = 'none';
  let blendedPose: MotaPoseSample = sampleMotaPose('idle', 0);
  let blendedExpr: MotaExpressionParams = sampleMotaExpression('serious');

  const updateAnimation = (time: number, rawDt: number): void => {
    const dt = Math.min(Math.max(rawDt, 0), 0.05);
    const k = 1 - Math.exp(-dt * 8.0);
    const targetPose = sampleMotaPose(currentPose, time);
    blendedPose = lerpMotaPose(blendedPose, targetPose, k);
    const targetExpr = sampleMotaExpression(currentExpr);
    blendedExpr = lerpMotaExpression(blendedExpr, targetExpr, k);

    hips.position.y = blendedPose.hipsPosY;
    applyTriplet(hips, blendedPose.hipsRot);
    applyTriplet(spine, blendedPose.spineRot);
    applyTriplet(chest, blendedPose.chestRot);
    applyTriplet(head, blendedPose.headRot);

    applyTriplet(armL.sh, blendedPose.leftShoulderRot);
    applyTriplet(armL.el, blendedPose.leftElbowRot);
    applyTriplet(armR.sh, blendedPose.rightShoulderRot);
    applyTriplet(armR.el, blendedPose.rightElbowRot);

    applyTriplet(legL.hip, blendedPose.leftHipRot);
    applyTriplet(legL.knee, blendedPose.leftKneeRot);
    legL.ankle.rotation.set(-(blendedPose.leftHipRot.x + blendedPose.leftKneeRot.x) * 0.25, 0, 0);
    applyTriplet(legR.hip, blendedPose.rightHipRot);
    applyTriplet(legR.knee, blendedPose.rightKneeRot);
    legR.ankle.rotation.set(-(blendedPose.rightHipRot.x + blendedPose.rightKneeRot.x) * 0.25, 0, 0);

    skirtPivots.forEach((p, idx) => {
      p.rotation.x = (idx === 4 ? -0.12 : -0.06) + Math.sin(time * 1.9 + idx) * 0.025;
    });

    const isOver = currentForm === 'arcane_overdrive';
    armTattooMat.emissiveIntensity = isOver ? 1.8 : 0.88;
    headRig.setEyeColor(isOver ? 0xe49eff : 0xd09cff);

    const showVoid =
      currentMagic === 'void_sphere' || currentPose === 'void_sphere' || isOver;
    const showRocks =
      currentMagic === 'gravity_command' || currentPose === 'gravity' || isOver;
    const showSeal =
      currentMagic === 'arcane_seal' ||
      currentPose === 'spatial_shift' ||
      currentPose === 'gravity' ||
      isOver;

    voidSphereGrp.visible = showVoid;
    if (showVoid) {
      voidSphereGrp.position.y = 1.42 + Math.sin(time * 2.6) * 0.08;
      vRing.rotation.z = time * 1.9;
      vRing.rotation.y = time * 1.2;
    }

    rocksGrp.visible = showRocks;
    if (showRocks) {
      rocksGrp.rotation.y = time * 0.65;
      rocksGrp.children.forEach((c, i) => {
        c.rotation.x = time * (0.8 + i * 0.1);
        c.rotation.z = time * 0.5;
      });
    }

    sealCircle.visible = showSeal;
    if (showSeal) {
      sealCircle.rotation.z = -time * 0.45;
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
    'arm_l',
    'arm_r',
    'leg_l',
    'leg_r',
  ];

  return {
    id: 'mota',
    root,
    bodyPivot,
    getForm: () => currentForm,
    setForm: (form, instant = false) => {
      currentForm = form;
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
