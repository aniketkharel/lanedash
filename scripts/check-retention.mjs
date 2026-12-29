// Run with bun scripts/check-retention.mjs. Uses the vendored Three.js models and a mock browser.
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { CAR_PAINTS, WORLD } from '../src/core/config.js';
import { loadProfile } from '../src/core/storage.js';
import { DailyChallenges, dailyDateKey, dailySeedFor } from '../src/game/daily.js';
import { masteryRank, masteryTarget, RunObjective } from '../src/game/objectives.js';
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
data.set('laneDash.profile', JSON.stringify({ closeCalls: 13, unlocked: ['mint', 'ember'], medals: { endless: { standard: 'gold' }, retired: { standard: 'silver' } } }));
const migrated = loadProfile();
assert.equal(migrated.objectiveRuns, 0);
assert.equal(migrated.objectivesCompleted, 0);
assert.equal(migrated.masteryRuns, 0);
assert.deepEqual(migrated.unlocked, ['mint', 'ember']);
assert.equal(migrated.medals.endless.standard, 'gold');
assert.deepEqual(Object.keys(migrated.medals), ['endless']);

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

let now = new Date('2026-12-27T23:59:50Z');
const daily = new DailyChallenges(() => now);
assert.equal(dailyDateKey(now), '2026-12-27');
const firstDate = daily.date;
const firstSeed = daily.seed;
assert.equal(firstSeed, dailySeedFor(firstDate));
assert(daily.recordDailyScore(1200, firstDate).isNewBest);
const olderDaily = JSON.parse(data.get('laneDash.daily'));
olderDaily.goals[0].progress = 1;
olderDaily.goals[2] = { type: 'retired', target: 2, progress: 1, done: false };
data.set('laneDash.daily', JSON.stringify(olderDaily));
const updatedDaily = daily.refresh();
assert.equal(updatedDaily.bestScore, 1200);
assert.equal(updatedDaily.goals.length, 3);
assert.equal(updatedDaily.goals[0].progress, 1);
assert(updatedDaily.goals.every((goal) => goal.type !== 'retired'));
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
data.set('laneDash.contract', 'retired');
let result;
const scene = stub({ scene: new THREE.Scene() });
const hud = stub({ showGameOver: (value) => { result = value; } });
const game = new Game({ scene, hud, sfx: stub() });
assert.equal(game.contractId, 'standard');
assert.equal(data.get('laneDash.contract'), 'standard');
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
document.hidden = false;
documentEvents.visibilitychange();
assert.equal(game.state, 'paused');
game.resume();
game.spawnBarrier(1, 0, 'barricade');
game.crash(game.barriers.find((barrier) => barrier.active));
game.finishRun();
assert(result.objective.completed);
assert.equal(result.unlocks.filter((paint) => paint === 'Aurora').length, 1);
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
game.enterTitle();
assert.equal(WORLD.roundPool, game.rounds.length);

// Scattershift uses the existing pools and creates predictable, reachable setups.
const chainKinds = new Set();
for (let seed = 1; seed <= 20; seed += 1) {
  const director = new WaveDirector(mulberry32(seed), { chainReactions: true });
  let previous = [WORLD.startLane];
  for (let row = 0; row < 80; row += 1) {
    const plan = director.createWave({ difficulty: Math.min(row / 50, 1), score: row * 100, coinStreak: 0 });
    assert(previous.every((lane) => plan.freeLanes.some((free) => Math.abs(free - lane) <= 1)));
    assert(plan.barriers.length <= 2);
    if (row % 5 === 4) {
      assert.equal(plan.barriers.length, 2);
      assert.equal(Math.abs(plan.barriers[0].lane - plan.barriers[1].lane), 1);
    }
    for (const barrier of plan.barriers) chainKinds.add(barrier.kind);
    previous = plan.freeLanes;
  }
}
for (const kind of ['cargo', 'tyre', 'fuel']) assert(chainKinds.has(kind));

game.startRun();
game.nextWaveTravel = Infinity;
const chainObjects = scene.scene.children.length;
game.ammo = 1;
game.spawnBarrier(1, -40, 'cargo');
game.spawnBarrier(2, -42, 'tyre');
game.spawnBarrier(1, -60, 'fuel');
game.spawnBarrier(0, -60, 'barricade');
game.spawnBarrier(2, -58, 'cone');
game.fireRound();
for (let frame = 0; frame < 80; frame += 1) game.updatePlaying(1 / 60);
assert.equal(game.state, 'playing');
assert.equal(game.ammo, 0);
assert.equal(game.scoring.smashed, 4);
assert(game.ramps.some((ramp) => ramp.active && ramp.temporary && ramp.x === WORLD.lanes[0]));
assert.equal(game.chains.slots.filter((slot) => slot.carrier).length, 0);
assert.equal(scene.scene.children.length, chainObjects);

// Recycled obstacle slots must never be hit by a stale trajectory.
game.startRun();
game.nextWaveTravel = Infinity;
game.spawnBarrier(1, -40, 'cone');
game.spawnBarrier(2, -40, 'cone');
const [source, target] = game.barriers.filter((barrier) => barrier.active);
game.chains.strike(source);
game.deactivateBarrier(target);
game.spawnBarrier(2, -40, 'fuel');
game.chains.advance(1, 0, true);
assert.equal(game.scoring.smashed, 1);
assert.equal(target.hit, false);
game.startDailyRun();
assert(!game.waves.chainReactions);
assert(game.chains.slots.every((slot) => !slot.carrier));
assert(game.chainBlast.effects.every((effect) => !effect.mesh.visible));
game.profile.boostsUsed = CAR_PAINTS.ember.unlock.target;
assert(game.unlockEligiblePaints().some((paint) => paint.id === 'ember'));

console.log('Passed objective rotation, permanent rewards, profile migration, daily fairness and retries, haptics, and mobile interruption checks.');
console.log('Passed Scattershift wave reachability, projectile chains, hit cap, lane ramps, pool reuse and session reset.');
