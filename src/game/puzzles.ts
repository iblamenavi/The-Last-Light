import {
  CASTLE_DOOR_DEFS,
  CASTLE_INTERACTABLES,
  CASTLE_PUSH_BLOCKS,
  GREAT_HALL_DRAWBRIDGE_TERRACE,
  ROYAL_OVERPASS_TERRACE,
  type CastleInteractableDef,
  type HeroId,
  type PuzzleRune,
} from './castleLayout';
import type { BoxCollider, TerraceZone } from './types';

export const LIBRARY_EXPECTED_ORDER: PuzzleRune[] = ['flame', 'moon', 'sun'];

export interface PushBlockState {
  id: string;
  x: number;
  z: number;
  onTarget: boolean;
}

export interface CastlePuzzleState {
  flags: Record<string, boolean>;
  librarySequence: PuzzleRune[];
  libraryFeedback: 'none' | 'step' | 'reset' | 'solved';
  heroPads: Record<HeroId, boolean>;
  blocks: Record<string, PushBlockState>;
  /** Smoothly interpolated visual opening amounts 0..1 */
  doorProgress: Record<string, number>;
  bridgeProgress: number;
  lastMessage: string;
  lastMessageTimer: number;
}

export function createInitialCastlePuzzleState(): CastlePuzzleState {
  const blocks: Record<string, PushBlockState> = {};
  for (const b of CASTLE_PUSH_BLOCKS) {
    blocks[b.id] = {
      id: b.id,
      x: b.initialX,
      z: b.initialZ,
      onTarget: false,
    };
  }
  const doorProgress: Record<string, number> = {};
  for (const d of CASTLE_DOOR_DEFS) {
    doorProgress[d.id] = 0;
  }
  return {
    flags: {},
    librarySequence: [],
    libraryFeedback: 'none',
    heroPads: { kael: false, erynd: false, vaelis: false },
    blocks,
    doorProgress,
    bridgeProgress: 0,
    lastMessage: '',
    lastMessageTimer: 0,
  };
}

export function isDoorOpen(state: CastlePuzzleState, doorId: string): boolean {
  const def = CASTLE_DOOR_DEFS.find((d) => d.id === doorId);
  if (!def) return true;
  return def.requiredLocks.every((flag) => !!state.flags[flag]);
}

export function countActiveHeroSeals(state: CastlePuzzleState): number {
  return (
    (state.heroPads.kael ? 1 : 0) +
    (state.heroPads.erynd ? 1 : 0) +
    (state.heroPads.vaelis ? 1 : 0)
  );
}

export function countGreatHallLocks(state: CastlePuzzleState): number {
  return (state.flags.lever_corridor ? 1 : 0) + (state.flags.library_sequence_solved ? 1 : 0);
}

export function findNearestInteractable(
  x: number,
  y: number,
  z: number,
  defs: CastleInteractableDef[] = CASTLE_INTERACTABLES
): CastleInteractableDef | null {
  let best: CastleInteractableDef | null = null;
  let bestDistSq = Infinity;

  for (let i = 0; i < defs.length; i++) {
    const item = defs[i];
    if (Math.abs(y - item.y) > 2.1) continue;
    const dx = x - item.x;
    const dz = z - item.z;
    const dSq = dx * dx + dz * dz;
    if (dSq <= item.radius * item.radius && dSq < bestDistSq) {
      best = item;
      bestDistSq = dSq;
    }
  }
  return best;
}

export interface InteractionResult {
  triggered: boolean;
  kind: 'lever' | 'winch' | 'rune_ok' | 'rune_reset' | 'rune_solved' | 'hero_pad' | 'coop_solved' | 'clue' | 'noop';
  message: string;
}

