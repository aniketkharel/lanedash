// Run with bun scripts/check-rivals.mjs. Exercises timed formats, respawn, sabotage, drafting, combos, Golden Fever and snapshots.
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { RACE, WORLD } from '../src/core/config.js';
import { RaceSession } from '../src/game/race/session.js';
import { RACER_STATE_VERSION, createRacerState } from '../src/game/race/state.js';

const DT = RACE.tick;

function finishCountdown(race) {
  let guard = 0;
  while (race.countdown > 0 && guard < 1000) {
    race.update(DT);
    guard += 1;
  }
  race.drainEvents();
}

function advance(race, seconds) {
  const steps = Math.round(seconds / DT);
  for (let index = 0; index < steps && !race.result; index += 1) race.step(DT);
}

function controlledRace(seed = 7, freeze = true, mode = 'sprint') {
  const race = new RaceSession({ mode, seed, difficulty: 'normal' });
  finishCountdown(race);
  for (const racer of race.racers) {
    racer.bot = null;
    racer.speed = 0;
    racer.steering.setInput(0);
    if (freeze) racer.pace = 0;
  }
  race.drainEvents();
  return race;
}

function setRanking(race, scores) {
  race.racers.forEach((racer, index) => {
    racer.runScore.score = scores[index];
    racer.status = 'racing';
    racer.health = racer.maxHealth;
    racer.invulnerability = 0;
  });
  race.updateRanking();
}

function fakeBarrier(lane, kind = 'cone') {
  const rule = { cone: { width: 1.05, depth: 1.05 }, conePair: { width: 1.75, depth: 0.973 }, roadblock: { width: 2.08, depth: 0.796 } }[kind];
  return {
    id: 9000, kind, lane, x: WORLD.lanes[lane], distance: 20,
    halfWidth: rule.width / 2, halfDepth: rule.depth / 2,
    destroyedAt: null, destroyedMask: 0, sabotageEligible: true,
  };
}

// Stable IDs, zeroed starts, long timed tracks and deterministic snapshots.
{
  const race = new RaceSession({ mode: 'sprint', seed: 123, difficulty: 'normal' });
  assert.equal(race.format, 'sprint');
  assert.equal(race.timed, true);
  assert.deepEqual(race.racers.map((racer) => racer.id), ['player', 'bot_1', 'bot_2', 'bot_3', 'bot_4', 'bot_5']);
  assert.deepEqual(race.racers.map((racer) => racer.slot), [0, 1, 2, 3, 4, 5]);
  assert.equal(race.player.isPlayer, true);
  assert.equal(race.player.accent, '#3af2d8');
  assert.equal(race.racers[1].name, 'Vex');
  assert.equal(race.racers[1].accent, '#ff5f9e');
  assert.equal(race.racers[5].accent, '#ff914d');
  assert(race.distance >= 5500, 'timed course needs at least 5.5 km headroom');
  assert(race.racers.every((racer) => racer.health === 5 && racer.ammo === 0 && racer.nitro.charges === 0 && racer.runScore.shieldCharges === 0));
  finishCountdown(race);
  assert.equal(race.elapsed, 0);
  assert.equal(race.matchTick, 0);
  const state = createRacerState(race.player);
  for (const key of ['id', 'name', 'accentColor', 'isPlayer', 'slot', 'lane', 'distanceZ', 'score', 'speed', 'isBoosting', 'shieldCount', 'isEliminated', 'respawnTimer', 'x', 'lateralVelocity', 'yaw', 'roll', 'health', 'maxHealth', 'ammo', 'nitroCharges', 'nitroCooldown', 'boostFx', 'coinStreak', 'multiplier', 'styleRank', 'momentum', 'feverTimer', 'draftTargetId', 'draftTime', 'slingshotTimer', 'invulnerability', 'status']) {
    assert(Object.hasOwn(state, key), `RacerState missing ${key}`);
  }
  const snapshot = race.snapshot();
  assert.equal(snapshot.version, RACER_STATE_VERSION);
  assert.equal(snapshot.format, 'sprint');
  assert.equal(snapshot.localRacerId, 'player');
  assert.equal(snapshot.racers.length, 6);
  assert(Array.isArray(snapshot.racers));
  assert(snapshot.racers.some((racer) => racer.id === 'player' && racer.isPlayer));
  assert(Array.isArray(snapshot.hazards));
  assert(Array.isArray(snapshot.visibleBarriers));
  assert(Array.isArray(snapshot.visiblePickups));
  assert.deepEqual(JSON.parse(JSON.stringify(snapshot)), snapshot, 'snapshots must round-trip through serialization');

  const twin = new RaceSession({ mode: 'sprint', seed: 123, difficulty: 'normal' });
  finishCountdown(twin);
  advance(race, 5);
  advance(twin, 5);
  assert.deepEqual(race.snapshot().racers, twin.snapshot().racers);
}

