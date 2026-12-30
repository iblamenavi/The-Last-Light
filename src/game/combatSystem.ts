import type { PlayableHeroId } from './characters/heroController';
import {
  BLOCK_PARRY_CONFIG,
  COMBAT_INPUT_CONFIG,
  COMBAT_TIME_DILATION_CONFIG,
  HERO_CLEAVE_CONFIGS,
  HERO_COMBAT_PROFILES,
  HERO_FINISHER_CONFIGS,
  type AbilitySlotConfig,
  type ChargeTierConfig,
  type CombatAbilitySlot,
  type ComboStepConfig,
  type HeroCleaveConfig,
  type HeroCombatProfile,
  type HeroFinisherConfig,
} from './combatConfig';
import { normalizeAngle } from './physics';
import type { PlayerState } from './types';

export type ActiveActionKind = 'none' | 'combo' | 'charge_heavy' | 'ability' | 'dodge' | 'block' | 'cleave' | 'finisher';

export interface SharedCombatTimeScaleState {
  scale: number;
  remainingSec: number;
  source: 'none' | 'parry' | 'finisher' | 'ability' | 'authority';
  version: number;
  readonly owner: 'host_server';
}

export interface FinisherEligibilityResult {
  eligible: boolean;
  reason?: 'dead' | 'out_of_range' | 'bad_facing' | 'player_busy' | 'player_stunned' | 'enemy_not_vulnerable';
  distance: number;
  angle: number;
}

export interface CombatEnemy {
  id: string;
  name: string;
  archetype: 'husk' | 'striker' | 'ravager';
  x: number;
  y: number;
  z: number;
  homeX: number;
  homeZ: number;
  yaw: number;
  radius: number;
  hp: number;
  maxHp: number;
  speed: number;
  attackDamage: number;
  attackRange: number;
  attackCooldown: number;
  attackTimer: number;
  state: 'idle' | 'chase' | 'windup' | 'attack' | 'stagger' | 'bound' | 'dead';
  stateTimer: number;
  windupDuration: number;
  hitApplied: boolean;
  stunTimer: number;
  hitFlashTimer: number;
  vx: number;
  vz: number;
  hasGuard: boolean;
  guardHp: number;
  maxGuardHp: number;
  exposedTimer: number; // Bonus damage window after guard break / Byakko pounce
  respawnTimer: number;
}

export interface CombatProjectile {
  id: number;
  ownerHero: PlayableHeroId;
  x: number;
  y: number;
  z: number;
  vx: number;
  vz: number;
  radius: number;
  aoeRadius: number;
  damage: number;
  knockback: number;
  stunDuration: number;
  pullsEnemies: boolean;
  breaksWeakness: boolean;
  life: number;
  color: number;
  kind: 'void' | 'spirit';
}

export interface CombatVortex {
  id: number;
  x: number;
  y: number;
  z: number;
  radius: number;
  pullStrength: number;
  tickDamage: number;
  tickTimer: number;
  life: number;
  maxLife: number;
  color: number;
}

export type CombatEventKind =
  | 'melee_swing'
  | 'heavy_release'
  | 'ability_cast'
  | 'dodge'
  | 'hit'
  | 'heal'
  | 'shield'
  | 'interrupt'
  | 'weakness_break'
  | 'player_hurt'
  | 'player_died'
  | 'enemy_telegraph'
  | 'enemy_defeated'
  | 'charge_tier'
  | 'byakko_command'
  | 'ultimate_start'
  | 'block_start'
  | 'block_end'
  | 'block_hit'
  | 'parry_success'
  | 'parry_fail'
  | 'counter_ready'
  | 'cleave_swing'
  | 'finisher_start'
  | 'finisher_execute'
  | 'finisher_rejected'
  | 'time_dilation_start'
  | 'time_dilation_end';

export interface CombatEvent {
  kind: CombatEventKind;
  x: number;
  y: number;
  z: number;
  yaw?: number;
  value?: number;
  color?: number;
  secondaryColor?: number;
  radius?: number;
  heroId?: PlayableHeroId;
  abilityId?: string;
  label?: string;
  enemyId?: string;
  chargeLevel?: number;
}

export interface HeroCombatState {
  heroId: PlayableHeroId;
  hp: number;
  maxHp: number;
  shield: number;
  shieldTimer: number;
  energy: number;
  maxEnergy: number;
  ultimate: number;
  maxUltimate: number;
  cooldowns: Record<CombatAbilitySlot, number>;
  comboIndex: number;
  comboResetTimer: number;
  // Tap-vs-hold state
  attackHeld: boolean;
  holdElapsedSec: number;
  isCharging: boolean;
  chargeLevel: 0 | 1 | 2 | 3;
  // Input buffer for snappy combos
  bufferedTapTimer: number;
  // Current active action
  activeKind: ActiveActionKind;
  activeAbilitySlot: CombatAbilitySlot | null;
  activeActionId: string;
  activeColor: number;
  activeDuration: number;
  activeTimer: number;
  activeHitAt: number;
  activeHitApplied: boolean;
  activeComboCfg: ComboStepConfig | null;
  activeChargeCfg: ChargeTierConfig | null;
  activeAbilityCfg: AbilitySlotConfig | null;
  // Defensive / status states
  dodgeDirX: number;
  dodgeDirZ: number;
  dodgeSpeed: number;
  iFrameTimer: number;
  hitStunTimer: number;
  hitFlashTimer: number;
  ultimateFormTimer: number; // Laringa temporary Abyssal Avatar transformation
  // Coordination metadata for Byakko
  lastHitEnemyId: string | null;
  lastHitAgeSec: number;
  hitstopTimer: number;
  // SF-3 Block & Timed Parry
  blockActive: boolean;
  parryWindowTimer: number;
  parryAttemptUnresolved: boolean;
  parryRecoveryTimer: number;
  counterWindowTimer: number;
  // SF-3 Cleave multi-target sweep deduplication
  activeCleaveCfg: HeroCleaveConfig | null;
  activeHitEnemyIds: string[];
  activeCounterStrike: boolean;
  // SF-3 Contextual Finisher
  activeFinisherCfg: HeroFinisherConfig | null;
  finisherTargetEnemyId: string | null;
  // SF-3 Shared Authoritative Combat Time Dilation (multiplayer-ready)
  timeScale: SharedCombatTimeScaleState;
  /** Pure local-only visual pulse (never alters simulation dt or gameplay outcomes) */
  visualSlowMoPulse: number;
  // Encounter tracking
  enemiesDefeatedTotal: number;
}

export interface CombatWorldState {
  enemies: CombatEnemy[];
  projectiles: CombatProjectile[];
  vortices: CombatVortex[];
  nextId: number;
}

export function createInitialCombatState(heroId: PlayableHeroId): HeroCombatState {
  const profile = HERO_COMBAT_PROFILES[heroId];
  return {
    heroId,
    hp: profile.maxHp,
    maxHp: profile.maxHp,
    shield: 0,
    shieldTimer: 0,
    energy: profile.maxEnergy,
    maxEnergy: profile.maxEnergy,
    ultimate: 35, // Start slightly charged so players can feel meter growth quickly
    maxUltimate: profile.maxUltimate,
    cooldowns: { dodge: 0, skill1: 0, skill2: 0, special: 0, ultimate: 0 },
    comboIndex: 0,
    comboResetTimer: 0,
    attackHeld: false,
    holdElapsedSec: 0,
    isCharging: false,
    chargeLevel: 0,
    bufferedTapTimer: 0,
    activeKind: 'none',
    activeAbilitySlot: null,
    activeActionId: '',
    activeColor: 0xff8c2b,
    activeDuration: 0,
    activeTimer: 0,
    activeHitAt: 0,
    activeHitApplied: false,
    activeComboCfg: null,
    activeChargeCfg: null,
    activeAbilityCfg: null,
    dodgeDirX: 0,
    dodgeDirZ: -1,
    dodgeSpeed: 0,
    iFrameTimer: 0,
    hitStunTimer: 0,
    hitFlashTimer: 0,
    ultimateFormTimer: 0,
    lastHitEnemyId: null,
    lastHitAgeSec: 99,
    hitstopTimer: 0,
    blockActive: false,
    parryWindowTimer: 0,
    parryAttemptUnresolved: false,
    parryRecoveryTimer: 0,
    counterWindowTimer: 0,
    activeCleaveCfg: null,
    activeHitEnemyIds: [],
    activeCounterStrike: false,
    activeFinisherCfg: null,
    finisherTargetEnemyId: null,
    timeScale: {
      scale: 1.0,
      remainingSec: 0,
      source: 'none',
      version: 0,
      owner: 'host_server',
    },
    visualSlowMoPulse: 0,
    enemiesDefeatedTotal: 0,
  };
}

/** Switches combat profile cleanly when the Dev-Only Hero Switcher swaps heroes. */
export function switchCombatHero(state: HeroCombatState, heroId: PlayableHeroId): void {
  const fresh = createInitialCombatState(heroId);
  // Preserve ultimate charge percentage across dev tests so user can immediately test ultimates
  fresh.ultimate = Math.max(fresh.ultimate, state.ultimate);
  Object.assign(state, fresh);
}

export function getHeroProfile(state: HeroCombatState): HeroCombatProfile {
  return HERO_COMBAT_PROFILES[state.heroId];
}

/**
 * Spawns a crisp, readable 3-enemy encounter right across the Ruined Courtyard
 * north of the player spawn (z = -0.8..-4.2), leaving clean room to dodge & fight.
 */
