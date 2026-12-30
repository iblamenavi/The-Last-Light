import { BYAKKO_COMBAT_CONFIG } from './combatConfig';
import { applyDamageToEnemy, type CombatEnemy, type CombatEvent, type HeroCombatState } from './combatSystem';
import { damp, dampAngle, getGroundHeightAt, GRAVITY, normalizeAngle } from './physics';
import type { BoxCollider, CylinderCollider, PlayerState, TerraceZone } from './types';
import type { ByakkoExpression, ByakkoPose, ByakkoStage } from './characters/byakkoPoses';

/** Full-sized supernatural white tiger horizontal collision radius (clears >= 2.0m doorways cleanly). */
export const BYAKKO_RADIUS = 0.5;
export const BYAKKO_SCALE = 1.08;
export const BYAKKO_FOLLOW_DIST = 2.65;
export const BYAKKO_FOLLOW_SIDE_OFFSET = 1.45;
export const BYAKKO_WALK_SPEED = 4.35;
export const BYAKKO_RUN_SPEED = 8.4;
export const BYAKKO_ALERT_RANGE = 11.5;
export const BYAKKO_TELEPORT_DIST = 22.0;
export const BYAKKO_SIT_AFTER_IDLE = 9.0;
export const BYAKKO_SLEEP_AFTER_IDLE = 25.0;

export type ByakkoMode =
  | 'follow'
  | 'idle'
  | 'alert'
  | 'resting'
  | 'sleeping'
  | 'roar'
  | 'called'
  | 'engage'
  | 'attack_claw'
  | 'attack_bite'
  | 'attack_pounce'
  | 'coordinated_assault';

export interface ByakkoThreatRef {
  x: number;
  y: number;
  z: number;
  active?: boolean;
}

export interface ByakkoCompanionState {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  yaw: number;
  moveSpeed: number;
  grounded: boolean;
  groundY: number;
  stage: ByakkoStage;
  mode: ByakkoMode;
  pose: ByakkoPose;
  expression: ByakkoExpression;
  playerIdleTimer: number;
  actionTimer: number;
  manualRest: boolean;
  stuckTimer: number;
  justLanded: boolean;
  headLookYaw: number;
  headLookPitch: number;
  // Independent active combat AI state
  clawCooldown: number;
  biteCooldown: number;
  pounceCooldown: number;
  followUpCooldown: number;
  globalAttackCooldown: number;
  attackTimer: number;
  attackDuration: number;
  attackHitApplied: boolean;
  targetEnemyId: string | null;
  assaultDirX: number;
  assaultDirZ: number;
  flankAngleOffset: number;
  isCoordinatedStrike: boolean;
}

export interface ByakkoWorldContext {
  boxes: readonly BoxCollider[];
  cylinders: readonly CylinderCollider[];
  terraces: readonly TerraceZone[];
  threats?: readonly ByakkoThreatRef[];
  combatEnemies?: CombatEnemy[];
  combatEvents?: CombatEvent[];
  playerCombat?: HeroCombatState;
  playerLastHitEnemyId?: string | null;
  playerLastHitAgeSec?: number;
  extraGroundY?: (x: number, currentY: number, z: number) => number | null;
}

export interface ByakkoPromptInfo {
  primaryLabel: 'Call' | 'Greet';
  canRest: boolean;
  resting: boolean;
  canRoar: boolean;
}

export function createInitialByakkoState(
  playerX: number,
  playerY: number,
  playerZ: number,
  playerYaw = Math.PI
): ByakkoCompanionState {
  // Spawn proudly to the right-rear of Laringa at ground level (no shoulder mount!)
  const sideX = Math.cos(playerYaw) * 1.65;
  const sideZ = -Math.sin(playerYaw) * 1.65;
  const backX = -Math.sin(playerYaw) * 1.35;
  const backZ = -Math.cos(playerYaw) * 1.35;
  return {
    x: playerX + sideX + backX,
    y: playerY,
    z: playerZ + sideZ + backZ,
    vx: 0,
    vy: 0,
    vz: 0,
    yaw: playerYaw,
    moveSpeed: 0,
    grounded: true,
    groundY: playerY,
    stage: 'stage1_dormant', // Always locked at Stage 1 until official story progression unlocks later
    mode: 'idle',
    pose: 'idle',
    expression: 'calm',
    playerIdleTimer: 0,
    actionTimer: 0,
    manualRest: false,
    stuckTimer: 0,
    justLanded: false,
    headLookYaw: 0,
    headLookPitch: 0,
    clawCooldown: 0.4,
    biteCooldown: 0.9,
    pounceCooldown: 1.8,
    followUpCooldown: 0,
    globalAttackCooldown: 0.3,
    attackTimer: 0,
    attackDuration: 0,
    attackHitApplied: false,
    targetEnemyId: null,
    assaultDirX: 0,
    assaultDirZ: 1,
    flankAngleOffset: 1.15,
    isCoordinatedStrike: false,
  };
}

