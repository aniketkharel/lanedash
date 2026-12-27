import { CONTRACTS, ONLINE, RACE, WORLD } from '../core/config.js';
import { clamp, lerp, mulberry32 } from '../core/utils.js';
import { accentForRacer } from '../game/race/state.js';
import { createRaceTrack } from '../game/race/track.js';
import { DriftSteering } from '../game/steering.js';
import { normalizeRacerState } from './protocol.js';

const CLASSIC_ORDER = { finished: 0, racing: 1, eliminated: 2 };

class RemoteRacer {
  constructor(seat, localSeatId, startLane = 1) {
    this.id = seat.id;
    this.name = seat.name || 'Racer';
    this.slot = seat.slot ?? 0;
    this.isPlayer = seat.id === localSeatId;
    this.userId = seat.userId ?? null;
    this.accent = seat.accent ?? accentForRacer(seat.id, this.slot);
    this.paint = null;
    this.bot = null;
    this.pace = 1;
    this.rubberBandFactor = 1;
    this.steering = new DriftSteering();
    this.steering.reset(WORLD.lanes[startLane] ?? 0);
    this.nitro = { active: false, fx: 0, charges: 0, cooldown: 0 };
    this.runScore = { score: 0, shieldCharges: 0, coinStreak: 0, multiplier: 1, scoreMult: 1, coins: 0 };
    this.style = { rankId: 'C' };
    this.health = RACE.health;
    this.maxHealth = RACE.health;
    this.ammo = 0;
    this.momentum = 0;
    this.feverTimer = 0;
    this.feverCooldown = 0;
    this.drafting = false;
    this.draftTargetId = null;
    this.draftTime = 0;
    this.slingshotTimer = 0;
    this.invulnerability = 0;
    this.status = 'racing';
    this.distance = 0;
    this.prevDistance = 0;
    this.prevX = this.steering.x;
    this.speed = 0;
    this.shotCooldown = 0;
    this.sabotageCooldown = 0;
    this.comboCooldown = 0;
    this.rubberBandFactor = 1;
    this.eliminatedAt = null;
    this.finishTime = null;
    this.lastHitAt = null;
    this.respawnTicks = 0;
    this.hitSlow = 0;
    this.authX = this.steering.x;
    this.authVelocity = 0;
    this.authYaw = 0;
    this.authRoll = 0;
    this.predictionReady = false;
  }

  get active() {
    return this.status === 'racing';
  }

  get respawning() {
    return this.status === 'respawning';
  }

  get inMatch() {
    return this.status === 'racing' || this.status === 'respawning';
  }

  get feverActive() {
    return this.feverTimer > 0;
  }

  get respawnTimer() {
    return 0;
  }

  applyDiscrete(state) {
    this.status = state.status;
    this.health = state.health;
    this.maxHealth = state.maxHealth;
    this.ammo = state.ammo;
    this.nitro.active = state.isBoosting;
    this.nitro.charges = state.nitroCharges;
    this.nitro.cooldown = state.nitroCooldown;
    this.nitro.fx = state.boostFx;
    this.runScore.score = state.score;
    this.runScore.shieldCharges = state.shieldCount;
    this.runScore.coinStreak = state.coinStreak;
    this.runScore.multiplier = state.multiplier;
    this.style.rankId = state.styleRank;
    this.momentum = state.momentum;
    this.feverTimer = state.feverTimer;
    this.invulnerability = state.invulnerability;
    this.draftTargetId = state.draftTargetId;
    this.draftTime = state.draftTime;
    this.slingshotTimer = state.slingshotTimer;
    this.eliminatedAt = state.eliminatedAt;
    this.finishTime = state.finishTime;
    this.lastHitAt = state.lastHitAt;
    this.authX = state.x;
    this.authVelocity = state.lateralVelocity;
    this.authYaw = state.yaw;
    this.authRoll = state.roll;
  }

