import { CAR_PAINTS, CONTRACTS, CONTRACT_ORDER, RACE, RACE_DIFFICULTIES, WORLD } from '../core/config.js';
import { sampleDayCycle } from '../core/dayCycle.js';
import { clamp, damp, easeOutCubic, mulberry32 } from '../core/utils.js';
import {
  loadBest,
  loadBestRun,
  loadContract,
  loadMuted,
  loadPaint,
  loadProfile,
  loadVolume,
  saveBest,
  saveBestRun,
  saveContract,
  saveMuted,
  savePaint,
  saveProfile,
  saveVolume,
} from '../core/storage.js';
import {
  createAmmoAssets,
  createAmmoInstance,
  createBarrierAssets,
  createBarrierInstance,
  createCar,
  createCoinAssets,
  createCoinInstance,
  createNitroAssets,
  createNitroInstance,
  createRampAssets,
  createRampInstance,
  createRoundAssets,
  createRoundInstance,
  setBarrierVariant,
  setCarPaint,
  updateBoostExhaust,
} from '../render/models/index.js';
import {
  barrierOverlapsCar,
  barrierPassedCar,
  barrierThreatensCar,
  pickupOverlapsCar,
  roundHitsBarrier,
} from './collision.js';
import { DailyChallenges } from './daily.js';
import { MEDAL_ORDER, betterMedal, medalForRivals, medalForScore } from './medals.js';
import { NitroSystem } from './nitro.js';
import { masteryRank, RunObjective } from './objectives.js';
import { PERK_RULES, RunPerks } from './perks.js';
import { PlaytestStats } from './playtest.js';
import { RunScore } from './score.js';
import { DriftSteering } from './steering.js';
import { StyleSystem } from './style.js';
import { WaveDirector } from './waveDirector.js';
import { DuelSeries } from './race/duel.js';
import { RaceSession } from './race/session.js';
import { RaceScene } from '../render/raceScene.js';
import { playRaceEvents } from '../ui/raceFeedback.js';
import { Haptics } from '../ui/haptics.js';

export class Game {
  constructor({ scene, hud, sfx, backdrop = null }) {
    this.scene = scene;
    this.hud = hud;
    this.sfx = sfx;
    this.backdrop = backdrop;

    this.best = loadBest();
    this.profile = loadProfile();
    this.muted = loadMuted();
    this.volume = loadVolume();
    this.sfx.setVolume(this.volume);
    this.sfx.setMuted(this.muted);
    this.hud.setMuted(this.muted);

    this.steering = new DriftSteering();
    this.scoring = new RunScore();
    this.nitro = new NitroSystem();
    this.style = new StyleSystem();
    this.perks = new RunPerks();
    this.objective = new RunObjective();
    this.runRewardUnlocks = [];
    this.playtest = new PlaytestStats();
    this.haptics = new Haptics();
    this.daily = new DailyChallenges();
    this.waves = new WaveDirector();
    this.bestProfile = loadBestRun();
    const savedContract = loadContract();
    this.contractId = Object.hasOwn(CONTRACTS, savedContract) ? savedContract : 'standard';
    this.activeContract = 'standard';
    this.dailyRun = false;
    this.dailyRunDate = null;
    this.boostsUsed = 0;
    this.nextSetPieceTravel = WORLD.firstSetPieceAt;
    this.setPieceIndex = 0;
    this.jumpTime = 0;
    this.coinTrailSeq = 0;
    this.coinTrails = new Map();
    this.runTime = 0;
    this.sampleTimer = 0;
    this.runSamples = [];
    this.bestDelta = null;

    this.state = 'title';
    this.mode = 'endless';
    this.race = null;
    this.duel = null;
    this.raceOptions = null;
    this.online = null;
    this.onlineUi = null;
    this.onlineRoundHandled = false;
    this.onlineResultHandled = false;
    this.raceScene = null;
    this.overlayShown = true;
    this.time = 0;
    this.crashT = 0;
    this.travel = 0;
    this.speed = 0;
    this.ammo = 0;
    this.nextWaveTravel = 0;
    this.cycleTime = 0;
    this.cycleBucket = -1;
    this.cycleTheme = null;
    this.coachShown = false;
    this.raf = 0;
    this.lastFrame = 0;
    this.idleRenderTime = 0;

    this.car = createCar();
    const savedPaint = loadPaint();
    this.paint = Object.hasOwn(CAR_PAINTS, savedPaint) && this.isPaintUnlocked(savedPaint) ? savedPaint : 'cyan';
    setCarPaint(this.car, CAR_PAINTS[this.paint]);
    this.scene.scene.add(this.car);

    this.barrierAssets = createBarrierAssets();
    this.barriers = Array.from({ length: WORLD.barrierPool }, () => {
      const root = createBarrierInstance(this.barrierAssets);
      root.visible = false;
      this.scene.scene.add(root);
      return {
        root,
        active: false,
        x: 0,
        y: 0,
        z: 0,
        prevZ: 0,
        type: 'barricade',
        halfWidth: this.barrierAssets.variants.barricade.halfWidth,
        halfDepth: this.barrierAssets.variants.barricade.halfDepth,
        ghost: false,
        passed: false,
        threat: false,
        hit: false,
        hitKind: '',
        tumbleAge: 0,
        spin: 0,
        rollSpin: 0,
        vx: 0,
        vy: 0,
        vz: 0,
      };
    });

    this.coinAssets = createCoinAssets();
    this.coins = Array.from({ length: WORLD.coinPool }, () => {
      const root = createCoinInstance(this.coinAssets);
      root.visible = false;
      this.scene.scene.add(root);
      return {
        root,
        active: false,
        x: 0,
        z: 0,
        prevZ: 0,
        phase: 0,
        baseY: WORLD.coinHeight,
        missed: false,
        trailId: 0,
      };
    });

    this.nitroAssets = createNitroAssets();
    this.nitros = Array.from({ length: WORLD.nitroPool }, () => {
      const root = createNitroInstance(this.nitroAssets);
      root.visible = false;
      this.scene.scene.add(root);
      return { root, active: false, x: 0, z: 0, prevZ: 0, count: 1, phase: 0 };
    });

    this.ammoAssets = createAmmoAssets();
    this.ammos = Array.from({ length: WORLD.ammoPool }, () => {
      const root = createAmmoInstance(this.ammoAssets);
      root.visible = false;
      this.scene.scene.add(root);
      return { root, active: false, x: 0, z: 0, prevZ: 0, count: 2, phase: 0 };
    });

    this.roundAssets = createRoundAssets();
    this.rounds = Array.from({ length: WORLD.roundPool }, () => {
      const root = createRoundInstance(this.roundAssets);
      root.visible = false;
      this.scene.scene.add(root);
      return { root, active: false, x: 0, z: 0, prevZ: 0, age: 0 };
    });

    this.rampAssets = createRampAssets();
    this.ramps = Array.from({ length: WORLD.rampPool }, () => {
      const root = createRampInstance(this.rampAssets);
      root.visible = false;
      this.scene.scene.add(root);
      return { root, active: false, z: 0, prevZ: 0, triggered: false };
    });

    this.bindLifecycle();
    this.enterTitle();
    this.applyCycle(true);
  }

  applyCycle(force = false) {
    const bucket = Math.floor(this.cycleTime / 0.25);
    if (!force && bucket === this.cycleBucket) return;
    this.cycleBucket = bucket;
    const theme = sampleDayCycle(this.cycleTime);
    this.cycleTheme = theme;
    this.scene.applyTheme(theme);
    this.backdrop?.setTheme(theme);
    this.hud.setCycle(theme.phase);
  }

  advanceCycle(dt) {
    this.cycleTime += dt;
    this.applyCycle(false);
  }

  setCycleTime(seconds) {
    this.cycleTime = Number.isFinite(seconds) ? seconds : 0;
    this.applyCycle(true);
  }

  maybeShowCoach() {
    if (this.coachShown) return;
    if (typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches) {
      this.coachShown = true;
      this.hud.showCoach(4200);
    }
  }

  contractMedalTier(contractId) {
    const contract = CONTRACTS[contractId] || CONTRACTS.standard;
    if (!contract.modes.includes('rivals')) return this.profile.medals.endless[contractId] || 'none';
    let best = 'none';
    for (const tier of Object.values(this.profile.medals.rivals)) best = betterMedal(best, tier);
    return best;
  }

  isPaintUnlocked(id) {
    const paint = CAR_PAINTS[id];
    if (!paint) return false;
    return !paint.unlock || this.profile.unlocked.includes(id);
  }

  unlockEligiblePaints() {
    const unlocked = [];
    for (const [id, paint] of Object.entries(CAR_PAINTS)) {
      if (!paint.unlock || this.profile.unlocked.includes(id)) continue;
      const value = this.profile[paint.unlock.stat] ?? 0;
      if (value >= paint.unlock.target) {
        this.profile.unlocked.push(id);
        unlocked.push({ id, name: paint.name, label: paint.unlock.label });
      }
    }
    return unlocked;
  }

  recordLifetimeRun() {
    const profile = this.profile;
    profile.closeCalls += this.scoring.closeCalls;
    profile.smashed += this.scoring.smashed;
    profile.boostsUsed = (profile.boostsUsed || 0) + this.boostsUsed;
    profile.bestStyleRank = Math.max(profile.bestStyleRank || 0, this.style.bestRankIndex || 0);
    profile.runs = (profile.runs || 0) + 1;
    const unlocked = this.unlockEligiblePaints();
    saveProfile(profile);
    return unlocked;
  }

