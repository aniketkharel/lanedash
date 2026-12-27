import { RACE, WORLD } from '../../core/config.js';
import { damp } from '../../core/utils.js';
import { NitroSystem } from '../nitro.js';
import { RunScore } from '../score.js';
import { DriftSteering } from '../steering.js';
import { StyleSystem } from '../style.js';
import { accentForRacer } from './state.js';

export class Racer {
  constructor({
    id = 'player', name, lane, slot = 0, distance = 0, pace = 1, paint = null, bot = null,
    health = RACE.health, nitro = RACE.startingNitro, ammo = RACE.startingAmmo, timed = false,
  }) {
    this.id = id;
    this.name = name;
    this.paint = paint;
    this.bot = bot;
    this.pace = pace;
    this.slot = slot;
    this.isPlayer = slot === 0;
    this.accent = accentForRacer(id, slot);
    this.timed = timed;
    this.steering = new DriftSteering();
    this.steering.reset(WORLD.lanes[lane]);
    this.nitro = new NitroSystem();
    this.nitro.reset(nitro);
    this.runScore = new RunScore();
    this.style = new StyleSystem();
    this.maxHealth = health;
    this.distance = distance;
    this.prevDistance = distance;
    this.prevX = this.steering.x;
    this.speed = 0;
    this.health = health;
    this.ammo = ammo;
    this.invulnerability = 0;
    this.hitSlow = 0;
    this.shotCooldown = 0;
    this.sabotageCooldown = 0;
    this.drafting = false;
    this.draftTargetId = null;
    this.draftTime = 0;
    this.draftChargeTimer = 0;
    this.slingshotTimer = 0;
    this.slingshotCooldown = 0;
    this.comboCooldown = 0;
    this.momentum = 0;
    this.feverTimer = 0;
    this.feverCooldown = 0;
    this.referenceId = null;
    this.respawnTicks = 0;
    this.rubberBandFactor = 1;
    this.hits = 0;
    this.knockouts = 0;
    this.coins = 0;
    this.status = 'racing';
    this.finishTime = null;
    this.eliminatedAt = null;
    this.eliminatedReason = null;
    this.lastHitAt = null;
    this.barrierCursor = 0;
    this.coinCursor = 0;
    this.trailProgress = new Map();
    this.completedTrails = new Set();
    this.comboTrailFlag = false;
    this.comboRankFlag = false;
    this.lastCommandSeq = 0;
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

  get respawnTimer() {
    return this.respawnTicks > 0 ? this.respawnTicks * RACE.tick : 0;
  }

  get feverActive() {
    return this.feverTimer > 0;
  }

  update(dt) {
    this.prevDistance = this.distance;
    this.prevX = this.steering.x;
    this.invulnerability = Math.max(0, this.invulnerability - dt);
    this.hitSlow = Math.max(0, this.hitSlow - dt);
    this.shotCooldown = Math.max(0, this.shotCooldown - dt);
    this.sabotageCooldown = Math.max(0, this.sabotageCooldown - dt);
    this.slingshotCooldown = Math.max(0, this.slingshotCooldown - dt);
    this.slingshotTimer = Math.max(0, this.slingshotTimer - dt);
    this.comboCooldown = Math.max(0, this.comboCooldown - dt);
    const events = { ended: false, restOver: false, feverEnded: false };
    if (this.timed) {
      if (this.feverTimer > 0) {
        this.feverTimer = Math.max(0, this.feverTimer - dt);
        if (this.feverTimer <= 1e-9) {
          this.feverTimer = 0;
          this.feverCooldown = RACE.feverCooldown;
          events.feverEnded = true;
        }
      } else if (this.feverCooldown > 0) {
        this.feverCooldown = Math.max(0, this.feverCooldown - dt);
      }
    }
    Object.assign(events, this.nitro.update(dt * (!this.timed && this.drafting ? RACE.draftNitroRecovery : 1)));
    this.steering.update(dt);
    const cruise = Math.min(WORLD.maxSpeed, WORLD.baseSpeed + Math.max(0, this.distance) * WORLD.speedRamp);
    const draftFactor = this.drafting ? 1 + RACE.slipstreamBonus : 1;
    const slingshotFactor = this.timed && this.slingshotTimer > 0 ? 1 + RACE.slingshotBonus : 1;
    const speedFactor = this.timed
      ? Math.max(draftFactor, slingshotFactor, this.nitro.speedMultiplier)
      : this.nitro.speedMultiplier * draftFactor;
    const targetSpeed =
      cruise *
      this.pace *
      speedFactor *
      (this.hitSlow > 0 ? RACE.hitSpeedFactor : 1) *
      this.rubberBandFactor;
    this.speed = damp(this.speed, targetSpeed, this.nitro.active ? 4.5 : 2.6, dt);
    this.distance += this.speed * dt;
    return events;
  }

  updateRespawn(dt) {
    this.prevDistance = this.distance;
    this.prevX = this.steering.x;
    this.invulnerability = Math.max(0, this.invulnerability - dt);
    this.hitSlow = Math.max(0, this.hitSlow - dt);
    this.shotCooldown = 0;
    this.sabotageCooldown = Math.max(0, this.sabotageCooldown - dt);
    this.slingshotCooldown = Math.max(0, this.slingshotCooldown - dt);
    this.comboCooldown = Math.max(0, this.comboCooldown - dt);
    this.feverCooldown = Math.max(0, this.feverCooldown - dt);
    this.respawnTicks = Math.max(0, this.respawnTicks - 1);
    this.steering.update(dt);
    const cruise = Math.min(WORLD.maxSpeed, WORLD.baseSpeed + Math.max(0, this.distance) * WORLD.speedRamp);
    const targetSpeed = cruise * this.pace * RACE.respawnSpeedFactor;
    this.speed = damp(this.speed, targetSpeed, 4, dt);
    this.distance += this.speed * dt;
    return this.respawnTicks === 0;
  }
}
