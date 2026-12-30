import { CHASSIS_RULES, chassisMastery } from './chassisProgress.js';
import { WORLD } from '../core/config.js';

export const VEHICLES = {
  outlaw: { name: 'Outlaw', cost: 0, paint: 'coral', ability: 'Start with 3 rounds. Ammo pickups give +1 round.' },
  wraith: { name: 'Wraith', cost: 65, paint: 'violet', ability: 'Automatically phase through hazards for 2 s every 18 s.' },
  volt: { name: 'Volt', cost: 90, paint: 'cyan', ability: 'Start with 2 nitro charges. Boost lasts 40% longer.' },
  magnet: { name: 'Magnet', cost: 110, paint: 'gold', ability: 'Always attract nearby coins, including adjacent lanes.' },
  juggernaut: { name: 'Juggernaut', cost: 140, paint: 'mint', ability: 'Absorb one collision every 25 s.' },
};

export const WEAPONS = {
  standard: { name: 'Twin Carbines', cost: 0, cooldown: 0.28, damage: 1, speed: 1, shotRate: 1, detail: 'Balanced roof cannons.' },
  repeater: { name: 'Pulse Repeater', cost: 50, cooldown: 0.19, damage: 1, speed: 1.12, shotRate: 1.16, detail: 'Faster fire rate with quicker rounds.' },
  railgun: { name: 'Rail Slug', cost: 85, cooldown: 0.42, damage: 2, speed: 1.25, shotRate: 0.72, detail: 'Heavy slug deals 2 damage; slower cycle.' },
};

export const EQUIPMENT = {
  stock: { name: 'Stock Frame', cost: 0, detail: 'No extra equipment.' },
  shieldCell: { name: 'Shield Cell', cost: 40, detail: 'Start every raid with a shield charge.' },
  auxNitro: { name: 'Aux Nitro', cost: 60, detail: 'Start every raid with +1 nitro charge.' },
  salvageClaw: { name: 'Salvage Claw', cost: 55, detail: 'Every smash pays +1 garage coin.' },
};

export const UPGRADES = {
  ricochet: { name: 'Ricochet', symbol: '↗', detail: 'Shots bounce into nearby lanes. More levels add bounces.' },
  domino: { name: 'Domino', symbol: '≋', detail: 'One hit can knock down 2 more obstacles per level.' },
  blackHole: { name: 'Black Hole', symbol: '◎', detail: 'Fuel explosions pull in obstacles from farther away.' },
  ghostDrive: { name: 'Ghost Drive', symbol: '◇', detail: 'Drive through obstacles for a short period every 20 seconds.' },
  afterburn: { name: 'Afterburn', symbol: '⚡', detail: 'Nitro destroys obstacles in your path. Higher levels extend the flame.' },
  chainDrive: { name: 'Chain Reactor', symbol: '+', chassis: 'buggy', detail: 'Add another chain link and 15 score per chain hit per level.' },
  airborne: { name: 'Air Control', symbol: '↗', chassis: 'quad', detail: 'Extend jumps and earn 35 more points on each landing per level.' },
  precision: { name: 'Thread the Needle', symbol: '◇', chassis: 'bike', detail: 'Close calls pay 15% more score per level.' },
  jackpot: { name: 'Jackpot', symbol: '✦', detail: 'Earn extra garage coins when a shot starts a chain reaction.' },
};

export const SYNERGIES = {
  vortex: {
    name: 'Vortex', pair: ['domino', 'blackHole'],
    detail: '+1 chain link and fuel blasts pull hazards from 4 m farther.',
  },
  wraithRounds: {
    name: 'Wraith Rounds', pair: ['ghostDrive', 'ricochet'],
    detail: 'Shoot for free while phasing; ricochets gain +1 bounce during a phase.',
  },
  trickShot: {
    name: 'Trick Shot', pair: ['ricochet', 'jackpot'],
    detail: '+1 ricochet bounce; every bounce pays +2 coins and bonus score.',
  },
  phaseBurn: {
    name: 'Phase Burn', pair: ['afterburn', 'ghostDrive'],
    detail: 'Nitro lets you phase through hazards that Afterburn misses.',
  },
  goldRush: {
    name: 'Gold Rush', pair: ['afterburn', 'jackpot'],
    detail: 'Smashes during nitro pay +2 garage coins and bonus score.',
  },
};

