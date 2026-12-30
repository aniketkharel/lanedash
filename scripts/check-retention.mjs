// Run with bun scripts/check-retention.mjs. Uses the vendored Three.js models and a mock browser.
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { CAR_PAINTS, WORLD } from '../src/core/config.js';
import { loadProfile, loadMusicVolume, loadEffectsVolume, loadVolume, saveMusicVolume, saveEffectsVolume } from '../src/core/storage.js';
import { DailyChallenges, dailyDateKey, dailySeedFor } from '../src/game/daily.js';
import { masteryRank, masteryTarget, RunObjective } from '../src/game/objectives.js';
import { WaveDirector } from '../src/game/waveDirector.js';
import { mulberry32 } from '../src/core/utils.js';
import { Haptics } from '../src/ui/controllers/haptics.js';
import { SFX_SPRITE } from '../src/audio/sfxManifest.js';
import { stat } from 'node:fs/promises';


const sfxStat = await stat(new URL('../public/audio/sfx.mp3', import.meta.url));
assert(sfxStat.size < 180 * 1024, 'SFX sprite must stay compact for the PWA cache');
assert(Object.keys(SFX_SPRITE.clips).length >= 25, 'SFX sprite should cover the main game and biome cues');
for (const [name, clip] of Object.entries(SFX_SPRITE.clips)) {
  assert(clip.duration >= 0.1 && clip.duration <= 1.5, `Unexpected trim duration for ${name}`);
  assert(clip.start >= 0, `Invalid sprite offset for ${name}`);
}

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
// Legacy single volume migrates into independent music and effects channels.
data.set('laneDash.volume', '0.4');
assert.equal(loadVolume(), 0.4);
assert.equal(loadMusicVolume(), 0.4);
assert.equal(loadEffectsVolume(), 0.4);
saveMusicVolume(0.25);
saveEffectsVolume(0.7);
assert.equal(loadMusicVolume(), 0.25);
assert.equal(loadEffectsVolume(), 0.7);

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

const dailyBeforeStreak = data.get('laneDash.daily');
data.delete('laneDash.daily');
let streakNow = new Date('2027-01-10T12:00:00Z');
const streakDaily = new DailyChallenges(() => streakNow);
assert.equal(streakDaily.goalsForDisplay().streak, 0);
let streakStep = streakDaily.recordDailyRun();
assert.equal(streakStep.streak, 1);
assert.equal(streakStep.reward, 0);
assert.equal(streakDaily.recordDailyRun().increased, false, 'One streak step per UTC day');
streakNow = new Date('2027-01-11T12:00:00Z');
assert.equal(streakDaily.recordDailyRun().streak, 2);
streakNow = new Date('2027-01-12T12:00:00Z');
streakStep = streakDaily.recordDailyRun();
assert.equal(streakStep.streak, 3);
assert.equal(streakStep.reward, 25, 'Three-day streak pays the milestone reward');
assert.equal(streakDaily.goalsForDisplay().bestStreak, 3);
streakNow = new Date('2027-01-14T12:00:00Z');
streakStep = streakDaily.recordDailyRun();
assert.equal(streakStep.streak, 1, 'Missing a day resets the streak');
if (dailyBeforeStreak === undefined) data.delete('laneDash.daily'); else data.set('laneDash.daily', dailyBeforeStreak);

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
assert.equal(game.scoring.smashed, 5);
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
const { advanceBossAttack, isBossType, planRaidEncounter, RAIDER_TYPES, resetRaidBarrier, updatePursuer, updateSeeker, updateWeaver } = await import('../src/game/raidThreats.js');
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
game.setMusicVolume(0.3);
game.setEffectsVolume(0.65);
assert.equal(game.musicVolume, 0.3);
assert.equal(game.effectsVolume, 0.65);
assert.equal(loadMusicVolume(), 0.3);
assert.equal(loadEffectsVolume(), 0.65);
assert.equal(game.ammo, 3);
game.runTime = 7.99;
game.updatePlaying(0.02);
assert.equal(game.state, 'playing', 'An upgrade offer must never interrupt driving');
assert(game.canOpenUpgrade());
assert(game.openDraft());
assert.equal(game.state, 'draft');
const frozen = game.runTime;
game.update(0.1);
assert.equal(game.runTime, frozen, 'Choosing an upgrade pauses the run clock');
const savedOffers = [...game.rogue.offers];
game.deferUpgrade();
assert.equal(game.state, 'playing');
assert.deepEqual(game.rogue.offers, savedOffers);
assert(!game.canOpenUpgrade(), 'Continuing driving briefly hides the prompt');
game.runTime += 2.1;
assert(game.openDraft(), 'Deferred choices remain available');
for (const id of ['domino', 'blackHole', 'ricochet', 'jackpot', 'ghostDrive', 'afterburn']) {
  game.rogue.offers = [id];
  game.state = 'draft';
  assert(game.chooseUpgrade(id));
}
assert.equal(game.chains.maxHits, 8, 'Car adds a link to Domino plus Vortex');
assert.equal(game.chains.fuelRange, 16, 'Black Hole plus Vortex widens the fuel pull');
assert.equal(game.rogue.activeSynergies().length, 5, 'All six upgrades unlock every synergy pair');
assert.equal(game.rogue.level('jackpot'), 1);
game.rogue.offers = ['domino'];
game.state = 'draft';
game.chooseUpgrade('domino');
assert.equal(game.chains.maxHits, 10);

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

