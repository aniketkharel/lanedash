// Chassis selection is independent of the equipped garage kit.
export const CHASSIS_RULES = {
  buggy: { name: 'Car', handling: 1, speed: 1, chainExtra: 1, closeCallBonus: 0, jumpMult: 1, stuntBonus: 0, upgrade: 'chainDrive', ability: 'Chain Drive: one extra chain link.' },
  quad: { name: 'Quad', handling: 1.12, speed: 0.98, chainExtra: 0, closeCallBonus: 0, jumpMult: 1.16, stuntBonus: 65, upgrade: 'airborne', ability: 'Airborne: longer jumps and landing bonuses.' },
  bike: { name: 'Bike', handling: 1.22, speed: 1.03, chainExtra: 0, closeCallBonus: 0.30, jumpMult: 1, stuntBonus: 0, upgrade: 'precision', ability: 'Precision: agile steering and 30% more close-call score.' },
};

export const STANDARD_CHASSIS = { handling: 1, speed: 1, chainExtra: 0, closeCallBonus: 0, jumpMult: 1, stuntBonus: 0 };

const CHALLENGES = {
  buggy: [{ stat: 'links', target: 6, label: 'Link 6 chain hits' }, { stat: 'smashes', target: 12, label: 'Smash 12 hazards' }, { stat: 'shortcuts', target: 1, label: 'Open a breakable shortcut' }],
  quad: [{ stat: 'landings', target: 2, label: 'Land 2 jumps' }, { stat: 'distance', target: 1000, label: 'Ride 1,000 m' }, { stat: 'landings', target: 3, label: 'Land 3 jumps' }],
  bike: [{ stat: 'closeCalls', target: 4, label: 'Make 4 close calls' }, { stat: 'distance', target: 1200, label: 'Ride 1,200 m' }, { stat: 'closeCalls', target: 6, label: 'Make 6 close calls' }],
};

export function chassisMastery(points = 0, runs = 0) {
  const tier = points >= 40 ? 2 : points >= 12 ? 1 : 0;
  return { points, runs, tier, name: ['ROOKIE', 'TUNED', 'MASTER'][tier], next: tier === 0 ? 12 : tier === 1 ? 40 : null };
}

export class ChassisRun {
  constructor() { this.reset(null); }

  reset(id, runs = 0) {
    this.id = id;
    this.rules = CHASSIS_RULES[id] ?? STANDARD_CHASSIS;
    this.challenge = id ? CHALLENGES[id][runs % CHALLENGES[id].length] : null;
    this.stats = { links: 0, smashes: 0, shortcuts: 0, landings: 0, distance: 0, closeCalls: 0 };
    this.settled = false;
  }

  add(stat, amount = 1) {
    if (!this.id) return;
    this.stats[stat] += amount;
  }

  get progress() {
    return this.challenge ? Math.min(this.challenge.target, Math.floor(this.stats[this.challenge.stat])) : 0;
  }

  get completed() { return Boolean(this.challenge && this.progress >= this.challenge.target); }

  settle(garage) {
    if (!this.id || this.settled) return null;
    this.settled = true;
    const points = Math.floor(this.stats.distance / 400) + Math.floor(this.stats.links / 4) + this.stats.landings + Math.floor(this.stats.closeCalls / 3) + (this.completed ? 3 : 0);
    if (!points && !this.completed) return null;
    return garage.recordChassisRun(this.id, points, this.completed);
  }
}
