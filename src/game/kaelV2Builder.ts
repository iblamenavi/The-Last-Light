import * as THREE from 'three';
import type { ProceduralTextureSet } from './textures';
import {
  type KaelV2Expression,
  type KaelV2ExpressionParams,
  type KaelV2Pose,
  type KaelV2PoseSample,
  lerpKaelV2Expression,
  lerpKaelV2Pose,
  sampleKaelV2Expression,
  sampleKaelV2Pose,
} from './kaelV2Poses';

export interface KaelV2Joints {
  hips: THREE.Group;
  spine: THREE.Group;
  chest: THREE.Group;
  neck: THREE.Group;
  head: THREE.Group;
  leftClavicle: THREE.Group;
  leftShoulder: THREE.Group;
  leftElbow: THREE.Group;
  leftWrist: THREE.Group;
  rightClavicle: THREE.Group;
  rightShoulder: THREE.Group;
  rightElbow: THREE.Group;
  rightWrist: THREE.Group;
  leftHip: THREE.Group;
  leftKnee: THREE.Group;
  leftAnkle: THREE.Group;
  rightHip: THREE.Group;
  rightKnee: THREE.Group;
  rightAnkle: THREE.Group;
  chainPivot: THREE.Group;
  scarfAnchor: THREE.Group;
}

export interface KaelV2Rig {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  joints: KaelV2Joints;
  shadowEcho: THREE.Group;
  getPose: () => KaelV2Pose;
  setPose: (pose: KaelV2Pose, instant?: boolean) => void;
  getExpression: () => KaelV2Expression;
  setExpression: (expr: KaelV2Expression, instant?: boolean) => void;
  updateAnimation: (time: number, dt: number) => void;
  getJointNames: () => string[];
  getStats: () => { meshes: number; triangles: number };
  dispose: () => void;
}

interface V2Materials {
  skin: THREE.MeshStandardMaterial;
  skinShadow: THREE.MeshStandardMaterial;
  lip: THREE.MeshStandardMaterial;
  scar: THREE.MeshStandardMaterial;
  sclera: THREE.MeshStandardMaterial;
  iris: THREE.MeshStandardMaterial;
  pupil: THREE.MeshBasicMaterial;
  catchlight: THREE.MeshBasicMaterial;
  lash: THREE.MeshStandardMaterial;
  hair: THREE.MeshStandardMaterial;
  hairHighlight: THREE.MeshStandardMaterial;
  armorDark: THREE.MeshStandardMaterial;
  armorEdge: THREE.MeshStandardMaterial;
  bronze: THREE.MeshStandardMaterial;
  undercloth: THREE.MeshStandardMaterial;
  leather: THREE.MeshStandardMaterial;
  crimsonCloth: THREE.MeshStandardMaterial;
  crimsonGlow: THREE.MeshStandardMaterial;
  obsidianArm: THREE.MeshStandardMaterial;
  obsidianSpine: THREE.MeshStandardMaterial;
  veinGlow: THREE.MeshStandardMaterial;
  bladeSteel: THREE.MeshStandardMaterial;
  bladeEdge: THREE.MeshStandardMaterial;
  bladeShadow: THREE.MeshStandardMaterial;
  chainMetal: THREE.MeshStandardMaterial;
  echoMat: THREE.MeshBasicMaterial;
  dispose: () => void;
}

function createV2Materials(tex: ProceduralTextureSet): V2Materials {
  const skin = new THREE.MeshStandardMaterial({
    color: 0xc29379,
    roughness: 0.6,
    metalness: 0.0,
  });
  const skinShadow = new THREE.MeshStandardMaterial({
    color: 0x94644e,
    roughness: 0.68,
    metalness: 0.0,
  });
  const lip = new THREE.MeshStandardMaterial({
    color: 0x7c4842,
    roughness: 0.56,
    metalness: 0.0,
  });
  const scar = new THREE.MeshStandardMaterial({
    color: 0x87453f,
    roughness: 0.72,
    metalness: 0.0,
  });
  const sclera = new THREE.MeshStandardMaterial({
    color: 0xebe6de,
    roughness: 0.25,
    metalness: 0.0,
  });
  const iris = new THREE.MeshStandardMaterial({
    color: 0xd99b38,
    emissive: 0x5c3408,
    emissiveIntensity: 0.55,
    roughness: 0.18,
    metalness: 0.08,
  });
  const pupil = new THREE.MeshBasicMaterial({ color: 0x09080b });
  const catchlight = new THREE.MeshBasicMaterial({ color: 0xfff8ec });
  const lash = new THREE.MeshStandardMaterial({ color: 0x151116, roughness: 0.78 });
  const hair = new THREE.MeshStandardMaterial({
    color: 0x18141d,
    roughness: 0.54,
    metalness: 0.12,
  });
  const hairHighlight = new THREE.MeshStandardMaterial({
    color: 0x2a2333,
    roughness: 0.48,
    metalness: 0.18,
  });
  // Rich satin blackened royal steel (readable bevels, NOT pitch black or bright chrome)
  const armorDark = new THREE.MeshStandardMaterial({
    color: 0x3b4250,
    map: tex.armorAlbedo,
    bumpMap: tex.armorBump,
    bumpScale: 0.036,
    roughness: 0.44,
    metalness: 0.68,
  });
  const armorEdge = new THREE.MeshStandardMaterial({
    color: 0x5e6778,
    roughness: 0.34,
    metalness: 0.78,
  });
  const bronze = new THREE.MeshStandardMaterial({
    color: 0xb0864c,
    roughness: 0.34,
    metalness: 0.82,
  });
  const undercloth = new THREE.MeshStandardMaterial({
    color: 0x21242f,
    bumpMap: tex.clothBump,
    bumpScale: 0.018,
    roughness: 0.9,
    metalness: 0.02,
  });
  const leather = new THREE.MeshStandardMaterial({
    color: 0x33221a,
    roughness: 0.72,
    metalness: 0.05,
  });
  const crimsonCloth = new THREE.MeshStandardMaterial({
    color: 0x9c222a,
    map: tex.clothAlbedo,
    bumpMap: tex.clothBump,
    bumpScale: 0.038,
    roughness: 0.86,
    metalness: 0.02,
    side: THREE.DoubleSide,
  });
  const crimsonGlow = new THREE.MeshStandardMaterial({
    color: 0xc22730,
    emissive: 0x731017,
    emissiveIntensity: 0.92,
    roughness: 0.34,
    metalness: 0.2,
  });
  const obsidianArm = new THREE.MeshStandardMaterial({
    color: 0x251d2a,
    map: tex.shadowArmAlbedo,
    emissiveMap: tex.shadowArmEmissive,
    emissive: 0xff3b2f,
    emissiveIntensity: 0.95,
    roughness: 0.4,
    metalness: 0.46,
  });
  const obsidianSpine = new THREE.MeshStandardMaterial({
    color: 0x1d1624,
    roughness: 0.32,
    metalness: 0.62,
  });
  const veinGlow = new THREE.MeshStandardMaterial({
    color: 0xd92f29,
    emissive: 0xff2c24,
    emissiveIntensity: 1.15,
    roughness: 0.32,
    metalness: 0.1,
  });
  const bladeSteel = new THREE.MeshStandardMaterial({
    color: 0xaab4c6,
    roughness: 0.22,
    metalness: 0.9,
  });
  const bladeEdge = new THREE.MeshStandardMaterial({
    color: 0xdce4f2,
    roughness: 0.14,
    metalness: 0.95,
  });
  // Deep dark obsidian blade so glowing crimson core vein pops vividly
  const bladeShadow = new THREE.MeshStandardMaterial({
    color: 0x17121d,
    emissive: 0x450b12,
    emissiveIntensity: 0.2,
    roughness: 0.24,
    metalness: 0.82,
  });
  const chainMetal = new THREE.MeshStandardMaterial({
    color: 0x3b3845,
    roughness: 0.38,
    metalness: 0.8,
  });
  const echoMat = new THREE.MeshBasicMaterial({
    color: 0x09070f,
    transparent: true,
    opacity: 0.12,
    depthWrite: false,
  });

  const all: THREE.Material[] = [
    skin, skinShadow, lip, scar, sclera, iris, pupil, catchlight, lash,
    hair, hairHighlight, armorDark, armorEdge, bronze, undercloth, leather,
    crimsonCloth, crimsonGlow, obsidianArm, obsidianSpine, veinGlow,
    bladeSteel, bladeEdge, bladeShadow, chainMetal, echoMat,
  ];

  return {
    skin, skinShadow, lip, scar, sclera, iris, pupil, catchlight, lash,
    hair, hairHighlight, armorDark, armorEdge, bronze, undercloth, leather,
    crimsonCloth, crimsonGlow, obsidianArm, obsidianSpine, veinGlow,
    bladeSteel, bladeEdge, bladeShadow, chainMetal, echoMat,
    dispose: () => {
      for (const m of all) m.dispose();
    },
  };
}

