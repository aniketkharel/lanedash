import { OBSTACLES, WORLD } from '../core/config.js';
import { lerp, shuffled } from '../core/utils.js';
import { PERK_RULES } from './perks.js';

const FREE_OPTIONS = {
  1: [
    [0, 1],
    [1, 2],
    [0, 2],
  ],
  2: [[0], [1], [2]],
};

const SET_PIECE_GAPS = {
  coinRush: 52,
  slalom: 58,
  ramp: 58,
  gauntlet: 62,
  coinGate: 56,
  zigzag: 64,
  shortcut: 68,
  stunt: 70,
  precisionGate: 64,
  sweeper: 76,
};

export class WaveDirector {
  constructor(rng = Math.random, { fixedPickups = false, chainReactions = false } = {}) {
    this.rng = rng;
    this.fixedPickups = fixedPickups;
    this.chainReactions = chainReactions;
    this.reset();
  }

  reset() {
    this.wavesSpawned = 0;
    this.lastAmmoWave = 0;
    this.lastNitroWave = 0;
    this.lastFreeLanes = [WORLD.startLane];
    this.lastCoinLane = WORLD.startLane;
    this.prevBlocked = [];
    this.lastBlockCount = 0;
    this.lastGap = 32;
  }

  waveGap(difficulty) {
    return (
      lerp(WORLD.waveGapStart, WORLD.waveGapEnd, difficulty) +
      (this.rng() * 2 - 1) * WORLD.waveGapJitter
    );
  }

  barrierKind(lane, freeLanes, coinLane, difficulty) {
    const adjacent = freeLanes.filter((freeLane) => Math.abs(freeLane - lane) === 1);
    const target = adjacent.includes(coinLane) ? coinLane : adjacent[0];
    const choices = Object.entries(OBSTACLES)
      .filter(([type, rule]) => difficulty >= rule.unlock && (type !== 'chevron' || target !== undefined))
      .filter(([type]) => this.chainReactions || !['cargo', 'tyre', 'fuel'].includes(type))
      .map(([type, rule]) => ({ type, weight: lerp(rule.weightStart, rule.weightEnd, difficulty) }));
    let roll = this.rng() * choices.reduce((total, choice) => total + choice.weight, 0);
    for (const { type, weight } of choices) {
      roll -= weight;
      if (roll < 0) return type === 'chevron' ? (target < lane ? 'left' : 'right') : type;
    }
    return 'cone';
  }

  createGreedCoins(free, coinLane, centerZ) {
    const candidates = this.prevBlocked.filter((lane) => free.includes(lane) && lane !== coinLane);
    if (candidates.length === 0 || this.rng() >= WORLD.greedChance) return [];
    const lane = candidates[Math.floor(this.rng() * candidates.length)];
    const startZ = centerZ + Math.max(9, this.lastGap * 0.5);
    return Array.from({ length: WORLD.greedCount }, (_, index) => ({
      lane,
      z: startZ + index * WORLD.greedSpacing,
    }));
  }