export const VEHICLE_MASTERY = [
  { at: 12, name: 'TUNED I', bonus: 0.05 },
  { at: 40, name: 'TUNED II', bonus: 0.1 },
];

export function vehicleMasteryStatus(points = 0) {
  const value = Math.max(0, Math.floor(points));
  let tier = 0;
  let name = 'ROOKIE';
  let bonus = 0;
  for (const entry of VEHICLE_MASTERY) {
    if (value >= entry.at) {
      tier += 1;
      name = entry.name;
      bonus = entry.bonus;
    }
  }
  const next = VEHICLE_MASTERY[tier]?.at ?? null;
  return { points: value, tier, name, bonus, next, progress: next ? Math.max(0, value - (VEHICLE_MASTERY[tier - 1]?.at ?? 0)) : 1, span: next ? next - (VEHICLE_MASTERY[tier - 1]?.at ?? 0) : 1 };
}

export const WEEKLY_GARAGE_GOALS = [
  { id: 'smashes', target: 18, label: 'Smash 18 hazards' },
  { id: 'coins', target: 70, label: 'Collect 70 coins' },
  { id: 'distance', target: 3000, label: 'Drive 3,000 m' },
  { id: 'bosses', target: 2, label: 'Defeat 2 bosses' },
];
export const WEEKLY_GARAGE_REWARD = 60;

export const RAID_SECONDS = 150;
const DRAFT_INTERVAL = 30;
const PROFILE_KEY = 'scattershift.garage.v1';

export class GarageProgress {
  constructor(storage) {
    try { this.storage = storage ?? window.localStorage; } catch { this.storage = null; }
    let saved = {};
    try { saved = JSON.parse(this.storage?.getItem(PROFILE_KEY)) || {}; } catch {}
    this.coins = Number.isFinite(saved.coins) ? Math.max(0, Math.floor(saved.coins)) : 0;
    this.owned = new Set(['outlaw', ...(Array.isArray(saved.owned) ? saved.owned.filter(id => Object.hasOwn(VEHICLES, id)) : [])]);
    this.selected = this.owned.has(saved.selected) ? saved.selected : 'outlaw';
    this.ownedWeapons = new Set(['standard', ...(Array.isArray(saved.weapons) ? saved.weapons.filter(id => Object.hasOwn(WEAPONS, id)) : [])]);
    this.selectedWeapon = this.ownedWeapons.has(saved.weapon) ? saved.weapon : 'standard';
    this.ownedEquipment = new Set(['stock', ...(Array.isArray(saved.equipment) ? saved.equipment.filter(id => Object.hasOwn(EQUIPMENT, id)) : [])]);
    this.selectedEquipment = this.ownedEquipment.has(saved.gear) ? saved.gear : 'stock';
    this.autoFire = typeof saved.autoFire === 'boolean' ? saved.autoFire : null;
    this.vehicleMastery = {};
    this.chassisProgress = {};
    for (const id of Object.keys(CHASSIS_RULES)) {
      const entry = saved.chassisProgress?.[id];
      this.chassisProgress[id] = { points: Math.max(0, Math.floor(Number(entry?.points) || 0)), runs: Math.max(0, Math.floor(Number(entry?.runs) || 0)) };
    }
    if (saved.vehicleMastery && typeof saved.vehicleMastery === 'object') {
      for (const id of Object.keys(VEHICLES)) {
        if (Number.isFinite(saved.vehicleMastery[id])) this.vehicleMastery[id] = Math.max(0, Math.floor(saved.vehicleMastery[id]));
      }
    }
    this.weeklyGoal = saved.weeklyGoal && typeof saved.weeklyGoal === 'object' && typeof saved.weeklyGoal.week === 'string'
      ? { ...saved.weeklyGoal } : null;
    this.discoveredEnemies = new Set(Array.isArray(saved.discoveredEnemies) ? saved.discoveredEnemies : []);
    this.discoveredSynergies = new Set(Array.isArray(saved.discoveredSynergies) ? saved.discoveredSynergies.filter(id => Object.hasOwn(SYNERGIES, id)) : []);
  }

  save() {
    try {
      this.storage?.setItem(PROFILE_KEY, JSON.stringify({
        coins: this.coins, owned: [...this.owned], selected: this.selected,
        weapons: [...this.ownedWeapons], weapon: this.selectedWeapon,
        equipment: [...this.ownedEquipment], gear: this.selectedEquipment,
        autoFire: this.autoFire,
        discoveredEnemies: [...this.discoveredEnemies],
        discoveredSynergies: [...this.discoveredSynergies],
        vehicleMastery: { ...this.vehicleMastery },
        chassisProgress: this.chassisProgress,
        weeklyGoal: this.weeklyGoal,
      }));
    } catch {}
  }

