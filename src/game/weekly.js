import { dailyDateKey } from './daily.js';
import { loadWeeklyState, saveWeeklyState } from '../core/storage.js';

export const WEEKLY_MUTATORS = ['glassCannon', 'noBrakes', 'heavyTraffic', 'bossRush'];

export function weeklyKeyFor(dateKey) {
  const date = new Date(`${dateKey}T00:00:00Z`);
  const day = (date.getUTCDay() + 6) % 7;
  date.setUTCDate(date.getUTCDate() - day + 3);
  const firstThursday = new Date(Date.UTC(date.getUTCFullYear(), 0, 4));
  const firstDay = (firstThursday.getUTCDay() + 6) % 7;
  firstThursday.setUTCDate(firstThursday.getUTCDate() - firstDay + 3);
  const week = 1 + Math.round((date - firstThursday) / (7 * 86400000));
  return `${date.getUTCFullYear()}-W${String(week).padStart(2, '0')}`;
}

export function weeklySeedFor(key) {
  let hash = 2166136261;
  for (let index = 0; index < key.length; index += 1) {
    hash ^= key.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  hash ^= hash >>> 13;
  hash = Math.imul(hash, 0x5bd1e995);
  hash ^= hash >>> 15;
  return hash >>> 0;
}

export function pickWeeklyMutator(seed) {
  return WEEKLY_MUTATORS[Math.abs(Math.floor(seed)) % WEEKLY_MUTATORS.length];
}

export class WeeklyChallenge {
  constructor(now = () => new Date()) {
    this.now = now;
    this.state = null;
  }

  refresh() {
    const date = dailyDateKey(this.now());
    const week = weeklyKeyFor(date);
    const saved = loadWeeklyState();
    if (saved && saved.week === week && Number.isFinite(saved.seed)) {
      this.state = {
        week,
        seed: saved.seed >>> 0,
        mutatorId: WEEKLY_MUTATORS.includes(saved.mutatorId) ? saved.mutatorId : pickWeeklyMutator(saved.seed),
        bestScore: Number.isFinite(saved.bestScore) ? Math.max(0, Math.floor(saved.bestScore)) : 0,
      };
      return this.state;
    }
    const seed = weeklySeedFor(week);
    const state = { week, seed, mutatorId: pickWeeklyMutator(seed), bestScore: 0 };
    this.state = state;
    saveWeeklyState(state);
    return state;
  }

  recordScore(score, expectedWeek = null) {
    const state = this.refresh();
    if (expectedWeek && state.week !== expectedWeek) {
      return { expired: true, isNewBest: false, previous: 0, bestScore: state.bestScore };
    }
    const previous = state.bestScore;
    const isNewBest = score > previous;
    if (isNewBest) {
      state.bestScore = Math.floor(score);
      saveWeeklyState(state);
    }
    return { expired: false, isNewBest, previous, bestScore: state.bestScore };
  }
}
