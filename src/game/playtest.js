import { loadPlaytestStats, savePlaytestStats } from '../core/storage.js';
import { PERK_TRACK } from './perks.js';

const MODES = ['endless', 'daily', 'rivals'];
const COUNTERS = ['started', 'replayed', 'wipeouts', 'finished', 'abandoned', 'interrupted', 'wipeoutMeters', 'objectivesCompleted'];

function count(value) {
  return Number.isFinite(value) && value >= 0 ? Math.floor(value) : 0;
}

function readStats(fallback = null) {
  const saved = loadPlaytestStats() ?? fallback;
  const modes = {};
  for (const mode of MODES) {
    const previous = saved?.modes?.[mode];
    modes[mode] = Object.fromEntries(COUNTERS.map((key) => [key, count(previous?.[key])]));
  }
  const perkTiers = Array.from({ length: PERK_TRACK.length + 1 }, (_, index) => count(saved?.perkTiers?.[index]));
  return { modes, perkTiers };
}

export class PlaytestStats {
  constructor() {
    this.active = null;
    this.stats = readStats();
  }

  record(change) {
    this.stats = readStats(this.stats);
    change(this.stats);
    savePlaytestStats(this.stats);
  }

  begin(mode, replay = false) {
    if (this.active) this.end('abandoned');
    this.active = mode;
    this.record(({ modes }) => {
      modes[mode].started += 1;
      if (replay) modes[mode].replayed += 1;
    });
  }

  interrupt() {
    if (!this.active) return;
    this.record(({ modes }) => { modes[this.active].interrupted += 1; });
  }

  completeObjective() {
    if (this.active !== 'endless') return;
    this.record(({ modes }) => { modes.endless.objectivesCompleted += 1; });
  }

  end(outcome, distance = 0, perkTier = 0) {
    if (!this.active) return;
    const mode = this.active;
    this.active = null;
    this.record(({ modes, perkTiers }) => {
      const stats = modes[mode];
      stats[outcome] += 1;
      if (outcome === 'wipeouts') stats.wipeoutMeters += count(distance);
      if (mode === 'endless') perkTiers[Math.min(PERK_TRACK.length, count(perkTier))] += 1;
    });
  }

  report() {
    const stats = readStats(this.stats);
    return {
      version: 1,
      modes: Object.fromEntries(MODES.map((mode) => {
        const data = stats.modes[mode];
        return [mode, {
          ...data,
          unresolved: Math.max(0, data.started - data.wipeouts - data.finished - data.abandoned),
          averageWipeoutMeters: data.wipeouts ? Math.round(data.wipeoutMeters / data.wipeouts) : null,
        }];
      })),
      endlessHighestPerk: ['No perks', ...PERK_TRACK.map((perk) => perk.name)].map((tier, index) => ({ tier, runs: stats.perkTiers[index] })),
    };
  }
}
