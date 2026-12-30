import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BLOCK_PARRY_CONFIG,
  COMBAT_TIME_DILATION_CONFIG,
  HERO_CLEAVE_CONFIGS,
  HERO_COMBAT_PROFILES,
  HERO_FINISHER_CONFIGS,
} from './combatConfig';
import {
  applyDamageToPlayer,
  createInitialCombatState,
  createInitialCombatWorld,
  getFinisherEligibility,
  getHeroCombatHudSummary,
  pressPrimaryAttack,
  releasePrimaryAttack,
  requestCombatTimeDilation,
  setBlockStance,
  stepCombatSystem,
  triggerAbility,
  triggerCleaveAttack,
  tryExecuteFinisher,
  type CombatEnemy,
  type CombatEvent,
} from './combatSystem';
import {
  DEFAULT_COMBAT_AUTHORITY_RULES,
  createLocalControlOwnership,
  createPlayerIdentity,
  deserializeCombatReplicationSnapshot,
  serializeCombatReplicationSnapshot,
  validateCombatTimeScaleTransition,
  validateCoopParty,
} from './coopFoundation';
import type { PlayerState } from './types';

function makePlayer(overrides: Partial<PlayerState> = {}): PlayerState {
  return {
    x: 0,
    y: 0,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    yaw: 0, // facing +Z
    grounded: true,
    groundY: 0,
    coyoteTimer: 0,
    jumpBufferTimer: 0,
    landTimer: 0,
    lastLandingSpeed: 0,
    locomotion: 'idle',
    moveSpeed: 0,
    gaitPhase: 0,
    wasGrounded: true,
    squashY: 1,
    squashVel: 0,
    ...overrides,
  };
}

function makeEnemy(overrides: Partial<CombatEnemy> = {}): CombatEnemy {
  return {
    id: 'test_enemy_1',
    name: 'Test Husk',
    archetype: 'husk',
    x: 0,
    y: 0,
    z: 2.0,
    homeX: 0,
    homeZ: 2.0,
    yaw: Math.PI,
    radius: 0.55,
    hp: 200,
    maxHp: 200,
    speed: 2.0,
    attackDamage: 50,
    attackRange: 2.3,
    attackCooldown: 2.0,
    attackTimer: 1.5,
    state: 'idle',
    stateTimer: 0,
    windupDuration: 0.6,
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
    ...overrides,
  };
}

// ---------------------------------------------------------------------------
// 1. Block & Timed Parry
// ---------------------------------------------------------------------------

