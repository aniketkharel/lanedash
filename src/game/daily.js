import { loadDailyState, saveDailyState } from '../core/storage.js';
import { clamp, mulberry32 } from '../core/utils.js';

export function dailyDateKey(date = new Date()) {
  return date.toISOString().slice(0, 10);
}

export const STREAK_REWARD_EVERY = 3;
export const STREAK_REWARD_COINS = 25;

function previousDateKey(key) {
  const date = new Date(`${key}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() - 1);
  return dailyDateKey(date);
}

function carryStreak(saved, date) {
  let streak = saved && Number.isFinite(saved.streak) ? Math.max(0, Math.floor(saved.streak)) : 0;
  const bestStreak = saved && Number.isFinite(saved.bestStreak) ? Math.max(streak, Math.floor(saved.bestStreak)) : streak;
  const lastStreakDate = saved && typeof saved.lastStreakDate === 'string' ? saved.lastStreakDate : '';
  if (lastStreakDate && lastStreakDate !== date && lastStreakDate !== previousDateKey(date)) streak = 0;
  return { streak, bestStreak, lastStreakDate };
}

export function dailySeedFor(key) {
  let hash = 2166136261;
  for (let i = 0; i < key.length; i += 1) {
    hash ^= key.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  hash ^= hash >>> 13;
  hash = Math.imul(hash, 0x5bd1e995);
  hash ^= hash >>> 15;
  return hash >>> 0;
}

const ENDLESS_TEMPLATES = [
  { type: 'closeCalls', targets: [2, 3, 4], label: (t) => `Land ${t} close calls in a single run` },
  { type: 'coins', targets: [15, 20, 25], label: (t) => `Collect ${t} coins in a single run` },
  { type: 'smash', targets: [2, 3, 4], label: (t) => `Smash ${t} barriers in a single run` },
  {
    type: 'streak',
    targets: [8, 12],
    label: (t) => `Reach an x${1 + Math.floor(t / 4)} multiplier (${t}-coin streak)`,
  },
  { type: 'score', targets: [1500, 2000, 2500], label: (t) => `Score ${t.toLocaleString('en-US')} in a single run` },
  { type: 'nitro', targets: [2, 3], label: (t) => `Use ${t} nitro boosts in a single run` },
];

function shuffled(items, rng) {
  const copy = items.slice();
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function makeGoal(template, rng, dateKey) {
  const target = template.targets[Math.floor(rng() * template.targets.length)];
  return {
    id: `${dateKey}:${template.type}`,
    type: template.type,
    label: template.label(target),
    target,
    progress: 0,
    done: false,
  };
}

export function pickDailyGoals(seed, dateKey = '') {
  const rng = mulberry32(seed);
  return shuffled(ENDLESS_TEMPLATES, rng).slice(0, 3).map((template) => makeGoal(template, rng, dateKey));
}

function fastForward(goal, value) {
  const next = clamp(value, 0, goal.target);
  if (next > goal.progress) goal.progress = next;
  if (value >= goal.target) goal.done = true;
}

export class DailyChallenges {
  constructor(now = () => new Date()) {
    this.now = now;
    this.state = this.ensureState();
  }

  ensureState() {
    const date = dailyDateKey(this.now());
    const saved = loadDailyState();
    if (saved && saved.date === date && Array.isArray(saved.goals) && saved.goals.length > 0) {
      const candidates = pickDailyGoals(dailySeedFor(date), date);
      const validTypes = new Set(ENDLESS_TEMPLATES.map((template) => template.type));
      const goals = saved.goals.filter((goal) => validTypes.has(goal.type)).slice(0, 3);
      for (const goal of candidates) {
        if (goals.length >= 3) break;
        if (!goals.some((item) => item.type === goal.type)) goals.push(goal);
      }
      if (goals.length !== saved.goals.length || goals.some((goal, index) => goal !== saved.goals[index])) {
        saved.goals = goals;
        saveDailyState(saved);
      }
      const carried = carryStreak(saved, date);
      if (saved.streak !== carried.streak || saved.bestStreak !== carried.bestStreak || saved.lastStreakDate !== carried.lastStreakDate) {
        Object.assign(saved, carried);
        saveDailyState(saved);
      }
      this.state = saved;
      return saved;
    }
    const seed = dailySeedFor(date);
    const state = {
      date,
      seed,
      goals: pickDailyGoals(seed, date),
      bestScore: 0,
      ...carryStreak(saved, date),
    };
    this.state = state;
    saveDailyState(state);
    return state;
  }

  refresh() {
    this.state = this.ensureState();
    return this.state;
  }

  get date() {
    return this.state.date;
  }

  get seed() {
    return this.state.seed;
  }

  get bestScore() {
    return this.state.bestScore;
  }

  get goals() {
    return this.state.goals;
  }

  recordRun(stats, expectedDate = null) {
    this.state = this.ensureState();
    if (expectedDate && this.state.date !== expectedDate) return [];
    const completed = [];
    const values = {
      closeCalls: stats.closeCalls ?? 0,
      coins: stats.coins ?? 0,
      smash: stats.smashed ?? 0,
      streak: stats.maxStreak ?? 0,
      score: stats.score ?? 0,
      nitro: stats.boostsUsed ?? 0,
    };
    for (const goal of this.state.goals) {
      if (goal.done || values[goal.type] === undefined) continue;
      fastForward(goal, values[goal.type]);
      if (goal.done) completed.push(goal.label);
    }
    saveDailyState(this.state);
    return completed;
  }

  recordDailyScore(score, expectedDate = null) {
    this.state = this.ensureState();
    if (expectedDate && this.state.date !== expectedDate) return { best: this.state.bestScore, previous: this.state.bestScore, isNewBest: false, expired: true };
    if (score > this.state.bestScore) {
      const previous = this.state.bestScore;
      this.state.bestScore = score;
      saveDailyState(this.state);
      return { best: score, previous, isNewBest: true };
    }
    return { best: this.state.bestScore, previous: this.state.bestScore, isNewBest: false };
  }

  recordDailyRun(expectedDate = null) {
    this.state = this.ensureState();
    const date = this.state.date;
    const empty = { streak: this.state.streak ?? 0, bestStreak: this.state.bestStreak ?? 0, reward: 0, increased: false };
    if (expectedDate && date !== expectedDate) return empty;
    if (this.state.lastStreakDate === date) return empty;
    const consecutive = this.state.lastStreakDate === previousDateKey(date);
    this.state.streak = consecutive ? (this.state.streak ?? 0) + 1 : 1;
    this.state.lastStreakDate = date;
    this.state.bestStreak = Math.max(this.state.bestStreak ?? 0, this.state.streak);
    const reward = this.state.streak % STREAK_REWARD_EVERY === 0 ? STREAK_REWARD_COINS : 0;
    saveDailyState(this.state);
    return { streak: this.state.streak, bestStreak: this.state.bestStreak, reward, increased: true };
  }

  goalsForDisplay() {
    const state = this.refresh();
    const done = state.goals.filter((goal) => goal.done).length;
    const streak = state.streak ?? 0;
    const milestone = streak > 0 && streak % STREAK_REWARD_EVERY === 0 && state.lastStreakDate === state.date;
    const streakNext = milestone ? STREAK_REWARD_EVERY : STREAK_REWARD_EVERY - (streak % STREAK_REWARD_EVERY);
    return {
      date: state.date, seed: state.seed, bestScore: state.bestScore, done,
      streak, bestStreak: state.bestStreak ?? 0, streakNext, streakReward: STREAK_REWARD_COINS,
      goals: state.goals.map((goal) => ({ ...goal })),
    };
  }
}
