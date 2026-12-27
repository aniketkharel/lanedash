import { OBSTACLES, RACE, WORLD } from '../../core/config.js';
import { clamp } from '../../core/utils.js';
import { WaveDirector } from '../waveDirector.js';

function trackDistance(rowDistance, z) {
  return rowDistance + WORLD.spawnZ - z;
}

export function createRaceTrack({ distance, bots, rng, timed = false }) {
  const director = new WaveDirector(rng);
  const rows = [];
  const barriers = [];
  const pickups = [];
  let nextId = 0;
  let nextTrailId = 1;
  let rowDistance = RACE.firstRow;
  const ammoInterval = bots >= 3 ? RACE.ammoIntervalLarge : RACE.ammoIntervalSmall;

  while (rowDistance < distance - RACE.finishClearance) {
    const difficulty = clamp(rowDistance / WORLD.difficultyTravel, 0, 1);
    const plan = director.createWave({ difficulty, score: rowDistance * WORLD.scorePerMeter, coinStreak: 0 });
    const row = { distance: rowDistance, barriers: [], coinLane: plan.coinLane };
    for (const item of plan.barriers) {
      const type = item.kind === 'left' || item.kind === 'right' ? 'chevron' : item.kind;
      const rule = OBSTACLES[type];
      const barrier = {
        id: nextId++, kind: item.kind, lane: item.lane, x: WORLD.lanes[item.lane],
        distance: trackDistance(rowDistance, item.z), halfWidth: rule.width / 2, halfDepth: rule.depth / 2,
        destroyedAt: null, destroyedMask: 0, sabotageEligible: type === 'cone' || type === 'conePair' || type === 'roadblock' || item.kind === 'cone' || item.kind === 'conePair' || item.kind === 'roadblock',
      };
      row.barriers.push(barrier);
      barriers.push(barrier);
    }
    const addPickup = (type, lane, position, count = 1, extra = {}) => {
      pickups.push({
        id: nextId++, type, lane, x: WORLD.lanes[lane], distance: position, count,
        collectedBy: null, collectedMask: 0, trailId: null, trailLength: 0, ...extra,
      });
    };
    const addCoinGroup = (group) => {
      if (!group.length) return;
      const trailId = group.length > 1 ? nextTrailId++ : null;
      for (const coin of group) {
        addPickup('coin', coin.lane, trackDistance(rowDistance, coin.z), 1, {
          trailId, trailLength: trailId === null ? 0 : group.length,
        });
      }
    };
    const rowNumber = rows.length + 1;
    if (rowNumber % RACE.coinInterval === 0) {
      for (const group of plan.coinGroups ?? [plan.coins]) addCoinGroup(group);
      if (timed && plan.greedCoins?.length) addCoinGroup(plan.greedCoins);
    }
    const perkLanes = plan.freeLanes?.length ? plan.freeLanes : [plan.coinLane];
    if (rowNumber >= 3 && (rowNumber - 3) % ammoInterval === 0) {
      for (const lane of perkLanes) addPickup('ammo', lane, rowDistance + RACE.perkAfterRow, 2);
    } else if (rowNumber >= 5 && (rowNumber - 5) % RACE.nitroInterval === 0) {
      for (const lane of perkLanes) addPickup('nitro', lane, rowDistance + RACE.perkAfterRow, 1);
    }
    row.end = Math.max(0, ...row.barriers.map((barrier) => barrier.distance + barrier.halfDepth));
    rows.push(row);
    rowDistance += plan.gap;
  }

  pickups.sort((a, b) => a.distance - b.distance || a.id - b.id);
  barriers.sort((a, b) => a.distance - b.distance || a.id - b.id);
  return { distance, rows, barriers, pickups, timed };
}