// Sprint ends at 60 active seconds and ranks by score, distance, then slot.
{
  const race = new RaceSession({ mode: 'sprint', seed: 42, difficulty: 'normal' });
  finishCountdown(race);
  advance(race, 59.9);
  assert.equal(race.result, null);
  assert(Math.abs(race.remainingTime - 0.1) < 0.03);
  advance(race, 0.2);
  assert(race.result);
  assert.equal(race.result.reason, 'time');
  assert.equal(race.result.time, 60);
  assert.equal(race.matchTick, 3600);
  assert.equal(race.result.total, 6);
  for (let index = 1; index < race.result.standings.length; index += 1) {
    const ahead = race.result.standings[index - 1];
    const behind = race.result.standings[index];
    assert(ahead.score > behind.score || (ahead.score === behind.score && ahead.distance >= behind.distance));
  }
  assert(race.racers.every((racer) => racer.status === 'finished'));

  const tie = controlledRace(3);
  tie.racers.forEach((racer) => {
    racer.runScore.score = 100;
    racer.distance = 50;
    racer.steering.reset(0);
  });
  tie.finishTimed('time');
  assert.deepEqual(tie.result.standings.map((row) => row.slot ?? tie.racerById.get(row.id).slot), [0, 1, 2, 3, 4, 5]);
}

// Knockout cuts exactly one racer every 15 seconds, handles ties by slot and survives to one winner.
{
  const race = new RaceSession({ mode: 'knockout', seed: 42, difficulty: 'normal' });
  finishCountdown(race);
  advance(race, 14.9);
  assert.equal(race.racers.filter((racer) => racer.status === 'eliminated').length, 0);
  advance(race, 0.1);
  assert.equal(race.racers.filter((racer) => racer.status === 'eliminated').length, 1);
  assert.equal(race.racers.find((racer) => racer.status === 'eliminated').eliminatedAt, 15);
  assert.equal(race.matchTick, 900);
  advance(race, 15);
  assert.equal(race.racers.filter((racer) => racer.status === 'eliminated').length, 2);
  advance(race, 15);
  assert.equal(race.racers.filter((racer) => racer.status === 'eliminated').length, 3);
  advance(race, 15);
  assert.equal(race.racers.filter((racer) => racer.status === 'eliminated').length, 4);
  advance(race, 15);
  assert(race.result);
  assert.equal(race.result.time, 75);
  assert.equal(race.racers.filter((racer) => racer.status === 'eliminated').length, 5);
  assert.equal(race.racers.filter((racer) => racer.inMatch || racer.status === 'finished').length, 1);
  assert.equal(race.result.standings[0].id, race.racers.find((racer) => racer.status === 'finished').id);
  for (let index = 2; index < race.result.standings.length; index += 1) {
    const earlier = race.racerById.get(race.result.standings[index - 1].id);
    const later = race.racerById.get(race.result.standings[index].id);
    assert(earlier.eliminatedAt > later.eliminatedAt);
  }

  const tie = controlledRace(5, true, 'knockout');
  tie.matchTick = 899;
  tie.racers.forEach((racer) => {
    racer.status = 'racing';
    racer.respawnTicks = 0;
    racer.distance = 100;
    racer.steering.reset(0);
    racer.runScore.score = 0;
  });
  tie.updateRanking();
  tie.matchTick = 900;
  tie.updateTimedLifecycle();
  assert.equal(tie.racerById.get('bot_5').status, 'eliminated');
  assert.equal(tie.racers.filter((racer) => racer.status === 'eliminated').length, 1);
}

