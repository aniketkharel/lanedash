import { GRAPHICS_QUALITY, TOUCH_STEERING, VEHICLE_MODELS } from './config.js';

export const BEST_KEY = 'laneDash.best';
export const MUTED_KEY = 'laneDash.muted';
export const VOLUME_KEY = 'laneDash.volume';
export const MUSIC_VOLUME_KEY = 'laneDash.musicVolume';
export const EFFECTS_VOLUME_KEY = 'laneDash.effectsVolume';
export const PAINT_KEY = 'laneDash.paint';
export const TOUCH_KEY = 'laneDash.touchSensitivity';
export const HAPTICS_KEY = 'laneDash.haptics';
export const GRAPHICS_QUALITY_KEY = 'scattershift.graphicsQuality';
export const VEHICLE_MODEL_KEY = 'scattershift.vehicleModel';

export function loadVehicleModel() {
  try {
    const value = window.localStorage.getItem(VEHICLE_MODEL_KEY);
    if (Object.hasOwn(VEHICLE_MODELS, value)) return value;
  } catch {}
  return 'buggy';
}

export function saveVehicleModel(value) {
  if (!Object.hasOwn(VEHICLE_MODELS, value)) return;
  try { window.localStorage.setItem(VEHICLE_MODEL_KEY, value); } catch {}
}

export function loadGraphicsQuality() {
  try {
    const value = window.localStorage.getItem(GRAPHICS_QUALITY_KEY);
    if (Object.hasOwn(GRAPHICS_QUALITY, value)) return value;
  } catch {}
  return 'balanced';
}

export function saveGraphicsQuality(value) {
  if (!Object.hasOwn(GRAPHICS_QUALITY, value)) return;
  try { window.localStorage.setItem(GRAPHICS_QUALITY_KEY, value); } catch {}
}

export function loadHaptics() {
  try { return window.localStorage.getItem(HAPTICS_KEY) !== '0'; } catch { return true; }
}

export function saveHaptics(enabled) {
  try { window.localStorage.setItem(HAPTICS_KEY, enabled ? '1' : '0'); } catch { return; }
}

export function loadTouchSteering() {
  try {
    const raw = window.localStorage.getItem(TOUCH_KEY);
    if (Object.hasOwn(TOUCH_STEERING, raw)) return raw;
    const value = Number(raw);
    if (!Number.isFinite(value) || value <= 0) return 'balanced';
    return value < 0.85 ? 'gentle' : value >= 2.25 ? 'rapid' : value >= 1.65 ? 'quick' : 'balanced';
  } catch { return 'balanced'; }
}

