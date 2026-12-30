import type { PlayableHeroId } from '../characters/heroController';
import {
  COURTYARD_INTERACTABLES,
  type CourtyardInteractableDef,
} from './ruinedCourtyardLayout';

/**
 * Pure multiplayer-ready progression state for Location 1:
 * Ruined Courtyard & South Gatehouse.
 *
 * Zero Three.js imports. All state is JSON-serializable via export/apply delta
 * helpers so future 3-player rooms can synchronize levers, banners, relics, and
 * 3-hero co-op plates without any AI stand-in heroes.
 */

export interface RuinedCourtyardState {
  completedSteps: Record<string, boolean>;
  solvedPuzzles: Record<string, boolean>;
  talkedNpcs: Record<string, boolean>;
  bannerOrder: string[];
  acousticOrder: string[];
  shortcutDropped: boolean;
  cryptUnlocked: boolean;
  treasuryUnlocked: boolean;
  toastMessage: string;
  toastTimer: number;
}

export interface CourtyardActionResult {
  triggered: boolean;
  message: string;
  sound: 'mechanism' | 'success' | 'blocked';
  teleportTarget?: { x: number; y: number; z: number; yaw: number };
}

export interface CourtyardSyncDelta {
  completedSteps: string[];
  solvedPuzzles: string[];
  talkedNpcs: string[];
  shortcutDropped: boolean;
  cryptUnlocked: boolean;
  treasuryUnlocked: boolean;
}

export function createInitialCourtyardState(): RuinedCourtyardState {
  return {
    completedSteps: {},
    solvedPuzzles: {},
    talkedNpcs: {},
    bannerOrder: [],
    acousticOrder: [],
    shortcutDropped: false,
    cryptUnlocked: false,
    treasuryUnlocked: false,
    toastMessage: '',
    toastTimer: 0,
  };
}

export function stepCourtyardState(state: RuinedCourtyardState, dt: number): void {
  if (state.toastTimer > 0) {
    state.toastTimer = Math.max(0, state.toastTimer - Math.min(dt, 0.1));
    if (state.toastTimer === 0) state.toastMessage = '';
  }
}

export function getCourtyardCounts(state: RuinedCourtyardState): {
  puzzlesSolved: number;
  tabletsFound: number;
  relicsFound: number;
  npcsMet: number;
  coopPlates: number;
} {
  return {
    puzzlesSolved: Object.values(state.solvedPuzzles).filter(Boolean).length,
    tabletsFound: ['tab_guard', 'tab_waypost', 'tab_crypt'].filter((k) => state.completedSteps[k]).length,
    relicsFound: ['rel_signet', 'rel_key', 'rel_oath'].filter((k) => state.completedSteps[k]).length,
    npcsMet: Object.values(state.talkedNpcs).filter(Boolean).length,
    coopPlates: ['triad_laringa', 'triad_mota', 'triad_chawn'].filter((k) => state.completedSteps[k]).length,
  };
}

export function getNearestCourtyardInteractable(
  state: RuinedCourtyardState,
  x: number,
  y: number,
  z: number
): CourtyardInteractableDef | null {
  let best: CourtyardInteractableDef | null = null;
  let bestDist = Infinity;

  for (const it of COURTYARD_INTERACTABLES) {
    if (it.kind === 'tablet' && it.stepKey && state.completedSteps[it.stepKey]) continue;
    if (it.kind === 'relic' && it.stepKey && state.completedSteps[it.stepKey]) continue;
    if (it.kind === 'puzzle' && it.stepKey && state.completedSteps[it.stepKey]) continue;
    if (it.kind === 'coop_plate' && it.stepKey && state.completedSteps[it.stepKey]) continue;
    if (Math.abs(y - it.y) > 2.4) continue;
    const d = Math.hypot(x - it.x, z - it.z);
    if (d <= it.radius && d < bestDist) {
      bestDist = d;
      best = it;
    }
  }
  return best;
}

