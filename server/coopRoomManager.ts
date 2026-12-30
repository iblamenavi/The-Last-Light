import crypto from 'node:crypto';
import type { PlayableHeroId } from '../src/game/characters/heroController.ts';
import {
  COOP_INVITE_CODE_ALPHABET,
  COOP_INVITE_CODE_LENGTH,
  COOP_MAX_ALLOWED_SPEED,
  COOP_MAX_ENEMIES_PER_ROOM,
  COOP_MAX_PLAYERS,
  COOP_MAX_PUZZLES_PER_ROOM,
  COOP_MAX_SINGLE_HIT_DAMAGE,
  COOP_MAX_UNLOCKED_CHECKPOINTS,
  COOP_RECONNECT_GRACE_MS,
  isPlayableHeroId,
  isValidInviteCode,
  normalizeInviteCode,
  sanitizeDisplayName,
  type ClientToServerMessage,
  type CoopCheckpointState,
  type CoopConnectionStatus,
  type CoopEnemyDamageInput,
  type CoopEnemyState,
  type CoopEnemySyncInput,
  type CoopPlayerActionPayload,
  type CoopPlayerMotionState,
  type CoopPublicPlayer,
  type CoopPuzzleInteractInput,
  type CoopPuzzleState,
  type CoopRoomPhase,
  type CoopRoomSnapshot,
  type CoopWorldSnapshot,
  type ServerToClientMessage,
} from '../src/game/coopProtocol.ts';

const HERO_ORDER: readonly PlayableHeroId[] = ['laringa', 'mota', 'chawn'];
const MAX_STATE_MESSAGES_PER_SEC = 45;
const MAX_ACTION_MESSAGES_PER_SEC = 30;
const MAX_DAMAGE_EVENTS_PER_SEC = 25;
const MAX_ROOMS = 250;

export interface VerifiedAuthIdentity {
  uid: string;
  emailVerified: boolean;
  displayName?: string | null;
}

export interface RoomSeat {
  playerId: string;
  authUid: string | null;
  slotIndex: 0 | 1 | 2;
  displayName: string;
  heroId: PlayableHeroId | null;
  ready: boolean;
  isHost: boolean;
  reconnectTokenHash: string;
  connectionId: string | null;
  connectionStatus: CoopConnectionStatus;
  lastSeenAt: number;
  disconnectedAt: number | null;
  lastMotionState: CoopPlayerMotionState | null;
  lastMotionReceivedAt: number;
  stateRateWindowStart: number;
  stateRateCount: number;
  actionRateWindowStart: number;
  actionRateCount: number;
  damageRateWindowStart: number;
  damageRateCount: number;
  lastTick: number;
}

export interface RoomWorldState {
  enemies: Map<string, CoopEnemyState>;
  puzzles: Map<string, CoopPuzzleState>;
  checkpoint: CoopCheckpointState;
}

export interface RoomRecord {
  roomCode: string;
  phase: CoopRoomPhase;
  hostPlayerId: string;
  seats: RoomSeat[];
  createdAt: number;
  closedAt: number | null;
  dirtyBroadcast: boolean;
  world: RoomWorldState;
}

export interface OutboundEnvelope {
  targetConnId: string;
  message: ServerToClientMessage;
}

export interface CoopManagerOptions {
  now?: () => number;
  reconnectGraceMs?: number;
  maxRooms?: number;
}

function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

function timingSafeHexEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(Buffer.from(a, 'hex'), Buffer.from(b, 'hex'));
}

function generateInviteCode(existing: Set<string>): string {
  const alphabetLen = COOP_INVITE_CODE_ALPHABET.length;
  for (let attempt = 0; attempt < 64; attempt++) {
    let code = '';
    for (let i = 0; i < COOP_INVITE_CODE_LENGTH; i++) {
      code += COOP_INVITE_CODE_ALPHABET[crypto.randomInt(0, alphabetLen)];
    }
    if (!existing.has(code)) return code;
  }
  throw new Error('Unable to allocate unique invite code');
}

function generatePlayerId(): string {
  return `p_${crypto.randomBytes(8).toString('hex')}`;
}

function generateReconnectToken(): string {
  return crypto.randomBytes(24).toString('base64url');
}

/**
 * Pure authoritative room, ownership, hero-lock, reconnection, and movement
 * validation engine. Completely decoupled from sockets so it can be unit-tested
 * deterministically as well as attached directly to the live WebSocket server.
 */
export class CoopRoomManager {
  private readonly rooms = new Map<string, RoomRecord>();
  private readonly connToSession = new Map<string, { roomCode: string; playerId: string }>();
  private readonly now: () => number;
  private readonly reconnectGraceMs: number;
  private readonly maxRooms: number;

  constructor(options: CoopManagerOptions = {}) {
    this.now = options.now ?? (() => Date.now());
    this.reconnectGraceMs = options.reconnectGraceMs ?? COOP_RECONNECT_GRACE_MS;
    this.maxRooms = options.maxRooms ?? MAX_ROOMS;
  }

  public getRoomCount(): number {
    return this.rooms.size;
  }

  public getRoomSnapshot(roomCode: string): CoopRoomSnapshot | null {
    const room = this.rooms.get(roomCode);
    if (!room) return null;
    return this.buildSnapshot(room);
  }

  public getSessionForConnection(connId: string): { roomCode: string; playerId: string } | null {
    return this.connToSession.get(connId) ?? null;
  }

