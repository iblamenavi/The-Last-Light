import * as THREE from 'three';
import type { CombatEnemy, CombatEvent, CombatProjectile, CombatVortex, HeroCombatState } from './combatSystem';

interface ActiveBurst {
  mesh: THREE.Object3D;
  mat: THREE.MeshBasicMaterial;
  age: number;
  life: number;
  growSpeed: number;
  riseSpeed: number;
  spinSpeed: number;
  startScale: number;
}

interface EnemyVisual {
  root: THREE.Group;
  bodyMat: THREE.MeshStandardMaterial;
  coreMat: THREE.MeshStandardMaterial;
  telegraphRing: THREE.Mesh;
  telegraphMat: THREE.MeshBasicMaterial;
  guardRing: THREE.Mesh;
  bindRing: THREE.Mesh;
  hpBg: THREE.Mesh;
  hpFill: THREE.Mesh;
  hpFillMat: THREE.MeshBasicMaterial;
  guardFill: THREE.Mesh | null;
  baseColor: number;
  baseEmissive: number;
  rightArm: THREE.Group;
  leftArm: THREE.Group;
}

export interface ScreenDamagePopup {
  id: number;
  text: string;
  subLabel?: string;
  xPct: number;
  yPct: number;
  color: string;
  scale: number;
  opacity: number;
}

interface WorldPopup {
  id: number;
  text: string;
  subLabel?: string;
  x: number;
  y: number;
  z: number;
  vy: number;
  color: string;
  scale: number;
  age: number;
  life: number;
}

/**
 * Lightweight pooled Three.js combat renderer for the Ruined Courtyard encounter,
 * weaponless ember arcs, void projectiles/vortices, spirit heals/shields, Byakko claws,
 * enemy telegraph rings, and screen-projected floating damage popups.
 */
export class CombatVfxManager {
  public readonly group = new THREE.Group();
  private enemyVisuals = new Map<string, EnemyVisual>();
  private projectileMeshes = new Map<number, THREE.Mesh>();
  private vortexGroups = new Map<number, THREE.Group>();
  private bursts: ActiveBurst[] = [];
  private popups: WorldPopup[] = [];
  private nextPopupId = 1;

  // Persistent hero combat rings (charge indicator + Chawn celestial barrier dome)
  private chargeRing: THREE.Mesh;
  private chargeRingMat: THREE.MeshBasicMaterial;
  private barrierDome: THREE.Mesh;
  private barrierDomeMat: THREE.MeshBasicMaterial;

  // Shared geometries for mobile GPU efficiency
  private ringGeo = new THREE.RingGeometry(0.68, 0.96, 28);
  private slashGeo = new THREE.RingGeometry(0.55, 1.05, 18, 1, -0.95, 1.9);
  private clawGeo = new THREE.BoxGeometry(0.08, 0.05, 1.35);
  private sphereGeo = new THREE.SphereGeometry(0.26, 12, 10);
  private vortexDiskGeo = new THREE.RingGeometry(0.32, 1.0, 28);
  private guardRingGeo = new THREE.TorusGeometry(0.95, 0.055, 6, 24);
  private projVec = new THREE.Vector3();
  private activeEnemyIds = new Set<string>();
  private activeProjIds = new Set<number>();
  private activeVorIds = new Set<number>();