export function activateInteractable(
  state: CastlePuzzleState,
  item: CastleInteractableDef
): InteractionResult {
  const announce = (msg: string) => {
    state.lastMessage = msg;
    state.lastMessageTimer = 3.2;
  };

  if (item.kind === 'clue') {
    announce(`${item.label}: ${item.hint}`);
    return { triggered: true, kind: 'clue', message: state.lastMessage };
  }

  if (item.kind === 'lever') {
    if (state.flags[item.id]) {
      return { triggered: false, kind: 'noop', message: `${item.label} already engaged.` };
    }
    state.flags[item.id] = true;
    const extra =
      item.id === 'lever_corridor'
        ? `Great Hall Rune ${countGreatHallLocks(state)}/2 unlocked!`
        : item.id === 'lever_chamber'
        ? 'Secret bookcase slides open!'
        : 'Iron Prison Gate rises!';
    announce(`${item.label} pulled — ${extra}`);
    return { triggered: true, kind: 'lever', message: state.lastMessage };
  }

  if (item.kind === 'winch') {
    if (state.flags.winch_bridge) {
      return { triggered: false, kind: 'noop', message: 'Drawbridge already lowered.' };
    }
    state.flags.winch_bridge = true;
    announce('Drawbridge lowered across the Great Hall chasm!');
    return { triggered: true, kind: 'winch', message: state.lastMessage };
  }

  if (item.kind === 'rune_pedestal' && item.rune) {
    if (state.flags.library_sequence_solved) {
      return { triggered: false, kind: 'noop', message: 'Library seal already unlocked.' };
    }
    const nextExpected = LIBRARY_EXPECTED_ORDER[state.librarySequence.length];
    if (item.rune === nextExpected) {
      state.librarySequence.push(item.rune);
      if (state.librarySequence.length === LIBRARY_EXPECTED_ORDER.length) {
        state.flags.library_sequence_solved = true;
        state.libraryFeedback = 'solved';
        announce(`Royal Library Seal unlocked! Great Hall Rune ${countGreatHallLocks(state)}/2`);
        return { triggered: true, kind: 'rune_solved', message: state.lastMessage };
      }
      state.libraryFeedback = 'step';
      announce(
        `Rune ${item.rune.toUpperCase()} lit (${state.librarySequence.length}/${LIBRARY_EXPECTED_ORDER.length})`
      );
      return { triggered: true, kind: 'rune_ok', message: state.lastMessage };
    } else {
      state.librarySequence = [];
      state.libraryFeedback = 'reset';
      announce('Wrong sequence — seals reset! Check tablets: Flame · Moon · Sun');
      return { triggered: true, kind: 'rune_reset', message: state.lastMessage };
    }
  }

  if (item.kind === 'hero_pad' && item.hero) {
    if (state.heroPads[item.hero]) {
      return { triggered: false, kind: 'noop', message: `${item.label} already resonated.` };
    }
    state.heroPads[item.hero] = true;
    const count = countActiveHeroSeals(state);
    if (count === 3) {
      state.flags.coop_seal_solved = true;
      announce('All 3 Hero Seals united! Throne Room & Crypt Stairs unlocked!');
      return { triggered: true, kind: 'coop_solved', message: state.lastMessage };
    }
    const heroName = item.hero.charAt(0).toUpperCase() + item.hero.slice(1);
    announce(`${heroName} Echo Seal bound (${count}/3) — Co-op Ready`);
    return { triggered: true, kind: 'hero_pad', message: state.lastMessage };
  }

  return { triggered: false, kind: 'noop', message: '' };
}

/**
 * Slides heavy stone counterweight blocks when Kael pushes directly against them,
 * triggering floor pressure plates automatically when seated over their socket.
 */
