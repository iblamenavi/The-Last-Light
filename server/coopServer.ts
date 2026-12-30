import type { Server as HttpServer } from 'node:http';
import {
  COOP_HEARTBEAT_INTERVAL_MS,
  COOP_MAX_MESSAGE_BYTES,
  COOP_STATE_BROADCAST_INTERVAL_MS,
  COOP_WS_PATH,
  parseClientMessage,
  type ServerToClientMessage,
} from '../src/game/coopProtocol.ts';
import { CoopRoomManager, type OutboundEnvelope } from './coopRoomManager.ts';
import {
  FirebaseAuthError,
  FirebaseIdTokenVerifier,
  type VerifiedFirebaseUser,
} from './firebaseAuth.ts';
import { attachWebSocketServer, type WsConnection } from './wsServer.ts';

const AUTH_REQUIRED_ACTIONS = new Set(['create_room', 'join_room', 'reconnect_room']);

export interface CoopServerOptions {
  /** Optional custom verifier instance for deterministic offline unit tests. */
  authVerifier?: FirebaseIdTokenVerifier;
}

export interface CoopServerHandle {
  readonly manager: CoopRoomManager;
  getHealth(): {
    ok: true;
    activeRooms: number;
    activeConnections: number;
    path: string;
    authRequired: true;
    authConfigured: boolean;
  };
  shutdown(): void;
}

/**
 * Attaches the authoritative 3-player co-op WebSocket server onto an existing
 * Node HTTP server (shared by standalone production `server.ts` and Vite dev server).
 * Enforces real Firebase ID token authentication before any room entry.
 */
export function attachCoopServer(
  server: HttpServer,
  options: CoopServerOptions = {}
): CoopServerHandle {
  const manager = new CoopRoomManager();
  const authVerifier = options.authVerifier ?? new FirebaseIdTokenVerifier();
  const sockets = new Map<string, WsConnection>();
  const connAuth = new Map<string, VerifiedFirebaseUser>();

  const deliver = (envelopes: OutboundEnvelope[]) => {
    for (let i = 0; i < envelopes.length; i++) {
      const env = envelopes[i];
      const sock = sockets.get(env.targetConnId);
      if (sock) {
        sock.sendText(JSON.stringify(env.message));
      }
    }
  };

  const sendDirect = (conn: WsConnection, message: ServerToClientMessage) => {
    conn.sendText(JSON.stringify(message));
  };

  const ws = attachWebSocketServer(
    server,
    {
      path: COOP_WS_PATH,
      maxPayloadBytes: COOP_MAX_MESSAGE_BYTES,
    },
    {
      onConnection(conn) {
        sockets.set(conn.id, conn);
        sendDirect(conn, {
          type: 'connected',
          serverTime: Date.now(),
          protocolVersion: 1,
          authRequired: true,
        });
      },
      onMessage(conn, text) {
        const parsed = parseClientMessage(text);
        if (!parsed) {
          sendDirect(conn, {
            type: 'error',
            code: 'malformed_packet',
            message: 'Invalid or oversized multiplayer packet rejected.',
          });
          return;
        }

        if (parsed.type === 'authenticate') {
          void authVerifier
            .verifyIdToken(parsed.idToken)
            .then((verified) => {
              // Ignore stale completion if the socket already closed
              if (!sockets.has(conn.id)) return;
              connAuth.set(conn.id, verified);
              sendDirect(conn, {
                type: 'authenticated',
                uid: verified.uid,
                displayName: verified.displayName,
                emailVerified: verified.emailVerified,
                serverTime: Date.now(),
              });
            })
            .catch((err) => {
              if (!sockets.has(conn.id)) return;
              connAuth.delete(conn.id);
              const message =
                err instanceof FirebaseAuthError
                  ? err.message
                  : 'Unable to verify Google authentication token.';
              sendDirect(conn, {
                type: 'error',
                code: 'auth_failed',
                message,
              });
            });
          return;
        }

        const verified = connAuth.get(conn.id);
        if (AUTH_REQUIRED_ACTIONS.has(parsed.type)) {
          if (!verified) {
            sendDirect(conn, {
              type: 'error',
              code: 'auth_required',
              message: 'Sign in with Google before creating or joining a multiplayer room.',
            });
            return;
          }
          if (verified.expiresAt <= Math.floor(Date.now() / 1000)) {
            connAuth.delete(conn.id);
            sendDirect(conn, {
              type: 'error',
              code: 'auth_expired',
              message: 'Your Google sign-in session expired. Please reconnect.',
            });
            return;
          }
        }

        deliver(
          manager.handleMessage(
            conn.id,
            parsed,
            verified
              ? {
                  uid: verified.uid,
                  emailVerified: verified.emailVerified,
                  displayName: verified.displayName,
                }
              : undefined
          )
        );
      },
      onClose(conn) {
        sockets.delete(conn.id);
        connAuth.delete(conn.id);
        deliver(manager.handleDisconnect(conn.id));
      },
      onError(conn) {
        sockets.delete(conn.id);
        connAuth.delete(conn.id);
      },
    }
  );

  // 20 Hz state fan-out loop (no idle traffic when no rooms are playing/dirty)
  const broadcastTimer = setInterval(() => {
    const out = manager.flushStateBroadcasts();
    if (out.length > 0) deliver(out);
  }, COOP_STATE_BROADCAST_INTERVAL_MS);
  broadcastTimer.unref?.();

  // Heartbeat ping/pong & expired reconnect sweep
  const heartbeatTimer = setInterval(() => {
    for (const sock of Array.from(sockets.values())) {
      if (!sock.isAlive) {
        sock.close(1001, 'Heartbeat timeout');
        sockets.delete(sock.id);
        connAuth.delete(sock.id);
        deliver(manager.handleDisconnect(sock.id));
        continue;
      }
      sock.isAlive = false;
      sock.ping();
    }
    const swept = manager.sweepExpired();
    if (swept.length > 0) deliver(swept);
  }, COOP_HEARTBEAT_INTERVAL_MS);
  heartbeatTimer.unref?.();

  return {
    manager,
    getHealth() {
      return {
        ok: true,
        activeRooms: manager.getRoomCount(),
        activeConnections: ws.getConnectionCount(),
        path: COOP_WS_PATH,
        authRequired: true,
        authConfigured: authVerifier.projectId.length > 0,
      };
    },
    shutdown() {
      clearInterval(broadcastTimer);
      clearInterval(heartbeatTimer);
      ws.closeAll();
      ws.detach();
      sockets.clear();
      connAuth.clear();
    },
  };
}