  private getStartReadiness(room: RoomRecord): { canStart: boolean; reason: string | null } {
    if (room.phase !== 'lobby') {
      return { canStart: false, reason: 'Session already started or closed.' };
    }
    if (room.seats.length !== COOP_MAX_PLAYERS) {
      return {
        canStart: false,
        reason: `Waiting for ${COOP_MAX_PLAYERS - room.seats.length} more human player${COOP_MAX_PLAYERS - room.seats.length === 1 ? '' : 's'} (3 required).`,
      };
    }
    const connectedCount = room.seats.filter((s) => s.connectionStatus === 'connected').length;
    if (connectedCount !== COOP_MAX_PLAYERS) {
      return { canStart: false, reason: 'All 3 players must be connected to start.' };
    }
    const chosenHeroes = new Set<PlayableHeroId>();
    for (const s of room.seats) {
      if (!s.heroId) {
        return { canStart: false, reason: 'Every player must choose a hero.' };
      }
      if (chosenHeroes.has(s.heroId)) {
        return { canStart: false, reason: 'Duplicate hero selection detected.' };
      }
      chosenHeroes.add(s.heroId);
    }
    const unready = room.seats.find((s) => !s.ready);
    if (unready) {
      return { canStart: false, reason: `Waiting for ${unready.displayName} to ready up.` };
    }
    return { canStart: true, reason: null };
  }

  private buildSnapshot(room: RoomRecord): CoopRoomSnapshot {
    const { canStart, reason } = this.getStartReadiness(room);
    const players: CoopPublicPlayer[] = room.seats
      .slice()
      .sort((a, b) => a.slotIndex - b.slotIndex)
      .map((s) => ({
        playerId: s.playerId,
        ...(s.authUid ? { authUid: s.authUid } : {}),
        slotIndex: s.slotIndex,
        displayName: s.displayName,
        heroId: s.heroId,
        ready: s.ready,
        isHost: s.isHost,
        connectionStatus: s.connectionStatus,
        lastSeenAt: s.lastSeenAt,
      }));
    return {
      roomCode: room.roomCode,
      phase: room.phase,
      hostPlayerId: room.hostPlayerId,
      players,
      maxPlayers: COOP_MAX_PLAYERS,
      canStart,
      startBlockedReason: reason,
      createdAt: room.createdAt,
      serverTime: this.now(),
    };
  }

  private buildWorldSnapshot(room: RoomRecord): CoopWorldSnapshot {
    return {
      enemies: Array.from(room.world.enemies.values()).map((e) => ({ ...e })),
      puzzles: Array.from(room.world.puzzles.values()).map((p) => ({ ...p })),
      checkpoint: {
        ...room.world.checkpoint,
        unlockedCheckpointIds: [...room.world.checkpoint.unlockedCheckpointIds],
      },
    };
  }

  private broadcastToRoom(
    room: RoomRecord,
    message: ServerToClientMessage,
    excludeConnId?: string
  ): OutboundEnvelope[] {
    const out: OutboundEnvelope[] = [];
    for (const seat of room.seats) {
      if (!seat.connectionId) continue;
      if (excludeConnId && seat.connectionId === excludeConnId) continue;
      out.push({ targetConnId: seat.connectionId, message });
    }
    return out;
  }

  private allocateSlotIndex(room: RoomRecord): 0 | 1 | 2 {
    const used = new Set(room.seats.map((s) => s.slotIndex));
    if (!used.has(0)) return 0;
    if (!used.has(1)) return 1;
    return 2;
  }

  private pickAvailableHero(room: RoomRecord, preferred?: PlayableHeroId): PlayableHeroId | null {
    const taken = new Set(room.seats.map((s) => s.heroId).filter((h): h is PlayableHeroId => h !== null));
    if (preferred && !taken.has(preferred)) return preferred;
    if (preferred && taken.has(preferred)) return null;
    for (const hero of HERO_ORDER) {
      if (!taken.has(hero)) return hero;
    }
    return null;
  }

  private detachConnectionFromCurrentRoom(connId: string): OutboundEnvelope[] {
    const existing = this.connToSession.get(connId);
    if (!existing) return [];
    return this.handleLeave(connId);
  }

  public handleMessage(
    connId: string,
    msg: ClientToServerMessage,
    authIdentity?: VerifiedAuthIdentity
  ): OutboundEnvelope[] {
    switch (msg.type) {
      case 'authenticate':
        return [];
      case 'ping':
        return [
          {
            targetConnId: connId,
            message: { type: 'pong', clientTime: msg.clientTime, serverTime: this.now() },
          },
        ];
      case 'create_room':
        return this.handleCreateRoom(connId, msg.displayName, msg.heroId, authIdentity);
      case 'join_room':
        return this.handleJoinRoom(connId, msg.roomCode, msg.displayName, msg.heroId, authIdentity);
      case 'reconnect_room':
        return this.handleReconnect(connId, msg.roomCode, msg.playerId, msg.reconnectToken, authIdentity);
      case 'leave_room':
        return this.handleLeave(connId);
      case 'close_room':
        return this.handleCloseRoom(connId);
      case 'select_hero':
        return this.handleSelectHero(connId, msg.heroId);
      case 'set_ready':
        return this.handleSetReady(connId, msg.ready);
      case 'start_game':
        return this.handleStartGame(connId);
      case 'player_state':
        return this.handlePlayerState(connId, msg.state);
      case 'player_action':
        return this.handlePlayerAction(connId, msg.payload);
      case 'enemy_damage':
        return this.handleEnemyDamage(connId, msg.payload);
      case 'enemy_sync_batch':
        return this.handleEnemySyncBatch(connId, msg.enemies);
      case 'puzzle_interact':
        return this.handlePuzzleInteract(connId, msg.payload);
      case 'checkpoint_activate':
        return this.handleCheckpointActivate(connId, msg.checkpointId);
      case 'encounter_reset':
        return this.handleEncounterReset(connId);
    }
  }

