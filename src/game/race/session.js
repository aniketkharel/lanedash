import { CONTRACTS, OBSTACLES, RACE, RACE_BOTS, RACE_DIFFICULTIES, WORLD } from '../../core/config.js';
import { clamp, damp, lerp, mulberry32 } from '../../core/utils.js';
import { BotController } from './bot.js';
import { nearestRivals } from './proximity.js';
import { Racer } from './racer.js';
import { RACER_STATE_VERSION, createRacerState } from './state.js';
import { createRaceTrack } from './track.js';

function impactFraction(start, end, previousNear, near, previousFar) {
  if (start >= previousNear) return start <= previousFar ? 0 : null;
  if (end < near) return null;
  return clamp((previousNear - start) / (end - start - (near - previousNear)), 0, 1);
}

function arrivalFraction(racer, distance) {
  return clamp((distance - racer.prevDistance) / Math.max(0.0001, racer.distance - racer.prevDistance), 0, 1);
}

function canCollect(racer, pickup) {
  return racer.active && (pickup.type !== 'ammo' || racer.ammo < WORLD.ammoMagazine) && (pickup.type !== 'nitro' || racer.nitro.charges < WORLD.nitroMaxCharges);
}

function firstBarrierAtOrAfter(barriers, distance) {
  let start = 0;
  let end = barriers.length;
  while (start < end) {
    const middle = (start + end) >> 1;
    if (barriers[middle].distance < distance) start = middle + 1;
    else end = middle;
  }
  return start;
}

function firstPickupAtOrAfter(pickups, distance) {
  let start = 0;
  let end = pickups.length;
  while (start < end) {
    const middle = (start + end) >> 1;
    if (pickups[middle].distance < distance) start = middle + 1;
    else end = middle;
  }
  return start;
}

function barrierHitsRacer(barrier, distance, x) {
  const z = distance - barrier.distance;
  return (
    Math.abs(barrier.x - x) < WORLD.carCollisionHalfWidth + barrier.halfWidth &&
    z + barrier.halfDepth > WORLD.carFrontZ &&
    z - barrier.halfDepth < WORLD.carRearZ
  );
}

export class RaceSession {
  constructor({
    bots = RACE.defaultBots, difficulty = RACE.defaultDifficulty, seed = Math.floor(Math.random() * 0x100000000),
    contract = 'standard', distance = RACE.distance, mode = 'gp', humanSeats = null, localSeatId = null,
    startingLanes = null,
  } = {}) {
    const format = RACE.formats.includes(mode) ? mode : 'gp';
    const timed = format === 'sprint' || format === 'knockout';
    const humanMode = Array.isArray(humanSeats) && humanSeats.length === 2;
    const count = Number(bots);
    this.format = format;
    this.timed = timed;
    this.sprint = format === 'sprint';
    this.knockout = format === 'knockout';
    this.humanMode = humanMode;
    this.finishLineVisible = !timed;
    this.seed = seed >>> 0;
    this.distance = timed ? RACE.timedTrackDistance : Number.isFinite(Number(distance)) ? clamp(Math.round(Number(distance)), 300, RACE.distance) : RACE.distance;
    const botCount = humanMode ? 0 : timed ? RACE.maxBots : Number.isFinite(count) ? clamp(Math.round(count), RACE.minBots, RACE.maxBots) : RACE.defaultBots;
    const contractId = humanMode || timed ? 'standard' : Object.hasOwn(CONTRACTS, contract) && CONTRACTS[contract].modes.includes('rivals') ? contract : 'standard';
    this.options = {
      bots: botCount,
      difficulty: Object.hasOwn(RACE_DIFFICULTIES, difficulty) ? difficulty : RACE.defaultDifficulty,
      contract: contractId,
      seed: this.seed,
      distance: this.distance,
      mode: format,
      format,
      humanSeats: humanMode ? humanSeats.map((seat) => ({ id: seat.id, name: seat.name })) : null,
    };
    this.contractId = contractId;
    this.contract = CONTRACTS[this.contractId];
    this.rng = mulberry32(this.seed);
    this.track = createRaceTrack({ distance: this.distance, bots: humanMode ? 1 : botCount, rng: this.rng, timed });
    const rules = RACE_DIFFICULTIES[this.options.difficulty];
    if (humanMode) {
      const lanes = Array.isArray(startingLanes) && startingLanes.length === 2 ? startingLanes : [0, 2];
      this.racers = humanSeats.map((seat, index) => new Racer({
        id: seat.id,
        slot: index,
        name: seat.name || `Racer ${index + 1}`,
        lane: lanes[index] ?? (index === 0 ? 0 : 2),
        distance: 0,
        pace: 1,
        paint: RACE_BOTS[index]?.paint ?? null,
        health: RACE.health,
        nitro: 0,
        ammo: RACE.startingAmmo,
        timed: false,
      }));
      const wantedLocal = localSeatId ?? humanSeats[0].id;
      this.player = this.racers.find((racer) => racer.id === wantedLocal) ?? this.racers[0];
      this.localSeatId = this.player.id;
      this.localRacerId = this.player.id;
      for (const racer of this.racers) racer.isPlayer = racer === this.player;
    } else {
      const playerHealth = timed ? RACE.health : this.contract.armor ?? RACE.health;
      const startingNitro = timed ? 0 : rules.startingNitro;
      this.player = new Racer({
        id: 'player', slot: 0, name: 'You', lane: WORLD.startLane,
        health: playerHealth, nitro: startingNitro, ammo: RACE.startingAmmo, timed,
      });
      this.localSeatId = this.player.id;
      this.localRacerId = this.player.id;
      this.racers = [this.player, ...RACE_BOTS.slice(0, botCount).map((profile, index) => new Racer({
        ...profile,
        id: `bot_${index + 1}`,
        slot: index + 1,
        timed,
        pace: lerp(rules.paceMin, rules.paceMax, this.rng()),
        bot: new BotController(rules, profile, profile.lane, this.rng, { timed, slot: index + 1 }),
      }))];
    }
    this.racerById = new Map(this.racers.map((racer) => [racer.id, racer]));
    this.rounds = [];
    this.events = [];
    this.countdown = RACE.countdown;
    this.elapsed = 0;
    this.matchTick = 0;
    this.accumulator = 0;
    this.result = null;
    this.eventSeq = 0;
    this.hazardSeq = 0;
    this.comebackAmmoGiven = false;
    this.comebackNitroTimer = 0;
    this.playerDrafting = false;
    this.playerReference = null;
    this.finalOrder = null;
    this.rankScratch = new Array(this.racers.length);
    this.rankOrder = [];
    this.rankById = new Map();
    this.draftCandidates = [];
    this.rankComparator = timed ? this.compareTimed.bind(this) : this.compareClassic.bind(this);
    this.sprintTicks = Math.round(RACE.sprintDuration / RACE.tick);
    this.knockoutTicks = Math.round(RACE.knockoutInterval / RACE.tick);
    this.knockoutTotal = Math.max(0, this.racers.length - 1);
    this.coinPickups = this.track.pickups.filter((pickup) => pickup.type === 'coin');
    this.eliminationTicks = this.knockoutTotal * this.knockoutTicks;
    this.sabotagePool = Array.from({ length: RACE.sabotagePool }, (_, index) => ({
      index, status: 'free', isHazard: true, hazardId: 0, sourceId: null, targetId: null,
      lane: 1, kind: 'cone', warnUntilTick: 0, spawnDistance: 0, distance: 0, x: 0,
      halfWidth: 0, halfDepth: 0, expireTick: 0,
    }));
    this.warningScratch = [];
    this.frame = {
      format,
      timed,
      elapsed: 0,
      clock: timed ? RACE.sprintDuration : 0,
      remainingTime: timed ? RACE.sprintDuration : 0,
      score: 0,
      position: 1,
      total: this.racers.length,
      momentum: 0,
      maxMomentum: RACE.momentumMax,
      referenceName: '',
      referenceMomentum: 0,
      feverActive: false,
      feverTime: 0,
      feverCooldown: 0,
      draftProgress: 0,
      draftTime: 0,
      draftTargetId: null,
      slingshotTimer: 0,
      spectating: false,
      spectatorRank: 0,
      knockoutRound: 0,
      knockoutTotal: this.knockoutTotal,
      warnings: this.warningScratch,
      pack: this.racers.map((racer) => ({
        id: racer.id, name: racer.name, accent: racer.accent, slot: racer.slot, isPlayer: racer.isPlayer,
        rank: racer.slot + 1, distance: 0, score: 0, status: racer.status, eliminated: false, inMatch: true,
      })),
    };
    this.updateRanking();
  }

