import type { EmpriseExpression, EmprisePose } from './emprisePoses';
import {
  damp,
  dampAngle,
  getGroundHeightAt,
  normalizeAngle,
  resolveCircleVsBox,
  resolveCircleVsCylinder,
} from './physics';
import type {
  BoxCollider,
  CylinderCollider,
  PlayerState,
  TerraceZone,
} from './types';

export type EmpriseCompanionMode =
  | 'follow'
  | 'scout_ahead'
  | 'explore'
  | 'sit_idle'
  | 'groom'
  | 'stretch'
  | 'yawn'
  | 'sleep'
  | 'rub'
  | 'affection'
  | 'petted'
  | 'play'
  | 'mount_approach'
  | 'mount_prep'
  | 'mount_jump'
  | 'shoulder_sit'
  | 'dismount_jump'
  | 'alert'
  | 'retreat';

export interface ThreatSource {
  id: string;
  x: number;
  y: number;
  z: number;
  radius?: number;
}

export interface HeroCompanionRef {
  id: 'erynd' | 'vaelis';
  x: number;
  y: number;
  z: number;
  casting?: boolean;
}

export interface CompanionContext {
  boxes: readonly BoxCollider[];
  cylinders: readonly CylinderCollider[];
  terraces: readonly TerraceZone[];
  threats?: readonly ThreatSource[];
  otherHeroes?: readonly HeroCompanionRef[];
  shoulderWorldPos?: { x: number; y: number; z: number };
}

export interface KaelReactionState {
  lookDownWeight: number;
  petWeight: number;
  headYawBias: number;
  shoulderMounted: boolean;
}

export interface EmpriseCompanionState {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  yaw: number;
  speed: number;
  groundY: number;
  grounded: boolean;
  mode: EmpriseCompanionMode;
  pose: EmprisePose;
  expression: EmpriseExpression;
  modeTimer: number;
  modeDuration: number;
  playerIdleTime: number;
  nextIdleRoll: number;
  wanderTarget: { x: number; z: number };
  followSide: -1 | 1;
  jumpProgress: number;
  jumpStart: { x: number; y: number; z: number };
  jumpEnd: { x: number; y: number; z: number };
  kaelReaction: KaelReactionState;
  lastThreatId: string | null;
  rngState: number;
  /** Shoulder tilt/balance feedback when mounted */
  mountLeanZ: number;
  mountLeanX: number;
  justLanded: boolean;
  justMounted: boolean;
  justDismounted: boolean;
  /** True when user explicitly asked her to sit near shoulder */
  mountRequested: boolean;
}

export const EMPRISE_RADIUS = 0.24;
export const EMPRISE_HEIGHT = 0.44;
export const KAEL_MIN_SEP = 0.72;
export const WALK_SPEED = 2.65;
export const RUN_SPEED = 6.2;
export const SPRINT_CATCHUP_DIST = 3.4;
export const FAR_RECOVER_DIST = 26.0;
export const INTERACT_DIST = 2.65;
export const THREAT_DETECT_DIST = 8.5;

function nextRand(state: EmpriseCompanionState): number {
  state.rngState = (state.rngState * 1664525 + 1013904223) >>> 0;
  return state.rngState / 4294967296;
}

export function createInitialEmpriseState(
  playerX = 0,
  playerY = 0,
  playerZ = 0
): EmpriseCompanionState {
  return {
    x: playerX + 1.05,
    y: playerY,
    z: playerZ - 0.55,
    vx: 0,
    vy: 0,
    vz: 0,
    yaw: 0,
    speed: 0,
    groundY: playerY,
    grounded: true,
    mode: 'sit_idle',
    pose: 'sit',
    expression: 'curious',
    modeTimer: 0,
    modeDuration: 4.5,
    playerIdleTime: 0,
    nextIdleRoll: 3.6,
    wanderTarget: { x: playerX + 1.05, z: playerZ - 0.55 },
    followSide: 1,
    jumpProgress: 0,
    jumpStart: { x: 0, y: 0, z: 0 },
    jumpEnd: { x: 0, y: 0, z: 0 },
    kaelReaction: {
      lookDownWeight: 0,
      petWeight: 0,
      headYawBias: 0,
      shoulderMounted: false,
    },
    lastThreatId: null,
    rngState: 0x51a7c3d1,
    mountLeanZ: 0,
    mountLeanX: 0,
    justLanded: false,
    justMounted: false,
    justDismounted: false,
    mountRequested: false,
  };
}