// Wipeouts ghost the racer for exactly 2 seconds, slow them, block interactions and restore armor.
{
  const race = controlledRace(11);
  for (const racer of race.racers) racer.pace = 1;
  const player = race.player;
  player.feverTimer = 3;
  player.nitro.charges = 2;
  player.nitro.tryActivate();
  assert.equal(player.nitro.active, true);
  player.invulnerability = 0;
  for (let hit = 0; hit < 5; hit += 1) {
    player.invulnerability = 0;
    race.damage(player, null, 'barrier');
  }
  assert.equal(player.status, 'respawning');
  assert.equal(player.active, false);
  assert.equal(player.health, 0);
  assert.equal(player.respawnTimer, 2);
  assert.equal(player.nitro.active, false);
  assert.equal(player.feverTimer, 0);
  assert.equal(player.feverCooldown, RACE.feverCooldown);

  const coin = { id: 9100, type: 'coin', lane: 1, x: player.steering.x, distance: player.distance + 0.5, count: 1, collectedBy: null, collectedMask: 0, trailId: null, trailLength: 0 };
  race.track.pickups.unshift(coin);
  const startDistance = player.distance;
  race.drainEvents();
  let ticks = 0;
  while (player.status === 'respawning' && ticks < 201) {
    race.step(DT);
    ticks += 1;
    if (ticks === 1) {
      assert(player.distance > startDistance, 'respawning racer keeps rolling forward');
      assert.equal(coin.collectedMask & (1 << player.slot), 0, 'respawning racers cannot collect pickups');
    }
  }
  assert.equal(ticks, RACE.timedRespawnTicks);
  assert.equal(player.status, 'racing');
  assert.equal(player.health, player.maxHealth);
  assert(Math.abs(player.invulnerability - RACE.respawnProtection) < 0.0001);
  assert(player.distance > startDistance);

  const knockout = controlledRace(12, true, 'knockout');
  knockout.matchTick = 899;
  const p = knockout.player;
  p.distance = 0;
  p.status = 'respawning';
  p.respawnTicks = 100;
  p.health = 0;
  for (const racer of knockout.racers) {
    if (racer !== p) {
      racer.status = 'racing';
      racer.distance = 400;
      racer.runScore.score = 0;
    }
  }
  p.runScore.score = 0;
  knockout.updateRanking();
  knockout.matchTick = 900;
  knockout.updateTimedLifecycle();
  assert.equal(p.status, 'eliminated');
  assert.equal(p.respawnTicks, 0);
  assert.equal(knockout.result, null, 'Knockout continues after the local racer is cut');
  assert.equal(knockout.presentation().spectating, true);
  assert.equal(knockout.presentation().spectatorRank, 6);
}

