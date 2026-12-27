export const MEDAL_ORDER = ['none', 'bronze', 'silver', 'gold'];

export const CONTRACT_MEDAL_TARGETS = {
  standard: { bronze: 1000, silver: 2500, gold: 5000 },
  highStakes: { bronze: 1400, silver: 3400, gold: 6800 },
  noRest: { bronze: 1200, silver: 3000, gold: 6000 },
};

export function medalLabel(tier) {
  if (tier === 'gold') return 'GOLD MEDAL';
  if (tier === 'silver') return 'SILVER MEDAL';
  if (tier === 'bronze') return 'BRONZE MEDAL';
  return '';
}

export function betterMedal(a, b) {
  return MEDAL_ORDER.indexOf(a) >= MEDAL_ORDER.indexOf(b) ? a : b;
}

export function medalForScore(score, contractId = 'standard') {
  const targets = CONTRACT_MEDAL_TARGETS[contractId] || CONTRACT_MEDAL_TARGETS.standard;
  let tier = 'none';
  for (const candidate of ['bronze', 'silver', 'gold']) {
    if (score >= targets[candidate]) tier = candidate;
  }
  const index = MEDAL_ORDER.indexOf(tier);
  const nextTier = MEDAL_ORDER[index + 1] || null;
  const nextTarget = nextTier ? targets[nextTier] : null;
  const pointsToNext = nextTarget ? Math.max(0, nextTarget - score) : 0;
  return {
    tier,
    index,
    label: medalLabel(tier),
    nextTier,
    nextTarget,
    pointsToNext,
    hint: nextTier ? `${pointsToNext} pts to ${nextTier[0].toUpperCase()}${nextTier.slice(1)}` : 'Gold earned',
    targets,
    contractId,
  };
}

export function medalForRivals(result, difficulty = 'normal') {
  let tier = 'none';
  let hint = '';

  if (result.mode === 'duel' && result.duelWins) {
    const wins = result.duelWins.player;
    const losses = result.duelWins.bot;
    if (wins > losses && losses === 0) tier = 'gold';
    else if (wins > losses) tier = 'silver';
    else if (wins >= 1) tier = 'bronze';
    if (tier === 'none') hint = 'Win a round for Bronze';
    else if (tier === 'bronze') hint = 'Win the duel for Silver';
    else if (tier === 'silver') hint = 'Win 2–0 for Gold';
    else hint = 'Gold earned';
  } else {
    const survived = result.reason !== 'eliminated';
    if (survived && result.position === 1 && result.health >= 2) tier = 'gold';
    else if (survived && result.position <= 2) tier = 'silver';
    else if (survived) tier = 'bronze';
    if (tier === 'none') hint = 'Finish the race for Bronze';
    else if (tier === 'bronze') hint = 'Finish top 2 for Silver';
    else if (tier === 'silver') hint = 'Win with 2+ armor for Gold';
    else hint = 'Gold earned';
  }

  const index = MEDAL_ORDER.indexOf(tier);
  return {
    tier,
    index,
    label: medalLabel(tier),
    nextTier: MEDAL_ORDER[index + 1] || null,
    nextTarget: null,
    pointsToNext: 0,
    hint,
    difficulty,
  };
}