  private handleCreateRoom(
    connId: string,
    rawName: string,
    preferredHero?: PlayableHeroId,
    authIdentity?: VerifiedAuthIdentity
  ): OutboundEnvelope[] {
    const out = this.detachConnectionFromCurrentRoom(connId);
    const displayName = sanitizeDisplayName(rawName);
    if (!displayName) {
      out.push({
        targetConnId: connId,
        message: { type: 'error', code: 'invalid_name', message: 'Enter a display name before creating a room.' },
      });
      return out;
    }
    if (this.rooms.size >= this.maxRooms) {
      out.push({
        targetConnId: connId,
        message: { type: 'error', code: 'server_full', message: 'Server room capacity reached. Please retry shortly.' },
      });
      return out;
    }

    const existingCodes = new Set(this.rooms.keys());
    const roomCode = generateInviteCode(existingCodes);
    const playerId = generatePlayerId();
    const reconnectToken = generateReconnectToken();
    const ts = this.now();
    const heroId: PlayableHeroId = isPlayableHeroId(preferredHero) ? preferredHero : 'laringa';

    const seat: RoomSeat = {
      playerId,
      authUid: authIdentity?.uid ?? null,
      slotIndex: 0,
      displayName,
      heroId,
      ready: false,
      isHost: true,
      reconnectTokenHash: hashToken(reconnectToken),
      connectionId: connId,
      connectionStatus: 'connected',
      lastSeenAt: ts,
      disconnectedAt: null,
      lastMotionState: null,
      lastMotionReceivedAt: 0,
      stateRateWindowStart: ts,
      stateRateCount: 0,
      actionRateWindowStart: ts,
      actionRateCount: 0,
      damageRateWindowStart: ts,
      damageRateCount: 0,
      lastTick: -1,
    };

    const room: RoomRecord = {
      roomCode,
      phase: 'lobby',
      hostPlayerId: playerId,
      seats: [seat],
      createdAt: ts,
      closedAt: null,
      dirtyBroadcast: false,
      world: {
        enemies: new Map(),
        puzzles: new Map(),
        checkpoint: {
          activeCheckpointId: null,
          unlockedCheckpointIds: [],
          updatedBy: null,
          version: 0,
        },
      },
    };

    this.rooms.set(roomCode, room);
    this.connToSession.set(connId, { roomCode, playerId });

    out.push({
      targetConnId: connId,
      message: {
        type: 'room_joined',
        playerId,
        reconnectToken,
        room: this.buildSnapshot(room),
      },
    });
    return out;
  }

  private handleJoinRoom(
    connId: string,
    rawCode: string,
    rawName: string,
    preferredHero?: PlayableHeroId,
    authIdentity?: VerifiedAuthIdentity
  ): OutboundEnvelope[] {
    const out: OutboundEnvelope[] = [];
    const displayName = sanitizeDisplayName(rawName);
    const roomCode = normalizeInviteCode(rawCode);

    if (!displayName) {
      return [
        {
          targetConnId: connId,
          message: { type: 'error', code: 'invalid_name', message: 'Enter a display name before joining.' },
        },
      ];
    }
    if (!isValidInviteCode(roomCode)) {
      return [
        {
          targetConnId: connId,
          message: {
            type: 'error',
            code: 'invalid_code',
            message: 'Invite codes must be 6 valid characters.',
          },
        },
      ];
    }

    const room = this.rooms.get(roomCode);
    if (!room || room.phase === 'closed') {
      return [
        {
          targetConnId: connId,
          message: {
            type: 'error',
            code: 'room_not_found',
            message: `No active room found for code ${roomCode}.`,
          },
        },
      ];
    }

    // Re-joining same room from same socket is rejected as duplicate unless using reconnect token
    const currentSession = this.connToSession.get(connId);
    if (currentSession && currentSession.roomCode === roomCode) {
      return [
        {
          targetConnId: connId,
          message: {
            type: 'error',
            code: 'already_in_room',
            message: 'You are already seated in this room.',
          },
        },
      ];
    }

    // Enforce distinct authenticated Google accounts per seat in the same room
    if (authIdentity?.uid && room.seats.some((s) => s.authUid === authIdentity.uid)) {
      return [
        {
          targetConnId: connId,
          message: {
            type: 'error',
            code: 'already_in_room',
            message: 'This Google account already holds a seat in this room.',
          },
        },
      ];
    }

    if (room.phase === 'playing') {
      return [
        {
          targetConnId: connId,
          message: {
            type: 'error',
            code: 'session_in_progress',
            message: 'This session has already started. Use reconnect if you lost connection.',
          },
        },
      ];
    }

    if (room.seats.length >= COOP_MAX_PLAYERS) {
      return [
        {
          targetConnId: connId,
          message: {
            type: 'error',
            code: 'room_full',
            message: 'This room is full (3/3 human players). No fourth player may join.',
          },
        },
      ];
    }

    const heroId = this.pickAvailableHero(room, preferredHero);
    if (!heroId) {
      return [
        {
          targetConnId: connId,
          message: {
            type: 'error',
            code: 'hero_taken',
            message: 'That hero is already claimed by another player.',
          },
        },
      ];
    }

    if (currentSession) {
      out.push(...this.detachConnectionFromCurrentRoom(connId));
    }

    const ts = this.now();
    const playerId = generatePlayerId();
    const reconnectToken = generateReconnectToken();
    const slotIndex = this.allocateSlotIndex(room);

    const seat: RoomSeat = {
      playerId,
      authUid: authIdentity?.uid ?? null,
      slotIndex,
      displayName,
      heroId,
      ready: false,
      isHost: false,
      reconnectTokenHash: hashToken(reconnectToken),
      connectionId: connId,
      connectionStatus: 'connected',
      lastSeenAt: ts,
      disconnectedAt: null,
      lastMotionState: null,
      lastMotionReceivedAt: 0,
      stateRateWindowStart: ts,
      stateRateCount: 0,
      actionRateWindowStart: ts,
      actionRateCount: 0,
      damageRateWindowStart: ts,
      damageRateCount: 0,
      lastTick: -1,
    };

    room.seats.push(seat);
    this.connToSession.set(connId, { roomCode, playerId });

    const snapshot = this.buildSnapshot(room);
    out.push({
      targetConnId: connId,
      message: {
        type: 'room_joined',
        playerId,
        reconnectToken,
        room: snapshot,
      },
    });
    out.push(...this.broadcastToRoom(room, { type: 'room_state', room: snapshot }, connId));
    return out;
  }

