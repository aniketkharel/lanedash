import { WORLD } from '../core/config.js';

export const BOSS_INFO = {
  boss: { name: 'BULWARK', moveScale: 0.55 },
  ravager: { name: 'RAVAGER', moveScale: 0.68 },
  harbinger: { name: 'HARBINGER', moveScale: 0.62 },
};
export const BOSS_TYPES = Object.keys(BOSS_INFO);
export const isBossType = type => Object.hasOwn(BOSS_INFO, type);
export const RAIDER_HP = { gacha: 3, beatbot: 1, pursuer: 2, truck: 3, bomber: 2, boss: 5, weaver: 1, seeker: 2, sniper: 2, ravager: 6, harbinger: 6 };
export const RAIDER_REWARD = { gacha: 16, beatbot: 7, pursuer: 8, truck: 18, bomber: 14, boss: 30, weaver: 6, seeker: 12, sniper: 12, ravager: 36, harbinger: 34 };
export const RAIDER_TYPES = ['gacha', 'beatbot', 'pursuer', 'truck', 'bomber', 'boss', 'weaver', 'seeker', 'sniper', 'ravager', 'harbinger'];

export function planRaidEncounter(run, plan, time, options = {}) {
  if (!run.enabled || plan.setPiece || !plan.barriers.length) return;
  const obstacle = plan.barriers[0];
  let kind;
  if (!run.bossActive && time >= run.nextBoss && !run.finalBoss) {
    kind = BOSS_TYPES[(run.bossIndex ?? 0) % BOSS_TYPES.length];
    run.bossIndex = (run.bossIndex ?? 0) + 1;
    run.bossActive = true;
    run.bossAttackCooldown = 2;
    run.warningLane = -1;
    run.warningLanes = [];
    run.warningTime = 0;
    const interval = options.bossInterval ?? 45;
    run.nextBoss = time + interval;
    if (time >= 120) run.nextBoss = Math.max(165, run.nextBoss);
  } else if (options.arcade && (time < (run.nextArcadeEncounter ?? 12) || options.activeEnemies >= (options.difficulty > 0.65 ? 2 : 1))) {
    return;
  } else if (time >= run.nextTruck) {
    kind = options.arcade ? 'gacha' : 'truck';
    run.nextTruck = time + 28;
  } else if (time >= run.nextPursuer) {
    kind = options.arcade ? 'beatbot' : 'pursuer';
    run.nextPursuer = time + 25;
  } else if (time >= run.nextWeaver) {
    kind = options.arcade ? 'beatbot' : 'weaver';
    run.nextWeaver = time + 40;
  } else if (options.arcade && time >= (run.nextBumper ?? 24)) {
    kind = 'bumper';
    run.nextBumper = time + 24;
  } else if (time >= run.nextSeeker && (!options.arcade || options.difficulty >= 0.45)) {
    kind = 'seeker';
    run.nextSeeker = time + 45;
  } else if (time >= run.nextSniper && (!options.arcade || options.difficulty >= 0.65)) {
    kind = 'sniper';
    run.nextSniper = time + 50;
  } else if (options.bombers !== false && time >= run.nextBomber && plan.barriers.length > 1) {
    kind = 'bomber';
    run.nextBomber = time + 35;
    plan.barriers[1].kind = 'cargo';
  }
  if (!kind) return;
  obstacle.kind = kind;
  if (options.arcade) run.nextArcadeEncounter = time + Math.max(5, 13 - (options.difficulty ?? 0) * 5 - Math.min(2, (options.score ?? 0) / 20000));
  if (kind === 'bumper') return;
  // Encounter ammunition remains in the reachable safe lane and precedes the target.
  plan.ammo = { lane: plan.coinLane, z: obstacle.z + (isBossType(kind) ? 48 : 30), count: isBossType(kind) ? WORLD.ammoMagazine : 3 };
  if (isBossType(kind) && plan.barriers.length > 1) plan.barriers[1].kind = 'fuel';
}

