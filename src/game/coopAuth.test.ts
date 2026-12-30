import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { attachCoopServer } from '../../server/coopServer.ts';
import { FirebaseAuthError, FirebaseIdTokenVerifier } from '../../server/firebaseAuth.ts';
import { COOP_WS_PATH, parseClientMessage, type ServerToClientMessage } from './coopProtocol.ts';

function generateRsaPair() {
  return crypto.generateKeyPairSync('rsa', {
    modulusLength: 2048,
    publicKeyEncoding: { type: 'spki', format: 'pem' },
    privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
  });
}

function signJwt(
  privateKey: string,
  header: Record<string, unknown>,
  payload: Record<string, unknown>
): string {
  const h = Buffer.from(JSON.stringify(header)).toString('base64url');
  const p = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const signer = crypto.createSign('RSA-SHA256');
  signer.update(`${h}.${p}`);
  signer.end();
  const sig = signer.sign(privateKey).toString('base64url');
  return `${h}.${p}.${sig}`;
}

function validPayload(projectId: string, nowSec: number, overrides: Record<string, unknown> = {}) {
  return {
    aud: projectId,
    iss: `https://securetoken.google.com/${projectId}`,
    sub: 'google_uid_alpha',
    email: 'alpha@example.com',
    email_verified: true,
    name: 'Alpha Player',
    iat: nowSec - 10,
    auth_time: nowSec - 10,
    exp: nowSec + 3600,
    ...overrides,
  };
}

test('FirebaseIdTokenVerifier accepts valid RS256 token and rejects tampered/expired/invalid claims', async () => {
  const projectId = 'abyssal-test-proj';
  const nowSec = 1_750_000_000;
  const good = generateRsaPair();
  const attacker = generateRsaPair();

  const verifier = new FirebaseIdTokenVerifier({
    projectId,
    nowSec: () => nowSec,
    fetchCerts: async () => ({ 'key-1': good.publicKey }),
  });

  // Valid token passes
  const goodToken = signJwt(good.privateKey, { alg: 'RS256', typ: 'JWT', kid: 'key-1' }, validPayload(projectId, nowSec));
  const user = await verifier.verifyIdToken(goodToken);
  assert.equal(user.uid, 'google_uid_alpha');
  assert.equal(user.emailVerified, true);
  assert.equal(user.displayName, 'Alpha Player');

  // Wrong signature rejected
  const forged = signJwt(attacker.privateKey, { alg: 'RS256', typ: 'JWT', kid: 'key-1' }, validPayload(projectId, nowSec));
  await assert.rejects(
    () => verifier.verifyIdToken(forged),
    (err: unknown) => err instanceof FirebaseAuthError && err.code === 'invalid_signature'
  );

  // Expired token rejected
  const expired = signJwt(
    good.privateKey,
    { alg: 'RS256', typ: 'JWT', kid: 'key-1' },
    validPayload(projectId, nowSec, { exp: nowSec - 1 })
  );
  await assert.rejects(
    () => verifier.verifyIdToken(expired),
    (err: unknown) => err instanceof FirebaseAuthError && err.code === 'token_expired'
  );

  // Wrong audience rejected
  const wrongAud = signJwt(
    good.privateKey,
    { alg: 'RS256', typ: 'JWT', kid: 'key-1' },
    validPayload(projectId, nowSec, { aud: 'other-project' })
  );
  await assert.rejects(
    () => verifier.verifyIdToken(wrongAud),
    (err: unknown) => err instanceof FirebaseAuthError && err.code === 'invalid_claims'
  );

  // Wrong issuer rejected
  const wrongIss = signJwt(
    good.privateKey,
    { alg: 'RS256', typ: 'JWT', kid: 'key-1' },
    validPayload(projectId, nowSec, { iss: 'https://evil.example.com' })
  );
  await assert.rejects(
    () => verifier.verifyIdToken(wrongIss),
    (err: unknown) => err instanceof FirebaseAuthError && err.code === 'invalid_claims'
  );

  // Future iat rejected
  const futureIat = signJwt(
    good.privateKey,
    { alg: 'RS256', typ: 'JWT', kid: 'key-1' },
    validPayload(projectId, nowSec, { iat: nowSec + 3600 })
  );
  await assert.rejects(
    () => verifier.verifyIdToken(futureIat),
    (err: unknown) => err instanceof FirebaseAuthError && err.code === 'invalid_claims'
  );

  // alg: none rejected
  const noneAlg = `${Buffer.from(JSON.stringify({ alg: 'none' })).toString('base64url')}.${Buffer.from(
    JSON.stringify(validPayload(projectId, nowSec))
  ).toString('base64url')}.sig`;
  await assert.rejects(
    () => verifier.verifyIdToken(noneAlg),
    (err: unknown) => err instanceof FirebaseAuthError && err.code === 'invalid_claims'
  );

  // Unknown kid rejected
  const badKid = signJwt(good.privateKey, { alg: 'RS256', typ: 'JWT', kid: 'unknown' }, validPayload(projectId, nowSec));
  await assert.rejects(
    () => verifier.verifyIdToken(badKid),
    (err: unknown) => err instanceof FirebaseAuthError && err.code === 'unknown_key'
  );

  // Empty sub rejected
  const emptySub = signJwt(
    good.privateKey,
    { alg: 'RS256', typ: 'JWT', kid: 'key-1' },
    validPayload(projectId, nowSec, { sub: '' })
  );
  await assert.rejects(
    () => verifier.verifyIdToken(emptySub),
    (err: unknown) => err instanceof FirebaseAuthError && err.code === 'invalid_claims'
  );

  // Missing / malformed rejected
  await assert.rejects(
    () => verifier.verifyIdToken(''),
    (err: unknown) => err instanceof FirebaseAuthError && err.code === 'missing_token'
  );
  await assert.rejects(
    () => verifier.verifyIdToken('not.a.valid.jwt'),
    (err: unknown) => err instanceof FirebaseAuthError && err.code === 'malformed_token'
  );

  // Protocol parser rejects overly short/long authenticate packets
  assert.equal(parseClientMessage(JSON.stringify({ type: 'authenticate', idToken: 'short' })), null);
  assert.equal(parseClientMessage(JSON.stringify({ type: 'authenticate', idToken: 'a'.repeat(5000) })), null);
});

