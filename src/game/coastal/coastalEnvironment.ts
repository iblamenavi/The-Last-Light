import * as THREE from 'three';
import { COASTAL_PLATFORMS, fbm2, sampleCoastalHeight } from './coastalTerrain';
import type { CoastalMaterialLib } from './coastalArchitecture';
import type { CoastalTextureSet } from './coastalTextures';

/**
 * Environmental Details, Instanced Crimson Foliage, Asymmetric Basalt Sea Stacks,
 * Glowing Blue Arcane Crystals, Ancient Runes, Mist & Drifting Embers.
 */

export interface CoastalEnvironmentResult {
  foliageAndProps: THREE.Group;
  magicAndFx: THREE.Group;
  crystals: Array<{ mesh: THREE.Mesh; baseY: number; phase: number }>;
  mistPlanes: Array<{ mesh: THREE.Mesh; baseX: number; phase: number }>;
  update: (time: number, dt: number, focusX: number, focusY: number, focusZ: number) => void;
  dispose: () => void;
}

/** Check if (x,z) lies inside or right next to any crafted stone/wood platform deck. */
function isOnPlatformDeck(x: number, z: number, margin = 1.0): boolean {
  for (let i = 0; i < COASTAL_PLATFORMS.length; i++) {
    const p = COASTAL_PLATFORMS[i];
    if (
      x >= p.minX - margin &&
      x <= p.maxX + margin &&
      z >= p.minZ - margin &&
      z <= p.maxZ + margin
    ) {
      return true;
    }
  }
  return false;
}

/** Build a composite twisted dark-fantasy tree with layered crimson/burgundy foliage. */
function buildTwistedRedTree(
  barkMat: THREE.Material,
  leafMats: THREE.Material[],
  seed: number,
  scale = 1
): THREE.Group {
  const g = new THREE.Group();
  const s = (n: number) => Math.sin(seed * 12.7 + n * 4.3);

  // Flared root buttresses gripping rocky soil
  for (let i = 0; i < 3; i++) {
    const ra = (i / 3) * Math.PI * 2 + seed * 0.5;
    const rootCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(Math.cos(ra) * 0.15, 0.75, Math.sin(ra) * 0.15),
      new THREE.Vector3(Math.cos(ra) * 0.75, 0.15, Math.sin(ra) * 0.75),
      new THREE.Vector3(Math.cos(ra) * 1.25, -0.55, Math.sin(ra) * 1.25),
    ]);
    g.add(new THREE.Mesh(new THREE.TubeGeometry(rootCurve, 5, 0.16, 5, false), barkMat));
  }

  // Gnarled curved main trunk anchored deep below origin (-0.9) so slopes never expose roots
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, -0.9, 0),
    new THREE.Vector3(s(1) * 0.42, 1.35, s(2) * 0.34),
    new THREE.Vector3(s(3) * 0.85 + 0.25, 3.15, s(4) * 0.62),
    new THREE.Vector3(s(5) * 0.48 - 0.12, 4.95, s(6) * 0.42),
  ]);
  g.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 11, 0.34, 7, false), barkMat));

  // Secondary twisting wind-swept boughs
  const branchTips: THREE.Vector3[] = [];
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + seed * 0.7;
    const reach = 2.0 + (i % 2) * 0.65;
    const mid = new THREE.Vector3(Math.cos(a) * reach * 0.55, 4.0 + (i % 3) * 0.45, Math.sin(a) * reach * 0.55);
    const tip = new THREE.Vector3(Math.cos(a) * reach, 4.75 + (i % 3) * 0.55, Math.sin(a) * reach);
    const bc = new THREE.CatmullRomCurve3([
      new THREE.Vector3(s(3) * 0.55, 2.95 + i * 0.26, s(4) * 0.36),
      mid,
      tip,
    ]);
    g.add(new THREE.Mesh(new THREE.TubeGeometry(bc, 6, 0.12, 5, false), barkMat));
    branchTips.push(tip);
  }

  // Wispy layered maple-like crimson foliage clusters (multiple flattened intersecting tiers)
  const padGeo = new THREE.IcosahedronGeometry(1.35, 1);
  const cp = padGeo.attributes.position;
  for (let i = 0; i < cp.count; i++) {
    const px = cp.getX(i);
    const py = cp.getY(i);
    const pz = cp.getZ(i);
    const n = 0.8 + Math.sin(px * 2.7 + pz * 2.1) * 0.24;
    cp.setXYZ(i, px * n * 1.25, py * 0.36 * n, pz * n * 1.12);
  }
  padGeo.computeVertexNormals();

  branchTips.forEach((tip, i) => {
    const mat = leafMats[i % leafMats.length];
    const mainPad = new THREE.Mesh(padGeo, mat);
    mainPad.position.copy(tip);
    mainPad.scale.setScalar(0.88 + (i % 2) * 0.22);
    mainPad.rotation.set(s(i) * 0.18, seed + i * 1.3, s(i + 2) * 0.16);
    g.add(mainPad);

    // Secondary tucked foliage tier underneath for organic feathery depth
    const subPad = new THREE.Mesh(padGeo, leafMats[(i + 1) % leafMats.length]);
    subPad.position.set(tip.x * 0.82, tip.y - 0.52, tip.z * 0.82);
    subPad.scale.set(0.68, 0.72, 0.68);
    subPad.rotation.set(-s(i) * 0.12, seed + i * 2.1, 0.1);
    g.add(subPad);
  });

  // Crown canopy pads
  const crown = new THREE.Mesh(padGeo, leafMats[0]);
  crown.position.set(s(5) * 0.28, 5.75, s(6) * 0.28);
  crown.scale.set(1.32, 0.95, 1.22);
  const crownTop = new THREE.Mesh(padGeo, leafMats[1]);
  crownTop.position.set(s(5) * 0.12 + 0.35, 6.25, s(6) * 0.15 - 0.2);
  crownTop.scale.set(0.95, 0.85, 0.92);
  g.add(crown, crownTop);

  g.scale.setScalar(scale);
  return g;
}