  applyInstant(state) {
    this.applyDiscrete(state);
    this.distance = state.distanceZ;
    this.prevDistance = state.distanceZ;
    this.speed = state.speed;
    this.steering.x = state.x;
    this.steering.velocity = state.lateralVelocity;
    this.steering.yaw = state.yaw;
    this.steering.roll = state.roll;
    this.prevX = state.x;
    this.predictionReady = true;
  }
}

export class RemoteRaceView {
  constructor({
    meta, clock, localSeatId, onInput = null,
  }) {
    this.meta = meta;
    this.matchId = meta.matchId;
    this.roundId = meta.roundId;
    this.epoch = meta.epoch ?? 0;
    this.roundIndex = meta.roundIndex ?? 0;
    this.seed = meta.seed >>> 0;
    this.startAt = meta.startAt ?? null;
    this.clock = clock;
    this.onInput = onInput;
    this.seats = meta.seats.map((seat, index) => ({ ...seat, slot: seat.slot ?? index }));
    this.localSeatId = localSeatId;
    this.localRacerId = localSeatId;
    this.format = 'duel';
    this.mode = 'duel';
    this.timed = false;
    this.finishLineVisible = true;
    this.distance = clamp(Math.round(Number(meta.roundDistance) || RACE.duelDistance), ONLINE.minDuelDistance, ONLINE.maxDuelDistance);
    this.contractId = 'standard';
    this.contract = CONTRACTS.standard;
    this.options = { bots: 0, difficulty: 'normal', contract: 'standard', seed: this.seed, distance: this.distance, mode: 'duel', format: 'duel' };
    this.racers = this.seats.map((seat, index) => new RemoteRacer(seat, localSeatId, seat.startLane ?? (index === 0 ? 0 : 2)));
    this.player = this.racers.find((racer) => racer.id === localSeatId) ?? this.racers[0];
    this.racerById = new Map(this.racers.map((racer) => [racer.id, racer]));
    this.playerDrafting = false;
    this.playerReference = null;
    this.countdown = RACE.countdown;
    this.elapsed = 0;
    this.matchTick = 0;
    this.result = null;
    this.roundResult = null;
    this.series = meta.series ?? null;
    this.winsNeeded = meta.winsNeeded ?? RACE.duelWinsNeeded;
    this.roundWins = this.series?.winsBySeat ?? null;
    this.buffer = [];
    this.latest = null;
    this.latestStates = {};
    this.lastPacketAt = -Infinity;
    this.initialized = false;
    this.resumeAt = null;
    this.frozen = false;
    this.phase = 'playing';
    this.rounds = [];
    this.warningScratch = [];
    this.frame = {
      format: 'duel', timed: false, elapsed: 0, clock: 0, remainingTime: 0, score: 0,
      position: this.standings().indexOf(this.player) + 1, total: 2,
      momentum: 0, maxMomentum: RACE.momentumMax, referenceName: '', referenceMomentum: 0,
      feverActive: false, feverTime: 0, feverCooldown: 0, draftProgress: 0, draftTime: 0,
      draftTargetId: null, slingshotTimer: 0, spectating: false, spectatorRank: 0,
      knockoutRound: 0, knockoutTotal: 0, warnings: this.warningScratch, pack: [],
    };
    this.localInput = 0;
    this.adjustForStartLine();
    this.track = createRaceTrack({ distance: this.distance, bots: 1, rng: mulberry32(this.seed), timed: false });
    this.barrierById = new Map(this.track.barriers.map((barrier) => [barrier.id, barrier]));
    this.pickupById = new Map(this.track.pickups.map((pickup) => [pickup.id, pickup]));
  }

  adjustForStartLine() {
    this.racers.forEach((racer, index) => {
      const lane = this.seats[index]?.startLane ?? (index === 0 ? 0 : 2);
      racer.steering.reset(WORLD.lanes[lane]);
    });
  }

  get localSeatIndex() {
    return this.racers.indexOf(this.player);
  }

  get rival() {
    return this.racers.find((racer) => racer !== this.player) ?? null;
  }

  pickupVisibleForPlayer(pickup) {
    return pickup.collectedBy === null;
  }

