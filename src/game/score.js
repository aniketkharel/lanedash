import { OBSTACLES, WORLD } from '../core/config.js';

const ruleFor = (type) => OBSTACLES[type] || OBSTACLES.barricade;

export class RunScore {
  constructor() {
    this.reset(0);
  }

  reset(bestAtStart = 0, modifiers = {}) {
    this.score = 0;
    this.coinStreak = 0;
    this.multiplier = 1;
    this.coins = 0;
    this.closeCalls = 0;
    this.nitros = 0;
    this.smashed = 0;
    this.maxStreak = 0;
    this.shieldCharges = 0;
    this.nextMilestone = WORLD.milestoneStep;
    this.bestAtStart = bestAtStart;
    this.beatBest = false;
    this.scoreMult = modifiers.scoreMult ?? 1;
    this.coinValueMult = modifiers.coinValueMult ?? 1;
  }

  scaled(base) {
    return Math.max(1, Math.round(base * this.multiplier * this.scoreMult));
  }

  addDistance(dx) {
    this.score += dx * WORLD.scorePerMeter * this.multiplier * this.scoreMult;
  }

  addCoin(valueMult = 1) {
    this.coinStreak += 1;
    this.maxStreak = Math.max(this.maxStreak, this.coinStreak);
    const previousMultiplier = this.multiplier;
    this.multiplier = Math.min(
      WORLD.maxMultiplier,
      1 + Math.floor(this.coinStreak / WORLD.coinStreakPerTier),
    );
    const points = this.scaled(WORLD.coinScore * this.coinValueMult * valueMult);
    this.score += points;
    this.coins += 1;
    return { points, tierUp: this.multiplier > previousMultiplier ? this.multiplier : 0 };
  }

  missCoin() {
    if (this.shieldCharges > 0) {
      this.shieldCharges -= 1;
      return { shielded: true, tierDropped: false, from: this.multiplier, to: this.multiplier, lostStreak: false };
    }
    if (this.coinStreak === 0 && this.multiplier === 1) {
      return { shielded: false, tierDropped: false, from: 1, to: 1, lostStreak: false };
    }
    const from = this.multiplier;
    if (this.multiplier > 1) {
      this.multiplier -= 1;
      this.coinStreak = (this.multiplier - 1) * WORLD.coinStreakPerTier;
      return { shielded: false, tierDropped: true, from, to: this.multiplier, lostStreak: false };
    }
    this.coinStreak = 0;
    return { shielded: false, tierDropped: false, from, to: 1, lostStreak: true };
  }

  grantShield(capacity = 1) {
    if (this.shieldCharges >= capacity) return false;
    this.shieldCharges = capacity;
    return true;
  }

  get shield() {
    return this.shieldCharges > 0;
  }

  addBarrierPass(type = 'barricade') {
    const points = this.scaled(ruleFor(type).pass);
    this.score += points;
    return points;
  }

  addCloseCall(type = 'barricade', boosted = false, bonus = 0) {
    const points = this.scaled(ruleFor(type).closeCall * (boosted ? WORLD.boostScoreBonus : 1) * (1 + bonus));
    this.score += points;
    this.closeCalls += 1;
    return points;
  }

  addNitroPickup(addedCharges, overflowCans) {
    const points = this.scaled(WORLD.nitroScore + overflowCans * WORLD.nitroOverflowScore);
    this.score += points;
    this.nitros += addedCharges;
    return points;
  }

  addSmash(type = 'barricade', boosted = false) {
    const points = this.scaled(ruleFor(type).smash * (boosted ? WORLD.boostScoreBonus : 1));
    this.score += points;
    this.smashed += 1;
    return points;
  }

  addBonus(base) {
    const points = this.scaled(base);
    this.score += points;
    return points;
  }

  collectCallouts() {
    const calls = [];
    while (this.score >= this.nextMilestone) {
      calls.push({ type: 'milestone', value: this.nextMilestone });
      this.nextMilestone += WORLD.milestoneStep;
    }
    if (!this.beatBest && this.bestAtStart > 0 && Math.floor(this.score) > this.bestAtStart) {
      this.beatBest = true;
      calls.push({ type: 'newBest' });
    }
    return calls;
  }

  get streakProgress() {
    if (this.multiplier >= WORLD.maxMultiplier) return 1;
    return (this.coinStreak % WORLD.coinStreakPerTier) / WORLD.coinStreakPerTier;
  }

  get coinsToNextTier() {
    if (this.multiplier >= WORLD.maxMultiplier) return 0;
    return Math.max(0, this.multiplier * WORLD.coinStreakPerTier - this.coinStreak);
  }
}
