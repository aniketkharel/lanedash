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
