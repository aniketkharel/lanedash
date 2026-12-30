export const MUTATOR_ORDER = ['standard', 'glassCannon', 'noBrakes', 'heavyTraffic', 'bossRush'];

export const MUTATORS = {
  standard: {
    name: 'STANDARD', tone: 'teal', desc: 'Default Raid and Endless rules.',
    scoreMult: 1,
  },
  glassCannon: {
    name: 'GLASS CANNON', tone: 'pink', desc: '2x score, but no shields and no Juggernaut armour.',
    scoreMult: 2, noDefense: true,
  },
  noBrakes: {
    name: 'NO BRAKES', tone: 'gold', desc: '+15% pace and +25% score, but nitro burns 35% shorter.',
    scoreMult: 1.25, speedMult: 1.15, nitroDurationMult: 0.65,
  },
  heavyTraffic: {
    name: 'HEAVY TRAFFIC', tone: 'gold', desc: 'Denser waves and +40% score.',
    scoreMult: 1.4, waveGapMult: 0.78,
  },
  bossRush: {
    name: 'BOSS RUSH', tone: 'pink', desc: 'Bosses every 28s, +35% score and one spare starting round.',
    scoreMult: 1.35, bossInterval: 28, bonusAmmo: 1,
  },
};