export function createCourtyardEncounter(): CombatEnemy[] {
  return [
    {
      id: 'cy_husk_w',
      name: 'Ashen Husk',
      archetype: 'husk',
      x: -2.9,
      y: 0,
      z: -1.6,
      homeX: -2.9,
      homeZ: -1.6,
      yaw: 0.25,
      radius: 0.56,
      hp: 210,
      maxHp: 210,
      speed: 2.35,
      attackDamage: 18,
      attackRange: 2.15,
      attackCooldown: 2.15,
      attackTimer: 0.9,
      state: 'idle',
      stateTimer: 0,
      windupDuration: 0.68,
      hitApplied: false,
      stunTimer: 0,
      hitFlashTimer: 0,
      vx: 0,
      vz: 0,
      hasGuard: false,
      guardHp: 0,
      maxGuardHp: 0,
      exposedTimer: 0,
      respawnTimer: 0,
    },
    {
      id: 'cy_striker_e',
      name: 'Ember Striker',
      archetype: 'striker',
      x: 2.95,
      y: 0,
      z: -1.4,
      homeX: 2.95,
      homeZ: -1.4,
      yaw: -0.25,
      radius: 0.54,
      hp: 195,
      maxHp: 195,
      speed: 2.95,
      attackDamage: 22,
      attackRange: 2.25,
      attackCooldown: 1.95,
      attackTimer: 1.35,
      state: 'idle',
      stateTimer: 0,
      windupDuration: 0.62,
      hitApplied: false,
      stunTimer: 0,
      hitFlashTimer: 0,
      vx: 0,
      vz: 0,
      hasGuard: false,
      guardHp: 0,
      maxGuardHp: 0,
      exposedTimer: 0,
      respawnTimer: 0,
    },
    {
      id: 'cy_ravager_c',
      name: 'Hollow Ravager',
      archetype: 'ravager',
      x: 0.0,
      y: 0,
      z: -4.1,
      homeX: 0.0,
      homeZ: -4.1,
      yaw: 0,
      radius: 0.72,
      hp: 380,
      maxHp: 380,
      speed: 1.95,
      attackDamage: 30,
      attackRange: 2.75,
      attackCooldown: 2.65,
      attackTimer: 1.8,
      state: 'idle',
      stateTimer: 0,
      windupDuration: 0.85,
      hitApplied: false,
      stunTimer: 0,
      hitFlashTimer: 0,
      vx: 0,
      vz: 0,
      hasGuard: true,
      guardHp: 100,
      maxGuardHp: 100,
      exposedTimer: 0,
      respawnTimer: 0,
    },
  ];
}

export function createSouthGatehouseEncounter(): CombatEnemy[] {
  return [
    {
      id: 'sg_arbalest_w',
      name: 'Gatehouse Arbalest',
      archetype: 'striker',
      x: -14.0,
      y: 0,
      z: 52.0,
      homeX: -14.0,
      homeZ: 52.0,
      yaw: Math.PI * 0.25,
      radius: 0.52,
      hp: 210,
      maxHp: 210,
      speed: 3.1,
      attackDamage: 24,
      attackRange: 2.35,
      attackCooldown: 1.85,
      attackTimer: 1.1,
      state: 'idle',
      stateTimer: 0,
      windupDuration: 0.58,
      hitApplied: false,
      stunTimer: 0,
      hitFlashTimer: 0,
      vx: 0,
      vz: 0,
      hasGuard: false,
      guardHp: 0,
      maxGuardHp: 0,
      exposedTimer: 0,
      respawnTimer: 0,
    },
    {
      id: 'sg_sentinel_e',
      name: 'Corrupted Gate-Sentinel',
      archetype: 'ravager',
      x: 28.0,
      y: 0,
      z: 62.0,
      homeX: 28.0,
      homeZ: 62.0,
      yaw: -Math.PI * 0.5,
      radius: 0.74,
      hp: 420,
      maxHp: 420,
      speed: 1.85,
      attackDamage: 32,
      attackRange: 2.8,
      attackCooldown: 2.55,
      attackTimer: 1.6,
      state: 'idle',
      stateTimer: 0,
      windupDuration: 0.88,
      hitApplied: false,
      stunTimer: 0,
      hitFlashTimer: 0,
      vx: 0,
      vz: 0,
      hasGuard: true,
      guardHp: 120,
      maxGuardHp: 120,
      exposedTimer: 0,
      respawnTimer: 0,
    },
    {
      id: 'sg_stalker_s',
      name: 'Ash-Bound Stalker',
      archetype: 'striker',
      x: -18.0,
      y: 0,
      z: 84.0,
      homeX: -18.0,
      homeZ: 84.0,
      yaw: 0.15,
      radius: 0.54,
      hp: 230,
      maxHp: 230,
      speed: 3.35,
      attackDamage: 25,
      attackRange: 2.25,
      attackCooldown: 1.75,
      attackTimer: 0.95,
      state: 'idle',
      stateTimer: 0,
      windupDuration: 0.56,
      hitApplied: false,
      stunTimer: 0,
      hitFlashTimer: 0,
      vx: 0,
      vz: 0,
      hasGuard: false,
      guardHp: 0,
      maxGuardHp: 0,
      exposedTimer: 0,
      respawnTimer: 0,
    },
  ];
}

export function createInitialCombatWorld(): CombatWorldState {
  return {
    enemies: [...createCourtyardEncounter(), ...createSouthGatehouseEncounter()],
    projectiles: [],
    vortices: [],
    nextId: 1,
  };
}

export function respawnCourtyardEncounter(world: CombatWorldState): void {
  world.enemies = [...createCourtyardEncounter(), ...createSouthGatehouseEncounter()];
  world.projectiles = [];
  world.vortices = [];
}

/**
 * Tap-vs-Hold Primary Attack press handler.
 * Does NOT fire immediately — waits until release (< threshold = tap combo)
 * or hold crossing threshold (>= threshold = starts charging heavy attack).
 */
export function pressPrimaryAttack(state: HeroCombatState): void {
  state.attackHeld = true;
  state.holdElapsedSec = 0;
  state.isCharging = false;
  state.chargeLevel = 0;
}

/** Cancels any active charge (e.g., pointer cancelled or player hit). */
export function cancelAttackCharge(state: HeroCombatState): void {
  state.attackHeld = false;
  state.holdElapsedSec = 0;
  state.isCharging = false;
  state.chargeLevel = 0;
}

/**
 * Releases the primary Attack button:
 * - Short tap (< tapHoldThresholdSec) => normal combo chain attack (or buffered!).
 * - Held charge (>= tapHoldThresholdSec) => charged heavy attack at reached tier!
 */
export function releasePrimaryAttack(
  state: HeroCombatState,
  player: PlayerState,
  world: CombatWorldState,
  events: CombatEvent[]
): boolean {
  const wasHeld = state.attackHeld;
  const wasCharging = state.isCharging;
  const reachedLevel = state.chargeLevel;
  const heldSec = state.holdElapsedSec;

  state.attackHeld = false;
  state.holdElapsedSec = 0;
  state.isCharging = false;
  state.chargeLevel = 0;

  if (!wasHeld) return false;
  if (state.hitStunTimer > 0) return false;

  if (wasCharging && reachedLevel > 0) {
    return executeHeavyAttack(state, reachedLevel as 1 | 2 | 3, player, world, events);
  }

  // Accidental hold protection: only execute normal combo when under threshold
  if (heldSec < COMBAT_INPUT_CONFIG.tapHoldThresholdSec || !wasCharging) {
    return tryExecuteNormalCombo(state, player, world, events);
  }
  return false;
}

function canStartAction(state: HeroCombatState): boolean {
  if (state.hitStunTimer > 0 || state.parryRecoveryTimer > 0) return false;
  if (state.activeKind === 'none' || state.activeKind === 'block') return true;
  // Allow snappy cancel out of late recovery frames of a normal combo or cleave
  if (
    (state.activeKind === 'combo' || state.activeKind === 'cleave') &&
    state.activeHitApplied &&
    state.activeTimer >= state.activeDuration * 0.62
  ) {
    return true;
  }
  return false;
}

function tryExecuteNormalCombo(
  state: HeroCombatState,
  player: PlayerState,
  world: CombatWorldState,
  events: CombatEvent[]
): boolean {
  // Pressing J/attack during parry counter window triggers the hero's signature Counter Cleave!
  if (state.counterWindowTimer > 0 && canStartAction(state)) {
    return triggerCleaveAttack(state, player, world, events);
  }
  if (!canStartAction(state)) {
    state.bufferedTapTimer = COMBAT_INPUT_CONFIG.inputBufferSec;
    return false;
  }
  if (state.blockActive) {
    state.blockActive = false;
    state.parryWindowTimer = 0;
    state.parryAttemptUnresolved = false;
  }

  const profile = getHeroProfile(state);
  const step = profile.comboChain[state.comboIndex % profile.comboChain.length];
  state.comboIndex = (state.comboIndex + 1) % profile.comboChain.length;
  state.comboResetTimer = COMBAT_INPUT_CONFIG.comboResetWindowSec + step.windup + step.active + step.recovery;

  // Soft target facing assist toward closest enemy in front/nearby for mobile feel
  autoFaceNearestEnemy(player, world.enemies, step.isProjectile ? 10.5 : 4.2);

  state.activeKind = 'combo';
  state.activeAbilitySlot = null;
  state.activeActionId = step.id;
  state.activeColor = step.color;
  state.activeDuration = step.windup + step.active + step.recovery;
  state.activeTimer = 0;
  state.activeHitAt = step.windup;
  state.activeHitApplied = false;
  state.activeComboCfg = step;
  state.activeChargeCfg = null;
  state.activeAbilityCfg = null;

  if (step.lungeSpeed > 0) {
    player.vx = Math.sin(player.yaw) * step.lungeSpeed;
    player.vz = Math.cos(player.yaw) * step.lungeSpeed;
  }

  events.push({
    kind: 'melee_swing',
    x: player.x,
    y: player.y + 1.15,
    z: player.z,
    yaw: player.yaw,
    color: step.color,
    radius: step.range,
    heroId: state.heroId,
    abilityId: step.id,
  });
  return true;
}

function executeHeavyAttack(
  state: HeroCombatState,
  level: 1 | 2 | 3,
  player: PlayerState,
  world: CombatWorldState,
  events: CombatEvent[]
): boolean {
  const profile = getHeroProfile(state);
  const tier = profile.chargeTiers[level - 1];
  autoFaceNearestEnemy(player, world.enemies, tier.range + 2.5);

  state.activeKind = 'charge_heavy';
  state.activeAbilitySlot = null;
  state.activeActionId = `heavy_t${level}`;
  state.activeColor = tier.color;
  state.activeDuration = 0.56 + level * 0.06;
  state.activeTimer = 0;
  state.activeHitAt = 0.12;
  state.activeHitApplied = false;
  state.activeComboCfg = null;
  state.activeChargeCfg = tier;
  state.activeAbilityCfg = null;
  state.comboIndex = 0;

  if (state.heroId === 'laringa') {
    player.vx = Math.sin(player.yaw) * (4.0 + level * 1.6);
    player.vz = Math.cos(player.yaw) * (4.0 + level * 1.6);
  }

  events.push({
    kind: 'heavy_release',
    x: player.x,
    y: player.y + 1.1,
    z: player.z,
    yaw: player.yaw,
    color: tier.color,
    radius: tier.aoeRadius,
    chargeLevel: level,
    heroId: state.heroId,
    label: tier.label,
  });
  return true;
}

