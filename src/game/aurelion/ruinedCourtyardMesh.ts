import * as THREE from 'three';
import {
  COURTYARD_BUILDINGS,
  COURTYARD_INTERACTABLES,
  COURTYARD_NPCS,
  type CourtyardBuildingDef,
} from './ruinedCourtyardLayout';
import type { RuinedCourtyardState } from './ruinedCourtyardState';

/**
 * Streamed 3D Architecture Builder for Location 1:
 * Ruined Courtyard & South Gatehouse (Phase 2).
 *
 * ZERO extra PointLights (respects global <= 6 mobile light cap).
 * Uses rich dark-fantasy sRGB materials & open-roof interiors so third-person
 * mobile landscape cameras remain clear and crisp.
 */

export interface CourtyardChunkHandle {
  group: THREE.Group;
  sync: (state: RuinedCourtyardState, time: number) => void;
  dispose: () => void;
}

function makeOpenRoom(parent: THREE.Group, b: CourtyardBuildingDef): void {
  const grp = new THREE.Group();
  grp.position.set(b.x, b.floorY, b.z);

  const wallMat = new THREE.MeshStandardMaterial({ color: b.wallHex, roughness: 0.9 });
  const trimMat = new THREE.MeshStandardMaterial({ color: b.trimHex, roughness: 0.94 });
  const floorMat = new THREE.MeshStandardMaterial({
    color: b.subterranean ? 0x353b52 : 0x3b3632,
    roughness: b.subterranean ? 0.85 : 0.92,
  });
  const glowMat = new THREE.MeshBasicMaterial({ color: b.accentHex });

  // Solid floor plinth
  const floor = new THREE.Mesh(new THREE.BoxGeometry(b.w, 1.2, b.d), floorMat);
  floor.position.y = -0.6;
  floor.receiveShadow = true;
  grp.add(floor);

  // Subtle wall height cap for open-cut subterranean chamber so camera stays unobstructed
  const effWallH = b.subterranean ? 3.4 : b.wallH;
  const t = 0.7;
  const doorW = 4.2;

  const addWallSeg = (cx: number, cz: number, w: number, d: number) => {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(w, effWallH, d), wallMat);
    wall.position.set(cx, effWallH * 0.5, cz);
    wall.receiveShadow = true;
    grp.add(wall);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(w + 0.16, 0.3, d + 0.16), trimMat);
    cap.position.set(cx, effWallH + 0.15, cz);
    grp.add(cap);
  };

  const addDoorFrame = (xPos: number, zPos: number, alongZ: boolean) => {
    // Low glowing threshold strip + slim jamb pillars (never blocks third-person camera!)
    const stripGeo = alongZ
      ? new THREE.BoxGeometry(t + 0.5, 0.12, doorW)
      : new THREE.BoxGeometry(doorW, 0.12, t + 0.5);
    const strip = new THREE.Mesh(stripGeo, glowMat);
    strip.position.set(xPos, 0.06, zPos);
    grp.add(strip);
    for (const side of [-1, 1]) {
      const jamb = new THREE.Mesh(new THREE.BoxGeometry(0.45, Math.min(effWallH, 2.8), 0.45), glowMat);
      jamb.position.set(
        alongZ ? xPos : xPos + side * (doorW * 0.5),
        Math.min(effWallH, 2.8) * 0.5,
        alongZ ? zPos + side * (doorW * 0.5) : zPos
      );
      grp.add(jamb);
    }
  };

  // North (-Z) & South (+Z) walls
  for (const side of ['north', 'south'] as const) {
    const zPos = side === 'north' ? -b.d * 0.5 + t * 0.5 : b.d * 0.5 - t * 0.5;
    if (b.doorSide === side) {
      const segW = (b.w - doorW) * 0.5;
      addWallSeg(-b.w * 0.5 + segW * 0.5, zPos, segW, t);
      addWallSeg(b.w * 0.5 - segW * 0.5, zPos, segW, t);
      addDoorFrame(0, zPos, false);
    } else {
      addWallSeg(0, zPos, b.w, t);
    }
  }

  // West (-X) & East (+X) walls
  for (const side of ['west', 'east'] as const) {
    const xPos = side === 'west' ? -b.w * 0.5 + t * 0.5 : b.w * 0.5 - t * 0.5;
    if (b.doorSide === side) {
      const segD = (b.d - doorW) * 0.5;
      addWallSeg(xPos, -b.d * 0.5 + segD * 0.5, t, segD);
      addWallSeg(xPos, b.d * 0.5 - segD * 0.5, t, segD);
      addDoorFrame(xPos, 0, true);
    } else {
      addWallSeg(xPos, 0, t, b.d);
    }
  }

  // Corner pilasters
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const pil = new THREE.Mesh(new THREE.BoxGeometry(1.15, b.wallH + 0.9, 1.15), trimMat);
      pil.position.set(sx * (b.w * 0.5 - 0.1), (b.wallH + 0.9) * 0.5, sz * (b.d * 0.5 - 0.1));
      grp.add(pil);
    }
  }

  // Purpose-specific interior furniture so no room is empty!
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x4c3524, roughness: 0.92 });
  if (b.kind === 'guardroom') {
    const table = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.9, 1.8), woodMat);
    table.position.set(-2.0, 0.45, -1.5);
    const mapScroll = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.08, 1.1), glowMat);
    mapScroll.position.set(-2.0, 0.94, -1.5);
    grp.add(table, mapScroll);
  } else if (b.kind === 'armory') {
    for (const rz of [-2.5, 0, 2.5]) {
      const rack = new THREE.Mesh(new THREE.BoxGeometry(1.2, 2.1, 1.8), woodMat);
      rack.position.set(3.2, 1.05, rz);
      grp.add(rack);
    }
  } else if (b.kind === 'chapel') {
    const altar = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.2, 4.2), trimMat);
    altar.position.set(3.6, 0.6, 0);
    const basin = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 0.75, 0.45, 10), glowMat);
    basin.position.set(3.6, 1.4, 0);
    grp.add(altar, basin);
  } else if (b.kind === 'waypost') {
    const cart = new THREE.Mesh(new THREE.BoxGeometry(4.2, 1.8, 2.4), woodMat);
    cart.position.set(-2.5, 0.9, 2.2);
    grp.add(cart);
  } else if (b.kind === 'crypt') {
    const tomb = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.5, 5.4), trimMat);
    tomb.position.set(6.5, 0.75, 0);
    const tombRune = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.14, 4.6), glowMat);
    tombRune.position.set(6.5, 1.55, 0);
    const runner = new THREE.Mesh(
      new THREE.BoxGeometry(16, 0.08, 2.6),
      new THREE.MeshBasicMaterial({ color: 0x52468a })
    );
    runner.position.set(0, 0.05, 0);
    grp.add(tomb, tombRune, runner);
    for (const cx of [-6, 0, 6]) {
      for (const cz of [-5, 5]) {
        const col = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.8, effWallH, 8), trimMat);
        col.position.set(cx, effWallH * 0.5, cz);
        const sconce = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0), glowMat);
        sconce.position.set(cx, 2.2, cz + (cz > 0 ? -0.9 : 0.9));
        grp.add(col, sconce);
      }
    }
  }

  parent.add(grp);
}

