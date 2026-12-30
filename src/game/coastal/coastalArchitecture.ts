import * as THREE from 'three';
import { sampleCoastalHeight } from './coastalTerrain';
import type { CoastalTextureSet } from './coastalTextures';

/**
 * Composite 3–12 Part Procedural Dark-Fantasy Coastal Architecture
 *
 * Every structure is deliberately placed to align EXACTLY with COASTAL_PLATFORMS
 * and COASTAL_BOX_COLLIDERS so traversal, ground contact, and silhouettes match.
 * Zero external files / 404s.
 */

export interface CoastalMaterialLib {
  stone: THREE.MeshStandardMaterial;
  stoneDark: THREE.MeshStandardMaterial;
  basalt: THREE.MeshStandardMaterial;
  cobble: THREE.MeshStandardMaterial;
  timber: THREE.MeshStandardMaterial;
  timberDark: THREE.MeshStandardMaterial;
  slate: THREE.MeshStandardMaterial;
  plaster: THREE.MeshStandardMaterial;
  iron: THREE.MeshStandardMaterial;
  clothCrimson: THREE.MeshStandardMaterial;
  clothTattered: THREE.MeshStandardMaterial;
  rope: THREE.MeshStandardMaterial;
  runeStone: THREE.MeshStandardMaterial;
  crystalBlue: THREE.MeshStandardMaterial;
  crystalCore: THREE.MeshBasicMaterial;
  windowWarm: THREE.MeshBasicMaterial;
  flameOuter: THREE.MeshBasicMaterial;
  flameInner: THREE.MeshBasicMaterial;
  dispose: () => void;
}

export function createCoastalMaterials(tex: CoastalTextureSet): CoastalMaterialLib {
  const mats: THREE.Material[] = [];
  const reg = <T extends THREE.Material>(m: T): T => {
    mats.push(m);
    return m;
  };

  return {
    stone: reg(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: tex.castleStoneMap,
        bumpMap: tex.castleStoneBump,
        bumpScale: 0.16,
        roughness: 0.88,
        metalness: 0.05,
      })
    ),
    stoneDark: reg(
      new THREE.MeshStandardMaterial({
        color: 0x8b909a,
        map: tex.castleStoneMap,
        bumpMap: tex.castleStoneBump,
        bumpScale: 0.18,
        roughness: 0.92,
        metalness: 0.04,
      })
    ),
    basalt: reg(
      new THREE.MeshStandardMaterial({
        color: 0xd0d6de,
        map: tex.basaltMap,
        bumpMap: tex.basaltBump,
        bumpScale: 0.24,
        roughness: 0.94,
        metalness: 0.05,
      })
    ),
    cobble: reg(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: tex.cobbleMap,
        bumpMap: tex.cobbleBump,
        bumpScale: 0.14,
        roughness: 0.86,
        metalness: 0.04,
      })
    ),
    timber: reg(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: tex.timberMap,
        bumpMap: tex.timberBump,
        bumpScale: 0.12,
        roughness: 0.9,
        metalness: 0.02,
      })
    ),
    timberDark: reg(
      new THREE.MeshStandardMaterial({
        color: 0x6f5a4a,
        map: tex.timberMap,
        bumpMap: tex.timberBump,
        bumpScale: 0.12,
        roughness: 0.94,
        metalness: 0.02,
      })
    ),
    slate: reg(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: tex.slateRoofMap,
        bumpMap: tex.slateRoofBump,
        bumpScale: 0.16,
        roughness: 0.72,
        metalness: 0.14,
      })
    ),
    plaster: reg(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: tex.plasterMap,
        bumpMap: tex.castleStoneBump,
        bumpScale: 0.06,
        roughness: 0.9,
        metalness: 0.02,
      })
    ),
    iron: reg(
      new THREE.MeshStandardMaterial({
        color: 0x3b424e,
        roughness: 0.42,
        metalness: 0.82,
      })
    ),
    clothCrimson: reg(
      new THREE.MeshStandardMaterial({
        color: 0x7c2224,
        roughness: 0.88,
        metalness: 0.0,
        side: THREE.DoubleSide,
      })
    ),
    clothTattered: reg(
      new THREE.MeshStandardMaterial({
        color: 0x9c9282,
        roughness: 0.92,
        metalness: 0.0,
        side: THREE.DoubleSide,
      })
    ),
    rope: reg(
      new THREE.MeshStandardMaterial({
        color: 0x7a6345,
        roughness: 0.95,
      })
    ),
    runeStone: reg(
      new THREE.MeshStandardMaterial({
        color: 0x2f3b52,
        emissive: new THREE.Color(0x2d9be8),
        emissiveMap: tex.runeGlowMap,
        emissiveIntensity: 1.15,
        roughness: 0.58,
        metalness: 0.2,
      })
    ),
    crystalBlue: reg(
      new THREE.MeshStandardMaterial({
        color: 0x4cc4ff,
        emissive: new THREE.Color(0x1f8fff),
        emissiveIntensity: 0.85,
        roughness: 0.16,
        metalness: 0.1,
        transparent: true,
        opacity: 0.9,
      })
    ),
    crystalCore: reg(new THREE.MeshBasicMaterial({ color: 0x9ce7ff })),
    windowWarm: reg(new THREE.MeshBasicMaterial({ color: 0xffa852 })),
    flameOuter: reg(
      new THREE.MeshBasicMaterial({
        color: 0xff7b28,
        transparent: true,
        opacity: 0.88,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    ),
    flameInner: reg(
      new THREE.MeshBasicMaterial({
        color: 0xffe49a,
        transparent: true,
        opacity: 0.92,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    ),
    dispose: () => {
      for (const m of mats) m.dispose();
    },
  };
}

/** Shared helper: add Gothic pointed stone arch via ExtrudeGeometry. */
function makeGothicArch(
  outerW: number,
  outerH: number,
  openW: number,
  openH: number,
  depth: number,
  mat: THREE.Material
): THREE.Mesh {
  const hw = outerW * 0.5;
  const ow = openW * 0.5;
  const shape = new THREE.Shape();
  shape.moveTo(-hw, 0);
  shape.lineTo(-hw, outerH);
  shape.lineTo(hw, outerH);
  shape.lineTo(hw, 0);
  shape.closePath();

  const hole = new THREE.Path();
  const springY = openH * 0.58;
  hole.moveTo(-ow, 0);
  hole.lineTo(-ow, springY);
  hole.quadraticCurveTo(-ow, openH * 0.9, 0, openH);
  hole.quadraticCurveTo(ow, openH * 0.9, ow, springY);
  hole.lineTo(ow, 0);
  hole.closePath();
  shape.holes.push(hole);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.14,
    bevelSize: 0.12,
    bevelSegments: 2,
  });
  geo.translate(0, 0, -depth * 0.5);
  // Normalize ExtrudeGeometry world-meter UVs so brick masonry matches BoxGeometry density (zero stretching!)
  const uv = geo.attributes.uv as THREE.BufferAttribute;
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const norm = geo.attributes.normal as THREE.BufferAttribute;
  const uvScale = 0.22;
  for (let i = 0; i < pos.count; i++) {
    const nx = Math.abs(norm.getX(i));
    const nz = Math.abs(norm.getZ(i));
    const px = pos.getX(i);
    const py = pos.getY(i);
    const pz = pos.getZ(i);
    if (nx > 0.5) {
      uv.setXY(i, pz * uvScale, py * uvScale);
    } else if (nz > 0.5) {
      uv.setXY(i, px * uvScale, py * uvScale);
    } else {
      uv.setXY(i, px * uvScale, pz * uvScale);
    }
  }
  uv.needsUpdate = true;
  return new THREE.Mesh(geo, mat);
}