export function canUseAbility(state: HeroCombatState, slot: CombatAbilitySlot): { ok: boolean; reason?: string } {
  if (state.hitStunTimer > 0 && slot !== 'dodge') return { ok: false, reason: 'stunned' };
  if (state.parryRecoveryTimer > 0 && slot !== 'dodge') return { ok: false, reason: 'parry_recovery' };
  const cfg = getHeroProfile(state).abilities[slot];
  if (slot === 'ultimate') {
    const needed = cfg.ultimateCost ?? state.maxUltimate;
    if (state.ultimate < needed) return { ok: false, reason: 'ultimate_low' };
    return { ok: true };
  }
  if (state.cooldowns[slot] > 0.01) return { ok: false, reason: 'cooldown' };
  if (state.energy < cfg.energyCost) return { ok: false, reason: 'energy_low' };
  return { ok: true };
}

export function triggerAbility(
  state: HeroCombatState,
  slot: CombatAbilitySlot,
  player: PlayerState,
  world: CombatWorldState,
  events: CombatEvent[],
  moveDir?: { x: number; z: number }
): boolean {
  const check = canUseAbility(state, slot);
  if (!check.ok) return false;

  // Dodge always cancels charging, block, and most recovery animations cleanly
  if (slot !== 'dodge' && state.activeKind !== 'none' && state.activeKind !== 'combo' && state.activeKind !== 'block') {
    return false;
  }

  const profile = getHeroProfile(state);
  const cfg = profile.abilities[slot];

  // Cancel any pending charge or block stance if player dodges or uses a skill
  cancelAttackCharge(state);
  state.blockActive = false;
  state.parryWindowTimer = 0;
  state.parryAttemptUnresolved = false;

  if (slot === 'ultimate') {
    state.ultimate = 0;
  } else {
    state.cooldowns[slot] = cfg.cooldown;
    state.energy = Math.max(0, state.energy - cfg.energyCost);
  }

  if (slot === 'dodge') {
    let dx = moveDir?.x ?? 0;
    let dz = moveDir?.z ?? 0;
    const len = Math.hypot(dx, dz);
    if (len > 0.1) {
      dx /= len;
      dz /= len;
      player.yaw = Math.atan2(dx, dz);
    } else {
      dx = Math.sin(player.yaw);
      dz = Math.cos(player.yaw);
    }
    state.activeKind = 'dodge';
    state.activeAbilitySlot = 'dodge';
    state.activeActionId = cfg.id;
    state.activeColor = cfg.color;
    state.activeDuration = cfg.active + cfg.recovery;
    state.activeTimer = 0;
    state.activeHitAt = 99;
    state.activeHitApplied = true;
    state.activeAbilityCfg = cfg;
    state.dodgeDirX = dx;
    state.dodgeDirZ = dz;
    state.dodgeSpeed = cfg.dashSpeed ?? 14.5;
    state.iFrameTimer = Math.max(state.iFrameTimer, cfg.iFrameDuration ?? 0.28);

    events.push({
      kind: 'dodge',
      x: player.x,
      y: player.y + 0.9,
      z: player.z,
      yaw: player.yaw,
      color: cfg.color,
      heroId: state.heroId,
      abilityId: cfg.id,
    });
    return true;
  }

  autoFaceNearestEnemy(player, world.enemies, Math.max(5.5, cfg.range));

  state.activeKind = 'ability';
  state.activeAbilitySlot = slot;
  state.activeActionId = cfg.id;
  state.activeColor = cfg.color;
  state.activeDuration = cfg.windup + cfg.active + cfg.recovery;
  state.activeTimer = 0;
  state.activeHitAt = cfg.windup;
  state.activeHitApplied = false;
  state.activeAbilityCfg = cfg;
  state.activeComboCfg = null;
  state.activeChargeCfg = null;

  if (cfg.archetype === 'dash_strike') {
    state.dodgeDirX = Math.sin(player.yaw);
    state.dodgeDirZ = Math.cos(player.yaw);
    state.dodgeSpeed = cfg.dashSpeed ?? 17.5;
    state.iFrameTimer = Math.max(state.iFrameTimer, 0.16);
  }

  if (cfg.archetype === 'abyssal_ultimate') {
    state.ultimateFormTimer = COMBAT_INPUT_CONFIG.laringaUltimateFormSec;
    state.iFrameTimer = Math.max(state.iFrameTimer, 0.65);
    events.push({
      kind: 'ultimate_start',
      x: player.x,
      y: player.y + 1.2,
      z: player.z,
      color: cfg.color,
      secondaryColor: cfg.secondaryColor,
      heroId: state.heroId,
      label: cfg.name,
    });
  } else if (cfg.archetype === 'abyssal_graviton' || cfg.archetype === 'soul_ascension') {
    state.iFrameTimer = Math.max(state.iFrameTimer, 0.55);
    events.push({
      kind: 'ultimate_start',
      x: player.x,
      y: player.y + 1.2,
      z: player.z,
      color: cfg.color,
      secondaryColor: cfg.secondaryColor,
      heroId: state.heroId,
      label: cfg.name,
    });
  }

  if (cfg.archetype === 'byakko_assault') {
    const target = findNearestLivingEnemy(player.x, player.z, world.enemies, cfg.range + 2.5);
    events.push({
      kind: 'byakko_command',
      x: target ? target.x : player.x + Math.sin(player.yaw) * 3.5,
      y: target ? target.y : player.y,
      z: target ? target.z : player.z + Math.cos(player.yaw) * 3.5,
      enemyId: target?.id,
      color: cfg.color,
      secondaryColor: cfg.secondaryColor,
      label: 'Byakko Assault',
    });
  }

  events.push({
    kind: 'ability_cast',
    x: player.x,
    y: player.y + 1.0,
    z: player.z,
    yaw: player.yaw,
    color: cfg.color,
    secondaryColor: cfg.secondaryColor,
    radius: cfg.aoeRadius,
    heroId: state.heroId,
    abilityId: cfg.id,
    label: cfg.name,
  });
  return true;
}

export function requestCombatTimeDilation(
  state: HeroCombatState,
  requestedScale: number,
  requestedDurationSec: number,
  source: SharedCombatTimeScaleState['source'],
  events: CombatEvent[],
  player?: Pick<PlayerState, 'x' | 'y' | 'z'>
): boolean {
  if (!Number.isFinite(requestedScale) || !Number.isFinite(requestedDurationSec) || requestedDurationSec <= 0) {
    return false;
  }
  const clampedScale = Math.max(
    COMBAT_TIME_DILATION_CONFIG.minScale,
    Math.min(COMBAT_TIME_DILATION_CONFIG.maxScale, requestedScale)
  );
  const clampedDuration = Math.min(COMBAT_TIME_DILATION_CONFIG.maxDurationSec, requestedDurationSec);
  state.timeScale.scale = clampedScale;
  state.timeScale.remainingSec = Math.max(state.timeScale.remainingSec, clampedDuration);
  state.timeScale.source = source;
  state.timeScale.version += 1;
  state.visualSlowMoPulse = 1.0;
  events.push({
    kind: 'time_dilation_start',
    x: player?.x ?? 0,
    y: player?.y ?? 0,
    z: player?.z ?? 0,
    value: clampedScale,
    label: source,
  });
  return true;
}

/**
 * SF-3 Block & Timed Parry stance handler (wired to shared KeyQ / Mobile Q input).
 * Fresh press opens a finite parry window; holding past that window stays a normal block.
 */
export function setBlockStance(
  state: HeroCombatState,
  held: boolean,
  justPressed: boolean,
  player: PlayerState,
  events: CombatEvent[]
): void {
  if (state.hitStunTimer > 0 || state.parryRecoveryTimer > 0) {
    if (state.blockActive) {
      state.blockActive = false;
      state.parryWindowTimer = 0;
      if (state.activeKind === 'block') state.activeKind = 'none';
    }
    return;
  }

  if (held) {
    const canEnter =
      state.activeKind === 'none' ||
      state.activeKind === 'block' ||
      (state.activeKind === 'combo' && state.activeHitApplied && state.activeTimer >= state.activeDuration * 0.55);
    if (!canEnter) return;

    if (!state.blockActive || justPressed) {
      cancelAttackCharge(state);
      const wasActive = state.blockActive;
      state.blockActive = true;
      state.activeKind = 'block';
      state.activeActionId = 'block_stance';
      state.activeTimer = 0;
      state.activeDuration = 999;
      if (justPressed || !wasActive) {
        state.parryWindowTimer = BLOCK_PARRY_CONFIG.parryWindowSec;
        state.parryAttemptUnresolved = true;
        events.push({
          kind: 'block_start',
          x: player.x,
          y: player.y + 1.2,
          z: player.z,
          heroId: state.heroId,
          label: 'GUARD',
        });
      }
    }
  } else if (state.blockActive) {
    const whiffedEarlyParry = state.parryAttemptUnresolved && state.parryWindowTimer > 0;
    state.blockActive = false;
    state.parryWindowTimer = 0;
    state.parryAttemptUnresolved = false;
    if (state.activeKind === 'block') {
      state.activeKind = 'none';
      state.activeActionId = '';
      state.activeTimer = 0;
    }
    if (whiffedEarlyParry) {
      // Failed/whiffed parry tap carries a brief recovery & energy consequence
      state.parryRecoveryTimer = BLOCK_PARRY_CONFIG.failedParryRecoverySec;
      state.energy = Math.max(0, state.energy - BLOCK_PARRY_CONFIG.failedParryEnergyPenalty);
      events.push({
        kind: 'parry_fail',
        x: player.x,
        y: player.y + 1.35,
        z: player.z,
        heroId: state.heroId,
        label: 'MISS PARRY',
      });
    } else {
      events.push({
        kind: 'block_end',
        x: player.x,
        y: player.y + 1.2,
        z: player.z,
        heroId: state.heroId,
      });
    }
  }
}