/**
 * Builds a closed, smoothly tapered curved hair lock with pinched root & sharp tip
 * so ZERO open hollow tubes can ever appear from any camera angle.
 */
function createHairLockGeo(
  points: THREE.Vector3[],
  baseWidth: number,
  baseThick: number,
  segments = 8
): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(points);
  const geo = new THREE.BufferGeometry();
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const upRef = new THREE.Vector3(0, 1, 0);
  const radialSegs = 6;

  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const p = curve.getPoint(t);
    const tangent = curve.getTangent(t).normalize();
    let side = new THREE.Vector3().crossVectors(tangent, upRef);
    if (side.lengthSq() < 0.001) {
      side = new THREE.Vector3(1, 0, 0);
    } else {
      side.normalize();
    }
    const normal = new THREE.Vector3().crossVectors(side, tangent).normalize();

    // Closed pinched root (t=0), lush mid-body, razor-tapered tip (t=1)
    let taper: number;
    if (i === 0 || i === segments) {
      taper = 0.02;
    } else if (t < 0.25) {
      taper = Math.sin((t / 0.25) * (Math.PI / 2)) * 1.0;
    } else {
      taper = Math.pow(1 - (t - 0.25) / 0.75, 0.92);
    }
    const w = baseWidth * Math.max(0.015, taper);
    const th = baseThick * Math.max(0.015, taper);

    for (let r = 0; r < radialSegs; r++) {
      const ang = (r / radialSegs) * Math.PI * 2;
      const sx = Math.cos(ang) * w;
      const sy = Math.sin(ang) * th;
      const v = p.clone().addScaledVector(side, sx).addScaledVector(normal, sy);
      positions.push(v.x, v.y, v.z);
      uvs.push(r / radialSegs, t);
    }
  }

  for (let i = 0; i < segments; i++) {
    for (let r = 0; r < radialSegs; r++) {
      const a = i * radialSegs + r;
      const b = i * radialSegs + ((r + 1) % radialSegs);
      const c = (i + 1) * radialSegs + ((r + 1) % radialSegs);
      const d = (i + 1) * radialSegs + r;
      indices.push(a, b, c, a, c, d);
    }
  }

  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a torn, tapered multi-segment scarf ribbon with ragged forked tip.
 */
function createScarfTailGeo(
  widthTop: number,
  widthBot: number,
  length: number,
  segX: number,
  segY: number,
  notchDepth: number
): THREE.BufferGeometry {
  const geo = new THREE.PlaneGeometry(1, 1, segX, segY);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const ux = pos.getX(i);
    const vy = 0.5 - pos.getY(i);
    const w = THREE.MathUtils.lerp(widthTop, widthBot, Math.pow(vy, 0.8));
    let yOff = vy * length;
    if (vy > 0.72) {
      const tipBlend = (vy - 0.72) / 0.28;
      const centerV = Math.max(0, 1 - Math.abs(ux) * 4.2);
      const jag = Math.sin(ux * 19.0) * 0.03;
      yOff -= tipBlend * (centerV * notchDepth + jag);
    }
    const zCurve = -0.045 * Math.sin(vy * Math.PI * 0.9) - vy * 0.055;
    pos.setXYZ(i, ux * w, -yOff, zCurve);
  }
  geo.computeVertexNormals();
  return geo;
}

