import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BYAKKO_COMBAT_CONFIG,
  HERO_COMBAT_PROFILES,
} from './combatConfig';
import {
  applyDamageToPlayer,
  createInitialCombatState,
  createInitialCombatWorld,
  pressPrimaryAttack,
  releasePrimaryAttack,
  stepCombatSystem,
  triggerAbility,
  type CombatEvent,
} from './combatSystem';
import {
  createInitialByakkoState,
  stepByakkoCompanion,
  triggerByakkoAssault,
} from './byakkoCompanion';
import { createInitialPlayerState } from './physics';

test('quick tap fires normal combo chain without triggering accidental heavy attack', () => {
  const combat = createInitialCombatState('laringa');
  const player = createInitialPlayerState();
  const world = createInitialCombatWorld();
  const events: CombatEvent[] = [];

  pressPrimaryAttack(combat);
  stepCombatSystem(combat, player, world, 0.05, events);
  assert.equal(combat.isCharging, false);

  const ok = releasePrimaryAttack(combat, player, world, events);
  assert.equal(ok, true);
  assert.equal(combat.activeKind, 'combo');
  assert.equal(combat.comboIndex, 1);
  assert.equal(events.some((e) => e.kind === 'melee_swing'), true);
  assert.equal(events.some((e) => e.kind === 'heavy_release'), false);
});

test('holding primary attack past threshold charges through tiers and releases heavy attack', () => {
  const combat = createInitialCombatState('laringa');
  const player = createInitialPlayerState();
  const world = createInitialCombatWorld();
  const events: CombatEvent[] = [];

  pressPrimaryAttack(combat);
  for (let i = 0; i < 24; i++) {
    stepCombatSystem(combat, player, world, 0.05, events);
  }
  assert.equal(combat.isCharging, true);
  assert.equal(combat.chargeLevel, 3);

  const ok = releasePrimaryAttack(combat, player, world, events);
  assert.equal(ok, true);
  assert.equal(combat.activeKind, 'charge_heavy');
  const heavyEv = events.find((e) => e.kind === 'heavy_release');
  assert.ok(heavyEv);
  assert.equal(heavyEv.chargeLevel, 3);
  assert.ok(
    HERO_COMBAT_PROFILES.laringa.chargeTiers[2].damage >
      HERO_COMBAT_PROFILES.laringa.comboChain[0].damage
  );
});

test('getting hit interrupts active heavy charge and respects shield absorption', () => {
  const combat = createInitialCombatState('chawn');
  const player = createInitialPlayerState();
  const events: CombatEvent[] = [];

  // Enter charge state
  pressPrimaryAttack(combat);
  for (let i = 0; i < 10; i++) {
    stepCombatSystem(combat, player, createInitialCombatWorld(), 0.04, events);
  }
  assert.equal(combat.isCharging, true);

  // Hit cancels charge & reduces HP
  const hpBefore = combat.hp;
  applyDamageToPlayer(combat, player, 25, 0, 0, events);
  assert.equal(combat.isCharging, false);
  assert.equal(combat.attackHeld, false);
  assert.equal(combat.hp, hpBefore - 25);

  // Celestial Barrier shield absorbs subsequent damage cleanly
  combat.shield = 60;
  combat.shieldTimer = 5;
  combat.iFrameTimer = 0;
  applyDamageToPlayer(combat, player, 40, 0, 0, events);
  assert.equal(combat.shield, 20);
  assert.equal(combat.hp, hpBefore - 25);
});

test('all three heroes have distinct damage values, cooldowns, and separate ultimate meter', () => {
  const laringa = HERO_COMBAT_PROFILES.laringa;
  const mota = HERO_COMBAT_PROFILES.mota;
  const chawn = HERO_COMBAT_PROFILES.chawn;

  assert.notEqual(laringa.abilities.skill1.damage, mota.abilities.skill1.damage);
  assert.notEqual(mota.abilities.skill1.cooldown, chawn.abilities.skill1.cooldown);
  assert.equal(laringa.abilities.ultimate.cooldown, 0);
  assert.equal(laringa.abilities.ultimate.ultimateCost, 100);

  // Ultimate blocked below 100, succeeds at 100 and triggers temporary form timer
  const combat = createInitialCombatState('laringa');
  const player = createInitialPlayerState();
  const world = createInitialCombatWorld();
  const events: CombatEvent[] = [];

  assert.equal(triggerAbility(combat, 'ultimate', player, world, events), false);
  combat.ultimate = 100;
  assert.equal(triggerAbility(combat, 'ultimate', player, world, events), true);
  assert.equal(combat.ultimate, 0);
  assert.ok(combat.ultimateFormTimer > 0);
});

