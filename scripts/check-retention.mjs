// Run with bun scripts/check-retention.mjs. Uses the vendored Three.js models and a mock browser.
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { CAR_PAINTS, WORLD } from '../src/core/config.js';
import { loadProfile } from '../src/core/storage.js';
import { DailyChallenges, dailyDateKey, dailySeedFor } from '../src/game/daily.js';
import { masteryRank, masteryTarget, RunObjective } from '../src/game/objectives.js';
import { PlaytestStats } from '../src/game/playtest.js';
import { WaveDirector } from '../src/game/waveDirector.js';
import { mulberry32 } from '../src/core/utils.js';
import { Haptics } from '../src/ui/haptics.js';

const data = new Map();
const documentEvents = {};
const windowEvents = {};
const noop = () => {};
const stub = (target = {}) => new Proxy(target, {
  get(object, key) { return key in object ? object[key] : noop; },
});
globalThis.window = {
  localStorage: { getItem: (key) => data.get(key) ?? null, setItem: (key, value) => data.set(key, value) },
  addEventListener: (name, callback) => { windowEvents[name] = callback; },
};
globalThis.document = {
  hidden: false,
  addEventListener: (name, callback) => { documentEvents[name] = callback; },
  createElement: () => ({ getContext: () => stub({ createRadialGradient: () => ({ addColorStop: noop }), createLinearGradient: () => ({ addColorStop: noop }) }) }),
};
const pulses = [];
Object.defineProperty(globalThis, 'navigator', {
  configurable: true,
  value: { maxTouchPoints: 1, vibrate: (duration) => { pulses.push(duration); return true; } },
});

// Existing saved profiles migrate without losing unlocks, medals, or scores.
data.set('laneDash.profile', JSON.stringify({ closeCalls: 13, unlocked: ['mint'], medals: { endless: { standard: 'gold' } } }));
const migrated = loadProfile();
assert.equal(migrated.objectiveRuns, 0);
assert.equal(migrated.objectivesCompleted, 0);
assert.equal(migrated.masteryRuns, 0);
assert.deepEqual(migrated.unlocked, ['mint']);
assert.equal(migrated.medals.endless.standard, 'gold');

const objective = new RunObjective();
const types = new Set();
for (let index = 0; index < 6; index += 1) {
  objective.reset(index);
  types.add(objective.goal.type);
  assert.equal(objective.update(objective.goal.type, objective.goal.target - 1), false);
  assert.equal(objective.update(objective.goal.type, objective.goal.target), true);
  assert.equal(objective.update(objective.goal.type, objective.goal.target + 5), false, 'Each goal pays once');
}
assert.equal(types.size, 6);
objective.reset(6);
assert.equal(objective.goal.type, 'coins');
objective.reset();
assert.equal(objective.update('coins', 100), false);
assert.equal(masteryRank(1), 'Overdrive I');
assert.equal(masteryRank(3), 'Overdrive II');
assert.equal(masteryRank(10), 'Overdrive III');
assert.equal(masteryTarget(3), 10);

const haptics = new Haptics();
haptics.pulse('coin');
haptics.pulse('closeCall');
assert.deepEqual(pulses, [25], 'Rapid pickups must be rate-limited');
haptics.pulse('crash');
assert.equal(pulses.at(-1), 110);
haptics.setEnabled(false);
assert.equal(pulses.at(-1), 0);
const pulseCount = pulses.length;
haptics.pulse('coin');
assert.equal(pulses.length, pulseCount);
assert.equal(new Haptics().enabled, false);
haptics.setEnabled(true);
haptics.pulse('hit');
assert.equal(pulses.at(-1), 60);

const stats = new PlaytestStats();
stats.begin('endless');
stats.interrupt();
stats.completeObjective();
stats.end('wipeouts', 350, 2);
stats.end('wipeouts', 999, 6);
stats.begin('endless', true);
stats.end('abandoned', 90, 0);
stats.begin('daily');
stats.end('wipeouts', 500);
stats.begin('rivals');
stats.end('finished', 2000);
const report = new PlaytestStats().report();
assert.equal(report.modes.endless.started, 2);
assert.equal(report.modes.endless.replayed, 1);
assert.equal(report.modes.endless.wipeouts, 1);
assert.equal(report.modes.endless.averageWipeoutMeters, 350);
assert.equal(report.modes.endless.abandoned, 1);
assert.equal(report.modes.endless.interrupted, 1);
assert.equal(report.modes.endless.objectivesCompleted, 1);
assert.equal(report.endlessHighestPerk[2].runs, 1);
assert.equal(report.modes.daily.averageWipeoutMeters, 500);
assert.equal(report.modes.rivals.finished, 1);

let now = new Date('2026-12-27T23:59:50Z');
const daily = new DailyChallenges(() => now);
assert.equal(dailyDateKey(now), '2026-12-27');
const firstDate = daily.date;
const firstSeed = daily.seed;
assert.equal(firstSeed, dailySeedFor(firstDate));
assert(daily.recordDailyScore(1200, firstDate).isNewBest);
now = new Date('2026-12-28T00:00:01Z');
assert(daily.recordDailyScore(9999, firstDate).expired);
assert.equal(daily.bestScore, 0);
assert.notEqual(daily.seed, firstSeed);
assert.deepEqual(daily.recordRun({ coins: 999 }, firstDate), []);

