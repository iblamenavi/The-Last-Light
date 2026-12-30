import * as THREE from 'three';
import {
  applyHeroWorldMotion,
  createLiveHero,
  type HeroCombatAnimOverride,
  type HeroParkourAnimOverride,
  type LiveHeroHandle,
  type PlayableHeroId,
} from './characters/heroController';
import type {
  CoopConnectionStatus,
  CoopPlayerMotionState,
  CoopPublicPlayer,
  CoopRemoteActionEvent,
} from './coopProtocol';
import { damp, normalizeAngle } from './physics';
import type { PlayerState } from './types';

export interface InterpolatedRemoteSample {
  x: number;
  y: number;
  z: number;
  yaw: number;
  vx: number;
  vy: number;
  vz: number;
  moveSpeed: number;
  bodyPitch: number;
  bodyRoll: number;
  bodyOffsetY: number;
  swingAngle: number;
}

/**
 * Pure interpolation + bounded velocity extrapolation math for remote players.
 * Exported separately so unit tests can verify smoothing and packet-loss safety.
 */
export function stepRemoteInterpolation(
  current: InterpolatedRemoteSample,
  target: CoopPlayerMotionState,
  dt: number,
  connectionStatus: CoopConnectionStatus,
  timeSincePacketSec: number
): InterpolatedRemoteSample {
  const safeDt = Math.min(Math.max(dt, 0.001), 0.05);

  if (connectionStatus !== 'connected') {
    // Pause velocity drift during reconnect so peers never slide through walls
    return {
      ...current,
      vx: 0,
      vy: 0,
      vz: 0,
      moveSpeed: 0,
    };
  }

  // Cap extrapolation to 0.16s so brief packet jitter feels smooth without overshoot
  const extrapSec = Math.min(0.16, Math.max(0, timeSincePacketSec));
  const goalX = target.x + target.vx * extrapSec;
  const goalY = target.y + (target.grounded ? 0 : target.vy * extrapSec * 0.5);
  const goalZ = target.z + target.vz * extrapSec;

  const snapDist = Math.hypot(goalX - current.x, goalY - current.y, goalZ - current.z);
  const shouldSnap = snapDist > 12;

  const posRate = 13.5;
  const rotRate = 16.0;
  const yawDiff = normalizeAngle(target.yaw - current.yaw);

  return {
    x: shouldSnap ? goalX : damp(current.x, goalX, posRate, safeDt),
    y: shouldSnap ? goalY : damp(current.y, goalY, posRate, safeDt),
    z: shouldSnap ? goalZ : damp(current.z, goalZ, posRate, safeDt),
    yaw: shouldSnap ? target.yaw : current.yaw + yawDiff * (1 - Math.exp(-rotRate * safeDt)),
    vx: target.vx,
    vy: target.vy,
    vz: target.vz,
    moveSpeed: shouldSnap ? target.moveSpeed : damp(current.moveSpeed, target.moveSpeed, 11.0, safeDt),
    bodyPitch: damp(current.bodyPitch, target.bodyPitch, 14.0, safeDt),
    bodyRoll: damp(current.bodyRoll, target.bodyRoll, 14.0, safeDt),
    bodyOffsetY: damp(current.bodyOffsetY, target.bodyOffsetY, 14.0, safeDt),
    swingAngle: damp(current.swingAngle, target.swingAngle, 14.0, safeDt),
  };
}

interface RemoteHeroEntry {
  playerId: string;
  heroId: PlayableHeroId;
  displayName: string;
  connectionStatus: CoopConnectionStatus;
  handle: LiveHeroHandle;
  nameplate: THREE.Sprite;
  nameplateTex: THREE.CanvasTexture;
  nameplateMat: THREE.SpriteMaterial;
  latestTarget: CoopPlayerMotionState | null;
  lastReceivedAtMs: number;
  interp: InterpolatedRemoteSample;
  playerState: PlayerState;
  actionPulseTimer: number;
  lastActionKind: CoopRemoteActionEvent['action'] | null;
  gaitPhase: number;
}