/** Build dramatic jagged asymmetric basalt sea stack from clustered slanted monolith columns. */
function buildBasaltSeaStack(
  basaltMat: THREE.Material,
  mossMat: THREE.Material,
  x: number,
  z: number,
  radius: number,
  height: number,
  seed: number
): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, -3.5, z);

  const spireSpecs = [
    { ox: 0, oz: 0, r: radius * 0.72, h: height, rx: 0.08 * Math.sin(seed), rz: -0.09 * Math.cos(seed), segs: 7 },
    { ox: radius * 0.55, oz: -radius * 0.32, r: radius * 0.54, h: height * 0.66, rx: 0.14, rz: 0.18, segs: 6 },
    { ox: -radius * 0.5, oz: radius * 0.42, r: radius * 0.48, h: height * 0.52, rx: -0.15, rz: -0.16, segs: 6 },
    { ox: radius * 0.22, oz: radius * 0.62, r: radius * 0.42, h: height * 0.38, rx: 0.18, rz: -0.08, segs: 5 },
  ];

  spireSpecs.forEach((sp, idx) => {
    const geo = new THREE.CylinderGeometry(sp.r * 0.36, sp.r * 1.18, sp.h, sp.segs, 6, false);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vy = pos.getY(i);
      const vz = pos.getZ(i);
      const t = (vy + sp.h * 0.5) / sp.h;
      const angle = Math.atan2(vz, vx);
      // Angular vertical basalt column facets + slight craggy twist (zero horizontal clay rings!)
      const facet = 1.0 + Math.cos(angle * (sp.segs - 1) + seed + idx) * 0.18;
      const crag = fbm2(vx * 0.11 + seed * 2.4 + idx, vz * 0.11 - t * 1.4, 3) * 0.38;
      const sc = Math.max(0.42, facet + crag * (1.0 - t * 0.3));
      // Shear peak slightly asymmetrically
      const shearX = t * t * Math.sin(seed + idx * 2.1) * sp.r * 0.42;
      const shearZ = t * t * Math.cos(seed + idx * 1.7) * sp.r * 0.34;
      pos.setXYZ(i, vx * sc + shearX, vy, vz * sc + shearZ);
    }
    geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, basaltMat);
    m.position.set(sp.ox, sp.h * 0.5, sp.oz);
    m.rotation.set(sp.rx, seed + idx * 1.1, sp.rz);
    g.add(m);
  });

  // Low rugged submerged reef apron rocks around stack base
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + seed;
    const shelfGeo = new THREE.DodecahedronGeometry(radius * (0.36 + (i % 2) * 0.14), 0);
    const shelf = new THREE.Mesh(shelfGeo, basaltMat);
    shelf.scale.set(1.3, 0.45, 1.1);
    shelf.position.set(Math.cos(a) * radius * 0.85, 3.3, Math.sin(a) * radius * 0.85);
    shelf.rotation.set(0.15, a, -0.1);
    g.add(shelf);
  }

  return g;
}

