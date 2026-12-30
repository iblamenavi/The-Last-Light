import * as THREE from 'three';
import {
  AURELION_INTERACTABLES,
  FORGOTTEN_VILLAGE_CENTER,
  sampleAurelionGroundY,
} from './forgottenVillageLayout';
import type { AurelionWorldState } from './forgottenVillageState';
import { createAurelionTextures, type AurelionTextureSet } from './aurelionTextures';
import { buildUpgradedForgottenVillage } from './villageBuilder';
import {
  COURTYARD_EXPANSION_CENTER,
  COURTYARD_STREAM_LOAD_M,
  COURTYARD_STREAM_UNLOAD_M,
} from './ruinedCourtyardLayout';
import {
  buildRuinedCourtyardExpansion,
  type CourtyardChunkHandle,
} from './ruinedCourtyardMesh';
import type { RuinedCourtyardState } from './ruinedCourtyardState';
import { AURELION_LOCATIONS, pilgrimRoadCenterX } from './worldRegistry';

/**
 * Aurelion Streaming World Manager (Three.js)
 *
 * Implements true distance-based streaming & GPU disposal for the expanded
 * 7.2 x 7.2 km Aurelion region without touching legacy Vareth geometry:
 *   - Far Horizon Landmarks: lightweight silhouettes framing the 7.2 km basin
 *   - Streamed Ashen Watch & Pilgrim's Road chunk (loaded south of Z=-250)
 *   - Streamed Forgotten Village (48 varied buildings, 6 organic districts,
 *     4-tier evolving Shelter, Bellcrypt Catacombs, instanced trees/lanterns)
 *   - ZERO extra PointLights (preserves mobile <= 6 dynamic light budget)
 */

interface InteractableHandle {
  id: string;
  orb: THREE.Mesh;
  ring: THREE.Mesh;
  baseY: number;
}

function disposeGroup(group: THREE.Group): void {
  group.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.geometry) {
      mesh.geometry.dispose();
    }
    if (mesh.material) {
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const m of mats) {
        m.dispose();
      }
    }
  });
}

export class AurelionStreamingWorld {
  public readonly root = new THREE.Group();

  private readonly horizonGroup = new THREE.Group();
  private readonly textures: AurelionTextureSet;
  private courtyardChunk: CourtyardChunkHandle | null = null;
  private roadChunk: THREE.Group | null = null;
  private villageChunk: THREE.Group | null = null;
  private villageDisposeMats: (() => void) | null = null;

  private readonly interactables: InteractableHandle[] = [];
  private readonly shelterTierMeshes: Array<{ minTier: number; obj: THREE.Object3D }> = [];
  private readonly survivorFigures: Array<{ index: number; obj: THREE.Object3D; phase: number }> = [];
  private readonly glowingLanternMats: THREE.MeshBasicMaterial[] = [];

  public courtyardLoaded = false;
  public roadLoaded = false;
  public villageLoaded = false;

  constructor() {
    this.root.name = 'aurelion_streaming_world';
    this.textures = createAurelionTextures();
    this.buildHorizonLandmarks();
    this.root.add(this.horizonGroup);
  }

  /** Always-visible cheap distant silhouettes giving true 7.2 x 7.2 km horizon scale. */
  private buildHorizonLandmarks(): void {
    this.horizonGroup.name = 'aurelion_horizon_landmarks';

    // 1. Distant surrounding mountain ring framing the 7.2 km kingdom basin
    const ridgeGeo = new THREE.ConeGeometry(420, 320, 6);
    const ridgeMat = new THREE.MeshStandardMaterial({
      color: 0x1e2536,
      roughness: 0.96,
      metalness: 0.02,
      flatShading: true,
    });
    const ringCount = 22;
    const ridgeIM = new THREE.InstancedMesh(ridgeGeo, ridgeMat, ringCount);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < ringCount; i++) {
      const ang = (i / ringCount) * Math.PI * 2;
      const dist = 3250 + ((i * 197) % 380);
      dummy.position.set(
        Math.cos(ang) * dist,
        65 + ((i * 53) % 90),
        Math.sin(ang) * dist
      );
      const sx = 1.2 + ((i * 17) % 10) * 0.14;
      const sy = 0.8 + ((i * 23) % 9) * 0.18;
      dummy.scale.set(sx, sy, sx);
      dummy.rotation.y = ang * 1.7;
      dummy.updateMatrix();
      ridgeIM.setMatrixAt(i, dummy.matrix);
    }
    ridgeIM.instanceMatrix.needsUpdate = true;
    this.horizonGroup.add(ridgeIM);