  emit(type, data = {}) {
    const event = { type, eventId: ++this.eventSeq, tick: this.timed ? this.matchTick : this.elapsed };
    for (const [key, value] of Object.entries(data)) {
      if (key === 'racer' || key === 'source' || key === 'target') {
        event[`${key}Id`] = value ? value.id : null;
      } else if (key === 'barrier') {
        if (value) {
          event.barrierId = value.id;
          event.lane = value.lane;
          event.kind = value.kind;
        }
      } else if (key === 'pickup') {
        if (value) {
          event.pickupId = value.id;
          event.pickupType = value.type;
          event.lane = value.lane;
        }
      } else if (value === null || typeof value !== 'object') {
        event[key] = value;
      }
    }
    this.events.push(event);
  }

  drainEvents() {
    return this.events.splice(0);
  }

  get remainingTime() {
    if (!this.timed) return 0;
    if (this.result) return 0;
    if (this.sprint) return Math.max(0, RACE.sprintDuration - this.elapsed);
    if (this.matchTick >= this.eliminationTicks) return 0;
    const nextBoundary = (Math.floor(this.matchTick / this.knockoutTicks) + 1) * this.knockoutTicks;
    return Math.max(0, Math.min(RACE.knockoutInterval, nextBoundary * RACE.tick - this.elapsed));
  }

  barrierAlive(barrier, racer) {
    if (!this.timed) return barrier.destroyedAt === null;
    return (barrier.destroyedMask & (1 << racer.slot)) === 0;
  }

  barrierVisibleForPlayer(barrier) {
    if (!this.timed) return barrier.destroyedAt === null;
    return (barrier.destroyedMask & 1) === 0;
  }

  pickupAvailable(pickup, racer) {
    if (!this.timed) return pickup.collectedBy === null;
    return (pickup.collectedMask & (1 << racer.slot)) === 0;
  }

  pickupVisibleForPlayer(pickup) {
    if (this.timed) return (pickup.collectedMask & 1) === 0;
    return pickup.collectedBy === null;
  }

  setSteer(value) {
    this.submitCommand({ racerId: this.localRacerId, steer: value });
  }

  submitCommand(command) {
    if (!command || typeof command !== 'object' || this.result) return false;
    const racer = this.racerById.get(command.racerId);
    if (!racer) return false;
    let accepted = false;
    if (command.steer !== undefined && (racer.active || racer.respawning)) {
      racer.steering.setInput(clamp(Number(command.steer) || 0, -1, 1));
      accepted = true;
    }
    if (this.countdown > 0 || !racer.active) return accepted;
    const oneShot = Boolean(command.boost || command.fire);
    if (oneShot && command.seq !== undefined) {
      if (!Number.isFinite(Number(command.seq)) || Number(command.seq) <= racer.lastCommandSeq) return accepted;
      racer.lastCommandSeq = Number(command.seq);
    }
    if (command.boost) accepted = this.boost(racer) || accepted;
    if (command.fire) accepted = this.fire(racer) || accepted;
    return accepted;
  }

  boost(racer = this.player) {
    if (this.result || this.countdown > 0 || !racer.active || !racer.nitro.tryActivate()) return false;
    if (this.timed) this.addRaceStyle(racer, 'boost');
    this.emit('boost', { racer });
    return true;
  }

  fire(racer = this.player) {
    if (this.result || this.countdown > 0 || !racer.active || racer.shotCooldown > 0) return false;
    const free = this.timed && racer.feverActive;
    if (!free && racer.ammo <= 0) {
      this.emit('empty', { racer });
      return false;
    }
    if (!free) racer.ammo -= 1;
    racer.shotCooldown = RACE.shotCooldown;
    const distance = racer.distance - WORLD.roundStartZ;
    if (this.rounds.length >= RACE.roundPool) {
      const oldest = this.rounds.shift();
      oldest.expired = true;
    }
    this.rounds.push({
      owner: racer, x: racer.steering.laneX(), distance, startDistance: distance,
      speed: racer.speed + WORLD.roundSpeed, age: 0,
    });
    this.emit('fire', { racer, free });
    return true;
  }

  targetAhead(racer, range = RACE.targetRange, x = racer.steering.laneX()) {
    let target = null;
    for (const rival of this.racers) {
      const ahead = rival.distance - racer.distance;
      if (rival === racer || !rival.active || ahead < 2.5 || ahead > range || Math.abs(rival.steering.x - x) > WORLD.carCollisionHalfWidth + RACE.shotHalfWidth) continue;
      if (!target || rival.distance < target.distance) target = rival;
    }
    if (target) {
      const barriers = this.track.barriers;
      for (let index = firstBarrierAtOrAfter(barriers, racer.distance); index < barriers.length; index += 1) {
        const barrier = barriers[index];
        if (barrier.distance >= target.distance) break;
        if (this.barrierAlive(barrier, racer) && Math.abs(barrier.x - x) < barrier.halfWidth) return null;
      }
    }
    return target;
  }

  isSabotageBarrier(barrier) {
    return barrier.kind === 'cone' || barrier.kind === 'conePair' || barrier.kind === 'roadblock';
  }

  destroyBarrier(barrier, racer, cause = 'shot') {
    if (this.timed) {
      const bit = 1 << racer.slot;
      if (barrier.destroyedMask & bit) return false;
      barrier.destroyedMask |= bit;
      if (racer.isPlayer) barrier.destroyedAt = this.elapsed;
    } else {
      if (barrier.destroyedAt !== null) return false;
      barrier.destroyedAt = this.elapsed;
    }
    const shotSmash = cause === 'shot' && racer.active && this.timed;
    if (shotSmash && this.isSabotageBarrier(barrier)) this.scheduleSabotage(barrier, racer);
    const points = shotSmash ? racer.runScore.addSmash(barrier.kind, racer.nitro.active) : 0;
    this.emit('barrier', { racer, barrier, cause, points });
    if (shotSmash) {
      this.addRaceStyle(racer, 'smash');
      this.emit('smash', { racer, barrier, points });
    }
    return true;
  }

  addRaceStyle(racer, kind) {
    const { rankUps } = racer.style.add(kind);
    for (const up of rankUps) {
      racer.runScore.addBonus(up.bonus);
      if (up.rank === 'S') racer.comboRankFlag = true;
    }
    return rankUps;
  }

