import * as THREE from 'three';
import {
  FORGOTTEN_VILLAGE_BUILDINGS,
  sampleAurelionGroundY,
  type VillageBuildingDef,
} from './forgottenVillageLayout';
import type { AurelionTextureSet } from './aurelionTextures';
import {
  buildCuratedVillageProps,
  FORGOTTEN_VILLAGE_PATHS,
  getArchitecturalSpec,
  type ArchitecturalSpec,
} from './villageArchitecture';

/**
 * Upgraded Forgotten Village 3D Builder (Visual Upgrade Milestone)
 *
 * - 10 distinct architectural families across all 48 buildings
 * - Shared procedural PBR material library (zero extra PointLights!)
 * - Continuous terrain-conforming cobblestone lane ribbons (fixes square slabs!)
 * - Curated instanced/reused storytelling props (stalls, carts, barrels, fences, signs, lanterns, rubble, shrubs)
 * - Genuine 3D sculpted nearby cliff ridges framing the Village valley
 */

interface VillageMaterialLib {
  wall: Record<ArchitecturalSpec['wallTone'], THREE.MeshStandardMaterial>;
  roof: Record<ArchitecturalSpec['roofTone'], THREE.MeshStandardMaterial>;
  plinth: THREE.MeshStandardMaterial;
  trim: THREE.MeshStandardMaterial;
  iron: THREE.MeshStandardMaterial;
  cobble: THREE.MeshStandardMaterial;
  cliff: THREE.MeshStandardMaterial;
  terrain: THREE.MeshStandardMaterial;
  glowWarm: THREE.MeshBasicMaterial;
  glowCyan: THREE.MeshBasicMaterial;
  glowGold: THREE.MeshBasicMaterial;
  windowDark: THREE.MeshStandardMaterial;
  leafPine: THREE.MeshStandardMaterial;
  leafAutumn: THREE.MeshStandardMaterial;
  trunk: THREE.MeshStandardMaterial;
  dispose: () => void;
}

function createVillageMaterialLib(tex: AurelionTextureSet): VillageMaterialLib {
  const created: THREE.Material[] = [];
  const t = <T extends THREE.Material>(m: T): T => {
    created.push(m);
    return m;
  };

  return {
    wall: {
      plaster: t(
        new THREE.MeshStandardMaterial({
          map: tex.plasterTimberMap,
          bumpMap: tex.plasterTimberBump,
          bumpScale: 0.08,
          roughness: 0.9,
          metalness: 0.0,
        })
      ),
      stone: t(
        new THREE.MeshStandardMaterial({
          map: tex.stoneWallMap,
          bumpMap: tex.stoneWallBump,
          bumpScale: 0.12,
          roughness: 0.92,
          metalness: 0.03,
        })
      ),
      brick: t(
        new THREE.MeshStandardMaterial({
          map: tex.brickWallMap,
          bumpMap: tex.brickWallBump,
          bumpScale: 0.1,
          roughness: 0.88,
          metalness: 0.02,
        })
      ),
      timber: t(
        new THREE.MeshStandardMaterial({
          map: tex.timberMap,
          bumpMap: tex.timberBump,
          bumpScale: 0.09,
          roughness: 0.86,
          metalness: 0.0,
        })
      ),
      ruin: t(
        new THREE.MeshStandardMaterial({
          map: tex.ruinWallMap,
          bumpMap: tex.stoneWallBump,
          bumpScale: 0.16,
          roughness: 0.96,
          metalness: 0.0,
        })
      ),
    },
    roof: {
      slate: t(
        new THREE.MeshStandardMaterial({
          color: 0x626b7c,
          map: tex.roofTileMap,
          bumpMap: tex.roofTileBump,
          bumpScale: 0.12,
          roughness: 0.82,
          metalness: 0.06,
          side: THREE.DoubleSide,
        })
      ),
      terracotta: t(
        new THREE.MeshStandardMaterial({
          color: 0x9b5a42,
          map: tex.roofTileMap,
          bumpMap: tex.roofTileBump,
          bumpScale: 0.12,
          roughness: 0.84,
          metalness: 0.02,
          side: THREE.DoubleSide,
        })
      ),
      moss_slate: t(
        new THREE.MeshStandardMaterial({
          color: 0x526458,
          map: tex.roofTileMap,
          bumpMap: tex.roofTileBump,
          bumpScale: 0.14,
          roughness: 0.92,
          metalness: 0.02,
          side: THREE.DoubleSide,
        })
      ),
      dark_shingle: t(
        new THREE.MeshStandardMaterial({
          color: 0x4b433c,
          map: tex.roofTileMap,
          bumpMap: tex.roofTileBump,
          bumpScale: 0.11,
          roughness: 0.86,
          metalness: 0.03,
          side: THREE.DoubleSide,
        })
      ),
    },
    plinth: t(
      new THREE.MeshStandardMaterial({
        color: 0x6a6661,
        map: tex.stoneWallMap,
        bumpMap: tex.stoneWallBump,
        bumpScale: 0.12,
        roughness: 0.95,
      })
    ),
    trim: t(
      new THREE.MeshStandardMaterial({
        color: 0x3b2a1d,
        map: tex.timberMap,
        roughness: 0.88,
      })
    ),
    iron: t(new THREE.MeshStandardMaterial({ color: 0x383e48, roughness: 0.5, metalness: 0.72 })),
    cobble: t(
      new THREE.MeshStandardMaterial({
        color: 0xb8ada0,
        map: tex.cobbleMap,
        bumpMap: tex.cobbleBump,
        bumpScale: 0.14,
        roughness: 0.93,
        side: THREE.DoubleSide,
      })
    ),
    cliff: t(
      new THREE.MeshStandardMaterial({
        vertexColors: true,
        map: tex.cliffRockMap,
        bumpMap: tex.cliffRockBump,
        bumpScale: 0.35,
        roughness: 0.95,
        metalness: 0.03,
        flatShading: true,
      })
    ),
    terrain: t(
      new THREE.MeshStandardMaterial({
        vertexColors: true,
        map: tex.terrainDetailMap,
        roughness: 0.96,
        metalness: 0.0,
        side: THREE.DoubleSide,
      })
    ),
    glowWarm: t(new THREE.MeshBasicMaterial({ color: 0xffb35c })),
    glowCyan: t(new THREE.MeshBasicMaterial({ color: 0x67b89c })),
    glowGold: t(new THREE.MeshBasicMaterial({ color: 0xffd268 })),
    windowDark: t(new THREE.MeshStandardMaterial({ color: 0x1d2330, roughness: 0.35, metalness: 0.35 })),
    leafPine: t(new THREE.MeshStandardMaterial({ color: 0x243b2d, roughness: 0.92, flatShading: true })),
    leafAutumn: t(new THREE.MeshStandardMaterial({ color: 0x634626, roughness: 0.92, flatShading: true })),
    trunk: t(new THREE.MeshStandardMaterial({ color: 0x3d2a1c, roughness: 0.95 })),
    dispose: () => {
      for (const m of created) m.dispose();
    },
  };
}