test('WebSocket room entry strictly requires verified Firebase auth, prevents duplicate UID seats, blocks hijack, and hides emails', async () => {
  const projectId = 'abyssal-ws-auth';
  const keys = generateRsaPair();
  const attackerKeys = generateRsaPair();
  const nowSec = () => Math.floor(Date.now() / 1000);

  const mint = (uid: string, name: string, email: string, priv = keys.privateKey) =>
    signJwt(priv, { alg: 'RS256', typ: 'JWT', kid: 'k-auth' }, validPayload(projectId, nowSec(), { sub: uid, name, email }));

  const server = http.createServer((_req, res) => {
    res.writeHead(404);
    res.end();
  });
  const coop = attachCoopServer(server, {
    authVerifier: new FirebaseIdTokenVerifier({
      projectId,
      nowSec,
      fetchCerts: async () => ({ 'k-auth': keys.publicKey }),
    }),
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address() as AddressInfo;
  const wsUrl = `ws://127.0.0.1:${port}${COOP_WS_PATH}`;

  const openClient = () =>
    new Promise<{
      ws: WebSocket;
      waitFor: <T extends ServerToClientMessage['type']>(
        type: T,
        pred?: (m: Extract<ServerToClientMessage, { type: T }>) => boolean
      ) => Promise<Extract<ServerToClientMessage, { type: T }>>;
    }>((resolve, reject) => {
      const ws = new WebSocket(wsUrl);
      const inbox: ServerToClientMessage[] = [];
      const waiters: Array<{
        type: string;
        pred?: (m: ServerToClientMessage) => boolean;
        resolve: (m: ServerToClientMessage) => void;
      }> = [];
      ws.addEventListener('message', (ev) => {
        const msg = JSON.parse(String(ev.data)) as ServerToClientMessage;
        inbox.push(msg);
        for (let i = waiters.length - 1; i >= 0; i--) {
          const w = waiters[i];
          if (w.type === msg.type && (!w.pred || w.pred(msg))) {
            waiters.splice(i, 1);
            w.resolve(msg);
          }
        }
      });
      ws.addEventListener('open', () => {
        resolve({
          ws,
          waitFor(type, pred) {
            const hit = inbox.find(
              (m): m is Extract<ServerToClientMessage, { type: typeof type }> =>
                m.type === type && (!pred || pred(m as Extract<ServerToClientMessage, { type: typeof type }>))
            );
            if (hit) return Promise.resolve(hit);
            return new Promise((res, rej) => {
              const t = setTimeout(() => rej(new Error(`Timeout waiting for ${type}`)), 4000);
              waiters.push({
                type,
                pred: pred as ((m: ServerToClientMessage) => boolean) | undefined,
                resolve(m) {
                  clearTimeout(t);
                  res(m as Extract<ServerToClientMessage, { type: typeof type }>);
                },
              });
            });
          },
        });
      });
      ws.addEventListener('error', reject);
    });

  const unauth = await openClient();
  const c1 = await openClient();
  const c1Dup = await openClient();
  const hijack = await openClient();
  const c1Back = await openClient();

  try {
    // 1. Unauthenticated room entry rejected
    unauth.ws.send(JSON.stringify({ type: 'create_room', displayName: 'Anon' }));
    const err1 = await unauth.waitFor('error', (m) => m.code === 'auth_required');
    assert.equal(err1.code, 'auth_required');

    // 2. Forged signature rejected with auth_failed
    unauth.ws.send(
      JSON.stringify({
        type: 'authenticate',
        idToken: mint('uid_evil', 'Evil', 'evil@example.com', attackerKeys.privateKey),
      })
    );
    const err2 = await unauth.waitFor('error', (m) => m.code === 'auth_failed');
    assert.equal(err2.code, 'auth_failed');

    // 3. Valid auth succeeds and creates room; email is never leaked in public player snapshot
    c1.ws.send(JSON.stringify({ type: 'authenticate', idToken: mint('uid_host', 'HostHero', 'private-host@example.com') }));
    await c1.waitFor('authenticated');
    c1.ws.send(JSON.stringify({ type: 'create_room', displayName: 'HostHero', heroId: 'laringa' }));
    const joined1 = await c1.waitFor('room_joined');
    assert.equal(joined1.room.players[0].authUid, 'uid_host');
    assert.equal(JSON.stringify(joined1.room).includes('private-host@example.com'), false);
    const roomCode = joined1.room.roomCode;

    // 4. Same Google account cannot take a second seat in the same room
    c1Dup.ws.send(JSON.stringify({ type: 'authenticate', idToken: mint('uid_host', 'HostClone', 'private-host@example.com') }));
    await c1Dup.waitFor('authenticated');
    c1Dup.ws.send(JSON.stringify({ type: 'join_room', roomCode, displayName: 'HostClone', heroId: 'mota' }));
    const dupErr = await c1Dup.waitFor('error', (m) => m.code === 'already_in_room');
    assert.equal(dupErr.code, 'already_in_room');

    // 5. Disconnect c1; different Google UID cannot hijack seat even with the exact reconnectToken
    c1.ws.close();
    hijack.ws.send(JSON.stringify({ type: 'authenticate', idToken: mint('uid_other', 'Hijacker', 'hijack@example.com') }));
    await hijack.waitFor('authenticated');
    hijack.ws.send(
      JSON.stringify({
        type: 'reconnect_room',
        roomCode,
        playerId: joined1.playerId,
        reconnectToken: joined1.reconnectToken,
      })
    );
    const hijackErr = await hijack.waitFor('error', (m) => m.code === 'unauthorized');
    assert.equal(hijackErr.code, 'unauthorized');

    // 6. Owning Google UID reconnects cleanly with valid token
    c1Back.ws.send(JSON.stringify({ type: 'authenticate', idToken: mint('uid_host', 'HostHero', 'private-host@example.com') }));
    await c1Back.waitFor('authenticated');
    c1Back.ws.send(
      JSON.stringify({
        type: 'reconnect_room',
        roomCode,
        playerId: joined1.playerId,
        reconnectToken: joined1.reconnectToken,
      })
    );
    const restored = await c1Back.waitFor('room_joined');
    assert.equal(restored.playerId, joined1.playerId);
    assert.notEqual(restored.reconnectToken, joined1.reconnectToken);
  } finally {
    unauth.ws.close();
    c1.ws.close();
    c1Dup.ws.close();
    hijack.ws.close();
    c1Back.ws.close();
    coop.shutdown();
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});