export function buildRuinedCourtyardExpansion(): CourtyardChunkHandle {
  const g = new THREE.Group();
  g.name = 'chunk_ruined_courtyard_expansion';

  const stoneMat = new THREE.MeshStandardMaterial({ color: 0x3b3632, roughness: 0.94, metalness: 0.02 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x2a2729, roughness: 0.94 });
  const ironMat = new THREE.MeshStandardMaterial({ color: 0x454a56, roughness: 0.55, metalness: 0.62 });
  const bannerClothMat = new THREE.MeshStandardMaterial({ color: 0x7c2d2d, roughness: 0.85, side: THREE.DoubleSide });
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x4a3423, roughness: 0.92 });

  // 1. Continuous dark-fantasy stone plaza apron flanking South Gatehouse (split around Sunken Crypt cutout x:23..45, z:86..102)
  const southApronW = new THREE.Mesh(new THREE.BoxGeometry(76, 1.8, 56), stoneMat);
  southApronW.position.set(-15, -0.92, 84);
  southApronW.receiveShadow = true;
  const southApronEN = new THREE.Mesh(new THREE.BoxGeometry(30, 1.8, 30), stoneMat);
  southApronEN.position.set(38, -0.92, 71);
  southApronEN.receiveShadow = true;
  const southApronES = new THREE.Mesh(new THREE.BoxGeometry(30, 1.8, 10), stoneMat);
  southApronES.position.set(38, -0.92, 107);
  southApronES.receiveShadow = true;
  const southApronEE = new THREE.Mesh(new THREE.BoxGeometry(8, 1.8, 16), stoneMat);
  southApronEE.position.set(49, -0.92, 94);
  southApronEE.receiveShadow = true;
  g.add(southApronW, southApronEN, southApronES, southApronEE);

  const westWing = new THREE.Mesh(new THREE.BoxGeometry(31, 1.8, 46), stoneMat);
  westWing.position.set(-37.5, -0.92, 35);
  westWing.receiveShadow = true;
  g.add(westWing);

  const eastWing = new THREE.Mesh(new THREE.BoxGeometry(31, 1.8, 46), stoneMat);
  eastWing.position.set(37.5, -0.92, 35);
  eastWing.receiveShadow = true;
  g.add(eastWing);

  // Subtle decorative stone flagstones & outer road crest strip leading to Pilgrim's Road
  const roadStrip = new THREE.Mesh(new THREE.BoxGeometry(20, 0.14, 58), trimMat);
  roadStrip.position.set(0, -0.04, 84);
  g.add(roadStrip);

  // 2. Defensive bastion curtain walls & crenellations framing Location 1
  const addCrenellatedWall = (x: number, z: number, w: number, d: number, h: number) => {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), trimMat);
    wall.position.set(x, h * 0.5, z);
    g.add(wall);
    const count = Math.max(2, Math.floor(Math.max(w, d) / 6));
    for (let i = 0; i < count; i++) {
      const t = (i + 0.5) / count - 0.5;
      const tooth = new THREE.Mesh(new THREE.BoxGeometry(1.8, 1.4, 1.8), stoneMat);
      tooth.position.set(
        x + (w >= d ? t * w : 0),
        h + 0.7,
        z + (d > w ? t * d : 0)
      );
      g.add(tooth);
    }
  };
  addCrenellatedWall(-51, 62, 2.6, 100, 5.2);
  addCrenellatedWall(51, 62, 2.6, 100, 5.2);
  // Outer Bastion Arch framing south exit straight onto Pilgrim's Road (z = 108)
  addCrenellatedWall(-31, 108, 40, 2.8, 5.8);
  addCrenellatedWall(31, 108, 40, 2.8, 5.8);
  for (const sx of [-1, 1]) {
    const p = new THREE.Mesh(new THREE.BoxGeometry(4.5, 11.2, 4.5), stoneMat);
    p.position.set(sx * 11, 5.6, 108);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(3.8, 4.0, 4), trimMat);
    cap.position.set(sx * 11, 13.2, 108);
    cap.rotation.y = Math.PI / 4;
    const brazierGlow = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.65, 0),
      new THREE.MeshBasicMaterial({ color: 0xff9b42 })
    );
    brazierGlow.position.set(sx * 11, 15.6, 108);
    g.add(p, cap, brazierGlow);
  }
  const archLintel = new THREE.Mesh(new THREE.BoxGeometry(24, 2.0, 3.0), trimMat);
  archLintel.position.set(0, 10.6, 108);
  g.add(archLintel);

  // 3. West Parapet Ramp (z: 34 -> 56 rises 0 -> 4.6m) & Upper Belfry Deck
  const rampGeo = new THREE.BoxGeometry(9.0, 1.0, 23.2);
  const ramp = new THREE.Mesh(rampGeo, stoneMat);
  ramp.position.set(-23.5, 1.9, 45);
  ramp.rotation.x = -Math.atan2(4.6, 22);
  g.add(ramp);

  const belfryDeck = new THREE.Mesh(new THREE.BoxGeometry(20, 4.6, 18), trimMat);
  belfryDeck.position.set(-34, 2.3, 61);
  g.add(belfryDeck);

  // Shortcut iron ladder (hidden/raised until Byakko Claw-Latch puzzle is solved!)
  const shortcutLadder = new THREE.Group();
  shortcutLadder.position.set(-24.2, 2.3, 65);
  for (const lz of [-0.55, 0.55]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.18, 4.6, 0.18), ironMat);
    rail.position.set(0, 0, lz);
    shortcutLadder.add(rail);
  }
  for (let r = -1.8; r <= 1.8; r += 0.65) {
    const rung = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.12, 1.2), ironMat);
    rung.position.set(0, r, 0);
    shortcutLadder.add(rung);
  }
  shortcutLadder.visible = false;
  g.add(shortcutLadder);

  // 4. Build all 6 purposeful open-roof interiors (+ subterranean Hidden Sunken Crypt!)
  for (const b of COURTYARD_BUILDINGS) {
    makeOpenRoom(g, b);
  }

  // 5. Living NPCs (Captain Corin, Acolyte Doren, Scout Mira)
  const npcHandles: Array<{ id: string; group: THREE.Group; halo: THREE.Mesh; phase: number }> = [];
  for (let i = 0; i < COURTYARD_NPCS.length; i++) {
    const npc = COURTYARD_NPCS[i];
    const grp = new THREE.Group();
    const body = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.36, 1.0, 4, 8),
      new THREE.MeshStandardMaterial({ color: npc.cloakHex, roughness: 0.85 })
    );
    body.position.y = 0.88;
    const head = new THREE.Mesh(
      new THREE.SphereGeometry(0.26, 8, 8),
      new THREE.MeshStandardMaterial({ color: 0xdcc3aa, roughness: 0.72 })
    );
    head.position.y = 1.66;
    const halo = new THREE.Mesh(
      new THREE.RingGeometry(0.7, 0.95, 20),
      new THREE.MeshBasicMaterial({ color: npc.accentHex, side: THREE.DoubleSide })
    );
    halo.rotation.x = -Math.PI / 2;
    halo.position.y = 0.09;
    grp.add(body, head, halo);
    grp.position.set(npc.x, npc.y, npc.z);
    grp.rotation.y = npc.yaw;
    g.add(grp);
    npcHandles.push({ id: npc.id, group: grp, halo, phase: i * 1.1 });
  }

  // 6. Visual interactive puzzle props (banners that physically rise, acoustic slabs, triad plates, crypt glow!)
  const bannerHandles: Record<string, THREE.Mesh> = {};
  for (const [id, x, z] of [
    ['ban_watch', 24, 54],
    ['ban_breach', 24, 62],
    ['ban_evac', 24, 70],
  ] as const) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 6.0, 6), ironMat);
    pole.position.set(x, 3.0, z);
    const cloth = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 2.5), bannerClothMat);
    cloth.position.set(x, 1.5, z + 0.92);
    cloth.rotation.y = Math.PI / 2;
    g.add(pole, cloth);
    bannerHandles[id] = cloth;
  }

  // Sun-mirror stand on Belfry
  const mirrorDisk = new THREE.Mesh(
    new THREE.CylinderGeometry(1.15, 1.15, 0.18, 12),
    new THREE.MeshStandardMaterial({ color: 0xaad4ff, roughness: 0.18, metalness: 0.85 })
  );
  mirrorDisk.position.set(-36, 6.4, 58);
  mirrorDisk.rotation.z = Math.PI / 2;
  g.add(mirrorDisk);

  // Shattered siege cart & crates near Outer Plaza
  const wagon = new THREE.Mesh(new THREE.BoxGeometry(4.6, 2.0, 2.6), woodMat);
  wagon.position.set(-14, 0.95, 72);
  wagon.rotation.set(0.05, 0.35, -0.08);
  g.add(wagon);

  // Interactable beacons
  const itHandles: Array<{ id: string; def: (typeof COURTYARD_INTERACTABLES)[number]; orb: THREE.Mesh; ring: THREE.Mesh; baseY: number }> = [];
  for (const it of COURTYARD_INTERACTABLES) {
    const ped = new THREE.Mesh(
      new THREE.CylinderGeometry(
        it.kind === 'coop_plate' ? 1.4 : 0.45,
        it.kind === 'coop_plate' ? 1.65 : 0.62,
        it.kind === 'coop_plate' ? 0.25 : 0.95,
        8
      ),
      it.kind === 'coop_plate'
        ? new THREE.MeshStandardMaterial({ color: it.color, roughness: 0.4, metalness: 0.35 })
        : trimMat
    );
    ped.position.set(it.x, it.y + (it.kind === 'coop_plate' ? 0.13 : 0.48), it.z);
    g.add(ped);

    const orb = new THREE.Mesh(
      new THREE.OctahedronGeometry(it.kind === 'relic' ? 0.46 : it.kind === 'npc' ? 0.3 : 0.4, 0),
      new THREE.MeshBasicMaterial({ color: it.color })
    );
    const baseY = it.y + (it.kind === 'npc' ? 2.45 : it.kind === 'coop_plate' ? 1.15 : 1.55);
    orb.position.set(it.x, baseY, it.z);
    g.add(orb);

    const ring = new THREE.Mesh(
      new THREE.RingGeometry(it.kind === 'coop_plate' ? 1.75 : 0.95, it.kind === 'coop_plate' ? 2.15 : 1.25, 20),
      new THREE.MeshBasicMaterial({ color: it.color, side: THREE.DoubleSide, transparent: true, opacity: 0.68 })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(it.x, it.y + 0.12, it.z);
    g.add(ring);

    itHandles.push({ id: it.id, def: it, orb, ring, baseY });
  }

  // Sync puzzle visuals & NPC animation
  const sync = (state: RuinedCourtyardState, time: number) => {
    shortcutLadder.visible = state.shortcutDropped;
    mirrorDisk.rotation.y = state.completedSteps.sun_m1 ? Math.PI / 4 : 0;

    for (const [k, mesh] of Object.entries(bannerHandles)) {
      const raised = Boolean(state.completedSteps[k]);
      const targetY = raised ? 4.4 : 1.5;
      mesh.position.y += (targetY - mesh.position.y) * 0.12;
    }

    for (const nh of npcHandles) {
      nh.group.scale.y = 1 + Math.sin(time * 2.1 + nh.phase) * 0.025;
      nh.halo.visible = Boolean(state.talkedNpcs[`rc_int_${nh.id.split('_')[1]}`]);
    }

    for (const ih of itHandles) {
      const d = ih.def;
      const done =
        (d.kind === 'npc' && Boolean(state.talkedNpcs[d.id])) ||
        Boolean(d.stepKey && state.completedSteps[d.stepKey]);
      const locked = Boolean(d.requiresPuzzle && !state.solvedPuzzles[d.requiresPuzzle]);
      ih.orb.visible = !done;
      ih.ring.visible = !done;
      ih.orb.position.y = ih.baseY + Math.sin(time * 2.7) * 0.16;
      ih.orb.rotation.y = time * (locked ? 0.35 : 1.45);
      (ih.ring.material as THREE.MeshBasicMaterial).opacity = locked ? 0.22 : 0.68;
    }
  };

  const dispose = () => {
    g.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      mesh.geometry?.dispose?.();
      if (mesh.material) {
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        for (const m of mats) m.dispose();
      }
    });
  };

  return { group: g, sync, dispose };
}
