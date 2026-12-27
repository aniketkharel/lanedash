import { RACE, WORLD } from '../../core/config.js';
import { clamp } from '../../core/utils.js';

export class BotController {
  constructor(rules, personality, lane, rng, { timed = false, slot = 0 } = {}) {
    this.rules = rules;
    const profile = typeof personality === 'object' && personality !== null ? personality : { aggression: personality };
    this.aggression = rules.aggression * (profile.aggression ?? 1);
    this.aimBias = profile.aim ?? 1;
    this.pickupBias = profile.pickup ?? 1;
    this.coinBias = profile.coin ?? 1;
    this.boostBias = profile.boost ?? 1;
    this.targetLane = lane;
    this.rng = rng;
    this.timed = timed;
    this.slot = slot;
    this.commandSeq = 0;
    this.nextDecision = rng() * rules.reaction;
  }

  update(race, racer, dt) {
    if (this.timed) {
      if ((race.matchTick + this.slot * 3) % RACE.botDecisionTicks === 0) this.decide(race, racer);
    } else {
      this.nextDecision -= dt;
      if (this.nextDecision <= 0) {
        this.nextDecision = this.rules.reaction * (0.8 + this.rng() * 0.4);
        this.decide(race, racer);
      }
    }
    const hazard = race.hazardFor(racer);
    if (hazard) this.evade(race, racer, hazard);
    const targetX = WORLD.lanes[this.targetLane];
    const steer = clamp((targetX - racer.steering.x) * 4 - racer.steering.velocity * 0.12, -1, 1);
    race.submitCommand({ racerId: racer.id, steer });
  }

  evade(race, racer, hazard) {
    const ahead = hazard.status === 'active' ? hazard.distance - racer.distance : Infinity;
    if (hazard.status === 'active' && (ahead < -2 || ahead > Math.max(42, racer.speed * 1.5))) return;
    if (this.targetLane !== hazard.lane) return;
    const current = racer.steering.laneIndex();
    const options = [];
    for (const lane of [current - 1, current + 1, 0, 1, 2]) {
      if (lane < 0 || lane > 2 || lane === hazard.lane || options.includes(lane)) continue;
      options.push(lane);
    }
    for (const lane of options) {
      const x = WORLD.lanes[lane];
      let blocked = false;
      for (const barrier of race.track.barriers) {
        if (!race.barrierAlive(barrier, racer)) continue;
        const gap = barrier.distance - racer.distance;
        if (gap < -2) continue;
        if (gap > Math.max(18, racer.speed * 0.75)) break;
        if (barrier.lane === lane && Math.abs(barrier.x - x) < barrier.halfWidth + WORLD.carCollisionHalfWidth + 0.15) {
          blocked = true;
          break;
        }
      }
      if (!blocked) {
        this.targetLane = lane;
        return;
      }
    }
  }

  submitAction(race, racer, action) {
    this.commandSeq += 1;
    race.submitCommand({ racerId: racer.id, seq: this.commandSeq, ...action });
  }

  decide(race, racer) {
    const { rules } = this;
    const lookahead = Math.max(24, racer.speed * rules.lookahead);
    let row = null;
    for (const item of race.track.rows) {
      if (item.end + WORLD.carRearZ + 0.15 < racer.distance) continue;
      let alive = false;
      for (const barrier of item.barriers) {
        if (race.barrierAlive(barrier, racer)) {
          alive = true;
          break;
        }
      }
      if (alive) {
        row = item;
        break;
      }
    }
    const rowClose = row && row.distance - racer.distance < lookahead;
    let blockedMask = 0;
    if (rowClose) {
      for (const barrier of row.barriers) {
        if (race.barrierAlive(barrier, racer)) blockedMask |= 1 << barrier.lane;
      }
    }
    const hazard = race.hazardFor(racer);
    if (hazard && (hazard.status === 'warning' || hazard.distance - racer.distance < lookahead + 16)) blockedMask |= 1 << hazard.lane;
    const currentLane = racer.steering.laneIndex();

    const pickups = race.track.pickups;
    let pickupStart = 0;
    let pickupEnd = pickups.length;
    while (pickupStart < pickupEnd) {
      const middle = (pickupStart + pickupEnd) >> 1;
      if (pickups[middle].distance < racer.distance) pickupStart = middle + 1;
      else pickupEnd = middle;
    }

    let best = -Infinity;
    for (let lane = 0; lane < 3; lane += 1) {
      if (blockedMask & (1 << lane)) continue;
      const x = WORLD.lanes[lane];
      let value = -Math.abs(lane - currentLane) * 1.35;
      if (lane === this.targetLane) value += 0.65;

      for (let index = pickupStart; index < pickups.length; index += 1) {
        const pickup = pickups[index];
        if (pickup.distance - racer.distance > lookahead) break;
        if (pickup.lane !== lane || !race.pickupAvailable(pickup, racer)) continue;
        if (pickup.type === 'ammo' && racer.ammo < WORLD.ammoMagazine) value += (racer.ammo < 2 ? 3.5 : 1.1) * this.pickupBias;
        else if (pickup.type === 'nitro' && racer.nitro.charges < WORLD.nitroMaxCharges) value += 2.1 * this.pickupBias;
        else if (pickup.type === 'coin') value += 0.25 * this.coinBias;
      }

      if (racer.ammo > 0 && race.targetAhead(racer, rules.aimRange, x)) value += this.aggression * this.aimBias * 2.3;
      for (const rival of race.racers) {
        if (rival === racer || !rival.active) continue;
        if (Math.abs(rival.distance - racer.distance) < 6 && Math.abs(rival.steering.x - x) < 1.35) value -= 1.8;
        if (this.timed) {
          const gap = rival.distance - racer.distance;
          if (gap >= RACE.draftMinGap && gap <= RACE.draftMaxGap && Math.abs(rival.steering.x - x) <= RACE.draftLaneTolerance) value += 0.75;
        }
      }
      value += (this.rng() - 0.5) * rules.error * 2;
      if (value > best) {
        best = value;
        this.targetLane = lane;
      }
    }

    if (rowClose && row.distance - racer.distance < 8 && (blockedMask & (1 << currentLane)) === 0 && Math.abs(racer.steering.x - WORLD.lanes[currentLane]) < 0.4) {
      this.targetLane = currentLane;
    }

    const aligned = Math.abs(racer.steering.x - WORLD.lanes[currentLane]) < 0.65;
    const fireChance = clamp(this.aggression * this.aimBias, 0.04, 0.97);
    if (racer.ammo > 0 && racer.shotCooldown <= 0 && aligned && this.rng() < fireChance) {
      const rival = race.targetAhead(racer, rules.aimRange);
      let blocker = false;
      if (rowClose) {
        for (const barrier of row.barriers) {
          if (!race.barrierAlive(barrier, racer) || barrier.lane !== currentLane) continue;
          const gap = barrier.distance - racer.distance;
          if (gap > 0 && gap < 18) {
            blocker = true;
            break;
          }
        }
      }
      if (rival || (blocker && this.targetLane === currentLane)) this.submitAction(race, racer, { fire: true });
    }

    const settled = Math.abs(racer.steering.x - WORLD.lanes[this.targetLane]) < 0.5;
    const boostChance = clamp(rules.boostChance * this.boostBias, 0.03, 0.95);
    if (settled && racer.nitro.ready && racer.hitSlow <= 0 && this.rng() < boostChance) this.submitAction(race, racer, { boost: true });
  }
}