  barrierVisibleForPlayer(barrier) {
    return barrier.destroyedAt === null;
  }

  playerWarningLanes() {
    this.warningScratch.length = 0;
    return this.warningScratch;
  }

  standings() {
    return this.racers.slice().sort((a, b) => {
      const status = CLASSIC_ORDER[a.status] - CLASSIC_ORDER[b.status];
      if (status) return status;
      if (a.status === 'finished') return (a.finishTime ?? Infinity) - (b.finishTime ?? Infinity) || a.slot - b.slot;
      if (a.status === 'eliminated') return (b.eliminatedAt ?? 0) - (a.eliminatedAt ?? 0) || b.distance - a.distance || a.slot - b.slot;
      return b.distance - a.distance || a.slot - b.slot;
    });
  }

  targetAhead(racer, range = RACE.targetRange, x = racer.steering.laneX()) {
    const rival = this.racers.find((candidate) => candidate !== racer && candidate.active && candidate.distance - racer.distance >= 2.5 && candidate.distance - racer.distance <= range && Math.abs(candidate.steering.x - x) <= WORLD.carCollisionHalfWidth + RACE.shotHalfWidth);
    if (!rival) return null;
    for (const barrier of this.track.barriers) {
      if (barrier.destroyedAt !== null) continue;
      if (barrier.distance <= racer.distance || barrier.distance >= rival.distance) continue;
      if (Math.abs(barrier.x - x) < barrier.halfWidth) return null;
    }
    return rival;
  }

  presentation() {
    const frame = this.frame;
    const standings = this.standings();
    frame.elapsed = this.elapsed;
    frame.position = standings.indexOf(this.player) + 1;
    frame.total = this.racers.length;
    frame.score = 0;
    frame.momentum = 0;
    frame.referenceName = '';
    frame.referenceMomentum = 0;
    frame.feverActive = false;
    frame.feverTime = 0;
    frame.feverCooldown = 0;
    frame.spectating = false;
    frame.spectatorRank = 0;
    return frame;
  }

  setSteer(value) {
    const steer = clamp(Number(value) || 0, -ONLINE.maxSteer, ONLINE.maxSteer);
    this.localInput = steer;
    this.player.steering.setInput(steer);
    this.onInput?.({ steer, kind: 'steer' });
  }

  submitCommand(command) {
    if (!command || this.result) return false;
    let accepted = false;
    if (command.steer !== undefined) {
      this.setSteer(command.steer);
      accepted = true;
    }
    if (command.boost) {
      this.onInput?.({ boost: true, actionId: command.seq ?? null, kind: 'action' });
      accepted = true;
    }
    if (command.fire) {
      this.onInput?.({ fire: true, actionId: command.seq ?? null, kind: 'action' });
      accepted = true;
    }
    return accepted;
  }

  setResult(result) {
    this.result = result;
  }

  setResume(at, frozen) {
    if (frozen) {
      this.frozen = true;
      this.resumeAt = Number(at) || this.clock.now();
      if (this.buffer.length) this.buffer[this.buffer.length - 1].at = this.resumeAt;
    } else {
      this.frozen = false;
      this.resumeAt = null;
    }
  }

  clearResume() {
    this.frozen = false;
    this.resumeAt = null;
  }

  resetForResync() {
    this.buffer.length = 0;
    this.latest = null;
    this.initialized = false;
  }

