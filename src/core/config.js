export const VIEW = {
  aspect: 2 / 3,
  horizon: 0.335,
  baseFov: 52,
  baseDz: 14.0,
  camY: 6.2,
  near: 0.1,
  far: 420,
  maxDpr: 2,
};

VIEW.baseTanHalfH = Math.tan((VIEW.baseFov * Math.PI) / 360) * VIEW.aspect;

export function horizonForAspect(aspect) {
  if (aspect >= VIEW.aspect) {
    return VIEW.horizon - Math.min(0.04, ((aspect - VIEW.aspect) / 0.25) * 0.04);
  }
  return Math.min(0.38, VIEW.horizon + (VIEW.aspect - aspect) * 0.22);
}

const CAR_SCALE = 0.88;
const LANE_WIDTH = 2.6;

export const TOUCH_STEERING = {
  gentle: { laneDrag: 0.19, description: 'More thumb movement for finer control.' },
  balanced: { laneDrag: 0.125, description: 'Comfortable, responsive steering.' },
  quick: { laneDrag: 0.085, description: 'Short thumb movements for rapid dodges.' },
};

export const WORLD = {
  lanes: [-LANE_WIDTH, 0, LANE_WIDTH],
  laneStep: LANE_WIDTH,
  startLane: 1,
  laneDividers: [-LANE_WIDTH / 2, LANE_WIDTH / 2],
  roadHalf: 4.05,
  edgeLineX: LANE_WIDTH * 1.5,
  guardX: 4.42,
  carMaxX: LANE_WIDTH + 0.26,
  lateralSpeed: 8.2,
  lateralAccel: 13,
  lateralBrake: 16,
  touchLateralSpeed: 12,
  touchFollowRate: 22,
  steerRoll: 0.032,
  steerYaw: 0.02,
  maxRoll: 0.26,
  maxYaw: 0.16,
  steerLeanRate: 13,

  spawnZ: -118,
  despawnZ: 11,
  carScale: CAR_SCALE,
  carFrontZ: -2.16 * CAR_SCALE + 0.06,
  carRearZ: 2.2 * CAR_SCALE - 0.06,
  carCollisionHalfWidth: 0.97 * CAR_SCALE,
  barrierHalfDepth: 0.48,
  pickupNearZ: -1.75,
  pickupFarZ: 1.95,
  coinMissZ: 2.3,
  pickupHalfWidth: 1.32,
  pickupMagnetRange: 2.65,
  coinHeight: 0.78,
  closeCallWindowSeconds: 0.3,
  closeCallThreatPad: 0.12,
  boostScoreBonus: 1.25,
  nitroPityRows: 5,
  greedChance: 0.4,
  greedCount: 3,
  greedSpacing: 2.4,
  firstSetPieceAt: 420,
  setPieceEvery: 460,
  jumpDuration: 0.95,
  jumpHeight: 1.85,
  rampBonus: 150,
  roundStartZ: -1.95,
  roundHeight: 0.7,

  dashNearZ: 8,
  dashSpacing: 7.6,
  dashCount: 26,
  postNearZ: 8,
  postSpacing: 13.2,
  postCount: 15,

  titleSpeed: 17,
  titleCarZ: -5.2,
  baseSpeed: 26,
  maxSpeed: 47,
  speedRamp: 0.012,
  boostSpeedMult: 1.38,
  boostDuration: 3.0,
  boostCooldown: 0.9,
  kmhPerUnit: 4,

  scorePerMeter: 0.8,
  coinScore: 10,
  maxMultiplier: 5,
  coinStreakPerTier: 4,

  nitroScore: 25,
  nitroOverflowScore: 15,
  nitroMaxCharges: 3,
  startingNitro: 1,
  nitroDropChance: 0.24,
  nitroHotStreak: 8,
  nitroHotScore: 2500,

  firstAmmoWave: 3,
  ammoRowIntervalStart: 8,
  ammoRowIntervalEnd: 5,
  ammoBaseRounds: 2,
  ammoRoundsStep: 2500,
  ammoMaxRoundsPerDrop: 4,
  ammoMagazine: 6,
  roundSpeed: 78,
  roundMaxAge: 1.8,

  milestoneStep: 1000,

  firstWaveAt: 6,
  waveGapStart: 38,
  waveGapEnd: 32,
  waveGapJitter: 2.4,
  difficultyTravel: 1750,
  twoBlockChanceStart: 0.04,
  twoBlockChanceEnd: 0.48,
  coinTrailMin: 3,
  coinTrailMax: 4,
  coinTrailSpacing: 3.7,

  barrierPool: 16,
  coinPool: 44,
  nitroPool: 5,
  ammoPool: 4,
  roundPool: 3,
  rampPool: 3,
  styleMaxHistory: 720,
  crashOverlayDelay: 0.9,
  fogColor: 0x2b1638,
  fogNear: 52,
  fogFar: 158,
  streakCount: 26,
};