// Synergy effects use the live combat loop.
game.startRun();
game.nextWaveTravel = Infinity;
game.rogue.levels.afterburn = 1;
game.rogue.levels.ghostDrive = 1;
game.nitro.tryActivate();
game.rogue.phaseTimer = 0;
const phaseBurned = game.spawnBarrier(1, 0, 'cone');
assert(!game.updateBarriers(1 / 60, 0, true), 'Phase Burn phases through hazards during nitro');
assert(phaseBurned.ghost);
game.nitro.abort();
game.rogue.phaseTimer = 2;
game.rogue.levels.ricochet = 1;
game.ammo = 2;
game.fireRound();
assert.equal(game.ammo, 2, 'Wraith Rounds fire for free while phasing');
game.rogue.levels.jackpot = 1;
game.rogue.phaseTimer = 0;
game.nitro.charges = 1;
assert(game.nitro.tryActivate());
game.rogue.wallet = 0;
const goldTarget = game.spawnBarrier(0, -20, 'cone');
game.smashBarrier(goldTarget);
assert.equal(game.rogue.wallet, 2, 'Gold Rush pays extra coins for boosted smashes');
game.nitro.abort();
game.startRun();
game.nextWaveTravel = Infinity;
game.rogue.levels.ricochet = 1;
game.rogue.levels.jackpot = 1;
game.spawnBarrier(1, -22, 'cone');
game.spawnBarrier(2, -44, 'cargo');
game.fireRound();
let trickCoins = 0;
for (let frame = 0; frame < 65; frame += 1) {
  game.updatePlaying(1 / 60);
  trickCoins = Math.max(trickCoins, game.rogue.wallet);
}
assert(trickCoins >= 2, 'Trick Shot pays coins for ricochet bounces');

// New raiders are scheduled and steer smoothly.
const scheduled = new RogueRun();
scheduled.reset(true);
for (const [time, kind] of [[14, 'pursuer'], [18, 'weaver'], [22, 'truck'], [28, 'seeker'], [38, 'sniper'], [55, 'boss']]) {
  const plan = { barriers: [{ lane: 0, z: -100, kind: 'cone' }], coinLane: 1, freeLanes: [1, 2] };
  planRaidEncounter(scheduled, plan, time);
  assert.equal(plan.barriers[0].kind, kind, `Expected ${kind} encounter at ${time}s`);
}
const weave = { type: 'weaver', active: true, x: 0, homeX: 0, z: -60, root: null };
resetRaidBarrier(weave, { nextBoss: 55 });
let lastWeaverX = weave.x;
for (let frame = 0; frame < 240; frame += 1) {
  updateWeaver(weave, 1 / 60);
  assert(Math.abs(weave.x) <= WORLD.laneStep + 0.001);
  assert(Math.abs(weave.x - lastWeaverX) <= 0.06, 'Weavers move smoothly across lanes');
  lastWeaverX = weave.x;
}
const seeker = { type: 'seeker', active: true, x: WORLD.lanes[0], homeX: WORLD.lanes[0], z: -70, root: null };
resetRaidBarrier(seeker, { nextBoss: 55 });
let lastSeekerX = seeker.x;
for (let frame = 0; frame < 240; frame += 1) {
  updateSeeker(seeker, 1 / 60, WORLD.lanes[2]);
  assert(Math.abs(seeker.x - lastSeekerX) <= 0.06, 'Seekers steer with capped lane speed');
  lastSeekerX = seeker.x;
}
assert(Math.abs(seeker.x - WORLD.lanes[2]) < 0.25, 'Seekers line up with the player lane');
const sniperRun = new RogueRun();
sniperRun.reset(true);
sniperRun.sniperCooldown = 0;
const sniper = { type: 'sniper', active: true, hit: false, passed: false, x: WORLD.lanes[0], z: -40 };
const sniperRun2 = new RogueRun();
const sniperSpawns = [];
for (let frame = 0; frame < 80; frame += 1) {
  advanceBossAttack(sniperRun, [sniper], 1 / 60, 2, (lane, z, kind) => sniperSpawns.push({ lane, z, kind }));
}
assert.equal(sniperSpawns.length, 1, 'Snipers telegraph and drop a single lane strike');
assert.deepEqual(sniperSpawns[0], { lane: 2, z: -30, kind: 'roadblock' });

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

// Weapons, equipment, multi-phase bosses, biomes and environmental hazards.
const { EQUIPMENT, WEAPONS } = await import('../src/game/roguelite.js');
const { applyBiomeTheme, BIOMES, biomeForSeed } = await import('../src/game/biomes.js');
const { BOSS_TYPES } = await import('../src/game/raidThreats.js');
assert.equal(biomeForSeed(0), 'wasteland');
assert.equal(biomeForSeed(1), 'frost');
assert.equal(biomeForSeed(2), 'ember');
const dayTheme = { sky1: 0x1d5fc9, sky2: 0x2f7fde, sky3: 0x4fa6ee, sky4: 0x7fc8f7, sky5: 0xb3e0fb, sky6: 0xfff0cf };
const frostTheme = applyBiomeTheme(dayTheme, 'frost');
assert.notEqual(frostTheme.sky1, dayTheme.sky1, 'Biomes recolour the sky theme');
assert.equal(BIOMES.frost.hazard, 'ice');
assert.equal(BIOMES.ember.weather, 'ash');

