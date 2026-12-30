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
  barrier.pursuitVX = 0;
  barrier.pursuitSpeed = 0;
  barrier.finalBoss = barrier.type === 'boss' && run.nextBoss >= 165;
}

// The pursuing car is harmless while it pulls up alongside the player. It locks
// one clear flank lane, steers over smoothly, then overtakes and hands back as a
// normal dodgeable road hazard.
const PURSUER_FLANK_Z = 0.6;
const PURSUER_CATCH_UP = 6;
const PURSUER_SIDE_SPEED = 3.4;
const PURSUER_SIDE_ACCEL = 7.5;
const PURSUER_OVERTAKE_ACCEL = 26;
const PURSUER_OVERTAKE_SPEED = 15;
const PURSUER_HANDOFF_Z = -32;
const PURSUER_ABORT_Z = -54;

function flankLane(carX, pursuerX) {
  if (carX <= -WORLD.laneStep * 0.5) return WORLD.lanes[2];
  if (carX >= WORLD.laneStep * 0.5) return WORLD.lanes[0];
  return pursuerX <= 0 ? WORLD.lanes[0] : WORLD.lanes[2];
}

function steerFlank(barrier, lane, dt) {
  const dx = lane - barrier.x;
  const desired = Math.max(-PURSUER_SIDE_SPEED, Math.min(PURSUER_SIDE_SPEED, dx * 2.2));
  const step = PURSUER_SIDE_ACCEL * dt;
  barrier.pursuitVX += Math.max(-step, Math.min(step, desired - barrier.pursuitVX));
  barrier.x += barrier.pursuitVX * dt;
  if (Math.abs(lane - barrier.x) < 0.01 && Math.abs(barrier.pursuitVX) < 0.05) {
    barrier.x = lane;
    barrier.pursuitVX = 0;
  }
}

export function updatePursuer(barrier, barriers, dt, carX) {
  if (!barrier.pursuit) {
    if (!barrier.passed || barrier.pursuitTime < 0) return false;
    if (barrier.z < 2.2 || barrier.z > 8) return false;
    barrier.pursuit = true;
    barrier.pursuitTime = 0;
    barrier.pursuitSpeed = 0;
    barrier.pursuitVX = 0;
    barrier.pursuitLane = flankLane(carX, barrier.x);
  }
  barrier.pursuitTime += dt;
  const lane = barrier.pursuitLane;
  const clear = !barriers.some(other => other !== barrier && other.active && !other.hit && !other.ghost
    && Math.abs(other.x - lane) < WORLD.laneStep * 0.8 && other.z > -55 && other.z < 10);
  steerFlank(barrier, lane, dt);
  // Close the gap at a bounded speed so the car never snaps into the camera side.
  if (barrier.z > PURSUER_FLANK_Z) barrier.z = Math.max(PURSUER_FLANK_Z, barrier.z - PURSUER_CATCH_UP * dt);
  if (barrier.pursuitTime < 1.2 || !clear || Math.abs(barrier.x - lane) > 0.3) {
    if (barrier.pursuitTime > 4) {
      barrier.pursuit = false;
      barrier.pursuitTime = -1;
      barrier.z = WORLD.despawnZ + 4;
    }
    return true;
  }
  barrier.pursuitSpeed = Math.min(PURSUER_OVERTAKE_SPEED, barrier.pursuitSpeed + PURSUER_OVERTAKE_ACCEL * dt);
  barrier.z -= barrier.pursuitSpeed * dt;
  if (barrier.z <= PURSUER_HANDOFF_Z) {
    const nearby = barriers.filter(other => other !== barrier && other.active && !other.hit && !other.ghost
      && Math.abs(other.z - barrier.z) < 14);
    const blocked = nearby.length >= 2 || nearby.some(other => Math.abs(other.x - lane) < 1.15);
    if (!blocked) {
      barrier.pursuit = false;
      barrier.pursuitTime = -1;
      barrier.passed = false;
      barrier.threat = false;
      barrier.homeX = lane;
      barrier.x = lane;
      barrier.pursuitVX = 0;
    } else if (barrier.z <= PURSUER_ABORT_Z) {
      barrier.pursuit = false;
      barrier.pursuitTime = -1;
      barrier.z = WORLD.despawnZ + 4;
    }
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
