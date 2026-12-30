import * as THREE from 'three';
import type { GameMaterialLibrary } from './materials';
import type { PlayerState } from './types';

export interface KaelRig {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  hips: THREE.Group;
  torso: THREE.Group;
  head: THREE.Group;
  leftShoulder: THREE.Group;
  leftElbow: THREE.Group;
  rightShoulder: THREE.Group;
  rightElbow: THREE.Group;
  leftHip: THREE.Group;
  leftKnee: THREE.Group;
  rightHip: THREE.Group;
  rightKnee: THREE.Group;
  scarfMesh: THREE.Mesh;
  scarfBasePos: Float32Array;
  shadowEcho: THREE.Group;
  contactShadow: THREE.Mesh;
  updateAnimation: (state: PlayerState, time: number, dt: number) => void;
  dispose: () => void;
}

function buildRegalSabre(
  mats: GameMaterialLibrary,
  registerGeo: <T extends THREE.BufferGeometry>(g: T) => T
): THREE.Group {
  const sword = new THREE.Group();

  // Grip wrapped in dark leather
  const grip = new THREE.Mesh(
    registerGeo(new THREE.CylinderGeometry(0.022, 0.026, 0.24, 8)),
    mats.leatherDark
  );
  grip.position.y = -0.02;
  sword.add(grip);

  // Bronze royal pommel with crimson core gem
  const pommel = new THREE.Mesh(
    registerGeo(new THREE.OctahedronGeometry(0.036, 0)),
    mats.royalArmorTrim
  );
  pommel.position.y = -0.15;
  sword.add(pommel);

  const gem = new THREE.Mesh(
    registerGeo(new THREE.OctahedronGeometry(0.02, 0)),
    mats.crimsonAccent
  );
  gem.position.set(0, -0.15, 0.02);
  sword.add(gem);

  // Swept regal bronze crossguard
  const guardShape = new THREE.Shape();
  guardShape.moveTo(-0.14, 0.02);
  guardShape.lineTo(-0.04, -0.02);
  guardShape.lineTo(0.04, -0.02);
  guardShape.lineTo(0.14, 0.02);
  guardShape.lineTo(0.12, 0.06);
  guardShape.lineTo(0.0, 0.03);
  guardShape.lineTo(-0.12, 0.06);
  guardShape.closePath();

  const guardGeo = registerGeo(
    new THREE.ExtrudeGeometry(guardShape, {
      depth: 0.038,
      bevelEnabled: true,
      bevelThickness: 0.008,
      bevelSize: 0.008,
      bevelSegments: 1,
    })
  );
  guardGeo.translate(0, 0, -0.019);
  const guard = new THREE.Mesh(guardGeo, mats.royalArmorTrim);
  guard.position.y = 0.09;
  guard.castShadow = true;
  sword.add(guard);

  // Curved single-edge royal sabre blade
  const bladeShape = new THREE.Shape();
  bladeShape.moveTo(-0.026, 0);
  bladeShape.lineTo(0.026, 0);
  bladeShape.quadraticCurveTo(0.056, 0.34, 0.064, 0.68);
  bladeShape.lineTo(0.018, 0.88);
  bladeShape.quadraticCurveTo(-0.004, 0.56, -0.026, 0);

  const bladeGeo = registerGeo(
    new THREE.ExtrudeGeometry(bladeShape, {
      depth: 0.014,
      bevelEnabled: true,
      bevelThickness: 0.005,
      bevelSize: 0.004,
      bevelSegments: 1,
    })
  );
  bladeGeo.translate(0, 0, -0.007);
  const blade = new THREE.Mesh(bladeGeo, mats.bladeSteel);
  blade.position.y = 0.13;
  blade.castShadow = true;
  sword.add(blade);

  // Restrained crimson fuller inlay near ricasso
  const fuller = new THREE.Mesh(
    registerGeo(new THREE.BoxGeometry(0.012, 0.28, 0.025)),
    mats.crimsonAccent
  );
  fuller.position.set(0.006, 0.34, 0);
  sword.add(fuller);

  return sword;
}

