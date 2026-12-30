import { OBSTACLES, WORLD } from '../core/config.js';
import { sweptOverlap } from '../core/utils.js';

function collisionHalfWidth(barrier, playerHalfWidth) {
  return playerHalfWidth + (barrier.halfWidth ?? OBSTACLES.barricade.width / 2);
}

export function barrierOverlapsCar(barrier, carX, playerHalfWidth = WORLD.carCollisionHalfWidth) {
  const halfDepth = barrier.halfDepth ?? WORLD.barrierHalfDepth;
  return (
    Math.abs(barrier.x - carX) < collisionHalfWidth(barrier, playerHalfWidth) &&
    barrier.z + halfDepth > WORLD.carFrontZ &&
    barrier.z - halfDepth < WORLD.carRearZ
  );
}

export function barrierThreatensCar(barrier, carX, speed = WORLD.baseSpeed, playerHalfWidth = WORLD.carCollisionHalfWidth) {
  const dx = Math.abs(barrier.x - carX);
  const halfDepth = barrier.halfDepth ?? WORLD.barrierHalfDepth;
  const maxZ = WORLD.carFrontZ - halfDepth;
  const minZ = maxZ - Math.max(1, speed * WORLD.closeCallWindowSeconds);
  return barrier.z > minZ && barrier.z < maxZ && dx < collisionHalfWidth(barrier, playerHalfWidth) + WORLD.closeCallThreatPad;
}

export function barrierPassedCar(barrier) {
  return barrier.z - (barrier.halfDepth ?? WORLD.barrierHalfDepth) > WORLD.carRearZ;
}

export function pickupOverlapsCar(pickup, carX) {
  return (
    sweptOverlap(pickup.z, pickup.prevZ, WORLD.pickupNearZ, WORLD.pickupFarZ) &&
    Math.abs(pickup.x - carX) < WORLD.pickupHalfWidth
  );
}

export function roundHitsBarrier(round, barrier) {
  const tolerance = barrier.type === 'tyre' || barrier.health > 0 ? 0.45 : 0.05;
  if (Math.abs(barrier.x - round.x) > tolerance) return false;
  const halfDepth = barrier.halfDepth ?? WORLD.barrierHalfDepth;
  const previousRelative = round.prevZ - barrier.prevZ - halfDepth;
  const relative = round.z - barrier.z - halfDepth;
  return previousRelative > 0 && relative <= 0;
}
