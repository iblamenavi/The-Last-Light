import type { CheckpointDef, DeathCause, PlayerLifeState } from './parkourTypes';
import type { PlayerState } from './types';

/**
 * Pure Headless Life-Cycle, Coastal Checkpoint, Fall Tracking & Drowning System
 *
 * Fixes the pre-existing gaps:
 *   - Explicit coastal respawn points (never legacy Vareth SPAWN_POINT)
 *   - Active checkpoint discovery & activation
 *   - Fall apex height tracking, non-lethal landing damage & fatal drops
 *   - Ocean drowning detection with brief grace window
 *   - Clean dying -> respawning sequence with post-respawn invulnerability
 */

export const SAFE_FALL_HEIGHT = 7.0; // meters free-fall before taking damage
export const FATAL_FALL_HEIGHT = 18.5; // meters free-fall causing instant death
export const FALL_DAMAGE_PER_METER = 14; // scaling damage between SAFE and FATAL
export const DROWN_DEPTH_OFFSET = 0.52; // water surface minus actor feet threshold (seaLevel - 0.52)
export const DROWN_GRACE_SECONDS = 0.4; // allows brief wade/jump-out splash before drowning
export const RESPAWN_DURATION = 1.45; // dying screen hold before repositioning
export const RESPAWN_INVULN_DURATION = 2.0; // post-respawn grace shield
export const NOTICE_DURATION = 2.6;

/**
 * Configurable fall & landing-roll parameters per district.
 * DEFAULT_FALL_RULES preserves existing Coastal Opening & Abandoned Village behavior verbatim.
 * SHADOW_FOREST_FALL_RULES is reserved for the future Shadow Forest chapter (not activated globally).
 */
export interface FallRulesConfig {
  safeFallHeight: number;
  fatalFallHeight: number;
  fallDamagePerMeter: number;
  /** Maximum fall height from which a landing roll can trigger mitigation (strictly < fatalFallHeight) */
  rollMaxFallHeight: number;
  /** Damage multiplier applied when landing roll mitigates a non-lethal fall (0..1) */
  rollDamageMultiplier: number;
  allowRollMitigation: boolean;
}

export const DEFAULT_FALL_RULES: Readonly<FallRulesConfig> = {
  safeFallHeight: SAFE_FALL_HEIGHT,
  fatalFallHeight: FATAL_FALL_HEIGHT,
  fallDamagePerMeter: FALL_DAMAGE_PER_METER,
  rollMaxFallHeight: 18.4,
  rollDamageMultiplier: 0.6,
  allowRollMitigation: true,
};

export const SHADOW_FOREST_FALL_RULES: Readonly<FallRulesConfig> = {
  safeFallHeight: 5.5,
  fatalFallHeight: 12.0,
  fallDamagePerMeter: 18,
  rollMaxFallHeight: 8.5,
  rollDamageMultiplier: 0.72,
  allowRollMitigation: true,
};

export interface LifeStepEvents {
  activatedCheckpoint: CheckpointDef | null;
  fallDamage: number;
  died: boolean;
  deathCause: DeathCause;
  respawned: boolean;
}

export function createInitialLifeState(initialSpawn: {
  id?: string;
  x: number;
  y: number;
  z: number;
  yaw: number;
}): PlayerLifeState {
  const id = initialSpawn.id ?? 'cp_landing';
  return {
    status: 'alive',
    causeOfDeath: null,
    respawnTimer: 0,
    invulnTimer: 0,
    activeCheckpointId: id,
    respawnX: initialSpawn.x,
    respawnY: initialSpawn.y,
    respawnZ: initialSpawn.z,
    respawnYaw: initialSpawn.yaw,
    lastSafeX: initialSpawn.x,
    lastSafeY: initialSpawn.y,
    lastSafeZ: initialSpawn.z,
    lastSafeYaw: initialSpawn.yaw,
    unlockedCheckpoints: [id],
    isAirborne: false,
    fallApexY: initialSpawn.y,
    lastFallDistance: 0,
    submergedTimer: 0,
    deathCount: 0,
    noticeText: null,
    noticeTimer: 0,
  };
}

export function getActiveRespawnPoint(life: PlayerLifeState): {
  x: number;
  y: number;
  z: number;
  yaw: number;
} {
  return {
    x: life.respawnX,
    y: life.respawnY,
    z: life.respawnZ,
    yaw: life.respawnYaw,
  };
}