function isPointBlocked(
  x: number,
  y: number,
  z: number,
  boxes: readonly BoxCollider[],
  cylinders: readonly CylinderCollider[]
): boolean {
  const probe = { x, y, z };
  for (let i = 0; i < boxes.length; i++) {
    const b = boxes[i];
    if (y + EMPRISE_HEIGHT <= b.minY || y >= b.maxY) continue;
    if (
      x + EMPRISE_RADIUS > b.minX &&
      x - EMPRISE_RADIUS < b.maxX &&
      z + EMPRISE_RADIUS > b.minZ &&
      z - EMPRISE_RADIUS < b.maxZ
    ) {
      return true;
    }
  }
  for (let i = 0; i < cylinders.length; i++) {
    const c = cylinders[i];
    if (y + EMPRISE_HEIGHT <= c.minY || y >= c.maxY) continue;
    const dx = probe.x - c.x;
    const dz = probe.z - c.z;
    const minD = c.radius + EMPRISE_RADIUS;
    if (dx * dx + dz * dz < minD * minD) return true;
  }
  return false;
}

/**
 * Computes a collision-free steering direction using compact left/right whisker probes
 * so Emprise naturally weaves around walls, arches, and courtyard pillars.
 */
function steerAroundObstacles(
  sx: number,
  sy: number,
  sz: number,
  desiredDirX: number,
  desiredDirZ: number,
  boxes: readonly BoxCollider[],
  cylinders: readonly CylinderCollider[]
): { dx: number; dz: number } {
  const probeDist = 0.9;
  if (!isPointBlocked(sx + desiredDirX * probeDist, sy, sz + desiredDirZ * probeDist, boxes, cylinders)) {
    return { dx: desiredDirX, dz: desiredDirZ };
  }

  const baseAngle = Math.atan2(desiredDirX, desiredDirZ);
  const offsets = [0.7, -0.7, 1.32, -1.32, 1.9, -1.9];
  for (const off of offsets) {
    const a = baseAngle + off;
    const tx = Math.sin(a);
    const tz = Math.cos(a);
    if (!isPointBlocked(sx + tx * probeDist, sy, sz + tz * probeDist, boxes, cylinders)) {
      return { dx: tx, dz: tz };
    }
  }
  return { dx: desiredDirX, dz: desiredDirZ };
}

function resolveEmpriseCollisions(
  state: EmpriseCompanionState,
  boxes: readonly BoxCollider[],
  cylinders: readonly CylinderCollider[]
): void {
  let x = state.x;
  let z = state.z;
  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < boxes.length; i++) {
      const box = boxes[i];
      // Skip boxes well above Emprise's low silhouette
      if (state.y + EMPRISE_HEIGHT <= box.minY) continue;
      const res = resolveCircleVsBox(x, z, state.y, EMPRISE_RADIUS, box);
      x = res.x;
      z = res.z;
    }
    for (let i = 0; i < cylinders.length; i++) {
      const cyl = cylinders[i];
      if (state.y + EMPRISE_HEIGHT <= cyl.minY) continue;
      const res = resolveCircleVsCylinder(x, z, state.y, EMPRISE_RADIUS, cyl);
      x = res.x;
      z = res.z;
    }
  }
  state.x = x;
  state.z = z;
}

