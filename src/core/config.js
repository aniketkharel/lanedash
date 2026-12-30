export const VIEW = {
  aspect: 2 / 3,
  horizon: 0.335,
  baseFov: 55,
  baseDz: 15.2,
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

const CAR_SCALE = 0.78;
const LANE_WIDTH = 3.2;
const LANE_SPEED_SCALE = LANE_WIDTH / 2.6;

export const VEHICLE_MODELS = {
  buggy: { label: 'Car', icon: 'car', description: 'Extra destruction chains.' },
  quad: { label: 'Quad', icon: 'quad', description: 'Longer jumps and landing bonuses.' },
  bike: { label: 'Bike', icon: 'bike', description: 'Agile steering and close-call bonuses.' },
};

export const GRAPHICS_QUALITY = {
  performance: { label: 'Performance', maxDpr: 1.5, outlineDistance: 30, coinOutlineDistance: 20, fullLighting: false, description: 'Lighter rendering for smoother play.' },
  balanced: { label: 'Balanced', maxDpr: 2, outlineDistance: 65, coinOutlineDistance: 40, fullLighting: true, description: 'Sharp visuals with efficient detail.' },
  high: { label: 'High', maxDpr: 3, outlineDistance: Infinity, coinOutlineDistance: Infinity, fullLighting: true, description: 'Finest detail for powerful devices.' },
};

export const TOUCH_STEERING = {
  gentle: { label: 'Low', laneDrag: 0.19, minDrag: 22, description: 'Longer swipes for precise steering.' },
  balanced: { label: 'Medium', laneDrag: 0.125, minDrag: 22, description: 'A comfortable balance of speed and control.' },
  quick: { label: 'High', laneDrag: 0.085, minDrag: 22, description: 'Short swipes move the car farther.' },
  rapid: { label: 'Max', laneDrag: 0.055, minDrag: 16, description: 'Tiny thumb movements for very fast lane changes.' },
};

export function touchLanePixels(width, preset) {
  const steering = TOUCH_STEERING[preset] ?? TOUCH_STEERING.balanced;
  return Math.max(steering.minDrag, width * steering.laneDrag);
}

export const WORLD = {
  lanes: [-LANE_WIDTH, 0, LANE_WIDTH],
  laneStep: LANE_WIDTH,
  startLane: 1,
  laneDividers: [-LANE_WIDTH / 2, LANE_WIDTH / 2],
  roadHalf: LANE_WIDTH * 1.5 + 0.15,
  edgeLineX: LANE_WIDTH * 1.5,
  guardX: LANE_WIDTH * 1.5 + 0.52,
  shoulderOuterX: LANE_WIDTH * 1.5 + 1.2,
  carMaxX: LANE_WIDTH + 0.4,
  lateralSpeed: 8.2 * LANE_SPEED_SCALE,
  lateralAccel: 13,
  lateralBrake: 16,
  touchLateralSpeed: 12 * LANE_SPEED_SCALE,
  touchFollowRate: 22,
  steerRoll: 0.032 / LANE_SPEED_SCALE,
  steerYaw: 0.02 / LANE_SPEED_SCALE,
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
  pickupMagnetRange: LANE_WIDTH + 0.05,
  pickupScale: 0.92,
  coinHeight: 0.72,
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
  rampWidth: LANE_WIDTH * 3 - 0.6,
  laneRampWidth: LANE_WIDTH - 0.44,
  roundStartZ: -2.16 * CAR_SCALE - 0.04,
  roundHeight: 0.62,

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
  pursuer: { width: 1.68, height: 1.38, depth: 3.35, unlock: Infinity, pass: 12, closeCall: 30, smash: 90 },
  truck: { width: 1.9, height: 1.64, depth: 3.9, unlock: Infinity, pass: 15, closeCall: 35, smash: 150 },
  bomber: { width: 1.88, height: 1.48, depth: 3.8, unlock: Infinity, pass: 14, closeCall: 35, smash: 130 },
  boss: { width: 2.05, height: 1.98, depth: 4.35, unlock: Infinity, pass: 20, closeCall: 45, smash: 300 },
  weaver: { width: 1.52, height: 1.24, depth: 3.2, unlock: Infinity, pass: 10, closeCall: 25, smash: 70 },
  seeker: { width: 1.72, height: 1.4, depth: 3.4, unlock: Infinity, pass: 13, closeCall: 32, smash: 100 },
  sniper: { width: 1.66, height: 1.44, depth: 3.35, unlock: Infinity, pass: 12, closeCall: 28, smash: 85 },
  ravager: { width: 1.78, height: 1.9, depth: 4.2, unlock: Infinity, pass: 22, closeCall: 48, smash: 320 },
  harbinger: { width: 2.1, height: 2.0, depth: 4.4, unlock: Infinity, pass: 21, closeCall: 46, smash: 310 },
  gacha: { width: 1.88, height: 1.65, depth: 3.9, unlock: Infinity, pass: 10, closeCall: 25, smash: 120 },
  beatbot: { width: 1.45, height: 1.25, depth: 2.25, unlock: Infinity, pass: 10, closeCall: 30, smash: 80 },
  bumper: { width: 1.45, height: 0.55, depth: 1.2, unlock: Infinity, pass: 5, closeCall: 25, smash: 30 },
  debris: { width: 1.4, height: 1.05, depth: 1.25, unlock: Infinity, pass: 6, closeCall: 15, smash: 25 },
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
    desc: 'Raid: 12% faster pace, coins worth +50%.',
    speedMult: 1.12, coinValueMult: 1.5,
  },
  noRest: {
    id: 'noRest', name: 'NO REST', tone: 'teal',
    desc: 'Raid: no nitro cooldown, 28% shorter boost, +10% score.',
    cooldownMult: 0, durationMult: 0.72, scoreMult: 1.1,
  },
};

