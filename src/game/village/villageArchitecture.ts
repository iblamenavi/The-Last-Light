import * as THREE from 'three';
import type { CoastalMaterialLib } from '../coastal/coastalArchitecture';
import { sampleCoastalHeight } from '../coastal/coastalTerrain';
import {
  sampleVillageHeight,
  VILLAGE_BUILDINGS,
  VILLAGE_PLATFORMS,
  VILLAGE_PROGRESSION_GATES,
} from './villageLayout';
import {
  VILLAGE_HANGING_BANNERS,
  VILLAGE_PARKOUR_ANCHORS,
} from './villageParkourMap';
import type { VillageBuildingDef } from './villageTypes';

/**
 * Aurelion Abandoned Village — Composite Dark-Fantasy Medieval 3D Builder
 *
 * Reconstructs every building archetype from the architectural reference sheet
 * as multi-part 3D geometry (never bare placeholder boxes), strictly aligned with
 * VILLAGE_BUILDINGS, VILLAGE_PLATFORMS, VILLAGE_PROGRESSION_GATES, and
 * VILLAGE_PARKOUR_ANCHORS. Optimized with shared geometries & InstancedMesh.
 */

export interface AnimatedBanner {
  mesh: THREE.Mesh;
  baseRotX: number;
  phase: number;
}

export interface AnimatedFlame {
  outer: THREE.Mesh;
  inner: THREE.Mesh;
  phase: number;
}

export interface VillageArchitectureResult {
  viaducts: THREE.Group;
  buildings: THREE.Group;
  parkourProps: THREE.Group;
  underground: THREE.Group;
  foliageAndProps: THREE.Group;
  banners: AnimatedBanner[];
  flames: AnimatedFlame[];
  dispose: () => void;
}

function addBox(
  parent: THREE.Object3D,
  w: number,
  h: number,
  d: number,
  mat: THREE.Material,
  x: number,
  y: number,
  z: number,
  rotY = 0,
  rotX = 0,
  rotZ = 0,
  castShadow = false
): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  m.rotation.set(rotX, rotY, rotZ);
  if (castShadow) m.castShadow = true;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

function addGableRoof(
  parent: THREE.Object3D,
  w: number,
  d: number,
  roofH: number,
  mat: THREE.Material,
  trimMat: THREE.Material,
  baseY: number,
  overhang = 0.55
): void {
  const rw = w + overhang * 2;
  const rd = d + overhang * 2;
  const slopeLen = Math.hypot(rd * 0.5, roofH);
  const slopeAng = Math.atan2(roofH, rd * 0.5);

  const left = new THREE.Mesh(new THREE.BoxGeometry(rw, 0.28, slopeLen), mat);
  left.position.set(0, baseY + roofH * 0.5, -rd * 0.25);
  left.rotation.x = slopeAng;
  parent.add(left);

  const right = new THREE.Mesh(new THREE.BoxGeometry(rw, 0.28, slopeLen), mat);
  right.position.set(0, baseY + roofH * 0.5, rd * 0.25);
  right.rotation.x = -slopeAng;
  parent.add(right);

  // Ridge beam cap
  addBox(parent, rw + 0.15, 0.3, 0.32, trimMat, 0, baseY + roofH + 0.06, 0);

  // Triangular gable end infill walls
  const shape = new THREE.Shape();
  shape.moveTo(-d * 0.5, 0);
  shape.lineTo(0, roofH);
  shape.lineTo(d * 0.5, 0);
  shape.closePath();
  const gableGeo = new THREE.ExtrudeGeometry(shape, { depth: w, bevelEnabled: false });
  gableGeo.rotateY(Math.PI / 2);
  gableGeo.translate(-w * 0.5, baseY, 0);
  const gable = new THREE.Mesh(gableGeo, trimMat);
  parent.add(gable);
}

function addCrenellations(
  parent: THREE.Object3D,
  w: number,
  d: number,
  y: number,
  mat: THREE.Material,
  spacing = 2.0
): void {
  const countX = Math.max(2, Math.floor(w / spacing));
  for (let i = 0; i <= countX; i++) {
    const px = -w * 0.48 + (i / countX) * w * 0.96;
    addBox(parent, 0.85, 0.95, 0.65, mat, px, y + 0.48, -d * 0.48);
    addBox(parent, 0.85, 0.95, 0.65, mat, px, y + 0.48, d * 0.48);
  }
  const countZ = Math.max(2, Math.floor(d / spacing));
  for (let i = 1; i < countZ; i++) {
    const pz = -d * 0.48 + (i / countZ) * d * 0.96;
    addBox(parent, 0.65, 0.95, 0.85, mat, -w * 0.48, y + 0.48, pz);
    addBox(parent, 0.65, 0.95, 0.85, mat, w * 0.48, y + 0.48, pz);
  }
}

function addWindowsOnWall(
  parent: THREE.Object3D,
  count: number,
  span: number,
  y: number,
  z: number,
  frameMat: THREE.Material,
  glowMat: THREE.Material,
  isZAxis = false
): void {
  for (let i = 0; i < count; i++) {
    const off = count === 1 ? 0 : -span * 0.34 + (i / (count - 1)) * span * 0.68;
    const g = new THREE.Group();
    addBox(g, 0.95, 1.35, 0.16, frameMat, 0, 0, 0);
    addBox(g, 0.66, 1.05, 0.2, glowMat, 0, 0, 0);
    addBox(g, 1.12, 0.16, 0.32, frameMat, 0, -0.7, 0.08);
    if (isZAxis) {
      g.position.set(z, y, off);
      g.rotation.y = Math.PI / 2;
    } else {
      g.position.set(off, y, z);
    }
    parent.add(g);
  }
}

function addTorchBrazier(
  parent: THREE.Object3D,
  flames: AnimatedFlame[],
  mats: CoastalMaterialLib,
  x: number,
  y: number,
  z: number,
  scale = 1.0,
  phase = 0
): void {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.scale.setScalar(scale);

  const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.26, 1.35, 6), mats.iron);
  stand.position.y = 0.68;
  g.add(stand);

  const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.2, 0.36, 7), mats.iron);
  bowl.position.y = 1.48;
  g.add(bowl);

  const outer = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.78, 6), mats.flameOuter);
  outer.position.y = 1.98;
  g.add(outer);

  const inner = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.45, 5), mats.flameInner);
  inner.position.y = 1.88;
  g.add(inner);

  flames.push({ outer, inner, phase });
  parent.add(g);
}