// Targeted sabotage: ranking target, 51-tick warning, one hazard per recipient, safe lane, intended racer only, shot clearing.
{
  const race = controlledRace(21);
  setRanking(race, [600, 500, 400, 300, 200, 100]);
  const [player, bot1, bot2, bot3] = race.racers;
  player.distance = 25;
  bot1.distance = 20;
  bot2.distance = 10;
  bot3.distance = 5;
  bot1.steering.reset(WORLD.lanes[0]);
  bot2.steering.reset(WORLD.lanes[2]);
  race.matchTick = 10;
  race.updateRanking();
  race.drainEvents();

  race.destroyBarrier(fakeBarrier(0, 'cone'), bot2, 'shot');
  let events = race.drainEvents();
  const warning = events.find((event) => event.type === 'sabotage-warning');
  assert(warning, 'eligible barrier shot sends a sabotage warning');
  assert.equal(warning.sourceId, 'bot_2');
  assert.equal(warning.targetId, 'bot_1', 'shooter targets the racer one rank ahead');
  assert.equal(warning.lane, 0);
  assert.equal(warning.warnTicks, RACE.sabotageWarningTicks);
  assert.equal(warning.warnTicks, 51);
  const hazard = race.hazardFor(bot1);
  assert(hazard);
  assert.equal(hazard.status, 'warning');
  assert.equal(hazard.warnUntilTick, 10 + 51);
  assert.equal(hazard.lane, 0);

  bot2.sabotageCooldown = 0;
  race.destroyBarrier(fakeBarrier(2, 'cone'), bot2, 'shot');
  events = race.drainEvents();
  assert.equal(events.filter((event) => event.type === 'sabotage-warning').length, 0, 'one pending or active hazard per recipient');

  race.updateRanking();
  const beforeWarning = race.matchTick;
  let launch = null;
  for (let tick = 1; tick <= 52; tick += 1) {
    race.step(DT);
    for (const event of race.drainEvents()) {
      if (event.type === 'sabotage') launch = event;
    }
    if (launch) break;
  }
  assert(launch);
  assert.equal(launch.tick - beforeWarning, 51);
  assert.equal(hazard.status, 'active');
  assert.equal(hazard.lane, 0);
  assert(hazard.distance > bot1.distance + RACE.sabotageMinLead - 0.01);
  const clearance = RACE.sabotageClearance;
  let safeLane = false;
  for (let lane = 0; lane < 3; lane += 1) {
    if (lane === hazard.lane || Math.abs(lane - bot1.steering.laneIndex()) > 1) continue;
    const blocked = race.track.barriers.some((barrier) => race.barrierAlive(barrier, bot1) && barrier.lane === lane && Math.abs(barrier.distance - hazard.distance) <= barrier.halfDepth + hazard.halfDepth + clearance);
    if (!blocked) safeLane = true;
  }
  assert(safeLane, 'sabotage placement leaves a reachable safe lane');

  const hazardDistance = hazard.distance;
  const playerHealth = player.health;
  player.steering.reset(hazard.x);
  player.distance = hazardDistance;
  race.updateSabotage();
  assert.equal(player.health, playerHealth, 'only the intended racer collides with sabotage');
  assert.equal(hazard.status, 'active');

  bot1.invulnerability = 0;
  bot1.steering.reset(hazard.x);
  bot1.distance = hazardDistance;
  const botHealth = bot1.health;
  race.drainEvents();
  race.updateSabotage();
  assert.equal(bot1.health, botHealth - 1);
  assert.equal(hazard.status, 'free');
  assert(race.drainEvents().some((event) => event.type === 'sabotage-hit' && event.targetId === 'bot_1'));

  const leaderRace = controlledRace(22);
  setRanking(leaderRace, [600, 500, 400, 300, 200, 100]);
  leaderRace.matchTick = 5;
  leaderRace.drainEvents();
  leaderRace.destroyBarrier(fakeBarrier(1, 'cone'), leaderRace.player, 'shot');
  const leaderWarning = leaderRace.drainEvents().find((event) => event.type === 'sabotage-warning');
  assert(leaderWarning);
  assert.equal(leaderWarning.targetId, 'bot_1', 'leader targets rank two');

  const clearRace = controlledRace(23);
  setRanking(clearRace, [600, 500, 400, 300, 200, 100]);
  const [clearPlayer, clearShooter] = clearRace.racers;
  clearShooter.steering.reset(WORLD.lanes[2]);
  clearRace.matchTick = 0;
  clearRace.drainEvents();
  clearRace.destroyBarrier(fakeBarrier(0, 'cone'), clearShooter, 'shot');
  const clearWarning = clearRace.drainEvents().find((event) => event.type === 'sabotage-warning');
  assert(clearWarning);
  assert.equal(clearWarning.targetId, 'player');
  for (let tick = 0; tick < 51; tick += 1) clearRace.step(DT);
  const clearHazard = clearRace.hazardFor(clearPlayer);
  assert(clearHazard && clearHazard.status === 'active');
  clearRace.drainEvents();
  const savedBarriers = clearRace.track.barriers;
  clearRace.track.barriers = [];
  clearPlayer.ammo = 1;
  clearPlayer.shotCooldown = 0;
  clearPlayer.nitro.reset(0);
  clearPlayer.steering.reset(clearHazard.x);
  clearPlayer.distance = clearHazard.distance - 20;
  assert.equal(clearRace.fire(clearPlayer), true);
  let cleared = false;
  for (let tick = 0; tick < 40 && !cleared; tick += 1) {
    clearRace.updateRounds(DT);
    for (const event of clearRace.drainEvents()) if (event.type === 'sabotage-cleared') cleared = true;
  }
  assert(cleared, 'the intended racer can shoot a sabotage hazard');
  assert.equal(clearHazard.status, 'free');
  assert.equal(clearRace.rounds.length, 0);
  assert.equal(clearRace.sabotagePool.filter((hazard) => hazard.status === 'warning').length, 0, 'clearing a hazard never recursively schedules another');
  clearRace.track.barriers = savedBarriers;

  const suppressRace = controlledRace(24);
  setRanking(suppressRace, [600, 500, 400, 300, 200, 100]);
  suppressRace.racers[1].status = 'respawning';
  suppressRace.racers[1].respawnTicks = 60;
  suppressRace.updateRanking();
  suppressRace.matchTick = 2;
  suppressRace.drainEvents();
  assert.equal(suppressRace.scheduleSabotage(fakeBarrier(0, 'cone'), suppressRace.racers[2]), false);
  assert.equal(suppressRace.drainEvents().filter((event) => event.type === 'sabotage-warning').length, 0);
}

