// Run with bun scripts/check-network.mjs. Covers online Duel engine, protocol, interpolation,
// in-memory two-client transport, reconnection, timeout/abort, rematch and Game integration.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { ONLINE, RACE, WORLD } from '../src/core/config.js';
import { ServerClock } from '../src/net/clock.js';
import { NetError, friendlyNetError, mapSupabaseError } from '../src/net/errors.js';
import { createRoomService, normalizeRoomPayload } from '../src/net/room-service.js';
import { InMemoryDuelBus } from '../src/net/memory-transport.js';
import { GuestDuelController, HostDuelController, createConnectionLostResult } from '../src/net/online-duel.js';
import {
  PACKET, WIRE_VERSION, createEnvelope, encodeInputPacket, encodeRacerState, encodeStatePacket,
  normalizeRacerState, validatePacket,
} from '../src/net/protocol.js';
import { RemoteRaceView } from '../src/net/remote-view.js';
import { DuelSeries, buildOnlineMatchResult } from '../src/game/race/duel.js';
import { RaceSession } from '../src/game/race/session.js';

const DT = 1 / 60;
const SEATS = [
  { id: 'racer_0', name: 'Host', slot: 0, userId: 'user-0' },
  { id: 'racer_1', name: 'Guest', slot: 1, userId: 'user-1' },
];
const ROOM = { id: '11111111-1111-4111-8111-111111111111' };

function finishCountdown(race) {
  let guard = 0;
  while (race.countdown > 0 && guard < 1000) {
    race.update(DT);
    guard += 1;
  }
  race.drainEvents();
}

function wireRacer(id, slot, overrides = {}) {
  return {
    id, name: slot === 0 ? 'Host' : 'Guest', accentColor: slot === 0 ? '#3af2d8' : '#ff5f9e',
    isPlayer: slot === 0, slot, lane: slot === 0 ? 0 : 2, distanceZ: 0, score: 0, speed: 0,
    isBoosting: false, shieldCount: 0, isEliminated: false, respawnTimer: 0, x: slot === 0 ? -2.35 : 2.35,
    lateralVelocity: 0, yaw: 0, roll: 0, health: 5, maxHealth: 5, ammo: 0, nitroCharges: 0,
    nitroCooldown: 0, boostFx: 0, coinStreak: 0, multiplier: 1, styleRank: 'C', momentum: 0,
    feverTimer: 0, draftTargetId: null, draftTime: 0, slingshotTimer: 0, invulnerability: 0,
    status: 'racing', eliminatedAt: null, finishTime: null, lastHitAt: null, ...overrides,
  };
}

function makeView({ clockMs = 10000, startAt = 0, localSeatId = 'racer_1', meta = {} } = {}) {
  let now = clockMs;
  const clock = new ServerClock(() => now);
  const inputs = [];
  const view = new RemoteRaceView({
    meta: {
      matchId: 'match-1', roundId: 'match-1:r0:1', epoch: 1, roundIndex: 0, seed: 42,
      startAt, seats: SEATS.map((seat, index) => ({ ...seat, startLane: index === 0 ? 0 : 2 })),
      winsNeeded: 2, ...meta,
    },
    clock, localSeatId, onInput: (input) => inputs.push(input),
  });
  return { view, clock, inputs, getNow: () => now, setNow: (value) => { now = value; }, advance: (ms) => { now += ms; } };
}

