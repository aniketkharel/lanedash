// Run with bun scripts/check-retention.mjs. Uses the vendored Three.js models and a mock browser.
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { CAR_PAINTS, WORLD } from '../src/core/config.js';
import { loadProfile } from '../src/core/storage.js';
import { DailyChallenges, dailyDateKey, dailySeedFor } from '../src/game/daily.js';
import { masteryRank, masteryTarget, RunObjective } from '../src/game/objectives.js';
import { WaveDirector } from '../src/game/waveDirector.js';
import { mulberry32 } from '../src/core/utils.js';
import { Haptics } from '../src/ui/controllers/haptics.js';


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
assert.deepEqual(Object.keys(migrated.medals), ['endless', 'raid']);
assert.deepEqual(migrated.medals.raid, {});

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

// Raid progression and mechanics through the real Game entry points.
const { GarageProgress, RogueRun, VEHICLES, RAID_SECONDS } = await import('../src/game/roguelite.js');
const { planRaidEncounter, resetRaidBarrier, updatePursuer } = await import('../src/game/raidThreats.js');
const garage = new GarageProgress(window.localStorage);
const startingGarageCoins = garage.coins;
garage.deposit(500);
for (const id of Object.keys(VEHICLES)) assert(garage.select(id));
const reloadedGarage = new GarageProgress(window.localStorage);
assert.equal(reloadedGarage.selected, 'juggernaut');
assert.equal(reloadedGarage.owned.size, 5);
assert.equal(reloadedGarage.coins, startingGarageCoins + 500 - 65 - 90 - 110 - 140);
assert(reloadedGarage.select('wraith'));
assert.equal(reloadedGarage.coins, garage.coins, 'Equipping an owned vehicle is free');
const run = new RogueRun(mulberry32(7));
run.reset(true, 'wraith');
assert(run.advance(8, 8));
assert.equal(new Set(run.offers).size, 3);
const firstUpgrade = run.offers[0];
assert(run.choose(firstUpgrade));
assert.equal(run.level(firstUpgrade), 1);
assert(!run.choose(firstUpgrade));
assert(run.phaseTimer > 0);

game.enterTitle();
game.garage = reloadedGarage;
game.setAutoFire(false);
game.selectVehicle('outlaw');
game.startRun();
game.nextWaveTravel = Infinity;
assert.equal(game.ammo, 3);
game.runTime = 7.99;
game.updatePlaying(0.02);
assert.equal(game.state, 'draft');
const frozen = game.runTime;
game.update(0.1);
assert.equal(game.runTime, frozen, 'Draft pauses the run clock');
for (const id of ['domino', 'blackHole', 'ricochet', 'jackpot', 'ghostDrive', 'afterburn']) {
  game.rogue.offers = [id];
  game.state = 'draft';
  assert(game.chooseUpgrade(id));
}
assert.equal(game.chains.maxHits, 6);
assert.equal(game.chains.fuelRange, 12);
assert.equal(game.rogue.level('jackpot'), 1);
game.rogue.offers = ['domino'];
game.state = 'draft';
game.chooseUpgrade('domino');
assert.equal(game.chains.maxHits, 8);

// Fuel can pull hazards from two lanes away and earn garage coins through Jackpot.
const fuel = game.spawnBarrier(0, -70, 'fuel');
const farCargo = game.spawnBarrier(2, -72, 'cargo');
game.chains.strike(fuel);
assert(farCargo.hit);
assert(farCargo.vx < 0);
assert(game.rogue.wallet > 0);

// Ricochet travels to the next lane beyond a normal cone's chain reach.
game.startRun();
game.nextWaveTravel = Infinity;
game.rogue.levels.ricochet = 1;
game.spawnBarrier(1, -22, 'cone');
game.spawnBarrier(2, -44, 'cargo');
game.fireRound();
for (let frame = 0; frame < 65; frame += 1) game.updatePlaying(1 / 60);
assert.equal(game.scoring.smashed, 2);

