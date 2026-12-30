import * as THREE from 'three';
import {
  type KaelV2ExpressionParams,
  sampleKaelV2Expression,
} from './kaelV2Poses';

export interface KaelV2FaceRig {
  group: THREE.Group;
  applyExpression: (expr: KaelV2ExpressionParams) => void;
  dispose: () => void;
}

/**
 * Generates a refined, matte, dark-fantasy male skin texture with subtle architectural
 * bone shading (cheekbone plane, restrained temple & sub-malar contour, jaw stubble,
 * subtle nose side planes, faint brow scar) — zero harsh crease scars or plastic sheen.
 */
function createKaelFaceTextures(): { albedo: THREE.CanvasTexture; roughness: THREE.CanvasTexture } {
  const w = 512;
  const h = 512;

  const aC = document.createElement('canvas');
  aC.width = w;
  aC.height = h;
  const aCtx = aC.getContext('2d')!;
  const aImg = aCtx.createImageData(w, h);

  const rC = document.createElement('canvas');
  rC.width = w;
  rC.height = h;
  const rCtx = rC.getContext('2d')!;
  const rImg = rCtx.createImageData(w, h);

  const gauss = (dx: number, dy: number, sx: number, sy: number) =>
    Math.exp(-(dx * dx) / (2 * sx * sx) - (dy * dy) / (2 * sy * sy));

  for (let py = 0; py < h; py++) {
    const v = 1 - py / (h - 1);
    const theta = (1 - v) * Math.PI;
    const sinT = Math.sin(theta);
    const cosT = Math.cos(theta);

    for (let px = 0; px < w; px++) {
      const u = px / (w - 1);
      const phi = u * Math.PI * 2;
      const nx = -Math.cos(phi) * sinT;
      const ny = cosT;
      const nz = Math.sin(phi) * sinT;

      const h1 = (((px * 73856093) ^ (py * 19349663)) & 255) / 255;
      const grain = (h1 - 0.5) * 6.0;

      // Balanced warm olive-ivory masculine complexion
      let r = 190 + grain;
      let g = 146 + grain * 0.85;
      let b = 123 + grain * 0.78;
      let rough = 200 + grain * 1.2;

      if (nz > -0.15) {
        const fm = THREE.MathUtils.clamp((nz + 0.15) / 0.5, 0, 1);

        // Soft sculpted highlights: nose bridge, upper cheekbones, chin front, center brow
        const noseHi = gauss(nx, ny - 0.06, 0.036, 0.19) * fm;
        const cheekHiL = gauss(nx - 0.31, ny - 0.03, 0.125, 0.062) * fm;
        const cheekHiR = gauss(nx + 0.31, ny - 0.03, 0.125, 0.062) * fm;
        const chinHi = gauss(nx, ny + 0.55, 0.11, 0.06) * fm;
        const browHi = gauss(nx, ny - 0.28, 0.22, 0.06) * fm;

        const hi = noseHi * 16 + (cheekHiL + cheekHiR) * 14 + chinHi * 12 + browHi * 8;
        r += hi;
        g += hi * 0.88;
        b += hi * 0.78;
        rough -= noseHi * 16 + (cheekHiL + cheekHiR) * 10;

        // Brooding orbital socket shade beneath brows
        const orbL = gauss(nx - 0.26, ny - 0.14, 0.145, 0.088) * fm;
        const orbR = gauss(nx + 0.26, ny - 0.14, 0.145, 0.088) * fm;
        const glabella = gauss(nx, ny - 0.22, 0.025, 0.05) * fm;
        const orbShade = (orbL + orbR) * 38 + glabella * 14;
        r -= orbShade;
        g -= orbShade * 1.1;
        b -= orbShade * 1.04;

        // Subtle, handsome cheek-hollow contour (NO harsh crease scars!)
        const hollowL = gauss(nx - 0.43, ny + 0.2, 0.15, 0.16) * fm;
        const hollowR = gauss(nx + 0.43, ny + 0.2, 0.15, 0.16) * fm;
        const hollow = (hollowL + hollowR) * 20;
        r -= hollow;
        g -= hollow * 1.05;
        b -= hollow * 0.98;

        // Clean nose side planes & subtle nostril shadow
        const nSideL = gauss(nx - 0.085, ny - 0.02, 0.036, 0.14) * fm;
        const nSideR = gauss(nx + 0.085, ny - 0.02, 0.036, 0.14) * fm;
        const nUnder = gauss(nx, ny + 0.14, 0.08, 0.026) * fm;
        const nSh = (nSideL + nSideR) * 18 + nUnder * 22;
        r -= nSh;
        g -= nSh * 1.06;
        b -= nSh * 1.02;

        // Subtle jaw side & underside shadow for masculine definition
        const templeL = gauss(nx - 0.62, ny - 0.26, 0.18, 0.24) * fm;
        const templeR = gauss(nx + 0.62, ny - 0.26, 0.18, 0.24) * fm;
        const jawSide =
          THREE.MathUtils.clamp((Math.abs(nx) - 0.34) / 0.36, 0, 1) *
          THREE.MathUtils.clamp((-ny - 0.08) / 0.52, 0, 1) * fm;
        const jawUnder = THREE.MathUtils.clamp((-ny - 0.58) / 0.24, 0, 1) * fm;
        const sideSh = (templeL + templeR) * 26 + jawSide * 26 + jawUnder * 38;
        r -= sideSh;
        g -= sideSh * 1.04;
        b -= sideSh * 0.96;

        // Tasteful subtle five-o'clock jaw stubble
        const stubbleZone =
          THREE.MathUtils.clamp((-ny - 0.28) / 0.24, 0, 1) *
          gauss(nx, ny + 0.55, 0.48, 0.25) * fm;
        const lipClear = gauss(nx, ny + 0.31, 0.2, 0.064);
        const stubble = Math.max(0, stubbleZone - lipClear * 0.9) * (10 + h1 * 8);
        r -= stubble * 1.12;
        g -= stubble * 1.05;
        b -= stubble * 0.9;

        // Subtle philtrum & under-lip crease
        const philtrum = gauss(nx, ny + 0.215, 0.028, 0.048) * fm;
        const underLip = gauss(nx, ny + 0.385, 0.1, 0.02) * fm;
        r -= philtrum * 12 + underLip * 24;
        g -= philtrum * 14 + underLip * 26;
        b -= philtrum * 12 + underLip * 24;

        // Faint refined outer-right-brow hairline scar (-X)
        const scarDist = Math.abs((nx + 0.42) * 0.94 + (ny - 0.16) * 0.34);
        const scarAlong = Math.abs(-(nx + 0.42) * 0.34 + (ny - 0.16) * 0.94);
        if (scarDist < 0.0075 && scarAlong < 0.088 && nz > 0.45) {
          const sMask = (1 - scarDist / 0.0075) * (1 - scarAlong / 0.088);
          r -= sMask * 18;
          g -= sMask * 32;
          b -= sMask * 28;
        }
      }

      const idx = (py * w + px) * 4;
      aImg.data[idx] = THREE.MathUtils.clamp(Math.round(r), 0, 255);
      aImg.data[idx + 1] = THREE.MathUtils.clamp(Math.round(g), 0, 255);
      aImg.data[idx + 2] = THREE.MathUtils.clamp(Math.round(b), 0, 255);
      aImg.data[idx + 3] = 255;

      const rv = THREE.MathUtils.clamp(Math.round(rough), 148, 240);
      rImg.data[idx] = rv;
      rImg.data[idx + 1] = rv;
      rImg.data[idx + 2] = rv;
      rImg.data[idx + 3] = 255;
    }
  }

  aCtx.putImageData(aImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);

  const albedo = new THREE.CanvasTexture(aC);
  albedo.colorSpace = THREE.SRGBColorSpace;
  albedo.anisotropy = 4;
  albedo.needsUpdate = true;

  const roughness = new THREE.CanvasTexture(rC);
  roughness.anisotropy = 4;
  roughness.needsUpdate = true;

  return { albedo, roughness };
}

