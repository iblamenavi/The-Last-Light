import * as THREE from 'three';
import type { ParkourMode } from '../parkourTypes';
import { dampAngle, normalizeAngle } from '../physics';
import type { LocomotionState, PlayerState } from '../types';
import { buildChawn, type ChawnRig } from './chawnBuilder';
import type { ChawnForm, ChawnPose } from './chawnPoses';
import { buildLaringa, type LaringaRig } from './laringaBuilder';
import type { LaringaForm, LaringaPose } from './laringaPoses';
import { buildMotaKhassi, type MotaRig } from './motaBuilder';
import type { MotaForm, MotaPose } from './motaPoses';

export type PlayableHeroId = 'laringa' | 'mota' | 'chawn';

export const PLAYABLE_HERO_IDS: readonly PlayableHeroId[] = ['laringa', 'mota', 'chawn'];

export type LiveHeroRig = LaringaRig | MotaRig | ChawnRig;

export interface HeroAttachmentPoints {
  /** Primary right-hand weapon/cast socket */
  rightHand: THREE.Group;
  /** Secondary left-hand relic/off-hand socket */
  leftHand: THREE.Group;
  /** Back sheath / cape / halo combat socket */
  backSocket: THREE.Group;
  /** Chest aura / resonance origin socket */
  chestSocket: THREE.Group;
  /** Head / gaze / overhead marker socket */
  headSocket: THREE.Group;
}

export interface LiveHeroHandle {
  readonly id: PlayableHeroId;
  readonly displayName: string;
  readonly rig: LiveHeroRig;
  readonly root: THREE.Group;
  readonly bodyPivot: THREE.Group;
  readonly sockets: HeroAttachmentPoints;
  readonly availableForms: readonly string[];
  prevYaw: number;
  turnBank: number;
  dispose: () => void;
}

export interface HeroFormSlotInfo {
  laringa: readonly LaringaForm[];
  mota: readonly MotaForm[];
  chawn: readonly ChawnForm[];
}

export const HERO_FORM_SLOTS: HeroFormSlotInfo = {
  laringa: ['base', 'tiger_resonance', 'abyssal_avatar'],
  mota: ['base', 'arcane_overdrive'],
  chawn: ['healer', 'abyss_boss'],
};

export function getHeroDisplayName(heroId: PlayableHeroId): string {
  switch (heroId) {
    case 'laringa':
      return 'Laringa the Sura';
    case 'mota':
      return 'Mota Khassi';
    case 'chawn':
      return 'Chawn';
  }
}

export function getDefaultFormForHero(heroId: PlayableHeroId): LaringaForm | MotaForm | ChawnForm {
  return heroId === 'chawn' ? 'healer' : 'base';
}

export function getAvailableFormsForHero(heroId: PlayableHeroId): readonly string[] {
  return HERO_FORM_SLOTS[heroId];
}

/**
 * Pure decoupled mapping from shared world locomotion state to each hero's typed rig pose.
 * Reusable for both the local player and future 3-player remote hero instances.
 */
export function mapLocomotionToPose(
  heroId: PlayableHeroId,
  locomotion: LocomotionState
): LaringaPose | MotaPose | ChawnPose {
  if (locomotion === 'fall') return 'fall';
  if (locomotion === 'jump') return 'jump';
  if (locomotion === 'land') return 'land';
  if (locomotion === 'run') return 'run';
  if (locomotion === 'walk') return 'walk';
  return heroId === 'laringa' ? 'idle' : 'idle';
}

export function mapParkourModeToPose(
  mode: ParkourMode
): LaringaPose | MotaPose | ChawnPose | null {
  switch (mode) {
    case 'crouch':
    case 'slide':
    case 'roll':
    case 'vault':
    case 'ledge_grab':
    case 'ledge_hang':
    case 'ledge_shimmy':
    case 'ledge_climb':
    case 'cliff_climb':
    case 'backflip':
    case 'wall_run_left':
    case 'wall_run_right':
    case 'wall_run_up':
    case 'wall_slide':
    case 'wall_jump':
    case 'pillar_grab':
    case 'pillar_perch':
    case 'beam_balance':
    case 'beam_hang':
    case 'pole_swing':
    case 'rope_swing':
    case 'window_traverse':
    case 'handhold_climb':
    case 'corner_wrap':
    case 'chimney_climb':
    case 'banner_hang':
    case 'chain_swing':
    case 'tool_climb':
    case 'long_jump':
      return mode;
    default:
      return null;
  }
}