  damage(racer, source = null, cause = 'shot') {
    if (this.result || !racer.active || racer.invulnerability > 0) return false;
    racer.health -= 1;
    racer.invulnerability = RACE.invulnerability;
    racer.hitSlow = RACE.hitSlowDuration;
    racer.lastHitAt = this.elapsed;
    racer.speed *= RACE.hitSpeedFactor;
    if (source) source.hits += 1;
    this.emit('damage', { racer, source, cause });
    if (racer.health <= 0) {
      racer.health = 0;
      if (this.timed) {
        racer.status = 'respawning';
        racer.respawnTicks = RACE.timedRespawnTicks;
        racer.nitro.abort();
        racer.feverTimer = 0;
        racer.feverCooldown = RACE.feverCooldown;
        racer.drafting = false;
        racer.draftTargetId = null;
        racer.draftTime = 0;
        racer.draftChargeTimer = 0;
        racer.slingshotTimer = 0;
        racer.speed = Math.min(racer.speed, Math.max(WORLD.baseSpeed, racer.speed) * RACE.respawnSpeedFactor);
        this.emit('wipeout', { racer, source, cause });
      } else {
        racer.status = 'eliminated';
        racer.eliminatedAt = this.elapsed;
        racer.eliminatedReason = 'health';
        racer.nitro.abort();
        racer.speed = 0;
        if (source) {
          source.knockouts += 1;
          if (source === this.player && !this.humanMode) {
            const ammoBonus = this.contract.koBountyAmmo ?? RACE.koBountyAmmo;
            const nitroBonus = this.contract.koBountyNitro ?? 0;
            const addedAmmo = Math.min(ammoBonus, WORLD.ammoMagazine - source.ammo);
            source.ammo += addedAmmo;
            const addedNitro = nitroBonus > 0 ? source.nitro.add(nitroBonus).added : 0;
            this.emit('bounty', { racer: source, target: racer, addedAmmo, addedNitro });
          }
        }
        this.emit('eliminated', { racer, source });
      }
    }
    return true;
  }

  restoreRacer(racer) {
    if (this.timed) this.skipRespawnInteractions(racer);
    racer.status = 'racing';
    racer.health = racer.maxHealth ?? RACE.health;
    racer.invulnerability = RACE.respawnProtection;
    racer.hitSlow = 0;
    racer.shotCooldown = 0;
    racer.respawnTicks = 0;
    this.emit('respawn', { racer });
  }

  updateRounds(dt) {
    for (const shot of this.rounds) {
      const previous = shot.distance;
      shot.distance = Math.min(shot.startDistance + RACE.shotRange, previous + shot.speed * dt);
      shot.age += dt;
      let impact = Infinity;
      let target = null;

      const barriers = this.track.barriers;
      for (let index = firstBarrierAtOrAfter(barriers, Math.max(0, previous - 2)); index < barriers.length; index += 1) {
        const barrier = barriers[index];
        if (barrier.distance - barrier.halfDepth > shot.distance) break;
        if (!this.barrierAlive(barrier, shot.owner) || Math.abs(shot.x - barrier.x) > barrier.halfWidth + RACE.shotHalfWidth) continue;
        const near = barrier.distance - barrier.halfDepth;
        const fraction = impactFraction(previous, shot.distance, near, near, barrier.distance + barrier.halfDepth);
        if (fraction !== null && fraction < impact) {
          impact = fraction;
          target = barrier;
        }
      }
      if (this.timed) {
        for (const hazard of this.sabotagePool) {
          if (hazard.status !== 'active' || hazard.targetId !== shot.owner.id) continue;
          if (Math.abs(shot.x - hazard.x) > hazard.halfWidth + RACE.shotHalfWidth) continue;
          const near = hazard.distance - hazard.halfDepth;
          const fraction = impactFraction(previous, shot.distance, near, near, hazard.distance + hazard.halfDepth);
          if (fraction !== null && fraction < impact) {
            impact = fraction;
            target = hazard;
          }
        }
      }
      for (const racer of this.racers) {
        if (!racer.active || racer === shot.owner) continue;
        const fraction = impactFraction(previous, shot.distance, racer.prevDistance - WORLD.carRearZ, racer.distance - WORLD.carRearZ, racer.prevDistance - WORLD.carFrontZ);
        if (fraction === null || fraction >= impact) continue;
        const x = lerp(racer.prevX, racer.steering.x, fraction);
        if (Math.abs(shot.x - x) > WORLD.carCollisionHalfWidth + RACE.shotHalfWidth) continue;
        impact = fraction;
        target = racer;
      }

      if (target) {
        if (target instanceof Racer) {
          if (!this.damage(target, shot.owner)) this.emit('deflected', { racer: shot.owner, target });
        } else if (target.isHazard) {
          const hazardSource = this.racerById.get(target.sourceId) ?? null;
          const hazardId = target.hazardId;
          const hazardLane = target.lane;
          const hazardKind = target.kind;
          this.releaseHazard(target);
          this.emit('sabotage-cleared', {
            racer: shot.owner, source: hazardSource, target: shot.owner,
            lane: hazardLane, kind: hazardKind, hazardId,
          });
        } else {
          this.destroyBarrier(target, shot.owner);
        }
        shot.expired = true;
      } else if (shot.age >= RACE.shotMaxAge || shot.distance >= shot.startDistance + RACE.shotRange) {
        shot.expired = true;
      }
    }
    let active = 0;
    for (const shot of this.rounds) {
      if (shot.expired) continue;
      this.rounds[active] = shot;
      active += 1;
    }
    this.rounds.length = active;
  }

  updateBarriers() {
    for (const barrier of this.track.barriers) {
      if (barrier.destroyedAt !== null) continue;
      let target = null;
      let arrival = Infinity;
      for (const racer of this.racers) {
        if (!racer.active || !barrierHitsRacer(barrier, racer.distance, racer.steering.x)) continue;
        const fraction = arrivalFraction(racer, barrier.distance + WORLD.carFrontZ - barrier.halfDepth);
        if (fraction < arrival) {
          arrival = fraction;
          target = racer;
        }
      }
      if (target) {
        this.destroyBarrier(barrier, target, 'collision');
        this.damage(target, null, 'barrier');
      }
    }
  }

  updateTimedBarriers() {
    const barriers = this.track.barriers;
    for (const racer of this.racers) {
      if (!racer.active) continue;
      for (let cursor = Math.max(0, racer.barrierCursor); cursor < barriers.length; cursor += 1) {
        const barrier = barriers[cursor];
        if (!this.barrierAlive(barrier, racer)) continue;
        if (barrier.distance - racer.distance > WORLD.carRearZ + barrier.halfDepth + 1) break;
        if (racer.distance - barrier.distance > WORLD.carRearZ + barrier.halfDepth + 0.1) continue;
        if (!barrierHitsRacer(barrier, racer.distance, racer.steering.x)) continue;
        this.destroyBarrier(barrier, racer, 'collision');
        this.damage(racer, null, 'barrier');
        if (!racer.active) break;
      }
    }
  }