export function triggerCourtyardInteraction(
  state: RuinedCourtyardState,
  it: CourtyardInteractableDef,
  activeHero: PlayableHeroId
): CourtyardActionResult {
  // 1. NPC conversations
  if (it.kind === 'npc') {
    state.talkedNpcs[it.id] = true;
    const msg = it.dialogue ?? it.label;
    state.toastMessage = msg;
    state.toastTimer = 4.6;
    return { triggered: true, message: msg, sound: 'mechanism' };
  }

  // 2. Historical Fall Tablets & Collectible Relics
  if ((it.kind === 'tablet' || it.kind === 'relic') && it.stepKey) {
    if (state.completedSteps[it.stepKey]) {
      return { triggered: false, message: 'Already collected.', sound: 'blocked' };
    }
    state.completedSteps[it.stepKey] = true;
    const msg = it.dialogue ?? it.label;
    state.toastMessage = msg;
    state.toastTimer = 4.2;
    return { triggered: true, message: msg, sound: it.kind === 'relic' ? 'success' : 'mechanism' };
  }

  // 3. Bidirectional Hidden Sunken Crypt hatches
  if (it.kind === 'hatch' && it.teleportTarget) {
    if (it.requiresPuzzle && !state.solvedPuzzles[it.requiresPuzzle]) {
      const msg = 'Sealed! Raise the Fallen Banners in order: Watch → Breach → Evacuation.';
      state.toastMessage = msg;
      state.toastTimer = 3.2;
      return { triggered: true, message: msg, sound: 'blocked' };
    }
    const msg =
      it.id === 'rc_hatch_crypt_down'
        ? 'Entered Hidden Sunken Crypt (Y: -4.2m)'
        : 'Returned to Reliquary Chapel Court';
    state.toastMessage = msg;
    state.toastTimer = 2.8;
    return { triggered: true, message: msg, sound: 'mechanism', teleportTarget: it.teleportTarget };
  }

  // 4. Puzzle 1: Broken Crest Gate
  if (it.puzzleId === 'pz_rc_crest' && it.stepKey) {
    state.completedSteps[it.stepKey] = true;
    if (state.completedSteps.crest_w && state.completedSteps.crest_e) {
      state.solvedPuzzles.pz_rc_crest = true;
      const msg = 'Broken Crest Gate aligned! South bastion wards hum open.';
      state.toastMessage = msg;
      state.toastTimer = 3.5;
      return { triggered: true, message: msg, sound: 'success' };
    }
    const msg = 'Crest block locked! Align the opposite Gatehouse wing.';
    state.toastMessage = msg;
    state.toastTimer = 2.6;
    return { triggered: true, message: msg, sound: 'mechanism' };
  }

  // 5. Puzzle 2: Torch-Shadow Sundial
  if (it.puzzleId === 'pz_rc_sundial' && it.stepKey) {
    state.completedSteps[it.stepKey] = true;
    if (state.completedSteps.sun_m1 && state.completedSteps.sun_m2) {
      state.solvedPuzzles.pz_rc_sundial = true;
      const msg = 'Torch-Shadow Sundial aligned! Sunlight reveals the Gatehouse glyph.';
      state.toastMessage = msg;
      state.toastTimer = 3.5;
      return { triggered: true, message: msg, sound: 'success' };
    }
    const msg = 'Sundial beam active! Complete the other half on the Belfry/Plaza.';
    state.toastMessage = msg;
    state.toastTimer = 2.6;
    return { triggered: true, message: msg, sound: 'mechanism' };
  }

  // 6. Puzzle 3: High-Beam Claw Latch (drops parapet shortcut ladder!)
  if (it.puzzleId === 'pz_rc_claw' && it.stepKey) {
    state.completedSteps[it.stepKey] = true;
    state.solvedPuzzles.pz_rc_claw = true;
    state.shortcutDropped = true;
    const msg = 'Byakko Claw-Latch released! Parapet shortcut ladder dropped.';
    state.toastMessage = msg;
    state.toastTimer = 3.5;
    return { triggered: true, message: msg, sound: 'success' };
  }

  // 7. Puzzle 4: Fallen Banner Order (Watch -> Breach -> Evacuation)
  if (it.puzzleId === 'pz_rc_banners' && it.stepKey) {
    const seq = ['ban_watch', 'ban_breach', 'ban_evac'];
    const expected = seq[state.bannerOrder.length];
    if (it.stepKey === expected) {
      state.bannerOrder.push(it.stepKey);
      state.completedSteps[it.stepKey] = true;
      if (state.bannerOrder.length === 3) {
        state.solvedPuzzles.pz_rc_banners = true;
        state.cryptUnlocked = true;
        const msg = 'Fallen Banners raised in true order! Hidden Sunken Crypt unsealed.';
        state.toastMessage = msg;
        state.toastTimer = 4.0;
        return { triggered: true, message: msg, sound: 'success' };
      }
      const msg = `Banner ${state.bannerOrder.length}/3 raised.`;
      state.toastMessage = msg;
      state.toastTimer = 2.0;
      return { triggered: true, message: msg, sound: 'mechanism' };
    }
    state.bannerOrder = [];
    for (const k of seq) delete state.completedSteps[k];
    const msg = 'Wrong downfall order! Reset: Watch (I) → Breach (II) → Evacuation (III).';
    state.toastMessage = msg;
    state.toastTimer = 3.0;
    return { triggered: true, message: msg, sound: 'blocked' };
  }

  // 8. Puzzle 5: Courtyard Acoustic Slab (Dawn -> Noon -> Dusk)
  if (it.puzzleId === 'pz_rc_acoustic' && it.stepKey) {
    const seq = ['ac_1', 'ac_2', 'ac_3'];
    const expected = seq[state.acousticOrder.length];
    if (it.stepKey === expected) {
      state.acousticOrder.push(it.stepKey);
      state.completedSteps[it.stepKey] = true;
      if (state.acousticOrder.length === 3) {
        state.solvedPuzzles.pz_rc_acoustic = true;
        const msg = 'Courtyard Acoustic Slabs resonate! Hidden echoes answer north toward the Capital.';
        state.toastMessage = msg;
        state.toastTimer = 3.6;
        return { triggered: true, message: msg, sound: 'success' };
      }
      const msg = `Acoustic slab ${state.acousticOrder.length}/3 resonates.`;
      state.toastMessage = msg;
      state.toastTimer = 2.0;
      return { triggered: true, message: msg, sound: 'mechanism' };
    }
    state.acousticOrder = [];
    for (const k of seq) delete state.completedSteps[k];
    const msg = 'Discordant tone! Strike Dawn (I) → Noon (II) → Dusk (III).';
    state.toastMessage = msg;
    state.toastTimer = 3.0;
    return { triggered: true, message: msg, sound: 'blocked' };
  }

  // 9. Puzzle 6: 3-Hero Co-op Seal (NO AI stand-in heroes!)
  if (it.kind === 'coop_plate' && it.requiredHero && it.stepKey) {
    if (activeHero !== it.requiredHero) {
      const needName =
        it.requiredHero === 'laringa'
          ? 'Laringa the Sura'
          : it.requiredHero === 'mota'
            ? 'Mota Khassi'
            : 'Chawn';
      const msg = `Seal rejects you! Requires ${needName} (co-op hero or Dev switcher).`;
      state.toastMessage = msg;
      state.toastTimer = 3.2;
      return { triggered: true, message: msg, sound: 'blocked' };
    }
    state.completedSteps[it.stepKey] = true;
    const done = ['triad_laringa', 'triad_mota', 'triad_chawn'].filter((k) => state.completedSteps[k]).length;
    if (done === 3) {
      state.solvedPuzzles.pz_rc_triad = true;
      state.treasuryUnlocked = true;
      const msg = '3-Hero Gatehouse Seal broken! Southern Vanguard Treasury unlocked.';
      state.toastMessage = msg;
      state.toastTimer = 4.0;
      return { triggered: true, message: msg, sound: 'success' };
    }
    const msg = `${it.label} attuned (${done}/3 heroes synced).`;
    state.toastMessage = msg;
    state.toastTimer = 2.6;
    return { triggered: true, message: msg, sound: 'mechanism' };
  }

  return { triggered: false, message: '', sound: 'blocked' };
}

export function exportCourtyardDelta(state: RuinedCourtyardState): CourtyardSyncDelta {
  return {
    completedSteps: Object.keys(state.completedSteps).filter((k) => state.completedSteps[k]),
    solvedPuzzles: Object.keys(state.solvedPuzzles).filter((k) => state.solvedPuzzles[k]),
    talkedNpcs: Object.keys(state.talkedNpcs).filter((k) => state.talkedNpcs[k]),
    shortcutDropped: state.shortcutDropped,
    cryptUnlocked: state.cryptUnlocked,
    treasuryUnlocked: state.treasuryUnlocked,
  };
}

export function applyCourtyardDelta(state: RuinedCourtyardState, delta: CourtyardSyncDelta): void {
  for (const k of delta.completedSteps) state.completedSteps[k] = true;
  for (const k of delta.solvedPuzzles) state.solvedPuzzles[k] = true;
  for (const k of delta.talkedNpcs) state.talkedNpcs[k] = true;
  state.shortcutDropped = state.shortcutDropped || delta.shortcutDropped;
  state.cryptUnlocked = state.cryptUnlocked || delta.cryptUnlocked;
  state.treasuryUnlocked = state.treasuryUnlocked || delta.treasuryUnlocked;
}