// Human Duel engine: stable seats, standard resources, alternating lanes, symmetric outcomes and ticks.
{
  const series = new DuelSeries({ seats: SEATS, localSeatId: 'racer_0', seed: 1000 });
  assert.equal(series.humanOnly, true);
  assert.deepEqual(series.seatIds, ['racer_0', 'racer_1']);
  const round = series.createRound();
  assert.equal(round.format, 'duel');
  assert.equal(round.humanMode, true);
  assert.equal(round.timed, false);
  assert.deepEqual(round.racers.map((racer) => racer.id), ['racer_0', 'racer_1']);
  assert.deepEqual(round.racers.map((racer) => racer.slot), [0, 1]);
  assert.equal(round.racers.every((racer) => racer.bot === null), true);
  assert.equal(round.racers.every((racer) => racer.health === 5 && racer.ammo === 0 && racer.nitro.charges === 0), true);
  assert.equal(round.racers.every((racer) => racer.distance === 0), true);
  assert.deepEqual(round.racers.map((racer) => racer.steering.laneIndex()), [0, 2]);
  assert.equal(round.racers[0].isPlayer, true);
  assert.equal(round.racers[1].isPlayer, false);
  assert.equal(round.contractId, 'standard');
  assert.equal(round.distance, 600);
  assert.equal(round.racers.every((racer) => racer.rubberBandFactor === 1), true);

  finishCountdown(round);
  assert.equal(round.matchTick, 0);
  for (let tick = 0; tick < 5; tick += 1) round.step(DT);
  assert.equal(round.matchTick, 5, 'classic Duel must expose an increasing simulation tick');
  const snapshot = round.snapshot();
  assert.equal(snapshot.tick, 5);
  assert.equal(typeof snapshot.countdown, 'number');
  assert(Array.isArray(snapshot.projectiles));
  assert(Array.isArray(snapshot.barriersDestroyed));
  assert(Array.isArray(snapshot.pickupsChanged));
  assert.deepEqual(JSON.parse(JSON.stringify(snapshot)), snapshot);
  round.racers[0].ammo = 1;
  round.submitCommand({ racerId: 'racer_0', seq: 1, fire: true });
  round.update(DT);
  assert(round.snapshot().projectiles.length >= 1);
  const barrier = round.track.barriers[0];
  round.destroyBarrier(barrier, round.racers[0], 'shot');
  assert(round.snapshot().barriersDestroyed.some(([id]) => id === barrier.id));
  const pickup = round.track.pickups.find((item) => item.type === 'coin');
  round.collectPickup(pickup, round.racers[0]);
  assert(round.snapshot().pickupsChanged.some(([id, collector]) => id === pickup.id && collector === 'racer_0'));

  // Human outcomes are symmetric and projected per local seat.
  const finishRace = () => new RaceSession({
    mode: 'duel', humanSeats: SEATS, localSeatId: 'racer_0', seed: 55, distance: 600, startingLanes: [0, 2],
  });
  const guestFirst = finishRace();
  finishCountdown(guestFirst);
  const [hostRacer, guestRacer] = guestFirst.racers;
  hostRacer.prevDistance = 598;
  hostRacer.distance = 600.2;
  guestRacer.prevDistance = 599;
  guestRacer.distance = 600.2;
  guestFirst.checkHumanFinish(DT);
  assert.equal(guestFirst.result.winnerId, 'racer_1');
  assert.equal(guestFirst.result.position, 2);
  assert.equal(guestFirst.result.online, true);
  assert.equal(guestFirst.result.standings[0].id, 'racer_1');
  assert.equal(guestFirst.result.standings[0].status, 'finished');
  assert.equal(guestFirst.result.standings[1].status, 'eliminated');

  const tieRace = finishRace();
  finishCountdown(tieRace);
  tieRace.racers.forEach((racer) => { racer.prevDistance = 599; racer.distance = 600.2; });
  tieRace.checkHumanFinish(DT);
  assert.equal(tieRace.result.winnerId, 'racer_0', 'simultaneous crossing breaks ties by stable slot');
  assert.equal(tieRace.result.winnerSeat, 0);

  const eliminatedRace = finishRace();
  finishCountdown(eliminatedRace);
  eliminatedRace.racers[0].invulnerability = 0;
  for (let hit = 0; hit < 5; hit += 1) {
    eliminatedRace.racers[0].invulnerability = 0;
    eliminatedRace.damage(eliminatedRace.racers[0], null, 'hit');
  }
  assert.equal(eliminatedRace.racers[0].status, 'eliminated');
  eliminatedRace.checkHumanFinish(DT);
  assert.equal(eliminatedRace.result.winnerId, 'racer_1');
  assert.equal(eliminatedRace.result.reason, 'eliminated');
  assert.equal(eliminatedRace.racers[0].ammo, 0, 'no asymmetric bounty in human Duel');

  const hostWinRace = finishRace();
  finishCountdown(hostWinRace);
  hostWinRace.racers[1].invulnerability = 0;
  for (let hit = 0; hit < 5; hit += 1) {
    hostWinRace.racers[1].invulnerability = 0;
    hostWinRace.damage(hostWinRace.racers[1], null, 'hit');
  }
  hostWinRace.checkHumanFinish(DT);
  assert.equal(hostWinRace.result.winnerId, 'racer_0');
  assert.equal(hostWinRace.result.position, 1);

  // DuelSeries projects the same winning seat into each viewer's perspective and rotates lanes between rounds.
  const projected = new DuelSeries({ seats: SEATS, localSeatId: 'racer_0', seed: 77 });
  const r0 = projected.createRound();
  finishCountdown(r0);
  r0.racers.forEach((racer) => { racer.prevDistance = 599; racer.distance = 600.1; });
  r0.checkHumanFinish(DT);
  const info0 = projected.recordRound(r0.result);
  assert.equal(info0.winsBySeat.racer_0, 1);
  assert.equal(info0.complete, false);
  const r1 = projected.createRound();
  assert.equal(r1.seed, projected.roundSeed(1));
  assert.deepEqual(r1.racers.map((racer) => racer.steering.laneIndex()), [2, 0], 'lanes alternate between rounds');
  finishCountdown(r1);
  r1.racers[0].invulnerability = 0;
  for (let hit = 0; hit < 5; hit += 1) {
    r1.racers[0].invulnerability = 0;
    r1.damage(r1.racers[0], null, 'hit');
  }
  r1.checkHumanFinish(DT);
  const info1 = projected.recordRound(r1.result);
  assert.equal(info1.winsBySeat.racer_1, 1);
  assert.equal(info1.complete, false);
  const r2 = projected.createRound();
  finishCountdown(r2);
  r2.racers.forEach((racer) => { racer.prevDistance = 599; racer.distance = 600.1; });
  r2.checkHumanFinish(DT);
  const info2 = projected.recordRound(r2.result);
  assert.equal(info2.complete, true);
  assert.equal(info2.winnerId, 'racer_0');
  const hostResult = projected.buildResult('racer_0');
  const guestResult = projected.buildResult('racer_1');
  assert.deepEqual(hostResult.duelWins, { player: 2, bot: 1 });
  assert.deepEqual(guestResult.duelWins, { player: 1, bot: 2 });
  assert.equal(hostResult.position, 1);
  assert.equal(guestResult.position, 2);
  assert.equal(hostResult.winnerId, 'racer_0');
  assert.equal(guestResult.winnerId, 'racer_0');
  assert.equal(hostResult.online, true);
  assert.equal(hostResult.standings[0].isPlayer, true);
  assert.equal(guestResult.standings[1].isPlayer, true);
  const summary = projected.buildSummary();
  assert.equal(summary.winnerId, 'racer_0');
  assert.deepEqual(summary.winsBySeat, { racer_0: 2, racer_1: 1 });
  const guestFromSummary = buildOnlineMatchResult(summary, 'racer_1');
  assert.deepEqual(guestFromSummary.duelWins, { player: 1, bot: 2 });
  assert.equal(guestFromSummary.position, 2);
  assert.equal(guestFromSummary.standings.find((row) => row.isPlayer).name, 'Guest');
}

// Wire format validation and compact state sizes.
{
  const race = new DuelSeries({ seats: SEATS, localSeatId: 'racer_0', seed: 123 }).createRound();
  finishCountdown(race);
  for (let tick = 0; tick < 30; tick += 1) race.step(DT);
  const packet = encodeStatePacket(race, {
    matchId: 'match', roundId: 'round', epoch: 1, seq: 7, sentAt: 5000,
    ack: { inputSeq: 3, actionId: 1, actionResult: 'ok' },
    series: { roundIndex: 0, winsBySeat: { racer_0: 0, racer_1: 0 }, winsNeeded: 2, complete: false },
  });
  const bytes = JSON.stringify(packet).length;
  assert(bytes >= 500 && bytes <= 1600, `dynamic state snapshot size should stay compact, got ${bytes}`);
  assert.equal(packet.v, WIRE_VERSION);
  assert.equal(packet.racers.length, 2);
  assert.deepEqual(JSON.parse(JSON.stringify(packet)), packet);
  assert.equal(validatePacket(packet, { matchId: 'match', roundId: 'round', epoch: 1 }).ok, true);
  assert.equal(validatePacket({ ...packet, v: WIRE_VERSION + 1 }).reason, 'protocol_mismatch');
  assert.equal(validatePacket({ ...packet, rsv: 999 }).reason, 'state_version_mismatch');
  assert.equal(validatePacket(packet, { matchId: 'other' }).reason, 'stale_match');
  assert.equal(validatePacket(packet, { roundId: 'old' }).reason, 'stale_round');
  assert.equal(validatePacket(packet, { epoch: 0 }).reason, 'stale_epoch');
  assert.equal(validatePacket(packet, { minSeq: 7 }).reason, 'stale_seq');
  assert.equal(validatePacket(null).ok, false);
  const normalized = normalizeRacerState(encodeRacerState({ ...packet.racers[0], extra: 'drop' }));
  assert.equal(normalized.id, 'racer_0');
  assert(Object.values(normalized).every((value) => value === null || typeof value !== 'object'));
}

