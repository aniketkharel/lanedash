export const ENEMY_INTEL = {
  gacha: { name: 'GACHA', marker: 'GACHA', instruction: 'HIT FOR COINS', detail: 'Each shot releases coins. Destroy it for a coin shower.' },
  beatbot: { name: 'BEAT BOT', marker: 'BEAT BOT', instruction: 'BOUNCES BETWEEN LANES', detail: 'Rhythmic moving speaker cart. Shoot for a coin burst.' },
  pursuer: { name: 'INTERCEPTOR', marker: 'INTERCEPTOR', instruction: 'OVERTAKES YOU', detail: 'Pulls up alongside, locks a flank lane, then overtakes.' },
  truck: { name: 'SUPPLY TRUCK', marker: 'SUPPLY', instruction: 'SHOOT FOR AMMO', detail: 'Three hits. Drops two extra rounds when destroyed.' },
  bomber: { name: 'BOMBER', marker: 'BOMBER', instruction: 'SHOOT FOR CHAIN BLAST', detail: 'Two hits detonate the fuel tanks, clearing nearby hazards for chain bonuses.' },
  weaver: { name: 'WEAVER', marker: 'WEAVER', instruction: 'CHANGES LANES', detail: 'Slides between lanes after short dwells. Fragile.' },
  seeker: { name: 'RAMMER', marker: 'RAMMER', instruction: 'LOCKS YOUR LANE', detail: 'Commits to a ram and locks your lane early.' },
  sniper: { name: 'SNIPER', marker: 'SNIPER', instruction: 'FIRES ROADBLOCKS', detail: 'Marks your lane, then drops a roadblock.' },
  boss: { name: 'BULWARK', marker: 'BULWARK', instruction: 'TYRE VOLLEYS', detail: 'Tyre volleys, then twin-lane volleys in phase two.' },
  ravager: { name: 'RAVAGER', marker: 'RAVAGER', instruction: 'HOMING RAM', detail: 'Homes into your lane; phase two leaves fuel trails.' },
  harbinger: { name: 'HARBINGER', marker: 'HARBINGER', instruction: 'STAGGERED BARRAGE', detail: 'Staggered barrages that widen in phase two.' },
};

export const ENEMY_INTEL_ORDER = ['gacha', 'beatbot', 'pursuer', 'truck', 'bomber', 'weaver', 'seeker', 'sniper', 'boss', 'ravager', 'harbinger'];