/**
 * Simple horizontal push-out against box and cylinder world colliders using Byakko's
 * full tiger radius so he navigates archways and doorways cleanly without clipping into walls.
 */
function resolveByakkoObstacles(
  x: number,
  y: number,
  z: number,
  boxes: readonly BoxCollider[],
  cylinders: readonly CylinderCollider[]
): { x: number; z: number; collided: boolean } {
  let px = x;
  let pz = z;
  let collided = false;
  const r = BYAKKO_RADIUS;
  const tigerHeight = 1.4;

  for (let i = 0; i < boxes.length; i++) {
    const b = boxes[i];
    if (y + tigerHeight < b.minY || y > b.maxY - 0.1) continue;
    const closestX = Math.max(b.minX, Math.min(px, b.maxX));
    const closestZ = Math.max(b.minZ, Math.min(pz, b.maxZ));
    const dx = px - closestX;
    const dz = pz - closestZ;
    const dSq = dx * dx + dz * dz;
    if (dSq < r * r) {
      collided = true;
      if (dSq > 1e-6) {
        const d = Math.sqrt(dSq);
        const push = r - d;
        px += (dx / d) * push;
        pz += (dz / d) * push;
      } else {
        const left = px - b.minX;
        const right = b.maxX - px;
        const back = pz - b.minZ;
        const front = b.maxZ - pz;
        const m = Math.min(left, right, back, front);
        if (m === left) px = b.minX - r;
        else if (m === right) px = b.maxX + r;
        else if (m === back) pz = b.minZ - r;
        else pz = b.maxZ + r;
      }
    }
  }

  for (let i = 0; i < cylinders.length; i++) {
    const c = cylinders[i];
    if (y + tigerHeight < c.minY || y > c.maxY - 0.1) continue;
    const dx = px - c.x;
    const dz = pz - c.z;
    const minDist = r + c.radius;
    const dSq = dx * dx + dz * dz;
    if (dSq < minDist * minDist) {
      collided = true;
      if (dSq > 1e-6) {
        const d = Math.sqrt(dSq);
        const push = minDist - d;
        px += (dx / d) * push;
        pz += (dz / d) * push;
      } else {
        px += minDist;
      }
    }
  }

  return { x: px, z: pz, collided };
}

/** Checks if a short lookahead step would hit an obstacle (used for doorway steering). */
function isStepBlocked(
  x: number,
  y: number,
  z: number,
  dirX: number,
  dirZ: number,
  dist: number,
  boxes: readonly BoxCollider[],
  cylinders: readonly CylinderCollider[]
): boolean {
  const tx = x + dirX * dist;
  const tz = z + dirZ * dist;
  const res = resolveByakkoObstacles(tx, y, tz, boxes, cylinders);
  return res.collided;
}

export function triggerByakkoCall(state: ByakkoCompanionState, player: PlayerState): void {
  state.manualRest = false;
  state.playerIdleTimer = 0;
  const dist = Math.hypot(player.x - state.x, player.z - state.z);
  if (dist < 3.6) {
    state.mode = 'roar';
    state.pose = 'roar';
    state.expression = 'proud';
    state.actionTimer = 1.45;
  } else {
    state.mode = 'called';
    state.expression = 'alert';
    state.actionTimer = 3.0;
  }
}

export function triggerByakkoRestToggle(state: ByakkoCompanionState): void {
  state.manualRest = !state.manualRest;
  state.actionTimer = 0;
  if (state.manualRest) {
    state.mode = 'resting';
    state.pose = 'sit';
    state.expression = 'calm';
    state.vx = 0;
    state.vz = 0;
    state.moveSpeed = 0;
  } else {
    state.mode = 'idle';
    state.pose = 'idle';
    state.expression = 'alert';
    state.playerIdleTimer = 0;
  }
}

