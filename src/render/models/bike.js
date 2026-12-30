import * as THREE from 'three';
import { COLORS } from '../../core/config.js';
import { createChassisBuilder } from './chassis.js';

export const BIKE_RIG = {
  muzzle: { x: 0.31, y: 0.99, z: -1.52 },
  exhaust: { x: 0.32, y: 0.53, z: 1.90 },
  plate: { y: 0.80, z: 1.85 },
};

const STEEL = 0x899daa;
const DARK = 0x344653;
const RUBBER = 0x28343e;
const SILVER = 0xc0cdd0;

export function createBikeBodyParts() {
  const { parts, add, box, rod, loft } = createChassisBuilder();
  const body = { slot: 'body' };
  const trim = { slot: 'roof' };

  // Low, angular fairing, with a raised fuel tank and an open saddle.
  loft(COLORS.body, [[-1.58, 0.24, 0.92, 1.17], [-1.16, 0.41, 0.66, 1.28], [-0.63, 0.34, 0.47, 1.17], [-0.04, 0.25, 0.53, 0.95]], body);
  loft(COLORS.bodyTop, [[-0.94, 0.23, 1.20, 1.31], [-0.47, 0.34, 0.96, 1.36], [0.10, 0.27, 0.88, 1.16], [0.46, 0.18, 0.85, 1.01]], trim);
  loft(DARK, [[0.08, 0.20, 0.91, 1.02], [0.46, 0.25, 0.87, 1.00], [0.95, 0.22, 0.94, 1.05], [1.22, 0.16, 0.98, 1.06]]);
  loft(COLORS.body, [[0.56, 0.22, 0.72, 0.88], [1.04, 0.30, 0.72, 1.03], [1.59, 0.25, 0.79, 1.13], [1.90, 0.17, 0.81, 0.97]], body);
  // Exposed engine, twin frame rails and rear swingarm.
  box(STEEL, 0.47, 0.49, 0.59, 0, 0.68, 0.11);
  box(DARK, 0.51, 0.16, 0.63, 0, 0.43, 0.13);
  for (const side of [-1, 1]) {
    rod(STEEL, [side * 0.21, 1.09, -0.77], [side * 0.23, 0.51, 0.43], 0.055, 6);
    rod(DARK, [side * 0.23, 0.51, 0.43], [side * 0.17, 0.51, 1.48], 0.07, 6);
    rod(SILVER, [side * 0.21, 1.21, -0.95], [side * 0.17, 0.50, -1.62], 0.072, 8);
    rod(STEEL, [side * 0.18, 1.02, -1.10], [side * 0.17, 0.50, -1.62], 0.09, 8);
    rod(STEEL, [side * 0.22, 0.93, 0.90], [side * 0.18, 0.49, 1.48], 0.06, 6);
    box(DARK, 0.19, 0.065, 0.27, side * 0.30, 0.56, 0.61);
    for (const y of [0.62, 0.72, 0.82]) box(DARK, 0.03, 0.035, 0.40, side * 0.25, y, 0.06);
    const x = side * BIKE_RIG.exhaust.x;
    rod(STEEL, [side * 0.21, 0.45, 0.38], [x, BIKE_RIG.exhaust.y, 1.42], 0.082, 8);
    rod(SILVER, [x, BIKE_RIG.exhaust.y, 1.42], [x, BIKE_RIG.exhaust.y, BIKE_RIG.exhaust.z], 0.092, 8);
    add(new THREE.CircleGeometry(0.065, 8), DARK, { x, y: BIKE_RIG.exhaust.y, z: BIKE_RIG.exhaust.z + 0.002, outline: false });
    // Compact fairing-mounted guns, with the muzzle locations used by the projectile system.
    const muzzle = BIKE_RIG.muzzle;
    rod(DARK, [side * muzzle.x, muzzle.y, -0.96], [side * muzzle.x, muzzle.y, muzzle.z], 0.072, 8);
    rod(STEEL, [side * muzzle.x, muzzle.y, muzzle.z + 0.10], [side * muzzle.x, muzzle.y, muzzle.z], 0.088, 8);
    box(COLORS.headlight, 0.17, 0.095, 0.045, side * 0.15, 1.15, -1.59);
    box(COLORS.tail, 0.13, 0.10, 0.035, side * 0.09, 0.96, 1.91, { outline: false });
  }
  // Front mudguard and small wind deflector.
  loft(COLORS.body, [[-2.03, 0.14, 0.79, 0.84], [-1.82, 0.16, 0.94, 1.00], [-1.44, 0.16, 0.94, 1.00], [-1.26, 0.14, 0.82, 0.86]], body);
  loft(0x486779, [[-1.39, 0.21, 1.18, 1.24], [-1.07, 0.26, 1.28, 1.43], [-0.92, 0.22, 1.31, 1.42]]);
  rod(STEEL, [-0.44, 1.37, -0.75], [0.44, 1.37, -0.75], 0.041, 6);
  for (const side of [-1, 1]) rod(DARK, [side * 0.34, 1.37, -0.75], [side * 0.47, 1.37, -0.75], 0.057, 6);
  box(DARK, 0.21, 0.11, 0.20, 0, 1.35, -0.89);
  box(COLORS.bodyTop, 0.15, 0.035, 0.10, 0, 1.415, -0.89, trim);
  return parts;
}

export function createBikeWheelParts() {
  const { parts, add, rod } = createChassisBuilder();
  // Narrow road tyre around an open alloy rim. Both wheels share the same batch.
  add(new THREE.TorusGeometry(0.38, 0.11, 8, 16).rotateY(Math.PI / 2), RUBBER, { threshold: 39 });
  add(new THREE.TorusGeometry(0.28, 0.035, 5, 12).rotateY(Math.PI / 2), STEEL);
  add(new THREE.CylinderGeometry(0.10, 0.10, 0.22, 8).rotateZ(Math.PI / 2), SILVER);
  for (let i = 0; i < 5; i += 1) {
    const angle = i * Math.PI * 2 / 5;
    rod(STEEL, [0, 0, 0], [0, Math.cos(angle) * 0.28, Math.sin(angle) * 0.28], 0.025, 5);
  }
  return parts;
}