const gearStore = new Map();
const gearStorage = { getItem: key => gearStore.get(key) ?? null, setItem: (key, value) => gearStore.set(key, value) };
const gearGarage = new GarageProgress(gearStorage);
gearGarage.deposit(500);
assert(gearGarage.selectWeapon('repeater'));
assert(gearGarage.selectWeapon('railgun'));
assert(gearGarage.selectEquipment('shieldCell'));
assert(gearGarage.selectEquipment('auxNitro'));
assert(gearGarage.selectEquipment('salvageClaw'));
const gearReload = new GarageProgress(gearStorage);
assert.equal(gearReload.selectedWeapon, 'railgun');
assert.equal(gearReload.selectedEquipment, 'salvageClaw');
assert(gearReload.selectEquipment('auxNitro'));
assert.equal(gearReload.ownedWeapons.size, 3);
assert.equal(gearReload.ownedEquipment.size, 4);
assert.equal(gearReload.coins, 500 - WEAPONS.repeater.cost - WEAPONS.railgun.cost - EQUIPMENT.shieldCell.cost - EQUIPMENT.auxNitro.cost - EQUIPMENT.salvageClaw.cost);

const originalGarage = game.garage;
game.garage = gearReload;
game.enterTitle();
game.selectVehicle('outlaw');
game.setAutoFire(false);
game.startRun();
game.nextWaveTravel = Infinity;
assert.equal(game.weapon, 'railgun');
assert.equal(game.equipment, 'auxNitro');
assert.equal(game.ammo, 3);
assert.equal(game.nitro.charges, 2, 'Aux Nitro adds a starting charge');
const heavyTruck = game.spawnBarrier(1, -24, 'truck');
game.fireRound();
for (let frame = 0; frame < 60 && heavyTruck.health === 3; frame += 1) game.updatePlaying(1 / 60);
assert.equal(heavyTruck.health, 1, 'Rail Slug deals two damage');

assert(gearReload.selectWeapon('repeater'));
assert(gearReload.selectEquipment('shieldCell'));
game.startRun();
game.nextWaveTravel = Infinity;
assert.equal(game.weapon, 'repeater');
assert.equal(game.equipment, 'shieldCell');
assert.equal(game.ammo, 4, 'Pulse Repeater adds a starting round');
assert.equal(game.scoring.shieldCharges, 1, 'Shield Cell adds a starting shield');
assert.equal(game.nitro.charges, 1, 'Stock nitro without Aux Nitro');

assert(gearReload.selectEquipment('salvageClaw'));
game.startRun();
game.nextWaveTravel = Infinity;
game.rogue.wallet = 0;
const salvageCone = game.spawnBarrier(0, -20, 'cone');
game.smashBarrier(salvageCone);
assert.equal(game.rogue.wallet, 1, 'Salvage Claw pays a coin per smash');

// Daily runs keep the standard loadout.
game.startDailyRun();
assert.equal(game.weapon, 'standard');
assert.equal(game.equipment, 'stock');

// Boss archetypes cycle and enter phase two at half health.
const bossSchedule = new RogueRun();
bossSchedule.reset(true);
for (const [time, kind] of [[55, 'boss'], [100, 'ravager'], [145, 'harbinger'], [190, 'boss']]) {
  const plan = { barriers: [{ lane: 0, z: -100, kind: 'cone' }], coinLane: 1, freeLanes: [1, 2] };
  planRaidEncounter(bossSchedule, plan, time);
  assert.equal(plan.barriers[0].kind, kind, `Expected ${kind} boss at ${time}s`);
  bossSchedule.bossActive = false;
}
assert.equal(BOSS_TYPES.length, 3);

game.enterTitle();
game.garage = originalGarage;
game.selectVehicle('outlaw');
game.setAutoFire(false);
game.startRun();
game.nextWaveTravel = Infinity;
const bulwark = game.spawnBarrier(1, -40, 'boss');
game.rogue.bossActive = true;
game.rogue.bossAttackCooldown = 0;
game.rogue.warningLane = -1;
game.rogue.warningLanes = [];
bulwark.health = 3;
game.damageRaider(bulwark);
assert.equal(bulwark.phase, 2, 'Bulwark enters phase two at half health');
assert.equal(bulwark.health, 2);
const bossSpawns = [];
const spawnBossHazard = (lane, z, kind) => bossSpawns.push({ lane, z, kind });
advanceBossAttack(game.rogue, game.barriers, 0.016, 1, spawnBossHazard);
assert.equal(game.rogue.warningLanes.length, 2, 'Phase-two Bulwark telegraphs a twin-lane volley');
advanceBossAttack(game.rogue, game.barriers, 1.1, 1, spawnBossHazard);
assert.equal(bossSpawns.length, 2);
assert(bossSpawns.every((item) => item.kind === 'tyre'), 'Phase-two Bulwark launches twin tyres');

bulwark.active = false;
const ravager = game.spawnBarrier(0, -50, 'ravager');
ravager.phase = 2;
ravager.trailCooldown = 0.01;
game.rogue.bossActive = true;
game.rogue.warningLane = -1;
game.rogue.warningLanes = [];
const ravagerSpawns = [];
advanceBossAttack(game.rogue, game.barriers, 0.02, 0, (lane, z, kind) => ravagerSpawns.push({ lane, z, kind }));
assert.equal(ravagerSpawns[0].kind, 'fuel', 'Phase-two Ravager leaves a fuel trail');
ravager.active = false;

