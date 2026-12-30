import * as THREE from 'three';
import type { GameMaterialLibrary } from './materials';
import {
  KINGDOM_CHUNKS,
  KINGDOM_DOORS,
  KINGDOM_ENEMIES,
  KINGDOM_INTERACTABLES,
  KINGDOM_INTERIORS,
  KINGDOM_NPCS,
  KINGDOM_TERRACE_ZONES,
  type KingdomInteriorDef,
} from './kingdomLayout';
import type { KingdomProgressionState } from './kingdomProgression';

export interface KingdomWorldHandle {
  group: THREE.Group;
  sync: (state: KingdomProgressionState, time: number, px: number, py: number, pz: number) => void;
  dispose: () => void;
}

interface DoorMeshHandle {
  id: string;
  mesh: THREE.Group;
  baseY: number;
  openOffset: number;
  runeMat: THREE.MeshBasicMaterial;
}

interface InteractableMeshHandle {
  id: string;
  group: THREE.Group;
  orb: THREE.Mesh;
  baseY: number;
  ring: THREE.Mesh;
}

interface NpcMeshHandle {
  id: string;
  group: THREE.Group;
  aura: THREE.Mesh;
  restoredStage: number;
  phase: number;
}

interface EnemyMeshHandle {
  id: string;
  group: THREE.Group;
  body: THREE.Group;
}