  applySnapshot(packet, { keyframe = false } = {}) {
    if (!packet || !Array.isArray(packet.racers)) return false;
    this.lastPacketAt = this.clock.now();
    this.latest = packet;
    this.latestStates = {};
    const states = {};
    for (const raw of packet.racers) {
      const state = normalizeRacerState(raw);
      states[state.id] = state;
      this.latestStates[state.id] = state;
    }
    if (typeof packet.elapsed === 'number') this.elapsed = packet.elapsed;
    if (typeof packet.tick === 'number') this.matchTick = packet.tick;
    if (packet.series) {
      this.series = packet.series;
      this.winsNeeded = packet.series.winsNeeded ?? this.winsNeeded;
      this.roundWins = packet.series.winsBySeat ?? this.roundWins;
    }
    if (keyframe) {
      this._applyWorld(packet.world, true);
      this.buffer.length = 0;
      this.initialized = false;
    } else if (packet.world) {
      this._applyWorld(packet.world, packet.world.k === 1);
    }
    const now = this.clock.now();
    const sentAt = Number(packet.sentAt);
    const at = this.resumeAt !== null
      ? this.resumeAt
      : Number.isFinite(sentAt) && Math.abs(sentAt - now) < 5000 ? sentAt : now;
    const entry = {
      at,
      elapsed: Number(packet.elapsed) || 0,
      states,
      countdown: packet.countdown ?? 0,
    };
    const lastEntry = this.buffer[this.buffer.length - 1];
    if (!lastEntry || entry.at >= lastEntry.at) this.buffer.push(entry);
    else {
      let insertAt = this.buffer.length;
      while (insertAt > 0 && this.buffer[insertAt - 1].at > entry.at) insertAt -= 1;
      this.buffer.splice(insertAt, 0, entry);
    }
    while (this.buffer.length > ONLINE.maxSnapshotBuffer) this.buffer.shift();
    if (!this.initialized) {
      for (const racer of this.racers) {
        const state = states[racer.id] ?? this.latestStates[racer.id];
        if (!state) continue;
        racer.applyInstant(state);
        racer.steering.input = racer === this.player ? this.localInput : 0;
      }
      this.initialized = true;
    } else {
      for (const racer of this.racers) {
        const state = states[racer.id];
        if (state) racer.applyDiscrete(state);
      }
    }
    return true;
  }

  _applyWorld(world, reset) {
    if (!world) return;
    if (reset) {
      for (const barrier of this.track.barriers) barrier.destroyedAt = null;
      for (const pickup of this.track.pickups) {
        pickup.collectedBy = null;
        pickup.x = WORLD.lanes[pickup.lane];
      }
      this.rounds.length = 0;
    }
    if (Array.isArray(world.b)) {
      for (const [id, destroyedAt] of world.b) {
        const barrier = this.barrierById.get(id);
        if (barrier) barrier.destroyedAt = destroyedAt === null || destroyedAt === undefined ? null : Number(destroyedAt);
      }
    }
    if (Array.isArray(world.p)) {
      for (const [id, collectedBy, x] of world.p) {
        const pickup = this.pickupById.get(id);
        if (!pickup) continue;
        pickup.collectedBy = collectedBy ?? null;
        if (Number.isFinite(Number(x))) pickup.x = Number(x);
      }
    }
    if (Array.isArray(world.r)) {
      this.rounds.length = 0;
      for (const [seat, x, distance, age] of world.r) {
        const owner = this.racers[seat] ?? null;
        if (!owner) continue;
        this.rounds.push({ owner, x: Number(x), distance: Number(distance), startDistance: Number(distance), age: Number(age) || 0 });
      }
    }
  }