function pickNextIdleBehaviour(
  state: EmpriseCompanionState,
  player: PlayerState,
  ctx: CompanionContext
): void {
  state.modeTimer = 0;

  // Sleep peacefully when Kael rests idle for a long time
  if (state.playerIdleTime >= 18.0 && state.mode !== 'sleep') {
    state.mode = 'sleep';
    state.modeDuration = 12 + nextRand(state) * 14;
    return;
  }

  const distToPlayer = Math.hypot(player.x - state.x, player.z - state.z);
  const r = nextRand(state);

  // Subtle awareness hook for Erynd & Vaelis when introduced in later phases
  if (ctx.otherHeroes && ctx.otherHeroes.length > 0 && r < 0.2) {
    const hero = ctx.otherHeroes.find((h) => h.casting) ?? ctx.otherHeroes[0];
    const d = Math.hypot(hero.x - state.x, hero.z - state.z);
    if (d < 9.0 && d > 1.3) {
      state.wanderTarget = { x: hero.x + 1.0, z: hero.z - 0.6 };
      state.mode = 'explore';
      state.modeDuration = 4.2;
      return;
    }
  }

  if (distToPlayer < 2.5 && r < 0.22) {
    state.mode = 'rub';
    state.modeDuration = 2.8 + nextRand(state) * 1.4;
    return;
  }
  if (distToPlayer < 2.8 && r < 0.34) {
    state.mode = 'affection';
    state.modeDuration = 2.3 + nextRand(state) * 1.0;
    return;
  }
  if (r < 0.5) {
    state.mode = 'groom';
    state.modeDuration = 3.2 + nextRand(state) * 2.0;
    return;
  }
  if (r < 0.64) {
    state.mode = 'stretch';
    state.modeDuration = 2.6 + nextRand(state) * 1.0;
    return;
  }
  if (r < 0.76) {
    state.mode = 'yawn';
    state.modeDuration = 2.0 + nextRand(state) * 0.8;
    return;
  }
  if (r < 0.9) {
    // Pick a safe nearby spot to explore curiously (never far from Kael)
    const ang = nextRand(state) * Math.PI * 2;
    const rad = 1.6 + nextRand(state) * 2.1;
    const tx = player.x + Math.sin(ang) * rad;
    const tz = player.z + Math.cos(ang) * rad;
    if (!isPointBlocked(tx, player.y, tz, ctx.boxes, ctx.cylinders)) {
      state.wanderTarget = { x: tx, z: tz };
      state.mode = 'explore';
      state.modeDuration = 4.5 + nextRand(state) * 2.2;
      return;
    }
  }
  state.mode = 'sit_idle';
  state.modeDuration = 3.2 + nextRand(state) * 3.2;
}

export function triggerPetOrCall(state: EmpriseCompanionState, player: PlayerState): void {
  if (state.mode === 'mount_jump' || state.mode === 'dismount_jump') return;
  if (state.mode === 'shoulder_sit') {
    requestDismount(state, player);
    return;
  }
  const dist = Math.hypot(player.x - state.x, player.z - state.z);
  if (dist > INTERACT_DIST + 0.35) {
    state.mode = 'follow';
    state.modeTimer = 0;
    state.expression = 'alert';
    return;
  }
  state.mode = 'petted';
  state.modeTimer = 0;
  state.modeDuration = 2.4;
  state.expression = 'happy';
  state.pose = 'sit';
}

export function requestShoulderToggle(state: EmpriseCompanionState, player: PlayerState): void {
  if (state.mode === 'shoulder_sit' || state.mode === 'mount_jump' || state.mode === 'mount_prep') {
    requestDismount(state, player);
    return;
  }
  state.mountRequested = true;
  state.mode = 'mount_approach';
  state.modeTimer = 0;
  state.modeDuration = 4.0;
  state.expression = 'alert';
}

export function requestDismount(state: EmpriseCompanionState, player: PlayerState): void {
  if (state.mode !== 'shoulder_sit' && state.mode !== 'mount_jump') return;
  state.mountRequested = false;
  state.mode = 'dismount_jump';
  state.modeTimer = 0;
  state.jumpProgress = 0;
  state.jumpStart = { x: state.x, y: state.y, z: state.z };
  // Land cleanly beside Kael's smooth right side (+X local)
  const rightX = Math.cos(player.yaw);
  const rightZ = -Math.sin(player.yaw);
  state.jumpEnd = {
    x: player.x + rightX * 0.92,
    y: player.y,
    z: player.z + rightZ * 0.92,
  };
  state.expression = 'alert';
}

export function triggerPlay(state: EmpriseCompanionState): void {
  if (state.mode === 'shoulder_sit' || state.mode === 'mount_jump' || state.mode === 'dismount_jump') return;
  state.mode = 'play';
  state.modeTimer = 0;
  state.modeDuration = 2.8;
  state.expression = 'curious';
}

