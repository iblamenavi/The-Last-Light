import type { CombatEnemy } from '../combatSystem';
import { CURSED_SWAMP_SUBDISTRICTS, type CSEnemySpawnDef } from './csTypes';

const S1 = CURSED_SWAMP_SUBDISTRICTS[0];
const S2 = CURSED_SWAMP_SUBDISTRICTS[1];
const S3 = CURSED_SWAMP_SUBDISTRICTS[2];
const S4 = CURSED_SWAMP_SUBDISTRICTS[3];
const S5 = CURSED_SWAMP_SUBDISTRICTS[4];
const S6 = CURSED_SWAMP_SUBDISTRICTS[5];
const S7 = CURSED_SWAMP_SUBDISTRICTS[6];
const S8 = CURSED_SWAMP_SUBDISTRICTS[7];

/**
 * Temporary functional enemy prototypes populating all 8 Cursed Swamp sub-districts.
 * Noticeably tougher and harder-hitting than early Courtyard husks to fit Region I–III progression.
 * Zero hazards are overridden; these reuse the live CombatEnemy AI, guard break, telegraph & stagger pipeline.
 */
export const CS_ENEMY_SPAWNS: CSEnemySpawnDef[] = [
  // 1. Drowned Approach
  { id: 'cs_en_da_1', name: 'Drowned Sentinel', archetype: 'husk', subdistrict: S1, region: 1, x: 2218, y: 38, z: 16, role: 'guard', hp: 280, attackDamage: 26, speed: 2.6, hasGuard: false, guardHp: 0 },
  { id: 'cs_en_da_2', name: 'Canal Stalker', archetype: 'striker', subdistrict: S1, region: 1, x: 2236, y: 35.8, z: 33, role: 'patrol', hp: 260, attackDamage: 28, speed: 3.1, hasGuard: false, guardHp: 0 },
  { id: 'cs_en_da_3', name: 'Mire Lurker', archetype: 'striker', subdistrict: S1, region: 1, x: 2276, y: 34, z: 31, role: 'water_lurker', hp: 270, attackDamage: 29, speed: 3.2, hasGuard: false, guardHp: 0 },
  { id: 'cs_en_da_4', name: 'Gallery Watchman', archetype: 'husk', subdistrict: S1, region: 1, x: 2258, y: 38, z: 11, role: 'elevated', hp: 290, attackDamage: 27, speed: 2.5, hasGuard: false, guardHp: 0 },

  // 2. Sunken Settlement
  { id: 'cs_en_ss_1', name: 'Sunken Alley Husk', archetype: 'husk', subdistrict: S2, region: 1, x: 2318, y: 34, z: 27, role: 'patrol', hp: 310, attackDamage: 28, speed: 2.65, hasGuard: false, guardHp: 0 },
  { id: 'cs_en_ss_2', name: 'Wheelhouse Striker', archetype: 'striker', subdistrict: S2, region: 1, x: 2354, y: 39.2, z: 27, role: 'ambush', hp: 295, attackDamage: 32, speed: 3.3, hasGuard: false, guardHp: 0 },
  { id: 'cs_en_ss_3', name: 'Market Warden', archetype: 'ravager', subdistrict: S2, region: 1, x: 2408, y: 35, z: 25, role: 'guard', hp: 460, attackDamage: 36, speed: 2.2, hasGuard: true, guardHp: 120 },
  { id: 'cs_en_ss_4', name: 'Rooftop Marauder', archetype: 'striker', subdistrict: S2, region: 1, x: 2334, y: 49, z: -14, role: 'elevated', hp: 300, attackDamage: 31, speed: 3.2, hasGuard: false, guardHp: 0 },
  { id: 'cs_en_ss_5', name: 'North Street Brute', archetype: 'ravager', subdistrict: S2, region: 1, x: 2374, y: 40, z: 0, role: 'patrol', hp: 440, attackDamage: 35, speed: 2.15, hasGuard: true, guardHp: 110 },

  // 3. The Hollowwood
  { id: 'cs_en_hw_1', name: 'Hollowwood Ambush Husk', archetype: 'husk', subdistrict: S3, region: 1, x: 2462, y: 41.6, z: 22, role: 'ambush', hp: 320, attackDamage: 30, speed: 2.75, hasGuard: false, guardHp: 0 },
  { id: 'cs_en_hw_2', name: 'Root-Bound Ravager', archetype: 'ravager', subdistrict: S3, region: 1, x: 2498, y: 44, z: 16, role: 'guard', hp: 490, attackDamage: 38, speed: 2.2, hasGuard: true, guardHp: 130 },
  { id: 'cs_en_hw_3', name: 'Canopy Stalker', archetype: 'striker', subdistrict: S3, region: 1, x: 2504, y: 55, z: -3, role: 'elevated', hp: 310, attackDamage: 33, speed: 3.4, hasGuard: false, guardHp: 0 },
  { id: 'cs_en_hw_4', name: 'Cascade Skirmisher', archetype: 'striker', subdistrict: S3, region: 1, x: 2538, y: 45.1, z: 24, role: 'patrol', hp: 315, attackDamage: 33, speed: 3.3, hasGuard: false, guardHp: 0 },

  // 4. The Rotting Citadel
  { id: 'cs_en_rc_1', name: 'Citadel Bridge Halberdier', archetype: 'ravager', subdistrict: S4, region: 2, x: 2610, y: 46, z: 24, role: 'guard', hp: 520, attackDamage: 40, speed: 2.25, hasGuard: true, guardHp: 140 },
  { id: 'cs_en_rc_2', name: 'Rotting Footman', archetype: 'husk', subdistrict: S4, region: 2, x: 2658, y: 44, z: 26, role: 'patrol', hp: 360, attackDamage: 34, speed: 2.8, hasGuard: false, guardHp: 0 },
  { id: 'cs_en_rc_3', name: 'Bannered Duelist', archetype: 'striker', subdistrict: S4, region: 2, x: 2668, y: 52, z: -9, role: 'elevated', hp: 350, attackDamage: 36, speed: 3.4, hasGuard: false, guardHp: 0 },
  { id: 'cs_en_rc_4', name: 'Citadel Iron Warden', archetype: 'ravager', subdistrict: S4, region: 2, x: 2678, y: 44, z: 18, role: 'elite', hp: 560, attackDamage: 42, speed: 2.3, hasGuard: true, guardHp: 155 },

  // 5. The Flooded Depths
  { id: 'cs_en_fd_1', name: 'Depths Lurker W', archetype: 'striker', subdistrict: S5, region: 2, x: 2736, y: 32, z: 24, role: 'water_lurker', hp: 340, attackDamage: 35, speed: 3.45, hasGuard: false, guardHp: 0 },
  { id: 'cs_en_fd_2', name: 'Aqueduct Sentry', archetype: 'husk', subdistrict: S5, region: 2, x: 2776, y: 38.2, z: 29, role: 'patrol', hp: 380, attackDamage: 35, speed: 2.75, hasGuard: false, guardHp: 0 },
  { id: 'cs_en_fd_3', name: 'Sunken Basin Brute', archetype: 'ravager', subdistrict: S5, region: 2, x: 2806, y: 29.5, z: 8, role: 'water_lurker', hp: 540, attackDamage: 41, speed: 2.2, hasGuard: true, guardHp: 145 },
  { id: 'cs_en_fd_4', name: 'High Span Watcher', archetype: 'striker', subdistrict: S5, region: 2, x: 2796, y: 48, z: -11, role: 'elevated', hp: 355, attackDamage: 36, speed: 3.35, hasGuard: false, guardHp: 0 },

  // 6. The Veiled Sanctuary (guards outside puzzle dais center!)
  { id: 'cs_en_vs_1', name: 'Sanctuary Forecourt Guard', archetype: 'ravager', subdistrict: S6, region: 2, x: 2872, y: 38.9, z: 24, role: 'guard', hp: 560, attackDamage: 42, speed: 2.3, hasGuard: true, guardHp: 150 },
  { id: 'cs_en_vs_2', name: 'Spear Shrine Acolyte', archetype: 'striker', subdistrict: S6, region: 2, x: 2906, y: 40, z: 4, role: 'ambush', hp: 370, attackDamage: 37, speed: 3.4, hasGuard: false, guardHp: 0 },
  { id: 'cs_en_vs_3', name: 'Outer Arena Herald', archetype: 'ravager', subdistrict: S6, region: 2, x: 2962, y: 42, z: 14, role: 'elite', hp: 620, attackDamage: 45, speed: 2.35, hasGuard: true, guardHp: 170 },

  // 7. The Blighted Expanse
  { id: 'cs_en_be_1', name: 'Viaduct Grinder Vanguard', archetype: 'ravager', subdistrict: S7, region: 3, x: 3048, y: 47.7, z: 30, role: 'guard', hp: 580, attackDamage: 44, speed: 2.3, hasGuard: true, guardHp: 160 },
  { id: 'cs_en_be_2', name: 'Blighted Ash Stalker', archetype: 'striker', subdistrict: S7, region: 3, x: 3102, y: 48.2, z: 30, role: 'patrol', hp: 390, attackDamage: 40, speed: 3.6, hasGuard: false, guardHp: 0 },
  { id: 'cs_en_be_3', name: 'Furnace Court Executioner', archetype: 'ravager', subdistrict: S7, region: 3, x: 3098, y: 44, z: 8, role: 'elite', hp: 640, attackDamage: 46, speed: 2.35, hasGuard: true, guardHp: 175 },
  { id: 'cs_en_be_4', name: 'Root Detour Ambush', archetype: 'striker', subdistrict: S7, region: 3, x: 3040, y: 42, z: 11, role: 'ambush', hp: 380, attackDamage: 39, speed: 3.5, hasGuard: false, guardHp: 0 },

  // 8. The Blackroot Passage
  { id: 'cs_en_bp_1', name: 'Blackroot Tunnel Husk', archetype: 'husk', subdistrict: S8, region: 3, x: 3190, y: 39.7, z: 21, role: 'ambush', hp: 410, attackDamage: 39, speed: 2.9, hasGuard: false, guardHp: 0 },
  { id: 'cs_en_bp_2', name: 'Blackroot High Sentinel', archetype: 'striker', subdistrict: S8, region: 3, x: 3228, y: 46, z: 7, role: 'elevated', hp: 400, attackDamage: 41, speed: 3.5, hasGuard: false, guardHp: 0 },
  { id: 'cs_en_bp_3', name: 'Blackroot Gate Champion', archetype: 'ravager', subdistrict: S8, region: 3, x: 3268, y: 40, z: 22, role: 'elite', hp: 720, attackDamage: 48, speed: 2.4, hasGuard: true, guardHp: 200 },
  { id: 'cs_en_bp_4', name: 'Blackroot Flank Striker', archetype: 'striker', subdistrict: S8, region: 3, x: 3260, y: 40, z: 14, role: 'guard', hp: 420, attackDamage: 42, speed: 3.6, hasGuard: false, guardHp: 0 },
];

export function createCursedSwampEnemies(): CombatEnemy[] {
  return CS_ENEMY_SPAWNS.map((d, i) => ({
    id: d.id,
    name: d.name,
    archetype: d.archetype,
    x: d.x,
    y: d.y,
    z: d.z,
    homeX: d.x,
    homeZ: d.z,
    yaw: -Math.PI / 2,
    radius: d.archetype === 'ravager' ? 0.74 : d.archetype === 'striker' ? 0.55 : 0.58,
    hp: d.hp,
    maxHp: d.hp,
    speed: d.speed,
    attackDamage: d.attackDamage,
    attackRange: d.archetype === 'ravager' ? 2.85 : 2.3,
    attackCooldown: d.role === 'elite' ? 1.8 : 2.0,
    attackTimer: 0.7 + (i % 4) * 0.25,
    state: 'idle',
    stateTimer: 0,
    windupDuration: d.archetype === 'ravager' ? 0.72 : 0.54,
    hitApplied: false,
    stunTimer: 0,
    hitFlashTimer: 0,
    vx: 0,
    vz: 0,
    hasGuard: d.hasGuard,
    guardHp: d.guardHp,
    maxGuardHp: d.guardHp,
    exposedTimer: 0,
    respawnTimer: 0,
  }));
}