/** Build faceted glowing blue arcane crystal cluster. */
function buildCrystalCluster(
  mats: CoastalMaterialLib,
  x: number,
  y: number,
  z: number,
  scale = 1
): { group: THREE.Group; main: THREE.Mesh } {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.scale.setScalar(scale);

  const shardGeo = new THREE.ConeGeometry(0.45, 2.2, 6);
  const main = new THREE.Mesh(shardGeo, mats.crystalBlue);
  main.position.y = 1.05;
  main.rotation.z = 0.08;
  g.add(main);

  const core = new THREE.Mesh(new THREE.ConeGeometry(0.22, 1.4, 5), mats.crystalCore);
  core.position.y = 0.9;
  g.add(core);

  for (const [ox, oz, rx, rz, sc] of [
    [0.52, 0.25, 0.28, -0.35, 0.65],
    [-0.48, -0.2, -0.22, 0.42, 0.58],
    [0.12, -0.48, -0.38, -0.1, 0.45],
  ]) {
    const sub = new THREE.Mesh(shardGeo, mats.crystalBlue);
    sub.position.set(ox, 0.65 * sc, oz);
    sub.rotation.set(rx, 0, rz);
    sub.scale.setScalar(sc);
    g.add(sub);
  }

  return { group: g, main };
}

/** Build crossed multi-blade grass tuft geometry so foliage never looks like solid cones. */
function createGrassTuftGeometry(): THREE.BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const blades = 5;
  for (let i = 0; i < blades; i++) {
    const ang = (i / blades) * Math.PI * 2 + 0.3;
    const w = 0.14;
    const h = 0.52 + (i % 2) * 0.18;
    const lean = 0.18 + (i % 3) * 0.08;
    const cx = Math.cos(ang);
    const cz = Math.sin(ang);
    const tx = -cz * w;
    const tz = cx * w;
    const ox = cx * 0.08;
    const oz = cz * 0.08;

    positions.push(
      ox - tx, 0, oz - tz,
      ox + tx, 0, oz + tz,
      ox + cx * lean, h, oz + cz * lean
    );
    normals.push(0, 1, 0, 0, 1, 0, 0, 1, 0);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  return geo;
}