  private handleReconnect(
    connId: string,
    rawCode: string,
    playerId: string,
    reconnectToken: string,
    authIdentity?: VerifiedAuthIdentity
  ): OutboundEnvelope[] {
    const roomCode = normalizeInviteCode(rawCode);
    if (!isValidInviteCode(roomCode)) {
      return [
        {
          targetConnId: connId,
          message: { type: 'error', code: 'invalid_code', message: 'Invalid room invite code.' },
        },
      ];
    }
    const room = this.rooms.get(roomCode);
    if (!room || room.phase === 'closed') {
      return [
        {
          targetConnId: connId,
          message: { type: 'error', code: 'room_closed', message: 'That room is no longer active.' },
        },
      ];
    }
    const seat = room.seats.find((s) => s.playerId === playerId);
    if (!seat) {
      return [
        {
          targetConnId: connId,
          message: { type: 'error', code: 'seat_expired', message: 'Your player seat expired or left.' },
        },
      ];
    }

    // Bind seat strictly to the owning Google account UID to prevent cross-account hijack
    if (seat.authUid && (!authIdentity || authIdentity.uid !== seat.authUid)) {
      return [
        {
          targetConnId: connId,
          message: {
            type: 'error',
            code: 'unauthorized',
            message: 'Reconnect rejected: authenticated account does not own this seat.',
          },
        },
      ];
    }

    const suppliedHash = hashToken(reconnectToken);
    if (!timingSafeHexEqual(seat.reconnectTokenHash, suppliedHash)) {
      return [
        {
          targetConnId: connId,
          message: { type: 'error', code: 'unauthorized', message: 'Invalid reconnect token.' },
        },
      ];
    }

    const ts = this.now();
    if (seat.disconnectedAt !== null && ts - seat.disconnectedAt > this.reconnectGraceMs) {
      return [
        {
          targetConnId: connId,
          message: { type: 'error', code: 'reconnect_expired', message: 'Reconnect window expired.' },
        },
      ];
    }

    // Detach stale socket mapping if the old connection was somehow still mapped
    if (seat.connectionId && seat.connectionId !== connId) {
      this.connToSession.delete(seat.connectionId);
    }

    seat.connectionId = connId;
    seat.connectionStatus = 'connected';
    seat.disconnectedAt = null;
    seat.lastSeenAt = ts;
    // Rotate reconnect token on successful restore to prevent replay
    const nextToken = generateReconnectToken();
    seat.reconnectTokenHash = hashToken(nextToken);

    this.connToSession.set(connId, { roomCode, playerId });

    const snapshot = this.buildSnapshot(room);
    const out: OutboundEnvelope[] = [
      {
        targetConnId: connId,
        message: {
          type: 'room_joined',
          playerId,
          reconnectToken: nextToken,
          room: snapshot,
        },
      },
      ...this.broadcastToRoom(
        room,
        {
          type: 'player_presence',
          roomCode,
          playerId,
          heroId: seat.heroId,
          connectionStatus: 'connected',
          serverTime: ts,
        },
        connId
      ),
      ...this.broadcastToRoom(room, { type: 'room_state', room: snapshot }, connId),
    ];

    // Send latest valid remote motion states immediately so the reconnecting client snaps into world
    if (room.phase === 'playing') {
      const states: CoopPlayerMotionState[] = [];
      for (const peer of room.seats) {
        if (peer.playerId === playerId || !peer.lastMotionState) continue;
        states.push(peer.lastMotionState);
      }
      if (states.length > 0) {
        out.push({
          targetConnId: connId,
          message: { type: 'remote_state_batch', states, serverTime: ts },
        });
      }
      out.push({
        targetConnId: connId,
        message: {
          type: 'world_snapshot',
          snapshot: this.buildWorldSnapshot(room),
          serverTime: ts,
        },
      });
    }

    return out;
  }

  private handleSelectHero(connId: string, heroId: PlayableHeroId): OutboundEnvelope[] {
    const resolved = this.resolveSeat(connId);
    if ('error' in resolved) return [resolved.error];
    const { room, seat } = resolved;

    if (room.phase !== 'lobby') {
      return [
        {
          targetConnId: connId,
          message: {
            type: 'action_rejected',
            action: 'select_hero',
            code: 'session_locked',
            message: 'Heroes cannot be changed once the session starts.',
          },
        },
      ];
    }

    const conflict = room.seats.find((s) => s.playerId !== seat.playerId && s.heroId === heroId);
    if (conflict) {
      return [
        {
          targetConnId: connId,
          message: {
            type: 'action_rejected',
            action: 'select_hero',
            code: 'hero_taken',
            message: `${heroId} is already selected by ${conflict.displayName}.`,
          },
        },
      ];
    }

    if (seat.heroId !== heroId) {
      seat.heroId = heroId;
      seat.ready = false; // Require re-confirming ready after changing hero
      seat.lastSeenAt = this.now();
    }

    const snapshot = this.buildSnapshot(room);
    return this.broadcastToRoom(room, { type: 'room_state', room: snapshot });
  }

