export const ENEMY_INTEL = {
  pursuer: { name: 'PURSUER', detail: 'Pulls up alongside, locks a flank lane, then overtakes.' },
  truck: { name: 'SUPPLY TRUCK', detail: 'Three hits. Drops two extra rounds when destroyed.' },
  weaver: { name: 'WEAVER', detail: 'Slides between lanes after short dwells. Fragile.' },
  seeker: { name: 'SEEKER', detail: 'Commits to a ram and locks your lane early.' },
  sniper: { name: 'SNIPER', detail: 'Marks your lane, then drops a roadblock.' },
  boss: { name: 'BULWARK', detail: 'Tyre volleys, then twin-lane volleys in phase two.' },
  ravager: { name: 'RAVAGER', detail: 'Homes into your lane; phase two leaves fuel trails.' },
  harbinger: { name: 'HARBINGER', detail: 'Staggered barrages that widen in phase two.' },
};

export const ENEMY_INTEL_ORDER = ['pursuer', 'truck', 'weaver', 'seeker', 'sniper', 'boss', 'ravager', 'harbinger'];