  update(dt) {
    const now = this.clock.now();
    if (this.resumeAt !== null) this.countdown = clamp((this.resumeAt - now) / 1000, 0, RACE.countdown);
    else if (this.startAt !== null) this.countdown = clamp((this.startAt - now) / 1000, 0, RACE.countdown);
    else this.countdown = clamp(this.latest?.countdown ?? RACE.countdown, 0, RACE.countdown);
    if (!this.buffer.length) {
      this.elapsed = 0;
      return;
    }
    const frozen = this.resumeAt !== null;
    const lastEntry = this.buffer[this.buffer.length - 1];
    const renderTime = now - ONLINE.interpolationDelayMs;
    let s0 = this.buffer[0];
    let s1 = this.buffer[this.buffer.length - 1];
    let alpha = 0;
    let extrapolationMs = 0;
    if (frozen) {
      s0 = lastEntry;
      s1 = lastEntry;
    } else if (renderTime <= s0.at) {
      s1 = s0;
    } else if (renderTime >= lastEntry.at) {
      s0 = lastEntry;
      s1 = lastEntry;
      extrapolationMs = Math.min(ONLINE.maxExtrapolationMs, renderTime - s0.at);
    } else {
      for (let index = 1; index < this.buffer.length; index += 1) {
        if (this.buffer[index].at >= renderTime) {
          s0 = this.buffer[index - 1];
          s1 = this.buffer[index];
          alpha = clamp((renderTime - s0.at) / Math.max(1, s1.at - s0.at), 0, 1);
          break;
        }
      }
    }
    const extrapolationSeconds = extrapolationMs / 1000;
    this.elapsed = lerp(s0.elapsed, s1.elapsed, alpha) + extrapolationSeconds;
    this.matchTick = this.latest?.tick ?? this.matchTick;
    const localActive = !frozen && this.countdown <= 0 && this.player.status === 'racing' && !this.result;

    for (const racer of this.racers) {
      const a = s0.states[racer.id] ?? s1.states[racer.id];
      const b = s1.states[racer.id] ?? a;
      const latest = this.latestStates[racer.id] ?? b;
      if (!a || !b || !latest) continue;
      racer.prevDistance = racer.distance;
      racer.prevX = racer.steering.x;
      racer.applyDiscrete(latest);
      const boundary = a.status !== b.status || b.status !== 'racing';
      let x;
      let velocity;
      let yaw;
      let roll;
      let distance;
      let speed;
      if (boundary || alpha === 0 && s0 === s1) {
        x = latest.x;
        velocity = latest.lateralVelocity;
        yaw = latest.yaw;
        roll = latest.roll;
        distance = latest.distanceZ;
        speed = latest.speed;
      } else {
        const t = alpha;
        x = lerp(a.x, b.x, t);
        velocity = lerp(a.lateralVelocity, b.lateralVelocity, t);
        yaw = lerp(a.yaw, b.yaw, t);
        roll = lerp(a.roll, b.roll, t);
        distance = lerp(a.distanceZ, b.distanceZ, t);
        speed = lerp(a.speed, b.speed, t);
      }
      if (extrapolationSeconds > 0) {
        distance = latest.distanceZ + latest.speed * extrapolationSeconds;
        x = clamp(latest.x + latest.lateralVelocity * extrapolationSeconds, -WORLD.carMaxX, WORLD.carMaxX);
        speed = latest.speed;
      }
      racer.distance = distance;
      racer.speed = speed;
      racer.authX = x;
      racer.authVelocity = velocity;
      racer.authYaw = yaw;
      racer.authRoll = roll;

      if (racer === this.player && localActive) {
        const authorityX = latest.x;
        if (!racer.predictionReady || Math.abs(authorityX - racer.steering.x) > 1.5 || racer.status !== 'racing') {
          racer.steering.x = authorityX;
          racer.steering.velocity = latest.lateralVelocity;
          racer.steering.yaw = latest.yaw;
          racer.steering.roll = latest.roll;
          racer.predictionReady = true;
        } else {
          racer.steering.setInput(this.localInput);
          racer.steering.update(dt);
          racer.steering.x = clamp(racer.steering.x, -WORLD.carMaxX, WORLD.carMaxX);
          if (Math.abs(authorityX - racer.steering.x) > 1.6) {
            racer.steering.x = authorityX;
            racer.steering.velocity = latest.lateralVelocity;
          } else if (this.localInput === 0) {
            racer.steering.x += (authorityX - racer.steering.x) * (1 - Math.exp(-6 * dt));
          }
        }
      } else if (racer === this.player) {
        racer.steering.x = x;
        racer.steering.velocity = velocity;
        racer.steering.yaw = yaw;
        racer.steering.roll = roll;
        racer.predictionReady = false;
      } else {
        racer.steering.x = x;
        racer.steering.velocity = velocity;
        racer.steering.yaw = yaw;
        racer.steering.roll = roll;
      }
    }
  }
}