/** Builds a detailed multi-part medieval building strictly matching its VillageBuildingDef. */
function buildVillageStructure(
  def: VillageBuildingDef,
  mats: CoastalMaterialLib,
  tileMat: THREE.MeshStandardMaterial,
  mossStoneMat: THREE.MeshStandardMaterial,
  sealMats: THREE.MeshBasicMaterial[],
  flames: AnimatedFlame[],
  isSoftwareGl: boolean
): THREE.Group {
  const g = new THREE.Group();
  g.name = def.id;
  g.position.set(def.x, def.y, def.z);
  g.rotation.y = def.rotY;

  const { width: w, depth: d, height: h } = def;
  const primaryWall =
    def.material === 'timber'
      ? mats.timber
      : def.material === 'plaster'
        ? mats.plaster
        : def.damage === 'ruined'
          ? mossStoneMat
          : mats.stone;
  const upperWall = def.material === 'mixed' ? mats.plaster : primaryWall;
  const roofMat = def.roofStyle === 'hipped_tile' ? tileMat : mats.slate;

  // Underground halls & crypt vault have dedicated sculpted interior architecture below
  if (def.kind === 'crypt_vault' || (def.kind === 'catacomb_entrance' && def.width > 12)) {
    return g;
  }

  // ---- Gatehouse (Twin Crenellated Towers + Gothic Arch + Iron Portcullis) ----
  if (def.kind === 'gatehouse') {
    const towerW = d * 0.28;
    addBox(g, w, h, towerW, mats.stone, 0, h * 0.5, -d * 0.36, 0, 0, 0, !isSoftwareGl);
    addBox(g, w, h, towerW, mats.stone, 0, h * 0.5, d * 0.36, 0, 0, 0, !isSoftwareGl);
    // Bridge parapet spanning over arch opening
    const archTopH = h * 0.44;
    const upperH = h * 0.36;
    addBox(g, w * 0.96, upperH, d * 0.52, mats.stoneDark, 0, archTopH + upperH * 0.5, 0);
    // Pointed arch trim + crenellated tops
    addCrenellations(g, w, towerW, h, mats.stone);
    for (const sz of [-1, 1]) {
      const top = new THREE.Group();
      top.position.set(0, h, sz * d * 0.36);
      addCrenellations(top, w, towerW, 0, mats.stone, 1.8);
      g.add(top);
    }
    // Iron portcullis bars on main gatehouse
    if (def.id === 'vb_outer_gatehouse' || def.id === 'vb_east_gatehouse') {
      for (let i = -3; i <= 3; i++) {
        addBox(g, 0.22, archTopH + 0.5, 0.22, mats.iron, 0, archTopH * 0.5, i * 1.15);
      }
      for (let j = 1; j <= 3; j++) {
        addBox(g, 0.26, 0.22, d * 0.46, mats.iron, 0, j * (archTopH / 3.8), 0);
      }
    }
    addTorchBrazier(g, flames, mats, -w * 0.56, 0, -d * 0.24, 1.15, def.x * 0.1);
    addTorchBrazier(g, flames, mats, -w * 0.56, 0, d * 0.24, 1.15, def.x * 0.1 + 1.2);
    return g;
  }

  // ---- Bridge House (Open Passage Arch Underneath + Upper Gallery + Steep Roof) ----
  if (def.kind === 'bridge_house') {
    const pierD = d * 0.28;
    addBox(g, w, 5.8, pierD, mats.stone, 0, 2.9, -d * 0.36);
    addBox(g, w, 5.8, pierD, mats.stone, 0, 2.9, d * 0.36);
    // Upper spanning half-timber storey
    addBox(g, w * 1.06, 4.8, d * 1.02, mats.plaster, 0, 8.2, 0);
    // Dark timber framing ribs
    for (const sx of [-1, 0, 1]) {
      addBox(g, 0.35, 4.9, d * 1.04, mats.timberDark, sx * w * 0.48, 8.2, 0);
    }
    addBox(g, w * 1.08, 0.45, d * 1.05, mats.timberDark, 0, 5.8, 0);
    addBox(g, w * 1.08, 0.45, d * 1.05, mats.timberDark, 0, 10.6, 0);
    // Open window frames on west & east sides
    addWindowsOnWall(g, 1, d, 8.4, -w * 0.54, mats.timberDark, mats.windowWarm, true);
    addWindowsOnWall(g, 1, d, 8.4, w * 0.54, mats.timberDark, mats.windowWarm, true);
    addGableRoof(g, w * 1.04, d * 1.02, 3.2, mats.slate, mats.timberDark, 10.6);
    return g;
  }

  // ---- Chapel Ruins (Hollow Gothic Nave, Flying Buttresses, Rose Frame, Altar & Domed Bell Lantern) ----
  if (def.kind === 'chapel') {
    const wallT = 1.2;
    const naveH = 12.2;
    // Left, right & back hollow walls
    addBox(g, wallT, naveH, d, mats.stone, -w * 0.5 + wallT * 0.5, naveH * 0.5, 0);
    addBox(g, wallT, naveH, d, mats.stone, w * 0.5 - wallT * 0.5, naveH * 0.5, 0);
    addBox(g, w, naveH + 2.5, wallT, mats.stone, 0, (naveH + 2.5) * 0.5, -d * 0.5 + wallT * 0.5);
    // Front twin flanking piers (open wide portal!)
    addBox(g, w * 0.3, naveH, wallT, mats.stone, -w * 0.35, naveH * 0.5, d * 0.5 - wallT * 0.5);
    addBox(g, w * 0.3, naveH, wallT, mats.stone, w * 0.35, naveH * 0.5, d * 0.5 - wallT * 0.5);
    addBox(g, w * 0.48, 3.6, wallT, mats.stoneDark, 0, naveH - 1.8, d * 0.5 - wallT * 0.5);
    // Flying buttresses along both flanks
    for (let i = -2; i <= 2; i++) {
      const bz = i * (d * 0.2);
      for (const sx of [-1, 1]) {
        addBox(g, 1.8, naveH * 0.72, 1.1, mats.stoneDark, sx * (w * 0.5 + 0.9), naveH * 0.36, bz);
        addBox(g, 2.2, 0.7, 0.85, mats.stone, sx * (w * 0.5 + 0.55), naveH * 0.82, bz, 0, 0, -sx * 0.45);
      }
    }
    // Choir loft slab & broken vaulted roof ribs
    addBox(g, w - 1.8, 0.7, 5.5, mats.stoneDark, 0, 6.5, -d * 0.36);
    for (let i = -2; i <= 1; i++) {
      const bz = i * 4.2;
      addBox(g, w * 0.44, 0.6, 0.7, mats.stoneDark, -w * 0.22, naveH + 1.2, bz, 0, 0, 0.55);
      addBox(g, w * 0.44, 0.6, 0.7, mats.stoneDark, w * 0.22, naveH + 1.2, bz, 0, 0, -0.55);
    }
    // Rose window stone ring above rear altar
    const rose = new THREE.Mesh(new THREE.TorusGeometry(2.35, 0.32, 8, 18), mats.stoneDark);
    rose.position.set(0, 10.6, -d * 0.5 + 0.8);
    g.add(rose);
    // Central ruined dome lantern
    const drum = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.6, 3.2, 8), mats.stone);
    drum.position.set(0, naveH + 2.2, -d * 0.24);
    g.add(drum);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(3.2, 10, 7, 0, Math.PI * 2, 0, Math.PI * 0.55), mats.slate);
    dome.position.set(0, naveH + 3.6, -d * 0.24);
    g.add(dome);
    // Altar inside nave
    addBox(g, 3.6, 1.15, 1.6, mats.stoneDark, 0, 0.58, -d * 0.34);
    addTorchBrazier(g, flames, mats, -3.4, 0, -d * 0.26, 1.0, 0.5);
    addTorchBrazier(g, flames, mats, 3.4, 0, -d * 0.26, 1.0, 2.0);
    return g;
  }

  // ---- Hollow Survivor Shelter Chambers (Enterable!) ----
  if (def.kind === 'shelter_room') {
    const wallH = h * 0.72;
    addBox(g, w, wallH, 0.6, mats.timberDark, 0, wallH * 0.5, -d * 0.5 + 0.3);
    addBox(g, 0.6, wallH, d, mats.timberDark, -w * 0.5 + 0.3, wallH * 0.5, 0);
    addBox(g, 0.6, wallH, d, mats.timberDark, w * 0.5 - 0.3, wallH * 0.5, 0);
    // Front low timber walls leaving wide shelter entry open
    addBox(g, w * 0.32, wallH, 0.6, mats.timberDark, -w * 0.34, wallH * 0.5, d * 0.5 - 0.3);
    addBox(g, w * 0.32, wallH, 0.6, mats.timberDark, w * 0.34, wallH * 0.5, d * 0.5 - 0.3);
    addGableRoof(g, w + 0.6, d + 0.6, 2.5, mats.slate, mats.timberDark, wallH);
    if (def.id === 'vb_shelter_hall') {
      // Warm central campfire stone ring & fire
      const ring = new THREE.Mesh(new THREE.TorusGeometry(1.15, 0.28, 6, 10), mats.basalt);
      ring.rotation.x = Math.PI / 2;
      ring.position.set(0, 0.2, 0);
      g.add(ring);
      addTorchBrazier(g, flames, mats, 0, 0, 0, 1.35, 0.8);
      // Benches
      addBox(g, 3.8, 0.55, 0.75, mats.timber, 0, 0.28, 3.2);
      addBox(g, 3.8, 0.55, 0.75, mats.timber, 0, 0.28, -3.2);
    } else if (def.id === 'vb_shelter_bunks') {
      // Refugee straw sleeping cots
      for (let i = 0; i < 3; i++) {
        addBox(g, 2.3, 0.45, 1.15, mats.timber, -2.5, 0.23, -3.0 + i * 3.0);
        addBox(g, 2.0, 0.2, 0.95, mats.clothTattered, -2.5, 0.52, -3.0 + i * 3.0);
      }
    }
    return g;
  }

  // ---- Catacomb Descent Shaft Hood (Open Vertical Drop!) ----
  if (def.kind === 'catacomb_entrance') {
    for (const sx of [-1, 1]) {
      addBox(g, 0.9, h, d, mats.stone, sx * (w * 0.5 - 0.45), h * 0.5, 0);
    }
    addBox(g, w, h, 0.9, mats.stone, 0, h * 0.5, -d * 0.5 + 0.45);
    addBox(g, w + 0.6, 0.6, d + 0.6, mats.stoneDark, 0, h, 0);
    addTorchBrazier(g, flames, mats, -w * 0.4, 0, d * 0.56, 0.9, def.z);
    return g;
  }

  // ---- Navi's Residence (Hollow Enterable Upper Hall + Front Balcony + Steep Gable Manor) ----
  if (def.id === 'vb_navi_manor') {
    // Stone lower storey (open doorway south!)
    const lowH = 5.0;
    addBox(g, 0.9, lowH, d, mats.stone, -w * 0.5 + 0.45, lowH * 0.5, 0);
    addBox(g, 0.9, lowH, d, mats.stone, w * 0.5 - 0.45, lowH * 0.5, 0);
    addBox(g, w, lowH, 0.9, mats.stone, 0, lowH * 0.5, -d * 0.5 + 0.45);
    addBox(g, w * 0.34, lowH, 0.9, mats.stone, -w * 0.33, lowH * 0.5, d * 0.5 - 0.45);
    addBox(g, w * 0.34, lowH, 0.9, mats.stone, w * 0.33, lowH * 0.5, d * 0.5 - 0.45);
    // Upper hall floor & overhanging timber walls
    const midH = 6.2;
    addBox(g, w + 0.8, 0.5, d + 0.8, mats.timberDark, 0, lowH, 0);
    addBox(g, 0.9, midH, d + 0.4, mats.plaster, -w * 0.5 + 0.2, lowH + midH * 0.5, 0);
    addBox(g, 0.9, midH, d + 0.4, mats.plaster, w * 0.5 - 0.2, lowH + midH * 0.5, 0);
    addBox(g, w * 0.36, midH, 0.85, mats.plaster, -w * 0.32, lowH + midH * 0.5, d * 0.5 + 0.1);
    addBox(g, w * 0.36, midH, 0.85, mats.plaster, w * 0.32, lowH + midH * 0.5, d * 0.5 + 0.1);
    addBox(g, w * 0.36, midH, 0.85, mats.plaster, -w * 0.32, lowH + midH * 0.5, -d * 0.5 - 0.1);
    addBox(g, w * 0.36, midH, 0.85, mats.plaster, w * 0.32, lowH + midH * 0.5, -d * 0.5 - 0.1);
    // Timber framing + prominent South Balcony deck & railing
    addBox(g, w * 0.92, 0.4, 3.6, mats.timberDark, 0, lowH, d * 0.5 + 1.8);
    addBox(g, w * 0.92, 0.22, 0.24, mats.timber, 0, lowH + 1.05, d * 0.5 + 3.45);
    for (const bx of [-4.8, -1.6, 1.6, 4.8]) {
      addBox(g, 0.25, 1.1, 0.25, mats.timberDark, bx, lowH + 0.55, d * 0.5 + 3.45);
    }
    // Steep slate roof + tall chimney
    addGableRoof(g, w + 0.9, d + 0.9, 4.4, mats.slate, mats.timberDark, lowH + midH);
    addBox(g, 1.6, 5.2, 1.6, mats.stoneDark, -w * 0.32, lowH + midH + 3.1, -d * 0.15);
    addTorchBrazier(g, flames, mats, -2.8, 0, d * 0.5 + 1.2, 1.05, 1.1);
    addTorchBrazier(g, flames, mats, 2.8, 0, d * 0.5 + 1.2, 1.05, 2.2);
    return g;
  }

  // ---- Wayfarer / Reliquary Shrines ----
  if (def.kind === 'shrine') {
    const base = new THREE.Mesh(new THREE.CylinderGeometry(w * 0.48, w * 0.54, 1.0, 8), mats.stoneDark);
    base.position.y = 0.5;
    g.add(base);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI * 0.25;
      addBox(g, 0.65, h * 0.68, 0.65, mats.stone, Math.cos(a) * w * 0.34, h * 0.34 + 0.8, Math.sin(a) * d * 0.34);
    }
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(w * 0.44, w * 0.44, 0.7, 8), mats.stoneDark);
    ring.position.y = h * 0.72;
    g.add(ring);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(w * 0.38, 8, 6, 0, Math.PI * 2, 0, Math.PI * 0.55), mats.slate);
    dome.position.y = h * 0.74;
    g.add(dome);
    const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.55, 0), sealMats[0]);
    orb.position.y = 2.6;
    g.add(orb);
    return g;
  }

  // ---- Defensive Curtain Wall ----
  if (def.kind === 'defensive_wall') {
    addBox(g, w, h, d, mats.stone, 0, h * 0.5, 0, 0, 0, 0, !isSoftwareGl);
    // Stone buttress ribs along west face
    if (d > w) {
      const ribs = Math.max(2, Math.floor(d / 6.5));
      for (let i = 0; i <= ribs; i++) {
        const rz = -d * 0.42 + (i / ribs) * d * 0.84;
        addBox(g, 1.4, h * 0.78, 1.3, mats.stoneDark, -w * 0.5 - 0.5, h * 0.39, rz);
      }
    }
    if (def.roofStyle === 'flat_crenellated') {
      addCrenellations(g, w, d, h, mats.stoneDark, 2.4);
    }
    return g;
  }

  // ---- Watchtowers & Broken Watchtower ----
  if (def.kind === 'watchtower' || def.kind === 'ruined_tower') {
    const plinthH = 2.2;
    addBox(g, w * 1.12, plinthH, d * 1.12, mats.basalt, 0, plinthH * 0.5, 0);
    const mainH = h * (def.damage === 'ruined' ? 0.78 : 0.92);
    addBox(g, w, mainH, d, mats.stone, 0, mainH * 0.5, 0, 0, 0, 0, !isSoftwareGl);

    // Corner masonry quoins
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        addBox(g, 1.1, mainH + 0.2, 1.1, mats.stoneDark, sx * (w * 0.48), mainH * 0.5, sz * (d * 0.48));
      }
    }
    // Mid-height timber battlement deck & warm slit windows
    if (h >= 18) {
      addBox(g, w * 1.16, 0.55, d * 1.16, mats.timberDark, 0, mainH * 0.52, 0);
      addWindowsOnWall(g, 2, w, mainH * 0.72, d * 0.51, mats.stoneDark, mats.windowWarm);
    }
    if (def.roofStyle === 'domed_bell') {
      const drum = new THREE.Mesh(new THREE.CylinderGeometry(w * 0.4, w * 0.44, 3.2, 8), mats.stoneDark);
      drum.position.y = mainH + 1.6;
      g.add(drum);
      const dome = new THREE.Mesh(new THREE.SphereGeometry(w * 0.41, 10, 7, 0, Math.PI * 2, 0, Math.PI * 0.55), mats.slate);
      dome.position.y = mainH + 3.0;
      g.add(dome);
      const spire = new THREE.Mesh(new THREE.ConeGeometry(0.32, 3.4, 6), mats.iron);
      spire.position.y = mainH + 6.2;
      g.add(spire);
    } else if (def.roofStyle === 'collapsed') {
      // Jagged broken stone crown matching the Broken Watchtower silhouette!
      addBox(g, w * 0.48, 3.8, d * 0.35, mats.stone, -w * 0.24, mainH + 1.6, -d * 0.32);
      addBox(g, w * 0.32, 2.2, d * 0.32, mats.stoneDark, w * 0.28, mainH + 0.9, -d * 0.28);
      addBox(g, w * 0.35, 1.4, d * 0.28, mossStoneMat, -w * 0.28, mainH + 0.5, d * 0.3);
      addTorchBrazier(g, flames, mats, 0, mainH, 0, 1.25, def.x * 0.05);
    } else {
      addCrenellations(g, w * 1.08, d * 1.08, mainH, mats.stoneDark, 1.9);
    }
    return g;
  }

  // ---- Generic Medieval Multi-Storey Buildings (House, Large House, Shop, Workshop, Blacksmith, Barracks, Storehouse, Balcony House, Ruined Building) ----
  const groundH = Math.min(4.6, h * 0.45);
  const upperH = Math.max(0, h - groundH - (def.roofStyle === 'collapsed' ? 0.6 : 1.6));

  // Stone foundation plinth
  addBox(g, w * 1.04, groundH, d * 1.04, def.material === 'stone' ? primaryWall : mats.stone, 0, groundH * 0.5, 0, 0, 0, 0, !isSoftwareGl);

  if (upperH > 1.0) {
    // Classic medieval overhanging upper jetty storey
    const jetty = def.kind === 'house' || def.kind === 'large_house' || def.kind === 'balcony_house' ? 1.08 : 1.0;
    addBox(g, w * jetty, upperH, d * jetty, upperWall, 0, groundH + upperH * 0.5, 0);
    // Timber cross-beams & corner posts
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        addBox(g, 0.38, upperH + 0.15, 0.38, mats.timberDark, sx * w * jetty * 0.5, groundH + upperH * 0.5, sz * d * jetty * 0.5);
      }
    }
    addBox(g, w * jetty + 0.15, 0.36, d * jetty + 0.15, mats.timberDark, 0, groundH + 0.08, 0);
    addBox(g, w * jetty + 0.15, 0.36, d * jetty + 0.15, mats.timberDark, 0, groundH + upperH, 0);
  }

  // Roof archetype
  const roofBaseY = groundH + upperH;
  if (def.roofStyle === 'gable_slate' || def.roofStyle === 'gable_steep') {
    const rh = def.roofStyle === 'gable_steep' ? 3.8 : 2.6;
    addGableRoof(g, w * 1.05, d * 1.05, rh, roofMat, mats.timberDark, roofBaseY);
  } else if (def.roofStyle === 'hipped_tile') {
    const pyr = new THREE.Mesh(new THREE.ConeGeometry(Math.max(w, d) * 0.72, 3.0, 4), tileMat);
    pyr.position.y = roofBaseY + 1.5;
    pyr.rotation.y = Math.PI * 0.25;
    pyr.scale.set(w / Math.max(w, d), 1, d / Math.max(w, d));
    g.add(pyr);
  } else if (def.roofStyle === 'awning_cloth') {
    addBox(g, w * 1.02, 0.35, d * 1.02, mats.timberDark, 0, roofBaseY + 0.15, 0);
    // Draped crimson merchant awning canopy
    addBox(g, w * 0.96, 0.18, 2.8, mats.clothCrimson, 0, groundH - 0.7, d * 0.5 + 1.2, 0, 0.32, 0);
    addBox(g, 0.24, groundH - 0.9, 0.24, mats.timberDark, -w * 0.42, (groundH - 0.9) * 0.5, d * 0.5 + 2.3);
    addBox(g, 0.24, groundH - 0.9, 0.24, mats.timberDark, w * 0.42, (groundH - 0.9) * 0.5, d * 0.5 + 2.3);
  } else if (def.roofStyle === 'collapsed') {
    // Exposed rafters & jagged masonry wall fragments
    addBox(g, w * 0.42, 2.1, 0.75, mossStoneMat, -w * 0.25, roofBaseY + 0.9, -d * 0.42);
    addBox(g, 0.75, 1.8, d * 0.55, mossStoneMat, w * 0.44, roofBaseY + 0.7, -d * 0.15);
    for (let r = -1; r <= 1; r++) {
      addBox(g, 0.32, 0.28, d * 0.92, mats.timberDark, r * (w * 0.28), roofBaseY + 0.25, 0, 0.08, 0.14, 0);
    }
  }

  // Balcony projection
  if (def.hasBalcony) {
    addBox(g, w * 0.72, 0.28, 1.75, mats.timberDark, 0, groundH + 0.1, d * 0.5 + 0.85);
    addBox(g, w * 0.72, 0.18, 0.18, mats.timber, 0, groundH + 1.0, d * 0.5 + 1.62);
    for (const bx of [-w * 0.32, 0, w * 0.32]) {
      addBox(g, 0.2, 0.95, 0.2, mats.timberDark, bx, groundH + 0.55, d * 0.5 + 1.62);
    }
  }

  // Warm recessed windows
  if (def.hasWindows) {
    const winCount = w >= 10 ? 3 : 2;
    addWindowsOnWall(g, winCount, w, groundH + Math.max(1.8, upperH * 0.52), d * 0.54, mats.timberDark, mats.windowWarm);
    addWindowsOnWall(g, Math.max(1, winCount - 1), w, groundH + Math.max(1.8, upperH * 0.52), -d * 0.54, mats.timberDark, mats.windowWarm);
  }

  // Stone chimney for houses, workshops & blacksmith
  if (def.kind === 'blacksmith' || def.kind === 'house' || def.kind === 'large_house' || def.kind === 'workshop') {
    const chH = def.kind === 'blacksmith' ? h + 3.4 : h + 1.8;
    addBox(g, 1.35, chH * 0.45, 1.35, mats.stoneDark, w * 0.3, chH * 0.75, -d * 0.25);
  }

  return g;
}