// Drafting: stable target, 5-22 m same-lane qualification, 1.2 s hold, slow nitro recharge and slingshot on lane exit.
{
  const race = controlledRace(31);
  const [player, target] = race.racers;
  race.racers.forEach((racer) => { racer.distance = 0; racer.steering.reset(WORLD.lanes[1]); });
  player.distance = 100;
  target.distance = 112;
  player.nitro.reset(0);
  for (let tick = 1; tick <= 71; tick += 1) {
    race.prepareModifiers(DT);
    assert.equal(player.drafting, false);
  }
  race.prepareModifiers(DT);
  assert.equal(player.drafting, true);
  assert.equal(player.draftTargetId, 'bot_1');
  assert(Math.abs(player.draftTime - RACE.draftHoldSeconds) < 1e-6);

  let chargedAt = null;
  for (let tick = 1; tick <= 320; tick += 1) {
    race.prepareModifiers(DT);
    if (player.nitro.charges > 0 && chargedAt === null) chargedAt = tick;
  }
  assert(chargedAt !== null && chargedAt >= 299 && chargedAt <= 301, `draft charge should take about 5 s, got ${chargedAt} ticks`);
  assert.equal(player.nitro.charges, 1);
  for (let tick = 0; tick < 1200; tick += 1) race.prepareModifiers(DT);
  assert.equal(player.nitro.charges, WORLD.nitroMaxCharges, 'draft recharge respects the charge cap');

  race.drainEvents();
  player.steering.reset(WORLD.lanes[0]);
  race.prepareModifiers(DT);
  assert.equal(player.slingshotTimer > 0, true);
  assert(Math.abs(player.slingshotTimer - RACE.slingshotDuration) < 1e-6);
  assert.equal(player.slingshotCooldown > 0, true);
  assert.equal(player.drafting, false);
  assert(race.drainEvents().some((event) => event.type === 'slingshot' && event.racerId === 'player'));

  target.steering.reset(WORLD.lanes[0]);
  target.distance = player.distance + 12;
  for (let tick = 0; tick < 80; tick += 1) race.prepareModifiers(DT);
  assert.equal(player.drafting, true);
  player.slingshotCooldown = 1;
  race.drainEvents();
  player.steering.reset(WORLD.lanes[2]);
  race.prepareModifiers(DT);
  assert.equal(race.drainEvents().filter((event) => event.type === 'slingshot').length, 0, 'slingshot respects cooldown');

  const outOfRange = controlledRace(32);
  const [a, b] = outOfRange.racers;
  outOfRange.racers.forEach((racer) => { racer.distance = 0; racer.steering.reset(WORLD.lanes[1]); });
  a.distance = 100;
  b.distance = 104;
  outOfRange.prepareModifiers(DT);
  assert.equal(a.draftTargetId, null);
  b.distance = 123;
  outOfRange.prepareModifiers(DT);
  assert.equal(a.draftTargetId, null);
  b.distance = 112;
  b.steering.reset(WORLD.lanes[0]);
  outOfRange.prepareModifiers(DT);
  assert.equal(a.draftTargetId, null);
}

// Combo stealing: trail and S-rank events deduplicate, respect shields, score floor, cooldown and leader immunity.
{
  const race = controlledRace(41);
  const [player, target] = race.racers;
  player.runScore.score = 400;
  target.runScore.score = 500;
  target.runScore.shieldCharges = 1;
  player.comboTrailFlag = true;
  player.comboCooldown = 0;
  race.updateRanking();
  race.drainEvents();
  race.resolveCombos();
  let events = race.drainEvents().filter((event) => event.type === 'combo');
  assert.equal(events.length, 1);
  assert.equal(events[0].shieldDrained, true);
  assert.equal(events[0].pointsDrained, 0);
  assert.equal(target.runScore.shieldCharges, 0);
  assert.equal(target.runScore.score, 500);
  assert.equal(player.comboCooldown, RACE.comboCooldown);
  assert.equal(target.health, target.maxHealth, 'combo drain never touches armor');

  player.comboCooldown = 0;
  player.comboTrailFlag = true;
  player.comboRankFlag = true;
  race.drainEvents();
  race.resolveCombos();
  events = race.drainEvents().filter((event) => event.type === 'combo');
  assert.equal(events.length, 1, 'trail completion and S-rank transition resolve as one combo event');
  assert.equal(events[0].sourceKind, 'both');
  assert.equal(events[0].pointsDrained, RACE.comboDrain);
  assert.equal(target.runScore.score, 350);

  target.runScore.score = 40;
  player.runScore.score = 20;
  player.comboCooldown = 0;
  player.comboTrailFlag = true;
  race.drainEvents();
  race.resolveCombos();
  events = race.drainEvents().filter((event) => event.type === 'combo');
  assert.equal(events[0].pointsDrained, 40);
  assert.equal(target.runScore.score, 0);

  target.runScore.score = 200;
  player.runScore.score = 100;
  player.comboCooldown = 2;
  player.comboTrailFlag = true;
  race.drainEvents();
  race.resolveCombos();
  assert.equal(race.drainEvents().filter((event) => event.type === 'combo').length, 0, 'combo cooldown blocks chaining');
  assert.equal(target.runScore.score, 200);

  player.comboCooldown = 0;
  player.runScore.score = 900;
  target.comboTrailFlag = true;
  race.drainEvents();
  race.resolveCombos();
  assert.equal(race.drainEvents().filter((event) => event.type === 'combo').length, 1);
  assert.equal(player.runScore.score, 750);
  player.comboTrailFlag = true;
  player.comboCooldown = 0;
  race.drainEvents();
  race.resolveCombos();
  assert.equal(race.drainEvents().filter((event) => event.type === 'combo').length, 0, 'leader has no racer ahead to steal from');
}