// Room service normalization, RPC patch mapping, error mapping and migration guardrails.
{
  const calls = [];
  const mockClient = {
    async rpc(name, args) {
      calls.push({ name, args });
      if (name === 'duel_server_time') return { data: '2026-01-01T00:00:00.000Z', error: null };
      if (name === 'duel_create_room') {
        return {
          data: {
            room: {
              id: ROOM.id, code: 'X7K9', host_id: 'user-0', phase: 'lobby', match_id: 'm-1', round_index: 0,
              seed: '1234', start_at: null, expires_at: '2026-01-01T02:00:00.000Z', host_lease_until: '2026-01-01T00:00:30.000Z',
              host_heartbeat_at: '2026-01-01T00:00:00.000Z', final_result: null, created_at: '2026-01-01T00:00:00.000Z', updated_at: '2026-01-01T00:00:00.000Z',
            },
            members: [
              { room_id: ROOM.id, user_id: 'user-0', seat: 0, display_name: 'Host', ready: false, joined_at: '2026-01-01T00:00:00.000Z' },
              { room_id: ROOM.id, user_id: 'user-1', seat: 1, display_name: 'Guest', ready: true, joined_at: '2026-01-01T00:00:00.000Z' },
            ],
          },
          error: null,
        };
      }
      if (name === 'duel_join_room') return { data: null, error: { message: 'room_full' } };
      return { data: { ok: true }, error: null };
    },
  };
  const service = createRoomService(mockClient);
  assert.equal(await service.serverTime(), Date.parse('2026-01-01T00:00:00.000Z'));
  const created = await service.createRoom('Host');
  assert.equal(created.room.id, ROOM.id);
  assert.equal(created.room.hostId, 'user-0');
  assert.equal(created.room.matchId, 'm-1');
  assert.deepEqual(created.members.map((member) => [member.seat, member.displayName, member.ready]), [[0, 'Host', false], [1, 'Guest', true]]);
  await assert.rejects(() => service.joinRoom('X7K9', 'Third'), (error) => error instanceof NetError && error.code === 'room_full' && /two players/.test(error.message));
  await service.updateRoom(ROOM.id, { phase: 'playing', matchId: 'm-2', roundIndex: 1, seed: 99, startAt: '2026-01-01T00:00:05.000Z', finalResult: null });
  const updateCall = calls.find((call) => call.name === 'duel_update_room');
  assert.equal(updateCall.args.p_phase, 'playing');
  assert.equal(updateCall.args.p_round_index, 1);
  assert.equal(updateCall.args.p_clear_result, true, 'rematch/reset must clear the previous final summary');
  assert.equal(mapSupabaseError(new Error('room_not_found')).code, 'room_not_found');
  assert.equal(friendlyNetError(new Error('Failed to fetch')).code, 'network');
  assert.equal(new NetError('online-unavailable').message.includes('not configured'), true);
  const normalized = normalizeRoomPayload({ room: { id: ROOM.id, code: 'ABCD', host_id: 'u', phase: 'lobby', seed: 7 }, members: [] });
  assert.equal(normalized.room.seed, 7);
  assert.deepEqual(normalized.members, []);

  const migration = readFileSync(new URL('../supabase/migrations/20261227000000_duel_rooms.sql', import.meta.url), 'utf8');
  for (const fragment of [
    'enable row level security', 'revoke all on table public.duel_rooms', 'duel_create_room', 'duel_join_room',
    'duel_set_ready', 'duel_update_room', 'duel_leave_room', '_duel_can_write_state', '_duel_can_write_input',
    'create policy "duel realtime read"', 'create policy "duel realtime host state broadcast"',
    'create policy "duel realtime guest input broadcast"', 'pg_advisory_xact_lock', 'host_lease_until',
  ]) assert(migration.includes(fragment), `migration missing ${fragment}`);
  assert.equal(/alter\s+table\s+realtime\.messages\s+enable\s+row\s+level\s+security/i.test(migration), false, 'must not alter realtime.messages ownership');
  assert.equal(migration.includes('$ $'), false, 'dollar-quoted function bodies must remain intact');
}