  collectPickup(pickup, collector) {
    if (!this.timed) {
      pickup.collectedBy = collector.id;
      let added = 1;
      if (pickup.type === 'ammo') {
        added = Math.min(pickup.count, WORLD.ammoMagazine - collector.ammo);
        collector.ammo += added;
      } else if (pickup.type === 'nitro') {
        added = collector.nitro.add(pickup.count).added;
      } else collector.coins += 1;
      this.emit('pickup', { racer: collector, pickup, added });
      return;
    }

    pickup.collectedMask |= 1 << collector.slot;
    if (pickup.type === 'coin') {
      const { points, tierUp } = collector.runScore.addCoin(collector.feverActive ? RACE.feverCoinMult : 1);
      collector.coins += 1;
      this.addRaceStyle(collector, 'coin');
      if (tierUp) this.addRaceStyle(collector, 'coinTier');
      this.addMomentum(collector, 'coin');
      let trailCompleted = false;
      let shielded = false;
      if (pickup.trailId !== null) {
        const count = (collector.trailProgress.get(pickup.trailId) ?? 0) + 1;
        collector.trailProgress.set(pickup.trailId, count);
        if (count >= pickup.trailLength && !collector.completedTrails.has(pickup.trailId)) {
          collector.completedTrails.add(pickup.trailId);
          shielded = collector.runScore.grantShield(1);
          collector.comboTrailFlag = true;
          trailCompleted = true;
          this.emit('trail-complete', { racer: collector, trailId: pickup.trailId, shielded });
        }
      }
      this.emit('pickup', { racer: collector, pickup, added: 1, points, tierUp, trailCompleted, shielded });
    } else if (pickup.type === 'ammo') {
      const added = Math.min(pickup.count, WORLD.ammoMagazine - collector.ammo);
      collector.ammo += added;
      this.addRaceStyle(collector, 'ammo');
      this.emit('pickup', { racer: collector, pickup, added });
    } else {
      const { added, overflow } = collector.nitro.add(pickup.count);
      const points = collector.runScore.addNitroPickup(added, overflow);
      this.addRaceStyle(collector, 'nitro');
      this.emit('pickup', { racer: collector, pickup, added, points });
    }
  }

  updatePickups(dt) {
    let minDistance = Infinity;
    let maxDistance = -Infinity;
    for (const racer of this.racers) {
      if (!racer.active) continue;
      const low = Math.min(racer.prevDistance, racer.distance);
      const high = Math.max(racer.prevDistance, racer.distance);
      if (low < minDistance) minDistance = low;
      if (high > maxDistance) maxDistance = high;
    }
    if (!Number.isFinite(minDistance)) return;
    const pickups = this.track.pickups;
    const start = firstPickupAtOrAfter(pickups, minDistance - 4);

    if (!this.timed) {
      for (let index = start; index < pickups.length; index += 1) {
        const pickup = pickups[index];
        if (pickup.distance > maxDistance + 14) break;
        if (pickup.collectedBy !== null) continue;
        let magnet = null;
        let magnetDistance = Infinity;
        for (const racer of this.racers) {
          const z = racer.distance - pickup.distance;
          const dx = Math.abs(pickup.x - racer.steering.x);
          if (!canCollect(racer, pickup) || !racer.nitro.active || z <= -13 || z >= 3.2 || dx >= WORLD.pickupMagnetRange) continue;
          const proximity = Math.abs(z) + dx;
          if (proximity < magnetDistance) {
            magnet = racer;
            magnetDistance = proximity;
          }
        }
        if (magnet) pickup.x = damp(pickup.x, magnet.steering.x, 8, dt);
      }
    }

    for (let index = start; index < pickups.length; index += 1) {
      const pickup = pickups[index];
      if (pickup.distance > maxDistance + 4) break;
      if (this.timed ? pickup.collectedMask === 0x3f : pickup.collectedBy !== null) continue;
      let collector = null;
      let arrival = Infinity;
      for (const racer of this.racers) {
        if (!canCollect(racer, pickup) || !this.pickupAvailable(pickup, racer)) continue;
        const z = racer.distance - pickup.distance;
        const prevZ = racer.prevDistance - pickup.distance;
        if (z < WORLD.pickupNearZ || prevZ > WORLD.pickupFarZ || Math.abs(pickup.x - racer.steering.x) >= WORLD.pickupHalfWidth) continue;
        const fraction = arrivalFraction(racer, pickup.distance + WORLD.pickupNearZ);
        if (fraction < arrival) {
          arrival = fraction;
          collector = racer;
        }
      }
      if (collector) this.collectPickup(pickup, collector);
    }
  }

  resolveBumps() {
    for (let i = 0; i < this.racers.length; i += 1) {
      const first = this.racers[i];
      if (!first.active) continue;
      for (let j = i + 1; j < this.racers.length; j += 1) {
        const second = this.racers[j];
        if (!second.active || Math.abs(first.steering.x - second.steering.x) >= WORLD.carCollisionHalfWidth * 1.75 || Math.abs(first.distance - second.distance) >= RACE.carGap) continue;
        const front = first.distance >= second.distance ? first : second;
        const rear = front === first ? second : first;
        rear.speed = Math.min(rear.speed, front.speed * RACE.bumpSpeedFactor);
        rear.distance = Math.max(rear.prevDistance, Math.min(rear.distance, front.distance - RACE.carGap));
      }
    }
  }

  compareClassic(a, b) {
    const order = { finished: 0, racing: 1, eliminated: 2 };
    const status = order[a.status] - order[b.status];
    if (status) return status;
    if (a.status === 'finished') return a.finishTime - b.finishTime || a.slot - b.slot;
    if (a.status === 'eliminated') return b.eliminatedAt - a.eliminatedAt || b.distance - a.distance || a.slot - b.slot;
    return b.distance - a.distance || a.slot - b.slot;
  }

  compareTimed(a, b) {
    const aOut = a.status === 'eliminated' ? 1 : 0;
    const bOut = b.status === 'eliminated' ? 1 : 0;
    if (aOut !== bOut) return aOut - bOut;
    if (aOut) return (b.eliminatedAt ?? 0) - (a.eliminatedAt ?? 0) || b.distance - a.distance || a.slot - b.slot;
    if (this.sprint) return b.runScore.score - a.runScore.score || b.distance - a.distance || a.slot - b.slot;
    return b.distance - a.distance || b.runScore.score - a.runScore.score || a.slot - b.slot;
  }

  refreshReferences() {
    for (let index = 0; index < this.rankOrder.length; index += 1) {
      const racer = this.rankOrder[index];
      if (racer.status === 'eliminated') {
        racer.referenceId = null;
        continue;
      }
      let reference = null;
      if (index === 0) {
        const next = this.rankOrder[1];
        if (next && next.inMatch) reference = next;
      } else {
        for (let cursor = index - 1; cursor >= 0; cursor -= 1) {
          if (this.rankOrder[cursor].inMatch) {
            reference = this.rankOrder[cursor];
            break;
          }
        }
      }
      racer.referenceId = reference ? reference.id : null;
    }
    this.playerReference = this.player.referenceId ? this.racerById.get(this.player.referenceId) ?? null : null;
  }

  updateRanking() {
    for (let index = 0; index < this.racers.length; index += 1) this.rankScratch[index] = this.racers[index];
    this.rankScratch.sort(this.rankComparator);
    this.rankOrder = this.rankScratch;
    this.rankById.clear();
    for (let index = 0; index < this.rankOrder.length; index += 1) this.rankById.set(this.rankOrder[index].id, index);
    if (this.timed) this.refreshReferences();
  }

