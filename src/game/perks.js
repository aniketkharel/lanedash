import { clamp } from '../core/utils.js';

export const PERK_TRACK = [
  { id: 'trailMagnet', name: 'Trail Magnet', at: 150 },
  { id: 'extendedShield', name: 'Extended Shield', at: 350 },
  { id: 'nitroOvercharge', name: 'Nitro Overcharge', at: 600 },
  { id: 'twinShot', name: 'Twin Shot', at: 900 },
  { id: 'styleSurge', name: 'Style Surge', at: 1300 },
  { id: 'feverHorizon', name: 'Fever Horizon', at: 1800 },
];

export const PERK_RULES = {
  magnetSeconds: 2,
  magnetCooldown: 6,
  surgeCoins: 8,
  feverSeconds: 6,
  feverStreak: 30,
  feverCoinMult: 1.5,
  feverShotCooldown: 0.45,
};

const indices = Object.fromEntries(PERK_TRACK.map((perk, index) => [perk.id, index]));

export class RunPerks {
  constructor() {
    this.reset();
  }

  reset(enabled = false) {
    this.enabled = enabled;
    this.distance = 0;
    this.unlocked = 0;
    this.magnetTime = 0;
    this.magnetCooldown = 0;
    this.surgeQueued = false;
    this.surgeUsed = false;
    this.feverTime = 0;
    this.feverUsed = false;
    this.shotCooldown = 0;
  }

  has(id) {
    return this.unlocked > indices[id];
  }

  advance(dt, distance) {
    if (!this.enabled) return null;
    this.distance = distance;
    this.magnetTime = Math.max(0, this.magnetTime - dt);
    this.magnetCooldown = Math.max(0, this.magnetCooldown - dt);
    this.feverTime = Math.max(0, this.feverTime - dt);
    this.shotCooldown = Math.max(0, this.shotCooldown - dt);

    const previous = this.unlocked;
    while (this.unlocked < PERK_TRACK.length && distance >= PERK_TRACK[this.unlocked].at) {
      this.unlocked += 1;
    }
    return previous === this.unlocked ? null : PERK_TRACK.slice(previous, this.unlocked);
  }

  triggerTrail() {
    if (!this.has('trailMagnet') || this.magnetCooldown > 0) return false;
    this.magnetTime = PERK_RULES.magnetSeconds;
    this.magnetCooldown = PERK_RULES.magnetCooldown;
    return true;
  }

  queueSurge(rank) {
    if (!this.has('styleSurge') || rank !== 'S' || this.surgeUsed) return;
    this.surgeUsed = true;
    this.surgeQueued = true;
  }

  consumeSurge() {
    this.surgeQueued = false;
  }

  triggerFever(multiplier, streak) {
    if (!this.has('feverHorizon') || this.feverUsed || multiplier < 5 || streak < PERK_RULES.feverStreak) return false;
    this.feverUsed = true;
    this.feverTime = PERK_RULES.feverSeconds;
    return true;
  }

  recordShot() {
    if (this.feverActive) this.shotCooldown = PERK_RULES.feverShotCooldown;
  }

  endEffects() {
    this.magnetTime = 0;
    this.feverTime = 0;
  }

  get magnetActive() {
    return this.magnetTime > 0;
  }

  get feverActive() {
    return this.feverTime > 0;
  }

  get next() {
    return PERK_TRACK[this.unlocked] ?? null;
  }

  get progress() {
    if (!this.next) return 1;
    const start = PERK_TRACK[this.unlocked - 1]?.at ?? 0;
    return clamp((this.distance - start) / (this.next.at - start), 0, 1);
  }
}