const seed = daily.seed;
const left = new WaveDirector(mulberry32(seed), { fixedPickups: true });
const right = new WaveDirector(mulberry32(seed), { fixedPickups: true });
for (let index = 0; index < 100; index += 1) {
  const difficulty = Math.min(1, index / 50);
  assert.deepEqual(left.createWave({ difficulty, score: 0, coinStreak: 0 }), right.createWave({ difficulty, score: 500000, coinStreak: 40 }));
}
const regular = new WaveDirector(mulberry32(seed));
assert.equal(regular.createWave({ difficulty: 0, score: 5000, coinStreak: 0 }).nitro.count, 2);

// Exercise the normal Game entry points, frame loop and real pooled models.
Bun.plugin({
  name: 'vendored-three',
  setup(build) {
    build.onResolve({ filter: /^three$/ }, () => ({ path: fileURLToPath(new URL('../vendor/three/three.module.min.js', import.meta.url)) }));
  },
});
const THREE = await import('three');
const { Game } = await import('../src/game/game.js');
data.clear();
data.set('laneDash.profile', JSON.stringify({ objectivesCompleted: 4 }));
let result;
const scene = stub({ scene: new THREE.Scene() });
const hud = stub({ showGameOver: (value) => { result = value; } });
const game = new Game({ scene, hud, sfx: stub() });
const initialObjects = scene.scene.children.length;
game.startRun();
assert.equal(game.objective.goal.type, 'coins');
for (let index = 0; index < 15; index += 1) game.rewardCoin();
assert.equal(game.profile.objectivesCompleted, 5);
assert(game.isPaintUnlocked('aurora'));
assert.equal(CAR_PAINTS.aurora.unlock.target, 5);
game.travel = 1799.9;
game.nextWaveTravel = 100;
game.updatePlaying(1 / 60);
game.updatePlaying(1 / 60);
assert.equal(game.profile.masteryRuns, 1);
assert(game.isPaintUnlocked('overdrive'));
assert.equal(scene.scene.children.length, initialObjects);
game.setSteer(1);
document.hidden = true;
documentEvents.visibilitychange();
windowEvents.blur();
assert.equal(game.state, 'paused');
assert.equal(game.steering.input, 0);
assert.equal(game.playtest.report().modes.endless.interrupted, 1);
document.hidden = false;
documentEvents.visibilitychange();
assert.equal(game.state, 'paused');
game.resume();
game.spawnBarrier(1, 0, 'barricade');
game.crash(game.barriers.find((barrier) => barrier.active));
game.finishRun();
assert(result.objective.completed);
assert.equal(result.unlocks.filter((paint) => paint === 'Aurora').length, 1);
assert.equal(game.playtest.report().modes.endless.wipeouts, 1);
game.restartCurrent();
assert.equal(game.objective.goal.type, 'closeCalls');
assert.equal(game.perks.unlocked, 0);

function collectDailyTrack(dt, hot) {
  game.startDailyRun();
  const plans = [];
  const director = game.waves;
  for (const method of ['createWave', 'createSetPiece']) {
    const original = director[method].bind(director);
    director[method] = (...args) => {
      const plan = original(...args);
      plans.push(plan);
      return plan;
    };
  }
  const barriers = game.updateBarriers.bind(game);
  game.updateBarriers = (step, distance) => barriers(step, distance, false);
  if (hot) game.nitro.tryActivate();
  while (game.travel < 2000) {
    if (hot) {
      game.scoring.score = 50000;
      game.scoring.coinStreak = 40;
    }
    game.updatePlaying(dt);
  }
  game.updateBarriers = barriers;
  return plans;
}

const slowTrack = collectDailyTrack(1 / 30, false);
const fastTrack = collectDailyTrack(1 / 60, true);
assert.deepEqual(slowTrack, fastTrack, 'Daily track must be identical across frame rates, score and boost');
assert.equal(game.objective.goal, null);
assert(!game.perks.enabled);
const dailySeed = game.daily.seed;
game.spawnBarrier(1, 0, 'barricade');
game.crash(game.barriers.find((barrier) => barrier.active));
game.finishRun();
game.restartCurrent();
assert(game.dailyRun);
assert.equal(game.daily.seed, dailySeed);
game.startRace({ bots: 1, seed: 42 });
assert.equal(game.objective.goal, null);
assert(!game.perks.enabled);
assert.equal(game.mode, 'rivals');
game.pause('interruption');
assert.equal(game.race.player.steering.input, 0);
game.enterTitle();
assert.equal(game.playtest.report().modes.rivals.abandoned, 1);
assert.equal(WORLD.roundPool, game.rounds.length);

console.log('Passed objective rotation, permanent rewards, profile migration, daily fairness and retries, haptics, playtest counters, and mobile interruption checks.');