// Remote view: buffering, bounded interpolation/extrapolation, elimination snapping, prediction and world deltas.
{
  const { view, clock, inputs, setNow, advance } = makeView();
  assert.equal(view.localSeatId, 'racer_1');
  assert.equal(view.player.id, 'racer_1');
  assert.equal(view.player.isPlayer, true);
  assert.equal(view.rival.id, 'racer_0');
  const statePacket = (id, players, elapsed, world = { k: 0, b: [], p: [], r: [] }, seq = id) => ({
    type: PACKET.STATE, v: WIRE_VERSION, rsv: 1, matchId: 'match-1', roundId: 'match-1:r0:1', epoch: 1, seq,
    tick: id, elapsed, countdown: 0, sentAt: clock.now(),
    racers: SEATS.map((seat, slot) => wireRacer(seat.id, slot, players[seat.id] ?? {})),
    world, ack: {}, series: null,
  });
  setNow(10000);
  view.applySnapshot({
    ...statePacket(1, {}, 0, {
      k: 1, b: [[view.track.barriers[0].id, 0.5]], p: [[view.track.pickups[0].id, 'racer_0', 1.25]],
      r: [[0, 1.1, 25, 0.2]],
    }, 1),
  }, { keyframe: true });
  assert.equal(view.track.barriers[0].destroyedAt, 0.5);
  assert.equal(view.track.pickups[0].collectedBy, 'racer_0');
  assert.equal(view.track.pickups[0].x, 1.25);
  assert.equal(view.rounds.length, 1);
  assert.equal(view.rounds[0].owner.id, 'racer_0');
  assert.equal(view.barrierVisibleForPlayer(view.track.barriers[0]), false);
  assert.equal(view.pickupVisibleForPlayer(view.track.pickups[0]), false);
  view.update(DT);
  assert.equal(view.racers[0].distance, 0);
  setNow(10100);
  view.applySnapshot(statePacket(2, {
    racer_0: { distanceZ: 10, x: -1.5, speed: 20, status: 'racing' },
    racer_1: { distanceZ: 0, x: 2.35, speed: 20, status: 'racing' },
  }, 1), { keyframe: false });
  setNow(10180);
  view.update(DT);
  const renderTime = 10180 - ONLINE.interpolationDelayMs;
  const expectedInterpolated = Math.max(0, Math.min(1, (renderTime - 10000) / 100)) * 10;
  assert(Math.abs(view.racers[0].distance - expectedInterpolated) < 0.01, `expected interpolated distance ${expectedInterpolated}, got ${view.racers[0].distance}`);
  assert(Math.abs(view.player.distance - 0) < 0.01);
  // Local prediction responds before the next host snapshot arrives.
  view.setSteer(1);
  assert(inputs.some((input) => input.steer === 1));
  for (let frame = 0; frame < 6; frame += 1) view.update(DT);
  assert(view.player.steering.x > 2.35, 'local guest steering predicts immediately');
  // Elimination snaps through the boundary rather than sliding into the status change.
  setNow(10200);
  view.applySnapshot(statePacket(3, {
    racer_0: { distanceZ: 30, status: 'eliminated', isEliminated: true, eliminatedAt: 1.2 },
    racer_1: { distanceZ: 0, status: 'racing' },
  }, 1.2, { k: 0, b: [], p: [], r: [] }, 3));
  setNow(10280);
  view.update(DT);
  assert.equal(view.racers[0].status, 'eliminated');
  assert.equal(view.racers[0].distance, 30, 'elimination boundary snaps');
  assert.equal(view.rounds.length, 0);
  // Extrapolation is capped.
  const late = makeView({ clockMs: 20000 });
  late.view.applySnapshot({
    type: PACKET.STATE, v: WIRE_VERSION, rsv: 1, matchId: 'match-1', roundId: 'match-1:r0:1', epoch: 1, seq: 1,
    tick: 1, elapsed: 1, countdown: 0, sentAt: 20000,
    racers: SEATS.map((seat, slot) => wireRacer(seat.id, slot, { distanceZ: 10, speed: 10 })),
    world: { k: 1, b: [], p: [], r: [] }, ack: {}, series: null,
  }, { keyframe: true });
  late.setNow(20600);
  late.view.update(DT);
  assert(Math.abs(late.view.racers[0].distance - (10 + 10 * (ONLINE.maxExtrapolationMs / 1000))) < 0.01, 'extrapolation is bounded');
  // Countdown derives from the shared start timestamp.
  const count = makeView({ clockMs: 5000, startAt: 6500 });
  count.view.update(DT);
  assert(Math.abs(count.view.countdown - 1.5) < 0.001);
  // Host-paused freeze / resume countdown.
  count.view.setResume(8000, true);
  count.setNow(7500);
  count.view.update(DT);
  assert.equal(count.view.frozen, true);
  assert(Math.abs(count.view.countdown - 0.5) < 0.001);
  count.view.setResume(8000, false);
  assert.equal(count.view.frozen, false);
  assert.equal(count.view.resumeAt, null);

  // Interpolation uses authoritative sentAt timestamps, so receipt jitter does not bend playback speed.
  const jitter = makeView({ clockMs: 30000 });
  const stateAt = (seq, sentAt, distance) => ({
    type: PACKET.STATE, v: WIRE_VERSION, rsv: 1, matchId: 'match-1', roundId: 'match-1:r0:1', epoch: 1,
    seq, tick: seq, elapsed: (sentAt - 30000) / 1000, countdown: 0, sentAt,
    racers: SEATS.map((seat, slot) => wireRacer(seat.id, slot, { distanceZ: distance, speed: 100 })),
    world: { k: 0, b: [], p: [], r: [] }, ack: {}, series: null,
  });
  jitter.setNow(30000);
  jitter.view.applySnapshot(stateAt(1, 30000, 0), { keyframe: true });
  jitter.setNow(30150);
  jitter.view.applySnapshot(stateAt(2, 30100, 10));
  jitter.setNow(30200);
  jitter.view.update(DT);
  const expectedJitter = Math.max(0, Math.min(1, (30200 - ONLINE.interpolationDelayMs - 30000) / 100)) * 10;
  assert(Math.abs(jitter.view.racers[0].distance - expectedJitter) < 0.01, `sentAt interpolation should ignore receipt jitter, got ${jitter.view.racers[0].distance}`);
}

// Controller helpers over the in-memory private channel bus.
function createPair({ latencyMs = 0 } = {}) {
  let now = 0;
  const clockFn = () => now;
  const bus = new InMemoryDuelBus({ clock: clockFn });
  bus.latencyMs = latencyMs;
  const hostClock = new ServerClock(clockFn);
  const guestClock = new ServerClock(clockFn);
  const log = { hostToasts: [], guestToasts: [], hostStatus: [], guestStatus: [], hostAbort: null, guestAbort: null, roundEnds: [], hostReady: null, guestReady: null };
  let hostController;
  let guestController;
  hostController = new HostDuelController({
    room: ROOM, self: { seat: 0, userId: 'user-0' }, seats: SEATS, clock: hostClock,
    transport: bus.hostEndpoint(),
    callbacks: {
      onHostRoundPrepared: (setup) => { log.hostReady = setup; },
      onToast: (message, tone) => log.hostToasts.push([message, tone]),
      onStatus: (status) => log.hostStatus.push(status),
      onAbort: (result, reason) => { log.hostAbort = { result, reason }; },
    },
  });
  guestController = new GuestDuelController({
    room: ROOM, self: { seat: 1, userId: 'user-1' }, seats: SEATS, clock: guestClock,
    transport: bus.guestEndpoint(),
    callbacks: {
      onGuestRoundPrepared: (view, meta, info) => { log.guestReady = { view, meta, info }; },
      onRoundEnd: (packet) => log.roundEnds.push(packet),
      onToast: (message, tone) => log.guestToasts.push([message, tone]),
      onStatus: (status) => log.guestStatus.push(status),
      onAbort: (result, reason) => { log.guestAbort = { result, reason }; },
    },
  });
  const pair = {
    bus, clockFn, hostClock, guestClock, host: hostController, guest: guestController, log,
    getTime: () => now,
    setTime: (value) => { now = value; },
    advanceTime: (ms) => { now += ms; },
    get guestView() { return guestController.view; },
  };
  return pair;
}

async function startPair(options = {}) {
  const pair = createPair(options);
  await pair.host.init();
  await pair.guest.init();
  pair.host.seats = SEATS;
  const setup = pair.host.prepareMatch({
    matchId: options.matchId ?? '22222222-2222-4222-8222-222222222222',
    seed: options.seed ?? 1234,
    roundDistance: options.roundDistance ?? null,
  });
  pair.meta = setup.meta;
  return pair;
}

function controllerStep(pair, dt = DT) {
  pair.advanceTime(dt * 1000);
  pair.bus.pump(pair.getTime());
  pair.guest.update(dt);
  pair.bus.pump(pair.getTime());
  if (!pair.host.matchFinished && !pair.host.awaitingNextRound) {
    let events = [];
    if (pair.host.hostCanStep()) {
      pair.host.race.update(dt);
      events = pair.host.race.drainEvents();
    }
    pair.host.hostTick(pair.host.race, dt, events);
  } else if (pair.host.awaitingNextRound) {
    pair.host.hostTick(pair.host.race, dt, []);
  }
  pair.bus.pump(pair.getTime());
}

function runController(pair, seconds, each) {
  const frames = Math.round(seconds / DT);
  for (let frame = 0; frame < frames; frame += 1) {
    each?.(frame, pair);
    controllerStep(pair);
    if (pair.host.matchFinished && pair.guest.matchFinished) break;
  }
}