// Biome-specific hazards and reactive roadside tanks.
game.startRun();
game.nextWaveTravel = Infinity;
game.biomeId = 'wasteland';
game.env.hazardAt = 0;
game.updatePlaying(1 / 60);
assert(game.env.debris.active, 'Wasteland schedules falling debris');
game.env.debris.timer = 0;
game.updatePlaying(1 / 60);
const fallingDebris = game.barriers.find((barrier) => barrier.active && barrier.type === 'debris');
assert(fallingDebris, 'Falling debris spawns a smashable rock');
assert(fallingDebris.drop > 0, 'Debris drops in from above');

game.startRun();
game.nextWaveTravel = Infinity;
game.biomeId = 'frost';
game.env.hazardAt = 0;
game.updatePlaying(1 / 60);
const iceZone = game.env.ice.find((zone) => zone.active);
assert(iceZone, 'Frost schedules a black ice patch');
iceZone.z = 0;
game.steering.x = WORLD.lanes[iceZone.lane];
game.updateEnvironment(1 / 60, 0);
assert(game.env.slipTime > 0, 'Driving over ice starts a low-grip slide');
game.updateCar(1 / 60);
assert(game.steering.traction < 1, 'Black ice lowers steering traction');

game.startRun();
game.nextWaveTravel = Infinity;
game.biomeId = 'ember';
game.env.hazardAt = 0;
game.updatePlaying(1 / 60);
const geyser = game.env.geysers.find((zone) => zone.active);
assert(geyser, 'Ember schedules a magma vent');
geyser.lane = 1;
geyser.z = 0;
geyser.armed = true;
geyser.fuse = 0.01;
game.steering.x = WORLD.lanes[1];
game.updateEnvironment(0.05, 0);
assert.equal(game.state, 'over', 'An erupting magma vent wipes out an unshielded car');

game.startRun();
game.nextWaveTravel = Infinity;
game.rogue.wallet = 0;
game.scoring.score = 0;
assert(game.nitro.tryActivate());
game.env.nextTankTravel = 0;
game.updateEnvironment(1 / 60, 0);
const tank = game.env.tanks.find((item) => item.active);
assert(tank, 'Reactive roadside tank spawns outside the lanes');
tank.z = 0;
const tankCone = game.spawnBarrier(0, -2, 'cone');
game.updateEnvironment(1 / 60, 0);
assert(!tank.active && tank.reacted, 'Boosting past a tank detonates it');
assert(tankCone.hit, 'Roadside blast smashes hazards in the adjacent lane');
assert(game.rogue.wallet >= 2 && game.scoring.score > 0, 'Roadside blasts pay coins and score');
game.nitro.abort();
game.enterTitle();

// Stage 1: Endless, weekly challenge and mutators.
const { WeeklyChallenge, weeklyKeyFor } = await import('../src/game/weekly.js');
const { MUTATORS } = await import('../src/game/mutators.js');
const { loadEndlessBest, loadMutator, saveMutator } = await import('../src/core/storage.js');
assert.notEqual(weeklyKeyFor('2027-01-04'), weeklyKeyFor('2027-01-11'));
data.delete('laneDash.weekly');
let weeklyNow = new Date('2027-01-04T12:00:00Z');
const weeklyUnit = new WeeklyChallenge(() => weeklyNow);
const weekA = weeklyUnit.refresh();
const weekARepeat = weeklyUnit.refresh();
assert.equal(weekA.seed, weekARepeat.seed);
assert.notEqual(MUTATORS[weekA.mutatorId].name, 'STANDARD');
let weekRecord = weeklyUnit.recordScore(800, weekA.week);
assert(weekRecord.isNewBest);
assert.equal(weekRecord.bestScore, 800);
weekRecord = weeklyUnit.recordScore(700, weekA.week);
assert(!weekRecord.isNewBest);
assert.equal(weekRecord.bestScore, 800);
weeklyNow = new Date('2027-01-11T12:00:00Z');
assert(weeklyUnit.recordScore(900, weekA.week).expired);
const weekB = weeklyUnit.refresh();
assert.notEqual(weekB.week, weekA.week);
assert.notEqual(weekB.seed, weekA.seed);

game.enterTitle();
game.startWeeklyRun();
assert.equal(game.runMode, 'weekly');
assert.equal(game.weapon, 'standard');
assert.equal(game.equipment, 'stock');
assert.equal(game.activeContract, 'standard');
assert.equal(game.rogue.enabled, true);
assert.equal(game.rogue.vehicle, 'outlaw');
assert.equal(game.runMutatorId, game.weekly.state.mutatorId);
const weeklyBiome = game.biomeId;
game.nextWaveTravel = Infinity;
game.scoring.score = 1234;
game.finishRun();
assert.equal(game.weekly.state.bestScore, 1234);
assert.equal(loadMusicVolume(), 0.3);
game.enterTitle();
game.startWeeklyRun();
assert.equal(game.biomeId, weeklyBiome, 'Weekly seed is deterministic');