export function resetRaidBarrier(barrier, run) {
  barrier.health = RAIDER_HP[barrier.type] || 0;
  if (isBossType(barrier.type) && run.nextBoss >= 165) barrier.health += 1;
  barrier.maxHealth = barrier.health;
  barrier.homeX = barrier.x;
  barrier.drop = 0;
  barrier.y = 0;
  barrier.pursuitTime = 0;
  barrier.pursuit = false;
  barrier.pursuitLane = undefined;
  barrier.pursuitVX = 0;
  barrier.pursuitSpeed = 0;
  barrier.weaveLane = undefined;
  barrier.weaveDir = 1;
  barrier.weaveTimer = 0.55;
  barrier.weaveVX = 0;
  barrier.seekLane = barrier.x;
  barrier.seekVX = 0;
  barrier.seekCooldown = 0.35;
  barrier.phase = 1;
  barrier.trailCooldown = 1.1;
  barrier.finalBoss = isBossType(barrier.type) && run.nextBoss >= 165;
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


function steerLane(barrier, targetX, dt, speed, accel, key) {
  const dx = targetX - barrier.x;
  const desired = Math.max(-speed, Math.min(speed, dx * 1.8));
  const step = accel * dt;
  barrier[key] += Math.max(-step, Math.min(step, desired - barrier[key]));
  barrier.x += barrier[key] * dt;
  if (Math.abs(targetX - barrier.x) < 0.01 && Math.abs(barrier[key]) < 0.05) {
    barrier.x = targetX;
    barrier[key] = 0;
  }
  barrier.homeX = barrier.x;
  if (barrier.root) barrier.root.rotation.y = -Math.max(-0.16, Math.min(0.16, barrier[key] * 0.055));
}

// Ravagers home toward the player's lane; their second phase turns faster and lays fuel.
export function updateRavager(barrier, dt, carX) {
  if (barrier.seekLane === undefined) {
    barrier.seekLane = barrier.x;
    barrier.seekVX = 0;
    barrier.seekCooldown = 0.35;
  }
  const phase = barrier.phase ?? 1;
  barrier.seekCooldown = Math.max(0, barrier.seekCooldown - dt);
  if (barrier.z < -14 && barrier.z > -94 && barrier.seekCooldown <= 0) {
    const target = carX <= -WORLD.laneStep * 0.5 ? WORLD.lanes[0]
      : carX >= WORLD.laneStep * 0.5 ? WORLD.lanes[2] : WORLD.lanes[1];
    if (Math.abs(target - barrier.seekLane) > 0.1) {
      barrier.seekLane = target;
      barrier.seekCooldown = phase >= 2 ? 1.0 : 1.65;
    } else {
      barrier.seekCooldown = 0.28;
    }
  }
  steerLane(barrier, barrier.seekLane, dt, phase >= 2 ? 1.95 : 1.1, phase >= 2 ? 3.4 : 2.0, 'seekVX');
}

// Weavers pick a serpentine lane, settle into it, then move on after a short dwell.
const WEAVE_SPEED = 2.8;
const WEAVE_ACCEL = 6.5;
const WEAVE_DWELL = 0.75;
export function updateWeaver(barrier, dt) {
  if (barrier.weaveLane === undefined) {
    let lane = 0;
    let best = Infinity;
    for (let index = 0; index < WORLD.lanes.length; index += 1) {
      const gap = Math.abs(barrier.x - WORLD.lanes[index]);
      if (gap < best) { best = gap; lane = index; }
    }
    barrier.weaveLane = lane;
    barrier.weaveDir = lane >= WORLD.lanes.length - 1 ? -1 : 1;
    barrier.weaveTimer = 0.55;
    barrier.weaveVX = 0;
  }
  const targetX = WORLD.lanes[barrier.weaveLane];
  if (Math.abs(barrier.x - targetX) < 0.04) {
    barrier.weaveTimer -= dt;
    if (barrier.weaveTimer <= 0) {
      let next = barrier.weaveLane + barrier.weaveDir;
      if (next < 0 || next >= WORLD.lanes.length) {
        barrier.weaveDir *= -1;
        next = barrier.weaveLane + barrier.weaveDir;
      }
      barrier.weaveLane = next;
      barrier.weaveTimer = WEAVE_DWELL;
    }
  }
  steerLane(barrier, WORLD.lanes[barrier.weaveLane], dt, WEAVE_SPEED, WEAVE_ACCEL, 'weaveVX');
}

// Seekers line up with the player's lane using slow, damped steering and lane locks.
// They commit early enough for the player to read and dodge the ram.
const SEEKER_SPEED = 3.0;
const SEEKER_ACCEL = 7;
export function updateSeeker(barrier, dt, carX) {
  if (barrier.seekLane === undefined) {
    barrier.seekLane = barrier.x;
    barrier.seekVX = 0;
    barrier.seekCooldown = 0.35;
  }
  barrier.seekCooldown = Math.max(0, barrier.seekCooldown - dt);
  if (barrier.z < -58 && barrier.seekCooldown <= 0) {
    const target = carX <= -WORLD.laneStep * 0.5 ? WORLD.lanes[0]
      : carX >= WORLD.laneStep * 0.5 ? WORLD.lanes[2] : WORLD.lanes[1];
    if (Math.abs(target - barrier.seekLane) > 0.1) {
      barrier.seekLane = target;
      barrier.seekCooldown = 1.35;
    } else {
      barrier.seekCooldown = 0.25;
    }
  }
  steerLane(barrier, barrier.seekLane, dt, SEEKER_SPEED, SEEKER_ACCEL, 'seekVX');
}

function laneFreeAt(lane, z, span, barriers, boss) {
  const laneX = WORLD.lanes[lane];
  return !barriers.some(barrier => barrier.active && !barrier.hit && barrier !== boss
    && Math.abs(barrier.x - laneX) < WORLD.laneStep * 0.55 && Math.abs(barrier.z - z) < span);
}

export function advanceBossAttack(run, barriers, dt, playerLane, spawn) {
  if (run.bossActive) {
    const boss = barriers.find(barrier => barrier.active && !barrier.hit && isBossType(barrier.type));
    if (!boss || boss.passed || boss.z < -90 || boss.z > -12) {
      if (!boss || boss.passed || boss.z > -12) {
        run.warningLane = -1;
        run.warningLanes = [];
        run.warningTime = 0;
      }
      return;
    }
    const phase = boss.phase ?? 1;
    if (boss.type === 'ravager') {
      run.warningLane = -1;
      run.warningLanes = [];
      run.warningTime = 0;
      if (phase >= 2) {
        boss.trailCooldown = Math.max(0, (boss.trailCooldown ?? 1.1) - dt);
        if (boss.trailCooldown <= 0) {
          const laneIndex = WORLD.lanes.reduce((best, x, index) => (
            Math.abs(x - boss.x) < Math.abs(WORLD.lanes[best] - boss.x) ? index : best
          ), 0);
          const z = boss.z + 14;
          if (z < -16 && laneFreeAt(laneIndex, z, 7, barriers, boss)) {
            spawn(laneIndex, z, 'fuel');
            boss.trailCooldown = 2.5;
          } else {
            boss.trailCooldown = 0.4;
          }
        }
      }
      return;
    }

    if (run.warningLane >= 0) {
      run.warningTime -= dt;
      if (run.warningTime > 0) return;
      const lanes = run.warningLanes?.length ? run.warningLanes.slice() : [run.warningLane];
      run.warningLane = -1;
      run.warningLanes = [];
      run.warningTime = 0;
      if (boss.type === 'harbinger') {
        const lane = lanes[0];
        if (laneFreeAt(lane, -44, 5, barriers, boss)) spawn(lane, -44, 'tyre');
        if (laneFreeAt(lane, -30, 5, barriers, boss)) spawn(lane, -30, 'tyre');
        if (phase >= 2 && lanes.length > 1 && laneFreeAt(lanes[1], -38, 6, barriers, boss)) {
          spawn(lanes[1], -38, 'tyre');
        }
        run.bossAttackCooldown = phase >= 2 ? 2.4 : 2.8;
      } else {
        for (const lane of lanes) {
          if (laneFreeAt(lane, -34, 7, barriers, boss)) spawn(lane, -34, 'tyre');
        }
        run.bossAttackCooldown = phase >= 2 ? 1.9 : 2.4;
      }
      return;
    }
    run.bossAttackCooldown -= dt;
    if (run.bossAttackCooldown > 0) return;
    const other = playerLane === 1 ? (boss.x < 0 ? 2 : 0) : 1;
    const lanes = phase >= 2 || boss.type === 'harbinger' ? [playerLane, other] : [playerLane];
    run.warningLane = lanes[0];
    run.warningLanes = lanes;
    run.warningTime = boss.type === 'harbinger' ? 0.85 : (phase >= 2 ? 1.0 : 0.9);
    return;
  }

  const sniper = barriers.find(barrier => barrier.active && !barrier.hit && !barrier.passed
    && barrier.type === 'sniper' && barrier.z < -14 && barrier.z > -84);
  if (!sniper) {
    run.warningLane = -1;
    run.warningLanes = [];
    run.warningTime = 0;
    return;
  }
  if (run.warningLane >= 0) {
    run.warningTime -= dt;
    if (run.warningTime > 0) return;
    const lane = run.warningLane;
    run.warningLane = -1;
    run.warningLanes = [];
    const x = WORLD.lanes[lane];
    const occupied = barriers.some(barrier => barrier.active && !barrier.hit && barrier !== sniper
      && Math.abs(barrier.x - x) < WORLD.laneStep * 0.55 && barrier.z > -44 && barrier.z < -16);
    const escapeOpen = WORLD.lanes.some((laneX, index) => index !== lane
      && !barriers.some(barrier => barrier.active && !barrier.hit && barrier !== sniper
        && Math.abs(barrier.x - laneX) < WORLD.laneStep * 0.7 && barrier.z > -46 && barrier.z < 4));
    if (!occupied && escapeOpen) spawn(lane, -30, 'roadblock');
    run.sniperCooldown = occupied || !escapeOpen ? 1.2 : 3.0;
    return;
  }
  run.sniperCooldown = Math.max(0, (run.sniperCooldown ?? 0) - dt);
  if (run.sniperCooldown > 0) return;
  run.warningLane = playerLane;
  run.warningLanes = [playerLane];
  run.warningTime = 0.85;
}