const HERO_ACCENT: Record<PlayableHeroId, string> = {
  laringa: '#ffb454',
  mota: '#a855f7',
  chawn: '#38bdf8',
};

function drawNameplateCanvas(
  canvas: HTMLCanvasElement,
  displayName: string,
  heroId: PlayableHeroId,
  status: CoopConnectionStatus
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  ctx.fillStyle = 'rgba(13, 17, 26, 0.82)';
  ctx.strokeStyle =
    status === 'reconnecting' ? 'rgba(251, 191, 36, 0.9)' : `${HERO_ACCENT[heroId]}cc`;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(6, 10, canvas.width - 12, canvas.height - 20, 8);
  ctx.fill();
  ctx.stroke();

  // Status dot
  ctx.fillStyle = status === 'connected' ? '#4ade80' : '#fbbf24';
  ctx.beginPath();
  ctx.arc(28, canvas.height / 2, 7, 0, Math.PI * 2);
  ctx.fill();

  // Display name + brief reconnect tag
  ctx.font = 'bold 24px "Plus Jakarta Sans", sans-serif';
  ctx.fillStyle = '#f4ede0';
  ctx.textBaseline = 'middle';
  const label = status === 'reconnecting' ? `${displayName} (…)` : displayName;
  ctx.fillText(label.slice(0, 18), 46, canvas.height / 2 + 1);
}

function createNameplateSprite(
  displayName: string,
  heroId: PlayableHeroId,
  status: CoopConnectionStatus
): { sprite: THREE.Sprite; tex: THREE.CanvasTexture; mat: THREE.SpriteMaterial } {
  const canvas = document.createElement('canvas');
  canvas.width = 320;
  canvas.height = 64;
  drawNameplateCanvas(canvas, displayName, heroId, status);

  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  const mat = new THREE.SpriteMaterial({
    map: tex,
    transparent: true,
    depthTest: true,
    depthWrite: false,
  });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(2.3, 0.46, 1);
  sprite.position.set(0, 2.38, 0);
  sprite.renderOrder = 10;
  return { sprite, tex, mat };
}

/**
 * Manages live Three.js hero rigs for genuinely connected remote human players only.
 * Never spawns AI substitutes or fake local clones.
 */
export class RemoteHeroManager {
  public readonly group = new THREE.Group();
  private readonly entries = new Map<string, RemoteHeroEntry>();
  private readonly enableShadows: boolean;

  constructor(enableShadows: boolean) {
    this.group.name = 'remote_coop_heroes';
    this.enableShadows = enableShadows;
  }

  public getRemotePositions(): Array<{ x: number; y: number; z: number }> {
    const out: Array<{ x: number; y: number; z: number }> = [];
    for (const entry of this.entries.values()) {
      if (entry.connectionStatus !== 'disconnected') {
        out.push({ x: entry.interp.x, y: entry.interp.y, z: entry.interp.z });
      }
    }
    return out;
  }

  public getCount(): number {
    return this.entries.size;
  }