game.enterTitle();
game.startEndlessRun();
assert.equal(game.runMode, 'endless');
assert(game.endlessRun);
game.nextWaveTravel = Infinity;
game.nextDraftTravel = 9999;
game.rogue.nextDraft = 99999;
game.rogue.finalBoss = true;
game.runTime = 160;
game.scoring.score = 2222;
game.updatePlaying(1 / 60);
assert.equal(game.state, 'playing', 'Endless continues after the final boss');
game.finishRun();
assert.equal(game.endlessBest, 2222);
assert.equal(loadEndlessBest(), 2222);
game.state = 'over';
game.restartCurrent();
assert.equal(game.runMode, 'endless', 'Restart keeps Endless mode');
game.enterTitle();

saveMutator('standard');
game.enterTitle();
game.mutatorId = 'standard';
game.mutator = MUTATORS.standard;
assert.equal(game.cycleMutator().name, 'GLASS CANNON');
assert.equal(loadMutator(), 'glassCannon');
saveMutator('standard');
game.mutatorId = 'standard';
game.mutator = MUTATORS.standard;

game.enterTitle();
game.startRun({ mutator: 'glassCannon' });
game.nextWaveTravel = Infinity;
assert.equal(game.runMutatorId, 'glassCannon');
assert.equal(game.scoring.scoreMult, 2);
assert.equal(game.grantShield(1), false, 'Glass Cannon disables shields');
assert.equal(game.scoring.shieldCharges, 0);

game.startRun({ mutator: 'noBrakes' });
game.nextWaveTravel = Infinity;
assert.equal(game.scoring.scoreMult, 1.25);
assert(game.nitro.duration < WORLD.boostDuration, 'No Brakes shortens nitro duration');
assert.equal(game.runMutator.speedMult, 1.15);

game.startRun({ mutator: 'heavyTraffic' });
game.nextWaveTravel = Infinity;
assert.equal(game.scoring.scoreMult, 1.4);
assert.equal(game.runMutator.waveGapMult, 0.78);

game.startRun({ mutator: 'bossRush' });
game.nextWaveTravel = Infinity;
assert.equal(game.runMutator.bossInterval, 28);
assert.equal(game.runMutator.bonusAmmo, 1);
game.enterTitle();

// Stage 2-6: biome transitions, compendium, mastery, accessibility and update checks.
const { ENEMY_INTEL_ORDER } = await import('../src/game/compendium.js');
const { loadBindings, loadColorblind, loadCoachSeen, loadReducedMotion, saveBindings } = await import('../src/core/storage.js');
const compStore = new Map();
const compStorage = { getItem: key => compStore.get(key) ?? null, setItem: (key, value) => compStore.set(key, value) };
const compGarage = new GarageProgress(compStorage);
assert(compGarage.discover('enemy', 'boss'));
assert(!compGarage.discover('enemy', 'boss'));
assert(compGarage.discover('synergy', 'vortex'));
const compReload = new GarageProgress(compStorage);
assert(compReload.discoveredEnemies.has('boss'));
assert(compReload.discoveredSynergies.has('vortex'));
assert.equal(ENEMY_INTEL_ORDER.length, 11);

compGarage.addVehicleMastery('outlaw', 14);
const masteryReload = new GarageProgress(compStorage);
const masteryStatus = masteryReload.vehicleMasteryStatus('outlaw');
assert.equal(masteryStatus.tier, 1);
assert.equal(masteryStatus.name, 'TUNED I');
assert.equal(masteryStatus.bonus, 0.05);
const garageGoal = masteryReload.weeklyGoalState('2027-W01');
const goalCoins = masteryReload.coins;
const goalResult = masteryReload.progressWeeklyGoal('2027-W01', { [garageGoal.id]: garageGoal.target });
assert.equal(goalResult.reward, 60);
assert.equal(masteryReload.coins, goalCoins + 60);
assert.equal(masteryReload.progressWeeklyGoal('2027-W01', { [garageGoal.id]: 99 }).reward, 0);

saveBindings({ left: 'KeyQ', right: 'KeyE', boost: 'KeyR', fire: 'KeyT' });
assert.deepEqual(loadBindings(), { left: 'KeyQ', right: 'KeyE', boost: 'KeyR', fire: 'KeyT' });
saveBindings({ left: 'KeyA', right: 'KeyD', boost: 'Space', fire: 'KeyF' });
assert(game.setReducedMotion(true));
assert.equal(loadReducedMotion(), true);
assert.equal(game.setReducedMotion(false), false);
assert(game.setColorblind(true));
assert.equal(loadColorblind(), true);
assert.equal(game.setColorblind(false), false);
assert(game.setLeftHanded(true));
assert.equal(game.setLeftHanded(false), false);

game.enterTitle();
game.startRun({ mutator: 'standard' });
game.nextWaveTravel = Infinity;
game.rogue.nextDraft = 99999;
const beforeBiome = game.biomeId;
game.nextBiomeTravel = 0;
game.updatePlaying(1 / 60);
assert.notEqual(game.biomeId, beforeBiome, 'Raid switches biomes mid-run');
assert(game.biomeBlend < 1, 'Biome change starts a smooth palette blend');
for (let frame = 0; frame < 50; frame += 1) game.updatePlaying(1 / 60);
assert(game.biomeBlend > 0.25, 'Biome blend progresses over time');