/** Shared helper: add extruded pitched gable roof with clean overhangs and normalized UVs. */
function makeGableRoof(w: number, d: number, peakH: number, mat: THREE.Material): THREE.Mesh {
  const hw = w * 0.5;
  const shape = new THREE.Shape();
  shape.moveTo(-hw, 0);
  shape.lineTo(0, peakH);
  shape.lineTo(hw, 0);
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: d,
    bevelEnabled: true,
    bevelThickness: 0.08,
    bevelSize: 0.06,
    bevelSegments: 1,
  });
  geo.translate(0, 0, -d * 0.5);
  const uv = geo.attributes.uv as THREE.BufferAttribute;
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    uv.setXY(i, pos.getZ(i) * 0.26, (pos.getX(i) + pos.getY(i)) * 0.26);
  }
  uv.needsUpdate = true;
  return new THREE.Mesh(geo, mat);
}

/** Build a standing iron torch brazier and return flame mesh for subtle animation. */
export function buildBrazierProp(
  mats: CoastalMaterialLib,
  x: number,
  y: number,
  z: number,
  scale = 1
): { group: THREE.Group; flame: THREE.Mesh; inner: THREE.Mesh } {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.scale.setScalar(scale);

  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.58, 0.36, 6), mats.stoneDark);
  base.position.y = 0.18;
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.16, 1.45, 6), mats.iron);
  shaft.position.y = 1.05;
  const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.24, 0.42, 8), mats.iron);
  bowl.position.y = 1.88;
  const coals = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.32, 0.14, 7), mats.windowWarm);
  coals.position.y = 2.02;
  const flame = new THREE.Mesh(new THREE.ConeGeometry(0.32, 1.05, 6), mats.flameOuter);
  flame.position.y = 2.52;
  const inner = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.65, 6), mats.flameInner);
  inner.position.y = 2.38;

  g.add(base, shaft, bowl, coals, flame, inner);
  return { group: g, flame, inner };
}

/** Build octagonal Beacon Watchtower with flared plinth, string courses, hoarding & slate spire. */
function buildWatchtower(
  mats: CoastalMaterialLib,
  x: number,
  groundY: number,
  z: number,
  radius: number,
  height: number,
  shadowOn: boolean
): { group: THREE.Group; brazierPos: THREE.Vector3; flame: THREE.Mesh; inner: THREE.Mesh } {
  const g = new THREE.Group();
  g.position.set(x, groundY, z);

  // Flared stone plinth anchored deep into cliff
  const plinth = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 1.12, radius * 1.42, 7.5, 8),
    mats.basalt
  );
  plinth.position.y = -2.2;
  plinth.receiveShadow = shadowOn;
  g.add(plinth);

  // Main shaft
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.94, radius * 1.08, height, 8), mats.stone);
  shaft.position.y = height * 0.5 + 1.0;
  shaft.castShadow = shadowOn;
  shaft.receiveShadow = shadowOn;
  g.add(shaft);

  // Decorative stone belt courses
  for (const frac of [0.35, 0.72]) {
    const belt = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 1.06, radius * 1.06, 0.55, 8),
      mats.stoneDark
    );
    belt.position.y = height * frac + 1.0;
    g.add(belt);
  }

  // Slit windows (recessed warm amber glowing arrow slits)
  for (let i = 0; i < 4; i++) {
    const ang = (i * Math.PI) / 2 + 0.35;
    const win = new THREE.Mesh(new THREE.BoxGeometry(0.45, 1.5, 0.3), mats.windowWarm);
    win.position.set(Math.sin(ang) * radius * 0.96, height * 0.55 + 1.0, Math.cos(ang) * radius * 0.96);
    win.rotation.y = ang;
    g.add(win);
  }

  // Corbeled battlement gallery
  const deckY = height + 1.2;
  const corbel = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 1.26, radius * 0.96, 1.4, 8),
    mats.stoneDark
  );
  corbel.position.y = deckY;
  g.add(corbel);

  // Crenellations around tower parapet
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const tooth = new THREE.Mesh(new THREE.BoxGeometry(1.15, 1.35, 0.65), mats.stone);
    tooth.position.set(Math.sin(a) * radius * 1.15, deckY + 1.35, Math.cos(a) * radius * 1.15);
    tooth.rotation.y = a;
    g.add(tooth);
  }

  // Broken conical slate roof on half side so beacon fire burns exposed to the sea
  const roof = new THREE.Mesh(new THREE.ConeGeometry(radius * 1.22, 4.6, 8, 1, false, 0, Math.PI * 1.5), mats.slate);
  roof.position.y = deckY + 4.4;
  roof.rotation.y = 0.6;
  roof.castShadow = shadowOn;
  g.add(roof);

  // Beacon flame cage atop tower
  const cage = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 0.72, 0.75, 8), mats.iron);
  cage.position.y = deckY + 1.2;
  const flame = new THREE.Mesh(new THREE.ConeGeometry(0.82, 2.5, 6), mats.flameOuter);
  flame.position.y = deckY + 2.55;
  const inner = new THREE.Mesh(new THREE.ConeGeometry(0.45, 1.55, 6), mats.flameInner);
  inner.position.y = deckY + 2.25;
  g.add(cage, flame, inner);

  return {
    group: g,
    brazierPos: new THREE.Vector3(x, groundY + deckY + 2.6, z),
    flame,
    inner,
  };
}

