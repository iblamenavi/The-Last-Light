import type { PlayableHeroId } from './characters/heroController.ts';
import {
  COOP_WS_PATH,
  normalizeInviteCode,
  type ClientToServerMessage,
  type CoopCheckpointState,
  type CoopConnectionStatus,
  type CoopEnemyDamageInput,
  type CoopEnemyState,
  type CoopEnemySyncInput,
  type CoopPlayerActionPayload,
  type CoopPlayerMotionState,
  type CoopPuzzleInteractInput,
  type CoopPuzzleState,
  type CoopRemoteActionEvent,
  type CoopRoomSnapshot,
  type CoopWorldSnapshot,
  type ServerToClientMessage,
} from './coopProtocol.ts';

export interface CoopClientUiState {
  socketStatus: 'idle' | 'connecting' | 'open' | 'reconnecting' | 'closed' | 'error';
  authStatus: 'unauthenticated' | 'authenticating' | 'authenticated' | 'error';
  localPlayerId: string | null;
  room: CoopRoomSnapshot | null;
  rttMs: number | null;
  lastError: string | null;
  roomClosedReason: string | null;
}

export interface CoopClientCallbacks {
  getIdToken?: (forceRefresh?: boolean) => Promise<string | null>;
  onUiState?: (state: CoopClientUiState) => void;
  onGameStarted?: (room: CoopRoomSnapshot) => void;
  onRemoteStateBatch?: (states: CoopPlayerMotionState[], serverTime: number) => void;
  onRemoteAction?: (event: CoopRemoteActionEvent) => void;
  onWorldSnapshot?: (snapshot: CoopWorldSnapshot) => void;
  onWorldEnemyUpdate?: (
    enemy: CoopEnemyState,
    meta: { damagedBy?: string; damageApplied?: number; defeated?: boolean }
  ) => void;
  onWorldEnemySyncBatch?: (enemies: CoopEnemyState[]) => void;
  onWorldPuzzleUpdate?: (puzzle: CoopPuzzleState) => void;
  onWorldCheckpointUpdate?: (checkpoint: CoopCheckpointState) => void;
  onWorldEncounterReset?: () => void;
  onPlayerPresence?: (
    playerId: string,
    heroId: PlayableHeroId | null,
    status: CoopConnectionStatus
  ) => void;
  onRoomClosed?: (roomCode: string, reason: string) => void;
}

export function resolveDefaultCoopWsUrl(): string {
  const configured = (import.meta as unknown as { env?: Record<string, string | undefined> }).env
    ?.VITE_COOP_WS_URL;
  if (configured && /^wss?:\/\//i.test(configured)) {
    return configured;
  }
  const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${proto}//${window.location.host}${COOP_WS_PATH}`;
}

/**
 * Real WebSocket client for THE ABYSSAL SOUL authoritative 3-player co-op server.
 * Session reconnect tokens stay strictly in JS memory (never persisted to localStorage).
 */
export class CoopClient {
  private ws: WebSocket | null = null;
  private readonly wsUrl: string;
  private readonly callbacks: CoopClientCallbacks;
  private reconnectToken: string | null = null;
  private lastRoomCode: string | null = null;
  private intentionalClose = false;
  private reconnectAttempt = 0;
  private reconnectTimer: number | null = null;
  private pingTimer: number | null = null;
  private connectPromise: Promise<void> | null = null;
  private authPromise: Promise<void> | null = null;
  private authResolve: (() => void) | null = null;
  private authReject: ((err: Error) => void) | null = null;

  private uiState: CoopClientUiState = {
    socketStatus: 'idle',
    authStatus: 'unauthenticated',
    localPlayerId: null,
    room: null,
    rttMs: null,
    lastError: null,
    roomClosedReason: null,
  };

  constructor(callbacks: CoopClientCallbacks = {}, wsUrl?: string) {
    this.callbacks = callbacks;
    this.wsUrl = wsUrl ?? resolveDefaultCoopWsUrl();
  }

  public getState(): CoopClientUiState {
    return { ...this.uiState };
  }

  public getLocalPlayerId(): string | null {
    return this.uiState.localPlayerId;
  }

  public getLocalHeroId(): PlayableHeroId | null {
    const id = this.uiState.localPlayerId;
    if (!id || !this.uiState.room) return null;
    return this.uiState.room.players.find((p) => p.playerId === id)?.heroId ?? null;
  }

  public isInActiveGame(): boolean {
    return Boolean(this.uiState.room?.phase === 'playing' && this.uiState.localPlayerId);
  }

