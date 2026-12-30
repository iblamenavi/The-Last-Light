import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import net from 'node:net';
import crypto from 'node:crypto';
import type { AddressInfo } from 'node:net';
import { CoopRoomManager } from '../../server/coopRoomManager.ts';
import { attachCoopServer } from '../../server/coopServer.ts';
import { FirebaseIdTokenVerifier } from '../../server/firebaseAuth.ts';
import {
  COOP_INVITE_CODE_ALPHABET,
  COOP_INVITE_CODE_LENGTH,
  COOP_MAX_MESSAGE_BYTES,
  COOP_MAX_PLAYERS,
  COOP_MAX_SINGLE_HIT_DAMAGE,
  COOP_WS_PATH,
  isValidInviteCode,
  parseClientMessage,
  type CoopPlayerMotionState,
  type ServerToClientMessage,
} from './coopProtocol.ts';
import { stepRemoteInterpolation, type InterpolatedRemoteSample } from './remoteHeroManager.ts';

function makeMotionInput(overrides: Partial<Omit<CoopPlayerMotionState, 'playerId' | 'heroId' | 'timestamp'>> = {}) {
  return {
    tick: 1,
    x: 0,
    y: 0,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    yaw: 0,
    grounded: true,
    moveSpeed: 0,
    locomotion: 'idle' as const,
    parkourMode: 'none' as const,
    parkourProgress: 0,
    anchorId: null,
    bodyPitch: 0,
    bodyRoll: 0,
    bodyOffsetY: 0,
    shimmyDir: 0,
    climbMoveY: 0,
    swingAngle: 0,
    stamina: 100,
    maxStamina: 100,
    hp: 100,
    maxHp: 100,
    shield: 0,
    energy: 0,
    ultimate: 0,
    activeKind: 'none',
    blockActive: false,
    parryWindowActive: false,
    counterReady: false,
    ultimateFormActive: false,
    isCharging: false,
    chargeLevel: 0,
    abilitySlot: null,
    ...overrides,
  };
}

function setupStartedThreePlayerRoom(nowFn?: () => number) {
  const mgr = new CoopRoomManager({ now: nowFn });
  const c1Out = mgr.handleMessage('c1', { type: 'create_room', displayName: 'HostOne', heroId: 'laringa' });
  const joined1 = c1Out[0].message;
  assert.equal(joined1.type, 'room_joined');
  const roomCode = joined1.room.roomCode;
  const p1 = { playerId: joined1.playerId, token: joined1.reconnectToken, connId: 'c1' };

  const c2Out = mgr.handleMessage('c2', { type: 'join_room', roomCode, displayName: 'AllyTwo', heroId: 'mota' });
  const joined2 = c2Out[0].message;
  assert.equal(joined2.type, 'room_joined');
  const p2 = { playerId: joined2.playerId, token: joined2.reconnectToken, connId: 'c2' };

  const c3Out = mgr.handleMessage('c3', { type: 'join_room', roomCode, displayName: 'AllyThree', heroId: 'chawn' });
  const joined3 = c3Out[0].message;
  assert.equal(joined3.type, 'room_joined');
  const p3 = { playerId: joined3.playerId, token: joined3.reconnectToken, connId: 'c3' };

  mgr.handleMessage('c1', { type: 'set_ready', ready: true });
  mgr.handleMessage('c2', { type: 'set_ready', ready: true });
  mgr.handleMessage('c3', { type: 'set_ready', ready: true });

  const startOut = mgr.handleMessage('c1', { type: 'start_game' });
  assert.ok(startOut.some((e) => e.message.type === 'game_started'));
  assert.ok(startOut.some((e) => e.message.type === 'world_snapshot'));

  return { mgr, roomCode, p1, p2, p3, startOut };
}

