import { WORLD } from '../core/config.js';

export const ROUTES = {
  chain: { name: 'CHAIN CACHE', detail: '3-link smash · +24 salvage', tone: 'gold', reward: 24 },
  supply: { name: 'RESUPPLY', detail: '+3 ammo · +1 boost · +6 salvage', tone: 'teal', reward: 6 },
  ambush: { name: 'AMBUSH', detail: 'Destroy truck · +30 salvage', tone: 'pink', reward: 30 },
  extract: { name: 'EXTRACT', detail: 'Secure all salvage', tone: 'gold' },
};

const FIRST_ROUTES = ['chain', 'supply', 'ambush'];
const CHECKPOINT_ROUTES = ['extract', 'supply', 'ambush'];
const FIRST_GATE_METRES = 260;

// Bonus salvage is independent of the normal raid wallet. Only successful
// extraction or clearing the final boss secures it.
export class HeistRun {
  constructor() { this.reset(); }

  reset(enabled = false) {
    this.enabled = enabled;
    this.firstGate = true;
    this.checkpointQueued = false;
    this.gate = null;
    this.challenge = null;
    this.salvage = 0;
    this.routes = 0;
    this.outcome = '';
    this.settled = false;
  }

  wantsGate(travel) {
    return this.enabled && !this.gate && !this.outcome
      && (this.checkpointQueued || (this.firstGate && travel >= FIRST_GATE_METRES));
  }

  openGate(z) {
    const checkpoint = this.checkpointQueued;
    this.firstGate = false;
    this.checkpointQueued = false;
    this.gate = { z, checkpoint, options: checkpoint ? CHECKPOINT_ROUTES : FIRST_ROUTES };
    return this.gate;
  }

  advanceGate(dx, lane) {
    if (!this.gate) return null;
    this.gate.z += dx;
    if (this.gate.z < WORLD.carFrontZ) return null;
    const route = this.gate.options[lane];
    this.gate = null;
    this.routes += 1;
    return route;
  }

  addSalvage(amount) {
    if (this.enabled && !this.settled) this.salvage += amount;
  }

  bossDefeated(final) {
    if (!this.enabled) return;
    this.addSalvage(final ? 30 : 18);
    if (!final) this.checkpointQueued = true;
  }

  beginChallenge(route, target) {
    if (!target) return false;
    this.challenge = { route, target, generation: target.generation, remaining: 14 };
    return true;
  }

  hitTarget(target, chainHits) {
    const challenge = this.challenge;
    if (!challenge || challenge.target !== target || challenge.generation !== target.generation) return 0;
    if (challenge.route === 'chain' && chainHits < 3) return 0;
    const reward = ROUTES[challenge.route].reward;
    this.challenge = null;
    this.addSalvage(reward);
    return reward;
  }

  advanceChallenge(dt) {
    if (!this.challenge) return false;
    const { target, generation } = this.challenge;
    this.challenge.remaining -= dt;
    if (this.challenge.remaining > 0 && target.active && target.generation === generation && !target.hit && !target.passed) return false;
    this.challenge = null;
    return true;
  }

  settle(outcome, garage) {
    if (!this.enabled || this.settled) return 0;
    this.settled = true;
    this.outcome = outcome;
    const reward = outcome === 'extracted' || outcome === 'cleared' ? this.salvage : 0;
    if (reward) garage.deposit(reward);
    return reward;
  }
}