// Armour, phase, automatic fire and boost burn use the real collision paths.
game.enterTitle();
game.selectVehicle('juggernaut');
game.startRun();
game.nextWaveTravel = Infinity;
game.spawnBarrier(1, 0, 'cone');
assert(!game.updateBarriers(1 / 60, 0, true));
assert(game.rogue.armorCooldown > 0);
game.rogue.phaseTimer = 2;
const phased = game.spawnBarrier(1, 0, 'roadblock');
assert(!game.updateBarriers(1 / 60, 0, true));
assert(phased.ghost);
game.rogue.levels.afterburn = 1;
game.nitro.tryActivate();
const burning = game.spawnBarrier(1, -5, 'cargo');
game.updateRaidCombat();
assert(burning.hit);
game.nitro.abort();
game.setAutoFire(true);
game.spawnBarrier(1, -24, 'cone');
const beforeAmmo = game.ammo;
game.updateRaidCombat();
assert.equal(game.ammo, beforeAmmo - 1);
game.setAutoFire(false);

// All vehicle abilities apply at the run entry point.
game.state = 'paused';
game.enterTitle();
game.selectVehicle('volt');
game.startRun();
assert.equal(game.nitro.charges, 2);
assert.equal(game.nitro.duration, WORLD.boostDuration * 1.4);
game.state = 'paused';
game.enterTitle();
game.selectVehicle('magnet');
game.startRun();
assert(game.rogue.magnetRange > WORLD.laneStep);
game.spawnCoin(2, -4);
const magnetCoin = game.coins.find(coin => coin.active);
game.updateCoins(0.1, 0, true);
assert(magnetCoin.x < WORLD.lanes[2]);

// Convoy replacements preserve the original free-lane plan and grant ammo.
const encounter = new RogueRun();
encounter.reset(true);
for (const [time, kind] of [[15, 'pursuer'], [25, 'truck'], [56, 'boss']]) {
  const plan = { barriers: [{ lane: 0, z: -100, kind: 'cone' }], coinLane: 1, freeLanes: [1, 2] };
  planRaidEncounter(encounter, plan, time);
  assert.equal(plan.barriers[0].kind, kind);
  assert.deepEqual(plan.freeLanes, [1, 2]);
  assert.equal(plan.ammo.lane, 1);
}
const weaving = { type: 'pursuer', active: true, x: WORLD.lanes[1], z: 3.9, passed: true, hit: false, ghost: false, threat: false };
resetRaidBarrier(weaving, encounter);
let maxPursuerStep = 0;
for (let frame = 0; frame < 180; frame += 1) {
  const beforeX = weaving.x;
  updatePursuer(weaving, [weaving], 1 / 60, frame % 20 < 10 ? -0.8 : 0.8);
  maxPursuerStep = Math.max(maxPursuerStep, Math.abs(weaving.x - beforeX));
}
assert(maxPursuerStep <= 0.08, 'Pursuers must change lanes smoothly instead of snapping');
assert.equal(weaving.pursuitLane, WORLD.lanes[0], 'Pursuers lock their flank lane while the player weaves');
assert(Math.abs(weaving.x - WORLD.lanes[0]) < 0.01, 'Pursuers settle into their flank lane before overtaking');
game.startRun();
game.nextWaveTravel = Infinity;
game.rogue.nextBoss = 190;
const boss = game.spawnBarrier(1, -40, 'boss');
const hp = boss.health;
for (let shot = 0; shot < hp; shot += 1) game.damageRaider(boss);
assert.equal(game.rogue.bosses, 1);
assert(game.rogue.finalBoss);
assert(boss.hit);
game.runTime = RAID_SECONDS;
const oldWallet = game.garage.coins;
game.completeRaid();
assert.equal(game.state, 'over');
assert(result.rogue.victory);
assert(game.garage.coins > oldWallet);
const banked = game.garage.coins;
assert.equal(game.rogue.bank(game.garage), 0);
assert.equal(game.garage.coins, banked);
game.restartCurrent();
assert.equal(game.rogue.wallet, 0);
assert.equal(game.rogue.level('domino'), 0);
game.startDailyRun();
assert(!game.rogue.enabled);
assert.equal(game.ammo, 0);
assert(!game.vehicleKit.mesh.visible);
assert.equal(scene.scene.children.length, initialObjects);
console.log('Passed raid upgrade pause, stacking, all vehicle abilities, ricochet, fuel pull, armour, phase, afterburn, auto fire, encounters, extraction and persistent garage wallet.');