// Secure transport and synchronized countdown to GO.
{
  const dummy = new InMemoryDuelBus({ clock: () => 0 });
  await assert.rejects(() => dummy.guestEndpoint().sendState({ type: PACKET.STATE }), /guest cannot publish/);
  const pair = await startPair();
  assert(pair.guestView, 'guest prepared the round before start');
  assert.equal(pair.guestView.matchId, pair.meta.matchId);
  assert.equal(pair.guestView.roundId, pair.meta.roundId);
  assert.deepEqual(pair.guestView.racers.map((racer) => racer.steering.laneIndex()), [0, 2]);
  assert.equal(pair.guestView.racers.every((racer) => racer.health === 5 && racer.ammo === 0 && racer.nitro.charges === 0), true);
  runController(pair, 0.5);
  assert.equal(pair.host.roundAcked, true);
  assert(pair.host.race.countdown > 0);
  assert(pair.guestView.countdown > 0);
  assert(Math.abs(pair.host.race.countdown - pair.guestView.countdown) < 0.06, 'shared countdown agrees');
  runController(pair, 4.8);
  assert(pair.host.startedStepping, 'host starts stepping countdown before GO');
  assert(pair.host.race.countdown === 0);
  assert(pair.guestView.countdown === 0);
  const goEvents = pair.guest.drainEvents();
  assert(goEvents.some((event) => event.type === 'go'), 'guest receives the authoritative GO event');
  assert.equal(pair.log.hostStatus.includes('opponent-reconnecting'), false);
  // Host and guest positions stay in lockstep at GO when idle.
  runController(pair, 1.0);
  assert(pair.host.race.racers[0].distance > 10);
  assert(pair.guestView.racers[0].distance > 0);
  assert.equal(pair.guestView.racers[0].status, 'racing');
  // Stale/wrong-context packets are rejected.
  const lastSeq = pair.guest.lastStateSeq;
  const stale = { type: PACKET.STATE, v: WIRE_VERSION, rsv: 1, matchId: pair.meta.matchId, roundId: pair.meta.roundId, epoch: pair.meta.epoch, seq: 1, elapsed: 0, countdown: 0, sentAt: 0, racers: [], world: { k: 0, b: [], p: [], r: [] }, ack: {}, series: null };
  pair.guest.handleStatePacket(stale);
  assert.equal(pair.guest.lastStateSeq, lastSeq);
  assert(pair.guest.stats.staleRejected >= 1);
  const wrongRound = { ...stale, seq: lastSeq + 1, roundId: 'other-round' };
  pair.guest.handleStatePacket(wrongRound);
  assert.equal(pair.guest.lastStateSeq, lastSeq);
  const oldInput = encodeInputPacket({ matchId: pair.meta.matchId, roundId: 'old-round', epoch: pair.meta.epoch, inputSeq: 99, steer: 1 });
  await pair.bus.guestEndpoint().sendInput(oldInput);
  assert.notEqual(pair.host.guestSteer, 1);
  await pair.host.leave();
  await pair.guest.leave();
  assert.equal(pair.bus.host, null, 'leaving clears host channel subscriptions');
  assert.equal(pair.bus.guest, null, 'leaving clears guest channel subscriptions');
}

// Host-selectable Duel distance is shared through the round meta and seeds the same longer track on both clients.
{
  const classic = await startPair();
  const classicBarriers = classic.host.race.track.barriers.length;
  assert.equal(classic.host.race.distance, 600);
  await classic.host.leave();
  await classic.guest.leave();
  const long = await startPair({ roundDistance: 1500 });
  assert.equal(long.host.roundDistance, 1500);
  assert.equal(long.meta.roundDistance, 1500);
  assert.equal(long.host.race.distance, 1500);
  assert.equal(long.guestView.distance, 1500);
  assert(long.host.race.track.barriers.length > classicBarriers * 2, 'longer course should contain proportionally more barriers');
  assert.equal(long.host.race.track.barriers.length, long.guestView.track.barriers.length);
  assert.deepEqual(
    long.host.race.track.barriers.map((barrier) => [barrier.kind, barrier.lane, barrier.distance]),
    long.guestView.track.barriers.map((barrier) => [barrier.kind, barrier.lane, barrier.distance]),
    'host and guest generate the same course from the shared seed and distance',
  );
  await long.host.leave();
  await long.guest.leave();
}

// Shared world updates: destroyed barriers, collected pickups and live projectiles reach both perspectives.
{
  const pair = await startPair();
  runController(pair, 5.2);
  const hostRace = pair.host.race;
  const coin = hostRace.track.pickups.find((pickup) => pickup.type === 'coin');
  hostRace.collectPickup(coin, hostRace.racers[0]);
  const barrier = hostRace.track.barriers.find((item) => item.destroyedAt === null);
  hostRace.destroyBarrier(barrier, hostRace.racers[0], 'shot');
  hostRace.racers[0].ammo = 2;
  hostRace.racers[0].shotCooldown = 0;
  hostRace.submitCommand({ racerId: 'racer_0', seq: 1, fire: true });
  for (let frame = 0; frame < 8; frame += 1) controllerStep(pair);
  pair.advanceTime(50);
  pair.bus.pump(pair.getTime());
  const guestCoin = pair.guestView.track.pickups.find((pickup) => pickup.id === coin.id);
  const guestBarrier = pair.guestView.track.barriers.find((item) => item.id === barrier.id);
  assert.equal(guestCoin.collectedBy, 'racer_0');
  assert.equal(pair.guestView.pickupVisibleForPlayer(guestCoin), false);
  assert.notEqual(guestBarrier.destroyedAt, null);
  assert.equal(pair.guestView.barrierVisibleForPlayer(guestBarrier), false);
  assert(pair.guestView.rounds.length >= 1, 'guest sees the active host projectile');
  assert.equal(pair.guestView.rounds[0].owner.id, 'racer_0');
  await pair.host.leave();
  await pair.guest.leave();
}