/** Build a true pitched gable roof prism with fascia overhang (not a bare cone!). */
function createGableRoofGeo(width: number, depth: number, height: number): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(-width * 0.5, 0);
  shape.lineTo(width * 0.5, 0);
  shape.lineTo(0, height);
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false });
  geo.translate(0, 0, -depth * 0.5);
  geo.computeVertexNormals();
  return geo;
}

function buildDetailedBuilding(
  b: VillageBuildingDef,
  mats: VillageMaterialLib
): THREE.Group {
  const spec = getArchitecturalSpec(b);
  const grp = new THREE.Group();
  grp.position.set(b.x, b.floorY, b.z);
  grp.rotation.y = spec.yawOffset;

  const w = b.w;
  const d = b.d;
  const h = b.wallH * spec.wallHeightScale;
  const wallMat = mats.wall[spec.wallTone];
  const roofMat = mats.roof[spec.roofTone];

  // 1. Anchored battered stone plinth (sinks deep into slope — zero floating corners!)
  const plinthH = 12;
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(w + 0.9, plinthH, d + 0.9), mats.plinth);
  plinth.position.y = -plinthH * 0.5 + 0.45;
  plinth.receiveShadow = true;
  grp.add(plinth);

  // Stone water-table trim skirt around base
  const skirt = new THREE.Mesh(new THREE.BoxGeometry(w + 1.05, 0.35, d + 1.05), mats.plinth);
  skirt.position.y = 0.55;
  grp.add(skirt);

  // 2. Main storeys (2-storey jettied upper floor for multi_storey / tavern_inn / tall homes!)
  if (spec.storeys === 2 && spec.family !== 'guard_structure' && spec.family !== 'landmark_special') {
    const h1 = h * 0.48;
    const h2 = h * 0.52;
    const ground = new THREE.Mesh(new THREE.BoxGeometry(w, h1, d), mats.wall.stone);
    ground.position.y = h1 * 0.5;
    ground.receiveShadow = true;
    grp.add(ground);

    // Subtle timber jetty ledge overhanging lower storey
    const jetty = 0.55;
    const beamRing = new THREE.Mesh(new THREE.BoxGeometry(w + jetty * 2 + 0.2, 0.35, d + jetty * 2 + 0.2), mats.trim);
    beamRing.position.y = h1;
    grp.add(beamRing);

    const upper = new THREE.Mesh(new THREE.BoxGeometry(w + jetty * 2, h2, d + jetty * 2), wallMat);
    upper.position.y = h1 + h2 * 0.5;
    upper.receiveShadow = true;
    grp.add(upper);
  } else {
    const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wallMat);
    body.position.y = h * 0.5;
    body.receiveShadow = true;
    grp.add(body);
  }

  // Heavy oak corner posts framing every non-ruined building
  const topW = spec.storeys === 2 && spec.family !== 'guard_structure' && spec.family !== 'landmark_special' ? w + 1.1 : w;
  const topD = spec.storeys === 2 && spec.family !== 'guard_structure' && spec.family !== 'landmark_special' ? d + 1.1 : d;
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.45, h + 0.15, 0.45), mats.trim);
      post.position.set(sx * (w * 0.5 + 0.05), h * 0.5, sz * (d * 0.5 + 0.05));
      grp.add(post);
    }
  }

  // 3. Family-specific roof silhouettes (NO repetitive bare cones!)
  const ov = spec.roofOverhang;
  if (spec.family === 'guard_structure' && b.roofStyle === 'tower') {
    // Crenellated stone battlements + recessed cap spire
    const parapet = new THREE.Mesh(new THREE.BoxGeometry(w + 0.8, 1.3, d + 0.8), mats.plinth);
    parapet.position.y = h + 0.65;
    grp.add(parapet);
    const teeth = 4;
    for (let i = 0; i < teeth; i++) {
      const tx = -w * 0.4 + (i / (teeth - 1)) * w * 0.8;
      for (const sz of [-1, 1]) {
        const merlon = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.1, 0.9), mats.plinth);
        merlon.position.set(tx, h + 1.65, sz * (d * 0.5 + 0.2));
        grp.add(merlon);
      }
    }
    const beaconCap = new THREE.Mesh(new THREE.ConeGeometry(Math.max(w, d) * 0.42, 3.2, 4), roofMat);
    beaconCap.position.y = h + 2.8;
    beaconCap.rotation.y = Math.PI / 4;
    grp.add(beaconCap);
    const brazier = new THREE.Mesh(new THREE.OctahedronGeometry(0.55, 0), mats.glowWarm);
    brazier.position.set(0, h + 4.7, 0);
    grp.add(brazier);
  } else if (spec.family === 'abandoned_ruin') {
    // Collapsed half-roof rafters + exposed joists & broken gable wall
    const halfW = topW * 0.55;
    const roofHalf = new THREE.Mesh(createGableRoofGeo(topD + ov, halfW, 2.8), roofMat);
    roofHalf.rotation.y = Math.PI / 2;
    roofHalf.position.set(-topW * 0.22, h - 0.1, 0);
    grp.add(roofHalf);
    for (let j = 0; j < 4; j++) {
      const rafter = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.28, topD + 0.6), mats.trim);
      rafter.position.set(0.4 + j * 1.1, h + 0.2 - j * 0.25, 0);
      rafter.rotation.x = 0.08 * (j % 2 === 0 ? 1 : -1);
      rafter.rotation.z = -0.18;
      grp.add(rafter);
    }
  } else if (b.roofStyle === 'vault') {
    const vault = new THREE.Mesh(
      new THREE.CylinderGeometry(topD * 0.5 + ov * 0.4, topD * 0.5 + ov * 0.4, topW + ov * 1.2, 10, 1, false, 0, Math.PI),
      roofMat
    );
    vault.rotation.z = Math.PI / 2;
    vault.position.y = h;
    grp.add(vault);
    const ridge = new THREE.Mesh(new THREE.BoxGeometry(topW + ov * 1.3, 0.4, 0.55), mats.trim);
    ridge.position.y = h + topD * 0.5 + ov * 0.4;
    grp.add(ridge);
  } else if (b.roofStyle === 'shed') {
    const slope = new THREE.Mesh(new THREE.BoxGeometry(topW + ov * 1.4, 0.45, topD + ov * 1.4), roofMat);
    slope.position.y = h + 0.45;
    slope.rotation.x = 0.2;
    grp.add(slope);
  } else if (b.roofStyle === 'hip') {
    const hipH = Math.min(4.2, Math.max(2.6, topD * 0.34));
    const hip = new THREE.Mesh(new THREE.ConeGeometry(Math.max(topW, topD) * 0.74 + ov, hipH, 4), roofMat);
    hip.position.y = h + hipH * 0.5 - 0.1;
    hip.rotation.y = Math.PI / 4;
    hip.scale.set(topW / Math.max(topW, topD), 1, topD / Math.max(topW, topD));
    grp.add(hip);
  } else {
    // True extruded pitched gable roof with ridge beam & fascia overhang
    const ridgeH = Math.min(4.8, Math.max(2.8, Math.min(topW, topD) * 0.42));
    const alongX = topW >= topD;
    const span = (alongX ? topD : topW) + ov * 1.6;
    const len = (alongX ? topW : topD) + ov * 1.5;
    const gable = new THREE.Mesh(createGableRoofGeo(span, len, ridgeH), roofMat);
    if (alongX) gable.rotation.y = Math.PI / 2;
    gable.position.y = h - 0.05;
    grp.add(gable);
    const ridge = new THREE.Mesh(
      alongX ? new THREE.BoxGeometry(len + 0.2, 0.36, 0.36) : new THREE.BoxGeometry(0.36, 0.36, len + 0.2),
      mats.trim
    );
    ridge.position.y = h + ridgeH - 0.05;
    grp.add(ridge);
  }

  // 4. Architectural enrichments: chimneys, buttresses, balconies, awnings, porches, hoists, signs, bell gables
  if (spec.hasChimney) {
    const chH = h + 3.2;
    const ch = new THREE.Mesh(new THREE.BoxGeometry(1.35, chH, 1.35), mats.wall.brick);
    ch.position.set(w * 0.34, chH * 0.5, -d * 0.26);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.35, 1.75), mats.plinth);
    cap.position.set(w * 0.34, chH + 0.15, -d * 0.26);
    grp.add(ch, cap);
    if (spec.family === 'blacksmith_workshop') {
      const ember = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.35, 0.9), mats.glowWarm);
      ember.position.set(w * 0.34, chH + 0.4, -d * 0.26);
      grp.add(ember);
    }
  }

  if (spec.hasButtresses) {
    for (const sx of [-1, 1]) {
      for (const bz of [-d * 0.28, d * 0.28]) {
        const but = new THREE.Mesh(new THREE.BoxGeometry(0.75, h * 0.68, 1.15), mats.plinth);
        but.position.set(sx * (w * 0.5 + 0.32), h * 0.34, bz);
        grp.add(but);
      }
    }
  }

  if (spec.hasBalcony) {
    const deckY = h * 0.52;
    const bal = new THREE.Mesh(new THREE.BoxGeometry(w * 0.56, 0.26, 1.8), mats.trim);
    bal.position.set(0, deckY, topD * 0.5 + 0.85);
    const rail = new THREE.Mesh(new THREE.BoxGeometry(w * 0.56, 0.85, 0.16), mats.trim);
    rail.position.set(0, deckY + 0.55, topD * 0.5 + 1.65);
    grp.add(bal, rail);
  }

  if (spec.hasPorch) {
    const porch = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.26, 2.2), mats.trim);
    porch.position.set(0, 2.85, d * 0.5 + 1.0);
    porch.rotation.x = 0.22;
    grp.add(porch);
    for (const px of [-1.75, 1.75]) {
      const col = new THREE.Mesh(new THREE.BoxGeometry(0.26, 2.8, 0.26), mats.trim);
      col.position.set(px, 1.4, d * 0.5 + 1.85);
      grp.add(col);
    }
  }

  if (spec.hasAwning) {
    const awColor =
      spec.family === 'blacksmith_workshop' ? 0x3b3532 : spec.family === 'tavern_inn' ? 0x7c2d2d : 0x2f5f66;
    const aw = new THREE.Mesh(
      new THREE.BoxGeometry(w * 0.65, 0.2, 2.0),
      new THREE.MeshStandardMaterial({ color: awColor, roughness: 0.9 })
    );
    aw.position.set(0, 2.95, d * 0.5 + 1.05);
    aw.rotation.x = 0.34;
    grp.add(aw);
  }

  if (spec.hasHoist) {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.32, 2.6), mats.trim);
    arm.position.set(0, h - 0.6, d * 0.5 + 1.1);
    const hook = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.6, 5), mats.iron);
    hook.position.set(0, h - 1.4, d * 0.5 + 2.1);
    grp.add(arm, hook);
  }

  if (spec.hasSign) {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 1.5), mats.iron);
    arm.position.set(w * 0.35, 3.2, d * 0.5 + 0.7);
    const board = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.75, 0.95), mats.trim);
    board.position.set(w * 0.35, 2.75, d * 0.5 + 1.2);
    grp.add(arm, board);
  }

  if (spec.hasBellGable) {
    const bg = new THREE.Mesh(new THREE.BoxGeometry(2.6, 3.1, 0.75), mats.plinth);
    bg.position.set(0, h + 2.6, d * 0.36);
    const bell = new THREE.Mesh(
      new THREE.ConeGeometry(0.55, 0.85, 8),
      mats.glowGold
    );
    bell.position.set(0, h + 2.5, d * 0.36);
    grp.add(bg, bell);
  }

  // 5. Recessed framed doorway & mullioned windows with shutters
  const litMat = b.linkedPuzzleId
    ? mats.glowGold
    : b.shelterUpgradeTier
      ? mats.glowCyan
      : b.enterable
        ? mats.glowWarm
        : mats.windowDark;

  for (const side of [1, -1]) {
    const faceZ = side * (d * 0.5 + 0.06);
    // Ground-floor arched/timber doorway
    if (b.enterable) {
      const df = new THREE.Mesh(new THREE.BoxGeometry(2.5, 2.9, 0.28), mats.trim);
      df.position.set(0, 1.45, faceZ);
      const door = new THREE.Mesh(new THREE.BoxGeometry(1.75, 2.35, 0.34), litMat);
      door.position.set(0, 1.25, faceZ + side * 0.04);
      grp.add(df, door);
    }

    // Window bays across lower and upper floors
    if (w >= 9.5) {
      const bays = w >= 15 ? [-w * 0.34, w * 0.34] : [-w * 0.29, w * 0.29];
      for (const wx of bays) {
        const wy = 2.05;
        const wf = new THREE.Mesh(new THREE.BoxGeometry(1.55, 1.6, 0.22), mats.trim);
        wf.position.set(wx, wy, faceZ);
        const pane = new THREE.Mesh(new THREE.BoxGeometry(1.15, 1.2, 0.28), side === 1 || b.enterable ? litMat : mats.windowDark);
        pane.position.set(wx, wy, faceZ + side * 0.03);
        grp.add(wf, pane);
        if (spec.storeys === 2) {
          const uy = h * 0.72;
          const uf = new THREE.Mesh(new THREE.BoxGeometry(1.35, 1.4, 0.22), mats.trim);
          uf.position.set(wx, uy, faceZ + side * (spec.family === 'multi_storey' || spec.family === 'tavern_inn' ? 0.55 : 0));
          const up = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.0, 0.28), litMat);
          up.position.set(wx, uy, faceZ + side * (spec.family === 'multi_storey' || spec.family === 'tavern_inn' ? 0.58 : 0.03));
          grp.add(uf, up);
        }
      }
    }
  }

  return grp;
}