  /** Reconciles spawned remote rigs against the authoritative room roster. */
  public syncRoster(players: readonly CoopPublicPlayer[], localPlayerId: string | null): void {
    const keepIds = new Set<string>();

    for (const p of players) {
      if (p.playerId === localPlayerId) continue;
      if (!p.heroId || p.connectionStatus === 'disconnected') continue;
      keepIds.add(p.playerId);

      const existing = this.entries.get(p.playerId);
      if (existing) {
        if (existing.heroId !== p.heroId) {
          this.removeEntry(p.playerId);
        } else {
          if (
            existing.displayName !== p.displayName ||
            existing.connectionStatus !== p.connectionStatus
          ) {
            existing.displayName = p.displayName;
            existing.connectionStatus = p.connectionStatus;
            const canvas = existing.nameplateTex.image as HTMLCanvasElement;
            drawNameplateCanvas(canvas, p.displayName, p.heroId, p.connectionStatus);
            existing.nameplateTex.needsUpdate = true;
            existing.nameplateMat.opacity = p.connectionStatus === 'reconnecting' ? 0.72 : 1.0;
          }
          continue;
        }
      }

      const handle = createLiveHero(p.heroId, this.enableShadows, 0);
      const { sprite, tex, mat } = createNameplateSprite(p.displayName, p.heroId, p.connectionStatus);
      handle.root.add(sprite);
      // Hidden until the first authoritative motion packet arrives so peers never stack at origin
      handle.root.visible = false;
      this.group.add(handle.root);

      const slotOffset = (p.slotIndex - 1) * 1.4;
      this.entries.set(p.playerId, {
        playerId: p.playerId,
        heroId: p.heroId,
        displayName: p.displayName,
        connectionStatus: p.connectionStatus,
        handle,
        nameplate: sprite,
        nameplateTex: tex,
        nameplateMat: mat,
        latestTarget: null,
        lastReceivedAtMs: 0,
        interp: {
          x: slotOffset,
          y: 0,
          z: 0,
          yaw: 0,
          vx: 0,
          vy: 0,
          vz: 0,
          moveSpeed: 0,
          bodyPitch: 0,
          bodyRoll: 0,
          bodyOffsetY: 0,
          swingAngle: 0,
        },
        playerState: {
          x: slotOffset,
          y: 0,
          z: 0,
          vx: 0,
          vy: 0,
          vz: 0,
          yaw: 0,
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
        },
        actionPulseTimer: 0,
        lastActionKind: null,
        gaitPhase: 0,
      });
    }

    for (const id of Array.from(this.entries.keys())) {
      if (!keepIds.has(id)) {
        this.removeEntry(id);
      }
    }
  }

  public applyStateBatch(states: readonly CoopPlayerMotionState[], localPlayerId: string | null): void {
    const nowMs = performance.now();
    for (const st of states) {
      if (st.playerId === localPlayerId) continue;
      const entry = this.entries.get(st.playerId);
      if (!entry) continue;
      if (entry.latestTarget && st.tick < entry.latestTarget.tick) continue;

      const isFirstPacket = entry.latestTarget === null;
      entry.latestTarget = st;
      entry.lastReceivedAtMs = nowMs;
      entry.handle.root.visible = true;

      if (isFirstPacket) {
        entry.interp.x = st.x;
        entry.interp.y = st.y;
        entry.interp.z = st.z;
        entry.interp.yaw = st.yaw;
        entry.interp.vx = st.vx;
        entry.interp.vy = st.vy;
        entry.interp.vz = st.vz;
        entry.interp.moveSpeed = st.moveSpeed;
      }
    }
  }

  public applyRemoteAction(ev: CoopRemoteActionEvent, localPlayerId: string | null): void {
    if (ev.playerId === localPlayerId) return;
    const entry = this.entries.get(ev.playerId);
    if (!entry) return;
    entry.lastActionKind = ev.action;
    entry.actionPulseTimer = 0.28;
  }

  public updatePresence(
    playerId: string,
    status: CoopConnectionStatus,
    localPlayerId: string | null
  ): void {
    if (playerId === localPlayerId) return;
    if (status === 'disconnected') {
      this.removeEntry(playerId);
      return;
    }
    const entry = this.entries.get(playerId);
    if (!entry) return;
    entry.connectionStatus = status;
    const canvas = entry.nameplateTex.image as HTMLCanvasElement;
    drawNameplateCanvas(canvas, entry.displayName, entry.heroId, status);
    entry.nameplateTex.needsUpdate = true;
    entry.nameplateMat.opacity = status === 'reconnecting' ? 0.72 : 1.0;
  }