/**
 * SF-3 Sweeping multi-target Cleave attack with progressive arc hit checks
 * and strict per-swing target deduplication.
 */
export function triggerCleaveAttack(
  state: HeroCombatState,
  player: PlayerState,
  world: CombatWorldState,
  events: CombatEvent[]
): boolean {
  if (!canStartAction(state)) return false;
  const cfg = HERO_CLEAVE_CONFIGS[state.heroId];
  const isCounter = state.counterWindowTimer > 0;
  const energyCost = isCounter ? 0 : cfg.energyCost;
  if (state.energy < energyCost) return false;

  cancelAttackCharge(state);
  state.blockActive = false;
  state.parryWindowTimer = 0;
  state.parryAttemptUnresolved = false;
  state.energy = Math.max(0, state.energy - energyCost);
  if (isCounter) state.counterWindowTimer = 0;

  autoFaceNearestEnemy(player, world.enemies, cfg.range + 1.2);

  state.activeKind = 'cleave';
  state.activeAbilitySlot = null;
  state.activeActionId = cfg.id;
  state.activeColor = cfg.color;
  state.activeDuration = cfg.windup + cfg.active + cfg.recovery;
  state.activeTimer = 0;
  state.activeHitAt = cfg.windup;
  state.activeHitApplied = false;
  state.activeComboCfg = null;
  state.activeChargeCfg = null;
  state.activeAbilityCfg = null;
  state.activeCleaveCfg = cfg;
  state.activeFinisherCfg = null;
  state.activeHitEnemyIds = [];
  state.activeCounterStrike = isCounter;

  events.push({
    kind: 'cleave_swing',
    x: player.x,
    y: player.y + 1.15,
    z: player.z,
    yaw: player.yaw,
    color: cfg.color,
    radius: cfg.range,
    heroId: state.heroId,
    abilityId: cfg.id,
    label: isCounter ? 'COUNTER CLEAVE' : cfg.label,
  });
  return true;
}

/**
 * Validates contextual Finisher eligibility against enemy state, distance,
 * facing angle, and player readiness. Never allows executing ineligible foes.
 */
export function getFinisherEligibility(
  state: HeroCombatState,
  player: PlayerState,
  enemy: CombatEnemy
): FinisherEligibilityResult {
  const cfg = HERO_FINISHER_CONFIGS[state.heroId];
  const dist = Math.hypot(enemy.x - player.x, enemy.z - player.z);
  const angle = Math.abs(normalizeAngle(Math.atan2(enemy.x - player.x, enemy.z - player.z) - player.yaw));

  if (enemy.state === 'dead') {
    return { eligible: false, reason: 'dead', distance: dist, angle };
  }
  if (state.hitStunTimer > 0 || state.parryRecoveryTimer > 0) {
    return { eligible: false, reason: 'player_stunned', distance: dist, angle };
  }
  if (state.activeKind === 'finisher' || state.activeKind === 'dodge' || state.activeKind === 'ability') {
    return { eligible: false, reason: 'player_busy', distance: dist, angle };
  }
  if (dist > cfg.maxDistance + enemy.radius) {
    return { eligible: false, reason: 'out_of_range', distance: dist, angle };
  }
  if (angle > cfg.maxFacingAngle) {
    return { eligible: false, reason: 'bad_facing', distance: dist, angle };
  }
  const lowHp = enemy.hp / Math.max(1, enemy.maxHp) <= cfg.eligibleHpRatio;
  const vulnerable =
    lowHp ||
    enemy.exposedTimer > 0 ||
    enemy.state === 'stagger' ||
    enemy.state === 'bound';
  if (!vulnerable) {
    return { eligible: false, reason: 'enemy_not_vulnerable', distance: dist, angle };
  }
  return { eligible: true, distance: dist, angle };
}

export function findEligibleFinisherTarget(
  state: HeroCombatState,
  player: PlayerState,
  enemies: readonly CombatEnemy[]
): CombatEnemy | null {
  let best: CombatEnemy | null = null;
  let bestDist = Infinity;
  for (let i = 0; i < enemies.length; i++) {
    const e = enemies[i];
    const check = getFinisherEligibility(state, player, e);
    if (check.eligible && check.distance < bestDist) {
      bestDist = check.distance;
      best = e;
    }
  }
  return best;
}

export function tryExecuteFinisher(
  state: HeroCombatState,
  player: PlayerState,
  world: CombatWorldState,
  events: CombatEvent[],
  targetEnemyId?: string
): boolean {
  const target = targetEnemyId
    ? world.enemies.find((e) => e.id === targetEnemyId) ?? null
    : findEligibleFinisherTarget(state, player, world.enemies);

  if (!target) {
    events.push({
      kind: 'finisher_rejected',
      x: player.x,
      y: player.y + 1.4,
      z: player.z,
      heroId: state.heroId,
      label: 'NO TARGET',
    });
    return false;
  }

  const check = getFinisherEligibility(state, player, target);
  if (!check.eligible) {
    events.push({
      kind: 'finisher_rejected',
      x: target.x,
      y: target.y + 1.6,
      z: target.z,
      heroId: state.heroId,
      enemyId: target.id,
      label: check.reason,
    });
    return false;
  }

  const cfg = HERO_FINISHER_CONFIGS[state.heroId];
  cancelAttackCharge(state);
  state.blockActive = false;
  state.parryWindowTimer = 0;
  state.parryAttemptUnresolved = false;
  player.yaw = Math.atan2(target.x - player.x, target.z - player.z);

  state.activeKind = 'finisher';
  state.activeAbilitySlot = null;
  state.activeActionId = cfg.id;
  state.activeColor = cfg.color;
  state.activeDuration = cfg.duration;
  state.activeTimer = 0;
  state.activeHitAt = cfg.executeAt;
  state.activeHitApplied = false;
  state.activeComboCfg = null;
  state.activeChargeCfg = null;
  state.activeAbilityCfg = null;
  state.activeCleaveCfg = null;
  state.activeFinisherCfg = cfg;
  state.finisherTargetEnemyId = target.id;
  state.iFrameTimer = Math.max(state.iFrameTimer, cfg.duration);

  // Lock target briefly so finisher animation & impact line up reliably
  target.state = 'stagger';
  target.stateTimer = Math.max(target.stateTimer, cfg.duration);
  target.stunTimer = Math.max(target.stunTimer, cfg.duration);

  events.push({
    kind: 'finisher_start',
    x: target.x,
    y: target.y + 1.3,
    z: target.z,
    yaw: player.yaw,
    color: cfg.color,
    secondaryColor: cfg.secondaryColor,
    heroId: state.heroId,
    enemyId: target.id,
    abilityId: cfg.id,
    label: cfg.label,
  });
  return true;
}

/**
 * Applies damage to the player respecting Dodge i-frames, timed Parry window,
 * forward-arc Block stance, and Chawn's Celestial Barrier shield.
 * Interrupts active heavy charging/cleaves cleanly when hit!
 */
export function applyDamageToPlayer(
  state: HeroCombatState,
  player: PlayerState,
  rawDamage: number,
  fromX: number,
  fromZ: number,
  events: CombatEvent[],
  options?: { allowFatalDeath?: boolean; attacker?: CombatEnemy }
): number {
  if (state.iFrameTimer > 0) return 0;

  // Check forward-cone timed Parry / Block stance
  if (state.blockActive) {
    const incomingAngle = Math.abs(
      normalizeAngle(Math.atan2(fromX - player.x, fromZ - player.z) - player.yaw)
    );
    if (state.parryWindowTimer > 0 && incomingAngle <= BLOCK_PARRY_CONFIG.parryArcHalfAngle) {
      state.parryWindowTimer = 0;
      state.parryAttemptUnresolved = false;
      state.counterWindowTimer = BLOCK_PARRY_CONFIG.parryCounterWindowSec;
      state.energy = Math.min(state.maxEnergy, state.energy + BLOCK_PARRY_CONFIG.parryEnergyReward);
      state.ultimate = Math.min(state.maxUltimate, state.ultimate + BLOCK_PARRY_CONFIG.parryUltimateReward);

      if (options?.attacker && options.attacker.state !== 'dead') {
        options.attacker.state = 'stagger';
        options.attacker.stateTimer = Math.max(options.attacker.stateTimer, BLOCK_PARRY_CONFIG.perfectParryStaggerSec);
        options.attacker.stunTimer = Math.max(options.attacker.stunTimer, BLOCK_PARRY_CONFIG.perfectParryStaggerSec);
        options.attacker.exposedTimer = Math.max(options.attacker.exposedTimer, BLOCK_PARRY_CONFIG.perfectParryExposedSec);
        options.attacker.hitFlashTimer = 0.24;
      }

      requestCombatTimeDilation(
        state,
        COMBAT_TIME_DILATION_CONFIG.parrySlowMoScale,
        COMBAT_TIME_DILATION_CONFIG.parrySlowMoSec,
        'parry',
        events,
        player
      );
      events.push({
        kind: 'parry_success',
        x: player.x,
        y: player.y + 1.55,
        z: player.z,
        color: 0xffdf78,
        heroId: state.heroId,
        enemyId: options?.attacker?.id,
        label: 'PARRY!',
      });
      events.push({
        kind: 'counter_ready',
        x: player.x,
        y: player.y + 1.9,
        z: player.z,
        color: 0x4fc3ff,
        heroId: state.heroId,
        label: 'COUNTER!',
      });
      return 0;
    }

    if (incomingAngle <= BLOCK_PARRY_CONFIG.blockArcHalfAngle) {
      const reduced = Math.max(1, Math.round(rawDamage * (1 - BLOCK_PARRY_CONFIG.blockDamageReduction)));
      const prevented = Math.max(0, Math.round(rawDamage) - reduced);
      state.energy = Math.max(0, state.energy - BLOCK_PARRY_CONFIG.blockEnergyDrainPerHit);
      events.push({
        kind: 'block_hit',
        x: player.x,
        y: player.y + 1.55,
        z: player.z,
        value: prevented,
        color: 0x93c5fd,
        heroId: state.heroId,
        label: 'BLOCK',
      });
      // Guard break consequence when blocking drains energy to zero
      if (state.energy <= 0) {
        state.blockActive = false;
        state.activeKind = 'none';
        state.parryRecoveryTimer = BLOCK_PARRY_CONFIG.failedParryRecoverySec;
        events.push({
          kind: 'parry_fail',
          x: player.x,
          y: player.y + 1.75,
          z: player.z,
          color: 0xff6b6b,
          heroId: state.heroId,
          label: 'GUARD BREAK',
        });
      }
      rawDamage = reduced;
    }
  }

  let remaining = Math.max(1, Math.round(rawDamage));
  let absorbed = 0;

  if (state.shield > 0) {
    absorbed = Math.min(state.shield, remaining);
    state.shield -= absorbed;
    remaining -= absorbed;
    events.push({
      kind: 'shield',
      x: player.x,
      y: player.y + 1.75,
      z: player.z,
      value: absorbed,
      color: 0x38bdf8,
      label: 'BLOCKED',
    });
  }

  if (remaining > 0) {
    state.hp = Math.max(0, state.hp - remaining);
    // Interrupt active attack charge, combo, or cleave when struck!
    if (state.isCharging || state.attackHeld) {
      cancelAttackCharge(state);
    }
    if (state.activeKind === 'combo' || state.activeKind === 'charge_heavy' || state.activeKind === 'cleave') {
      state.activeKind = 'none';
      state.activeTimer = 0;
      state.activeCleaveCfg = null;
      state.activeHitEnemyIds = [];
    }
    state.hitStunTimer = 0.24;
    state.hitFlashTimer = 0.25;
    state.ultimate = Math.min(state.maxUltimate, state.ultimate + 5);

    const dx = player.x - fromX;
    const dz = player.z - fromZ;
    const d = Math.hypot(dx, dz) || 1;
    player.vx += (dx / d) * 3.8;
    player.vz += (dz / d) * 3.8;

    events.push({
      kind: 'player_hurt',
      x: player.x,
      y: player.y + 1.65,
      z: player.z,
      value: remaining,
      color: 0xff4d4d,
    });

    if (state.hp <= 0) {
      if (options?.allowFatalDeath) {
        events.push({
          kind: 'player_died',
          x: player.x,
          y: player.y + 1.5,
          z: player.z,
          color: 0xff4d4d,
          label: 'DEFEATED',
        });
      } else {
        // Legacy prototype fallback (used only when fatal death is not opted into)
        state.hp = state.maxHp;
        state.shield = 40;
        state.shieldTimer = 3.0;
        events.push({
          kind: 'heal',
          x: player.x,
          y: player.y + 1.9,
          z: player.z,
          value: state.maxHp,
          color: 0x34d399,
          label: 'SECOND WIND',
        });
      }
    }
  }

  return remaining;
}