export function setActiveCheckpoint(
  life: PlayerLifeState,
  cp: CheckpointDef,
  announce = true
): boolean {
  const newlyUnlocked = !life.unlockedCheckpoints.includes(cp.id);
  if (newlyUnlocked) {
    life.unlockedCheckpoints.push(cp.id);
  }
  const changed = life.activeCheckpointId !== cp.id;
  life.activeCheckpointId = cp.id;
  life.respawnX = cp.x;
  life.respawnY = cp.y;
  life.respawnZ = cp.z;
  life.respawnYaw = cp.yaw;

  if (announce && (newlyUnlocked || changed)) {
    life.noticeText = newlyUnlocked
      ? `Checkpoint Discovered: ${cp.name}`
      : `Checkpoint Active: ${cp.name}`;
    life.noticeTimer = NOTICE_DURATION;
    return true;
  }
  return false;
}

export function triggerPlayerDeath(
  life: PlayerLifeState,
  cause: Exclude<DeathCause, null>,
  customMessage?: string
): boolean {
  if (life.status !== 'alive') return false;
  life.status = 'dying';
  life.causeOfDeath = cause;
  life.respawnTimer = RESPAWN_DURATION;
  life.submergedTimer = 0;
  life.isAirborne = false;
  life.deathCount += 1;

  if (customMessage) {
    life.noticeText = customMessage;
  } else if (cause === 'drowning') {
    life.noticeText = 'Claimed by the Abyssal Sea';
  } else if (cause === 'fall') {
    life.noticeText = 'Fell to Your Death';
  } else if (cause === 'abyss') {
    life.noticeText = 'Lost Below the Cliffs';
  } else {
    life.noticeText = 'Defeated';
  }
  life.noticeTimer = RESPAWN_DURATION + 0.9;
  return true;
}

export function resetPlayerToPoint(
  player: PlayerState,
  life: PlayerLifeState,
  point: { x: number; y: number; z: number; yaw: number }
): void {
  player.x = point.x;
  player.y = point.y;
  player.z = point.z;
  player.vx = 0;
  player.vy = 0;
  player.vz = 0;
  player.yaw = point.yaw;
  player.groundY = point.y;
  player.grounded = true;
  player.wasGrounded = true;
  player.coyoteTimer = 0.11;
  player.jumpBufferTimer = 0;
  player.landTimer = 0;
  player.locomotion = 'idle';
  player.moveSpeed = 0;

  life.status = 'alive';
  life.causeOfDeath = null;
  life.respawnTimer = 0;
  life.invulnTimer = RESPAWN_INVULN_DURATION;
  life.isAirborne = false;
  life.fallApexY = point.y;
  life.lastFallDistance = 0;
  life.submergedTimer = 0;
  life.lastSafeX = point.x;
  life.lastSafeY = point.y;
  life.lastSafeZ = point.z;
  life.lastSafeYaw = point.yaw;
}

/**
 * Evaluates fall damage upon landing using tracked apex Y.
 */
export function computeFallDamage(
  fallDistance: number,
  rules: Readonly<FallRulesConfig> = DEFAULT_FALL_RULES
): {
  damage: number;
  fatal: boolean;
} {
  if (fallDistance < rules.safeFallHeight) {
    return { damage: 0, fatal: false };
  }
  if (fallDistance >= rules.fatalFallHeight) {
    return { damage: 9999, fatal: true };
  }
  const excess = fallDistance - rules.safeFallHeight;
  return {
    damage: Math.max(5, Math.round(excess * rules.fallDamagePerMeter)),
    fatal: false,
  };
}