  public update(elapsedTime: number, dt: number): void {
    const nowMs = performance.now();
    const safeDt = Math.min(Math.max(dt, 0.001), 0.05);

    for (const entry of this.entries.values()) {
      const target = entry.latestTarget;
      if (!target) continue;

      const ageSec = (nowMs - entry.lastReceivedAtMs) / 1000;
      entry.interp = stepRemoteInterpolation(
        entry.interp,
        target,
        safeDt,
        entry.connectionStatus,
        ageSec
      );

      if (entry.actionPulseTimer > 0) {
        entry.actionPulseTimer = Math.max(0, entry.actionPulseTimer - safeDt);
      }

      if (entry.interp.moveSpeed > 0.3 && target.grounded) {
        entry.gaitPhase += safeDt * Math.max(3.5, entry.interp.moveSpeed * 1.45);
      }

      const ps = entry.playerState;
      ps.x = entry.interp.x;
      ps.y = entry.interp.y;
      ps.z = entry.interp.z;
      ps.vx = entry.interp.vx;
      ps.vy = entry.interp.vy;
      ps.vz = entry.interp.vz;
      ps.yaw = entry.interp.yaw;
      ps.grounded = target.grounded;
      ps.moveSpeed = entry.interp.moveSpeed;
      ps.locomotion =
        entry.connectionStatus !== 'connected' ? 'idle' : target.locomotion;
      ps.gaitPhase = entry.gaitPhase;

      const combatOverride: HeroCombatAnimOverride = {
        pose:
          target.activeKind === 'finisher' || entry.lastActionKind === 'finisher' && entry.actionPulseTimer > 0
            ? 'finisher'
            : target.activeKind === 'cleave' || entry.lastActionKind === 'cleave' && entry.actionPulseTimer > 0
              ? 'cleave'
              : target.activeKind === 'block' || target.blockActive
                ? 'block'
                : target.activeKind === 'ability' || entry.lastActionKind === 'ability' && entry.actionPulseTimer > 0
                  ? 'ability'
                  : target.activeKind === 'combo' ||
                      target.activeKind === 'charge_heavy' ||
                      (entry.lastActionKind === 'attack_light' || entry.lastActionKind === 'attack_heavy') &&
                        entry.actionPulseTimer > 0
                    ? 'strike'
                    : target.isCharging
                      ? 'charge'
                      : undefined,
        ultimateFormActive: target.ultimateFormActive,
        isCharging: target.isCharging,
        chargeLevel: target.chargeLevel,
        abilitySlot: target.abilitySlot,
      };

      const parkourOverride: HeroParkourAnimOverride | undefined =
        target.parkourMode !== 'none'
          ? {
              mode: target.parkourMode,
              progress: target.parkourProgress,
              bodyPitch: entry.interp.bodyPitch,
              bodyRoll: entry.interp.bodyRoll,
              bodyOffsetY: entry.interp.bodyOffsetY,
              shimmyDir: target.shimmyDir,
              climbMoveY: target.climbMoveY,
              swingAngle: entry.interp.swingAngle,
            }
          : undefined;

      applyHeroWorldMotion(entry.handle, ps, elapsedTime, safeDt, combatOverride, parkourOverride);

      // Gentle opacity flicker on nameplate while player reconnects
      if (entry.connectionStatus === 'reconnecting') {
        entry.nameplateMat.opacity = 0.5 + Math.sin(elapsedTime * 6) * 0.25;
      }
    }
  }

  public clear(): void {
    for (const id of Array.from(this.entries.keys())) {
      this.removeEntry(id);
    }
  }

  private removeEntry(playerId: string): void {
    const entry = this.entries.get(playerId);
    if (!entry) return;
    entry.handle.root.remove(entry.nameplate);
    this.group.remove(entry.handle.root);
    entry.nameplateMat.dispose();
    entry.nameplateTex.dispose();
    entry.handle.dispose();
    this.entries.delete(playerId);
  }

  public dispose(): void {
    this.clear();
  }
}