/**
 * Ensures consistent castShadow / receiveShadow flags across a rig without altering materials.
 * Note: Additive VFX planes/sprites never cast shadows.
 */
function configureHeroShadows(root: THREE.Object3D, enableShadows: boolean): void {
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    const mat = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
    const isAdditiveOrBasic =
      mat instanceof THREE.MeshBasicMaterial ||
      (mat && (mat as THREE.Material).blending === THREE.AdditiveBlending);
    if (isAdditiveOrBasic) {
      mesh.castShadow = false;
      mesh.receiveShadow = false;
    } else {
      mesh.castShadow = enableShadows;
      mesh.receiveShadow = enableShadows;
    }
  });
}

function createNamedSocket(name: string, parent: THREE.Object3D, x = 0, y = 0, z = 0): THREE.Group {
  const socket = new THREE.Group();
  socket.name = name;
  socket.position.set(x, y, z);
  parent.add(socket);
  return socket;
}

/**
 * Locates named joints on a hero rig and installs standardized combat/weapon attachment sockets
 * without mutating the approved Phase A.2 character builders.
 */
function attachCombatSockets(rig: LiveHeroRig): HeroAttachmentPoints {
  const find = (names: string[]): THREE.Object3D | null => {
    for (const n of names) {
      const found = rig.root.getObjectByName(n);
      if (found) return found;
    }
    return null;
  };

  const chest = find(['chest', 'spine']) ?? rig.bodyPivot;
  const head = find(['head']) ?? chest;
  const rightShoulder = find(['right_shoulder', 'rightShoulder']);
  const leftShoulder = find(['left_shoulder', 'leftShoulder']);

  // Fallback hand offsets derived from forearm reach when shoulder node is present
  const rightHandParent = rightShoulder ?? chest;
  const leftHandParent = leftShoulder ?? chest;

  const rightHand = createNamedSocket(
    'socket_right_hand',
    rightHandParent,
    rightShoulder ? 0 : -0.34,
    rightShoulder ? -0.58 : -0.24,
    rightShoulder ? 0.04 : 0.16
  );
  const leftHand = createNamedSocket(
    'socket_left_hand',
    leftHandParent,
    leftShoulder ? 0 : 0.34,
    leftShoulder ? -0.58 : -0.24,
    leftShoulder ? 0.04 : 0.16
  );
  const backSocket = createNamedSocket('socket_back', chest, 0, 0.14, -0.22);
  const chestSocket = createNamedSocket('socket_chest', chest, 0, 0.1, 0.14);
  const headSocket = createNamedSocket('socket_head', head, 0, 0.28, 0);

  return { rightHand, leftHand, backSocket, chestSocket, headSocket };
}

/**
 * Factory creating a live-world hero handle defaulting to its approved normal form
 * (Laringa: base, Mota Khassi: base, Chawn: healer) with inactive transformations hidden.
 */
export function createLiveHero(
  heroId: PlayableHeroId,
  enableShadows: boolean,
  initialYaw = Math.PI
): LiveHeroHandle {
  let rig: LiveHeroRig;
  if (heroId === 'laringa') {
    rig = buildLaringa();
    rig.setForm('base', true);
    rig.setExpression('calm', true);
    rig.setMagic('none');
    rig.root.scale.setScalar(1.0);
  } else if (heroId === 'mota') {
    rig = buildMotaKhassi();
    rig.setForm('base', true);
    rig.setExpression('serious', true);
    rig.setMagic('none');
    rig.root.scale.setScalar(1.0);
  } else {
    rig = buildChawn();
    rig.setForm('healer', true);
    rig.setExpression('calm', true);
    rig.setMagic('none');
    rig.root.scale.setScalar(1.0);
  }

  rig.setPose('idle', true);
  rig.updateAnimation(0, 0.016);
  configureHeroShadows(rig.root, enableShadows);

  const sockets = attachCombatSockets(rig);

  return {
    id: heroId,
    displayName: getHeroDisplayName(heroId),
    rig,
    root: rig.root,
    bodyPivot: rig.bodyPivot,
    sockets,
    availableForms: getAvailableFormsForHero(heroId),
    prevYaw: initialYaw,
    turnBank: 0,
    dispose: () => rig.dispose(),
  };
}

export interface HeroCombatAnimOverride {
  pose?: 'combat_ready' | 'strike' | 'ability' | 'charge' | 'block' | 'cleave' | 'finisher';
  magicIntensity?: number;
  ultimateFormActive?: boolean;
  isCharging?: boolean;
  chargeLevel?: number;
  abilitySlot?: 'dodge' | 'skill1' | 'skill2' | 'special' | 'ultimate' | null;
}