  private handleSetReady(connId: string, ready: boolean): OutboundEnvelope[] {
    const resolved = this.resolveSeat(connId);
    if ('error' in resolved) return [resolved.error];
    const { room, seat } = resolved;

    if (room.phase !== 'lobby') {
      return [
        {
          targetConnId: connId,
          message: {
            type: 'action_rejected',
            action: 'set_ready',
            code: 'session_locked',
            message: 'Ready state is locked while playing.',
          },
        },
      ];
    }

    if (ready && !seat.heroId) {
      return [
        {
          targetConnId: connId,
          message: {
            type: 'action_rejected',
            action: 'set_ready',
            code: 'hero_required',
            message: 'Select a hero before readying up.',
          },
        },
      ];
    }

    seat.ready = ready;
    seat.lastSeenAt = this.now();
    const snapshot = this.buildSnapshot(room);
    return this.broadcastToRoom(room, { type: 'room_state', room: snapshot });
  }

  private handleStartGame(connId: string): OutboundEnvelope[] {
    const resolved = this.resolveSeat(connId);
    if ('error' in resolved) return [resolved.error];
    const { room, seat } = resolved;

    if (!seat.isHost) {
      return [
        {
          targetConnId: connId,
          message: {
            type: 'action_rejected',
            action: 'start_game',
            code: 'not_host',
            message: 'Only the room host can start the session.',
          },
        },
      ];
    }

    const readiness = this.getStartReadiness(room);
    if (!readiness.canStart) {
      return [
        {
          targetConnId: connId,
          message: {
            type: 'action_rejected',
            action: 'start_game',
            code: 'not_ready',
            message: readiness.reason ?? 'All 3 players must be connected and ready.',
          },
        },
      ];
    }

    room.phase = 'playing';
    seat.lastSeenAt = this.now();
    const ts = this.now();
    const snapshot = this.buildSnapshot(room);
    return [
      ...this.broadcastToRoom(room, {
        type: 'game_started',
        room: snapshot,
        serverTime: ts,
      }),
      ...this.broadcastToRoom(room, {
        type: 'world_snapshot',
        snapshot: this.buildWorldSnapshot(room),
        serverTime: ts,
      }),
    ];
  }

  private handlePlayerState(
    connId: string,
    input: Omit<CoopPlayerMotionState, 'playerId' | 'heroId' | 'timestamp'>
  ): OutboundEnvelope[] {
    const resolved = this.resolveSeat(connId);
    if ('error' in resolved) return [resolved.error];
    const { room, seat } = resolved;

    if (room.phase !== 'playing' || !seat.heroId) {
      return [
        {
          targetConnId: connId,
          message: {
            type: 'action_rejected',
            action: 'player_state',
            code: 'not_playing',
            message: 'Movement updates are only accepted during an active 3-player session.',
          },
        },
      ];
    }

    const ts = this.now();
    // Rate limit per player
    if (ts - seat.stateRateWindowStart >= 1000) {
      seat.stateRateWindowStart = ts;
      seat.stateRateCount = 0;
    }
    seat.stateRateCount += 1;
    if (seat.stateRateCount > MAX_STATE_MESSAGES_PER_SEC) {
      return [
        {
          targetConnId: connId,
          message: {
            type: 'action_rejected',
            action: 'player_state',
            code: 'rate_limited',
            message: 'State update rate exceeded.',
          },
        },
      ];
    }

    // Reject stale / non-monotonic ticks
    if (input.tick <= seat.lastTick) {
      return [
        {
          targetConnId: connId,
          message: {
            type: 'action_rejected',
            action: 'player_state',
            code: 'stale_tick',
            message: 'Out-of-order movement tick rejected.',
          },
        },
      ];
    }

    // Anti-teleport / kinematic sanity validation against server's last accepted state
    if (seat.lastMotionState) {
      const dtSec = Math.max(0.016, Math.min(2.0, (ts - seat.lastMotionReceivedAt) / 1000));
      const dist = Math.hypot(
        input.x - seat.lastMotionState.x,
        input.y - seat.lastMotionState.y,
        input.z - seat.lastMotionState.z
      );
      // Allow checkpoint respawn jumps cleanly if player HP transitioned from 0 -> full
      const isRespawnTransition = seat.lastMotionState.hp <= 0 && input.hp >= input.maxHp * 0.9;
      const maxDist = COOP_MAX_ALLOWED_SPEED * dtSec + 3.0;
      if (!isRespawnTransition && dist > maxDist) {
        return [
          {
            targetConnId: connId,
            message: {
              type: 'action_rejected',
              action: 'player_state',
              code: 'invalid_displacement',
              message: `Movement jump rejected (${dist.toFixed(1)}m > ${maxDist.toFixed(1)}m).`,
            },
          },
        ];
      }
    }

    seat.lastTick = input.tick;
    seat.lastSeenAt = ts;
    seat.lastMotionReceivedAt = ts;
    // Server stamps authoritative playerId and heroId — client cannot spoof either!
    seat.lastMotionState = {
      ...input,
      playerId: seat.playerId,
      heroId: seat.heroId,
      timestamp: ts,
    };
    room.dirtyBroadcast = true;
    return [];
  }

  private handlePlayerAction(connId: string, payload: CoopPlayerActionPayload): OutboundEnvelope[] {
    const resolved = this.resolveSeat(connId);
    if ('error' in resolved) return [resolved.error];
    const { room, seat } = resolved;

    if (room.phase !== 'playing' || !seat.heroId) {
      return [
        {
          targetConnId: connId,
          message: {
            type: 'action_rejected',
            action: 'player_action',
            code: 'not_playing',
            message: 'Combat and parkour actions require an active 3-player session.',
          },
        },
      ];
    }

    const ts = this.now();
    if (ts - seat.actionRateWindowStart >= 1000) {
      seat.actionRateWindowStart = ts;
      seat.actionRateCount = 0;
    }
    seat.actionRateCount += 1;
    if (seat.actionRateCount > MAX_ACTION_MESSAGES_PER_SEC) {
      return [
        {
          targetConnId: connId,
          message: {
            type: 'action_rejected',
            action: 'player_action',
            code: 'rate_limited',
            message: 'Action rate exceeded.',
          },
        },
      ];
    }

    seat.lastSeenAt = ts;
    return this.broadcastToRoom(
      room,
      {
        type: 'remote_action',
        event: {
          ...payload,
          playerId: seat.playerId,
          heroId: seat.heroId,
          serverTime: ts,
        },
      },
      connId
    );
  }