test('invite code format and room uniqueness', () => {
  const mgr = new CoopRoomManager();
  const seen = new Set<string>();
  for (let i = 0; i < 40; i++) {
    const out = mgr.handleMessage(`c_${i}`, { type: 'create_room', displayName: `Player${i}` });
    const msg = out[0].message;
    assert.equal(msg.type, 'room_joined');
    const code = msg.room.roomCode;
    assert.equal(code.length, COOP_INVITE_CODE_LENGTH);
    for (const ch of code) {
      assert.ok(COOP_INVITE_CODE_ALPHABET.includes(ch), `Unexpected char ${ch} in ${code}`);
    }
    assert.equal(isValidInviteCode(code), true);
    assert.equal(seen.has(code), false);
    seen.add(code);
  }
  assert.equal(isValidInviteCode('ABC0O1'), false);
  assert.equal(isValidInviteCode('SHORT'), false);
});

test('join validation: rejects invalid codes, nonexistent rooms, 4th player, and duplicate heroes', () => {
  const mgr = new CoopRoomManager();
  const badCode = mgr.handleMessage('cX', { type: 'join_room', roomCode: '000000', displayName: 'Bad' });
  assert.equal(badCode[0].message.type, 'error');
  assert.equal(badCode[0].message.code, 'invalid_code');

  const missingRoom = mgr.handleMessage('cY', { type: 'join_room', roomCode: 'ABCDEF', displayName: 'Lost' });
  assert.equal(missingRoom[0].message.type, 'error');
  assert.equal(missingRoom[0].message.code, 'room_not_found');

  const emptyName = mgr.handleMessage('cZ', { type: 'join_room', roomCode: 'ABCDEF', displayName: '   ' });
  assert.equal(emptyName[0].message.type, 'error');
  assert.equal(emptyName[0].message.code, 'invalid_name');

  const createOut = mgr.handleMessage('c1', { type: 'create_room', displayName: 'Host', heroId: 'laringa' });
  const roomCode = (createOut[0].message as Extract<ServerToClientMessage, { type: 'room_joined' }>).room.roomCode;

  // Duplicate hero on join rejected
  const dupJoin = mgr.handleMessage('c2', { type: 'join_room', roomCode, displayName: 'Two', heroId: 'laringa' });
  assert.equal(dupJoin[0].message.type, 'error');
  assert.equal(dupJoin[0].message.code, 'hero_taken');

  // Valid joins for 2nd and 3rd player
  const j2 = mgr.handleMessage('c2', { type: 'join_room', roomCode, displayName: 'Two', heroId: 'mota' });
  assert.equal(j2[0].message.type, 'room_joined');

  // Switching to already-claimed hero rejected
  const dupSwitch = mgr.handleMessage('c2', { type: 'select_hero', heroId: 'laringa' });
  assert.equal(dupSwitch[0].message.type, 'action_rejected');
  assert.equal(dupSwitch[0].message.code, 'hero_taken');

  const j3 = mgr.handleMessage('c3', { type: 'join_room', roomCode, displayName: 'Three', heroId: 'chawn' });
  assert.equal(j3[0].message.type, 'room_joined');

  // 4th player strictly rejected
  const j4 = mgr.handleMessage('c4', { type: 'join_room', roomCode, displayName: 'Four' });
  assert.equal(j4[0].message.type, 'error');
  assert.equal(j4[0].message.code, 'room_full');
});

