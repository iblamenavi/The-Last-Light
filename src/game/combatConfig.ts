import type { PlayableHeroId } from './characters/heroController';

export type CombatAbilitySlot = 'dodge' | 'skill1' | 'skill2' | 'special' | 'ultimate';

export type AbilityArchetype =
  | 'melee_combo'
  | 'melee_heavy'
  | 'dash_strike'
  | 'aoe_slam'
  | 'byakko_assault'
  | 'abyssal_ultimate'
  | 'void_bolt'
  | 'void_pull'
  | 'singularity_vortex'
  | 'gravity_crush'
  | 'abyssal_graviton'
  | 'spirit_bolt'
  | 'healing_pulse'
  | 'spirit_bind'
  | 'celestial_barrier'
  | 'soul_ascension'
  | 'dodge';

export interface ComboStepConfig {
  id: string;
  label: string;
  damage: number;
  range: number;
  aoeRadius: number;
  arcHalfAngle: number; // radians for melee cone; ignored for projectiles
  windup: number;
  active: number;
  recovery: number;
  knockback: number;
  lungeSpeed: number;
  energyGain: number;
  ultimateGain: number;
  isProjectile?: boolean;
  projectileSpeed?: number;
  color: number;
}

export interface ChargeTierConfig {
  level: 1 | 2 | 3;
  label: string;
  minHoldSec: number;
  damage: number;
  range: number;
  aoeRadius: number;
  knockback: number;
  stunDuration: number;
  energyGain: number;
  ultimateGain: number;
  healAmount?: number;
  pullsEnemies?: boolean;
  breaksWeakness?: boolean;
  color: number;
}

export interface AbilitySlotConfig {
  slot: CombatAbilitySlot;
  id: string;
  name: string;
  shortLabel: string;
  archetype: AbilityArchetype;
  damage: number;
  range: number;
  aoeRadius: number;
  cooldown: number; // Ignored for ultimate (ultimate uses ultimateCost meter)
  energyCost: number;
  ultimateCost?: number; // Only for ultimate slot
  ultimateGain: number;
  windup: number;
  active: number;
  recovery: number;
  knockback: number;
  stunDuration?: number;
  healAmount?: number;
  shieldAmount?: number;
  shieldDuration?: number;
  pullStrength?: number;
  vortexDuration?: number;
  iFrameDuration?: number;
  dashSpeed?: number;
  breaksWeakness?: boolean;
  interrupts?: boolean;
  color: number;
  secondaryColor: number;
}

export interface HeroCombatProfile {
  heroId: PlayableHeroId;
  displayName: string;
  title: string;
  accentHex: string;
  secondaryHex: string;
  maxHp: number;
  maxEnergy: number;
  energyRegenPerSec: number;
  maxUltimate: number;
  comboChain: readonly ComboStepConfig[];
  chargeTiers: readonly [ChargeTierConfig, ChargeTierConfig, ChargeTierConfig];
  abilities: Record<CombatAbilitySlot, AbilitySlotConfig>;
}

/** Shared responsive touch & input tuning parameters (configurable). */
export const COMBAT_INPUT_CONFIG = {
  /** Hold time before a press becomes a Heavy Attack charge (prevents accidental charges on tap). */
  tapHoldThresholdSec: 0.19,
  /** Seconds after a combo strike to continue chaining the next normal hit. */
  comboResetWindowSec: 0.88,
  /** Touch/key buffer window so fast taps during recovery smoothly queue the next strike. */
  inputBufferSec: 0.24,
  /** Hitstop freeze feedback duration for impactful heavy/special hits (restrained for readability). */
  lightHitstopSec: 0.028,
  heavyHitstopSec: 0.055,
  /** Temporary form duration for Laringa's Ultimate transformation burst (always reverts to base). */
  laringaUltimateFormSec: 3.1,
} as const;