export interface CompanionPrompt {
  primaryLabel: 'Pet' | 'Call' | 'Release';
  primaryKey: string;
  canShoulder: boolean;
  canPlay: boolean;
  mounted: boolean;
}

export function getCompanionPrompt(
  state: EmpriseCompanionState,
  player: PlayerState
): CompanionPrompt {
  const mounted = state.mode === 'shoulder_sit';
  const dist = Math.hypot(player.x - state.x, player.z - state.z);
  const primaryLabel: 'Pet' | 'Call' | 'Release' = mounted
    ? 'Release'
    : dist > INTERACT_DIST
      ? 'Call'
      : 'Pet';
  return {
    primaryLabel,
    primaryKey: 'F',
    canShoulder: !mounted && dist <= INTERACT_DIST + 1.4,
    canPlay: !mounted && dist <= INTERACT_DIST + 0.8,
    mounted,
  };
}

function getRightShoulderTarget(
  player: PlayerState,
  override?: { x: number; y: number; z: number }
): { x: number; y: number; z: number } {
  if (override) return override;
  const rx = Math.cos(player.yaw);
  const rz = -Math.sin(player.yaw);
  return {
    x: player.x + rx * 0.28,
    y: player.y + 1.48,
    z: player.z + rz * 0.28,
  };
}

/**
 * Steps Emprise's living feline companion AI, steering, collision, idle behaviours,
 * affectionate interactions, shoulder mounting arc, and threat response.
 */