export function updatePushBlocks(
  state: CastlePuzzleState,
  playerX: number,
  playerY: number,
  playerZ: number,
  dt: number
): boolean {
  let newlySeated = false;

  for (const def of CASTLE_PUSH_BLOCKS) {
    const b = state.blocks[def.id];
    if (!b || Math.abs(playerY - def.y) > 0.9) continue;

    const dx = b.x - playerX;
    const dz = b.z - playerZ;
    const pushReach = def.halfSize + 0.56;
    if (Math.abs(dx) < pushReach && Math.abs(dz) < pushReach) {
      // Push predominantly along whichever axis the player approaches from
      const pushSpeed = 1.95 * dt;
      if (Math.abs(dx) > Math.abs(dz)) {
        b.x += Math.sign(dx) * pushSpeed;
      } else {
        b.z += Math.sign(dz) * pushSpeed;
      }
      b.x = Math.max(def.minX, Math.min(def.maxX, b.x));
      b.z = Math.max(def.minZ, Math.min(def.maxZ, b.z));
    }

    const distToTarget = Math.hypot(b.x - def.targetX, b.z - def.targetZ);
    const wasOnTarget = b.onTarget;
    b.onTarget = distToTarget <= def.targetRadius;
    if (b.onTarget) {
      // Softly magnetize onto center socket once inside trigger ring
      b.x += (def.targetX - b.x) * Math.min(1, dt * 4.5);
      b.z += (def.targetZ - b.z) * Math.min(1, dt * 4.5);
      const plateFlag = def.id === 'block_corridor' ? 'plate_corridor' : 'plate_prison';
      if (!state.flags[plateFlag]) {
        state.flags[plateFlag] = true;
        newlySeated = true;
        state.lastMessage =
          def.id === 'block_corridor'
            ? 'Pressure plate engaged — Secret Vault opened!'
            : 'Ballast seated — Warden Vault Cell opened!';
        state.lastMessageTimer = 3.2;
      }
    } else if (wasOnTarget && !b.onTarget) {
      // Keep vault open once solved so player cannot accidentally lock themselves inside
    }
  }

  return newlySeated;
}

export function stepCastlePuzzleAnimations(state: CastlePuzzleState, dt: number): void {
  if (state.lastMessageTimer > 0) {
    state.lastMessageTimer = Math.max(0, state.lastMessageTimer - dt);
  }
  const speed = 1.85;
  for (const def of CASTLE_DOOR_DEFS) {
    const target = isDoorOpen(state, def.id) ? 1 : 0;
    const cur = state.doorProgress[def.id] ?? 0;
    state.doorProgress[def.id] = cur + (target - cur) * Math.min(1, dt * speed * 1.4);
  }
  const bridgeTarget = state.flags.winch_bridge ? 1 : 0;
  state.bridgeProgress += (bridgeTarget - state.bridgeProgress) * Math.min(1, dt * 1.35);
}

/**
 * Returns active runtime BoxColliders for CLOSED castle doors + movable stone push blocks.
 */
export function buildDynamicColliders(
  state: CastlePuzzleState,
  baseColliders: BoxCollider[]
): BoxCollider[] {
  const out = baseColliders.slice();
  for (const def of CASTLE_DOOR_DEFS) {
    if (!isDoorOpen(state, def.id)) {
      out.push(def.collider);
    }
  }
  for (const bDef of CASTLE_PUSH_BLOCKS) {
    const b = state.blocks[bDef.id];
    if (!b) continue;
    out.push({
      id: `push_${bDef.id}`,
      minX: b.x - bDef.halfSize,
      maxX: b.x + bDef.halfSize,
      minZ: b.z - bDef.halfSize,
      maxZ: b.z + bDef.halfSize,
      minY: bDef.y,
      maxY: bDef.y + bDef.height,
      blocksCamera: false,
    });
  }
  return out;
}

/**
 * Returns active runtime TerraceZones including the lowered Great Hall drawbridge
 * and royal processional overpass once unlocked!
 */
export function buildDynamicTerraces(
  state: CastlePuzzleState,
  baseTerraces: TerraceZone[]
): TerraceZone[] {
  const out = baseTerraces.slice();
  if (state.flags.winch_bridge) {
    out.push(GREAT_HALL_DRAWBRIDGE_TERRACE);
  }
  if (state.flags.coop_seal_solved) {
    out.push(ROYAL_OVERPASS_TERRACE);
  }
  return out;
}