  // Shared enemy visual geometries & static materials (prevents ~700+ duplicate GPU buffers & leaks)
  private enemyGeos = {
    shadow: new THREE.CircleGeometry(0.68, 16),
    torso: new THREE.CylinderGeometry(0.38, 0.24, 0.72, 8),
    chest: new THREE.CylinderGeometry(0.42, 0.32, 0.38, 6),
    belt: new THREE.CylinderGeometry(0.27, 0.3, 0.16, 8),
    tabard: new THREE.PlaneGeometry(0.32, 0.56),
    cape: new THREE.PlaneGeometry(0.68, 1.15),
    pauldron: new THREE.SphereGeometry(0.25, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.65),
    core: new THREE.OctahedronGeometry(0.14, 0),
    helm: new THREE.CylinderGeometry(0.19, 0.22, 0.38, 7),
    crown: new THREE.ConeGeometry(0.21, 0.26, 6),
    horn: new THREE.ConeGeometry(0.055, 0.34, 5),
    visor: new THREE.BoxGeometry(0.24, 0.055, 0.08),
    thigh: new THREE.CylinderGeometry(0.125, 0.1, 0.42, 7),
    shin: new THREE.CylinderGeometry(0.105, 0.09, 0.44, 7),
    arm: new THREE.CylinderGeometry(0.1, 0.085, 0.72, 7),
    blade: new THREE.BoxGeometry(0.07, 1.05, 0.2),
    shield: new THREE.BoxGeometry(0.12, 0.78, 0.56),
    hpBg: new THREE.PlaneGeometry(1.15, 0.12),
    hpFill: new THREE.PlaneGeometry(1.07, 0.075),
    guardFill: new THREE.PlaneGeometry(1.07, 0.05),
  };
  private sharedContactShadowMat = new THREE.MeshBasicMaterial({ color: 0x05070c, transparent: true, opacity: 0.52, depthWrite: false });
  private sharedBladeMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.85, roughness: 0.22 });
  private sharedGuardRingMat = new THREE.MeshBasicMaterial({ color: 0xf59e0b, transparent: true, opacity: 0.65 });
  private sharedBindRingMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.82 });
  private sharedHpBgMat = new THREE.MeshBasicMaterial({ color: 0x0b0f18, transparent: true, opacity: 0.82, side: THREE.DoubleSide });
  private sharedGuardFillMat = new THREE.MeshBasicMaterial({ color: 0xfbbf24, side: THREE.DoubleSide });
  private archetypeMats = new Map<string, { trim: THREE.MeshStandardMaterial; core: THREE.MeshStandardMaterial; cloth: THREE.MeshStandardMaterial }>();

  constructor() {
    this.group.name = 'combat_vfx_layer';
    this.ringGeo.rotateX(-Math.PI / 2);
    this.slashGeo.rotateX(-Math.PI / 2);
    this.vortexDiskGeo.rotateX(-Math.PI / 2);
    this.guardRingGeo.rotateX(Math.PI / 2);

    this.chargeRingMat = new THREE.MeshBasicMaterial({
      color: 0xff9b38,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.chargeRing = new THREE.Mesh(this.ringGeo, this.chargeRingMat);
    this.chargeRing.visible = false;
    this.group.add(this.chargeRing);

    this.barrierDomeMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0,
      wireframe: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.barrierDome = new THREE.Mesh(new THREE.SphereGeometry(1.18, 18, 14), this.barrierDomeMat);
    this.barrierDome.visible = false;
    this.group.add(this.barrierDome);
  }

  private createEnemyVisual(enemy: CombatEnemy): EnemyVisual {
    const root = new THREE.Group();
    root.name = `enemy_${enemy.id}`;

    const isRavager = enemy.archetype === 'ravager';
    const isStriker = enemy.archetype === 'striker';
    const scale = isRavager ? 1.32 : isStriker ? 0.96 : 1.02;
    const baseColor = isRavager ? 0x261d2e : isStriker ? 0x382022 : 0x2a2d35;
    const baseEmissive = isRavager ? 0x6b21a8 : isStriker ? 0x991b1b : 0x475569;

    // Per-enemy mutable body material (for independent hit flash / exposed tint)
    const bodyMat = new THREE.MeshStandardMaterial({
      color: baseColor,
      roughness: 0.48,
      metalness: 0.62,
      emissive: baseEmissive,
      emissiveIntensity: 0.18,
    });

    // Shared immutable trim/core/cloth materials keyed by archetype
    let archMats = this.archetypeMats.get(enemy.archetype);
    if (!archMats) {
      archMats = {
        trim: new THREE.MeshStandardMaterial({
          color: isRavager ? 0x9b72c9 : isStriker ? 0x8f4e3d : 0x5c6472,
          roughness: 0.34,
          metalness: 0.78,
        }),
        core: new THREE.MeshStandardMaterial({
          color: isRavager ? 0xc084fc : isStriker ? 0xff7b35 : 0xff4d4d,
          emissive: isRavager ? 0x9333ea : isStriker ? 0xff4500 : 0xcc2222,
          emissiveIntensity: 1.5,
          roughness: 0.2,
        }),
        cloth: new THREE.MeshStandardMaterial({
          color: isRavager ? 0x2a1438 : isStriker ? 0x3b1214 : 0x1e222b,
          roughness: 0.88,
          metalness: 0.08,
          side: THREE.DoubleSide,
        }),
      };
      this.archetypeMats.set(enemy.archetype, archMats);
    }
    const trimMat = archMats.trim;
    const coreMat = archMats.core;
    const clothMat = archMats.cloth;

    const eg = this.enemyGeos;
    const bodyGroup = new THREE.Group();
    bodyGroup.scale.setScalar(scale);
    root.add(bodyGroup);

    // Soft grounded contact shadow disc so enemy feels planted on flagstones
    const contactShadow = new THREE.Mesh(eg.shadow, this.sharedContactShadowMat);
    contactShadow.rotation.x = -Math.PI / 2;
    contactShadow.position.y = 0.03;
    bodyGroup.add(contactShadow);

    // Tapered dark-fantasy cuirass & waist
    const torso = new THREE.Mesh(eg.torso, bodyMat);
    torso.position.y = 1.24;
    torso.castShadow = true;
    bodyGroup.add(torso);

    const chestPlate = new THREE.Mesh(eg.chest, trimMat);
    chestPlate.position.set(0, 1.44, 0.04);
    chestPlate.castShadow = true;
    bodyGroup.add(chestPlate);

    const belt = new THREE.Mesh(eg.belt, trimMat);
    belt.position.y = 0.88;
    bodyGroup.add(belt);

    // Flowing tattered waist tabard & back mantle cape
    const frontTabard = new THREE.Mesh(eg.tabard, clothMat);
    frontTabard.position.set(0, 0.56, 0.24);
    frontTabard.rotation.x = -0.14;
    bodyGroup.add(frontTabard);

    const cape = new THREE.Mesh(eg.cape, clothMat);
    cape.position.set(0, 0.96, -0.3);
    cape.rotation.x = 0.16;
    bodyGroup.add(cape);

    // Sculpted layered shoulder pauldrons
    for (const sx of [-1, 1]) {
      const pauldron = new THREE.Mesh(eg.pauldron, trimMat);
      pauldron.position.set(sx * 0.48, 1.54, 0);
      pauldron.rotation.z = -sx * 0.38;
      pauldron.castShadow = true;
      bodyGroup.add(pauldron);
    }

    const core = new THREE.Mesh(eg.core, coreMat);
    core.position.set(0, 1.38, 0.34);
    bodyGroup.add(core);

    // Crested / horned dark-fantasy helm
    const helm = new THREE.Mesh(eg.helm, bodyMat);
    helm.position.y = 1.9;
    helm.castShadow = true;
    bodyGroup.add(helm);

    const helmCrown = new THREE.Mesh(eg.crown, trimMat);
    helmCrown.position.y = 2.16;
    bodyGroup.add(helmCrown);

    if (isRavager || isStriker) {
      for (const sx of [-1, 1]) {
        const horn = new THREE.Mesh(eg.horn, trimMat);
        horn.position.set(sx * 0.19, 2.1, 0.04);
        horn.rotation.z = -sx * 0.62;
        horn.rotation.x = 0.28;
        bodyGroup.add(horn);
      }
    }

    const visor = new THREE.Mesh(eg.visor, coreMat);
    visor.position.set(0, 1.9, 0.19);
    bodyGroup.add(visor);

    // Armored greaves
    for (const sx of [-1, 1]) {
      const thigh = new THREE.Mesh(eg.thigh, bodyMat);
      thigh.position.set(sx * 0.18, 0.64, 0);
      bodyGroup.add(thigh);
      const shin = new THREE.Mesh(eg.shin, trimMat);
      shin.position.set(sx * 0.18, 0.22, 0.02);
      bodyGroup.add(shin);
    }

    const rightArm = new THREE.Group();
    rightArm.position.set(-0.52, 1.48, 0);
    const rMesh = new THREE.Mesh(eg.arm, bodyMat);
    rMesh.position.y = -0.3;
    rightArm.add(rMesh);
    if (isRavager || isStriker) {
      const blade = new THREE.Mesh(eg.blade, this.sharedBladeMat);
      blade.position.set(0, -0.58, 0.34);
      blade.rotation.x = Math.PI * 0.38;
      rightArm.add(blade);
    }
    bodyGroup.add(rightArm);

    const leftArm = new THREE.Group();
    leftArm.position.set(0.52, 1.48, 0);
    const lMesh = new THREE.Mesh(eg.arm, bodyMat);
    lMesh.position.y = -0.3;
    leftArm.add(lMesh);
    if (isRavager) {
      // Heavy buckler shield silhouette on Ravager reinforcing its guard mechanic!
      const shield = new THREE.Mesh(eg.shield, trimMat);
      shield.position.set(0.12, -0.38, 0.18);
      leftArm.add(shield);
    }
    bodyGroup.add(leftArm);

    // Attack telegraph ring (fills red during windup so player can dodge/interrupt!)
    const telegraphMat = new THREE.MeshBasicMaterial({
      color: 0xff3b30,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const telegraphRing = new THREE.Mesh(this.ringGeo, telegraphMat);
    telegraphRing.position.y = 0.06;
    telegraphRing.scale.setScalar(enemy.attackRange);
    root.add(telegraphRing);

    // Guard / armored aura ring for Ravager
    const guardRing = new THREE.Mesh(this.guardRingGeo, this.sharedGuardRingMat);
    guardRing.position.y = 1.2 * scale;
    guardRing.visible = enemy.hasGuard;
    root.add(guardRing);

    // Spirit Binding ring (visible when stunned/bound by Chawn!)
    const bindRing = new THREE.Mesh(this.guardRingGeo, this.sharedBindRingMat);
    bindRing.position.y = 1.15 * scale;
    bindRing.scale.setScalar(0.88);
    bindRing.visible = false;
    root.add(bindRing);

    // Compact diegetic overhead HP bar
    const hpBg = new THREE.Mesh(eg.hpBg, this.sharedHpBgMat);
    hpBg.position.y = 2.48 * scale;
    root.add(hpBg);

    const hpFillMat = new THREE.MeshBasicMaterial({ color: isRavager ? 0xc084fc : 0xe5484d, side: THREE.DoubleSide });
    const hpFill = new THREE.Mesh(eg.hpFill, hpFillMat);
    hpFill.position.set(0, 2.48 * scale, 0.01);
    root.add(hpFill);

    let guardFill: THREE.Mesh | null = null;
    if (enemy.hasGuard) {
      guardFill = new THREE.Mesh(eg.guardFill, this.sharedGuardFillMat);
      guardFill.position.set(0, 2.38 * scale, 0.01);
      root.add(guardFill);
    }

    this.group.add(root);
    return {
      root,
      bodyMat,
      coreMat,
      telegraphRing,
      telegraphMat,
      guardRing,
      bindRing,
      hpBg,
      hpFill,
      hpFillMat,
      guardFill,
      baseColor,
      baseEmissive,
      rightArm,
      leftArm,
    };
  }

  private spawnBurst(
    geo: THREE.BufferGeometry,
    x: number,
    y: number,
    z: number,
    yaw: number,
    color: number,
    life: number,
    startScale: number,
    growSpeed: number,
    riseSpeed = 0,
    spinSpeed = 0,
    opacity = 0.82
  ): void {
    const mat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y, z);
    mesh.rotation.y = yaw;
    mesh.scale.setScalar(startScale);
    this.group.add(mesh);
    this.bursts.push({ mesh, mat, age: 0, life, growSpeed, riseSpeed, spinSpeed, startScale });
  }

  private addPopup(
    text: string,
    x: number,
    y: number,
    z: number,
    color: string,
    scale = 1,
    subLabel?: string
  ): void {
    this.popups.push({
      id: this.nextPopupId++,
      text,
      subLabel,
      x: x + (Math.random() - 0.5) * 0.45,
      y,
      z: z + (Math.random() - 0.5) * 0.45,
      vy: 1.55,
      color,
      scale,
      age: 0,
      life: 0.92,
    });
    if (this.popups.length > 26) this.popups.shift();
  }

  public consumeEvents(events: readonly CombatEvent[]): void {
    for (const ev of events) {
      const hex = `#${(ev.color ?? 0xffffff).toString(16).padStart(6, '0')}`;
      switch (ev.kind) {
        case 'melee_swing': {
          // Weaponless ember crescent slash for Laringa, arcane flash for Mota/Chawn
          if (ev.heroId === 'laringa') {
            this.spawnBurst(this.slashGeo, ev.x, ev.y, ev.z, ev.yaw ?? 0, ev.color ?? 0xff7a2c, 0.24, 1.35, 3.8, 0.1, 4.0, 0.85);
          } else {
            this.spawnBurst(this.ringGeo, ev.x, ev.y, ev.z, ev.yaw ?? 0, ev.color ?? 0xa855f7, 0.2, 0.65, 2.5, 0, 0, 0.6);
          }
          break;
        }
        case 'heavy_release': {
          const lvl = ev.chargeLevel ?? 1;
          this.spawnBurst(this.ringGeo, ev.x, 0.14, ev.z, ev.yaw ?? 0, ev.color ?? 0xffb347, 0.42, 0.9 + lvl * 0.3, 6.2 + lvl * 1.4, 0.15, 0, 0.92);
          this.spawnBurst(this.slashGeo, ev.x, ev.y, ev.z, ev.yaw ?? 0, ev.color ?? 0xffb347, 0.34, 1.8 + lvl * 0.35, 4.8, 0.2, 5.2, 0.92);
          break;
        }
        case 'dodge': {
          this.spawnBurst(this.ringGeo, ev.x, 0.15, ev.z, 0, ev.color ?? 0xffffff, 0.28, 0.7, 3.4, 0.3, 0, 0.65);
          break;
        }
        case 'ability_cast': {
          const rad = Math.max(1.2, (ev.radius ?? 2.5) * 0.52);
          this.spawnBurst(this.ringGeo, ev.x, 0.16, ev.z, 0, ev.color ?? 0xff8c2b, 0.48, rad * 0.55, rad * 2.1, 0.2, 1.8, 0.88);
          if (ev.secondaryColor) {
            this.spawnBurst(this.ringGeo, ev.x, 0.45, ev.z, 0, ev.secondaryColor, 0.36, rad * 0.35, rad * 1.6, 1.4, -2.5, 0.75);
          }
          break;
        }
        case 'ultimate_start': {
          this.spawnBurst(this.ringGeo, ev.x, 0.2, ev.z, 0, ev.color ?? 0x48a8ff, 0.72, 1.4, 9.2, 0.4, 3.0, 0.95);
          this.spawnBurst(this.ringGeo, ev.x, 0.8, ev.z, 0, ev.secondaryColor ?? 0xffffff, 0.56, 0.9, 6.8, 2.2, -3.5, 0.9);
          this.addPopup(ev.label ?? 'ULTIMATE', ev.x, ev.y + 1.0, ev.z, hex, 1.35);
          break;
        }
        case 'byakko_command': {
          // Icy-blue tiger leap shockwave
          this.spawnBurst(this.ringGeo, ev.x, 0.18, ev.z, 0, 0x4fc3ff, 0.5, 1.0, 6.0, 0.3, 2.0, 0.92);
          break;
        }
        case 'hit': {
          const isByakko = ev.label === 'BYAKKO';
          if (isByakko) {
            // Triple tiger claw slash arc!
            for (const off of [-0.28, 0, 0.28]) {
              this.spawnBurst(this.clawGeo, ev.x + off, ev.y, ev.z, off * 0.5, 0x4fc3ff, 0.24, 0.9, 2.2, 0.4, 0, 0.9);
            }
          } else {
            this.spawnBurst(this.ringGeo, ev.x, ev.y - 0.15, ev.z, 0, ev.color ?? 0xffb347, 0.22, 0.42, 3.2, 0.3, 0, 0.82);
          }
          if (typeof ev.value === 'number') {
            this.addPopup(
              `${ev.value}`,
              ev.x,
              ev.y + 0.55,
              ev.z,
              isByakko ? '#67e8f9' : hex,
              ev.value >= 100 ? 1.32 : ev.value >= 60 ? 1.12 : 0.96,
              ev.label
            );
          }
          break;
        }
        case 'heal': {
          this.spawnBurst(this.ringGeo, ev.x, 0.2, ev.z, 0, 0x34d399, 0.55, 1.1, 4.4, 1.2, 0, 0.78);
          if (ev.value) this.addPopup(`+${ev.value}`, ev.x, ev.y + 0.35, ev.z, '#34d399', 1.12, ev.label);
          break;
        }
        case 'shield': {
          this.addPopup(ev.value ? `SHIELD ${ev.value}` : 'BARRIER', ev.x, ev.y + 0.3, ev.z, '#38bdf8', 1.0, ev.label);
          break;
        }
        case 'interrupt':
          this.addPopup('INTERRUPT', ev.x, ev.y + 0.25, ev.z, '#ffd166', 1.18);
          break;
        case 'weakness_break':
          this.spawnBurst(this.ringGeo, ev.x, ev.y - 0.9, ev.z, 0, 0x4fc3ff, 0.48, 1.1, 5.2, 0.4, 0, 0.92);
          this.addPopup('EXPOSED!', ev.x, ev.y + 0.35, ev.z, '#67e8f9', 1.28);
          break;
        case 'player_hurt':
          if (ev.value) this.addPopup(`-${ev.value}`, ev.x, ev.y + 0.2, ev.z, '#ff5c5c', 1.08);
          break;
        case 'charge_tier':
          this.spawnBurst(this.ringGeo, ev.x, 0.14, ev.z, 0, ev.color ?? 0xffd166, 0.28, 0.9 + (ev.chargeLevel ?? 1) * 0.25, 2.8, 0.4, 0, 0.8);
          if (ev.chargeLevel === 3) {
            this.addPopup('MAX CHARGE', ev.x, ev.y + 0.95, ev.z, '#ffe078', 1.02);
          }
          break;
        case 'enemy_defeated':
          this.spawnBurst(this.ringGeo, ev.x, 0.2, ev.z, 0, ev.color ?? 0xff6b35, 0.56, 0.8, 5.4, 0.6, 0, 0.88);
          this.addPopup('DEFEATED', ev.x, ev.y + 0.9, ev.z, '#f5d0a9', 1.05, ev.label);
          break;
      }
    }
  }

  public sync(
    enemies: readonly CombatEnemy[],
    projectiles: readonly CombatProjectile[],
    vortices: readonly CombatVortex[],
    heroCombat: HeroCombatState,
    playerX: number,
    playerY: number,
    playerZ: number,
    camera: THREE.Camera,
    elapsed: number,
    dt: number
  ): ScreenDamagePopup[] {
    // 1) Sync Enemies
    const activeIds = this.activeEnemyIds;
    activeIds.clear();
    for (const e of enemies) {
      activeIds.add(e.id);
      const farAway = (e.x - playerX) ** 2 + (e.z - playerZ) ** 2 > 130 * 130;
      let vis = this.enemyVisuals.get(e.id);
      if (farAway) {
        if (vis) vis.root.visible = false;
        continue;
      }
      if (!vis) {
        vis = this.createEnemyVisual(e);
        this.enemyVisuals.set(e.id, vis);
      }
      if (e.state === 'dead') {
        vis.root.visible = false;
        continue;
      }
      vis.root.visible = true;
      vis.root.position.set(e.x, e.y, e.z);
      vis.root.rotation.y = e.yaw;

      // Hit flash & stagger sway
      if (e.hitFlashTimer > 0) {
        vis.bodyMat.emissive.setHex(0xffffff);
        vis.bodyMat.emissiveIntensity = 1.65;
      } else if (e.exposedTimer > 0) {
        vis.bodyMat.emissive.setHex(0x38bdf8);
        vis.bodyMat.emissiveIntensity = 0.75 + Math.sin(elapsed * 12) * 0.25;
      } else {
        vis.bodyMat.emissive.setHex(vis.baseEmissive);
        vis.bodyMat.emissiveIntensity = 0.25;
      }

      // Telegraph attack windup ring & arm raise
      if (e.state === 'windup') {
        const p = Math.min(1, e.stateTimer / Math.max(0.05, e.windupDuration));
        vis.telegraphMat.opacity = 0.28 + p * 0.52;
        vis.telegraphRing.scale.setScalar(0.55 + p * (e.attackRange - 0.55));
        vis.rightArm.rotation.x = -2.1 * p;
        vis.leftArm.rotation.x = -1.2 * p;
      } else if (e.state === 'attack') {
        vis.telegraphMat.opacity = 0.14;
        vis.rightArm.rotation.x = 0.95;
        vis.leftArm.rotation.x = 0.4;
      } else {
        vis.telegraphMat.opacity = 0;
        const bob = Math.sin(elapsed * 3.8 + e.homeX) * 0.12;
        vis.rightArm.rotation.x = bob;
        vis.leftArm.rotation.x = -bob;
      }

      vis.guardRing.visible = e.hasGuard && e.guardHp > 0 && e.exposedTimer <= 0;
      vis.bindRing.visible = e.state === 'bound';
      vis.bindRing.rotation.z = elapsed * 2.5;

      // Billboard overhead HP bars cleanly toward camera
      const hpFrac = Math.max(0.001, e.hp / e.maxHp);
      vis.hpBg.lookAt(camera.position);
      vis.hpFill.lookAt(camera.position);
      vis.hpFill.scale.x = hpFrac;
      vis.hpFill.position.x = -(1 - hpFrac) * 0.535;
      vis.hpFillMat.color.setHex(e.exposedTimer > 0 ? 0x38bdf8 : e.archetype === 'ravager' ? 0xc084fc : 0xe5484d);
      if (vis.guardFill) {
        vis.guardFill.visible = e.guardHp > 0;
        vis.guardFill.lookAt(camera.position);
        const gFrac = Math.max(0.001, e.guardHp / Math.max(1, e.maxGuardHp));
        vis.guardFill.scale.x = gFrac;
      }
    }

    // 2) Sync Projectiles (Mota void bolts / Chawn spirit wisps)
    const activeProj = this.activeProjIds;
    activeProj.clear();
    for (const p of projectiles) {
      activeProj.add(p.id);
      let mesh = this.projectileMeshes.get(p.id);
      if (!mesh) {
        const mat = new THREE.MeshBasicMaterial({
          color: p.color,
          transparent: true,
          opacity: 0.92,
          blending: THREE.AdditiveBlending,
        });
        mesh = new THREE.Mesh(this.sphereGeo, mat);
        this.group.add(mesh);
        this.projectileMeshes.set(p.id, mesh);
      }
      mesh.position.set(p.x, p.y, p.z);
      mesh.scale.setScalar(1 + Math.sin(elapsed * 20) * 0.14);
    }
    for (const [id, mesh] of this.projectileMeshes.entries()) {
      if (!activeProj.has(id)) {
        this.group.remove(mesh);
        (mesh.material as THREE.Material).dispose();
        this.projectileMeshes.delete(id);
      }
    }

    // 3) Sync Mota Singularity Vortices
    const activeVor = this.activeVorIds;
    activeVor.clear();
    for (const v of vortices) {
      activeVor.add(v.id);
      let vg = this.vortexGroups.get(v.id);
      if (!vg) {
        vg = new THREE.Group();
        const outer = new THREE.Mesh(
          this.vortexDiskGeo,
          new THREE.MeshBasicMaterial({
            color: v.color,
            transparent: true,
            opacity: 0.55,
            side: THREE.DoubleSide,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
          })
        );
        const core = new THREE.Mesh(
          new THREE.SphereGeometry(0.62, 14, 10),
          new THREE.MeshBasicMaterial({ color: 0x160524 })
        );
        core.position.y = 1.0;
        vg.add(outer, core);
        this.group.add(vg);
        this.vortexGroups.set(v.id, vg);
      }
      vg.position.set(v.x, v.y + 0.12, v.z);
      vg.rotation.y = elapsed * 4.5;
      const fade = Math.min(1, v.life / 0.45);
      vg.scale.set(v.radius * fade, 1, v.radius * fade);
    }
    for (const [id, vg] of this.vortexGroups.entries()) {
      if (!activeVor.has(id)) {
        this.group.remove(vg);
        vg.traverse((obj) => {
          const m = obj as THREE.Mesh;
          if (m.isMesh && m.material) (m.material as THREE.Material).dispose();
        });
        this.vortexGroups.delete(id);
      }
    }

    // 4) Sync Hero Charge Ring & Chawn Celestial Barrier Dome
    if (heroCombat.isCharging) {
      this.chargeRing.visible = true;
      this.chargeRing.position.set(playerX, playerY + 0.12, playerZ);
      const pulse = 1 + Math.sin(elapsed * (8 + heroCombat.chargeLevel * 5)) * 0.12;
      this.chargeRing.scale.setScalar((0.9 + heroCombat.chargeLevel * 0.35) * pulse);
      this.chargeRingMat.color.setHex(
        heroCombat.chargeLevel >= 3 ? 0xffe066 : heroCombat.chargeLevel === 2 ? 0xff6b22 : 0xff9b38
      );
      this.chargeRingMat.opacity = 0.45 + heroCombat.chargeLevel * 0.16;
    } else {
      this.chargeRing.visible = false;
    }

    if (heroCombat.shield > 0) {
      this.barrierDome.visible = true;
      this.barrierDome.position.set(playerX, playerY + 1.05, playerZ);
      this.barrierDome.rotation.y = elapsed * 0.9;
      this.barrierDomeMat.opacity = 0.18 + Math.sin(elapsed * 5) * 0.05;
    } else {
      this.barrierDome.visible = false;
    }

    // 5) Step expanding bursts
    for (let i = this.bursts.length - 1; i >= 0; i--) {
      const b = this.bursts[i];
      b.age += dt;
      if (b.age >= b.life) {
        this.group.remove(b.mesh);
        b.mat.dispose();
        this.bursts.splice(i, 1);
        continue;
      }
      const t = b.age / b.life;
      b.mesh.scale.setScalar(b.startScale + b.growSpeed * b.age);
      b.mesh.position.y += b.riseSpeed * dt;
      b.mesh.rotation.y += b.spinSpeed * dt;
      b.mat.opacity = (1 - t) * (1 - t) * 0.88;
    }

    // 6) Project floating damage popups to screen percentage coords
    const outPopups: ScreenDamagePopup[] = [];
    for (let i = this.popups.length - 1; i >= 0; i--) {
      const p = this.popups[i];
      p.age += dt;
      p.y += p.vy * dt;
      p.vy *= Math.exp(-2.8 * dt);
      if (p.age >= p.life) {
        this.popups.splice(i, 1);
        continue;
      }
      this.projVec.set(p.x, p.y, p.z).project(camera);
      if (this.projVec.z > -1 && this.projVec.z < 1) {
        outPopups.push({
          id: p.id,
          text: p.text,
          subLabel: p.subLabel,
          xPct: (this.projVec.x * 0.5 + 0.5) * 100,
          yPct: (-this.projVec.y * 0.5 + 0.5) * 100,
          color: p.color,
          scale: p.scale,
          opacity: Math.min(1, (1 - p.age / p.life) * 1.65),
        });
      }
    }

    void activeIds;
    return outPopups;
  }

  public dispose(): void {
    this.ringGeo.dispose();
    this.slashGeo.dispose();
    this.clawGeo.dispose();
    this.sphereGeo.dispose();
    this.vortexDiskGeo.dispose();
    this.guardRingGeo.dispose();
    this.chargeRingMat.dispose();
    this.barrierDomeMat.dispose();
    this.barrierDome.geometry.dispose();
    for (const b of this.bursts) b.mat.dispose();
    this.bursts = [];
    for (const [, m] of this.projectileMeshes) (m.material as THREE.Material).dispose();
    this.projectileMeshes.clear();
    for (const [, vg] of this.vortexGroups) {
      vg.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.isMesh && m.material) (m.material as THREE.Material).dispose();
      });
    }
    this.vortexGroups.clear();
    for (const [, vis] of this.enemyVisuals) {
      this.group.remove(vis.root);
      vis.bodyMat.dispose();
      vis.telegraphMat.dispose();
      vis.hpFillMat.dispose();
    }
    this.enemyVisuals.clear();
    for (const archMats of this.archetypeMats.values()) {
      archMats.trim.dispose();
      archMats.core.dispose();
      archMats.cloth.dispose();
    }
    this.archetypeMats.clear();
    for (const geo of Object.values(this.enemyGeos)) {
      geo.dispose();
    }
    this.sharedContactShadowMat.dispose();
    this.sharedBladeMat.dispose();
    this.sharedGuardRingMat.dispose();
    this.sharedBindRingMat.dispose();
    this.sharedHpBgMat.dispose();
    this.sharedGuardFillMat.dispose();
  }
}
