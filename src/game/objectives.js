const GOALS = [
  { type: 'coins', target: 12, label: 'Collect 12 coins' },
  { type: 'closeCalls', target: 2, label: 'Land 2 close calls' },
  { type: 'distance', target: 450, label: 'Reach 450 m', unit: ' m' },
  { type: 'smashes', target: 3, label: 'Smash 3 barriers' },
  { type: 'boosts', target: 2, label: 'Use nitro twice' },
  { type: 'style', target: 2, label: 'Reach style rank A' },
];

const MASTERY_TIERS = [
  { at: 1, name: 'Overdrive I' },
  { at: 3, name: 'Overdrive II' },
  { at: 10, name: 'Overdrive III' },
];

export function masteryRank(clears) {
  let rank = 'Unranked';
  for (const tier of MASTERY_TIERS) {
    if (clears >= tier.at) rank = tier.name;
  }
  return rank;
}

export function masteryTarget(clears) {
  return MASTERY_TIERS.find((tier) => tier.at > clears)?.at ?? null;
}

export class RunObjective {
  constructor() {
    this.reset();
  }

  reset(runIndex = null) {
    this.goal = runIndex === null ? null : GOALS[runIndex % GOALS.length];
    this.progress = 0;
    this.completed = false;
  }

  update(type, value) {
    if (this.completed || this.goal?.type !== type) return false;
    this.progress = Math.min(this.goal.target, Math.max(this.progress, Math.floor(value)));
    if (this.progress < this.goal.target) return false;
    this.completed = true;
    return true;
  }

  get status() {
    if (!this.goal) return '';
    if (this.completed) return 'Complete';
    if (this.goal.type === 'style') return `Rank ${['C', 'B', 'A'][this.progress]} / A`;
    return `${this.progress}/${this.goal.target}${this.goal.unit ?? ''}`;
  }
}