// Momentum and Golden Fever: gain, rival penalty, free ammo, doubled coins for one racer only, 5 s duration and 10 s cooldown.
{
  const race = controlledRace(51);
  setRanking(race, [600, 500, 400, 300, 200, 100]);
  const [player, rival, other] = race.racers;
  player.momentum = 10;
  race.addMomentum(rival, 'coin');
  assert.equal(rival.momentum, RACE.momentumCoin);
  assert(Math.abs(player.momentum - (10 - RACE.momentumCoin * RACE.momentumRivalPenalty)) < 1e-9, 'reference rival gains penalize the racer');
  player.momentum = 0.5;
  race.addMomentum(rival, 'coin');
  assert.equal(player.momentum, 0, 'opposing penalty clamps at zero');
  other.momentum = 0;
  race.addMomentum(other, 'closeCall');
  assert.equal(other.momentum, RACE.momentumCloseCall);

  player.momentum = 95;
  race.drainEvents();
  race.addMomentum(player, 'coin');
  assert.equal(player.feverActive, true);
  assert.equal(player.momentum, 0);
  assert.equal(player.feverTimer, RACE.feverSeconds);
  assert.equal(player.feverCooldown, 0);
  assert(race.drainEvents().some((event) => event.type === 'fever' && event.racerId === 'player'));
  race.addMomentum(player, 'closeCall');
  assert.equal(player.momentum, 0, 'meter charging pauses during Fever');

  player.ammo = 2;
  player.shotCooldown = 0;
  player.nitro.reset(0);
  player.speed = 30;
  race.rounds.length = 0;
  assert.equal(race.fire(player), true);
  assert.equal(player.ammo, 2, 'Fever shots do not consume the magazine');
  assert.equal(player.shotCooldown, RACE.shotCooldown);
  assert.equal(race.fire(player), false, 'Fever retains the 0.7 s fire cooldown');
  player.shotCooldown = 0;
  assert.equal(race.fire(player), true);
  assert.equal(player.ammo, 2);
  assert(race.rounds.every((shot) => shot.owner === player));

  const coinFor = (id) => ({ id, type: 'coin', lane: 1, x: 0, distance: 0, count: 1, collectedBy: null, collectedMask: 0, trailId: null, trailLength: 0 });
  const beforePlayer = { score: player.runScore.score, coins: player.coins };
  const beforeRival = { score: rival.runScore.score, coins: rival.coins };
  race.collectPickup(coinFor(9201), player);
  race.collectPickup(coinFor(9202), rival);
  assert.equal(player.coins, beforePlayer.coins + 1);
  assert.equal(rival.coins, beforeRival.coins + 1);
  assert.equal(player.runScore.score - beforePlayer.score, WORLD.coinScore * RACE.feverCoinMult);
  assert.equal(rival.runScore.score - beforeRival.score, WORLD.coinScore);

  for (let tick = 0; tick < 299; tick += 1) {
    const events = player.update(DT);
    assert.equal(events.feverEnded, false);
  }
  assert.equal(player.feverActive, true);
  const endEvents = player.update(DT);
  assert.equal(endEvents.feverEnded, true);
  assert.equal(player.feverActive, false);
  assert.equal(player.feverCooldown, RACE.feverCooldown);
  player.momentum = 10;
  race.addMomentum(player, 'coin');
  assert.equal(player.momentum, 10, 'meter stays paused during Fever cooldown');
  for (let tick = 0; tick < 600; tick += 1) player.update(DT);
  assert.equal(player.feverCooldown, 0);
  race.addMomentum(player, 'coin');
  assert.equal(player.momentum, 15);

  player.feverTimer = 2;
  player.feverCooldown = 0;
  player.invulnerability = 0;
  player.health = 1;
  race.damage(player, null, 'barrier');
  assert.equal(player.status, 'respawning');
  assert.equal(player.feverTimer, 0);
  assert.equal(player.feverCooldown, RACE.feverCooldown);

  other.feverTimer = 2;
  race.clearFever();
  assert(race.racers.every((racer) => racer.feverTimer === 0), 'match end clears every Fever');
}

