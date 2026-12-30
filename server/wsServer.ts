import crypto from 'node:crypto';
import type { IncomingMessage, Server as HttpServer } from 'node:http';
import type { Duplex } from 'node:stream';

const WS_GUID = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11';

export const WS_OPEN = 1;
export const WS_CLOSING = 2;
export const WS_CLOSED = 3;

export interface WsConnection {
  readonly id: string;
  readyState: number;
  isAlive: boolean;
  sendText(data: string): void;
  ping(): void;
  close(code?: number, reason?: string): void;
}

export interface WsServerHandlers {
  onConnection(conn: WsConnection, req: IncomingMessage): void;
  onMessage(conn: WsConnection, text: string): void;
  onClose(conn: WsConnection, code: number, reason: string): void;
  onError?(conn: WsConnection, err: Error): void;
}

export interface AttachWsOptions {
  path: string;
  maxPayloadBytes?: number;
  allowedOrigins?: (origin: string, req: IncomingMessage) => boolean;
}

function defaultOriginCheck(origin: string, req: IncomingMessage): boolean {
  if (!origin) return true; // Non-browser clients (e.g. Node tests / native wrappers)
  let parsed: URL;
  try {
    parsed = new URL(origin);
  } catch {
    return false;
  }
  const forwardedHost = req.headers['x-forwarded-host'];
  const hostHeader =
    (Array.isArray(forwardedHost) ? forwardedHost[0] : forwardedHost)?.split(',')[0]?.trim() ||
    req.headers.host ||
    '';
  if (hostHeader && parsed.host === hostHeader) return true;
  if (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1' || parsed.hostname === '[::1]') {
    return true;
  }
  return false;
}

function encodeFrame(opcode: number, payload: Buffer): Buffer {
  const len = payload.length;
  let header: Buffer;
  if (len < 126) {
    header = Buffer.allocUnsafe(2);
    header[0] = 0x80 | (opcode & 0x0f);
    header[1] = len;
  } else if (len < 65536) {
    header = Buffer.allocUnsafe(4);
    header[0] = 0x80 | (opcode & 0x0f);
    header[1] = 126;
    header.writeUInt16BE(len, 2);
  } else {
    header = Buffer.allocUnsafe(10);
    header[0] = 0x80 | (opcode & 0x0f);
    header[1] = 127;
    header.writeBigUInt64BE(BigInt(len), 2);
  }
  return Buffer.concat([header, payload]);
}

function encodeCloseFrame(code = 1000, reason = ''): Buffer {
  const reasonBuf = Buffer.from(reason.slice(0, 120), 'utf8');
  const payload = Buffer.allocUnsafe(2 + reasonBuf.length);
  payload.writeUInt16BE(code, 0);
  reasonBuf.copy(payload, 2);
  return encodeFrame(0x8, payload);
}

/**
 * Zero-dependency RFC 6455 WebSocket upgrade server built directly on Node's
 * built-in http/crypto/stream APIs. Enforces client masking, strict payload caps,
 * fragmentation reassembly, heartbeat ping/pong, and clean close handshakes.
 */