game.enterTitle();
game.startRun({ mutator: 'standard' });
game.nextWaveTravel = Infinity;
game.rogue.nextDraft = 99999;
game.biomeId = 'frost';
game.env.slipTime = 0;
game.updateCar(1 / 60);
assert(game.steering.traction < 1, 'Frostline snow lowers base grip');
game.biomeId = 'wasteland';
game.windPhase = (Math.PI / 2) / 0.62;
game.updatePlaying(1 / 60);
assert(game.steering.wind > 0, 'Dust crosswind pushes the car sideways');

// Long-run smoke test: a lane-following test driver uses the same steering,
// pickups, weapon cooldowns, collision and draft choices as a normal run.
game.enterTitle();
game.selectVehicle('outlaw');
game.setAutoFire(true);
function driveRaid(seed, heist = false) {
  if (heist) game.startHeistRun();
  else game.startRun();
  game.waves.rng = mulberry32(seed);
  game.rogue.rng = mulberry32(seed + 1);
  const seen = new Set();
  let choices = 0;
  let attacks = 0;
  let previousWarning = -1;
  for (let frame = 0; frame < 30 * 245; frame += 1) {
    if (game.canOpenUpgrade()) game.openDraft();
    if (game.state === 'draft') {
      choices += 1;
      game.chooseUpgrade(game.rogue.offers.find(id => id === 'domino' || id === 'ricochet') || game.rogue.offers[0]);
    }
    if (game.state !== 'playing') break;
    for (const barrier of game.barriers) {
      if (barrier.active && RAIDER_TYPES.includes(barrier.type)) seen.add(barrier.type);
    }
    if (previousWarning < 0 && game.rogue.warningLane >= 0) attacks += 1;
    previousWarning = game.rogue.warningLane;
    const boss = game.barriers.find(barrier => barrier.active && !barrier.hit && !barrier.passed && isBossType(barrier.type));
    const reaction = Math.max(22, game.speed * 0.85);
    const currentLane = WORLD.lanes.reduce((best, x, index) => (
      Math.abs(x - game.steering.x) < Math.abs(WORLD.lanes[best] - game.steering.x) ? index : best
    ), 0);
    const scores = WORLD.lanes.map(x => -Math.abs(x - game.steering.x) * 0.8);
    for (let lane = 0; lane < WORLD.lanes.length; lane += 1) {
      const x = WORLD.lanes[lane];
      let danger = 0;
      for (const barrier of game.barriers) {
        if (!barrier.active || barrier.hit || barrier.ghost || barrier.pursuit || barrier.passed) continue;
        if (barrier.z < -60 || barrier.z > 4) continue;
        const moving = barrier.type === 'seeker' || barrier.type === 'weaver' || barrier.type === 'ravager';
        const targets = [barrier.x];
        if (barrier.type === 'seeker' || barrier.type === 'ravager') {
          if (barrier.seekLane !== undefined) targets.push(barrier.seekLane);
          targets.push(barrier.x + (barrier.seekVX ?? 0) * 0.6);
        } else if (barrier.type === 'weaver') {
          targets.push(WORLD.lanes[barrier.weaveLane ?? 1]);
          targets.push(barrier.x + (barrier.weaveVX ?? 0) * 0.6);
        }
        for (const targetX of targets) {
          if (Math.abs(targetX - x) > (barrier.type === 'ravager' ? 1.75 : 1.4)) continue;
          if (barrier.z > -reaction && barrier.z < 4) {
            danger = Math.max(danger, 1000 + 7000 / (1 + Math.max(0, -barrier.z)));
          } else if (barrier.z > -55 && barrier.z < 0) scores[lane] -= moving ? 12 : 3;
        }
      }
      if (danger) scores[lane] -= danger;
      if (game.env) {
        for (const zone of game.env.geysers) {
          if (zone.active && zone.lane === lane && zone.z > -55 && zone.z < 8) scores[lane] -= zone.erupting ? 4200 : 2600;
        }
        if (game.env.debris.active && game.env.debris.lane === lane) scores[lane] -= 1600;
      }
      for (const pickup of game.ammos) {
        if (pickup.active && Math.abs(pickup.x - x) < 0.5 && pickup.z > -40 && pickup.z < 2) scores[lane] += game.ammo < 4 ? 20 : 4;
      }
      for (const coin of game.coins) {
        if (coin.active && !coin.missed && Math.abs(coin.x - x) < 0.5 && coin.z > -35 && coin.z < 2) scores[lane] += 2;
      }
      if (boss && game.ammo > 0 && boss.z < -22 && boss.z > -86) {
        const bossLane = WORLD.lanes.reduce((best, laneX, index) => (
          Math.abs(laneX - boss.x) < Math.abs(WORLD.lanes[best] - boss.x) ? index : best
        ), 0);
        if (bossLane === lane && (boss.type !== 'ravager' || boss.z < -44)) scores[lane] += 1800;
      }
      const warnLanes = game.rogue.warningLanes?.length ? game.rogue.warningLanes : game.rogue.warningLane >= 0 ? [game.rogue.warningLane] : [];
      if (warnLanes.includes(lane)) scores[lane] -= 500;
    }
    if (heist && game.heist.gate && game.heist.gate.z > -65) {
      scores[game.heist.gate.checkpoint ? 0 : 1] += 650;
    }
    let lane = currentLane;
    for (let index = 0; index < WORLD.lanes.length; index += 1) {
      if (Math.abs(index - currentLane) > 1) continue;
      if (scores[index] > scores[lane]) lane = index;
    }
    game.steering.touchTarget = WORLD.lanes[lane];
    game.time += 1 / 30;
    game.updatePlaying(1 / 30);
  }
  if (game.state === 'over' && !game.overlayShown) game.finishRun();
  return { seed, seconds: Math.floor(game.runTime), choices, enemies: [...seen], bosses: game.rogue.bosses, attacks, victory: game.rogue.victory, outcome: game.heist.outcome, routes: game.heist.routes };
}
const runResults = [19, 48, 91, 7, 23].map(seed => driveRaid(seed));
console.log('Seeded raid driver results:', JSON.stringify(runResults));
assert(runResults.some(run => run.choices >= 4 && run.enemies.length >= 5 && run.bosses > 0), 'Expected the driver to reach repeated upgrades and varied convoy encounters');
for (const kind of ['beatbot', 'seeker', 'sniper']) {
  assert(runResults.some(run => run.enemies.includes(kind)), `Expected ${kind} encounters in seeded runs`);
}
assert(runResults.some(run => run.victory), 'Expected at least one full raid extraction through the normal frame loop');
const heistResults = [19, 48, 91, 7, 23].map(seed => driveRaid(seed, true));
console.log('Seeded Heist driver results:', JSON.stringify(heistResults));
assert(heistResults.some(run => run.routes >= 2 && run.outcome === 'extracted'), 'Expected a Heist extraction through the normal frame loop');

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