function buildSculptedHead(
  mats: V2Materials,
  reg: <T extends THREE.BufferGeometry>(g: T) => T
): THREE.Group {
  const head = new THREE.Group();
  head.name = 'head_visual';

  // Sculpted stylized cranium + strong angular jawline/chin
  const skullGeo = reg(new THREE.SphereGeometry(0.112, 26, 22));
  const sp = skullGeo.attributes.position;
  for (let i = 0; i < sp.count; i++) {
    let x = sp.getX(i);
    let y = sp.getY(i);
    let z = sp.getZ(i);

    y *= 1.19;
    if (y > 0.02 && Math.abs(x) > 0.06) {
      x *= 0.94;
    }
    if (y < -0.01) {
      const jawT = THREE.MathUtils.clamp((-y - 0.01) / 0.125, 0, 1);
      x *= 1 - jawT * 0.44;
      if (z > 0) {
        z += jawT * 0.024 * (1 - Math.min(1, Math.abs(x) / 0.075));
      } else {
        z *= 1 - jawT * 0.24;
      }
    }
    if (y > -0.02 && y < 0.03 && z > 0.04) {
      const cheekMask = Math.exp(-Math.pow((Math.abs(x) - 0.055) / 0.028, 2));
      z += cheekMask * 0.012;
    }
    if (y > 0.028 && y < 0.055 && z > 0.072) {
      z += 0.01 * Math.exp(-Math.pow(x / 0.068, 2));
    }
    if (y > -0.002 && y < 0.032 && z > 0.065 && Math.abs(x) > 0.014 && Math.abs(x) < 0.062) {
      z -= 0.015;
    }
    if (z < -0.03 && y > -0.02) {
      z *= 1.09;
    }

    sp.setXYZ(i, x, y + 0.032, z);
  }
  skullGeo.computeVertexNormals();
  const faceMesh = new THREE.Mesh(skullGeo, mats.skin);
  faceMesh.castShadow = true;
  faceMesh.receiveShadow = true;
  head.add(faceMesh);

  // Sculpted ears
  for (const side of [-1, 1]) {
    const ear = new THREE.Mesh(reg(new THREE.SphereGeometry(0.023, 10, 10)), mats.skinShadow);
    ear.scale.set(0.45, 1.32, 0.78);
    ear.position.set(side * 0.1, 0.034, -0.01);
    ear.rotation.set(0.1, side * -0.32, side * -0.14);
    head.add(ear);
  }

  // Sculpted nose bridge + tip + nostrils
  const bridge = new THREE.Mesh(reg(new THREE.BoxGeometry(0.019, 0.052, 0.032)), mats.skin);
  bridge.position.set(0, 0.028, 0.106);
  bridge.rotation.x = -0.24;
  head.add(bridge);

  const noseTip = new THREE.Mesh(reg(new THREE.SphereGeometry(0.0145, 10, 8)), mats.skin);
  noseTip.scale.set(1.05, 0.68, 1.15);
  noseTip.position.set(0, 0.006, 0.121);
  head.add(noseTip);

  for (const s of [-1, 1]) {
    const nostril = new THREE.Mesh(reg(new THREE.SphereGeometry(0.0052, 6, 6)), mats.skinShadow);
    nostril.position.set(s * 0.0085, 0.0, 0.116);
    head.add(nostril);
  }

  // Expressive sharp hooded eyes + confident predatory amber irises
  for (const side of [-1, 1]) {
    const eyeGroup = new THREE.Group();
    eyeGroup.position.set(side * 0.036, 0.048, 0.094);
    eyeGroup.rotation.y = side * 0.16;

    const sclera = new THREE.Mesh(reg(new THREE.SphereGeometry(0.019, 12, 10)), mats.sclera);
    sclera.scale.set(1.2, 0.56, 0.65);
    eyeGroup.add(sclera);

    const iris = new THREE.Mesh(reg(new THREE.CylinderGeometry(0.0086, 0.0086, 0.0042, 12)), mats.iris);
    iris.rotation.x = Math.PI / 2;
    iris.position.set(-side * 0.001, -0.0005, 0.0112);
    eyeGroup.add(iris);

    const pupil = new THREE.Mesh(reg(new THREE.CylinderGeometry(0.0044, 0.0044, 0.0048, 10)), mats.pupil);
    pupil.rotation.x = Math.PI / 2;
    pupil.position.set(-side * 0.001, -0.0005, 0.0119);
    eyeGroup.add(pupil);

    const glint = new THREE.Mesh(reg(new THREE.SphereGeometry(0.0022, 6, 6)), mats.catchlight);
    glint.position.set(0.0036, 0.0032, 0.0142);
    eyeGroup.add(glint);

    // Snug hooded upper eyelid angled DOWN inward toward nose bridge (fierce, NOT sad!)
    const lid = new THREE.Mesh(reg(new THREE.BoxGeometry(0.046, 0.0085, 0.02)), mats.lash);
    lid.position.set(0, 0.0072, 0.006);
    lid.rotation.z = side === 1 ? 0.18 : -0.18;
    eyeGroup.add(lid);

    // Faint lower lid line for sharp stylized definition
    const underLid = new THREE.Mesh(reg(new THREE.BoxGeometry(0.038, 0.0032, 0.012)), mats.skinShadow);
    underLid.position.set(0, -0.0085, 0.006);
    underLid.rotation.z = side === 1 ? 0.05 : -0.05;
    eyeGroup.add(underLid);

    head.add(eyeGroup);

    // Sharp confident dark brows angled downward inward toward nose bridge (left brow slightly cocked!)
    const brow = new THREE.Mesh(reg(new THREE.BoxGeometry(0.052, 0.009, 0.018)), mats.hair);
    brow.position.set(side * 0.037, side === 1 ? 0.071 : 0.066, 0.105);
    brow.rotation.z = side === 1 ? 0.24 : -0.26;
    brow.rotation.y = side * 0.18;
    head.add(brow);
  }

  // Confident subtle asymmetric smirk mouth line + recessed lip shadow
  const mouthCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.024, -0.025, 0.097),
    new THREE.Vector3(0.0, -0.026, 0.105),
    new THREE.Vector3(0.026, -0.02, 0.096),
  ]);
  const mouthLine = new THREE.Mesh(reg(new THREE.TubeGeometry(mouthCurve, 8, 0.0032, 5, false)), mats.lip);
  head.add(mouthLine);

  const chinShadow = new THREE.Mesh(reg(new THREE.SphereGeometry(0.013, 10, 6)), mats.skinShadow);
  chinShadow.scale.set(1.25, 0.28, 0.52);
  chinShadow.position.set(0.001, -0.035, 0.102);
  head.add(chinShadow);

  // Subtle vertical combat scar across right cheek (-X)
  const scarSeg = new THREE.Mesh(reg(new THREE.BoxGeometry(0.0038, 0.044, 0.0055)), mats.scar);
  scarSeg.position.set(-0.044, 0.026, 0.101);
  scarSeg.rotation.set(-0.18, -0.28, -0.22);
  head.add(scarSeg);

  // --- INNER FULL HAIR VOLUME CAP ---
  const hairCapGeo = reg(new THREE.SphereGeometry(0.119, 22, 18));
  const hp = hairCapGeo.attributes.position;
  for (let i = 0; i < hp.count; i++) {
    let x = hp.getX(i);
    let y = hp.getY(i);
    let z = hp.getZ(i);
    y *= 1.16;
    if (z > 0.02 && y < 0.055) {
      z *= 0.85;
    }
    if (y < -0.005 && z > -0.02) {
      y = -0.005;
    }
    hp.setXYZ(i, x * 1.04, y + 0.05, z - 0.014);
  }
  hairCapGeo.computeVertexNormals();
  const hairCap = new THREE.Mesh(hairCapGeo, mats.hair);
  hairCap.castShadow = true;
  head.add(hairCap);

  // --- 22 CLOSED, TAPERED, DOWNWARD/BACKWARD SWEPT MESSY HAIR LOCKS ---
  const locks: Array<{ pts: [number, number, number][]; w: number; th: number; hi?: boolean }> = [
    // Swept diagonal bangs framing forehead & brow (roots embedded inside skull)
    { pts: [[0.03, 0.145, 0.02], [0.005, 0.132, 0.095], [-0.032, 0.088, 0.128], [-0.068, 0.044, 0.114]], w: 0.028, th: 0.015, hi: true },
    { pts: [[0.05, 0.145, 0.022], [0.048, 0.124, 0.098], [0.028, 0.084, 0.124], [0.008, 0.052, 0.118]], w: 0.023, th: 0.014 },
    { pts: [[-0.02, 0.15, 0.015], [-0.052, 0.132, 0.092], [-0.088, 0.085, 0.104], [-0.11, 0.028, 0.082]], w: 0.026, th: 0.014, hi: true },
    { pts: [[0.065, 0.138, 0.018], [0.092, 0.104, 0.075], [0.098, 0.052, 0.086], [0.085, 0.008, 0.068]], w: 0.023, th: 0.013 },
    // Cheek/temple framing side locks
    { pts: [[-0.08, 0.12, 0.005], [-0.118, 0.072, 0.038], [-0.122, 0.01, 0.042], [-0.106, -0.044, 0.028]], w: 0.024, th: 0.014 },
    { pts: [[0.082, 0.118, 0.005], [0.118, 0.068, 0.038], [0.122, 0.008, 0.04], [0.106, -0.042, 0.026]], w: 0.024, th: 0.014 },
    { pts: [[-0.09, 0.112, -0.025], [-0.124, 0.052, -0.008], [-0.124, -0.014, -0.002], [-0.112, -0.068, -0.018]], w: 0.023, th: 0.014, hi: true },
    { pts: [[0.09, 0.112, -0.025], [0.124, 0.052, -0.008], [0.124, -0.014, -0.002], [0.112, -0.068, -0.018]], w: 0.023, th: 0.014 },
    // Smooth swept crown crest locks (embedded cleanly, swept back — ZERO hollow upright pipes!)
    { pts: [[0.0, 0.145, 0.03], [-0.012, 0.188, -0.018], [-0.028, 0.188, -0.088], [-0.048, 0.145, -0.15]], w: 0.034, th: 0.018, hi: true },
    { pts: [[0.032, 0.142, 0.025], [0.052, 0.182, -0.022], [0.068, 0.175, -0.09], [0.078, 0.132, -0.145]], w: 0.03, th: 0.016 },
    { pts: [[-0.036, 0.14, 0.022], [-0.06, 0.178, -0.026], [-0.08, 0.165, -0.092], [-0.092, 0.12, -0.14]], w: 0.03, th: 0.016 },
    { pts: [[0.008, 0.148, -0.02], [0.018, 0.165, -0.095], [0.012, 0.128, -0.155], [0.006, 0.075, -0.175]], w: 0.034, th: 0.017, hi: true },
    // Layered messy medium-length rear locks dropping past collar
    { pts: [[0.0, 0.115, -0.07], [0.005, 0.045, -0.138], [0.01, -0.032, -0.148], [0.015, -0.105, -0.128]], w: 0.034, th: 0.017 },
    { pts: [[-0.046, 0.115, -0.068], [-0.056, 0.045, -0.13], [-0.062, -0.03, -0.138], [-0.072, -0.095, -0.115]], w: 0.03, th: 0.016, hi: true },
    { pts: [[0.046, 0.115, -0.068], [0.056, 0.045, -0.13], [0.062, -0.03, -0.138], [0.072, -0.095, -0.115]], w: 0.03, th: 0.016 },
    { pts: [[-0.08, 0.105, -0.05], [-0.104, 0.038, -0.096], [-0.112, -0.03, -0.096], [-0.118, -0.088, -0.08]], w: 0.026, th: 0.015 },
    { pts: [[0.08, 0.105, -0.05], [0.104, 0.038, -0.096], [0.112, -0.03, -0.096], [0.118, -0.088, -0.08]], w: 0.026, th: 0.015, hi: true },
    // Lower nape wispy tips
    { pts: [[-0.028, 0.03, -0.085], [-0.034, -0.042, -0.128], [-0.042, -0.115, -0.112]], w: 0.024, th: 0.013 },
    { pts: [[0.028, 0.03, -0.085], [0.034, -0.042, -0.128], [0.042, -0.115, -0.112]], w: 0.024, th: 0.013 },
    { pts: [[0.0, 0.025, -0.09], [0.0, -0.052, -0.132], [0.008, -0.125, -0.112]], w: 0.025, th: 0.014 },
    // Subtle swept side flicks
    { pts: [[-0.04, 0.142, 0.052], [-0.082, 0.148, 0.072], [-0.122, 0.12, 0.08]], w: 0.019, th: 0.01 },
    { pts: [[0.042, 0.142, 0.052], [0.084, 0.146, 0.07], [0.12, 0.115, 0.078]], w: 0.019, th: 0.01, hi: true },
  ];

  for (const lk of locks) {
    const geo = reg(createHairLockGeo(lk.pts.map(([x, y, z]) => new THREE.Vector3(x, y, z)), lk.w, lk.th, 8));
    const mesh = new THREE.Mesh(geo, lk.hi ? mats.hairHighlight : mats.hair);
    mesh.castShadow = true;
    head.add(mesh);
  }

  return head;
}