export function attachWebSocketServer(
  server: HttpServer,
  options: AttachWsOptions,
  handlers: WsServerHandlers
): { closeAll: () => void; getConnectionCount: () => number; detach: () => void } {
  const maxPayload = options.maxPayloadBytes ?? 32768;
  const checkOrigin = options.allowedOrigins ?? defaultOriginCheck;
  const connections = new Set<WsConnection>();

  const onUpgrade = (req: IncomingMessage, socket: Duplex, head: Buffer) => {
    const rawUrl = req.url ?? '/';
    let pathname = rawUrl;
    try {
      pathname = new URL(rawUrl, 'http://localhost').pathname;
    } catch {
      socket.destroy();
      return;
    }

    if (pathname !== options.path) {
      return;
    }

    const upgrade = String(req.headers.upgrade ?? '').toLowerCase();
    const version = String(req.headers['sec-websocket-version'] ?? '');
    const wsKey = req.headers['sec-websocket-key'];
    const origin = String(req.headers.origin ?? '');

    if (upgrade !== 'websocket' || version !== '13' || typeof wsKey !== 'string' || !wsKey) {
      socket.write('HTTP/1.1 400 Bad Request\r\nConnection: close\r\n\r\n');
      socket.destroy();
      return;
    }

    if (!checkOrigin(origin, req)) {
      socket.write('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n');
      socket.destroy();
      return;
    }

    const accept = crypto
      .createHash('sha1')
      .update(wsKey + WS_GUID)
      .digest('base64');

    socket.write(
      [
        'HTTP/1.1 101 Switching Protocols',
        'Upgrade: websocket',
        'Connection: Upgrade',
        `Sec-WebSocket-Accept: ${accept}`,
        '\r\n',
      ].join('\r\n')
    );

    if ('setNoDelay' in socket && typeof (socket as { setNoDelay?: (v: boolean) => void }).setNoDelay === 'function') {
      (socket as { setNoDelay: (v: boolean) => void }).setNoDelay(true);
    }

    const connId = crypto.randomBytes(12).toString('hex');
    let closedNotified = false;
    let closeCode = 1006;
    let closeReason = '';

    const conn: WsConnection = {
      id: connId,
      readyState: WS_OPEN,
      isAlive: true,
      sendText(data: string) {
        if (conn.readyState !== WS_OPEN || socket.destroyed) return;
        const payload = Buffer.from(data, 'utf8');
        socket.write(encodeFrame(0x1, payload));
      },
      ping() {
        if (conn.readyState !== WS_OPEN || socket.destroyed) return;
        socket.write(encodeFrame(0x9, Buffer.alloc(0)));
      },
      close(code = 1000, reason = '') {
        if (conn.readyState === WS_CLOSED) return;
        closeCode = code;
        closeReason = reason;
        if (conn.readyState === WS_OPEN && !socket.destroyed) {
          conn.readyState = WS_CLOSING;
          socket.write(encodeCloseFrame(code, reason));
          socket.end();
        } else {
          conn.readyState = WS_CLOSED;
          socket.destroy();
        }
      },
    };

    const finalizeClose = () => {
      if (closedNotified) return;
      closedNotified = true;
      conn.readyState = WS_CLOSED;
      connections.delete(conn);
      handlers.onClose(conn, closeCode, closeReason);
    };

    connections.add(conn);
    handlers.onConnection(conn, req);

    let buffer: Buffer = head.length > 0 ? Buffer.from(head) : Buffer.alloc(0);
    let fragmentedOpcode = 0;
    let fragmentedChunks: Buffer[] = [];
    let fragmentedBytes = 0;

    const failProtocol = (code: number, reason: string) => {
      conn.close(code, reason);
      finalizeClose();
    };

    const processBuffer = () => {
      while (buffer.length >= 2 && conn.readyState === WS_OPEN) {
        const b0 = buffer[0];
        const b1 = buffer[1];
        const fin = (b0 & 0x80) !== 0;
        const rsv = b0 & 0x70;
        const opcode = b0 & 0x0f;
        const masked = (b1 & 0x80) !== 0;

        if (rsv !== 0) {
          failProtocol(1002, 'Unsupported RSV bits');
          return;
        }
        // RFC 6455 §5.1: every client->server frame MUST be masked
        if (!masked) {
          failProtocol(1002, 'Unmasked client frame');
          return;
        }

        let payloadLen = b1 & 0x7f;
        let offset = 2;

        if (payloadLen === 126) {
          if (buffer.length < 4) return;
          payloadLen = buffer.readUInt16BE(2);
          offset = 4;
        } else if (payloadLen === 127) {
          if (buffer.length < 10) return;
          const bigLen = buffer.readBigUInt64BE(2);
          if (bigLen > BigInt(maxPayload)) {
            failProtocol(1009, 'Payload too large');
            return;
          }
          payloadLen = Number(bigLen);
          offset = 10;
        }

        if (payloadLen > maxPayload) {
          failProtocol(1009, 'Payload too large');
          return;
        }
        if (opcode >= 0x8 && (!fin || payloadLen > 125)) {
          failProtocol(1002, 'Invalid control frame');
          return;
        }

        const totalFrameLen = offset + 4 + payloadLen;
        if (buffer.length < totalFrameLen) return;

        const maskKey = buffer.subarray(offset, offset + 4);
        const payload = Buffer.allocUnsafe(payloadLen);
        for (let i = 0; i < payloadLen; i++) {
          payload[i] = buffer[offset + 4 + i] ^ maskKey[i & 3];
        }
        buffer = buffer.subarray(totalFrameLen);

        if (opcode === 0x8) {
          // Close frame
          if (payload.length >= 2) {
            closeCode = payload.readUInt16BE(0);
            closeReason = payload.subarray(2).toString('utf8');
          } else {
            closeCode = 1000;
            closeReason = '';
          }
          if (conn.readyState === WS_OPEN && !socket.destroyed) {
            conn.readyState = WS_CLOSING;
            socket.write(encodeCloseFrame(closeCode, closeReason));
            socket.end();
          }
          finalizeClose();
          return;
        }

        if (opcode === 0x9) {
          // Ping -> Pong
          conn.isAlive = true;
          if (!socket.destroyed && conn.readyState === WS_OPEN) {
            socket.write(encodeFrame(0xa, payload));
          }
          continue;
        }

        if (opcode === 0xa) {
          // Pong
          conn.isAlive = true;
          continue;
        }

        if (opcode === 0x1 || opcode === 0x2) {
          if (fin) {
            if (opcode === 0x1) {
              conn.isAlive = true;
              handlers.onMessage(conn, payload.toString('utf8'));
            }
          } else {
            fragmentedOpcode = opcode;
            fragmentedChunks = [payload];
            fragmentedBytes = payload.length;
          }
          continue;
        }

        if (opcode === 0x0) {
          if (fragmentedOpcode === 0) {
            failProtocol(1002, 'Unexpected continuation frame');
            return;
          }
          fragmentedBytes += payload.length;
          if (fragmentedBytes > maxPayload) {
            failProtocol(1009, 'Fragmented payload too large');
            return;
          }
          fragmentedChunks.push(payload);
          if (fin) {
            const full = Buffer.concat(fragmentedChunks);
            const completeOp = fragmentedOpcode;
            fragmentedOpcode = 0;
            fragmentedChunks = [];
            fragmentedBytes = 0;
            if (completeOp === 0x1) {
              conn.isAlive = true;
              handlers.onMessage(conn, full.toString('utf8'));
            }
          }
          continue;
        }

        failProtocol(1003, 'Unsupported opcode');
        return;
      }
    };

    if (buffer.length > 0) {
      processBuffer();
    }

    socket.on('data', (chunk: Buffer) => {
      if (conn.readyState !== WS_OPEN) return;
      buffer = buffer.length > 0 ? Buffer.concat([buffer, chunk]) : chunk;
      processBuffer();
    });

    socket.on('close', finalizeClose);
    socket.on('end', finalizeClose);
    socket.on('error', (err) => {
      handlers.onError?.(conn, err);
      finalizeClose();
    });
  };

  server.on('upgrade', onUpgrade);

  return {
    closeAll() {
      for (const c of Array.from(connections)) {
        c.close(1001, 'Server shutting down');
      }
    },
    getConnectionCount() {
      return connections.size;
    },
    detach() {
      server.off('upgrade', onUpgrade);
    },
  };
}