function buildShadowDagger(
  mats: GameMaterialLibrary,
  registerGeo: <T extends THREE.BufferGeometry>(g: T) => T
): THREE.Group {
  const dagger = new THREE.Group();

  // Twisted dark hilt
  const grip = new THREE.Mesh(
    registerGeo(new THREE.CylinderGeometry(0.02, 0.024, 0.18, 7)),
    mats.shadowCarapace
  );
  dagger.add(grip);

  // Ring pommel
  const ring = new THREE.Mesh(
    registerGeo(new THREE.TorusGeometry(0.036, 0.009, 6, 12)),
    mats.royalArmorTrim
  );
  ring.position.y = -0.115;
  dagger.add(ring);

  // Jagged spiked guard
  const guard = new THREE.Mesh(
    registerGeo(new THREE.BoxGeometry(0.16, 0.034, 0.038)),
    mats.ironForged
  );
  guard.position.y = 0.085;
  guard.rotation.z = -0.16;
  dagger.add(guard);

  // Serrated obsidian shadow blade
  const bShape = new THREE.Shape();
  bShape.moveTo(-0.026, 0);
  bShape.lineTo(0.028, 0);
  bShape.lineTo(0.042, 0.12);
  bShape.lineTo(0.022, 0.22);
  bShape.lineTo(0.036, 0.32);
  bShape.lineTo(0.0, 0.56);
  bShape.lineTo(-0.03, 0.36);
  bShape.lineTo(-0.02, 0.22);
  bShape.lineTo(-0.034, 0.14);
  bShape.closePath();

  const bGeo = registerGeo(
    new THREE.ExtrudeGeometry(bShape, {
      depth: 0.012,
      bevelEnabled: true,
      bevelThickness: 0.004,
      bevelSize: 0.004,
      bevelSegments: 1,
    })
  );
  bGeo.translate(0, 0, -0.006);
  const blade = new THREE.Mesh(bGeo, mats.bladeShadow);
  blade.position.y = 0.1;
  blade.castShadow = true;
  dagger.add(blade);

  // Subtle crimson vein core running up center of dagger
  const vein = new THREE.Mesh(
    registerGeo(new THREE.BoxGeometry(0.009, 0.34, 0.022)),
    mats.crimsonAccent
  );
  vein.position.y = 0.31;
  dagger.add(vein);

  return dagger;
}

function buildHeadAndHair(
  mats: GameMaterialLibrary,
  registerGeo: <T extends THREE.BufferGeometry>(g: T) => T
): THREE.Group {
  const head = new THREE.Group();

  // Neck with muscular taper
  const neck = new THREE.Mesh(
    registerGeo(new THREE.CylinderGeometry(0.068, 0.082, 0.14, 10)),
    mats.skinWarm
  );
  neck.position.y = 0.05;
  neck.castShadow = true;
  head.add(neck);

  // Sculpted cranium (slightly elongated oval, not a round toy sphere)
  const cranium = new THREE.Mesh(
    registerGeo(new THREE.SphereGeometry(0.118, 14, 12)),
    mats.skinWarm
  );
  cranium.position.set(0, 0.215, -0.004);
  cranium.scale.set(0.88, 1.06, 0.96);
  cranium.castShadow = true;
  head.add(cranium);

  // Angular jawline / chin block blended smoothly under cheekbones
  const jaw = new THREE.Mesh(
    registerGeo(new THREE.CylinderGeometry(0.095, 0.056, 0.11, 6)),
    mats.skinWarm
  );
  jaw.position.set(0, 0.145, 0.022);
  jaw.scale.set(0.98, 1.0, 1.05);
  jaw.rotation.y = Math.PI / 6;
  head.add(jaw);

  // Nose bridge
  const nose = new THREE.Mesh(
    registerGeo(new THREE.BoxGeometry(0.024, 0.056, 0.036)),
    mats.skinWarm
  );
  nose.position.set(0, 0.195, 0.114);
  nose.rotation.x = -0.22;
  head.add(nose);

  // Strong brow ridge for dark-fantasy warrior expression
  const brow = new THREE.Mesh(
    registerGeo(new THREE.BoxGeometry(0.132, 0.022, 0.04)),
    mats.skinWarm
  );
  brow.position.set(0, 0.232, 0.098);
  head.add(brow);

  // Dark recessed eyebrows + subtle glowing pale-amber eyes
  const browLineGeo = registerGeo(new THREE.BoxGeometry(0.044, 0.01, 0.018));
  const eyeGeo = registerGeo(new THREE.BoxGeometry(0.026, 0.012, 0.014));
  for (const side of [-1, 1]) {
    const eyebrow = new THREE.Mesh(browLineGeo, mats.hairDark);
    eyebrow.position.set(side * 0.038, 0.226, 0.114);
    eyebrow.rotation.z = side * -0.18;
    head.add(eyebrow);

    const eye = new THREE.Mesh(eyeGeo, mats.eyeGlow);
    eye.position.set(side * 0.036, 0.209, 0.11);
    head.add(eye);
  }

  // Faint crimson war-scar line across left cheek (original character accent)
  const scar = new THREE.Mesh(
    registerGeo(new THREE.BoxGeometry(0.009, 0.052, 0.012)),
    mats.crimsonAccent
  );
  scar.position.set(-0.048, 0.175, 0.096);
  scar.rotation.z = 0.26;
  head.add(scar);

  // Subtle sculpted ears
  const earGeo = registerGeo(new THREE.BoxGeometry(0.022, 0.048, 0.032));
  for (const side of [-1, 1]) {
    const ear = new THREE.Mesh(earGeo, mats.skinWarm);
    ear.position.set(side * 0.104, 0.202, -0.006);
    head.add(ear);
  }

  // Messy medium-length dark hair — sculpted layered flowing strands hugging skull & nape
  const hairCap = new THREE.Mesh(
    registerGeo(new THREE.SphereGeometry(0.128, 14, 12, 0, Math.PI * 2, 0, Math.PI * 0.66)),
    mats.hairDark
  );
  hairCap.position.set(0, 0.228, -0.016);
  hairCap.scale.set(0.96, 1.06, 1.08);
  hairCap.castShadow = true;
  head.add(hairCap);

  const lockGeo = registerGeo(new THREE.ConeGeometry(0.048, 0.17, 6));
  const lockDefs: Array<{ pos: [number, number, number]; rot: [number, number, number]; s: [number, number, number] }> = [
    // Swept dark bangs framing forehead naturally
    { pos: [-0.042, 0.268, 0.088], rot: [2.45, 0.18, 0.32], s: [1.15, 0.95, 0.72] },
    { pos: [0.032, 0.272, 0.092], rot: [2.52, -0.15, -0.25], s: [1.12, 0.92, 0.7] },
    // Side locks framing temples & cheekbones
    { pos: [-0.096, 0.21, 0.032], rot: [2.98, 0.2, 0.16], s: [1.05, 1.32, 0.72] },
    { pos: [0.096, 0.214, 0.028], rot: [2.95, -0.18, -0.16], s: [1.05, 1.28, 0.72] },
    // Layered crown mass swept backward
    { pos: [0, 0.312, -0.032], rot: [-1.72, 0, 0.06], s: [1.75, 1.28, 0.86] },
    { pos: [-0.062, 0.298, -0.048], rot: [-1.85, 0.24, 0.12], s: [1.35, 1.15, 0.82] },
    { pos: [0.062, 0.298, -0.048], rot: [-1.82, -0.22, -0.12], s: [1.35, 1.15, 0.82] },
    // Medium-length back mane resting over gorget collar
    { pos: [0, 0.145, -0.105], rot: [-2.96, 0, 0], s: [1.65, 1.55, 0.92] },
    { pos: [-0.072, 0.148, -0.088], rot: [-2.94, 0.25, 0.12], s: [1.35, 1.48, 0.86] },
    { pos: [0.072, 0.148, -0.088], rot: [-2.94, -0.25, -0.12], s: [1.35, 1.48, 0.86] },
  ];
  for (const ld of lockDefs) {
    const lock = new THREE.Mesh(lockGeo, mats.hairDark);
    lock.position.set(...ld.pos);
    lock.rotation.set(...ld.rot);
    lock.scale.set(...ld.s);
    lock.castShadow = true;
    head.add(lock);
  }

  return head;
}