// Commands, deduplication, processing acknowledgements, latency, prediction and fresh-round isolation.
{
  const pair = await startPair({ latencyMs: 35 });
  runController(pair, 5.2);
  assert(pair.host.race.countdown === 0);
  const view = pair.guestView;
  // Immediate local prediction before the next host snapshot arrives.
  const beforeX = view.player.steering.x;
  const beforeAck = pair.guest.lastAck;
  assert(beforeAck, 'host state acknowledges guest input sequence');
  view.setSteer(1);
  for (let frame = 0; frame < 8; frame += 1) pair.guest.update(DT);
  assert(view.player.steering.x > beforeX + 0.05, 'guest prediction moves before the next snapshot');
  runController(pair, 0.8);
  assert(pair.guest.lastAck.inputSeq >= 1);
  assert(pair.host.lastInputSeq >= 1);
  assert(pair.host.guestSteer > 0.5);
  // Host-authoritative boost/fire; duplicate action ID does not double-fire.
  const hostGuest = pair.host.race.racerById.get('racer_1');
  hostGuest.ammo = 2;
  hostGuest.nitro.reset(1);
  const ammoBefore = hostGuest.ammo;
  pair.guest.handleLocalInput({ kind: 'action', boost: true, fire: true });
  // Deliver pending messages by advancing a little.
  runController(pair, 0.3);
  assert.equal(hostGuest.ammo, ammoBefore - 1, 'host consumes one ammo for the executed fire action');
  assert.equal(hostGuest.nitro.active, true, 'host validates and activates guest boost');
  assert(pair.host.lastActionId >= 1);
  assert.equal(pair.guest.lastAck.actionResult, 'ok');
  const actionId = pair.host.lastActionId;
  const duplicate = encodeInputPacket({
    matchId: pair.meta.matchId, roundId: pair.meta.roundId, epoch: pair.meta.epoch, inputSeq: pair.guest.inputSeq,
    actionId, steer: 0, fire: true, kind: 'action',
  });
  const ammoAfter = hostGuest.ammo;
  await pair.bus.guestEndpoint().sendInput(duplicate);
  pair.bus.pump(pair.getTime());
  assert.equal(hostGuest.ammo, ammoAfter, 'duplicate action IDs are ignored');
  // Stale steering sequence is ignored.
  const staleSteerSeq = pair.host.lastInputSeq;
  pair.host.handleInputPacket(encodeInputPacket({
    matchId: pair.meta.matchId, roundId: pair.meta.roundId, epoch: pair.meta.epoch,
    inputSeq: staleSteerSeq, steer: -1, kind: 'steer',
  }));
  assert.notEqual(pair.host.guestSteer, -1);
  // Events batch and reach the guest once; duplicates are dropped.
  const guestEventsBefore = pair.guest.pendingEvents.length;
  runController(pair, 0.5);
  assert(pair.guest.pendingEvents.length >= guestEventsBefore);
  const drained = pair.guest.drainEvents();
  assert(drained.some((event) => event.type === 'fire' || event.type === 'empty' || event.type === 'boost'));
  assert.equal(pair.guest.drainEvents().length, 0);
  const highestEventId = pair.guest.lastEventId;
  const replay = createEnvelope(PACKET.EVENTS, {
    matchId: pair.meta.matchId, roundId: pair.meta.roundId, epoch: pair.meta.epoch,
    seq: pair.guest.lastEventSeq + 1, cursor: highestEventId,
    events: drained.map((event) => ({ ...event })),
  });
  pair.guest.handleStatePacket(replay);
  assert.equal(pair.guest.pendingEvents.length, 0, 'replayed events are not applied twice');

  // Finish round 1 quickly from the host side, then verify next-round reset and lane rotation.
  pair.host.race.racers[0].distance = 594;
  runController(pair, 2, () => {});
  assert(pair.host.race.result, 'round finishes near the line');
  const info1 = pair.host.recordHostRound(pair.host.race.result);
  pair.advanceTime(50);
  pair.bus.pump(pair.getTime());
  assert.equal(info1.complete, false);
  assert.equal(pair.log.roundEnds.length, 1);
  assert.equal(pair.log.roundEnds[0].winsBySeat[pair.host.race.result.winnerId], 1);
  // No input leak across the round boundary.
  pair.advanceTime(ONLINE.roundIntermissionMs + 10);
  pair.bus.pump(pair.getTime());
  assert.equal(pair.host.readyForNextRound(), true);
  const next = pair.host.startNextRound();
  pair.advanceTime(50);
  pair.bus.pump(pair.getTime());
  assert.equal(next.meta.roundIndex, 1);
  assert.equal(pair.guestView.roundId, next.meta.roundId);
  assert.equal(pair.guestView.roundIndex, 1);
  assert.equal(pair.guestView.result, null);
  assert.equal(pair.guest.pendingEvents.length, 0);
  assert.equal(pair.guest.lastStateSeq, 0);
  assert.deepEqual(pair.guestView.racers.map((racer) => racer.steering.laneIndex()), [2, 0]);
  assert.equal(pair.host.race.racers.every((racer) => racer.health === 5 && racer.ammo === 0 && racer.nitro.charges === 0 && racer.distance === 0), true);
  runController(pair, 5.2);
  assert.equal(pair.host.race.countdown, 0);
  assert.equal(pair.guestView.countdown, 0);
  assert.equal(pair.guest.actionSeq, 0);
  assert.equal(pair.guestView.localInput, 0);
  assert.equal(pair.guestView.player.steering.input, 0);
  await pair.host.leave();
  await pair.guest.leave();
}

// Guest disconnect: stale host pause, checkpoint/resume countdown, no replay of old actions.
{
  const pair = await startPair();
  runController(pair, 5.2);
  const hostGuest = pair.host.race.racerById.get('racer_1');
  hostGuest.ammo = 1;
  pair.bus.setOffline('guest', true);
  const droppedBefore = pair.bus.stats.dropped;
  // This action is sent while offline and must never be replayed after reconnecting.
  pair.guestView.submitCommand({ racerId: 'racer_1', seq: 1, fire: true });
  runController(pair, 3.0);
  assert.equal(pair.host.hostPaused, true, 'host pauses after guest input goes stale');
  assert.equal(pair.log.hostStatus.includes('opponent-reconnecting'), true);
  const pausedTick = pair.host.race.matchTick;
  runController(pair, 0.5);
  assert.equal(pair.host.race.matchTick, pausedTick, 'simulation does not advance while paused');
  assert(pair.bus.stats.dropped > droppedBefore);
  pair.bus.setOffline('guest', false);
  // Guest returns; its heartbeat triggers RESYNC and a synchronized resume countdown.
  runController(pair, 0.4);
  assert.equal(pair.host.hostPaused, true);
  assert(pair.host.resumeAt !== null, 'host schedules resume after guest returns');
  assert.equal(pair.guestView.frozen, true);
  assert(pair.guestView.resumeAt !== null);
  assert(pair.guestView.countdown > 0);
  const resumeTick = pair.host.race.matchTick;
  runController(pair, 0.4);
  assert.equal(pair.host.race.matchTick, resumeTick, 'simulation stays paused through resume countdown');
  runController(pair, 1.2);
  assert.equal(pair.host.hostPaused, false);
  assert.equal(pair.guestView.frozen, false);
  assert.equal(pair.guestView.resumeAt, null);
  assert(pair.host.race.matchTick > resumeTick);
  runController(pair, 0.5);
  assert(pair.guestView.racers[0].distance > 0);
  assert.equal(hostGuest.ammo, 1, 'offline fire intent is dropped, not replayed after reconnect');
  await pair.host.leave();
  await pair.guest.leave();
}