test('start_game enforces exactly 3 connected ready players and host authority', () => {
  const mgr = new CoopRoomManager();
  const createOut = mgr.handleMessage('c1', { type: 'create_room', displayName: 'Host' });
  const roomCode = (createOut[0].message as Extract<ServerToClientMessage, { type: 'room_joined' }>).room.roomCode;
  mgr.handleMessage('c1', { type: 'set_ready', ready: true });

  // Cannot start with 1 player
  let start = mgr.handleMessage('c1', { type: 'start_game' });
  assert.equal(start[0].message.type, 'action_rejected');
  assert.equal(start[0].message.code, 'not_ready');

  mgr.handleMessage('c2', { type: 'join_room', roomCode, displayName: 'Two' });
  mgr.handleMessage('c2', { type: 'set_ready', ready: true });

  // Cannot start with 2 players
  start = mgr.handleMessage('c1', { type: 'start_game' });
  assert.equal(start[0].message.type, 'action_rejected');
  assert.equal(start[0].message.code, 'not_ready');

  mgr.handleMessage('c3', { type: 'join_room', roomCode, displayName: 'Three' });
  // Cannot start when 3rd player is not ready
  start = mgr.handleMessage('c1', { type: 'start_game' });
  assert.equal(start[0].message.type, 'action_rejected');
  assert.equal(start[0].message.code, 'not_ready');

  mgr.handleMessage('c3', { type: 'set_ready', ready: true });

  // Non-host cannot start
  const nonHostStart = mgr.handleMessage('c2', { type: 'start_game' });
  assert.equal(nonHostStart[0].message.type, 'action_rejected');
  assert.equal(nonHostStart[0].message.code, 'not_host');

  // Host starts successfully when all 3 connected and ready
  start = mgr.handleMessage('c1', { type: 'start_game' });
  const gameStarted = start.filter((e) => e.message.type === 'game_started');
  assert.equal(gameStarted.length, COOP_MAX_PLAYERS);
  const worldSnaps = start.filter((e) => e.message.type === 'world_snapshot');
  assert.equal(worldSnaps.length, COOP_MAX_PLAYERS);

  // Changing hero after start is rejected
  const lockedHero = mgr.handleMessage('c2', { type: 'select_hero', heroId: 'chawn' });
  assert.equal(lockedHero[0].message.type, 'action_rejected');
  assert.equal(lockedHero[0].message.code, 'session_locked');
});

test('reconnect rotates token, restores world snapshot, and rejects stale/bad/expired tokens', () => {
  let clock = 10000;
  const mgr = new CoopRoomManager({ now: () => clock, reconnectGraceMs: 5000 });
  const createOut = mgr.handleMessage('c1', { type: 'create_room', displayName: 'Host', heroId: 'laringa' });
  const joined1 = createOut[0].message as Extract<ServerToClientMessage, { type: 'room_joined' }>;
  const roomCode = joined1.room.roomCode;
  mgr.handleMessage('c2', { type: 'join_room', roomCode, displayName: 'Two', heroId: 'mota' });
  const j3 = mgr.handleMessage('c3', { type: 'join_room', roomCode, displayName: 'Three', heroId: 'chawn' });
  const joined3 = j3[0].message as Extract<ServerToClientMessage, { type: 'room_joined' }>;

  mgr.handleMessage('c1', { type: 'set_ready', ready: true });
  mgr.handleMessage('c2', { type: 'set_ready', ready: true });
  mgr.handleMessage('c3', { type: 'set_ready', ready: true });
  mgr.handleMessage('c1', { type: 'start_game' });

  // Mutate world state before disconnect
  mgr.handleMessage('c1', { type: 'checkpoint_activate', checkpointId: 'cp_pier' });
  mgr.handleMessage('c2', {
    type: 'puzzle_interact',
    payload: { puzzleId: 'gate_1', action: 'unlock', progress: 1, solved: true },
  });

  // Disconnect p3
  const dcOut = mgr.handleDisconnect('c3');
  assert.ok(dcOut.some((e) => e.message.type === 'player_presence' && e.message.connectionStatus === 'reconnecting'));

  // Wrong token rejected
  const badToken = mgr.handleMessage('c3_new', {
    type: 'reconnect_room',
    roomCode,
    playerId: joined3.playerId,
    reconnectToken: 'wrong-token-value',
  });
  assert.equal(badToken[0].message.type, 'error');
  assert.equal(badToken[0].message.code, 'unauthorized');

  // Valid reconnect within grace window succeeds, rotates token, delivers world_snapshot
  clock += 2000;
  const rcOut = mgr.handleMessage('c3_new', {
    type: 'reconnect_room',
    roomCode,
    playerId: joined3.playerId,
    reconnectToken: joined3.reconnectToken,
  });
  const rejoined = rcOut.find((e) => e.targetConnId === 'c3_new' && e.message.type === 'room_joined')
    ?.message as Extract<ServerToClientMessage, { type: 'room_joined' }>;
  assert.ok(rejoined);
  assert.notEqual(rejoined.reconnectToken, joined3.reconnectToken);
  const worldSnap = rcOut.find((e) => e.targetConnId === 'c3_new' && e.message.type === 'world_snapshot')
    ?.message as Extract<ServerToClientMessage, { type: 'world_snapshot' }>;
  assert.ok(worldSnap);
  assert.equal(worldSnap.snapshot.checkpoint.activeCheckpointId, 'cp_pier');
  assert.equal(worldSnap.snapshot.puzzles.find((p) => p.puzzleId === 'gate_1')?.solved, true);

  // Old token is rejected after rotation
  const replay = mgr.handleMessage('c3_replay', {
    type: 'reconnect_room',
    roomCode,
    playerId: joined3.playerId,
    reconnectToken: joined3.reconnectToken,
  });
  assert.equal(replay[0].message.type, 'error');
  assert.equal(replay[0].message.code, 'unauthorized');

  // Expired grace window rejected
  mgr.handleDisconnect('c3_new');
  clock += 6000;
  const expired = mgr.handleMessage('c3_late', {
    type: 'reconnect_room',
    roomCode,
    playerId: joined3.playerId,
    reconnectToken: rejoined.reconnectToken,
  });
  assert.equal(expired[0].message.type, 'error');
  assert.equal(expired[0].message.code, 'reconnect_expired');
});

