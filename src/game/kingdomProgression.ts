import type { BoxCollider } from './types';
import {
  KINGDOM_DOORS,
  KINGDOM_ENEMIES,
  KINGDOM_INTERACTABLES,
  KINGDOM_NPCS,
  KINGDOM_STAGES,
  type KingdomEnemyDef,
  type KingdomInteractableDef,
} from './kingdomLayout';

export interface KingdomEnemyRuntime {
  id: string;
  x: number;
  y: number;
  z: number;
  phase: number;
  defeated: boolean;
}

export interface KingdomProgressionState {
  /** Highest contiguous mandatory stage completed (0 = none, 14 = all complete & Palace unsealed!) */
  completedStage: number;
  activated: Record<string, boolean>;
  enemies: Record<string, KingdomEnemyRuntime>;
  doorOpen: Record<string, number>;
  /** Current visual rotation (radians) of the 3 Observatory astrolabe rings */
  astrolabeRingAngle: [number, number, number];
  astrolabeTargetAngle: [number, number, number];
  lastMessage: string;
  lastMessageTimer: number;
}

export type KingdomActionTarget =
  | { kind: 'interactable'; def: KingdomInteractableDef; dist: number }
  | { kind: 'enemy'; def: KingdomEnemyDef; runtime: KingdomEnemyRuntime; dist: number };

export interface KingdomActionResult {
  triggered: boolean;
  blocked?: boolean;
  stageCompleted?: number;
  message: string;
  sound: 'mechanism' | 'success' | 'blocked';
}

export function createInitialKingdomState(): KingdomProgressionState {
  const enemies: Record<string, KingdomEnemyRuntime> = {};
  KINGDOM_ENEMIES.forEach((e, idx) => {
    enemies[e.id] = {
      id: e.id,
      x: e.x,
      y: e.y,
      z: e.z,
      phase: idx * 1.15,
      defeated: false,
    };
  });

  const doorOpen: Record<string, number> = {};
  for (const d of KINGDOM_DOORS) {
    doorOpen[d.id] = 0;
  }

  return {
    completedStage: 0,
    activated: {},
    enemies,
    doorOpen,
    astrolabeRingAngle: [0.65, -0.82, 1.15],
    astrolabeTargetAngle: [0.65, -0.82, 1.15],
    lastMessage: '',
    lastMessageTimer: 0,
  };
}

export function isKingdomDoorUnlocked(state: KingdomProgressionState, doorId: string): boolean {
  const def = KINGDOM_DOORS.find((d) => d.id === doorId);
  if (!def) return true;
  return state.completedStage >= def.requiredCompletedStage;
}

export function isStageUnlocked(state: KingdomProgressionState, stageIndex: number): boolean {
  if (stageIndex === 0) return true; // Optional discovery
  return stageIndex <= state.completedStage + 1;
}

export function tryAdvanceStages(state: KingdomProgressionState): number | undefined {
  let latestCompleted: number | undefined;
  while (state.completedStage < KINGDOM_STAGES.length) {
    const nextStageNum = state.completedStage + 1;
    const def = KINGDOM_STAGES[nextStageNum - 1];
    const allInteractablesDone = def.requiredInteractables.every((id) => Boolean(state.activated[id]));
    const allEnemiesDone = (def.requiredEnemies ?? []).every((id) => Boolean(state.enemies[id]?.defeated));
    if (allInteractablesDone && allEnemiesDone) {
      state.completedStage = nextStageNum;
      latestCompleted = nextStageNum;
    } else {
      break;
    }
  }
  return latestCompleted;
}

export function stepKingdomAnimations(state: KingdomProgressionState, dt: number): void {
  const safeDt = Math.min(Math.max(dt, 0), 0.05);

  if (state.lastMessageTimer > 0) {
    state.lastMessageTimer = Math.max(0, state.lastMessageTimer - safeDt);
    if (state.lastMessageTimer === 0) state.lastMessage = '';
  }

  for (const d of KINGDOM_DOORS) {
    const target = isKingdomDoorUnlocked(state, d.id) ? 1 : 0;
    const cur = state.doorOpen[d.id] ?? 0;
    if (Math.abs(target - cur) > 0.001) {
      state.doorOpen[d.id] = cur + (target - cur) * Math.min(1, safeDt * 3.5);
    } else {
      state.doorOpen[d.id] = target;
    }
  }

  for (let i = 0; i < 3; i++) {
    const cur = state.astrolabeRingAngle[i];
    const tgt = state.astrolabeTargetAngle[i];
    state.astrolabeRingAngle[i] = cur + (tgt - cur) * Math.min(1, safeDt * 3.0);
  }

  for (const def of KINGDOM_ENEMIES) {
    const rt = state.enemies[def.id];
    if (!rt || rt.defeated) continue;
    rt.phase += safeDt * def.speed;
    const offset = Math.sin(rt.phase * 0.72) * def.patrolSpan * 0.5;
    rt.x = def.patrolAxis === 'x' ? def.x + offset : def.x;
    rt.z = def.patrolAxis === 'z' ? def.z + offset : def.z;
    rt.y = def.y;
  }
}

