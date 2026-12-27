import { RACE } from '../../core/config.js';

export const RACER_STATE_VERSION = 1;

export const RACER_ACCENTS = {
  player: '#3af2d8',
  bot_1: '#ff5f9e',
  bot_2: '#ffd35c',
  bot_3: '#a98aff',
  bot_4: '#a5cf68',
  bot_5: '#ff914d',
};

export const SLOT_ACCENTS = ['#3af2d8', '#ff5f9e', '#ffd35c', '#a98aff', '#a5cf68', '#ff914d'];

export function accentForRacer(id, slot = 0) {
  return RACER_ACCENTS[id] ?? SLOT_ACCENTS[slot % SLOT_ACCENTS.length];
}

export function createRacerState(racer) {
  return {
    id: racer.id,
    name: racer.name,
    accentColor: racer.accent,
    isPlayer: racer.isPlayer,
    slot: racer.slot,
    lane: racer.steering.laneIndex(),
    distanceZ: racer.distance,
    score: Math.floor(racer.runScore.score),
    speed: racer.speed,
    isBoosting: racer.nitro.active,
    shieldCount: racer.runScore.shieldCharges,
    isEliminated: racer.status === 'eliminated',
    respawnTimer: racer.respawnTimer,
    x: racer.steering.x,
    lateralVelocity: racer.steering.velocity,
    yaw: racer.steering.yaw,
    roll: racer.steering.roll,
    health: racer.health,
    maxHealth: racer.maxHealth ?? RACE.health,
    ammo: racer.ammo,
    nitroCharges: racer.nitro.charges,
    nitroCooldown: racer.nitro.cooldown,
    boostFx: racer.nitro.fx,
    coinStreak: racer.runScore.coinStreak,
    multiplier: racer.runScore.multiplier,
    styleRank: racer.style.rankId,
    momentum: racer.momentum,
    feverTimer: racer.feverTimer,
    draftTargetId: racer.draftTargetId,
    draftTime: racer.draftTime,
    slingshotTimer: racer.slingshotTimer,
    invulnerability: racer.invulnerability,
    status: racer.status,
  };
}

export function serializeRacerState(state) {
  return { ...state };
}