  private handleEnemyDamage(connId: string, payload: CoopEnemyDamageInput): OutboundEnvelope[] {
    const resolved = this.resolveSeat(connId);
    if ('error' in resolved) return [resolved.error];
    const { room, seat } = resolved;

    if (room.phase !== 'playing' || !seat.heroId) {
      return [
        {
          targetConnId: connId,
          message: {
            type: 'action_rejected',
            action: 'enemy_damage',
            code: 'not_playing',
            message: 'Enemy combat requires an active 3-player session.',
          },
        },
      ];
    }

    const ts = this.now();
    if (ts - seat.damageRateWindowStart >= 1000) {
      seat.damageRateWindowStart = ts;
      seat.damageRateCount = 0;
    }
    seat.damageRateCount += 1;
    if (seat.damageRateCount > MAX_DAMAGE_EVENTS_PER_SEC) {
      return [
        {
          targetConnId: connId,
          message: {
            type: 'action_rejected',
            action: 'enemy_damage',
            code: 'rate_limited',
            message: 'Enemy damage rate exceeded.',
          },
        },
      ];
    }

    const clampedDamage = Math.min(COOP_MAX_SINGLE_HIT_DAMAGE, Math.max(0, payload.amount));
    if (clampedDamage <= 0 || !Number.isFinite(clampedDamage)) {
      return [
        {
          targetConnId: connId,
          message: {
            type: 'action_rejected',
            action: 'enemy_damage',
            code: 'invalid_damage',
            message: 'Invalid enemy damage value.',
          },
        },
      ];
    }

    let enemy = room.world.enemies.get(payload.enemyId);
    if (!enemy) {
      if (room.world.enemies.size >= COOP_MAX_ENEMIES_PER_ROOM) {
        return [
          {
            targetConnId: connId,
            message: {
              type: 'action_rejected',
              action: 'enemy_damage',
              code: 'enemy_cap',
              message: 'Room enemy tracking limit reached.',
            },
          },
        ];
      }
      enemy = {
        enemyId: payload.enemyId,
        hp: payload.maxHp,
        maxHp: payload.maxHp,
        state: 'chase',
        x: payload.x,
        y: payload.y,
        z: payload.z,
        yaw: 0,
        isBoss: Boolean(payload.isBoss),
        bossPhase: payload.bossPhase ?? 0,
        defeatedBy: null,
        version: 0,
      };
      room.world.enemies.set(payload.enemyId, enemy);
    }

    // Idempotent dead guard: once server marks an enemy defeated, subsequent hits are ignored
    if (enemy.state === 'dead' || enemy.hp <= 0) {
      return [
        {
          targetConnId: connId,
          message: {
            type: 'world_enemy_update',
            enemy: { ...enemy },
            defeated: false,
            serverTime: ts,
          },
        },
      ];
    }

    const applied = Math.min(enemy.hp, clampedDamage);
    enemy.hp = Math.max(0, enemy.hp - applied);
    enemy.x = payload.x;
    enemy.y = payload.y;
    enemy.z = payload.z;
    if (payload.isBoss) {
      enemy.isBoss = true;
      const ratio = enemy.hp / Math.max(1, enemy.maxHp);
      enemy.bossPhase = ratio <= 0.33 ? 3 : ratio <= 0.66 ? 2 : 1;
    }
    enemy.version += 1;

    let defeated = false;
    if (enemy.hp <= 0) {
      enemy.hp = 0;
      enemy.state = 'dead';
      enemy.defeatedBy = seat.playerId;
      defeated = true;
    } else {
      enemy.state = 'stagger';
    }

    seat.lastSeenAt = ts;
    return this.broadcastToRoom(room, {
      type: 'world_enemy_update',
      enemy: { ...enemy },
      damagedBy: seat.playerId,
      damageApplied: applied,
      defeated,
      serverTime: ts,
    });
  }

  private handleEnemySyncBatch(connId: string, enemies: CoopEnemySyncInput[]): OutboundEnvelope[] {
    const resolved = this.resolveSeat(connId);
    if ('error' in resolved) return [resolved.error];
    const { room, seat } = resolved;

    if (room.phase !== 'playing') return [];
    if (!seat.isHost) {
      return [
        {
          targetConnId: connId,
          message: {
            type: 'action_rejected',
            action: 'enemy_sync_batch',
            code: 'not_host',
            message: 'Only the room host may publish enemy movement updates.',
          },
        },
      ];
    }

    const ts = this.now();
    const updated: CoopEnemyState[] = [];
    for (const incoming of enemies) {
      let existing = room.world.enemies.get(incoming.enemyId);
      if (!existing) {
        if (room.world.enemies.size >= COOP_MAX_ENEMIES_PER_ROOM) continue;
        existing = {
          enemyId: incoming.enemyId,
          hp: incoming.maxHp,
          maxHp: incoming.maxHp,
          state: incoming.state,
          x: incoming.x,
          y: incoming.y,
          z: incoming.z,
          yaw: incoming.yaw,
          isBoss: Boolean(incoming.isBoss),
          bossPhase: incoming.bossPhase ?? 0,
          defeatedBy: null,
          version: 1,
        };
        room.world.enemies.set(incoming.enemyId, existing);
      } else {
        // Never allow host position sync to resurrect a server-dead enemy
        if (existing.state === 'dead') continue;
        existing.x = incoming.x;
        existing.y = incoming.y;
        existing.z = incoming.z;
        existing.yaw = incoming.yaw;
        existing.state = incoming.state === 'dead' ? existing.state : incoming.state;
        existing.version += 1;
      }
      updated.push({ ...existing });
    }

    if (updated.length === 0) return [];
    return this.broadcastToRoom(
      room,
      {
        type: 'world_enemy_sync_batch',
        enemies: updated,
        serverTime: ts,
      },
      connId
    );
  }