// Widths are world units; weights increase or decrease as the run progresses.
export const OBSTACLES = {
  cone: { width: 0.9, height: 0.72, depth: 0.9, unlock: 0, weightStart: 65, weightEnd: 12, pass: 3, closeCall: 10, smash: 15 },
  chevron: { width: 1.7, height: 0.72, depth: 0.55, unlock: 0, weightStart: 25, weightEnd: 20, pass: 5, closeCall: 15, smash: 25 },
  barricade: { width: 1.9, height: 1.08, depth: 0.95, unlock: 0, weightStart: 10, weightEnd: 30, pass: 7, closeCall: 20, smash: 35 },
  conePair: { width: 1.75, height: 0.72, depth: 0.9, unlock: 0.22, weightStart: 0, weightEnd: 22, pass: 6, closeCall: 18, smash: 30 },
  roadblock: { width: 2.08, height: 0.84, depth: 0.8, unlock: 0.52, weightStart: 0, weightEnd: 25, pass: 10, closeCall: 30, smash: 50 },
  cargo: { width: 1.5, height: 0.98, depth: 1.18, unlock: 0.08, weightStart: 7, weightEnd: 10, pass: 6, closeCall: 18, smash: 30 },
  tyre: { width: 0.95, height: 0.95, depth: 0.48, unlock: 0.16, weightStart: 5, weightEnd: 9, pass: 4, closeCall: 14, smash: 20 },
  fuel: { width: 0.88, height: 1.04, depth: 0.88, unlock: 0.24, weightStart: 4, weightEnd: 9, pass: 6, closeCall: 20, smash: 35 },
};

export const STYLE = {
  decayDelay: 3.2,
  decayRate: 4.5,
  decayHysteresis: 8,
  max: 160,
  gains: {
    coin: 2.5,
    coinTier: 8,
    closeCall: 20,
    smash: 24,
    nitro: 10,
    boost: 8,
    ammo: 6,
    milestone: 8,
    jump: 18,
  },
  ranks: [
    { id: 'C', at: 0, bonus: 0 },
    { id: 'B', at: 30, bonus: 120 },
    { id: 'A', at: 70, bonus: 300 },
    { id: 'S', at: 120, bonus: 600 },
  ],
};

export const CONTRACTS = {
  standard: {
    id: 'standard', name: 'STANDARD', tone: 'teal',
    desc: 'No modifier. Pure run.',
  },
  highStakes: {
    id: 'highStakes', name: 'HIGH STAKES', tone: 'gold',
    desc: 'Endless: 12% faster pace, coins worth +50%.',
    speedMult: 1.12, coinValueMult: 1.5,
  },
  noRest: {
    id: 'noRest', name: 'NO REST', tone: 'teal',
    desc: 'Endless: no nitro cooldown, 28% shorter boost, +10% score.',
    cooldownMult: 0, durationMult: 0.72, scoreMult: 1.1,
  },
};

export const CONTRACT_ORDER = ['standard', 'highStakes', 'noRest'];

export const COLORS = {
  body: 0x55d7ee,
  bodyTop: 0x6ae2f4,
  glass: 0x161b26,
  rearPanel: 0x111722,
  bumper: 0x1c2332,
  tail: 0xff4c5d,
  tailEmissive: 0xff2238,
  tailHot: 0xffc0b6,
  headlight: 0xfff0bd,
  tire: 0x0a0d13,
  hub: 0x9ba8bf,
  chrome: 0xa8b4c8,
  barrierRed: 0xed1427,
  barrierBlue: 0x103aed,
  barrierOrange: 0xff5914,
  barrierWhite: 0xfffaf0,
  barrierDark: 0x202638,
  barrierSteel: 0x49536b,
  coneOrange: 0xff5a18,
  coin: 0xffb300,
  coinInner: 0xfff06a,
  coinHighlight: 0xfffbe6,
  coinEmissive: 0x6f3c00,
  coinInnerEmissive: 0xa06a00,
  nitroBody: 0x39c5ff,
  nitroEmissive: 0x0a5878,
  brass: 0xffd570,
  olive: 0xa5cf68,
  ammoEmissive: 0x405b1c,
  tracer: 0xfff2b0,
  tracerGlow: 0xffd35c,
  teal: 0x3af2d8,
  pink: 0xff5f9e,
  gold: 0xffd35c,
  guard: 0x101624,
};

export const CAR_PAINTS = {
  cyan: { name: 'Ion Blue', body: COLORS.body, roof: COLORS.bodyTop },
  coral: { name: 'Sunset', body: 0xff716b, roof: 0xff9a88 },
  violet: { name: 'Ultraviolet', body: 0x9d83f5, roof: 0xc0a6ff },
  gold: { name: 'Golden Hour', body: 0xe8ad47, roof: 0xffce75 },
  mint: { name: 'Mint', body: 0x4fd6a4, roof: 0x8bf0c6, unlock: { stat: 'closeCalls', target: 10, label: 'Land 10 close calls' } },
  ember: { name: 'Ember', body: 0xf0653f, roof: 0xff9a6b, unlock: { stat: 'boostsUsed', target: 10, label: 'Use 10 nitro boosts' } },
  midnight: { name: 'Midnight', body: 0x3c4f86, roof: 0x7a9bea, unlock: { stat: 'bestStyleRank', target: 2, label: 'Reach Style rank A' } },
  chrome: { name: 'Chrome', body: 0xb9c7d9, roof: 0xeaf1fa, unlock: { stat: 'smashed', target: 25, label: 'Smash 25 barriers' } },
  aurora: { name: 'Aurora', body: 0x20b8bd, roof: 0xf2a1e8, unlock: { stat: 'objectivesCompleted', target: 5, label: 'Complete 5 run goals' } },
  overdrive: { name: 'Overdrive', body: 0xf0b33b, roof: 0xfff0bd, unlock: { stat: 'masteryRuns', target: 1, label: 'Unlock all six perks in one run' } },
};