/** Builds physical Highland Stone Viaducts connecting Coastal Opening -> Village – Moonlit Approach. */
function buildCoastToVillageViaducts(mats: CoastalMaterialLib, flames: AnimatedFlame[]): THREE.Group {
  const g = new THREE.Group();
  g.name = 'village_coast_viaducts';

  const buildSpan = (
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    zCenter: number,
    width: number,
    pierCount: number
  ) => {
    const len = x1 - x0;
    const dx = len;
    const dy = y1 - y0;
    const slopeLen = Math.hypot(dx, dy);
    const angle = Math.atan2(dy, dx);

    const deck = new THREE.Mesh(new THREE.BoxGeometry(slopeLen, 1.1, width), mats.cobble);
    deck.position.set((x0 + x1) * 0.5, (y0 + y1) * 0.5 - 0.55, zCenter);
    deck.rotation.z = angle;
    g.add(deck);

    // Side parapet curbs & low stone rails
    for (const sz of [-1, 1]) {
      const wall = new THREE.Mesh(new THREE.BoxGeometry(slopeLen, 1.05, 0.55), mats.stone);
      wall.position.set((x0 + x1) * 0.5, (y0 + y1) * 0.5 + 0.5, zCenter + sz * (width * 0.5 - 0.28));
      wall.rotation.z = angle;
      g.add(wall);
    }

    // Stout masonry piers grounded cleanly into the coastal ravine floor below
    for (let i = 0; i <= pierCount; i++) {
      const t = i / pierCount;
      const px = x0 + dx * t;
      const py = y0 + dy * t;
      const terrY = Math.min(
        sampleCoastalHeight(Math.min(px, 129.9), zCenter),
        px >= 122 ? sampleVillageHeight(px, zCenter) : 999
      );
      const baseY = Math.min(py - 2.0, terrY - 2.0);
      const pierH = Math.max(2.0, py - 0.8 - baseY);
      addBox(g, 2.8, pierH, width * 0.86, mats.stoneDark, px, baseY + pierH * 0.5, zCenter);
      // Warm guide braziers on alternating viaduct piers
      if (i > 0 && i < pierCount && i % 2 === 1) {
        addTorchBrazier(g, flames, mats, px, py + 0.95, zCenter - width * 0.44, 0.85, px * 0.08);
      }
    }
  };

  // Primary Highland Stone Viaduct: Crimson Ridge Hamlet (x=48, y=8.8) -> Mid-Ridge Landing (x=96, y=20.5) -> Village Approach (x=140, y=20.5)
  buildSpan(48.0, 8.8, 96.0, 20.5, 0.2, 5.6, 5);
  // Mid-Ridge Gate Pier platform & twin stone portal pillars
  addBox(g, 13.0, 9.0, 6.8, mats.stoneDark, 101.5, 16.0, 0.2);
  addBox(g, 13.0, 0.8, 6.8, mats.cobble, 101.5, 20.1, 0.2);
  addBox(g, 1.8, 6.2, 1.8, mats.stone, 96.0, 23.6, -2.5);
  addBox(g, 1.8, 6.2, 1.8, mats.stone, 96.0, 23.6, 2.9);
  addTorchBrazier(g, flames, mats, 96.0, 26.6, -2.5, 0.95, 0.4);
  addTorchBrazier(g, flames, mats, 96.0, 26.6, 2.9, 0.95, 1.6);
  buildSpan(107.0, 20.5, 140.0, 20.5, 0.2, 6.2, 3);

  // Secondary Crownwall Keep High Trail (elevated cleanly clear over the northern cliff crest!)
  buildSpan(29.0, 12.8, 92.0, 31.0, -33.75, 5.2, 5);
  buildSpan(91.0, 31.0, 158.0, 31.0, -33.25, 5.4, 5);
  // Connecting masonry stair landing from Keep High Gallery down to North Gate Sentry Tower
  addBox(g, 8.0, 6.0, 8.0, mats.stoneDark, 158.0, 28.0, -33.25);

  return g;
}