function buildShadowEcho(
  mats: GameMaterialLibrary,
  registerGeo: <T extends THREE.BufferGeometry>(g: T) => T
): THREE.Group {
  const echo = new THREE.Group();
  const body = new THREE.Mesh(
    registerGeo(new THREE.CylinderGeometry(0.18, 0.26, 0.82, 8)),
    mats.shadowEcho
  );
  body.position.y = 1.08;
  echo.add(body);

  const head = new THREE.Mesh(
    registerGeo(new THREE.SphereGeometry(0.125, 10, 8)),
    mats.shadowEcho
  );
  head.position.y = 1.68;
  head.scale.set(0.9, 1.1, 0.9);
  echo.add(head);

  const legGeo = registerGeo(new THREE.CylinderGeometry(0.068, 0.052, 0.72, 6));
  const lLeg = new THREE.Mesh(legGeo, mats.shadowEcho);
  lLeg.position.set(-0.11, 0.38, 0.05);
  echo.add(lLeg);
  const rLeg = new THREE.Mesh(legGeo, mats.shadowEcho);
  rLeg.position.set(0.11, 0.38, -0.05);
  echo.add(rLeg);

  const armGeo = registerGeo(new THREE.CylinderGeometry(0.055, 0.04, 0.62, 6));
  const lArm = new THREE.Mesh(armGeo, mats.shadowEcho);
  lArm.position.set(-0.3, 1.18, 0.06);
  lArm.rotation.z = 0.25;
  echo.add(lArm);
  const rArm = new THREE.Mesh(armGeo, mats.shadowEcho);
  rArm.position.set(0.3, 1.18, -0.04);
  rArm.rotation.z = -0.25;
  echo.add(rArm);

  // Ghostly trailing cloak wedge
  const tail = new THREE.Mesh(
    registerGeo(new THREE.ConeGeometry(0.24, 0.75, 5)),
    mats.shadowEcho
  );
  tail.position.set(0, 1.24, -0.22);
  tail.rotation.x = -0.45;
  echo.add(tail);

  // Subtle crimson eye glints in the living shadow
  const eyeGeo = registerGeo(new THREE.BoxGeometry(0.025, 0.01, 0.012));
  const eyeMat = new THREE.MeshBasicMaterial({
    color: 0xd83232,
    transparent: true,
    opacity: 0.7,
    depthWrite: false,
  });
  for (const s of [-1, 1]) {
    const e = new THREE.Mesh(eyeGeo, eyeMat);
    e.position.set(s * 0.036, 1.69, 0.11);
    echo.add(e);
  }

  return echo;
}