/** Applies a real hit to an enemy (shared by player melee, heavy, abilities, projectiles, and Byakko!). */
export function applyDamageToEnemy(
  enemy: CombatEnemy,
  baseDamage: number,
  fromX: number,
  fromZ: number,
  knockback: number,
  stunDuration: number,
  breaksWeakness: boolean,
  interrupts: boolean,
  color: number,
  events: CombatEvent[],
  source: 'player' | 'byakko' | 'vortex' = 'player',
  playerCombat?: HeroCombatState
): number {
  if (enemy.state === 'dead') return 0;

  let dmg = baseDamage;
  let brokeGuard = false;
  let wasInterrupt = false;

  // Guard / weakness system: Ravager takes reduced damage while guarded until exposed by Heavy/Skill/Byakko
  if (enemy.hasGuard && enemy.guardHp > 0 && enemy.exposedTimer <= 0) {
    const guardDamage = breaksWeakness ? dmg * 1.45 : dmg * 0.45;
    enemy.guardHp = Math.max(0, enemy.guardHp - guardDamage);
    if (enemy.guardHp <= 0) {
      brokeGuard = true;
      enemy.exposedTimer = 5.5;
      enemy.stunTimer = Math.max(enemy.stunTimer, 1.8);
      enemy.state = 'stagger';
      enemy.stateTimer = 1.8;
      events.push({
        kind: 'weakness_break',
        x: enemy.x,
        y: enemy.y + 2.15,
        z: enemy.z,
        color: 0x4fc3ff,
        enemyId: enemy.id,
        label: 'EXPOSED!',
      });
    } else {
      dmg = Math.round(dmg * 0.65);
    }
  } else if (enemy.exposedTimer > 0) {
    dmg = Math.round(dmg * 1.45);
  }

  dmg = Math.max(1, Math.round(dmg));
  enemy.hp = Math.max(0, enemy.hp - dmg);
  enemy.hitFlashTimer = 0.16;

  // Interrupt enemy telegraph windups!
  if ((interrupts || breaksWeakness || stunDuration >= 0.6) && enemy.state === 'windup') {
    wasInterrupt = true;
    enemy.state = 'stagger';
    enemy.stateTimer = Math.max(0.95, stunDuration);
    enemy.stunTimer = Math.max(enemy.stunTimer, 0.95);
    events.push({
      kind: 'interrupt',
      x: enemy.x,
      y: enemy.y + 2.25,
      z: enemy.z,
      color: 0xffd166,
      enemyId: enemy.id,
      label: 'INTERRUPT',
    });
  } else if (stunDuration > 0 && enemy.hp > 0) {
    enemy.stunTimer = Math.max(enemy.stunTimer, stunDuration);
    enemy.state = stunDuration >= 1.2 && source === 'player' ? 'bound' : 'stagger';
    enemy.stateTimer = Math.max(enemy.stateTimer, stunDuration);
  }

  if (knockback !== 0) {
    const dx = enemy.x - fromX;
    const dz = enemy.z - fromZ;
    const d = Math.hypot(dx, dz) || 1;
    enemy.vx += (dx / d) * knockback;
    enemy.vz += (dz / d) * knockback;
  }

  events.push({
    kind: 'hit',
    x: enemy.x,
    y: enemy.y + 1.45,
    z: enemy.z,
    value: dmg,
    color: brokeGuard || wasInterrupt ? 0xffdf78 : color,
    enemyId: enemy.id,
    label: source === 'byakko' ? 'BYAKKO' : brokeGuard ? 'BREAK' : undefined,
  });

  if (source === 'player' && playerCombat) {
    playerCombat.lastHitEnemyId = enemy.id;
    playerCombat.lastHitAgeSec = 0;
  }

  if (enemy.hp <= 0) {
    enemy.state = 'dead';
    enemy.respawnTimer = 18.0;
    if (playerCombat) {
      playerCombat.enemiesDefeatedTotal += 1;
      playerCombat.ultimate = Math.min(playerCombat.maxUltimate, playerCombat.ultimate + 14);
    }
    events.push({
      kind: 'enemy_defeated',
      x: enemy.x,
      y: enemy.y + 1.1,
      z: enemy.z,
      enemyId: enemy.id,
      color,
      label: enemy.name,
    });
  }

  return dmg;
}

export function findNearestLivingEnemy(
  x: number,
  z: number,
  enemies: readonly CombatEnemy[],
  maxDist: number
): CombatEnemy | null {
  let best: CombatEnemy | null = null;
  let bestDist = maxDist;
  for (let i = 0; i < enemies.length; i++) {
    const e = enemies[i];
    if (e.state === 'dead') continue;
    const d = Math.hypot(e.x - x, e.z - z);
    if (d < bestDist) {
      bestDist = d;
      best = e;
    }
  }
  return best;
}

function autoFaceNearestEnemy(player: PlayerState, enemies: readonly CombatEnemy[], maxDist: number): void {
  const nearest = findNearestLivingEnemy(player.x, player.z, enemies, maxDist);
  if (!nearest) return;
  const targetYaw = Math.atan2(nearest.x - player.x, nearest.z - player.z);
  const diff = Math.abs(normalizeAngle(targetYaw - player.yaw));
  if (diff < 2.2) {
    player.yaw = targetYaw;
  }
}