  private handlePuzzleInteract(
    connId: string,
    payload: CoopPuzzleInteractInput
  ): OutboundEnvelope[] {
    const resolved = this.resolveSeat(connId);
    if ('error' in resolved) return [resolved.error];
    const { room, seat } = resolved;

    if (room.phase !== 'playing' || !seat.heroId) {
      return [
        {
          targetConnId: connId,
          message: {
            type: 'action_rejected',
            action: 'puzzle_interact',
            code: 'not_playing',
            message: 'Puzzle interactions require an active 3-player session.',
          },
        },
      ];
    }

    let puzzle = room.world.puzzles.get(payload.puzzleId);
    if (!puzzle) {
      if (room.world.puzzles.size >= COOP_MAX_PUZZLES_PER_ROOM) {
        return [
          {
            targetConnId: connId,
            message: {
              type: 'action_rejected',
              action: 'puzzle_interact',
              code: 'puzzle_cap',
              message: 'Room puzzle tracking limit reached.',
            },
          },
        ];
      }
      puzzle = {
        puzzleId: payload.puzzleId,
        solved: false,
        progress: 0,
        action: payload.action,
        updatedBy: seat.playerId,
        version: 0,
      };
      room.world.puzzles.set(payload.puzzleId, puzzle);
    }

    // Keep solved puzzles locked solved once completed
    const nextSolved = puzzle.solved || payload.solved;
    const nextProgress = nextSolved ? 1 : Math.max(0, Math.min(1, payload.progress));
    puzzle.solved = nextSolved;
    puzzle.progress = nextProgress;
    puzzle.action = payload.action;
    puzzle.updatedBy = seat.playerId;
    puzzle.version += 1;

    const ts = this.now();
    seat.lastSeenAt = ts;
    return this.broadcastToRoom(room, {
      type: 'world_puzzle_update',
      puzzle: { ...puzzle },
      serverTime: ts,
    });
  }

  private handleCheckpointActivate(connId: string, checkpointId: string): OutboundEnvelope[] {
    const resolved = this.resolveSeat(connId);
    if ('error' in resolved) return [resolved.error];
    const { room, seat } = resolved;

    if (room.phase !== 'playing' || !seat.heroId) {
      return [
        {
          targetConnId: connId,
          message: {
            type: 'action_rejected',
            action: 'checkpoint_activate',
            code: 'not_playing',
            message: 'Checkpoints require an active 3-player session.',
          },
        },
      ];
    }

    const cp = room.world.checkpoint;
    if (!cp.unlockedCheckpointIds.includes(checkpointId)) {
      if (cp.unlockedCheckpointIds.length < COOP_MAX_UNLOCKED_CHECKPOINTS) {
        cp.unlockedCheckpointIds.push(checkpointId);
      }
    }
    cp.activeCheckpointId = checkpointId;
    cp.updatedBy = seat.playerId;
    cp.version += 1;

    const ts = this.now();
    seat.lastSeenAt = ts;
    return this.broadcastToRoom(room, {
      type: 'world_checkpoint_update',
      checkpoint: {
        ...cp,
        unlockedCheckpointIds: [...cp.unlockedCheckpointIds],
      },
      serverTime: ts,
    });
  }

  private handleEncounterReset(connId: string): OutboundEnvelope[] {
    const resolved = this.resolveSeat(connId);
    if ('error' in resolved) return [resolved.error];
    const { room, seat } = resolved;

    if (room.phase !== 'playing') return [];
    if (!seat.isHost) {
      return [
        {
          targetConnId: connId,
          message: {
            type: 'action_rejected',
            action: 'encounter_reset',
            code: 'not_host',
            message: 'Only the room host may reset encounters.',
          },
        },
      ];
    }

    room.world.enemies.clear();
    const ts = this.now();
    seat.lastSeenAt = ts;
    return this.broadcastToRoom(room, {
      type: 'world_encounter_reset',
      serverTime: ts,
    });
  }

  /** Called on a fixed 20Hz server tick to fan out coalesced motion snapshots. */
  public flushStateBroadcasts(): OutboundEnvelope[] {
    const out: OutboundEnvelope[] = [];
    const ts = this.now();

    for (const room of this.rooms.values()) {
      if (room.phase !== 'playing' || !room.dirtyBroadcast) continue;
      room.dirtyBroadcast = false;

      const allStates: CoopPlayerMotionState[] = [];
      for (const seat of room.seats) {
        if (seat.lastMotionState && seat.connectionStatus !== 'disconnected') {
          allStates.push(seat.lastMotionState);
        }
      }
      if (allStates.length === 0) continue;

      for (const receiver of room.seats) {
        if (!receiver.connectionId || receiver.connectionStatus !== 'connected') continue;
        const peerStates = allStates.filter((st) => st.playerId !== receiver.playerId);
        if (peerStates.length === 0) continue;
        out.push({
          targetConnId: receiver.connectionId,
          message: {
            type: 'remote_state_batch',
            states: peerStates,
            serverTime: ts,
          },
        });
      }
    }
    return out;
  }

  /** Marks an unexpected socket drop as reconnecting so the player has a grace window. */
  public handleDisconnect(connId: string): OutboundEnvelope[] {
    const session = this.connToSession.get(connId);
    if (!session) return [];
    this.connToSession.delete(connId);

    const room = this.rooms.get(session.roomCode);
    if (!room || room.phase === 'closed') return [];

    const seat = room.seats.find((s) => s.playerId === session.playerId);
    if (!seat || seat.connectionId !== connId) return [];

    const ts = this.now();
    seat.connectionId = null;
    seat.connectionStatus = 'reconnecting';
    seat.disconnectedAt = ts;
    seat.lastSeenAt = ts;
    if (room.phase === 'lobby') {
      seat.ready = false;
    }

    const snapshot = this.buildSnapshot(room);
    return [
      ...this.broadcastToRoom(room, {
        type: 'player_presence',
        roomCode: room.roomCode,
        playerId: seat.playerId,
        heroId: seat.heroId,
        connectionStatus: 'reconnecting',
        serverTime: ts,
      }),
      ...this.broadcastToRoom(room, { type: 'room_state', room: snapshot }),
    ];
  }