  createWave({ difficulty, score, coinStreak }) {
    this.wavesSpawned += 1;

    const breather = this.lastBlockCount === 2;
    const twoChance = lerp(WORLD.twoBlockChanceStart, WORLD.twoBlockChanceEnd, difficulty);
    const chainRow = this.chainReactions && !breather && this.wavesSpawned >= 5 && this.wavesSpawned % 5 === 0;
    const preparingChain = this.chainReactions && this.wavesSpawned % 5 === 4;
    const blockCount = breather || preparingChain ? 1 : chainRow || this.rng() < twoChance ? 2 : 1;
    const freeOptions = FREE_OPTIONS[blockCount];
    const reachable = freeOptions.filter((option) =>
      this.lastFreeLanes.every((previous) => option.some((lane) => Math.abs(lane - previous) <= 1)),
    );
    const adjacentSetup = chainRow ? reachable.filter((option) => option[0] !== 1) : [];
    const preparation = preparingChain
      ? reachable.filter((option) => option.includes(1))
      : [];
    const options = adjacentSetup.length ? adjacentSetup : preparation.length ? preparation : reachable;
    const free = options[Math.floor(this.rng() * options.length)];
    const blocked = shuffled(
      [0, 1, 2].filter((lane) => !free.includes(lane)),
      this.rng,
    );
    const centerZ = WORLD.spawnZ + (this.rng() * 2 - 1) * 1.4;
    const barriers = blocked.map((lane) => ({
      lane,
      z: centerZ + (blockCount === 2 ? (this.rng() * 2 - 1) * 0.65 : 0),
    }));

    const reachableCoins = free.filter((lane) => Math.abs(lane - this.lastCoinLane) <= 1);
    const coinLane = reachableCoins[Math.floor(this.rng() * reachableCoins.length)];
    const otherLane = free.find((lane) => lane !== coinLane);
    const sideLane = otherLane !== undefined ? otherLane : coinLane;
    const coinCount = this.rng() < 0.55 ? WORLD.coinTrailMax : WORLD.coinTrailMin;
    const firstCoinZ = centerZ + 3.3;
    const coins = Array.from({ length: coinCount }, (_, index) => ({
      lane: coinLane,
      z: firstCoinZ - index * WORLD.coinTrailSpacing,
    }));
    const greedCoins = this.createGreedCoins(free, coinLane, centerZ);

    const hot = this.fixedPickups ? difficulty >= 0.5 : coinStreak >= WORLD.nitroHotStreak || score >= WORLD.nitroHotScore;
    const pity = this.wavesSpawned - this.lastNitroWave >= WORLD.nitroPityRows;
    const dropNitro = this.wavesSpawned === 1 || pity || this.rng() < WORLD.nitroDropChance;
    const nitro = dropNitro ? { lane: sideLane, z: centerZ - 1.9, count: hot ? 2 : 1 } : null;
    if (dropNitro) this.lastNitroWave = this.wavesSpawned;

    let ammo = null;
    const ammoInterval = Math.round(lerp(WORLD.ammoRowIntervalStart, WORLD.ammoRowIntervalEnd, difficulty));
    const nextAmmoWave = this.lastAmmoWave === 0 ? WORLD.firstAmmoWave : this.lastAmmoWave + ammoInterval;
    if (this.wavesSpawned >= nextAmmoWave) {
      this.lastAmmoWave = this.wavesSpawned;
      const extraRounds = this.fixedPickups
        ? Math.floor(difficulty * (WORLD.ammoMaxRoundsPerDrop - WORLD.ammoBaseRounds + 1))
        : Math.floor(score / WORLD.ammoRoundsStep);
      const rounds = Math.min(WORLD.ammoMaxRoundsPerDrop, WORLD.ammoBaseRounds + extraRounds);
      ammo = { lane: coinLane, z: firstCoinZ + 6, count: rounds };
    }

    const kindDifficulty = breather ? Math.min(difficulty, 0.34) : difficulty;
    for (const barrier of barriers) {
      barrier.kind = this.barrierKind(barrier.lane, free, coinLane, kindDifficulty);
    }
    if (adjacentSetup.length) {
      const formations = [['cargo', 'cone'], ['tyre', 'cargo'], ['fuel', 'barricade']];
      const formation = formations[Math.floor(this.wavesSpawned / 5 - 1) % formations.length];
      barriers[0].kind = formation[0];
      barriers[1].kind = formation[1];
    }

    const gap = this.waveGap(difficulty);
    this.lastGap = gap;
    this.lastBlockCount = blockCount;
    this.lastFreeLanes = free.slice();
    this.lastCoinLane = coinLane;
    this.prevBlocked = blocked.slice();

    return {
      barriers,
      coins,
      coinGroups: [coins],
      greedCoins,
      nitro,
      ammo,
      coinLane,
      freeLanes: free,
      sideLane,
      gap,
      breather,
      ramp: null,
      setPiece: null,
    };
  }