export function findNearestKingdomAction(
  state: KingdomProgressionState,
  x: number,
  y: number,
  z: number
): KingdomActionTarget | null {
  let best: KingdomActionTarget | null = null;

  for (const def of KINGDOM_ENEMIES) {
    const rt = state.enemies[def.id];
    if (!rt || rt.defeated) continue;
    if (Math.abs(y - rt.y) > 2.4) continue;
    const d = Math.hypot(x - rt.x, z - rt.z);
    if (d <= 4.0 && (!best || d < best.dist)) {
      best = { kind: 'enemy', def, runtime: rt, dist: d };
    }
  }

  for (const def of KINGDOM_INTERACTABLES) {
    if (Math.abs(y - def.y) > 2.4) continue;
    if (state.activated[def.id] && def.kind !== 'npc_talk' && def.kind !== 'clue') continue;
    const d = Math.hypot(x - def.x, z - def.z);
    if (d <= def.radius && (!best || d < best.dist)) {
      best = { kind: 'interactable', def, dist: d };
    }
  }

  return best;
}

export function activateKingdomAction(
  state: KingdomProgressionState,
  target: KingdomActionTarget
): KingdomActionResult {
  if (target.kind === 'enemy') {
    const { def, runtime } = target;
    if (!isStageUnlocked(state, def.stageIndex)) {
      const req = KINGDOM_STAGES[state.completedStage];
      const msg = `Complete Stage ${req.stage}: ${req.name} first.`;
      state.lastMessage = msg;
      state.lastMessageTimer = 3.6;
      return { triggered: false, blocked: true, message: msg, sound: 'blocked' };
    }
    runtime.defeated = true;
    const stageCompleted = tryAdvanceStages(state);
    const msg = stageCompleted
      ? `Defeated ${def.name}! Stage ${stageCompleted} complete — next gate unlocked!`
      : `Defeated ${def.name}!`;
    state.lastMessage = msg;
    state.lastMessageTimer = 4.2;
    return {
      triggered: true,
      stageCompleted,
      message: msg,
      sound: stageCompleted ? 'success' : 'mechanism',
    };
  }

  const def = target.def;
  if (!isStageUnlocked(state, def.stageIndex)) {
    const req = KINGDOM_STAGES[state.completedStage];
    const msg = `Sealed: complete Stage ${req.stage} (${req.name}) first.`;
    state.lastMessage = msg;
    state.lastMessageTimer = 3.6;
    return { triggered: false, blocked: true, message: msg, sound: 'blocked' };
  }

  state.activated[def.id] = true;
  if (def.kind === 'astrolabe_ring' && def.ringIndex !== undefined) {
    state.astrolabeTargetAngle[def.ringIndex] = 0;
  }

  const stageCompleted = tryAdvanceStages(state);
  let msg = def.dialogue ?? `${def.label} activated.`;
  if (stageCompleted) {
    const nextDef = KINGDOM_STAGES[stageCompleted];
    msg = nextDef
      ? `Stage ${stageCompleted} complete! Next: ${nextDef.name}.`
      : 'All 14 Vareth stages complete! The Royal Palace Chasm Bridge is unsealed!';
  }
  state.lastMessage = msg;
  state.lastMessageTimer = 4.8;
  return {
    triggered: true,
    stageCompleted,
    message: msg,
    sound: stageCompleted ? 'success' : 'mechanism',
  };
}

export function buildKingdomDynamicColliders(
  state: KingdomProgressionState,
  baseBoxes: BoxCollider[]
): BoxCollider[] {
  const locked: BoxCollider[] = [];
  for (const d of KINGDOM_DOORS) {
    if ((state.doorOpen[d.id] ?? 0) < 0.72) {
      locked.push(d.collider);
    }
  }
  return locked.length > 0 ? [...baseBoxes, ...locked] : baseBoxes;
}

export function computeKingdomSummary(state: KingdomProgressionState): {
  currentStage: number;
  completedStage: number;
  totalStages: number;
  objective: string;
  npcsHelped: number;
  enemiesCleared: number;
  totalEnemies: number;
  palaceUnsealed: boolean;
} {
  const totalStages = KINGDOM_STAGES.length;
  const currentIdx = Math.min(totalStages - 1, state.completedStage);
  const currentDef = KINGDOM_STAGES[currentIdx];
  const npcsHelped = KINGDOM_NPCS.filter((n) => state.completedStage >= n.restoredStage).length;
  const enemiesCleared = KINGDOM_ENEMIES.filter((e) => Boolean(state.enemies[e.id]?.defeated)).length;
  const palaceUnsealed = state.completedStage >= totalStages;

  return {
    currentStage: palaceUnsealed ? totalStages : currentDef.stage,
    completedStage: state.completedStage,
    totalStages,
    objective: palaceUnsealed
      ? 'Ascend the Chasm Bridge to reclaim the Royal Palace & Throne Room'
      : currentDef.objective,
    npcsHelped,
    enemiesCleared,
    totalEnemies: KINGDOM_ENEMIES.length,
    palaceUnsealed,
  };
}