export function stepEmpriseCompanion(
  state: EmpriseCompanionState,
  player: PlayerState,
  ctx: CompanionContext,
  dt: number
): void {
  const safeDt = Math.min(Math.max(dt, 0.001), 0.05);
  state.justLanded = false;
  state.justMounted = false;
  state.justDismounted = false;
  state.modeTimer += safeDt;

  const playerMoving = player.moveSpeed > 0.35;
  if (playerMoving) {
    state.playerIdleTime = 0;
  } else {
    state.playerIdleTime += safeDt;
  }

  // Nearest active threat check (auto-dismount & alert/retreat!)
  let nearestThreat: ThreatSource | null = null;
  let nearestThreatDist = Infinity;
  if (ctx.threats) {
    for (const th of ctx.threats) {
      const d = Math.hypot(th.x - state.x, th.z - state.z);
      if (d < THREAT_DETECT_DIST && d < nearestThreatDist) {
        nearestThreatDist = d;
        nearestThreat = th;
      }
    }
  }

  if (nearestThreat) {
    state.lastThreatId = nearestThreat.id;
    if (state.mode === 'shoulder_sit') {
      requestDismount(state, player);
    } else if (state.mode !== 'dismount_jump') {
      state.mode = nearestThreatDist < 4.5 ? 'retreat' : 'alert';
    }
  } else if (state.mode === 'alert' || state.mode === 'retreat') {
    state.lastThreatId = null;
    state.mode = 'follow';
    state.modeTimer = 0;
  }

  // Shoulder mounting & mounted state override ground locomotion
  if (state.mode === 'mount_approach') {
    const rx = Math.cos(player.yaw);
    const rz = -Math.sin(player.yaw);
    const standX = player.x + rx * 0.78;
    const standZ = player.z + rz * 0.78;
    const dx = standX - state.x;
    const dz = standZ - state.z;
    const dist = Math.hypot(dx, dz);
    if (dist < 0.28 || state.modeTimer > 3.6) {
      state.vx = 0;
      state.vz = 0;
      state.speed = 0;
      state.mode = 'mount_prep';
      state.modeTimer = 0;
      state.modeDuration = 0.4;
      state.yaw = dampAngle(state.yaw, Math.atan2(player.x - state.x, player.z - state.z), 14, safeDt);
    } else {
      const targetSpd = dist > 2.2 ? RUN_SPEED : WALK_SPEED * 1.25;
      const steer = steerAroundObstacles(state.x, state.y, state.z, dx / dist, dz / dist, ctx.boxes, ctx.cylinders);
      state.vx = damp(state.vx, steer.dx * targetSpd, 10, safeDt);
      state.vz = damp(state.vz, steer.dz * targetSpd, 10, safeDt);
      state.x += state.vx * safeDt;
      state.z += state.vz * safeDt;
      state.speed = Math.hypot(state.vx, state.vz);
      state.yaw = dampAngle(state.yaw, Math.atan2(state.vx, state.vz), 12, safeDt);
      resolveEmpriseCollisions(state, ctx.boxes, ctx.cylinders);
      state.groundY = getGroundHeightAt(state.x, state.z, state.y, ctx.terraces);
      state.y = damp(state.y, state.groundY, 16, safeDt);
    }
    state.pose = state.speed > 3.6 ? 'run' : 'walk';
    state.expression = 'alert';
    updateKaelReaction(state, player, safeDt);
    return;
  }

  if (state.mode === 'mount_prep') {
    state.vx = damp(state.vx, 0, 14, safeDt);
    state.vz = damp(state.vz, 0, 14, safeDt);
    state.speed = 0;
    state.pose = 'mount_prep';
    state.expression = 'alert';
    state.yaw = dampAngle(state.yaw, Math.atan2(player.x - state.x, player.z - state.z), 12, safeDt);
    if (state.modeTimer >= state.modeDuration) {
      state.mode = 'mount_jump';
      state.modeTimer = 0;
      state.jumpProgress = 0;
      state.jumpStart = { x: state.x, y: state.y, z: state.z };
      state.jumpEnd = getRightShoulderTarget(player, ctx.shoulderWorldPos);
    }
    updateKaelReaction(state, player, safeDt);
    return;
  }

  if (state.mode === 'mount_jump') {
    const dur = 0.48;
    state.jumpProgress = Math.min(1, state.jumpProgress + safeDt / dur);
    const t = state.jumpProgress;
    const end = getRightShoulderTarget(player, ctx.shoulderWorldPos);
    const arcLift = Math.sin(t * Math.PI) * 0.46;
    state.x = state.jumpStart.x + (end.x - state.jumpStart.x) * t;
    state.z = state.jumpStart.z + (end.z - state.jumpStart.z) * t;
    state.y = state.jumpStart.y + (end.y - state.jumpStart.y) * t + arcLift;
    state.grounded = false;
    state.pose = 'jump';
    state.expression = 'alert';
    state.yaw = dampAngle(state.yaw, player.yaw, 12, safeDt);
    if (t >= 1) {
      state.mode = 'shoulder_sit';
      state.modeTimer = 0;
      state.grounded = true;
      state.justMounted = true;
      state.pose = 'shoulder_sit';
      state.expression = 'curious';
    }
    updateKaelReaction(state, player, safeDt);
    return;
  }

  if (state.mode === 'shoulder_sit') {
    const sPos = getRightShoulderTarget(player, ctx.shoulderWorldPos);
    state.x = sPos.x;
    state.y = sPos.y;
    state.z = sPos.z;
    state.vx = player.vx;
    state.vz = player.vz;
    state.speed = 0;
    state.grounded = true;
    state.yaw = player.yaw;
    // Dynamic shoulder balance leaning subtly into Kael's running acceleration
    const targetLeanX = player.grounded ? Math.min(0.22, player.moveSpeed * 0.025) : -0.14;
    const targetLeanZ = Math.sin(player.gaitPhase) * Math.min(0.1, player.moveSpeed * 0.012);
    state.mountLeanX = damp(state.mountLeanX, targetLeanX, 10, safeDt);
    state.mountLeanZ = damp(state.mountLeanZ, targetLeanZ, 10, safeDt);
    state.pose = 'shoulder_sit';
    state.expression = player.moveSpeed > 4.5 ? 'alert' : state.playerIdleTime > 12 ? 'happy' : 'curious';
    updateKaelReaction(state, player, safeDt);
    return;
  }

  if (state.mode === 'dismount_jump') {
    const dur = 0.44;
    state.jumpProgress = Math.min(1, state.jumpProgress + safeDt / dur);
    const t = state.jumpProgress;
    const targetGround = getGroundHeightAt(state.jumpEnd.x, state.jumpEnd.z, player.y, ctx.terraces);
    const arcLift = Math.sin(t * Math.PI) * 0.34;
    state.x = state.jumpStart.x + (state.jumpEnd.x - state.jumpStart.x) * t;
    state.z = state.jumpStart.z + (state.jumpEnd.z - state.jumpStart.z) * t;
    state.y = state.jumpStart.y + (targetGround - state.jumpStart.y) * t + arcLift;
    state.grounded = false;
    state.pose = 'jump';
    state.expression = 'alert';
    if (t >= 1) {
      state.mode = 'follow';
      state.modeTimer = 0;
      state.y = targetGround;
      state.groundY = targetGround;
      state.grounded = true;
      state.justLanded = true;
      state.justDismounted = true;
      resolveEmpriseCollisions(state, ctx.boxes, ctx.cylinders);
    }
    updateKaelReaction(state, player, safeDt);
    return;
  }

  // Far-away recovery (only if stranded across an enormous gap > 26m, never constant teleporting)
  const dxToKael = player.x - state.x;
  const dzToKael = player.z - state.z;
  const distToKael = Math.hypot(dxToKael, dzToKael);
  if (distToKael > FAR_RECOVER_DIST) {
    const rx = Math.cos(player.yaw);
    const rz = -Math.sin(player.yaw);
    state.x = player.x + rx * 1.3;
    state.z = player.z + rz * 1.3;
    state.y = getGroundHeightAt(state.x, state.z, player.y, ctx.terraces);
    state.vx = 0;
    state.vz = 0;
    state.mode = 'follow';
    state.modeTimer = 0;
  }

  // Compute desired movement target & speed based on current mode
  let targetX = state.x;
  let targetZ = state.z;
  let desiredSpeed = 0;
  let faceTarget = false;
  let faceX = player.x;
  let faceZ = player.z;

  if (state.mode === 'alert' && nearestThreat) {
    state.pose = 'alert_hiss';
    state.expression = 'angry';
    faceTarget = true;
    faceX = nearestThreat.x;
    faceZ = nearestThreat.z;
  } else if (state.mode === 'retreat' && nearestThreat) {
    const awayX = state.x - nearestThreat.x;
    const awayZ = state.z - nearestThreat.z;
    const len = Math.hypot(awayX, awayZ) || 1;
    // Retreat away from danger while biasing safely behind Kael
    targetX = state.x + (awayX / len) * 3.0 + (player.x - state.x) * 0.25;
    targetZ = state.z + (awayZ / len) * 3.0 + (player.z - state.z) * 0.25;
    desiredSpeed = RUN_SPEED * 0.85;
    state.pose = 'run';
    state.expression = 'angry';
  } else if (playerMoving && distToKael > 1.35) {
    // Naturally switch back into lively follow when Kael walks/runs away
    if (
      state.mode === 'sit_idle' ||
      state.mode === 'groom' ||
      state.mode === 'stretch' ||
      state.mode === 'yawn' ||
      state.mode === 'sleep' ||
      state.mode === 'rub' ||
      state.mode === 'affection' ||
      state.mode === 'petted' ||
      state.mode === 'explore'
    ) {
      state.mode = 'follow';
      state.modeTimer = 0;
    }
  }

  if (state.mode === 'follow') {
    const rightX = Math.cos(player.yaw);
    const rightZ = -Math.sin(player.yaw);
    const fwdX = Math.sin(player.yaw);
    const fwdZ = Math.cos(player.yaw);
    targetX = player.x + rightX * state.followSide * 1.12 - fwdX * 0.45;
    targetZ = player.z + rightZ * state.followSide * 1.12 - fwdZ * 0.45;

    const d = Math.hypot(targetX - state.x, targetZ - state.z);
    if (d > SPRINT_CATCHUP_DIST || player.moveSpeed > 4.6) {
      desiredSpeed = Math.min(RUN_SPEED, Math.max(player.moveSpeed * 1.12, RUN_SPEED * 0.82));
    } else if (d > 0.55) {
      desiredSpeed = Math.min(WALK_SPEED * 1.25, d * 2.2 + 0.55);
    } else if (!playerMoving) {
      state.mode = 'sit_idle';
      state.modeTimer = 0;
      state.modeDuration = 3.4 + nextRand(state) * 2.6;
      state.followSide = nextRand(state) < 0.5 ? 1 : -1;
    }
    state.expression = distToKael > 4.5 ? 'alert' : 'curious';
  } else if (state.mode === 'explore') {
    const d = Math.hypot(state.wanderTarget.x - state.x, state.wanderTarget.z - state.z);
    if (d > 0.35 && state.modeTimer < state.modeDuration) {
      targetX = state.wanderTarget.x;
      targetZ = state.wanderTarget.z;
      desiredSpeed = WALK_SPEED * 0.72;
      state.expression = 'curious';
    } else {
      state.mode = 'sit_idle';
      state.modeTimer = 0;
      state.modeDuration = 3.0 + nextRand(state) * 2.0;
    }
  } else if (state.mode === 'rub') {
    // Circle playfully beside Kael's boots brushing cheek & tail
    const ang = state.modeTimer * 1.85;
    targetX = player.x + Math.sin(ang) * 0.62;
    targetZ = player.z + Math.cos(ang) * 0.62;
    desiredSpeed = 0.65;
    faceTarget = true;
    faceX = player.x;
    faceZ = player.z;
    state.pose = 'rub';
    state.expression = 'happy';
    if (state.modeTimer >= state.modeDuration) {
      pickNextIdleBehaviour(state, player, ctx);
    }
  } else if (state.mode === 'affection') {
    faceTarget = true;
    faceX = player.x;
    faceZ = player.z;
    state.pose = 'affection';
    state.expression = 'happy';
    if (state.modeTimer >= state.modeDuration) {
      pickNextIdleBehaviour(state, player, ctx);
    }
  } else if (state.mode === 'petted') {
    faceTarget = true;
    faceX = player.x;
    faceZ = player.z;
    state.pose = 'sit';
    state.expression = 'happy';
    if (state.modeTimer >= state.modeDuration) {
      state.mode = 'sit_idle';
      state.modeTimer = 0;
      state.modeDuration = 3.8;
    }
  } else if (state.mode === 'play') {
    state.pose = 'play';
    state.expression = 'curious';
    if (state.modeTimer >= state.modeDuration) {
      state.mode = 'sit_idle';
      state.modeTimer = 0;
      state.modeDuration = 3.2;
    }
  } else if (state.mode === 'groom') {
    state.pose = 'groom';
    state.expression = 'happy';
    if (state.modeTimer >= state.modeDuration) pickNextIdleBehaviour(state, player, ctx);
  } else if (state.mode === 'stretch') {
    state.pose = 'stretch';
    state.expression = 'happy';
    if (state.modeTimer >= state.modeDuration) pickNextIdleBehaviour(state, player, ctx);
  } else if (state.mode === 'yawn') {
    state.pose = 'yawn';
    state.expression = 'happy';
    if (state.modeTimer >= state.modeDuration) pickNextIdleBehaviour(state, player, ctx);
  } else if (state.mode === 'sleep') {
    state.pose = 'sleep';
    state.expression = 'happy';
    if (state.modeTimer >= state.modeDuration && state.playerIdleTime < 15.0) {
      pickNextIdleBehaviour(state, player, ctx);
    }
  } else if (state.mode === 'sit_idle') {
    faceTarget = distToKael > 1.2 && distToKael < 5.5;
    faceX = player.x;
    faceZ = player.z;
    state.pose = 'sit';
    state.expression = 'curious';
    if (state.modeTimer >= state.modeDuration) {
      pickNextIdleBehaviour(state, player, ctx);
    }
  } else if (state.mode === 'scout_ahead') {
    const fwdX = Math.sin(player.yaw);
    const fwdZ = Math.cos(player.yaw);
    targetX = player.x + fwdX * 2.4;
    targetZ = player.z + fwdZ * 2.4;
    const d = Math.hypot(targetX - state.x, targetZ - state.z);
    if (d > 0.45) {
      desiredSpeed = WALK_SPEED * 1.1;
    } else {
      faceTarget = true;
      faceX = player.x;
      faceZ = player.z;
      state.pose = 'sit';
      if (state.modeTimer > 3.5) state.mode = 'follow';
    }
  }

  // Smooth steering, velocity integration, Kael personal-space separation & obstacle push-out
  if (desiredSpeed > 0.01) {
    const toX = targetX - state.x;
    const toZ = targetZ - state.z;
    const dist = Math.hypot(toX, toZ) || 1;
    const steered = steerAroundObstacles(
      state.x,
      state.y,
      state.z,
      toX / dist,
      toZ / dist,
      ctx.boxes,
      ctx.cylinders
    );
    state.vx = damp(state.vx, steered.dx * desiredSpeed, 7.5, safeDt);
    state.vz = damp(state.vz, steered.dz * desiredSpeed, 7.5, safeDt);
  } else {
    state.vx = damp(state.vx, 0, 9.5, safeDt);
    state.vz = damp(state.vz, 0, 9.5, safeDt);
  }

  state.x += state.vx * safeDt;
  state.z += state.vz * safeDt;

  // Keep comfortable separation from Kael so Emprise never walks through his legs
  const minSep = state.mode === 'rub' ? 0.56 : KAEL_MIN_SEP;
  const kx = state.x - player.x;
  const kz = state.z - player.z;
  const kDist = Math.hypot(kx, kz);
  if (kDist < minSep && kDist > 0.0001) {
    const push = minSep - kDist;
    state.x += (kx / kDist) * push;
    state.z += (kz / kDist) * push;
  }

  resolveEmpriseCollisions(state, ctx.boxes, ctx.cylinders);

  // Smooth vertical ground tracking (gentle hop onto low steps/platforms)
  const targetGroundY = getGroundHeightAt(state.x, state.z, state.y, ctx.terraces);
  state.groundY = targetGroundY;
  if (Math.abs(targetGroundY - state.y) > 0.65) {
    // Soft jump smoothing between stairs/ledges
    state.y = damp(state.y, targetGroundY, 6.5, safeDt);
    state.grounded = false;
  } else {
    state.y = damp(state.y, targetGroundY, 16.0, safeDt);
    state.grounded = true;
  }

  state.speed = Math.hypot(state.vx, state.vz);

  if (state.mode === 'follow' || state.mode === 'explore' || state.mode === 'scout_ahead') {
    if (state.speed > 3.6) state.pose = 'run';
    else if (state.speed > 0.28) state.pose = 'walk';
    else if (state.mode === 'follow') state.pose = 'stand';
  }

  if (faceTarget) {
    const targetYaw = Math.atan2(faceX - state.x, faceZ - state.z);
    state.yaw = dampAngle(state.yaw, targetYaw, 8.5, safeDt);
  } else if (state.speed > 0.24) {
    const moveYaw = Math.atan2(state.vx, state.vz);
    state.yaw = dampAngle(state.yaw, moveYaw, 10.5, safeDt);
  }

  state.mountLeanX = damp(state.mountLeanX, 0, 10, safeDt);
  state.mountLeanZ = damp(state.mountLeanZ, 0, 10, safeDt);

  updateKaelReaction(state, player, safeDt);
}

