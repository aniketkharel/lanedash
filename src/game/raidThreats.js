import { WORLD } from '../core/config.js';

export const RAIDER_HP = { pursuer: 2, truck: 3, boss: 5 };
export const RAIDER_REWARD = { pursuer: 8, truck: 18, boss: 30 };

export function planRaidEncounter(run, plan, time) {
  if (!run.enabled || plan.setPiece || !plan.barriers.length) return;
  const obstacle = plan.barriers[0];
  let kind;
  if (!run.bossActive && time >= run.nextBoss && !run.finalBoss) {
    kind = 'boss';
    run.bossActive = true;
    run.bossAttackCooldown = 2;
    run.warningLane = -1;
    run.warningTime = 0;
    run.nextBoss = time + 45;
    if (time >= 120) run.nextBoss = Math.max(165, run.nextBoss);
  } else if (time >= run.nextTruck) {
    kind = 'truck';
    run.nextTruck = time + 28;
  } else if (time >= run.nextPursuer) {
    kind = 'pursuer';
    run.nextPursuer = time + 25;
  }
  if (!kind) return;
  obstacle.kind = kind;
  // Encounter ammunition remains in the reachable safe lane and precedes the target.
  plan.ammo = { lane: plan.coinLane, z: obstacle.z + (kind === 'boss' ? 48 : 30), count: kind === 'boss' ? WORLD.ammoMagazine : 3 };
  if (kind === 'boss' && plan.barriers.length > 1) plan.barriers[1].kind = 'fuel';
}

export function resetRaidBarrier(barrier, run) {
  barrier.health = RAIDER_HP[barrier.type] || 0;
  if (barrier.type === 'boss' && run.nextBoss >= 165) barrier.health += 1;
  barrier.maxHealth = barrier.health;
  barrier.homeX = barrier.x;
  barrier.pursuitTime = 0;
  barrier.pursuit = false;
  barrier.pursuitLane = undefined;
  barrier.finalBoss = barrier.type === 'boss' && run.nextBoss >= 165;
}

// The pursuing car is harmless while it runs alongside the player. It can only
// overtake into a clear lane, then becomes a normal dodgeable road hazard.
export function updatePursuer(barrier, barriers, dt, carX) {
  if (!barrier.pursuit) {
    if (!barrier.passed || barrier.z < 3.8 || barrier.pursuitTime < 0) return false;
    barrier.pursuit = true;
    barrier.z = 4;
  }
  barrier.pursuitTime += dt;
  const targetX = barrier.pursuitLane ?? (carX <= 0 ? WORLD.lanes[2] : WORLD.lanes[0]);
  const clear = !barriers.some(other => other !== barrier && other.active && !other.hit
    && Math.abs(other.x - targetX) < WORLD.laneStep * 0.8 && other.z > -55 && other.z < 10);
  if (barrier.pursuitLane === undefined && (barrier.pursuitTime < 1.2 || !clear)) {
    barrier.x += (carX - barrier.x) * Math.min(1, dt * 2);
    if (barrier.pursuitTime > 4) {
      barrier.pursuit = false;
      barrier.pursuitTime = -1;
      barrier.z = WORLD.despawnZ + 4;
    }
    return true;
  }
  barrier.pursuitLane = targetX;
  barrier.x += (targetX - barrier.x) * Math.min(1, dt * 7);
  barrier.z -= 23 * dt;
  if (barrier.z <= -40) {
    const nearby = barriers.filter(other => other !== barrier && other.active && !other.hit && !other.ghost
      && Math.abs(other.z - barrier.z) < 14);
    if (nearby.length >= 2 || nearby.some(other => Math.abs(other.x - targetX) < 1)) {
      barrier.pursuit = false;
      barrier.pursuitTime = -1;
      barrier.z = WORLD.despawnZ + 4;
      return true;
    }
    barrier.pursuit = false;
    barrier.pursuitTime = -1;
    barrier.passed = false;
    barrier.threat = false;
    barrier.homeX = targetX;
    barrier.x = targetX;
  }
  return true;
}

export function advanceBossAttack(run, barriers, dt, playerLane, spawn) {
  if (!run.bossActive) {
    run.warningLane = -1;
    run.warningTime = 0;
    return;
  }
  const boss = barriers.find(barrier => barrier.active && !barrier.hit && barrier.type === 'boss');
  if (!boss || boss.passed || boss.z < -90 || boss.z > -12) return;
  if (run.warningLane >= 0) {
    run.warningTime -= dt;
    if (run.warningTime > 0) return;
    const lane = run.warningLane;
    run.warningLane = -1;
    const x = WORLD.lanes[lane];
    // Avoid filling the two escape lanes with an existing nearby obstacle.
    const occupied = barriers.some(barrier => barrier.active && !barrier.hit && barrier !== boss
      && barrier.z > -48 && barrier.z < 2);
    if (!occupied && Math.abs(boss.x - x) > 1) spawn(lane, -34, 'tyre');
    run.bossAttackCooldown = 2.2;
    return;
  }
  run.bossAttackCooldown -= dt;
  if (run.bossAttackCooldown > 0) return;
  run.warningLane = Math.abs(boss.x - WORLD.lanes[playerLane]) > 1 ? playerLane : (playerLane === 0 ? 1 : playerLane - 1);
  run.warningTime = 0.9;
}