// Long-run smoke test: a lane-following test driver uses the same steering,
// pickups, weapon cooldowns, collision and draft choices as a normal run.
game.enterTitle();
game.selectVehicle('outlaw');
game.setAutoFire(true);
const runResults = [];
for (const seed of [19, 48, 91]) {
  game.startRun();
  game.waves.rng = mulberry32(seed);
  game.rogue.rng = mulberry32(seed + 1);
  const seen = new Set();
  let choices = 0;
  let attacks = 0;
  let previousWarning = -1;
  for (let frame = 0; frame < 30 * 245; frame += 1) {
    if (game.state === 'draft') {
      choices += 1;
      game.chooseUpgrade(game.rogue.offers.find(id => id === 'domino' || id === 'ricochet') || game.rogue.offers[0]);
    }
    if (game.state !== 'playing') break;
    for (const barrier of game.barriers) {
      if (barrier.active && ['pursuer', 'truck', 'boss'].includes(barrier.type)) seen.add(barrier.type);
    }
    if (previousWarning < 0 && game.rogue.warningLane >= 0) attacks += 1;
    previousWarning = game.rogue.warningLane;
    const boss = game.barriers.find(barrier => barrier.active && !barrier.hit && !barrier.passed && barrier.type === 'boss');
    const scores = WORLD.lanes.map(x => -Math.abs(x - game.steering.x) * 0.3);
    for (let lane = 0; lane < WORLD.lanes.length; lane += 1) {
      const x = WORLD.lanes[lane];
      for (const barrier of game.barriers) {
        if (!barrier.active || barrier.hit || barrier.ghost || barrier.pursuit || barrier.passed || Math.abs(barrier.x - x) > 1.15) continue;
        if (barrier.z > -Math.max(14, game.speed * 0.59) && barrier.z < 4) scores[lane] -= 1000;
        else if (barrier.z > -45 && barrier.z < 0) scores[lane] -= 3;
      }
      for (const pickup of game.ammos) {
        if (pickup.active && Math.abs(pickup.x - x) < 0.5 && pickup.z > -40 && pickup.z < 2) scores[lane] += game.ammo < 4 ? 20 : 4;
      }
      for (const coin of game.coins) {
        if (coin.active && !coin.missed && Math.abs(coin.x - x) < 0.5 && coin.z > -35 && coin.z < 2) scores[lane] += 2;
      }
      if (boss && boss.z < -20 && boss.z > -90 && Math.abs(boss.x - x) < 0.5 && game.ammo > 0) scores[lane] += 28;
      if (game.rogue.warningLane === lane) scores[lane] -= 20;
    }
    const lane = scores.indexOf(Math.max(...scores));
    game.steering.touchTarget = WORLD.lanes[lane];
    game.time += 1 / 30;
    game.updatePlaying(1 / 30);
  }
  if (game.state === 'over' && !game.overlayShown) game.finishRun();
  runResults.push({ seed, seconds: Math.floor(game.runTime), choices, enemies: [...seen], bosses: game.rogue.bosses, attacks, victory: game.rogue.victory });
}
console.log('Seeded raid driver results:', JSON.stringify(runResults));
assert(runResults.some(run => run.choices >= 4 && run.enemies.length === 3 && run.bosses > 0), 'Expected the driver to reach repeated upgrades and convoy encounters');
assert(runResults.some(run => run.victory), 'Expected at least one full raid extraction through the normal frame loop');

// The two visible barrels share a forward muzzle plane and the same collision path.
const { BUGGY_RIG } = await import('../src/render/models/buggy.js');
game.startRun();
game.setAutoFire(false);
game.perks.unlocked = 4;
game.ammo = 2;
game.fireRound();
const fired = game.rounds.filter(round => round.active);
assert.equal(fired.length, 2);
const muzzleXs = fired.map(round => round.root.position.x).sort((a, b) => a - b);
assert(Math.abs(muzzleXs[0] + BUGGY_RIG.muzzle.x * WORLD.carScale) < 0.001);
assert(Math.abs(muzzleXs[1] - BUGGY_RIG.muzzle.x * WORLD.carScale) < 0.001);
for (const round of fired) {
  assert(Math.abs(round.root.position.y - BUGGY_RIG.muzzle.y * WORLD.carScale) < 0.001);
  assert(Math.abs(round.root.position.z - BUGGY_RIG.muzzle.z * WORLD.carScale) < 0.001);
  assert.equal(round.z, WORLD.roundStartZ);
}
game.updateRounds(0.12, false);
for (const round of fired) {
  assert(Math.abs(round.root.position.y - WORLD.roundHeight) < 0.001);
  assert(Math.abs(round.root.position.z - round.z) < 0.001);
}
console.log('Passed paired roof turret origins and visual-to-gameplay projectile alignment.');