// Commands are validated and one-shot sequence numbers deduplicate.
{
  const race = controlledRace(61);
  const player = race.player;
  assert.equal(race.submitCommand({ racerId: 'nobody', steer: 1 }), false);
  assert.equal(race.submitCommand({ racerId: 'player', steer: 0.7 }), true);
  assert.equal(player.steering.input, 0.7);
  player.ammo = 2;
  player.shotCooldown = 0;
  race.rounds.length = 0;
  assert.equal(race.submitCommand({ racerId: 'player', seq: 1, fire: true }), true);
  assert.equal(player.ammo, 1);
  player.shotCooldown = 0;
  assert.equal(race.submitCommand({ racerId: 'player', seq: 1, fire: true }), false);
  assert.equal(player.ammo, 1);
  assert.equal(race.submitCommand({ racerId: 'player', seq: 2, fire: true }), true);
  assert.equal(player.ammo, 0);
  player.nitro.reset(1);
  assert.equal(race.submitCommand({ racerId: 'player', seq: 3, boost: true }), true);
  assert.equal(player.nitro.active, true);
  player.status = 'respawning';
  player.respawnTicks = 30;
  assert.equal(race.submitCommand({ racerId: 'player', seq: 4, fire: true }), false);
  assert.equal(race.submitCommand({ racerId: 'player', steer: -0.4 }), true);
  assert.equal(player.steering.input, -0.4);
}

// Perfect Trail and real S-rank transitions feed the same deduplicated combo path.
{
  const race = controlledRace(71);
  const [player, target] = race.racers;
  setRanking(race, [400, 500, 300, 200, 100, 0]);
  target.runScore.shieldCharges = 1;
  race.matchTick = 0;
  const coin = (id) => ({ id, type: 'coin', lane: 1, x: 0, distance: 0, count: 1, collectedBy: null, collectedMask: 0, trailId: 777, trailLength: 2 });
  race.drainEvents();
  race.collectPickup(coin(9301), player);
  assert.equal(player.runScore.shieldCharges, 0);
  assert.equal(player.comboTrailFlag, false);
  race.resolveCombos();
  assert.equal(race.drainEvents().filter((event) => event.type === 'combo').length, 0);
  race.collectPickup(coin(9302), player);
  assert.equal(player.runScore.shieldCharges, 1);
  assert.equal(player.comboTrailFlag, true);
  assert(race.drainEvents().some((event) => event.type === 'trail-complete' && event.racerId === 'player' && event.shielded));
  race.resolveCombos();
  const trailCombos = race.drainEvents().filter((event) => event.type === 'combo');
  assert.equal(trailCombos.length, 1);
  assert.equal(trailCombos[0].racerId, 'player');
  assert.equal(trailCombos[0].targetId, 'bot_1');
  assert.equal(trailCombos[0].shieldDrained, true);
  assert.equal(target.runScore.shieldCharges, 0);

  const rankRace = controlledRace(72);
  const [rankPlayer, rankTarget] = rankRace.racers;
  setRanking(rankRace, [100, 5000, 300, 200, 100, 0]);
  rankPlayer.comboCooldown = 0;
  rankRace.drainEvents();
  let reachedS = false;
  for (let hit = 0; hit < 5; hit += 1) {
    const rankUps = rankRace.addRaceStyle(rankPlayer, 'smash');
    if (rankUps.some((up) => up.rank === 'S')) reachedS = true;
  }
  assert.equal(rankPlayer.style.rankId, 'S');
  assert(reachedS);
  assert.equal(rankPlayer.comboRankFlag, true);
  rankRace.resolveCombos();
  const rankCombos = rankRace.drainEvents().filter((event) => event.type === 'combo');
  assert.equal(rankCombos.length, 1);
  assert.equal(rankCombos[0].sourceKind, 'rank');
  assert.equal(rankCombos[0].targetId, 'bot_1');
  assert.equal(rankCombos[0].pointsDrained, 150);
  assert.equal(rankTarget.runScore.score, 4850);
}

// Event transport payloads only contain IDs and scalars, with unique stable event IDs and ticks.
{
  const race = new RaceSession({ mode: 'sprint', seed: 99, difficulty: 'normal' });
  finishCountdown(race);
  const collected = [];
  for (let tick = 0; tick < 360; tick += 1) {
    race.update(DT);
    collected.push(...race.drainEvents());
  }
  assert(collected.length > 20);
  const ids = new Set();
  for (const event of collected) {
    assert(event.type && Number.isInteger(event.eventId) && Number.isInteger(event.tick));
    assert(!ids.has(event.eventId), 'event IDs must be unique');
    ids.add(event.eventId);
    for (const [key, value] of Object.entries(event)) {
      assert(value === null || typeof value !== 'object', `${event.type}.${key} must be a transport scalar`);
    }
  }

  const slow = new RaceSession({ mode: 'sprint', seed: 101, difficulty: 'hard' });
  const fast = new RaceSession({ mode: 'sprint', seed: 101, difficulty: 'hard' });
  finishCountdown(slow);
  finishCountdown(fast);
  for (let frame = 0; frame < 150; frame += 1) slow.update(1 / 30);
  for (let frame = 0; frame < 300; frame += 1) fast.update(1 / 60);
  assert.equal(slow.matchTick, 300);
  assert.equal(fast.matchTick, 300);
  assert.deepEqual(slow.snapshot().racers, fast.snapshot().racers, 'seeded simulation is frame-rate independent');
}