export function buildKaelVeyron(mats: GameMaterialLibrary): KaelRig {
  const root = new THREE.Group();
  const geos: THREE.BufferGeometry[] = [];
  const registerGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geos.push(g);
    return g;
  };

  // Grounded soft contact shadow disc beneath Kael
  const contactShadow = new THREE.Mesh(
    registerGeo(new THREE.CircleGeometry(0.76, 20)),
    mats.contactShadow
  );
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.y = 0.02;
  root.add(contactShadow);

  // Signature living shadow that drifts slightly ahead of Kael's body
  const shadowEcho = buildShadowEcho(mats, registerGeo);
  shadowEcho.position.set(0.06, 0, 0.28);
  root.add(shadowEcho);

  // Body pivot for squash-and-stretch on jump/land
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const hips = new THREE.Group();
  hips.position.y = 0.94;
  bodyPivot.add(hips);

  // Pelvis / armored belt core
  const pelvis = new THREE.Mesh(
    registerGeo(new THREE.CylinderGeometry(0.19, 0.16, 0.22, 10)),
    mats.undercloth
  );
  pelvis.scale.set(1.08, 1.0, 0.8);
  pelvis.castShadow = true;
  hips.add(pelvis);

  // Heavy royal leather belt + bronze buckle
  const belt = new THREE.Mesh(
    registerGeo(new THREE.BoxGeometry(0.39, 0.085, 0.29)),
    mats.leatherDark
  );
  belt.position.y = 0.07;
  belt.castShadow = true;
  hips.add(belt);

  const buckle = new THREE.Mesh(
    registerGeo(new THREE.BoxGeometry(0.11, 0.095, 0.05)),
    mats.royalArmorTrim
  );
  buckle.position.set(0, 0.07, 0.145);
  hips.add(buckle);

  // Armored hip tassets (layered royal skirts)
  const tassetGeo = registerGeo(new THREE.BoxGeometry(0.18, 0.34, 0.045));
  for (const side of [-1, 1]) {
    const tasset = new THREE.Mesh(tassetGeo, mats.royalArmor);
    tasset.position.set(side * 0.195, -0.1, 0.02);
    tasset.rotation.z = side * -0.18;
    tasset.castShadow = true;
    hips.add(tasset);

    const trim = new THREE.Mesh(
      registerGeo(new THREE.BoxGeometry(0.185, 0.04, 0.05)),
      mats.royalArmorTrim
    );
    trim.position.set(0, -0.15, 0);
    tasset.add(trim);
  }

  // Torn crimson royal front & back sash drapes
  const sashGeo = registerGeo(new THREE.BoxGeometry(0.145, 0.44, 0.024));
  const frontSash = new THREE.Mesh(sashGeo, mats.crimsonScarf);
  frontSash.position.set(0, -0.2, 0.145);
  frontSash.rotation.x = 0.06;
  frontSash.castShadow = true;
  hips.add(frontSash);

  const backSash = new THREE.Mesh(
    registerGeo(new THREE.BoxGeometry(0.24, 0.56, 0.026)),
    mats.crimsonScarf
  );
  backSash.position.set(0, -0.25, -0.148);
  backSash.rotation.x = -0.12;
  backSash.castShadow = true;
  hips.add(backSash);

  // Torso (lean-muscular V-taper armored cuirass)
  const torso = new THREE.Group();
  torso.position.y = 0.1;
  hips.add(torso);

  const waistCore = new THREE.Mesh(
    registerGeo(new THREE.CylinderGeometry(0.2, 0.16, 0.28, 10)),
    mats.undercloth
  );
  waistCore.position.y = 0.14;
  waistCore.scale.set(1.08, 1, 0.78);
  waistCore.castShadow = true;
  torso.add(waistCore);

  // Layered blackened royal steel chestplate (beveled extrusion)
  const chestShape = new THREE.Shape();
  chestShape.moveTo(-0.18, 0);
  chestShape.lineTo(0.18, 0);
  chestShape.lineTo(0.26, 0.26);
  chestShape.lineTo(0.22, 0.44);
  chestShape.lineTo(0.08, 0.46);
  chestShape.lineTo(0, 0.41);
  chestShape.lineTo(-0.08, 0.46);
  chestShape.lineTo(-0.22, 0.44);
  chestShape.lineTo(-0.26, 0.26);
  chestShape.closePath();

  const chestGeo = registerGeo(
    new THREE.ExtrudeGeometry(chestShape, {
      depth: 0.23,
      bevelEnabled: true,
      bevelThickness: 0.035,
      bevelSize: 0.025,
      bevelSegments: 2,
    })
  );
  chestGeo.translate(0, 0, -0.115);
  const cuirass = new THREE.Mesh(chestGeo, mats.royalArmor);
  cuirass.position.y = 0.09;
  cuirass.castShadow = true;
  torso.add(cuirass);

  // Crimson sternum royal crest & bronze collar trim
  const chestCrest = new THREE.Mesh(
    registerGeo(new THREE.OctahedronGeometry(0.055, 0)),
    mats.crimsonAccent
  );
  chestCrest.scale.set(0.75, 1.85, 0.55);
  chestCrest.position.set(0, 0.36, 0.155);
  torso.add(chestCrest);

  const chestBand = new THREE.Mesh(
    registerGeo(new THREE.BoxGeometry(0.46, 0.035, 0.28)),
    mats.royalArmorTrim
  );
  chestBand.position.set(0, 0.48, 0);
  torso.add(chestBand);

  // Back spinal plate ridge
  const backRidge = new THREE.Mesh(
    registerGeo(new THREE.BoxGeometry(0.11, 0.38, 0.06)),
    mats.royalArmorTrim
  );
  backRidge.position.set(0, 0.32, -0.155);
  torso.add(backRidge);

  // High royal gorget collar
  const gorget = new THREE.Mesh(
    registerGeo(new THREE.CylinderGeometry(0.13, 0.155, 0.095, 10)),
    mats.royalArmor
  );
  gorget.position.set(0, 0.545, 0);
  gorget.castShadow = true;
  torso.add(gorget);

  // Sculpted head + messy medium-length dark hair
  const head = buildHeadAndHair(mats, registerGeo);
  head.position.set(0, 0.56, 0.01);
  torso.add(head);

  // Wrapped crimson neck scarf ring
  const scarfCollar = new THREE.Mesh(
    registerGeo(new THREE.TorusGeometry(0.142, 0.052, 8, 16)),
    mats.crimsonScarf
  );
  scarfCollar.rotation.x = Math.PI / 2;
  scarfCollar.position.set(0, 0.535, -0.01);
  scarfCollar.castShadow = true;
  torso.add(scarfCollar);

  // Smooth continuous vertex-animated torn crimson scarf ribbon draped naturally over back
  const scarfGeo = registerGeo(new THREE.PlaneGeometry(0.28, 1.26, 4, 14));
  // Shift pivot to top collar edge & sculpt tapered ragged bottom edge
  const sPos = scarfGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < sPos.count; i++) {
    const x = sPos.getX(i);
    const yTop = sPos.getY(i) - 0.63; // 0 at collar, -1.26 at tip
    const t = Math.min(1, Math.max(0, -yTop / 1.26));
    // Slight flare near shoulder, weathered torn notch at bottom tip
    const widthScale = 0.82 + Math.sin(t * Math.PI * 0.85) * 0.28 - t * 0.26;
    const notch = t > 0.85 ? (Math.sin(x * 32.0) * 0.08 + 0.05) * ((t - 0.85) / 0.15) : 0;
    sPos.setXYZ(i, x * widthScale, yTop + notch, -0.155 - t * 0.16);
  }
  scarfGeo.computeVertexNormals();
  const scarfBasePos = new Float32Array(sPos.array as Float32Array);

  const scarfMesh = new THREE.Mesh(scarfGeo, mats.crimsonScarf);
  scarfMesh.position.set(-0.045, 0.54, -0.02);
  scarfMesh.castShadow = true;
  torso.add(scarfMesh);

  // RIGHT ARM — Blackened Royal Steel + Ashen Sabre
  const rightShoulder = new THREE.Group();
  rightShoulder.position.set(0.285, 0.45, 0);
  torso.add(rightShoulder);

  // Layered royal steel pauldron
  const rPauldron = new THREE.Mesh(
    registerGeo(new THREE.SphereGeometry(0.125, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.62)),
    mats.royalArmor
  );
  rPauldron.position.set(0.04, 0.02, 0);
  rPauldron.rotation.z = -0.35;
  rPauldron.castShadow = true;
  rightShoulder.add(rPauldron);

  const rPauldronTrim = new THREE.Mesh(
    registerGeo(new THREE.TorusGeometry(0.12, 0.018, 6, 14)),
    mats.royalArmorTrim
  );
  rPauldronTrim.rotation.x = Math.PI / 2;
  rPauldronTrim.rotation.y = 0.35;
  rPauldronTrim.position.set(0.04, -0.02, 0);
  rightShoulder.add(rPauldronTrim);

  const rUpperArm = new THREE.Mesh(
    registerGeo(new THREE.CylinderGeometry(0.068, 0.058, 0.28, 8)),
    mats.undercloth
  );
  rUpperArm.position.set(0.04, -0.14, 0);
  rUpperArm.castShadow = true;
  rightShoulder.add(rUpperArm);

  const rightElbow = new THREE.Group();
  rightElbow.position.set(0.04, -0.28, 0);
  rightShoulder.add(rightElbow);

  const rVambrace = new THREE.Mesh(
    registerGeo(new THREE.CylinderGeometry(0.058, 0.046, 0.27, 8)),
    mats.royalArmor
  );
  rVambrace.position.y = -0.135;
  rVambrace.castShadow = true;
  rightElbow.add(rVambrace);

  const rHand = new THREE.Mesh(
    registerGeo(new THREE.BoxGeometry(0.072, 0.088, 0.076)),
    mats.leatherDark
  );
  rHand.position.y = -0.295;
  rightElbow.add(rHand);

  // Regal curved sabre in right hand
  const sabre = buildRegalSabre(mats, registerGeo);
  sabre.position.set(0, -0.3, 0.04);
  sabre.rotation.x = Math.PI * 0.48;
  sabre.rotation.z = -0.08;
  rightElbow.add(sabre);

  // LEFT ARM — Corrupted Organic Shadow-Armoured Arm + Veyron Fang Dagger
  const leftShoulder = new THREE.Group();
  leftShoulder.position.set(-0.285, 0.45, 0);
  torso.add(leftShoulder);

  // Jagged corrupted obsidian pauldron carapace
  const lPauldron = new THREE.Mesh(
    registerGeo(new THREE.DodecahedronGeometry(0.132, 0)),
    mats.shadowCarapace
  );
  lPauldron.position.set(-0.045, 0.035, 0);
  lPauldron.scale.set(1.15, 0.9, 1.05);
  lPauldron.castShadow = true;
  leftShoulder.add(lPauldron);

  // Organic shoulder spines rising slightly
  for (let s = 0; s < 3; s++) {
    const spine = new THREE.Mesh(
      registerGeo(new THREE.ConeGeometry(0.028, 0.14 + s * 0.03, 5)),
      mats.shadowCarapace
    );
    spine.position.set(-0.06 - s * 0.035, 0.12 - s * 0.02, -0.02 + s * 0.025);
    spine.rotation.z = 0.55 + s * 0.2;
    leftShoulder.add(spine);
  }

  const lUpperArm = new THREE.Mesh(
    registerGeo(new THREE.CylinderGeometry(0.074, 0.062, 0.29, 8)),
    mats.shadowCarapace
  );
  lUpperArm.position.set(-0.04, -0.145, 0);
  lUpperArm.castShadow = true;
  leftShoulder.add(lUpperArm);

  const leftElbow = new THREE.Group();
  leftElbow.position.set(-0.04, -0.29, 0);
  leftShoulder.add(leftElbow);

  // Flared organic shadow forearm gauntlet with crimson vein glow
  const lGauntlet = new THREE.Mesh(
    registerGeo(new THREE.CylinderGeometry(0.072, 0.052, 0.28, 7)),
    mats.shadowCarapace
  );
  lGauntlet.position.y = -0.14;
  lGauntlet.castShadow = true;
  leftElbow.add(lGauntlet);

  const lFin = new THREE.Mesh(
    registerGeo(new THREE.ConeGeometry(0.026, 0.18, 4)),
    mats.shadowCarapace
  );
  lFin.position.set(-0.07, -0.08, -0.03);
  lFin.rotation.z = 0.85;
  leftElbow.add(lFin);

  const lHand = new THREE.Mesh(
    registerGeo(new THREE.BoxGeometry(0.076, 0.095, 0.08)),
    mats.shadowCarapace
  );
  lHand.position.y = -0.3;
  leftElbow.add(lHand);

  // Serrated obsidian shadow dagger in left hand (reverse-grip adventurer style)
  const dagger = buildShadowDagger(mats, registerGeo);
  dagger.position.set(0, -0.31, 0.035);
  dagger.rotation.x = -Math.PI * 0.52;
  dagger.rotation.y = 0.2;
  leftElbow.add(dagger);

  // LEGS — Athletic thighs, knee cops, armored greaves & sculpted boots
  const makeLeg = (side: number) => {
    const hip = new THREE.Group();
    hip.position.set(side * 0.125, -0.05, 0);
    hips.add(hip);

    const thigh = new THREE.Mesh(
      registerGeo(new THREE.CylinderGeometry(0.088, 0.07, 0.43, 8)),
      mats.undercloth
    );
    thigh.position.y = -0.21;
    thigh.castShadow = true;
    hip.add(thigh);

    // Armored cuisse strap on outer thigh
    const thighPlate = new THREE.Mesh(
      registerGeo(new THREE.BoxGeometry(0.055, 0.26, 0.11)),
      mats.leatherDark
    );
    thighPlate.position.set(side * 0.068, -0.18, 0);
    hip.add(thighPlate);

    const knee = new THREE.Group();
    knee.position.set(0, -0.42, 0);
    hip.add(knee);

    // Knee cop armor plate
    const kneeCap = new THREE.Mesh(
      registerGeo(new THREE.DodecahedronGeometry(0.062, 0)),
      mats.royalArmorTrim
    );
    kneeCap.position.set(0, 0, 0.048);
    kneeCap.scale.set(0.95, 1.05, 0.65);
    knee.add(kneeCap);

    // Steel greave shin guard
    const shin = new THREE.Mesh(
      registerGeo(new THREE.CylinderGeometry(0.068, 0.054, 0.39, 8)),
      mats.royalArmor
    );
    shin.position.y = -0.195;
    shin.castShadow = true;
    knee.add(shin);

    // Sculpted royal boot
    const bootFoot = new THREE.Mesh(
      registerGeo(new THREE.BoxGeometry(0.112, 0.092, 0.245)),
      mats.leatherDark
    );
    bootFoot.position.set(0, -0.42, 0.045);
    bootFoot.castShadow = true;
    knee.add(bootFoot);

    const bootToe = new THREE.Mesh(
      registerGeo(new THREE.BoxGeometry(0.098, 0.062, 0.075)),
      mats.royalArmor
    );
    bootToe.position.set(0, -0.435, 0.145);
    knee.add(bootToe);

    return { hip, knee };
  };

  const leftLeg = makeLeg(-1);
  const rightLeg = makeLeg(1);
  const leftHip = leftLeg.hip;
  const leftKnee = leftLeg.knee;
  const rightHip = rightLeg.hip;
  const rightKnee = rightLeg.knee;

  // Subtle smoothed wind & scarf motion state
  let scarfDrift = 0;

  const updateAnimation = (state: PlayerState, time: number, dt: number) => {
    const speedRatio = Math.min(1, state.moveSpeed / 7.25);
    const isMoving = state.grounded && state.moveSpeed > 0.25;
    const isRunning = state.grounded && state.moveSpeed > 4.6;
    const phase = state.gaitPhase;

    // Ground contact shadow fades and shrinks subtly when jumping high
    const alt = Math.max(0, state.y - state.groundY);
    const shadowScale = Math.max(0.45, 1 - alt * 0.22);
    contactShadow.position.y = -alt + 0.02;
    contactShadow.scale.setScalar(shadowScale);
    mats.contactShadow.opacity = Math.max(0.18, 0.62 - alt * 0.2);

    // Squash & stretch anchored at boots
    const sy = Math.max(0.76, Math.min(1.24, state.squashY));
    const sxz = 1 / Math.sqrt(sy);
    bodyPivot.scale.set(sxz, sy, sxz);

    if (!state.grounded) {
      // Airborne jumping / falling pose
      const rising = state.vy > 0;
      hips.position.y = 0.96;
      torso.rotation.x = rising ? 0.24 : 0.14;
      torso.rotation.y = 0;
      head.rotation.x = rising ? -0.14 : 0.1;

      leftHip.rotation.x = rising ? -0.68 : -0.35;
      leftKnee.rotation.x = rising ? 0.95 : 0.55;
      rightHip.rotation.x = rising ? 0.42 : 0.22;
      rightKnee.rotation.x = rising ? 0.55 : 0.4;

      rightShoulder.rotation.set(-0.55, 0, -0.35);
      rightElbow.rotation.set(-0.65, 0, 0);
      leftShoulder.rotation.set(0.45, 0, 0.42);
      leftElbow.rotation.set(-0.85, 0, 0);
    } else if (isMoving) {
      // Grounded walk / run cycle synced to distance traveled
      const strideAmp = isRunning ? 0.88 : 0.52;
      const kneeAmp = isRunning ? 1.15 : 0.68;
      const bobAmp = isRunning ? 0.068 : 0.032;

      hips.position.y = 0.94 + Math.abs(Math.sin(phase)) * bobAmp - (isRunning ? 0.04 : 0);
      torso.rotation.x = isRunning ? 0.28 : 0.11;
      torso.rotation.y = Math.sin(phase) * (isRunning ? 0.16 : 0.08);
      head.rotation.x = isRunning ? -0.18 : -0.05;
      head.rotation.y = -torso.rotation.y * 0.5;

      const sL = Math.sin(phase);
      const sR = Math.sin(phase + Math.PI);
      leftHip.rotation.x = -sL * strideAmp;
      leftKnee.rotation.x = Math.max(0.06, -Math.cos(phase) * kneeAmp * 0.55 + kneeAmp * 0.35);

      rightHip.rotation.x = -sR * strideAmp;
      rightKnee.rotation.x = Math.max(0.06, -Math.cos(phase + Math.PI) * kneeAmp * 0.55 + kneeAmp * 0.35);

      // Asymmetric warrior arm swing keeping blades clear of legs
      rightShoulder.rotation.set(sL * (isRunning ? 0.62 : 0.32) + 0.12, 0, -0.22);
      rightElbow.rotation.set(-0.42 - Math.max(0, -sL) * 0.3, 0, 0);

      leftShoulder.rotation.set(sR * (isRunning ? 0.55 : 0.28) - 0.1, 0, 0.26);
      leftElbow.rotation.set(-0.52 - Math.max(0, -sR) * 0.35, 0, 0);
    } else {
      // Intimidating heroic idle stance with steady breathing
      const breathe = Math.sin(time * 2.15);
      hips.position.y = 0.935 + breathe * 0.012;
      torso.rotation.x = 0.045 + breathe * 0.025;
      torso.rotation.y = -0.12 + Math.sin(time * 0.65) * 0.04;
      head.rotation.x = -0.03 - breathe * 0.015;
      head.rotation.y = 0.12 + Math.sin(time * 0.45) * 0.07;

      // Balanced athletic ready stance
      leftHip.rotation.x = -0.1;
      leftKnee.rotation.x = 0.16;
      rightHip.rotation.x = 0.08;
      rightKnee.rotation.x = 0.08;

      rightShoulder.rotation.set(0.18 + breathe * 0.03, 0, -0.2);
      rightElbow.rotation.set(-0.34, 0, 0);

      leftShoulder.rotation.set(-0.14 - breathe * 0.04, 0, 0.24);
      leftElbow.rotation.set(-0.48, 0, 0);
    }

    // Smooth continuous crimson scarf vertex wave reacting to velocity, jump, and wind
    scarfDrift += dt * (2.4 + speedRatio * 7.8);
    const posAttr = scarfMesh.geometry.attributes.position as THREE.BufferAttribute;
    const arr = posAttr.array as Float32Array;
    const count = posAttr.count;
    const airLift = state.grounded ? 0 : Math.max(-0.22, Math.min(0.42, -state.vy * 0.04));
    for (let i = 0; i < count; i++) {
      const ix = i * 3;
      const bx = scarfBasePos[ix];
      const by = scarfBasePos[ix + 1];
      const bz = scarfBasePos[ix + 2];
      const t = Math.min(1, Math.max(0, -by / 1.26));
      const t2 = t * t;

      // Billow backward behind Kael when running, droop softly while standing
      const backLift = t2 * (0.08 + speedRatio * 0.68 + airLift);
      const yLift = t2 * (speedRatio * 0.34 + airLift * 0.45);
      const waveZ = Math.sin(scarfDrift - t * 4.2 + bx * 2.5) * t * (0.055 + speedRatio * 0.11);
      const swayX = Math.cos(scarfDrift * 0.72 - t * 3.1) * t2 * (0.065 + speedRatio * 0.1);

      arr[ix] = bx + swayX;
      arr[ix + 1] = by + yLift;
      arr[ix + 2] = bz - backLift + waveZ;
    }
    posAttr.needsUpdate = true;
    scarfMesh.geometry.computeVertexNormals();

    // SIGNATURE DETAIL: Living shadow moves subtly ahead of Kael's physical body
    const restless = Math.sin(time * 1.4) * 0.08 + Math.sin(time * 3.1) * 0.03;
    const aheadDist = 0.24 + speedRatio * 0.46 + Math.max(0, restless);
    shadowEcho.position.set(
      Math.sin(time * 1.6) * 0.06,
      0.01 - alt * 0.15,
      aheadDist
    );
    shadowEcho.rotation.x = state.grounded ? speedRatio * 0.18 : 0.12;
    mats.shadowEcho.opacity = 0.22 + speedRatio * 0.18 + Math.abs(Math.sin(time * 2.1)) * 0.05;
  };

  return {
    root,
    bodyPivot,
    hips,
    torso,
    head,
    leftShoulder,
    leftElbow,
    rightShoulder,
    rightElbow,
    leftHip: leftLeg.hip,
    leftKnee: leftLeg.knee,
    rightHip: rightLeg.hip,
    rightKnee: rightLeg.knee,
    scarfMesh,
    scarfBasePos,
    shadowEcho,
    contactShadow,
    updateAnimation,
    dispose: () => {
      for (const g of geos) g.dispose();
    },
  };
}