/** SF-3 Block & Timed Parry configuration (shared deterministic authority values). */
export const BLOCK_PARRY_CONFIG = {
  /** Fresh-press Q window that triggers a perfect parry instead of a normal block. */
  parryWindowSec: 0.24,
  /** Damage reduction while holding an active block outside the parry window (72%). */
  blockDamageReduction: 0.72,
  /** Half-angle forward cone (radians) protected by block/parry. */
  blockArcHalfAngle: 1.32,
  parryArcHalfAngle: 1.52,
  /** Stagger & exposed windows applied to the attacker on a successful parry. */
  perfectParryStaggerSec: 2.2,
  perfectParryExposedSec: 3.2,
  /** Counterattack bonus window opened after a perfect parry. */
  parryCounterWindowSec: 2.0,
  parryCounterDamageMult: 1.45,
  /** Energy drained per blocked hit (guard breaks if energy hits 0). */
  blockEnergyDrainPerHit: 8,
  /** Rewards for timing a perfect parry. */
  parryEnergyReward: 16,
  parryUltimateReward: 15,
  /** Consequences when a parry attempt whiffs/fails or block guard breaks. */
  failedParryRecoverySec: 0.46,
  failedParryEnergyPenalty: 10,
} as const;

export interface HeroCleaveConfig {
  id: string;
  label: string;
  damage: number;
  range: number;
  arcHalfAngle: number;
  windup: number;
  active: number;
  recovery: number;
  knockback: number;
  energyCost: number;
  ultimateGain: number;
  stunDuration: number;
  breaksWeakness?: boolean;
  pullsEnemies?: boolean;
  healAmount?: number;
  color: number;
}

/** Hero-specific sweeping Cleave attacks preserving distinct combat identities. */
export const HERO_CLEAVE_CONFIGS: Readonly<Record<PlayableHeroId, HeroCleaveConfig>> = {
  laringa: {
    id: 'laringa_ember_cleave',
    label: 'Ember Cleave',
    damage: 62,
    range: 3.55,
    arcHalfAngle: 1.85,
    windup: 0.08,
    active: 0.22,
    recovery: 0.22,
    knockback: 5.2,
    energyCost: 14,
    ultimateGain: 12,
    stunDuration: 0.42,
    breaksWeakness: true,
    color: 0xff6e24,
  },
  mota: {
    id: 'mota_void_sweep',
    label: 'Void Sweep',
    damage: 44,
    range: 4.35,
    arcHalfAngle: 1.72,
    windup: 0.1,
    active: 0.24,
    recovery: 0.24,
    knockback: 0,
    energyCost: 16,
    ultimateGain: 12,
    stunDuration: 0.55,
    pullsEnemies: true,
    color: 0xa855f7,
  },
  chawn: {
    id: 'chawn_radiant_arc',
    label: 'Radiant Arc',
    damage: 36,
    range: 3.95,
    arcHalfAngle: 1.65,
    windup: 0.09,
    active: 0.22,
    recovery: 0.22,
    knockback: 2.8,
    energyCost: 15,
    ultimateGain: 12,
    stunDuration: 0.4,
    healAmount: 18,
    color: 0x38bdf8,
  },
};

export interface HeroFinisherConfig {
  id: string;
  label: string;
  maxDistance: number;
  maxFacingAngle: number;
  eligibleHpRatio: number;
  damage: number;
  windup: number;
  executeAt: number;
  duration: number;
  aoeRadius: number;
  splashDamage: number;
  ultimateGain: number;
  healAmount?: number;
  shieldAmount?: number;
  shieldDuration?: number;
  pullsEnemies?: boolean;
  color: number;
  secondaryColor: number;
}

/** Hero-specific contextual Finishers with strict eligibility thresholds. */
export const HERO_FINISHER_CONFIGS: Readonly<Record<PlayableHeroId, HeroFinisherConfig>> = {
  laringa: {
    id: 'laringa_sura_execution',
    label: 'Sura Execution',
    maxDistance: 3.1,
    maxFacingAngle: 1.4,
    eligibleHpRatio: 0.35,
    damage: 240,
    windup: 0.16,
    executeAt: 0.22,
    duration: 0.58,
    aoeRadius: 3.4,
    splashDamage: 42,
    ultimateGain: 20,
    color: 0xff511a,
    secondaryColor: 0xffd166,
  },
  mota: {
    id: 'mota_rift_collapse',
    label: 'Rift Collapse',
    maxDistance: 3.6,
    maxFacingAngle: 1.45,
    eligibleHpRatio: 0.35,
    damage: 195,
    windup: 0.18,
    executeAt: 0.24,
    duration: 0.6,
    aoeRadius: 4.2,
    splashDamage: 56,
    ultimateGain: 20,
    pullsEnemies: true,
    color: 0xa855f7,
    secondaryColor: 0xf0abfc,
  },
  chawn: {
    id: 'chawn_soul_purify',
    label: 'Soul Purify',
    maxDistance: 3.5,
    maxFacingAngle: 1.45,
    eligibleHpRatio: 0.35,
    damage: 170,
    windup: 0.16,
    executeAt: 0.22,
    duration: 0.56,
    aoeRadius: 4.6,
    splashDamage: 32,
    ultimateGain: 20,
    healAmount: 36,
    shieldAmount: 45,
    shieldDuration: 4.5,
    color: 0x38bdf8,
    secondaryColor: 0xdcfce7,
  },
};