function resolveActionImpact(
  state: HeroCombatState,
  player: PlayerState,
  world: CombatWorldState,
  events: CombatEvent[]
): void {
  const profile = getHeroProfile(state);

  // 1) Normal Combo hit
  if (state.activeKind === 'combo' && state.activeComboCfg) {
    const step = state.activeComboCfg;
    if (step.isProjectile) {
      world.projectiles.push({
        id: world.nextId++,
        ownerHero: state.heroId,
        x: player.x + Math.sin(player.yaw) * 0.75,
        y: player.y + 1.25,
        z: player.z + Math.cos(player.yaw) * 0.75,
        vx: Math.sin(player.yaw) * (step.projectileSpeed ?? 16.5),
        vz: Math.cos(player.yaw) * (step.projectileSpeed ?? 16.5),
        radius: 0.65,
        aoeRadius: step.aoeRadius,
        damage: step.damage,
        knockback: step.knockback,
        stunDuration: 0.16,
        pullsEnemies: false,
        breaksWeakness: false,
        life: step.range / (step.projectileSpeed ?? 16.5),
        color: step.color,
        kind: state.heroId === 'mota' ? 'void' : 'spirit',
      });
      state.energy = Math.min(state.maxEnergy, state.energy + step.energyGain);
      state.ultimate = Math.min(state.maxUltimate, state.ultimate + step.ultimateGain);
      return;
    }

    // Close-range physical hit (Laringa!)
    let landed = 0;
    const hitCenterX = player.x + Math.sin(player.yaw) * (step.range * 0.52);
    const hitCenterZ = player.z + Math.cos(player.yaw) * (step.range * 0.52);
    for (const enemy of world.enemies) {
      if (enemy.state === 'dead') continue;
      const distFromPlayer = Math.hypot(enemy.x - player.x, enemy.z - player.z);
      const distFromCenter = Math.hypot(enemy.x - hitCenterX, enemy.z - hitCenterZ);
      const ang = Math.abs(normalizeAngle(Math.atan2(enemy.x - player.x, enemy.z - player.z) - player.yaw));
      if (
        (distFromPlayer <= step.range + enemy.radius && ang <= step.arcHalfAngle) ||
        distFromCenter <= step.aoeRadius + enemy.radius
      ) {
        applyDamageToEnemy(
          enemy,
          step.damage,
          player.x,
          player.z,
          step.knockback,
          0.18,
          step.id === 'laringa_roundhouse',
          false,
          step.color,
          events,
          'player',
          state
        );
        landed += 1;
      }
    }
    if (landed > 0) {
      state.energy = Math.min(state.maxEnergy, state.energy + step.energyGain);
      state.ultimate = Math.min(state.maxUltimate, state.ultimate + step.ultimateGain);
      state.hitstopTimer = Math.max(state.hitstopTimer, COMBAT_INPUT_CONFIG.lightHitstopSec);
    }
    return;
  }

  // 2) Charged Heavy Attack hit
  if (state.activeKind === 'charge_heavy' && state.activeChargeCfg) {
    const tier = state.activeChargeCfg;
    const target =
      state.heroId === 'laringa'
        ? null
        : findNearestLivingEnemy(player.x, player.z, world.enemies, tier.range + 1.5);
    const cx = target ? target.x : player.x + Math.sin(player.yaw) * (state.heroId === 'laringa' ? 2.1 : 5.2);
    const cz = target ? target.z : player.z + Math.cos(player.yaw) * (state.heroId === 'laringa' ? 2.1 : 5.2);

    let landed = 0;
    for (const enemy of world.enemies) {
      if (enemy.state === 'dead') continue;
      const d = Math.hypot(enemy.x - cx, enemy.z - cz);
      if (d <= tier.aoeRadius + enemy.radius) {
        if (tier.pullsEnemies) {
          const pdx = cx - enemy.x;
          const pdz = cz - enemy.z;
          const pd = Math.hypot(pdx, pdz) || 1;
          enemy.vx += (pdx / pd) * Math.abs(tier.knockback);
          enemy.vz += (pdz / pd) * Math.abs(tier.knockback);
        }
        applyDamageToEnemy(
          enemy,
          tier.damage,
          cx,
          cz,
          tier.pullsEnemies ? 0 : tier.knockback,
          tier.stunDuration,
          Boolean(tier.breaksWeakness),
          tier.level >= 2,
          tier.color,
          events,
          'player',
          state
        );
        landed += 1;
      }
    }
    if (tier.healAmount && tier.healAmount > 0) {
      const healed = Math.min(state.maxHp - state.hp, tier.healAmount);
      state.hp += healed;
      events.push({
        kind: 'heal',
        x: player.x,
        y: player.y + 1.85,
        z: player.z,
        value: tier.healAmount,
        color: 0x34d399,
      });
    }
    state.energy = Math.min(state.maxEnergy, state.energy + tier.energyGain);
    state.ultimate = Math.min(state.maxUltimate, state.ultimate + tier.ultimateGain);
    if (landed > 0) {
      state.hitstopTimer = Math.max(state.hitstopTimer, COMBAT_INPUT_CONFIG.heavyHitstopSec);
    }
    return;
  }

  // 3) Named Skill / Special / Ultimate hit
  if (state.activeKind === 'ability' && state.activeAbilityCfg) {
    const cfg = state.activeAbilityCfg;
    let centerX = player.x + Math.sin(player.yaw) * Math.min(3.5, cfg.range * 0.45);
    let centerZ = player.z + Math.cos(player.yaw) * Math.min(3.5, cfg.range * 0.45);

    if (
      cfg.archetype === 'healing_pulse' ||
      cfg.archetype === 'celestial_barrier' ||
      cfg.archetype === 'soul_ascension' ||
      cfg.archetype === 'abyssal_ultimate'
    ) {
      centerX = player.x;
      centerZ = player.z;
    } else if (
      cfg.archetype === 'void_pull' ||
      cfg.archetype === 'singularity_vortex' ||
      cfg.archetype === 'gravity_crush' ||
      cfg.archetype === 'abyssal_graviton' ||
      cfg.archetype === 'spirit_bind' ||
      cfg.archetype === 'byakko_assault'
    ) {
      const t = findNearestLivingEnemy(player.x, player.z, world.enemies, cfg.range + 1.8);
      if (t) {
        centerX = t.x;
        centerZ = t.z;
      }
    }

    // Apply Chawn real heal & barrier buffs
    if (cfg.healAmount && cfg.healAmount > 0) {
      state.hp = Math.min(state.maxHp, state.hp + cfg.healAmount);
      events.push({
        kind: 'heal',
        x: player.x,
        y: player.y + 1.9,
        z: player.z,
        value: cfg.healAmount,
        color: 0x34d399,
        label: cfg.name,
      });
    }
    if (cfg.shieldAmount && cfg.shieldAmount > 0) {
      state.shield = Math.max(state.shield, cfg.shieldAmount);
      state.shieldTimer = cfg.shieldDuration ?? 6.0;
      events.push({
        kind: 'shield',
        x: player.x,
        y: player.y + 1.65,
        z: player.z,
        value: cfg.shieldAmount,
        color: 0x38bdf8,
        label: 'BARRIER',
      });
    }

    // Spawn lingering Singularity vortex for Mota
    if (cfg.archetype === 'singularity_vortex' && cfg.vortexDuration) {
      world.vortices.push({
        id: world.nextId++,
        x: centerX,
        y: player.y,
        z: centerZ,
        radius: cfg.aoeRadius,
        pullStrength: cfg.pullStrength ?? 6.0,
        tickDamage: Math.round(cfg.damage * 0.25),
        tickTimer: 0.45,
        life: cfg.vortexDuration,
        maxLife: cfg.vortexDuration,
        color: cfg.color,
      });
    }

    let landed = 0;
    for (const enemy of world.enemies) {
      if (enemy.state === 'dead') continue;
      const d = Math.hypot(enemy.x - centerX, enemy.z - centerZ);
      if (d <= cfg.aoeRadius + enemy.radius) {
        if (cfg.pullStrength && cfg.pullStrength > 0) {
          const pdx = centerX - enemy.x;
          const pdz = centerZ - enemy.z;
          const pd = Math.hypot(pdx, pdz) || 1;
          enemy.vx += (pdx / pd) * cfg.pullStrength;
          enemy.vz += (pdz / pd) * cfg.pullStrength;
        }
        applyDamageToEnemy(
          enemy,
          cfg.damage,
          centerX,
          centerZ,
          cfg.pullStrength ? 0 : cfg.knockback,
          cfg.stunDuration ?? 0,
          Boolean(cfg.breaksWeakness),
          Boolean(cfg.interrupts),
          cfg.color,
          events,
          'player',
          state
        );
        landed += 1;
      }
    }

    if (cfg.ultimateGain > 0) {
      state.ultimate = Math.min(state.maxUltimate, state.ultimate + cfg.ultimateGain);
    }
    if (landed > 0) {
      state.hitstopTimer = Math.max(
        state.hitstopTimer,
        cfg.slot === 'special' || cfg.slot === 'ultimate'
          ? COMBAT_INPUT_CONFIG.heavyHitstopSec
          : COMBAT_INPUT_CONFIG.lightHitstopSec
      );
    }
    void profile;
  }

  // 4) Contextual Finisher Execution
  if (state.activeKind === 'finisher' && state.activeFinisherCfg) {
    const cfg = state.activeFinisherCfg;
    const target = state.finisherTargetEnemyId
      ? world.enemies.find((e) => e.id === state.finisherTargetEnemyId) ?? null
      : null;

    if (cfg.healAmount && cfg.healAmount > 0) {
      state.hp = Math.min(state.maxHp, state.hp + cfg.healAmount);
      events.push({
        kind: 'heal',
        x: player.x,
        y: player.y + 1.9,
        z: player.z,
        value: cfg.healAmount,
        color: 0x34d399,
        label: cfg.label,
      });
    }
    if (cfg.shieldAmount && cfg.shieldAmount > 0) {
      state.shield = Math.max(state.shield, cfg.shieldAmount);
      state.shieldTimer = cfg.shieldDuration ?? 4.5;
      events.push({
        kind: 'shield',
        x: player.x,
        y: player.y + 1.75,
        z: player.z,
        value: cfg.shieldAmount,
        color: 0x38bdf8,
        label: 'BARRIER',
      });
    }

    if (target && target.state !== 'dead') {
      applyDamageToEnemy(
        target,
        cfg.damage,
        player.x,
        player.z,
        6.5,
        1.2,
        true,
        true,
        cfg.color,
        events,
        'player',
        state
      );
      // Optional hero-specific splash around executed target
      for (const other of world.enemies) {
        if (other.state === 'dead' || other.id === target.id) continue;
        const d = Math.hypot(other.x - target.x, other.z - target.z);
        if (d <= cfg.aoeRadius + other.radius) {
          if (cfg.pullsEnemies) {
            const pdx = target.x - other.x;
            const pdz = target.z - other.z;
            const pd = Math.hypot(pdx, pdz) || 1;
            other.vx += (pdx / pd) * 6.5;
            other.vz += (pdz / pd) * 6.5;
          }
          applyDamageToEnemy(
            other,
            cfg.splashDamage,
            target.x,
            target.z,
            cfg.pullsEnemies ? 0 : 4.2,
            0.5,
            false,
            true,
            cfg.secondaryColor,
            events,
            'player',
            state
          );
        }
      }
      requestCombatTimeDilation(
        state,
        COMBAT_TIME_DILATION_CONFIG.finisherSlowMoScale,
        COMBAT_TIME_DILATION_CONFIG.finisherSlowMoSec,
        'finisher',
        events,
        player
      );
      events.push({
        kind: 'finisher_execute',
        x: target.x,
        y: target.y + 1.4,
        z: target.z,
        color: cfg.color,
        secondaryColor: cfg.secondaryColor,
        heroId: state.heroId,
        enemyId: target.id,
        label: cfg.label,
      });
    }
    state.ultimate = Math.min(state.maxUltimate, state.ultimate + cfg.ultimateGain);
    state.hitstopTimer = Math.max(state.hitstopTimer, COMBAT_INPUT_CONFIG.heavyHitstopSec);
  }
}

/** Main decoupled combat simulation step (safe to run headless in Node unit tests). */
const ENEMY_ACTIVE_DIST_SQ = 68 * 68;
const _awakeEnemyIndices: number[] = [];