test('SF-3: block reduces frontal damage, timed parry negates damage + staggers attacker + opens counter window, failed parry incurs penalty', () => {
  const state = createInitialCombatState('laringa');
  const player = makePlayer({ yaw: 0 });
  const attacker = makeEnemy({ id: 'parry_foe', x: 0, z: 2.0, state: 'attack' });
  const events: CombatEvent[] = [];

  // Enter block stance (fresh Q press opens timed parry window)
  setBlockStance(state, true, true, player, events);
  assert.equal(state.blockActive, true);
  assert.ok(state.parryWindowTimer > 0);
  assert.ok(events.some((e) => e.kind === 'block_start'));

  // Strike arrives INSIDE timed parry window -> PERFECT PARRY!
  const dmgParry = applyDamageToPlayer(state, player, 60, attacker.x, attacker.z, events, { attacker });
  assert.equal(dmgParry, 0);
  assert.equal(state.hp, state.maxHp);
  assert.equal(attacker.state, 'stagger');
  assert.ok(attacker.stunTimer >= BLOCK_PARRY_CONFIG.perfectParryStaggerSec);
  assert.ok(attacker.exposedTimer >= BLOCK_PARRY_CONFIG.perfectParryExposedSec);
  assert.ok(state.counterWindowTimer > 0);
  assert.ok(state.timeScale.scale < 1.0, 'Perfect parry triggers controlled slow motion');
  assert.ok(events.some((e) => e.kind === 'parry_success'));
  assert.ok(events.some((e) => e.kind === 'counter_ready'));

  // Holding Q past parry window turns into normal block (reduces frontal damage by 72%, no free parry)
  const world = createInitialCombatWorld();
  world.enemies = [];
  for (let i = 0; i < 25; i++) stepCombatSystem(state, player, world, 0.02, events);
  assert.equal(state.parryWindowTimer, 0);
  state.counterWindowTimer = 0;
  setBlockStance(state, true, false, player, events);
  const hpBeforeBlock = state.hp;
  const reduced = applyDamageToPlayer(state, player, 100, 0, 2.0, events);
  assert.ok(reduced > 0 && reduced <= 30, `Expected 72% block reduction on 100 dmg, got ${reduced}`);
  assert.equal(state.hp, hpBeforeBlock - reduced);
  assert.ok(events.some((e) => e.kind === 'block_hit'));

  // Releasing Q from normal block ends cleanly without whiff penalty
  setBlockStance(state, false, false, player, events);
  assert.equal(state.blockActive, false);
  assert.equal(state.parryRecoveryTimer, 0);

  // Let brief block hitstun expire, then tap & release Q immediately without connecting -> FAILED PARRY penalty!
  for (let i = 0; i < 20; i++) stepCombatSystem(state, player, world, 0.02, events);
  const energyBeforeWhiff = state.energy;
  setBlockStance(state, true, true, player, events);
  setBlockStance(state, false, false, player, events);
  assert.ok(state.parryRecoveryTimer > 0, 'Whiffed parry must enter recovery penalty');
  assert.ok(state.energy < energyBeforeWhiff, 'Whiffed parry must drain energy');
  assert.ok(events.some((e) => e.kind === 'parry_fail'));
});

test('SF-3: block does not protect against attacks from behind', () => {
  const state = createInitialCombatState('laringa');
  const player = makePlayer({ yaw: 0 }); // facing +Z
  const events: CombatEvent[] = [];
  setBlockStance(state, true, true, player, events);
  // Attack comes from -Z (behind player)
  const backDmg = applyDamageToPlayer(state, player, 50, 0, -2.5, events);
  assert.equal(backDmg, 50, 'Attack from behind must bypass frontal block/parry');
});

// ---------------------------------------------------------------------------
// 2. Sweeping Multi-Target Cleave & Deduplication
// ---------------------------------------------------------------------------

