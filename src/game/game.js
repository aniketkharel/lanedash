import { CAR_PAINTS, CONTRACTS, CONTRACT_ORDER, WORLD } from '../core/config.js';
import { DAY_CYCLE_SECONDS, sampleDayCycle } from '../core/dayCycle.js';
import { ChainBlast } from '../render/chainBlast.js';
import { VehicleKit } from '../render/models/vehicleKit.js';
import { EnvironmentFx } from '../render/environmentFx.js';
import { applyBiomeTheme, BIOMES, biomeForSeed } from './biomes.js';
import { BUGGY_RIG } from '../render/models/buggy.js';
import { clamp, damp, easeOutCubic, mulberry32 } from '../core/utils.js';
import {
  loadRaidBest,
  loadRaidBestRun,
  loadContract,
  loadMuted,
  loadPaint,
  loadProfile,
  loadMusicVolume,
  loadEffectsVolume,
  saveRaidBest,
  saveRaidBestRun,
  saveContract,
  saveMuted,
  savePaint,
  saveProfile,
  saveMusicVolume,
  saveEffectsVolume,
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
import { CHAIN_RULES, ChainReaction } from './chainReaction.js';
import { MEDAL_ORDER, medalForScore } from './medals.js';
import { NitroSystem } from './nitro.js';
import { masteryRank, RunObjective } from './objectives.js';
import { PERK_RULES, RunPerks } from './perks.js';
import { RunScore } from './score.js';
import { DriftSteering } from './steering.js';
import { StyleSystem } from './style.js';
import { WaveDirector } from './waveDirector.js';
import { Haptics } from '../ui/controllers/haptics.js';
import { GarageProgress, RAID_SECONDS, RogueRun, UPGRADES, VEHICLES, WEAPONS } from './roguelite.js';
import { advanceBossAttack, BOSS_INFO, isBossType, planRaidEncounter, RAIDER_REWARD, resetRaidBarrier, updatePursuer, updateRavager, updateSeeker, updateWeaver } from './raidThreats.js';

export class Game {
  constructor({ scene, hud, sfx, backdrop = null }) {
    this.scene = scene;
    this.hud = hud;
    this.sfx = sfx;
    this.backdrop = backdrop;

    this.best = loadRaidBest();
    this.profile = loadProfile();
    this.muted = loadMuted();
    this.musicVolume = loadMusicVolume();
    this.effectsVolume = loadEffectsVolume();
    this.volume = this.effectsVolume;
    this.sfx.setMusicVolume(this.musicVolume);
    this.sfx.setEffectsVolume(this.effectsVolume);
    this.sfx.setMuted(this.muted);
    this.hud.setMuted(this.muted);

    this.steering = new DriftSteering();
    this.scoring = new RunScore();
    this.nitro = new NitroSystem();
    this.style = new StyleSystem();
    this.perks = new RunPerks();
    this.objective = new RunObjective();
    this.runRewardUnlocks = [];
    this.haptics = new Haptics();
    this.daily = new DailyChallenges();
    this.garage = new GarageProgress();
    this.rogue = new RogueRun();
    this.autoFire = this.garage.autoFire ?? ((globalThis.navigator?.maxTouchPoints || 0) > 0);
    this.waves = new WaveDirector();
    this.bestProfile = loadRaidBestRun();
    const savedContract = loadContract();
    this.contractId = Object.hasOwn(CONTRACTS, savedContract) ? savedContract : 'standard';
    if (savedContract !== this.contractId) saveContract(this.contractId);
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
    this.runFinished = false;
    this.sampleTimer = 0;
    this.runSamples = [];
    this.bestDelta = null;

    this.state = 'title';
    this.overlayShown = true;
    this.time = 0;
    this.crashT = 0;
    this.travel = 0;
    this.speed = 0;
    this.ammo = 0;
    this.nextWaveTravel = 0;
    this.cycleTime = DAY_CYCLE_SECONDS * 0.5;
    this.cycleBucket = -1;
    this.cycleTheme = null;
    this.coachShown = false;
    this.raf = 0;
    this.lastFrame = 0;
    this.idleRenderTime = 0;

    this.car = createCar();
    this.muzzlePoint = this.car.position.clone();
    this.vehicleKit = new VehicleKit(this.car);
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
        generation: 0,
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
      root.scale.setScalar(WORLD.pickupScale);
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
      root.scale.setScalar(WORLD.pickupScale);
      root.visible = false;
      this.scene.scene.add(root);
      return { root, active: false, x: 0, z: 0, prevZ: 0, count: 1, phase: 0 };
    });

    this.ammoAssets = createAmmoAssets();
    this.ammos = Array.from({ length: WORLD.ammoPool }, () => {
      const root = createAmmoInstance(this.ammoAssets);
      root.scale.setScalar(WORLD.pickupScale);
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
      return { root, active: false, z: 0, prevZ: 0, x: 0, temporary: false, triggered: false };
    });
    this.chainBlast = new ChainBlast(this.scene.scene);
    this.chains = new ChainReaction(
      this.barriers,
      (barrier, hits, moving) => {
        if (barrier.type === 'fuel') this.chainBlast.trigger(barrier.x, barrier.z);
        this.smashBarrier(barrier, hits, moving);
      },
      (barrier) => this.deactivateBarrier(barrier),
      (barrier) => {
        if (barrier.z < -8) this.spawnRamp(barrier.z, barrier.x);
      },
    );

    this.envFx = new EnvironmentFx(this.scene.scene);
    this.env = this.createEnvironmentState();
    this.biomeId = 'wasteland';
    this.biomeRunIndex = -1;
    this.bindLifecycle();
    this.enterTitle();
    this.applyCycle(true);
  }

  applyCycle(force = false) {
    const bucket = Math.floor(this.cycleTime / 0.25);
    if (!force && bucket === this.cycleBucket) return;
    this.cycleBucket = bucket;
    const baseTheme = sampleDayCycle(this.cycleTime);
    const theme = applyBiomeTheme(baseTheme, this.biomeId);
    this.cycleTheme = theme;
    this.scene.applyTheme(theme);
    this.backdrop?.setTheme(theme);
    this.hud.setCycle(theme.phase);
    this.hud.setEnvironment(this.biomeId, BIOMES[this.biomeId].weather);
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
    return this.profile.medals.raid[contractId] || 'none';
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
  }

  recordMastery() {
    const before = masteryRank(this.profile.masteryRuns);
    this.profile.masteryRuns += 1;
    const after = masteryRank(this.profile.masteryRuns);
    if (before !== after) this.hud.toast(`${after.toUpperCase()} UNLOCKED`, 'gold');
    this.saveRunReward();
  }

  bindLifecycle() {
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) return;
      this.pause('interruption');
    });
    window.addEventListener('blur', () => {
      this.pause('interruption');
    });
    window.addEventListener('pagehide', () => {
      this.pause('interruption');
    });
  }

  enterTitle() {
    if (this.state === 'over' && !this.runFinished) this.finishRun();
    if (this.state === 'paused' || this.state === 'draft') {
      const score = Math.floor(this.scoring.score);
      this.recordRunGoals(score);
      this.recordBest(score);
      this.recordLifetimeRun();
      this.rogue.bank(this.garage);
    }
    this.sfx.stopMusic();
    this.biomeId = 'wasteland';
    this.resetRunSystems();
    this.state = 'title';
    this.overlayShown = true;
    this.hud.setState('title');
    this.hud.showTitle(this.best);
    this.hud.clearToasts();
    this.hud.setContract(CONTRACTS[this.contractId], this.contractMedalTier(this.contractId));
    this.hud.updateGarage(this.garage);
    this.vehicleKit.select(this.garage.selected);
    this.resetWorld();
    this.clearSceneState();
    this.travel = 0;
    this.speed = 0;
    this.steering.reset(0);
    this.nitro.reset(0);
    this.car.position.set(0, 0, this.scene.titleCarZ ?? WORLD.titleCarZ);
    this.car.rotation.set(0, 0, 0);
    this.car.userData.underglow.material.opacity = 0.2;
    this.scene.focus = 0;
    this.scene.boost = 0;
    this.scene.update(0, { speed: 0, travel: 0, boost: 0, focus: 0 });
    this.applyCycle(true);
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
    this.sfx.unlock();
    this.resetRunSystems();
    this.resetWorld();
    this.clearSceneState();

    const daily = options.daily === true;
    const dailyState = daily ? this.daily.refresh() : null;
    this.activeContract = daily ? 'standard' : this.contractId;
    const contract = CONTRACTS[this.activeContract];
    this.biomeRunIndex += 1;
    this.biomeId = daily ? biomeForSeed(options.seed ?? dailyState.seed) : biomeForSeed(this.biomeRunIndex);
    this.applyCycle(true);
    const biome = BIOMES[this.biomeId];

    this.state = 'playing';
    this.overlayShown = false;
    this.dailyRun = daily;
    this.rogue.reset(!daily, this.garage.selected);
    this.vehicleKit.select(daily ? null : this.garage.selected);
    this.dailyRunDate = dailyState?.date ?? null;
    this.dailyBestAtStart = dailyState?.bestScore ?? 0;
    this.travel = 0;
    this.speed = WORLD.baseSpeed;
    this.steering.reset(WORLD.lanes[WORLD.startLane]);
    this.waves = new WaveDirector(daily ? mulberry32(options.seed ?? dailyState.seed) : Math.random, {
      fixedPickups: daily,
      chainReactions: !daily,
    });
    this.scoring.reset(daily ? 0 : this.best, {
      coinValueMult: contract.coinValueMult ?? 1,
      scoreMult: contract.scoreMult ?? 1,
    });
    this.weapon = daily ? 'standard' : this.garage.selectedWeapon;
    this.equipment = daily ? 'stock' : this.garage.selectedEquipment;
    this.nitro.reset((!daily && this.rogue.vehicle === 'volt' ? 2 : WORLD.startingNitro)
      + (!daily && this.equipment === 'auxNitro' ? 1 : 0), {
      durationMult: (contract.durationMult ?? 1) * (!daily && this.rogue.vehicle === 'volt' ? 1.4 : 1),
      cooldownMult: contract.cooldownMult ?? 1,
    });
    if (!daily && this.equipment === 'shieldCell') this.scoring.grantShield(1);
    this.style.reset();
    this.perks.reset(!daily);
    if (!daily) {
      this.objective.reset(this.profile.objectiveRuns);
      this.profile.objectiveRuns += 1;
      saveProfile(this.profile);
    }
    this.ammo = daily ? 0 : (this.rogue.vehicle === 'outlaw' ? 3 : 2) + (this.weapon === 'repeater' ? 1 : 0);
    this.boostsUsed = 0;
    this.nextWaveTravel = WORLD.firstWaveAt;
    this.nextSetPieceTravel = WORLD.firstSetPieceAt;
    this.setPieceIndex = 0;
    this.jumpTime = 0;
    this.coinTrailSeq = 0;
    this.coinTrails.clear();
    this.runTime = 0;
    this.runFinished = false;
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
    if (this.objective.goal && !this.rogue.enabled) this.hud.toast(`RUN GOAL · ${this.objective.goal.label.toUpperCase()}`, 'teal');
  }

  resetRunSystems() {
    this.haptics.cancel();
    this.perks.reset();
    this.objective.reset();
    this.runRewardUnlocks = [];
    this.dailyRun = false;
    this.dailyRunDate = null;
    this.rogue.reset();
  }

  restartCurrent() {
    if (this.state === 'over' && !this.runFinished) this.finishRun();
    if (this.dailyRun) this.startDailyRun();
    else this.startRun();
  }

  clearSceneState() {
    this.hud.setBoostFx(false);
    updateBoostExhaust(this.car, 0);
    this.scene.shakeAmp = 0;
  }

  resetWorld() {
    this.chains.reset();
    this.chainBlast.reset();
    for (const barrier of this.barriers) this.deactivateBarrier(barrier);
    for (const coin of this.coins) this.deactivateCoin(coin);
    for (const nitro of this.nitros) this.deactivateNitro(nitro);
    for (const ammo of this.ammos) this.deactivateAmmo(ammo);
    for (const round of this.rounds) this.deactivateRound(round);
    for (const ramp of this.ramps) this.deactivateRamp(ramp);
    this.resetEnvironment();
    this.coinTrails.clear();
    this.jumpTime = 0;
    if (this.car?.userData?.fakeShadow) this.car.userData.fakeShadow.visible = true;
  }

  deactivateBarrier(barrier) {
    if (barrier.active && isBossType(barrier.type) && this.rogue.enabled) {
      this.rogue.bossActive = false;
      this.rogue.warningLane = -1;
      this.rogue.warningLanes = [];
      if (!barrier.hit) this.rogue.nextBoss = Math.min(this.rogue.nextBoss, this.runTime + 12);
    }
    barrier.active = false;
    barrier.hit = false;
    barrier.hitKind = '';
    barrier.ghost = false;
    barrier.passed = false;
    barrier.threat = false;
    barrier.y = 0;
    barrier.drop = 0;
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
    barrier.generation += 1;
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
    resetRaidBarrier(barrier, this.rogue);
    barrier.tumbleAge = 0;
    barrier.root.visible = true;
    barrier.root.position.set(barrier.x, 0, z);
    barrier.root.rotation.set(0, 0, 0);
    barrier.root.scale.setScalar(1);
    barrier.root.userData.shadow.visible = true;
    return barrier;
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

  spawnRamp(z, laneX = null) {
    const temporary = laneX !== null;
    const ramp = temporary
      ? this.ramps.find((item, index) => index > 0 && !item.active)
      : this.ramps[0];
    if (!ramp) return;
    ramp.active = true;
    ramp.triggered = false;
    ramp.temporary = temporary;
    ramp.x = laneX ?? 0;
    ramp.z = z;
    ramp.prevZ = z;
    ramp.root.visible = true;
    ramp.root.position.set(ramp.x, 0, z);
    ramp.root.scale.set(temporary ? WORLD.laneRampWidth / WORLD.rampWidth : 1, 1, 1);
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

    if (this.rogue.enabled) {
      planRaidEncounter(this.rogue, plan, this.runTime);
      if (this.waves.wavesSpawned === 1) offset += 42;
    }
    for (const barrier of plan.barriers) {
      const spawned = this.spawnBarrier(barrier.lane, barrier.z + offset, barrier.kind, barrier.ghost === true);
      if (!spawned && isBossType(barrier.kind)) {
        this.rogue.bossActive = false;
        this.rogue.nextBoss = this.runTime + 2;
      }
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
    this.steering.setInput(value);
  }

  moveTouch(delta) {
    if (this.state !== 'playing') return;
    this.hud.hideCoach();
    this.steering.moveTouch(delta);
  }

  cancelTouch() {
    this.steering.cancelTouch();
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

  setMusicVolume(value) {
    this.musicVolume = clamp(value, 0, 1);
    this.sfx.setMusicVolume(this.musicVolume);
    saveMusicVolume(this.musicVolume);
  }

  setEffectsVolume(value) {
    this.effectsVolume = clamp(value, 0, 1);
    this.volume = this.effectsVolume;
    this.sfx.setEffectsVolume(this.effectsVolume);
    saveEffectsVolume(this.effectsVolume);
  }

  setVolume(value) {
    const next = clamp(value, 0, 1);
    this.setMusicVolume(next);
    this.setEffectsVolume(next);
  }

  setPaint(name) {
    if (!Object.hasOwn(CAR_PAINTS, name) || !this.isPaintUnlocked(name)) return;
    this.paint = name;
    setCarPaint(this.car, CAR_PAINTS[name]);
    savePaint(name);
  }

  selectVehicle(id) {
    if (this.state !== 'title' && this.state !== 'over') return false;
    if (!this.garage.select(id)) return false;
    this.vehicleKit.select(id);
    const paint = VEHICLES[id].paint;
    if (this.isPaintUnlocked(paint)) this.setPaint(paint);
    this.hud.updateGarage(this.garage);
    return true;
  }

  selectWeapon(id) {
    if (this.state !== 'title' && this.state !== 'over') return false;
    if (!this.garage.selectWeapon(id)) return false;
    this.hud.updateGarage(this.garage);
    return true;
  }

  selectEquipment(id) {
    if (this.state !== 'title' && this.state !== 'over') return false;
    if (!this.garage.selectEquipment(id)) return false;
    this.hud.updateGarage(this.garage);
    return true;
  }

  setAutoFire(enabled) {
    this.autoFire = Boolean(enabled);
    this.garage.autoFire = this.autoFire;
    this.garage.save();
  }

  openDraft() {
    this.state = 'draft';
    this.cancelTouch();
    this.setSteer(0);
    this.sfx.setEngine(0, false);
    this.sfx.stopMusic();
    this.hud.hideCoach();
    this.updateHud();
    this.hud.showDraft(this.rogue, (id) => this.chooseUpgrade(id));
    this.hud.setState('draft');
    this.hud.setOverlay('draft');
  }

  chooseUpgrade(id) {
    if (this.state !== 'draft') return false;
    const newSynergies = this.rogue.synergiesForOffer(id);
    if (!this.rogue.choose(id)) return false;
    this.chains.maxHits = this.rogue.chainLimit;
    this.chains.fuelRange = this.rogue.fuelRange;
    this.state = 'playing';
    this.hud.setState('playing');
    this.hud.setOverlay('none');
    this.sfx.unlock();
    this.sfx.startMusic();
    this.hud.toast(UPGRADES[id].name.toUpperCase(), 'gold');
    if (newSynergies.length) {
      this.hud.toast(`SYNERGY · ${newSynergies.map(synergy => synergy.name.toUpperCase()).join(' + ')}`, 'teal');
      this.hud.flashEdge('pink');
      this.hud.burst('tier');
      this.sfx.synergy();
    } else {
      this.hud.flashEdge('teal');
    }
    this.sfx.setPiece();
    this.updateHud();
    return true;
  }

  damageRaider(barrier) {
    barrier.health -= 1;
    if (barrier.health > 0) {
      if (isBossType(barrier.type)) {
        const nextPhase = barrier.health <= Math.ceil(barrier.maxHealth / 2) ? 2 : 1;
        if (nextPhase > (barrier.phase ?? 1)) {
          barrier.phase = 2;
          barrier.trailCooldown = 1.0;
          this.rogue.warningLane = -1;
          this.rogue.warningLanes = [];
          this.rogue.warningTime = 0;
          this.hud.toast(`${BOSS_INFO[barrier.type].name} · PHASE 2`, 'pink');
          this.hud.flashEdge('pink');
          this.sfx.bossPhase();
        }
      }
      this.hud.scorePop(`${barrier.health} HP`, 'teal');
      this.sfx.smash(1);
      return;
    }
    this.rogue.wallet += RAIDER_REWARD[barrier.type] || 0;
    if (barrier.type === 'truck' && this.rogue.enabled) {
      const before = this.ammo;
      this.ammo = Math.min(WORLD.ammoMagazine, this.ammo + 2);
      if (this.ammo > before) this.hud.toast('SUPPLY DROP · +2 AMMO', 'gold', 'ammo');
    }
    if (isBossType(barrier.type)) {
      this.rogue.bosses += 1;
      this.rogue.bossActive = false;
      this.rogue.warningLane = -1;
      this.rogue.warningLanes = [];
      if (barrier.finalBoss) this.rogue.finalBoss = true;
    }
    this.smashBarrier(barrier);
    this.chainBlast.trigger(barrier.x, barrier.z);
    this.hud.toast(`${barrier.type.toUpperCase()} DOWN · +${RAIDER_REWARD[barrier.type]} COINS`, 'gold');
  }

  ricochetTarget(hit) {
    let target = null;
    for (const barrier of this.barriers) {
      if (barrier === hit || !barrier.active || barrier.hit || barrier.passed || barrier.ghost) continue;
      const gap = hit.z - barrier.z;
      if (Math.abs(barrier.homeX - hit.homeX) < WORLD.laneStep * 0.75 || gap < 4 || gap > 28) continue;
      if (!target || barrier.z > target.z) target = barrier;
    }
    return target;
  }

  freeAmmoActive() {
    return this.perks.feverActive || (this.rogue.enabled && this.rogue.hasSynergy('wraithRounds') && this.rogue.phaseTimer > 0);
  }

  phasingActive() {
    return this.rogue.enabled && (this.rogue.phaseTimer > 0 || (this.nitro.active && this.rogue.hasSynergy('phaseBurn')));
  }

  updateRaidCombat() {
    const run = this.rogue;
    const laneX = WORLD.lanes[this.steering.laneIndex()];
    const range = 6 + run.level('afterburn') * 4;
    let target = false;
    for (const barrier of this.barriers) {
      if (!barrier.active || barrier.hit || barrier.ghost || barrier.pursuit) continue;
      if (this.nitro.active && run.level('afterburn') && barrier.health <= 0
        && Math.abs(barrier.x - this.steering.x) < 0.82 + run.level('afterburn') * 0.16
        && barrier.z > -range && barrier.z < range) {
        if (barrier.passed) this.smashBarrier(barrier);
        else this.chains.strike(barrier, this.steering.input);
      } else if (!barrier.passed && Math.abs(barrier.x - laneX) < 0.4
        && barrier.z < -3 && barrier.z > (barrier.health > 0 ? -70 : -32)) {
        target = true;
      }
    }
    if (this.autoFire && target && (this.ammo > 0 || this.freeAmmoActive())) this.fireRound(true);
  }

  completeRaid() {
    this.rogue.victory = true;
    this.state = 'over';
    this.overlayShown = true;
    this.cancelTouch();
    this.nitro.abort();
    this.sfx.stopMusic();
    this.sfx.setEngine(0, false);
    this.hud.setBoostFx(false);
    this.hud.setState('over');
    this.finishRun();
    this.speed = 0;
  }

  activateBoost() {
    if (this.state !== 'playing') return;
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

  fireRound(automatic = false) {
    if (this.state !== 'playing') return;
    this.sfx.unlock();
    const freeAmmo = this.freeAmmoActive();
    if (this.rogue.enabled && this.rogue.fireCooldown > 0) return;
    if (freeAmmo && this.perks.shotCooldown > 0) return;
    if (!freeAmmo && this.ammo <= 0) {
      if (!automatic) {
        this.sfx.emptyClick();
        this.hud.pulseFire();
      }
      return;
    }
    const round = this.rounds.find((item) => !item.active);
    if (!round) return;

    const lane = this.steering.laneIndex();
    const twin = this.perks.has('twinShot') ? this.rounds.find((item) => item !== round && !item.active) : null;
    const adjacent = twin ? this.adjacentShotLane(lane) : lane;
    if (!freeAmmo) this.ammo -= 1;
    const side = twin ? Math.sign(lane - adjacent) : 0;
    this.launchTurretRound(round, WORLD.lanes[lane], side);
    if (this.rogue.enabled) this.rogue.fireCooldown = WEAPONS[this.weapon]?.cooldown ?? 0.28;
    if (twin) this.launchTurretRound(twin, WORLD.lanes[adjacent], -side);
    this.perks.recordShot();
    this.sfx.shoot(WEAPONS[this.weapon]?.shotRate ?? 1);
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

  launchTurretRound(round, laneX, side) {
    const { x, y, z } = BUGGY_RIG.muzzle;
    const muzzle = this.car.localToWorld(this.muzzlePoint.set(x * side, y, z));
    this.launchRound(round, laneX, WORLD.roundStartZ, 0, muzzle.x, muzzle.y, muzzle.z);
  }

  launchRound(round, laneX, startZ = WORLD.roundStartZ, ricochets = 0, originX = laneX, originY = WORLD.roundHeight, originZ = startZ) {
    round.active = true;
    round.x = laneX;
    round.z = startZ;
    round.prevZ = round.z;
    round.age = 0;
    round.ricochets = ricochets;
    round.speedMult = WEAPONS[this.weapon]?.speed ?? 1;
    round.originX = originX;
    round.originY = originY;
    round.originZOffset = originZ - startZ;
    round.direction = this.steering.input || Math.sign(this.steering.velocity);
    round.root.visible = true;
    round.root.position.set(originX, originY, originZ);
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
    if (this.rogue.enabled) this.rogue.wallet += 1;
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
    this.ammo = Math.min(WORLD.ammoMagazine, before + ammoPickup.count + (this.rogue.enabled && this.rogue.vehicle === 'outlaw' ? 1 : 0));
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

  smashBarrier(barrier, chainHits = 1, moving = false) {
    barrier.hit = true;
    barrier.hitKind = moving ? 'chain' : 'smash';
    barrier.passed = true;
    barrier.tumbleAge = 0;
    barrier.y = 0.06;
    barrier.vx = (barrier.x === 0 ? (Math.random() < 0.5 ? -1 : 1) : Math.sign(barrier.x)) * (4.6 + Math.random() * 2);
    barrier.vy = 7.2 + Math.random() * 2;
    barrier.vz = 0;
    barrier.spin = (Math.random() < 0.5 ? -1 : 1) * (6 + Math.random() * 3);
    barrier.rollSpin = (Math.random() * 2 - 1) * 4.2;
    barrier.root.userData.shadow.visible = false;

    let points = this.scoring.addSmash(barrier.type, this.nitro.active);
    if (chainHits > 1) points += this.scoring.addBonus(CHAIN_RULES.bonusPerLink * (chainHits - 1));
    if (this.rogue.enabled && chainHits > 1 && this.rogue.level('jackpot')) {
      this.rogue.wallet += this.rogue.level('jackpot') * 2;
      points += this.scoring.addBonus(10 * this.rogue.level('jackpot'));
    }
    if (this.rogue.enabled && this.nitro.active && this.rogue.hasSynergy('goldRush')) {
      this.rogue.wallet += 2;
      points += this.scoring.addBonus(20);
    }
    if (this.rogue.enabled && this.equipment === 'salvageClaw') this.rogue.wallet += 1;
    this.updateObjective('smashes', this.scoring.smashed);
    this.hud.bumpScore();
    const label = chainHits > 1 ? `CHAIN ×${chainHits}` : moving && barrier.type === 'fuel' ? 'FUEL BLAST' : 'SMASH';
    this.hud.scorePop(chainHits > 1 ? `${label} +${points}` : `+${points}`, 'gold');
    if (chainHits === 1) {
      this.hud.burst('smash');
      this.hud.flashEdge('gold');
      this.hud.toast(`${label} +${points}`, 'gold');
    }
    this.sfx.smash(chainHits);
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
    this.state = 'paused';
    this.cancelTouch();
    this.setSteer(0);
    this.haptics.cancel();
    if (reason === 'interruption') this.steering.velocity = 0;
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
    this.sfx.setEngine(this.speed / WORLD.maxSpeed, true);
    this.sfx.startMusic();
    const intensity = Math.min(1, (this.style.rankIndex / 3) * 0.8 + this.style.progress * 0.2);
    this.sfx.updateMusic(intensity, this.nitro.active);
  }

  crash(barrier) {
    if (this.state !== 'playing') return;
    this.state = 'over';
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
    if (barrier.root?.userData?.shadow) barrier.root.userData.shadow.visible = false;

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
    saveRaidBest(score);
    this.appendFinalSample(score);
    this.bestProfile = { score, samples: this.runSamples.slice() };
    saveRaidBestRun(this.bestProfile);
    return true;
  }

  finishRun() {
    if (this.runFinished) return;
    this.runFinished = true;
    const finalScore = Math.floor(this.scoring.score);
    const previousBest = this.best;
    let isNewBest = false;
    let dailyInfo = null;
    if (this.dailyRun) dailyInfo = this.daily.recordDailyScore(finalScore, this.dailyRunDate);
    else isNewBest = this.recordBest(finalScore);
    const goalsCompleted = this.recordRunGoals(finalScore);
    const unlocks = [...this.runRewardUnlocks, ...this.recordLifetimeRun()];

    const medalContract = this.dailyRun ? 'standard' : this.activeContract;
    const medal = medalForScore(finalScore, medalContract);
    let newMedal = false;
    if (!this.dailyRun) {
      const previousMedal = this.profile.medals.raid[medalContract] || 'none';
      if (medal.index > MEDAL_ORDER.indexOf(previousMedal)) {
        this.profile.medals.raid[medalContract] = medal.tier;
        saveProfile(this.profile);
        newMedal = true;
      }
    }

    const highlights = [];
    let streakInfo = null;
    if (this.dailyRun) {
      streakInfo = this.daily.recordDailyRun(this.dailyRunDate);
      if (streakInfo.reward > 0) this.garage.deposit(streakInfo.reward);
    }
    const earned = this.rogue.bank(this.garage) + (streakInfo?.reward ?? 0);
    if (this.dailyRun) {
      if (dailyInfo.expired) highlights.push('DAILY CHALLENGE ENDED');
      else if (dailyInfo.isNewBest) highlights.push('NEW DAILY BEST');
      else if (dailyInfo.previous > finalScore) highlights.push(`${dailyInfo.previous - finalScore} points from today's best`);
      if (!dailyInfo.expired) highlights.push(`Today's best ${this.daily.bestScore}`);
      if (streakInfo?.increased) highlights.push(`DAILY STREAK · DAY ${streakInfo.streak}`);
      if (streakInfo?.reward > 0) highlights.push(`STREAK REWARD · +${streakInfo.reward} COINS`);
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
      rogue: this.rogue.enabled ? this.rogue : null,
      garageEarned: earned,
      garage: this.garage,
    });
    this.hud.setBest(this.best);
  }

  updateCar(dt) {
    const steering = this.steering;
    steering.traction = this.env?.slipTime > 0 ? 0.42 : 1;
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
    this.updateWheels(dt, steering.yaw / WORLD.maxYaw);

    const boosting = this.nitro.active;
    const glow = this.car.userData.underglow;
    const phasing = this.rogue.enabled && this.rogue.phaseTimer > 0;
    glow.material.color.setHex(phasing ? 0xb69aff : 0x2fe6d4);
    glow.material.opacity = phasing ? 0.72 : boosting ? 0.4 + Math.sin(this.time * 22) * 0.06 : 0.22;
    glow.scale.set(boosting ? 4.0 : 3.5, 1, boosting ? 6.0 : 5.4);
    const exhaustIntensity = boosting ? this.nitro.fx : this.nitro.fx * this.nitro.fx;
    updateBoostExhaust(this.car, exhaustIntensity, this.time);
  }

  updateWheels(dt, steer = 0) {
    const wheels = this.car?.userData?.wheels;
    if (!wheels) return;
    const target = clamp(steer, -1, 1) * 0.16;
    for (const wheel of wheels) {
      wheel.spin.rotation.x -= dt * 8.5;
      if (wheel.front) wheel.steer.rotation.y = damp(wheel.steer.rotation.y, target, 12, dt);
    }
  }

  triggerJump(temporary = false) {
    this.jumpTime = WORLD.jumpDuration;
    if (!temporary) {
      this.scoring.smashed += 3;
      this.updateObjective('smashes', this.scoring.smashed);
    }
    const bonus = this.scoring.addBonus(temporary ? 55 : WORLD.rampBonus);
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
      ramp.root.position.set(ramp.x, 0, ramp.z);
      if (hazards && !ramp.triggered && ramp.prevZ < 0 && ramp.z >= 0) {
        ramp.triggered = true;
        if (!ramp.temporary || (Math.abs(this.steering.x - ramp.x) < WORLD.laneRampWidth * 0.4 && this.jumpTime <= 0)) {
          this.triggerJump(ramp.temporary);
        }
      }
      if (ramp.z > WORLD.despawnZ) this.deactivateRamp(ramp);
    }
  }

  createEnvironmentState() {
    return {
      slipTime: 0,
      hazardAt: 260,
      nextTankTravel: 140,
      hazardCount: 0,
      tankSide: 1,
      ice: [0, 1].map(() => ({ active: false, lane: 1, z: 0, used: false })),
      geysers: [0, 1].map(() => ({
        active: false, lane: 1, z: 0, armed: false, fuse: 0, erupt: 0, erupting: false, hit: false,
      })),
      debris: { active: false, lane: 1, timer: 0 },
      tanks: [0, 1, 2].map(() => ({ active: false, x: 0, z: 0, reacted: false })),
    };
  }

  resetEnvironment() {
    const env = this.env;
    if (!env) return;
    env.slipTime = 0;
    env.hazardAt = 260;
    env.nextTankTravel = 140;
    env.hazardCount = 0;
    env.tankSide = 1;
    for (const zone of env.ice) { zone.active = false; zone.z = 0; zone.used = false; }
    for (const zone of env.geysers) {
      zone.active = false; zone.z = 0; zone.armed = false; zone.fuse = 0;
      zone.erupt = 0; zone.erupting = false; zone.hit = false;
    }
    env.debris.active = false;
    env.debris.timer = 0;
    for (const tank of env.tanks) { tank.active = false; tank.reacted = false; tank.z = 0; }
    this.envFx?.update({});
    if (this.steering) this.steering.traction = 1;
  }

  triggerReactiveTank(tank) {
    this.chainBlast.trigger(tank.x, tank.z);
    this.scene.addShake(0.35);
    this.sfx.tank();
    const laneIndex = tank.x < 0 ? 0 : 2;
    let smashed = 0;
    for (const barrier of this.barriers) {
      if (!barrier.active || barrier.hit || barrier.ghost || barrier.passed) continue;
      if (Math.abs(barrier.z - tank.z) > 11) continue;
      if (Math.abs((barrier.homeX ?? barrier.x) - WORLD.lanes[laneIndex]) > 1.3) continue;
      if (barrier.health > 0) this.damageRaider(barrier);
      else this.chains.strike(barrier, tank.x < 0 ? 1 : -1);
      smashed += 1;
    }
    const bonus = this.scoring.addBonus(45 + Math.min(3, smashed) * 25);
    if (this.rogue.enabled) this.rogue.wallet += 2;
    this.hud.toast('ROADSIDE TANK · BLAST', 'gold');
    this.hud.scorePop(`BLAST +${bonus}`, 'gold');
    this.hud.bumpScore();
    this.hud.flashEdge('gold');
  }

  updateEnvironment(dt, dx) {
    const env = this.env;
    if (!env || this.dailyRun) {
      if (env?.slipTime > 0) env.slipTime = Math.max(0, env.slipTime - dt);
      this.envFx?.update({});
      return;
    }
    if (env.slipTime > 0) env.slipTime = Math.max(0, env.slipTime - dt);
    const laneX = (lane) => WORLD.lanes[lane];

    if (this.travel >= env.hazardAt) {
      const biome = BIOMES[this.biomeId];
      const lane = env.hazardCount % WORLD.lanes.length;
      env.hazardCount += 1;
      if (biome.hazard === 'ice') {
        const zone = env.ice.find((item) => !item.active);
        if (zone) { zone.active = true; zone.lane = lane; zone.z = -108; zone.used = false; }
      } else if (biome.hazard === 'geyser') {
        const zone = env.geysers.find((item) => !item.active);
        if (zone) {
          zone.active = true; zone.lane = lane; zone.z = -76; zone.armed = false;
          zone.fuse = 0; zone.erupt = 0; zone.erupting = false; zone.hit = false;
        }
      } else {
        env.debris.active = true;
        env.debris.lane = lane;
        env.debris.timer = 0.95;
        this.hud.toast('FALLING DEBRIS · DODGE', 'gold');
      }
      env.hazardAt = this.travel + 330;
    }

    const rings = [];
    const ice = [];
    const eruptions = [];
    for (const zone of env.ice) {
      if (!zone.active) continue;
      zone.z += dx;
      if (zone.z > WORLD.despawnZ + 6) { zone.active = false; continue; }
      if (!zone.used && Math.abs(zone.z) < 4.2 && Math.abs(this.steering.x - laneX(zone.lane)) < 1.15) {
        zone.used = true;
        env.slipTime = 1.2;
        this.sfx.ice();
        this.hud.toast('BLACK ICE · LOW GRIP', 'teal');
        this.hud.flashEdge('teal');
      }
      ice.push(zone);
    }

    for (const zone of env.geysers) {
      if (!zone.active) continue;
      zone.z += dx;
      if (zone.z > 24) { zone.active = false; continue; }
      if (!zone.armed && zone.z > -34) { zone.armed = true; zone.fuse = 0.72; }
      if (zone.armed && !zone.erupting) {
        zone.fuse -= dt;
        if (zone.fuse <= 0) {
          zone.erupting = true;
          zone.erupt = 0.55;
          this.sfx.geyser();
          this.chainBlast.trigger(laneX(zone.lane), zone.z);
          this.scene.addShake(0.22);
        }
      }
      if (zone.erupting) {
        zone.erupt = Math.max(0, zone.erupt - dt);
        if (!zone.hit && Math.abs(zone.z) < 6.5 && Math.abs(this.steering.x - laneX(zone.lane)) < 1.25) {
          zone.hit = true;
          if (this.phasingActive() || this.jumpTime > 0) {
            this.hud.scorePop(this.jumpTime > 0 ? 'JUMP' : 'PHASE', 'teal');
          } else if (this.rogue.consumeArmor()) {
            this.hud.toast('ARMOUR SAVED YOU', 'teal');
            this.hud.flashEdge('teal');
          } else {
            this.crash({ root: null, x: laneX(zone.lane), z: zone.z, type: 'geyser' });
          }
        }
        rings.push({ x: laneX(zone.lane), z: zone.z, color: 0xff5a2c, size: 1.35 });
        if (zone.erupt > 0) eruptions.push({ x: laneX(zone.lane), z: zone.z, size: 0.9 + Math.sin(this.time * 28) * 0.1 });
        if (zone.erupt <= 0) { zone.active = false; zone.erupting = false; }
      } else if (zone.active) {
        rings.push({ x: laneX(zone.lane), z: zone.z, color: 0xffb15c, size: 0.85 + Math.sin(this.time * 9) * 0.08 });
      }
    }

    if (env.debris.active) {
      env.debris.timer -= dt;
      rings.push({ x: laneX(env.debris.lane), z: -28, color: 0xffb15c, size: 0.95 + Math.sin(this.time * 12) * 0.12 });
      if (env.debris.timer <= 0) {
        env.debris.active = false;
        const debris = this.spawnBarrier(env.debris.lane, -28, 'debris');
        if (debris) {
          debris.drop = 0.42;
          debris.root.userData.shadow.visible = false;
        }
        this.scene.addShake(0.25);
        this.sfx.debris();
      }
    }

    for (const tank of env.tanks) {
      if (!tank.active) continue;
      tank.z += dx;
      if (tank.z > WORLD.despawnZ + 4) { tank.active = false; continue; }
      let boom = this.nitro.active && tank.z > -8 && tank.z < 3.5;
      if (!boom) {
        for (const effect of this.chainBlast.effects) {
          if (!effect.mesh.visible) continue;
          if (Math.abs(effect.mesh.position.z - tank.z) < 7 && Math.abs(effect.mesh.position.x - tank.x) < 8) {
            boom = true;
            break;
          }
        }
      }
      if (boom) {
        tank.active = false;
        tank.reacted = true;
        this.triggerReactiveTank(tank);
      }
    }
    if (this.travel >= env.nextTankTravel) {
      const tank = env.tanks.find((item) => !item.active);
      if (tank) {
        env.tankSide *= -1;
        tank.active = true;
        tank.reacted = false;
        tank.z = -106;
        tank.x = env.tankSide * (WORLD.shoulderOuterX + 0.7);
        env.nextTankTravel = this.travel + 95;
      }
    }

    this.envFx.update({ rings, ice, eruptions, tanks: env.tanks.filter((tank) => tank.active) });
  }

  updateBarriers(dt, dx, hazards) {
    let crashed = false;
    const carX = this.steering.x;

    for (const barrier of this.barriers) {
      if (!barrier.active) continue;
      barrier.prevZ = barrier.z;

      if (barrier.hit) {
        if (barrier.hitKind === 'chain') continue;
        barrier.tumbleAge += dt;
        barrier.root.rotation.x += barrier.spin * dt;
        barrier.root.rotation.z += barrier.rollSpin * dt;

        if (barrier.hitKind === 'smash') {
          barrier.z += dx + barrier.vz * dt;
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

      if (hazards && this.rogue.enabled && barrier.type === 'pursuer' && !barrier.ghost && updatePursuer(barrier, this.barriers, dt, carX)) {
        barrier.root.position.set(barrier.x, 0, barrier.z);
        if (barrier.z > WORLD.despawnZ) this.deactivateBarrier(barrier);
        continue;
      }
      if (this.rogue.enabled && !barrier.ghost && !barrier.passed) {
        if (barrier.type === 'weaver') updateWeaver(barrier, dt);
        else if (barrier.type === 'seeker') updateSeeker(barrier, dt, carX);
        else if (barrier.type === 'ravager') updateRavager(barrier, dt, carX);
      }
      const bossMove = this.rogue.enabled && isBossType(barrier.type) && !barrier.passed
        ? BOSS_INFO[barrier.type].moveScale : 1;
      barrier.z += dx * bossMove;
      if (this.rogue.enabled && barrier.type === 'tyre' && !barrier.passed) {
        barrier.x = barrier.homeX + Math.sin(this.time * 3 + barrier.generation) * 0.24;
        barrier.root.rotation.z = Math.sin(this.time * 3 + barrier.generation) * 0.12;
      }
      if (barrier.drop > 0) {
        barrier.drop = Math.max(0, barrier.drop - dt);
        const fall = barrier.drop / 0.42;
        barrier.y = fall * fall * 10;
        barrier.root.userData.shadow.visible = false;
        if (barrier.drop <= 0) {
          barrier.y = 0;
          barrier.root.userData.shadow.visible = true;
        }
      }
      barrier.root.position.set(barrier.x, barrier.y, barrier.z);

      if (hazards && !crashed) {
        if (barrier.ghost) {
          if (this.jumpTime > 0 && barrier.z > WORLD.carFrontZ) this.flingBarrier(barrier);
        } else {
          if (!barrier.threat && barrierThreatensCar(barrier, carX, this.speed)) barrier.threat = true;
          if (barrierOverlapsCar(barrier, carX)) {
            if (this.phasingActive()) {
              barrier.passed = true;
              barrier.ghost = true;
              this.hud.scorePop('PHASE', 'teal');
              continue;
            }
            if (this.rogue.consumeArmor()) {
              this.smashBarrier(barrier);
              this.hud.toast('ARMOUR SAVED YOU', 'teal');
              continue;
            }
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
        (this.nitro.active || this.perks.magnetActive || (this.rogue.enabled && this.rogue.vehicle === 'magnet')) &&
        coin.z > -13 &&
        coin.z < 3.2 &&
        Math.abs(coin.x - carX) < this.rogue.magnetRange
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
      round.z -= WORLD.roundSpeed * (round.speedMult ?? 1) * dt;
      round.age += dt;
      const launchBlend = Math.min(1, round.age / 0.12);
      const visualX = round.originX + (round.x - round.originX) * launchBlend;
      const visualY = round.originY + (WORLD.roundHeight - round.originY) * launchBlend;
      const visualZ = round.z + round.originZOffset * (1 - launchBlend);
      round.root.position.set(visualX, visualY, visualZ);
      round.root.rotation.z = round.age * 9;

      if (hazards) {
        let hit = null;
        for (const barrier of this.barriers) {
          if (!barrier.active || barrier.hit) continue;
          if (roundHitsBarrier(round, barrier) && (!hit || barrier.z > hit.z)) hit = barrier;
        }
        if (hit) {
          if (hit.health > 0) {
            const damage = WEAPONS[this.weapon]?.damage ?? 1;
            for (let shot = 0; shot < damage && hit.active && !hit.hit && hit.health > 0; shot += 1) {
              this.damageRaider(hit);
            }
          } else if (this.dailyRun || hit.ghost || hit.passed) this.smashBarrier(hit);
          else this.chains.strike(hit, round.direction);
          const bounce = this.rogue.enabled
            ? this.rogue.level('ricochet')
              + (this.rogue.hasSynergy('trickShot') ? 1 : 0)
              + (this.rogue.hasSynergy('wraithRounds') && this.rogue.phaseTimer > 0 ? 1 : 0)
            : 0;
          if (bounce > round.ricochets) {
            const target = this.ricochetTarget(hit);
            if (target) {
              if (this.rogue.enabled && this.rogue.hasSynergy('trickShot')) {
                this.rogue.wallet += 2;
                const bonus = this.scoring.addBonus(15);
                this.hud.scorePop(`TRICK +${bonus}`, 'teal');
              }
              this.launchRound(round, target.homeX, hit.z + 1, round.ricochets + 1, hit.x);
              continue;
            }
          }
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
    const contract = CONTRACTS[this.activeContract];
    this.hud.update({
      score: Math.floor(this.scoring.score),
      multiplier: this.scoring.multiplier,
      maxMultiplier: WORLD.maxMultiplier,
      streakProgress: this.scoring.streakProgress,
      streak: this.scoring.coinStreak,
      shield: this.scoring.shieldCharges,
      styleRank: this.style.rankId,
      styleProgress: this.style.progress,
      contractName: contract.id !== 'standard' ? contract.name : null,
      contractTone: contract.tone,
      bestDelta: this.bestDelta,
      nitroCharges: this.nitro.charges,
      boosting: this.nitro.active,
      boostCooldown: this.nitro.cooldown,
      ammo: this.ammo,
      ammoMax: WORLD.ammoMagazine,
      freeAmmo: this.freeAmmoActive(),
      speedKmh: this.speed * WORLD.kmhPerUnit,
    });
    if (!this.rogue.enabled) this.hud.updatePerks(this.perks);
    this.hud.updateRaid(this.rogue, this.runTime, this.barriers, this.autoFire);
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

    this.car.position.set(steering.x, Math.sin(this.time * 3) * 0.012, this.scene.titleCarZ ?? WORLD.titleCarZ);
    this.car.rotation.set(0, steering.yaw, steering.roll);
    this.car.userData.underglow.material.opacity = 0.2 + Math.sin(this.time * 2.2) * 0.03;
    this.updateWheels(dt, steering.yaw / 0.07);

    this.scene.update(dt, { speed, travel: this.travel, boost: 0, focus: steering.x });
  }

  updatePlaying(dt) {
    this.runTime += dt;
    if (this.rogue.advance(dt, this.runTime)) {
      this.openDraft();
      return;
    }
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
    if (nitroEvents.ended) this.sfx.boostEnd();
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
    if (this.nextWaveTravel <= 0 && !this.rogue.bossActive) {
      const spawnTravel = this.dailyRun ? Number((this.travel + this.nextWaveTravel).toFixed(6)) : this.travel;
      const waveDifficulty = this.dailyRun ? clamp(spawnTravel / WORLD.difficultyTravel, 0, 1) : difficulty;
      const offset = this.dailyRun ? this.travel - spawnTravel - dx : 0;
      const gap = this.spawnWave(waveDifficulty, spawnTravel, offset);
      this.nextWaveTravel = this.rogue.enabled ? gap : this.nextWaveTravel + gap;
    }

    this.updateCar(dt);
    if (this.rogue.enabled) {
      advanceBossAttack(this.rogue, this.barriers, dt, this.steering.laneIndex(), (lane, z, kind) => this.spawnBarrier(lane, z, kind));
      this.updateRaidCombat();
    }
    this.updateRamps(dt, dx, true);
    let crashed = this.updateBarriers(dt, dx, true);
    if (this.state === 'playing') this.updateEnvironment(dt, dx);
    if (this.state !== 'playing') crashed = true;
    this.chains.advance(dt, dx, !crashed);
    this.chainBlast.update(dt, dx);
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
    if (this.state === 'playing' && this.rogue.enabled && this.rogue.finalBoss && this.runTime >= RAID_SECONDS) this.completeRaid();
  }

  updateOver(dt) {
    if (this.rogue.victory) return;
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
    this.chains.advance(dt, dx, false);
    this.chainBlast.update(dt, dx);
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
    if (this.state === 'paused' || this.state === 'draft' || titleMenu) {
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
    else if (this.state === 'playing') this.updatePlaying(dt);
    else if (this.state === 'over') this.updateOver(dt);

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