export function buildCoastalEnvironment(
  mats: CoastalMaterialLib,
  tex: CoastalTextureSet
): CoastalEnvironmentResult {
  const foliageAndProps = new THREE.Group();
  foliageAndProps.name = 'aurelion_foliage_and_props';
  const magicAndFx = new THREE.Group();
  magicAndFx.name = 'aurelion_magic_and_fx';

  const ownedGeos: THREE.BufferGeometry[] = [];
  const ownedMats: THREE.Material[] = [];

  const barkMat = new THREE.MeshStandardMaterial({ color: 0x261a16, roughness: 0.94 });
  const leafMatA = new THREE.MeshStandardMaterial({
    color: 0xd93a3e,
    map: tex.crimsonLeafMap,
    roughness: 0.82,
    metalness: 0.02,
    side: THREE.DoubleSide,
  });
  const leafMatB = new THREE.MeshStandardMaterial({
    color: 0x8f1d24,
    map: tex.crimsonLeafMap,
    roughness: 0.86,
    metalness: 0.02,
    side: THREE.DoubleSide,
  });
  const leafMatC = new THREE.MeshStandardMaterial({
    color: 0xa62a28,
    map: tex.crimsonLeafMap,
    roughness: 0.84,
    metalness: 0.02,
    side: THREE.DoubleSide,
  });
  const mossCapMat = new THREE.MeshStandardMaterial({ color: 0x2c3c2f, roughness: 0.95 });
  const grassMat = new THREE.MeshStandardMaterial({
    color: 0x3b4d37,
    roughness: 0.92,
    side: THREE.DoubleSide,
  });
  ownedMats.push(barkMat, leafMatA, leafMatB, leafMatC, mossCapMat, grassMat);

  // 1. Deliberately placed twisted red-foliage trees anchored firmly in solid terrain
  const treeSpots: Array<[number, number, number, number]> = [
    [28.5, -6.5, 1.25, 1.1],
    [43.5, -3.5, 1.4, 2.3],
    [48.5, 2.5, 1.15, 3.5],
    [32.5, 18.5, 1.32, 4.7],
    [46.5, 25.5, 1.22, 5.9],
    [35.0, 35.5, 1.1, 7.1],
    [24.0, 32.0, 1.35, 8.3],
    [13.5, 10.5, 0.95, 9.5],
    [-8.5, -14.0, 1.15, 10.7],   // pulled inland off cliff rim so roots sit cleanly grounded!
    [-12.5, -24.5, 1.12, 11.9],
    [-18.5, -46.0, 1.35, 13.1],
    [29.5, -34.0, 1.45, 14.3],
    [21.0, -21.0, 1.18, 15.5],
    [4.0, -56.5, 1.55, 16.7],
    [-6.5, 15.2, 0.88, 17.9],
    [52.0, 15.5, 1.35, 19.1],
  ];
  for (const [tx, tz, sc, seed] of treeSpots) {
    const ty = sampleCoastalHeight(tx, tz);
    if (ty < 1.8) continue;
    const tree = buildTwistedRedTree(barkMat, [leafMatA, leafMatB, leafMatC], seed, sc);
    tree.position.set(tx, ty - 0.18, tz);
    foliageAndProps.add(tree);
  }

  // 2. Sculpted Asymmetric Multi-Spire Basalt Sea Stacks rising dramatically out of ocean surf
  const stackDefs: Array<[number, number, number, number, number]> = [
    [-64, -18, 8.2, 26, 1.2],
    [-44, 34, 6.0, 19, 2.7],
    [-74, 24, 7.8, 31, 4.1],
    [-88, -6, 10.2, 35, 5.5],
    [-56, -42, 6.8, 22, 6.9],
    [-92, 48, 9.0, 29, 8.2],
  ];
  for (const [sx, sz, rad, h, seed] of stackDefs) {
    foliageAndProps.add(buildBasaltSeaStack(mats.basalt, mossCapMat, sx, sz, rad, h, seed));
  }

  // 3. Instanced Coastal Boulders & Beach Rocks (excluding crafted cobblestone/wood decks!)
  const rockGeo = new THREE.DodecahedronGeometry(1.0, 1);
  const rp = rockGeo.attributes.position;
  for (let i = 0; i < rp.count; i++) {
    const rx = rp.getX(i);
    const ry = rp.getY(i);
    const rz = rp.getZ(i);
    const f = 0.78 + Math.sin(rx * 3.1 + rz * 2.4) * 0.24;
    rp.setXYZ(i, rx * f, ry * f * 0.65, rz * f);
  }
  rockGeo.computeVertexNormals();
  ownedGeos.push(rockGeo);

  const rockCount = 72;
  const rockInst = new THREE.InstancedMesh(rockGeo, mats.basalt, rockCount);
  const dummy = new THREE.Object3D();
  const tint = new THREE.Color();
  let rockPlaced = 0;
  for (let i = 0; i < 160 && rockPlaced < rockCount; i++) {
    const a = i * 2.39996;
    const rad = 14 + (i % 9) * 6.8;
    const rx = Math.cos(a) * rad + 2;
    const rz = Math.sin(a) * rad + 8;
    if (isOnPlatformDeck(rx, rz, 1.4)) continue;
    const ry = sampleCoastalHeight(rx, rz);
    const sc = 0.55 + ((i * 7) % 11) * 0.16;
    dummy.position.set(rx, ry - sc * 0.22, rz);
    dummy.rotation.set((i % 3) * 0.3, a, ((i + 1) % 3) * 0.25);
    dummy.scale.set(sc * (0.9 + (i % 4) * 0.15), sc, sc * (0.85 + (i % 3) * 0.18));
    dummy.updateMatrix();
    rockInst.setMatrixAt(rockPlaced, dummy.matrix);
    const shade = 0.68 + ((i * 13) % 10) * 0.04;
    tint.setRGB(shade, shade * 1.02, shade * 1.07);
    rockInst.setColorAt(rockPlaced, tint);
    rockPlaced++;
  }
  rockInst.count = rockPlaced;
  rockInst.instanceMatrix.needsUpdate = true;
  if (rockInst.instanceColor) rockInst.instanceColor.needsUpdate = true;
  rockInst.computeBoundingSphere();
  foliageAndProps.add(rockInst);

  // 4. Instanced Multi-Blade Grass Tufts strictly off stone/wood decks!
  const tuftGeo = createGrassTuftGeometry();
  ownedGeos.push(tuftGeo);
  const tuftCount = 140;
  const tuftInst = new THREE.InstancedMesh(tuftGeo, grassMat, tuftCount);
  let placed = 0;
  for (let i = 0; i < 480 && placed < tuftCount; i++) {
    const a = i * 1.97;
    const rad = 10 + (i % 18) * 3.2;
    const gx = Math.cos(a) * rad + 16;
    const gz = Math.sin(a) * rad + 6;
    if (isOnPlatformDeck(gx, gz, 1.35)) continue;
    const gy = sampleCoastalHeight(gx, gz);
    if (gy < 2.8 || gy > 18) continue;
    dummy.position.set(gx, gy - 0.06, gz);
    dummy.rotation.set(0, a, (i % 5 - 2) * 0.06);
    const sc = 0.72 + (i % 6) * 0.16;
    dummy.scale.set(sc * 1.15, sc, sc * 1.15);
    dummy.updateMatrix();
    tuftInst.setMatrixAt(placed, dummy.matrix);
    placed++;
  }
  tuftInst.count = placed;
  tuftInst.instanceMatrix.needsUpdate = true;
  tuftInst.computeBoundingSphere();
  foliageAndProps.add(tuftInst);

  // 5. Glowing Blue Arcane Crystal Clusters (cove, Tidal Grotto, shrine, keep, sea stack)
  const crystals: Array<{ mesh: THREE.Mesh; baseY: number; phase: number }> = [];
  const crystalSpots: Array<[number, number, number, number]> = [
    [-7.5, 1.35, 31.0, 1.15],
    [13.5, 1.7, 20.5, 1.3],
    [19.5, 1.7, 24.5, 1.6],
    [24.5, 1.7, 19.5, 1.45],
    [28.0, 1.7, 25.0, 1.1],
    [10.0, 12.8, -32.0, 0.8],
    [43.2, 9.8, 40.2, 1.15],
    [-48.5, 6.2, 11.2, 1.25],
    [-19.5, 0.9, 14.2, 0.9],
  ];
  crystalSpots.forEach(([cx, cy, cz, sc], idx) => {
    const cl = buildCrystalCluster(mats, cx, cy, cz, sc);
    magicAndFx.add(cl.group);
    crystals.push({ mesh: cl.main, baseY: cl.main.position.y, phase: idx * 0.9 });
  });

  // 6. Ancient Rune Obelisks marking crossroads & overlook vistas
  const obeliskSpots: Array<[number, number, number, number]> = [
    [6.5, 5.4, 11.5, 0.4],
    [-10.5, 12.8, -28.0, -0.3],
    [32.5, 8.8, 23.0, 0.2],
  ];
  for (const [ox, oy, oz, rot] of obeliskSpots) {
    const ob = new THREE.Group();
    ob.position.set(ox, oy, oz);
    ob.rotation.y = rot;
    const base = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.6, 1.15), mats.basalt);
    base.position.y = 0.3;
    const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.68, 3.6, 0.68), mats.runeStone);
    shaft.position.y = 2.4;
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.5, 0.9, 4), mats.basalt);
    cap.rotation.y = Math.PI / 4;
    cap.position.y = 4.65;
    ob.add(base, shaft, cap);
    magicAndFx.add(ob);
  }

  // 7. Soft Low Sea Mist Planes hugging surf & cove
  const mistPlanes: Array<{ mesh: THREE.Mesh; baseX: number; phase: number }> = [];
  const mistGeo = new THREE.PlaneGeometry(38, 20);
  mistGeo.rotateX(-Math.PI / 2);
  ownedGeos.push(mistGeo);
  const mistMat = new THREE.MeshBasicMaterial({
    map: tex.softSprite,
    color: 0x7fa2c9,
    transparent: true,
    opacity: 0.16,
    depthWrite: false,
  });
  ownedMats.push(mistMat);
  for (const [mx, my, mz, ph] of [
    [-32, 0.9, 8, 0],
    [-48, 1.25, -16, 1.7],
    [-18, 1.0, 28, 3.1],
    [-60, 1.15, 20, 4.4],
    [18, 2.2, 22, 5.2],
  ]) {
    const m = new THREE.Mesh(mistGeo, mistMat);
    m.position.set(mx, my, mz);
    magicAndFx.add(m);
    mistPlanes.push({ mesh: m, baseX: mx, phase: ph });
  }

  // 8. Drifting Cool Arcane Motes + Warm Coastal Embers
  const moteCount = 90;
  const motePos = new Float32Array(moteCount * 3);
  const moteCol = new Float32Array(moteCount * 3);
  const moteSpd = new Float32Array(moteCount);
  const tmpCol = new THREE.Color();
  for (let i = 0; i < moteCount; i++) {
    const isBlue = i % 2 === 0;
    motePos[i * 3] = (Math.random() - 0.5) * 90;
    motePos[i * 3 + 1] = 2 + Math.random() * 18;
    motePos[i * 3 + 2] = (Math.random() - 0.5) * 90 - 8;
    moteSpd[i] = 0.35 + Math.random() * 0.55;
    tmpCol.setHex(isBlue ? 0x5cd6ff : 0xff9b42);
    moteCol[i * 3] = tmpCol.r;
    moteCol[i * 3 + 1] = tmpCol.g;
    moteCol[i * 3 + 2] = tmpCol.b;
  }
  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
  moteGeo.setAttribute('color', new THREE.BufferAttribute(moteCol, 3));
  ownedGeos.push(moteGeo);
  const moteMat = new THREE.PointsMaterial({
    size: 0.42,
    map: tex.softSprite,
    vertexColors: true,
    transparent: true,
    opacity: 0.68,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  ownedMats.push(moteMat);
  const motes = new THREE.Points(moteGeo, moteMat);
  motes.frustumCulled = false;
  magicAndFx.add(motes);

  return {
    foliageAndProps,
    magicAndFx,
    crystals,
    mistPlanes,
    update: (time: number, dt: number, focusX: number, focusY: number, focusZ: number) => {
      for (let i = 0; i < crystals.length; i++) {
        const c = crystals[i];
        c.mesh.position.y = c.baseY + Math.sin(time * 1.4 + c.phase) * 0.08;
      }
      for (let i = 0; i < mistPlanes.length; i++) {
        const mp = mistPlanes[i];
        mp.mesh.position.x = mp.baseX + Math.sin(time * 0.18 + mp.phase) * 4.5;
      }
      for (let i = 0; i < moteCount; i++) {
        const k = i * 3;
        motePos[k + 1] += moteSpd[i] * dt;
        motePos[k] += Math.sin(time * 0.6 + i) * 0.25 * dt;
        if (motePos[k + 1] > focusY + 22 || Math.hypot(motePos[k] - focusX, motePos[k + 2] - focusZ) > 58) {
          motePos[k] = focusX + (Math.random() - 0.5) * 84;
          motePos[k + 1] = Math.max(1.2, focusY - 2 + Math.random() * 5);
          motePos[k + 2] = focusZ + (Math.random() - 0.5) * 84;
        }
      }
      (moteGeo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    },
    dispose: () => {
      for (const g of ownedGeos) g.dispose();
      for (const m of ownedMats) m.dispose();
    },
  };
}