export function triggerByakkoRoar(state: ByakkoCompanionState): void {
  state.manualRest = false;
  state.playerIdleTimer = 0;
  state.mode = 'roar';
  state.pose = 'roar';
  state.expression = 'fierce';
  state.actionTimer = 1.85;
  state.vx = 0;
  state.vz = 0;
  state.moveSpeed = 0;
}

/** Synchronized Special Ability strike commanded by Laringa's "Byakko Assault". */
export function triggerByakkoAssault(
  state: ByakkoCompanionState,
  targetX: number,
  targetZ: number,
  targetEnemyId: string | null
): void {
  state.manualRest = false;
  state.playerIdleTimer = 0;
  state.mode = 'coordinated_assault';
  state.pose = 'leap';
  state.expression = 'fierce';
  state.targetEnemyId = targetEnemyId;
  state.isCoordinatedStrike = true;
  state.attackTimer = 0;
  state.attackDuration = 0.56;
  state.attackHitApplied = false;
  const dx = targetX - state.x;
  const dz = targetZ - state.z;
  const d = Math.hypot(dx, dz) || 1;
  state.assaultDirX = dx / d;
  state.assaultDirZ = dz / d;
  state.yaw = Math.atan2(state.assaultDirX, state.assaultDirZ);
  state.actionTimer = 0.56;
  state.globalAttackCooldown = BYAKKO_COMBAT_CONFIG.globalAttackGapSec;
}

export function getByakkoPrompt(state: ByakkoCompanionState, player: PlayerState): ByakkoPromptInfo {
  const dist = Math.hypot(player.x - state.x, player.z - state.z);
  return {
    primaryLabel: dist > 4.2 ? 'Call' : 'Greet',
    canRest: true,
    resting: state.manualRest || state.mode === 'resting' || state.mode === 'sleeping',
    canRoar: state.mode !== 'roar',
  };
}

/**
 * Pure simulation step for Byakko's ground-based tiger companion behavior.
 * Supports following, walking, running, turning, alert prowling, resting, doorway steering,
 * terrain/stair height snapping, and safety teleport rescue. NO shoulder-mounting.
 */