test('SF-3: sweeping cleave hits multiple enemies once each per swing and preserves three-hero identities', () => {
  // Laringa: wide Ember Cleave + knockback + guard break bias
  const lState = createInitialCombatState('laringa');
  const player = makePlayer({ yaw: 0 });
  const eLeft = makeEnemy({ id: 'c_left', x: -2.0, z: 1.5, hp: 300, maxHp: 300 });
  const eCenter = makeEnemy({ id: 'c_mid', x: 0.0, z: 2.5, hp: 300, maxHp: 300 });
  const eRight = makeEnemy({ id: 'c_right', x: 2.0, z: 1.5, hp: 300, maxHp: 300 });
  const eBehind = makeEnemy({ id: 'c_back', x: 0.0, z: -3.0, hp: 300, maxHp: 300 });
  const world = { enemies: [eLeft, eCenter, eRight, eBehind], projectiles: [], vortices: [], nextId: 1 };
  const events: CombatEvent[] = [];

  assert.equal(triggerCleaveAttack(lState, player, world, events), true);
  for (let i = 0; i < 45; i++) stepCombatSystem(lState, player, world, 0.02, events);

  const hitsById = new Map<string, number>();
  for (const ev of events) {
    if (ev.kind === 'hit' && ev.enemyId) {
      hitsById.set(ev.enemyId, (hitsById.get(ev.enemyId) ?? 0) + 1);
    }
  }
  assert.equal(hitsById.get('c_left'), 1, 'Left enemy must be hit EXACTLY once');
  assert.equal(hitsById.get('c_mid'), 1, 'Center enemy must be hit EXACTLY once');
  assert.equal(hitsById.get('c_right'), 1, 'Right enemy must be hit EXACTLY once');
  assert.equal(hitsById.get('c_back') ?? 0, 0, 'Enemy behind outside arc must NOT be hit');

  // Counter-cleave after perfect parry deals bonus damage for 0 energy
  const cState = createInitialCombatState('laringa');
  cState.counterWindowTimer = 1.5;
  cState.energy = 0;
  const counterFoe = makeEnemy({ id: 'ctr', x: 0, z: 2.0, hp: 400, maxHp: 400 });
  const cWorld = { enemies: [counterFoe], projectiles: [], vortices: [], nextId: 1 };
  const cEvs: CombatEvent[] = [];
  pressPrimaryAttack(cState);
  releasePrimaryAttack(cState, player, cWorld, cEvs);
  assert.equal(cState.activeKind, 'cleave', 'Tapping J during counter window triggers Counter Cleave');
  for (let i = 0; i < 35; i++) stepCombatSystem(cState, player, cWorld, 0.02, cEvs);
  assert.ok(400 - counterFoe.hp > HERO_CLEAVE_CONFIGS.laringa.damage * 1.3);

  // Mota Khassi Void Sweep pulls enemies inward
  const mState = createInitialCombatState('mota');
  const pullFoe = makeEnemy({ id: 'm_pull', x: 0, z: 3.6, hp: 300, maxHp: 300 });
  const mWorld = { enemies: [pullFoe], projectiles: [], vortices: [], nextId: 1 };
  triggerCleaveAttack(mState, player, mWorld, []);
  for (let i = 0; i < 30; i++) stepCombatSystem(mState, player, mWorld, 0.02, []);
  assert.ok(pullFoe.z < 3.6, 'Mota Void Sweep must pull enemy inward');

  // Chawn Radiant Arc restores real HP on hit
  const chState = createInitialCombatState('chawn');
  chState.hp = 150;
  const healFoe = makeEnemy({ id: 'ch_hit', x: 0, z: 2.6, hp: 300, maxHp: 300 });
  const chWorld = { enemies: [healFoe], projectiles: [], vortices: [], nextId: 1 };
  triggerCleaveAttack(chState, player, chWorld, []);
  for (let i = 0; i < 30; i++) stepCombatSystem(chState, player, chWorld, 0.02, []);
  assert.equal(chState.hp, 150 + (HERO_CLEAVE_CONFIGS.chawn.healAmount ?? 0));
});

// ---------------------------------------------------------------------------
// 3. Contextual Finishers (Strict Eligibility Validation)
// ---------------------------------------------------------------------------