/** Build a bespoke multi-part coastal stone & half-timber cottage. */
function buildCoastalCottage(
  mats: CoastalMaterialLib,
  x: number,
  y: number,
  z: number,
  w: number,
  d: number,
  wallH: number,
  rotY: number,
  variant: 'intact' | 'loft' | 'ruined',
  shadowOn: boolean
): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = rotY;

  // Deep anchored stone foundation
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(w + 0.8, 4.2, d + 0.8), mats.basalt);
  plinth.position.y = -1.9;
  plinth.receiveShadow = shadowOn;
  g.add(plinth);

  // Lower stone course
  const stoneH = variant === 'loft' ? wallH * 0.48 : wallH * 0.56;
  const lower = new THREE.Mesh(new THREE.BoxGeometry(w, stoneH, d), mats.stone);
  lower.position.y = stoneH * 0.5;
  lower.castShadow = shadowOn;
  lower.receiveShadow = shadowOn;
  g.add(lower);

  // Upper half-timber plaster storey (slightly jettied on loft!)
  const upperH = wallH - stoneH;
  const jetty = variant === 'loft' ? 0.35 : 0.08;
  const upper = new THREE.Mesh(
    new THREE.BoxGeometry(w + jetty * 2, upperH, d + jetty * 2),
    variant === 'ruined' ? mats.stoneDark : mats.plaster
  );
  upper.position.y = stoneH + upperH * 0.5;
  upper.castShadow = shadowOn;
  upper.receiveShadow = shadowOn;
  g.add(upper);

  // Corner timber posts
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.32, wallH + 0.2, 0.32), mats.timberDark);
      post.position.set(sx * (w * 0.5 + 0.04), wallH * 0.5, sz * (d * 0.5 + 0.04));
      g.add(post);
    }
  }

  // Extruded pitched dark slate roof with ridge beam
  if (variant !== 'ruined') {
    const roof = makeGableRoof(w + 1.4, d + 1.2, 3.0, mats.slate);
    roof.position.y = wallH;
    roof.castShadow = shadowOn;
    const ridge = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.32, d + 1.5), mats.timberDark);
    ridge.position.y = wallH + 2.98;
    g.add(roof, ridge);
  } else {
    // Half-collapsed roof showing exposed rafters
    const halfRoof = makeGableRoof((w + 1.1) * 0.72, d * 0.58, 2.5, mats.slate);
    halfRoof.position.set(-0.4, wallH - 0.1, -d * 0.22);
    g.add(halfRoof);
    for (let i = 0; i < 4; i++) {
      const rafter = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.22, w * 0.75), mats.timberDark);
      rafter.position.set(0.3, wallH + 0.65, -d * 0.35 + i * 1.45);
      rafter.rotation.set(0.12, Math.PI / 2, 0.48);
      g.add(rafter);
    }
  }

  // Stone chimney rising above eaves
  const chimney = new THREE.Mesh(new THREE.BoxGeometry(1.15, wallH + 3.4, 1.15), mats.stoneDark);
  chimney.position.set(w * 0.36, (wallH + 3.4) * 0.5, -d * 0.25);
  const chimCap = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.28, 1.45), mats.basalt);
  chimCap.position.set(w * 0.36, wallH + 3.45, -d * 0.25);
  g.add(chimney, chimCap);

  // Recessed timber doorway & warm hearth window glow
  const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(1.85, 2.55, 0.34), mats.timberDark);
  doorFrame.position.set(-w * 0.15, 1.28, d * 0.5 + 0.08);
  const doorPanel = new THREE.Mesh(new THREE.BoxGeometry(1.32, 2.18, 0.22), mats.timber);
  doorPanel.position.set(-w * 0.15, 1.12, d * 0.5 + 0.14);
  g.add(doorFrame, doorPanel);

  // Front porch canopy awning
  const porch = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.16, 1.35), mats.timberDark);
  porch.position.set(-w * 0.15, 2.75, d * 0.5 + 0.65);
  porch.rotation.x = 0.22;
  g.add(porch);

  // Mullioned warm glowing windows with leaded iron crossbars & stone sills
  for (const [wx, wy] of [
    [w * 0.22, 1.85],
    [0, stoneH + upperH * 0.5],
  ]) {
    if (variant === 'ruined' && wy > 3) continue;
    const wz = d * 0.5 + (wy > stoneH ? jetty : 0) + 0.08;
    const wf = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.42, 0.28), mats.timberDark);
    wf.position.set(wx, wy, wz);
    const sill = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.18, 0.42), mats.stoneDark);
    sill.position.set(wx, wy - 0.72, wz + 0.08);
    const wg = new THREE.Mesh(new THREE.BoxGeometry(0.98, 1.08, 0.22), mats.windowWarm);
    wg.position.set(wx, wy, wz + 0.04);
    const mVert = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.12, 0.28), mats.iron);
    mVert.position.set(wx, wy, wz + 0.06);
    const mHorz = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.08, 0.28), mats.iron);
    mHorz.position.set(wx, wy, wz + 0.06);
    g.add(wf, sill, wg, mVert, mHorz);
  }

  // Horizontal belt beam separating stone base from half-timber upper floor
  const belt = new THREE.Mesh(new THREE.BoxGeometry(w + jetty * 2 + 0.25, 0.22, d + jetty * 2 + 0.25), mats.timberDark);
  belt.position.y = stoneH;
  g.add(belt);

  return g;
}

