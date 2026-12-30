import * as THREE from 'three';
import type { GameMaterialLibrary } from './materials';
import { KINGDOM_INTERIORS, type KingdomInteriorDef } from './kingdomLayout';
import {
  createRoofOcclusionState,
  stepRoofOpacity,
  updateRoofTargets,
  type RoofOcclusionRuntime,
  type RoofZoneDescriptor,
} from './roofOcclusion';

export interface ArchitectureHandle {
  group: THREE.Group;
  roofCount: number;
  skylineCount: number;
  sync: (
    dt: number,
    playerX: number,
    playerY: number,
    playerZ: number,
    camX: number,
    camY: number,
    camZ: number,
    snap?: boolean
  ) => void;
  dispose: () => void;
}

interface RoofModuleEntry {
  id: string;
  group: THREE.Group;
  materials: THREE.Material[];
  descriptor: RoofZoneDescriptor;
}

/**
 * Generates crisp procedural clay barrel-tile & weathered blue-slate shingle
 * textures on HTML5 Canvas (zero external asset dependencies, Android-friendly).
 */
function buildRoofTileTextures(
  variant: 'terracotta' | 'slate'
): { map: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
  const size = 256;
  const colCanvas = document.createElement('canvas');
  colCanvas.width = size;
  colCanvas.height = size;
  const cCtx = colCanvas.getContext('2d')!;

  const bmpCanvas = document.createElement('canvas');
  bmpCanvas.width = size;
  bmpCanvas.height = size;
  const bCtx = bmpCanvas.getContext('2d')!;

  // Base fill
  cCtx.fillStyle = variant === 'terracotta' ? '#6c3426' : '#2a3345';
  cCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#404040';
  bCtx.fillRect(0, 0, size, size);

  const rows = 8;
  const cols = 8;
  const rh = size / rows;
  const cw = size / cols;

  for (let r = 0; r < rows; r++) {
    const offX = (r % 2) * (cw * 0.5);
    for (let c = -1; c <= cols; c++) {
      const x = c * cw + offX;
      const y = r * rh;
      const seed = Math.sin((r * 13.7 + c * 7.3) * 1.9) * 0.5 + 0.5;

      if (variant === 'terracotta') {
        const rr = Math.round(118 + seed * 42);
        const gg = Math.round(52 + seed * 24);
        const bb = Math.round(36 + seed * 16);
        cCtx.fillStyle = `rgb(${rr},${gg},${bb})`;
      } else {
        const rr = Math.round(42 + seed * 20);
        const gg = Math.round(52 + seed * 22);
        const bb = Math.round(70 + seed * 28);
        cCtx.fillStyle = `rgb(${rr},${gg},${bb})`;
      }

      // Tile face with soft bottom overlap shadow
      cCtx.fillRect(x + 1, y + 1, cw - 2, rh - 3);
      cCtx.fillStyle = 'rgba(0,0,0,0.42)';
      cCtx.fillRect(x, y + rh - 3, cw, 3);
      cCtx.fillStyle = 'rgba(255,220,185,0.08)';
      cCtx.fillRect(x + 2, y + 2, cw - 4, 3);

      // Barrel highlight stripe for terracotta tiles
      if (variant === 'terracotta') {
        cCtx.fillStyle = 'rgba(255,190,140,0.09)';
        cCtx.fillRect(x + cw * 0.25, y + 2, cw * 0.28, rh - 6);
      }

      // Bump height
      const bv = Math.round(135 + seed * 70);
      bCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
      bCtx.fillRect(x + 1, y + 1, cw - 2, rh - 4);
      bCtx.fillStyle = '#181818';
      bCtx.fillRect(x, y + rh - 3, cw, 3);
    }
  }

  const map = new THREE.CanvasTexture(colCanvas);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;
  map.repeat.set(3, 2);

  const bump = new THREE.CanvasTexture(bmpCanvas);
  bump.wrapS = bump.wrapT = THREE.RepeatWrapping;
  bump.repeat.set(3, 2);

  return { map, bump };
}

function buildEarthTexture(): THREE.CanvasTexture {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#252c28';
  ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 480; i++) {
    const x = (Math.sin(i * 12.9898) * 43758.5453) % 1;
    const y = (Math.sin(i * 78.233) * 43758.5453) % 1;
    const px = Math.abs(x) * size;
    const py = Math.abs(y) * size;
    const rad = 6 + (i % 16);
    ctx.fillStyle = i % 3 === 0 ? 'rgba(54,66,46,0.22)' : i % 3 === 1 ? 'rgba(28,34,36,0.25)' : 'rgba(66,58,42,0.16)';
    ctx.beginPath();
    ctx.arc(px, py, rad, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(16, 16);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Adds a gable prism mesh spanning width `w`, height `h`, depth `d` with ridge along X or Z.
 */
function createGableTriGeometry(span: number, h: number, depth: number): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(-span * 0.5, 0);
  shape.lineTo(0, h);
  shape.lineTo(span * 0.5, 0);
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false });
  geo.translate(0, 0, -depth * 0.5);
  return geo;
}