/** Builds subterranean Underground Catacombs + Three-Seal Crypt monumental interior chambers. */
function buildUndergroundChambers(
  mats: CoastalMaterialLib,
  mossStoneMat: THREE.MeshStandardMaterial,
  sealMats: THREE.MeshBasicMaterial[],
  flames: AnimatedFlame[]
): THREE.Group {
  const g = new THREE.Group();
  g.name = 'village_underground_chambers';

  // ---- Underground Catacombs (x: 248..296, z: -42..-10, y: 10.5..17.5) ----
  const catCX = 272;
  const catCZ = -26;
  const catW = 48;
  const catD = 32;
  addBox(g, catW, 0.8, catD, mats.cobble, catCX, 10.1, catCZ);
  addBox(g, catW, 1.0, catD, mossStoneMat, catCX, 17.9, catCZ);
  // Bounding catacomb masonry walls
  addBox(g, 1.6, 8.0, catD, mossStoneMat, 248, 14.0, catCZ);
  addBox(g, 1.6, 8.0, catD, mossStoneMat, 296, 14.0, catCZ);
  addBox(g, catW, 8.0, 1.6, mossStoneMat, catCX, 14.0, -42);
  // South wall with wide vaulted opening into Crypt Tunnel (x: 280..294)
  addBox(g, 32, 8.0, 1.6, mossStoneMat, 264, 14.0, -10);
  // Vaulted columns & arches matching cylinder colliders
  for (const [px, pz] of [
    [260, -32], [274, -32], [260, -18], [274, -18],
  ]) {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.15, 7.2, 8), mats.stoneDark);
    col.position.set(px, 14.1, pz);
    g.add(col);
    addBox(g, 2.5, 0.65, 2.5, mats.stone, px, 17.2, pz);
    addTorchBrazier(g, flames, mats, px, 10.5, pz + 1.5, 0.85, px + pz);
  }
  // Ribbed overhead catacomb arches
  for (const rz of [-32, -25, -18]) {
    addBox(g, 46, 0.9, 1.1, mats.stoneDark, catCX, 17.1, rz);
  }
  // Tunnel connecting Catacombs down into Three-Seal Crypt
  addBox(g, 14.5, 0.8, 14.5, mats.cobble, 287, 9.2, -5, 0, -0.14, 0);
  addBox(g, 1.6, 8.0, 15.0, mossStoneMat, 280, 13.0, -5);
  addBox(g, 1.6, 8.0, 15.0, mossStoneMat, 294, 13.0, -5);

  // ---- Three-Seal Crypt (x: 280..316, z: -5..25, y: 8.5..18.0) ----
  const crCX = 298;
  const crCZ = 10;
  addBox(g, 36, 0.9, 30, mats.cobble, crCX, 8.05, crCZ);
  addBox(g, 36, 1.2, 30, mats.stoneDark, crCX, 18.4, crCZ);
  addBox(g, 1.8, 10.2, 30, mats.stoneDark, 280, 13.4, crCZ);
  addBox(g, 1.8, 10.2, 30, mats.stoneDark, 316, 13.4, crCZ);
  addBox(g, 36, 10.2, 1.8, mats.stoneDark, crCX, 13.4, 25);
  addBox(g, 20, 10.2, 1.8, mats.stoneDark, 306, 13.4, -5);
  // Monumental Sealed Vault Door on Eastern Wall
  addBox(g, 1.4, 7.6, 9.2, mats.iron, 314.8, 12.3, crCZ);
  const gateRing = new THREE.Mesh(new THREE.TorusGeometry(2.6, 0.34, 8, 20), sealMats[1]);
  gateRing.rotation.y = Math.PI / 2;
  gateRing.position.set(314.0, 12.4, crCZ);
  g.add(gateRing);

  // Three Distinct Ancient Seal Pedestals (Azure, Amber, Crimson — matching future puzzles)
  const seals: Array<[number, number, number]> = [
    [290, 10, 0],
    [300, 2, 1],
    [300, 18, 2],
  ];
  for (const [sx, sz, si] of seals) {
    const ped = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.35, 2.2, 8), mats.stone);
    ped.position.set(sx, 9.6, sz);
    g.add(ped);
    const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.65, 0), sealMats[si]);
    crystal.position.set(sx, 11.7, sz);
    g.add(crystal);
    const halo = new THREE.Mesh(new THREE.TorusGeometry(1.3, 0.1, 6, 16), sealMats[si]);
    halo.rotation.x = Math.PI / 2;
    halo.position.set(sx, 10.8, sz);
    g.add(halo);
  }
  addTorchBrazier(g, flames, mats, 286, 8.5, 4, 1.15, 0.3);
  addTorchBrazier(g, flames, mats, 286, 8.5, 16, 1.15, 1.9);
  addTorchBrazier(g, flames, mats, 311, 8.5, 2, 1.15, 3.1);
  addTorchBrazier(g, flames, mats, 311, 8.5, 18, 1.15, 4.4);

  return g;
}