/** Build detailed weathered shipwreck galleon tilted on reef rocks. */
function buildShipwreckGalleon(mats: CoastalMaterialLib, x: number, z: number, rotY: number): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, -0.35, z);
  g.rotation.set(0.08, rotY, -0.24); // Listing hard on reef

  // Curved hull via extruded boat cross-section
  const hullShape = new THREE.Shape();
  hullShape.moveTo(-2.7, 3.0);
  hullShape.quadraticCurveTo(-2.9, 0.2, -1.2, -1.3);
  hullShape.lineTo(1.2, -1.3);
  hullShape.quadraticCurveTo(2.9, 0.2, 2.7, 3.0);
  hullShape.lineTo(2.25, 3.0);
  hullShape.quadraticCurveTo(2.3, 0.5, 0.9, -0.75);
  hullShape.lineTo(-0.9, -0.75);
  hullShape.quadraticCurveTo(-2.3, 0.5, -2.25, 3.0);
  hullShape.closePath();

  const hullGeo = new THREE.ExtrudeGeometry(hullShape, { depth: 11.2, bevelEnabled: false });
  hullGeo.translate(0, 0, -5.6);
  const hull = new THREE.Mesh(hullGeo, mats.timberDark);
  g.add(hull);

  // Broken inner deck planking
  const deck = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.35, 9.8), mats.timber);
  deck.position.set(0, 1.85, 0);
  g.add(deck);

  // Stern castle remnant
  const stern = new THREE.Mesh(new THREE.BoxGeometry(4.8, 2.4, 3.1), mats.timberDark);
  stern.position.set(0, 3.15, -4.1);
  const sternWin = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.85, 0.24), mats.windowWarm);
  sternWin.position.set(0, 3.1, -5.66);
  g.add(stern, sternWin);

  // Exposed curved ribs along broken starboard side
  for (let i = -3; i <= 3; i++) {
    const rib = new THREE.Mesh(new THREE.BoxGeometry(0.24, 2.6, 0.26), mats.timber);
    rib.position.set(2.45, 2.45, i * 1.45);
    rib.rotation.z = -0.22;
    g.add(rib);
  }

  // Bowsprit jutting seaward
  const bowsprit = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.24, 5.4, 6), mats.timber);
  bowsprit.position.set(0, 3.4, 7.2);
  bowsprit.rotation.x = Math.PI * 0.36;
  g.add(bowsprit);

  // Snapped main mast + cross yard + tattered sail strip
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.34, 11.5, 7), mats.timberDark);
  mast.position.set(0, 6.2, -0.4);
  mast.rotation.z = 0.14;
  const yard = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 6.8, 6), mats.timber);
  yard.position.set(-0.6, 8.2, -0.4);
  yard.rotation.set(0.08, 0.25, Math.PI * 0.44);
  const sail = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 3.2, 4, 3), mats.clothTattered);
  sail.position.set(-0.7, 6.8, -0.15);
  sail.rotation.set(0.24, 0.25, 0.12);
  // Subtle billowing distortion
  const sp = sail.geometry.attributes.position;
  for (let i = 0; i < sp.count; i++) {
    sp.setZ(i, Math.sin(sp.getX(i) * 0.9) * 0.45 + Math.cos(sp.getY(i) * 1.3) * 0.2);
  }
  sail.geometry.computeVertexNormals();
  g.add(mast, yard, sail);

  return g;
}

/** Build abandoned wooden rowboat. */
function buildRowboat(mats: CoastalMaterialLib, x: number, y: number, z: number, rotY: number, tilt = 0.12): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.set(tilt * 0.5, rotY, tilt);

  const hull = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.62, 3.8, 7, 1, false, 0, Math.PI), mats.timberDark);
  hull.rotation.set(0, Math.PI / 2, Math.PI / 2);
  hull.scale.set(1, 1, 0.72);
  hull.position.y = 0.42;
  const bench1 = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.12, 0.4), mats.timber);
  bench1.position.set(0, 0.56, -0.4);
  const bench2 = bench1.clone();
  bench2.position.z = 0.65;
  const oar = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 2.8, 5), mats.timber);
  oar.position.set(0.2, 0.66, 0.1);
  oar.rotation.set(Math.PI / 2, 0.3, 0);
  g.add(hull, bench1, bench2, oar);
  return g;
}

/** Build abandoned market stall with ribbed sloped canvas awning, valance flaps, lantern & supplies. */
function buildMarketStall(mats: CoastalMaterialLib, x: number, y: number, z: number, rotY: number): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = rotY;
  for (const sx of [-1.75, 1.75]) {
    for (const sz of [-1.15, 1.15]) {
      const h = sz < 0 ? 2.95 : 2.38;
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.18, h, 0.18), mats.timberDark);
      post.position.set(sx, h * 0.5, sz);
      g.add(post);
    }
    const sideBeam = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.16, 2.55), mats.timberDark);
    sideBeam.position.set(sx, 2.66, 0);
    sideBeam.rotation.x = 0.24;
    g.add(sideBeam);
  }
  const canopy = new THREE.Mesh(new THREE.BoxGeometry(4.05, 0.14, 2.95), mats.clothCrimson);
  canopy.position.set(0, 2.74, 0);
  canopy.rotation.x = 0.24;
  // Front drooping cloth valance flap
  const valance = new THREE.Mesh(new THREE.BoxGeometry(4.05, 0.36, 0.08), mats.clothCrimson);
  valance.position.set(0, 2.26, 1.42);
  // Hanging small warm lantern under stall eaves
  const hook = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.34, 5), mats.iron);
  hook.position.set(1.42, 2.15, 1.12);
  const lantern = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.32, 0.24), mats.windowWarm);
  lantern.position.set(1.42, 1.88, 1.12);
  const counter = new THREE.Mesh(new THREE.BoxGeometry(3.35, 0.96, 0.95), mats.timber);
  counter.position.set(0, 0.48, 0.55);
  const counterTop = new THREE.Mesh(new THREE.BoxGeometry(3.55, 0.12, 1.15), mats.timberDark);
  counterTop.position.set(0, 0.99, 0.55);
  const crate = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.72, 0.78), mats.timber);
  crate.position.set(-0.95, 0.36, -0.45);
  const sack = new THREE.Mesh(new THREE.DodecahedronGeometry(0.36, 0), mats.clothTattered);
  sack.scale.set(1, 0.85, 0.85);
  sack.position.set(0.65, 0.3, -0.5);
  g.add(canopy, valance, hook, lantern, counter, counterTop, crate, sack);
  return g;
}

/** Build wooden crates & iron-hooped barrels cluster. */
export function buildDockClutter(mats: CoastalMaterialLib, x: number, y: number, z: number, seed = 0): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  const barrel1 = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.33, 0.95, 8), mats.timber);
  barrel1.position.set(0, 0.48, 0);
  const hoop = new THREE.Mesh(new THREE.TorusGeometry(0.35, 0.03, 5, 10), mats.iron);
  hoop.rotation.x = Math.PI / 2;
  hoop.position.set(0, 0.72, 0);
  const barrel2 = barrel1.clone();
  barrel2.position.set(0.78, 0.48, 0.25);
  const crate = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.85, 0.92), mats.timberDark);
  crate.position.set(-0.72, 0.42, 0.32);
  crate.rotation.y = 0.28 + seed * 0.4;
  g.add(barrel1, hoop, barrel2, crate);
  return g;
}

export interface CoastalArchitectureResult {
  fortifications: THREE.Group;
  docksAndShips: THREE.Group;
  settlement: THREE.Group;
  caveAndStacks: THREE.Group;
  flames: Array<{ flame: THREE.Mesh; inner: THREE.Mesh; phase: number }>;
  beaconLightPositions: THREE.Vector3[];
}

