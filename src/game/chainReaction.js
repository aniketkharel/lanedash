import { WORLD } from '../core/config.js';

export const CHAIN_RULES = { maxHits: 4, bonusPerLink: 40, poolSize: WORLD.roundPool };

const MOTION = {
  bumper: { range: 6, arc: 0.4, spin: 5 },
  cone: { range: 9, arc: 0.95, spin: 11 },
  conePair: { range: 9, arc: 0.85, spin: 9 },
  cargo: { range: 38, arc: 0.65, spin: 6 },
  tyre: { range: 38, arc: 0.35, spin: 16 },
  fuel: { range: 12, arc: 0.8, spin: 8 },
  barricade: { range: 10, arc: 0.4, spin: 5 },
  chevron: { range: 9, arc: 0.5, spin: 7 },
  roadblock: { range: 7, arc: 0.24, spin: 3 },
  debris: { range: 6, arc: 0.5, spin: 10 },
};

function intact(barrier) {
  return barrier.active && !barrier.hit && !barrier.ghost && !barrier.passed;
}

// Reuse obstacle instances as debris. Select targets only on impact.
export class ChainReaction {
  constructor(barriers, onHit, onRelease, onRamp) {
    this.barriers = barriers;
    this.onHit = onHit;
    this.onRelease = onRelease;
    this.onRamp = onRamp;
    this.slots = Array.from({ length: CHAIN_RULES.poolSize }, () => ({ carrier: null, target: null }));
    this.reset();
  }

  reset() {
    this.maxHits = CHAIN_RULES.maxHits;
    this.fuelRange = 7;
    for (const slot of this.slots) {
      slot.carrier = null;
      slot.target = null;
    }
  }

  findTarget(source, direction) {
    const range = source.type === 'fuel' ? Math.max(MOTION.fuel.range, this.fuelRange) : MOTION[source.type].range;
    let target = null;
    let best = Infinity;
    for (const barrier of this.barriers) {
      if (barrier === source || !intact(barrier) || barrier.health > 0 || barrier.z > -8) continue;
      const dx = (barrier.homeX ?? barrier.x) - (source.homeX ?? source.x);
      const dz = source.z - barrier.z;
      if (dz < -3 || dz > range) continue;
      const duration = Math.min(0.72, 0.22 + Math.abs(dz) / 80);
      if (barrier.z + WORLD.maxSpeed * WORLD.boostSpeedMult * duration > WORLD.carFrontZ - 2) continue;
      const adjacent = Math.abs(dx - direction * WORLD.laneStep) < 0.1;
      const forward = (source.type === 'cargo' || source.type === 'tyre') && Math.abs(dx) < 0.1 && dz > 2;
      if (!adjacent && !forward) continue;
      const cost = Math.abs(dz) + (forward ? 5 : 0);
      if (cost < best) {
        target = barrier;
        best = cost;
      }
    }
    return target;
  }

  strike(source, steer = 0) {
    if (!intact(source) || !MOTION[source.type]) return;
    const slot = this.slots.find((item) => item.carrier === null);
    if (!slot) {
      this.onHit(source, 1, false);
      if (source.type === 'barricade') this.onRamp(source);
      return;
    }
    slot.hits = 0;
    this.begin(slot, source, steer);
  }

  begin(slot, source, steer) {
    const motion = MOTION[source.type];
    slot.hits += 1;
    const moving = slot.hits < this.maxHits;
    this.onHit(source, slot.hits, moving);
    if (source.type === 'barricade') this.onRamp(source);
    if (!moving) {
      slot.carrier = null;
      slot.target = null;
      return;
    }

    const laneX = source.homeX ?? source.x;
    let direction = laneX < -0.1 ? 1 : laneX > 0.1 ? -1 : Math.sign(steer) || 1;
    let target = this.findTarget(source, direction);
    if (laneX === 0 && (!steer || source.type === 'fuel')) {
      const other = this.findTarget(source, -direction);
      if (other && (!target || Math.abs(other.z - source.z) < Math.abs(target.z - source.z))) {
        target = other;
        direction *= -1;
      }
    }

    if (source.type === 'fuel') {
      for (const barrier of this.barriers) {
        if (slot.hits >= this.maxHits - (target ? 1 : 0) || barrier === target || !intact(barrier) || barrier.health > 0) continue;
        if (barrier.z > -8 || Math.abs(barrier.z - source.z) > this.fuelRange) continue;
        if (Math.abs(barrier.x - source.x) > WORLD.laneStep * (this.fuelRange > 7 ? 2 : 1) + 0.1) continue;
        slot.hits += 1;
        this.onHit(barrier, slot.hits, false);
        if (this.fuelRange > 7) {
          barrier.vx = (source.x - barrier.x) * 4;
          barrier.vz = (source.z - barrier.z) * 3;
          barrier.vy = 3;
        }
        if (barrier.type === 'barricade') this.onRamp(barrier);
      }
    }

    slot.carrier = source;
    slot.target = target;
    slot.targetGeneration = target?.generation;
    slot.direction = direction;
    slot.x = source.x;
    slot.z = source.z;
    slot.endX = target?.x ?? source.x + direction * WORLD.laneStep;
    slot.endZ = target?.z ?? source.z - 3;
    if (source.type === 'tyre') {
      source.root.rotation.y = Math.atan2(source.z - slot.endZ, slot.endX - source.x);
    }
    slot.duration = Math.min(0.72, 0.22 + Math.abs(slot.endZ - slot.z) / 80);
    slot.age = 0;
    slot.arc = motion.arc;
    slot.spin = motion.spin;
  }

  advance(dt, dx, hazards) {
    for (const slot of this.slots) {
      const carrier = slot.carrier;
      if (!carrier) continue;
      slot.age += dt;
      slot.z += dx;
      slot.endZ += dx;
      const t = Math.min(1, slot.age / slot.duration);
      carrier.x = slot.x + (slot.endX - slot.x) * t;
      carrier.z = slot.z + (slot.endZ - slot.z) * t;
      carrier.y = Math.sin(t * Math.PI) * slot.arc;
      carrier.root.position.set(carrier.x, carrier.y, carrier.z);
      carrier.root.rotation.z += slot.spin * (carrier.type === 'tyre' ? -1 : slot.direction) * dt;
      carrier.root.rotation.x += (carrier.type === 'tyre' ? 0 : slot.spin * 0.35) * dt;
      if (carrier.type === 'fuel') carrier.root.scale.setScalar(Math.max(0.01, 1 - t));
      if (t < 1) continue;

      const target = slot.target;
      this.onRelease(carrier);
      slot.carrier = null;
      slot.target = null;
      if (hazards && target && target.generation === slot.targetGeneration && intact(target)) {
        this.begin(slot, target, slot.direction);
      }
    }
  }
}