/** Builds real 3D parkour geometry strictly aligned with VILLAGE_PARKOUR_ANCHORS & banners. */
function buildParkourPhysicalProps(
  mats: CoastalMaterialLib,
  bannersOut: AnimatedBanner[],
  azureClothMat: THREE.MeshStandardMaterial
): THREE.Group {
  const g = new THREE.Group();
  g.name = 'village_parkour_props';

  for (const a of VILLAGE_PARKOUR_ANCHORS) {
    const len = Math.hypot(a.x2 - a.x1, a.z2 - a.z1);
    const mx = (a.x1 + a.x2) * 0.5;
    const my = (a.y1 + a.y2) * 0.5;
    const mz = (a.z1 + a.z2) * 0.5;
    const yaw = Math.atan2(a.x2 - a.x1, a.z2 - a.z1);

    if (a.kind === 'pillar') {
      const col = new THREE.Mesh(
        new THREE.CylinderGeometry(a.radiusOrWidth * 0.85, a.radiusOrWidth * 1.0, a.height, 8),
        mats.stone
      );
      col.position.set(a.x1, a.y1 + a.height * 0.5, a.z1);
      g.add(col);
      const cap = new THREE.Mesh(
        new THREE.BoxGeometry(a.radiusOrWidth * 2.1, 0.38, a.radiusOrWidth * 2.1),
        mats.stoneDark
      );
      cap.position.set(a.x1, a.y1 + a.height, a.z1);
      g.add(cap);
    } else if (a.kind === 'beam') {
      const beam = new THREE.Mesh(
        new THREE.BoxGeometry(a.radiusOrWidth * 1.25, a.radiusOrWidth, Math.max(1.0, len)),
        mats.timber
      );
      beam.position.set(mx, my, mz);
      beam.rotation.y = yaw;
      g.add(beam);
    } else if (a.kind === 'pole') {
      const pole = new THREE.Mesh(
        new THREE.CylinderGeometry(0.11, 0.13, a.height, 6),
        a.surface === 'iron' ? mats.iron : mats.timberDark
      );
      pole.position.set(a.x1, a.y1 + a.height * 0.5, a.z1);
      g.add(pole);
      // Mounting iron bracket extending from nearby wall/roof
      const bracket = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.22, 0.9), mats.iron);
      bracket.position.set(a.x1 - a.normalX * 0.4, a.y2 - 0.1, a.z1 - a.normalZ * 0.4);
      g.add(bracket);
    } else if (a.kind === 'rope') {
      const ropeH = Math.max(1.0, Math.abs(a.y1 - a.y2));
      const rope = new THREE.Mesh(
        new THREE.CylinderGeometry(0.06, 0.06, ropeH, 5),
        mats.rope
      );
      rope.position.set(a.x1, Math.min(a.y1, a.y2) + ropeH * 0.5, a.z1);
      g.add(rope);
      const hook = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.28, 0.45), mats.iron);
      hook.position.set(a.x1, Math.max(a.y1, a.y2), a.z1);
      g.add(hook);
    } else if (a.kind === 'vaultable') {
      const box = new THREE.Mesh(
        new THREE.BoxGeometry(a.radiusOrWidth * 1.15, a.height, Math.max(1.6, len)),
        mats.timber
      );
      box.position.set(mx, a.y1 - a.height * 0.5, mz);
      box.rotation.y = yaw;
      g.add(box);
      const rim = new THREE.Mesh(
        new THREE.BoxGeometry(a.radiusOrWidth * 1.22, 0.14, Math.max(1.7, len) + 0.06),
        mats.timberDark
      );
      rim.position.set(mx, a.y1, mz);
      rim.rotation.y = yaw;
      g.add(rim);
    } else if (a.kind === 'ledge') {
      const ledge = new THREE.Mesh(
        new THREE.BoxGeometry(a.radiusOrWidth * 0.9, 0.34, Math.max(1.2, len)),
        a.surface === 'wood' ? mats.timberDark : mats.stoneDark
      );
      ledge.position.set(mx, my, mz);
      ledge.rotation.y = yaw;
      g.add(ledge);
    } else if (a.kind === 'window') {
      // Clear framed window opening glow trim so players immediately spot pass-through routes
      const frame = new THREE.Group();
      frame.position.set(a.x1, a.y1 + a.height * 0.35, a.z1);
      frame.rotation.y = Math.atan2(a.normalX, a.normalZ);
      addBox(frame, a.radiusOrWidth + 0.36, 0.22, 0.45, mats.timberDark, 0, a.height * 0.5, 0);
      addBox(frame, a.radiusOrWidth + 0.36, 0.22, 0.45, mats.timberDark, 0, -a.height * 0.5, 0);
      addBox(frame, 0.22, a.height, 0.45, mats.timberDark, -a.radiusOrWidth * 0.5, 0, 0);
      addBox(frame, 0.22, a.height, 0.45, mats.timberDark, a.radiusOrWidth * 0.5, 0, 0);
      g.add(frame);
    } else if (a.kind === 'cliff_climb') {
      // Iron/stone climbing handhold rungs visible along vertical walls/shafts
      const steps = Math.max(3, Math.floor(a.height / 1.1));
      for (let i = 0; i < steps; i++) {
        const sy = a.y1 + 0.5 + (i / steps) * (a.height - 0.8);
        const rung = new THREE.Mesh(
          new THREE.BoxGeometry(Math.max(1.1, len * 0.65), 0.14, 0.32),
          a.surface === 'iron' ? mats.iron : mats.basalt
        );
        rung.position.set(mx, sy, mz);
        rung.rotation.y = yaw + Math.PI * 0.5;
        g.add(rung);
      }
    }
  }

  // Hanging medieval crimson & azure cloth banners matching reference sheet visual identity
  for (let i = 0; i < VILLAGE_HANGING_BANNERS.length; i++) {
    const b = VILLAGE_HANGING_BANNERS[i];
    const bMat =
      b.color === 'azure'
        ? azureClothMat
        : b.color === 'tattered'
          ? mats.clothTattered
          : mats.clothCrimson;
    const bannerGeo = new THREE.PlaneGeometry(b.width, b.height, 1, 3);
    bannerGeo.translate(0, -b.height * 0.5, 0);
    const mesh = new THREE.Mesh(bannerGeo, bMat);
    mesh.position.set(b.x, b.y, b.z);
    mesh.rotation.y = b.rotY;
    g.add(mesh);
    bannersOut.push({ mesh, baseRotX: 0.04, phase: i * 1.1 });
  }

  return g;
}