    // 2. Shattered Citadel crown spire (North -Z)
    const citadel = new THREE.Group();
    citadel.position.set(0, 0, -2525);
    const obsidianMat = new THREE.MeshStandardMaterial({ color: 0x201d2e, roughness: 0.72, metalness: 0.28, flatShading: true });
    const baseCliff = new THREE.Mesh(new THREE.CylinderGeometry(280, 420, 140, 8), obsidianMat);
    baseCliff.position.y = 70;
    citadel.add(baseCliff);
    const mainSpire = new THREE.Mesh(new THREE.ConeGeometry(78, 220, 6), obsidianMat);
    mainSpire.position.y = 220;
    citadel.add(mainSpire);
    const sideSpireL = new THREE.Mesh(new THREE.ConeGeometry(42, 155, 6), obsidianMat);
    sideSpireL.position.set(-125, 175, 45);
    citadel.add(sideSpireL);
    const sideSpireR = new THREE.Mesh(new THREE.ConeGeometry(38, 138, 6), obsidianMat);
    sideSpireR.position.set(118, 168, 30);
    citadel.add(sideSpireR);
    const citadelBeacon = new THREE.Mesh(
      new THREE.OctahedronGeometry(22, 0),
      new THREE.MeshBasicMaterial({ color: 0xa78bfa })
    );
    citadelBeacon.position.y = 335;
    citadel.add(citadelBeacon);
    this.horizonGroup.add(citadel);