// Host grace timeout aborts without wins; rematch uses a fresh match ID.
{
  const pair = await startPair({ matchId: '33333333-3333-4333-8333-333333333333' });
  runController(pair, 5.2);
  pair.bus.setOffline('guest', true);
  runController(pair, 13.0);
  assert(pair.host.matchFinished, 'host aborts after reconnect grace expires');
  assert(pair.log.hostAbort, 'host receives connection-lost result');
  assert.equal(pair.log.hostAbort.result.connectionLost, true);
  assert.deepEqual(pair.log.hostAbort.result.duelWins, { player: 0, bot: 0 });
  assert.equal(pair.host.awaitingNextRound, false);
  pair.bus.setOffline('guest', false);
  // Guest discovers host timeout locally and also reports connection lost with zero wins.
  pair.advanceTime(ONLINE.hostStaleMs + 500);
  pair.guest.update(DT);
  assert(pair.log.guestAbort, 'guest aborts after missing host state');
  assert.equal(pair.log.guestAbort.result.connectionLost, true);
  assert.equal(pair.guestView.result.connectionLost, true);
  assert.deepEqual(pair.guestView.result.duelWins, { player: 0, bot: 0 });
  // Rematch is refused after an aborted/disconnected match so neither player waits on an empty room.
  const oldMatchId = pair.host.matchId;
  assert.equal(pair.host.requestRematch(), false);
  assert.equal(pair.guest.requestRematch(), false);
  assert.equal(pair.host.matchId, oldMatchId);
  await pair.host.leave();
  await pair.guest.leave();
}

// Host disconnect: guest timeout yields connection-lost without awarding wins.
{
  const pair = await startPair();
  runController(pair, 5.2);
  pair.bus.setOffline('host', true);
  runController(pair, 8.0);
  assert(pair.log.guestAbort, 'guest aborts after host goes missing');
  assert.equal(pair.log.guestAbort.result.connectionLost, true);
  assert.deepEqual(pair.log.guestAbort.result.duelWins, { player: 0, bot: 0 });
  assert.equal(pair.guestView.result.connectionLost, true);
  assert.equal(pair.host.matchFinished, false);
  pair.bus.setOffline('host', false);
  await pair.guest.leave();
  await pair.host.leave();
}

// Message budget in an active mocked match with continuous steering changes and periodic actions.
{
  const pair = await startPair();
  runController(pair, 5.0);
  const startTime = pair.getTime();
  const beforeHost = { ...pair.host.stats };
  const beforeGuest = { ...pair.guest.stats };
  for (let frame = 0; frame < 60 * 8; frame += 1) {
    const target = Math.sin((frame / 60) * Math.PI * 2) * 0.8;
    pair.guestView.setSteer(Math.round(target * 10) / 10);
    if (frame % 90 === 45) pair.guestView.submitCommand({ racerId: 'racer_1', seq: frame + 1, fire: true });
    controllerStep(pair);
  }
  const elapsed = (pair.getTime() - startTime) / 1000;
  const statePackets = pair.host.stats.stateSent - beforeHost.stateSent;
  const eventPackets = pair.host.stats.eventPacketsSent - beforeHost.eventPacketsSent;
  const controlPackets = pair.host.stats.controlSent - beforeHost.controlSent;
  const inputPackets = pair.guest.stats.inputSent - beforeGuest.inputSent;
  const baseRate = ((statePackets + inputPackets) * 2) / elapsed;
  const totalRate = ((statePackets + inputPackets + eventPackets + controlPackets) * 2) / elapsed;
  assert(statePackets / elapsed >= 14.2 && statePackets / elapsed <= 15.8, `state cadence should stay about 15 Hz, got ${(statePackets / elapsed).toFixed(2)}`);
  assert(inputPackets / elapsed >= 12.5 && inputPackets / elapsed <= 15.8, `guest input cadence should stay within 15 Hz, got ${(inputPackets / elapsed).toFixed(2)}`);
  assert(eventPackets / elapsed <= 5.2, `event batches should stay within the reserved rate, got ${(eventPackets / elapsed).toFixed(2)}`);
  assert(baseRate <= 61, `base billed rate should stay within the 60/s profile, got ${baseRate.toFixed(2)}`);
  assert(totalRate <= 75, `total billed rate including events should stay within the free-tier budget, got ${totalRate.toFixed(2)}`);
  await pair.host.leave();
  await pair.guest.leave();
}

// Full Game-level integration over the memory transport, including round flow, rematch and reward isolation.
Bun.plugin({
  name: 'vendored-three',
  setup(build) {
    build.onResolve({ filter: /^three$/ }, () => ({ path: fileURLToPath(new URL('../vendor/three/three.module.min.js', import.meta.url)) }));
  },
});
const storage = new Map();
const noop = () => {};
const stub = (target = {}) => new Proxy(target, { get(object, key) { return key in object ? object[key] : noop; } });
const gradient = () => ({ addColorStop: noop });
const context = new Proxy({
  createRadialGradient: gradient,
  createLinearGradient: gradient,
  measureText: (text) => ({ width: String(text).length * 24 }),
}, { get(target, key) { return key in target ? target[key] : noop; } });
globalThis.window = {
  localStorage: { getItem: (key) => storage.get(key) ?? null, setItem: (key, value) => storage.set(key, value) },
  addEventListener: noop,
};
globalThis.document = {
  hidden: false,
  addEventListener: noop,
  createElement: () => ({ width: 256, height: 96, getContext: () => context }),
};
const THREE = await import('three');
const { Game } = await import('../src/game/game.js');

