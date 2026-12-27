import { ONLINE, RACE, WORLD } from '../core/config.js';
import { RACER_STATE_VERSION } from '../game/race/state.js';

export const WIRE_VERSION = ONLINE.wireVersion;

export const PACKET = {
  LOBBY: 'LOBBY',
  ROUND_PREPARE: 'ROUND_PREPARE',
  ROUND_ACK: 'ROUND_ACK',
  ROUND_START: 'ROUND_START',
  INPUT: 'INPUT',
  STATE: 'STATE',
  EVENTS: 'EVENTS',
  KEYFRAME: 'KEYFRAME',
  ROUND_END: 'ROUND_END',
  MATCH_END: 'MATCH_END',
  REMATCH_REQUEST: 'REMATCH_REQUEST',
  RESYNC: 'RESYNC',
  ABORT: 'ABORT',
};

export function round3(value, digits = 3) {
  const factor = 10 ** digits;
  return Math.round((Number(value) || 0) * factor) / factor;
}

export function createEnvelope(type, fields = {}) {
  return {
    v: WIRE_VERSION,
    rsv: RACER_STATE_VERSION,
    type,
    ...fields,
  };
}

export function validatePacket(packet, context = {}) {
  if (!packet || typeof packet !== 'object') return { ok: false, reason: 'malformed' };
  if (packet.v !== WIRE_VERSION) return { ok: false, reason: 'protocol_mismatch' };
  if (packet.rsv !== undefined && packet.rsv !== RACER_STATE_VERSION) return { ok: false, reason: 'state_version_mismatch' };
  if (typeof packet.type !== 'string') return { ok: false, reason: 'missing_type' };
  if (context.matchId !== undefined && packet.matchId !== undefined && packet.matchId !== context.matchId) return { ok: false, reason: 'stale_match' };
  if (context.roundId !== undefined && packet.roundId !== undefined && packet.roundId !== context.roundId) return { ok: false, reason: 'stale_round' };
  if (context.epoch !== undefined && packet.epoch !== undefined && packet.epoch !== context.epoch) return { ok: false, reason: 'stale_epoch' };
  if (context.minSeq !== undefined && Number(packet.seq) <= context.minSeq) return { ok: false, reason: 'stale_seq' };
  return { ok: true, reason: null };
}

export function encodeRacerState(state) {
  return {
    id: state.id,
    name: state.name,
    accentColor: state.accentColor,
    isPlayer: Boolean(state.isPlayer),
    slot: state.slot,
    lane: state.lane,
    distanceZ: round3(state.distanceZ),
    score: Math.floor(state.score ?? 0),
    speed: round3(state.speed),
    isBoosting: Boolean(state.isBoosting),
    shieldCount: state.shieldCount ?? 0,
    isEliminated: Boolean(state.isEliminated),
    respawnTimer: round3(state.respawnTimer),
    x: round3(state.x),
    lateralVelocity: round3(state.lateralVelocity),
    yaw: round3(state.yaw),
    roll: round3(state.roll),
    health: state.health,
    maxHealth: state.maxHealth,
    ammo: state.ammo,
    nitroCharges: state.nitroCharges,
    nitroCooldown: round3(state.nitroCooldown),
    boostFx: round3(state.boostFx),
    coinStreak: state.coinStreak,
    multiplier: state.multiplier,
    styleRank: state.styleRank,
    momentum: round3(state.momentum),
    feverTimer: round3(state.feverTimer),
    draftTargetId: state.draftTargetId ?? null,
    draftTime: round3(state.draftTime),
    slingshotTimer: round3(state.slingshotTimer),
    invulnerability: round3(state.invulnerability),
    status: state.status,
    eliminatedAt: state.eliminatedAt ?? null,
    finishTime: state.finishTime ?? null,
    lastHitAt: state.lastHitAt ?? null,
  };
}

export function normalizeRacerState(raw) {
  return {
    id: String(raw.id),
    name: String(raw.name ?? 'Racer'),
    accentColor: raw.accentColor ?? '#3af2d8',
    isPlayer: Boolean(raw.isPlayer),
    slot: Number(raw.slot) || 0,
    lane: Number(raw.lane) || 1,
    distanceZ: Number(raw.distanceZ) || 0,
    score: Math.floor(Number(raw.score) || 0),
    speed: Number(raw.speed) || 0,
    isBoosting: Boolean(raw.isBoosting),
    shieldCount: Number(raw.shieldCount) || 0,
    isEliminated: Boolean(raw.isEliminated),
    respawnTimer: Number(raw.respawnTimer) || 0,
    x: Number(raw.x) || 0,
    lateralVelocity: Number(raw.lateralVelocity) || 0,
    yaw: Number(raw.yaw) || 0,
    roll: Number(raw.roll) || 0,
    health: Number.isFinite(Number(raw.health)) ? Number(raw.health) : 0,
    maxHealth: Number(raw.maxHealth) || RACE.health,
    ammo: Number(raw.ammo) || 0,
    nitroCharges: Number(raw.nitroCharges) || 0,
    nitroCooldown: Number(raw.nitroCooldown) || 0,
    boostFx: Number(raw.boostFx) || 0,
    coinStreak: Number(raw.coinStreak) || 0,
    multiplier: Number(raw.multiplier) || 1,
    styleRank: raw.styleRank ?? 'C',
    momentum: Number(raw.momentum) || 0,
    feverTimer: Number(raw.feverTimer) || 0,
    draftTargetId: raw.draftTargetId ?? null,
    draftTime: Number(raw.draftTime) || 0,
    slingshotTimer: Number(raw.slingshotTimer) || 0,
    invulnerability: Number(raw.invulnerability) || 0,
    status: raw.status ?? 'racing',
    eliminatedAt: raw.eliminatedAt === null || raw.eliminatedAt === undefined ? null : Number(raw.eliminatedAt),
    finishTime: raw.finishTime === null || raw.finishTime === undefined ? null : Number(raw.finishTime),
    lastHitAt: raw.lastHitAt === null || raw.lastHitAt === undefined ? null : Number(raw.lastHitAt),
  };
}