// Heist lane choices use the real steering/road crossing and pooled targets.
{
  function chooseHeistLane(lane) {
    game.steering.reset(WORLD.lanes[lane]);
    game.heist.gate.z = WORLD.carFrontZ - 0.1;
    game.updatePlaying(1 / 60);
    assert.equal(game.heist.gate, null);
    assert(!game.routeGate.visible);
  }

  game.startHeistRun();
  game.resetWorld();
  game.setAutoFire(false);
  game.travel = 260;
  game.updatePlaying(1 / 60);
  assert(game.heist.gate && game.routeGate.visible);
  game.runTime = game.rogue.nextDraft;
  game.updatePlaying(1 / 60);
  assert.equal(game.state, "playing", "An upgrade draft must wait until the lane choice resolves");
  assert(!game.canOpenUpgrade());
  assert(!game.openDraft());
  chooseHeistLane(0);
  assert.equal(game.heist.challenge.route, 'chain');
  const chainSource = game.barriers.find(barrier => barrier.active && barrier.type === 'cargo' && barrier.x === WORLD.lanes[0]);
  game.chains.strike(chainSource);
  for (let i = 0; i < 120; i++) game.chains.advance(1 / 60, 0, true);
  assert.equal(game.heist.salvage, 24, 'Three linked hazards secure the route bonus in the at-risk wallet');
  assert.equal(game.heist.challenge, null);

  game.startHeistRun();
  game.resetWorld();
  game.setAutoFire(false);
  game.travel = 260;
  game.updatePlaying(1 / 60);
  chooseHeistLane(2);
  const truck = game.heist.challenge.target;
  assert.equal(truck.type, 'truck');
  while (truck.health > 0) game.damageRaider(truck);
  assert.equal(game.heist.salvage, 30);
  assert.equal(game.heist.challenge, null);
  game.resetWorld();
  const boss = game.spawnBarrier(1, -50, 'boss');
  game.rogue.bossActive = true;
  boss.health = 1;
  game.damageRaider(boss);
  assert.equal(game.heist.salvage, 48);
  game.updatePlaying(1 / 60);
  assert(game.heist.gate.checkpoint);
  const oldRaidBest = game.best;
  const oldGarage = game.garage.coins;
  const targetBest = game.heistBest + 10000;
  game.scoring.score = targetBest;
  chooseHeistLane(0);
  assert.equal(game.state, 'over');
  assert.equal(result.heist.outcome, 'extracted');
  assert.equal(result.heist.secured, 48);
  assert.equal(game.garage.coins - oldGarage, result.garageEarned);
  assert(game.heistBest >= targetBest);
  assert.equal(game.best, oldRaidBest);
  const afterExtract = game.garage.coins;
  game.finishRun();
  assert.equal(game.garage.coins, afterExtract, 'Extraction cannot bank twice');

  game.restartCurrent();
  assert(game.heist.enabled);
  game.resetWorld();
  game.travel = 260;
  game.updatePlaying(1 / 60);
  game.ammo = 0;
  game.nitro.charges = 0;
  chooseHeistLane(1);
  assert.equal(game.ammo, 3);
  assert.equal(game.nitro.charges, 1);
  assert.equal(game.heist.salvage, 6);
  game.rogue.wallet = 11;
  const crashHazard = game.spawnBarrier(1, WORLD.carFrontZ, 'roadblock');
  game.crash(crashHazard);
  game.finishRun();
  assert.equal(result.heist.outcome, 'lost');
  assert.equal(result.heist.secured, 0);
  assert.equal(result.heist.salvage, 6);
  assert(result.garageEarned >= 11, 'Regular earnings survive a failed heist');
  game.startRun();
  assert(!game.heist.enabled);
  assert(!game.routeGate.visible);
  console.log('Passed Heist lane gates, chain cache, ambush, resupply, extraction, one-time banking, crash loss and separate records.');
}