export function stepPlayerLifeCycle(
  life: PlayerLifeState,
  player: PlayerState,
  dt: number,
  options: {
    seaLevel: number;
    checkpoints: readonly CheckpointDef[];
    justLanded: boolean;
    fellBelowFailsafe: boolean;
    /** Optional terrain height at actor XZ to distinguish shallow wet sand from deep ocean */
    terrainHeightAt?: (x: number, z: number) => number;
    /** True while god-mode / no-fall dev override is active */
    godMode?: boolean;
    /** Current combat HP (0 triggers combat death if not already dying) */
    currentHp?: number;
    /** Callback invoked when non-lethal fall damage should reduce hero HP */
    onFallDamage?: (amount: number) => void;
    /** Callback invoked when respawn finishes to refill HP & clear combat/parkour state */
    onRespawnComplete?: () => void;
    /** Optional per-district fall rules (defaults to unchanged DEFAULT_FALL_RULES) */
    fallRules?: Readonly<FallRulesConfig>;
  }
): LifeStepEvents {
  const events: LifeStepEvents = {
    activatedCheckpoint: null,
    fallDamage: 0,
    died: false,
    deathCause: null,
    respawned: false,
  };

  if (life.noticeTimer > 0) {
    life.noticeTimer = Math.max(0, life.noticeTimer - dt);
    if (life.noticeTimer === 0 && life.status === 'alive') {
      life.noticeText = null;
    }
  }

  if (life.invulnTimer > 0) {
    life.invulnTimer = Math.max(0, life.invulnTimer - dt);
  }

  // Handle active dying / respawning sequence
  if (life.status === 'dying' || life.status === 'respawning') {
    life.respawnTimer = Math.max(0, life.respawnTimer - dt);
    if (life.respawnTimer <= 0) {
      resetPlayerToPoint(player, life, getActiveRespawnPoint(life));
      options.onRespawnComplete?.();
      events.respawned = true;
    }
    return events;
  }

  // 1. Check combat HP depletion (when fatal combat death enabled)
  if (!options.godMode && options.currentHp !== undefined && options.currentHp <= 0) {
    if (triggerPlayerDeath(life, 'combat')) {
      events.died = true;
      events.deathCause = 'combat';
      return events;
    }
  }

  // 2. Check abyss failsafe triggered by physics step
  if (!options.godMode && options.fellBelowFailsafe) {
    if (triggerPlayerDeath(life, 'abyss')) {
      events.died = true;
      events.deathCause = 'abyss';
      return events;
    }
  }

  // 3. Fall apex tracking & landing damage
  if (!player.grounded) {
    if (!life.isAirborne) {
      life.isAirborne = true;
      life.fallApexY = player.y;
    } else if (player.y > life.fallApexY) {
      life.fallApexY = player.y;
    }
  } else {
    if (options.justLanded && life.isAirborne) {
      const fallDist = Math.max(0, life.fallApexY - player.y);
      life.lastFallDistance = fallDist;
      if (!options.godMode && life.invulnTimer <= 0) {
        const res = computeFallDamage(fallDist, options.fallRules ?? DEFAULT_FALL_RULES);
        if (res.fatal) {
          if (triggerPlayerDeath(life, 'fall')) {
            events.died = true;
            events.deathCause = 'fall';
            return events;
          }
        } else if (res.damage > 0) {
          events.fallDamage = res.damage;
          options.onFallDamage?.(res.damage);
          if (options.currentHp !== undefined && options.currentHp - res.damage <= 0) {
            if (triggerPlayerDeath(life, 'fall')) {
              events.died = true;
              events.deathCause = 'fall';
              return events;
            }
          }
        }
      }
    }
    life.isAirborne = false;
    life.fallApexY = player.y;
  }

  // 4. Ocean drowning detection (feet submerged deeply below seaLevel in deep sea)
  const drownThresholdY = options.seaLevel - DROWN_DEPTH_OFFSET;
  const terrainY = options.terrainHeightAt ? options.terrainHeightAt(player.x, player.z) : player.y;
  const inDeepWater = player.y <= drownThresholdY + 0.08 && terrainY < options.seaLevel - 0.3;
  if (!options.godMode && inDeepWater) {
    life.submergedTimer += dt;
    if (life.submergedTimer >= DROWN_GRACE_SECONDS) {
      if (triggerPlayerDeath(life, 'drowning')) {
        events.died = true;
        events.deathCause = 'drowning';
        return events;
      }
    }
  } else {
    life.submergedTimer = Math.max(0, life.submergedTimer - dt * 2.0);
  }

  // 5. Track last safe dry ground (for recovery or future rescue prompts)
  if (player.grounded && !inDeepWater && player.y > options.seaLevel + 0.35) {
    life.lastSafeX = player.x;
    life.lastSafeY = player.y;
    life.lastSafeZ = player.z;
    life.lastSafeYaw = player.yaw;
  }

  // 6. Activate nearest coastal checkpoint when grounded inside its radius
  if (player.grounded && !inDeepWater) {
    for (let i = 0; i < options.checkpoints.length; i++) {
      const cp = options.checkpoints[i];
      const distXZ = Math.hypot(player.x - cp.x, player.z - cp.z);
      const distY = Math.abs(player.y - cp.y);
      if (distXZ <= cp.activationRadius && distY <= 3.0) {
        if (life.activeCheckpointId !== cp.id) {
          setActiveCheckpoint(life, cp, true);
          events.activatedCheckpoint = cp;
        }
        break;
      }
    }
  }

  return events;
}
