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
  ricochet: { name: 'Ricochet', symbol: '↗', detail: 'A hit sends a bolt into the next lane. More levels add bounces.' },
  domino: { name: 'Domino', symbol: '≋', detail: '+2 links to every destruction chain per level.' },
  blackHole: { name: 'Black Hole', symbol: '◎', detail: 'Fuel blasts pull in hazards across a wider area.' },
  ghostDrive: { name: 'Ghost Drive', symbol: '◇', detail: 'Periodic phasing through hazards. More levels extend the phase.' },
  afterburn: { name: 'Afterburn', symbol: '⚡', detail: 'Boosting scorches hazards in your path and exhaust trail. More levels extend the flame.' },
  jackpot: { name: 'Jackpot', symbol: '✦', detail: 'Every linked destruction awards bonus coins per level.' },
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
  }

  save() {
    try {
      this.storage?.setItem(PROFILE_KEY, JSON.stringify({
        coins: this.coins, owned: [...this.owned], selected: this.selected,
        weapons: [...this.ownedWeapons], weapon: this.selectedWeapon,
        equipment: [...this.ownedEquipment], gear: this.selectedEquipment,
        autoFire: this.autoFire,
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

  reset(enabled = false, vehicle = 'outlaw') {
    this.enabled = enabled;
    this.vehicle = vehicle;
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

  advance(dt, time) {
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
    if (time < this.nextDraft || this.offers.length) return false;
    const available = Object.keys(UPGRADES).filter(id => this.level(id) < 3);
    for (let index = available.length - 1; index > 0; index -= 1) {
      const swap = Math.floor(this.rng() * (index + 1));
      [available[index], available[swap]] = [available[swap], available[index]];
    }
    this.offers = available.slice(0, 3);
    this.nextDraft = time + DRAFT_INTERVAL;
    return this.offers.length > 0;
  }

  choose(id) {
    if (!this.offers.includes(id)) return false;
    this.levels[id] += 1;
    this.offers.length = 0;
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

  get chainLimit() { return 4 + this.level('domino') * 2 + (this.hasSynergy('vortex') ? 1 : 0); }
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