export function stepByakkoCompanion(
  state: ByakkoCompanionState,
  player: PlayerState,
  world: ByakkoWorldContext,
  rawDt: number
): void {
  const dt = Math.min(Math.max(rawDt, 0.001), 0.05);
  state.justLanded = false;

  // Player distance check & safety teleport rescue (e.g., dev teleport or steep cliff skip)
  const dxP = player.x - state.x;
  const dzP = player.z - state.z;
  const distToPlayer = Math.hypot(dxP, dzP);
  const dyP = Math.abs(player.y - state.y);

  if (distToPlayer > BYAKKO_TELEPORT_DIST || dyP > 9.5) {
    const sideX = Math.cos(player.yaw) * BYAKKO_FOLLOW_SIDE_OFFSET;
    const sideZ = -Math.sin(player.yaw) * BYAKKO_FOLLOW_SIDE_OFFSET;
    const backX = -Math.sin(player.yaw) * 1.4;
    const backZ = -Math.cos(player.yaw) * 1.4;
    const resolved = resolveByakkoObstacles(
      player.x + sideX + backX,
      player.y,
      player.z + sideZ + backZ,
      world.boxes,
      world.cylinders
    );
    state.x = resolved.x;
    state.z = resolved.z;
    const eg = world.extraGroundY?.(state.x, player.y, state.z) ?? null;
    const g = eg !== null ? eg : getGroundHeightAt(state.x, state.z, player.y + 1.5, world.terraces);
    state.y = g > -50 ? g : player.y;
    state.groundY = state.y;
    state.vx = 0;
    state.vy = 0;
    state.vz = 0;
    state.grounded = true;
    state.stuckTimer = 0;
    state.yaw = player.yaw;
    state.manualRest = false;
    state.mode = 'idle';
    state.pose = 'idle';
    return;
  }

  // Track player stillness for natural tiger rest/sleep transitions
  const playerMoving = player.moveSpeed > 0.35 || !player.grounded;
  if (playerMoving) {
    state.playerIdleTimer = 0;
    // Wake gracefully if player walks away while manually resting (> 6.5m)
    if (state.manualRest && distToPlayer > 6.5) {
      state.manualRest = false;
    }
  } else {
    state.playerIdleTimer += dt;
  }

  // Tick independent combat cooldowns
  if (state.clawCooldown > 0) state.clawCooldown = Math.max(0, state.clawCooldown - dt);
  if (state.biteCooldown > 0) state.biteCooldown = Math.max(0, state.biteCooldown - dt);
  if (state.pounceCooldown > 0) state.pounceCooldown = Math.max(0, state.pounceCooldown - dt);
  if (state.followUpCooldown > 0) state.followUpCooldown = Math.max(0, state.followUpCooldown - dt);
  if (state.globalAttackCooldown > 0) state.globalAttackCooldown = Math.max(0, state.globalAttackCooldown - dt);

  // =========================================================
  // ACTIVE INDEPENDENT COMBAT AI (claw / bite / pounce / follow-up / Byakko Assault)
  // =========================================================
  const livingEnemies = world.combatEnemies
    ? world.combatEnemies.filter((e) => e.state !== 'dead' && Math.hypot(e.x - player.x, e.z - player.z) <= BYAKKO_COMBAT_CONFIG.aggroRange + 2.5)
    : [];

  if (!state.manualRest && (livingEnemies.length > 0 || state.mode === 'coordinated_assault')) {
    const handled = stepByakkoCombatAI(state, player, livingEnemies, world, dt);
    if (handled) {
      applyByakkoVerticalPhysics(state, player, world.terraces, dt, world.extraGroundY);
      return;
    }
  } else if (
    state.mode === 'engage' ||
    state.mode === 'attack_claw' ||
    state.mode === 'attack_bite' ||
    state.mode === 'attack_pounce' ||
    state.mode === 'coordinated_assault'
  ) {
    state.mode = 'follow';
    state.targetEnemyId = null;
    state.isCoordinatedStrike = false;
  }

  // Locate nearest active threat within alert radius
  let nearestThreat: ByakkoThreatRef | null = null;
  let nearestThreatDist = BYAKKO_ALERT_RANGE;
  if (world.threats) {
    for (let i = 0; i < world.threats.length; i++) {
      const th = world.threats[i];
      if (th.active === false) continue;
      const td = Math.hypot(th.x - state.x, th.z - state.z);
      if (td < nearestThreatDist) {
        nearestThreatDist = td;
        nearestThreat = th;
      }
    }
  }

  // Action timer countdown (roar / call greeting)
  if (state.actionTimer > 0) {
    state.actionTimer = Math.max(0, state.actionTimer - dt);
    if (state.mode === 'roar' && state.actionTimer > 0) {
      state.vx = damp(state.vx, 0, 10, dt);
      state.vz = damp(state.vz, 0, 10, dt);
      state.moveSpeed = Math.hypot(state.vx, state.vz);
      if (nearestThreat) {
        const threatYaw = Math.atan2(nearestThreat.x - state.x, nearestThreat.z - state.z);
        state.yaw = dampAngle(state.yaw, threatYaw, 5.5, dt);
      }
      applyByakkoVerticalPhysics(state, player, world.terraces, dt, world.extraGroundY);
      return;
    }
    if (state.actionTimer === 0 && state.mode === 'roar') {
      state.mode = 'idle';
    }
  }

  // Follow goal offset: slightly behind & to player's right flank so player stays visually unobstructed
  const sideX = Math.cos(player.yaw) * BYAKKO_FOLLOW_SIDE_OFFSET;
  const sideZ = -Math.sin(player.yaw) * BYAKKO_FOLLOW_SIDE_OFFSET;
  const backX = -Math.sin(player.yaw) * 1.45;
  const backZ = -Math.cos(player.yaw) * 1.45;
  const goalX = player.x + sideX + backX;
  const goalZ = player.z + sideZ + backZ;
  const toGoalX = goalX - state.x;
  const toGoalZ = goalZ - state.z;
  const distToGoal = Math.hypot(toGoalX, toGoalZ);

  const shouldFollow =
    !state.manualRest &&
    (state.mode === 'called' || distToGoal > 1.75 || distToPlayer > BYAKKO_FOLLOW_DIST + 0.65);

  if (state.manualRest) {
    state.mode = state.playerIdleTimer > BYAKKO_SLEEP_AFTER_IDLE ? 'sleeping' : 'resting';
    state.pose = state.mode === 'sleeping' ? 'sleep' : 'sit';
    state.expression = 'calm';
    state.vx = damp(state.vx, 0, 10, dt);
    state.vz = damp(state.vz, 0, 10, dt);
    state.moveSpeed = Math.hypot(state.vx, state.vz);
  } else if (shouldFollow) {
    const isCloseCall = state.mode === 'called' && distToGoal < 1.35;
    if (isCloseCall) {
      state.mode = 'idle';
      state.actionTimer = 0;
    } else {
      const targetSpeed =
        state.mode === 'called' || distToGoal > 4.2 || player.moveSpeed > 5.0
          ? BYAKKO_RUN_SPEED
          : distToGoal > 1.15
            ? BYAKKO_WALK_SPEED
            : 0;

      let dirX = toGoalX / Math.max(0.001, distToGoal);
      let dirZ = toGoalZ / Math.max(0.001, distToGoal);

      // Doorway steering: if direct path is blocked, probe angled corridors to thread cleanly through archways
      if (isStepBlocked(state.x, state.y, state.z, dirX, dirZ, 0.9, world.boxes, world.cylinders)) {
        const baseAngle = Math.atan2(dirX, dirZ);
        const probes = [0.65, -0.65, 1.15, -1.15, 1.55, -1.55];
        for (const offset of probes) {
          const a = baseAngle + offset;
          const px = Math.sin(a);
          const pz = Math.cos(a);
          if (!isStepBlocked(state.x, state.y, state.z, px, pz, 0.95, world.boxes, world.cylinders)) {
            dirX = px;
            dirZ = pz;
            break;
          }
        }
      }

      const desiredVx = dirX * targetSpeed;
      const desiredVz = dirZ * targetSpeed;
      state.vx = damp(state.vx, desiredVx, 7.2, dt);
      state.vz = damp(state.vz, desiredVz, 7.2, dt);

      const moveRes = resolveByakkoObstacles(
        state.x + state.vx * dt,
        state.y,
        state.z + state.vz * dt,
        world.boxes,
        world.cylinders
      );
      const actualMoved = Math.hypot(moveRes.x - state.x, moveRes.z - state.z);
      state.x = moveRes.x;
      state.z = moveRes.z;
      state.moveSpeed = actualMoved / dt;

      if (state.moveSpeed > 0.35) {
        const moveYaw = Math.atan2(state.vx, state.vz);
        state.yaw = dampAngle(state.yaw, moveYaw, 8.5, dt);
        state.stuckTimer = 0;
      } else if (distToGoal > 3.2) {
        state.stuckTimer += dt;
        // Rescue gently if wedged behind a tight prop for > 3.5s
        if (state.stuckTimer > 3.5) {
          const safe = resolveByakkoObstacles(goalX, player.y, goalZ, world.boxes, world.cylinders);
          state.x = safe.x;
          state.z = safe.z;
          state.stuckTimer = 0;
        }
      }

      if (state.moveSpeed > 5.0) {
        state.pose = 'run';
        state.expression = nearestThreat ? 'fierce' : 'alert';
      } else if (state.moveSpeed > 0.4) {
        state.pose = nearestThreat ? 'prowl' : 'walk';
        state.expression = nearestThreat ? 'alert' : 'calm';
      } else {
        state.pose = 'idle';
      }
      state.mode = state.mode === 'called' ? 'called' : 'follow';
    }
  } else {
    state.vx = damp(state.vx, 0, 9.0, dt);
    state.vz = damp(state.vz, 0, 9.0, dt);
    state.moveSpeed = Math.hypot(state.vx, state.vz);

    if (nearestThreat) {
      state.mode = 'alert';
      state.pose = 'prowl';
      state.expression = 'alert';
      const threatYaw = Math.atan2(nearestThreat.x - state.x, nearestThreat.z - state.z);
      state.yaw = dampAngle(state.yaw, threatYaw, 4.8, dt);
    } else if (state.playerIdleTimer > BYAKKO_SLEEP_AFTER_IDLE) {
      state.mode = 'sleeping';
      state.pose = 'sleep';
      state.expression = 'calm';
    } else if (state.playerIdleTimer > BYAKKO_SIT_AFTER_IDLE) {
      state.mode = 'resting';
      state.pose = 'sit';
      state.expression = 'calm';
    } else {
      state.mode = 'idle';
      state.pose = 'idle';
      state.expression = 'calm';
      // Gently turn toward the player's facing direction when standing beside them
      if (state.playerIdleTimer > 1.2) {
        state.yaw = dampAngle(state.yaw, player.yaw, 2.2, dt);
      }
    }
  }

  // Soft head look orientation toward nearest threat or player
  if (nearestThreat) {
    const yawToThreat = Math.atan2(nearestThreat.x - state.x, nearestThreat.z - state.z);
    state.headLookYaw = damp(
      state.headLookYaw,
      Math.max(-0.45, Math.min(0.45, normalizeAngle(yawToThreat - state.yaw))),
      6.0,
      dt
    );
    state.headLookPitch = damp(state.headLookPitch, 0.02, 5.0, dt);
  } else {
    const yawToPlayer = Math.atan2(dxP, dzP);
    const lookBias = distToPlayer < 6 ? normalizeAngle(yawToPlayer - state.yaw) : 0;
    state.headLookYaw = damp(state.headLookYaw, Math.max(-0.35, Math.min(0.35, lookBias * 0.45)), 4.0, dt);
    state.headLookPitch = damp(state.headLookPitch, 0, 4.0, dt);
  }

  applyByakkoVerticalPhysics(state, player, world.terraces, dt, world.extraGroundY);
}