export function saveTouchSteering(preset) {
  try { window.localStorage.setItem(TOUCH_KEY, preset); } catch { return; }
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

// Raid records have a fixed extraction objective and different scoring rules.
// Keep the original endless records on the device for older builds.
export function loadRaidBest() {
  try {
    const value = Number(window.localStorage.getItem('scattershift.raidBest'));
    return Number.isFinite(value) && value > 0 ? Math.floor(value) : 0;
  } catch { return 0; }
}

export function saveRaidBest(value) {
  try { window.localStorage.setItem('scattershift.raidBest', String(value)); } catch {}
}

export function loadHeistBest() {
  try {
    const value = Number(window.localStorage.getItem('scattershift.heistBest'));
    return Number.isFinite(value) && value > 0 ? Math.floor(value) : 0;
  } catch { return 0; }
}

export function saveHeistBest(value) {
  try { window.localStorage.setItem('scattershift.heistBest', String(value)); } catch {}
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

function loadChannelVolume(key, fallback) {
  try {
    const raw = window.localStorage.getItem(key);
    if (raw !== null) {
      const value = Number(raw);
      if (Number.isFinite(value) && value >= 0 && value <= 1) return value;
    }
    // Existing players had one shared volume control; start both channels there.
    const legacy = Number(window.localStorage.getItem(VOLUME_KEY));
    if (window.localStorage.getItem(VOLUME_KEY) !== null && Number.isFinite(legacy) && legacy >= 0 && legacy <= 1) return legacy;
  } catch {}
  return fallback;
}

export function loadMusicVolume() {
  return loadChannelVolume(MUSIC_VOLUME_KEY, 0.25);
}

export function saveMusicVolume(value) {
  try { window.localStorage.setItem(MUSIC_VOLUME_KEY, String(value)); } catch {}
}

export function loadEffectsVolume() {
  return loadChannelVolume(EFFECTS_VOLUME_KEY, 0.35);
}

export function saveEffectsVolume(value) {
  try { window.localStorage.setItem(EFFECTS_VOLUME_KEY, String(value)); } catch {}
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
export const MUTATOR_KEY = 'laneDash.mutator';
export const WEEKLY_KEY = 'laneDash.weekly';
export const ENDLESS_BEST_KEY = 'scattershift.endlessBest';
export const ENDLESS_BEST_RUN_KEY = 'scattershift.endlessBestRun';
export const COACH_KEY = 'laneDash.coachSeen.v1';
export const BINDINGS_KEY = 'laneDash.bindings';
export const REDUCED_MOTION_KEY = 'laneDash.reducedMotion';
export const COLORBLIND_KEY = 'laneDash.colorblind';
export const LEFT_HANDED_KEY = 'laneDash.leftHanded';
export const DEFAULT_BINDINGS = { left: 'KeyA', right: 'KeyD', boost: 'Space', fire: 'KeyF' };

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

export function loadRaidBestRun() {
  const value = loadJson('scattershift.raidBestRun', null);
  return value && Array.isArray(value.samples) && Number.isFinite(value.score) ? value : null;
}

export function saveRaidBestRun(profile) {
  saveJson('scattershift.raidBestRun', profile);
}

export function loadBindings() {
  try {
    const saved = JSON.parse(window.localStorage.getItem(BINDINGS_KEY)) || {};
    const bindings = { ...DEFAULT_BINDINGS };
    for (const action of Object.keys(DEFAULT_BINDINGS)) {
      if (typeof saved[action] === 'string' && saved[action].length > 0) bindings[action] = saved[action];
    }
    return bindings;
  } catch { return { ...DEFAULT_BINDINGS }; }
}

export function saveBindings(bindings) {
  try { window.localStorage.setItem(BINDINGS_KEY, JSON.stringify(bindings)); } catch {}
}

function loadFlag(key, fallback = false) {
  try {
    const raw = window.localStorage.getItem(key);
    if (raw === null) return fallback;
    return raw === '1' || raw === 'true';
  } catch { return fallback; }
}

function saveFlag(key, value) {
  try { window.localStorage.setItem(key, value ? '1' : '0'); } catch {}
}

export const loadReducedMotion = () => loadFlag(REDUCED_MOTION_KEY, false);
export const saveReducedMotion = value => saveFlag(REDUCED_MOTION_KEY, value);
export const loadColorblind = () => loadFlag(COLORBLIND_KEY, false);
export const saveColorblind = value => saveFlag(COLORBLIND_KEY, value);
export const loadLeftHanded = () => loadFlag(LEFT_HANDED_KEY, false);
export const saveLeftHanded = value => saveFlag(LEFT_HANDED_KEY, value);

export function loadCoachSeen() {
  try { return window.localStorage.getItem(COACH_KEY) === '1'; } catch { return false; }
}

export function saveCoachSeen(seen) {
  try { window.localStorage.setItem(COACH_KEY, seen ? '1' : '0'); } catch {}
}

export function loadMutator() {
  try { return window.localStorage.getItem(MUTATOR_KEY) || 'standard'; } catch { return 'standard'; }
}

export function saveMutator(id) {
  try { window.localStorage.setItem(MUTATOR_KEY, id); } catch {}
}

export function loadWeeklyState() {
  return loadJson(WEEKLY_KEY, null);
}

export function saveWeeklyState(state) {
  saveJson(WEEKLY_KEY, state);
}

export function loadEndlessBest() {
  try {
    const value = Number(window.localStorage.getItem(ENDLESS_BEST_KEY));
    if (Number.isFinite(value) && value > 0) return Math.floor(value);
    return loadBest();
  } catch { return 0; }
}

export function saveEndlessBest(value) {
  try { window.localStorage.setItem(ENDLESS_BEST_KEY, String(value)); } catch {}
}

export function loadEndlessBestRun() {
  const value = loadJson(ENDLESS_BEST_RUN_KEY, null);
  return value && Array.isArray(value.samples) && Number.isFinite(value.score) ? value : null;
}

export function saveEndlessBestRun(profile) {
  saveJson(ENDLESS_BEST_RUN_KEY, profile);
}

export function loadDailyState() {
  return loadJson(DAILY_KEY, null);
}

export function saveDailyState(state) {
  saveJson(DAILY_KEY, state);
}

export function defaultProfile() {
  return { closeCalls: 0, smashed: 0, boostsUsed: 0, bestStyleRank: 0, runs: 0, objectiveRuns: 0, objectivesCompleted: 0, masteryRuns: 0, unlocked: [], medals: { endless: {}, raid: {} } };
}

export function loadProfile() {
  const saved = loadJson(PROFILE_KEY, null);
  const base = defaultProfile();
  if (!saved || typeof saved !== 'object') return base;
  return {
    closeCalls: Number.isFinite(saved.closeCalls) ? saved.closeCalls : 0,
    smashed: Number.isFinite(saved.smashed) ? saved.smashed : 0,
    boostsUsed: Number.isFinite(saved.boostsUsed) ? saved.boostsUsed : 0,
    bestStyleRank: Number.isFinite(saved.bestStyleRank) ? saved.bestStyleRank : 0,
    runs: Number.isFinite(saved.runs) ? saved.runs : 0,
    objectiveRuns: Number.isFinite(saved.objectiveRuns) ? Math.max(0, Math.floor(saved.objectiveRuns)) : 0,
    objectivesCompleted: Number.isFinite(saved.objectivesCompleted) ? Math.max(0, Math.floor(saved.objectivesCompleted)) : 0,
    masteryRuns: Number.isFinite(saved.masteryRuns) ? Math.max(0, Math.floor(saved.masteryRuns)) : 0,
    unlocked: Array.isArray(saved.unlocked) ? saved.unlocked.filter((id) => typeof id === 'string') : [],
    medals: {
      endless: saved.medals && typeof saved.medals.endless === 'object' && saved.medals.endless ? { ...saved.medals.endless } : {},
      raid: saved.medals && typeof saved.medals.raid === 'object' && saved.medals.raid ? { ...saved.medals.raid } : {},
    },
  };
}

export function saveProfile(profile) {
  saveJson(PROFILE_KEY, profile);
}