  saveRunReward() {
    const unlocks = this.unlockEligiblePaints();
    this.runRewardUnlocks.push(...unlocks);
    saveProfile(this.profile);
    for (const unlock of unlocks) this.hud.toast(`PAINT UNLOCKED · ${unlock.name.toUpperCase()}`, 'gold');
  }

  updateObjective(type, value) {
    if (!this.objective.update(type, value)) return;
    this.profile.objectivesCompleted += 1;
    this.hud.toast('RUN GOAL COMPLETE', 'gold');
    this.sfx.setPiece();
    this.saveRunReward();
    this.playtest.completeObjective();
  }

  recordMastery() {
    const before = masteryRank(this.profile.masteryRuns);
    this.profile.masteryRuns += 1;
    const after = masteryRank(this.profile.masteryRuns);
    if (before !== after) this.hud.toast(`${after.toUpperCase()} UNLOCKED`, 'gold');
    this.saveRunReward();
  }

  recordRivalsWin(result) {
    if (result.reason === 'eliminated' || result.position !== 1) return [];
    this.profile.rivalsWins += 1;
    const unlocked = this.unlockEligiblePaints();
    saveProfile(this.profile);
    return unlocked;
  }

  bindLifecycle() {
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) return;
      if (this.online && this.state === 'playing') this.online.handleBackground?.();
      else this.pause('interruption');
    });
    window.addEventListener('blur', () => {
      if (this.online && this.state === 'playing') return;
      this.pause('interruption');
    });
    window.addEventListener('pagehide', () => {
      if (this.online && this.state === 'playing') this.online.handleBackground?.();
      else this.pause('interruption');
    });
  }

  leaveOnline() {
    const controller = this.online;
    this.online = null;
    this.onlineRoundHandled = false;
    this.onlineResultHandled = false;
    if (controller && !controller.closed) Promise.resolve(controller.leave('left')).catch(() => {});
    this.hud.setOnlineActive(false);
    this.hud.setOnlineStatus('');
    this.onlineUi?.handleOnlineClosed?.();
  }

  forfeitOnline() {
    if (!this.online) return;
    this.leaveOnline();
    this.enterTitle();
  }

  enterTitle() {
    if (this.state === 'paused' && this.mode === 'endless') {
      const score = Math.floor(this.scoring.score);
      this.recordRunGoals(score);
      this.recordBest(score);
      this.recordLifetimeRun();
    }
    this.leaveOnline();
    this.sfx.stopMusic();
    this.clearRace();
    this.state = 'title';
    this.overlayShown = true;
    this.hud.setState('title');
    this.hud.showTitle(this.best);
    this.hud.clearToasts();
    this.hud.setContract(CONTRACTS[this.contractId], this.contractMedalTier(this.contractId));
    this.resetWorld();
    this.clearSceneState();
    this.travel = 0;
    this.speed = 0;
    this.steering.reset(0);
    this.nitro.reset(0);
    this.car.position.set(0, 0, WORLD.titleCarZ);
    this.car.rotation.set(0, 0, 0);
    this.car.userData.underglow.material.opacity = 0.2;
    this.scene.focus = 0;
    this.scene.boost = 0;
    this.scene.update(0, { speed: 0, travel: 0, boost: 0, focus: 0 });
    this.sfx.setEngine(0, false);
  }

  exit() {
    this.state = 'exited';
    this.sfx.setEngine(0, false);
    this.sfx.stopMusic();
  }

  cycleContract() {
    const index = CONTRACT_ORDER.indexOf(this.contractId);
    const next = CONTRACT_ORDER[(index + 1) % CONTRACT_ORDER.length] || 'standard';
    this.contractId = next;
    saveContract(next);
    const contract = CONTRACTS[next];
    this.hud.setContract(contract, this.contractMedalTier(next));
    return contract;
  }

  startDailyRun() {
    this.startRun({ daily: true });
  }

  startRun(options = {}) {
    const replay = this.state === 'over';
    this.sfx.unlock();
    this.leaveOnline();
    this.clearRace();
    this.resetWorld();
    this.clearSceneState();

    const daily = options.daily === true;
    const dailyState = daily ? this.daily.refresh() : null;
    const chosen = CONTRACTS[this.contractId] || CONTRACTS.standard;
    this.activeContract = daily || !chosen.modes.includes('endless') ? 'standard' : this.contractId;
    const contract = CONTRACTS[this.activeContract];

    this.state = 'playing';
    this.overlayShown = false;
    this.dailyRun = daily;
    this.dailyRunDate = dailyState?.date ?? null;
    this.dailyBestAtStart = dailyState?.bestScore ?? 0;
    this.travel = 0;
    this.speed = WORLD.baseSpeed;
    this.steering.reset(WORLD.lanes[WORLD.startLane]);
    this.waves = new WaveDirector(daily ? mulberry32(options.seed ?? dailyState.seed) : Math.random, { fixedPickups: daily });
    this.scoring.reset(daily ? 0 : this.best, {
      coinValueMult: contract.coinValueMult ?? 1,
      scoreMult: contract.scoreMult ?? 1,
    });
    this.nitro.reset(WORLD.startingNitro, {
      durationMult: contract.durationMult ?? 1,
      cooldownMult: contract.cooldownMult ?? 1,
    });
    this.style.reset();
    this.perks.reset(!daily);
    if (!daily) {
      this.objective.reset(this.profile.objectiveRuns);
      this.profile.objectiveRuns += 1;
      saveProfile(this.profile);
    }
    this.playtest.begin(daily ? 'daily' : 'endless', replay);
    this.ammo = 0;
    this.boostsUsed = 0;
    this.nextWaveTravel = WORLD.firstWaveAt;
    this.nextSetPieceTravel = WORLD.firstSetPieceAt;
    this.setPieceIndex = 0;
    this.jumpTime = 0;
    this.coinTrailSeq = 0;
    this.coinTrails.clear();
    this.runTime = 0;
    this.sampleTimer = 0;
    this.runSamples = [{ t: 0, s: 0 }];
    this.bestDelta = null;
    this.crashT = 0;
    this.scene.shakeAmp = 0;

    this.car.position.set(this.steering.x, 0, 0);
    this.car.rotation.set(0, 0, 0);
    this.car.scale.setScalar(WORLD.carScale);
    this.car.visible = true;
    this.car.userData.underglow.material.opacity = 0.22;
    this.car.userData.fakeShadow.visible = true;

    this.hud.resetRun();
    this.hud.setState('playing');
    this.hud.setOverlay('none');
    this.hud.setBoostFx(false);
    this.updateHud();
    this.maybeShowCoach();
    this.sfx.start();
    this.sfx.setEngine(WORLD.baseSpeed / WORLD.maxSpeed, true);
    this.sfx.startMusic();
    this.sfx.updateMusic(0, 0);
    if (daily) {
      this.hud.toast(`DAILY RUN · ${this.daily.date}`, 'teal');
      this.hud.flashEdge('teal');
    } else if (contract.id !== 'standard') {
      this.hud.toast(contract.name, contract.tone);
      this.hud.flashEdge(contract.tone);
    }
    if (this.objective.goal) this.hud.toast(`RUN GOAL · ${this.objective.goal.label.toUpperCase()}`, 'teal');
  }

  clearRace() {
    this.playtest.end('abandoned', this.travel, this.perks.unlocked);
    this.haptics.cancel();
    this.raceScene?.clear();
    this.race = null;
    this.perks.reset();
    this.objective.reset();
    this.runRewardUnlocks = [];
    this.mode = 'endless';
    this.dailyRun = false;
    this.dailyRunDate = null;
    this.hud.setMode('endless');
  }

  startRace(options = {}) {
    const replay = this.state === 'over';
    const online = options.online || null;
    this.sfx.unlock();
    if (!online) this.leaveOnline();
    this.clearRace();
    this.resetWorld();
    this.clearSceneState();
    this.online = online;
    this.onlineRoundHandled = false;
    this.onlineResultHandled = false;
    const chosen = CONTRACTS[this.contractId] || CONTRACTS.standard;
    const format = online ? 'duel' : ['duel', 'sprint', 'knockout'].includes(options.format) ? options.format : 'gp';
    const timed = format === 'sprint' || format === 'knockout';
    const raceContract = online || timed ? 'standard' : chosen.modes.includes('rivals') ? this.contractId : 'standard';
    const difficulty = Object.hasOwn(RACE_DIFFICULTIES, options.difficulty) ? options.difficulty : RACE.defaultDifficulty;
    const seed = Number.isFinite(Number(options.seed)) ? Number(options.seed) >>> 0 : Math.floor(Math.random() * 0x100000000);

    this.duel = null;
    this.raceCommandSeq = 0;
    if (online) {
      this.race = online.getGameRace();
      this.activeContract = 'standard';
      this.raceOptions = null;
    } else if (format === 'duel') {
      this.duel = new DuelSeries({ difficulty, seed, contract: raceContract });
      this.race = this.duel.createRound();
    } else {
      this.race = new RaceSession({
        bots: timed ? RACE.maxBots : options.bots,
        difficulty, seed, contract: raceContract, mode: format,
      });
    }
    if (!online) {
      this.activeContract = this.race.contractId;
      this.raceOptions = {
        format,
        bots: this.race.options.bots,
        difficulty: this.race.options.difficulty,
        seed,
      };
    }

    if (!this.raceScene) {
      this.raceScene = new RaceScene(this.scene.scene, {
        barrierAssets: this.barrierAssets, roundAssets: this.roundAssets,
        ammoAssets: this.ammoAssets, nitroAssets: this.nitroAssets,
        barriers: this.barriers, coins: this.coins, nitros: this.nitros, ammos: this.ammos,
      });
    }
    this.mode = 'rivals';
    this.playtest.begin('rivals', replay);
    this.state = 'playing';
    this.dailyRun = false;
    this.overlayShown = false;
    this.travel = 0;
    this.speed = 0;
    this.hud.resetRun();
    this.hud.setMode('rivals');
    this.hud.setState('playing');
    this.hud.setOverlay('none');
    this.raceScene.sync(this.race, this.car);
    this.scene.update(0, { speed: 0, travel: 0, boost: 0, focus: 0 });
    this.updateHud();
    if (!online) this.maybeShowCoach();
    this.sfx.setEngine(0, false);
    this.sfx.startMusic();
    this.sfx.updateMusic(0, 0);
    if (online) {
      const roundIndex = online.role === 'host' ? online.roundMeta?.roundIndex ?? 0 : online.roundIndex ?? 0;
      this.hud.setOnlineActive(true);
      this.hud.setOnlineStatus('');
      this.hud.toast(`ONLINE DUEL · ROUND ${roundIndex + 1}`, 'gold');
      this.hud.flashEdge('gold');
    } else if (format === 'duel') {
      this.hud.toast('DUEL · BEST OF 3', 'gold');
      this.hud.flashEdge('gold');
    } else if (format === 'sprint') {
      this.hud.toast('SPRINT · 60 SECONDS', 'gold');
      this.hud.flashEdge('gold');
    } else if (format === 'knockout') {
      this.hud.toast('KNOCKOUT · 15 SEC CUTS', 'pink');
      this.hud.flashEdge('pink');
    }
    if (!online && !timed && this.race.contractId === 'fragile') {
      this.hud.toast('FRAGILE CONTRACT', 'pink');
      this.hud.flashEdge('pink');
    }
  }

  startOnlineRound(online, info = {}) {
    this.startRace({ format: 'duel', online, meta: info.meta });
  }

  restartCurrent() {
    if (this.online) {
      if (!this.online.requestRematch()) this.hud.toast('OPPONENT DISCONNECTED · RETURN HOME', 'pink');
      return;
    }
    if (this.mode === 'rivals' && this.raceOptions) {
      this.startRace({ ...this.raceOptions, seed: this.raceOptions.seed });
    } else if (this.dailyRun) {
      this.startDailyRun();
    } else {
      this.startRun();
    }
  }

  newTrackRace() {
    if (this.online) {
      if (!this.online.requestRematch()) this.hud.toast('OPPONENT DISCONNECTED · RETURN HOME', 'pink');
      return;
    }
    if (this.mode === 'rivals' && this.raceOptions) {
      this.startRace({ ...this.raceOptions, seed: undefined });
    }
  }

  clearSceneState() {
    this.hud.setBoostFx(false);
    updateBoostExhaust(this.car, 0);
    this.scene.shakeAmp = 0;
  }

  resetWorld() {
    for (const barrier of this.barriers) this.deactivateBarrier(barrier);
    for (const coin of this.coins) this.deactivateCoin(coin);
    for (const nitro of this.nitros) this.deactivateNitro(nitro);
    for (const ammo of this.ammos) this.deactivateAmmo(ammo);
    for (const round of this.rounds) this.deactivateRound(round);
    for (const ramp of this.ramps) this.deactivateRamp(ramp);
    this.coinTrails.clear();
    this.jumpTime = 0;
    if (this.car?.userData?.fakeShadow) this.car.userData.fakeShadow.visible = true;
  }

  deactivateBarrier(barrier) {
    barrier.active = false;
    barrier.hit = false;
    barrier.hitKind = '';
    barrier.ghost = false;
    barrier.passed = false;
    barrier.threat = false;
    barrier.y = 0;
    barrier.root.visible = false;
    barrier.root.position.set(0, 0, 0);
    barrier.root.rotation.set(0, 0, 0);
    barrier.root.scale.setScalar(1);
    barrier.root.userData.shadow.visible = true;
  }

  deactivateCoin(coin) {
    coin.active = false;
    coin.root.visible = false;
  }

  deactivateNitro(nitro) {
    nitro.active = false;
    nitro.root.visible = false;
  }

  deactivateAmmo(ammo) {
    ammo.active = false;
    ammo.root.visible = false;
  }

  deactivateRound(round) {
    round.active = false;
    round.root.visible = false;
  }

  deactivateRamp(ramp) {
    ramp.active = false;
    ramp.triggered = false;
    ramp.root.visible = false;
  }

  spawnBarrier(lane, z, kind = 'barricade', ghost = false) {
    const barrier = this.barriers.find((item) => !item.active);
    if (!barrier) return;
    barrier.active = true;
    barrier.hit = false;
    barrier.hitKind = '';
    barrier.ghost = ghost;
    barrier.passed = false;
    barrier.threat = false;
    barrier.x = WORLD.lanes[lane];
    barrier.y = 0;
    barrier.z = z;
    barrier.prevZ = z;
    const variant = setBarrierVariant(barrier.root, this.barrierAssets, kind);
    barrier.type = variant.type;
    barrier.halfWidth = variant.halfWidth;
    barrier.halfDepth = variant.halfDepth;
    barrier.tumbleAge = 0;
    barrier.root.visible = true;
    barrier.root.position.set(barrier.x, 0, z);
    barrier.root.rotation.set(0, 0, 0);
    barrier.root.scale.setScalar(1);
    barrier.root.userData.shadow.visible = true;
  }

  spawnCoin(lane, z, trailId = 0) {
    const coin = this.coins.find((item) => !item.active);
    if (!coin) return false;
    coin.active = true;
    coin.missed = false;
    coin.trailId = trailId;
    coin.x = WORLD.lanes[lane];
    coin.z = z;
    coin.prevZ = z;
    coin.phase = Math.random() * Math.PI * 2;
    coin.baseY = WORLD.coinHeight + (Math.random() * 2 - 1) * 0.055;
    coin.root.visible = true;
    coin.root.position.set(coin.x, coin.baseY, z);
    coin.root.rotation.set(0, coin.phase, 0);
    return true;
  }

  spawnNitro(lane, z, count) {
    const nitro = this.nitros.find((item) => !item.active);
    if (!nitro) return;
    nitro.active = true;
    nitro.x = WORLD.lanes[lane];
    nitro.z = z;
    nitro.prevZ = z;
    nitro.count = count;
    nitro.phase = Math.random() * Math.PI * 2;
    nitro.root.visible = true;
    nitro.root.position.set(nitro.x, 0, z);
    nitro.root.userData.spinner.scale.setScalar(count > 1 ? 1.12 : 1);
  }

  spawnAmmo(lane, z, count) {
    const ammo = this.ammos.find((item) => !item.active);
    if (!ammo) return;
    ammo.active = true;
    ammo.x = WORLD.lanes[lane];
    ammo.z = z;
    ammo.prevZ = z;
    ammo.count = count;
    ammo.phase = Math.random() * Math.PI * 2;
    ammo.root.visible = true;
    ammo.root.position.set(ammo.x, 0, z);
  }

  spawnRamp(z) {
    const ramp = this.ramps.find((item) => !item.active) || this.ramps[0];
    if (!ramp) return;
    ramp.active = true;
    ramp.triggered = false;
    ramp.z = z;
    ramp.prevZ = z;
    ramp.root.visible = true;
    ramp.root.position.set(0, 0, z);
  }

  spawnCoinGroup(coins, offset = 0) {
    if (!coins || coins.length === 0) return;
    const trailId = (this.coinTrailSeq += 1);
    let total = 0;
    for (const coin of coins) {
      if (this.spawnCoin(coin.lane, coin.z + offset, trailId)) total += 1;
    }
    if (total > 0) this.coinTrails.set(trailId, { total, resolved: 0, missed: total !== coins.length });
  }

  spawnWave(difficulty, spawnTravel = this.travel, offset = 0) {
    let plan;
    const setPieces = ['coinRush', 'slalom', 'ramp', 'gauntlet', 'coinGate', 'zigzag'];
    if (spawnTravel >= this.nextSetPieceTravel) {
      const type = setPieces[this.setPieceIndex % setPieces.length];
      this.setPieceIndex += 1;
      this.nextSetPieceTravel += WORLD.setPieceEvery;
      plan = this.waves.createSetPiece(type, difficulty);
      if (plan.setPiece && plan.setPiece.type !== 'ramp') {
        this.hud.toast(plan.setPiece.name, 'gold');
        this.hud.flashEdge('gold');
        this.sfx.setPiece();
      }
    } else if (this.perks.surgeQueued && this.coins.filter((coin) => !coin.active).length >= PERK_RULES.surgeCoins) {
      this.perks.consumeSurge();
      plan = this.waves.createSetPiece('coinRush', difficulty, { focused: true });
      this.hud.toast('STYLE SURGE · COIN RUSH', 'gold');
      this.hud.flashEdge('gold');
      this.sfx.setPiece();
    } else {
      plan = this.waves.createWave({
        difficulty,
        score: this.scoring.score,
        coinStreak: this.scoring.coinStreak,
      });
    }

    for (const barrier of plan.barriers) {
      this.spawnBarrier(barrier.lane, barrier.z + offset, barrier.kind, barrier.ghost === true);
    }
    const groups = plan.coinGroups ?? [plan.coins];
    for (const group of groups) this.spawnCoinGroup(group, offset);
    if (plan.greedCoins?.length) this.spawnCoinGroup(plan.greedCoins, offset);
    if (plan.nitro) this.spawnNitro(plan.nitro.lane, plan.nitro.z + offset, plan.nitro.count);
    if (plan.ammo) this.spawnAmmo(plan.ammo.lane, plan.ammo.z + offset, plan.ammo.count);
    if (plan.ramp) this.spawnRamp(plan.ramp.z + offset);
    return plan.gap;
  }

  setSteer(value) {
    if (Math.abs(value) > 0.05) this.hud.hideCoach();
    if (this.mode === 'rivals') this.race.setSteer(value);
    else this.steering.setInput(value);
  }

  handleBoost() {
    if (this.state === 'title') {
      this.startRun();
    } else if (this.state === 'playing') {
      this.activateBoost();
    } else if (this.state === 'over' && this.overlayShown) {
      this.restartCurrent();
    }
  }

  handleEnter() {
    if (this.state === 'title' || (this.state === 'over' && this.overlayShown)) this.restartCurrent();
    else if (this.state === 'paused') this.resume();
  }

  handleRestart() {
    if (this.state === 'title' || this.state === 'over') this.restartCurrent();
  }

  handleTap() {
    if (this.state === 'title' || (this.state === 'over' && this.overlayShown)) this.restartCurrent();
  }

  handlePause() {
    if (this.state === 'playing') this.pause();
    else if (this.state === 'paused') this.resume();
  }

  handleMute() {
    this.muted = !this.muted;
    this.sfx.setMuted(this.muted);
    this.hud.setMuted(this.muted);
    saveMuted(this.muted);
    if (!this.muted) this.sfx.unlock();
  }

  setVolume(value) {
    this.volume = clamp(value, 0, 1);
    this.sfx.setVolume(this.volume);
    saveVolume(this.volume);
  }

  setPaint(name) {
    if (!Object.hasOwn(CAR_PAINTS, name) || !this.isPaintUnlocked(name)) return;
    this.paint = name;
    setCarPaint(this.car, CAR_PAINTS[name]);
    savePaint(name);
  }

  activateBoost() {
    if (this.state !== 'playing') return;
    if (this.mode === 'rivals') {
      this.raceCommandSeq += 1;
      this.race.submitCommand({ racerId: this.race.localRacerId, seq: this.raceCommandSeq, boost: true });
      this.handleRaceEvents();
      this.updateHud();
      return;
    }
    if (!this.nitro.tryActivate()) return;
    this.boostsUsed += 1;
    this.updateObjective('boosts', this.boostsUsed);
    this.addStyle('boost');
    this.scene.addShake(0.2);
    this.sfx.boostStart();
    this.hud.toast('ACTIVE', 'gold', 'nitro');
    this.hud.burst('boost');
    this.hud.flashEdge('gold');
    this.updateHud();
  }

  fireRound() {
    if (this.state !== 'playing') return;
    this.sfx.unlock();
    if (this.mode === 'rivals') {
      this.raceCommandSeq += 1;
      this.race.submitCommand({ racerId: this.race.localRacerId, seq: this.raceCommandSeq, fire: true });
      this.handleRaceEvents();
      this.updateHud();
      return;
    }
    const freeAmmo = this.perks.feverActive;
    if (freeAmmo && this.perks.shotCooldown > 0) return;
    if (!freeAmmo && this.ammo <= 0) {
      this.sfx.emptyClick();
      this.hud.pulseFire();
      return;
    }
    const round = this.rounds.find((item) => !item.active);
    if (!round) return;

    const lane = this.steering.laneIndex();
    if (!freeAmmo) this.ammo -= 1;
    this.launchRound(round, WORLD.lanes[lane]);
    if (this.perks.has('twinShot')) {
      const twin = this.rounds.find((item) => !item.active);
      if (twin) this.launchRound(twin, WORLD.lanes[this.adjacentShotLane(lane)]);
    }
    this.perks.recordShot();
    this.sfx.shoot();
    this.updateHud();
  }

  adjacentShotLane(lane) {
    if (lane !== 1) return 1;
    let target = this.steering.input > 0 ? 2 : 0;
    let nearestZ = -Infinity;
    for (const barrier of this.barriers) {
      if (!barrier.active || barrier.hit || barrier.ghost || barrier.x === WORLD.lanes[lane]) continue;
      if (barrier.z < WORLD.roundStartZ && barrier.z > nearestZ) {
        nearestZ = barrier.z;
        target = barrier.x > 0 ? 2 : 0;
      }
    }
    return target;
  }

  launchRound(round, laneX) {
    round.active = true;
    round.x = laneX;
    round.z = WORLD.roundStartZ;
    round.prevZ = round.z;
    round.age = 0;
    round.root.visible = true;
    round.root.position.set(laneX, WORLD.roundHeight, round.z);
    round.root.rotation.set(0, 0, 0);
  }

  addStyle(kind) {
    const { rankUps } = this.style.add(kind);
    for (const up of rankUps) {
      const bonus = this.scoring.addBonus(up.bonus);
      this.hud.bumpScore();
      this.hud.scorePop(`+${bonus}`, 'gold');
      this.hud.toast(`${up.rank} RANK · +${bonus}`, 'gold');
      this.hud.flashEdge('pink');
      this.hud.burst('tier');
      this.sfx.rankUp();
    }
    this.perks.queueSurge(this.style.rankId);
    if (rankUps.length) this.updateObjective('style', this.style.bestRankIndex);
  }

  resolveCoinTrail(coin, collected) {
    if (!coin.trailId) return;
    const trail = this.coinTrails.get(coin.trailId);
    if (!trail) return;
    trail.resolved += 1;
    if (!collected) trail.missed = true;
    if (trail.resolved < trail.total) return;
    this.coinTrails.delete(coin.trailId);
    if (trail.missed) return;
    const shield = this.scoring.grantShield(this.perks.has('extendedShield') ? 2 : 1);
    const magnet = this.perks.triggerTrail();
    if (shield || magnet) {
      this.hud.toast(magnet ? 'PERFECT TRAIL · MAGNET' : 'PERFECT TRAIL · SHIELD', 'teal');
      this.hud.flashEdge('teal');
      this.hud.burst('tier');
      this.sfx.shieldUp();
    }
  }

  rewardCoin() {
    const { points, tierUp } = this.scoring.addCoin(this.perks.feverActive ? PERK_RULES.feverCoinMult : 1);
    this.hud.bumpScore();
    this.hud.coinPop(points);
    this.hud.burst(tierUp ? 'tier' : 'coin');
    this.sfx.coin(this.scoring.coinStreak - 1);
    this.haptics.pulse('coin');
    this.updateObjective('coins', this.scoring.coins);
    this.addStyle('coin');
    if (tierUp) {
      this.hud.toast(`x${tierUp} MULTIPLIER`, 'pink');
      this.hud.flashEdge('pink');
      this.sfx.multiplierUp();
      this.addStyle('coinTier');
    }
    this.checkFever();
  }

  checkFever() {
    if (this.perks.triggerFever(this.scoring.multiplier, this.scoring.coinStreak)) {
      this.hud.toast('FEVER HORIZON · FREE AMMO', 'gold');
      this.hud.flashEdge('gold');
      this.sfx.setPiece();
    }
  }

  breakStreak() {
    const result = this.scoring.missCoin();
    if (result.shielded) {
      this.hud.toast('SHIELD SAVED', 'teal');
      this.hud.flashEdge('teal');
      this.hud.burst('close');
      this.sfx.shieldBreak();
    } else if (result.tierDropped) {
      this.hud.toast(`DOWN TO x${result.to}`, 'pink');
      this.sfx.streakLost();
    }
  }

  rewardCloseCall(barrier) {
    const points = this.scoring.addCloseCall(barrier.type, this.nitro.active);
    this.hud.bumpScore();
    this.hud.scorePop(`+${points}`, 'teal');
    this.hud.burst('close');
    this.hud.flashEdge('teal');
    this.scene.addShake(0.1);
    this.sfx.closeCall();
    this.haptics.pulse('closeCall');
    this.updateObjective('closeCalls', this.scoring.closeCalls);
    this.hud.toast(`CLOSE CALL +${points}`, 'teal');
    this.addStyle('closeCall');
  }

  rewardNitro(nitroPickup) {
    const { added, overflow } = this.nitro.add(nitroPickup.count);
    const points = this.scoring.addNitroPickup(added, overflow);
    this.hud.bumpScore();
    this.hud.scorePop(`+${points}`, 'teal');
    this.hud.burst('nitro');
    this.sfx.nitro();
    if (added >= 2) this.hud.toast(`+${added}`, 'teal', 'nitro');
    else if (added === 1) this.hud.toast(nitroPickup.count > 1 ? '+1 · FULL' : '+1', 'teal', 'nitro');
    else this.hud.toast('FULL', 'gold', 'nitro');
    this.addStyle('nitro');
  }

  rewardAmmo(ammoPickup) {
    const before = this.ammo;
    this.ammo = Math.min(WORLD.ammoMagazine, before + ammoPickup.count);
    const added = this.ammo - before;
    this.hud.burst('ammo');
    this.sfx.ammo();
    if (added > 0) this.hud.toast(`+${added}`, 'gold', 'ammo');
    else this.hud.toast('FULL', 'gold', 'ammo');
    this.addStyle('ammo');
  }

  flingBarrier(barrier) {
    barrier.hit = true;
    barrier.hitKind = 'smash';
    barrier.passed = true;
    barrier.tumbleAge = 0;
    barrier.y = 0.06;
    barrier.vx = (barrier.x === 0 ? (Math.random() < 0.5 ? -1 : 1) : Math.sign(barrier.x)) * (4.6 + Math.random() * 2);
    barrier.vy = 7.4 + Math.random() * 2;
    barrier.vz = 0;
    barrier.spin = (Math.random() < 0.5 ? -1 : 1) * (6 + Math.random() * 3);
    barrier.rollSpin = (Math.random() * 2 - 1) * 4.2;
    barrier.root.userData.shadow.visible = false;
  }

  smashBarrier(barrier) {
    barrier.hit = true;
    barrier.hitKind = 'smash';
    barrier.passed = true;
    barrier.tumbleAge = 0;
    barrier.y = 0.06;
    barrier.vx = (barrier.x === 0 ? (Math.random() < 0.5 ? -1 : 1) : Math.sign(barrier.x)) * (4.6 + Math.random() * 2);
    barrier.vy = 7.2 + Math.random() * 2;
    barrier.vz = 0;
    barrier.spin = (Math.random() < 0.5 ? -1 : 1) * (6 + Math.random() * 3);
    barrier.rollSpin = (Math.random() * 2 - 1) * 4.2;
    barrier.root.userData.shadow.visible = false;

    const points = this.scoring.addSmash(barrier.type, this.nitro.active);
    this.updateObjective('smashes', this.scoring.smashed);
    this.hud.bumpScore();
    this.hud.scorePop(`+${points}`, 'gold');
    this.hud.burst('smash');
    this.hud.flashEdge('gold');
    this.sfx.smash();
    this.hud.toast(`SMASH +${points}`, 'gold');
    this.scene.addShake(0.28);
    this.addStyle('smash');
  }

  checkCallouts() {
    for (const call of this.scoring.collectCallouts()) {
      if (call.type === 'milestone') {
        this.hud.toast(`${call.value.toLocaleString('en-US')} POINTS`, 'gold');
        this.hud.flashEdge('gold');
        this.hud.burst('tier');
        this.sfx.milestone();
        this.addStyle('milestone');
      } else if (call.type === 'newBest') {
        this.hud.toast('NEW BEST!', 'pink');
        this.hud.flashEdge('pink');
        this.hud.burst('tier');
        this.sfx.bestFell();
        this.addStyle('milestone');
      }
    }
  }

  pause(reason = 'manual') {
    if (this.state !== 'playing') return;
    if (this.online) {
      if (reason === 'interruption') this.online.handleBackground?.();
      else this.hud.toast('ONLINE DUEL · KEEP TAB FOREGROUNDED', 'gold');
      return;
    }
    this.state = 'paused';
    this.setSteer(0);
    this.haptics.cancel();
    if (reason === 'interruption') {
      const steering = this.mode === 'rivals' ? this.race.player.steering : this.steering;
      steering.velocity = 0;
      this.playtest.interrupt();
    }
    this.hud.showPausedObjective(this.objective);
    this.hud.setState('paused');
    this.hud.setOverlay('pause');
    this.sfx.setEngine(0, false);
    this.sfx.stopMusic();
  }

  resume() {
    if (this.state !== 'paused') return;
    this.sfx.unlock();
    this.state = 'playing';
    this.hud.setState('playing');
    this.hud.setOverlay('none');
    this.sfx.setEngine(this.speed / WORLD.maxSpeed, this.mode !== 'rivals' || this.race.countdown === 0);
    this.sfx.startMusic();
    const intensity =
      this.mode === 'endless'
        ? Math.min(1, (this.style.rankIndex / 3) * 0.8 + this.style.progress * 0.2)
        : 0.25;
    this.sfx.updateMusic(intensity, this.mode === 'rivals' && Boolean(this.race?.player?.nitro.active));
  }

  crash(barrier) {
    if (this.state !== 'playing') return;
    this.state = 'over';
    this.playtest.end('wipeouts', this.travel, this.perks.unlocked);
    this.haptics.pulse('crash');
    this.overlayShown = false;
    this.crashT = 0;
    this.steering.input = 0;
    this.steering.velocity = 0;
    this.jumpTime = 0;
    this.car.userData.fakeShadow.visible = true;
    this.nitro.abort();
    updateBoostExhaust(this.car, 0);
    this.perks.endEffects();
    this.speed = Math.min(this.speed, 36) * 0.84;

    this.crashSpin = this.car.rotation.y;
    this.crashSpinVel = (Math.random() < 0.5 ? -1 : 1) * (5.6 + Math.random() * 2.4);
    this.crashRoll = this.car.rotation.z;
    this.crashRollDir = this.crashSpinVel > 0 ? -1 : 1;
    this.crashSlide = (Math.random() < 0.5 ? -1 : 1) * 0.42;

    barrier.hit = true;
    barrier.hitKind = 'crash';
    barrier.passed = true;
    barrier.tumbleAge = 0;
    barrier.y = 0.04;
    barrier.vx = (Math.random() * 2 - 1) * 1.8;
    barrier.vz = 8 + Math.random() * 3;
    barrier.vy = 5.6 + Math.random() * 2;
    barrier.spin = (Math.random() < 0.5 ? -1 : 1) * (6 + Math.random() * 3);
    barrier.rollSpin = (Math.random() * 2 - 1) * 4.5;
    barrier.root.userData.shadow.visible = false;

    this.scene.addShake(0.95);
    this.hud.setState('over');
    this.hud.hideCoach();
    this.hud.flashHit();
    this.hud.burst('hit');
    this.hud.setBoostFx(false);
    this.sfx.crash();
    this.sfx.stopMusic();
    this.sfx.setEngine(0, false);
    this.updateHud();
    this.checkCallouts();
  }

  appendFinalSample(finalScore) {
    const last = this.runSamples[this.runSamples.length - 1];
    if (!last || last.t < this.runTime || last.s !== finalScore) {
      this.runSamples.push({ t: Number(this.runTime.toFixed(2)), s: finalScore });
    }
    if (this.runSamples.length > WORLD.styleMaxHistory) {
      this.runSamples = this.runSamples.slice(-WORLD.styleMaxHistory);
    }
  }

  recordRunGoals(score) {
    return this.daily.recordRun({
      coins: this.scoring.coins,
      closeCalls: this.scoring.closeCalls,
      smashed: this.scoring.smashed,
      maxStreak: this.scoring.maxStreak,
      score,
      boostsUsed: this.boostsUsed,
    }, this.dailyRunDate);
  }

  recordBest(score) {
    if (this.dailyRun) {
      this.daily.recordDailyScore(score, this.dailyRunDate);
      return false;
    }
    if (score <= this.best) return false;
    this.best = score;
    saveBest(score);
    this.appendFinalSample(score);
    this.bestProfile = { score, samples: this.runSamples.slice() };
    saveBestRun(this.bestProfile);
    return true;
  }

  finishRun() {
    const finalScore = Math.floor(this.scoring.score);
    const previousBest = this.best;
    let isNewBest = false;
    let dailyInfo = null;
    if (this.dailyRun) dailyInfo = this.daily.recordDailyScore(finalScore, this.dailyRunDate);
    else isNewBest = this.recordBest(finalScore);
    const goalsCompleted = this.recordRunGoals(finalScore);
    const unlocks = [...this.runRewardUnlocks, ...this.recordLifetimeRun()];

    const medalContract = this.dailyRun ? 'standard' : (this.activeContract === 'fragile' ? 'standard' : this.activeContract);
    const medal = medalForScore(finalScore, medalContract);
    let newMedal = false;
    if (!this.dailyRun) {
      const previousMedal = this.profile.medals.endless[medalContract] || 'none';
      if (medal.index > MEDAL_ORDER.indexOf(previousMedal)) {
        this.profile.medals.endless[medalContract] = medal.tier;
        saveProfile(this.profile);
        newMedal = true;
      }
    }

    const highlights = [];
    if (this.dailyRun) {
      if (dailyInfo.expired) highlights.push('DAILY CHALLENGE ENDED');
      else if (dailyInfo.isNewBest) highlights.push('NEW DAILY BEST');
      else if (dailyInfo.previous > finalScore) highlights.push(`${dailyInfo.previous - finalScore} points from today's best`);
      if (!dailyInfo.expired) highlights.push(`Today's best ${this.daily.bestScore}`);
    } else if (isNewBest) {
      highlights.push(`New best · +${Math.max(1, finalScore - previousBest)}`);
    } else if (previousBest > finalScore) {
      highlights.push(`${previousBest - finalScore} points from your best`);
    }
    if (this.scoring.multiplier < WORLD.maxMultiplier) {
      const coinsNeeded = this.scoring.coinsToNextTier;
      highlights.push(`${coinsNeeded} coin${coinsNeeded === 1 ? '' : 's'} from x${this.scoring.multiplier + 1}`);
    }
    if (newMedal && medal.tier !== 'none') highlights.push(`NEW ${medal.label}`);
    for (const unlock of unlocks) highlights.push(`PAINT UNLOCKED · ${unlock.name}`);

    this.hud.showGameOver({
      score: finalScore,
      best: this.best,
      isNewBest,
      distance: Math.floor(this.travel),
      coins: this.scoring.coins,
      closeCalls: this.scoring.closeCalls,
      nitros: this.scoring.nitros,
      smashed: this.scoring.smashed,
      highlights,
      dailyRun: this.dailyRun,
      dailyBest: dailyInfo?.expired ? this.dailyBestAtStart : this.daily.bestScore,
      goalsCompleted,
      medal,
      newMedal,
      contract: { id: medalContract, name: CONTRACTS[medalContract].name, tone: CONTRACTS[medalContract].tone },
      unlocks: unlocks.map((unlock) => unlock.name),
      perks: this.perks,
      objective: this.objective,
    });
    this.hud.setBest(this.best);
  }

  finishRace(result) {
    if (this.state === 'over') return;
    this.playtest.end('finished', result.distance);
    this.state = 'over';
    this.overlayShown = true;
    this.hud.setState('over');
    this.sfx.stopMusic();
    const difficulty = this.raceOptions?.difficulty ?? 'normal';
    const online = Boolean(result.online);
    const classic = !result.timed && !online;
    const goalsCompleted = classic ? this.daily.recordRivals(result) : [];
    const unlocks = classic ? this.recordRivalsWin(result) : [];
    const medal = classic ? medalForRivals(result, difficulty) : null;
    const previousMedal = this.profile.medals.rivals[difficulty] || 'none';
    let newMedal = false;
    if (classic && medal.index > MEDAL_ORDER.indexOf(previousMedal)) {
      this.profile.medals.rivals[difficulty] = medal.tier;
      saveProfile(this.profile);
      newMedal = true;
    }
    this.hud.showRaceOver(result, {
      goalsCompleted,
      unlocks: unlocks.map((unlock) => unlock.name),
      contract: classic ? this.activeContract : 'standard',
      medal,
      newMedal,
      difficulty,
      seed: this.raceOptions?.seed ?? result.seed,
    });
    if (!online && result.position === 1 && result.reason !== 'eliminated') this.sfx.bestFell();
  }

  updateCar(dt) {
    const steering = this.steering;
    steering.update(dt);
    let hop = 0;
    let pitch = 0;
    if (this.jumpTime > 0) {
      this.jumpTime = Math.max(0, this.jumpTime - dt);
      const progress = 1 - this.jumpTime / WORLD.jumpDuration;
      hop = Math.sin(progress * Math.PI) * WORLD.jumpHeight;
      pitch = Math.cos(progress * Math.PI) * 0.16;
    }
    this.car.position.set(steering.x, Math.sin(this.time * 11) * 0.012 + hop, 0);
    this.car.rotation.set(pitch, steering.yaw, steering.roll);
    this.car.userData.fakeShadow.visible = hop < 0.22;

    const boosting = this.nitro.active;
    const glow = this.car.userData.underglow;
    glow.material.opacity = boosting ? 0.4 + Math.sin(this.time * 22) * 0.06 : 0.22;
    glow.scale.set(boosting ? 4.0 : 3.5, 1, boosting ? 6.0 : 5.4);
    const exhaustIntensity = boosting ? this.nitro.fx : this.nitro.fx * this.nitro.fx;
    updateBoostExhaust(this.car, exhaustIntensity, this.time);
  }

  triggerJump() {
    this.jumpTime = WORLD.jumpDuration;
    this.scoring.smashed += 3;
    this.updateObjective('smashes', this.scoring.smashed);
    const bonus = this.scoring.addBonus(WORLD.rampBonus);
    this.hud.bumpScore();
    this.hud.scorePop(`+${bonus}`, 'gold');
    this.hud.toast(`RAMP JUMP · +${bonus}`, 'gold');
    this.hud.burst('boost');
    this.hud.flashEdge('gold');
    this.scene.addShake(0.22);
    this.sfx.jump();
    this.addStyle('jump');
  }

  updateRamps(dt, dx, hazards) {
    for (const ramp of this.ramps) {
      if (!ramp.active) continue;
      ramp.prevZ = ramp.z;
      ramp.z += dx;
      ramp.root.position.set(0, 0, ramp.z);
      if (hazards && !ramp.triggered && ramp.prevZ < 0 && ramp.z >= 0) {
        ramp.triggered = true;
        this.triggerJump();
      }
      if (ramp.z > WORLD.despawnZ) this.deactivateRamp(ramp);
    }
  }

  updateBarriers(dt, dx, hazards) {
    let crashed = false;
    const carX = this.steering.x;

    for (const barrier of this.barriers) {
      if (!barrier.active) continue;
      barrier.prevZ = barrier.z;

      if (barrier.hit) {
        barrier.tumbleAge += dt;
        barrier.root.rotation.x += barrier.spin * dt;
        barrier.root.rotation.z += barrier.rollSpin * dt;

        if (barrier.hitKind === 'smash') {
          barrier.z += dx;
          barrier.x += barrier.vx * dt;
          barrier.vy -= 20 * dt;
          barrier.y += barrier.vy * dt;
          const shrink = 1 - clamp((barrier.tumbleAge - 0.34) / 0.28, 0, 1);
          barrier.root.scale.setScalar(Math.max(0.001, shrink));
          barrier.root.position.set(barrier.x, barrier.y, barrier.z);
          if (barrier.tumbleAge > 0.64) this.deactivateBarrier(barrier);
        } else {
          barrier.z += dx + barrier.vz * dt;
          barrier.x += barrier.vx * dt;
          barrier.vy -= 17 * dt;
          barrier.y += barrier.vy * dt;
          if (barrier.y < 0) {
            barrier.y = 0;
            barrier.vy = -barrier.vy * 0.32;
            barrier.vz *= 0.68;
          }
          barrier.root.position.set(barrier.x, barrier.y, barrier.z);
          if (barrier.z > WORLD.despawnZ + 5 || barrier.tumbleAge > 2.3) this.deactivateBarrier(barrier);
        }
        continue;
      }

      barrier.z += dx;
      barrier.root.position.set(barrier.x, 0, barrier.z);

      if (hazards && !crashed) {
        if (barrier.ghost) {
          if (this.jumpTime > 0 && barrier.z > WORLD.carFrontZ) this.flingBarrier(barrier);
        } else {
          if (!barrier.threat && barrierThreatensCar(barrier, carX, this.speed)) barrier.threat = true;
          if (barrierOverlapsCar(barrier, carX)) {
            if (this.nitro.active && this.perks.has('nitroOvercharge') && (barrier.type === 'cone' || barrier.type === 'conePair')) {
              this.smashBarrier(barrier);
              continue;
            }
            this.crash(barrier);
            crashed = true;
            continue;
          }
          if (!barrier.passed && barrierPassedCar(barrier)) {
            barrier.passed = true;
            this.scoring.addBarrierPass(barrier.type);
            if (barrier.threat) this.rewardCloseCall(barrier);
          }
        }
      }

      if (barrier.z > WORLD.despawnZ + 2.5) this.deactivateBarrier(barrier);
    }

    return crashed;
  }

  updateCoins(dt, dx, hazards) {
    const carX = this.steering.x;
    for (const coin of this.coins) {
      if (!coin.active) continue;
      coin.prevZ = coin.z;
      coin.z += dx;

      if (
        hazards &&
        (this.nitro.active || this.perks.magnetActive) &&
        coin.z > -13 &&
        coin.z < 3.2 &&
        Math.abs(coin.x - carX) < WORLD.pickupMagnetRange
      ) {
        coin.x = damp(coin.x, carX, 8, dt);
      }

      const y = coin.baseY + Math.sin(this.time * 3.1 + coin.phase) * 0.075;
      coin.root.position.set(coin.x, y, coin.z);
      coin.root.rotation.y = Math.sin(this.time * 2.7 + coin.phase) * 0.62;

      if (hazards) {
        if (pickupOverlapsCar(coin, carX)) {
          this.rewardCoin();
          this.resolveCoinTrail(coin, true);
          this.deactivateCoin(coin);
          continue;
        }
        if (!coin.missed && coin.z >= WORLD.coinMissZ) {
          coin.missed = true;
          this.breakStreak();
          this.resolveCoinTrail(coin, false);
        }
      }

      if (coin.z > WORLD.despawnZ) this.deactivateCoin(coin);
    }
  }

  updatePickups(dt, dx, hazards) {
    const carX = this.steering.x;
    const magnetActive = hazards && this.nitro.active;

    for (const nitro of this.nitros) {
      if (!nitro.active) continue;
      nitro.prevZ = nitro.z;
      nitro.z += dx;

      if (magnetActive && nitro.z > -13 && nitro.z < 3.2 && Math.abs(nitro.x - carX) < WORLD.pickupMagnetRange) {
        nitro.x = damp(nitro.x, carX, 8, dt);
      }

      nitro.root.position.set(nitro.x, 0, nitro.z);
      const spinner = nitro.root.userData.spinner;
      spinner.position.y = nitro.root.userData.baseY * spinner.scale.y + Math.sin(this.time * 2.8 + nitro.phase) * 0.045;
      spinner.rotation.y = this.time * 1.5 + nitro.phase;
      spinner.rotation.z = 0.12 + Math.sin(this.time * 1.7 + nitro.phase) * 0.06;

      if (hazards && pickupOverlapsCar(nitro, carX)) {
        this.rewardNitro(nitro);
        this.deactivateNitro(nitro);
        continue;
      }

      if (nitro.z > WORLD.despawnZ) this.deactivateNitro(nitro);
    }

    for (const ammo of this.ammos) {
      if (!ammo.active) continue;
      ammo.prevZ = ammo.z;
      ammo.z += dx;

      if (magnetActive && ammo.z > -13 && ammo.z < 3.2 && Math.abs(ammo.x - carX) < WORLD.pickupMagnetRange) {
        ammo.x = damp(ammo.x, carX, 8, dt);
      }

      ammo.root.position.set(ammo.x, 0, ammo.z);
      const spinner = ammo.root.userData.spinner;
      spinner.position.y = ammo.root.userData.baseY + Math.sin(this.time * 2.4 + ammo.phase) * 0.06;
      spinner.rotation.y = Math.sin(this.time * 2.0 + ammo.phase) * 0.55;

      if (hazards && pickupOverlapsCar(ammo, carX)) {
        this.rewardAmmo(ammo);
        this.deactivateAmmo(ammo);
        continue;
      }

      if (ammo.z > WORLD.despawnZ) this.deactivateAmmo(ammo);
    }
  }

  updateRounds(dt, hazards) {
    for (const round of this.rounds) {
      if (!round.active) continue;
      round.prevZ = round.z;
      round.z -= WORLD.roundSpeed * dt;
      round.age += dt;
      round.root.position.set(round.x, WORLD.roundHeight, round.z);
      round.root.rotation.z = round.age * 9;

      if (hazards) {
        let hit = null;
        for (const barrier of this.barriers) {
          if (!barrier.active || barrier.hit) continue;
          if (roundHitsBarrier(round, barrier) && (!hit || barrier.z > hit.z)) hit = barrier;
        }
        if (hit) {
          this.smashBarrier(hit);
          this.deactivateRound(round);
          continue;
        }
      }

      if (round.age > WORLD.roundMaxAge || round.z < -170) this.deactivateRound(round);
    }
  }

  bestScoreAtTime(t) {
    const samples = this.bestProfile?.samples;
    if (!samples || samples.length < 2) return null;
    if (t <= samples[0].t) return samples[0].s;
    for (let i = 1; i < samples.length; i += 1) {
      if (t <= samples[i].t) {
        const a = samples[i - 1];
        const b = samples[i];
        const f = (t - a.t) / Math.max(0.001, b.t - a.t);
        return a.s + (b.s - a.s) * f;
      }
    }
    return this.bestProfile.score ?? samples[samples.length - 1].s;
  }

  updateHud() {
    const racer = this.mode === 'rivals' ? this.race.player : null;
    const nitro = racer?.nitro ?? this.nitro;
    const contract = CONTRACTS[this.activeContract];
    this.hud.update({
      score: racer ? 0 : Math.floor(this.scoring.score),
      multiplier: racer ? 1 : this.scoring.multiplier,
      maxMultiplier: WORLD.maxMultiplier,
      streakProgress: racer ? 0 : this.scoring.streakProgress,
      streak: racer ? 0 : this.scoring.coinStreak,
      shield: racer ? 0 : this.scoring.shieldCharges,
      styleRank: racer ? 'C' : this.style.rankId,
      styleProgress: racer ? 0 : this.style.progress,
      contractName: !racer && contract && contract.id !== 'standard' ? contract.name : null,
      contractTone: contract?.tone ?? 'teal',
      bestDelta: racer ? null : this.bestDelta,
      nitroCharges: nitro.charges,
      boosting: nitro.active,
      boostCooldown: nitro.cooldown,
      ammo: racer?.ammo ?? this.ammo,
      ammoMax: WORLD.ammoMagazine,
      freeAmmo: racer ? racer.feverActive : this.perks.feverActive,
      speedKmh: this.speed * WORLD.kmhPerUnit,
    });
    this.hud.updatePerks(this.perks);
    if (racer) {
      const frame = this.race.presentation();
      const duelChip = this.online
        ? this.online.getDuelChip()
        : this.duel
          ? { round: this.duel.rounds.length + 1, winsPlayer: this.duel.wins.player, winsBot: this.duel.wins.bot, winsNeeded: this.duel.winsNeeded }
          : null;
      const countdown = this.online && this.online.role === 'host' && this.online.resumeAt !== null
        ? clamp((this.online.resumeAt - this.online.clock.now()) / 1000, 0, RACE.countdown)
        : this.race.countdown;
      this.hud.updateRace({
        position: frame.position,
        total: frame.total,
        health: racer.health,
        healthMax: racer.maxHealth ?? RACE.health,
        distance: racer.distance,
        length: this.race.distance ?? RACE.distance,
        target: racer.active ? this.race.targetAhead(racer) : null,
        countdown,
        drafting: this.race.playerDrafting,
        duel: duelChip,
        format: frame.format,
        timed: frame.timed,
        score: frame.score,
        clock: frame.clock,
        knockouts: frame.knockoutRound,
        knockoutTotal: frame.knockoutTotal,
        momentum: frame.momentum,
        maxMomentum: frame.maxMomentum,
        referenceName: frame.referenceName,
        referenceMomentum: frame.referenceMomentum,
        feverActive: frame.feverActive,
        feverTime: frame.feverTime,
        feverCooldown: frame.feverCooldown,
        draftProgress: frame.draftProgress,
        draftTime: frame.draftTime,
        slingshotTimer: frame.slingshotTimer,
        pack: frame.pack,
        spectating: frame.spectating,
        spectatorRank: frame.spectatorRank,
      });
    }
  }

  handleRaceEvents() {
    if (this.online) {
      if (this.online.role === 'guest') {
        const events = this.online.drainEvents();
        if (events.length) playRaceEvents(events, this.race.player, { hud: this.hud, sfx: this.sfx, scene: this.scene, haptics: this.haptics, race: this.race });
      }
      return;
    }
    playRaceEvents(this.race.drainEvents(), this.race.player, { hud: this.hud, sfx: this.sfx, scene: this.scene, haptics: this.haptics, race: this.race });
  }

  updateRace(dt) {
    if (this.online) {
      if (this.online.role === 'host') this.updateOnlineHostRace(dt);
      else this.updateOnlineGuestRace(dt);
      return;
    }
    this.race.update(dt);
    const racer = this.race.player;
    this.travel = Math.max(0, racer.distance);
    this.speed = racer.speed;
    this.handleRaceEvents();
    this.raceScene.sync(this.race, this.car);
    this.scene.update(dt, { speed: this.speed, travel: this.travel, boost: racer.nitro.fx, focus: racer.steering.x });
    const warningPoints = [];
    for (const lane of this.race.playerWarningLanes()) {
      const point = this.scene.projectPoint?.(WORLD.lanes[lane], 0.55, -24);
      warningPoints.push(point ?? { left: 50, top: 37, visible: true });
    }
    this.hud.updateRaceWarnings(warningPoints);
    this.updateHud();
    this.sfx.setEngine(this.speed / WORLD.maxSpeed, this.race.countdown === 0 && !this.race.result);
    const racingIntensity = Math.min(1, 0.22 + (this.race.playerDrafting ? 0.16 : 0) + (racer.health <= 2 ? 0.22 : 0) + (racer.nitro.active ? 0.25 : 0));
    this.sfx.updateMusic(racingIntensity, racer.nitro.active ? 1 : 0);

    if (this.race.result) {
      if (this.duel) {
        const info = this.duel.recordRound(this.race.result);
        if (!info.complete) {
          this.race = this.duel.createRound();
          this.raceCommandSeq = 0;
          this.travel = 0;
          this.speed = 0;
          this.scene.shakeAmp = 0;
          this.overlayShown = false;
          this.hud.resetRun();
          this.hud.setMode('rivals');
          this.hud.setState('playing');
          this.hud.setOverlay('none');
          this.raceScene.sync(this.race, this.car);
          this.scene.update(0, { speed: 0, travel: 0, boost: 0, focus: 0 });
          this.updateHud();
          this.hud.toast(`ROUND ${info.round + 1} · ${info.winsPlayer}–${info.winsBot}`, info.roundWinner === 'player' ? 'teal' : 'pink');
          this.hud.flashEdge(info.roundWinner === 'player' ? 'teal' : 'pink');
          this.sfx.stopMusic();
          this.sfx.start();
          this.sfx.setEngine(0, false);
          this.sfx.startMusic();
          this.sfx.updateMusic(0, 0);
          return;
        }
        this.finishRace(this.duel.buildResult());
        return;
      }
      this.finishRace(this.race.result);
    }
  }

  updateOnlineHostRace(dt) {
    const online = this.online;
    const race = this.race;
    if (!online || !race || this.state !== 'playing') return;
    if (online.matchFinished) return;
    if (online.awaitingNextRound) {
      online.hostTick(race, dt, []);
      this.travel = Math.max(0, race.player.distance);
      this.speed = race.player.speed;
      this.raceScene.sync(race, this.car);
      this.scene.update(dt, { speed: this.speed, travel: this.travel, boost: race.player.nitro.fx, focus: race.player.steering.x });
      this.hud.updateRaceWarnings([]);
      this.updateHud();
      this.sfx.setEngine(0, false);
      if (online.readyForNextRound()) {
        this.onlineRoundHandled = false;
        const setup = online.startNextRound();
        if (setup) this.startOnlineRound(online, { meta: setup.meta, nextRound: true });
      }
      return;
    }
    if (this.onlineRoundHandled) return;
    const canStep = online.hostCanStep();
    if (this.state !== 'playing') return;
    let events = [];
    if (canStep) {
      race.update(dt);
      events = race.drainEvents();
    }
    online.hostTick(race, dt, events);
    const racer = race.player;
    this.travel = Math.max(0, racer.distance);
    this.speed = racer.speed;
    if (this.state !== 'playing') return;
    if (events.length) {
      playRaceEvents(events, racer, { hud: this.hud, sfx: this.sfx, scene: this.scene, haptics: this.haptics, race });
    }
    this.raceScene.sync(race, this.car);
    this.scene.update(dt, { speed: this.speed, travel: this.travel, boost: racer.nitro.fx, focus: racer.steering.x });
    this.hud.updateRaceWarnings([]);
    this.updateHud();
    this.sfx.setEngine(this.speed / WORLD.maxSpeed, race.countdown === 0 && !race.result);
    const intensity = Math.min(1, 0.22 + (racer.health <= 2 ? 0.22 : 0) + (racer.nitro.active ? 0.25 : 0));
    this.sfx.updateMusic(intensity, racer.nitro.active ? 1 : 0);
    if (race.result && !this.onlineRoundHandled) {
      this.onlineRoundHandled = true;
      const outcome = online.recordHostRound(race.result);
      const localWon = outcome.roundWinner === 'player';
      if (outcome.complete) {
        this.finishRace(online.buildHostResult());
        return;
      }
      this.hud.toast(`ROUND ${outcome.round} · ${outcome.winsPlayer}–${outcome.winsBot}`, localWon ? 'teal' : 'pink');
      this.hud.flashEdge(localWon ? 'teal' : 'pink');
      this.scene.shakeAmp = 0;
    }
  }

  updateOnlineGuestRace(dt) {
    const online = this.online;
    if (!online || this.state !== 'playing') return;
    online.update(dt);
    if (this.state !== 'playing') return;
    const view = online.view;
    if (!view) return;
    const racer = view.player;
    this.travel = Math.max(0, racer.distance);
    this.speed = racer.speed;
    const events = online.drainEvents();
    if (events.length) {
      playRaceEvents(events, racer, { hud: this.hud, sfx: this.sfx, scene: this.scene, haptics: this.haptics, race: view });
    }
    this.raceScene.sync(view, this.car);
    this.scene.update(dt, { speed: this.speed, travel: this.travel, boost: racer.nitro.fx, focus: racer.steering.x });
    this.hud.updateRaceWarnings([]);
    this.updateHud();
    this.sfx.setEngine(this.speed / WORLD.maxSpeed, !online.roundEnded && view.countdown === 0 && !view.result);
    const intensity = Math.min(1, 0.22 + (racer.health <= 2 ? 0.22 : 0) + (racer.nitro.active ? 0.25 : 0));
    this.sfx.updateMusic(intensity, racer.nitro.active ? 1 : 0);
    if (view.result && !this.onlineResultHandled) {
      this.onlineResultHandled = true;
      this.finishRace(view.result);
    }
  }

  updateTitle(dt) {
    const speed = WORLD.titleSpeed;
    this.speed = speed;
    this.travel += speed * dt;

    const steering = this.steering;
    const sway = Math.sin(this.time * 0.72) * 0.72 + Math.sin(this.time * 0.31) * 0.24;
    const previousX = steering.x;
    steering.x = damp(steering.x, sway, 2.4, dt);
    const vx = (steering.x - previousX) / Math.max(dt, 0.0001);
    steering.velocity = vx;
    steering.roll = damp(steering.roll, clamp(-vx * 0.04, -0.12, 0.12), 8, dt);
    steering.yaw = damp(steering.yaw, clamp(-vx * 0.025, -0.07, 0.07), 8, dt);

    this.car.position.set(steering.x, Math.sin(this.time * 3) * 0.012, WORLD.titleCarZ);
    this.car.rotation.set(0, steering.yaw, steering.roll);
    this.car.userData.underglow.material.opacity = 0.2 + Math.sin(this.time * 2.2) * 0.03;

    this.scene.update(dt, { speed, travel: this.travel, boost: 0, focus: steering.x });
  }

  updatePlaying(dt) {
    this.runTime += dt;
    this.sampleTimer += dt;
    if (this.sampleTimer >= 0.5) {
      this.sampleTimer -= 0.5;
      this.runSamples.push({ t: Number(this.runTime.toFixed(2)), s: Math.floor(this.scoring.score) });
      if (this.runSamples.length > WORLD.styleMaxHistory) {
        this.runSamples.splice(0, this.runSamples.length - WORLD.styleMaxHistory);
      }
    }
    if (!this.dailyRun) {
      const base = this.bestScoreAtTime(this.runTime);
      this.bestDelta = base === null ? null : Math.floor(this.scoring.score - base);
    } else {
      this.bestDelta = null;
    }

    const nitroEvents = this.nitro.update(dt);
    if (nitroEvents.restOver && this.nitro.charges > 0) this.sfx.boostReady();

    const contract = CONTRACTS[this.activeContract];
    const difficulty = clamp(this.travel / WORLD.difficultyTravel, 0, 1);
    const cruise = Math.min(WORLD.maxSpeed, WORLD.baseSpeed + this.travel * WORLD.speedRamp);
    const targetSpeed = cruise * (contract.speedMult ?? 1) * this.nitro.speedMultiplier;
    this.speed = damp(this.speed, targetSpeed, this.nitro.active ? 4.5 : 2.6, dt);

    const dx = this.speed * dt;
    this.travel += dx;
    this.scoring.addDistance(dx);
    this.updateObjective('distance', this.travel);
    this.style.update(dt);
    const unlocked = this.perks.advance(dt, this.travel);
    if (unlocked) {
      for (const perk of unlocked) this.hud.toast(`${perk.name.toUpperCase()} UNLOCKED`, 'gold');
      this.hud.flashEdge('gold');
      this.sfx.setPiece();
      this.perks.queueSurge(this.style.rankId);
      this.checkFever();
      if (unlocked.some((perk) => perk.id === 'feverHorizon')) this.recordMastery();
    }

    this.nextWaveTravel -= dx;
    if (this.nextWaveTravel <= 0) {
      const spawnTravel = this.dailyRun ? Number((this.travel + this.nextWaveTravel).toFixed(6)) : this.travel;
      const waveDifficulty = this.dailyRun ? clamp(spawnTravel / WORLD.difficultyTravel, 0, 1) : difficulty;
      const offset = this.dailyRun ? this.travel - spawnTravel - dx : 0;
      const gap = this.spawnWave(waveDifficulty, spawnTravel, offset);
      this.nextWaveTravel += gap;
    }

    this.updateCar(dt);
    this.updateRamps(dt, dx, true);
    const crashed = this.updateBarriers(dt, dx, true);
    this.updateRounds(dt, !crashed);
    this.updatePickups(dt, dx, !crashed);
    this.updateCoins(dt, dx, !crashed);
    this.checkCallouts();

    this.scene.update(dt, {
      speed: this.speed,
      travel: this.travel,
      boost: this.nitro.fx,
      focus: this.steering.x,
    });
    this.updateHud();
    this.sfx.setEngine(this.speed / WORLD.maxSpeed, this.state === 'playing');
    this.sfx.updateMusic(Math.min(1, (this.style.rankIndex / 3) * 0.8 + this.style.progress * 0.2), this.nitro.active ? 1 : 0);
  }

  updateOver(dt) {
    this.crashT += dt;
    this.speed = damp(this.speed, 0, 4.2, dt);
    this.nitro.update(dt);
    const dx = this.speed * dt;
    this.travel += dx;

    const hop = Math.sin(Math.min(1, this.crashT / 0.52) * Math.PI) * 0.62;
    this.car.position.y = hop;
    this.car.position.x = this.steering.x + this.crashSlide * easeOutCubic(this.crashT / 0.9);
    this.crashSpinVel = damp(this.crashSpinVel, 0, 2.8, dt);
    this.crashSpin += this.crashSpinVel * dt;
    this.car.rotation.y = this.crashSpin;
    this.car.rotation.z =
      this.crashRoll + Math.sin(Math.min(1, this.crashT / 1.15) * Math.PI) * 0.32 * this.crashRollDir;
    this.car.rotation.x = Math.sin(this.crashT * 22) * 0.05 * Math.exp(-this.crashT * 5);
    this.car.userData.underglow.material.opacity = Math.max(0, 0.22 - this.crashT * 0.3);

    this.updateRamps(dt, dx, false);
    this.updateBarriers(dt, dx, false);
    this.updateRounds(dt, false);
    this.updatePickups(dt, dx, false);
    this.updateCoins(dt, dx, false);
    this.scene.update(dt, {
      speed: this.speed,
      travel: this.travel,
      boost: this.nitro.fx,
      focus: this.steering.x,
    });
    this.updateHud();

    if (!this.overlayShown && this.crashT >= WORLD.crashOverlayDelay) {
      this.overlayShown = true;
      this.finishRun();
    }
  }

  update(dt) {
    if (this.state === 'exited') return;
    this.advanceCycle(dt);
    const titleMenu = this.state === 'title' && typeof this.hud.overlay === 'string' && !['title', 'garage'].includes(this.hud.overlay);
    if (this.state === 'paused' || titleMenu || (this.state === 'over' && this.mode === 'rivals')) {
      this.idleRenderTime += dt;
      if (this.idleRenderTime >= 1 / 15) {
        this.idleRenderTime = 0;
        this.scene.render(0);
      }
      return;
    }

    this.idleRenderTime = 0;
    this.time += dt;
    if (this.state === 'title') this.updateTitle(dt);
    else if (this.state === 'playing') {
      if (this.mode === 'rivals') this.updateRace(dt);
      else this.updatePlaying(dt);
    } else if (this.state === 'over' && this.mode === 'endless') this.updateOver(dt);

    this.scene.render(dt);
  }

  start() {
    this.lastFrame = performance.now();
    const step = (now) => {
      const dt = Math.min(0.05, Math.max(0, (now - this.lastFrame) / 1000));
      this.lastFrame = now;
      this.update(dt);
      this.raf = requestAnimationFrame(step);
    };
    this.raf = requestAnimationFrame(step);
  }
}