export interface StepCombatOptions {
  allowFatalDeath?: boolean;
  /** All active human co-op players (up to 3). Enemies only sleep when far from ALL active players. */
  activePlayers?: readonly { x: number; y: number; z: number }[];
  /** Optional swept collision resolver preventing dodge/dash and enemies from passing through solid walls or gates. */
  resolveCollision?: (
    startX: number,
    startY: number,
    startZ: number,
    targetX: number,
    targetZ: number,
    radius: number,
    height: number,
    forEnemy: boolean
  ) => { x: number; z: number };
}

export function stepCombatSystem(
  state: HeroCombatState,
  player: PlayerState,
  world: CombatWorldState,
  rawDt: number,
  events: CombatEvent[],
  arenaBounds?: { minX: number; maxX: number; minZ: number; maxZ: number },
  options?: StepCombatOptions
): void {
  const realDt = Math.min(Math.max(rawDt, 0.001), 0.05);
  const profile = getHeroProfile(state);

  // Real-time decay of authoritative shared combat time dilation (never stuck!)
  if (state.timeScale.remainingSec > 0) {
    state.timeScale.remainingSec = Math.max(0, state.timeScale.remainingSec - realDt);
    if (state.timeScale.remainingSec === 0 && state.timeScale.scale !== 1.0) {
      state.timeScale.scale = 1.0;
      state.timeScale.source = 'none';
      state.timeScale.version += 1;
      events.push({
        kind: 'time_dilation_end',
        x: player.x,
        y: player.y,
        z: player.z,
        value: 1.0,
      });
    }
  }
  if (state.visualSlowMoPulse > 0) {
    state.visualSlowMoPulse = Math.max(0, state.visualSlowMoPulse - realDt * 2.2);
  }

  // Brief hitstop freeze for juicy heavy impacts (unscaled real time)
  if (state.hitstopTimer > 0) {
    state.hitstopTimer = Math.max(0, state.hitstopTimer - realDt);
    return;
  }

  // Authoritative dilated simulation timestep shared consistently across all actors
  const dt = realDt * state.timeScale.scale;

  // Cooldowns & passive energy regen
  (Object.keys(state.cooldowns) as CombatAbilitySlot[]).forEach((slot) => {
    if (state.cooldowns[slot] > 0) state.cooldowns[slot] = Math.max(0, state.cooldowns[slot] - dt);
  });
  state.energy = Math.min(state.maxEnergy, state.energy + profile.energyRegenPerSec * dt);

  if (state.iFrameTimer > 0) state.iFrameTimer = Math.max(0, state.iFrameTimer - dt);
  if (state.hitStunTimer > 0) state.hitStunTimer = Math.max(0, state.hitStunTimer - dt);
  if (state.hitFlashTimer > 0) state.hitFlashTimer = Math.max(0, state.hitFlashTimer - dt);
  if (state.ultimateFormTimer > 0) state.ultimateFormTimer = Math.max(0, state.ultimateFormTimer - dt);
  if (state.lastHitAgeSec < 99) state.lastHitAgeSec += dt;

  // SF-3 Block / Parry / Counter timers
  if (state.parryWindowTimer > 0) {
    state.parryWindowTimer = Math.max(0, state.parryWindowTimer - realDt);
    if (state.parryWindowTimer === 0 && state.parryAttemptUnresolved) {
      state.parryAttemptUnresolved = false;
    }
  }
  if (state.parryRecoveryTimer > 0) {
    state.parryRecoveryTimer = Math.max(0, state.parryRecoveryTimer - realDt);
  }
  if (state.counterWindowTimer > 0) {
    state.counterWindowTimer = Math.max(0, state.counterWindowTimer - realDt);
  }

  if (state.shieldTimer > 0) {
    state.shieldTimer = Math.max(0, state.shieldTimer - dt);
    if (state.shieldTimer === 0) state.shield = 0;
  }

  if (state.comboResetTimer > 0) {
    state.comboResetTimer = Math.max(0, state.comboResetTimer - dt);
    if (state.comboResetTimer === 0) state.comboIndex = 0;
  }

  // Responsive tap buffering
  if (state.bufferedTapTimer > 0) {
    state.bufferedTapTimer = Math.max(0, state.bufferedTapTimer - dt);
    if (canStartAction(state) && !state.attackHeld) {
      state.bufferedTapTimer = 0;
      tryExecuteNormalCombo(state, player, world, events);
    }
  }

  // Tap-vs-Hold charging tracker
  if (state.attackHeld && state.hitStunTimer <= 0) {
    state.holdElapsedSec += dt;
    if (!state.isCharging && state.holdElapsedSec >= COMBAT_INPUT_CONFIG.tapHoldThresholdSec) {
      state.isCharging = true;
    }
    if (state.isCharging) {
      const prevLevel = state.chargeLevel;
      const tiers = profile.chargeTiers;
      let nextLevel: 0 | 1 | 2 | 3 = 1;
      if (state.holdElapsedSec >= tiers[2].minHoldSec) nextLevel = 3;
      else if (state.holdElapsedSec >= tiers[1].minHoldSec) nextLevel = 2;
      state.chargeLevel = nextLevel;
      if (nextLevel !== prevLevel) {
        events.push({
          kind: 'charge_tier',
          x: player.x,
          y: player.y + 1.2,
          z: player.z,
          chargeLevel: nextLevel,
          color: tiers[nextLevel - 1].color,
          label: nextLevel === 3 ? 'MAX CHARGE!' : `CHARGE ${nextLevel}`,
        });
      }
    }
  }

  // Active player action execution
  if (state.activeKind !== 'none' && state.activeKind !== 'block') {
    state.activeTimer += dt;
    if (
      state.activeKind === 'dodge' ||
      (state.activeKind === 'ability' && state.activeAbilityCfg?.archetype === 'dash_strike')
    ) {
      if (state.activeTimer <= (state.activeAbilityCfg?.active ?? 0.22)) {
        const targetX = player.x + state.dodgeDirX * state.dodgeSpeed * dt;
        const targetZ = player.z + state.dodgeDirZ * state.dodgeSpeed * dt;
        if (options?.resolveCollision) {
          const swept = options.resolveCollision(player.x, player.y, player.z, targetX, targetZ, 0.42, 1.65, false);
          player.x = swept.x;
          player.z = swept.z;
        } else {
          player.x = targetX;
          player.z = targetZ;
        }
      }
    }

    // Progressive multi-target sweeping Cleave with strict per-swing deduplication
    if (state.activeKind === 'cleave' && state.activeCleaveCfg) {
      const cfg = state.activeCleaveCfg;
      if (state.activeTimer >= cfg.windup && state.activeTimer <= cfg.windup + cfg.active) {
        const sweepT = Math.max(0, Math.min(1, (state.activeTimer - cfg.windup) / cfg.active));
        // Progressive fan sweeps from -arcHalfAngle to +arcHalfAngle across active frames
        const sweptFront = -cfg.arcHalfAngle + sweepT * (cfg.arcHalfAngle * 2);
        let hitAnyThisTick = false;
        const dmgMult = state.activeCounterStrike ? BLOCK_PARRY_CONFIG.parryCounterDamageMult : 1.0;

        for (const enemy of world.enemies) {
          if (enemy.state === 'dead') continue;
          if (state.activeHitEnemyIds.includes(enemy.id)) continue;
          const dist = Math.hypot(enemy.x - player.x, enemy.z - player.z);
          if (dist > cfg.range + enemy.radius) continue;
          const relAngle = normalizeAngle(Math.atan2(enemy.x - player.x, enemy.z - player.z) - player.yaw);
          if (relAngle >= -cfg.arcHalfAngle && relAngle <= sweptFront + 0.18) {
            state.activeHitEnemyIds.push(enemy.id);
            if (cfg.pullsEnemies) {
              const pdx = player.x - enemy.x;
              const pdz = player.z - enemy.z;
              const pd = Math.hypot(pdx, pdz) || 1;
              enemy.vx += (pdx / pd) * 6.0;
              enemy.vz += (pdz / pd) * 6.0;
            }
            applyDamageToEnemy(
              enemy,
              cfg.damage * dmgMult,
              player.x,
              player.z,
              cfg.pullsEnemies ? 0 : cfg.knockback,
              cfg.stunDuration,
              Boolean(cfg.breaksWeakness),
              true,
              cfg.color,
              events,
              'player',
              state
            );
            hitAnyThisTick = true;
          }
        }
        if (hitAnyThisTick) {
          if (!state.activeHitApplied) {
            state.activeHitApplied = true;
            state.ultimate = Math.min(state.maxUltimate, state.ultimate + cfg.ultimateGain);
            if (cfg.healAmount && cfg.healAmount > 0) {
              state.hp = Math.min(state.maxHp, state.hp + cfg.healAmount);
              events.push({
                kind: 'heal',
                x: player.x,
                y: player.y + 1.85,
                z: player.z,
                value: cfg.healAmount,
                color: 0x34d399,
                label: cfg.label,
              });
            }
          }
          state.hitstopTimer = Math.max(state.hitstopTimer, COMBAT_INPUT_CONFIG.lightHitstopSec);
        }
      }
    } else if (!state.activeHitApplied && state.activeTimer >= state.activeHitAt) {
      state.activeHitApplied = true;
      resolveActionImpact(state, player, world, events);
    }

    if (state.activeTimer >= state.activeDuration) {
      state.activeKind = 'none';
      state.activeAbilitySlot = null;
      state.activeActionId = '';
      state.activeComboCfg = null;
      state.activeChargeCfg = null;
      state.activeAbilityCfg = null;
      state.activeCleaveCfg = null;
      state.activeHitEnemyIds = [];
      state.activeCounterStrike = false;
      state.activeFinisherCfg = null;
      state.finisherTargetEnemyId = null;
    }
  }

  // Step projectiles (Mota / Chawn)
  for (let i = world.projectiles.length - 1; i >= 0; i--) {
    const p = world.projectiles[i];
    p.x += p.vx * dt;
    p.z += p.vz * dt;
    p.life -= dt;
    let exploded = p.life <= 0;

    if (!exploded) {
      for (const e of world.enemies) {
        if (e.state === 'dead') continue;
        if (Math.hypot(e.x - p.x, e.z - p.z) <= p.radius + e.radius) {
          exploded = true;
          break;
        }
      }
    }

    if (exploded) {
      for (const e of world.enemies) {
        if (e.state === 'dead') continue;
        if (Math.hypot(e.x - p.x, e.z - p.z) <= p.aoeRadius + e.radius) {
          applyDamageToEnemy(
            e,
            p.damage,
            p.x,
            p.z,
            p.knockback,
            p.stunDuration,
            p.breaksWeakness,
            false,
            p.color,
            events,
            'player',
            state
          );
        }
      }
      world.projectiles.splice(i, 1);
    }
  }

  // Step Mota Singularity vortices (continuous inward pull + tick damage)
  for (let i = world.vortices.length - 1; i >= 0; i--) {
    const v = world.vortices[i];
    v.life -= dt;
    v.tickTimer -= dt;
    for (const e of world.enemies) {
      if (e.state === 'dead') continue;
      const dx = v.x - e.x;
      const dz = v.z - e.z;
      const d = Math.hypot(dx, dz);
      if (d <= v.radius + 1.1 && d > 0.35) {
        e.x += (dx / d) * v.pullStrength * dt * 0.45;
        e.z += (dz / d) * v.pullStrength * dt * 0.45;
      }
    }
    if (v.tickTimer <= 0) {
      v.tickTimer = 0.55;
      for (const e of world.enemies) {
        if (e.state === 'dead') continue;
        if (Math.hypot(e.x - v.x, e.z - v.z) <= v.radius + e.radius) {
          applyDamageToEnemy(e, v.tickDamage, v.x, v.z, 0, 0.1, false, false, v.color, events, 'vortex');
        }
      }
    }
    if (v.life <= 0) world.vortices.splice(i, 1);
  }

  // Step enemies (3D multi-player distance gating, aggro, chase, telegraph windup, attack, stagger/bind, nearby separation)
  const bounds = arenaBounds ?? { minX: -5.3, maxX: 5.3, minZ: -7.5, maxZ: 9.8 };
  const activePlayers = options?.activePlayers;
  const hasMultiPlayers = activePlayers !== undefined && activePlayers.length > 0;
  _awakeEnemyIndices.length = 0;

  for (let i = 0; i < world.enemies.length; i++) {
    const e = world.enemies[i];
    if (e.state === 'dead') continue;

    // 3D minimum distance to ANY active human player before sleeping this enemy
    let minPlayerDistSq3D = Infinity;
    if (hasMultiPlayers) {
      for (let pIdx = 0; pIdx < activePlayers.length; pIdx++) {
        const ap = activePlayers[pIdx];
        const adx = ap.x - e.x;
        const ady = ap.y - e.y;
        const adz = ap.z - e.z;
        const d2 = adx * adx + ady * ady + adz * adz;
        if (d2 < minPlayerDistSq3D) minPlayerDistSq3D = d2;
      }
    } else {
      const adx = player.x - e.x;
      const ady = player.y - e.y;
      const adz = player.z - e.z;
      minPlayerDistSq3D = adx * adx + ady * ady + adz * adz;
    }

    const hasMotion = Math.abs(e.vx) > 0.01 || Math.abs(e.vz) > 0.01;
    const isBusy = e.state !== 'idle';
    if (minPlayerDistSq3D > ENEMY_ACTIVE_DIST_SQ && !hasMotion && !isBusy && e.hitFlashTimer <= 0 && e.exposedTimer <= 0) {
      continue;
    }

    _awakeEnemyIndices.push(i);

    if (e.hitFlashTimer > 0) e.hitFlashTimer = Math.max(0, e.hitFlashTimer - dt);
    if (e.exposedTimer > 0) e.exposedTimer = Math.max(0, e.exposedTimer - dt);
    if (e.attackTimer > 0) e.attackTimer = Math.max(0, e.attackTimer - dt);

    const prevEx = e.x;
    const prevEz = e.z;
    // Apply decaying knockback/pull velocity
    e.x += e.vx * dt;
    e.z += e.vz * dt;
    const dampFactor = Math.exp(-8.5 * dt);
    e.vx *= dampFactor;
    e.vz *= dampFactor;

    const dxP = player.x - e.x;
    const dzP = player.z - e.z;
    const distP = Math.hypot(dxP, dzP);

    if (e.state === 'stagger' || e.state === 'bound') {
      e.stateTimer -= dt;
      e.stunTimer = Math.max(0, e.stunTimer - dt);
      if (e.stateTimer <= 0 && e.stunTimer <= 0) {
        e.state = 'chase';
      }
    } else if (e.state === 'windup') {
      e.stateTimer += dt;
      e.yaw = Math.atan2(dxP, dzP);
      if (e.stateTimer >= e.windupDuration) {
        e.state = 'attack';
        e.stateTimer = 0;
        e.hitApplied = false;
      }
    } else if (e.state === 'attack') {
      e.stateTimer += dt;
      if (!e.hitApplied && e.stateTimer >= 0.08) {
        e.hitApplied = true;
        if (distP <= e.attackRange + 0.45) {
          applyDamageToPlayer(state, player, e.attackDamage, e.x, e.z, events, {
            allowFatalDeath: options?.allowFatalDeath,
            attacker: e,
          });
        }
      }
      if (e.stateTimer >= 0.34) {
        e.state = 'chase';
        e.stateTimer = 0;
        e.attackTimer = e.attackCooldown;
      }
    } else {
      // Idle -> Chase when player enters courtyard aggro range (also guards vertical elevation gap)
      if (distP < 12.5 && Math.abs(player.y - e.y) < 6.0) {
        e.state = 'chase';
      }
      if (e.state === 'chase') {
        if (distP > 0.05) {
          e.yaw = Math.atan2(dxP, dzP);
        }
        if (distP <= e.attackRange && e.attackTimer <= 0) {
          e.state = 'windup';
          e.stateTimer = 0;
          events.push({
            kind: 'enemy_telegraph',
            x: e.x,
            y: e.y + 0.08,
            z: e.z,
            radius: e.attackRange,
            enemyId: e.id,
          });
        } else if (distP > e.attackRange * 0.88) {
          e.x += (dxP / Math.max(0.05, distP)) * e.speed * dt;
          e.z += (dzP / Math.max(0.05, distP)) * e.speed * dt;
        }
      }
    }

    if (distP < e.radius + 0.48 && distP > 0.001) {
      const push = e.radius + 0.48 - distP;
      e.x -= (dxP / distP) * push * 0.7;
      e.z -= (dzP / distP) * push * 0.7;
    }

    if (options?.resolveCollision) {
      const resolved = options.resolveCollision(prevEx, e.y, prevEz, e.x, e.z, e.radius, 1.8, true);
      e.x = resolved.x;
      e.z = resolved.z;
    }

    e.x = Math.max(bounds.minX, Math.min(bounds.maxX, e.x));
    e.z = Math.max(bounds.minZ, Math.min(bounds.maxZ, e.z));
  }

  // Soft enemy-to-enemy separation ONLY among awake enemies (O(K^2) instead of O(N^2))
  const awakeCount = _awakeEnemyIndices.length;
  for (let ai = 0; ai < awakeCount; ai++) {
    const e = world.enemies[_awakeEnemyIndices[ai]];
    for (let aj = ai + 1; aj < awakeCount; aj++) {
      const o = world.enemies[_awakeEnemyIndices[aj]];
      const sx = e.x - o.x;
      const sz = e.z - o.z;
      const minSep = e.radius + o.radius + 0.25;
      const sdSq = sx * sx + sz * sz;
      if (sdSq < minSep * minSep && sdSq > 1e-6) {
        const sd = Math.sqrt(sdSq);
        const push = (minSep - sd) * 0.5;
        const nx = sx / sd;
        const nz = sz / sd;
        e.x = Math.max(bounds.minX, Math.min(bounds.maxX, e.x + nx * push));
        e.z = Math.max(bounds.minZ, Math.min(bounds.maxZ, e.z + nz * push));
        o.x = Math.max(bounds.minX, Math.min(bounds.maxX, o.x - nx * push));
        o.z = Math.max(bounds.minZ, Math.min(bounds.maxZ, o.z - nz * push));
      }
    }
  }
}

