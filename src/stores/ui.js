import { writable } from 'svelte/store';

// Publish only when a displayed value changes. The simulation stays in Game.
function snapshotStore(initial) {
  let current = { ...initial };
  const { subscribe, set } = writable(current);
  return {
    subscribe,
    get value() { return current; },
    patch(changes) {
      if (!Object.keys(changes).some(key => !Object.is(current[key], changes[key]))) return;
      current = { ...current, ...changes };
      set(current);
    },
    reset() {
      current = { ...initial };
      set(current);
    },
  };
}

export function createUiState() {
  return {
    shell: snapshotStore({ state: 'title', overlay: 'title', cycle: 'night', biome: 'wasteland', weather: '', best: 0, endlessBest: 0, heistBest: 0, muted: false, fatal: '' }),
    settings: snapshotStore({ vehicleModel: 'buggy', graphicsQuality: 'balanced', steering: 'balanced', volume: 35, musicVolume: 25, effectsVolume: 35, autoFire: false, haptics: true, hapticsSupported: false, reducedMotion: false, colorblind: false, leftHanded: false, bindings: { left: 'KeyA', right: 'KeyD', boost: 'Space', fire: 'KeyF' } }),
    contract: snapshotStore({ name: 'STANDARD', tone: 'teal', desc: '', medalTier: 'none', medal: '' }),
    mutator: snapshotStore({ id: 'standard', name: 'STANDARD', tone: 'teal', desc: 'Default Raid and Endless rules.', active: false }),
    garage: snapshotStore({ coins: 0, vehicles: [], vehicleHint: '', weapons: [], weaponHint: '', equipment: [], gearHint: '', paints: [], paintName: '', paintHint: '', lockedPaint: '', denial: 0, mastery: '', enemies: [], synergies: [], intelCount: '0/11', synergyCount: '0/5', vehicleMasteryLine: '', chassisMasteries: [], garageGoal: null }),
    result: snapshotStore({ title: 'WIPEOUT', score: 0, best: 0, isNewBest: false, distance: 0, coins: 0, closeCalls: 0, nitros: 0, smashed: 0, daily: '', weekly: '', highlights: '', raid: '', progression: '', perk: null, objective: null, medal: null, contract: null, mutator: null, heist: null, rewards: [] }),
    pause: snapshotStore({ objective: null, upgrade: false }),
    install: snapshotStore({ visible: false, help: '', status: '', updateReady: false }),
    daily: snapshotStore({ date: '', done: 0, goals: [], bestScore: 0, streak: 0, bestStreak: 0, streakNext: 3, streakReward: 25, medalTarget: '' }),
    draft: snapshotStore({ offers: [], build: '', choose: null }),
    effects: snapshotStore({ boosting: false, fever: false, hit: 0, edge: null, bump: 0, mult: 0, streak: 0, shield: 0, rank: 0, dry: 0, coach: 0, coachText: '', toast: null, sparks: [], pops: [] }),
    race: snapshotStore({
      score: 0, multiplier: 1, max: false, streakFill: 0, streak: 0, shield: 0,
      rank: 'C', styleFill: 0, contractName: '', contractTone: 'teal', bestDelta: null,
      charges: 0, boosting: false, cooling: false, ready: false, boostLabel: 'Nitro empty',
      boostState: '', ammo: 0, ammoMax: 6, freeAmmo: false, speed: 0,
    }),
    heist: snapshotStore({ enabled: false, salvage: 0, options: [], checkpoint: false, distance: 0, lane: 1, challenge: "" }),
    raid: snapshotStore({ enabled: false, upgradeReady: false, time: '', upgrade: '', threat: '', chassisGoal: '', fireLabel: 'FIRE' }),
    perk: snapshotStore({ enabled: false, unlocked: 0, percent: 0, name: '', remaining: '' }),
  };
}