/** Build continuous smooth terrain-hugging cobblestone path ribbons (replaces floating square slabs!). */
function buildContinuousCobblePaths(mats: VillageMaterialLib): THREE.Group {
  const grp = new THREE.Group();
  grp.name = 'village_cobble_paths';

  for (const path of FORGOTTEN_VILLAGE_PATHS) {
    const positions: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];
    let vDist = 0;

    // Subdivide each path segment smoothly onto terrain
    const sampled: Array<[number, number]> = [];
    for (let i = 0; i < path.points.length - 1; i++) {
      const [ax, az] = path.points[i];
      const [bx, bz] = path.points[i + 1];
      const steps = 6;
      for (let s = 0; s < (i === path.points.length - 2 ? steps + 1 : steps); s++) {
        const t = s / steps;
        sampled.push([ax + (bx - ax) * t, az + (bz - az) * t]);
      }
    }

    const halfW = path.width * 0.5;
    for (let i = 0; i < sampled.length; i++) {
      const [x, z] = sampled[i];
      const [px, pz] = sampled[Math.max(0, i - 1)];
      const [nx, nz] = sampled[Math.min(sampled.length - 1, i + 1)];
      const tx = nx - px;
      const tz = nz - pz;
      const len = Math.max(0.001, Math.hypot(tx, tz));
      const rx = -tz / len;
      const rz = tx / len;

      if (i > 0) vDist += Math.hypot(x - px, z - pz);

      const lx = x - rx * halfW;
      const lz = z - rz * halfW;
      const ex = x + rx * halfW;
      const ez = z + rz * halfW;
      const ly = (sampleAurelionGroundY(lx, 50, lz) ?? 18) + 0.08;
      const ey = (sampleAurelionGroundY(ex, 50, ez) ?? 18) + 0.08;

      positions.push(lx, ly, lz, ex, ey, ez);
      uvs.push(0, vDist * 0.28, 1, vDist * 0.28);

      if (i < sampled.length - 1) {
        const a = i * 2;
        const b = a + 1;
        const c = a + 2;
        const d = a + 3;
        indices.push(a, c, b, b, c, d);
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, mats.cobble);
    mesh.receiveShadow = true;
    grp.add(mesh);
  }

  return grp;
}