/** Instanced medieval clutter, crates, barrels, rubble & twisted crimson trees for mobile perf. */
function buildInstancedPropsAndFoliage(mats: CoastalMaterialLib): THREE.Group {
  const g = new THREE.Group();
  g.name = 'village_foliage_and_props';

  const crateSpots: Array<[number, number, number, number]> = [
    [144, 20.5, -6.5, 0.3], [145.2, 20.5, -7.2, 0.9], [150, 20.5, 9.0, 0.1],
    [172, 22.0, -5.8, 0.4], [178, 22.0, 6.2, -0.2], [194, 22.0, 6.0, 0.6],
    [222, 24.5, 10.2, 0.2], [223.4, 24.5, 10.8, 1.1], [244, 24.5, 10.5, -0.3],
    [203, 19.0, 56.0, 0.2], [204.5, 19.0, 56.8, 0.8], [207, 19.0, 55.2, -0.4],
    [295, 25.0, 36.0, 0.5], [296.5, 25.0, 37.2, 0.1],
  ];
  const crateGeo = new THREE.BoxGeometry(1.05, 1.05, 1.05);
  const crates = new THREE.InstancedMesh(crateGeo, mats.timber, crateSpots.length);
  const dummy = new THREE.Object3D();
  crateSpots.forEach(([x, y, z, ry], i) => {
    dummy.position.set(x, y + 0.52, z);
    dummy.rotation.set(0, ry, 0);
    dummy.scale.setScalar(0.92 + (i % 3) * 0.1);
    dummy.updateMatrix();
    crates.setMatrixAt(i, dummy.matrix);
  });
  crates.instanceMatrix.needsUpdate = true;
  g.add(crates);

  // Rubble boulders marking collapsed North Street barricade & ruined corners
  const rubbleSpots: Array<[number, number, number, number]> = [
    [206.8, 22.0, -3.5, 1.6], [207.2, 22.0, -1.2, 1.9], [207.5, 22.0, 1.4, 2.0], [206.9, 22.0, 3.8, 1.5],
    [173.5, 22.0, 16.5, 1.2], [254.0, 24.5, 7.2, 1.4], [269.0, 28.0, -32.0, 1.3],
    [238.0, 32.0, -72.0, 1.5], [156.0, 20.5, 25.0, 1.3],
  ];
  const rubbleGeo = new THREE.DodecahedronGeometry(0.9, 0);
  const rubble = new THREE.InstancedMesh(rubbleGeo, mats.basalt, rubbleSpots.length);
  rubbleSpots.forEach(([x, y, z, s], i) => {
    dummy.position.set(x, y + s * 0.48, z);
    dummy.rotation.set(i * 0.7, i * 1.1, i * 0.3);
    dummy.scale.set(s, s * 0.8, s * 1.1);
    dummy.updateMatrix();
    rubble.setMatrixAt(i, dummy.matrix);
  });
  rubble.instanceMatrix.needsUpdate = true;
  g.add(rubble);

  // Twisted dark crimson & slate-pine trees framing village perimeter (mobile-friendly InstancedMesh)
  const treeCoords: Array<[number, number]> = [
    [138, -22], [142, 22], [152, -36], [154, 38], [168, -32], [174, -52],
    [186, -64], [218, -68], [228, -90], [258, -90], [272, -68], [298, -64],
    [310, -40], [308, -16], [168, 46], [176, 68], [202, 72], [224, 52],
    [244, 36], [266, 36], [282, 48], [318, 56], [326, 18], [324, -8],
    [262, -12], [272, -6], [276, 6], [268, 12], [250, -56], [264, -58],
    [214, -74], [198, -72], [182, -46], [178, 34], [226, 30], [242, 28],
    [274, -18], [286, -12], [296, -16], [302, 6], [210, 38], [234, 42],
  ];
  const trunkGeo = new THREE.CylinderGeometry(0.28, 0.52, 4.8, 6);
  const canopyGeo = new THREE.DodecahedronGeometry(2.6, 0);
  const canopyMat = new THREE.MeshStandardMaterial({ color: 0x622024, roughness: 0.92, metalness: 0.0 });
  const trunks = new THREE.InstancedMesh(trunkGeo, mats.timberDark, treeCoords.length);
  const canopies = new THREE.InstancedMesh(canopyGeo, canopyMat, treeCoords.length);
  treeCoords.forEach(([tx, tz], i) => {
    const ty = sampleVillageHeight(tx, tz);
    const sc = 0.85 + (i % 4) * 0.16;
    dummy.position.set(tx, ty + 2.2 * sc, tz);
    dummy.rotation.set(0.06 * ((i % 3) - 1), i * 1.3, 0.05 * ((i % 2) ? 1 : -1));
    dummy.scale.setScalar(sc);
    dummy.updateMatrix();
    trunks.setMatrixAt(i, dummy.matrix);

    dummy.position.set(tx, ty + 5.1 * sc, tz);
    dummy.scale.set(sc * 1.25, sc * 0.65, sc * 1.15);
    dummy.updateMatrix();
    canopies.setMatrixAt(i, dummy.matrix);
  });
  trunks.instanceMatrix.needsUpdate = true;
  canopies.instanceMatrix.needsUpdate = true;
  g.add(trunks, canopies);

  // Also add visible ground slabs for main village plazas/streets & progression gates
  for (const p of VILLAGE_PLATFORMS) {
    if (p.isSubterranean || p.id.startsWith('bridge_')) continue;
    if (p.rampAxis) {
      const len = p.rampAxis === 'x' ? p.maxX - p.minX : p.maxZ - p.minZ;
      const wid = p.rampAxis === 'x' ? p.maxZ - p.minZ : p.maxX - p.minX;
      const h0 = p.startHeight ?? p.height;
      const h1 = p.endHeight ?? p.height;
      const rampStart = p.rampStart ?? (p.rampAxis === 'x' ? p.minX : p.minZ);
      const rampEnd = p.rampEnd ?? (p.rampAxis === 'x' ? p.maxX : p.maxZ);
      const span = rampEnd - rampStart || 1;
      const slopeLen = Math.hypot(len, h1 - h0);
      const ang = Math.atan2((h1 - h0) * Math.sign(span), Math.abs(span));
      const m = new THREE.Mesh(
        new THREE.BoxGeometry(p.rampAxis === 'x' ? slopeLen : wid, 0.65, p.rampAxis === 'z' ? slopeLen : wid),
        p.surface === 'rock' ? mats.basalt : mats.cobble
      );
      m.position.set((p.minX + p.maxX) * 0.5, (h0 + h1) * 0.5 - 0.32, (p.minZ + p.maxZ) * 0.5);
      // Right-hand rule: +rotZ lifts +X up; -rotX lifts +Z up!
      if (p.rampAxis === 'x') m.rotation.z = ang;
      else m.rotation.x = -ang;
      g.add(m);
    } else if (!p.isElevatedDeck) {
      const m = new THREE.Mesh(
        new THREE.BoxGeometry(p.maxX - p.minX, 0.8, p.maxZ - p.minZ),
        p.surface === 'dirt' ? mats.timberDark : mats.cobble
      );
      m.position.set((p.minX + p.maxX) * 0.5, p.height - 0.4, (p.minZ + p.maxZ) * 0.5);
      g.add(m);
    }
  }

  // Visible rubble barricade at North Street progression gate
  const gateBar = VILLAGE_PROGRESSION_GATES.find((gt) => gt.id === 'gate_north_street_barricade');
  if (gateBar) {
    addBox(g, 2.2, 4.4, 9.8, mats.timberDark, 207.5, 24.0, 0);
  }

  return g;
}