  /** Intentional voluntary leave — removes seat immediately and rotates host if needed. */
  public handleLeave(connId: string): OutboundEnvelope[] {
    const session = this.connToSession.get(connId);
    if (!session) {
      return [
        {
          targetConnId: connId,
          message: { type: 'room_left', roomCode: '' },
        },
      ];
    }
    this.connToSession.delete(connId);

    const room = this.rooms.get(session.roomCode);
    if (!room) {
      return [{ targetConnId: connId, message: { type: 'room_left', roomCode: session.roomCode } }];
    }

    const idx = room.seats.findIndex((s) => s.playerId === session.playerId);
    if (idx === -1) {
      return [{ targetConnId: connId, message: { type: 'room_left', roomCode: session.roomCode } }];
    }

    const [removed] = room.seats.splice(idx, 1);
    const out: OutboundEnvelope[] = [
      { targetConnId: connId, message: { type: 'room_left', roomCode: room.roomCode } },
    ];

    if (room.seats.length === 0) {
      room.phase = 'closed';
      room.closedAt = this.now();
      this.rooms.delete(room.roomCode);
      return out;
    }

    // Reassign host if the leaving player was host
    if (removed.isHost) {
      const nextHost =
        room.seats.find((s) => s.connectionStatus === 'connected') ?? room.seats[0];
      for (const s of room.seats) s.isHost = s.playerId === nextHost.playerId;
      room.hostPlayerId = nextHost.playerId;
    }

    const ts = this.now();
    out.push(
      ...this.broadcastToRoom(room, {
        type: 'player_presence',
        roomCode: room.roomCode,
        playerId: removed.playerId,
        heroId: removed.heroId,
        connectionStatus: 'disconnected',
        serverTime: ts,
      })
    );
    out.push(...this.broadcastToRoom(room, { type: 'room_state', room: this.buildSnapshot(room) }));
    return out;
  }

  /** Strictly host-only room closure tearing down all seats cleanly. */
  public handleCloseRoom(connId: string): OutboundEnvelope[] {
    const resolved = this.resolveSeat(connId);
    if ('error' in resolved) return [resolved.error];
    const { room, seat } = resolved;

    if (!seat.isHost) {
      return [
        {
          targetConnId: connId,
          message: {
            type: 'action_rejected',
            action: 'close_room',
            code: 'not_host',
            message: 'Only the room host can close the room.',
          },
        },
      ];
    }

    room.phase = 'closed';
    room.closedAt = this.now();
    const out = this.broadcastToRoom(room, {
      type: 'room_closed',
      roomCode: room.roomCode,
      reason: 'The host closed this room.',
    });

    for (const s of room.seats) {
      if (s.connectionId) {
        this.connToSession.delete(s.connectionId);
        s.connectionId = null;
      }
      s.connectionStatus = 'disconnected';
    }
    room.seats.length = 0;
    this.rooms.delete(room.roomCode);
    return out;
  }

  /** Sweeps players whose reconnect grace period has expired and cleans empty rooms. */
  public sweepExpired(): OutboundEnvelope[] {
    const ts = this.now();
    const out: OutboundEnvelope[] = [];

    for (const [roomCode, room] of Array.from(this.rooms.entries())) {
      let changed = false;
      for (let i = room.seats.length - 1; i >= 0; i--) {
        const s = room.seats[i];
        if (s.connectionStatus === 'reconnecting' && s.disconnectedAt !== null) {
          if (ts - s.disconnectedAt > this.reconnectGraceMs) {
            room.seats.splice(i, 1);
            changed = true;
            out.push(
              ...this.broadcastToRoom(room, {
                type: 'player_presence',
                roomCode,
                playerId: s.playerId,
                heroId: s.heroId,
                connectionStatus: 'disconnected',
                serverTime: ts,
              })
            );
          }
        }
      }

      if (room.seats.length === 0) {
        this.rooms.delete(roomCode);
        continue;
      }

      if (changed) {
        if (!room.seats.some((s) => s.isHost)) {
          const nextHost =
            room.seats.find((s) => s.connectionStatus === 'connected') ?? room.seats[0];
          nextHost.isHost = true;
          room.hostPlayerId = nextHost.playerId;
        }
        out.push(...this.broadcastToRoom(room, { type: 'room_state', room: this.buildSnapshot(room) }));
      }
    }

    return out;
  }

  private resolveSeat(
    connId: string
  ): { room: RoomRecord; seat: RoomSeat } | { error: OutboundEnvelope } {
    const session = this.connToSession.get(connId);
    if (!session) {
      return {
        error: {
          targetConnId: connId,
          message: { type: 'error', code: 'not_in_room', message: 'You are not in an active room.' },
        },
      };
    }
    const room = this.rooms.get(session.roomCode);
    if (!room || room.phase === 'closed') {
      this.connToSession.delete(connId);
      return {
        error: {
          targetConnId: connId,
          message: { type: 'error', code: 'room_closed', message: 'This room has been closed.' },
        },
      };
    }
    const seat = room.seats.find((s) => s.playerId === session.playerId);
    if (!seat || seat.connectionId !== connId) {
      return {
        error: {
          targetConnId: connId,
          message: { type: 'error', code: 'unauthorized', message: 'Seat ownership verification failed.' },
        },
      };
    }
    return { room, seat };
  }
}