test('leave_room rotates host and close_room is host-only', () => {
  const { mgr, p2, p3 } = setupStartedThreePlayerRoom();

  const nonHostClose = mgr.handleMessage('c2', { type: 'close_room' });
  assert.equal(nonHostClose[0].message.type, 'action_rejected');
  assert.equal(nonHostClose[0].message.code, 'not_host');

  // Host leaves -> p2 becomes new host
  const leaveOut = mgr.handleMessage('c1', { type: 'leave_room' });
  const roomState = leaveOut.find((e) => e.message.type === 'room_state')
    ?.message as Extract<ServerToClientMessage, { type: 'room_state' }>;
  assert.equal(roomState.room.hostPlayerId, p2.playerId);

  // p2 (new host) can close the room
  const closeOut = mgr.handleMessage('c2', { type: 'close_room' });
  assert.ok(closeOut.some((e) => e.targetConnId === 'c3' && e.message.type === 'room_closed'));
  assert.equal(mgr.getRoomCount(), 0);
  void p3;
});

test('anti-cheat validation: non-monotonic tick, teleport jump, spoofed IDs, and malformed packets', () => {
  let clock = 1000;
  const { mgr, p2 } = setupStartedThreePlayerRoom(() => clock);

  // First valid state
  assert.equal(mgr.handleMessage('c2', { type: 'player_state', state: makeMotionInput({ tick: 10, x: 1, y: 0, z: 1 }) }).length, 0);

  // Stale tick rejected
  const stale = mgr.handleMessage('c2', { type: 'player_state', state: makeMotionInput({ tick: 10, x: 1, y: 0, z: 1 }) });
  assert.equal(stale[0].message.type, 'action_rejected');
  assert.equal(stale[0].message.code, 'stale_tick');

  // Teleport displacement rejected
  clock += 50;
  const tp = mgr.handleMessage('c2', { type: 'player_state', state: makeMotionInput({ tick: 11, x: 150, y: 0, z: 0 }) });
  assert.equal(tp[0].message.type, 'action_rejected');
  assert.equal(tp[0].message.code, 'invalid_displacement');

  // Valid short movement broadcasts authoritative playerId & heroId (ignoring spoofed fields)
  clock += 50;
  mgr.handleMessage('c2', {
    type: 'player_state',
    state: makeMotionInput({
      tick: 12,
      x: 2,
      y: 0,
      z: 1,
      ...({ playerId: 'spoofed', heroId: 'laringa' } as Record<string, unknown>),
    }),
  });
  const batch = mgr.flushStateBroadcasts();
  const toHost = batch.find((e) => e.targetConnId === 'c1')?.message as Extract<
    ServerToClientMessage,
    { type: 'remote_state_batch' }
  >;
  assert.ok(toHost);
  assert.equal(toHost.states[0].playerId, p2.playerId);
  assert.equal(toHost.states[0].heroId, 'mota');

  // Malformed / oversized / out-of-range packets rejected by parser
  assert.equal(parseClientMessage('{not json'), null);
  assert.equal(parseClientMessage('x'.repeat(COOP_MAX_MESSAGE_BYTES + 1)), null);
  assert.equal(
    parseClientMessage(
      JSON.stringify({
        type: 'enemy_damage',
        payload: { enemyId: 'e1', amount: COOP_MAX_SINGLE_HIT_DAMAGE + 100, maxHp: 100, x: 0, y: 0, z: 0 },
      })
    ),
    null
  );
  assert.equal(
    parseClientMessage(
      JSON.stringify({
        type: 'checkpoint_activate',
        checkpointId: 'bad id with spaces;drop',
      })
    ),
    null
  );
});