// The fuel carrier presents a distinct opportunity without adding player damage.
{
  game.startRun();
  game.resetWorld();
  const bomber = game.spawnBarrier(1, -52, 'bomber');
  const cargo = game.spawnBarrier(0, -54, 'cargo');
  const cone = game.spawnBarrier(2, -57, 'cone');
  const far = game.spawnBarrier(0, -90, 'roadblock');
  const truck = game.spawnBarrier(1, -47, 'truck');
  const before = game.rogue.wallet;
  game.damageRaider(bomber);
  assert.equal(bomber.health, 1);
  assert(!bomber.hit && !cargo.hit);
  game.damageRaider(bomber);
  assert(bomber.hit && cargo.hit && cone.hit);
  assert(!far.hit && !truck.hit);
  assert.equal(game.rogue.wallet, before + 14);
  game.damageRaider(bomber);
  assert.equal(game.rogue.wallet, before + 14, 'The same fuel carrier cannot pay twice');
  assert(game.garage.discoveredEnemies.has('bomber'));
  const run = new RogueRun();
  run.reset(true);
  run.nextBoss = run.nextTruck = run.nextPursuer = run.nextWeaver = run.nextSeeker = run.nextSniper = Infinity;
  run.nextBomber = 0;
  const plan = { barriers: [{ lane: 0, z: -118, kind: 'cone' }, { lane: 1, z: -118, kind: 'barricade' }], coinLane: 2 };
  planRaidEncounter(run, plan, 40);
  assert.equal(plan.barriers[0].kind, 'bomber');
  assert.equal(plan.barriers[1].kind, 'cargo');
  assert.equal(plan.ammo.lane, 2);
  run.nextBomber = 0;
  const weeklyPlan = { barriers: [{ lane: 0, z: -118, kind: 'cone' }, { lane: 1, z: -118, kind: 'barricade' }], coinLane: 2 };
  planRaidEncounter(run, weeklyPlan, 40, { bombers: false });
  assert.equal(weeklyPlan.barriers[0].kind, 'cone');
}
console.log('Passed fuel carrier blast, formation safety, reward deduplication and Weekly seed isolation.');

// Chassis-specific handling, unlocks and encounters share the existing simulation pools.
{
  const { ChassisRun } = await import('../src/game/chassisProgress.js');
  const chassisStorage = new Map();
  const storage = { getItem: key => chassisStorage.get(key), setItem: (key, value) => chassisStorage.set(key, value) };
  const progress = new GarageProgress(storage);
  const run = new ChassisRun();
  run.reset('quad');
  run.add('landings', 2);
  run.add('distance', 2800);
  assert(run.completed);
  assert.equal(run.settle(progress).reward, 20);
  assert.equal(progress.chassisMasteryStatus('quad').tier, 1);
  assert.equal(run.settle(progress), null);
  assert.equal(progress.coins, 20);
  assert.equal(new GarageProgress(storage).chassisMasteryStatus('quad').points, 12);
  assert.equal(progress.chassisMasteryStatus('bike').points, 0);
  run.reset('quad', progress.chassisMasteryStatus('quad').runs);
  assert.equal(run.challenge.stat, 'distance');
  for (const [id, upgrade] of [['buggy', 'chainDrive'], ['quad', 'airborne'], ['bike', 'precision']]) {
    const draft = new RogueRun(mulberry32(5));
    draft.reset(true, 'outlaw', id);
    for (const key of ['ricochet', 'domino', 'blackHole', 'ghostDrive', 'afterburn', 'jackpot']) draft.levels[key] = 3;
    assert(draft.advance(0.01, 8));
    assert.deepEqual(draft.offers, [upgrade]);
  }
  const director = new WaveDirector(mulberry32(12), { chainReactions: true });
  for (const type of ['shortcut', 'stunt', 'precisionGate', 'sweeper']) {
    const plan = director.createSetPiece(type, 0.5);
    assert.equal(plan.setPiece.type, type);
    assert(plan.freeLanes.length >= 2);
    assert(plan.barriers.length <= 2);
    if (type === 'shortcut') assert(plan.barriers[0].shortcut && plan.ammo.z > plan.barriers[0].z);
    if (type === 'stunt') assert.equal(plan.ramp.lane, 1);
    if (type === 'precisionGate') assert.equal(plan.barriers[0].worldX, -plan.barriers[1].worldX);
    if (type === 'sweeper') assert.equal(plan.barriers[0].kind, 'beatbot');
  }
  game.setVehicleModel('quad');
  game.startRun();
  game.nextWaveTravel = Infinity;
  const initialScore = game.scoring.score;
  game.triggerJump(true);
  assert(game.jumpDuration > WORLD.jumpDuration);
  game.updateCar(game.jumpDuration + 0.01);
  assert.equal(game.chassis.stats.landings, 1);
  assert(game.scoring.score > initialScore + 55);
  game.setVehicleModel('bike');
  game.startRun();
  game.updateCar(1 / 60);
  assert(game.steering.handling > 1.2);
  game.rewardCloseCall({ type: 'cone' });
  assert.equal(game.chassis.stats.closeCalls, 1);
  game.startDailyRun();
  assert.equal(game.chassis.id, null);
  assert.equal(game.car.userData.model, 'buggy');
  assert.equal(game.rogue.chainLimit, 4);
  console.log('Passed chassis mastery, challenge payout, exclusive upgrades, road patterns and seeded-run isolation.');
}