export function getHeroCombatHudSummary(state: HeroCombatState) {
  const profile = getHeroProfile(state);
  return {
    heroId: state.heroId,
    heroName: profile.displayName,
    heroTitle: profile.title,
    accentHex: profile.accentHex,
    secondaryHex: profile.secondaryHex,
    hp: Math.round(state.hp),
    maxHp: state.maxHp,
    shield: Math.round(state.shield),
    energy: Math.round(state.energy),
    maxEnergy: state.maxEnergy,
    ultimate: Math.round(state.ultimate),
    maxUltimate: state.maxUltimate,
    comboIndex: state.comboIndex,
    comboMax: profile.comboChain.length,
    isCharging: state.isCharging,
    chargeLevel: state.chargeLevel,
    chargeProgress: state.isCharging
      ? Math.min(1, state.holdElapsedSec / profile.chargeTiers[2].minHoldSec)
      : 0,
    isBlocking: state.blockActive,
    parryWindowActive: state.blockActive && state.parryWindowTimer > 0,
    parryFailedRecovery: state.parryRecoveryTimer > 0,
    counterReady: state.counterWindowTimer > 0,
    cleaveActive: state.activeKind === 'cleave',
    finisherActive: state.activeKind === 'finisher',
    timeScale: state.timeScale.scale,
    slots: (['dodge', 'skill1', 'skill2', 'special', 'ultimate'] as CombatAbilitySlot[]).map((slot) => {
      const cfg = profile.abilities[slot];
      const check = canUseAbility(state, slot);
      return {
        slot,
        id: cfg.id,
        name: cfg.name,
        shortLabel: cfg.shortLabel,
        cooldown: state.cooldowns[slot],
        maxCooldown: cfg.cooldown,
        energyCost: cfg.energyCost,
        ultimateCost: cfg.ultimateCost ?? 0,
        ready: check.ok,
        reason: check.reason,
        accentHex: `#${cfg.color.toString(16).padStart(6, '0')}`,
      };
    }),
  };
}