test('Mota Void Pull pulls enemies inward and Chawn Healing Pulse restores real HP', () => {
  // Mota Void Pull
  const mCombat = createInitialCombatState('mota');
  const mPlayer = createInitialPlayerState();
  mPlayer.x = 0;
  mPlayer.z = 2.0;
  const mWorld = createInitialCombatWorld();
  const target = mWorld.enemies[0];
  target.x = -3.8;
  target.z = -1.5;
  const distBefore = Math.hypot(target.x - mWorld.enemies[2].x, target.z - mWorld.enemies[2].z);
  const events: CombatEvent[] = [];

  assert.equal(triggerAbility(mCombat, 'skill1', mPlayer, mWorld, events), true);
  for (let i = 0; i < 16; i++) {
    stepCombatSystem(mCombat, mPlayer, mWorld, 0.04, events);
  }
  const distAfter = Math.hypot(target.x - mWorld.enemies[2].x, target.z - mWorld.enemies[2].z);
  assert.ok(distAfter < distBefore, 'Void Pull must move enemies closer together');

  // Chawn Healing Pulse
  const cCombat = createInitialCombatState('chawn');
  cCombat.hp = 140;
  const cPlayer = createInitialPlayerState();
  const cWorld = createInitialCombatWorld();
  const cEvents: CombatEvent[] = [];
  assert.equal(triggerAbility(cCombat, 'skill1', cPlayer, cWorld, cEvents), true);
  for (let i = 0; i < 12; i++) {
    stepCombatSystem(cCombat, cPlayer, cWorld, 0.04, cEvents);
  }
  assert.ok(cCombat.hp > 140, 'Healing Pulse must restore real HP');
});

test('Byakko independently engages enemies with cooldown-gated attacks weaker than Laringa', () => {
  assert.ok(BYAKKO_COMBAT_CONFIG.claw.damage < HERO_COMBAT_PROFILES.laringa.comboChain[0].damage);
  assert.ok(BYAKKO_COMBAT_CONFIG.pounce.damage < HERO_COMBAT_PROFILES.laringa.abilities.skill1.damage);

  const player = createInitialPlayerState();
  player.x = 0;
  player.z = 2.5;
  const combat = createInitialCombatState('laringa');
  const world = createInitialCombatWorld();
  const byakko = createInitialByakkoState(player.x, player.y, player.z, player.yaw);
  const events: CombatEvent[] = [];
  const totalHpBefore = world.enemies.reduce((sum, e) => sum + e.hp, 0);

  for (let i = 0; i < 90; i++) {
    stepByakkoCompanion(
      byakko,
      player,
      {
        boxes: [],
        cylinders: [],
        terraces: [],
        combatEnemies: world.enemies,
        combatEvents: events,
        playerCombat: combat,
      },
      0.04
    );
  }

  const totalHpAfter = world.enemies.reduce((sum, e) => sum + e.hp, 0);
  const byakkoHits = events.filter((e) => e.kind === 'hit' && e.label === 'BYAKKO');
  assert.ok(byakkoHits.length > 0, 'Byakko must land independent real combat hits');
  assert.ok(totalHpAfter < totalHpBefore, 'Byakko attacks must reduce real enemy HP');
  assert.ok(byakkoHits.length < 8, 'Byakko must obey cooldowns rather than attacking every frame');

  // Synchronized Byakko Assault triggers leap & fierce expression
  triggerByakkoAssault(byakko, world.enemies[0].x, world.enemies[0].z, world.enemies[0].id);
  assert.equal(byakko.mode, 'coordinated_assault');
  assert.equal(byakko.pose, 'leap');
});