// Game-level assertions: format/seed persistence, local command boundary and timed reward isolation.
Bun.plugin({
  name: 'vendored-three',
  setup(build) {
    build.onResolve({ filter: /^three$/ }, () => ({ path: fileURLToPath(new URL('../vendor/three/three.module.min.js', import.meta.url)) }));
  },
});
const storage = new Map();
const noop = () => {};
const stub = (target = {}) => new Proxy(target, { get(object, key) { return key in object ? object[key] : noop; } });
const gradient = () => ({ addColorStop: noop });
const context = new Proxy({
  createRadialGradient: gradient,
  createLinearGradient: gradient,
  measureText: (text) => ({ width: String(text).length * 24 }),
}, { get(target, key) { return key in target ? target[key] : noop; } });
globalThis.window = {
  localStorage: { getItem: (key) => storage.get(key) ?? null, setItem: (key, value) => storage.set(key, value) },
  addEventListener: noop,
};
globalThis.document = {
  hidden: false,
  addEventListener: noop,
  createElement: () => ({ width: 256, height: 96, getContext: () => context }),
};
const THREE = await import('three');
const { Game } = await import('../src/game/game.js');
storage.clear();
const scene = stub({ scene: new THREE.Scene() });
let shown = null;
const hud = stub({ showRaceOver: (result, options) => { shown = { result, options }; } });
const game = new Game({ scene, hud, sfx: stub() });
game.startRace({ format: 'sprint', bots: 2, difficulty: 'normal', seed: 4242 });
assert.equal(game.mode, 'rivals');
assert.equal(game.race.format, 'sprint');
assert.equal(game.race.racers.length, 6, 'Sprint always fields five bots');
assert.equal(game.race.seed, 4242);
assert.equal(game.raceOptions.format, 'sprint');

const commands = [];
const originalSubmit = game.race.submitCommand.bind(game.race);
game.race.submitCommand = (command) => {
  commands.push(command);
  return originalSubmit(command);
};
game.race.countdown = 0;
game.setSteer(0.6);
game.race.player.ammo = 1;
game.race.player.shotCooldown = 0;
game.fireRound();
game.race.player.nitro.reset(1);
game.activateBoost();
assert.deepEqual(commands.map((command) => command.racerId), ['player', 'player', 'player']);
assert.equal(commands[0].steer, 0.6);
assert.equal(commands[1].fire, true);
assert.equal(commands[2].boost, true);
assert(Number.isInteger(commands[1].seq) && commands[2].seq > commands[1].seq);
assert.equal(game.race.player.ammo, 0);
assert.equal(game.race.player.nitro.active, true);

const classicProfile = JSON.stringify({ wins: game.profile.rivalsWins, medals: game.profile.medals, unlocked: game.profile.unlocked });
game.race.player.runScore.score = 999999;
game.race.matchTick = game.race.sprintTicks - 1;
game.race.elapsed = game.race.matchTick * DT;
game.updateRace(DT);
assert(game.race.result);
assert.equal(game.race.result.position, 1);
assert.equal(game.race.result.reason, 'time');
assert.equal(game.state, 'over');
assert(shown && shown.result.timed === true && shown.result.format === 'sprint');
assert.deepEqual(shown.options.goalsCompleted, []);
assert.deepEqual(shown.options.unlocks, []);
assert.equal(shown.options.medal, null);
assert.equal(JSON.stringify({ wins: game.profile.rivalsWins, medals: game.profile.medals, unlocked: game.profile.unlocked }), classicProfile, 'timed results must not overwrite classic records or unlocks');

const seed = game.race.seed;
game.restartCurrent();
assert.equal(game.state, 'playing');
assert.equal(game.race.format, 'sprint');
assert.equal(game.race.seed, seed);
assert.equal(game.race.racers.length, 6);
game.newTrackRace();
assert.equal(game.race.format, 'sprint');
assert.notEqual(game.race.seed, seed, 'New track receives a new seed');
assert.equal(game.race.racers.length, 6);

game.startRace({ format: 'gp', bots: 2, difficulty: 'normal', seed: 777 });
assert.equal(game.race.format, 'gp');
assert.equal(game.race.timed, false);
assert.equal(game.race.racers.length, 3);
assert.equal(game.race.racers[0].id, 'player');
assert.equal(game.race.racers[2].id, 'bot_2');
assert.equal(game.race.player.maxHealth, 5);

console.log('Passed timed race lifecycle, knockout cuts, respawn, sabotage, drafting, combo stealing, Golden Fever, commands, transport events, Game integration and RacerState snapshots.');