function buildRegalSabre(
  mats: V2Materials,
  reg: <T extends THREE.BufferGeometry>(g: T) => T
): THREE.Group {
  const sword = new THREE.Group();
  sword.name = 'regal_sabre';

  const grip = new THREE.Mesh(reg(new THREE.CylinderGeometry(0.019, 0.022, 0.22, 10)), mats.leather);
  grip.position.y = -0.02;
  sword.add(grip);

  for (let i = -3; i <= 3; i++) {
    const ring = new THREE.Mesh(reg(new THREE.TorusGeometry(0.0205, 0.0032, 6, 12)), mats.bronze);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = -0.02 + i * 0.026;
    sword.add(ring);
  }

  const pommel = new THREE.Mesh(reg(new THREE.OctahedronGeometry(0.032, 0)), mats.bronze);
  pommel.position.y = -0.145;
  sword.add(pommel);

  const gem = new THREE.Mesh(reg(new THREE.OctahedronGeometry(0.016, 0)), mats.crimsonGlow);
  gem.position.set(0, -0.145, 0.018);
  sword.add(gem);

  const guardShape = new THREE.Shape();
  guardShape.moveTo(-0.135, 0.022);
  guardShape.lineTo(-0.042, -0.018);
  guardShape.lineTo(0.042, -0.018);
  guardShape.lineTo(0.135, 0.022);
  guardShape.lineTo(0.125, 0.064);
  guardShape.lineTo(0, 0.032);
  guardShape.lineTo(-0.125, 0.064);
  guardShape.closePath();

  const guardGeo = reg(
    new THREE.ExtrudeGeometry(guardShape, {
      depth: 0.032,
      bevelEnabled: true,
      bevelThickness: 0.006,
      bevelSize: 0.006,
      bevelSegments: 1,
    })
  );
  guardGeo.translate(0, 0, -0.016);
  const guard = new THREE.Mesh(guardGeo, mats.bronze);
  guard.position.y = 0.085;
  guard.castShadow = true;
  sword.add(guard);

  const bladeShape = new THREE.Shape();
  bladeShape.moveTo(-0.024, 0);
  bladeShape.lineTo(0.026, 0);
  bladeShape.quadraticCurveTo(0.056, 0.36, 0.068, 0.72);
  bladeShape.lineTo(0.02, 0.94);
  bladeShape.quadraticCurveTo(-0.002, 0.56, -0.024, 0);

  const bladeGeo = reg(
    new THREE.ExtrudeGeometry(bladeShape, {
      depth: 0.012,
      bevelEnabled: true,
      bevelThickness: 0.004,
      bevelSize: 0.003,
      bevelSegments: 1,
    })
  );
  bladeGeo.translate(0, 0, -0.006);
  const blade = new THREE.Mesh(bladeGeo, mats.bladeSteel);
  blade.position.y = 0.12;
  blade.castShadow = true;
  sword.add(blade);

  const edge = new THREE.Mesh(reg(new THREE.BoxGeometry(0.007, 0.74, 0.009)), mats.bladeEdge);
  edge.position.set(0.044, 0.49, 0);
  edge.rotation.z = -0.045;
  sword.add(edge);

  const fuller = new THREE.Mesh(reg(new THREE.BoxGeometry(0.009, 0.3, 0.022)), mats.crimsonGlow);
  fuller.position.set(0.008, 0.34, 0);
  sword.add(fuller);

  return sword;
}

function buildShadowDagger(
  mats: V2Materials,
  reg: <T extends THREE.BufferGeometry>(g: T) => T
): THREE.Group {
  const dagger = new THREE.Group();
  dagger.name = 'shadow_dagger';

  const grip = new THREE.Mesh(reg(new THREE.CylinderGeometry(0.017, 0.02, 0.17, 8)), mats.obsidianSpine);
  dagger.add(grip);

  const ring = new THREE.Mesh(reg(new THREE.TorusGeometry(0.026, 0.007, 7, 14)), mats.obsidianSpine);
  ring.position.y = -0.105;
  dagger.add(ring);

  const talon = new THREE.Mesh(reg(new THREE.BoxGeometry(0.11, 0.022, 0.026)), mats.obsidianSpine);
  talon.position.y = 0.088;
  dagger.add(talon);
  for (const s of [-1, 1]) {
    const spike = new THREE.Mesh(reg(new THREE.ConeGeometry(0.013, 0.068, 5)), mats.obsidianSpine);
    spike.position.set(s * 0.058, 0.115, 0);
    spike.rotation.z = s * -0.58;
    dagger.add(spike);
  }

  const shape = new THREE.Shape();
  shape.moveTo(-0.022, 0);
  shape.lineTo(0.024, 0);
  shape.lineTo(0.036, 0.14);
  shape.lineTo(0.018, 0.18);
  shape.lineTo(0.032, 0.28);
  shape.lineTo(0.014, 0.33);
  shape.lineTo(0.022, 0.42);
  shape.lineTo(-0.004, 0.56);
  shape.quadraticCurveTo(-0.032, 0.32, -0.022, 0);

  const bladeGeo = reg(
    new THREE.ExtrudeGeometry(shape, {
      depth: 0.011,
      bevelEnabled: true,
      bevelThickness: 0.004,
      bevelSize: 0.003,
      bevelSegments: 1,
    })
  );
  bladeGeo.translate(0, 0, -0.0055);
  const blade = new THREE.Mesh(bladeGeo, mats.bladeShadow);
  blade.position.y = 0.1;
  blade.castShadow = true;
  dagger.add(blade);

  // Vivid crimson vein inset cleanly down dark obsidian blade center
  const vein = new THREE.Mesh(reg(new THREE.BoxGeometry(0.0058, 0.36, 0.018)), mats.veinGlow);
  vein.position.set(0.002, 0.3, 0);
  dagger.add(vein);

  return dagger;
}

function buildShadowChain(
  mats: V2Materials,
  reg: <T extends THREE.BufferGeometry>(g: T) => T
): THREE.Group {
  const pivot = new THREE.Group();
  pivot.name = 'chain_pivot';

  const anchor = new THREE.Mesh(reg(new THREE.TorusGeometry(0.036, 0.009, 8, 14)), mats.bronze);
  anchor.rotation.y = Math.PI / 2;
  pivot.add(anchor);

  const linkGeo = reg(new THREE.TorusGeometry(0.025, 0.0068, 7, 12));

  const chainCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.0, 0.0, 0.0),
    new THREE.Vector3(0.075, -0.09, -0.04),
    new THREE.Vector3(0.115, -0.22, 0.02),
    new THREE.Vector3(0.095, -0.34, 0.11),
    new THREE.Vector3(0.03, -0.44, 0.16),
    new THREE.Vector3(-0.04, -0.52, 0.12),
    new THREE.Vector3(-0.06, -0.62, 0.03),
  ]);

  const linkCount = 18;
  for (let i = 0; i < linkCount; i++) {
    const t = i / (linkCount - 1);
    const p = chainCurve.getPoint(t);
    const tangent = chainCurve.getTangent(t).normalize();
    const link = new THREE.Mesh(linkGeo, i % 3 === 0 ? mats.obsidianSpine : mats.chainMetal);
    link.position.copy(p);
    link.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), tangent);
    link.rotateY(i % 2 === 0 ? 0 : Math.PI / 2);
    link.scale.set(0.82, 1.25, 0.9);
    link.castShadow = true;
    pivot.add(link);
  }

  const endPos = chainCurve.getPoint(1);
  const tipGroup = new THREE.Group();
  tipGroup.position.copy(endPos);
  tipGroup.rotation.set(0.32, 0.4, 0.16);

  const collar = new THREE.Mesh(reg(new THREE.ConeGeometry(0.028, 0.075, 6)), mats.bronze);
  collar.position.y = -0.035;
  collar.rotation.x = Math.PI;
  tipGroup.add(collar);

  const fangShape = new THREE.Shape();
  fangShape.moveTo(-0.022, 0);
  fangShape.lineTo(0.026, 0);
  fangShape.lineTo(0.038, -0.09);
  fangShape.lineTo(0.0, -0.22);
  fangShape.lineTo(-0.028, -0.1);
  fangShape.closePath();

  const fangGeo = reg(
    new THREE.ExtrudeGeometry(fangShape, {
      depth: 0.012,
      bevelEnabled: true,
      bevelThickness: 0.004,
      bevelSize: 0.003,
      bevelSegments: 1,
    })
  );
  fangGeo.translate(0, 0, -0.006);
  const fang = new THREE.Mesh(fangGeo, mats.bladeShadow);
  fang.position.y = -0.04;
  fang.castShadow = true;
  tipGroup.add(fang);

  const core = new THREE.Mesh(reg(new THREE.OctahedronGeometry(0.014, 0)), mats.veinGlow);
  core.position.set(0.002, -0.1, 0);
  tipGroup.add(core);

  pivot.add(tipGroup);
  return pivot;
}

/**
 * Sleek organic shadow-echo silhouette trail — contoured curved shapes, NEVER boxy rectangles.
 */
function buildShadowEchoSilhouette(
  mats: V2Materials,
  reg: <T extends THREE.BufferGeometry>(g: T) => T
): THREE.Group {
  const g = new THREE.Group();
  g.name = 'shadow_echo';

  const torso = new THREE.Mesh(reg(new THREE.CylinderGeometry(0.19, 0.14, 0.56, 12)), mats.echoMat);
  torso.scale.set(1.12, 1, 0.65);
  torso.position.y = 1.24;
  g.add(torso);

  const head = new THREE.Mesh(reg(new THREE.SphereGeometry(0.112, 10, 10)), mats.echoMat);
  head.scale.set(0.95, 1.15, 0.95);
  head.position.y = 1.66;
  g.add(head);

  const cloakTrail = new THREE.Mesh(reg(new THREE.ConeGeometry(0.24, 1.18, 10)), mats.echoMat);
  cloakTrail.position.set(0, 0.68, -0.05);
  cloakTrail.rotation.x = 0.08;
  g.add(cloakTrail);

  return g;
}