function updateKaelReaction(
  state: EmpriseCompanionState,
  player: PlayerState,
  dt: number
): void {
  const mounted = state.mode === 'shoulder_sit';
  const affectionate =
    state.mode === 'petted' || state.mode === 'rub' || state.mode === 'affection';
  const closeIdle =
    !mounted &&
    player.moveSpeed < 0.3 &&
    Math.hypot(player.x - state.x, player.z - state.z) < 2.4;

  const targetPet = state.mode === 'petted' ? 1.0 : state.mode === 'affection' ? 0.55 : 0.0;
  const targetLook = affectionate ? 1.0 : closeIdle ? 0.38 : 0.0;

  let yawBias = 0;
  if (affectionate || closeIdle) {
    const toCat = Math.atan2(state.x - player.x, state.z - player.z);
    const rel = normalizeAngle(toCat - player.yaw);
    yawBias = Math.max(-0.55, Math.min(0.55, rel));
  } else if (mounted) {
    yawBias = -0.14; // Subtle fond glance toward right shoulder
  }

  state.kaelReaction.petWeight = damp(state.kaelReaction.petWeight, targetPet, 8.0, dt);
  state.kaelReaction.lookDownWeight = damp(state.kaelReaction.lookDownWeight, targetLook, 6.5, dt);
  state.kaelReaction.headYawBias = damp(state.kaelReaction.headYawBias, yawBias, 6.5, dt);
  state.kaelReaction.shoulderMounted = mounted;
}
