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
    this.roll = 0;
    this.yaw = 0;
  }

  setInput(value) {
    this.input = clamp(value, -1, 1);
  }

  update(dt) {
    const targetVelocity = this.input * WORLD.lateralSpeed;
    const rate = this.input !== 0 ? WORLD.lateralAccel : WORLD.lateralBrake;
    this.velocity = damp(this.velocity, targetVelocity, rate, dt);
    this.x += this.velocity * dt;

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
