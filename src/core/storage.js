export const BEST_KEY = 'laneDash.best';
export const MUTED_KEY = 'laneDash.muted';
export const VOLUME_KEY = 'laneDash.volume';
export const PAINT_KEY = 'laneDash.paint';
export const TOUCH_KEY = 'laneDash.touchSensitivity';
export const TOUCH_SENSITIVITY_MIN = 0.5;
export const TOUCH_SENSITIVITY_MAX = 2.5;
export const HAPTICS_KEY = 'laneDash.haptics';

export function loadHaptics() {
  try { return window.localStorage.getItem(HAPTICS_KEY) !== '0'; } catch { return true; }
}

export function saveHaptics(enabled) {
  try { window.localStorage.setItem(HAPTICS_KEY, enabled ? '1' : '0'); } catch { return; }
}

export function loadTouchSensitivity() {
  try {
    const raw = window.localStorage.getItem(TOUCH_KEY);
    if (raw === null || raw === '') return 1;
    const value = Number(raw);
    if (!Number.isFinite(value) || value <= 0) return 1;
    return Math.min(TOUCH_SENSITIVITY_MAX, Math.max(TOUCH_SENSITIVITY_MIN, value));
  } catch { return 1; }
}

export function saveTouchSensitivity(value) {
  try { window.localStorage.setItem(TOUCH_KEY, String(value)); } catch { return; }
}

export function loadBest() {
  try {
    const value = Number(window.localStorage.getItem(BEST_KEY));
    return Number.isFinite(value) && value > 0 ? Math.floor(value) : 0;
  } catch {
    return 0;
  }
}

export function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    return;
  }
}

export function loadMuted() {
  try {
    return window.localStorage.getItem(MUTED_KEY) === '1';
  } catch {
    return false;
  }
}

export function saveMuted(value) {
  try {
    window.localStorage.setItem(MUTED_KEY, value ? '1' : '0');
  } catch {
    return;
  }
}

export function loadVolume() {
  try {
    const stored = window.localStorage.getItem(VOLUME_KEY);
    const value = Number(stored);
    return stored !== null && Number.isFinite(value) && value >= 0 && value <= 1 ? value : 0.55;
  } catch {
    return 0.55;
  }
}

export function saveVolume(value) {
  try {
    window.localStorage.setItem(VOLUME_KEY, String(value));
  } catch {
    return;
  }
}

export function loadPaint() {
  try {
    return window.localStorage.getItem(PAINT_KEY) || 'cyan';
  } catch {
    return 'cyan';
  }
}

export function savePaint(value) {
  try {
    window.localStorage.setItem(PAINT_KEY, value);
  } catch {
    return;
  }
}

export const CONTRACT_KEY = 'laneDash.contract';
export const BEST_RUN_KEY = 'laneDash.bestRun';
export const DAILY_KEY = 'laneDash.daily';
export const PROFILE_KEY = 'laneDash.profile';
export const PLAYTEST_KEY = 'laneDash.playtest';

function loadJson(key, fallback = null) {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function saveJson(key, value) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    return;
  }
}

export function loadContract() {
  try {
    return window.localStorage.getItem(CONTRACT_KEY) || 'standard';
  } catch {
    return 'standard';
  }
}

export function saveContract(value) {
  try { window.localStorage.setItem(CONTRACT_KEY, value); } catch { return; }
}

export function loadBestRun() {
  const value = loadJson(BEST_RUN_KEY, null);
  if (!value || !Array.isArray(value.samples) || !Number.isFinite(value.score)) return null;
  return value;
}

export function saveBestRun(profile) {
  saveJson(BEST_RUN_KEY, profile);
}

export function loadDailyState() {
  return loadJson(DAILY_KEY, null);
}

export function saveDailyState(state) {
  saveJson(DAILY_KEY, state);
}

export function loadPlaytestStats() {
  return loadJson(PLAYTEST_KEY, null);
}

export function savePlaytestStats(stats) {
  saveJson(PLAYTEST_KEY, stats);
}

export function defaultProfile() {
  return { closeCalls: 0, smashed: 0, rivalsWins: 0, boostsUsed: 0, bestStyleRank: 0, runs: 0, objectiveRuns: 0, objectivesCompleted: 0, masteryRuns: 0, unlocked: [], medals: { endless: {}, rivals: {} } };
}

export function loadProfile() {
  const saved = loadJson(PROFILE_KEY, null);
  const base = defaultProfile();
  if (!saved || typeof saved !== 'object') return base;
  return {
    closeCalls: Number.isFinite(saved.closeCalls) ? saved.closeCalls : 0,
    smashed: Number.isFinite(saved.smashed) ? saved.smashed : 0,
    rivalsWins: Number.isFinite(saved.rivalsWins) ? saved.rivalsWins : 0,
    boostsUsed: Number.isFinite(saved.boostsUsed) ? saved.boostsUsed : 0,
    bestStyleRank: Number.isFinite(saved.bestStyleRank) ? saved.bestStyleRank : 0,
    runs: Number.isFinite(saved.runs) ? saved.runs : 0,
    objectiveRuns: Number.isFinite(saved.objectiveRuns) ? Math.max(0, Math.floor(saved.objectiveRuns)) : 0,
    objectivesCompleted: Number.isFinite(saved.objectivesCompleted) ? Math.max(0, Math.floor(saved.objectivesCompleted)) : 0,
    masteryRuns: Number.isFinite(saved.masteryRuns) ? Math.max(0, Math.floor(saved.masteryRuns)) : 0,
    unlocked: Array.isArray(saved.unlocked) ? saved.unlocked.filter((id) => typeof id === 'string') : [],
    medals: {
      endless: saved.medals && typeof saved.medals.endless === 'object' && saved.medals.endless ? { ...saved.medals.endless } : {},
      rivals: saved.medals && typeof saved.medals.rivals === 'object' && saved.medals.rivals ? { ...saved.medals.rivals } : {},
    },
  };
}

export function saveProfile(profile) {
  saveJson(PROFILE_KEY, profile);
}
