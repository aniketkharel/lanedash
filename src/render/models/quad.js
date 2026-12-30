import * as THREE from 'three';
import { COLORS } from '../../core/config.js';
import { createChassisBuilder } from './chassis.js';

export const QUAD_RIG = {
  muzzle: { x: 0.115, y: 1.13, z: -1.81 },
  exhaust: { x: 0.53, y: 0.49, z: 2.13 },
  plate: { y: 0.54, z: 2.08 },
};

const STEEL = 0x8296a3;
const DARK = 0x344653;
const TIRE = 0x303b44;
const SILVER = 0xb8cad0;

export function createQuadBodyParts() {
  const { parts, add, box, rod, loft } = createChassisBuilder();
  const body = { slot: 'body' };
  const trim = { slot: 'roof' };

  // Narrow motor housing and exposed tubular frame.
  loft(DARK, [[-1.88, 0.30, 0.35, 0.56], [-1.1, 0.43, 0.32, 0.72], [0.82, 0.43, 0.32, 0.72], [1.96, 0.31, 0.36, 0.55]]);
  loft(COLORS.body, [[-1.91, 0.30, 0.56, 0.76], [-1.32, 0.43, 0.55, 1.0], [-0.60, 0.32, 0.53, 1.12], [0.14, 0.25, 0.55, 0.91]], body);
  loft(COLORS.bodyTop, [[0.30, 0.27, 0.63, 0.83], [0.90, 0.44, 0.55, 0.83], [1.72, 0.43, 0.55, 0.76], [2.0, 0.27, 0.55, 0.66]], trim);
  loft(DARK, [[-0.48, 0.25, 0.91, 1.00], [0.06, 0.29, 0.90, 1.05], [0.72, 0.30, 0.84, 0.97], [1.05, 0.26, 0.79, 0.89]]);
  box(STEEL, 0.52, 0.40, 0.79, 0, 0.62, 0.20);
  for (const side of [-1, 1]) {
    const x = side * 0.84;
    // Independent suspension and small mudguards leave chunky tyres exposed.
    for (const z of [-1.38, 1.39]) {
      rod(STEEL, [side * 0.26, 0.46, z - 0.23], [x, 0.43, z], 0.065, 6);
      rod(DARK, [side * 0.30, 0.45, z + 0.21], [x, 0.43, z], 0.055, 6);
      rod(SILVER, [side * 0.35, 0.80, z], [x, 0.44, z], 0.057, 6);
      rod(COLORS.bodyTop, [side * 0.42, 0.76, z], [side * 0.65, 0.57, z], 0.092, 6, trim);
      loft(COLORS.body, [[z - 0.47, 0.19, 0.83, 0.88], [z - 0.26, 0.22, 0.93, 0.99], [z + 0.25, 0.22, 0.93, 0.99], [z + 0.45, 0.19, 0.83, 0.88]], { x: side * 0.77, slot: 'body' });
    }
    rod(STEEL, [side * 0.30, 0.48, -0.82], [side * 0.30, 0.48, 1.20], 0.07, 6);
    box(DARK, 0.40, 0.09, 0.70, side * 0.50, 0.44, 0.36);
    box(SILVER, 0.34, 0.025, 0.52, side * 0.50, 0.495, 0.36);
    box(COLORS.headlight, 0.27, 0.12, 0.05, side * 0.25, 0.76, -1.90);
    box(COLORS.tail, 0.32, 0.12, 0.04, side * 0.42, 0.68, 2.01, { outline: false });
    const ex = side * QUAD_RIG.exhaust.x;
    rod(STEEL, [ex, 0.49, 1.37], [ex, 0.49, 1.89], 0.085, 8);
    rod(SILVER, [ex, 0.49, 1.89], [ex, 0.49, QUAD_RIG.exhaust.z], 0.105, 8);
    add(new THREE.CircleGeometry(0.075, 8), DARK, { x: ex, y: QUAD_RIG.exhaust.y, z: QUAD_RIG.exhaust.z + 0.002, outline: false });
  }
  // Bumpers retain the existing collision envelope.
  rod(STEEL, [-0.53, 0.53, -2.10], [0.53, 0.53, -2.10], 0.07, 8);
  rod(STEEL, [-0.53, 0.43, 2.09], [0.53, 0.43, 2.09], 0.07, 8);
  box(DARK, 0.66, 0.13, 0.09, 0, 0.58, 2.03);
  box(DARK, 1.11, 0.08, 0.64, 0, 0.84, 1.53);
  box(COLORS.bodyTop, 0.63, 0.04, 0.45, 0, 0.90, 1.53, trim);
  for (const x of [-0.52, 0.52]) rod(STEEL, [x, 0.94, 1.19], [x, 0.94, 1.86], 0.045, 6);
  for (const z of [1.19, 1.86]) rod(STEEL, [-0.52, 0.94, z], [0.52, 0.94, z], 0.045, 6);
  // Handlebar and forward-mounted blasters.
  rod(STEEL, [0, 0.98, -0.78], [0, 1.42, -0.68], 0.055, 6);
  rod(STEEL, [-0.55, 1.42, -0.55], [0.55, 1.42, -0.55], 0.047, 6);
  for (const side of [-1, 1]) {
    rod(DARK, [side * 0.42, 1.42, -0.55], [side * 0.60, 1.42, -0.55], 0.069, 6);
    const { x, y, z } = QUAD_RIG.muzzle;
    rod(STEEL, [side * x, y, -1.20], [side * x, y, z], 0.062, 8);
    rod(DARK, [side * x, y, z + 0.13], [side * x, y, z], 0.084, 8);
  }
  return parts;
}

export function createQuadWheelParts() {
  const { parts, add } = createChassisBuilder();
  add(new THREE.CylinderGeometry(0.43, 0.43, 0.36, 12).rotateZ(Math.PI / 2), TIRE, { threshold: 36 });
  add(new THREE.CylinderGeometry(0.22, 0.22, 0.38, 10).rotateZ(Math.PI / 2), STEEL);
  add(new THREE.CylinderGeometry(0.10, 0.10, 0.40, 8).rotateZ(Math.PI / 2), DARK);
  for (let i = 0; i < 8; i += 1) {
    const angle = i * Math.PI / 4;
    add(new THREE.BoxGeometry(0.33, 0.045, 0.12), 0x4b5960, { y: Math.cos(angle) * 0.425, z: Math.sin(angle) * 0.425, rx: angle, outline: false });
  }
  return parts;
}
