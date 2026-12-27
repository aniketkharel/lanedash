import { STYLE } from '../core/config.js';
import { clamp } from '../core/utils.js';

export class StyleSystem {
  constructor() {
    this.reset();
  }

  reset() {
    this.points = 0;
    this.rankIndex = 0;
    this.bestRankIndex = 0;
    this.idle = 0;
  }

  add(kind) {
    const gain = STYLE.gains[kind] ?? 0;
    if (gain <= 0) return { rankUps: [] };
    this.idle = 0;
    this.points = Math.min(STYLE.max, this.points + gain);
    const rankUps = [];
    while (this.rankIndex < STYLE.ranks.length - 1 && this.points >= STYLE.ranks[this.rankIndex + 1].at) {
      this.rankIndex += 1;
      this.bestRankIndex = Math.max(this.bestRankIndex, this.rankIndex);
      const rank = STYLE.ranks[this.rankIndex];
      rankUps.push({ rank: rank.id, bonus: rank.bonus });
    }
    return { rankUps };
  }

  update(dt) {
    this.idle += dt;
    if (this.idle <= STYLE.decayDelay || this.points <= 0) return null;
    this.points = Math.max(0, this.points - STYLE.decayRate * dt);
    let dropped = null;
    while (
      this.rankIndex > 0 &&
      this.points < STYLE.ranks[this.rankIndex].at - STYLE.decayHysteresis
    ) {
      this.rankIndex -= 1;
      dropped = STYLE.ranks[this.rankIndex].id;
    }
    return dropped;
  }

  get rank() {
    return STYLE.ranks[this.rankIndex];
  }

  get rankId() {
    return this.rank.id;
  }

  get nextRank() {
    return STYLE.ranks[this.rankIndex + 1] || null;
  }

  get progress() {
    const current = this.rank;
    const next = this.nextRank;
    const span = next ? next.at - current.at : STYLE.max - current.at;
    return clamp((this.points - current.at) / Math.max(1, span), 0, 1);
  }
}