{
  let time = 0;
  const clockFn = () => time;
  const bus = new InMemoryDuelBus({ clock: clockFn });
  bus.latencyMs = 25;
  const hostClock = new ServerClock(clockFn);
  const guestClock = new ServerClock(clockFn);
  const hostOver = [];
  const guestOver = [];
  const hostHud = stub({
    showRaceOver: (result) => hostOver.push(result),
    updateRaceWarnings: noop,
  });
  const guestHud = stub({
    showRaceOver: (result) => guestOver.push(result),
    updateRaceWarnings: noop,
  });
  const hostGame = new Game({ scene: stub({ scene: new THREE.Scene() }), hud: hostHud, sfx: stub() });
  const guestGame = new Game({ scene: stub({ scene: new THREE.Scene() }), hud: guestHud, sfx: stub() });
  const hostProfileBefore = JSON.stringify({ wins: hostGame.profile.rivalsWins, medals: hostGame.profile.medals, unlocked: hostGame.profile.unlocked, objectives: hostGame.profile.objectivesCompleted });
  const guestProfileBefore = JSON.stringify({ wins: guestGame.profile.rivalsWins, medals: guestGame.profile.medals, unlocked: guestGame.profile.unlocked, objectives: guestGame.profile.objectivesCompleted });
  const roundViews = [];
  let hostController;
  let guestController;
  hostController = new HostDuelController({
    room: ROOM, self: { seat: 0, userId: 'user-0' }, seats: SEATS, clock: hostClock, transport: bus.hostEndpoint(),
    callbacks: {
      onHostRoundPrepared: ({ rematch } = {}) => { hostGame.startOnlineRound(hostController, { rematch }); },
      onAbort: (result) => { if (hostGame.online === hostController && hostGame.state === 'playing') hostGame.finishRace(result); },
    },
  });
  guestController = new GuestDuelController({
    room: ROOM, self: { seat: 1, userId: 'user-1' }, seats: SEATS, clock: guestClock, transport: bus.guestEndpoint(),
    callbacks: {
      onGuestRoundPrepared: (view, meta, info) => {
        roundViews.push({ roundId: meta.roundId, seed: meta.seed, lanes: view.racers.map((racer) => racer.steering.laneIndex()), matchId: meta.matchId });
        guestGame.startOnlineRound(guestController, { guest: true, rematch: info.rematch });
      },
      onRoundEnd: (packet) => { guestController.roundEndSeen = packet; },
      onAbort: (result) => { if (guestGame.online === guestController && guestGame.state === 'playing') guestGame.finishRace(result); },
    },
  });
  await hostController.init();
  await guestController.init();
  hostController.seats = SEATS;
  const setup = hostController.prepareMatch({ matchId: '44444444-4444-4444-8444-444444444444', seed: 2468 });
  const oldMatchId = hostController.matchId;
  hostGame.startOnlineRound(hostController, { meta: setup.meta });

  let frames = 0;
  let guestMovedPrediction = false;
  while (time < 90000 && frames < 60 * 80) {
    time += DT * 1000;
    bus.pump(time);
    if (frames === 320) {
      const beforeX = guestController.view.player.steering.x;
      guestGame.setSteer(0.7);
      for (let index = 0; index < 4; index += 1) {
        time += DT * 1000;
        guestGame.update(DT);
      }
      guestMovedPrediction = guestController.view.player.steering.x > beforeX + 0.02;
    }
    if (frames === 500) guestGame.fireRound();
    if (frames === 650) guestGame.activateBoost();
    if (frames % 150 === 0) guestGame.setSteer((frames / 150) % 2 ? -0.55 : 0.55);
    guestGame.update(DT);
    bus.pump(time);
    hostGame.update(DT);
    bus.pump(time);
    frames += 1;
    if (hostGame.state === 'over' && guestGame.state === 'over') break;
  }
  assert.equal(hostGame.state, 'over');
  assert.equal(guestGame.state, 'over');
  assert.equal(hostOver.length, 1);
  assert.equal(guestOver.length, 1);
  const hostResult = hostOver[0];
  const guestResult = guestOver[0];
  assert.equal(hostResult.online, true);
  assert.equal(guestResult.online, true);
  assert.equal(hostResult.position + guestResult.position, 3);
  assert.equal(hostResult.duelWins.player, guestResult.duelWins.bot);
  assert.equal(hostResult.duelWins.bot, guestResult.duelWins.player);
  assert.equal(hostResult.rounds, hostResult.duelWins.player + hostResult.duelWins.bot);
  assert.equal(Math.max(hostResult.duelWins.player, hostResult.duelWins.bot), 2);
  assert.equal(roundViews.length, hostResult.rounds);
  assert.deepEqual(roundViews[0].lanes, [0, 2]);
  if (roundViews.length > 1) {
    assert.deepEqual(roundViews[1].lanes, [2, 0]);
    assert.notEqual(roundViews[1].seed, roundViews[0].seed);
  }
  assert.equal(JSON.stringify({ wins: hostGame.profile.rivalsWins, medals: hostGame.profile.medals, unlocked: hostGame.profile.unlocked, objectives: hostGame.profile.objectivesCompleted }), hostProfileBefore, 'host online result must not alter offline rewards');
  assert.equal(JSON.stringify({ wins: guestGame.profile.rivalsWins, medals: guestGame.profile.medals, unlocked: guestGame.profile.unlocked, objectives: guestGame.profile.objectivesCompleted }), guestProfileBefore, 'guest online result must not alter offline rewards');
  assert(guestMovedPrediction, 'guest Game input responds before the next snapshot');

  // Guest requests a rematch; both clients get a fresh match ID and reset state.
  guestGame.restartCurrent();
  time += 60;
  bus.pump(time);
  hostGame.update(DT);
  time += 60;
  bus.pump(time);
  guestGame.update(DT);
  assert.notEqual(hostController.matchId, oldMatchId);
  assert.equal(hostController.matchId, guestController.matchId);
  assert.equal(hostGame.state, 'playing');
  assert.equal(guestGame.state, 'playing');
  assert.equal(hostController.series.rounds.length, 0);
  assert.equal(guestController.winsBySeat.racer_0, 0);
  assert.deepEqual(roundViews[roundViews.length - 1].lanes, [0, 2]);
  assert.equal(guestController.view.result, null);
  assert.equal(hostGame.race.racers.every((racer) => racer.health === 5 && racer.ammo === 0 && racer.nitro.charges === 0 && racer.distance === 0), true);
  assert.equal(guestController.pendingEvents.length, 0);

  // Guest rendering must draw the non-local seat (racer_0) as the rival car, never the local seat again.
  const guestView = guestController.view;
  const hostFacade = guestView.racerById.get('racer_0');
  const previousHostDistance = hostFacade.distance;
  const previousHostX = hostFacade.steering.x;
  hostFacade.distance = guestView.player.distance + 5;
  hostFacade.steering.x = -2.35;
  guestGame.raceScene.sync(guestView, guestGame.car);
  assert.equal(guestGame.raceScene.bots[0].visible, true, 'guest should render the host rival ahead');
  assert(Math.abs(guestGame.raceScene.bots[0].position.x - (-2.35)) < 1e-6, 'guest rival car uses the host seat lateral position');
  assert(Math.abs(guestGame.raceScene.bots[0].position.z - (-5)) < 1e-6, 'guest rival car sits 5 m ahead of the local car');
  hostFacade.distance = previousHostDistance;
  hostFacade.steering.x = previousHostX;
  guestGame.raceScene.sync(guestView, guestGame.car);

  // Host forfeit/disconnect ends the rematch cleanly without wins.
  await hostController.leave('left');
  time += 80;
  bus.pump(time);
  guestGame.update(DT);
  assert.equal(guestGame.state, 'over');
  assert.equal(guestOver[guestOver.length - 1].connectionLost, true);
  assert.deepEqual(guestOver[guestOver.length - 1].duelWins, { player: 0, bot: 0 });
  await hostGame.leaveOnline();
  await guestController.leave('left');
}

console.log('Passed online Duel engine, protocol/interpolation, private room transport, reconnection, timeout/abort, message budget, rematch and Game integration checks.');
