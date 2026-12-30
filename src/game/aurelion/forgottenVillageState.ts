import {
  AURELION_INTERACTABLES,
  type AurelionInteractable,
} from './forgottenVillageLayout';
import {
  AURELION_LOCATIONS,
  type AurelionLocationId,
} from './worldRegistry';

/**
 * Pure decoupled progression state for Aurelion Phase 1:
 *   - Discovered Waystone Beacons (fast travel unlocked ONLY after discovery)
 *   - Forgotten Village 6 playable puzzles (all clue/sequence backed)
 *   - Survivor Rescue Missions & 4-tier Shelter Evolution (10 -> 38 survivors)
 */

export interface AurelionWorldState {
  discoveredWaystones: Record<string, boolean>;
  completedSteps: Record<string, boolean>;
  solvedPuzzles: Record<string, boolean>;
  rescuedIds: Record<string, boolean>;
  survivors: number;
  maxSurvivors: number;
  shelterTier: 1 | 2 | 3 | 4;
  chimeOrder: string[];
  toastMessage: string;
  toastTimer: number;
}

export interface AurelionInteractionResult {
  triggered: boolean;
  message: string;
  sound: 'mechanism' | 'success' | 'blocked';
  teleportTarget?: { x: number; y: number; z: number; yaw: number };
}

export const INITIAL_SURVIVORS = 10;
export const MAX_SURVIVORS = 38;

export function computeShelterTier(survivors: number): 1 | 2 | 3 | 4 {
  if (survivors >= 34) return 4;
  if (survivors >= 24) return 3;
  if (survivors >= 16) return 2;
  return 1;
}

export function createInitialAurelionState(): AurelionWorldState {
  const discoveredWaystones: Record<string, boolean> = {};
  for (const loc of AURELION_LOCATIONS) {
    if (loc.waystone.initiallyDiscovered) {
      discoveredWaystones[loc.waystone.id] = true;
    }
  }
  return {
    discoveredWaystones,
    completedSteps: {},
    solvedPuzzles: {},
    rescuedIds: {},
    survivors: INITIAL_SURVIVORS,
    maxSurvivors: MAX_SURVIVORS,
    shelterTier: 1,
    chimeOrder: [],
    toastMessage: '',
    toastTimer: 0,
  };
}

export function discoverWaystoneForLocation(
  state: AurelionWorldState,
  locationId: AurelionLocationId
): boolean {
  const loc = AURELION_LOCATIONS.find((l) => l.id === locationId);
  if (!loc) return false;
  if (state.discoveredWaystones[loc.waystone.id]) return false;
  state.discoveredWaystones[loc.waystone.id] = true;
  state.toastMessage = `Waystone Discovered: ${loc.waystone.name}`;
  state.toastTimer = 3.2;
  return true;
}

export function canFastTravelTo(state: AurelionWorldState, waystoneId: string): boolean {
  return Boolean(state.discoveredWaystones[waystoneId]);
}

export function stepAurelionState(state: AurelionWorldState, dt: number): void {
  if (state.toastTimer > 0) {
    state.toastTimer = Math.max(0, state.toastTimer - Math.min(dt, 0.1));
    if (state.toastTimer === 0) state.toastMessage = '';
  }
}

export function getNearestAurelionInteractable(
  state: AurelionWorldState,
  x: number,
  y: number,
  z: number
): AurelionInteractable | null {
  let best: AurelionInteractable | null = null;
  let bestDist = Infinity;

  for (const it of AURELION_INTERACTABLES) {
    // Skip already-completed one-shot items
    if (it.kind === 'rescue' && state.rescuedIds[it.id]) continue;
    if (it.stepKey && state.completedSteps[it.stepKey]) continue;

    const dy = Math.abs(y - it.y);
    if (dy > 4.5) continue;
    const d = Math.hypot(x - it.x, z - it.z);
    if (d <= it.radius && d < bestDist) {
      bestDist = d;
      best = it;
    }
  }
  return best;
}