/** Build curated storytelling props (market stalls, carts, barrels, crates, fences, lanterns, signs, rubble, shrubs). */
function buildEnvironmentalProps(mats: VillageMaterialLib): THREE.Group {
  const grp = new THREE.Group();
  grp.name = 'village_environmental_props';

  const barrelGeo = new THREE.CylinderGeometry(0.42, 0.44, 0.95, 8);
  const crateGeo = new THREE.BoxGeometry(0.95, 0.9, 0.95);
  const postGeo = new THREE.BoxGeometry(0.22, 3.6, 0.22);
  const bulbGeo = new THREE.OctahedronGeometry(0.28, 0);
  const shrubGeo = new THREE.DodecahedronGeometry(0.95, 0);
  const rubbleGeo = new THREE.DodecahedronGeometry(0.75, 0);
  const fenceGeo = new THREE.BoxGeometry(3.8, 1.05, 0.2);

  const props = buildCuratedVillageProps();
  for (const p of props) {
    const y = sampleAurelionGroundY(p.x, 50, p.z) ?? 18;
    const holder = new THREE.Group();
    holder.position.set(p.x, y, p.z);
    holder.rotation.y = p.yaw;

    if (p.kind === 'market_stall') {
      const counter = new THREE.Mesh(new THREE.BoxGeometry(3.8, 1.0, 1.5), mats.trim);
      counter.position.y = 0.5;
      const canopy = new THREE.Mesh(
        new THREE.BoxGeometry(4.2, 0.16, 2.2),
        new THREE.MeshStandardMaterial({ color: p.colorHint ?? 0x8f3a2e, roughness: 0.92 })
      );
      canopy.position.set(0, 2.65, 0.15);
      canopy.rotation.x = 0.18;
      holder.add(counter, canopy);
      for (const sx of [-1.8, 1.8]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.65, 0.18), mats.trim);
        leg.position.set(sx, 1.32, 0.8);
        const legB = leg.clone();
        legB.position.z = -0.7;
        holder.add(leg, legB);
      }
    } else if (p.kind === 'cart') {
      const bed = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.45, 1.5), mats.trim);
      bed.position.y = 0.85;
      const rail = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.55, 0.14), mats.trim);
      rail.position.set(0, 1.3, 0.68);
      const railB = rail.clone();
      railB.position.z = -0.68;
      const wheelGeo = new THREE.CylinderGeometry(0.55, 0.55, 0.18, 10);
      wheelGeo.rotateX(Math.PI / 2);
      const wL = new THREE.Mesh(wheelGeo, mats.iron);
      wL.position.set(0, 0.55, 0.82);
      const wR = wL.clone();
      wR.position.z = -0.82;
      const cargo = new THREE.Mesh(crateGeo, mats.wall.timber);
      cargo.position.set(-0.4, 1.48, 0);
      holder.add(bed, rail, railB, wL, wR, cargo);
    } else if (p.kind === 'barrel_cluster') {
      for (const [bx, bz] of [[0, 0], [0.85, 0.3], [0.35, 0.8]]) {
        const m = new THREE.Mesh(barrelGeo, mats.trim);
        m.position.set(bx, 0.47, bz);
        holder.add(m);
      }
    } else if (p.kind === 'crate_stack') {
      const c1 = new THREE.Mesh(crateGeo, mats.wall.timber);
      c1.position.set(0, 0.45, 0);
      const c2 = new THREE.Mesh(crateGeo, mats.wall.timber);
      c2.position.set(1.0, 0.45, 0.2);
      const c3 = new THREE.Mesh(crateGeo, mats.wall.timber);
      c3.position.set(0.42, 1.35, 0.08);
      c3.rotation.y = 0.25;
      holder.add(c1, c2, c3);
    } else if (p.kind === 'lantern_post') {
      const post = new THREE.Mesh(postGeo, mats.trim);
      post.position.y = 1.8;
      const baseFoot = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.35, 0.42), mats.plinth);
      baseFoot.position.y = 0.16;
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 0.92), mats.iron);
      arm.position.set(0, 3.45, 0.38);
      const hood = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.24, 4), mats.iron);
      hood.position.set(0, 3.3, 0.72);
      hood.rotation.y = Math.PI / 4;
      const lanternCore = new THREE.Mesh(bulbGeo, mats.glowWarm);
      lanternCore.scale.set(0.48, 0.62, 0.48);
      lanternCore.position.set(0, 3.04, 0.72);
      const lanternBase = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.08, 0.22), mats.iron);
      lanternBase.position.set(0, 2.86, 0.72);
      holder.add(post, baseFoot, arm, hood, lanternCore, lanternBase);
    } else if (p.kind === 'fence_run') {
      const f = new THREE.Mesh(fenceGeo, mats.trim);
      f.position.y = 0.65;
      const pL = new THREE.Mesh(new THREE.BoxGeometry(0.24, 1.35, 0.24), mats.trim);
      pL.position.set(-1.8, 0.65, 0);
      const pR = pL.clone();
      pR.position.x = 1.8;
      holder.add(f, pL, pR);
    } else if (p.kind === 'rubble_pile') {
      for (const [rx, rz, sc] of [[0, 0, 1.0], [0.9, 0.4, 0.7], [-0.7, 0.5, 0.85]]) {
        const rb = new THREE.Mesh(rubbleGeo, mats.plinth);
        rb.position.set(rx, 0.3 * sc, rz);
        rb.scale.set(sc * 1.2, sc * 0.7, sc);
        rb.rotation.set(rx, rz, sc);
        holder.add(rb);
      }
    } else if (p.kind === 'ruined_wall') {
      const rw = new THREE.Mesh(new THREE.BoxGeometry(4.4, 1.9, 0.75), mats.wall.ruin);
      rw.position.y = 0.85;
      const tooth = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.1, 0.75), mats.wall.ruin);
      tooth.position.set(-1.2, 2.2, 0);
      holder.add(rw, tooth);
    } else if (p.kind === 'shrub_cluster') {
      for (const [sx, sz, sc] of [[0, 0, 0.95], [0.8, 0.45, 0.65], [-0.65, 0.3, 0.75]]) {
        const sh = new THREE.Mesh(shrubGeo, mats.leafPine);
        sh.position.set(sx, 0.45 * sc, sz);
        sh.scale.set(sc * 1.2, sc * 0.75, sc);
        holder.add(sh);
      }
    } else if (p.kind === 'signpost') {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 2.8, 6), mats.trim);
      pole.position.y = 1.4;
      const s1 = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.32, 0.08), mats.wall.timber);
      s1.position.set(0.5, 2.45, 0);
      const s2 = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.32, 0.08), mats.wall.timber);
      s2.position.set(-0.4, 2.0, 0.1);
      s2.rotation.y = 0.6;
      holder.add(pole, s1, s2);
    }

    grp.add(holder);
  }

  return grp;
}

