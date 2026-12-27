import { ONLINE, RACE } from '../core/config.js';
import { clamp } from '../core/utils.js';
import { DuelSeries, buildOnlineMatchResult } from '../game/race/duel.js';
import { ServerClock } from './clock.js';
import {
  PACKET, WIRE_VERSION, createEnvelope, encodeEventsPacket, encodeInputPacket, encodeKeyframePacket,
  encodeMatchEndPacket, encodeRoundEndPacket, encodeStatePacket, validatePacket,
} from './protocol.js';
import { RemoteRaceView } from './remote-view.js';

function uuid() {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
  const bytes = new Uint8Array(16);
  if (globalThis.crypto?.getRandomValues) globalThis.crypto.getRandomValues(bytes);
  else for (let index = 0; index < 16; index += 1) bytes[index] = Math.floor(Math.random() * 256);
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

export function createConnectionLostResult(seats, localSeatId, summary = null) {
  const seatList = seats?.length ? seats : [{ id: 'racer_0', name: 'Host', slot: 0 }, { id: 'racer_1', name: 'Guest', slot: 1 }];
  const local = seatList.find((seat) => seat.id === localSeatId) ?? seatList[0];
  const other = seatList.find((seat) => seat.id !== local.id) ?? seatList[1] ?? local;
  const wins = summary?.winsBySeat ?? { [local.id]: 0, [other.id]: 0 };
  return {
    mode: 'duel', format: 'duel', timed: false, online: true, connectionLost: true,
    reason: 'connection-lost', position: 0, total: 2, time: 0, distance: 0,
    health: 0, maxHealth: RACE.health, hits: 0, knockouts: 0, coins: 0,
    duelWins: { player: wins[local.id] ?? 0, bot: wins[other.id] ?? 0 },
    winsBySeat: wins, rounds: summary?.rounds ?? 0, roundDistance: RACE.duelDistance,
    seed: summary?.seed ?? 0,
    standings: [
      { id: local.id, name: local.name, isPlayer: true, status: 'eliminated', distance: 0, time: null, wins: wins[local.id] ?? 0 },
      { id: other.id, name: other.name, isPlayer: false, status: 'eliminated', distance: 0, time: null, wins: wins[other.id] ?? 0 },
    ],
  };
}

export class HostDuelController {
  constructor({
    room, self, seats, clock = new ServerClock(), transport, service = null, callbacks = {},
  }) {
    this.role = 'host';
    this.room = room;
    this.self = self;
    this.seats = seats;
    this.localSeatId = seats[0].id;
    this.clock = clock;
    this.transport = transport;
    this.service = service;
    this.callbacks = callbacks;
    this.stateTopic = `duel:${room.id}:state`;
    this.inputTopic = `duel:${room.id}:input:1`;
    this.series = null;
    this.race = null;
    this.roundMeta = null;
    this.roundDistance = RACE.duelDistance;
    this.matchId = null;
    this.epoch = 0;
    this.roundAcked = false;
    this.hostPaused = false;
    this.pausedAt = 0;
    this.resumeAt = null;
    this.startedStepping = false;
    this.matchFinished = false;
    this.matchSummary = null;
    this.aborted = false;
    this.awaitingNextRound = false;
    this.nextRoundReadyAt = 0;
    this.stateSeq = 0;
    this.eventSeq = 0;
    this.networkTimer = 0;
    this.keyframeCounter = 0;
    this.pendingEvents = [];
    this.keyframeEvery = Math.max(1, Math.round(ONLINE.keyframeIntervalMs / ONLINE.networkIntervalMs));
    this.lastGuestInputAt = 0;
    this.lastInputSeq = 0;
    this.lastActionId = 0;
    this.lastActionResult = null;
    this.guestSteer = 0;
    this.leaseRenewedAt = 0;
    this.stats = { stateSent: 0, eventPacketsSent: 0, controlSent: 0, bytesSent: 0, inputReceived: 0 };
    this.closed = false;
  }

  get guestSeatId() {
    return this.seats[1].id;
  }

  getGameRace() {
    return this.race;
  }

  getDuelChip() {
    if (!this.series) return null;
    const wins = this.series.wins;
    return {
      round: this.series.rounds.length + (this.race?.result ? 0 : 1),
      winsPlayer: wins.player,
      winsBot: wins.bot,
      winsNeeded: this.series.winsNeeded,
    };
  }

  async init() {
    await this.transport.open({
      stateTopic: this.stateTopic,
      inputTopic: this.inputTopic,
      canSendState: true,
      onState: () => { },
      onInput: (packet) => this.handleInputPacket(packet),
      onPresence: (state) => this.callbacks.onPresence?.(state),
      onStatus: (status) => this.callbacks.onStatus?.(status),
    });
  }

  sendStatePacket(packet) {
    if (this.closed) return;
    this.stats.stateSent += 1;
    try {
      this.stats.bytesSent += JSON.stringify(packet).length;
    } catch { }
    this.transport.sendState(packet).catch(() => { });
  }

  sendControlPacket(packet) {
    if (this.closed) return;
    this.stats.controlSent += 1;
    try {
      this.stats.bytesSent += JSON.stringify(packet).length;
    } catch { }
    this.transport.sendState(packet).catch(() => { });
  }

  persistRoom(patch) {
    if (!this.service?.updateRoom) return;
    Promise.resolve(this.service.updateRoom(this.room.id, patch)).catch(() => { });
  }

  prepareMatch({ rematch = false, matchId = null, seed = null, roundDistance = null } = {}) {
    if (roundDistance !== null && roundDistance !== undefined && Number.isFinite(Number(roundDistance))) {
      this.roundDistance = clamp(Math.round(Number(roundDistance)), ONLINE.minDuelDistance, ONLINE.maxDuelDistance);
    }
    this.matchId = matchId ?? uuid();
    this.epoch = rematch ? this.epoch + 1 : 1;
    this.matchFinished = false;
    this.matchSummary = null;
    this.aborted = false;
    this.awaitingNextRound = false;
    this.series = new DuelSeries({
      seed: seed ?? Math.floor(Math.random() * 0x100000000),
      seats: this.seats,
      localSeatId: this.localSeatId,
      roundDistance: this.roundDistance,
    });
    const setup = this.prepareNextRound();
    this.persistRoom({
      phase: 'playing', match_id: this.matchId, round_index: 0,
      seed: this.roundMeta.seed, start_at: new Date(this.roundMeta.startAt).toISOString(), final_result: null,
    });
    return setup;
  }

  prepareNextRound() {
    const index = this.series.rounds.length;
    const lanes = this.series.lanePair(index);
    this.race = this.series.createRound();
    const roundId = `${this.matchId}:r${index}:${this.epoch}`;
    const startAt = this.clock.now() + ONLINE.startLeadMs + RACE.countdown * 1000;
    this.roundMeta = {
      matchId: this.matchId,
      roundId,
      epoch: this.epoch,
      roundIndex: index,
      seed: this.race.seed,
      roundDistance: this.roundDistance,
      startAt,
      seats: this.seats.map((seat, seatIndex) => ({ ...seat, startLane: lanes[seatIndex] })),
      winsNeeded: this.series.winsNeeded,
      series: { winsBySeat: this.series.winsBySeat(), winsNeeded: this.series.winsNeeded, roundIndex: index },
    };
    this.roundAcked = false;
    this.startedStepping = false;
    this.hostPaused = false;
    this.pausedAt = 0;
    this.resumeAt = null;
    this.matchFinished = false;
    this.awaitingNextRound = false;
    this.stateSeq = 0;
    this.eventSeq = 0;
    this.networkTimer = 0;
    this.keyframeCounter = 0;
    this.pendingEvents.length = 0;
    this.lastGuestInputAt = this.clock.now();
    this.lastInputSeq = 0;
    this.lastActionId = 0;
    this.lastActionResult = null;
    this.guestSteer = 0;
    const packet = createEnvelope(PACKET.ROUND_PREPARE, { ...this.roundMeta, seq: 0 });
    this.sendControlPacket(packet);
    return { race: this.race, meta: this.roundMeta };
  }

  renewLeaseIfDue(now, force = false) {
    if (!this.service?.renewLease) return;
    if (!force && now - this.leaseRenewedAt < ONLINE.hostLeaseRenewMs) return;
    this.leaseRenewedAt = now;
    Promise.resolve(this.service.renewLease(this.room.id)).catch(() => { });
  }

  handleInputPacket(packet) {
    const now = this.clock.now();
    if (!packet || packet.v !== WIRE_VERSION) return;
    if (packet.type === PACKET.ROUND_ACK) {
      if (packet.matchId !== this.matchId || packet.roundId !== this.roundMeta?.roundId || packet.epoch !== this.epoch) return;
      this.roundAcked = true;
      this.lastGuestInputAt = now;
      const countdownStart = this.roundMeta.startAt - RACE.countdown * 1000;
      if (now > countdownStart - 200) {
        this.roundMeta.startAt = now + 250 + RACE.countdown * 1000;
        this.persistRoom({ phase: 'playing', start_at: new Date(this.roundMeta.startAt).toISOString() });
      }
      this.sendControlPacket(createEnvelope(PACKET.ROUND_START, {
        matchId: this.matchId, roundId: this.roundMeta.roundId, epoch: this.epoch, seq: 0, startAt: this.roundMeta.startAt,
      }));
      this.stateSeq = 0;
      this.sendStatePacketNow(this.race, { forceKeyframe: false });
      return;
    }
    if (packet.type === PACKET.REMATCH_REQUEST) {
      if (packet.matchId && packet.matchId !== this.matchId) return;
      if (this.matchFinished || this.series?.complete) {
        const setup = this.prepareMatch({ rematch: true });
        this.callbacks.onHostRoundPrepared?.({ ...setup, rematch: true });
      }
      return;
    }
    if (packet.type !== PACKET.INPUT) return;
    if (packet.matchId !== this.matchId || packet.roundId !== this.roundMeta?.roundId || packet.epoch !== this.epoch) return;
    this.stats.inputReceived += 1;
    if (packet.kind === 'leave') {
      this.abortHost('opponent-left');
      return;
    }
    this.lastGuestInputAt = now;
    if (this.hostPaused && this.resumeAt === null) {
      this.scheduleResume();
      return;
    }
    if (this.hostPaused || !this.race || this.race.result) return;
    if (packet.kind === 'steer' || packet.kind === 'heartbeat') {
      const seq = Number(packet.inputSeq) || 0;
      if (seq <= this.lastInputSeq && packet.kind === 'steer') {
        return;
      }
      if (seq > this.lastInputSeq) this.lastInputSeq = seq;
      if (packet.steer !== undefined) {
        this.guestSteer = clamp(Number(packet.steer) || 0, -ONLINE.maxSteer, ONLINE.maxSteer);
        this.race.submitCommand({ racerId: this.guestSeatId, steer: this.guestSteer });
      }
      return;
    }
    if (packet.kind === 'action') {
      const actionId = Number(packet.actionId) || 0;
      if (actionId <= this.lastActionId) return;
      this.lastActionId = actionId;
      const steerSeq = Number(packet.inputSeq) || 0;
      if (packet.steer !== undefined && steerSeq > this.lastInputSeq) {
        this.lastInputSeq = steerSeq;
        this.guestSteer = clamp(Number(packet.steer) || 0, -ONLINE.maxSteer, ONLINE.maxSteer);
        this.race.submitCommand({ racerId: this.guestSeatId, steer: this.guestSteer });
      }
      const executed = this.race.submitCommand({
        racerId: this.guestSeatId, seq: actionId,
        boost: Boolean(packet.boost), fire: Boolean(packet.fire),
      });
      this.lastActionResult = executed ? 'ok' : 'rejected';
    }
  }

  handleBackground() {
    if (this.closed || this.matchFinished || !this.race || this.race.result) return;
    if (!this.hostPaused) this.pauseHost();
  }

  hostCanStep() {
    if (this.closed || this.matchFinished || !this.race || this.race.result) return false;
    const now = this.clock.now();
    this.renewLeaseIfDue(now);
    if (this.hostPaused) {
      if (this.resumeAt !== null && now >= this.resumeAt) {
        this.hostPaused = false;
        this.resumeAt = null;
        this.startedStepping = true;
        this.lastGuestInputAt = now;
        this.callbacks.onStatus?.('connected');
        return true;
      }
      if (this.pausedAt && now - this.pausedAt > ONLINE.reconnectGraceMs) {
        this.abortHost('connection-lost');
      }
      return false;
    }
    if (!this.roundAcked) return false;
    const startSteppingAt = this.roundMeta.startAt - RACE.countdown * 1000;
    if (now < startSteppingAt) return false;
    if (!this.startedStepping) {
      this.startedStepping = true;
      this.race.countdown = clamp((this.roundMeta.startAt - now) / 1000, 0, RACE.countdown);
    }
    if (now - this.lastGuestInputAt > ONLINE.staleInputMs) {
      this.pauseHost();
      return false;
    }
    return true;
  }

  pauseHost() {
    if (this.hostPaused) return;
    this.hostPaused = true;
    this.pausedAt = this.clock.now();
    this.resumeAt = null;
    this.guestSteer = 0;
    if (this.race) this.race.submitCommand({ racerId: this.guestSeatId, steer: 0 });
    this.callbacks.onStatus?.('opponent-reconnecting');
    this.callbacks.onToast?.('OPPONENT RECONNECTING', 'pink');
    this.sendStatePacketNow(this.race, { phase: 'paused' });
  }

  scheduleResume() {
    const now = this.clock.now();
    this.resumeAt = now + ONLINE.resumeLeadMs;
    this.lastGuestInputAt = now;
    this.guestSteer = 0;
    if (this.race) this.race.submitCommand({ racerId: this.guestSeatId, steer: 0 });
    this.sendResync();
    this.callbacks.onStatus?.('resuming');
  }

  sendResync() {
    if (!this.race) return;
    const keyframe = encodeStatePacket(this.race, {
      matchId: this.matchId, roundId: this.roundMeta.roundId, epoch: this.epoch,
      seq: ++this.stateSeq, ack: this.ackPayload(), series: this.seriesPayload(),
      keyframe: true, sentAt: this.clock.now(), phase: 'resuming',
    });
    const packet = createEnvelope(PACKET.RESYNC, {
      matchId: this.matchId, roundId: this.roundMeta.roundId, epoch: this.epoch,
      seq: 0, resumeAt: this.resumeAt, keyframe, sentAt: this.clock.now(),
    });
    this.sendControlPacket(packet);
  }

  seriesPayload() {
    if (!this.series) return null;
    return {
      roundIndex: this.series.rounds.length,
      winsBySeat: this.series.winsBySeat(),
      winsNeeded: this.series.winsNeeded,
      complete: this.series.complete,
    };
  }

  ackPayload() {
    return {
      inputSeq: this.lastInputSeq,
      actionId: this.lastActionId,
      actionResult: this.lastActionResult,
    };
  }

  takePendingEvents() {
    return this.pendingEvents.splice(0);
  }

  sendStatePacketNow(race, { keyframe = false, phase = null, events = null } = {}) {
    if (!race || !this.roundMeta) return;
    const now = this.clock.now();
    const meta = {
      matchId: this.matchId, roundId: this.roundMeta.roundId, epoch: this.epoch,
      seq: ++this.stateSeq, ack: this.ackPayload(), series: this.seriesPayload(),
      sentAt: now, phase: phase ?? (this.hostPaused ? 'paused' : 'playing'),
      events: events?.length ? events : null,
    };
    const packet = keyframe
      ? encodeKeyframePacket(race, meta)
      : encodeStatePacket(race, meta);
    this.sendStatePacket(packet);
  }

  sendEvents(events, race = this.race) {
    if (!events?.length || !race || !this.roundMeta) return;
    let offset = 0;
    while (offset < events.length) {
      const chunk = events.slice(offset, offset + ONLINE.maxEventsPerPacket);
      offset += chunk.length;
      const packet = encodeEventsPacket(chunk, {
        matchId: this.matchId, roundId: this.roundMeta.roundId, epoch: this.epoch,
        seq: ++this.eventSeq, cursor: events[events.length - 1]?.eventId ?? 0,
      });
      this.stats.eventPacketsSent += 1;
      try {
        this.stats.bytesSent += JSON.stringify(packet).length;
      } catch { }
      this.transport.sendState(packet).catch(() => { });
    }
  }

  flushPendingEvents(race = this.race) {
    if (!this.pendingEvents.length || !race) return;
    this.sendEvents(this.takePendingEvents(), race);
  }

  hostTick(race, dt, events = []) {
    if (this.closed || !race || !this.roundMeta) return;
    const now = this.clock.now();
    this.renewLeaseIfDue(now);
    if (events.length) this.pendingEvents.push(...events);
    if (this.matchFinished) return;
    if (this.hostPaused) {
      this.networkTimer += dt;
      if (this.networkTimer >= 0.5) {
        this.networkTimer = 0;
        this.sendStatePacketNow(race, {
          phase: this.resumeAt !== null ? 'resuming' : 'paused',
          events: this.takePendingEvents(),
        });
      }
      return;
    }
    this.networkTimer += dt;
    const interval = ONLINE.networkIntervalMs / 1000;
    const epsilon = ONLINE.networkTimerEpsilonMs / 1000;
    if (this.networkTimer >= interval - epsilon && this.roundAcked) {
      this.networkTimer = Math.max(0, this.networkTimer - interval);
      const keyframe = this.keyframeCounter > 0 && this.keyframeCounter % this.keyframeEvery === 0;
      this.keyframeCounter += 1;
      this.sendStatePacketNow(race, { keyframe, events: this.takePendingEvents() });
    }
  }

  recordHostRound(result) {
    this.flushPendingEvents(this.race);
    const info = this.series.recordRound(result);
    this.startedStepping = false;
    this.roundMeta = { ...this.roundMeta };
    const roundResult = {
      seed: result.seed, reason: result.reason, time: result.time, winnerId: result.winnerId,
      winnerSeat: result.winnerSeat, winnerName: result.winnerName,
      roundRacers: result.roundRacers ?? [],
    };
    const summary = info.complete ? this.series.buildSummary() : null;
    const packet = encodeRoundEndPacket({
      matchId: this.matchId, roundId: this.roundMeta.roundId, epoch: this.epoch,
      seq: ++this.eventSeq, roundResult, winnerId: info.winnerId,
      winsBySeat: info.winsBySeat, winsNeeded: this.series.winsNeeded, complete: info.complete, summary,
    });
    this.stats.controlSent += 1;
    this.transport.sendState(packet).catch(() => { });
    if (info.complete) {
      this.matchFinished = true;
      this.matchSummary = summary;
      const matchPacket = encodeMatchEndPacket({ matchId: this.matchId, epoch: this.epoch, seq: ++this.eventSeq, summary });
      this.stats.controlSent += 1;
      this.transport.sendState(matchPacket).catch(() => { });
      this.persistRoom({ phase: 'finished', final_result: summary });
    } else {
      this.awaitingNextRound = true;
      this.nextRoundReadyAt = this.clock.now() + ONLINE.roundIntermissionMs;
      this.persistRoom({ phase: 'round_end', round_index: this.series.rounds.length });
    }
    return { ...info, summary };
  }

  readyForNextRound() {
    return this.awaitingNextRound && this.clock.now() >= this.nextRoundReadyAt;
  }

  startNextRound() {
    if (!this.awaitingNextRound) return null;
    this.awaitingNextRound = false;
    const setup = this.prepareNextRound();
    this.persistRoom({
      phase: 'playing', round_index: this.roundMeta.roundIndex,
      seed: this.roundMeta.seed, start_at: new Date(this.roundMeta.startAt).toISOString(),
    });
    return setup;
  }

  requestRematch() {
    if (this.role !== 'host') return false;
    if (!this.matchFinished || this.aborted) return false;
    const setup = this.prepareMatch({ rematch: true });
    this.callbacks.onHostRoundPrepared?.({ ...setup, rematch: true });
    return true;
  }

  buildHostResult() {
    return this.series.buildResult(this.localSeatId);
  }

  abortHost(reason = 'connection-lost') {
    if (this.closed) return;
    const summary = this.matchSummary;
    const result = createConnectionLostResult(this.seats, this.localSeatId, summary);
    result.reason = reason;
    this.matchFinished = true;
    this.aborted = true;
    this.hostPaused = false;
    this.awaitingNextRound = false;
    this.stats.controlSent += 1;
    const packet = createEnvelope(PACKET.ABORT, {
      matchId: this.matchId, roundId: this.roundMeta?.roundId ?? null, epoch: this.epoch,
      seq: ++this.eventSeq, reason,
    });
    this.lastAbortPromise = this.transport.sendState(packet).catch(() => { });
    this.persistRoom({ phase: 'aborted', final_result: { reason, aborted: true } });
    this.callbacks.onAbort?.(result, reason);
    return result;
  }

  async leave(reason = 'left') {
    if (this.closed) return;
    if (this.matchId && !this.matchFinished) {
      this.abortHost(reason);
      try {
        await this.lastAbortPromise;
      } catch { }
    }
    this.closed = true;
    try {
      await this.transport.close();
    } catch { }
    if (this.service?.leaveRoom) Promise.resolve(this.service.leaveRoom(this.room.id)).catch(() => { });
  }
}

export class GuestDuelController {
  constructor({
    room, self, seats, clock = new ServerClock(), transport, service = null, callbacks = {},
  }) {
    this.role = 'guest';
    this.room = room;
    this.self = self;
    this.seats = seats;
    this.localSeatId = seats[1].id;
    this.clock = clock;
    this.transport = transport;
    this.service = service;
    this.callbacks = callbacks;
    this.stateTopic = `duel:${room.id}:state`;
    this.inputTopic = `duel:${room.id}:input:1`;
    this.matchId = null;
    this.roundId = null;
    this.epoch = null;
    this.roundIndex = 0;
    this.series = null;
    this.winsBySeat = {};
    this.winsNeeded = RACE.duelWinsNeeded;
    this.roundEnded = false;
    this.matchFinished = false;
    this.matchSummary = null;
    this.view = null;
    this.lastStateSeq = 0;
    this.lastEventSeq = 0;
    this.lastEventId = 0;
    this.eventPacketSeq = 0;
    this.pendingEvents = [];
    this.inputSeq = 0;
    this.actionSeq = 0;
    this.pendingSteer = 0;
    this.lastSentSteer = null;
    this.lastSteerSentAt = -Infinity;
    this.lastInputSentAt = -Infinity;
    this.lastStateAt = 0;
    this.reconnecting = false;
    this.aborted = false;
    this.closed = false;
    this.stats = { stateSent: 0, eventPacketsSent: 0, inputSent: 0, controlSent: 0, bytesSent: 0, stateReceived: 0, eventsReceived: 0 };
  }

  getGameRace() {
    return this.view;
  }

  getDuelChip() {
    const other = this.seats.find((seat) => seat.id !== this.localSeatId);
    const localWins = this.winsBySeat[this.localSeatId] ?? 0;
    const otherWins = this.winsBySeat[other?.id] ?? 0;
    return {
      round: this.roundIndex + 1,
      winsPlayer: localWins,
      winsBot: otherWins,
      winsNeeded: this.winsNeeded,
    };
  }

  async init() {
    await this.transport.open({
      stateTopic: this.stateTopic,
      inputTopic: this.inputTopic,
      canSendState: false,
      onState: (packet) => this.handleStatePacket(packet),
      onInput: () => { },
      onPresence: (state) => this.callbacks.onPresence?.(state),
      onStatus: (status) => {
        if (status === 'disconnected' || status === 'channel-error' || status === 'timed-out') this.markReconnecting();
        this.callbacks.onStatus?.(status);
      },
    });
  }

  sendInput(packet) {
    if (this.closed) return;
    this.stats.inputSent += 1;
    try {
      this.stats.bytesSent += JSON.stringify(packet).length;
    } catch { }
    this.transport.sendInput(packet).catch(() => { });
  }

  handleStatePacket(packet) {
    if (!packet || packet.v !== WIRE_VERSION) return;
    if (this.closed) return;
    if (packet.type === PACKET.ROUND_PREPARE) {
      this.handleRoundPrepare(packet);
      return;
    }
    if (packet.type === PACKET.ROUND_START) {
      const valid = validatePacket(packet, { matchId: this.matchId, roundId: this.roundId, epoch: this.epoch });
      if (!valid.ok || !this.view) return;
      this.view.startAt = Number(packet.startAt) || this.view.startAt;
      this.view.meta.startAt = this.view.startAt;
      this.view.clearResume();
      this.lastStateAt = this.clock.now();
      this.clearReconnecting();
      return;
    }
    if (packet.type === PACKET.RESYNC) {
      const valid = validatePacket(packet, { matchId: this.matchId, roundId: this.roundId, epoch: this.epoch });
      if (!valid.ok || !this.view) return;
      const keyframe = packet.keyframe;
      if (keyframe && validatePacket(keyframe, { matchId: this.matchId, epoch: this.epoch }).ok) {
        this.applyStatePayload(keyframe, { keyframe: true });
      }
      this.lastStateAt = this.clock.now();
      this.pendingSteer = 0;
      this.lastSentSteer = 0;
      this.view.localInput = 0;
      this.view.player.steering.setInput(0);
      this.view.setResume(Number(packet.resumeAt) || this.clock.now() + ONLINE.resumeLeadMs, true);
      this.callbacks.onStatus?.('resuming');
      return;
    }
    if (this.matchFinished && packet.type !== PACKET.ROUND_PREPARE && packet.type !== PACKET.ABORT) return;
    if (packet.type === PACKET.STATE) {
      const valid = validatePacket(packet, { matchId: this.matchId, roundId: this.roundId, epoch: this.epoch });
      if (!valid.ok) {
        this.stats.staleRejected = (this.stats.staleRejected ?? 0) + 1;
        return;
      }
      if (Number(packet.seq) <= this.lastStateSeq) {
        this.stats.staleRejected = (this.stats.staleRejected ?? 0) + 1;
        return;
      }
      this.applyStatePayload(packet, { keyframe: false });
      return;
    }
    if (packet.type === PACKET.KEYFRAME) {
      const valid = validatePacket(packet, { matchId: this.matchId, roundId: this.roundId, epoch: this.epoch });
      if (!valid.ok) {
        this.stats.staleRejected = (this.stats.staleRejected ?? 0) + 1;
        return;
      }
      const keyframe = packet.keyframe;
      if (!keyframe || !validatePacket(keyframe, { matchId: this.matchId, roundId: this.roundId, epoch: this.epoch }).ok) return;
      if (Number(packet.seq) <= this.lastStateSeq) return;
      this.applyStatePayload(keyframe, { keyframe: true, seq: packet.seq });
      return;
    }
    if (packet.type === PACKET.EVENTS) {
      const valid = validatePacket(packet, { matchId: this.matchId, roundId: this.roundId, epoch: this.epoch });
      if (!valid.ok) return;
      if (Number(packet.seq) <= this.lastEventSeq) return;
      this.lastEventSeq = Number(packet.seq);
      this.stats.eventPacketsSent = (this.stats.eventPacketsSent ?? 0) + 1;
      this.ingestEvents(packet.events);
      return;
    }
    if (packet.type === PACKET.ROUND_END) {
      const valid = validatePacket(packet, { matchId: this.matchId, roundId: this.roundId, epoch: this.epoch });
      if (!valid.ok) return;
      this.winsBySeat = packet.winsBySeat ?? this.winsBySeat;
      this.winsNeeded = packet.winsNeeded ?? this.winsNeeded;
      this.roundEnded = true;
      if (this.view) this.view.roundResult = packet.roundResult ?? null;
      this.callbacks.onRoundEnd?.(packet);
      return;
    }
    if (packet.type === PACKET.MATCH_END) {
      const valid = validatePacket(packet, { matchId: this.matchId, epoch: this.epoch });
      if (!valid.ok) return;
      this.matchFinished = true;
      this.matchSummary = packet.summary;
      this.winsBySeat = packet.summary?.winsBySeat ?? this.winsBySeat;
      if (this.view) {
        const result = buildOnlineMatchResult(packet.summary, this.localSeatId);
        this.view.setResult(result);
      }
      this.callbacks.onMatchEnd?.(this.view?.result ?? null, packet.summary);
      return;
    }
    if (packet.type === PACKET.ABORT) {
      if (packet.matchId && packet.matchId !== this.matchId) return;
      const result = createConnectionLostResult(this.seats, this.localSeatId, this.matchSummary ?? { winsBySeat: this.winsBySeat, rounds: this.roundIndex });
      result.reason = packet.reason ?? 'connection-lost';
      this.matchFinished = true;
      this.aborted = true;
      if (this.view) this.view.setResult(result);
      else this.callbacks.onAbort?.(result, result.reason);
      return;
    }
  }

  ingestEvents(events) {
    for (const event of events ?? []) {
      if (!event || Number(event.eventId) <= this.lastEventId) continue;
      this.lastEventId = Number(event.eventId);
      this.pendingEvents.push(event);
      this.stats.eventsReceived += 1;
    }
  }

  applyStatePayload(packet, { keyframe = false, seq = null } = {}) {
    if (!this.view) return;
    this.lastStateSeq = Math.max(this.lastStateSeq, Number(seq ?? packet.seq) || 0);
    this.lastStateAt = this.clock.now();
    this.view.applySnapshot(packet, { keyframe });
    if (packet.events?.length) this.ingestEvents(packet.events);
    if (packet.phase) {
      const previousPhase = this.view.phase;
      this.view.phase = packet.phase;
      if (packet.phase === 'paused') this.callbacks.onStatus?.('host-paused');
      else if (packet.phase === 'resuming') this.callbacks.onStatus?.('resuming');
      else if (previousPhase === 'paused' || previousPhase === 'resuming') this.callbacks.onStatus?.('connected');
    }
    if (packet.series) {
      this.winsBySeat = packet.series.winsBySeat ?? this.winsBySeat;
      this.winsNeeded = packet.series.winsNeeded ?? this.winsNeeded;
    }
    if (packet.ack) {
      this.lastAck = packet.ack;
      this.view.lastAck = packet.ack;
    }
    this.clearReconnecting();
  }

  handleRoundPrepare(packet) {
    if (!packet.matchId || !packet.roundId || !Array.isArray(packet.seats)) return;
    if (packet.roundId === this.roundId && this.view && !this.matchFinished) return;
    const previousMatchId = this.matchId;
    const newMatch = previousMatchId !== null && previousMatchId !== packet.matchId;
    this.matchId = packet.matchId;
    this.roundId = packet.roundId;
    this.epoch = packet.epoch ?? 0;
    this.roundIndex = packet.roundIndex ?? 0;
    this.winsNeeded = packet.winsNeeded ?? RACE.duelWinsNeeded;
    this.winsBySeat = packet.series?.winsBySeat ?? packet.winsBySeat ?? { [this.seats[0].id]: 0, [this.seats[1].id]: 0 };
    this.lastStateSeq = 0;
    this.lastEventSeq = 0;
    this.lastEventId = 0;
    this.eventPacketSeq = 0;
    this.pendingEvents = [];
    this.inputSeq = 0;
    this.actionSeq = 0;
    this.pendingSteer = 0;
    this.lastSentSteer = null;
    this.lastSteerSentAt = -Infinity;
    this.lastInputSentAt = -Infinity;
    this.lastAck = null;
    this.roundEnded = false;
    this.matchFinished = false;
    this.matchSummary = null;
    this.aborted = false;
    this.reconnecting = false;
    this.lastStateAt = this.clock.now();
    const meta = {
      matchId: this.matchId, roundId: this.roundId, epoch: this.epoch, roundIndex: this.roundIndex,
      seed: packet.seed >>> 0, roundDistance: packet.roundDistance ?? RACE.duelDistance,
      startAt: packet.startAt ?? null, seats: packet.seats,
      winsNeeded: this.winsNeeded,
      series: { winsBySeat: this.winsBySeat, winsNeeded: this.winsNeeded, roundIndex: this.roundIndex },
    };
    this.view = new RemoteRaceView({
      meta, clock: this.clock, localSeatId: this.localSeatId,
      onInput: (input) => this.handleLocalInput(input),
    });
    this.view.winsBySeat = this.winsBySeat;
    this.stats.controlSent += 1;
    const ack = createEnvelope(PACKET.ROUND_ACK, {
      matchId: this.matchId, roundId: this.roundId, epoch: this.epoch, seq: 0,
    });
    this.sendInput(ack);
    this.series = meta.series;
    this.callbacks.onGuestRoundPrepared?.(this.view, meta, {
      newMatch: this.roundIndex === 0 && (newMatch || previousMatchId === null),
      rematch: newMatch,
    });
  }

  handleLocalInput(input) {
    if (this.closed || this.matchFinished || this.roundEnded || !this.view) return;
    const now = this.clock.now();
    if (input.kind === 'steer') {
      this.pendingSteer = clamp(Number(input.steer) || 0, -ONLINE.maxSteer, ONLINE.maxSteer);
      const steerInterval = Math.max(16, ONLINE.networkIntervalMs - ONLINE.inputSendLeadMs);
      if (this.lastSentSteer === null || now - this.lastSteerSentAt >= steerInterval) {
        this.flushSteer(now, false);
      }
      return;
    }
    if (input.boost || input.fire) {
      const actionId = ++this.actionSeq;
      const packet = encodeInputPacket({
        matchId: this.matchId, roundId: this.roundId, epoch: this.epoch, inputSeq: this.inputSeq + 1,
        actionId, steer: this.pendingSteer, boost: Boolean(input.boost), fire: Boolean(input.fire), kind: 'action',
      });
      this.inputSeq += 1;
      this.lastInputSentAt = now;
      this.lastSteerSentAt = now;
      this.lastSentSteer = this.pendingSteer;
      this.sendInput(packet);
    }
  }

  flushSteer(now = this.clock.now(), force = false) {
    if (!this.matchId || !this.roundId || !this.view) return;
    if (this.view.resumeAt !== null) return;
    const since = now - this.lastSteerSentAt;
    const steerInterval = Math.max(16, ONLINE.networkIntervalMs - ONLINE.inputSendLeadMs);
    if (!force && since < steerInterval) return;
    if (!force && this.pendingSteer === this.lastSentSteer && now - this.lastInputSentAt < ONLINE.inputKeepaliveMs) return;
    this.inputSeq += 1;
    const packet = encodeInputPacket({
      matchId: this.matchId, roundId: this.roundId, epoch: this.epoch, inputSeq: this.inputSeq,
      steer: this.pendingSteer, kind: 'steer',
    });
    this.lastSentSteer = this.pendingSteer;
    this.lastSteerSentAt = now;
    this.lastInputSentAt = now;
    this.sendInput(packet);
  }

  sendHeartbeat() {
    if (!this.matchId || !this.roundId || this.matchFinished || this.closed) return;
    const now = this.clock.now();
    if (now - this.lastInputSentAt < ONLINE.inputKeepaliveMs) return;
    this.flushSteer(now, true);
  }

  markReconnecting() {
    if (this.reconnecting || this.matchFinished) return;
    this.reconnecting = true;
    this.callbacks.onStatus?.('reconnecting');
    this.callbacks.onToast?.('RECONNECTING', 'pink');
  }

  clearReconnecting() {
    if (!this.reconnecting) return;
    this.reconnecting = false;
    this.callbacks.onStatus?.('connected');
  }

  update(dt) {
    if (this.closed) return;
    const now = this.clock.now();
    if (this.view) {
      if (this.view.resumeAt !== null && now >= this.view.resumeAt) {
        this.view.setResume(this.view.resumeAt, false);
        this.lastSentSteer = null;
        this.flushSteer(now, true);
      }
      this.view.update(dt);
    }
    if (this.matchFinished || !this.matchId) return;
    if (now - this.lastStateAt > ONLINE.hostStaleMs) {
      const result = createConnectionLostResult(this.seats, this.localSeatId, this.matchSummary ?? { winsBySeat: this.winsBySeat, rounds: this.roundIndex });
      this.matchFinished = true;
      this.aborted = true;
      if (this.view) this.view.setResult(result);
      this.callbacks.onAbort?.(result, 'host-timeout');
      return;
    }
    if (now - this.lastStateAt > 2000 && this.view?.resumeAt === null) this.markReconnecting();
    if (this.view?.resumeAt === null) {
      const steerInterval = Math.max(16, ONLINE.networkIntervalMs - ONLINE.inputSendLeadMs);
      if (now - this.lastSteerSentAt >= steerInterval && (this.pendingSteer !== this.lastSentSteer || now - this.lastInputSentAt >= ONLINE.inputKeepaliveMs)) {
        this.flushSteer(now, false);
      }
    }
  }

  drainEvents() {
    return this.pendingEvents.splice(0);
  }

  handleBackground() {
    if (this.closed || this.matchFinished) return;
    this.pendingSteer = 0;
    if (this.view) {
      this.view.localInput = 0;
      this.view.player.steering.setInput(0);
    }
    this.markReconnecting();
  }

  requestRematch() {
    if (this.closed) return false;
    if (!this.matchFinished || this.aborted) return false;
    this.stats.inputSent += 1;
    const packet = createEnvelope(PACKET.REMATCH_REQUEST, {
      matchId: this.matchId, roundId: this.roundId, epoch: this.epoch, seq: 0,
    });
    this.transport.sendInput(packet).catch(() => { });
    this.callbacks.onStatus?.('rematch-requested');
    return true;
  }

  async leave(reason = 'left') {
    if (this.closed) return;
    if (this.matchId && !this.matchFinished) {
      const packet = encodeInputPacket({
        matchId: this.matchId, roundId: this.roundId, epoch: this.epoch, inputSeq: this.inputSeq + 1,
        steer: 0, kind: 'leave',
      });
      try {
        await this.transport.sendInput(packet);
      } catch { }
    }
    this.closed = true;
    try {
      await this.transport.close();
    } catch { }
    if (this.service?.leaveRoom) Promise.resolve(this.service.leaveRoom(this.room.id)).catch(() => { });
  }
}
