import * as THREE from 'three';
import {
  CASTLE_DOOR_DEFS,
  CASTLE_INTERACTABLES,
  CASTLE_PUSH_BLOCKS,
} from './castleLayout';
import {
  LIBRARY_EXPECTED_ORDER,
  type CastlePuzzleState,
} from './puzzles';
import type { GameMaterialLibrary } from './materials';

export interface CastleBuilderHandles {
  group: THREE.Group;
  sync: (state: CastlePuzzleState, time: number) => void;
  dispose: () => void;
}

interface DoorVisual {
  id: string;
  mesh: THREE.Group;
  baseX: number;
  baseY: number;
  baseZ: number;
  openMode: 'rise' | 'slide_x' | 'slide_z' | 'lower_bridge';
  openOffset: number;
  lockPips: THREE.Mesh[];
}

export function buildExpandedCastle(
  mats: GameMaterialLibrary,
  slateRoofMat: THREE.Material,
  windowGlowMat: THREE.Material,
  registerGeo: <T extends THREE.BufferGeometry>(g: T) => T,
  registerMat: <T extends THREE.Material>(m: T) => T,
  addSlab: (
    minX: number,
    maxX: number,
    minZ: number,
    maxZ: number,
    topY: number,
    thick: number,
    mat: THREE.Material
  ) => void,
  buildWallSegment: (
    x: number,
    yBase: number,
    z: number,
    w: number,
    d: number,
    h: number,
    battlements: boolean,
    mats: GameMaterialLibrary,
    registerGeo: <T extends THREE.BufferGeometry>(g: T) => T
  ) => THREE.Group,
  buildSlopedRampMesh: (
    minX: number,
    maxX: number,
    minZ: number,
    maxZ: number,
    rampAxis: 'x' | 'z',
    rampStart: number,
    rampEnd: number,
    startH: number,
    endH: number,
    mat: THREE.Material,
    registerGeo: <T extends THREE.BufferGeometry>(g: T) => T,
    steps?: number,
    supportStyle?: 'none' | 'stone' | 'timber'
  ) => THREE.Group,
  buildGothicArchway: (
    x: number,
    y: number,
    z: number,
    mats: GameMaterialLibrary,
    registerGeo: <T extends THREE.BufferGeometry>(g: T) => T,
    withBanners?: boolean
  ) => THREE.Group
): CastleBuilderHandles {
  const group = new THREE.Group();

  // Shared accent materials (disposed via registerMat)
  const bookMats = [
    registerMat(new THREE.MeshStandardMaterial({ color: 0x7c2c28, roughness: 0.85 })),
    registerMat(new THREE.MeshStandardMaterial({ color: 0x2c4f63, roughness: 0.85 })),
    registerMat(new THREE.MeshStandardMaterial({ color: 0x8f6b2f, roughness: 0.85 })),
  ];
  const dungeonWallMat = registerMat(
    new THREE.MeshStandardMaterial({ color: 0x353c4c, roughness: 0.94, metalness: 0.05 })
  );
  const dungeonMats = { ...mats, wallStone: dungeonWallMat };
  const velvetMat = registerMat(
    new THREE.MeshStandardMaterial({ color: 0x7e2026, roughness: 0.88 })
  );
  const lockedPipMat = registerMat(new THREE.MeshBasicMaterial({ color: 0xff6e42 }));
  const unlockedPipMat = registerMat(new THREE.MeshBasicMaterial({ color: 0x67e3b6 }));

  // =========================================================
  // CHASM BRIDGE (z = -188.8 .. -214.0)
  // =========================================================
  group.add(
    buildSlopedRampMesh(
      -3.1,
      3.1,
      -214.0,
      -188.8,
      'z',
      -188.8,
      -214.0,
      -2.6,
      0.0,
      mats.flagstoneTrim,
      registerGeo,
      18,
      'none'
    )
  );
  const bridgeSegs = 6;
  for (let i = 0; i < bridgeSegs; i++) {
    const tm = (i + 0.5) / bridgeSegs;
    const zMid = -188.8 + (-214.0 - -188.8) * tm;
    const segLen = Math.abs(-214.0 - -188.8) / bridgeSegs + 0.14;
    const yDeck = -2.6 + (0.0 - -2.6) * tm;
    for (const side of [-1, 1]) {
      const rail = new THREE.Mesh(
        registerGeo(new THREE.BoxGeometry(0.55, 1.05, segLen)),
        mats.wallStone
      );
      rail.position.set(side * 3.38, yDeck + 0.45, zMid);
      group.add(rail);
      const cap = new THREE.Mesh(
        registerGeo(new THREE.BoxGeometry(0.7, 0.16, segLen + 0.06)),
        mats.flagstoneTrim
      );
      cap.position.set(side * 3.38, yDeck + 1.02, zMid);
      group.add(cap);
    }
  }
  for (const pz of [-194.5, -201.4, -208.5]) {
    const t = (pz - -188.8) / (-214.0 - -188.8);
    const topY = -2.6 + (0.0 - -2.6) * t - 0.3;
    const pierH = topY + 34.0;
    const pier = new THREE.Mesh(
      registerGeo(new THREE.BoxGeometry(5.8, pierH, 2.2)),
      mats.wallStone
    );
    pier.position.set(0, topY - pierH * 0.5, pz);
    group.add(pier);
  }

  // =========================================================
  // 0. ICONIC CASTLE KEEP SILHOUETTE & PROMONTORY
  // Anchored behind the new Throne Room (z = -348) so the EXACT silhouette
  // visible from spawn is the very castle Kael enters & climbs!
  // =========================================================
  const crag = new THREE.Mesh(registerGeo(new THREE.ConeGeometry(54, 78, 9)), mats.cliffRock);
  crag.position.set(0, -36, -278);
  group.add(crag);

  // Twin tall round gatehouse entrance watchtowers framing Chasm Bridge arrival
  for (const side of [-1, 1]) {
    const tx = side * 10.2;
    const tz = -218.5;
    const tower = new THREE.Mesh(
      registerGeo(new THREE.CylinderGeometry(2.7, 3.2, 24, 10)),
      mats.wallStone
    );
    tower.position.set(tx, 9.0, tz);
    tower.castShadow = true;
    tower.receiveShadow = true;
    group.add(tower);
    const collar = new THREE.Mesh(
      registerGeo(new THREE.CylinderGeometry(3.05, 2.85, 1.4, 10)),
      mats.flagstoneTrim
    );
    collar.position.set(tx, 21.0, tz);
    group.add(collar);
    const roof = new THREE.Mesh(registerGeo(new THREE.ConeGeometry(3.45, 11.5, 10)), slateRoofMat);
    roof.position.set(tx, 27.4, tz);
    group.add(roof);
    const tWin = new THREE.Mesh(registerGeo(new THREE.PlaneGeometry(0.95, 2.4)), windowGlowMat);
    tWin.position.set(tx, 14.5, tz + 2.9);
    group.add(tWin);
  }

  // Towering central sovereign spire rising directly behind Throne Room (z = -347)
  const keepMass = new THREE.Mesh(registerGeo(new THREE.BoxGeometry(24, 46, 16)), mats.distantCastle);
  keepMass.position.set(0, 19, -349.5);
  group.add(keepMass);
  const spireBase = new THREE.Mesh(
    registerGeo(new THREE.CylinderGeometry(5.6, 6.8, 38, 8)),
    mats.distantCastle
  );
  spireBase.position.set(0, 56, -349.5);
  group.add(spireBase);
  const spireRoof = new THREE.Mesh(
    registerGeo(new THREE.ConeGeometry(6.9, 28, 8)),
    slateRoofMat
  );
  spireRoof.position.set(0, 86, -349.5);
  group.add(spireRoof);
  for (const td of [
    { x: -16.8, y: 22, z: -343.0, r: 3.8, h: 38, roof: 17 },
    { x: 16.8, y: 24, z: -343.0, r: 4.0, h: 40, roof: 18 },
  ]) {
    const sh = new THREE.Mesh(
      registerGeo(new THREE.CylinderGeometry(td.r * 0.88, td.r, td.h, 8)),
      mats.distantCastle
    );
    sh.position.set(td.x, td.y, td.z);
    group.add(sh);
    const rf = new THREE.Mesh(registerGeo(new THREE.ConeGeometry(td.r * 1.18, td.roof, 8)), slateRoofMat);
    rf.position.set(td.x, td.y + td.h * 0.5 + td.roof * 0.5, td.z);
    group.add(rf);
  }
  const winBig = registerGeo(new THREE.PlaneGeometry(1.7, 4.6));
  for (const [wx, wy, wz] of [
    [0, 58, -342.8],
    [-5.2, 32, -341.4],
    [5.2, 28, -341.4],
    [-16.8, 28, -339.0],
    [16.8, 30, -338.8],
  ] as Array<[number, number, number]>) {
    const w = new THREE.Mesh(winBig, windowGlowMat);
    w.position.set(wx, wy, wz);
    group.add(w);
  }

  // =========================================================
  // 1. GRAND ENTRANCE HALL & GATEHOUSE (z = -214 .. -252)
  // =========================================================
  addSlab(-3.4, 3.4, -220.4, -214.0, 0.0, 2.0, mats.flagstone);
  group.add(buildGothicArchway(0, 0.0, -219.5, mats, registerGeo, true));
  group.add(buildWallSegment(-6.15, 0.0, -219.6, 5.7, 1.5, 3.85, false, mats, registerGeo));
  group.add(buildWallSegment(6.15, 0.0, -219.6, 5.7, 1.5, 3.85, false, mats, registerGeo));

  addSlab(-7.8, 7.8, -233.6, -220.0, 0.0, 2.0, mats.flagstone);
  const cySeal = new THREE.Mesh(
    registerGeo(new THREE.RingGeometry(1.75, 2.05, 24)),
    mats.royalArmorTrim
  );
  cySeal.rotation.x = -Math.PI / 2;
  cySeal.position.set(0, 0.03, -227.5);
  group.add(cySeal);
  group.add(buildWallSegment(-8.35, 0.0, -226.6, 1.1, 15.2, 8.2, true, mats, registerGeo));
  group.add(buildWallSegment(8.35, 0.0, -226.6, 1.1, 15.2, 8.2, true, mats, registerGeo));

  group.add(buildWallSegment(-5.7, 0.0, -233.6, 5.4, 1.2, 3.85, false, mats, registerGeo));
  group.add(buildWallSegment(5.7, 0.0, -233.6, 5.4, 1.2, 3.85, false, mats, registerGeo));
  group.add(buildGothicArchway(0, 0.0, -233.6, mats, registerGeo, true));

  group.add(
    buildSlopedRampMesh(-3.2, 3.2, -235.6, -233.4, 'z', -233.4, -235.6, 0.0, 0.4, mats.flagstoneTrim, registerGeo, 4, 'stone')
  );
  addSlab(-6.2, 6.2, -252.0, -235.6, 0.4, 1.8, mats.flagstone);
  addSlab(-6.2, -3.2, -235.6, -233.5, 0.4, 1.8, mats.flagstone);
  addSlab(3.2, 6.2, -235.6, -233.5, 0.4, 1.8, mats.flagstone);

  // Crimson carpet runner guiding north toward Great Hall Portcullis
  const ghCarpet = new THREE.Mesh(registerGeo(new THREE.BoxGeometry(2.5, 0.035, 16.0)), mats.crimsonScarf);
  ghCarpet.position.set(0, 0.42, -243.8);
  ghCarpet.receiveShadow = true;
  group.add(ghCarpet);
  for (const sx of [-1.28, 1.28]) {
    const t = new THREE.Mesh(registerGeo(new THREE.BoxGeometry(0.12, 0.04, 16.0)), mats.royalArmorTrim);
    t.position.set(sx, 0.42, -243.8);
    group.add(t);
  }
  // Grand Entrance Hall side walls (open z = -244..-238.8 for Royal Corridors & Library)
  group.add(buildWallSegment(-6.4, 0.4, -236.0, 0.85, 5.2, 8.2, false, mats, registerGeo));
  group.add(buildWallSegment(-6.4, 0.4, -248.2, 0.85, 8.2, 8.2, false, mats, registerGeo));
  group.add(buildWallSegment(6.4, 0.4, -236.0, 0.85, 5.2, 8.2, false, mats, registerGeo));
  group.add(buildWallSegment(6.4, 0.4, -248.2, 0.85, 8.2, 8.2, false, mats, registerGeo));
  // Lower north walls stopping under y=4.0 upper galleries
  group.add(buildWallSegment(-6.7, 0.4, -252.0, 7.0, 1.2, 3.45, false, mats, registerGeo));
  group.add(buildWallSegment(6.7, 0.4, -252.0, 7.0, 1.2, 3.45, false, mats, registerGeo));
  group.add(buildGothicArchway(0, 0.4, -252.0, mats, registerGeo, true));
  // Doorway lintels & cutaway stone ribs
  for (const side of [-1, 1]) {
    const lintel = new THREE.Mesh(registerGeo(new THREE.BoxGeometry(0.95, 4.4, 5.6)), mats.flagstoneTrim);
    lintel.position.set(side * 6.4, 6.4, -241.4);
    group.add(lintel);
  }
  for (const rz of [-238.4, -244.4, -249.6]) {
    for (const side of [-1, 1]) {
      const haunch = new THREE.Mesh(registerGeo(new THREE.BoxGeometry(1.75, 0.52, 0.68)), mats.flagstoneTrim);
      haunch.position.set(side * 5.2, 7.6, rz);
      haunch.rotation.z = side * -0.35;
      group.add(haunch);
    }
  }

  // =========================================================
  // 2. ROYAL CORRIDORS (West Wing) & Secret Armory Vault
  // =========================================================
  addSlab(-17.4, -6.0, -249.8, -235.0, 0.4, 1.8, mats.flagstone);
  addSlab(-22.4, -17.0, -245.0, -238.0, 0.4, 1.8, mats.flagstoneTrim);
  group.add(buildWallSegment(-11.8, 0.4, -235.1, 11.6, 1.0, 6.4, false, mats, registerGeo));
  group.add(buildWallSegment(-11.8, 0.4, -249.8, 11.6, 1.0, 6.4, false, mats, registerGeo));
  group.add(buildWallSegment(-17.4, 0.4, -237.0, 0.9, 4.8, 6.4, false, mats, registerGeo));
  group.add(buildWallSegment(-17.4, 0.4, -246.8, 0.9, 6.8, 6.4, false, mats, registerGeo));
  group.add(buildWallSegment(-22.4, 0.4, -241.5, 0.9, 7.4, 5.4, true, mats, registerGeo));
  group.add(buildWallSegment(-19.8, 0.4, -238.0, 5.6, 0.9, 5.4, false, mats, registerGeo));
  group.add(buildWallSegment(-19.8, 0.4, -245.0, 5.6, 0.9, 5.4, false, mats, registerGeo));

  // Weapon racks in Royal Corridors
  for (const [rx, rz, rot] of [
    [-11.2, -248.6, 0],
    [-11.2, -236.2, Math.PI],
  ] as Array<[number, number, number]>) {
    const rack = new THREE.Group();
    rack.position.set(rx, 0.4, rz);
    rack.rotation.y = rot;
    const base = new THREE.Mesh(registerGeo(new THREE.BoxGeometry(2.4, 0.22, 0.6)), mats.woodAged);
    base.position.y = 0.11;
    rack.add(base);
    for (const bx of [-0.7, -0.25, 0.2, 0.65]) {
      const blade = new THREE.Mesh(registerGeo(new THREE.BoxGeometry(0.06, 1.5, 0.1)), mats.ironForged);
      blade.position.set(bx, 0.95, 0.1);
      rack.add(blade);
    }
    group.add(rack);
  }

  // =========================================================
  // 4. ROYAL LIBRARY (East Wing) & Reading Stair to Upper Floors
  // =========================================================
  addSlab(6.0, 19.8, -249.8, -235.0, 0.4, 1.8, mats.flagstone);
  group.add(buildWallSegment(13.0, 0.4, -235.1, 14.0, 1.0, 6.4, false, mats, registerGeo));
  group.add(buildWallSegment(19.9, 0.4, -242.4, 0.9, 15.6, 6.4, true, mats, registerGeo));
  group.add(buildWallSegment(9.7, 0.4, -249.8, 7.6, 1.0, 6.4, false, mats, registerGeo));
  group.add(buildWallSegment(19.0, 0.4, -249.8, 2.8, 1.0, 6.4, false, mats, registerGeo));

  // Tall oak bookcases lining the Royal Library
  const addBookcase = (bx: number, by: number, bz: number, rotY: number) => {
    const bc = new THREE.Group();
    bc.position.set(bx, by, bz);
    bc.rotation.y = rotY;
    const frame = new THREE.Mesh(registerGeo(new THREE.BoxGeometry(2.4, 3.4, 0.68)), mats.woodAged);
    frame.position.y = 1.7;
    bc.add(frame);
    const bkGeo = registerGeo(new THREE.BoxGeometry(0.28, 0.36, 0.38));
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 6; c++) {
        const b = new THREE.Mesh(bkGeo, bookMats[(r + c) % bookMats.length]);
        b.position.set(-0.82 + c * 0.33, 0.65 + r * 0.68, 0.2);
        bc.add(b);
      }
    }
    group.add(bc);
  };
  addBookcase(10.0, 0.4, -236.1, Math.PI);
  addBookcase(18.7, 0.4, -239.0, -Math.PI / 2);
  addBookcase(18.7, 0.4, -244.4, -Math.PI / 2);
  addBookcase(10.0, 0.4, -248.6, 0);

  // Reading stairs climbing East Library -> Upper Castle Floors (y=0.4 -> 4.0)
  group.add(
    buildSlopedRampMesh(13.6, 17.6, -257.6, -249.4, 'z', -249.4, -257.6, 0.4, 4.0, mats.flagstoneTrim, registerGeo, 12, 'stone')
  );

  // =========================================================
  // 3. GREAT HALL (z = -252 .. -282.6, interior chasm + drawbridge!)
  // =========================================================
  addSlab(-9.6, 9.6, -269.8, -251.8, 0.4, 1.8, mats.flagstone);
  addSlab(-6.8, 6.8, -282.6, -277.4, 0.4, 1.8, mats.flagstone);
  // Banquet hall walls (stop under y=4.0 for Royal Chambers & Upper Castle Floors balconies!)
  group.add(buildWallSegment(-9.9, 0.4, -264.8, 0.9, 26.8, 3.45, false, mats, registerGeo));
  group.add(buildWallSegment(9.9, 0.4, -264.8, 0.9, 26.8, 3.45, false, mats, registerGeo));
  // Far north wall framing Sealed Throne Gate
  group.add(buildWallSegment(-6.7, 0.4, -282.2, 7.0, 1.2, 9.0, true, mats, registerGeo));
  group.add(buildWallSegment(6.7, 0.4, -282.2, 7.0, 1.2, 9.0, true, mats, registerGeo));
  group.add(buildGothicArchway(0, 0.4, -282.2, mats, registerGeo, true));
  // Low edge curbs framing the interior chasm
  group.add(buildWallSegment(-6.25, 0.4, -269.7, 6.7, 0.55, 0.85, false, mats, registerGeo));
  group.add(buildWallSegment(6.25, 0.4, -269.7, 6.7, 0.55, 0.85, false, mats, registerGeo));

  // Royal Banquet Tables flanking center aisle
  for (const tx of [-3.3, 3.3]) {
    const table = new THREE.Mesh(registerGeo(new THREE.BoxGeometry(1.5, 0.85, 7.2)), mats.woodAged);
    table.position.set(tx, 0.82, -260.4);
    group.add(table);
    const runner = new THREE.Mesh(registerGeo(new THREE.BoxGeometry(0.65, 0.04, 7.0)), velvetMat);
    runner.position.set(tx, 1.26, -260.4);
    group.add(runner);
  }

  // Deep interior chasm foundation pit
  const chasmPit = new THREE.Mesh(
    registerGeo(new THREE.BoxGeometry(18.0, 1.0, 9.0)),
    registerMat(new THREE.MeshBasicMaterial({ color: 0x0b0f17 }))
  );
  chasmPit.position.set(0, -14.0, -273.6);
  group.add(chasmPit);

  // MOVABLE DRAWBRIDGE spanning z = -269.6 .. -277.6 (hinged at z = -269.6, y = 0.4!)
  const bridgePivot = new THREE.Group();
  bridgePivot.position.set(0, 0.4, -269.6);
  const deck = new THREE.Mesh(registerGeo(new THREE.BoxGeometry(5.6, 0.42, 8.0)), mats.woodAged);
  deck.position.set(0, -0.21, -4.0);
  bridgePivot.add(deck);
  for (const sx of [-2.65, 2.65]) {
    const bRail = new THREE.Mesh(registerGeo(new THREE.BoxGeometry(0.28, 0.65, 8.0)), mats.ironForged);
    bRail.position.set(sx, 0.3, -4.0);
    bridgePivot.add(bRail);
  }
  // Starts raised dramatically (~78 degrees) until winch_bridge lowers it!
  bridgePivot.rotation.x = Math.PI * 0.43;
  group.add(bridgePivot);

  // Flanking staircases rising Great Hall -> Upper Castle Floors (y=0.4 -> 4.0)
  group.add(
    buildSlopedRampMesh(-9.4, -6.2, -264.0, -255.2, 'z', -255.2, -264.0, 0.4, 4.0, mats.flagstoneTrim, registerGeo, 12, 'stone')
  );
  group.add(
    buildSlopedRampMesh(6.2, 9.4, -264.0, -255.2, 'z', -255.2, -264.0, 0.4, 4.0, mats.flagstoneTrim, registerGeo, 12, 'stone')
  );

  // =========================================================
  // 5. UPPER CASTLE FLOORS (y = 4.0 looping ramparts & front balcony)
  // =========================================================
  addSlab(-9.6, -6.0, -272.4, -251.6, 4.0, 0.46, mats.flagstoneTrim); // West GH Balcony
  addSlab(6.0, 17.8, -268.4, -257.4, 4.0, 0.46, mats.flagstoneTrim); // East GH Balcony + Library top
  addSlab(6.2, 9.6, -254.0, -249.6, 4.0, 0.46, mats.flagstoneTrim); // East Jump Pad
  addSlab(-6.4, -4.2, -254.0, -233.4, 4.0, 0.46, mats.flagstoneTrim); // Gallery W
  addSlab(4.2, 6.4, -257.6, -233.4, 4.0, 0.46, mats.flagstoneTrim); // Gallery E
  addSlab(-7.8, -4.6, -233.6, -220.0, 4.0, 0.46, mats.flagstoneTrim); // Parapet W
  addSlab(4.6, 7.8, -233.6, -220.0, 4.0, 0.46, mats.flagstoneTrim); // Parapet E
  addSlab(-7.8, 7.8, -223.4, -219.8, 4.0, 0.46, mats.flagstoneTrim); // Front Balcony
  group.add(buildWallSegment(0.0, 4.0, -219.8, 15.6, 0.55, 0.92, true, mats, registerGeo));
  // Grounded stone corbel piers supporting outer parapet walkways
  for (const [cx, cz] of [
    [-6.8, -226.5],
    [6.8, -226.5],
    [-6.8, -231.0],
    [6.8, -231.0],
  ] as Array<[number, number]>) {
    const pier = new THREE.Mesh(registerGeo(new THREE.BoxGeometry(1.1, 3.8, 1.1)), mats.wallStone);
    pier.position.set(cx, 1.9, cz);
    group.add(pier);
  }
  for (const side of [-1, 1]) {
    const gRail = new THREE.Mesh(registerGeo(new THREE.BoxGeometry(0.24, 0.6, 12.6)), mats.wallStone);
    gRail.position.set(side * 4.3, 4.3, -239.8);
    group.add(gRail);
  }

  // =========================================================
  // 6. ROYAL CHAMBERS (West Upper Suite, y = 4.0) + Secret Stair
  // =========================================================
  addSlab(-19.6, -9.4, -275.4, -261.8, 4.0, 0.65, mats.flagstone);
  group.add(buildWallSegment(-14.6, 4.0, -261.6, 10.6, 0.9, 4.8, false, mats, registerGeo));
  group.add(buildWallSegment(-19.9, 4.0, -268.6, 0.9, 14.4, 4.8, true, mats, registerGeo));
  group.add(buildWallSegment(-19.7, 4.0, -275.4, 0.9, 0.9, 4.8, false, mats, registerGeo));
  group.add(buildWallSegment(-12.3, 4.0, -275.4, 5.9, 0.9, 4.8, false, mats, registerGeo));
  // Canopied royal bed & gilded chest
  const bedBase = new THREE.Mesh(registerGeo(new THREE.BoxGeometry(2.8, 0.72, 3.6)), mats.woodAged);
  bedBase.position.set(-14.5, 4.36, -264.4);
  group.add(bedBase);
  const quilt = new THREE.Mesh(registerGeo(new THREE.BoxGeometry(2.55, 0.34, 3.1)), velvetMat);
  quilt.position.set(-14.5, 4.84, -264.55);
  group.add(quilt);
  const headboard = new THREE.Mesh(registerGeo(new THREE.BoxGeometry(2.9, 2.2, 0.3)), mats.woodAged);
  headboard.position.set(-14.5, 5.1, -262.7);
  group.add(headboard);
  const chest = new THREE.Mesh(registerGeo(new THREE.BoxGeometry(1.4, 0.85, 0.9)), mats.royalArmorTrim);
  chest.position.set(-11.2, 4.42, -273.8);
  group.add(chest);
  // Secret descent stairwell descending behind rotating bookcase -> Underground Prison!
  group.add(
    buildSlopedRampMesh(-19.2, -15.4, -288.2, -275.0, 'z', -275.0, -288.2, 4.0, -3.8, mats.flagstoneTrim, registerGeo, 16, 'stone')
  );

  // =========================================================
  // 7. UNDERGROUND PRISON (y = -3.8, Cellblock & Warden Vault)
  // =========================================================
  addSlab(-19.6, -6.8, -302.4, -287.8, -3.8, 1.0, mats.flagstone);
  addSlab(-24.6, -19.4, -299.8, -292.4, -3.8, 1.0, mats.flagstoneTrim);
  group.add(buildWallSegment(-19.9, -3.8, -288.0, 1.0, 1.0, 4.6, false, dungeonMats, registerGeo));
  group.add(buildWallSegment(-11.0, -3.8, -288.0, 8.6, 1.0, 4.6, false, dungeonMats, registerGeo));
  group.add(buildWallSegment(-13.6, -3.8, -302.6, 13.6, 1.0, 4.6, false, dungeonMats, registerGeo));
  group.add(buildWallSegment(-7.2, -3.8, -290.0, 0.9, 4.8, 4.6, false, dungeonMats, registerGeo));
  group.add(buildWallSegment(-7.2, -3.8, -300.2, 0.9, 5.6, 4.6, false, dungeonMats, registerGeo));
  group.add(buildWallSegment(-19.8, -3.8, -290.8, 0.9, 6.4, 4.6, false, dungeonMats, registerGeo));
  group.add(buildWallSegment(-19.8, -3.8, -300.6, 0.9, 5.2, 4.6, false, dungeonMats, registerGeo));
  group.add(buildWallSegment(-24.8, -3.8, -296.0, 0.9, 8.2, 4.2, false, dungeonMats, registerGeo));
  group.add(buildWallSegment(-22.2, -3.8, -292.4, 5.8, 0.9, 4.2, false, dungeonMats, registerGeo));
  group.add(buildWallSegment(-22.2, -3.8, -299.8, 5.8, 0.9, 4.2, false, dungeonMats, registerGeo));

  // Decorative iron cell bars along north prison wall framing cell niches
  for (let bx = -18.2; bx <= -8.6; bx += 0.9) {
    const bar = new THREE.Mesh(registerGeo(new THREE.BoxGeometry(0.1, 3.6, 0.1)), mats.ironForged);
    bar.position.set(bx, -2.0, -301.8);
    group.add(bar);
  }

  // =========================================================
  // 8. ANCIENT CATACOMBS (y = -3.8, 3-Hero Coordination Sanctum)
  // =========================================================
  addSlab(-8.6, 8.6, -309.6, -286.6, -3.8, 1.0, mats.flagstone);
  group.add(buildWallSegment(9.1, -3.8, -298.1, 1.0, 24.0, 5.2, false, dungeonMats, registerGeo));
  group.add(buildWallSegment(0.5, -3.8, -286.8, 18.2, 1.0, 5.2, false, dungeonMats, registerGeo));
  group.add(buildWallSegment(-6.1, -3.8, -309.6, 5.2, 1.0, 5.2, false, dungeonMats, registerGeo));
  group.add(buildWallSegment(6.5, -3.8, -309.6, 6.2, 1.0, 5.2, false, dungeonMats, registerGeo));

  // Sanctum ascension stairs climbing Catacombs -> Throne Room Forecourt (y=-3.8 -> 4.0)
  group.add(
    buildSlopedRampMesh(-3.4, 3.4, -319.6, -309.2, 'z', -309.2, -319.6, -3.8, 4.0, mats.flagstoneTrim, registerGeo, 16, 'stone')
  );

  // Direct royal processional ramp & overpass mesh (visible & glowing once Throne Seal opens!)
  const overpassGroup = new THREE.Group();
  overpassGroup.add(
    buildSlopedRampMesh(-3.2, 3.2, -288.0, -282.0, 'z', -282.0, -288.0, 0.4, 4.0, mats.flagstoneTrim, registerGeo, 8, 'stone')
  );
  const ovSlab = new THREE.Mesh(registerGeo(new THREE.BoxGeometry(6.0, 0.45, 32.0)), mats.flagstoneTrim);
  ovSlab.position.set(0, 3.78, -303.6);
  overpassGroup.add(ovSlab);
  overpassGroup.visible = false;
  group.add(overpassGroup);

  // =========================================================
  // 9. THRONE ROOM (y = 4.0, z = -319.2 .. -340.0)
  // =========================================================
  addSlab(-6.4, 6.4, -324.0, -319.2, 4.0, 0.8, mats.flagstoneTrim);
  addSlab(-9.6, 9.6, -340.0, -323.8, 4.0, 1.6, mats.flagstone);
  group.add(buildWallSegment(-6.75, 4.0, -321.6, 0.9, 5.2, 5.0, false, mats, registerGeo));
  group.add(buildWallSegment(6.75, 4.0, -321.6, 0.9, 5.2, 5.0, false, mats, registerGeo));
  group.add(buildWallSegment(-10.0, 4.0, -332.0, 1.0, 17.2, 9.0, true, mats, registerGeo));
  group.add(buildWallSegment(10.0, 4.0, -332.0, 1.0, 17.2, 9.0, true, mats, registerGeo));
  group.add(buildWallSegment(0.0, 4.0, -340.5, 20.8, 1.2, 11.2, true, mats, registerGeo));
  // Crimson-gold processional royal carpet
  const trCarpet = new THREE.Mesh(registerGeo(new THREE.BoxGeometry(3.1, 0.04, 15.8)), velvetMat);
  trCarpet.position.set(0, 4.03, -329.0);
  group.add(trCarpet);
  // Sovereign Dais & Throne
  const trDais = new THREE.Mesh(registerGeo(new THREE.BoxGeometry(7.2, 0.34, 5.2)), mats.wallStone);
  trDais.position.set(0, 4.17, -336.6);
  group.add(trDais);
  const trSeat = new THREE.Mesh(registerGeo(new THREE.BoxGeometry(1.75, 0.85, 1.4)), mats.flagstoneTrim);
  trSeat.position.set(0, 4.74, -338.1);
  group.add(trSeat);
  const trBack = new THREE.Mesh(registerGeo(new THREE.BoxGeometry(1.85, 3.4, 0.42)), mats.flagstoneTrim);
  trBack.position.set(0, 6.1, -338.65);
  group.add(trBack);
  const trCush = new THREE.Mesh(registerGeo(new THREE.BoxGeometry(1.38, 0.18, 1.15)), velvetMat);
  trCush.position.set(0, 5.22, -338.05);
  group.add(trCush);
  // Monumental glowing amber Throne Lancet Window
  const trWin = new THREE.Mesh(registerGeo(new THREE.PlaneGeometry(4.6, 7.2)), windowGlowMat);
  trWin.position.set(0, 8.6, -339.85);
  group.add(trWin);

  // =========================================================
  // DYNAMIC DOORS, PORTCULLISES, SECRET BOOKCASE & LOCK PIPS
  // =========================================================
  const doorVisuals: DoorVisual[] = [];
  for (const def of CASTLE_DOOR_DEFS) {
    const c = def.collider;
    const w = c.maxX - c.minX;
    const h = c.maxY - c.minY;
    const d = c.maxZ - c.minZ;
    const mesh = new THREE.Group();
    const baseX = (c.minX + c.maxX) * 0.5;
    const baseY = c.minY;
    const baseZ = (c.minZ + c.maxZ) * 0.5;
    mesh.position.set(baseX, baseY, baseZ);

    const isBookcase = def.id === 'secret_chamber_door';
    if (isBookcase) {
      const caseBody = new THREE.Mesh(
        registerGeo(new THREE.BoxGeometry(w, h, d)),
        mats.woodAged
      );
      caseBody.position.y = h * 0.5;
      mesh.add(caseBody);
      for (let r = 0; r < 3; r++) {
        const shelf = new THREE.Mesh(
          registerGeo(new THREE.BoxGeometry(w - 0.3, 0.32, d + 0.08)),
          bookMats[r % bookMats.length]
        );
        shelf.position.set(0, 0.9 + r * 0.95, 0);
        mesh.add(shelf);
      }
    } else {
      const barsLongX = w >= d;
      const span = barsLongX ? w : d;
      const count = Math.max(4, Math.floor(span / 0.65));
      const barGeo = registerGeo(new THREE.BoxGeometry(0.14, h, 0.14));
      for (let i = 0; i < count; i++) {
        const frac = i / (count - 1) - 0.5;
        const bar = new THREE.Mesh(barGeo, mats.ironForged);
        if (barsLongX) bar.position.set(frac * (span - 0.3), h * 0.5, 0);
        else bar.position.set(0, h * 0.5, frac * (span - 0.3));
        mesh.add(bar);
      }
      const topBeam = new THREE.Mesh(
        registerGeo(new THREE.BoxGeometry(barsLongX ? w : 0.24, 0.36, barsLongX ? 0.24 : d)),
        mats.royalArmorTrim
      );
      topBeam.position.y = h - 0.18;
      mesh.add(topBeam);
    }

    const lockPips: THREE.Mesh[] = [];
    if (def.id === 'gate_great_hall' || def.id === 'gate_throne_seal') {
      const pipCount = def.id === 'gate_great_hall' ? 2 : 3;
      const pipGeo = registerGeo(new THREE.OctahedronGeometry(0.24, 0));
      for (let p = 0; p < pipCount; p++) {
        const pip = new THREE.Mesh(pipGeo, lockedPipMat);
        const offsetX = (p - (pipCount - 1) * 0.5) * 1.15;
        pip.position.set(offsetX, h + 0.55, 0.48);
        pip.userData.doorId = def.id;
        // Mount pips fixed on arch above rising door so they stay visible!
        const holder = new THREE.Group();
        holder.position.set(baseX, baseY, baseZ);
        holder.add(pip);
        group.add(holder);
        lockPips.push(pip);
      }
    }

    group.add(mesh);
    doorVisuals.push({
      id: def.id,
      mesh,
      baseX,
      baseY,
      baseZ,
      openMode: def.openMode,
      openOffset: def.openOffset,
      lockPips,
    });
  }

  // =========================================================
  // MOVABLE PUSH BLOCKS & RECESSED PRESSURE PLATES
  // =========================================================
  const blockMeshes = new Map<string, THREE.Mesh>();
  const plateRings = new Map<string, THREE.Mesh>();
  for (const bDef of CASTLE_PUSH_BLOCKS) {
    const bMesh = new THREE.Mesh(
      registerGeo(new THREE.BoxGeometry(bDef.halfSize * 2, bDef.height, bDef.halfSize * 2)),
      mats.flagstoneTrim
    );
    bMesh.position.set(bDef.initialX, bDef.y + bDef.height * 0.5, bDef.initialZ);
    const band = new THREE.Mesh(
      registerGeo(new THREE.BoxGeometry(bDef.halfSize * 2 + 0.06, 0.16, bDef.halfSize * 2 + 0.06)),
      mats.royalArmorTrim
    );
    bMesh.add(band);
    group.add(bMesh);
    blockMeshes.set(bDef.id, bMesh);

    const ring = new THREE.Mesh(
      registerGeo(new THREE.RingGeometry(0.68, 0.96, 16)),
      lockedPipMat
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(bDef.targetX, bDef.y + 0.03, bDef.targetZ);
    group.add(ring);
    plateRings.set(bDef.id, ring);
  }

  // =========================================================
  // INTERACTABLES: LEVERS, WINCH, CLUE TABLETS, RUNE PEDESTALS & 3-HERO PADS
  // =========================================================
  const leverArms = new Map<string, THREE.Object3D>();
  const pedestalOrbs = new Map<string, THREE.Mesh>();
  const heroBeams = new Map<string, THREE.Mesh>();
  let winchWheel: THREE.Mesh | null = null;

  for (const item of CASTLE_INTERACTABLES) {
    const holder = new THREE.Group();
    holder.position.set(item.x, item.y, item.z);

    if (item.kind === 'lever') {
      const base = new THREE.Mesh(registerGeo(new THREE.BoxGeometry(0.6, 0.36, 0.6)), mats.flagstoneTrim);
      base.position.y = 0.18;
      holder.add(base);
      const armPivot = new THREE.Group();
      armPivot.position.y = 0.36;
      const rod = new THREE.Mesh(registerGeo(new THREE.CylinderGeometry(0.05, 0.06, 1.05, 6)), mats.ironForged);
      rod.position.y = 0.52;
      armPivot.add(rod);
      const knob = new THREE.Mesh(
        registerGeo(new THREE.SphereGeometry(0.14, 8, 6)),
        registerMat(new THREE.MeshBasicMaterial({ color: item.color }))
      );
      knob.position.y = 1.04;
      armPivot.add(knob);
      armPivot.rotation.z = -0.45;
      holder.add(armPivot);
      leverArms.set(item.id, armPivot);
    } else if (item.kind === 'winch') {
      const post = new THREE.Mesh(registerGeo(new THREE.BoxGeometry(0.75, 1.25, 0.75)), mats.woodAged);
      post.position.y = 0.62;
      holder.add(post);
      const wheel = new THREE.Mesh(
        registerGeo(new THREE.TorusGeometry(0.55, 0.07, 8, 16)),
        mats.royalArmorTrim
      );
      wheel.position.set(0, 1.35, 0);
      holder.add(wheel);
      winchWheel = wheel;
    } else if (item.kind === 'clue') {
      const stele = new THREE.Mesh(registerGeo(new THREE.BoxGeometry(0.72, 1.45, 0.24)), mats.flagstoneTrim);
      stele.position.y = 0.72;
      holder.add(stele);
      const glyph = new THREE.Mesh(
        registerGeo(new THREE.OctahedronGeometry(0.2, 0)),
        registerMat(new THREE.MeshBasicMaterial({ color: item.color }))
      );
      glyph.position.set(0, 1.78, 0);
      holder.add(glyph);
    } else if (item.kind === 'rune_pedestal') {
      const ped = new THREE.Mesh(
        registerGeo(new THREE.CylinderGeometry(0.45, 0.56, 1.15, 8)),
        mats.flagstoneTrim
      );
      ped.position.y = 0.57;
      holder.add(ped);
      const orbMat = registerMat(new THREE.MeshBasicMaterial({ color: item.color }));
      const orb = new THREE.Mesh(registerGeo(new THREE.OctahedronGeometry(0.28, 0)), orbMat);
      orb.position.y = 1.52;
      holder.add(orb);
      pedestalOrbs.set(item.id, orb);
    } else if (item.kind === 'hero_pad') {
      const ring = new THREE.Mesh(
        registerGeo(new THREE.TorusGeometry(1.12, 0.09, 6, 24)),
        registerMat(new THREE.MeshBasicMaterial({ color: item.color }))
      );
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 0.08;
      holder.add(ring);
      const disc = new THREE.Mesh(
        registerGeo(new THREE.CylinderGeometry(1.04, 1.08, 0.08, 16)),
        mats.flagstoneTrim
      );
      disc.position.y = 0.04;
      holder.add(disc);
      // Rising translucent Spirit Echo column visible once Hero Seal binds!
      const beam = new THREE.Mesh(
        registerGeo(new THREE.CylinderGeometry(0.48, 0.72, 6.2, 12, 1, true)),
        registerMat(
          new THREE.MeshBasicMaterial({
            color: item.color,
            transparent: true,
            opacity: 0.34,
            side: THREE.DoubleSide,
            depthWrite: false,
          })
        )
      );
      beam.position.y = 3.1;
      beam.visible = false;
      holder.add(beam);
      heroBeams.set(item.id, beam);
    }

    group.add(holder);
  }

  // Grounded castle rubble points scattered along corners
  const rubblePts: Array<[number, number, number]> = [
    [-2.5, -1.78, -195.8], [2.6, -0.68, -206.8],
    [-6.4, 0.08, -223.2], [6.4, 0.08, -224.8], [-6.6, 0.08, -231.2], [6.6, 0.08, -231.5],
    [-8.4, 0.48, -255.8], [8.2, 0.48, -267.4], [-15.8, -3.72, -290.6], [6.8, -3.72, -296.0],
  ];
  const rubbleGeo = registerGeo(new THREE.DodecahedronGeometry(0.22, 0));
  const rubbleMesh = new THREE.InstancedMesh(rubbleGeo, mats.flagstoneTrim, rubblePts.length);
  const dummy = new THREE.Object3D();
  rubblePts.forEach(([rx, ry, rz], i) => {
    dummy.position.set(rx, ry, rz);
    dummy.rotation.set(i * 0.5, i * 1.2, i * 0.3);
    dummy.scale.set(0.7, 0.45, 0.75);
    dummy.updateMatrix();
    rubbleMesh.setMatrixAt(i, dummy.matrix);
  });
  rubbleMesh.instanceMatrix.needsUpdate = true;
  group.add(rubbleMesh);

  const sync = (state: CastlePuzzleState, time: number) => {
    // Animate rising portcullises & sliding secret bookcase
    for (const dv of doorVisuals) {
      const p = state.doorProgress[dv.id] ?? 0;
      if (dv.openMode === 'rise') {
        dv.mesh.position.y = dv.baseY + p * dv.openOffset;
      } else if (dv.openMode === 'slide_x') {
        dv.mesh.position.x = dv.baseX + p * dv.openOffset;
      }
      if (dv.id === 'gate_great_hall') {
        if (dv.lockPips[0]) dv.lockPips[0].material = state.flags.lever_corridor ? unlockedPipMat : lockedPipMat;
        if (dv.lockPips[1]) dv.lockPips[1].material = state.flags.library_sequence_solved ? unlockedPipMat : lockedPipMat;
      } else if (dv.id === 'gate_throne_seal') {
        if (dv.lockPips[0]) dv.lockPips[0].material = state.heroPads.kael ? unlockedPipMat : lockedPipMat;
        if (dv.lockPips[1]) dv.lockPips[1].material = state.heroPads.erynd ? unlockedPipMat : lockedPipMat;
        if (dv.lockPips[2]) dv.lockPips[2].material = state.heroPads.vaelis ? unlockedPipMat : lockedPipMat;
      }
    }

    // Animate Great Hall movable drawbridge rotation (raised -> flat walkable deck)
    bridgePivot.rotation.x = Math.PI * 0.43 * (1 - state.bridgeProgress);

    // Reveal direct royal processional overpass once Throne Seal unlocks
    overpassGroup.visible = !!state.flags.coop_seal_solved;

    // Update push block world positions & target plate rings
    for (const bDef of CASTLE_PUSH_BLOCKS) {
      const b = state.blocks[bDef.id];
      const mesh = blockMeshes.get(bDef.id);
      if (b && mesh) {
        mesh.position.set(b.x, bDef.y + bDef.height * 0.5, b.z);
      }
      const plateFlag = bDef.id === 'block_corridor' ? 'plate_corridor' : 'plate_prison';
      const ring = plateRings.get(bDef.id);
      if (ring) {
        ring.material = state.flags[plateFlag] ? unlockedPipMat : lockedPipMat;
      }
    }

    // Rotate levers when pulled
    for (const [id, arm] of leverArms.entries()) {
      const target = state.flags[id] ? 0.58 : -0.45;
      arm.rotation.z += (target - arm.rotation.z) * 0.14;
    }

    // Spin drawbridge winch wheel when active
    if (winchWheel && state.bridgeProgress > 0.01 && state.bridgeProgress < 0.99) {
      winchWheel.rotation.z += 0.12;
    }

    // Pulse Library rune pedestal crystals
    LIBRARY_EXPECTED_ORDER.forEach((rune) => {
      const orb = pedestalOrbs.get(`pedestal_${rune}`);
      if (!orb) return;
      const lit = state.flags.library_sequence_solved || state.librarySequence.includes(rune);
      orb.rotation.y = time * (lit ? 2.6 : 0.9);
      orb.scale.setScalar(lit ? 1.28 : 0.92);
    });

    // Show spectral Spirit Echo columns on active 3-Hero Coordination Pads
    for (const hero of ['kael', 'erynd', 'vaelis'] as const) {
      const beam = heroBeams.get(`pad_${hero}`);
      if (beam) {
        beam.visible = !!state.heroPads[hero];
        if (beam.visible) {
          beam.rotation.y = time * 1.1;
        }
      }
    }
  };

  return {
    group,
    sync,
    dispose: () => {
      // Shared geometries & materials are disposed centrally by varethBuilder
    },
  };
}