test('shared world sync: enemy damage, idempotent defeat, boss phase, sync guard, puzzle lock, checkpoint, reset', () => {
  const { mgr, p2 } = setupStartedThreePlayerRoom();

  // Boss phase scaling: 100 maxHp -> >66% phase 1, <=66% phase 2, <=33% phase 3
  let out = mgr.handleMessage('c1', {
    type: 'enemy_damage',
    payload: { enemyId: 'boss_1', amount: 20, maxHp: 100, x: 0, y: 0, z: 0, isBoss: true },
  });
  let upd = out[0].message as Extract<ServerToClientMessage, { type: 'world_enemy_update' }>;
  assert.equal(upd.enemy.hp, 80);
  assert.equal(upd.enemy.bossPhase, 1);
  assert.equal(upd.defeated, false);

  out = mgr.handleMessage('c2', {
    type: 'enemy_damage',
    payload: { enemyId: 'boss_1', amount: 20, maxHp: 100, x: 0, y: 0, z: 0, isBoss: true },
  });
  upd = out[0].message as Extract<ServerToClientMessage, { type: 'world_enemy_update' }>;
  assert.equal(upd.enemy.hp, 60);
  assert.equal(upd.enemy.bossPhase, 2);

  out = mgr.handleMessage('c3', {
    type: 'enemy_damage',
    payload: { enemyId: 'boss_1', amount: 30, maxHp: 100, x: 0, y: 0, z: 0, isBoss: true },
  });
  upd = out[0].message as Extract<ServerToClientMessage, { type: 'world_enemy_update' }>;
  assert.equal(upd.enemy.hp, 30);
  assert.equal(upd.enemy.bossPhase, 3);

  // Killing blow recorded with defeatedBy = p2
  out = mgr.handleMessage('c2', {
    type: 'enemy_damage',
    payload: { enemyId: 'boss_1', amount: 50, maxHp: 100, x: 0, y: 0, z: 0, isBoss: true },
  });
  upd = out[0].message as Extract<ServerToClientMessage, { type: 'world_enemy_update' }>;
  assert.equal(upd.enemy.hp, 0);
  assert.equal(upd.enemy.state, 'dead');
  assert.equal(upd.enemy.defeatedBy, p2.playerId);
  assert.equal(upd.defeated, true);

  // Subsequent hit against dead enemy is idempotent (defeated=false, only replies to caller)
  out = mgr.handleMessage('c3', {
    type: 'enemy_damage',
    payload: { enemyId: 'boss_1', amount: 25, maxHp: 100, x: 0, y: 0, z: 0, isBoss: true },
  });
  assert.equal(out.length, 1);
  upd = out[0].message as Extract<ServerToClientMessage, { type: 'world_enemy_update' }>;
  assert.equal(upd.defeated, false);
  assert.equal(upd.enemy.hp, 0);

  // Non-host enemy_sync_batch rejected
  const nonHostSync = mgr.handleMessage('c2', {
    type: 'enemy_sync_batch',
    enemies: [{ enemyId: 'grunt_1', x: 1, y: 0, z: 2, yaw: 0, state: 'chase', maxHp: 50 }],
  });
  assert.equal(nonHostSync[0].message.type, 'action_rejected');
  assert.equal(nonHostSync[0].message.code, 'not_host');

  // Host enemy_sync_batch cannot resurrect server-dead enemy
  const hostSync = mgr.handleMessage('c1', {
    type: 'enemy_sync_batch',
    enemies: [
      { enemyId: 'boss_1', x: 5, y: 0, z: 5, yaw: 0, state: 'chase', maxHp: 100, isBoss: true },
      { enemyId: 'grunt_1', x: 1, y: 0, z: 2, yaw: 0.5, state: 'chase', maxHp: 50 },
    ],
  });
  const syncMsg = hostSync[0].message as Extract<ServerToClientMessage, { type: 'world_enemy_sync_batch' }>;
  assert.equal(syncMsg.enemies.length, 1);
  assert.equal(syncMsg.enemies[0].enemyId, 'grunt_1');

  // Puzzle stays locked solved once completed
  mgr.handleMessage('c2', {
    type: 'puzzle_interact',
    payload: { puzzleId: 'shrine_seal', action: 'turn', progress: 1, solved: true },
  });
  const puzOut = mgr.handleMessage('c3', {
    type: 'puzzle_interact',
    payload: { puzzleId: 'shrine_seal', action: 'undo', progress: 0.2, solved: false },
  });
  const puzMsg = puzOut[0].message as Extract<ServerToClientMessage, { type: 'world_puzzle_update' }>;
  assert.equal(puzMsg.puzzle.solved, true);
  assert.equal(puzMsg.puzzle.progress, 1);

  // Checkpoint activation updates shared active & unlocked list
  const cpOut = mgr.handleMessage('c3', { type: 'checkpoint_activate', checkpointId: 'cp_swamp_1' });
  const cpMsg = cpOut[0].message as Extract<ServerToClientMessage, { type: 'world_checkpoint_update' }>;
  assert.equal(cpMsg.checkpoint.activeCheckpointId, 'cp_swamp_1');
  assert.deepEqual(cpMsg.checkpoint.unlockedCheckpointIds, ['cp_swamp_1']);

  // Encounter reset is host-only
  const badReset = mgr.handleMessage('c2', { type: 'encounter_reset' });
  assert.equal(badReset[0].message.type, 'action_rejected');
  assert.equal(badReset[0].message.code, 'not_host');

  const okReset = mgr.handleMessage('c1', { type: 'encounter_reset' });
  assert.equal(okReset.filter((e) => e.message.type === 'world_encounter_reset').length, 3);
});