/** Controlled authoritative combat time dilation (shared multiplayer-ready bounds). */
export const COMBAT_TIME_DILATION_CONFIG = {
  minScale: 0.2,
  maxScale: 1.0,
  maxDurationSec: 0.85,
  parrySlowMoScale: 0.38,
  parrySlowMoSec: 0.28,
  finisherSlowMoScale: 0.44,
  finisherSlowMoSec: 0.34,
} as const;

/** Independent active combat balance for Byakko (always weaker than Laringa's main attacks). */
export const BYAKKO_COMBAT_CONFIG = {
  aggroRange: 13.5,
  claw: { damage: 18, range: 2.35, cooldown: 1.55, recovery: 0.42, knockback: 1.8 },
  bite: { damage: 24, range: 2.15, cooldown: 2.45, recovery: 0.5, knockback: 2.5, interrupts: true },
  pounce: {
    damage: 30,
    minRange: 3.1,
    maxRange: 6.8,
    cooldown: 4.9,
    windup: 0.24,
    lungeSpeed: 12.5,
    recovery: 0.62,
    knockback: 4.2,
    stunDuration: 0.65,
    breaksWeakness: true,
    interrupts: true,
  },
  followUp: { damage: 22, cooldown: 2.3, windowAfterPlayerHitSec: 2.0 },
  assaultStrikeDamage: 56,
  globalAttackGapSec: 0.72,
  preferredFlankRadius: 2.05,
} as const;

/**
 * Hero-specific combat kits with completely distinct damage values, ranges, AoEs,
 * cooldowns, energy costs, and tactical roles.
 */