export function buildVarethArchitecture(
  mats: GameMaterialLibrary
): ArchitectureHandle {
  const group = new THREE.Group();
  group.name = 'vareth_world_architecture';

  const geos: THREE.BufferGeometry[] = [];
  const localMats: THREE.Material[] = [];
  const textures: THREE.Texture[] = [];
  const regGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geos.push(g);
    return g;
  };
  const regMat = <T extends THREE.Material>(m: T): T => {
    localMats.push(m);
    return m;
  };
  const regTex = <T extends THREE.Texture>(t: T): T => {
    textures.push(t);
    return t;
  };

  // Cached procedural medieval roof tile & terrain textures
  const clayTex = buildRoofTileTextures('terracotta');
  const slateTex = buildRoofTileTextures('slate');
  const earthTex = buildEarthTexture();
  regTex(clayTex.map);
  regTex(clayTex.bump);
  regTex(slateTex.map);
  regTex(slateTex.bump);
  regTex(earthTex);

  const groundEarthMat = regMat(
    new THREE.MeshStandardMaterial({
      color: 0x3b4238,
      map: earthTex,
      roughness: 0.96,
      metalness: 0.0,
    })
  );
  const subStoneMat = regMat(
    new THREE.MeshStandardMaterial({
      color: 0x161b25,
      roughness: 0.95,
      metalness: 0.04,
    })
  );
  const mountainMat = regMat(
    new THREE.MeshStandardMaterial({
      color: 0x1d2331,
      roughness: 0.96,
      metalness: 0.02,
    })
  );
  const aqueductWaterMat = regMat(
    new THREE.MeshStandardMaterial({
      color: 0x2a799b,
      emissive: 0x124763,
      emissiveIntensity: 0.48,
      roughness: 0.16,
      metalness: 0.4,
    })
  );
  const warmWinMat = regMat(new THREE.MeshBasicMaterial({ color: 0xe6a85c }));
  const brassMat = regMat(
    new THREE.MeshStandardMaterial({ color: 0xc2984e, roughness: 0.34, metalness: 0.85 })
  );
  const copperDomeMatBase = regMat(
    new THREE.MeshStandardMaterial({ color: 0x3c6966, roughness: 0.48, metalness: 0.56 })
  );

  // =========================================================================
  // 1. CONTINUOUS WORLD GROUND BASIN, GORGE WALLS & SUBTERRANEAN FLOOR
  //    Zero floating slabs, zero void beneath roads or bridges!
  //    Preserves open elevated camera sightlines into Catacombs & Prison Depths.
  // =========================================================================
  const addGroundApron = (minX: number, maxX: number, minZ: number, maxZ: number, topY: number, mat: THREE.Material) => {
    const m = new THREE.Mesh(
      regGeo(new THREE.BoxGeometry(maxX - minX, 1.2, maxZ - minZ)),
      mat
    );
    m.position.set((minX + maxX) * 0.5, topY - 0.6, (minZ + maxZ) * 0.5);
    m.receiveShadow = true;
    group.add(m);
  };

  // Surface valley terrain covering ALL surface districts & outer lands (with symmetric gorge opening under Great Bridge x:-214..-142, z:-144..-88)
  addGroundApron(-480, 380, -88, 290, -0.58, groundEarthMat);        // Full southern valley + City Entrance + Plains + Market
  addGroundApron(-142, 380, -162, -88, -0.58, groundEarthMat);       // Capital north-central + Cathedral + Noble + Barracks + Fortress
  addGroundApron(-480, -214, -340, -88, -0.58, groundEarthMat);      // Far west valley behind Observatory & Great Bridge
  addGroundApron(-214, -142, -340, -144, -0.58, groundEarthMat);     // Observatory northern headland plateau
  addGroundApron(82, 380, -560, -162, -0.58, groundEarthMat);        // Far east hillside beyond Fortress & Barracks
  addGroundApron(-480, -152, -560, -340, -0.58, groundEarthMat);     // Far northwest mountain valley
  addGroundApron(-152, 82, -560, -348, -0.58, groundEarthMat);       // Far north ridge behind Royal Palace Throne Room

  // Deep subterranean cavern basin floor beneath Catacombs/Prison/Castle undercroft (no void!)
  addGroundApron(-155, 85, -350, -158, -11.4, subStoneMat);

  // Steep masonry/rock cliff walls enclosing the Great Bridge gorge so canyon looks carved & solid
  const addSkirt = (x: number, yTop: number, yBot: number, z: number, w: number, d: number, mat: THREE.Material) => {
    const h = Math.max(0.5, yTop - yBot);
    const m = new THREE.Mesh(regGeo(new THREE.BoxGeometry(w, h, d)), mat);
    m.position.set(x, yBot + h * 0.5, z);
    group.add(m);
  };
  addSkirt(-178, -0.5, -10.5, -88, 76, 2.2, mats.cliffRock);
  addSkirt(-178, -0.5, -10.5, -144, 76, 2.2, mats.cliffRock);
  addSkirt(-214, -0.5, -10.5, -116, 2.4, 58, mats.cliffRock);
  addSkirt(-142, -0.5, -10.5, -116, 2.4, 58, mats.cliffRock);

  // Retaining cliff embankments along surface <-> underground rim so edges look carved from bedrock
  addSkirt(-152, -0.4, -11.4, -252, 3.0, 184, mats.cliffRock);
  addSkirt(82, -0.4, -11.4, -252, 3.0, 184, mats.cliffRock);
  addSkirt(-35, -0.4, -11.4, -348, 236, 3.0, mats.cliffRock);

  // Solid stone undercroft foundation piers beneath Royal Palace, Castle Entrance & Elevated Skybridges
  for (const [fx, fz, fw, fd, fh] of [
    [0, -148, 20.4, 20.0, 13.0],
    [0, -106, 16.0, 6.0, 15.0],
    [0, -122, 16.0, 6.0, 15.0],
    [0, -230, 26.0, 24.0, 11.4],
    [0, -278, 30.0, 26.0, 11.4],
    [0, -325, 32.0, 32.0, 15.4],
    [0, -36, 18.0, 26.0, 4.0],
    [4, -70, 18.0, 30.0, 4.0],
  ] as Array<[number, number, number, number, number]>) {
    addSkirt(fx, 0.2, 0.2 - fh, fz, fw, fd, mats.wallStone);
  }

  // Rolling distant mountain rim encircling the valley horizon into twilight fog
  const ridgeGeo = regGeo(new THREE.ConeGeometry(46, 78, 7));
  const ridgeCount = 26;
  const ridgeIM = new THREE.InstancedMesh(ridgeGeo, mountainMat, ridgeCount);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < ridgeCount; i++) {
    const a = (i / ridgeCount) * Math.PI * 2;
    const rad = 325 + (i % 4) * 32;
    const rx = -35 + Math.cos(a) * rad;
    const rz = -135 + Math.sin(a) * rad;
    const scX = 1.0 + (i % 3) * 0.42;
    const scY = 0.72 + ((i * 19) % 10) * 0.08;
    dummy.position.set(rx, -4 + scY * 28, rz);
    dummy.scale.set(scX, scY, 0.9 + (i % 2) * 0.3);
    dummy.rotation.set(0, a + i * 0.4, 0);
    dummy.updateMatrix();
    ridgeIM.setMatrixAt(i, dummy.matrix);
  }
  ridgeIM.instanceMatrix.needsUpdate = true;
  ridgeIM.computeBoundingSphere();
  group.add(ridgeIM);

  // =========================================================================
  // 2. COMPLETE MODULAR MEDIEVAL ROOFTOPS FOR ALL 25 PLAYABLE INTERIORS
  //    Each roof owns its own material instances (reusing the SAME cached
  //    procedural tile/slate GPU textures!) so smart occlusion fades ONLY the
  //    specific obstructing roof without affecting neighboring buildings!
  // =========================================================================
  const roofModules: RoofModuleEntry[] = [];

  const createRoofMaterials = (b: KingdomInteriorDef) => {
    const isSlate =
      b.kind === 'cathedral' ||
      b.kind === 'hospital' ||
      b.kind === 'library' ||
      b.kind === 'archive' ||
      b.kind === 'manor';
    const isStoneRoof =
      b.kind === 'barracks_quarters' ||
      b.kind === 'war_room' ||
      b.kind === 'armour_storage' ||
      b.kind === 'forge' ||
      b.kind.startsWith('prison') ||
      b.kind === 'forgotten_temple';

    const roofMat = regMat(
      new THREE.MeshStandardMaterial({
        color: isStoneRoof ? 0x454c5c : isSlate ? 0x8ea0ba : 0xd29c82,
        map: isStoneRoof ? mats.wallStone.map : isSlate ? slateTex.map : clayTex.map,
        bumpMap: isStoneRoof ? mats.wallStone.bumpMap : isSlate ? slateTex.bump : clayTex.bump,
        bumpScale: 0.085,
        roughness: isStoneRoof ? 0.9 : 0.78,
        metalness: isSlate ? 0.14 : 0.04,
      })
    );
    const trimMat = regMat(
      new THREE.MeshStandardMaterial({
        color: 0x6e5440,
        map: mats.woodAged.map,
        bumpMap: mats.woodAged.bumpMap,
        bumpScale: 0.05,
        roughness: 0.88,
        metalness: 0.02,
      })
    );
    const stoneGableMat = regMat(
      new THREE.MeshStandardMaterial({
        color: 0x5d6270,
        map: mats.wallStone.map,
        bumpMap: mats.wallStone.bumpMap,
        bumpScale: 0.06,
        roughness: 0.9,
      })
    );
    return { roofMat, trimMat, stoneGableMat };
  };

  const addRoofSlopes = (
    rg: THREE.Group,
    b: KingdomInteriorDef,
    ridgeH: number,
    overhang: number,
    roofMat: THREE.Material,
    trimMat: THREE.Material,
    stoneGableMat: THREE.Material,
    withChimney: boolean
  ) => {
    const cx = (b.minX + b.maxX) * 0.5;
    const cz = (b.minZ + b.maxZ) * 0.5;
    const w = b.maxX - b.minX;
    const d = b.maxZ - b.minZ;
    const eaveY = b.floorY + b.wallHeight + 0.12;
    const ridgeAlongX = w >= d;
    const span = ridgeAlongX ? d : w;
    const length = ridgeAlongX ? w : d;
    const halfSpan = span * 0.5 + overhang;
    const slopeLen = Math.hypot(halfSpan, ridgeH);
    const pitch = Math.atan2(ridgeH, halfSpan);

    // Dual sloped roof planes with generous medieval eaves
    for (const side of [-1, 1]) {
      const slab = new THREE.Mesh(
        regGeo(
          new THREE.BoxGeometry(
            ridgeAlongX ? length + overhang * 2 : slopeLen,
            0.34,
            ridgeAlongX ? slopeLen : length + overhang * 2
          )
        ),
        roofMat
      );
      if (ridgeAlongX) {
        slab.position.set(cx, eaveY + ridgeH * 0.5, cz + side * (halfSpan * 0.5));
        slab.rotation.x = side * pitch;
      } else {
        slab.position.set(cx + side * (halfSpan * 0.5), eaveY + ridgeH * 0.5, cz);
        slab.rotation.z = -side * pitch;
      }
      slab.castShadow = true;
      slab.receiveShadow = true;
      rg.add(slab);

      // Decorative overhanging timber eave beam along bottom edge
      const eave = new THREE.Mesh(
        regGeo(
          new THREE.BoxGeometry(
            ridgeAlongX ? length + overhang * 2.1 : 0.28,
            0.24,
            ridgeAlongX ? 0.28 : length + overhang * 2.1
          )
        ),
        trimMat
      );
      if (ridgeAlongX) eave.position.set(cx, eaveY, cz + side * halfSpan);
      else eave.position.set(cx + side * halfSpan, eaveY, cz);
      rg.add(eave);
    }

    // Timber ridge cap beam running peak of roof
    const ridgeBeam = new THREE.Mesh(
      regGeo(
        new THREE.BoxGeometry(
          ridgeAlongX ? length + overhang * 2.15 : 0.52,
          0.42,
          ridgeAlongX ? 0.52 : length + overhang * 2.15
        )
      ),
      trimMat
    );
    ridgeBeam.position.set(cx, eaveY + ridgeH + 0.12, cz);
    rg.add(ridgeBeam);

    // Triangular gable end caps sealing roof attic completely
    const gableGeo = regGeo(createGableTriGeometry(span + 0.55, ridgeH, 0.58));
    for (const end of [-1, 1]) {
      const gMesh = new THREE.Mesh(gableGeo, stoneGableMat);
      if (ridgeAlongX) {
        gMesh.rotation.y = Math.PI / 2;
        gMesh.position.set(cx + end * (length * 0.5 - 0.05), eaveY, cz);
      } else {
        gMesh.position.set(cx, eaveY, cz + end * (length * 0.5 - 0.05));
      }
      rg.add(gMesh);
    }

    // Stone chimney rising through sloped roof for believable lived-in silhouette
    if (withChimney) {
      const chH = ridgeH + 1.65;
      const chX = cx + (ridgeAlongX ? length * 0.24 : -span * 0.22);
      const chZ = cz + (ridgeAlongX ? -span * 0.22 : length * 0.22);
      const flue = new THREE.Mesh(regGeo(new THREE.BoxGeometry(1.1, chH, 1.1)), stoneGableMat);
      flue.position.set(chX, eaveY + chH * 0.5 - 0.3, chZ);
      rg.add(flue);
      const cap = new THREE.Mesh(regGeo(new THREE.BoxGeometry(1.42, 0.28, 1.42)), trimMat);
      cap.position.set(chX, eaveY + chH - 0.22, chZ);
      rg.add(cap);
    }
  };

  for (const b of KINGDOM_INTERIORS) {
    const cx = (b.minX + b.maxX) * 0.5;
    const cz = (b.minZ + b.maxZ) * 0.5;
    const w = b.maxX - b.minX;
    const d = b.maxZ - b.minZ;
    const isUnderground = b.floorY < -1.2;

    const rg = new THREE.Group();
    rg.name = `roof_${b.id}`;
    const { roofMat, trimMat, stoneGableMat } = createRoofMaterials(b);
    const matsUsed: THREE.Material[] = [roofMat, trimMat, stoneGableMat];

    let roofTopY = b.floorY + b.wallHeight + 2.8;

    if (b.kind === 'observatory') {
      // Ribbed copper domed observatory with dramatic open sky oculus!
      const rad = Math.min(w, d) * 0.5 + 0.55;
      const domeBaseY = b.floorY + b.wallHeight + 0.1;
      const domeMat = regMat(copperDomeMatBase.clone());
      matsUsed.push(domeMat);

      const band = new THREE.Mesh(
        regGeo(new THREE.CylinderGeometry(rad, rad + 0.35, 0.8, 16, 1, true)),
        stoneGableMat
      );
      band.position.set(cx, domeBaseY + 0.4, cz);
      rg.add(band);

      // Dome hemisphere shell cut with open top ring (thetaStart=0.38 leaves crisp oculus!)
      const dome = new THREE.Mesh(
        regGeo(new THREE.SphereGeometry(rad, 16, 10, 0, Math.PI * 2, 0.38, Math.PI * 0.5 - 0.38)),
        domeMat
      );
      dome.material.side = THREE.DoubleSide;
      dome.position.set(cx, domeBaseY + 0.4, cz);
      rg.add(dome);

      const brassRim = new THREE.Mesh(
        regGeo(new THREE.TorusGeometry(rad * Math.sin(0.38), 0.3, 8, 20)),
        trimMat
      );
      brassRim.rotation.x = Math.PI / 2;
      brassRim.position.set(cx, domeBaseY + 0.4 + rad * Math.cos(0.38), cz);
      rg.add(brassRim);

      roofTopY = domeBaseY + rad;
    } else if (b.kind === 'cathedral') {
      // Grand pitched slate nave + gothic corner bell tower spire
      const ridgeH = 6.2;
      addRoofSlopes(rg, b, ridgeH, 0.85, roofMat, trimMat, stoneGableMat, false);
      const belfry = new THREE.Mesh(regGeo(new THREE.BoxGeometry(5.6, 11.2, 5.6)), stoneGableMat);
      belfry.position.set(b.minX + 3.8, b.floorY + b.wallHeight + 5.6, b.minZ + 4.4);
      rg.add(belfry);
      const spire = new THREE.Mesh(regGeo(new THREE.ConeGeometry(4.2, 8.6, 4)), roofMat);
      spire.rotation.y = Math.PI / 4;
      spire.position.set(b.minX + 3.8, b.floorY + b.wallHeight + 15.5, b.minZ + 4.4);
      rg.add(spire);
      roofTopY = b.floorY + b.wallHeight + ridgeH;
    } else if (b.kind === 'hospital') {
      // Royal Hospital cross-gable slate roof with central azure sanctuary cupola lantern
      const ridgeH = 4.9;
      addRoofSlopes(rg, b, ridgeH, 0.75, roofMat, trimMat, stoneGableMat, true);
      const lantern = new THREE.Mesh(regGeo(new THREE.BoxGeometry(5.2, 2.2, 5.2)), stoneGableMat);
      lantern.position.set(cx, b.floorY + b.wallHeight + ridgeH + 0.8, cz);
      rg.add(lantern);
      const cupRoof = new THREE.Mesh(regGeo(new THREE.ConeGeometry(4.1, 2.8, 4)), roofMat);
      cupRoof.rotation.y = Math.PI / 4;
      cupRoof.position.set(cx, b.floorY + b.wallHeight + ridgeH + 3.3, cz);
      rg.add(cupRoof);
      roofTopY = b.floorY + b.wallHeight + ridgeH + 3.2;
    } else if (
      b.kind === 'barracks_quarters' ||
      b.kind === 'war_room' ||
      b.kind === 'armour_storage' ||
      b.kind === 'forge'
    ) {
      // Fortress crenellated flat stone roof + timber rain awning
      const deck = new THREE.Mesh(
        regGeo(new THREE.BoxGeometry(w + 1.0, 0.52, d + 1.0)),
        roofMat
      );
      deck.position.set(cx, b.floorY + b.wallHeight + 0.28, cz);
      rg.add(deck);
      const mGeo = regGeo(new THREE.BoxGeometry(1.1, 0.88, 0.55));
      for (let mx = b.minX; mx <= b.maxX; mx += 2.6) {
        const m1 = new THREE.Mesh(mGeo, stoneGableMat);
        m1.position.set(mx, b.floorY + b.wallHeight + 0.96, b.maxZ + 0.25);
        rg.add(m1);
        const m2 = m1.clone();
        m2.position.z = b.minZ - 0.25;
        rg.add(m2);
      }
      roofTopY = b.floorY + b.wallHeight + 1.4;
    } else if (isUnderground) {
      // Sealed underground stone slab vault (fades when player descends into dungeon!)
      const cap = new THREE.Mesh(
        regGeo(new THREE.BoxGeometry(w + 1.4, 0.65, d + 1.4)),
        stoneGableMat
      );
      cap.position.set(cx, b.floorY + b.wallHeight + 0.32, cz);
      rg.add(cap);
      roofTopY = b.floorY + b.wallHeight + 0.65;
    } else {
      // Warm medieval clay-tile / slate pitched roof with timber eaves, gables & chimney!
      const ridgeH = Math.max(2.6, Math.min(4.8, Math.min(w, d) * 0.26));
      addRoofSlopes(rg, b, ridgeH, 0.72, roofMat, trimMat, stoneGableMat, b.kind !== 'blacksmith');
      roofTopY = b.floorY + b.wallHeight + ridgeH + 0.4;
    }

    // Add grounded exterior stone plinth & warm glowing exterior windows (attached to root so walls stay visible even when roof fades!)
    if (!isUnderground) {
      const winGeo = regGeo(new THREE.PlaneGeometry(0.92, 1.32));
      for (const side of [-1, 1]) {
        const zWall = cz + side * (d * 0.5 + 0.42);
        const isDoorWall = (side === 1 && b.doorSide === 'south') || (side === -1 && b.doorSide === 'north');
        const offsets = w > 22 ? [-w * 0.3, w * 0.3] : [w * 0.28];
        for (const ox of offsets) {
          if (isDoorWall && Math.abs(cx + ox - b.doorCenter) < b.doorWidth * 0.8) continue;
          const wn = new THREE.Mesh(winGeo, warmWinMat);
          wn.position.set(cx + ox, b.floorY + b.wallHeight * 0.58, zWall);
          if (side === -1) wn.rotation.y = Math.PI;
          group.add(wn);
        }
      }
      // Wooden entrance awning / lintel beam + grounded timber door jamb posts framing doorway cleanly
      const dx = b.doorSide === 'west' ? b.minX - 0.55 : b.doorSide === 'east' ? b.maxX + 0.55 : b.doorCenter;
      const dz = b.doorSide === 'south' ? b.maxZ + 0.55 : b.doorSide === 'north' ? b.minZ - 0.55 : b.doorCenter;
      const ns = b.doorSide === 'north' || b.doorSide === 'south';
      const awW = ns ? b.doorWidth + 1.0 : 1.05;
      const awD = ns ? 1.05 : b.doorWidth + 1.0;
      const lintel = new THREE.Mesh(regGeo(new THREE.BoxGeometry(awW, 0.34, awD)), trimMat);
      lintel.position.set(dx, b.floorY + 3.45, dz);
      group.add(lintel);
      const postGeo = regGeo(new THREE.BoxGeometry(0.32, 3.48, 0.32));
      for (const s of [-1, 1]) {
        const jamb = new THREE.Mesh(postGeo, trimMat);
        if (ns) jamb.position.set(dx + s * (b.doorWidth * 0.5 + 0.16), b.floorY + 1.74, dz);
        else jamb.position.set(dx, b.floorY + 1.74, dz + s * (b.doorWidth * 0.5 + 0.16));
        group.add(jamb);
      }
    }

    group.add(rg);
    roofModules.push({
      id: b.id,
      group: rg,
      materials: matsUsed,
      descriptor: {
        id: b.id,
        minX: b.minX,
        maxX: b.maxX,
        minZ: b.minZ,
        maxZ: b.maxZ,
        floorY: b.floorY,
        wallHeight: b.wallHeight,
        roofTopY,
        isUnderground,
        doorSide: b.doorSide,
        doorCenter: b.doorCenter,
        doorWidth: b.doorWidth,
      },
    });
  }

  // =========================================================================
  // 3. DENSE NON-PLAYABLE CONTINUATION CITY SKYLINE (InstancedMesh = 3 draws!)
  //    Surrounding outer district blocks give Prince of Persia city density
  //    outside perimeter walls so elevated camera never sees empty void!
  // =========================================================================
  const skyHouses: Array<{ x: number; z: number; w: number; h: number; d: number; rot: number; slate: boolean }> = [];
  const addRingBlock = (x0: number, x1: number, z0: number, z1: number, stepX: number, stepZ: number, minH: number, maxH: number) => {
    let idx = 0;
    for (let x = x0; x <= x1; x += stepX) {
      for (let z = z0; z <= z1; z += stepZ) {
        idx++;
        const jx = Math.sin(idx * 7.1 + x * 0.1) * 2.2;
        const jz = Math.cos(idx * 5.3 + z * 0.1) * 2.2;
        const w = stepX * (0.68 + (idx % 3) * 0.08);
        const d = stepZ * (0.68 + ((idx + 1) % 3) * 0.08);
        const h = minH + ((idx * 17) % 10) * 0.1 * (maxH - minH);
        skyHouses.push({ x: x + jx, z: z + jz, w, h, d, rot: (idx % 2) * (Math.PI * 0.5), slate: idx % 3 === 0 });
      }
    }
  };

  // South of City Entrance boulevard (background continuation behind start)
  addRingBlock(-95, 95, 68, 128, 18, 18, 7.5, 13.5);
  // West flanks beyond Noble District & Hospital (staying clear of Plains & Gorge!)
  addRingBlock(-128, -110, -148, -42, 16, 16, 8.0, 15.0);
  // East flanks beyond Merchant Quarter & Grand Market
  addRingBlock(96, 154, 4, 52, 17, 17, 7.2, 13.0);
  addRingBlock(158, 206, -150, -32, 19, 19, 9.0, 16.5);
  // Outer south-west & south-east quarters enclosing the city horizon
  addRingBlock(-106, -72, 54, 114, 16, 16, 6.5, 11.5);
  addRingBlock(98, 158, 54, 114, 17, 17, 6.8, 12.2);
  // Distant northern noble skyline flanking the Royal Palace chasm (outside playable cliffs!)
  addRingBlock(-140, -108, -280, -162, 18, 18, 9.0, 17.0);
  addRingBlock(96, 148, -290, -164, 18, 18, 9.5, 18.0);

  const bodyGeo = regGeo(new THREE.BoxGeometry(1, 1, 1));
  const roofConeGeo = regGeo(new THREE.ConeGeometry(0.76, 1, 4));
  const winStripGeo = regGeo(new THREE.BoxGeometry(0.24, 0.24, 1.02));

  const bodyIM = new THREE.InstancedMesh(bodyGeo, mats.wallStone, skyHouses.length);
  const clayRoofMatInst = regMat(
    new THREE.MeshStandardMaterial({ color: 0xb97b62, map: clayTex.map, bumpMap: clayTex.bump, bumpScale: 0.06, roughness: 0.84 })
  );
  const slateRoofMatInst = regMat(
    new THREE.MeshStandardMaterial({ color: 0x6e809d, map: slateTex.map, bumpMap: slateTex.bump, bumpScale: 0.06, roughness: 0.82 })
  );
  const clayRoofIM = new THREE.InstancedMesh(roofConeGeo, clayRoofMatInst, skyHouses.length);
  const slateRoofIM = new THREE.InstancedMesh(roofConeGeo, slateRoofMatInst, skyHouses.length);
  const winIM = new THREE.InstancedMesh(winStripGeo, warmWinMat, skyHouses.length);

  skyHouses.forEach((sh, i) => {
    // Stone body grounded deep into earth (-1.2m skirt)
    dummy.position.set(sh.x, (sh.h - 1.2) * 0.5, sh.z);
    dummy.scale.set(sh.w, sh.h + 1.2, sh.d);
    dummy.rotation.set(0, sh.rot, 0);
    dummy.updateMatrix();
    bodyIM.setMatrixAt(i, dummy.matrix);

    const rh = Math.max(3.2, Math.min(sh.w, sh.d) * 0.48);
    dummy.position.set(sh.x, sh.h + rh * 0.5 - 0.1, sh.z);
    dummy.scale.set(sh.w * 1.08, rh, sh.d * 1.08);
    dummy.rotation.set(0, sh.rot + Math.PI / 4, 0);
    dummy.updateMatrix();
    if (sh.slate) {
      slateRoofIM.setMatrixAt(i, dummy.matrix);
      dummy.scale.setScalar(0.001);
      dummy.updateMatrix();
      clayRoofIM.setMatrixAt(i, dummy.matrix);
    } else {
      clayRoofIM.setMatrixAt(i, dummy.matrix);
      dummy.scale.setScalar(0.001);
      dummy.updateMatrix();
      slateRoofIM.setMatrixAt(i, dummy.matrix);
    }

    // Warm window glow accent facing city interior
    dummy.position.set(sh.x, sh.h * 0.68, sh.z);
    dummy.scale.set(Math.max(1.2, sh.w * 0.35), Math.max(1.0, sh.h * 0.18), sh.d * 0.98);
    dummy.rotation.set(0, sh.rot, 0);
    dummy.updateMatrix();
    winIM.setMatrixAt(i, dummy.matrix);
  });
  bodyIM.instanceMatrix.needsUpdate = true;
  clayRoofIM.instanceMatrix.needsUpdate = true;
  slateRoofIM.instanceMatrix.needsUpdate = true;
  winIM.instanceMatrix.needsUpdate = true;
  bodyIM.computeBoundingSphere();
  clayRoofIM.computeBoundingSphere();
  slateRoofIM.computeBoundingSphere();
  winIM.computeBoundingSphere();
  group.add(bodyIM, clayRoofIM, slateRoofIM, winIM);

  // =========================================================================
  // 4. PURPOSEFUL WORLD LANDMARKS & COVERED MEDIEVAL LANE ARCHWAYS
  //    (World Purpose & Puzzle-Ready Rule: real aqueduct, sluice wheel,
  //    defensive watchtowers, and rhythmic covered street passages!)
  // =========================================================================

  // Stone Aqueduct carrying mountain river water toward the Royal Hospital cistern!
  const aqY = 7.4;
  const aqZ = -20;
  const aqChannel = new THREE.Mesh(
    regGeo(new THREE.BoxGeometry(58, 1.3, 2.8)),
    mats.wallStone
  );
  aqChannel.position.set(-131, aqY, aqZ);
  group.add(aqChannel);
  const aqWater = new THREE.Mesh(
    regGeo(new THREE.BoxGeometry(56, 0.25, 1.7)),
    aqueductWaterMat
  );
  aqWater.position.set(-131, aqY + 0.62, aqZ);
  group.add(aqWater);
  for (let px = -156; px <= -104; px += 10.4) {
    const pier = new THREE.Mesh(
      regGeo(new THREE.BoxGeometry(2.1, aqY + 0.8, 2.4)),
      mats.flagstoneTrim
    );
    pier.position.set(px, (aqY - 0.8) * 0.5, aqZ);
    group.add(pier);
  }
  // Future puzzle-ready brass sluice wheel feeding the Royal Hospital cistern
  const sluiceFrame = new THREE.Mesh(regGeo(new THREE.BoxGeometry(1.6, 2.4, 0.5)), mats.ironForged);
  sluiceFrame.position.set(-102.5, 1.2, aqZ + 2.2);
  group.add(sluiceFrame);
  const sluiceWheel = new THREE.Mesh(regGeo(new THREE.TorusGeometry(0.75, 0.08, 6, 16)), brassMat);
  sluiceWheel.position.set(-102.5, 1.45, aqZ + 2.5);
  group.add(sluiceWheel);

  // Covered overhead medieval archways spanning select narrow connecting lanes
  const laneArchways: Array<{ x: number; y: number; z: number; span: number; axisX: boolean }> = [
    { x: 0, y: 0.62, z: -24.5, span: 7.4, axisX: true },     // Abandoned Streets overhead stone bridge
    { x: -35, y: 0, z: 3.0, span: 10.4, axisX: true },       // Residential -> Library covered crossing
    { x: 54, y: 0, z: -12.0, span: 9.6, axisX: false },      // Merchant Quarter lane gatehouse
    { x: 112, y: 0, z: -34.0, span: 10.8, axisX: true },     // Old Barracks entry portcullis arch
    { x: -79, y: 0, z: -38.0, span: 11.2, axisX: true },     // Hospital -> Cathedral cloister arch
  ];
  for (const la of laneArchways) {
    const bridgeH = 5.4;
    const beam = new THREE.Mesh(
      regGeo(new THREE.BoxGeometry(la.axisX ? la.span : 2.8, 1.8, la.axisX ? 2.8 : la.span)),
      mats.wallStone
    );
    beam.position.set(la.x, la.y + bridgeH, la.z);
    group.add(beam);
    const roof = new THREE.Mesh(
      regGeo(new THREE.BoxGeometry(la.axisX ? la.span + 0.6 : 3.4, 0.45, la.axisX ? 3.4 : la.span + 0.6)),
      clayRoofMatInst
    );
    roof.position.set(la.x, la.y + bridgeH + 1.12, la.z);
    group.add(roof);
  }

  // Defensive City Perimeter Curtain Walls & Corner Watchtowers along exposed flanks
  const perimeterTowers: Array<[number, number, number]> = [
    [-64, 52, 13], [64, 52, 13], [-102, 52, 14], [90, 48, 14],
    [152, -30, 15], [152, -138, 16], [-104, -98, 14], [-104, -152, 15],
  ];
  for (const [tx, tz, th] of perimeterTowers) {
    const tw = new THREE.Mesh(regGeo(new THREE.CylinderGeometry(2.6, 3.1, th, 8)), mats.wallStone);
    tw.position.set(tx, th * 0.5 - 0.8, tz);
    group.add(tw);
    const cap = new THREE.Mesh(regGeo(new THREE.ConeGeometry(3.4, 4.4, 8)), slateRoofMatInst);
    cap.position.set(tx, th + 1.3, tz);
    group.add(cap);
    const torch = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.45, 0.9, 0.45)), warmWinMat);
    torch.position.set(tx, th - 2.4, tz + 2.75);
    group.add(torch);
  }

  // Sunset Plains Grain Windmill platform dressing (grain sacks + wagon shaft)
  const sackGeo = regGeo(new THREE.DodecahedronGeometry(0.55, 0));
  for (const [sx, sz] of [[-219.5, -80.2], [-218.2, -80.9], [-220.4, -79.2]]) {
    const sack = new THREE.Mesh(sackGeo, mats.woodAged);
    sack.scale.set(0.95, 0.72, 0.95);
    sack.position.set(sx, 0.36, sz);
    group.add(sack);
  }

  // =========================================================================
  // 5. SMART ROOF OCCLUSION RUNTIME
  // =========================================================================
  const descriptors = roofModules.map((m) => m.descriptor);
  const occlusionState: Map<string, RoofOcclusionRuntime> = createRoofOcclusionState(descriptors);

  let firstSync = true;
  const sync = (
    dt: number,
    playerX: number,
    playerY: number,
    playerZ: number,
    camX: number,
    camY: number,
    camZ: number,
    snap = false
  ) => {
    // Rotate aqueduct brass sluice wheel very subtly (idle mechanical flow cue)
    sluiceWheel.rotation.z += dt * 0.14;

    updateRoofTargets(
      descriptors,
      occlusionState,
      playerX,
      playerY,
      playerZ,
      camX,
      camY,
      camZ
    );

    const doSnap = snap || firstSync;
    firstSync = false;

    for (let i = 0; i < roofModules.length; i++) {
      const rm = roofModules[i];
      const rt = occlusionState.get(rm.id);
      if (!rt) continue;
      let changed = false;
      if (doSnap) {
        rt.opacity = rt.target;
        rt.visible = rt.target > 0.02;
        rt.transparent = rt.target > 0.02 && rt.target < 0.985;
        changed = true;
      } else {
        changed = stepRoofOpacity(rt, dt);
      }
      if (!changed) continue;
      rm.group.visible = rt.visible;
      if (rt.visible) {
        for (let m = 0; m < rm.materials.length; m++) {
          const mat = rm.materials[m];
          if (mat.transparent !== rt.transparent) {
            mat.transparent = rt.transparent;
            mat.depthWrite = !rt.transparent;
            mat.needsUpdate = true;
          }
          mat.opacity = rt.opacity;
        }
      }
    }
  };

  return {
    group,
    roofCount: roofModules.length,
    skylineCount: skyHouses.length,
    sync,
    dispose: () => {
      for (const g of geos) g.dispose();
      for (const m of localMats) m.dispose();
      for (const t of textures) t.dispose();
    },
  };
}