export interface HeroParkourAnimOverride {
  mode: ParkourMode;
  progress: number;
  bodyPitch: number;
  bodyRoll: number;
  bodyOffsetY: number;
  shimmyDir?: number;
  climbMoveY?: number;
  swingAngle?: number;
  beamBalanceOffset?: number;
  ikWeight?: number;
  ikLeftHandX?: number;
  ikLeftHandY?: number;
  ikLeftHandZ?: number;
  ikRightHandX?: number;
  ikRightHandY?: number;
  ikRightHandZ?: number;
}

const HERO_COM_Y = 0.85;

/**
 * Drives any LiveHeroHandle from an abstract PlayerState (local input OR remote network state).
 * Handles ground position, facing yaw, subtle turn banking, jump/land squash-stretch,
 * parkour pose mapping with center-of-mass body pitch/roll rotation, combat overrides,
 * and skeletal animation.
 */
export function applyHeroWorldMotion(
  handle: LiveHeroHandle,
  state: PlayerState,
  elapsedTime: number,
  dt: number,
  combatOverride?: HeroCombatAnimOverride,
  parkourOverride?: HeroParkourAnimOverride
): void {
  const safeDt = Math.min(Math.max(dt, 0.001), 0.05);

  handle.root.position.set(state.x, state.y, state.z);
  handle.root.rotation.y = state.yaw;

  const parkourPose =
    parkourOverride && parkourOverride.mode !== 'none'
      ? mapParkourModeToPose(parkourOverride.mode)
      : null;

  // Center-of-mass pitch rotation (rolls, backflips, vault tucks, slide leans)
  const pitch = parkourOverride?.bodyPitch ?? 0;
  const roll = parkourOverride?.bodyRoll ?? 0;
  const isFullSpin = parkourOverride?.mode === 'roll' || parkourOverride?.mode === 'backflip';

  // Subtle turn banking into high-speed curved turns for weighty grounded feel
  const yawDelta = normalizeAngle(state.yaw - handle.prevYaw);
  handle.prevYaw = state.yaw;
  const yawRate = yawDelta / safeDt;
  const speedFactor = Math.min(1, state.moveSpeed / 7.2);
  const targetBank = parkourPose
    ? roll
    : Math.max(-0.085, Math.min(0.085, -yawRate * 0.018 * speedFactor));
  handle.turnBank = dampAngle(handle.turnBank, targetBank, parkourPose ? 14.0 : 9.0, safeDt);

  handle.bodyPivot.rotation.x = pitch;
  handle.bodyPivot.rotation.z = handle.turnBank;
  if (isFullSpin) {
    // Rotate body smoothly around local center-of-mass so limbs never clip below ground
    handle.bodyPivot.position.y = HERO_COM_Y * (1 - Math.cos(pitch));
    handle.bodyPivot.position.z = -HERO_COM_Y * Math.sin(pitch);
  } else if (Math.abs(pitch) > 0.01) {
    const blend = Math.min(1, Math.abs(pitch) / 0.8);
    handle.bodyPivot.position.y = parkourOverride?.bodyOffsetY ?? 0;
    handle.bodyPivot.position.z = -0.14 * Math.sin(pitch) * blend;
  } else {
    handle.bodyPivot.position.y = 0;
    handle.bodyPivot.position.z = 0;
  }

  // Restrained squash/stretch on jump & landing (keeps silhouette dignified dark-fantasy)
  const chargeCompress = combatOverride?.isCharging ? 1 - 0.025 * (combatOverride.chargeLevel ?? 1) : 1;
  const clampedSquash = parkourPose
    ? 1
    : Math.max(0.91, Math.min(1.06, state.squashY * chargeCompress));
  const xzScale = 1 / Math.sqrt(clampedSquash);
  handle.bodyPivot.scale.set(xzScale, clampedSquash, xzScale);

  const locoPose = mapLocomotionToPose(handle.id, state.locomotion);
  const override = parkourPose ? undefined : combatOverride?.pose;
  const chosenPose = parkourPose ?? locoPose;

  if (handle.id === 'laringa') {
    const lRig = handle.rig as LaringaRig;
    const targetForm: LaringaForm = combatOverride?.ultimateFormActive ? 'abyssal_avatar' : 'base';
    if (lRig.getForm() !== targetForm) lRig.setForm(targetForm);
    if (override === 'strike') {
      lRig.setPose('strike');
      lRig.setMagic('ember_flare');
      lRig.setExpression('furious');
    } else if (override === 'ability') {
      lRig.setPose('ability');
      lRig.setMagic(
        combatOverride?.ultimateFormActive
          ? 'abyssal_overdrive'
          : combatOverride?.abilitySlot === 'special'
            ? 'tiger_aura'
            : 'ember_flare'
      );
      lRig.setExpression('furious');
    } else if (override === 'charge') {
      lRig.setPose('combat_ready');
      lRig.setMagic((combatOverride?.chargeLevel ?? 1) >= 3 ? 'tiger_aura' : 'ember_flare');
      lRig.setExpression('serious');
    } else if (override === 'block') {
      lRig.setPose('combat_ready');
      lRig.setMagic('ember_flare');
      lRig.setExpression('serious');
    } else if (override === 'cleave') {
      lRig.setPose('strike');
      lRig.setMagic('tiger_aura');
      lRig.setExpression('furious');
    } else if (override === 'finisher') {
      lRig.setPose('ability');
      lRig.setMagic('abyssal_overdrive');
      lRig.setExpression('furious');
    } else {
      lRig.setPose(chosenPose as LaringaPose);
      lRig.setMagic(combatOverride?.ultimateFormActive ? 'abyssal_overdrive' : 'none');
      lRig.setExpression(
        combatOverride?.ultimateFormActive
          ? 'furious'
          : parkourPose === 'vault' || parkourPose === 'backflip' || parkourPose === 'cliff_climb'
            ? 'serious'
            : 'calm'
      );
    }
  } else if (handle.id === 'mota') {
    const mRig = handle.rig as MotaRig;
    if (override === 'strike') {
      mRig.setPose('gravity');
      mRig.setMagic('gravity_command');
      mRig.setExpression('angry');
    } else if (override === 'ability') {
      mRig.setPose(combatOverride?.abilitySlot === 'dodge' ? 'spatial_shift' : 'void_sphere');
      mRig.setMagic(combatOverride?.abilitySlot === 'skill1' ? 'gravity_command' : 'void_sphere');
      mRig.setExpression('angry');
    } else if (override === 'charge') {
      mRig.setPose('void_sphere');
      mRig.setMagic('arcane_seal');
      mRig.setExpression('serious');
    } else if (override === 'block') {
      mRig.setPose('void_sphere');
      mRig.setMagic('arcane_seal');
      mRig.setExpression('serious');
    } else if (override === 'cleave') {
      mRig.setPose('gravity');
      mRig.setMagic('void_sphere');
      mRig.setExpression('angry');
    } else if (override === 'finisher') {
      mRig.setPose('void_sphere');
      mRig.setMagic('gravity_command');
      mRig.setExpression('angry');
    } else {
      mRig.setPose(chosenPose as MotaPose);
      mRig.setMagic('none');
      mRig.setExpression('serious');
    }
  } else {
    const cRig = handle.rig as ChawnRig;
    if (override === 'strike') {
      cRig.setPose('purify');
      cRig.setMagic('divine_light');
      cRig.setExpression('serious');
    } else if (override === 'ability') {
      const slot = combatOverride?.abilitySlot;
      cRig.setPose(slot === 'special' ? 'barrier' : slot === 'skill1' ? 'soul_heal' : 'purify');
      cRig.setMagic(slot === 'special' ? 'barrier' : slot === 'skill1' ? 'soul_heal' : 'divine_light');
      cRig.setExpression(slot === 'skill1' ? 'smiling' : 'serious');
    } else if (override === 'charge') {
      cRig.setPose('barrier');
      cRig.setMagic('divine_light');
      cRig.setExpression('serious');
    } else if (override === 'block') {
      cRig.setPose('barrier');
      cRig.setMagic('barrier');
      cRig.setExpression('serious');
    } else if (override === 'cleave') {
      cRig.setPose('purify');
      cRig.setMagic('divine_light');
      cRig.setExpression('serious');
    } else if (override === 'finisher') {
      cRig.setPose('soul_heal');
      cRig.setMagic('divine_light');
      cRig.setExpression('serious');
    } else {
      cRig.setPose(chosenPose as ChawnPose);
      cRig.setMagic('none');
      cRig.setExpression(
        parkourPose === 'vault' || parkourPose === 'backflip' || parkourPose === 'cliff_climb'
          ? 'serious'
          : 'calm'
      );
    }
  }

  // Feed normalized progress directly for deterministic one-shot parkour maneuvers
  let animTime: number;
  if (
    parkourOverride &&
    (parkourOverride.mode === 'vault' ||
      parkourOverride.mode === 'ledge_climb' ||
      parkourOverride.mode === 'roll' ||
      parkourOverride.mode === 'backflip' ||
      parkourOverride.mode === 'window_traverse' ||
      parkourOverride.mode === 'corner_wrap' ||
      parkourOverride.mode === 'long_jump')
  ) {
    animTime = parkourOverride.progress;
  } else if (parkourOverride?.mode === 'crouch') {
    animTime = elapsedTime * Math.max(0.15, Math.min(1.4, state.moveSpeed / 2.2));
  } else if (
    parkourOverride?.mode === 'cliff_climb' ||
    parkourOverride?.mode === 'handhold_climb' ||
    parkourOverride?.mode === 'chimney_climb' ||
    parkourOverride?.mode === 'tool_climb'
  ) {
    const moving =
      Math.abs(parkourOverride.climbMoveY ?? 0) > 0.15 ||
      Math.abs(parkourOverride.shimmyDir ?? 0) > 0.15;
    animTime = elapsedTime * (moving ? 1.15 : 0.15);
  } else if (
    parkourOverride?.mode === 'pole_swing' ||
    parkourOverride?.mode === 'rope_swing' ||
    parkourOverride?.mode === 'chain_swing'
  ) {
    animTime = elapsedTime * 0.6 + (parkourOverride.swingAngle ?? 0);
  } else if (parkourOverride?.mode === 'banner_hang') {
    animTime = elapsedTime * 0.8 + parkourOverride.progress * 2.0;
  } else if (parkourOverride?.mode === 'beam_balance') {
    animTime = elapsedTime * Math.max(0.25, state.moveSpeed / 2.2) + (parkourOverride.beamBalanceOffset ?? 0);
  } else if (parkourOverride?.mode === 'beam_hang') {
    animTime = elapsedTime * (Math.abs(parkourOverride.shimmyDir ?? 0) > 0.1 ? 1.1 : 0.12);
  } else if (
    parkourOverride?.mode === 'wall_run_left' ||
    parkourOverride?.mode === 'wall_run_right' ||
    parkourOverride?.mode === 'wall_run_up'
  ) {
    animTime = elapsedTime * Math.max(0.85, Math.min(1.45, state.moveSpeed / 6.2));
  } else {
    const animScale =
      state.locomotion === 'run'
        ? Math.max(0.85, Math.min(1.35, state.moveSpeed / 6.8))
        : state.locomotion === 'walk'
          ? Math.max(0.75, Math.min(1.25, state.moveSpeed / 3.9))
          : 1.0;
    animTime = elapsedTime * animScale;
  }

  handle.rig.updateAnimation(animTime, safeDt);

  // Sync hand sockets toward authoritative world IK target hints when exposed on rig
  const ikW = parkourOverride?.ikWeight ?? 0;
  if (ikW > 0.01 && parkourOverride?.ikLeftHandX !== undefined && parkourOverride?.ikRightHandX !== undefined) {
    const invCos = Math.cos(-state.yaw);
    const invSin = Math.sin(-state.yaw);
    const toLocal = (wx: number, wy: number, wz: number) => {
      const dx = wx - state.x;
      const dy = wy - state.y;
      const dz = wz - state.z;
      return {
        x: dx * invCos - dz * invSin,
        y: dy,
        z: dx * invSin + dz * invCos,
      };
    };
    const lTarget = toLocal(
      parkourOverride.ikLeftHandX,
      parkourOverride.ikLeftHandY ?? state.y + 1.4,
      parkourOverride.ikLeftHandZ ?? state.z
    );
    const rTarget = toLocal(
      parkourOverride.ikRightHandX,
      parkourOverride.ikRightHandY ?? state.y + 1.4,
      parkourOverride.ikRightHandZ ?? state.z
    );
    handle.sockets.leftHand.position.lerp(
      new THREE.Vector3(lTarget.x, Math.max(-0.8, Math.min(0.6, lTarget.y - 1.4)), lTarget.z),
      ikW * 0.35
    );
    handle.sockets.rightHand.position.lerp(
      new THREE.Vector3(rTarget.x, Math.max(-0.8, Math.min(0.6, rTarget.y - 1.4)), rTarget.z),
      ikW * 0.35
    );
  }
}
