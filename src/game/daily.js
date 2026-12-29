import { loadDailyState, saveDailyState } from '../core/storage.js';
import { clamp, mulberry32 } from '../core/utils.js';

export function dailyDateKey(date = new Date()) {
  return date.toISOString().slice(0, 10);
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
      this.state = saved;
      return saved;
    }
    const seed = dailySeedFor(date);
    const state = {
      date,
      seed,
      goals: pickDailyGoals(seed, date),
      bestScore: 0,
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

  goalsForDisplay() {
    const state = this.refresh();
    const done = state.goals.filter((goal) => goal.done).length;
    return { date: state.date, seed: state.seed, bestScore: state.bestScore, done, goals: state.goals.map((goal) => ({ ...goal })) };
  }
}