export function buildKaelV2(tex: ProceduralTextureSet): KaelV2Rig {
  const mats = createV2Materials(tex);
  const geometries: THREE.BufferGeometry[] = [];
  const reg = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };

  const root = new THREE.Group();
  root.name = 'kael_v2_root';

  const bodyPivot = new THREE.Group();
  bodyPivot.name = 'body_pivot';
  root.add(bodyPivot);

  // Subtle living shadow echo drifting fractionally ahead-left like an atmospheric afterimage
  const shadowEcho = buildShadowEchoSilhouette(mats, reg);
  root.add(shadowEcho);

  // === HIPS ===
  const hips = new THREE.Group();
  hips.name = 'hips';
  hips.position.set(0, 0.945, 0);
  bodyPivot.add(hips);

  const pelvis = new THREE.Mesh(reg(new THREE.CylinderGeometry(0.148, 0.152, 0.145, 16)), mats.undercloth);
  pelvis.scale.set(1.12, 1, 0.78);
  pelvis.castShadow = true;
  hips.add(pelvis);

  const belt = new THREE.Mesh(reg(new THREE.CylinderGeometry(0.158, 0.162, 0.068, 16)), mats.leather);
  belt.scale.set(1.12, 1, 0.8);
  belt.position.y = 0.064;
  hips.add(belt);

  const buckle = new THREE.Mesh(reg(new THREE.OctahedronGeometry(0.044, 0)), mats.bronze);
  buckle.scale.set(1.18, 0.9, 0.52);
  buckle.position.set(0, 0.064, 0.132);
  hips.add(buckle);

  const buckleCore = new THREE.Mesh(reg(new THREE.OctahedronGeometry(0.02, 0)), mats.crimsonGlow);
  buckleCore.position.set(0, 0.064, 0.154);
  hips.add(buckleCore);

  // Small leather utility pouch on right hip (-X)
  const pouch = new THREE.Mesh(reg(new THREE.BoxGeometry(0.085, 0.105, 0.058)), mats.leather);
  pouch.position.set(-0.175, 0.015, 0.02);
  pouch.rotation.z = -0.18;
  hips.add(pouch);
  const pouchClasp = new THREE.Mesh(reg(new THREE.BoxGeometry(0.024, 0.03, 0.014)), mats.bronze);
  pouchClasp.position.set(-0.198, 0.03, 0.05);
  hips.add(pouchClasp);

  // Layered armored side tassets
  for (const s of [-1, 1]) {
    const tassetUpper = new THREE.Mesh(reg(new THREE.BoxGeometry(0.125, 0.145, 0.185)), mats.armorDark);
    tassetUpper.position.set(s * 0.164, -0.025, 0);
    tassetUpper.rotation.z = s * 0.22;
    tassetUpper.castShadow = true;
    hips.add(tassetUpper);

    const tassetTrim = new THREE.Mesh(reg(new THREE.BoxGeometry(0.132, 0.022, 0.194)), mats.bronze);
    tassetTrim.position.set(s * 0.178, -0.088, 0);
    tassetTrim.rotation.z = s * 0.22;
    hips.add(tassetTrim);

    const tassetLower = new THREE.Mesh(reg(new THREE.BoxGeometry(0.112, 0.128, 0.148)), mats.armorEdge);
    tassetLower.position.set(s * 0.186, -0.145, 0);
    tassetLower.rotation.z = s * 0.28;
    hips.add(tassetLower);
  }

  // Torn royal crimson front & rear waist sash drapes
  const frontSashGeo = reg(createScarfTailGeo(0.155, 0.105, 0.42, 3, 6, 0.09));
  const frontSash = new THREE.Mesh(frontSashGeo, mats.crimsonCloth);
  frontSash.position.set(0, 0.032, 0.132);
  frontSash.rotation.x = -0.1;
  frontSash.castShadow = true;
  hips.add(frontSash);

  const rearSashGeo = reg(createScarfTailGeo(0.24, 0.18, 0.52, 4, 7, 0.13));
  const rearSash = new THREE.Mesh(rearSashGeo, mats.crimsonCloth);
  rearSash.position.set(0, 0.032, -0.136);
  rearSash.rotation.x = 0.16;
  rearSash.castShadow = true;
  hips.add(rearSash);

  // Linked 3D shadow-chain weapon mounted at left-rear hip
  const chainPivot = buildShadowChain(mats, reg);
  chainPivot.position.set(0.165, 0.038, -0.09);
  hips.add(chainPivot);

  // === SPINE ===
  const spine = new THREE.Group();
  spine.name = 'spine';
  spine.position.set(0, 0.1, 0);
  hips.add(spine);

  const abdomen = new THREE.Mesh(reg(new THREE.CylinderGeometry(0.158, 0.144, 0.185, 16)), mats.undercloth);
  abdomen.scale.set(1.12, 1, 0.78);
  abdomen.position.y = 0.09;
  spine.add(abdomen);

  for (let i = 0; i < 3; i++) {
    const band = new THREE.Mesh(
      reg(new THREE.CylinderGeometry(0.158 + i * 0.008, 0.148 + i * 0.008, 0.048, 16)),
      i === 1 ? mats.armorEdge : mats.armorDark
    );
    band.scale.set(1.12, 1, 0.8);
    band.position.y = 0.036 + i * 0.048;
    band.castShadow = true;
    spine.add(band);
  }

  // === CHEST ===
  const chest = new THREE.Group();
  chest.name = 'chest';
  chest.position.set(0, 0.18, 0);
  spine.add(chest);

  // Sculpted angular male dark-fantasy royal cuirass (athletic flat-faceted V-taper with center keel!)
  const cuirassShape = new THREE.Shape();
  cuirassShape.moveTo(-0.145, 0.0);
  cuirassShape.lineTo(0.145, 0.0);
  cuirassShape.lineTo(0.205, 0.25);
  cuirassShape.lineTo(0.14, 0.305);
  cuirassShape.lineTo(0.065, 0.28);
  cuirassShape.lineTo(0.0, 0.255);
  cuirassShape.lineTo(-0.065, 0.28);
  cuirassShape.lineTo(-0.14, 0.305);
  cuirassShape.lineTo(-0.205, 0.25);
  cuirassShape.closePath();

  const cuirassGeo = reg(
    new THREE.ExtrudeGeometry(cuirassShape, {
      depth: 0.19,
      bevelEnabled: true,
      bevelThickness: 0.024,
      bevelSize: 0.018,
      bevelSegments: 2,
    })
  );
  cuirassGeo.translate(0, 0.01, -0.095);
  const cuirass = new THREE.Mesh(cuirassGeo, mats.armorDark);
  cuirass.castShadow = true;
  cuirass.receiveShadow = true;
  chest.add(cuirass);

  // Subtle angular steel pectoral bevel plate + central keel ridge (masculine knightly silhouette)
  const plateShape = new THREE.Shape();
  plateShape.moveTo(0.0, 0.055);
  plateShape.lineTo(0.145, 0.14);
  plateShape.lineTo(0.165, 0.255);
  plateShape.lineTo(0.075, 0.275);
  plateShape.lineTo(0.0, 0.24);
  plateShape.lineTo(-0.075, 0.275);
  plateShape.lineTo(-0.165, 0.255);
  plateShape.lineTo(-0.145, 0.14);
  plateShape.closePath();

  const frontPlateGeo = reg(
    new THREE.ExtrudeGeometry(plateShape, {
      depth: 0.022,
      bevelEnabled: true,
      bevelThickness: 0.01,
      bevelSize: 0.008,
      bevelSegments: 1,
    })
  );
  frontPlateGeo.translate(0, 0, 0.106);
  const frontPlate = new THREE.Mesh(frontPlateGeo, mats.armorEdge);
  frontPlate.castShadow = true;
  chest.add(frontPlate);

  // Crisp vertical bronze royal keel ridge down sternum + recessed crimson emblem
  const keelRidge = new THREE.Mesh(reg(new THREE.BoxGeometry(0.018, 0.18, 0.016)), mats.bronze);
  keelRidge.position.set(0, 0.155, 0.136);
  chest.add(keelRidge);

  const sternumTrim = new THREE.Mesh(reg(new THREE.OctahedronGeometry(0.044, 0)), mats.bronze);
  sternumTrim.scale.set(0.84, 1.45, 0.36);
  sternumTrim.position.set(0, 0.2, 0.14);
  chest.add(sternumTrim);

  const sternumGem = new THREE.Mesh(reg(new THREE.OctahedronGeometry(0.02, 0)), mats.crimsonGlow);
  sternumGem.scale.set(0.8, 1.38, 0.42);
  sternumGem.position.set(0, 0.2, 0.152);
  chest.add(sternumGem);

  // Flush royal bronze collar V-trim framing the neckline
  const vTrimL = new THREE.Mesh(reg(new THREE.BoxGeometry(0.115, 0.014, 0.014)), mats.bronze);
  vTrimL.position.set(-0.056, 0.268, 0.134);
  vTrimL.rotation.z = 0.28;
  chest.add(vTrimL);
  const vTrimR = new THREE.Mesh(reg(new THREE.BoxGeometry(0.115, 0.014, 0.014)), mats.bronze);
  vTrimR.position.set(0.056, 0.268, 0.134);
  vTrimR.rotation.z = -0.28;
  chest.add(vTrimR);

  // Back armor spinal ridge plates flush against cuirass back
  for (let i = 0; i < 5; i++) {
    const seg = new THREE.Mesh(reg(new THREE.BoxGeometry(0.068 - i * 0.005, 0.044, 0.036)), mats.armorEdge);
    seg.position.set(0, 0.05 + i * 0.056, -0.118);
    seg.rotation.x = 0.06;
    chest.add(seg);
  }

  // Snug flat diagonal leather baldric strap hugging front plate tightly
  const strapFront = new THREE.Mesh(reg(new THREE.BoxGeometry(0.04, 0.34, 0.016)), mats.leather);
  strapFront.position.set(0.01, 0.16, 0.134);
  strapFront.rotation.z = 0.72;
  chest.add(strapFront);

  const strapBuckle = new THREE.Mesh(reg(new THREE.BoxGeometry(0.052, 0.034, 0.022)), mats.bronze);
  strapBuckle.position.set(-0.075, 0.228, 0.14);
  strapBuckle.rotation.z = 0.72;
  chest.add(strapBuckle);

  // High articulated royal gorget / collar with crimson lining
  const gorget = new THREE.Mesh(reg(new THREE.CylinderGeometry(0.108, 0.145, 0.088, 16)), mats.armorDark);
  gorget.position.set(0, 0.308, -0.008);
  chest.add(gorget);

  const gorgetLining = new THREE.Mesh(reg(new THREE.CylinderGeometry(0.102, 0.122, 0.092, 16)), mats.crimsonCloth);
  gorgetLining.position.set(0, 0.31, -0.008);
  chest.add(gorgetLining);

  const gorgetRim = new THREE.Mesh(reg(new THREE.TorusGeometry(0.11, 0.011, 8, 18)), mats.bronze);
  gorgetRim.rotation.x = Math.PI / 2;
  gorgetRim.position.set(0, 0.35, -0.008);
  chest.add(gorgetRim);

  // Flush organic corruption tendrils creeping seamlessly FROM left shoulder onto chest/back surface!
  const tendrilPaths: [number, number, number][][] = [
    [[0.22, 0.26, 0.04], [0.185, 0.245, 0.118], [0.13, 0.222, 0.136], [0.078, 0.195, 0.138]],
    [[0.215, 0.215, 0.055], [0.175, 0.185, 0.12], [0.115, 0.145, 0.136]],
    [[0.215, 0.265, -0.03], [0.155, 0.245, -0.115], [0.085, 0.215, -0.128]],
    [[0.205, 0.21, -0.04], [0.135, 0.17, -0.12]],
  ];
  for (let i = 0; i < tendrilPaths.length; i++) {
    const curve = new THREE.CatmullRomCurve3(tendrilPaths[i].map(([x, y, z]) => new THREE.Vector3(x, y, z)));
    const tube = new THREE.Mesh(
      reg(new THREE.TubeGeometry(curve, 12, i % 2 === 0 ? 0.0115 : 0.0068, 6, false)),
      i % 2 === 0 ? mats.obsidianSpine : mats.veinGlow
    );
    chest.add(tube);
  }

  // === NECK & HEAD ===
  const neck = new THREE.Group();
  neck.name = 'neck';
  neck.position.set(0, 0.312, 0);
  chest.add(neck);

  const neckMesh = new THREE.Mesh(reg(new THREE.CylinderGeometry(0.054, 0.068, 0.115, 14)), mats.skin);
  neckMesh.position.y = 0.048;
  neck.add(neckMesh);

  const head = new THREE.Group();
  head.name = 'head';
  head.position.set(0, 0.098, 0.008);
  neck.add(head);
  // Restore exact original Phase 02A sculpted head, face, hair & expression
  const originalHead = buildSculptedHead(mats, reg);
  head.add(originalHead);

  // === CRIMSON SCARF COLLAR + 3 VERTEX-ANIMATED TORN TAILS ===
  const scarfAnchor = new THREE.Group();
  scarfAnchor.name = 'scarf_anchor';
  scarfAnchor.position.set(0, 0.305, -0.012);
  chest.add(scarfAnchor);

  const scarfWrapOuter = new THREE.Mesh(reg(new THREE.TorusGeometry(0.118, 0.036, 10, 22)), mats.crimsonCloth);
  scarfWrapOuter.rotation.x = Math.PI / 2 - 0.14;
  scarfWrapOuter.scale.set(1.08, 1.0, 0.8);
  scarfWrapOuter.castShadow = true;
  scarfAnchor.add(scarfWrapOuter);

  const scarfWrapFold = new THREE.Mesh(reg(new THREE.TorusGeometry(0.128, 0.026, 8, 20)), mats.crimsonCloth);
  scarfWrapFold.rotation.x = Math.PI / 2 + 0.1;
  scarfWrapFold.position.set(0.008, -0.024, 0.008);
  scarfAnchor.add(scarfWrapFold);

  interface DynamicTail {
    mesh: THREE.Mesh;
    base: Float32Array;
    phase: number;
    amp: number;
    len: number;
  }

  const dynamicTails: DynamicTail[] = [];
  const tailDefs = [
    { wT: 0.21, wB: 0.155, len: 1.04, x: -0.02, y: 0.0, z: -0.158, rx: 0.24, ry: -0.06, rz: -0.05, notch: 0.25, phase: 0, amp: 0.13 },
    { wT: 0.125, wB: 0.088, len: 0.8, x: 0.088, y: -0.01, z: -0.145, rx: 0.28, ry: 0.14, rz: 0.12, notch: 0.19, phase: 1.3, amp: 0.16 },
    { wT: 0.1, wB: 0.058, len: 0.58, x: -0.108, y: -0.015, z: -0.136, rx: 0.34, ry: -0.22, rz: -0.16, notch: 0.14, phase: 2.4, amp: 0.19 },
  ];

  for (const td of tailDefs) {
    const geo = reg(createScarfTailGeo(td.wT, td.wB, td.len, 4, 10, td.notch));
    const mesh = new THREE.Mesh(geo, mats.crimsonCloth);
    mesh.position.set(td.x, td.y, td.z);
    mesh.rotation.set(td.rx, td.ry, td.rz);
    mesh.castShadow = true;
    scarfAnchor.add(mesh);
    dynamicTails.push({
      mesh,
      base: new Float32Array((geo.attributes.position as THREE.BufferAttribute).array),
      phase: td.phase,
      amp: td.amp,
      len: td.len,
    });
  }

  // === LEFT ARM (+X): CORRUPTED ORGANIC SHADOW ARM + SHADOW DAGGER ===
  const leftClavicle = new THREE.Group();
  leftClavicle.name = 'left_clavicle';
  leftClavicle.position.set(0.14, 0.27, 0);
  chest.add(leftClavicle);

  const leftShoulder = new THREE.Group();
  leftShoulder.name = 'left_shoulder';
  leftShoulder.position.set(0.095, -0.012, 0);
  leftClavicle.add(leftShoulder);

  // Layered sculpted obsidian chitin shoulder carapace (organic layered ridges, NOT a shiny ball!)
  const chInner = new THREE.Mesh(reg(new THREE.SphereGeometry(0.102, 14, 12)), mats.obsidianArm);
  chInner.scale.set(1.06, 0.92, 1.0);
  chInner.position.set(0.02, 0.01, 0);
  chInner.castShadow = true;
  leftShoulder.add(chInner);

  for (let i = 0; i < 3; i++) {
    const plate = new THREE.Mesh(reg(new THREE.CylinderGeometry(0.082 + i * 0.006, 0.096 - i * 0.008, 0.056, 8)), i === 1 ? mats.obsidianArm : mats.obsidianSpine);
    plate.position.set(0.026 + i * 0.008, 0.025 - i * 0.048, 0);
    plate.rotation.z = -0.32 - i * 0.08;
    plate.scale.set(1.02, 1, 1.1);
    plate.castShadow = true;
    leftShoulder.add(plate);
  }

  const spineDefs: Array<{ p: [number, number, number]; r: [number, number, number]; h: number; rad: number }> = [
    { p: [0.09, 0.09, -0.018], r: [-0.24, 0, -0.82], h: 0.165, rad: 0.026 },
    { p: [0.06, 0.1, 0.036], r: [0.16, 0, -0.56], h: 0.115, rad: 0.019 },
    { p: [0.108, 0.02, -0.042], r: [-0.42, 0, -1.08], h: 0.125, rad: 0.02 },
  ];
  for (const sd of spineDefs) {
    const spMesh = new THREE.Mesh(reg(new THREE.ConeGeometry(sd.rad, sd.h, 5)), mats.obsidianSpine);
    spMesh.position.set(...sd.p);
    spMesh.rotation.set(...sd.r);
    spMesh.castShadow = true;
    leftShoulder.add(spMesh);
  }

  const lBicep = new THREE.Mesh(reg(new THREE.CylinderGeometry(0.064, 0.052, 0.28, 12)), mats.obsidianArm);
  lBicep.position.set(0.02, -0.155, 0);
  lBicep.castShadow = true;
  leftShoulder.add(lBicep);

  const veinLoop = new THREE.Mesh(reg(new THREE.TorusGeometry(0.056, 0.0055, 6, 14)), mats.veinGlow);
  veinLoop.position.set(0.02, -0.145, 0);
  veinLoop.rotation.set(Math.PI / 2 + 0.35, 0.4, 0);
  leftShoulder.add(veinLoop);

  const leftElbow = new THREE.Group();
  leftElbow.name = 'left_elbow';
  leftElbow.position.set(0.02, -0.295, 0);
  leftShoulder.add(leftElbow);

  // Articulated elbow cap so zero gap appears when elbow bends!
  const lElbowCap = new THREE.Mesh(reg(new THREE.SphereGeometry(0.056, 10, 8)), mats.obsidianSpine);
  lElbowCap.position.set(0, 0, 0);
  leftElbow.add(lElbowCap);

  const lElbowCrest = new THREE.Mesh(reg(new THREE.ConeGeometry(0.034, 0.12, 5)), mats.obsidianSpine);
  lElbowCrest.position.set(0.02, 0.008, -0.055);
  lElbowCrest.rotation.x = -1.1;
  leftElbow.add(lElbowCrest);

  const lForearm = new THREE.Mesh(reg(new THREE.CylinderGeometry(0.062, 0.044, 0.265, 12)), mats.obsidianArm);
  lForearm.position.set(0, -0.13, 0);
  lForearm.castShadow = true;
  leftElbow.add(lForearm);

  for (let i = 0; i < 2; i++) {
    const fin = new THREE.Mesh(reg(new THREE.BoxGeometry(0.016, 0.16, 0.065)), mats.obsidianSpine);
    fin.position.set(0.046, -0.11 - i * 0.04, -0.032);
    fin.rotation.set(-0.22, 0.15, -0.22);
    leftElbow.add(fin);
  }

  const lVeinArm = new THREE.Mesh(reg(new THREE.BoxGeometry(0.008, 0.22, 0.011)), mats.veinGlow);
  lVeinArm.position.set(0.042, -0.125, 0.032);
  leftElbow.add(lVeinArm);

  const leftWrist = new THREE.Group();
  leftWrist.name = 'left_wrist';
  leftWrist.position.set(0, -0.265, 0);
  leftElbow.add(leftWrist);

  const lPalm = new THREE.Mesh(reg(new THREE.BoxGeometry(0.054, 0.074, 0.066)), mats.obsidianSpine);
  lPalm.position.set(0, -0.03, 0.01);
  leftWrist.add(lPalm);

  for (let f = 0; f < 4; f++) {
    const claw = new THREE.Mesh(reg(new THREE.ConeGeometry(0.0085, 0.056, 4)), mats.obsidianSpine);
    claw.position.set(0.018, -0.072, -0.02 + f * 0.018);
    claw.rotation.set(0.35, 0, -0.25);
    leftWrist.add(claw);
  }

  const daggerMount = new THREE.Group();
  daggerMount.name = 'dagger_mount';
  daggerMount.position.set(0.015, -0.042, 0.035);
  daggerMount.rotation.set(-Math.PI * 0.56, 0.08, 0.08);
  daggerMount.add(buildShadowDagger(mats, reg));
  leftWrist.add(daggerMount);

  // === RIGHT ARM (-X): LAYERED BLACKENED STEEL ARMOR + REGAL SABRE ===
  const rightClavicle = new THREE.Group();
  rightClavicle.name = 'right_clavicle';
  rightClavicle.position.set(-0.14, 0.27, 0);
  chest.add(rightClavicle);

  const rightShoulder = new THREE.Group();
  rightShoulder.name = 'right_shoulder';
  rightShoulder.position.set(-0.095, -0.012, 0);
  rightClavicle.add(rightShoulder);

  const rPauldronTop = new THREE.Mesh(reg(new THREE.SphereGeometry(0.102, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.65)), mats.armorDark);
  rPauldronTop.position.set(-0.028, 0.01, 0);
  rPauldronTop.rotation.z = 0.28;
  rPauldronTop.castShadow = true;
  rightShoulder.add(rPauldronTop);

  const rTrim = new THREE.Mesh(reg(new THREE.TorusGeometry(0.095, 0.009, 6, 16)), mats.bronze);
  rTrim.rotation.x = Math.PI / 2;
  rTrim.position.set(-0.036, 0.002, 0);
  rTrim.rotation.y = 0.26;
  rightShoulder.add(rTrim);

  const rPauldronLow = new THREE.Mesh(reg(new THREE.CylinderGeometry(0.072, 0.084, 0.075, 14)), mats.armorEdge);
  rPauldronLow.position.set(-0.035, -0.068, 0);
  rPauldronLow.rotation.z = 0.16;
  rightShoulder.add(rPauldronLow);

  const rBicep = new THREE.Mesh(reg(new THREE.CylinderGeometry(0.056, 0.048, 0.27, 12)), mats.undercloth);
  rBicep.position.set(-0.02, -0.155, 0);
  rBicep.castShadow = true;
  rightShoulder.add(rBicep);

  const rArmStrap = new THREE.Mesh(reg(new THREE.CylinderGeometry(0.055, 0.053, 0.032, 12)), mats.leather);
  rArmStrap.position.set(-0.02, -0.18, 0);
  rightShoulder.add(rArmStrap);

  const rightElbow = new THREE.Group();
  rightElbow.name = 'right_elbow';
  rightElbow.position.set(-0.02, -0.295, 0);
  rightShoulder.add(rightElbow);

  const rElbowCop = new THREE.Mesh(reg(new THREE.SphereGeometry(0.052, 10, 8)), mats.bronze);
  rElbowCop.position.set(-0.015, 0, -0.016);
  rightElbow.add(rElbowCop);

  const rVambrace = new THREE.Mesh(reg(new THREE.CylinderGeometry(0.054, 0.04, 0.255, 12)), mats.armorDark);
  rVambrace.position.set(0, -0.128, 0);
  rVambrace.castShadow = true;
  rightElbow.add(rVambrace);

  const rCuffTrim = new THREE.Mesh(reg(new THREE.TorusGeometry(0.052, 0.007, 6, 12)), mats.bronze);
  rCuffTrim.rotation.x = Math.PI / 2;
  rCuffTrim.position.set(0, -0.035, 0);
  rightElbow.add(rCuffTrim);

  const rightWrist = new THREE.Group();
  rightWrist.name = 'right_wrist';
  rightWrist.position.set(0, -0.26, 0);
  rightElbow.add(rightWrist);

  const rGauntlet = new THREE.Mesh(reg(new THREE.BoxGeometry(0.052, 0.072, 0.064)), mats.leather);
  rGauntlet.position.set(0, -0.03, 0.008);
  rightWrist.add(rGauntlet);

  const rKnuckle = new THREE.Mesh(reg(new THREE.BoxGeometry(0.056, 0.022, 0.03)), mats.bronze);
  rKnuckle.position.set(-0.018, -0.036, 0.018);
  rightWrist.add(rKnuckle);

  const sabreMount = new THREE.Group();
  sabreMount.name = 'sabre_mount';
  sabreMount.position.set(-0.012, -0.04, 0.036);
  sabreMount.rotation.set(Math.PI * 0.44, 0.06, -0.05);
  sabreMount.add(buildRegalSabre(mats, reg));
  rightWrist.add(sabreMount);

  // === LEGS ===
  function buildLeg(side: -1 | 1): { hip: THREE.Group; knee: THREE.Group; ankle: THREE.Group } {
    const hip = new THREE.Group();
    hip.name = side === 1 ? 'left_hip' : 'right_hip';
    hip.position.set(side * 0.114, -0.045, 0);
    hips.add(hip);

    const thigh = new THREE.Mesh(reg(new THREE.CylinderGeometry(0.09, 0.068, 0.42, 14)), mats.undercloth);
    thigh.position.y = -0.21;
    thigh.castShadow = true;
    hip.add(thigh);

    const strap = new THREE.Mesh(reg(new THREE.CylinderGeometry(0.084, 0.08, 0.036, 14)), mats.leather);
    strap.position.y = -0.22;
    hip.add(strap);
    const band = new THREE.Mesh(reg(new THREE.CylinderGeometry(0.078, 0.074, 0.022, 14)), mats.crimsonCloth);
    band.position.y = -0.32;
    hip.add(band);

    const knee = new THREE.Group();
    knee.name = side === 1 ? 'left_knee' : 'right_knee';
    knee.position.set(0, -0.415, 0);
    hip.add(knee);

    const kneeCap = new THREE.Mesh(reg(new THREE.SphereGeometry(0.068, 12, 10)), mats.armorDark);
    kneeCap.scale.set(0.95, 1.05, 0.86);
    kneeCap.position.set(0, 0.008, 0.032);
    kneeCap.castShadow = true;
    knee.add(kneeCap);

    const kneeTrim = new THREE.Mesh(reg(new THREE.BoxGeometry(0.028, 0.092, 0.032)), mats.bronze);
    kneeTrim.position.set(0, 0.012, 0.068);
    knee.add(kneeTrim);

    const shin = new THREE.Mesh(reg(new THREE.CylinderGeometry(0.072, 0.046, 0.365, 14)), mats.armorDark);
    shin.position.y = -0.18;
    shin.castShadow = true;
    knee.add(shin);

    const shinRidge = new THREE.Mesh(reg(new THREE.BoxGeometry(0.022, 0.32, 0.026)), mats.armorEdge);
    shinRidge.position.set(0, -0.17, 0.052);
    knee.add(shinRidge);

    const ankle = new THREE.Group();
    ankle.name = side === 1 ? 'left_ankle' : 'right_ankle';
    ankle.position.set(0, -0.385, 0);
    knee.add(ankle);

    const bootUpper = new THREE.Mesh(reg(new THREE.BoxGeometry(0.098, 0.088, 0.195)), mats.leather);
    bootUpper.position.set(0, -0.042, 0.048);
    bootUpper.castShadow = true;
    ankle.add(bootUpper);

    const toeCap = new THREE.Mesh(reg(new THREE.BoxGeometry(0.094, 0.055, 0.095)), mats.armorDark);
    toeCap.position.set(0, -0.054, 0.132);
    ankle.add(toeCap);

    const sole = new THREE.Mesh(reg(new THREE.BoxGeometry(0.106, 0.026, 0.25)), mats.obsidianSpine);
    sole.position.set(0, -0.088, 0.062);
    ankle.add(sole);

    const bootStrap = new THREE.Mesh(reg(new THREE.BoxGeometry(0.104, 0.02, 0.05)), mats.bronze);
    bootStrap.position.set(0, -0.026, 0.065);
    ankle.add(bootStrap);

    return { hip, knee, ankle };
  }

  const leftLeg = buildLeg(1);
  const rightLeg = buildLeg(-1);

  const joints: KaelV2Joints = {
    hips,
    spine,
    chest,
    neck,
    head,
    leftClavicle,
    leftShoulder,
    leftElbow,
    leftWrist,
    rightClavicle,
    rightShoulder,
    rightElbow,
    rightWrist,
    leftHip: leftLeg.hip,
    leftKnee: leftLeg.knee,
    leftAnkle: leftLeg.ankle,
    rightHip: rightLeg.hip,
    rightKnee: rightLeg.knee,
    rightAnkle: rightLeg.ankle,
    chainPivot,
    scarfAnchor,
  };

  let targetPose: KaelV2Pose = 'idle';
  let currentSample: KaelV2PoseSample = sampleKaelV2Pose('idle', 0);

  function applySample(s: KaelV2PoseSample, time: number): void {
    hips.position.set(s.hipsPosX, s.hipsPosY, s.hipsPosZ);
    hips.rotation.set(s.hipsRot.x, s.hipsRot.y, s.hipsRot.z);
    spine.rotation.set(s.spineRot.x, s.spineRot.y, s.spineRot.z);
    chest.rotation.set(s.chestRot.x, s.chestRot.y, s.chestRot.z);
    neck.rotation.set(s.neckRot.x, s.neckRot.y, s.neckRot.z);
    head.rotation.set(s.headRot.x, s.headRot.y, s.headRot.z);

    leftClavicle.rotation.set(s.leftClavicleRot.x, s.leftClavicleRot.y, s.leftClavicleRot.z);
    leftShoulder.rotation.set(s.leftShoulderRot.x, s.leftShoulderRot.y, s.leftShoulderRot.z);
    leftElbow.rotation.set(s.leftElbowRot.x, s.leftElbowRot.y, s.leftElbowRot.z);
    leftWrist.rotation.set(s.leftWristRot.x, s.leftWristRot.y, s.leftWristRot.z);

    rightClavicle.rotation.set(s.rightClavicleRot.x, s.rightClavicleRot.y, s.rightClavicleRot.z);
    rightShoulder.rotation.set(s.rightShoulderRot.x, s.rightShoulderRot.y, s.rightShoulderRot.z);
    rightElbow.rotation.set(s.rightElbowRot.x, s.rightElbowRot.y, s.rightElbowRot.z);
    rightWrist.rotation.set(s.rightWristRot.x, s.rightWristRot.y, s.rightWristRot.z);

    leftLeg.hip.rotation.set(s.leftHipRot.x, s.leftHipRot.y, s.leftHipRot.z);
    leftLeg.knee.rotation.set(s.leftKneeRot.x, s.leftKneeRot.y, s.leftKneeRot.z);
    leftLeg.ankle.rotation.set(s.leftAnkleRot.x, s.leftAnkleRot.y, s.leftAnkleRot.z);

    rightLeg.hip.rotation.set(s.rightHipRot.x, s.rightHipRot.y, s.rightHipRot.z);
    rightLeg.knee.rotation.set(s.rightKneeRot.x, s.rightKneeRot.y, s.rightKneeRot.z);
    rightLeg.ankle.rotation.set(s.rightAnkleRot.x, s.rightAnkleRot.y, s.rightAnkleRot.z);

    chainPivot.rotation.set(s.chainSwayX, 0, s.chainSwayZ);

    mats.obsidianArm.emissiveIntensity = s.corruptionPulse;
    mats.veinGlow.emissiveIntensity = s.corruptionPulse * 1.15;

    // Position sleek living shadow echo slightly offset behind-left so it reads as an eerie shadow afterimage
    shadowEcho.position.set(s.echoOffsetX - 0.14, s.echoOffsetY, -s.echoOffsetZ * 0.85);
    mats.echoMat.opacity = Math.min(0.14, s.echoOpacity * 0.72);

    for (const dtTail of dynamicTails) {
      const posAttr = dtTail.mesh.geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < posAttr.count; i++) {
        const bx = dtTail.base[i * 3];
        const by = dtTail.base[i * 3 + 1];
        const bz = dtTail.base[i * 3 + 2];
        const t = THREE.MathUtils.clamp(-by / dtTail.len, 0, 1);
        const wAmp = dtTail.amp * t * t * s.scarfWind;
        const waveZ = Math.sin(time * (3.2 + s.scarfWind * 1.4) - t * 4.2 + dtTail.phase) * wAmp;
        const waveX = Math.cos(time * 2.4 - t * 3.1 + dtTail.phase) * (wAmp * 0.42);
        const lift = -t * t * 0.14 * s.scarfWind;
        posAttr.setXYZ(i, bx + waveX, by + Math.abs(lift) * 0.18, bz + waveZ - t * 0.08 * s.scarfWind);
      }
      posAttr.needsUpdate = true;
      dtTail.mesh.geometry.computeVertexNormals();
    }
  }

  let targetExpr: KaelV2Expression = 'neutral';
  let currentExpr: KaelV2ExpressionParams = sampleKaelV2Expression('neutral', 0);

  applySample(currentSample, 0);

  return {
    root,
    bodyPivot,
    joints,
    shadowEcho,
    getPose: () => targetPose,
    setPose: (pose: KaelV2Pose, instant = false) => {
      targetPose = pose;
      if (instant) {
        currentSample = sampleKaelV2Pose(pose, 0.25);
        applySample(currentSample, 0.25);
      }
    },
    getExpression: () => targetExpr,
    setExpression: (expr: KaelV2Expression, instant = false) => {
      targetExpr = expr;
      if (instant) {
        currentExpr = sampleKaelV2Expression(expr, 0.25);
      }
    },
    updateAnimation: (time: number, dt: number) => {
      const goal = sampleKaelV2Pose(targetPose, time);
      const blend = 1 - Math.exp(-Math.min(dt, 0.1) * 10.5);
      currentSample = lerpKaelV2Pose(currentSample, goal, blend);
      applySample(currentSample, time);

      const exprGoal = sampleKaelV2Expression(targetExpr, time);
      const exprBlend = 1 - Math.exp(-Math.min(dt, 0.1) * 12.0);
      currentExpr = lerpKaelV2Expression(currentExpr, exprGoal, exprBlend);

      // Subtle attitude tilt from selected mood without altering the restored original sculpted face
      head.rotation.z += currentExpr.headTiltZ;
      head.rotation.x += currentExpr.headPitchX;
    },
    getJointNames: () => Object.keys(joints),
    getStats: () => {
      let meshes = 0;
      let triangles = 0;
      root.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          meshes++;
          const idx = obj.geometry.index;
          if (idx) {
            triangles += Math.floor(idx.count / 3);
          } else {
            const p = obj.geometry.attributes.position;
            if (p) triangles += Math.floor(p.count / 3);
          }
        }
      });
      return { meshes, triangles };
    },
    dispose: () => {
      for (const g of geometries) g.dispose();
      mats.dispose();
    },
  };
}