export const HERO_COMBAT_PROFILES: Record<PlayableHeroId, HeroCombatProfile> = {
  laringa: {
    heroId: 'laringa',
    displayName: 'Laringa',
    title: 'The Sura Striker',
    accentHex: '#ff7a2c',
    secondaryHex: '#ffd166',
    maxHp: 320,
    maxEnergy: 100,
    energyRegenPerSec: 12,
    maxUltimate: 100,
    comboChain: [
      {
        id: 'laringa_jab',
        label: 'Ember Jab',
        damage: 32,
        range: 2.55,
        aoeRadius: 1.35,
        arcHalfAngle: 1.05,
        windup: 0.06,
        active: 0.12,
        recovery: 0.16,
        knockback: 1.5,
        lungeSpeed: 3.2,
        energyGain: 4,
        ultimateGain: 6,
        color: 0xff8a30,
      },
      {
        id: 'laringa_cross',
        label: 'Blaze Cross',
        damage: 38,
        range: 2.75,
        aoeRadius: 1.45,
        arcHalfAngle: 1.1,
        windup: 0.07,
        active: 0.13,
        recovery: 0.17,
        knockback: 2.1,
        lungeSpeed: 3.8,
        energyGain: 5,
        ultimateGain: 7,
        color: 0xff6b22,
      },
      {
        id: 'laringa_knee',
        label: 'Ember Knee',
        damage: 46,
        range: 2.85,
        aoeRadius: 1.65,
        arcHalfAngle: 1.2,
        windup: 0.08,
        active: 0.14,
        recovery: 0.19,
        knockback: 3.0,
        lungeSpeed: 4.5,
        energyGain: 6,
        ultimateGain: 8,
        color: 0xff511a,
      },
      {
        id: 'laringa_roundhouse',
        label: 'Sura Kick',
        damage: 64,
        range: 3.2,
        aoeRadius: 2.2,
        arcHalfAngle: 1.45,
        windup: 0.11,
        active: 0.16,
        recovery: 0.25,
        knockback: 5.8,
        lungeSpeed: 5.2,
        energyGain: 8,
        ultimateGain: 11,
        color: 0xffb347,
      },
    ],
    chargeTiers: [
      {
        level: 1,
        label: 'Crusher Fist',
        minHoldSec: 0.19,
        damage: 86,
        range: 3.1,
        aoeRadius: 2.25,
        knockback: 5.2,
        stunDuration: 0.45,
        energyGain: 6,
        ultimateGain: 12,
        color: 0xff8c2b,
      },
      {
        level: 2,
        label: 'Blaze Upper',
        minHoldSec: 0.56,
        damage: 132,
        range: 3.45,
        aoeRadius: 2.9,
        knockback: 7.4,
        stunDuration: 0.85,
        energyGain: 9,
        ultimateGain: 16,
        breaksWeakness: true,
        color: 0xff591c,
      },
      {
        level: 3,
        label: 'Meteor Palm',
        minHoldSec: 0.98,
        damage: 184,
        range: 3.85,
        aoeRadius: 3.8,
        knockback: 10.2,
        stunDuration: 1.25,
        energyGain: 12,
        ultimateGain: 22,
        breaksWeakness: true,
        color: 0xffdf78,
      },
    ],
    abilities: {
      dodge: {
        slot: 'dodge',
        id: 'laringa_step_dash',
        name: 'Step Dash',
        shortLabel: 'Dodge',
        archetype: 'dodge',
        damage: 0,
        range: 3.6,
        aoeRadius: 0,
        cooldown: 1.1,
        energyCost: 0,
        ultimateGain: 0,
        windup: 0,
        active: 0.22,
        recovery: 0.08,
        knockback: 0,
        iFrameDuration: 0.28,
        dashSpeed: 14.5,
        color: 0xff9b4a,
        secondaryColor: 0x3b1a10,
      },
      skill1: {
        slot: 'skill1',
        id: 'ember_dash',
        name: 'Ember Dash',
        shortLabel: 'Dash',
        archetype: 'dash_strike',
        damage: 72,
        range: 5.4,
        aoeRadius: 2.15,
        cooldown: 4.5,
        energyCost: 18,
        ultimateGain: 14,
        windup: 0.07,
        active: 0.22,
        recovery: 0.16,
        knockback: 5.2,
        dashSpeed: 17.5,
        interrupts: true,
        color: 0xff6e24,
        secondaryColor: 0xffd268,
      },
      skill2: {
        slot: 'skill2',
        id: 'sura_breaker',
        name: 'Sura Breaker',
        shortLabel: 'Break',
        archetype: 'aoe_slam',
        damage: 98,
        range: 3.1,
        aoeRadius: 3.6,
        cooldown: 6.5,
        energyCost: 26,
        ultimateGain: 18,
        windup: 0.18,
        active: 0.18,
        recovery: 0.24,
        knockback: 7.8,
        stunDuration: 1.05,
        breaksWeakness: true,
        interrupts: true,
        color: 0xff3f18,
        secondaryColor: 0xffb347,
      },
      special: {
        slot: 'special',
        id: 'byakko_assault',
        name: 'Byakko Assault',
        shortLabel: 'Assault',
        archetype: 'byakko_assault',
        damage: 118,
        range: 7.6,
        aoeRadius: 3.9,
        cooldown: 11.0,
        energyCost: 34,
        ultimateGain: 24,
        windup: 0.12,
        active: 0.28,
        recovery: 0.24,
        knockback: 8.6,
        stunDuration: 1.3,
        breaksWeakness: true,
        interrupts: true,
        color: 0x4fc3ff,
        secondaryColor: 0xff8c2b,
      },
      ultimate: {
        slot: 'ultimate',
        id: 'abyssal_form',
        name: 'Abyssal Form',
        shortLabel: 'Ult',
        archetype: 'abyssal_ultimate',
        damage: 235,
        range: 4.5,
        aoeRadius: 5.6,
        cooldown: 0, // Uses separate Ultimate energy meter
        energyCost: 0,
        ultimateCost: 100,
        ultimateGain: 0,
        windup: 0.22,
        active: 0.34,
        recovery: 0.3,
        knockback: 12.0,
        stunDuration: 1.85,
        breaksWeakness: true,
        interrupts: true,
        color: 0x48a8ff,
        secondaryColor: 0xe6f6ff,
      },
    },
  },

  mota: {
    heroId: 'mota',
    displayName: 'Mota Khassi',
    title: 'The Gravity Architect',
    accentHex: '#a855f7',
    secondaryHex: '#e879f9',
    maxHp: 360,
    maxEnergy: 120,
    energyRegenPerSec: 15,
    maxUltimate: 100,
    comboChain: [
      {
        id: 'mota_void_bolt',
        label: 'Void Bolt',
        damage: 26,
        range: 9.8,
        aoeRadius: 1.5,
        arcHalfAngle: 0.8,
        windup: 0.1,
        active: 0.12,
        recovery: 0.2,
        knockback: 1.6,
        lungeSpeed: 0,
        energyGain: 5,
        ultimateGain: 6,
        isProjectile: true,
        projectileSpeed: 16.5,
        color: 0xa855f7,
      },
      {
        id: 'mota_null_shard',
        label: 'Null Shard',
        damage: 31,
        range: 9.8,
        aoeRadius: 1.75,
        arcHalfAngle: 0.85,
        windup: 0.11,
        active: 0.12,
        recovery: 0.21,
        knockback: 2.0,
        lungeSpeed: 0,
        energyGain: 6,
        ultimateGain: 7,
        isProjectile: true,
        projectileSpeed: 17.5,
        color: 0xc084fc,
      },
      {
        id: 'mota_arcane_pulse',
        label: 'Arcane Pulse',
        damage: 42,
        range: 8.5,
        aoeRadius: 2.75,
        arcHalfAngle: 1.2,
        windup: 0.15,
        active: 0.16,
        recovery: 0.26,
        knockback: 4.1,
        lungeSpeed: 0,
        energyGain: 8,
        ultimateGain: 10,
        isProjectile: true,
        projectileSpeed: 14.0,
        color: 0xe879f9,
      },
    ],
    chargeTiers: [
      {
        level: 1,
        label: 'Gravity Orb',
        minHoldSec: 0.19,
        damage: 70,
        range: 9.0,
        aoeRadius: 2.8,
        knockback: -2.2,
        stunDuration: 0.45,
        energyGain: 6,
        ultimateGain: 11,
        pullsEnemies: true,
        color: 0x9333ea,
      },
      {
        level: 2,
        label: 'Rift Implosion',
        minHoldSec: 0.56,
        damage: 106,
        range: 9.2,
        aoeRadius: 3.6,
        knockback: -4.4,
        stunDuration: 0.9,
        energyGain: 9,
        ultimateGain: 15,
        pullsEnemies: true,
        color: 0xc026d3,
      },
      {
        level: 3,
        label: 'Singularity Orb',
        minHoldSec: 0.98,
        damage: 148,
        range: 9.6,
        aoeRadius: 4.4,
        knockback: -6.5,
        stunDuration: 1.35,
        energyGain: 12,
        ultimateGain: 21,
        pullsEnemies: true,
        breaksWeakness: true,
        color: 0xf0abfc,
      },
    ],
    abilities: {
      dodge: {
        slot: 'dodge',
        id: 'void_blink',
        name: 'Void Blink',
        shortLabel: 'Blink',
        archetype: 'dodge',
        damage: 0,
        range: 4.0,
        aoeRadius: 0,
        cooldown: 1.35,
        energyCost: 0,
        ultimateGain: 0,
        windup: 0,
        active: 0.22,
        recovery: 0.1,
        knockback: 0,
        iFrameDuration: 0.3,
        dashSpeed: 15.5,
        color: 0x9333ea,
        secondaryColor: 0x2e1065,
      },
      skill1: {
        slot: 'skill1',
        id: 'void_pull',
        name: 'Void Pull',
        shortLabel: 'Pull',
        archetype: 'void_pull',
        damage: 44,
        range: 9.2,
        aoeRadius: 5.6,
        cooldown: 5.5,
        energyCost: 22,
        ultimateGain: 15,
        windup: 0.12,
        active: 0.22,
        recovery: 0.2,
        knockback: 0,
        pullStrength: 11.5,
        interrupts: true,
        color: 0x9333ea,
        secondaryColor: 0xe879f9,
      },
      skill2: {
        slot: 'skill2',
        id: 'singularity',
        name: 'Singularity',
        shortLabel: 'Vortex',
        archetype: 'singularity_vortex',
        damage: 80,
        range: 8.6,
        aoeRadius: 4.4,
        cooldown: 7.5,
        energyCost: 30,
        ultimateGain: 19,
        windup: 0.15,
        active: 0.25,
        recovery: 0.24,
        knockback: 0,
        pullStrength: 6.2,
        vortexDuration: 2.8,
        color: 0x7e22ce,
        secondaryColor: 0xf0abfc,
      },
      special: {
        slot: 'special',
        id: 'gravity_crush',
        name: 'Gravity Crush',
        shortLabel: 'Crush',
        archetype: 'gravity_crush',
        damage: 110,
        range: 8.0,
        aoeRadius: 4.8,
        cooldown: 12.0,
        energyCost: 40,
        ultimateGain: 25,
        windup: 0.22,
        active: 0.24,
        recovery: 0.28,
        knockback: 3.2,
        stunDuration: 1.55,
        breaksWeakness: true,
        interrupts: true,
        color: 0xc026d3,
        secondaryColor: 0x581c87,
      },
      ultimate: {
        slot: 'ultimate',
        id: 'abyssal_graviton',
        name: 'Abyssal Graviton',
        shortLabel: 'Ult',
        archetype: 'abyssal_graviton',
        damage: 210,
        range: 9.0,
        aoeRadius: 6.6,
        cooldown: 0,
        energyCost: 0,
        ultimateCost: 100,
        ultimateGain: 0,
        windup: 0.28,
        active: 0.36,
        recovery: 0.32,
        knockback: 6.5,
        pullStrength: 13.0,
        stunDuration: 2.0,
        breaksWeakness: true,
        interrupts: true,
        color: 0xa855f7,
        secondaryColor: 0xf5d0fe,
      },
    },
  },

  chawn: {
    heroId: 'chawn',
    displayName: 'Chawn',
    title: 'The Soul Warden',
    accentHex: '#38bdf8',
    secondaryHex: '#a5f3fc',
    maxHp: 290,
    maxEnergy: 120,
    energyRegenPerSec: 16,
    maxUltimate: 100,
    comboChain: [
      {
        id: 'chawn_wisp',
        label: 'Spirit Wisp',
        damage: 22,
        range: 9.2,
        aoeRadius: 1.35,
        arcHalfAngle: 0.8,
        windup: 0.08,
        active: 0.12,
        recovery: 0.18,
        knockback: 1.2,
        lungeSpeed: 0,
        energyGain: 6,
        ultimateGain: 6,
        isProjectile: true,
        projectileSpeed: 18.0,
        color: 0x38bdf8,
      },
      {
        id: 'chawn_lance',
        label: 'Azure Lance',
        damage: 27,
        range: 9.4,
        aoeRadius: 1.5,
        arcHalfAngle: 0.8,
        windup: 0.09,
        active: 0.12,
        recovery: 0.19,
        knockback: 1.8,
        lungeSpeed: 0,
        energyGain: 7,
        ultimateGain: 7,
        isProjectile: true,
        projectileSpeed: 19.5,
        color: 0x67e8f9,
      },
      {
        id: 'chawn_ring',
        label: 'Soul Ring',
        damage: 35,
        range: 8.6,
        aoeRadius: 2.5,
        arcHalfAngle: 1.1,
        windup: 0.12,
        active: 0.15,
        recovery: 0.24,
        knockback: 3.2,
        lungeSpeed: 0,
        energyGain: 9,
        ultimateGain: 10,
        isProjectile: true,
        projectileSpeed: 15.5,
        color: 0x22d3ee,
      },
    ],
    chargeTiers: [
      {
        level: 1,
        label: 'Soul Bolt',
        minHoldSec: 0.19,
        damage: 58,
        range: 9.2,
        aoeRadius: 2.4,
        knockback: 2.6,
        stunDuration: 0.4,
        energyGain: 7,
        ultimateGain: 11,
        healAmount: 10,
        color: 0x38bdf8,
      },
      {
        level: 2,
        label: 'Radiant Surge',
        minHoldSec: 0.56,
        damage: 88,
        range: 9.5,
        aoeRadius: 3.1,
        knockback: 4.0,
        stunDuration: 0.75,
        energyGain: 10,
        ultimateGain: 15,
        healAmount: 18,
        color: 0x22d3ee,
      },
      {
        level: 3,
        label: 'Pure Flare',
        minHoldSec: 0.98,
        damage: 124,
        range: 10.0,
        aoeRadius: 3.9,
        knockback: 5.8,
        stunDuration: 1.1,
        energyGain: 12,
        ultimateGain: 20,
        healAmount: 28,
        breaksWeakness: true,
        color: 0xa5f3fc,
      },
    ],
    abilities: {
      dodge: {
        slot: 'dodge',
        id: 'mist_glide',
        name: 'Mist Glide',
        shortLabel: 'Glide',
        archetype: 'dodge',
        damage: 0,
        range: 3.8,
        aoeRadius: 0,
        cooldown: 1.2,
        energyCost: 0,
        ultimateGain: 0,
        windup: 0,
        active: 0.22,
        recovery: 0.08,
        knockback: 0,
        iFrameDuration: 0.3,
        dashSpeed: 15.0,
        color: 0x67e8f9,
        secondaryColor: 0x0c4a6e,
      },
      skill1: {
        slot: 'skill1',
        id: 'healing_pulse',
        name: 'Healing Pulse',
        shortLabel: 'Heal',
        archetype: 'healing_pulse',
        damage: 20,
        range: 0,
        aoeRadius: 5.8,
        cooldown: 6.0,
        energyCost: 20,
        ultimateGain: 14,
        windup: 0.1,
        active: 0.2,
        recovery: 0.18,
        knockback: 2.8,
        healAmount: 48,
        color: 0x34d399,
        secondaryColor: 0x67e8f9,
      },
      skill2: {
        slot: 'skill2',
        id: 'spirit_binding',
        name: 'Spirit Binding',
        shortLabel: 'Bind',
        archetype: 'spirit_bind',
        damage: 64,
        range: 8.8,
        aoeRadius: 3.3,
        cooldown: 7.0,
        energyCost: 26,
        ultimateGain: 18,
        windup: 0.12,
        active: 0.18,
        recovery: 0.2,
        knockback: 0.8,
        stunDuration: 1.95,
        interrupts: true,
        color: 0x0ea5e9,
        secondaryColor: 0xbae6fd,
      },
      special: {
        slot: 'special',
        id: 'celestial_barrier',
        name: 'Celestial Barrier',
        shortLabel: 'Shield',
        archetype: 'celestial_barrier',
        damage: 32,
        range: 0,
        aoeRadius: 4.5,
        cooldown: 13.0,
        energyCost: 35,
        ultimateGain: 22,
        windup: 0.1,
        active: 0.2,
        recovery: 0.16,
        knockback: 4.5,
        shieldAmount: 85,
        shieldDuration: 6.5,
        interrupts: true,
        color: 0x38bdf8,
        secondaryColor: 0xe0f2fe,
      },
      ultimate: {
        slot: 'ultimate',
        id: 'soul_ascension',
        name: 'Soul Ascension',
        shortLabel: 'Ult',
        archetype: 'soul_ascension',
        damage: 174,
        range: 0,
        aoeRadius: 6.8,
        cooldown: 0,
        energyCost: 0,
        ultimateCost: 100,
        ultimateGain: 0,
        windup: 0.22,
        active: 0.34,
        recovery: 0.28,
        knockback: 7.5,
        healAmount: 90,
        shieldAmount: 65,
        shieldDuration: 5.5,
        stunDuration: 1.4,
        breaksWeakness: true,
        interrupts: true,
        color: 0x22d3ee,
        secondaryColor: 0xdcfce7,
      },
    },
  },
};