  standings() {
    if (this.timed) {
      if (this.result && this.finalOrder) return this.finalOrder.slice();
      this.updateRanking();
      return this.rankOrder.slice();
    }
    return [...this.racers].sort(this.rankComparator);
  }

  addMomentum(racer, kind) {
    if (!this.timed || !racer.active) return;
    const gain = kind === 'coin' ? RACE.momentumCoin : kind === 'closeCall' ? RACE.momentumCloseCall : 0;
    if (gain <= 0 || racer.feverActive || racer.feverCooldown > 0) return;
    racer.momentum = clamp(racer.momentum + gain, 0, RACE.momentumMax);
    const penalty = gain * RACE.momentumRivalPenalty;
    for (const other of this.racers) {
      if (other === racer || other.referenceId !== racer.id) continue;
      if (other.feverActive || other.feverCooldown > 0) continue;
      other.momentum = Math.max(0, other.momentum - penalty);
    }
    if (racer.momentum >= RACE.momentumMax) {
      racer.momentum = 0;
      racer.feverTimer = RACE.feverSeconds;
      racer.feverCooldown = 0;
      this.emit('fever', { racer });
    }
  }

  clearFever() {
    for (const racer of this.racers) {
      racer.feverTimer = 0;
    }
  }

  draftQualifies(racer, other) {
    if (!other || other === racer || !other.active) return false;
    const gap = other.distance - racer.distance;
    if (gap < RACE.draftMinGap || gap > RACE.draftMaxGap) return false;
    if (other.steering.laneIndex() !== racer.steering.laneIndex()) return false;
    return Math.abs(other.steering.x - racer.steering.x) <= RACE.draftLaneTolerance;
  }

  prepareModifiers(dt = RACE.tick) {
    if (!this.timed) {
      const active = this.racers.filter((racer) => racer.active);
      for (const racer of this.racers) {
        racer.drafting = false;
        racer.draftTargetId = null;
        racer.rubberBandFactor = 1;
        if (!racer.active) continue;
        for (const other of active) {
          if (other === racer) continue;
          const gap = other.distance - racer.distance;
          if (gap >= 0.8 && gap <= RACE.slipstreamRange) {
            racer.drafting = true;
            racer.draftTargetId = other.id;
            break;
          }
        }
        if (!this.humanMode && racer !== this.player) {
          const delta = racer.distance - this.player.distance;
          if (delta > RACE.rubberBandMin) {
            racer.rubberBandFactor = 1 - Math.min(RACE.rubberBandMax, ((delta - RACE.rubberBandMin) / RACE.rubberBandRange) * RACE.rubberBandMax);
          } else if (delta < -RACE.rubberBandMin) {
            racer.rubberBandFactor = 1 + Math.min(RACE.rubberBandMax, ((-delta - RACE.rubberBandMin) / RACE.rubberBandRange) * RACE.rubberBandMax);
          }
        }
      }
      this.playerDrafting = this.player.drafting;
      return;
    }

    for (const racer of this.racers) {
      racer.rubberBandFactor = 1;
      const wasQualified = racer.drafting;
      const previousTargetId = racer.draftTargetId;
      const previous = previousTargetId ? this.racerById.get(previousTargetId) ?? null : null;
      let leftLane = false;
      if (wasQualified && previous && previous.active && racer.slingshotCooldown <= 0) {
        const gap = previous.distance - racer.distance;
        const aligned = previous.steering.laneIndex() === racer.steering.laneIndex() && Math.abs(previous.steering.x - racer.steering.x) <= RACE.draftLaneTolerance;
        if (!aligned && gap >= RACE.draftMinGap && gap <= RACE.draftMaxGap) leftLane = true;
      }
      let target = null;
      if (racer.active) {
        if (this.draftQualifies(racer, previous)) target = previous;
        else {
          const candidates = nearestRivals(this.racers, racer, RACE.draftMaxGap, this.racers.length - 1, this.draftCandidates);
          for (const other of candidates) {
            if (!this.draftQualifies(racer, other)) continue;
            if (!target || other.distance < target.distance || (other.distance === target.distance && other.slot < target.slot)) target = other;
          }
        }
      }
      if (!target) {
        racer.draftTargetId = null;
        racer.draftTime = 0;
        racer.draftChargeTimer = 0;
      } else if (target.id === previousTargetId) {
        racer.draftTime += dt;
      } else {
        racer.draftTargetId = target.id;
        racer.draftTime = dt;
        racer.draftChargeTimer = 0;
      }
      racer.drafting = Boolean(target) && racer.draftTime >= RACE.draftHoldSeconds - 1e-9;
      if (racer.drafting) {
        racer.draftChargeTimer = Math.min(RACE.draftNitroSeconds, racer.draftChargeTimer + dt);
        if (racer.draftChargeTimer >= RACE.draftNitroSeconds - 1e-9 && racer.nitro.charges < WORLD.nitroMaxCharges) {
          const added = racer.nitro.add(1).added;
          racer.draftChargeTimer = 0;
          if (added > 0) this.emit('draft-charge', { racer, added });
        }
      }
      if (leftLane) {
        racer.slingshotTimer = RACE.slingshotDuration;
        racer.slingshotCooldown = RACE.slingshotCooldown;
        racer.drafting = false;
        racer.draftTime = 0;
        racer.draftChargeTimer = 0;
        this.emit('slingshot', { racer, target: previous });
      }
    }
    this.playerDrafting = this.player.drafting;
  }

  updateRacerPasses(racer) {
    const barriers = this.track.barriers;
    while (racer.barrierCursor < barriers.length) {
      const barrier = barriers[racer.barrierCursor];
      if (racer.distance < barrier.distance + barrier.halfDepth + WORLD.carRearZ) break;
      racer.barrierCursor += 1;
      if (!this.barrierAlive(barrier, racer)) continue;
      racer.runScore.addBarrierPass(barrier.kind);
      const dx = Math.abs(barrier.x - racer.steering.x);
      const collision = WORLD.carCollisionHalfWidth + barrier.halfWidth;
      if (dx >= collision - 1e-6 && dx <= collision + RACE.raceCloseCallPad) {
        const points = racer.runScore.addCloseCall(barrier.kind, racer.nitro.active);
        this.addRaceStyle(racer, 'closeCall');
        this.addMomentum(racer, 'closeCall');
        this.emit('close-call', { racer, barrier, points });
      }
    }
  }

  updateRacerCoinMisses(racer) {
    const coins = this.coinPickups;
    while (racer.coinCursor < coins.length) {
      const pickup = coins[racer.coinCursor];
      if (racer.distance - pickup.distance <= WORLD.coinMissZ) break;
      racer.coinCursor += 1;
      if (pickup.collectedMask & (1 << racer.slot)) continue;
      const result = racer.runScore.missCoin();
      if (result.shielded) this.emit('shield-save', { racer });
    }
  }

  skipRespawnInteractions(racer) {
    const barriers = this.track.barriers;
    while (racer.barrierCursor < barriers.length && racer.distance >= barriers[racer.barrierCursor].distance + barriers[racer.barrierCursor].halfDepth + WORLD.carRearZ) {
      racer.barrierCursor += 1;
    }
    const coins = this.coinPickups;
    while (racer.coinCursor < coins.length && racer.distance - coins[racer.coinCursor].distance > WORLD.coinMissZ) {
      racer.coinCursor += 1;
    }
  }