  select(id) {
    const vehicle = VEHICLES[id];
    if (!vehicle) return false;
    if (!this.owned.has(id)) {
      if (this.coins < vehicle.cost) return false;
      this.coins -= vehicle.cost;
      this.owned.add(id);
    }
    this.selected = id;
    this.save();
    return true;
  }

  selectWeapon(id) {
    const weapon = WEAPONS[id];
    if (!weapon) return false;
    if (!this.ownedWeapons.has(id)) {
      if (this.coins < weapon.cost) return false;
      this.coins -= weapon.cost;
      this.ownedWeapons.add(id);
    }
    this.selectedWeapon = id;
    this.save();
    return true;
  }

  selectEquipment(id) {
    const gear = EQUIPMENT[id];
    if (!gear) return false;
    if (!this.ownedEquipment.has(id)) {
      if (this.coins < gear.cost) return false;
      this.coins -= gear.cost;
      this.ownedEquipment.add(id);
    }
    this.selectedEquipment = id;
    this.save();
    return true;
  }

  vehicleMasteryStatus(vehicle) {
    return vehicleMasteryStatus(this.vehicleMastery[vehicle] || 0);
  }

  addVehicleMastery(vehicle, points) {
    if (!Object.hasOwn(VEHICLES, vehicle)) return vehicleMasteryStatus(0);
    this.vehicleMastery[vehicle] = (this.vehicleMastery[vehicle] || 0) + Math.max(0, Math.floor(points));
    this.save();
    return this.vehicleMasteryStatus(vehicle);
  }

  chassisMasteryStatus(id) {
    const entry = this.chassisProgress[id];
    return chassisMastery(entry?.points ?? 0, entry?.runs ?? 0);
  }

  recordChassisRun(id, points, completed) {
    const entry = this.chassisProgress[id];
    if (!entry) return null;
    const before = this.chassisMasteryStatus(id);
    entry.points += Math.max(0, Math.floor(points));
    entry.runs += 1;
    const reward = completed ? 20 : 0;
    this.coins += reward;
    const after = this.chassisMasteryStatus(id);
    this.save();
    return { id, points, reward, promoted: after.tier > before.tier, ...after };
  }

  weeklyGoalState(week) {
    if (!this.weeklyGoal || this.weeklyGoal.week !== week) {
      let hash = 2166136261;
      for (let i = 0; i < week.length; i += 1) {
        hash ^= week.charCodeAt(i);
        hash = Math.imul(hash, 16777619);
      }
      const goal = WEEKLY_GARAGE_GOALS[(hash >>> 0) % WEEKLY_GARAGE_GOALS.length];
      this.weeklyGoal = { week, id: goal.id, label: goal.label, target: goal.target, progress: 0, claimed: false };
      this.save();
    }
    return this.weeklyGoal;
  }

  progressWeeklyGoal(week, stats) {
    const goal = this.weeklyGoalState(week);
    if (goal.claimed) return { goal: { ...goal }, reward: 0, completed: false };
    const gain = Math.max(0, Math.floor(stats[goal.id] ?? 0));
    goal.progress = Math.min(goal.target, goal.progress + gain);
    let reward = 0;
    if (goal.progress >= goal.target) {
      goal.claimed = true;
      reward = WEEKLY_GARAGE_REWARD;
      this.coins += reward;
    }
    this.save();
    return { goal: { ...goal }, reward, completed: goal.claimed };
  }

  discover(category, id) {
    const set = category === 'synergy' ? this.discoveredSynergies : this.discoveredEnemies;
    if (!id || set.has(id)) return false;
    set.add(id);
    this.save();
    return true;
  }

  deposit(coins) {
    this.coins += Math.max(0, Math.floor(coins));
    this.save();
  }
}

export class RogueRun {
  constructor(rng = Math.random) {
    this.rng = rng;
    this.reset();
  }