export function triggerAurelionInteraction(
  state: AurelionWorldState,
  it: AurelionInteractable
): AurelionInteractionResult {
  if (it.kind === 'waystone') {
    discoverWaystoneForLocation(state, it.locationId);
    const msg = `Attuned ${it.label.replace('Activate ', '')} — Fast Travel Ready`;
    state.toastMessage = msg;
    state.toastTimer = 3.0;
    return { triggered: true, message: msg, sound: 'success' };
  }

  if (it.kind === 'hatch' && it.teleportTarget) {
    const msg =
      it.id === 'hatch_ossuary_down'
        ? 'Entered Bellcrypt Catacombs (Y: -35m)'
        : 'Ascended to Bellcrypt Overlook';
    state.toastMessage = msg;
    state.toastTimer = 2.8;
    return {
      triggered: true,
      message: msg,
      sound: 'mechanism',
      teleportTarget: it.teleportTarget,
    };
  }

  if (it.kind === 'rescue' && it.survivorsGained) {
    if (state.rescuedIds[it.id]) {
      return { triggered: false, message: 'Already rescued.', sound: 'blocked' };
    }
    state.rescuedIds[it.id] = true;
    const prevTier = state.shelterTier;
    state.survivors = Math.min(state.maxSurvivors, state.survivors + it.survivorsGained);
    state.shelterTier = computeShelterTier(state.survivors);
    const tierNote =
      state.shelterTier > prevTier
        ? ` · Hollowspring Shelter → TIER ${state.shelterTier}!`
        : '';
    const msg = `+${it.survivorsGained} Survivors rescued (${state.survivors}/${state.maxSurvivors})${tierNote}`;
    state.toastMessage = msg;
    state.toastTimer = 3.8;
    return { triggered: true, message: msg, sound: 'success' };
  }

  // Puzzle 3: Wind-Chime ordered sequence (I -> II -> III)
  if (it.puzzleId === 'pz_fv_chimes' && it.stepKey) {
    const expected = ['chime_1', 'chime_2', 'chime_3'][state.chimeOrder.length];
    if (it.stepKey === expected) {
      state.chimeOrder.push(it.stepKey);
      state.completedSteps[it.stepKey] = true;
      if (state.chimeOrder.length === 3) {
        state.solvedPuzzles.pz_fv_chimes = true;
        const msg = 'Wind-Chime Sequence solved! Hidden eaves cache unsealed.';
        state.toastMessage = msg;
        state.toastTimer = 3.5;
        return { triggered: true, message: msg, sound: 'success' };
      }
      const msg = `Chime ${state.chimeOrder.length}/3 rings true.`;
      state.toastMessage = msg;
      state.toastTimer = 2.0;
      return { triggered: true, message: msg, sound: 'mechanism' };
    } else {
      // Wrong order resets chime sequence cleanly
      state.chimeOrder = [];
      delete state.completedSteps.chime_1;
      delete state.completedSteps.chime_2;
      delete state.completedSteps.chime_3;
      const msg = 'Discordant chime! Restart sequence: Low (I) → Mid (II) → High (III).';
      state.toastMessage = msg;
      state.toastTimer = 3.0;
      return { triggered: true, message: msg, sound: 'blocked' };
    }
  }

  // Single-step puzzles (School Ledger, Smuggler Barrel Lift, Aqueduct Valve)
  if (
    (it.puzzleId === 'pz_fv_ledger' ||
      it.puzzleId === 'pz_fv_smuggler' ||
      it.puzzleId === 'pz_fv_aqueduct') &&
    it.stepKey
  ) {
    state.completedSteps[it.stepKey] = true;
    state.solvedPuzzles[it.puzzleId] = true;
    const msg =
      it.puzzleId === 'pz_fv_ledger'
        ? 'School Ledger Cipher decoded! Found Starspire cipher clue.'
        : it.puzzleId === 'pz_fv_smuggler'
          ? "Smuggler's Barrel Lift balanced! Secret Cistern hatch revealed."
          : 'Shelter Aqueduct Valve turned! Water restored to Hollowspring Infirmary.';
    state.toastMessage = msg;
    state.toastTimer = 3.5;
    return { triggered: true, message: msg, sound: 'success' };
  }

  // Multi-node puzzle: Catacomb 3-Bell Harmony
  if (it.puzzleId === 'pz_fv_bells' && it.stepKey) {
    state.completedSteps[it.stepKey] = true;
    const done = ['bell_a', 'bell_b', 'bell_c'].filter((k) => state.completedSteps[k]).length;
    if (done === 3) {
      state.solvedPuzzles.pz_fv_bells = true;
      const msg = 'Catacomb 3-Bell Harmony achieved! Hollowed Cisterns passage vibrates open.';
      state.toastMessage = msg;
      state.toastTimer = 3.6;
      return { triggered: true, message: msg, sound: 'success' };
    }
    const msg = `Resonant bell struck (${done}/3).`;
    state.toastMessage = msg;
    state.toastTimer = 2.0;
    return { triggered: true, message: msg, sound: 'mechanism' };
  }

  // Cross-district heirloom chain
  if (it.puzzleId === 'pz_fv_heirloom' && it.stepKey) {
    state.completedSteps[it.stepKey] = true;
    const done = ['heirloom_1', 'heirloom_2', 'heirloom_3'].filter((k) => state.completedSteps[k]).length;
    if (done === 3) {
      state.solvedPuzzles.pz_fv_heirloom = true;
      const msg = "Founder's Portrait Chain complete! Reliquary Tomb key awarded.";
      state.toastMessage = msg;
      state.toastTimer = 3.6;
      return { triggered: true, message: msg, sound: 'success' };
    }
    const msg = `Heirloom portrait clue traced (${done}/3).`;
    state.toastMessage = msg;
    state.toastTimer = 2.2;
    return { triggered: true, message: msg, sound: 'mechanism' };
  }

  return { triggered: false, message: '', sound: 'blocked' };
}

export function getSolvedVillagePuzzleCount(state: AurelionWorldState): number {
  return Object.values(state.solvedPuzzles).filter(Boolean).length;
}