export function buildVillageArchitecture(
  mats: CoastalMaterialLib,
  isSoftwareGl: boolean
): VillageArchitectureResult {
  const tileMat = new THREE.MeshStandardMaterial({ color: 0x5c3c36, roughness: 0.84, metalness: 0.08 });
  const mossStoneMat = new THREE.MeshStandardMaterial({ color: 0x525c53, roughness: 0.94, metalness: 0.04 });
  const azureClothMat = new THREE.MeshStandardMaterial({
    color: 0x264b78,
    roughness: 0.88,
    metalness: 0.02,
    side: THREE.DoubleSide,
  });
  const sealMats = [
    new THREE.MeshBasicMaterial({ color: 0x4fc3ff }), // Azure
    new THREE.MeshBasicMaterial({ color: 0xffc857 }), // Amber
    new THREE.MeshBasicMaterial({ color: 0xff5a5f }), // Crimson
  ];

  const banners: AnimatedBanner[] = [];
  const flames: AnimatedFlame[] = [];

  const viaducts = buildCoastToVillageViaducts(mats, flames);

  const buildings = new THREE.Group();
  buildings.name = 'village_buildings';
  for (const def of VILLAGE_BUILDINGS) {
    buildings.add(buildVillageStructure(def, mats, tileMat, mossStoneMat, sealMats, flames, isSoftwareGl));
  }

  const underground = buildUndergroundChambers(mats, mossStoneMat, sealMats, flames);
  const parkourProps = buildParkourPhysicalProps(mats, banners, azureClothMat);
  const foliageAndProps = buildInstancedPropsAndFoliage(mats);

  // Key street & plaza braziers for strong warm-vs-moonlight figure-ground contrast
  const plazaBraziers: Array<[number, number, number]> = [
    [144, 20.5, -2.5], [144, 20.5, 2.5],
    [176, 22.0, -3.5], [194, 22.0, 3.5],
    [226, 24.5, -2.5], [244, 24.5, 2.5], [238, 24.5, -6.5],
    [206, 27.5, -36.5], [242, 32.0, -68.0],
    [280, 28.0, -30.5], [308, 25.0, 26.0], [308, 25.0, 34.0],
  ];
  plazaBraziers.forEach(([x, y, z], i) => addTorchBrazier(foliageAndProps, flames, mats, x, y, z, 0.95, i * 0.9));

  return {
    viaducts,
    buildings,
    parkourProps,
    underground,
    foliageAndProps,
    banners,
    flames,
    dispose: () => {
      tileMat.dispose();
      mossStoneMat.dispose();
      azureClothMat.dispose();
      sealMats.forEach((m) => m.dispose());
    },
  };
}