test('stepRemoteInterpolation smooths motion, wraps yaw shortest-arc, snaps >12m, and pauses on reconnect', () => {
  const base: InterpolatedRemoteSample = {
    x: 0,
    y: 0,
    z: 0,
    yaw: Math.PI - 0.1,
    vx: 4,
    vy: 0,
    vz: 0,
    moveSpeed: 4,
    bodyPitch: 0,
    bodyRoll: 0,
    bodyOffsetY: 0,
    swingAngle: 0,
  };
  const target: CoopPlayerMotionState = {
    ...makeMotionInput({ x: 2, y: 0, z: 0, vx: 2, yaw: -Math.PI + 0.1, moveSpeed: 2 }),
    playerId: 'p2',
    heroId: 'mota',
    timestamp: 1000,
  };

  // Smooth connected step + shortest-arc yaw wrap
  const smoothed = stepRemoteInterpolation(base, target, 0.05, 'connected', 0.05);
  assert.ok(smoothed.x > 0 && smoothed.x < 2.2);
  assert.ok(smoothed.yaw > Math.PI - 0.1 || smoothed.yaw < -Math.PI + 0.25);

  // Reconnecting pauses velocity drift
  const paused = stepRemoteInterpolation(base, target, 0.05, 'reconnecting', 0.05);
  assert.equal(paused.x, base.x);
  assert.equal(paused.vx, 0);
  assert.equal(paused.moveSpeed, 0);

  // Distance >12m snaps directly to avoid slow dragging across teleports
  const farTarget: CoopPlayerMotionState = { ...target, x: 30, vx: 0, vz: 0 };
  const snapped = stepRemoteInterpolation(base, farTarget, 0.05, 'connected', 0);
  assert.equal(snapped.x, 30);
});