test('SF-3: finishers reject ineligible enemies and execute cleanly on eligible targets across all 3 heroes', () => {
  const player = makePlayer({ yaw: 0 });
  const state = createInitialCombatState('laringa');

  // Full-HP idle enemy must be strictly rejected
  const healthy = makeEnemy({ id: 'fin_healthy', x: 0, z: 2.0, hp: 200, maxHp: 200, state: 'idle' });
  assert.equal(getFinisherEligibility(state, player, healthy).eligible, false);
  assert.equal(getFinisherEligibility(state, player, healthy).reason, 'enemy_not_vulnerable');

  const rejEvents: CombatEvent[] = [];
  assert.equal(
    tryExecuteFinisher(state, player, { enemies: [healthy], projectiles: [], vortices: [], nextId: 1 }, rejEvents, healthy.id),
    false
  );
  assert.ok(rejEvents.some((e) => e.kind === 'finisher_rejected'));

  // Out-of-range staggered enemy rejected
  const far = makeEnemy({ id: 'fin_far', x: 0, z: 12.0, hp: 20, maxHp: 200, state: 'stagger' });
  assert.equal(getFinisherEligibility(state, player, far).reason, 'out_of_range');

  // Wrong facing angle rejected
  const behind = makeEnemy({ id: 'fin_back', x: 0, z: -2.0, hp: 20, maxHp: 200, state: 'stagger' });
  assert.equal(getFinisherEligibility(state, player, behind).reason, 'bad_facing');

  // Eligible low-HP / exposed / staggered execution across Laringa, Mota, Chawn
  for (const heroId of ['laringa', 'mota', 'chawn'] as const) {
    const hState = createInitialCombatState(heroId);
    hState.hp = Math.min(hState.maxHp - 50, hState.hp);
    const target = makeEnemy({ id: `fin_${heroId}`, x: 0, z: 2.2, hp: 55, maxHp: 220, state: 'stagger', exposedTimer: 2.0 });
    const world = { enemies: [target], projectiles: [], vortices: [], nextId: 1 };
    const evs: CombatEvent[] = [];
    assert.equal(tryExecuteFinisher(hState, player, world, evs, target.id), true);
    assert.equal(hState.activeKind, 'finisher');
    assert.ok(hState.iFrameTimer > 0, 'Finisher must grant controlled i-frames during execution');
    for (let i = 0; i < 45; i++) stepCombatSystem(hState, player, world, 0.025, evs);
    assert.equal(target.state, 'dead', `${heroId} finisher must defeat low-HP vulnerable target`);
    assert.ok(evs.some((e) => e.kind === 'finisher_execute'));
    assert.equal(hState.activeKind, 'none', 'Finisher must return cleanly to idle state');
    if (heroId === 'chawn') {
      assert.ok(hState.shield >= (HERO_FINISHER_CONFIGS.chawn.shieldAmount ?? 0));
    }
  }
});

// ---------------------------------------------------------------------------
// 4. Shared Authoritative Combat Slow Motion (Time Dilation)
// ---------------------------------------------------------------------------

test('SF-3: controlled combat time dilation scales simulation consistently, expires in real time, and enforces authority validation', () => {
  const player = makePlayer();
  const slow = createInitialCombatState('laringa');
  const normal = createInitialCombatState('laringa');
  const foeSlow = makeEnemy({ id: 'ts_slow', x: 0, z: 8, state: 'chase' });
  const foeNorm = makeEnemy({ id: 'ts_norm', x: 0, z: 8, state: 'chase' });
  const evs: CombatEvent[] = [];

  // Out-of-bounds scale/duration are clamped cleanly
  assert.equal(requestCombatTimeDilation(slow, 0.01, 5.0, 'authority', evs, player), true);
  assert.equal(slow.timeScale.scale, COMBAT_TIME_DILATION_CONFIG.minScale);
  assert.equal(slow.timeScale.remainingSec, COMBAT_TIME_DILATION_CONFIG.maxDurationSec);
  assert.equal(slow.timeScale.owner, 'host_server');

  // Step 10 frames: enemy under authoritative time dilation moves strictly slower than un-dilated enemy
  const slowWorld = { enemies: [foeSlow], projectiles: [], vortices: [], nextId: 1 };
  const normWorld = { enemies: [foeNorm], projectiles: [], vortices: [], nextId: 1 };
  for (let i = 0; i < 10; i++) {
    stepCombatSystem(slow, player, slowWorld, 0.02, evs);
    stepCombatSystem(normal, player, normWorld, 0.02, []);
  }
  const slowDist = 8 - foeSlow.z;
  const normDist = 8 - foeNorm.z;
  assert.ok(slowDist < normDist * 0.4, `Dilated enemy must move much slower (${slowDist} vs ${normDist})`);

  // Changing local visualSlowMoPulse alone must NEVER alter authoritative simulation outcomes
  slow.visualSlowMoPulse = 0;
  const zBefore = foeSlow.z;
  stepCombatSystem(slow, player, slowWorld, 0.02, evs);
  const deltaA = zBefore - foeSlow.z;
  slow.visualSlowMoPulse = 1.0;
  const zMid = foeSlow.z;
  stepCombatSystem(slow, player, slowWorld, 0.02, evs);
  const deltaB = zMid - foeSlow.z;
  assert.ok(Math.abs(deltaA - deltaB) < 1e-4, 'Visual slow-mo pulse must never affect simulation delta');

  // Time dilation always expires back to 1.0 cleanly in real time
  for (let i = 0; i < 60; i++) stepCombatSystem(slow, player, slowWorld, 0.02, evs);
  assert.equal(slow.timeScale.scale, 1.0);
  assert.ok(evs.some((e) => e.kind === 'time_dilation_end'));
});