  updateTimedProgress(dt) {
    for (const racer of this.racers) {
      if (!racer.active) {
        if (racer.respawning) this.skipRespawnInteractions(racer);
        continue;
      }
      const delta = racer.distance - racer.prevDistance;
      if (delta > 0) racer.runScore.addDistance(delta);
      racer.style.update(dt);
      this.updateRacerPasses(racer);
      this.updateRacerCoinMisses(racer);
    }
  }

  resolveCombos() {
    this.updateRanking();
    for (const racer of this.rankOrder) {
      const trail = racer.comboTrailFlag;
      const rank = racer.comboRankFlag;
      racer.comboTrailFlag = false;
      racer.comboRankFlag = false;
      if ((!trail && !rank) || !racer.active || racer.comboCooldown > 0) continue;
      const index = this.rankById.get(racer.id) ?? 0;
      const ahead = index > 0 ? this.rankOrder[index - 1] : null;
      const target = ahead && ahead.active ? ahead : null;
      if (!target) continue;
      racer.comboCooldown = RACE.comboCooldown;
      let shieldDrained = false;
      let pointsDrained = 0;
      if (target.runScore.shieldCharges > 0) {
        target.runScore.shieldCharges -= 1;
        shieldDrained = true;
      } else {
        const before = Math.max(0, target.runScore.score);
        const after = Math.max(0, before - RACE.comboDrain);
        target.runScore.score = after;
        pointsDrained = Math.floor(before - after);
      }
      this.emit('combo', {
        racer, target, shieldDrained, pointsDrained,
        sourceKind: trail && rank ? 'both' : trail ? 'trail' : 'rank',
      });
    }
  }

  hazardFor(racer) {
    for (const hazard of this.sabotagePool) {
      if (hazard.targetId === racer.id && (hazard.status === 'warning' || hazard.status === 'active')) return hazard;
    }
    return null;
  }

  playerWarningLanes() {
    this.warningScratch.length = 0;
    for (const hazard of this.sabotagePool) {
      if (hazard.targetId === this.player.id && hazard.status === 'warning') this.warningScratch.push(hazard.lane);
    }
    return this.warningScratch;
  }

  scheduleSabotage(barrier, shooter) {
    if (!this.timed || !shooter.active || !this.isSabotageBarrier(barrier) || shooter.sabotageCooldown > 0) return false;
    this.updateRanking();
    const index = this.rankById.get(shooter.id) ?? -1;
    if (index < 0) return false;
    const target = index === 0 ? this.rankOrder[1] : this.rankOrder[index - 1];
    if (!target || target === shooter || !target.active) return false;
    if (this.hazardFor(target)) return false;
    const record = this.sabotagePool.find((hazard) => hazard.status === 'free');
    if (!record) return false;
    const rule = OBSTACLES[barrier.kind] ?? OBSTACLES.cone;
    record.status = 'warning';
    record.hazardId = ++this.hazardSeq;
    record.sourceId = shooter.id;
    record.targetId = target.id;
    record.lane = barrier.lane;
    record.kind = barrier.kind;
    record.warnUntilTick = this.matchTick + RACE.sabotageWarningTicks;
    record.spawnDistance = 0;
    record.distance = 0;
    record.x = WORLD.lanes[record.lane];
    record.halfWidth = rule.width / 2;
    record.halfDepth = rule.depth / 2;
    record.expireTick = record.warnUntilTick + RACE.sabotageExpireTicks;
    shooter.sabotageCooldown = RACE.sabotageCooldown;
    this.emit('sabotage-warning', {
      source: shooter, target, lane: record.lane, kind: record.kind,
      hazardId: record.hazardId, warnTicks: RACE.sabotageWarningTicks,
    });
    return true;
  }

  releaseHazard(record) {
    record.status = 'free';
    record.targetId = null;
    record.sourceId = null;
    record.hazardId = 0;
    record.distance = 0;
  }

  sabotageSpotSafe(record, target, distance, targetLane) {
    const clearance = RACE.sabotageClearance;
    const ordinary = [false, false, false];
    for (const barrier of this.track.barriers) {
      if (!this.barrierAlive(barrier, target)) continue;
      if (Math.abs(barrier.distance - distance) > barrier.halfDepth + record.halfDepth + clearance) continue;
      ordinary[barrier.lane] = true;
    }
    if (ordinary[record.lane]) return false;
    for (const other of this.sabotagePool) {
      if (other === record || other.targetId !== target.id) continue;
      if (other.status === 'warning') ordinary[other.lane] = true;
      else if (other.status === 'active' && Math.abs(other.distance - distance) <= other.halfDepth + record.halfDepth + clearance) ordinary[other.lane] = true;
    }
    for (let lane = 0; lane < 3; lane += 1) {
      if (lane === record.lane || ordinary[lane]) continue;
      if (Math.abs(lane - targetLane) <= 1) return true;
    }
    return false;
  }

  placeSabotage(record, target) {
    const baseLead = Math.max(RACE.sabotageMinLead, target.speed * RACE.sabotageLeadFactor);
    const targetLane = target.steering.laneIndex();
    const attempts = Math.floor(RACE.sabotageLeadSearch / RACE.sabotageLeadStep) + 1;
    for (let attempt = 0; attempt < attempts; attempt += 1) {
      const distance = target.distance + baseLead + attempt * RACE.sabotageLeadStep;
      if (!this.sabotageSpotSafe(record, target, distance, targetLane)) continue;
      record.distance = distance;
      record.spawnDistance = distance;
      record.x = WORLD.lanes[record.lane];
      record.status = 'active';
      record.expireTick = this.matchTick + RACE.sabotageExpireTicks;
      return true;
    }
    return false;
  }

  updateSabotage() {
    if (!this.timed) return;
    for (const record of this.sabotagePool) {
      if (record.status === 'warning') {
        const target = this.racerById.get(record.targetId);
        const source = this.racerById.get(record.sourceId) ?? null;
        if (!target || !target.active) {
          this.releaseHazard(record);
          continue;
        }
        if (this.matchTick < record.warnUntilTick) continue;
        if (this.placeSabotage(record, target)) {
          this.emit('sabotage', {
            source, target, lane: record.lane, kind: record.kind,
            distance: record.distance, hazardId: record.hazardId,
          });
        } else {
          this.emit('sabotage-dodged', {
            source, target, lane: record.lane, kind: record.kind,
            hazardId: record.hazardId, reason: 'unsafe',
          });
          this.releaseHazard(record);
        }
      } else if (record.status === 'active') {
        const target = this.racerById.get(record.targetId);
        const source = this.racerById.get(record.sourceId) ?? null;
        if (!target || !target.active) {
          this.releaseHazard(record);
          continue;
        }
        if (this.matchTick > record.expireTick) {
          this.releaseHazard(record);
          continue;
        }
        if (barrierHitsRacer(record, target.distance, target.steering.x)) {
          const hit = this.damage(target, source, 'sabotage');
          this.emit('sabotage-hit', {
            target, source, lane: record.lane, kind: record.kind,
            hazardId: record.hazardId, blocked: !hit,
          });
          this.releaseHazard(record);
          continue;
        }
        if (target.distance - record.distance > WORLD.carRearZ + record.halfDepth + 1.2) {
          this.emit('sabotage-dodged', {
            source, target, lane: record.lane, kind: record.kind, hazardId: record.hazardId,
          });
          this.releaseHazard(record);
        }
      }
    }
  }