/**
 * Genuine 3D sculpted nearby cliff ridges & valley mountains framing Forgotten Village.
 * Uses multi-frequency harmonic ridge displacement + vertex color rock/moss/alpine strata
 * + cliffRock PBR texture (keeping far 3.2km silhouettes inexpensive!).
 */
function buildNearbyValleyCliffs(mats: VillageMaterialLib): THREE.Group {
  const grp = new THREE.Group();
  grp.name = 'village_3d_cliff_ridges';

  const makeRidge = (cx: number, cz: number, w: number, d: number, maxH: number, seed: number) => {
    const geo = new THREE.PlaneGeometry(w, d, 20, 14);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position as THREE.BufferAttribute;
    const cols: number[] = [];
    const col = new THREE.Color();

    for (let i = 0; i < pos.count; i++) {
      const lx = pos.getX(i);
      const lz = pos.getZ(i);
      const nx = lx / (w * 0.5);
      const nz = lz / (d * 0.5);
      const radial = Math.max(0, 1 - nx * nx * 0.78 - nz * nz * 0.85);
      const crag =
        Math.sin(lx * 0.025 + seed) * Math.cos(lz * 0.022 - seed * 0.7) * 0.25 +
        Math.abs(Math.sin(lx * 0.048 - lz * 0.036 + seed)) * 0.32 +
        Math.sin(lz * 0.015 + seed * 1.4) * 0.18;
      const y = radial > 0 ? Math.pow(radial, 1.35) * maxH * (0.72 + crag) : -4;
      pos.setXYZ(i, cx + lx, y - 6, cz + lz);

      // Rock strata -> mossy mid-slope -> pale frost dust near crag peaks (sRGB!)
      const hNorm = Math.max(0, Math.min(1, y / maxH));
      if (hNorm < 0.28) {
        col.setRGB(0.22, 0.27, 0.20, THREE.SRGBColorSpace); // Mossy foothills
      } else if (hNorm < 0.78) {
        const s = 0.26 + (hNorm - 0.28) * 0.18;
        col.setRGB(s, s * 1.02, s * 1.08, THREE.SRGBColorSpace); // Stratified slate rock
      } else {
        col.setRGB(0.52, 0.54, 0.59, THREE.SRGBColorSpace); // Cool high ridge scree
      }
      cols.push(col.r, col.g, col.b);
    }

    geo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, mats.cliff);
    mesh.receiveShadow = true;
    grp.add(mesh);
  };

  // Embrace the Village organically on West, East, South Bellcrypt ridge, and flanking spurs
  makeRidge(-890, 2320, 320, 420, 128, 1.2);
  makeRidge(-870, 2720, 340, 380, 148, 2.7);
  makeRidge(-80, 2340, 310, 430, 118, 3.8);
  makeRidge(-100, 2740, 320, 360, 136, 4.9);
  makeRidge(-490, 3040, 620, 280, 168, 6.1); // Bellcrypt towering backdrop crag
  makeRidge(-690, 2970, 360, 260, 142, 7.3);
  makeRidge(-240, 2960, 340, 260, 132, 8.5);

  return grp;
}

