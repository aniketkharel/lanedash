import { WORLD } from '../core/config.js';
import { clamp, damp } from '../core/utils.js';

export class DriftSteering {
  constructor() {
    this.reset(0);
  }

  reset(x = 0) {
    this.x = x;
    this.velocity = 0;
    this.input = 0;
    this.touchTarget = null;
    this.roll = 0;
    this.yaw = 0;
  }

  setInput(value) {
    this.touchTarget = null;
    this.input = clamp(value, -1, 1);
  }

  moveTouch(delta) {
    this.input = 0;
    this.touchTarget = clamp((this.touchTarget ?? this.x) + delta, -WORLD.carMaxX, WORLD.carMaxX);
  }

  cancelTouch() {
    if (this.touchTarget === null) return;
    this.touchTarget = null;
    this.velocity = 0;
  }

  update(dt) {
    if (this.touchTarget !== null) {
      const previous = this.x;
      const reach = WORLD.touchLateralSpeed * dt;
      this.x += clamp(damp(this.x, this.touchTarget, WORLD.touchFollowRate, dt) - this.x, -reach, reach);
      this.velocity = (this.x - previous) / Math.max(dt, 0.001);
      if (Math.abs(this.touchTarget - this.x) < 0.01) {
        this.x = this.touchTarget;
        this.touchTarget = null;
        this.velocity = 0;
      }
    } else {
      const targetVelocity = this.input * WORLD.lateralSpeed;
      const rate = this.input !== 0 ? WORLD.lateralAccel : WORLD.lateralBrake;
      this.velocity = damp(this.velocity, targetVelocity, rate, dt);
      this.x += this.velocity * dt;
    }

    if (this.x > WORLD.carMaxX) {
      this.x = WORLD.carMaxX;
      if (this.velocity > 0) this.velocity = 0;
    } else if (this.x < -WORLD.carMaxX) {
      this.x = -WORLD.carMaxX;
      if (this.velocity < 0) this.velocity = 0;
    }

    this.roll = damp(this.roll, clamp(-this.velocity * WORLD.steerRoll, -WORLD.maxRoll, WORLD.maxRoll), WORLD.steerLeanRate, dt);
    this.yaw = damp(this.yaw, clamp(-this.velocity * WORLD.steerYaw, -WORLD.maxYaw, WORLD.maxYaw), WORLD.steerLeanRate, dt);
    return this;
  }

  laneIndex() {
    return clamp(Math.round(this.x / WORLD.laneStep) + 1, 0, 2);
  }

  laneX() {
    return WORLD.lanes[this.laneIndex()];
  }
}