test('real WebSocket end-to-end: 3 authenticated human clients sync movement/actions and raw unmasked frame is rejected', async () => {
  const { publicKey, privateKey } = crypto.generateKeyPairSync('rsa', {
    modulusLength: 2048,
    publicKeyEncoding: { type: 'spki', format: 'pem' },
    privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
  });
  const testProjectId = 'test-abyssal-coop';
  const signTestToken = (uid: string, name: string) => {
    const now = Math.floor(Date.now() / 1000);
    const h = Buffer.from(JSON.stringify({ alg: 'RS256', typ: 'JWT', kid: 'k1' })).toString('base64url');
    const p = Buffer.from(
      JSON.stringify({
        aud: testProjectId,
        iss: `https://securetoken.google.com/${testProjectId}`,
        sub: uid,
        name,
        email: `${uid}@example.com`,
        email_verified: true,
        iat: now - 5,
        auth_time: now - 5,
        exp: now + 3600,
      })
    ).toString('base64url');
    const signer = crypto.createSign('RSA-SHA256');
    signer.update(`${h}.${p}`);
    signer.end();
    const sig = signer.sign(privateKey).toString('base64url');
    return `${h}.${p}.${sig}`;
  };

  const server = http.createServer((_req, res) => {
    res.writeHead(404);
    res.end();
  });
  const verifier = new FirebaseIdTokenVerifier({
    projectId: testProjectId,
    fetchCerts: async () => ({ k1: publicKey }),
  });
  const coop = attachCoopServer(server, { authVerifier: verifier });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address() as AddressInfo;
  const wsUrl = `ws://127.0.0.1:${port}${COOP_WS_PATH}`;

  const connectWs = () =>
    new Promise<{
      ws: WebSocket;
      inbox: ServerToClientMessage[];
      waitFor: <T extends ServerToClientMessage['type']>(
        type: T,
        predicate?: (m: Extract<ServerToClientMessage, { type: T }>) => boolean
      ) => Promise<Extract<ServerToClientMessage, { type: T }>>;
    }>((resolve, reject) => {
      const ws = new WebSocket(wsUrl);
      const inbox: ServerToClientMessage[] = [];
      const waiters: Array<{
        type: string;
        predicate?: (m: ServerToClientMessage) => boolean;
        resolve: (m: ServerToClientMessage) => void;
      }> = [];

      ws.addEventListener('message', (ev) => {
        const msg = JSON.parse(String(ev.data)) as ServerToClientMessage;
        inbox.push(msg);
        for (let i = waiters.length - 1; i >= 0; i--) {
          const w = waiters[i];
          if (w.type === msg.type && (!w.predicate || w.predicate(msg))) {
            waiters.splice(i, 1);
            w.resolve(msg);
          }
        }
      });
      ws.addEventListener('open', () => {
        resolve({
          ws,
          inbox,
          waitFor(type, predicate) {
            const existing = inbox.find(
              (m): m is Extract<ServerToClientMessage, { type: typeof type }> =>
                m.type === type && (!predicate || predicate(m as Extract<ServerToClientMessage, { type: typeof type }>))
            );
            if (existing) return Promise.resolve(existing);
            return new Promise((res, rej) => {
              const t = setTimeout(() => rej(new Error(`Timed out waiting for ${type}`)), 4000);
              waiters.push({
                type,
                predicate: predicate as ((m: ServerToClientMessage) => boolean) | undefined,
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

  const c1 = await connectWs();
  const c2 = await connectWs();
  const c3 = await connectWs();

  try {
    c1.ws.send(JSON.stringify({ type: 'authenticate', idToken: signTestToken('uid_laringa', 'LaringaUser') }));
    c2.ws.send(JSON.stringify({ type: 'authenticate', idToken: signTestToken('uid_mota', 'MotaUser') }));
    c3.ws.send(JSON.stringify({ type: 'authenticate', idToken: signTestToken('uid_chawn', 'ChawnUser') }));
    await Promise.all([
      c1.waitFor('authenticated'),
      c2.waitFor('authenticated'),
      c3.waitFor('authenticated'),
    ]);

    c1.ws.send(JSON.stringify({ type: 'create_room', displayName: 'LaringaUser', heroId: 'laringa' }));
    const j1 = await c1.waitFor('room_joined');
    const roomCode = j1.room.roomCode;

    c2.ws.send(JSON.stringify({ type: 'join_room', roomCode, displayName: 'MotaUser', heroId: 'mota' }));
    const j2 = await c2.waitFor('room_joined');

    c3.ws.send(JSON.stringify({ type: 'join_room', roomCode, displayName: 'ChawnUser', heroId: 'chawn' }));
    await c3.waitFor('room_joined');

    for (const c of [c1, c2, c3]) {
      c.ws.send(JSON.stringify({ type: 'set_ready', ready: true }));
    }
    await c1.waitFor('room_state', (m) => m.room.canStart === true);

    c1.ws.send(JSON.stringify({ type: 'start_game' }));
    await Promise.all([
      c1.waitFor('game_started'),
      c2.waitFor('game_started'),
      c3.waitFor('game_started'),
      c1.waitFor('world_snapshot'),
    ]);

    // Real 20Hz motion fan-out from c2 -> c1 & c3
    c2.ws.send(JSON.stringify({ type: 'player_state', state: makeMotionInput({ tick: 1, x: 1.5, y: 0, z: 2.0, moveSpeed: 3.5, locomotion: 'run' }) }));
    const batchForC1 = await c1.waitFor('remote_state_batch');
    assert.equal(batchForC1.states[0].playerId, j2.playerId);
    assert.equal(batchForC1.states[0].heroId, 'mota');

    // Real action broadcast from c2 -> c3
    c2.ws.send(
      JSON.stringify({
        type: 'player_action',
        payload: { action: 'attack_heavy', tick: 2, x: 1.5, y: 0, z: 2.0, yaw: 0.4 },
      })
    );
    const actForC3 = await c3.waitFor('remote_action');
    assert.equal(actForC3.event.playerId, j2.playerId);
    assert.equal(actForC3.event.action, 'attack_heavy');

    // RFC 6455 security check: unmasked client text frame must be rejected (close 1002)
    await new Promise<void>((resolve, reject) => {
      const raw = net.createConnection({ host: '127.0.0.1', port }, () => {
        const key = crypto.randomBytes(16).toString('base64');
        raw.write(
          `GET ${COOP_WS_PATH} HTTP/1.1\r\n` +
            `Host: 127.0.0.1:${port}\r\n` +
            `Upgrade: websocket\r\n` +
            `Connection: Upgrade\r\n` +
            `Sec-WebSocket-Key: ${key}\r\n` +
            `Sec-WebSocket-Version: 13\r\n\r\n`
        );
      });
      let upgraded = false;
      raw.on('data', (chunk) => {
        const text = chunk.toString('utf8');
        if (!upgraded && text.includes('101 Switching Protocols')) {
          upgraded = true;
          // Send unmasked text frame (FIN+text=0x81, len=2, payload="hi")
          raw.write(Buffer.from([0x81, 0x02, 0x68, 0x69]));
        } else if (upgraded) {
          // Server should reply with close frame (0x88) and status code 1002
          const isClose = chunk.length >= 4 && chunk[0] === 0x88;
          const code = isClose ? chunk.readUInt16BE(2) : -1;
          raw.destroy();
          if (code === 1002) resolve();
          else reject(new Error(`Expected close code 1002, got ${code} (isClose=${isClose})`));
        }
      });
      raw.on('error', reject);
      setTimeout(() => {
        raw.destroy();
        reject(new Error('Timed out waiting for unmasked frame rejection'));
      }, 3000);
    });
  } finally {
    c1.ws.close();
    c2.ws.close();
    c3.ws.close();
    coop.shutdown();
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});