export interface BuiltVillageContent {
  group: THREE.Group;
  shelterTierMeshes: Array<{ minTier: number; obj: THREE.Object3D }>;
  survivorFigures: Array<{ index: number; obj: THREE.Object3D; phase: number }>;
  disposeMaterials: () => void;
}

export function buildUpgradedForgottenVillage(tex: AurelionTextureSet): BuiltVillageContent {
  const mats = createVillageMaterialLib(tex);
  const g = new THREE.Group();
  g.name = 'chunk_forgotten_village';

  // 1. Textured sculpted hillside terrain (mossy loam + rock slopes in sRGB!)
  const minX = -760;
  const maxX = -200;
  const minZ = 2060;
  const maxZ = 2900;
  const geo = new THREE.PlaneGeometry(maxX - minX, maxZ - minZ, 68, 76);
  geo.rotateX(-Math.PI / 2);
  const posAttr = geo.attributes.position as THREE.BufferAttribute;
  const colors: number[] = [];
  const c = new THREE.Color();
  for (let i = 0; i < posAttr.count; i++) {
    const lx = posAttr.getX(i) + (minX + maxX) * 0.5;
    const lz = posAttr.getZ(i) + (minZ + maxZ) * 0.5;
    const h = sampleAurelionGroundY(lx, 50, lz) ?? 12;
    posAttr.setXYZ(i, lx, h - 0.1, lz);
    const t = Math.max(0, Math.min(1, (h - 12) / 34));
    const mottle = Math.sin(lx * 0.085) * Math.cos(lz * 0.075) * 0.04;
    c.setRGB(
      Math.max(0.14, 0.24 + t * 0.12 + mottle),
      Math.max(0.16, 0.30 + (1 - t) * 0.06 + mottle),
      Math.max(0.13, 0.20 + t * 0.12),
      THREE.SRGBColorSpace
    );
    colors.push(c.r, c.g, c.b);
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  const terrain = new THREE.Mesh(geo, mats.terrain);
  terrain.receiveShadow = true;
  g.add(terrain);

  // 2. Smooth continuous cobblestone path ribbons (fixes square slabs!)
  g.add(buildContinuousCobblePaths(mats));

  // 3. Genuine 3D sculpted nearby cliff ridges embracing the valley
  g.add(buildNearbyValleyCliffs(mats));

  // 4. All 44 surface buildings with 10 distinct architectural families!
  for (const b of FORGOTTEN_VILLAGE_BUILDINGS) {
    if (b.subterranean) continue;
    g.add(buildDetailedBuilding(b, mats));
  }

  // 5. Curated environmental storytelling props across all 6 districts
  g.add(buildEnvironmentalProps(mats));

  // 6. Varied multi-tier instanced pine & autumn trees framing streets & hills
  const treeCount = 128;
  const trunkIM = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.42, 0.68, 5.4, 6), mats.trunk, treeCount);
  const crownLowIM = new THREE.InstancedMesh(new THREE.ConeGeometry(3.6, 5.8, 7), mats.leafPine, treeCount);
  const crownTopIM = new THREE.InstancedMesh(new THREE.ConeGeometry(2.5, 5.6, 7), mats.leafAutumn, treeCount);
  const dummy = new THREE.Object3D();
  let placed = 0;
  for (let i = 0; i < 320 && placed < treeCount; i++) {
    const tx = -745 + ((i * 83) % 530);
    const tz = 2075 + ((i * 119) % 815);
    const hitsBuilding = FORGOTTEN_VILLAGE_BUILDINGS.some(
      (b) => !b.subterranean && Math.abs(tx - b.x) < b.w * 0.72 + 7.5 && Math.abs(tz - b.z) < b.d * 0.72 + 7.5
    );
    if (hitsBuilding) continue;
    const onPath = FORGOTTEN_VILLAGE_PATHS.some((path) =>
      path.points.some(([px, pz]) => Math.hypot(tx - px, tz - pz) < path.width * 0.9 + 3)
    );
    if (onPath) continue;
    const ty = sampleAurelionGroundY(tx, 50, tz) ?? 18;
    const sc = 0.85 + ((i * 19) % 9) * 0.1;
    dummy.position.set(tx, ty + 2.6 * sc, tz);
    dummy.scale.set(sc, sc, sc);
    dummy.rotation.y = i * 0.9;
    dummy.updateMatrix();
    trunkIM.setMatrixAt(placed, dummy.matrix);

    dummy.position.set(tx, ty + 6.2 * sc, tz);
    dummy.updateMatrix();
    crownLowIM.setMatrixAt(placed, dummy.matrix);

    dummy.position.set(tx, ty + 9.4 * sc, tz);
    dummy.scale.set(sc * (i % 3 === 0 ? 1.05 : 0.88), sc, sc * (i % 3 === 0 ? 1.05 : 0.88));
    dummy.updateMatrix();
    crownTopIM.setMatrixAt(placed, dummy.matrix);
    placed++;
  }
  trunkIM.count = placed;
  crownLowIM.count = placed;
  crownTopIM.count = placed;
  trunkIM.instanceMatrix.needsUpdate = true;
  crownLowIM.instanceMatrix.needsUpdate = true;
  crownTopIM.instanceMatrix.needsUpdate = true;
  g.add(trunkIM, crownLowIM, crownTopIM);

  // 7. Evolving Hollowspring Survivor Shelter visuals (Tier 1..4 banners & living survivors)
  const shelterTierMeshes: Array<{ minTier: number; obj: THREE.Object3D }> = [];
  const bannerColors: Record<number, number> = { 2: 0x67b89c, 3: 0xffd268, 4: 0x60b6ff };
  for (const tier of [2, 3, 4]) {
    const tGroup = new THREE.Group();
    const bMat = new THREE.MeshBasicMaterial({ color: bannerColors[tier] });
    for (let k = 0; k < 4; k++) {
      const bx = -465 + k * 18;
      const bz = 2578 + (tier - 2) * 32;
      const by = sampleAurelionGroundY(bx, 50, bz) ?? 32;
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 6.2, 6), mats.trim);
      pole.position.set(bx, by + 3.1, bz);
      const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.65, 0), bMat);
      orb.position.set(bx, by + 6.4, bz);
      tGroup.add(pole, orb);
    }
    g.add(tGroup);
    shelterTierMeshes.push({ minTier: tier, obj: tGroup });
  }

  const survivorFigures: Array<{ index: number; obj: THREE.Object3D; phase: number }> = [];
  const cloakPalette = [0x6e8599, 0x8f745c, 0x5c7a6b, 0x8a6073];
  for (let i = 0; i < 24; i++) {
    const ang = (i / 24) * Math.PI * 2;
    const rad = 11 + (i % 3) * 5.5;
    const sx = -442 + Math.cos(ang) * rad;
    const sz = 2592 + Math.sin(ang) * (rad * 0.72);
    const sy = sampleAurelionGroundY(sx, 50, sz) ?? 32;
    const fig = new THREE.Group();
    const body = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.32, 0.95, 4, 6),
      new THREE.MeshStandardMaterial({ color: cloakPalette[i % cloakPalette.length], roughness: 0.85 })
    );
    body.position.y = 0.85;
    const head = new THREE.Mesh(
      new THREE.SphereGeometry(0.24, 6, 6),
      new THREE.MeshStandardMaterial({ color: 0xd6bfa8, roughness: 0.75 })
    );
    head.position.y = 1.62;
    fig.add(body, head);
    fig.position.set(sx, sy, sz);
    g.add(fig);
    survivorFigures.push({ index: i, obj: fig, phase: i * 0.9 });
  }

  // 8. Subterranean Bellcrypt Catacombs (Y = -35m) with vaulted nave & 3 resonant bronze bells
  const cat = new THREE.Group();
  const catFloor = new THREE.Mesh(new THREE.BoxGeometry(130, 1.5, 58), mats.cobble);
  catFloor.position.set(-490, -35.75, 2738);
  cat.add(catFloor);
  for (const [wx, wy, wz, bw, bh, bd] of [
    [-490, -29, 2710, 130, 12, 2],
    [-490, -29, 2766, 130, 12, 2],
    [-555, -29, 2738, 2, 12, 58],
    [-425, -29, 2738, 2, 12, 58],
  ] as const) {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), mats.wall.stone);
    wall.position.set(wx, wy, wz);
    cat.add(wall);
  }
  const bellMat = new THREE.MeshStandardMaterial({ color: 0xc29b4a, roughness: 0.35, metalness: 0.72 });
  for (const bx of [-498, -490, -482]) {
    const bz = bx === -490 ? 2730 : 2736;
    const bell = new THREE.Mesh(new THREE.ConeGeometry(1.1, 2.2, 10), bellMat);
    bell.position.set(bx, -30.5, bz);
    cat.add(bell);
  }
  const colGeo = new THREE.CylinderGeometry(1.1, 1.35, 12, 8);
  for (const cx of [-512, -468]) {
    for (const cz of [2722, 2750]) {
      const col = new THREE.Mesh(colGeo, mats.plinth);
      col.position.set(cx, -29, cz);
      cat.add(col);
    }
  }
  const river = new THREE.Mesh(
    new THREE.PlaneGeometry(18, 54),
    new THREE.MeshBasicMaterial({ color: 0x2574a9 })
  );
  river.rotation.x = -Math.PI / 2;
  river.position.set(-445, -34.92, 2738);
  cat.add(river);
  g.add(cat);

  return {
    group: g,
    shelterTierMeshes,
    survivorFigures,
    disposeMaterials: () => mats.dispose(),
  };
}
