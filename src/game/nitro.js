import { WORLD } from '../core/config.js';
import { clamp, damp } from '../core/utils.js';

export class NitroSystem {
  constructor() {
    this.reset(WORLD.startingNitro);
  }

  reset(charges = WORLD.startingNitro, modifiers = {}) {
    this.charges = clamp(charges, 0, WORLD.nitroMaxCharges);
    this.active = false;
    this.time = 0;
    this.cooldown = 0;
    this.fx = 0;
    this.duration = WORLD.boostDuration * (modifiers.durationMult ?? 1);
    this.cooldownDuration = WORLD.boostCooldown * (modifiers.cooldownMult ?? 1);
  }

  get ready() {
    return !this.active && this.cooldown <= 0 && this.charges > 0;
  }

  get cooling() {
    return !this.active && this.cooldown > 0;
  }

  get speedMultiplier() {
    return this.active ? WORLD.boostSpeedMult : 1;
  }

  get progress() {
    if (this.active) return clamp(this.time / this.duration, 0, 1);
    if (this.cooling) return clamp(1 - this.cooldown / this.cooldownDuration, 0, 1);
    return this.charges > 0 ? 1 : 0;
  }

  tryActivate() {
    if (!this.ready) return false;
    this.charges -= 1;
    this.active = true;
    this.time = this.duration;
    this.cooldown = 0;
    return true;
  }

  add(count) {
    const before = this.charges;
    this.charges = Math.min(WORLD.nitroMaxCharges, before + count);
    const added = this.charges - before;
    return { added, overflow: count - added };
  }

  update(dt) {
    const events = { ended: false, restOver: false };

    if (this.active) {
      this.time = Math.max(0, this.time - dt);
      if (this.time === 0) {
        this.active = false;
        this.cooldown = this.cooldownDuration;
        events.ended = true;
      }
    } else if (this.cooldown > 0) {
      this.cooldown = Math.max(0, this.cooldown - dt);
      if (this.cooldown === 0) events.restOver = true;
    }

    this.fx = damp(this.fx, this.active ? 1 : 0, this.active ? 9 : 5, dt);
    return events;
  }

  abort() {
    this.active = false;
    this.time = 0;
    this.cooldown = 0;
  }
}