/**
 * Pure active combat AI for Byakko: selects targets (favoring player's last hit and enemy windups),
 * approaches along flanking angles (anti-overlap), executes claw/bite/pounce with real hit detection
 * and per-attack cooldowns, and returns cleanly to idle/follow once enemies fall.
 */
function stepByakkoCombatAI(
  state: ByakkoCompanionState,
  player: PlayerState,
  enemies: CombatEnemy[],
  world: ByakkoWorldContext,
  dt: number
): boolean {
  const events = world.combatEvents ?? [];

  // 1) Continue any in-progress attack / pounce / coordinated assault animation
  if (
    state.mode === 'attack_claw' ||
    state.mode === 'attack_bite' ||
    state.mode === 'attack_pounce' ||
    state.mode === 'coordinated_assault'
  ) {
    state.attackTimer += dt;
    const isLeap = state.mode === 'attack_pounce' || state.mode === 'coordinated_assault';
    const hitAt = state.mode === 'attack_claw' ? 0.14 : state.mode === 'attack_bite' ? 0.16 : 0.24;

    if (isLeap && state.attackTimer < 0.28) {
      const spd = state.mode === 'coordinated_assault' ? 14.5 : BYAKKO_COMBAT_CONFIG.pounce.lungeSpeed;
      const res = resolveByakkoObstacles(
        state.x + state.assaultDirX * spd * dt,
        state.y,
        state.z + state.assaultDirZ * spd * dt,
        world.boxes,
        world.cylinders
      );
      state.x = res.x;
      state.z = res.z;
      state.moveSpeed = spd;
    } else {
      state.vx = damp(state.vx, 0, 10, dt);
      state.vz = damp(state.vz, 0, 10, dt);
      state.moveSpeed = 0;
    }

    if (!state.attackHitApplied && state.attackTimer >= hitAt) {
      state.attackHitApplied = true;
      let target = enemies.find((e) => e.id === state.targetEnemyId) ?? null;
      if (!target && enemies.length > 0) {
        let bestD = 3.2;
        for (const e of enemies) {
          const d = Math.hypot(e.x - state.x, e.z - state.z);
          if (d < bestD) {
            bestD = d;
            target = e;
          }
        }
      }

      if (target) {
        const hitDist = Math.hypot(target.x - state.x, target.z - state.z);
        const reach =
          state.mode === 'coordinated_assault'
            ? 3.8
            : state.mode === 'attack_pounce'
              ? 2.85
              : state.mode === 'attack_bite'
                ? BYAKKO_COMBAT_CONFIG.bite.range + 0.55
                : BYAKKO_COMBAT_CONFIG.claw.range + 0.55;

        if (hitDist <= reach + target.radius) {
          const isFollowUp =
            state.followUpCooldown <= 0 &&
            world.playerLastHitEnemyId === target.id &&
            (world.playerLastHitAgeSec ?? 99) <= BYAKKO_COMBAT_CONFIG.followUp.windowAfterPlayerHitSec;

          const dmg =
            state.mode === 'coordinated_assault'
              ? BYAKKO_COMBAT_CONFIG.assaultStrikeDamage
              : state.mode === 'attack_pounce'
                ? BYAKKO_COMBAT_CONFIG.pounce.damage
                : state.mode === 'attack_bite'
                  ? BYAKKO_COMBAT_CONFIG.bite.damage
                  : isFollowUp
                    ? BYAKKO_COMBAT_CONFIG.followUp.damage
                    : BYAKKO_COMBAT_CONFIG.claw.damage;

          if (isFollowUp && state.mode === 'attack_claw') {
            state.followUpCooldown = BYAKKO_COMBAT_CONFIG.followUp.cooldown;
          }

          applyDamageToEnemy(
            target,
            dmg,
            state.x,
            state.z,
            state.mode === 'attack_pounce' || state.mode === 'coordinated_assault' ? 4.4 : 2.1,
            state.mode === 'attack_pounce' || state.mode === 'coordinated_assault' ? 0.85 : 0.2,
            state.mode === 'attack_pounce' || state.mode === 'coordinated_assault',
            state.mode !== 'attack_claw',
            0x4fc3ff,
            events,
            'byakko',
            world.playerCombat
          );
        }
      }
    }

    if (state.attackTimer >= state.attackDuration) {
      state.mode = 'engage';
      state.pose = 'prowl';
      state.expression = 'alert';
      state.isCoordinatedStrike = false;
      state.globalAttackCooldown = BYAKKO_COMBAT_CONFIG.globalAttackGapSec;
    }
    return true;
  }

  if (enemies.length === 0) return false;

  // 2) Smart Target Selection:
  //    a) Enemy actively winding up near Laringa (interrupt opportunity!)
  //    b) Enemy Laringa struck recently (follow-up combo!)
  //    c) Nearest enemy within aggro range
  let chosen: CombatEnemy | null = null;
  let bestScore = -999;

  for (const e of enemies) {
    const dByakko = Math.hypot(e.x - state.x, e.z - state.z);
    if (dByakko > BYAKKO_COMBAT_CONFIG.aggroRange + 1.5) continue;
    let score = 20 - dByakko;
    if (e.state === 'windup') score += 12; // Interrupt priority!
    if (
      world.playerLastHitEnemyId === e.id &&
      (world.playerLastHitAgeSec ?? 99) <= BYAKKO_COMBAT_CONFIG.followUp.windowAfterPlayerHitSec
    ) {
      score += 8.5; // Coordinated follow-up!
    }
    if (e.hasGuard && e.guardHp > 0) score += 4.5; // Help break guarded Ravager!
    if (score > bestScore) {
      bestScore = score;
      chosen = e;
    }
  }

  if (!chosen) return false;
  state.targetEnemyId = chosen.id;

  const dx = chosen.x - state.x;
  const dz = chosen.z - state.z;
  const distToEnemy = Math.hypot(dx, dz);

  // Soft anti-overlap steering so Byakko never stands inside the enemy or blocks Laringa directly
  const fromPlayerX = chosen.x - player.x;
  const fromPlayerZ = chosen.z - player.z;
  const baseAngle = Math.atan2(fromPlayerX, fromPlayerZ) + state.flankAngleOffset;
  const flankDist = Math.max(1.55, chosen.radius + BYAKKO_RADIUS + 0.55);
  const flankX = chosen.x + Math.sin(baseAngle) * flankDist;
  const flankZ = chosen.z + Math.cos(baseAngle) * flankDist;

  // Choose an attack when cooldowns are ready
  if (state.globalAttackCooldown <= 0) {
    if (
      state.pounceCooldown <= 0 &&
      distToEnemy >= BYAKKO_COMBAT_CONFIG.pounce.minRange &&
      distToEnemy <= BYAKKO_COMBAT_CONFIG.pounce.maxRange
    ) {
      state.mode = 'attack_pounce';
      state.pose = 'leap';
      state.expression = 'fierce';
      state.attackTimer = 0;
      state.attackDuration = 0.58;
      state.attackHitApplied = false;
      state.pounceCooldown = BYAKKO_COMBAT_CONFIG.pounce.cooldown;
      state.assaultDirX = dx / Math.max(0.01, distToEnemy);
      state.assaultDirZ = dz / Math.max(0.01, distToEnemy);
      state.yaw = Math.atan2(state.assaultDirX, state.assaultDirZ);
      state.flankAngleOffset = -state.flankAngleOffset; // Alternate flanks cleanly
      return true;
    }

    if (distToEnemy <= BYAKKO_COMBAT_CONFIG.bite.range + chosen.radius && state.biteCooldown <= 0) {
      state.mode = 'attack_bite';
      state.pose = 'ability';
      state.expression = 'fierce';
      state.attackTimer = 0;
      state.attackDuration = BYAKKO_COMBAT_CONFIG.bite.recovery;
      state.attackHitApplied = false;
      state.biteCooldown = BYAKKO_COMBAT_CONFIG.bite.cooldown;
      state.yaw = Math.atan2(dx, dz);
      return true;
    }

    if (distToEnemy <= BYAKKO_COMBAT_CONFIG.claw.range + chosen.radius && state.clawCooldown <= 0) {
      state.mode = 'attack_claw';
      state.pose = 'roar';
      state.expression = 'fierce';
      state.attackTimer = 0;
      state.attackDuration = BYAKKO_COMBAT_CONFIG.claw.recovery;
      state.attackHitApplied = false;
      state.clawCooldown = BYAKKO_COMBAT_CONFIG.claw.cooldown;
      state.yaw = Math.atan2(dx, dz);
      return true;
    }
  }

  // Otherwise prowl/sprint toward flanking position around target
  state.mode = 'engage';
  const toFlankX = flankX - state.x;
  const toFlankZ = flankZ - state.z;
  const distToFlank = Math.hypot(toFlankX, toFlankZ);
  const moveSpd = distToFlank > 2.8 ? BYAKKO_RUN_SPEED : distToFlank > 0.65 ? BYAKKO_WALK_SPEED * 1.15 : 0;

  if (moveSpd > 0.2) {
    let dirX = toFlankX / Math.max(0.01, distToFlank);
    let dirZ = toFlankZ / Math.max(0.01, distToFlank);

    // Keep clear of enemy core body so Byakko curves cleanly around rather than pushing inside
    if (distToEnemy < chosen.radius + BYAKKO_RADIUS + 0.35 && distToEnemy > 0.01) {
      dirX -= (dx / distToEnemy) * 0.9;
      dirZ -= (dz / distToEnemy) * 0.9;
      const nd = Math.hypot(dirX, dirZ) || 1;
      dirX /= nd;
      dirZ /= nd;
    }

    state.vx = damp(state.vx, dirX * moveSpd, 8.0, dt);
    state.vz = damp(state.vz, dirZ * moveSpd, 8.0, dt);
    const res = resolveByakkoObstacles(
      state.x + state.vx * dt,
      state.y,
      state.z + state.vz * dt,
      world.boxes,
      world.cylinders
    );
    state.x = res.x;
    state.z = res.z;
    state.moveSpeed = Math.hypot(state.vx, state.vz);
    state.yaw = dampAngle(state.yaw, Math.atan2(dx, dz), 9.0, dt);
    state.pose = state.moveSpeed > 5.2 ? 'run' : 'prowl';
    state.expression = state.moveSpeed > 5.2 ? 'fierce' : 'alert';
  } else {
    state.vx = damp(state.vx, 0, 9.0, dt);
    state.vz = damp(state.vz, 0, 9.0, dt);
    state.moveSpeed = Math.hypot(state.vx, state.vz);
    state.yaw = dampAngle(state.yaw, Math.atan2(dx, dz), 7.5, dt);
    state.pose = 'prowl';
    state.expression = 'alert';
  }

  return true;
}

function applyByakkoVerticalPhysics(
  state: ByakkoCompanionState,
  player: PlayerState,
  terraces: readonly TerraceZone[],
  dt: number,
  extraGroundY?: (x: number, currentY: number, z: number) => number | null
): void {
  const eg = extraGroundY?.(state.x, Math.max(state.y, player.y), state.z) ?? null;
  const groundAtPos = eg !== null ? eg : getGroundHeightAt(state.x, state.z, Math.max(state.y, player.y) + 0.65, terraces);
  state.groundY = groundAtPos > -50 ? groundAtPos : player.groundY;

  const wasGrounded = state.grounded;
  if (state.grounded && Math.abs(state.y - state.groundY) <= 0.6) {
    state.y = damp(state.y, state.groundY, 16, dt);
    state.vy = 0;
  } else {
    state.grounded = false;
    state.vy -= GRAVITY * dt;
    state.y += state.vy * dt;
    if (state.y <= state.groundY) {
      state.y = state.groundY;
      state.vy = 0;
      state.grounded = true;
      if (!wasGrounded) state.justLanded = true;
    }
  }
}