export function encodeWorld(race, { keyframe = false } = {}) {
  const barriers = keyframe
    ? race.track.barriers.map((barrier) => [barrier.id, barrier.destroyedAt === null ? null : round3(barrier.destroyedAt)])
    : race.track.barriers.filter((barrier) => barrier.destroyedAt !== null).map((barrier) => [barrier.id, round3(barrier.destroyedAt)]);
  const pickups = keyframe
    ? race.track.pickups.map((pickup) => [pickup.id, pickup.collectedBy ?? null, round3(pickup.x)])
    : race.track.pickups
      .filter((pickup) => pickup.collectedBy !== null || Math.abs(pickup.x - WORLD.lanes[pickup.lane]) > 0.005)
      .map((pickup) => [pickup.id, pickup.collectedBy, round3(pickup.x)]);
  const rounds = race.rounds.map((shot) => [shot.owner.slot, round3(shot.x), round3(shot.distance), round3(shot.age)]);
  return { k: keyframe ? 1 : 0, b: barriers, p: pickups, r: rounds };
}

export function sanitizeEvents(events) {
  return (events ?? []).slice(0, ONLINE.maxEventsPerPacket).map((event) => {
    const row = {};
    for (const [key, value] of Object.entries(event)) {
      if (value === null || typeof value !== 'object') row[key] = value;
    }
    return row;
  });
}

export function encodeStatePacket(race, {
  matchId, roundId, epoch, seq, ack = null, series = null, keyframe = false, sentAt = Date.now(), phase = 'playing', events = null,
} = {}) {
  const payload = {
    matchId, roundId, epoch, seq, sentAt, phase,
    tick: race.matchTick,
    countdown: round3(race.countdown),
    elapsed: round3(race.elapsed),
    racers: race.racers.map((racer) => encodeRacerState({
      id: racer.id,
      name: racer.name,
      accentColor: racer.accent,
      isPlayer: racer.isPlayer,
      slot: racer.slot,
      lane: racer.steering.laneIndex(),
      distanceZ: racer.distance,
      score: racer.runScore?.score ?? 0,
      speed: racer.speed,
      isBoosting: racer.nitro.active,
      shieldCount: racer.runScore?.shieldCharges ?? 0,
      isEliminated: racer.status === 'eliminated',
      respawnTimer: racer.respawnTimer,
      x: racer.steering.x,
      lateralVelocity: racer.steering.velocity,
      yaw: racer.steering.yaw,
      roll: racer.steering.roll,
      health: racer.health,
      maxHealth: racer.maxHealth ?? RACE.health,
      ammo: racer.ammo,
      nitroCharges: racer.nitro.charges,
      nitroCooldown: racer.nitro.cooldown,
      boostFx: racer.nitro.fx,
      coinStreak: racer.runScore?.coinStreak ?? 0,
      multiplier: racer.runScore?.multiplier ?? 1,
      styleRank: racer.style?.rankId ?? 'C',
      momentum: racer.momentum,
      feverTimer: racer.feverTimer,
      draftTargetId: racer.draftTargetId,
      draftTime: racer.draftTime,
      slingshotTimer: racer.slingshotTimer,
      invulnerability: racer.invulnerability,
      status: racer.status,
      eliminatedAt: racer.eliminatedAt ?? null,
      finishTime: racer.finishTime ?? null,
      lastHitAt: racer.lastHitAt ?? null,
    })),
    world: encodeWorld(race, { keyframe }),
    ack: ack ?? {},
    series: series ?? null,
  };
  if (events?.length) payload.events = sanitizeEvents(events);
  return createEnvelope(PACKET.STATE, payload);
}

export function encodeKeyframePacket(race, meta) {
  const { events, ...envelopeMeta } = meta ?? {};
  return createEnvelope(PACKET.KEYFRAME, {
    ...envelopeMeta,
    keyframe: encodeStatePacket(race, { ...meta, keyframe: true }),
    sentAt: meta?.sentAt ?? Date.now(),
  });
}

export function encodeEventsPacket(events, { matchId, roundId, epoch, seq, cursor }) {
  return createEnvelope(PACKET.EVENTS, { matchId, roundId, epoch, seq, cursor, events: sanitizeEvents(events) });
}

export function encodeInputPacket({
  matchId, roundId, epoch, inputSeq, actionId = null, steer, boost = false, fire = false, kind = 'input',
}) {
  return createEnvelope(PACKET.INPUT, {
    matchId, roundId, epoch, seq: inputSeq, inputSeq, actionId, steer, boost, fire, kind,
  });
}

export function encodeRoundEndPacket({ matchId, epoch, seq, roundId, roundResult, winnerId, winsBySeat, winsNeeded, complete, summary = null }) {
  return createEnvelope(PACKET.ROUND_END, {
    matchId, roundId, epoch, seq, roundResult, winnerId, winsBySeat, winsNeeded, complete, summary, sentAt: Date.now(),
  });
}

export function encodeMatchEndPacket({ matchId, epoch, seq, summary }) {
  return createEnvelope(PACKET.MATCH_END, { matchId, epoch, seq, summary, sentAt: Date.now() });
}