// ---------------------------------------------------------------------------
// 5. Three-Hero Co-op Foundation, Serialization, Authority & Existing Preservation
// ---------------------------------------------------------------------------

test('SF-3: serializable combat snapshots, time-scale authority validation, 3-human party rules, and existing systems preserved', () => {
  const p1 = createPlayerIdentity('u1', 'laringa', false);
  const p2 = createPlayerIdentity('u2', 'mota', true);
  const p3 = createPlayerIdentity('u3', 'chawn', false);
  assert.equal(validateCoopParty([p1, p2, p3]).valid, true);
  assert.equal(createLocalControlOwnership(p2).allowAiSubstitution, false);

  assert.equal(DEFAULT_COMBAT_AUTHORITY_RULES.blockParryResolution, 'host_server');
  assert.equal(DEFAULT_COMBAT_AUTHORITY_RULES.combatTimeScale, 'host_server');
  assert.equal(DEFAULT_COMBAT_AUTHORITY_RULES.finisherExecution, 'host_server');

  const state = createInitialCombatState('mota');
  const snap = serializeCombatReplicationSnapshot(p2, 100, state);
  const rt = deserializeCombatReplicationSnapshot(JSON.parse(JSON.stringify(snap)));
  assert.ok(rt);
  assert.equal(rt.heroId, 'mota');
  assert.equal(deserializeCombatReplicationSnapshot({ bad: true }), null);

  // Reject client-tampered timeScale owner or stale version or out-of-range scale
  assert.equal(validateCombatTimeScaleTransition(snap.timeScale, { ...snap.timeScale, owner: 'owning_client_predicted' }).accepted, false);
  assert.equal(validateCombatTimeScaleTransition({ ...snap.timeScale, version: 5 }, { ...snap.timeScale, version: 2 }).accepted, false);
  assert.equal(validateCombatTimeScaleTransition(snap.timeScale, { ...snap.timeScale, scale: 0.05 }).accepted, false);

  // HUD summary exposes SF-3 flags cleanly
  const hud = getHeroCombatHudSummary(state);
  assert.equal(typeof hud.isBlocking, 'boolean');
  assert.equal(typeof hud.parryWindowActive, 'boolean');
  assert.equal(typeof hud.counterReady, 'boolean');
  assert.equal(typeof hud.timeScale, 'number');

  // Preserve existing heroes' core abilities, Abyssal Avatar ultimate & guard HP
  assert.equal(HERO_COMBAT_PROFILES.laringa.abilities.ultimate.id, 'abyssal_form');
  assert.equal(HERO_COMBAT_PROFILES.chawn.abilities.special.id, 'celestial_barrier');
  assert.equal(HERO_COMBAT_PROFILES.mota.abilities.skill1.id, 'void_pull');
  const lUlt = createInitialCombatState('laringa');
  lUlt.ultimate = 100;
  const world = createInitialCombatWorld();
  assert.equal(triggerAbility(lUlt, 'ultimate', makePlayer(), world, []), true);
  assert.ok(lUlt.ultimateFormTimer > 0, 'Abyssal Avatar ultimate transformation preserved');
});