  private emitUi(patch: Partial<CoopClientUiState>): void {
    this.uiState = { ...this.uiState, ...patch };
    this.callbacks.onUiState?.(this.getState());
  }

  public async connect(): Promise<void> {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) return;
    if (this.connectPromise) return this.connectPromise;

    this.intentionalClose = false;
    this.clearReconnectTimer();
    this.emitUi({
      socketStatus: this.reconnectAttempt > 0 ? 'reconnecting' : 'connecting',
      lastError: null,
    });

    this.connectPromise = new Promise<void>((resolve, reject) => {
      let settled = false;
      let socket: WebSocket;
      try {
        socket = new WebSocket(this.wsUrl);
      } catch (err) {
        this.connectPromise = null;
        this.emitUi({
          socketStatus: 'error',
          lastError: err instanceof Error ? err.message : 'Unable to open multiplayer connection.',
        });
        reject(err);
        return;
      }

      this.ws = socket;

      const openTimeout = window.setTimeout(() => {
        if (!settled) {
          settled = true;
          this.connectPromise = null;
          socket.close();
          const msg = 'Timed out connecting to multiplayer server.';
          this.emitUi({ socketStatus: 'error', lastError: msg });
          reject(new Error(msg));
        }
      }, 8000);

      socket.onopen = () => {
        window.clearTimeout(openTimeout);
        this.reconnectAttempt = 0;
        this.startPingLoop();
        this.emitUi({ socketStatus: 'open', lastError: null });

        void this.ensureAuthenticated(false)
          .then(() => {
            // Automatically restore active seat once authenticated
            if (this.lastRoomCode && this.uiState.localPlayerId && this.reconnectToken) {
              this.sendRaw({
                type: 'reconnect_room',
                roomCode: this.lastRoomCode,
                playerId: this.uiState.localPlayerId,
                reconnectToken: this.reconnectToken,
              });
            }
            if (!settled) {
              settled = true;
              this.connectPromise = null;
              resolve();
            }
          })
          .catch((err) => {
            if (!settled) {
              settled = true;
              this.connectPromise = null;
              reject(err instanceof Error ? err : new Error(String(err)));
            }
          });
      };

      socket.onmessage = (ev) => {
        if (typeof ev.data !== 'string') return;
        this.handleServerMessage(ev.data);
      };

      socket.onerror = () => {
        if (!settled) {
          window.clearTimeout(openTimeout);
          settled = true;
          this.connectPromise = null;
          const msg = 'Multiplayer connection failed. Check that the server is running.';
          this.emitUi({ socketStatus: 'error', lastError: msg });
          reject(new Error(msg));
        }
      };

      socket.onclose = () => {
        window.clearTimeout(openTimeout);
        this.stopPingLoop();
        if (this.ws === socket) {
          this.ws = null;
        }
        if (!settled) {
          settled = true;
          this.connectPromise = null;
          reject(new Error('Multiplayer socket closed before opening.'));
        }
        this.rejectPendingAuth(new Error('Connection closed before authentication completed.'));
        if (this.uiState.authStatus === 'authenticated') {
          this.emitUi({ authStatus: 'unauthenticated' });
        }
        if (!this.intentionalClose && this.lastRoomCode && this.reconnectToken) {
          this.scheduleReconnect();
        } else if (!this.intentionalClose) {
          this.emitUi({ socketStatus: 'closed' });
        }
      };
    });