export const CONTRACT_ORDER = ['standard', 'highStakes', 'noRest'];

export const COLORS = {
  body: 0x20bfc5,
  bodyTop: 0x48e9dc,
  glass: 0x2a3c50,
  rearPanel: 0x111722,
  bumper: 0x1c2332,
  tail: 0xff4c5d,
  tailEmissive: 0xff2238,
  tailHot: 0xffc0b6,
  headlight: 0xfff0bd,
  tire: 0x1c2632,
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
  nitroBody: 0x28bbff,
  ammoCase: 0x70f097,
  ammoDark: 0x247a59,
  ammoMark: 0xf4fff6,
  cargoMark: 0xff874d,
  tyreMark: 0xff9254,
  fuelBody: 0xe74736,
  rampLight: 0xd6b1ff,
  rampBase: 0x885de3,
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
  midnight: { name: 'Midnight', body: 0x5d76ba, roof: 0x9ab5ff, unlock: { stat: 'bestStyleRank', target: 2, label: 'Reach Style rank A' } },
  chrome: { name: 'Chrome', body: 0xb9c7d9, roof: 0xeaf1fa, unlock: { stat: 'smashed', target: 25, label: 'Smash 25 barriers' } },
  aurora: { name: 'Aurora', body: 0x20b8bd, roof: 0xf2a1e8, unlock: { stat: 'objectivesCompleted', target: 5, label: 'Complete 5 run goals' } },
  chainsteel: { name: 'Chainsteel', body: 0x798898, roof: 0xffb36a, unlock: { chassis: 'buggy', target: 12, label: 'Reach Tuned mastery with the car' } },
  jumpjade: { name: 'Jump Jade', body: 0x23a78e, roof: 0xd9fabe, unlock: { chassis: 'quad', target: 12, label: 'Reach Tuned mastery with the quad' } },
  apex: { name: 'Apex', body: 0xc75287, roof: 0xffd7a8, unlock: { chassis: 'bike', target: 12, label: 'Reach Tuned mastery with the bike' } },
  overdrive: { name: 'Overdrive', body: 0xf0b33b, roof: 0xfff0bd, unlock: { stat: 'masteryRuns', target: 1, label: 'Unlock all six perks in one run' } },
};