  updateComeback(dt) {
    if (this.humanMode) return;
    const racing = this.standings().filter((racer) => racer.active);
    const lastPlace = racing.length > 1 && racing[racing.length - 1] === this.player;
    if (!lastPlace) {
      this.comebackNitroTimer = Math.max(0, this.comebackNitroTimer - dt * 0.5);
      return;
    }
    if (!this.comebackAmmoGiven && this.player.ammo < RACE.comebackAmmo) {
      const added = Math.min(RACE.comebackAmmo, WORLD.ammoMagazine - this.player.ammo);
      this.player.ammo += added;
      this.comebackAmmoGiven = true;
      if (added > 0) this.emit('comeback', { racer: this.player, item: 'ammo', added });
    }
    if (this.player.nitro.charges === 0) {
      this.comebackNitroTimer += dt;
      if (this.comebackNitroTimer >= RACE.comebackNitroSeconds) {
        this.comebackNitroTimer = 0;
        const added = this.player.nitro.add(1).added;
        if (added > 0) this.emit('comeback', { racer: this.player, item: 'nitro', added });
      }
    } else {
      this.comebackNitroTimer = 0;
    }
  }

  finishTimed(reason) {
    if (this.result) return;
    this.clearFever();
    this.updateRanking();
    const order = this.rankOrder.slice();
    this.finalOrder = order;
    for (const racer of order) {
      racer.nitro.abort();
      racer.comboTrailFlag = false;
      racer.comboRankFlag = false;
      if (this.sprint && racer.inMatch) {
        racer.status = 'finished';
        racer.finishTime = this.elapsed;
      } else if (this.knockout && racer.inMatch) {
        racer.status = 'finished';
        racer.finishTime = this.elapsed;
      }
    }
    const position = order.indexOf(this.player) + 1;
    this.result = {
      reason: this.sprint ? 'time' : this.player.status === 'eliminated' ? 'eliminated' : reason,
      mode: this.format,
      format: this.format,
      timed: true,
      seed: this.seed,
      trackDistance: this.distance,
      position,
      total: order.length,
      time: this.elapsed,
      distance: Math.max(0, Math.floor(this.player.distance)),
      health: Math.max(0, this.player.health),
      maxHealth: this.player.maxHealth,
      hits: this.player.hits,
      knockouts: this.player.knockouts,
      coins: this.player.coins,
      score: Math.floor(this.player.runScore.score),
      standings: order.map((racer) => ({
        id: racer.id, name: racer.name, isPlayer: racer.isPlayer, status: racer.status,
        score: Math.floor(racer.runScore.score), distance: Math.max(0, Math.floor(racer.distance)),
        time: null, eliminatedReason: racer.eliminatedReason,
      })),
    };
  }

  updateTimedLifecycle() {
    this.updateRanking();
    if (this.sprint) {
      if (this.matchTick >= this.sprintTicks) this.finishTimed('time');
      return;
    }
    if (this.matchTick > 0 && this.matchTick % this.knockoutTicks === 0) {
      const eligible = this.rankOrder.filter((racer) => racer.inMatch);
      if (eligible.length > 1) {
        const out = eligible[eligible.length - 1];
        out.status = 'eliminated';
        out.eliminatedAt = this.elapsed;
        out.eliminatedReason = 'schedule';
        out.nitro.abort();
        out.speed = 0;
        out.feverTimer = 0;
        out.feverCooldown = RACE.feverCooldown;
        out.respawnTicks = 0;
        out.drafting = false;
        out.draftTargetId = null;
        out.draftTime = 0;
        this.emit('knockout', { racer: out });
        this.updateRanking();
      }
      if (this.rankOrder.filter((racer) => racer.inMatch).length <= 1) this.finishTimed('knockout');
    }
  }

  checkHumanFinish(dt) {
    for (const racer of this.racers) {
      if (racer.active && racer.distance >= this.distance) {
        racer.finishTime = this.elapsed - dt + arrivalFraction(racer, this.distance) * dt;
        racer.distance = this.distance;
        racer.status = 'finished';
        racer.nitro.abort();
      }
    }
    const finished = this.racers.filter((racer) => racer.status === 'finished');
    const eliminated = this.racers.filter((racer) => racer.status === 'eliminated');
    let winner = null;
    if (finished.length) {
      winner = finished.slice().sort((a, b) => a.finishTime - b.finishTime || a.slot - b.slot)[0];
    } else if (eliminated.length) {
      if (eliminated.length === this.racers.length) {
        winner = this.racers.slice().sort((a, b) => b.distance - a.distance || a.slot - b.slot)[0];
      } else {
        winner = this.racers.find((racer) => racer.status !== 'eliminated');
      }
    }
    if (!winner) return;
    const loser = this.racers.find((racer) => racer !== winner);
    if (winner.status !== 'finished') {
      winner.status = 'finished';
      winner.finishTime = winner.finishTime ?? this.elapsed;
    }
    for (const racer of this.racers) {
      racer.nitro.abort();
      racer.nitro.fx = 0;
    }
    const reason = loser.status === 'eliminated' ? 'eliminated' : 'finish';
    const local = this.player;
    const standings = [winner, loser].map((racer) => ({
      id: racer.id, name: racer.name, isPlayer: racer === local, seat: racer.slot,
      status: racer === winner ? 'finished' : 'eliminated',
      distance: Math.max(0, Math.floor(racer.distance)), time: racer.finishTime ?? null,
      health: Math.max(0, racer.health), hits: racer.hits, knockouts: racer.knockouts, coins: racer.coins,
    }));
    const roundRacers = this.racers.map((racer) => ({
      id: racer.id, name: racer.name, seat: racer.slot, userId: racer.userId ?? null,
      status: racer === winner ? 'finished' : 'eliminated',
      distance: Math.max(0, Math.floor(racer.distance)), time: racer.finishTime ?? null,
      health: Math.max(0, racer.health), maxHealth: racer.maxHealth ?? RACE.health,
      hits: racer.hits, knockouts: racer.knockouts, coins: racer.coins,
    }));
    this.result = {
      reason,
      mode: this.format,
      format: this.format,
      timed: false,
      online: true,
      seed: this.seed,
      trackDistance: this.distance,
      position: winner === local ? 1 : 2,
      total: this.racers.length,
      time: winner.finishTime ?? this.elapsed,
      distance: Math.max(0, Math.floor(local.distance)),
      health: Math.max(0, local.health),
      maxHealth: local.maxHealth,
      hits: local.hits,
      knockouts: local.knockouts,
      coins: local.coins,
      score: 0,
      winnerId: winner.id,
      winnerSeat: winner.slot,
      winnerName: winner.name,
      loserId: loser.id,
      loserName: loser.name,
      standings,
      roundRacers,
    };
  }