    return this.connectPromise;
  }

  private scheduleReconnect(): void {
    this.clearReconnectTimer();
    const delayMs = Math.min(5000, Math.round(700 * Math.pow(1.65, this.reconnectAttempt)));
    this.reconnectAttempt += 1;
    this.emitUi({ socketStatus: 'reconnecting', lastError: 'Connection interrupted. Reconnecting…' });
    this.reconnectTimer = window.setTimeout(() => {
      if (this.intentionalClose) return;
      void this.connect().catch(() => {
        if (!this.intentionalClose && this.lastRoomCode && this.reconnectToken) {
          this.scheduleReconnect();
        }
      });
    }, delayMs);
  }

  private clearReconnectTimer(): void {
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
  }

  private startPingLoop(): void {
    this.stopPingLoop();
    this.pingTimer = window.setInterval(() => {
      if (this.ws?.readyState === WebSocket.OPEN) {
        this.sendRaw({ type: 'ping', clientTime: Date.now() });
      }
    }, 5000);
  }

  private stopPingLoop(): void {
    if (this.pingTimer !== null) {
      window.clearInterval(this.pingTimer);
      this.pingTimer = null;
    }
  }

  private handleServerMessage(raw: string): void {
    let msg: ServerToClientMessage;
    try {
      msg = JSON.parse(raw) as ServerToClientMessage;
    } catch {
      return;
    }
    if (!msg || typeof msg !== 'object' || typeof msg.type !== 'string') return;

    switch (msg.type) {
      case 'connected':
        break;
      case 'authenticated':
        this.emitUi({ authStatus: 'authenticated', lastError: null });
        if (this.authResolve) {
          const done = this.authResolve;
          this.authResolve = null;
          this.authReject = null;
          this.authPromise = null;
          done();
        }
        break;
      case 'pong': {
        const rtt = Math.max(0, Date.now() - msg.clientTime);
        this.emitUi({ rttMs: rtt });
        break;
      }
      case 'room_joined':
        this.reconnectToken = msg.reconnectToken;
        this.lastRoomCode = msg.room.roomCode;
        this.emitUi({
          localPlayerId: msg.playerId,
          room: msg.room,
          lastError: null,
          roomClosedReason: null,
        });
        if (msg.room.phase === 'playing') {
          this.callbacks.onGameStarted?.(msg.room);
        }
        break;
      case 'room_state':
        this.lastRoomCode = msg.room.roomCode;
        this.emitUi({ room: msg.room, lastError: null });
        break;
      case 'room_left':
        this.clearSeat();
        this.emitUi({ room: null, localPlayerId: null, lastError: null });
        break;
      case 'room_closed':
        this.clearSeat();
        this.emitUi({
          room: null,
          localPlayerId: null,
          roomClosedReason: msg.reason,
          lastError: msg.reason,
        });
        this.callbacks.onRoomClosed?.(msg.roomCode, msg.reason);
        break;
      case 'game_started':
        this.emitUi({ room: msg.room, lastError: null, roomClosedReason: null });
        this.callbacks.onGameStarted?.(msg.room);
        break;
      case 'remote_state_batch':
        this.callbacks.onRemoteStateBatch?.(msg.states, msg.serverTime);
        break;
      case 'remote_action':
        this.callbacks.onRemoteAction?.(msg.event);
        break;
      case 'world_snapshot':
        this.callbacks.onWorldSnapshot?.(msg.snapshot);
        break;
      case 'world_enemy_update':
        this.callbacks.onWorldEnemyUpdate?.(msg.enemy, {
          damagedBy: msg.damagedBy,
          damageApplied: msg.damageApplied,
          defeated: msg.defeated,
        });
        break;
      case 'world_enemy_sync_batch':
        this.callbacks.onWorldEnemySyncBatch?.(msg.enemies);
        break;
      case 'world_puzzle_update':
        this.callbacks.onWorldPuzzleUpdate?.(msg.puzzle);
        break;
      case 'world_checkpoint_update':
        this.callbacks.onWorldCheckpointUpdate?.(msg.checkpoint);
        break;
      case 'world_encounter_reset':
        this.callbacks.onWorldEncounterReset?.();
        break;
      case 'player_presence':
        this.callbacks.onPlayerPresence?.(msg.playerId, msg.heroId, msg.connectionStatus);
        break;
      case 'action_rejected':
        // High-frequency motion rejections shouldn't spam lobby error banner
        if (msg.action !== 'player_state') {
          this.emitUi({ lastError: msg.message });
        }
        break;
      case 'error':
        if (msg.code === 'auth_failed' || msg.code === 'auth_required' || msg.code === 'auth_expired') {
          this.emitUi({ authStatus: 'error', lastError: msg.message });
          this.rejectPendingAuth(new Error(msg.message));
        } else if (
          msg.code === 'seat_expired' ||
          msg.code === 'reconnect_expired' ||
          msg.code === 'room_closed'
        ) {
          this.clearSeat();
          this.emitUi({ room: null, localPlayerId: null, lastError: msg.message });
        } else {
          this.emitUi({ lastError: msg.message });
        }
        break;
    }
  }

  private rejectPendingAuth(err: Error): void {
    if (this.authReject) {
      const fail = this.authReject;
      this.authResolve = null;
      this.authReject = null;
      this.authPromise = null;
      fail(err);
    }
  }

  private async ensureAuthenticated(forceRefresh: boolean): Promise<void> {
    if (!this.callbacks.getIdToken) {
      throw new Error('Sign in with Google before entering a multiplayer room.');
    }
    if (!forceRefresh && this.uiState.authStatus === 'authenticated') {
      return;
    }
    if (this.authPromise) {
      return this.authPromise;
    }
    this.emitUi({ authStatus: 'authenticating' });
    const idToken = await this.callbacks.getIdToken(forceRefresh);
    if (!idToken) {
      const msg = 'Sign in with Google before creating or joining a multiplayer room.';
      this.emitUi({ authStatus: 'unauthenticated', lastError: msg });
      throw new Error(msg);
    }
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) {
      throw new Error('Multiplayer connection is not open.');
    }

    this.authPromise = new Promise<void>((resolve, reject) => {
      const timer = window.setTimeout(() => {
        this.rejectPendingAuth(new Error('Authentication verification timed out.'));
      }, 10000);
      this.authResolve = () => {
        window.clearTimeout(timer);
        resolve();
      };
      this.authReject = (err) => {
        window.clearTimeout(timer);
        reject(err);
      };
      const sent = this.sendRaw({ type: 'authenticate', idToken });
      if (!sent) {
        window.clearTimeout(timer);
        this.authResolve = null;
        this.authReject = null;
        this.authPromise = null;
        reject(new Error('Unable to send authentication token to server.'));
      }
    });

    return this.authPromise;
  }

  private clearSeat(): void {
    this.reconnectToken = null;
    this.lastRoomCode = null;
  }

  private sendRaw(msg: ClientToServerMessage): boolean {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return false;
    this.ws.send(JSON.stringify(msg));
    return true;
  }

  public async createRoom(displayName: string, heroId?: PlayableHeroId): Promise<void> {
    this.emitUi({ roomClosedReason: null, lastError: null });
    await this.connect();
    await this.ensureAuthenticated(false);
    this.sendRaw({ type: 'create_room', displayName: displayName.trim(), heroId });
  }

  public async joinRoom(roomCode: string, displayName: string, heroId?: PlayableHeroId): Promise<void> {
    this.emitUi({ roomClosedReason: null, lastError: null });
    await this.connect();
    await this.ensureAuthenticated(false);
    this.sendRaw({
      type: 'join_room',
      roomCode: normalizeInviteCode(roomCode),
      displayName: displayName.trim(),
      heroId,
    });
  }

  public selectHero(heroId: PlayableHeroId): void {
    this.sendRaw({ type: 'select_hero', heroId });
  }

  public setReady(ready: boolean): void {
    this.sendRaw({ type: 'set_ready', ready });
  }

  public startGame(): void {
    this.sendRaw({ type: 'start_game' });
  }

  public leaveRoom(): void {
    this.sendRaw({ type: 'leave_room' });
    this.clearSeat();
    this.emitUi({ room: null, localPlayerId: null, lastError: null });
  }

  public closeRoom(): void {
    this.sendRaw({ type: 'close_room' });
  }

  public clearError(): void {
    this.emitUi({ lastError: null, roomClosedReason: null });
  }

  public sendPlayerState(state: Omit<CoopPlayerMotionState, 'playerId' | 'heroId' | 'timestamp'>): void {
    this.sendRaw({ type: 'player_state', state });
  }

  public sendPlayerAction(payload: CoopPlayerActionPayload): void {
    this.sendRaw({ type: 'player_action', payload });
  }

  public sendEnemyDamage(payload: CoopEnemyDamageInput): void {
    this.sendRaw({ type: 'enemy_damage', payload });
  }

  public sendEnemySyncBatch(enemies: CoopEnemySyncInput[]): void {
    if (enemies.length === 0) return;
    this.sendRaw({ type: 'enemy_sync_batch', enemies });
  }

  public sendPuzzleInteract(payload: CoopPuzzleInteractInput): void {
    this.sendRaw({ type: 'puzzle_interact', payload });
  }

  public sendCheckpointActivate(checkpointId: string): void {
    this.sendRaw({ type: 'checkpoint_activate', checkpointId });
  }

  public sendEncounterReset(): void {
    this.sendRaw({ type: 'encounter_reset' });
  }

  public disconnect(): void {
    this.intentionalClose = true;
    this.clearReconnectTimer();
    this.stopPingLoop();
    this.clearSeat();
    this.rejectPendingAuth(new Error('Disconnected.'));
    if (this.ws) {
      this.ws.close(1000, 'Client disconnected');
      this.ws = null;
    }
    this.emitUi({
      socketStatus: 'idle',
      authStatus: 'unauthenticated',
      room: null,
      localPlayerId: null,
      rttMs: null,
    });
  }
}