export function buildCoastalArchitecture(
  mats: CoastalMaterialLib,
  isSoftwareGl: boolean
): CoastalArchitectureResult {
  const shadowOn = !isSoftwareGl;
  const fortifications = new THREE.Group();
  fortifications.name = 'aurelion_fortifications';
  const docksAndShips = new THREE.Group();
  docksAndShips.name = 'aurelion_docks_and_ships';
  const settlement = new THREE.Group();
  settlement.name = 'aurelion_settlement';
  const caveAndStacks = new THREE.Group();
  caveAndStacks.name = 'aurelion_cave_and_stacks';

  const flames: Array<{ flame: THREE.Mesh; inner: THREE.Mesh; phase: number }> = [];
  const beaconLightPositions: THREE.Vector3[] = [];

  // =========================================================================
  // 1. MOONLIT LANDING (Spawn Bastion Terrace + Causeway Ramp + Braziers)
  // =========================================================================
  const spawnPad = new THREE.Mesh(new THREE.BoxGeometry(19.0, 5.2, 17.5), mats.stoneDark);
  spawnPad.position.set(0, 5.4 - 2.6, 5.25);
  spawnPad.receiveShadow = shadowOn;
  const spawnTop = new THREE.Mesh(new THREE.BoxGeometry(19.2, 0.22, 17.7), mats.cobble);
  spawnTop.position.set(0, 5.31, 5.25);
  spawnTop.receiveShadow = shadowOn;
  fortifications.add(spawnPad, spawnTop);

  // Low ruined stone parapet corners framing ocean vista without blocking camera
  for (const sx of [-1, 1]) {
    const corner = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.35, 1.2), mats.stone);
    corner.position.set(sx * 7.8, 5.4 + 0.65, -2.6);
    fortifications.add(corner);
    const br = buildBrazierProp(mats, sx * 4.4, 5.4, -2.4, 0.95);
    fortifications.add(br.group);
    flames.push({ flame: br.flame, inner: br.inner, phase: sx * 1.4 });
  }
  beaconLightPositions.push(new THREE.Vector3(0, 8.2, -1.8));

  // Grand North Causeway Ramp climbing from Moonlit Landing (z=-2, y=5.4) to Crownwall Gatehouse (z=-25, y=12.8)
  const rampLen = Math.hypot(23, 7.4);
  const rampSlope = Math.atan2(7.4, 23);
  const causeway = new THREE.Mesh(new THREE.BoxGeometry(12.4, 1.2, rampLen + 0.6), mats.cobble);
  causeway.position.set(2.0, (5.4 + 12.8) * 0.5 - 0.6, -13.5);
  causeway.rotation.x = rampSlope;
  causeway.receiveShadow = shadowOn;
  fortifications.add(causeway);
  // Retaining stone buttress beneath causeway
  const causewaySub = new THREE.Mesh(new THREE.BoxGeometry(12.0, 12.0, rampLen), mats.basalt);
  causewaySub.position.set(2.0, 2.2, -13.5);
  causewaySub.rotation.x = rampSlope;
  fortifications.add(causewaySub);

  // Parapet stone pillars lining causeway
  for (let i = 0; i < 4; i++) {
    const t = i / 3;
    const pz = -3 - t * 19;
    const py = 5.4 + t * 7.4;
    for (const sx of [-1, 1]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(1.15, 2.2, 1.15), mats.stone);
      post.position.set(2 + sx * 5.8, py + 0.6, pz);
      fortifications.add(post);
      if (i === 1 || i === 3) {
        const br = buildBrazierProp(mats, 2 + sx * 5.8, py + 1.7, pz, 0.72);
        fortifications.add(br.group);
        flames.push({ flame: br.flame, inner: br.inner, phase: i * 1.1 + sx });
      }
    }
  }

  // Stone beach descent stairs from Spawn south-west down to Ashen Pebble Beach
  const beachLen = Math.hypot(12, 4.15);
  const beachRamp = new THREE.Mesh(new THREE.BoxGeometry(7.0, 0.9, beachLen), mats.stone);
  beachRamp.position.set(-1.0, (5.4 + 1.25) * 0.5 - 0.45, 19.0);
  beachRamp.rotation.x = -Math.atan2(4.15, 12);
  beachRamp.receiveShadow = shadowOn;
  fortifications.add(beachRamp);

  // =========================================================================
  // 2. CROWNWALL RUINED KEEP, GATEHOUSE, COLLAPSED NAVE & WATCHTOWERS
  // =========================================================================
  // Courtyard stone terrace deck
  const keepDeck = new THREE.Mesh(new THREE.BoxGeometry(42, 4.8, 30), mats.stoneDark);
  keepDeck.position.set(9, 12.8 - 2.4, -39);
  keepDeck.receiveShadow = shadowOn;
  const keepCobble = new THREE.Mesh(new THREE.BoxGeometry(42.2, 0.24, 30.2), mats.cobble);
  keepCobble.position.set(9, 12.71, -39);
  keepCobble.receiveShadow = shadowOn;
  fortifications.add(keepDeck, keepCobble);

  // Gothic Pointed Arch Gatehouse framing north entrance at (2, 12.8, -25)
  const gateArch = makeGothicArch(16.0, 12.0, 7.6, 8.6, 3.2, mats.stone);
  gateArch.position.set(2, 12.8, -25);
  gateArch.castShadow = shadowOn;
  gateArch.receiveShadow = shadowOn;
  fortifications.add(gateArch);

  // Flanking corner turrets, battlements & raised iron portcullis grate on Gatehouse
  for (const sx of [-1, 1]) {
    const turret = new THREE.Mesh(new THREE.CylinderGeometry(1.75, 2.05, 14.5, 8), mats.stoneDark);
    turret.position.set(2 + sx * 7.8, 12.8 + 7.25, -24.6);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(2.05, 3.2, 8), mats.slate);
    cap.position.set(2 + sx * 7.8, 12.8 + 16.0, -24.6);
    fortifications.add(turret, cap);
  }
  for (let i = -3; i <= 3; i++) {
    const merlon = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.45, 3.3), mats.stoneDark);
    merlon.position.set(2 + i * 2.1, 12.8 + 12.7, -25);
    fortifications.add(merlon);
  }
  // Raised dark iron portcullis teeth visible inside arch crown
  for (let i = -2; i <= 2; i++) {
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 2.6, 5), mats.iron);
    bar.position.set(2 + i * 1.15, 12.8 + 7.2, -25);
    fortifications.add(bar);
  }

  // Flanking crenellated curtain walls
  for (const [wx, ww] of [
    [-9.5, 10.0],
    [15.5, 15.0],
  ]) {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(ww, 8.6, 2.8), mats.stone);
    wall.position.set(wx, 12.8 + 4.3, -25);
    wall.castShadow = shadowOn;
    fortifications.add(wall);
    const teeth = Math.max(2, Math.floor(ww / 3.2));
    for (let i = 0; i < teeth; i++) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.5, 2.9), mats.stoneDark);
      m.position.set(wx - ww * 0.5 + 1.2 + i * 3.1, 12.8 + 9.2, -25);
      fortifications.add(m);
    }
  }
  // Crimson banners draped from gatehouse flanking walls
  for (const bx of [-4.6, 8.6]) {
    const banner = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 6.2), mats.clothCrimson);
    banner.position.set(bx, 18.8, -23.15);
    fortifications.add(banner);
  }
  beaconLightPositions.push(new THREE.Vector3(2, 17.5, -23.0));

  // Elevated West Rampart Walkway (y = 16.4)
  const rampart = new THREE.Mesh(new THREE.BoxGeometry(15.2, 3.6, 6.0), mats.stoneDark);
  rampart.position.set(-3.5, 12.8 + 1.8, -50);
  rampart.receiveShadow = shadowOn;
  fortifications.add(rampart);

  // Collapsed Gothic Nave & Keep Rear Hall (10, 12.8, -49) with stone buttresses & lancet windows
  const keepHall = new THREE.Mesh(new THREE.BoxGeometry(16, 14.5, 10.5), mats.stone);
  keepHall.position.set(10, 12.8 + 7.25, -49.5);
  keepHall.castShadow = shadowOn;
  keepHall.receiveShadow = shadowOn;
  fortifications.add(keepHall);

  for (const bx of [2.5, 6.2, 13.8, 17.5]) {
    const buttress = new THREE.Mesh(new THREE.BoxGeometry(1.4, 13.5, 2.2), mats.stoneDark);
    buttress.position.set(bx, 12.8 + 6.75, -43.8);
    fortifications.add(buttress);
  }
  // Tall Gothic lancet amber windows inside nave facade
  for (const wx of [7.6, 10.0, 12.4]) {
    const win = new THREE.Mesh(new THREE.BoxGeometry(0.95, wx === 10 ? 4.8 : 3.2, 0.45), mats.windowWarm);
    win.position.set(wx, 12.8 + 8.6, -44.2);
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.14, wx === 10 ? 5.0 : 3.4, 0.6), mats.iron);
    frame.position.set(wx, 12.8 + 8.6, -44.15);
    fortifications.add(win, frame);
  }

  const naveArch = makeGothicArch(14.5, 16.5, 6.4, 11.2, 2.0, mats.stone);
  naveArch.position.set(10, 12.8, -43.2);
  naveArch.castShadow = shadowOn;
  fortifications.add(naveArch);

  const keepRoof = makeGableRoof(17.4, 11.2, 5.4, mats.slate);
  keepRoof.position.set(10, 12.8 + 14.4, -49.5);
  keepRoof.scale.set(1, 1, 0.72); // Partially collapsed front roof
  fortifications.add(keepRoof);

  // Ruined Gothic colonnade flanking the Keep courtyard
  for (const cx of [-3.5, 22.5]) {
    for (let i = 0; i < 3; i++) {
      const col = new THREE.Mesh(
        new THREE.CylinderGeometry(0.62, 0.78, i === 1 ? 6.2 : 8.5, 8),
        mats.stone
      );
      col.position.set(cx, 12.8 + (i === 1 ? 3.1 : 4.25), -31 - i * 5.2);
      col.castShadow = shadowOn;
      fortifications.add(col);
    }
  }

  // Glowing Blue Astral Altar centered in Keep Courtyard
  const altarBase = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 3.1, 0.7, 8), mats.basalt);
  altarBase.position.set(10, 12.8 + 0.35, -36);
  const altarRune = new THREE.Mesh(new THREE.CylinderGeometry(1.85, 1.85, 0.14, 12), mats.runeStone);
  altarRune.position.set(10, 12.8 + 0.72, -36);
  const altarSpire = new THREE.Mesh(new THREE.OctahedronGeometry(0.95, 0), mats.crystalBlue);
  altarSpire.scale.set(0.7, 1.8, 0.7);
  altarSpire.position.set(10, 12.8 + 2.6, -36);
  fortifications.add(altarBase, altarRune, altarSpire);
  beaconLightPositions.push(new THREE.Vector3(10, 15.6, -36));

  // Two Hero Octagonal Beacon Watchtowers
  const westTower = buildWatchtower(mats, -24, 10.4, -38, 3.3, 18.5, shadowOn);
  const eastTower = buildWatchtower(mats, 25, 12.6, -48, 3.6, 21.5, shadowOn);
  fortifications.add(westTower.group, eastTower.group);
  flames.push({ flame: westTower.flame, inner: westTower.inner, phase: 0.7 });
  flames.push({ flame: eastTower.flame, inner: eastTower.inner, phase: 2.3 });
  beaconLightPositions.push(westTower.brazierPos);

  // Stone bridge connecting Keep courtyard west to Beacon Watchtower spur
  const wbLen = Math.hypot(10, 2.2);
  const westBridge = new THREE.Mesh(new THREE.BoxGeometry(wbLen, 1.0, 6.8), mats.stone);
  westBridge.position.set(-15.5, 11.2, -38);
  westBridge.rotation.z = Math.atan2(2.2, 10);
  const wbArchPier = new THREE.Mesh(new THREE.BoxGeometry(2.8, 12.0, 5.2), mats.basalt);
  wbArchPier.position.set(-15.5, 5.0, -38);
  fortifications.add(westBridge, wbArchPier);

  // =========================================================================
  // 3. OLD HARBOR PIERS, RAMP, DOCKSIDE CRANE, SHIPWRECK & BOATS
  // =========================================================================
  // Ramp descending west from Moonlit Landing (x=-8.5, y=5.4) -> Pier Main (x=-19.5, y=1.9)
  const dockRampLen = Math.hypot(11, 3.5);
  const dockRamp = new THREE.Mesh(new THREE.BoxGeometry(dockRampLen, 0.45, 5.8), mats.timber);
  dockRamp.position.set(-14.0, (5.4 + 1.9) * 0.5 - 0.22, 0.5);
  dockRamp.rotation.z = Math.atan2(3.5, 11);
  dockRamp.receiveShadow = shadowOn;
  docksAndShips.add(dockRamp);

  // Main timber pier (x: -39..-14, z: -3.5..3.5, y=1.9)
  const pierMain = new THREE.Mesh(new THREE.BoxGeometry(25.0, 0.42, 7.0), mats.timber);
  pierMain.position.set(-26.5, 1.69, 0);
  pierMain.receiveShadow = shadowOn;
  docksAndShips.add(pierMain);

  // North jetty angling toward the shipwreck galleon (x: -29..-22.5, z: -21..-3)
  const pierNorth = new THREE.Mesh(new THREE.BoxGeometry(6.5, 0.42, 18.0), mats.timber);
  pierNorth.position.set(-25.75, 1.69, -12);
  pierNorth.receiveShadow = shadowOn;
  docksAndShips.add(pierNorth);

  // Beach landing dock stairs (x: -19.5..-14, z: 3..12, y: 1.9 -> 1.15)
  const bDockLen = Math.hypot(9, 0.75);
  const beachDock = new THREE.Mesh(new THREE.BoxGeometry(5.5, 0.36, bDockLen), mats.timber);
  beachDock.position.set(-16.75, 1.4, 7.5);
  beachDock.rotation.x = -Math.atan2(0.75, 9);
  docksAndShips.add(beachDock);

  // Heavy oak pilings driven deep into seabed beneath piers
  for (const [px, pz] of [
    [-16, -3.2], [-22, -3.2], [-29, -3.2], [-37, -3.2],
    [-16, 3.2], [-22, 3.2], [-29, 3.2], [-37, 3.2],
    [-28.6, -9], [-22.9, -9], [-28.6, -15], [-22.9, -15], [-28.6, -20.5], [-22.9, -20.5],
  ]) {
    const piling = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.32, 6.2, 7), mats.timberDark);
    piling.position.set(px, -0.35, pz);
    docksAndShips.add(piling);
  }

  // Dockside wooden jib crane with rope anchored EXACTLY at boom tip + suspended cargo crate
  const cranePost = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.32, 6.4, 7), mats.timberDark);
  cranePost.position.set(-34.5, 1.9 + 3.2, -2.4);
  const boomAngle = -0.35;
  const boomLen = 5.2;
  const boomCenterX = -36.2;
  const boomCenterY = 1.9 + 6.0;
  const craneBoom = new THREE.Mesh(new THREE.BoxGeometry(boomLen, 0.28, 0.28), mats.timber);
  craneBoom.position.set(boomCenterX, boomCenterY, -2.4);
  craneBoom.rotation.z = boomAngle;
  // Exact seaward tip of angled boom
  const tipX = boomCenterX - Math.cos(boomAngle) * (boomLen * 0.5);
  const tipY = boomCenterY - Math.sin(boomAngle) * (boomLen * 0.5);
  const ropeLen = 3.5;
  const craneRope = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, ropeLen, 5), mats.rope);
  craneRope.position.set(tipX, tipY - ropeLen * 0.5, -2.4);
  const craneCrate = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.95, 1.05), mats.timberDark);
  craneCrate.position.set(tipX, tipY - ropeLen - 0.42, -2.4);
  craneCrate.rotation.y = 0.35;
  docksAndShips.add(cranePost, craneBoom, craneRope, craneCrate);

  const dockBr = buildBrazierProp(mats, -37.2, 1.9, 2.2, 0.9);
  docksAndShips.add(dockBr.group);
  flames.push({ flame: dockBr.flame, inner: dockBr.inner, phase: 3.1 });
  docksAndShips.add(buildDockClutter(mats, -19.2, 1.9, -2.2, 1));
  docksAndShips.add(buildDockClutter(mats, -24.2, 1.9, -16.8, 2));

  // Hero Shipwreck Galleon & 2 abandoned wooden rowboats
  docksAndShips.add(buildShipwreckGalleon(mats, -30.5, -23.0, 0.36));
  docksAndShips.add(buildRowboat(mats, -8.5, sampleCoastalHeight(-8.5, 22) + 0.05, 22, -0.7, 0.22));
  docksAndShips.add(buildRowboat(mats, -20.5, 0.02, -9.2, 1.2, 0.05));

  // =========================================================================
  // 4. CRIMSON RIDGE ABANDONED HAMLET & SUSPENDED ROPE BRIDGE
  // =========================================================================
  // Suspended timber & rope bridge from Moonlit Landing (x=8.5, y=5.4) -> Hamlet (x=25.5, y=8.8)
  const brLen = Math.hypot(17, 3.4);
  const brSlope = Math.atan2(3.4, 17);
  const eastBridge = new THREE.Mesh(new THREE.BoxGeometry(brLen + 0.5, 0.42, 5.4), mats.timber);
  eastBridge.position.set(17.0, (5.4 + 8.8) * 0.5 - 0.2, 5.5);
  eastBridge.rotation.z = brSlope;
  eastBridge.receiveShadow = shadowOn;
  settlement.add(eastBridge);
  for (const sz of [3.0, 8.0]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(brLen, 0.14, 0.14), mats.rope);
    rail.position.set(17.0, (5.4 + 8.8) * 0.5 + 1.0, sz);
    rail.rotation.z = brSlope;
    settlement.add(rail);
  }
  for (const px of [9.0, 24.8]) {
    const py = px < 15 ? 5.4 : 8.8;
    for (const sz of [3.0, 8.0]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.32, 2.6, 0.32), mats.timberDark);
      post.position.set(px, py + 0.85, sz);
      settlement.add(post);
    }
  }

  // Hamlet stone terrace deck
  const hamletPad = new THREE.Mesh(new THREE.BoxGeometry(26, 4.6, 34), mats.stoneDark);
  hamletPad.position.set(37, 8.8 - 2.3, 9);
  const hamletCobble = new THREE.Mesh(new THREE.BoxGeometry(26.2, 0.22, 34.2), mats.cobble);
  hamletCobble.position.set(37, 8.71, 9);
  hamletCobble.receiveShadow = shadowOn;
  settlement.add(hamletPad, hamletCobble);

  // 3 Distinct Coastal Cottages
  settlement.add(buildCoastalCottage(mats, 34.5, 8.8, -1.2, 9.0, 7.2, 5.4, 0.08, 'intact', shadowOn));
  settlement.add(buildCoastalCottage(mats, 45.8, 8.8, 9.0, 9.5, 7.2, 6.8, -Math.PI / 2, 'loft', shadowOn));
  settlement.add(buildCoastalCottage(mats, 40.0, 8.8, 20.5, 8.2, 6.8, 4.8, Math.PI - 0.1, 'ruined', shadowOn));

  // Market stalls / tents & hamlet props
  settlement.add(buildMarketStall(mats, -4.5, 5.4, 4.2, 0.35));
  settlement.add(buildMarketStall(mats, 29.0, 8.8, 14.0, -0.5));
  settlement.add(buildDockClutter(mats, 30.2, 8.8, 4.8, 3));

  const hamBr = buildBrazierProp(mats, 28.0, 8.8, 8.8, 0.92);
  settlement.add(hamBr.group);
  flames.push({ flame: hamBr.flame, inner: hamBr.inner, phase: 4.5 });
  beaconLightPositions.push(new THREE.Vector3(28.0, 11.4, 8.8));

  // Overlook path south from Hamlet to Seaward Shrine
  const shrineTrail = new THREE.Mesh(new THREE.BoxGeometry(8.5, 0.6, 11.2), mats.cobble);
  shrineTrail.position.set(38.5, 9.15, 30.5);
  shrineTrail.rotation.x = Math.atan2(1.2, 11);
  settlement.add(shrineTrail);

  // Astral Sea Shrine overlooking the entire southern horizon
  const shrineBase = new THREE.Mesh(new THREE.CylinderGeometry(3.6, 4.2, 0.7, 8), mats.basalt);
  shrineBase.position.set(39.5, 9.8 + 0.35, 39.0);
  const shrineArch = makeGothicArch(6.8, 7.2, 3.6, 5.4, 1.3, mats.stone);
  shrineArch.position.set(39.5, 10.1, 39.0);
  shrineArch.rotation.y = -0.55;
  const shrineRune = new THREE.Mesh(new THREE.OctahedronGeometry(0.75, 0), mats.crystalBlue);
  shrineRune.scale.set(0.65, 1.65, 0.65);
  shrineRune.position.set(39.5, 12.6, 39.0);
  settlement.add(shrineBase, shrineArch, shrineRune);

  // Split-rail coastal safety fences along Hamlet cliff edges
  for (let i = 0; i < 4; i++) {
    const f = new THREE.Group();
    f.position.set(25.2, 8.8, -5.0 + i * 2.5);
    f.rotation.y = Math.PI / 2;
    const rail1 = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.14, 0.12), mats.timber);
    rail1.position.y = 1.05;
    const rail2 = rail1.clone();
    rail2.position.y = 0.58;
    const p1 = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.28, 0.18), mats.timberDark);
    p1.position.set(-1.1, 0.64, 0);
    const p2 = p1.clone();
    p2.position.x = 1.1;
    f.add(rail1, rail2, p1, p2);
    settlement.add(f);
  }

  // =========================================================================
  // 5. SHATTERED VIADUCT, SEA STACK RUIN & TIDAL GROTTO CAVE MOUTH
  // =========================================================================
  // Broken stone viaduct stepping-piers rooted solidly deep beneath ocean floor
  for (const [vx, vz, vw, vd, vh] of [
    [-26.0, 7.75, 7.0, 5.5, 2.1],
    [-34.5, 8.0, 6.0, 5.0, 2.5],
  ]) {
    const totalH = vh + 8.5;
    const pier = new THREE.Mesh(new THREE.BoxGeometry(vw, totalH, vd), mats.stone);
    pier.position.set(vx, vh - totalH * 0.5, vz);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(vw + 0.4, 0.34, vd + 0.4), mats.cobble);
    cap.position.set(vx, vh - 0.14, vz);
    caveAndStacks.add(pier, cap);
  }
  // Wooden Tidewatch Catwalk climbing up to Sea Stack Spire deck (x=-38.5->-46.5, y=2.8->5.2)
  const cwLen = Math.hypot(8, 2.4);
  const catwalk = new THREE.Mesh(new THREE.BoxGeometry(cwLen + 0.4, 0.36, 4.0), mats.timber);
  catwalk.position.set(-42.5, 3.85, 8.2);
  catwalk.rotation.z = -Math.atan2(2.4, 8);
  caveAndStacks.add(catwalk);

  // Tidewatch Ruin atop hero Sea Stack (-52.5, 6.2, 8)
  const stackDeck = new THREE.Mesh(new THREE.CylinderGeometry(6.8, 7.9, 10.2, 9), mats.basalt);
  stackDeck.position.set(-52, 6.2 - 5.1, 8);
  const stackArch = makeGothicArch(8.5, 11.2, 4.2, 7.8, 1.8, mats.stone);
  stackArch.position.set(-53, 6.2, 7);
  stackArch.rotation.y = 0.52;
  const stackBeacon = new THREE.Mesh(new THREE.OctahedronGeometry(1.15, 0), mats.crystalBlue);
  stackBeacon.scale.set(0.75, 1.9, 0.75);
  stackBeacon.position.set(-53, 10.6, 7);
  caveAndStacks.add(stackDeck, stackArch, stackBeacon);
  beaconLightPositions.push(new THREE.Vector3(-53, 11.0, 7));

  // Tidal Grotto Carved Stone Entrance Archway & Enclosed Basalt Sea-Cave Vault
  const grottoArch = makeGothicArch(11.6, 8.8, 5.4, 5.4, 2.8, mats.basalt);
  grottoArch.position.set(11.6, 1.45, 22.0);
  grottoArch.rotation.y = Math.PI / 2;
  caveAndStacks.add(grottoArch);

  const grottoFloor = new THREE.Mesh(new THREE.BoxGeometry(20.6, 1.4, 13.6), mats.basalt);
  grottoFloor.position.set(21.2, 1.0, 22.5);
  caveAndStacks.add(grottoFloor);

  // Enclosed overlapping basalt cave ceiling boulders & side cliff walls
  const vaultSlabGeo = new THREE.DodecahedronGeometry(4.8, 0);
  const vaultPlacements: Array<[number, number, number, number, number, number]> = [
    [16.0, 8.4, 22.5, 1.35, 0.52, 1.65],
    [22.5, 8.8, 22.0, 1.45, 0.56, 1.75],
    [28.5, 8.5, 22.8, 1.25, 0.5, 1.5],
    [18.5, 5.2, 15.2, 1.3, 1.05, 0.78],
    [25.5, 5.6, 15.5, 1.25, 1.15, 0.85],
    [18.5, 5.2, 29.8, 1.3, 1.05, 0.78],
    [25.5, 5.5, 29.5, 1.25, 1.1, 0.85],
  ];
  vaultPlacements.forEach(([vx, vy, vz, sx, sy, sz], i) => {
    const rock = new THREE.Mesh(vaultSlabGeo, mats.basalt);
    rock.position.set(vx, vy, vz);
    rock.scale.set(sx, sy, sz);
    rock.rotation.set(0.14 * (i % 3), i * 0.8, 0.12 * ((i + 1) % 2));
    caveAndStacks.add(rock);
  });

  // Grotto side rib pillars + wooden exit scaffolding climbing south-east to Hamlet terrace
  for (const gx of [16, 22, 27.5]) {
    for (const gz of [17.4, 27.6]) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.96, 7.6, 6), mats.basalt);
      col.position.set(gx, 4.9, gz);
      caveAndStacks.add(col);
    }
  }
  const scafLen = Math.hypot(8.5, 7.1);
  const scaffold = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.42, scafLen), mats.timber);
  scaffold.position.set(29.8, (1.7 + 8.8) * 0.5, 27.2);
  scaffold.rotation.x = Math.atan2(7.1, 8.5);
  caveAndStacks.add(scaffold);

  return {
    fortifications,
    docksAndShips,
    settlement,
    caveAndStacks,
    flames,
    beaconLightPositions,
  };
}