function createIrisTexture(): THREE.CanvasTexture {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const cx = size / 2;
  const cy = size / 2;

  ctx.fillStyle = '#09070d';
  ctx.fillRect(0, 0, size, size);

  const rad = ctx.createRadialGradient(cx, cy, size * 0.14, cx, cy, size * 0.48);
  rad.addColorStop(0.0, '#090609');
  rad.addColorStop(0.24, '#e0a042');
  rad.addColorStop(0.46, '#9c5e20');
  rad.addColorStop(0.74, '#472812');
  rad.addColorStop(0.92, '#140e13');
  rad.addColorStop(1.0, '#070509');
  ctx.fillStyle = rad;
  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.48, 0, Math.PI * 2);
  ctx.fill();

  for (let i = 0; i < 64; i++) {
    const ang = (i / 64) * Math.PI * 2;
    const len = size * (0.28 + ((i * 37) % 10) * 0.014);
    ctx.strokeStyle = i % 2 === 0 ? 'rgba(255,212,138,0.22)' : 'rgba(22,12,8,0.38)';
    ctx.lineWidth = i % 3 === 0 ? 2.4 : 1.2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(ang) * size * 0.18, cy + Math.sin(ang) * size * 0.18);
    ctx.lineTo(cx + Math.cos(ang) * len, cy + Math.sin(ang) * len);
    ctx.stroke();
  }

  ctx.fillStyle = '#060508';
  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.18, 0, Math.PI * 2);
  ctx.fill();

  const lidShade = ctx.createLinearGradient(0, 0, 0, size * 0.56);
  lidShade.addColorStop(0, 'rgba(6,4,10,0.74)');
  lidShade.addColorStop(1, 'rgba(6,4,10,0)');
  ctx.fillStyle = lidShade;
  ctx.fillRect(0, 0, size, size * 0.56);

  ctx.fillStyle = 'rgba(255,250,242,0.9)';
  ctx.beginPath();
  ctx.ellipse(cx + size * 0.11, cy - size * 0.09, size * 0.048, size * 0.032, -0.35, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Builds a smooth, closed, pinch-free hair ribbon lock using a parallel-transport frame
 * (rotation-minimizing frame) so vertical side locks NEVER twist into bowtie X-knots!
 */
function createHairLockGeo(
  points: THREE.Vector3[],
  baseWidth: number,
  baseThick: number,
  segments = 10,
  stableRef = new THREE.Vector3(0, 0, 1)
): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(points);
  const geo = new THREE.BufferGeometry();
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const radialSegs = 6;

  // Initialize first frame safely perpendicular to first tangent
  const t0 = curve.getTangent(0).normalize();
  let side = new THREE.Vector3().crossVectors(t0, stableRef);
  if (side.lengthSq() < 0.02) {
    side = new THREE.Vector3().crossVectors(t0, new THREE.Vector3(1, 0, 0));
  }
  side.normalize();
  let normal = new THREE.Vector3().crossVectors(side, t0).normalize();
  let prevTangent = t0.clone();

  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const p = curve.getPoint(t);
    const tangent = curve.getTangent(t).normalize();

    if (i > 0) {
      const q = new THREE.Quaternion().setFromUnitVectors(prevTangent, tangent);
      side.applyQuaternion(q).normalize();
      normal.crossVectors(side, tangent).normalize();
      side.crossVectors(tangent, normal).normalize();
      prevTangent.copy(tangent);
    }

    let taper: number;
    if (i === 0 || i === segments) {
      taper = 0.04;
    } else if (t < 0.2) {
      taper = Math.sin((t / 0.2) * (Math.PI / 2));
    } else {
      taper = Math.pow(1 - (t - 0.2) / 0.8, 0.85);
    }
    const w = baseWidth * Math.max(0.03, taper);
    const th = baseThick * Math.max(0.03, taper);

    for (let r = 0; r < radialSegs; r++) {
      const ang = (r / radialSegs) * Math.PI * 2;
      const v = p
        .clone()
        .addScaledVector(side, Math.cos(ang) * w)
        .addScaledVector(normal, Math.sin(ang) * th);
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

function createBrowGeo(side: -1 | 1): THREE.BufferGeometry {
  const pts = [
    new THREE.Vector3(side * -0.022, -0.001, 0.006),
    new THREE.Vector3(side * -0.005, 0.0022, 0.004),
    new THREE.Vector3(side * 0.012, 0.0032, -0.002),
    new THREE.Vector3(side * 0.027, -0.0022, -0.011),
  ];
  return createHairLockGeo(pts, 0.0056, 0.004, 7, new THREE.Vector3(0, 1, 0));
}

function createEyelidShell(radius: number, isUpper: boolean): THREE.BufferGeometry {
  const phiStart = Math.PI * 0.14;
  const phiLen = Math.PI * 0.72;
  const thetaStart = isUpper ? 0.0 : Math.PI * 0.56;
  const thetaLen = isUpper ? Math.PI * 0.44 : Math.PI * 0.44;
  return new THREE.SphereGeometry(radius, 18, 10, phiStart, phiLen, thetaStart, thetaLen);
}

/**
 * Clean, balanced, handsome stylized dark-fantasy male head sculpt rooted in the
 * original Kael V2 proportions:
 * - Slim masculine oval cranium (zero bobblehead)
 * - Clean V-tapered angular jawline & gentle squared chin (zero witch hook!)
 * - Graceful cheekbones & smooth healthy nose/brow planes (zero harsh dents!)
 * - Smooth convex mouth plane so lips sit flush with zero artifacts
 */
function sculptCleanMaleHead(ox: number, oy: number, oz: number): { x: number; y: number; z: number } {
  const len = Math.sqrt(ox * ox + oy * oy + oz * oz) || 1;
  const nx = ox / len;
  const ny = oy / len;
  const nz = oz / len;
  const g2 = (dx: number, dy: number, sx: number, sy: number) =>
    Math.exp(-(dx * dx) / (2 * sx * sx) - (dy * dy) / (2 * sy * sy));

  // Crisp lean masculine head proportions
  let x = ox * 0.83;
  let y = oy * 1.19;
  let z = oz * 1.02;

  // Slightly longer occipital back skull for noble silhouette
  if (nz < -0.2) {
    z *= 1.07;
  }

  // Smooth V-tapered masculine jawline (zero puffy cheeks, zero anvil square jaw!)
  if (ny < 0.04) {
    const jt = THREE.MathUtils.clamp((0.04 - ny) / 0.9, 0, 1);
    x *= 1 - jt * 0.36;

    // Subtle crisp mandibular jaw corner below ear
    const gonial = g2(Math.abs(nx) - 0.55, ny + 0.34, 0.16, 0.14) * (nz > -0.2 ? 1 : 0.2);
    x += Math.sign(nx) * gonial * 0.0085;

    if (nz > -0.04) {
      // Harmonious slightly-squared masculine chin (subtle +0.014, NOT a hook!)
      const chin = g2(nx, ny + 0.56, 0.2, 0.13);
      z += chin * 0.014;
      // Clean upward jaw taper under chin into neck
      const underCut = THREE.MathUtils.clamp((-ny - 0.54) / 0.34, 0, 1);
      z -= underCut * 0.032 * (1 - chin * 0.25);
      y += underCut * 0.01;
    } else {
      z *= 1 - jt * 0.26;
    }
  }

  // Restrained, harmonious frontal planes
  if (nz > 0.08) {
    const fm = THREE.MathUtils.clamp((nz - 0.08) / 0.42, 0, 1);

    // Subtle strong brow bar
    const browBar = g2(nx, ny - 0.27, 0.34, 0.068) * fm;
    z += browBar * 0.0085;

    // Recessed brooding eye sockets (moderate, natural!)
    const orbL = g2(nx - 0.26, ny - 0.13, 0.14, 0.085) * fm;
    const orbR = g2(nx + 0.26, ny - 0.13, 0.14, 0.085) * fm;
    z -= (orbL + orbR) * 0.012;

    // High graceful cheekbones
    const cheekL = g2(nx - 0.34, ny - 0.01, 0.13, 0.068) * fm;
    const cheekR = g2(nx + 0.34, ny - 0.01, 0.13, 0.068) * fm;
    z += (cheekL + cheekR) * 0.0085;

    // Very subtle lean cheek hollow beneath (natural shading, NEVER harsh pinched creases!)
    const hollowL = g2(nx - 0.44, ny + 0.2, 0.14, 0.14) * fm;
    const hollowR = g2(nx + 0.44, ny + 0.2, 0.14, 0.14) * fm;
    z -= (hollowL + hollowR) * 0.0045;

    // Refined noble nose integrated cleanly directly into the facial mesh (smooth natural slope!)
    const noseBridge = g2(nx, ny - 0.04, 0.048, 0.22) * fm;
    const noseTip = g2(nx, ny + 0.1, 0.056, 0.055) * fm;
    const wingL = g2(nx - 0.074, ny + 0.11, 0.038, 0.03) * fm;
    const wingR = g2(nx + 0.074, ny + 0.11, 0.038, 0.03) * fm;
    z += noseBridge * 0.0145 + noseTip * 0.013 + (wingL + wingR) * 0.0055;
  }

  return { x, y: y + 0.04, z };
}

export function buildKaelV2Head(): KaelV2FaceRig {
  const group = new THREE.Group();
  group.name = 'kael_v2_head_refined';

  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];
  const texs: THREE.Texture[] = [];
  const regGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geos.push(g);
    return g;
  };
  const regMat = <T extends THREE.Material>(m: T): T => {
    mats.push(m);
    return m;
  };

  const faceTex = createKaelFaceTextures();
  const irisTex = createIrisTexture();
  texs.push(faceTex.albedo, faceTex.roughness, irisTex);

  const skinMat = regMat(
    new THREE.MeshStandardMaterial({
      map: faceTex.albedo,
      roughnessMap: faceTex.roughness,
      roughness: 0.92,
      metalness: 0.0,
    })
  );
  const lidSkinMat = regMat(
    new THREE.MeshStandardMaterial({
      color: 0x996d5a,
      roughness: 0.78,
      metalness: 0.0,
    })
  );
  const earMat = regMat(
    new THREE.MeshStandardMaterial({
      color: 0xa67763,
      roughness: 0.84,
      metalness: 0.0,
    })
  );
  const scleraMat = regMat(
    new THREE.MeshStandardMaterial({
      color: 0xdedad3,
      roughness: 0.28,
      metalness: 0.0,
    })
  );
  const irisMat = regMat(
    new THREE.MeshStandardMaterial({
      map: irisTex,
      emissive: 0x2f1a06,
      emissiveIntensity: 0.16,
      roughness: 0.16,
      metalness: 0.06,
    })
  );
  const lashMat = regMat(
    new THREE.MeshStandardMaterial({
      color: 0x110d14,
      roughness: 0.78,
      metalness: 0.04,
    })
  );
  const browMat = regMat(
    new THREE.MeshStandardMaterial({
      color: 0x15111a,
      roughness: 0.7,
      metalness: 0.06,
    })
  );
  const lipUpperMat = regMat(
    new THREE.MeshStandardMaterial({
      color: 0x7b4a44,
      roughness: 0.64,
      metalness: 0.0,
    })
  );
  const lipLowerMat = regMat(
    new THREE.MeshStandardMaterial({
      color: 0x915b53,
      roughness: 0.56,
      metalness: 0.0,
    })
  );
  const mouthLineMat = regMat(
    new THREE.MeshBasicMaterial({
      color: 0x241212,
    })
  );
  // Matte-silk espresso-black hair (no plastic white glare!)
  const hairMat = regMat(
    new THREE.MeshStandardMaterial({
      color: 0x15111c,
      roughness: 0.7,
      metalness: 0.05,
    })
  );
  const hairHiMat = regMat(
    new THREE.MeshStandardMaterial({
      color: 0x231d2d,
      roughness: 0.62,
      metalness: 0.08,
    })
  );

  // === CLEAN SCULPTED MASCULINE HEAD ===
  const skullGeo = regGeo(new THREE.SphereGeometry(0.112, 48, 42));
  const sp = skullGeo.attributes.position;
  for (let i = 0; i < sp.count; i++) {
    const v = sculptCleanMaleHead(sp.getX(i), sp.getY(i), sp.getZ(i));
    sp.setXYZ(i, v.x, v.y, v.z);
  }
  skullGeo.computeVertexNormals();
  const faceMesh = new THREE.Mesh(skullGeo, skinMat);
  faceMesh.castShadow = true;
  faceMesh.receiveShadow = true;
  group.add(faceMesh);

  for (const side of [-1, 1]) {
    const ear = new THREE.Mesh(regGeo(new THREE.SphereGeometry(0.02, 10, 10)), earMat);
    ear.scale.set(0.38, 1.28, 0.72);
    ear.position.set(side * 0.081, 0.036, -0.012);
    ear.rotation.set(0.12, side * -0.34, side * -0.14);
    group.add(ear);
  }

  // === NARROWER, DEEP-SET, SHARP "HUNTER" ALMOND EYES ===
  interface EyeRig {
    irisPivot: THREE.Group;
    upperLidPivot: THREE.Group;
    lowerLidPivot: THREE.Group;
  }
  const eyeRigs: EyeRig[] = [];

  for (const side of [-1, 1] as const) {
    const eyeSocket = new THREE.Group();
    eyeSocket.position.set(side * 0.0258, 0.0558, 0.0928);
    eyeSocket.rotation.y = side * 0.22;
    eyeSocket.rotation.z = side * 0.08;

    const ball = new THREE.Mesh(regGeo(new THREE.SphereGeometry(0.0148, 20, 14)), scleraMat);
    ball.scale.set(1.28, 0.6, 0.84);
    eyeSocket.add(ball);

    const irisPivot = new THREE.Group();
    const irisMesh = new THREE.Mesh(regGeo(new THREE.CircleGeometry(0.0074, 22)), irisMat);
    irisMesh.position.set(0, 0, 0.0135);
    irisPivot.add(irisMesh);
    eyeSocket.add(irisPivot);

    const upperLidPivot = new THREE.Group();
    const upperLid = new THREE.Mesh(regGeo(createEyelidShell(0.0162, true)), lidSkinMat);
    upperLid.scale.set(1.32, 0.74, 0.88);
    upperLidPivot.add(upperLid);

    const lashCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * -0.0165, 0.002, 0.0076),
      new THREE.Vector3(side * -0.0045, 0.006, 0.0142),
      new THREE.Vector3(side * 0.01, 0.0056, 0.012),
      new THREE.Vector3(side * 0.019, 0.0016, 0.0038),
    ]);
    upperLidPivot.add(new THREE.Mesh(regGeo(new THREE.TubeGeometry(lashCurve, 12, 0.002, 5, false)), lashMat));
    eyeSocket.add(upperLidPivot);

    const lowerLidPivot = new THREE.Group();
    const lowerLid = new THREE.Mesh(regGeo(createEyelidShell(0.0161, false)), lidSkinMat);
    lowerLid.scale.set(1.32, 0.74, 0.88);
    lowerLidPivot.add(lowerLid);
    eyeSocket.add(lowerLidPivot);

    group.add(eyeSocket);
    eyeRigs.push({ irisPivot, upperLidPivot, lowerLidPivot });
  }

  // === THICK, WELL-SHAPED, LOW-SET MASCULINE EYEBROWS ===
  const browLeft = new THREE.Mesh(regGeo(createBrowGeo(1)), browMat);
  const browRight = new THREE.Mesh(regGeo(createBrowGeo(-1)), browMat);
  browLeft.position.set(0.026, 0.072, 0.1145);
  browRight.position.set(-0.026, 0.072, 0.1145);
  group.add(browLeft, browRight);

  // === CLEAN, FLUSH, SCULPTED MOUTH (subtle mocking smirk default) ===
  const mouthGroup = new THREE.Group();
  mouthGroup.position.set(0, -0.003, 0.1112);
  group.add(mouthGroup);

  const upperLipHolder = new THREE.Group();
  const lowerLipHolder = new THREE.Group();
  const creaseHolder = new THREE.Group();
  mouthGroup.add(upperLipHolder, lowerLipHolder, creaseHolder);

  let upperMesh: THREE.Mesh | null = null;
  let lowerMesh: THREE.Mesh | null = null;
  let creaseMesh: THREE.Mesh | null = null;
  let lastExprKey = '';

  function rebuildMouthGeometry(expr: KaelV2ExpressionParams): void {
    const key = [
      expr.mouthCornerLeftY, expr.mouthCornerRightY, expr.mouthWidth,
      expr.mouthPart, expr.mouthCurveBias,
    ].map((n) => n.toFixed(4)).join('|');
    if (key === lastExprKey) return;
    lastExprKey = key;

    const w = 0.0215 * expr.mouthWidth;
    const zCorner = -0.0095;
    const zMid = 0.0022;
    const arc = expr.mouthCurveBias;
    const lY = expr.mouthCornerLeftY;
    const rY = expr.mouthCornerRightY;
    const part = expr.mouthPart;

    const uCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-w, rY + part * 0.1, zCorner),
      new THREE.Vector3(-w * 0.48, rY * 0.35 + arc * 0.7 + part * 0.4 + 0.0022, zMid - 0.001),
      new THREE.Vector3(-w * 0.14, arc + part * 0.45 + 0.003, zMid + 0.0004),
      new THREE.Vector3(0, arc + part * 0.42 + 0.0022, zMid + 0.0006),
      new THREE.Vector3(w * 0.14, arc + part * 0.45 + 0.003, zMid + 0.0004),
      new THREE.Vector3(w * 0.48, lY * 0.35 + arc * 0.7 + part * 0.4 + 0.0022, zMid - 0.001),
      new THREE.Vector3(w, lY + part * 0.1, zCorner),
    ]);
    if (upperMesh) {
      upperMesh.geometry.dispose();
      upperLipHolder.remove(upperMesh);
    }
    upperMesh = new THREE.Mesh(
      createHairLockGeo(uCurve.getPoints(10), 0.0024, 0.0019, 12, new THREE.Vector3(0, 1, 0)),
      lipUpperMat
    );
    upperLipHolder.add(upperMesh);

    const lw = w * 0.78;
    const lCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-lw, rY * 0.75 - part * 0.35 - 0.0016, zCorner * 0.7),
      new THREE.Vector3(-lw * 0.35, rY * 0.2 + arc * 0.6 - part * 0.55 - 0.0032, zMid),
      new THREE.Vector3(0, arc * 0.8 - part * 0.6 - 0.0036, zMid + 0.0008),
      new THREE.Vector3(lw * 0.35, lY * 0.2 + arc * 0.6 - part * 0.55 - 0.0032, zMid),
      new THREE.Vector3(lw, lY * 0.75 - part * 0.35 - 0.0016, zCorner * 0.7),
    ]);
    if (lowerMesh) {
      lowerMesh.geometry.dispose();
      lowerLipHolder.remove(lowerMesh);
    }
    lowerMesh = new THREE.Mesh(
      createHairLockGeo(lCurve.getPoints(8), 0.003, 0.0022, 10, new THREE.Vector3(0, 1, 0)),
      lipLowerMat
    );
    lowerLipHolder.add(lowerMesh);

    const cCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-w * 0.96, rY, zCorner + 0.0012),
      new THREE.Vector3(-w * 0.42, rY * 0.35 + arc * 0.75, zMid + 0.0016),
      new THREE.Vector3(0, arc, zMid + 0.0022),
      new THREE.Vector3(w * 0.42, lY * 0.35 + arc * 0.75, zMid + 0.0016),
      new THREE.Vector3(w * 0.96, lY, zCorner + 0.0012),
    ]);
    if (creaseMesh) {
      creaseMesh.geometry.dispose();
      creaseHolder.remove(creaseMesh);
    }
    creaseMesh = new THREE.Mesh(
      createHairLockGeo(cCurve.getPoints(10), 0.001 + part * 0.22, 0.0013, 12, new THREE.Vector3(0, 1, 0)),
      mouthLineMat
    );
    creaseHolder.add(creaseMesh);
  }

  // === FULL, PINCH-FREE, MATTE-SILK MEDIUM-LENGTH DARK HAIR (zero forehead skin poking!) ===
  const hairCapGeo = regGeo(new THREE.SphereGeometry(0.118, 28, 22));
  const hp = hairCapGeo.attributes.position;
  for (let i = 0; i < hp.count; i++) {
    let x = hp.getX(i) * 0.89;
    let y = hp.getY(i) * 1.18;
    let z = hp.getZ(i) * 1.04;
    if (z > 0.015 && y < 0.058) {
      const tuck = THREE.MathUtils.clamp((0.058 - y) / 0.08, 0, 1);
      z *= 1 - tuck * 0.28;
    }
    if (y < -0.025 && z > -0.015) {
      y = -0.025;
    }
    hp.setXYZ(i, x, y + 0.06, z - 0.012);
  }
  hairCapGeo.computeVertexNormals();
  const hairCap = new THREE.Mesh(hairCapGeo, hairMat);
  hairCap.castShadow = true;
  group.add(hairCap);

  // Smooth parallel-transported locks hugging cleanly OUTSIDE the forehead & temples
  const locks: Array<{ pts: [number, number, number][]; w: number; th: number; hi?: boolean }> = [
    // Low charismatic sweeping bangs framing forehead cleanly ahead of skin surface
    { pts: [[0.036, 0.16, 0.048], [0.004, 0.132, 0.12], [-0.032, 0.09, 0.138], [-0.068, 0.052, 0.116]], w: 0.036, th: 0.014, hi: true },
    { pts: [[0.054, 0.156, 0.044], [0.048, 0.124, 0.118], [0.044, 0.086, 0.134], [0.062, 0.052, 0.112]], w: 0.028, th: 0.013 },
    { pts: [[-0.014, 0.162, 0.04], [-0.052, 0.132, 0.114], [-0.084, 0.084, 0.112], [-0.098, 0.024, 0.082]], w: 0.032, th: 0.014, hi: true },
    { pts: [[0.06, 0.148, 0.03], [0.088, 0.104, 0.084], [0.092, 0.048, 0.086], [0.08, 0.0, 0.062]], w: 0.028, th: 0.013 },
    { pts: [[0.012, 0.15, 0.09], [-0.006, 0.118, 0.134], [-0.018, 0.082, 0.138]], w: 0.014, th: 0.008, hi: true },
    // Cheek & jaw framing side locks (smooth rotation-minimizing frame -> ZERO X-pinch knots!)
    { pts: [[-0.072, 0.126, 0.01], [-0.098, 0.072, 0.04], [-0.098, 0.008, 0.042], [-0.082, -0.048, 0.03]], w: 0.025, th: 0.013 },
    { pts: [[0.072, 0.126, 0.01], [0.098, 0.072, 0.04], [0.098, 0.008, 0.042], [0.082, -0.048, 0.03]], w: 0.025, th: 0.013, hi: true },
    { pts: [[-0.078, 0.118, -0.024], [-0.106, 0.056, -0.004], [-0.106, -0.016, -0.004], [-0.094, -0.072, -0.02]], w: 0.027, th: 0.014, hi: true },
    { pts: [[0.078, 0.118, -0.024], [0.106, 0.056, -0.004], [0.106, -0.016, -0.004], [0.094, -0.072, -0.02]], w: 0.027, th: 0.014 },
    // Swept crown fullness
    { pts: [[0.0, 0.158, 0.036], [-0.01, 0.194, -0.014], [-0.024, 0.188, -0.086], [-0.042, 0.144, -0.146]], w: 0.042, th: 0.019, hi: true },
    { pts: [[0.03, 0.154, 0.03], [0.046, 0.188, -0.018], [0.06, 0.178, -0.088], [0.07, 0.132, -0.144]], w: 0.038, th: 0.017 },
    { pts: [[-0.032, 0.154, 0.028], [-0.052, 0.185, -0.022], [-0.068, 0.17, -0.09], [-0.082, 0.122, -0.14]], w: 0.038, th: 0.017 },
    { pts: [[0.008, 0.156, -0.016], [0.018, 0.172, -0.094], [0.012, 0.13, -0.154], [0.006, 0.074, -0.172]], w: 0.04, th: 0.018, hi: true },
    // Layered medium-length rear locks dropping past collar
    { pts: [[0.0, 0.12, -0.068], [0.005, 0.048, -0.136], [0.01, -0.03, -0.146], [0.015, -0.104, -0.126]], w: 0.038, th: 0.018 },
    { pts: [[-0.042, 0.12, -0.066], [-0.052, 0.048, -0.128], [-0.058, -0.028, -0.136], [-0.068, -0.094, -0.114]], w: 0.034, th: 0.017, hi: true },
    { pts: [[0.042, 0.12, -0.066], [0.052, 0.048, -0.128], [0.058, -0.028, -0.136], [0.068, -0.094, -0.114]], w: 0.034, th: 0.017 },
    { pts: [[-0.072, 0.11, -0.048], [-0.092, 0.042, -0.092], [-0.1, -0.028, -0.094], [-0.106, -0.086, -0.076]], w: 0.03, th: 0.016 },
    { pts: [[0.072, 0.11, -0.048], [0.092, 0.042, -0.092], [0.1, -0.028, -0.094], [0.106, -0.086, -0.076]], w: 0.03, th: 0.016, hi: true },
    // Lower nape wispy tips
    { pts: [[-0.024, 0.034, -0.084], [-0.03, -0.04, -0.124], [-0.038, -0.112, -0.11]], w: 0.028, th: 0.014 },
    { pts: [[0.024, 0.034, -0.084], [0.03, -0.04, -0.124], [0.038, -0.112, -0.11]], w: 0.028, th: 0.014 },
    { pts: [[0.0, 0.028, -0.09], [0.0, -0.05, -0.128], [0.008, -0.122, -0.11]], w: 0.03, th: 0.015 },
  ];

  for (const lk of locks) {
    const geo = regGeo(
      createHairLockGeo(
        lk.pts.map(([x, y, z]) => new THREE.Vector3(x, y, z)),
        lk.w,
        lk.th,
        10,
        new THREE.Vector3(0, 0, 1)
      )
    );
    const mesh = new THREE.Mesh(geo, lk.hi ? hairHiMat : hairMat);
    mesh.castShadow = true;
    group.add(mesh);
  }

  function applyExpression(expr: KaelV2ExpressionParams): void {
    browLeft.position.set(0.026 - expr.browPinch * 0.55, 0.072 + expr.browLeftY, 0.1145);
    browLeft.rotation.z = expr.browLeftTilt;
    browRight.position.set(-0.026 + expr.browPinch * 0.55, 0.072 + expr.browRightY, 0.1145);
    browRight.rotation.z = expr.browRightTilt;

    const rightEye = eyeRigs[0];
    const leftEye = eyeRigs[1];
    rightEye.irisPivot.position.set(expr.gazeX * 0.016, expr.gazeY * 0.01, 0);
    leftEye.irisPivot.position.set(expr.gazeX * 0.016, expr.gazeY * 0.01, 0);

    rightEye.upperLidPivot.rotation.x = -0.24 + expr.upperLidRight * 0.62;
    leftEye.upperLidPivot.rotation.x = -0.24 + expr.upperLidLeft * 0.62;
    rightEye.lowerLidPivot.rotation.x = 0.22 - expr.lowerLidSquint * 0.24;
    leftEye.lowerLidPivot.rotation.x = 0.22 - expr.lowerLidSquint * 0.24;

    rebuildMouthGeometry(expr);
  }

  applyExpression(sampleKaelV2Expression('smirk', 0));

  return {
    group,
    applyExpression,
    dispose: () => {
      upperMesh?.geometry.dispose();
      lowerMesh?.geometry.dispose();
      creaseMesh?.geometry.dispose();
      for (const g of geos) g.dispose();
      for (const m of mats) m.dispose();
      for (const t of texs) t.dispose();
    },
  };
}