  createSetPiece(type, difficulty = 0, { focused = false } = {}) {
    this.wavesSpawned += 1;
    const centerZ = WORLD.spawnZ;
    const gap = SET_PIECE_GAPS[type] ?? 56;
    let plan;

    if (['shortcut', 'stunt', 'precisionGate', 'sweeper'].includes(type)) {
      // All four patterns use the ordinary obstacle, coin and ramp pools.
      // The outer lanes remain available when a centre-line reward is risky.
      const coinLane = type === 'sweeper' ? 0 : 1;
      const coins = Array.from({ length: 6 }, (_, index) => ({ lane: coinLane, z: centerZ - 5 - index * 3.5 }));
      const barriers = type === 'shortcut'
        ? [{ lane: 1, z: centerZ, kind: 'barricade', shortcut: true }]
        : type === 'stunt'
          ? [{ lane: 0, z: centerZ - 8, kind: 'conePair' }, { lane: 2, z: centerZ - 16, kind: 'cone' }]
          : type === 'precisionGate'
            ? [{ lane: 0, worldX: -1.36, z: centerZ, kind: 'cargo' }, { lane: 2, worldX: 1.36, z: centerZ, kind: 'cargo' }]
            : [{ lane: 1, z: centerZ, kind: 'beatbot' }];
      const name = { shortcut: 'SHOOT TO OPEN SHORTCUT', stunt: 'STUNT RAMP', precisionGate: 'PRECISION GAP', sweeper: 'MOVING HAZARD' }[type];
      plan = {
        barriers, coins, coinGroups: [coins], greedCoins: [],
        ammo: type === 'shortcut' || type === 'sweeper' ? { lane: coinLane, z: centerZ + 30, count: 2 } : null,
        nitro: null, coinLane, freeLanes: [0, 2], sideLane: 0, gap, breather: false,
        ramp: type === 'stunt' ? { lane: 1, z: centerZ } : null,
        setPiece: { type, name },
      };
      this.lastFreeLanes = [0, 2];
      this.lastCoinLane = coinLane;
      this.prevBlocked = [1];
      this.lastBlockCount = 1;
    } else if (type === 'coinRush') {
      const coinLane = focused ? this.lastCoinLane : 1;
      const lanes = focused ? [coinLane] : [0, 1, 2];
      const count = focused ? PERK_RULES.surgeCoins : 4;
      const coinGroups = lanes.map((lane) =>
        Array.from({ length: count }, (_, index) => ({ lane, z: centerZ + 5 - index * 2.8 })),
      );
      plan = {
        barriers: [],
        coins: coinGroups[focused ? 0 : 1],
        coinGroups,
        greedCoins: [],
        nitro: focused ? null : { lane: 1, z: centerZ - 8, count: 1 },
        ammo: null,
        coinLane,
        freeLanes: focused ? [0, 1, 2] : [0, 2],
        sideLane: 0,
        gap,
        breather: false,
        ramp: null,
        setPiece: { type, name: 'COIN RUSH' },
      };
      this.lastFreeLanes = plan.freeLanes.slice();
      this.lastCoinLane = coinLane;
      this.prevBlocked = [];
      this.lastBlockCount = 0;
      if (plan.nitro) this.lastNitroWave = this.wavesSpawned;
    } else if (type === 'slalom') {
      const barriers = [
        { lane: 0, z: centerZ, kind: 'barricade' },
        { lane: 2, z: centerZ - 12, kind: 'barricade' },
        { lane: 1, z: centerZ - 24, kind: 'barricade' },
      ];
      const coins = [
        { lane: 1, z: centerZ + 4 },
        { lane: 1, z: centerZ + 0.4 },
        { lane: 1, z: centerZ - 3.2 },
        { lane: 1, z: centerZ - 6.8 },
        { lane: 1, z: centerZ - 10.4 },
        { lane: 0, z: centerZ - 17 },
        { lane: 0, z: centerZ - 20.6 },
        { lane: 0, z: centerZ - 24.2 },
        { lane: 0, z: centerZ - 27.8 },
      ];
      plan = {
        barriers,
        coins,
        coinGroups: [coins],
        greedCoins: [],
        nitro: null,
        ammo: null,
        coinLane: 0,
        freeLanes: [0, 2],
        sideLane: 2,
        gap,
        breather: false,
        ramp: null,
        setPiece: { type, name: 'SLALOM' },
      };
      this.lastFreeLanes = [0, 2];
      this.lastCoinLane = 0;
      this.prevBlocked = [1];
      this.lastBlockCount = 1;
    } else if (type === 'ramp') {
      const barriers = [0, 1, 2].map((lane) => ({ lane, z: centerZ - 9, kind: 'barricade', ghost: true }));
      const coinGroups = [0, 1, 2].map((lane) => [
        { lane, z: centerZ - 12.5 },
        { lane, z: centerZ - 16 },
      ]);
      plan = {
        barriers,
        coins: coinGroups[1],
        coinGroups,
        greedCoins: [],
        nitro: null,
        ammo: null,
        coinLane: 1,
        freeLanes: [1],
        sideLane: 1,
        gap,
        breather: false,
        ramp: { z: centerZ },
        setPiece: { type, name: 'RAMP ROW' },
      };
      this.lastFreeLanes = [1];
      this.lastCoinLane = 1;
      this.prevBlocked = [0, 1, 2];
      this.lastBlockCount = 0;
    } else if (type === 'coinGate') {
      const barriers = [
        { lane: 0, z: centerZ, kind: 'roadblock' },
        { lane: 2, z: centerZ, kind: 'roadblock' },
      ];
      const coins = [
        { lane: 1, z: centerZ + 5 },
        { lane: 1, z: centerZ + 1.4 },
        { lane: 1, z: centerZ - 2.2 },
        { lane: 1, z: centerZ - 5.8 },
        { lane: 1, z: centerZ - 9.4 },
      ];
      plan = {
        barriers,
        coins,
        coinGroups: [coins],
        greedCoins: [],
        nitro: { lane: 1, z: centerZ - 13, count: 1 },
        ammo: null,
        coinLane: 1,
        freeLanes: [1],
        sideLane: 1,
        gap,
        breather: false,
        ramp: null,
        setPiece: { type, name: 'COIN GATE' },
      };
      this.lastFreeLanes = [1];
      this.lastCoinLane = 1;
      this.prevBlocked = [0, 2];
      this.lastBlockCount = 2;
      this.lastNitroWave = this.wavesSpawned;
    } else if (type === 'zigzag') {
      const barriers = [
        { lane: 0, z: centerZ, kind: 'barricade' },
        { lane: 1, z: centerZ - 10, kind: 'barricade' },
        { lane: 2, z: centerZ - 20, kind: 'barricade' },
        { lane: 1, z: centerZ - 30, kind: 'barricade' },
      ];
      const coins = [
        { lane: 2, z: centerZ + 4 },
        { lane: 2, z: centerZ + 0.5 },
        { lane: 2, z: centerZ - 3 },
        { lane: 2, z: centerZ - 6.5 },
        { lane: 2, z: centerZ - 10 },
        { lane: 0, z: centerZ - 15 },
        { lane: 0, z: centerZ - 18.5 },
        { lane: 0, z: centerZ - 22 },
        { lane: 0, z: centerZ - 25.5 },
        { lane: 0, z: centerZ - 29 },
        { lane: 0, z: centerZ - 32.5 },
        { lane: 0, z: centerZ - 36 },
      ];
      plan = {
        barriers,
        coins,
        coinGroups: [coins],
        greedCoins: [],
        nitro: null,
        ammo: null,
        coinLane: 0,
        freeLanes: [0, 2],
        sideLane: 2,
        gap: SET_PIECE_GAPS.zigzag,
        breather: false,
        ramp: null,
        setPiece: { type, name: 'ZIGZAG' },
      };
      this.lastFreeLanes = [0, 2];
      this.lastCoinLane = 0;
      this.prevBlocked = [1];
      this.lastBlockCount = 1;
    } else {
      const barriers = [
        { lane: 0, z: centerZ, kind: 'barricade' },
        { lane: 2, z: centerZ - 13, kind: 'barricade' },
        { lane: 1, z: centerZ - 26, kind: 'barricade' },
      ];
      const coins = [
        { lane: 1, z: centerZ + 4 },
        { lane: 1, z: centerZ + 0.5 },
        { lane: 1, z: centerZ - 3 },
        { lane: 1, z: centerZ - 6.5 },
        { lane: 1, z: centerZ - 10 },
        { lane: 0, z: centerZ - 17 },
        { lane: 0, z: centerZ - 21 },
        { lane: 0, z: centerZ - 25 },
        { lane: 0, z: centerZ - 29 },
        { lane: 0, z: centerZ - 33 },
      ];
      plan = {
        barriers,
        coins,
        coinGroups: [coins],
        greedCoins: [],
        nitro: null,
        ammo: null,
        coinLane: 0,
        freeLanes: [0, 2],
        sideLane: 2,
        gap: SET_PIECE_GAPS.gauntlet,
        breather: false,
        ramp: null,
        setPiece: { type: 'gauntlet', name: 'GAUNTLET' },
      };
      this.lastFreeLanes = [0, 2];
      this.lastCoinLane = 0;
      this.prevBlocked = [1];
      this.lastBlockCount = 1;
    }

    this.lastGap = plan.gap;
    return plan;
  }
}