    // 3. Starspire Observatory dome (NW)
    const obs = new THREE.Group();
    obs.position.set(-2000, 0, -1400);
    const cliffMat = new THREE.MeshStandardMaterial({ color: 0x2c3242, roughness: 0.9, flatShading: true });
    const obsRock = new THREE.Mesh(new THREE.CylinderGeometry(200, 310, 110, 7), cliffMat);
    obsRock.position.y = 55;
    obs.add(obsRock);
    const obsTower = new THREE.Mesh(
      new THREE.CylinderGeometry(36, 52, 120, 10),
      new THREE.MeshStandardMaterial({ color: 0x5c6478, roughness: 0.7 })
    );
    obsTower.position.y = 145;
    obs.add(obsTower);
    const obsDome = new THREE.Mesh(
      new THREE.SphereGeometry(48, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55),
      new THREE.MeshStandardMaterial({ color: 0x9c8248, roughness: 0.38, metalness: 0.65 })
    );
    obsDome.position.y = 200;
    obs.add(obsDome);
    const starBeacon = new THREE.Mesh(
      new THREE.SphereGeometry(14, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0x60b6ff })
    );
    starBeacon.position.y = 258;
    obs.add(starBeacon);
    this.horizonGroup.add(obs);

    // 4. Drowned Belltower (West Marshes)
    const marsh = new THREE.Group();
    marsh.position.set(-2300, 0, 250);
    const bellTower = new THREE.Mesh(
      new THREE.BoxGeometry(44, 150, 44),
      new THREE.MeshStandardMaterial({ color: 0x2e3b3f, roughness: 0.9 })
    );
    bellTower.position.y = 70;
    marsh.add(bellTower);
    const bellCap = new THREE.Mesh(
      new THREE.ConeGeometry(38, 48, 4),
      new THREE.MeshStandardMaterial({ color: 0x3b6064, roughness: 0.7 })
    );
    bellCap.position.y = 168;
    bellCap.rotation.y = Math.PI / 4;
    marsh.add(bellCap);
    const bellGlow = new THREE.Mesh(
      new THREE.SphereGeometry(10, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0x5eead4 })
    );
    bellGlow.position.y = 128;
    marsh.add(bellGlow);
    this.horizonGroup.add(marsh);

    // 5. Ironcrag Quarry Basalt Mesa (NE)
    const quarry = new THREE.Group();
    quarry.position.set(1875, 0, -1200);
    const basaltMat = new THREE.MeshStandardMaterial({ color: 0x342c2a, roughness: 0.94, flatShading: true });
    for (let t = 0; t < 3; t++) {
      const step = new THREE.Mesh(new THREE.CylinderGeometry(190 - t * 48, 230 - t * 45, 52, 7), basaltMat);
      step.position.y = 26 + t * 46;
      quarry.add(step);
    }
    const craneBeacon = new THREE.Mesh(
      new THREE.BoxGeometry(10, 10, 10),
      new THREE.MeshBasicMaterial({ color: 0xd97742 })
    );
    craneBeacon.position.set(-40, 165, 20);
    quarry.add(craneBeacon);
    this.horizonGroup.add(quarry);

    // 6. Elderwood Canopy Ridge (East)
    const forest = new THREE.Group();
    forest.position.set(2050, 0, 420);
    const hill = new THREE.Mesh(
      new THREE.ConeGeometry(380, 130, 8),
      new THREE.MeshStandardMaterial({ color: 0x22362d, roughness: 0.95, flatShading: true })
    );
    hill.position.y = 58;
    forest.add(hill);
    const treeRing = new THREE.Mesh(
      new THREE.ConeGeometry(210, 145, 7),
      new THREE.MeshStandardMaterial({ color: 0x453520, roughness: 0.92, flatShading: true })
    );
    treeRing.position.set(-140, 62, 180);
    forest.add(treeRing);
    this.horizonGroup.add(forest);

    // 7. Distant sea floor skirt so the horizon never cuts off into empty void
    const seaSkirt = new THREE.Mesh(
      new THREE.PlaneGeometry(9200, 9200),
      new THREE.MeshStandardMaterial({ color: 0x161d2b, roughness: 0.88, metalness: 0.1 })
    );
    seaSkirt.rotation.x = -Math.PI / 2;
    seaSkirt.position.y = -18;
    this.horizonGroup.add(seaSkirt);
  }

  /** Build continuous Pilgrim's Road & Ashen Watch causeway (City Entrance z=68 -> Forgotten Village z=2120). */
  private mountRoadChunk(): void {
    if (this.roadChunk) return;
    const g = new THREE.Group();
    g.name = 'chunk_ashen_watch_road';

    const roadMat = new THREE.MeshStandardMaterial({
      color: 0x524940,
      roughness: 0.92,
      metalness: 0.04,
      side: THREE.DoubleSide,
    });
    const curbMat = new THREE.MeshStandardMaterial({ color: 0x35312e, roughness: 0.94 });
    const marshMat = new THREE.MeshStandardMaterial({
      color: 0x162430,
      roughness: 0.78,
      metalness: 0.08,
      side: THREE.DoubleSide,
    });
    const ruinMat = new THREE.MeshStandardMaterial({ color: 0x564f48, roughness: 0.9 });
    const lanternMat = new THREE.MeshBasicMaterial({ color: 0xffb357 });
    this.glowingLanternMats.push(lanternMat);

    // Segmented ribbon geometry following pilgrimRoadCenterX(z) with correct +Y upward winding!
    const segs = 72;
    const z0 = 66;
    const z1 = 2124;
    const halfW = 14;
    const positions: number[] = [];
    const indices: number[] = [];
    const colors: number[] = [];
    const rc = new THREE.Color();

    for (let i = 0; i <= segs; i++) {
      const z = z0 + (z1 - z0) * (i / segs);
      const cx = pilgrimRoadCenterX(z);
      const h = sampleAurelionGroundY(cx, 50, z) ?? 0;
      positions.push(cx - halfW, h + 0.06, z);
      positions.push(cx + halfW, h + 0.06, z);
      const seam = i % 2 === 0 ? 0.03 : -0.02;
      rc.setRGB(0.22 + seam, 0.19 + seam, 0.17 + seam, THREE.SRGBColorSpace);
      colors.push(rc.r, rc.g, rc.b, rc.r, rc.g, rc.b);
      if (i < segs) {
        const a = i * 2;
        const b = a + 1;
        const c = a + 2;
        const d = a + 3;
        // (a->b is +X, a->c is +Z) => (a, c, b) is +Y UP in Three.js right-handed space!
        indices.push(a, c, b, b, c, d);
      }
    }
    const roadGeo = new THREE.BufferGeometry();
    roadGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    roadGeo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    roadGeo.setIndex(indices);
    roadGeo.computeVertexNormals();
    const roadMesh = new THREE.Mesh(
      roadGeo,
      new THREE.MeshStandardMaterial({
        vertexColors: true,
        roughness: 0.92,
        metalness: 0.02,
        side: THREE.DoubleSide,
      })
    );
    roadMesh.receiveShadow = true;
    g.add(roadMesh);

    // Solid causeway deck pad directly beneath Ashen Watch so the road reads thick and grounded
    const awDeckMat = new THREE.MeshStandardMaterial({
      color: 0x2f2a27,
      roughness: 0.96,
      metalness: 0.02,
      side: THREE.DoubleSide,
    });
    const awDeck = new THREE.Mesh(new THREE.BoxGeometry(58, 4.0, 120), awDeckMat);
    awDeck.position.set(-50, 0.0, 1152);
    g.add(awDeck);

    // Raised stone parapets along both sides of the Ashen Watch viaduct
    const parapetGeo = new THREE.BoxGeometry(1.4, 1.35, 118);
    const parapetL = new THREE.Mesh(parapetGeo, curbMat);
    parapetL.position.set(-78, 2.55, 1152);
    const parapetR = new THREE.Mesh(parapetGeo, curbMat);
    parapetR.position.set(-22, 2.55, 1152);
    g.add(parapetL, parapetR);

    // Tidal slate water flanks around Ashen Watch
    const tidePlane = new THREE.Mesh(new THREE.PlaneGeometry(1400, 1700), marshMat);
    tidePlane.rotation.x = -Math.PI / 2;
    tidePlane.position.set(-140, -1.8, 1140);
    g.add(tidePlane);

    // Instanced stone road lanterns & mile markers along Pilgrim's Road
    const postCount = 34;
    const postIM = new THREE.InstancedMesh(new THREE.BoxGeometry(0.6, 3.6, 0.6), curbMat, postCount * 2);
    const bulbIM = new THREE.InstancedMesh(new THREE.BoxGeometry(0.55, 0.55, 0.55), lanternMat, postCount * 2);
    const dummy = new THREE.Object3D();
    let idx = 0;
    for (let i = 0; i < postCount; i++) {
      const z = 110 + i * 58;
      const cx = pilgrimRoadCenterX(z);
      const h = sampleAurelionGroundY(cx, 50, z) ?? 0;
      for (const side of [-1, 1]) {
        dummy.position.set(cx + side * 12.2, h + 1.8, z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        postIM.setMatrixAt(idx, dummy.matrix);

        dummy.position.set(cx + side * 12.2, h + 3.85, z);
        dummy.updateMatrix();
        bulbIM.setMatrixAt(idx, dummy.matrix);
        idx++;
      }
    }
    postIM.instanceMatrix.needsUpdate = true;
    bulbIM.instanceMatrix.needsUpdate = true;
    g.add(postIM, bulbIM);

    // Ashen Watch ruined twin watchtowers + caravan wagons
    const watchPos: Array<[number, number]> = [
      [-68, 1126],
      [-32, 1126],
      [-74, 1185],
      [-26, 1185],
    ];
    for (const [wx, wz] of watchPos) {
      const wy = sampleAurelionGroundY(wx, 50, wz) ?? 2.0;
      const tower = new THREE.Mesh(new THREE.BoxGeometry(7.2, 13.5, 7.2), ruinMat);
      tower.position.set(wx, wy + 6.4, wz);
      g.add(tower);
      const cap = new THREE.Mesh(new THREE.BoxGeometry(8.4, 1.4, 8.4), curbMat);
      cap.position.set(wx, wy + 13.4, wz);
      g.add(cap);
    }

    // Wrecked evacuation caravan near rescue point (-42, 2.0, 1168)
    const wagonMat = new THREE.MeshStandardMaterial({ color: 0x5c3e26, roughness: 0.9 });
    const wagonBody = new THREE.Mesh(new THREE.BoxGeometry(5.2, 2.4, 2.8), wagonMat);
    wagonBody.position.set(-38, 3.2, 1168);
    wagonBody.rotation.set(0.06, 0.42, 0.14);
    g.add(wagonBody);

    // Add Ashen Watch interactables
    for (const it of AURELION_INTERACTABLES) {
      if (it.locationId === 'ashen_watch') {
        this.addInteractableMesh(g, it);
      }
    }

    this.roadChunk = g;
    this.root.add(g);
    this.roadLoaded = true;
  }

  private unmountRoadChunk(): void {
    if (!this.roadChunk) return;
    this.removeInteractablesForChunk(this.roadChunk);
    this.root.remove(this.roadChunk);
    disposeGroup(this.roadChunk);
    this.roadChunk = null;
    this.roadLoaded = false;
  }

  /** Build streamed Forgotten Village: 10 architectural families, PBR textures, props, continuous paths & 3D cliffs. */
  private mountVillageChunk(): void {
    if (this.villageChunk) return;
    const built = buildUpgradedForgottenVillage(this.textures);
    const g = built.group;
    this.villageDisposeMats = built.disposeMaterials;

    this.shelterTierMeshes.length = 0;
    this.shelterTierMeshes.push(...built.shelterTierMeshes);
    this.survivorFigures.length = 0;
    this.survivorFigures.push(...built.survivorFigures);

    // Interactive Beacons (Waystones, 4 Rescues, 6 Puzzles, Hatches)
    for (const it of AURELION_INTERACTABLES) {
      if (it.locationId === 'forgotten_village' || it.locationId === 'hollowed_cisterns') {
        this.addInteractableMesh(g, it);
      }
    }

    this.villageChunk = g;
    this.root.add(g);
    this.villageLoaded = true;
  }

  private unmountVillageChunk(): void {
    if (!this.villageChunk) return;
    this.removeInteractablesForChunk(this.villageChunk);
    this.shelterTierMeshes.length = 0;
    this.survivorFigures.length = 0;
    this.root.remove(this.villageChunk);
    // Dispose geometries only — shared village materials & AurelionTextureSet disposed explicitly
    this.villageChunk.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (mesh.geometry) mesh.geometry.dispose();
    });
    this.villageDisposeMats?.();
    this.villageDisposeMats = null;
    this.villageChunk = null;
    this.villageLoaded = false;
  }

  private addInteractableMesh(
    parent: THREE.Group,
    it: (typeof AURELION_INTERACTABLES)[number]
  ): void {
    const ped = new THREE.Mesh(
      new THREE.CylinderGeometry(0.55, 0.85, it.kind === 'waystone' ? 3.2 : 1.1, 6),
      new THREE.MeshStandardMaterial({ color: 0x3b3f4e, roughness: 0.78 })
    );
    ped.position.set(it.x, it.y + (it.kind === 'waystone' ? 1.6 : 0.55), it.z);
    parent.add(ped);

    const orb = new THREE.Mesh(
      new THREE.OctahedronGeometry(it.kind === 'waystone' ? 0.65 : 0.48, 0),
      new THREE.MeshBasicMaterial({ color: it.color })
    );
    const baseY = it.y + (it.kind === 'waystone' ? 3.9 : 1.85);
    orb.position.set(it.x, baseY, it.z);
    parent.add(orb);

    const ring = new THREE.Mesh(
      new THREE.RingGeometry(1.15, 1.45, 20),
      new THREE.MeshBasicMaterial({ color: it.color, side: THREE.DoubleSide, transparent: true, opacity: 0.65 })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(it.x, it.y + 0.14, it.z);
    parent.add(ring);

    this.interactables.push({ id: it.id, orb, ring, baseY });
  }

  private removeInteractablesForChunk(chunk: THREE.Group): void {
    const ids = new Set<string>();
    for (const it of AURELION_INTERACTABLES) {
      if (chunk.name === 'chunk_ashen_watch_road' && it.locationId === 'ashen_watch') ids.add(it.id);
      if (chunk.name === 'chunk_forgotten_village' && (it.locationId === 'forgotten_village' || it.locationId === 'hollowed_cisterns')) ids.add(it.id);
    }
    for (let i = this.interactables.length - 1; i >= 0; i--) {
      if (ids.has(this.interactables[i].id)) {
        this.interactables.splice(i, 1);
      }
    }
  }

  private mountCourtyardChunk(): void {
    if (this.courtyardChunk) return;
    this.courtyardChunk = buildRuinedCourtyardExpansion();
    this.root.add(this.courtyardChunk.group);
    this.courtyardLoaded = true;
  }

  private unmountCourtyardChunk(): void {
    if (!this.courtyardChunk) return;
    this.root.remove(this.courtyardChunk.group);
    this.courtyardChunk.dispose();
    this.courtyardChunk = null;
    this.courtyardLoaded = false;
  }

  /** Per-frame streaming update: loads/disposes chunks cleanly by player distance! */
  public update(
    state: AurelionWorldState,
    courtyardState: RuinedCourtyardState,
    time: number,
    px: number,
    py: number,
    pz: number
  ): void {
    // Load Ruined Courtyard & South Gatehouse expansion within 620m, dispose beyond 920m
    const rcDist = Math.hypot(px - COURTYARD_EXPANSION_CENTER.x, pz - COURTYARD_EXPANSION_CENTER.z);
    if (rcDist <= COURTYARD_STREAM_LOAD_M && !this.courtyardLoaded) this.mountCourtyardChunk();
    else if (rcDist > COURTYARD_STREAM_UNLOAD_M && this.courtyardLoaded) this.unmountCourtyardChunk();

    if (this.courtyardChunk) {
      this.courtyardChunk.sync(courtyardState, time);
    }

    // Load road when approaching south exit or Forgotten Village
    const wantRoad = pz > -220 && pz < 2600 && Math.abs(px + 200) < 1600;
    if (wantRoad && !this.roadLoaded) this.mountRoadChunk();
    else if (!wantRoad && this.roadLoaded) this.unmountRoadChunk();

    // Load Forgotten Village within 880m, unload/dispose beyond 1150m
    const fvDist = Math.hypot(px - FORGOTTEN_VILLAGE_CENTER.x, pz - FORGOTTEN_VILLAGE_CENTER.z);
    if (fvDist <= 880 && !this.villageLoaded) this.mountVillageChunk();
    else if (fvDist > 1150 && this.villageLoaded) this.unmountVillageChunk();

    // Hide far horizon silhouettes underground so catacombs & crypt feel enclosed
    this.horizonGroup.visible = py > -20;

    // Update Shelter tier upgrades live
    for (const m of this.shelterTierMeshes) {
      m.obj.visible = state.shelterTier >= m.minTier;
    }

    // Show survivors growing with rescue progress (maps 10..38 survivors -> 6..24 figures)
    const shownCount = Math.round(((state.survivors - 10) / 28) * 18) + 6;
    for (const sf of this.survivorFigures) {
      sf.obj.visible = sf.index < shownCount;
      if (sf.obj.visible) {
        sf.obj.scale.y = 1 + Math.sin(time * 2.1 + sf.phase) * 0.03;
      }
    }

    // Animate interactable beacons & hide solved ones
    for (const ih of this.interactables) {
      const def = AURELION_INTERACTABLES.find((it) => it.id === ih.id);
      if (!def) continue;
      const done =
        (def.kind === 'rescue' && Boolean(state.rescuedIds[def.id])) ||
        Boolean(def.stepKey && state.completedSteps[def.stepKey]);
      const wsActive =
        def.kind === 'waystone' &&
        Boolean(state.discoveredWaystones[AURELION_LOCATIONS.find((l) => l.id === def.locationId)?.waystone.id ?? '']);

      ih.orb.visible = !done;
      ih.ring.visible = !done && !wsActive;
      ih.orb.position.y = ih.baseY + Math.sin(time * 2.6) * 0.22;
      ih.orb.rotation.y = time * 1.4;
    }
  }

  public dispose(): void {
    this.unmountCourtyardChunk();
    this.unmountRoadChunk();
    this.unmountVillageChunk();
    disposeGroup(this.horizonGroup);
    this.textures.dispose();
  }
}