export function buildKingdomExpansion(
  mats: GameMaterialLibrary,
  slateRoofMat: THREE.Material,
  _windowGlowMat: THREE.Material
): KingdomWorldHandle {
  const group = new THREE.Group();
  group.name = 'vareth_kingdom_expansion';

  const geos: THREE.BufferGeometry[] = [];
  const localMats: THREE.Material[] = [];
  const regGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geos.push(g);
    return g;
  };
  const regMat = <T extends THREE.Material>(m: T): T => {
    localMats.push(m);
    return m;
  };

  // Shared kingdom materials reusing existing procedural PBR textures (0 extra texture RAM, 0 extra PointLights!)
  const fMap = mats.flagstone.map;
  const fBump = mats.flagstone.bumpMap;
  const wMap = mats.wallStone.map;
  const wBump = mats.wallStone.bumpMap;
  const wdMap = mats.woodAged.map;
  const wdBump = mats.woodAged.bumpMap;

  const plainsGrassMat = regMat(
    new THREE.MeshStandardMaterial({ color: 0x2f3d28, bumpMap: fBump, bumpScale: 0.04, roughness: 0.96, metalness: 0.0 })
  );
  const autumnGrassMat = regMat(
    new THREE.MeshStandardMaterial({ color: 0x4d3f26, bumpMap: fBump, bumpScale: 0.05, roughness: 0.96, metalness: 0.0 })
  );
  const warmStoneMat = regMat(
    new THREE.MeshStandardMaterial({ color: 0x5c5550, map: wMap, bumpMap: wBump, bumpScale: 0.065, roughness: 0.88, metalness: 0.04 })
  );
  const hospitalStoneMat = regMat(
    new THREE.MeshStandardMaterial({ color: 0x586274, map: fMap, bumpMap: fBump, bumpScale: 0.05, roughness: 0.84, metalness: 0.06 })
  );
  const woodFloorMat = regMat(
    new THREE.MeshStandardMaterial({ color: 0x5a4332, map: wdMap, bumpMap: wdBump, bumpScale: 0.05, roughness: 0.9, metalness: 0.02 })
  );
  const gravelMat = regMat(
    new THREE.MeshStandardMaterial({ color: 0x4a443d, bumpMap: fBump, bumpScale: 0.06, roughness: 0.96, metalness: 0.0 })
  );
  const cryptFloorMat = regMat(
    new THREE.MeshStandardMaterial({ color: 0x353b4a, map: fMap, bumpMap: fBump, bumpScale: 0.065, roughness: 0.92, metalness: 0.05 })
  );
  const riverMat = regMat(
    new THREE.MeshStandardMaterial({
      color: 0x1b5c78,
      emissive: 0x13425c,
      emissiveIntensity: 0.58,
      roughness: 0.16,
      metalness: 0.4,
    })
  );
  const azureCrossMat = regMat(new THREE.MeshBasicMaterial({ color: 0x62ceff }));
  const stainedGoldMat = regMat(new THREE.MeshBasicMaterial({ color: 0xf4cf78, side: THREE.DoubleSide }));
  const stainedBlueMat = regMat(new THREE.MeshBasicMaterial({ color: 0x5ca4e6, side: THREE.DoubleSide }));
  const brassMat = regMat(
    new THREE.MeshStandardMaterial({ color: 0xc2984e, roughness: 0.34, metalness: 0.85 })
  );
  const silverMat = regMat(
    new THREE.MeshStandardMaterial({ color: 0xaebad0, roughness: 0.28, metalness: 0.88 })
  );
  const emberGlowMat = regMat(new THREE.MeshBasicMaterial({ color: 0xff8a38 }));
  const tealGlowMat = regMat(new THREE.MeshBasicMaterial({ color: 0x66d2e8 }));
  const goldGlowMat = regMat(new THREE.MeshBasicMaterial({ color: 0xffd268 }));
  const foliagePineMat = regMat(
    new THREE.MeshStandardMaterial({ color: 0x203526, roughness: 0.95 })
  );
  const foliageAutumnMat = regMat(
    new THREE.MeshStandardMaterial({ color: 0x724420, roughness: 0.92 })
  );
  const crimsonClothMat = regMat(
    new THREE.MeshStandardMaterial({ color: 0x822328, map: mats.crimsonScarf.map, roughness: 0.9, side: THREE.DoubleSide })
  );
  const tealClothMat = regMat(
    new THREE.MeshStandardMaterial({ color: 0x295a66, roughness: 0.9, side: THREE.DoubleSide })
  );
  const ochreClothMat = regMat(
    new THREE.MeshStandardMaterial({ color: 0x8f662f, roughness: 0.9, side: THREE.DoubleSide })
  );
  const parchmentMat = regMat(new THREE.MeshStandardMaterial({ color: 0xbcb19b, roughness: 0.88 }));

  // Chunk groups for Android distance LOD culling
  const chunkGroups = new Map<string, THREE.Group>();
  for (const ch of KINGDOM_CHUNKS) {
    const cg = new THREE.Group();
    cg.name = ch.id;
    group.add(cg);
    chunkGroups.set(ch.id, cg);
  }
  const pickChunk = (x: number, z: number): THREE.Group => {
    let bestId = KINGDOM_CHUNKS[0].id;
    let bestDist = Infinity;
    for (const ch of KINGDOM_CHUNKS) {
      const d = Math.hypot(x - ch.centerX, z - ch.centerZ);
      if (d < bestDist) {
        bestDist = d;
        bestId = ch.id;
      }
    }
    return chunkGroups.get(bestId) ?? group;
  };

  // =========================================================
  // 1. GROUND SLABS (textured per biome/district!)
  // =========================================================
  const chooseSlabMat = (id: string): THREE.Material => {
    if (id.includes('sunset') || id.includes('hidden_ruins')) return autumnGrassMat;
    if (id.includes('alderbrook') || id.includes('briarhold')) return plainsGrassMat;
    if (id.includes('barracks') || id.includes('fortress_keep')) return gravelMat;
    if (id.includes('hospital')) return hospitalStoneMat;
    if (id.includes('catacombs') || id.includes('prison') || id.includes('river') || id.includes('star_vault') || id.includes('forgotten') || id.includes('aquifer')) return cryptFloorMat;
    if (id.includes('boulevard') || id.includes('market') || id.includes('noble')) return warmStoneMat;
    return mats.flagstone;
  };

  for (const z of KINGDOM_TERRACE_ZONES) {
    const cx = (z.minX + z.maxX) * 0.5;
    const cz = (z.minZ + z.maxZ) * 0.5;
    const w = z.maxX - z.minX;
    const d = z.maxZ - z.minZ;
    const tgt = pickChunk(cx, cz);

    if (z.rampAxis && z.rampStart !== undefined && z.rampEnd !== undefined) {
      const h0 = z.startHeight ?? 0;
      const h1 = z.endHeight ?? z.height;
      const steps = 10;
      for (let i = 0; i < steps; i++) {
        const tm = (i + 0.5) / steps;
        const yTop = h0 + (h1 - h0) * tm;
        const segW = z.rampAxis === 'x' ? Math.abs(z.rampEnd - z.rampStart) / steps + 0.12 : w;
        const segD = z.rampAxis === 'z' ? Math.abs(z.rampEnd - z.rampStart) / steps + 0.12 : d;
        const px = z.rampAxis === 'x' ? z.rampStart + (z.rampEnd - z.rampStart) * tm : cx;
        const pz = z.rampAxis === 'z' ? z.rampStart + (z.rampEnd - z.rampStart) * tm : cz;
        const mesh = new THREE.Mesh(regGeo(new THREE.BoxGeometry(segW, 0.48, segD)), mats.flagstoneTrim);
        mesh.position.set(px, yTop - 0.24, pz);
        mesh.receiveShadow = true;
        tgt.add(mesh);
      }
    } else {
      const thick = z.isBridge ? 0.8 : 1.4;
      const mesh = new THREE.Mesh(regGeo(new THREE.BoxGeometry(w, thick, d)), chooseSlabMat(z.id));
      mesh.position.set(cx, z.height - thick * 0.5, cz);
      mesh.receiveShadow = true;
      tgt.add(mesh);
    }
  }

  // Dramatic river gorge water beneath The Great Bridge + Underground River channel
  const gorgeRiver = new THREE.Mesh(regGeo(new THREE.PlaneGeometry(140, 120)), riverMat);
  gorgeRiver.rotation.x = -Math.PI / 2;
  gorgeRiver.position.set(-165, -8.2, -120);
  pickChunk(-189, -120).add(gorgeRiver);

  const underRiver = new THREE.Mesh(regGeo(new THREE.PlaneGeometry(130, 8.5)), riverMat);
  underRiver.rotation.x = -Math.PI / 2;
  underRiver.position.set(-92, -3.72, -224);
  pickChunk(-98, -224).add(underRiver);

  // Great Bridge supporting stone arches descending into the gorge
  const bridgeChunk = pickChunk(-189, -120);
  for (let bz = -140; bz <= -98; bz += 14) {
    for (const bx of [-197, -181]) {
      const pier = new THREE.Mesh(regGeo(new THREE.BoxGeometry(3.2, 9.2, 3.2)), mats.wallStone);
      pier.position.set(bx, -4.6, bz);
      bridgeChunk.add(pier);
      const obelisk = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.9, 2.2, 0.9)), mats.flagstoneTrim);
      obelisk.position.set(bx, 1.1, bz);
      bridgeChunk.add(obelisk);
      const cap = new THREE.Mesh(regGeo(new THREE.OctahedronGeometry(0.28, 0)), tealGlowMat);
      cap.position.set(bx, 2.55, bz);
      bridgeChunk.add(cap);
    }
  }

  // Monumental South City Entrance Gatehouse framing Vareth capital
  const entChunk = pickChunk(0, 34);
  for (const sx of [-1, 1]) {
    const tower = new THREE.Mesh(regGeo(new THREE.BoxGeometry(4.4, 10.5, 4.4)), mats.wallStone);
    tower.position.set(sx * 9.2, 5.25, 10.5);
    entChunk.add(tower);
    const roof = new THREE.Mesh(regGeo(new THREE.ConeGeometry(3.5, 4.2, 4)), slateRoofMat);
    roof.position.set(sx * 9.2, 12.6, 10.5);
    roof.rotation.y = Math.PI / 4;
    entChunk.add(roof);
    const banner = new THREE.Mesh(regGeo(new THREE.PlaneGeometry(1.1, 3.6)), crimsonClothMat);
    banner.position.set(sx * 6.8, 5.4, 12.8);
    entChunk.add(banner);
  }
  const entLintel = new THREE.Mesh(regGeo(new THREE.BoxGeometry(16, 1.8, 2.2)), mats.flagstoneTrim);
  entLintel.position.set(0, 9.85, 10.5);
  entChunk.add(entLintel);

  // City Entrance lived-in props: central crest compass, glowing iron lantern bollards & flanking banners
  const entDais = new THREE.Mesh(regGeo(new THREE.CylinderGeometry(4.2, 4.6, 0.14, 16)), mats.flagstoneTrim);
  entDais.position.set(0, 0.07, 34);
  entChunk.add(entDais);
  const entCrest = new THREE.Mesh(regGeo(new THREE.RingGeometry(2.6, 3.0, 24)), brassMat);
  entCrest.rotation.x = -Math.PI / 2;
  entCrest.position.set(0, 0.15, 34);
  entChunk.add(entCrest);
  for (const [lx, lz] of [[-12, 22], [12, 22], [-12, 44], [12, 44], [-5.2, 16], [5.2, 16]]) {
    const post = new THREE.Mesh(regGeo(new THREE.CylinderGeometry(0.14, 0.22, 3.1, 6)), mats.ironForged);
    post.position.set(lx, 1.55, lz);
    entChunk.add(post);
    const globe = new THREE.Mesh(regGeo(new THREE.OctahedronGeometry(0.28, 0)), emberGlowMat);
    globe.position.set(lx, 3.25, lz);
    entChunk.add(globe);
  }
  for (const [bx, bz] of [[-15, 28], [-15, 38], [15, 28], [15, 38]]) {
    const pole = new THREE.Mesh(regGeo(new THREE.CylinderGeometry(0.08, 0.1, 5.2, 6)), mats.ironForged);
    pole.position.set(bx, 2.6, bz);
    entChunk.add(pole);
    const flag = new THREE.Mesh(regGeo(new THREE.PlaneGeometry(1.15, 2.6)), crimsonClothMat);
    flag.position.set(bx, 3.6, bz + 0.58);
    flag.rotation.y = Math.PI / 2;
    entChunk.add(flag);
  }

  // Subtle paved cobble path strips along Sunset Plains & South Boulevard
  const roadStripW = new THREE.Mesh(regGeo(new THREE.BoxGeometry(92, 0.08, 6.2)), mats.flagstoneTrim);
  roadStripW.position.set(-64, 0.03, 42);
  pickChunk(-40, 30).add(roadStripW);
  const roadStripE = new THREE.Mesh(regGeo(new THREE.BoxGeometry(92, 0.08, 6.2)), mats.flagstoneTrim);
  roadStripE.position.set(64, 0.03, 42);
  pickChunk(52, 30).add(roadStripE);
  const plainsRoad = new THREE.Mesh(regGeo(new THREE.BoxGeometry(66, 0.08, 5.4)), warmStoneMat);
  plainsRoad.position.set(-138, 0.03, 18);
  pickChunk(-138, 14).add(plainsRoad);

  // =========================================================
  // 2. ALL 25 PLAYABLE OPEN-ROOF INTERIORS + PROPS
  // =========================================================
  const astrolabeRings: THREE.Mesh[] = [];

  const addWallBox = (parent: THREE.Group, x: number, y: number, z: number, w: number, h: number, d: number, mat: THREE.Material) => {
    const m = new THREE.Mesh(regGeo(new THREE.BoxGeometry(w, h, d)), mat);
    m.position.set(x, y + h * 0.5, z);
    m.receiveShadow = true;
    parent.add(m);
    const cope = new THREE.Mesh(regGeo(new THREE.BoxGeometry(w + 0.14, 0.24, d + 0.14)), mats.flagstoneTrim);
    cope.position.set(x, y + h + 0.12, z);
    parent.add(cope);
  };

  const buildInteriorShellAndProps = (b: KingdomInteriorDef) => {
    const cx = (b.minX + b.maxX) * 0.5;
    const cz = (b.minZ + b.maxZ) * 0.5;
    const parent = pickChunk(cx, cz);
    const t = 0.72;
    const hw = b.doorWidth * 0.5;
    const wallMat =
      b.kind === 'hospital'
        ? hospitalStoneMat
        : b.kind === 'cathedral' || b.kind === 'manor' || b.kind === 'observatory'
          ? warmStoneMat
          : b.kind === 'forgotten_temple' || b.kind.startsWith('prison')
            ? cryptFloorMat
            : mats.wallStone;

    // Distinct interior flooring inset
    const floorMat =
      b.kind === 'hospital' || b.kind === 'cathedral' || b.kind === 'observatory'
        ? hospitalStoneMat
        : b.kind === 'school' || b.kind === 'library' || b.kind === 'tavern' || b.kind === 'inn' || b.kind === 'home' || b.kind === 'elder_cottage' || b.kind === 'healer_house' || b.kind === 'barracks_quarters'
          ? woodFloorMat
          : mats.flagstoneTrim;
    const floor = new THREE.Mesh(
      regGeo(new THREE.BoxGeometry(b.maxX - b.minX - 0.4, 0.08, b.maxZ - b.minZ - 0.4)),
      floorMat
    );
    floor.position.set(cx, b.floorY + 0.04, cz);
    floor.receiveShadow = true;
    parent.add(floor);

    // 4 walls with framed doorway opening
    if (b.doorSide === 'south') {
      if (b.doorCenter - hw > b.minX + 0.2) addWallBox(parent, (b.minX + b.doorCenter - hw) * 0.5, b.floorY, b.maxZ, b.doorCenter - hw - b.minX, b.wallHeight, t, wallMat);
      if (b.maxX > b.doorCenter + hw + 0.2) addWallBox(parent, (b.doorCenter + hw + b.maxX) * 0.5, b.floorY, b.maxZ, b.maxX - (b.doorCenter + hw), b.wallHeight, t, wallMat);
    } else addWallBox(parent, cx, b.floorY, b.maxZ, b.maxX - b.minX + t, b.wallHeight, t, wallMat);

    if (b.doorSide === 'north') {
      if (b.doorCenter - hw > b.minX + 0.2) addWallBox(parent, (b.minX + b.doorCenter - hw) * 0.5, b.floorY, b.minZ, b.doorCenter - hw - b.minX, b.wallHeight, t, wallMat);
      if (b.maxX > b.doorCenter + hw + 0.2) addWallBox(parent, (b.doorCenter + hw + b.maxX) * 0.5, b.floorY, b.minZ, b.maxX - (b.doorCenter + hw), b.wallHeight, t, wallMat);
    } else addWallBox(parent, cx, b.floorY, b.minZ, b.maxX - b.minX + t, b.wallHeight, t, wallMat);

    if (b.doorSide === 'west') {
      if (b.doorCenter - hw > b.minZ + 0.2) addWallBox(parent, b.minX, b.floorY, (b.minZ + b.doorCenter - hw) * 0.5, t, b.wallHeight, b.doorCenter - hw - b.minZ, wallMat);
      if (b.maxZ > b.doorCenter + hw + 0.2) addWallBox(parent, b.minX, b.floorY, (b.doorCenter + hw + b.maxZ) * 0.5, t, b.wallHeight, b.maxZ - (b.doorCenter + hw), wallMat);
    } else addWallBox(parent, b.minX, b.floorY, cz, t, b.wallHeight, b.maxZ - b.minZ + t, wallMat);

    if (b.doorSide === 'east') {
      if (b.doorCenter - hw > b.minZ + 0.2) addWallBox(parent, b.maxX, b.floorY, (b.minZ + b.doorCenter - hw) * 0.5, t, b.wallHeight, b.doorCenter - hw - b.minZ, wallMat);
      if (b.maxZ > b.doorCenter + hw + 0.2) addWallBox(parent, b.maxX, b.floorY, (b.doorCenter + hw + b.maxZ) * 0.5, t, b.wallHeight, b.maxZ - (b.doorCenter + hw), wallMat);
    } else addWallBox(parent, b.maxX, b.floorY, cz, t, b.wallHeight, b.maxZ - b.minZ + t, wallMat);

    // Subtle glowing lantern beside doorway so every playable interior reads clearly from afar
    const dx = b.doorSide === 'west' ? b.minX - 0.6 : b.doorSide === 'east' ? b.maxX + 0.6 : b.doorCenter + hw + 0.4;
    const dz = b.doorSide === 'south' ? b.maxZ + 0.6 : b.doorSide === 'north' ? b.minZ - 0.6 : b.doorCenter + hw + 0.4;
    const post = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.2, 2.8, 0.2)), mats.ironForged);
    post.position.set(dx, b.floorY + 1.4, dz);
    parent.add(post);
    const doorLampMat = regMat(new THREE.MeshBasicMaterial({ color: b.accentColor }));
    const lamp = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.38, 0.46, 0.38)), doorLampMat);
    lamp.position.set(dx, b.floorY + 2.95, dz);
    parent.add(lamp);

    // Tailored interior props
    switch (b.kind) {
      case 'school': {
        for (const row of [-3, 1.5]) {
          for (const col of [-4.5, 0, 4.5]) {
            const desk = new THREE.Mesh(regGeo(new THREE.BoxGeometry(2.2, 0.72, 1.0)), mats.woodAged);
            desk.position.set(cx + col, b.floorY + 0.36, cz + row);
            parent.add(desk);
          }
        }
        const board = new THREE.Mesh(regGeo(new THREE.BoxGeometry(6.8, 2.2, 0.16)), slateRoofMat);
        board.position.set(cx, b.floorY + 2.0, b.minZ + 0.65);
        parent.add(board);
        break;
      }
      case 'library':
      case 'archive': {
        const shelfH = 3.6;
        for (let sx = b.minX + 3.5; sx <= b.maxX - 3.5; sx += 5.5) {
          if (Math.abs(sx - cx) < 3.0) continue;
          const shelf = new THREE.Mesh(regGeo(new THREE.BoxGeometry(1.1, shelfH, 7.6)), mats.woodAged);
          shelf.position.set(sx, b.floorY + shelfH * 0.5, cz - 1.5);
          parent.add(shelf);
          const books = new THREE.Mesh(regGeo(new THREE.BoxGeometry(1.18, 2.4, 7.0)), stainedBlueMat);
          books.position.set(sx, b.floorY + 1.9, cz - 1.5);
          parent.add(books);
        }
        const reading = new THREE.Mesh(regGeo(new THREE.BoxGeometry(3.8, 0.86, 2.0)), mats.woodAged);
        reading.position.set(cx, b.floorY + 0.43, cz + 2.2);
        parent.add(reading);
        break;
      }
      case 'hospital': {
        // Iconic glowing Azure Sanctuary Cross Sigil (matches concept art panel!)
        const backFrame = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.4, 5.8, 4.4)), mats.flagstoneTrim);
        backFrame.position.set(b.minX + 0.55, b.floorY + 3.1, cz);
        parent.add(backFrame);
        const crossV = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.45, 4.4, 0.72)), azureCrossMat);
        crossV.position.set(b.minX + 0.85, b.floorY + 3.2, cz);
        parent.add(crossV);
        const crossH = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.45, 0.72, 2.8)), azureCrossMat);
        crossH.position.set(b.minX + 0.85, b.floorY + 3.7, cz);
        parent.add(crossH);
        const aisleMat = regMat(new THREE.MeshBasicMaterial({ color: 0x2c6e99, transparent: true, opacity: 0.45 }));
        const runner = new THREE.Mesh(regGeo(new THREE.BoxGeometry(b.maxX - b.minX - 6, 0.05, 3.8)), aisleMat);
        runner.position.set(cx, b.floorY + 0.09, cz);
        parent.add(runner);
        // Patient beds with wooden frames, headboards & folded pillows
        for (let bx = b.minX + 6; bx <= b.maxX - 5; bx += 5.6) {
          for (const side of [-1, 1]) {
            const zBed = cz + side * 11.2;
            const frame = new THREE.Mesh(regGeo(new THREE.BoxGeometry(2.9, 0.46, 1.4)), mats.woodAged);
            frame.position.set(bx, b.floorY + 0.23, zBed);
            parent.add(frame);
            const cot = new THREE.Mesh(regGeo(new THREE.BoxGeometry(2.6, 0.34, 1.2)), parchmentMat);
            cot.position.set(bx, b.floorY + 0.58, zBed);
            parent.add(cot);
            const headb = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.18, 1.15, 1.42)), mats.woodAged);
            headb.position.set(bx - 1.42, b.floorY + 0.58, zBed);
            parent.add(headb);
          }
          const col = new THREE.Mesh(regGeo(new THREE.CylinderGeometry(0.44, 0.52, b.wallHeight, 10)), warmStoneMat);
          col.position.set(bx, b.floorY + b.wallHeight * 0.5, cz - 5.8);
          parent.add(col);
          const col2 = col.clone();
          col2.position.z = cz + 5.8;
          parent.add(col2);
        }
        break;
      }
      case 'cathedral': {
        // Grand crimson sanctuary aisle runner leading toward stained-glass apse
        const carpet = new THREE.Mesh(regGeo(new THREE.BoxGeometry(4.4, 0.05, b.maxZ - b.minZ - 10)), crimsonClothMat);
        carpet.position.set(cx, b.floorY + 0.09, cz + 1.5);
        parent.add(carpet);
        // Vaulted nave columns & wooden pews with seatbacks
        for (let pz = b.minZ + 8; pz <= b.maxZ - 8; pz += 7.0) {
          for (const side of [-1, 1]) {
            const col = new THREE.Mesh(regGeo(new THREE.CylinderGeometry(0.56, 0.68, b.wallHeight, 10)), warmStoneMat);
            col.position.set(cx + side * 11.5, b.floorY + b.wallHeight * 0.5, pz);
            parent.add(col);
            const base = new THREE.Mesh(regGeo(new THREE.BoxGeometry(1.5, 0.45, 1.5)), mats.flagstoneTrim);
            base.position.set(cx + side * 11.5, b.floorY + 0.22, pz);
            parent.add(base);
            const pew = new THREE.Mesh(regGeo(new THREE.BoxGeometry(7.2, 0.58, 0.95)), mats.woodAged);
            pew.position.set(cx + side * 6.0, b.floorY + 0.29, pz);
            parent.add(pew);
            const back = new THREE.Mesh(regGeo(new THREE.BoxGeometry(7.2, 0.58, 0.16)), mats.woodAged);
            back.position.set(cx + side * 6.0, b.floorY + 0.85, pz + 0.38);
            parent.add(back);
          }
        }
        // Luminous stained-glass lancet apse at north altar
        for (const ox of [-4.2, 0, 4.2]) {
          const glass = new THREE.Mesh(
            regGeo(new THREE.PlaneGeometry(2.2, 4.8)),
            ox === 0 ? stainedGoldMat : stainedBlueMat
          );
          glass.position.set(cx + ox, b.floorY + 3.2, b.minZ + 0.58);
          parent.add(glass);
        }
        const dais = new THREE.Mesh(regGeo(new THREE.BoxGeometry(12.5, 0.28, 7.6)), mats.flagstoneTrim);
        dais.position.set(cx, b.floorY + 0.14, b.minZ + 4.8);
        parent.add(dais);
        const altar = new THREE.Mesh(regGeo(new THREE.BoxGeometry(4.2, 1.15, 2.0)), warmStoneMat);
        altar.position.set(cx, b.floorY + 0.82, b.minZ + 4.8);
        parent.add(altar);
        break;
      }
      case 'observatory': {
        // Glowing celestial floor disc + brass compass crosshairs + monumental 3-Ring Rotating Astrolabe!
        const mosaic = new THREE.Mesh(regGeo(new THREE.CircleGeometry(14.5, 32)), slateRoofMat);
        mosaic.rotation.x = -Math.PI / 2;
        mosaic.position.set(cx, b.floorY + 0.1, cz);
        parent.add(mosaic);
        const rim = new THREE.Mesh(regGeo(new THREE.TorusGeometry(14.4, 0.28, 8, 36)), brassMat);
        rim.rotation.x = Math.PI / 2;
        rim.position.set(cx, b.floorY + 0.18, cz);
        parent.add(rim);
        const innerRim = new THREE.Mesh(regGeo(new THREE.TorusGeometry(9.2, 0.14, 6, 32)), brassMat);
        innerRim.rotation.x = Math.PI / 2;
        innerRim.position.set(cx, b.floorY + 0.14, cz);
        parent.add(innerRim);
        for (let i = 0; i < 4; i++) {
          const spoke = new THREE.Mesh(regGeo(new THREE.BoxGeometry(28.4, 0.06, 0.24)), brassMat);
          spoke.rotation.y = (i * Math.PI) / 4;
          spoke.position.set(cx, b.floorY + 0.14, cz);
          parent.add(spoke);
        }
        // Perimeter observatory columns (offset off cardinal doorway axes)
        for (let i = 0; i < 8; i++) {
          const ang = ((i + 0.5) / 8) * Math.PI * 2;
          const col = new THREE.Mesh(regGeo(new THREE.CylinderGeometry(0.5, 0.6, b.wallHeight, 8)), warmStoneMat);
          col.position.set(cx + Math.cos(ang) * 15.8, b.floorY + b.wallHeight * 0.5, cz + Math.sin(ang) * 15.8);
          parent.add(col);
        }

        const pedestal = new THREE.Mesh(regGeo(new THREE.CylinderGeometry(2.6, 3.2, 1.15, 12)), warmStoneMat);
        pedestal.position.set(cx, b.floorY + 0.58, cz);
        parent.add(pedestal);

        const astroY = b.floorY + 5.4;
        const r0 = new THREE.Mesh(regGeo(new THREE.TorusGeometry(6.8, 0.3, 10, 42)), brassMat);
        r0.position.set(cx, astroY, cz);
        parent.add(r0);
        const r1 = new THREE.Mesh(regGeo(new THREE.TorusGeometry(4.9, 0.26, 10, 36)), silverMat);
        r1.position.set(cx, astroY, cz);
        parent.add(r1);
        const r2 = new THREE.Mesh(regGeo(new THREE.TorusGeometry(3.1, 0.22, 10, 28)), tealGlowMat);
        r2.position.set(cx, astroY, cz);
        parent.add(r2);
        const starCore = new THREE.Mesh(regGeo(new THREE.OctahedronGeometry(0.95, 0)), goldGlowMat);
        starCore.position.set(cx, astroY, cz);
        parent.add(starCore);
        astrolabeRings.push(r0, r1, r2);
        break;
      }
      case 'blacksmith':
      case 'forge': {
        const hearth = new THREE.Mesh(regGeo(new THREE.BoxGeometry(3.2, 2.2, 2.2)), mats.wallStone);
        hearth.position.set(cx - 4.2, b.floorY + 1.1, b.minZ + 2.2);
        parent.add(hearth);
        const coals = new THREE.Mesh(regGeo(new THREE.BoxGeometry(2.0, 0.4, 1.4)), emberGlowMat);
        coals.position.set(cx - 4.2, b.floorY + 1.3, b.minZ + 2.6);
        parent.add(coals);
        const anvil = new THREE.Mesh(regGeo(new THREE.BoxGeometry(1.3, 0.9, 0.7)), mats.ironForged);
        anvil.position.set(cx + 1.5, b.floorY + 0.45, cz);
        parent.add(anvil);
        break;
      }
      case 'armourer':
      case 'armour_storage': {
        for (let ax = b.minX + 3.2; ax <= b.maxX - 3.2; ax += 4.2) {
          const rack = new THREE.Mesh(regGeo(new THREE.BoxGeometry(1.6, 2.2, 0.55)), mats.woodAged);
          rack.position.set(ax, b.floorY + 1.1, b.minZ + 2.2);
          parent.add(rack);
          const shield = new THREE.Mesh(regGeo(new THREE.CylinderGeometry(0.55, 0.55, 0.14, 10)), silverMat);
          shield.rotation.x = Math.PI / 2;
          shield.position.set(ax, b.floorY + 1.5, b.minZ + 2.55);
          parent.add(shield);
        }
        break;
      }
      case 'tavern':
      case 'inn': {
        const bar = new THREE.Mesh(regGeo(new THREE.BoxGeometry(8.5, 1.1, 1.4)), mats.woodAged);
        bar.position.set(cx - 2.0, b.floorY + 0.55, b.minZ + 3.8);
        parent.add(bar);
        for (const tx of [cx - 4.8, cx + 2.8]) {
          for (const tz of [cz + 1.5, cz + 6.0]) {
            const table = new THREE.Mesh(regGeo(new THREE.BoxGeometry(2.8, 0.8, 1.5)), mats.woodAged);
            table.position.set(tx, b.floorY + 0.4, tz);
            parent.add(table);
          }
        }
        break;
      }
      case 'barracks_quarters': {
        for (let bz = b.minZ + 4.5; bz <= b.maxZ - 4.5; bz += 5.0) {
          for (const side of [-1, 1]) {
            const bunk = new THREE.Mesh(regGeo(new THREE.BoxGeometry(3.2, 1.5, 1.4)), mats.woodAged);
            bunk.position.set(cx + side * 6.5, b.floorY + 0.75, bz);
            parent.add(bunk);
          }
        }
        break;
      }
      case 'war_room':
      case 'manor': {
        const runner = new THREE.Mesh(regGeo(new THREE.BoxGeometry(4.2, 0.06, b.maxZ - b.minZ - 6)), crimsonClothMat);
        runner.position.set(cx, b.floorY + 0.09, cz);
        parent.add(runner);
        const table = new THREE.Mesh(regGeo(new THREE.BoxGeometry(7.0, 0.95, 3.6)), mats.woodAged);
        table.position.set(cx, b.floorY + 0.48, cz);
        parent.add(table);
        break;
      }
      case 'prison_cells': {
        for (let px = b.minX + 4; px <= b.maxX - 4; px += 8) {
          for (let bar = -1.6; bar <= 1.6; bar += 0.8) {
            const iron = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.14, 3.6, 0.14)), mats.ironForged);
            iron.position.set(px + bar, b.floorY + 1.8, cz - 5.5);
            parent.add(iron);
          }
        }
        break;
      }
      case 'forgotten_temple': {
        // Golden Sun-Seal Altar above glowing underground river!
        const dais = new THREE.Mesh(regGeo(new THREE.CylinderGeometry(4.6, 5.4, 0.75, 12)), warmStoneMat);
        dais.position.set(cx, b.floorY + 0.38, cz);
        parent.add(dais);
        const sunRing = new THREE.Mesh(regGeo(new THREE.TorusGeometry(2.8, 0.22, 8, 28)), goldGlowMat);
        sunRing.position.set(cx, b.floorY + 3.4, cz);
        parent.add(sunRing);
        for (const side of [-1, 1]) {
          for (const px of [-14, -5, 5, 14]) {
            const col = new THREE.Mesh(regGeo(new THREE.CylinderGeometry(0.58, 0.68, b.wallHeight, 10)), warmStoneMat);
            col.position.set(cx + px, b.floorY + b.wallHeight * 0.5, cz + side * 12);
            parent.add(col);
          }
        }
        break;
      }
      default: {
        // Simple lived-in furnishings (table + chest + hearth/crates)
        const tbl = new THREE.Mesh(regGeo(new THREE.BoxGeometry(2.6, 0.82, 1.4)), mats.woodAged);
        tbl.position.set(cx, b.floorY + 0.41, cz);
        parent.add(tbl);
        const crate = new THREE.Mesh(regGeo(new THREE.BoxGeometry(1.1, 1.1, 1.1)), mats.woodAged);
        crate.position.set(b.minX + 2.4, b.floorY + 0.55, b.minZ + 2.4);
        parent.add(crate);
        break;
      }
    }
  };

  for (const interior of KINGDOM_INTERIORS) {
    buildInteriorShellAndProps(interior);
  }

  // =========================================================
  // 3. DISTRICT LANDMARKS (Market Stalls, Wells, Windmill, Hidden Ruins)
  // =========================================================
  const mktChunk = pickChunk(52, -20);
  const stallAwningMats = [crimsonClothMat, ochreClothMat, tealClothMat];
  const stallPositions: Array<[number, number]> = [
    [32, -2], [44, -2], [58, -2], [72, -2],
    [32, -52], [46, -52], [62, -52], [76, -52],
  ];
  stallPositions.forEach(([sx, sz], i) => {
    const sg = new THREE.Group();
    sg.position.set(sx, 0, sz);
    const tbl = new THREE.Mesh(regGeo(new THREE.BoxGeometry(4.2, 1.0, 2.0)), mats.woodAged);
    tbl.position.y = 0.5;
    sg.add(tbl);
    const awn = new THREE.Mesh(regGeo(new THREE.BoxGeometry(4.6, 0.16, 2.6)), stallAwningMats[i % 3]);
    awn.position.y = 2.6;
    awn.rotation.x = 0.16;
    sg.add(awn);
    for (const px of [-2.0, 2.0]) {
      const p = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.16, 2.6, 0.16)), mats.woodAged);
      p.position.set(px, 1.3, 0);
      sg.add(p);
    }
    mktChunk.add(sg);
  });

  // Village wells in Alderbrook & Briarhold + Windmill tower silhouette
  for (const [wx, wz] of [[-188, 16], [-196, -54]]) {
    const ch = pickChunk(wx, wz);
    const rim = new THREE.Mesh(regGeo(new THREE.CylinderGeometry(1.8, 2.0, 1.0, 12)), mats.wallStone);
    rim.position.set(wx, 0.5, wz);
    ch.add(rim);
    const water = new THREE.Mesh(regGeo(new THREE.CircleGeometry(1.4, 12)), riverMat);
    water.rotation.x = -Math.PI / 2;
    water.position.set(wx, 0.9, wz);
    ch.add(water);
  }
  const millChunk = pickChunk(-218, -80);
  const millBody = new THREE.Mesh(regGeo(new THREE.CylinderGeometry(2.6, 3.6, 12.5, 8)), warmStoneMat);
  millBody.position.set(-224, 6.25, -82);
  millChunk.add(millBody);
  const millBlades = new THREE.Group();
  millBlades.position.set(-224, 9.8, -79.2);
  for (let i = 0; i < 4; i++) {
    const blade = new THREE.Mesh(regGeo(new THREE.BoxGeometry(1.1, 6.4, 0.18)), mats.woodAged);
    blade.rotation.z = (i * Math.PI) / 2;
    blade.position.set(Math.sin((i * Math.PI) / 2) * 3.0, Math.cos((i * Math.PI) / 2) * 3.0, 0);
    millBlades.add(blade);
  }
  millChunk.add(millBlades);

  // Hidden Ruins (optional discovery south of Sunset Plains)
  const ruinsChunk = pickChunk(-138, 57);
  for (const rx of [-144, -132]) {
    const col = new THREE.Mesh(regGeo(new THREE.BoxGeometry(1.4, 6.2, 1.4)), mats.wallStone);
    col.position.set(rx, 3.1, 56);
    ruinsChunk.add(col);
  }
  const lintel = new THREE.Mesh(regGeo(new THREE.BoxGeometry(13.4, 1.2, 1.6)), mats.flagstoneTrim);
  lintel.position.set(-138, 6.4, 56);
  ruinsChunk.add(lintel);

  // =========================================================
  // 4. INSTANCED TREES & BOULDERS (Android-friendly: 3 draw calls!)
  // =========================================================
  const treeCoords: Array<[number, number, number]> = [];
  for (let i = 0; i < 95; i++) {
    const a = i * 2.399;
    const isCountry = i < 65;
    const tx = isCountry ? -168 + Math.sin(a * 1.7) * 58 : 108 + Math.cos(a * 1.3) * 44;
    const tz = isCountry ? -10 + Math.cos(a * 1.2) * 56 : -22 + Math.sin(a * 2.1) * 46;
    // Keep roads/interiors clear
    if (isCountry && Math.abs(tz - 18) < 10) continue;
    if (isCountry && tx < -172 && tz > -90 && tz < 50) continue;
    if (!isCountry && tz > -68 && tz < -28 && tx > 98) continue;
    treeCoords.push([tx, 0, tz]);
  }
  const trunkGeo = regGeo(new THREE.CylinderGeometry(0.28, 0.42, 3.4, 6));
  const crownGeo = regGeo(new THREE.ConeGeometry(2.2, 5.2, 7));
  const trunkIM = new THREE.InstancedMesh(trunkGeo, mats.woodAged, treeCoords.length);
  const pineIM = new THREE.InstancedMesh(crownGeo, foliagePineMat, treeCoords.length);
  const autumnIM = new THREE.InstancedMesh(crownGeo, foliageAutumnMat, Math.ceil(treeCoords.length / 3));
  const dummy = new THREE.Object3D();
  let aIdx = 0;
  treeCoords.forEach(([tx, ty, tz], i) => {
    const sc = 0.85 + ((i * 37) % 10) * 0.05;
    dummy.position.set(tx, ty + 1.7 * sc, tz);
    dummy.scale.setScalar(sc);
    dummy.rotation.set(0, i * 0.8, 0);
    dummy.updateMatrix();
    trunkIM.setMatrixAt(i, dummy.matrix);

    dummy.position.set(tx, ty + 4.4 * sc, tz);
    dummy.scale.setScalar(sc);
    dummy.updateMatrix();
    if (i % 3 === 0 && aIdx < autumnIM.count) {
      autumnIM.setMatrixAt(aIdx++, dummy.matrix);
      dummy.scale.setScalar(0.001);
      dummy.updateMatrix();
      pineIM.setMatrixAt(i, dummy.matrix);
    } else {
      pineIM.setMatrixAt(i, dummy.matrix);
    }
  });
  trunkIM.instanceMatrix.needsUpdate = true;
  pineIM.instanceMatrix.needsUpdate = true;
  autumnIM.instanceMatrix.needsUpdate = true;
  trunkIM.computeBoundingSphere();
  pineIM.computeBoundingSphere();
  autumnIM.computeBoundingSphere();
  group.add(trunkIM, pineIM, autumnIM);

  // =========================================================
  // 5. SEQUENTIAL STORY GATES (Portcullis barriers with glowing runes)
  // =========================================================
  const doorHandles: DoorMeshHandle[] = [];
  for (const d of KINGDOM_DOORS) {
    const dg = new THREE.Group();
    const w = d.collider.maxX - d.collider.minX;
    const h = d.collider.maxY - d.collider.minY;
    const dep = d.collider.maxZ - d.collider.minZ;
    const cx = (d.collider.minX + d.collider.maxX) * 0.5;
    const cz = (d.collider.minZ + d.collider.maxZ) * 0.5;

    const spanX = w >= dep;
    const len = spanX ? w : dep;
    const thick = spanX ? dep : w;
    const frame = new THREE.Mesh(regGeo(new THREE.BoxGeometry(w, h, dep)), mats.ironForged);
    frame.position.set(0, h * 0.5, 0);
    // Keep gates semi-barred aesthetic rather than solid slab
    const barCount = Math.max(3, Math.min(20, Math.floor(len / 2.2)));
    const barGeo = regGeo(new THREE.BoxGeometry(spanX ? 0.34 : thick * 0.9, h, spanX ? thick * 0.9 : 0.34));
    for (let i = 0; i < barCount; i++) {
      const f = barCount === 1 ? 0 : i / (barCount - 1) - 0.5;
      const bar = new THREE.Mesh(barGeo, mats.ironForged);
      bar.position.set(spanX ? f * (len - 0.8) : 0, h * 0.5, spanX ? 0 : f * (len - 0.8));
      dg.add(bar);
    }
    const runeMat = regMat(new THREE.MeshBasicMaterial({ color: d.color, transparent: true, opacity: 0.42 }));
    const barrier = new THREE.Mesh(
      regGeo(new THREE.BoxGeometry(spanX ? len : 0.14, h * 0.82, spanX ? 0.14 : len)),
      runeMat
    );
    barrier.position.set(0, h * 0.46, 0);
    dg.add(barrier);
    frame.visible = false;
    dg.add(frame);

    dg.position.set(cx, d.collider.minY, cz);
    // Keep gates directly on root group so locked gates remain visible from afar
    group.add(dg);
    doorHandles.push({ id: d.id, mesh: dg, baseY: d.collider.minY, openOffset: d.openOffset, runeMat });
  }

  // =========================================================
  // 6. INTERACTABLE BEACONS, NPCs & PATROL ENEMIES
  // =========================================================
  const itHandles: InteractableMeshHandle[] = [];
  for (const it of KINGDOM_INTERACTABLES) {
    const ig = new THREE.Group();
    ig.position.set(it.x, it.y, it.z);
    const mat = regMat(new THREE.MeshBasicMaterial({ color: it.color, transparent: true, opacity: 0.72 }));
    const ring = new THREE.Mesh(regGeo(new THREE.RingGeometry(0.92, 1.06, 24)), mat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.08;
    ig.add(ring);
    const isNpc = it.kind === 'npc_talk';
    const orbY = isNpc ? 2.48 : 1.75;
    const orb = new THREE.Mesh(regGeo(new THREE.OctahedronGeometry(isNpc ? 0.22 : 0.3, 0)), mat);
    orb.position.y = orbY;
    ig.add(orb);
    pickChunk(it.x, it.z).add(ig);
    itHandles.push({ id: it.id, group: ig, orb, baseY: orbY, ring });
  }

  const npcHandles: NpcMeshHandle[] = [];
  KINGDOM_NPCS.forEach((n, idx) => {
    const ng = new THREE.Group();
    ng.position.set(n.x, n.y, n.z);
    ng.rotation.y = n.yaw;
    const cloakMat = regMat(new THREE.MeshStandardMaterial({ color: n.cloakColor, map: mats.crimsonScarf.map, roughness: 0.85 }));
    const tunic = new THREE.Mesh(regGeo(new THREE.CylinderGeometry(0.24, 0.38, 1.08, 8)), cloakMat);
    tunic.position.y = 0.56;
    ng.add(tunic);
    const shoulders = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.68, 0.28, 0.32)), cloakMat);
    shoulders.position.y = 1.2;
    ng.add(shoulders);
    const belt = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.54, 0.1, 0.36)), mats.leatherDark);
    belt.position.y = 0.88;
    ng.add(belt);
    const head = new THREE.Mesh(regGeo(new THREE.SphereGeometry(0.18, 8, 8)), mats.skinWarm);
    head.position.y = 1.54;
    ng.add(head);
    const hair = new THREE.Mesh(regGeo(new THREE.SphereGeometry(0.195, 8, 6, 0, Math.PI * 2, 0, Math.PI * 0.58)), mats.hairDark);
    hair.position.set(0, 1.58, -0.02);
    ng.add(hair);
    const aura = new THREE.Mesh(regGeo(new THREE.RingGeometry(0.54, 0.64, 20)), goldGlowMat);
    aura.rotation.x = -Math.PI / 2;
    aura.position.y = 0.09;
    aura.visible = false;
    ng.add(aura);
    pickChunk(n.x, n.z).add(ng);
    npcHandles.push({ id: n.id, group: ng, aura, restoredStage: n.restoredStage, phase: idx * 0.9 });
  });

  const enemyHandles: EnemyMeshHandle[] = [];
  const enemyArmorMat = regMat(new THREE.MeshStandardMaterial({ color: 0x261d24, map: mats.royalArmor.map, roughness: 0.48, metalness: 0.68 }));
  const enemyEyeMat = regMat(new THREE.MeshBasicMaterial({ color: 0xff4238 }));
  for (const e of KINGDOM_ENEMIES) {
    const eg = new THREE.Group();
    eg.position.set(e.x, e.y, e.z);
    const body = new THREE.Group();
    const torso = new THREE.Mesh(regGeo(new THREE.CylinderGeometry(0.28, 0.4, 1.15, 8)), enemyArmorMat);
    torso.position.y = 0.58;
    body.add(torso);
    const pauldrons = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.84, 0.34, 0.38)), enemyArmorMat);
    pauldrons.position.y = 1.28;
    body.add(pauldrons);
    const helm = new THREE.Mesh(regGeo(new THREE.OctahedronGeometry(0.24, 0)), enemyArmorMat);
    helm.position.y = 1.66;
    body.add(helm);
    const eye = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.24, 0.055, 0.08)), enemyEyeMat);
    eye.position.set(0, 1.68, 0.21);
    body.add(eye);
    const blade = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.08, 1.38, 0.16)), mats.bladeShadow);
    blade.position.set(0.52, 1.05, 0.22);
    blade.rotation.z = -0.18;
    body.add(blade);
    eg.add(body);
    pickChunk(e.x, e.z).add(eg);
    enemyHandles.push({ id: e.id, group: eg, body });
  }

  // =========================================================
  // 7. PER-FRAME SYNC & ANDROID DISTANCE LOD CULLING
  // =========================================================
  const sync = (state: KingdomProgressionState, time: number, px: number, _py: number, pz: number) => {
    // Rotate Briarhold windmill blades gently
    millBlades.rotation.z = time * 0.45;

    // Distance-based LOD chunk visibility culling
    for (const ch of KINGDOM_CHUNKS) {
      const cg = chunkGroups.get(ch.id);
      if (!cg) continue;
      const dist = Math.hypot(px - ch.centerX, pz - ch.centerZ);
      // Generous radius so distant skyline landmarks always remain legible
      cg.visible = dist < ch.radius + 175;
    }

    // Sequential locked gates
    for (const dh of doorHandles) {
      const p = state.doorOpen[dh.id] ?? 0;
      dh.mesh.position.y = dh.baseY + p * dh.openOffset;
      dh.mesh.visible = p < 0.98;
      dh.runeMat.opacity = 0.42 * (1 - p);
    }

    // Observatory Rotating Astrolabe rings
    if (astrolabeRings.length === 3) {
      astrolabeRings[0].rotation.set(0.45 + state.astrolabeRingAngle[0], time * 0.25, 0);
      astrolabeRings[1].rotation.set(-0.32, state.astrolabeRingAngle[1] + time * -0.35, 0.4);
      astrolabeRings[2].rotation.set(state.astrolabeRingAngle[2], time * 0.55, 0.18);
    }

    // Interactable floating beacons
    for (const ih of itHandles) {
      const done = Boolean(state.activated[ih.id]);
      ih.orb.visible = !done;
      ih.orb.position.y = ih.baseY + Math.sin(time * 2.8) * 0.18;
      ih.orb.rotation.y = time * 1.4;
      ih.ring.visible = !done;
    }

    // Living NPCs (idle breathing + restored golden ring)
    for (const nh of npcHandles) {
      nh.group.scale.y = 1 + Math.sin(time * 2.2 + nh.phase) * 0.025;
      nh.aura.visible = state.completedStage >= nh.restoredStage;
    }

    // Patrol enemies
    for (const eh of enemyHandles) {
      const rt = state.enemies[eh.id];
      if (!rt) continue;
      eh.group.visible = !rt.defeated;
      if (!rt.defeated) {
        eh.group.position.set(rt.x, rt.y, rt.z);
        eh.body.position.y = Math.abs(Math.sin(rt.phase * 3.0)) * 0.08;
      }
    }
  };

  return {
    group,
    sync,
    dispose: () => {
      for (const g of geos) g.dispose();
      for (const m of localMats) m.dispose();
    },
  };
}