  checkFinish(dt) {
    if (this.humanMode) {
      this.checkHumanFinish(dt);
      return;
    }
    for (const racer of this.racers) {
      if (racer.active && racer.distance >= this.distance) {
        racer.finishTime = this.elapsed - dt + arrivalFraction(racer, this.distance) * dt;
        racer.distance = this.distance;
        racer.status = 'finished';
        racer.nitro.abort();
      }
    }
    let reason = null;
    if (this.player.status === 'eliminated') reason = 'eliminated';
    else if (this.player.status === 'finished') reason = 'finish';
    else if (this.racers.every((racer) => racer === this.player || racer.status === 'eliminated')) {
      this.player.status = 'finished';
      this.player.finishTime = this.elapsed;
      reason = 'last-survivor';
    }
    if (!reason) return;
    this.player.nitro.abort();
    this.player.nitro.fx = 0;
    const standings = this.standings();
    this.result = {
      reason,
      mode: this.format,
      format: this.format,
      timed: false,
      seed: this.seed,
      trackDistance: this.distance,
      position: standings.indexOf(this.player) + 1,
      total: standings.length,
      time: this.player.finishTime ?? this.elapsed,
      distance: Math.max(0, Math.floor(this.player.distance)),
      health: this.player.health,
      maxHealth: this.player.maxHealth,
      hits: this.player.hits,
      knockouts: this.player.knockouts,
      coins: this.player.coins,
      score: 0,
      standings: standings.map((racer) => ({
        id: racer.id, name: racer.name, isPlayer: racer.isPlayer, status: racer.status,
        distance: Math.max(0, Math.floor(racer.distance)), time: racer.finishTime,
      })),
    };
  }

  presentation() {
    const frame = this.frame;
    frame.format = this.format;
    frame.timed = this.timed;
    frame.elapsed = this.elapsed;
    frame.clock = this.remainingTime;
    frame.remainingTime = this.remainingTime;
    frame.score = Math.floor(this.player.runScore.score);
    frame.position = (this.rankById.get(this.player.id) ?? 0) + 1;
    frame.total = this.racers.length;
    frame.momentum = this.player.momentum;
    frame.maxMomentum = RACE.momentumMax;
    frame.referenceName = this.playerReference?.name ?? '';
    frame.referenceMomentum = this.playerReference?.momentum ?? 0;
    frame.feverActive = this.player.feverActive;
    frame.feverTime = this.player.feverTimer;
    frame.feverCooldown = this.player.feverCooldown;
    frame.draftProgress = clamp(this.player.draftTime / RACE.draftHoldSeconds, 0, 1);
    frame.draftTime = this.player.draftTime;
    frame.draftTargetId = this.player.draftTargetId;
    frame.slingshotTimer = this.player.slingshotTimer;
    frame.spectating = this.timed && this.player.status === 'eliminated' && !this.result;
    frame.spectatorRank = frame.spectating ? frame.position : 0;
    frame.knockoutRound = this.knockout ? Math.min(this.knockoutTotal, Math.floor(this.matchTick / this.knockoutTicks)) : 0;
    frame.knockoutTotal = this.knockoutTotal;
    for (let index = 0; index < this.rankOrder.length; index += 1) {
      const racer = this.rankOrder[index];
      const slot = frame.pack[index];
      slot.id = racer.id;
      slot.name = racer.name;
      slot.accent = racer.accent;
      slot.slot = racer.slot;
      slot.isPlayer = racer.isPlayer;
      slot.rank = index + 1;
      slot.distance = racer.distance;
      slot.score = Math.floor(racer.runScore.score);
      slot.status = racer.status;
      slot.eliminated = racer.status === 'eliminated';
      slot.inMatch = racer.inMatch;
    }
    frame.pack.length = this.rankOrder.length;
    frame.warnings = this.playerWarningLanes();
    return frame;
  }

  snapshot() {
    const player = this.player;
    const hazards = [];
    for (const hazard of this.sabotagePool) {
      if (hazard.status !== 'warning' && hazard.status !== 'active') continue;
      hazards.push({
        eventId: hazard.hazardId, hazardId: hazard.hazardId, sourceId: hazard.sourceId, targetId: hazard.targetId,
        lane: hazard.lane, kind: hazard.kind, status: hazard.status,
        warningUntilTick: hazard.warnUntilTick, warnUntilTick: hazard.warnUntilTick,
        spawnDistance: hazard.spawnDistance, distance: hazard.distance, expireTick: hazard.expireTick,
      });
    }
    const round3 = (value) => Math.round(value * 1000) / 1000;
    return {
      version: RACER_STATE_VERSION,
      tick: this.matchTick,
      format: this.format,
      elapsedTime: this.elapsed,
      remainingTime: this.remainingTime,
      countdown: this.countdown,
      localRacerId: this.localRacerId,
      racers: this.rankOrder.map((racer) => createRacerState(racer)),
      hazards,
      projectiles: this.rounds.map((shot) => ({
        ownerId: shot.owner.id, ownerSeat: shot.owner.slot,
        x: round3(shot.x), distance: round3(shot.distance), age: round3(shot.age),
      })),
      barriersDestroyed: this.track.barriers
        .filter((barrier) => barrier.destroyedAt !== null)
        .map((barrier) => [barrier.id, round3(barrier.destroyedAt)]),
      pickupsChanged: this.track.pickups
        .filter((pickup) => pickup.collectedBy !== null || Math.abs(pickup.x - WORLD.lanes[pickup.lane]) > 0.005)
        .map((pickup) => [pickup.id, pickup.collectedBy, round3(pickup.x)]),
      visibleBarriers: this.track.barriers
        .filter((barrier) => this.barrierVisibleForPlayer(barrier) && barrier.distance >= player.distance - 12 && barrier.distance <= player.distance + RACE.visualFar)
        .map((barrier) => ({ id: barrier.id, kind: barrier.kind, lane: barrier.lane, distance: barrier.distance })),
      visiblePickups: this.track.pickups
        .filter((pickup) => this.pickupVisibleForPlayer(pickup) && pickup.distance >= player.distance - 4 && pickup.distance <= player.distance + RACE.visualFar)
        .map((pickup) => ({ id: pickup.id, type: pickup.type, lane: pickup.lane, distance: pickup.distance, count: pickup.count })),
      result: this.result,
    };
  }

  step(dt) {
    if (this.result) return;
    if (this.countdown > 0) {
      this.countdown = Math.max(0, this.countdown - dt);
      if (this.countdown === 0) {
        for (const racer of this.racers) racer.speed = WORLD.baseSpeed * racer.pace;
        this.emit('go');
      }
      return;
    }
    this.matchTick += 1;
    if (this.timed) this.elapsed = this.matchTick * RACE.tick;
    else this.elapsed += dt;
    this.updateRanking();
    this.prepareModifiers(dt);
    for (const racer of this.racers) {
      if (!racer.active) continue;
      racer.bot?.update(this, racer, dt);
    }
    for (const racer of this.racers) {
      if (racer.active) {
        const events = racer.update(dt);
        if (racer === this.player && events.restOver && racer.nitro.charges > 0) this.emit('boost-ready', { racer });
        if (events.feverEnded) this.emit('fever-end', { racer });
      } else if (racer.respawning) {
        if (racer.updateRespawn(dt)) this.restoreRacer(racer);
      }
    }
    if (this.timed) this.updateTimedProgress(dt);
    this.resolveBumps();
    this.updateRounds(dt);
    if (this.timed) this.updateTimedBarriers();
    else this.updateBarriers();
    this.updatePickups(dt);
    if (this.timed) {
      this.updateSabotage();
      this.resolveCombos();
      this.updateTimedLifecycle();
    } else {
      this.updateComeback(dt);
      this.checkFinish(dt);
    }
  }

  update(dt) {
    if (this.result || !Number.isFinite(dt) || dt <= 0) return;
    this.accumulator += clamp(dt, 0, 0.1);
    while (this.accumulator + 1e-9 >= RACE.tick && !this.result) {
      this.accumulator = Math.max(0, this.accumulator - RACE.tick);
      this.step(RACE.tick);
    }
  }
}