  reset(enabled = false, vehicle = 'outlaw', chassis = null) {
    this.enabled = enabled;
    this.vehicle = vehicle;
    this.chassis = chassis;
    this.levels = Object.fromEntries(Object.keys(UPGRADES).map(id => [id, 0]));
    this.offers = [];
    this.nextDraft = 8;
    this.phaseTimer = 0;
    this.phaseCooldown = vehicle === 'wraith' ? 1 : 18;
    this.armorCooldown = 0;
    this.fireCooldown = 0;
    this.wallet = 0;
    this.banked = false;
    this.bosses = 0;
    this.bossIndex = 0;
    this.victory = false;
    this.nextTruck = 22;
    this.nextPursuer = 14;
    this.nextWeaver = 18;
    this.nextSeeker = 28;
    this.nextSniper = 38;
    this.nextBomber = 34;
    this.nextArcadeEncounter = 12;
    this.nextBumper = 24;
    this.nextBoss = 55;
    this.bossActive = false;
    this.sniperCooldown = 1.4;
    this.finalBoss = false;
    this.bossAttackCooldown = 2;
    this.warningLane = -1;
    this.warningLanes = [];
    this.warningTime = 0;
  }

  level(id) { return this.levels[id] || 0; }

  advance(dt, time, allowDraft = true) {
    if (!this.enabled) return false;
    this.fireCooldown = Math.max(0, this.fireCooldown - dt);
    this.armorCooldown = Math.max(0, this.armorCooldown - dt);
    this.phaseTimer = Math.max(0, this.phaseTimer - dt);
    if (this.vehicle === 'wraith' || this.level('ghostDrive')) {
      this.phaseCooldown -= dt;
      if (this.phaseCooldown <= 0) {
        this.phaseTimer = 2 + this.level('ghostDrive') * 0.7;
        this.phaseCooldown = this.vehicle === 'wraith' ? 18 : 20;
      }
    }
    if (!allowDraft || time < this.nextDraft || this.offers.length) return false;
    const available = Object.keys(UPGRADES).filter(id => this.level(id) < 3 && (!UPGRADES[id].chassis || UPGRADES[id].chassis === this.chassis));
    if (!available.length) {
      this.nextDraft = Infinity;
      return false;
    }
    for (let index = available.length - 1; index > 0; index -= 1) {
      const swap = Math.floor(this.rng() * (index + 1));
      [available[index], available[swap]] = [available[swap], available[index]];
    }
    this.offers = available.slice(0, 3);
    this.nextDraft = time + DRAFT_INTERVAL;
    return this.offers.length > 0;
  }

  choose(id, time = null) {
    if (!this.offers.includes(id)) return false;
    this.levels[id] += 1;
    this.offers.length = 0;
    if (time !== null) this.nextDraft = time + DRAFT_INTERVAL;
    if (id === 'ghostDrive') this.phaseCooldown = Math.min(this.phaseCooldown, 1);
    return true;
  }

  consumeArmor() {
    if (!this.enabled || this.vehicle !== 'juggernaut' || this.armorCooldown > 0) return false;
    this.armorCooldown = 25;
    return true;
  }

  bank(garage) {
    if (!this.enabled || this.banked) return 0;
    this.banked = true;
    const earned = this.wallet + (this.victory ? 35 : 0);
    garage.deposit(earned);
    return earned;
  }

  get chainLimit() { return 4 + (CHASSIS_RULES[this.chassis]?.chainExtra ?? 0) + this.level('chainDrive') + this.level('domino') * 2 + (this.hasSynergy('vortex') ? 1 : 0); }
  get fuelRange() { return 7 + this.level('blackHole') * 5 + (this.hasSynergy('vortex') ? 4 : 0); }
  get magnetRange() { return this.enabled && this.vehicle === 'magnet' ? WORLD.laneStep * 1.6 : WORLD.pickupMagnetRange; }

  hasSynergy(id) {
    const synergy = SYNERGIES[id];
    return Boolean(synergy) && synergy.pair.every(part => this.level(part) > 0);
  }

  activeSynergies() {
    return Object.keys(SYNERGIES).filter(id => this.hasSynergy(id));
  }

  synergiesForOffer(id) {
    if (!UPGRADES[id] || this.level(id) >= 3) return [];
    return Object.entries(SYNERGIES)
      .filter(([key, synergy]) => !this.hasSynergy(key) && synergy.pair.includes(id)
        && synergy.pair.every(part => part === id || this.level(part) > 0))
      .map(([key, synergy]) => ({ id: key, name: synergy.name, detail: synergy.detail }));
  }
}
