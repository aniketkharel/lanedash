import * as THREE from 'three';
import { COLORS } from '../../core/config.js';
import { INK_COLOR } from '../ink.js';
import { createChassisBuilder } from './chassis.js';

// Keep the effects and projectile attachment points consistent with the
// model. The player wheels are still animated by car.js.
export const BUGGY_RIG = {
  muzzle: { x: 0.115, y: 1.67, z: -0.82 },
  exhaust: { x: 0.53, y: 0.27, z: 2.294 },
  plate: { y: 0.455, z: 2.22 },
};

const STEEL = 0x73879a;
const SILVER = 0xadbfc9;
const DARK = 0x3a4a59;
const GLASS = 0x29455d;
const TIRE = 0x29333d;
const INK = 0x273644;

export function createPlayerBodyParts() {
  const { parts, add, box, rod, loft, surface } = createChassisBuilder();
  const body = { slot: 'body' };
  const roof = { slot: 'roof' };

  // Wedge-nosed armoured rally chassis, with broad painted flanks and
  // raised quarter panels that leave the tyre sides visible.
  loft(DARK, [
    [-2.12, 0.65, 0.31, 0.56], [-1.70, 0.78, 0.31, 0.66],
    [1.67, 0.78, 0.31, 0.65], [2.12, 0.71, 0.33, 0.60],
  ]);
  loft(COLORS.body, [
    [-2.03, 0.65, 0.48, 0.70], [-1.55, 0.80, 0.44, 0.83],
    [-0.80, 0.78, 0.45, 0.99], [0.88, 0.78, 0.44, 0.99],
    [1.65, 0.81, 0.43, 0.87], [2.10, 0.74, 0.46, 0.78],
  ], body);
  for (const side of [-1, 1]) {
    for (const z of [-1.38, 1.39]) {
      loft(COLORS.bodyTop, [
        [z - 0.49, 0.15, 0.67, 0.79, 0.035],
        [z - 0.28, 0.24, 0.73, 1.00, 0.045],
        [z + 0.28, 0.24, 0.73, 1.00, 0.045],
        [z + 0.49, 0.15, 0.67, 0.79, 0.035],
      ], { x: side * 0.80, slot: 'body' });
      box(INK, 0.08, 0.13, 0.66, side * 1.00, 0.78, z);
      rod(STEEL, [side * 0.56, 0.37, z], [side * 0.85, 0.40, z], 0.055, 6);
    }
    box(DARK, 0.08, 0.18, 1.28, side * 0.79, 0.59, 0);
    box(COLORS.bodyTop, 0.035, 0.065, 1.06, side * 0.835, 0.70, 0, roof);
  }

  // Tinted, sharply sloped windshield and rear glass under an armoured roof.
  loft(GLASS, [
    [-0.96, 0.61, 0.94, 1.04], [-0.46, 0.56, 0.94, 1.45],
    [0.42, 0.56, 0.94, 1.45], [0.99, 0.64, 0.94, 1.04],
  ], { threshold: 18 });
  loft(COLORS.bodyTop, [
    [-0.51, 0.58, 1.43, 1.51, 0.028],
    [-0.40, 0.62, 1.43, 1.53, 0.028],
    [0.36, 0.62, 1.43, 1.53, 0.028],
    [0.48, 0.58, 1.42, 1.50, 0.028],
  ], roof);
  for (const side of [-1, 1]) {
    rod(COLORS.body, [side * 0.61, 1.04, -0.96], [side * 0.57, 1.45, -0.46], 0.052, 6, body);
    rod(COLORS.body, [side * 0.57, 1.45, 0.42], [side * 0.64, 1.04, 0.99], 0.053, 6, body);
    rod(COLORS.body, [side * 0.58, 0.99, 0.16], [side * 0.57, 1.45, 0.16], 0.043, 6, body);
  }
  // Broad diagonal glare on the sloping rear glass, without fine hatch noise.
  function glassPoint(x, z) { return [x, 1.45 - (z - 0.42) * (0.41 / 0.57) + 0.013, z]; }
  for (const offset of [-0.18, 0.02]) {
    surface(0xb5ebed, [
      glassPoint(offset - 0.13, 0.83), glassPoint(offset - 0.075, 0.83),
      glassPoint(offset + 0.19, 0.53), glassPoint(offset + 0.135, 0.53),
    ], { outline: false });
  }

  // Strong front/rear graphic details make the car legible at phone size.
  box(DARK, 1.36, 0.21, 0.12, 0, 0.56, -2.12);
  box(STEEL, 0.72, 0.09, 0.035, 0, 0.6, -2.19);
  box(DARK, 1.39, 0.22, 0.14, 0, 0.51, 2.14);
  box(STEEL, 1.36, 0.07, 0.055, 0, 0.39, 2.20);
  box(INK, 1.39, 0.22, 0.065, 0, 0.73, 2.11);
  for (const side of [-1, 1]) {
    box(COLORS.headlight, 0.37, 0.13, 0.045, side * 0.46, 0.73, -2.04);
    box(COLORS.tail, 0.45, 0.13, 0.035, side * 0.45, 0.73, 2.15, { outline: false });
    box(COLORS.tailHot, 0.30, 0.025, 0.018, side * 0.45, 0.765, 2.172, { outline: false });
    const x = side * BUGGY_RIG.exhaust.x;
    rod(STEEL, [x, 0.34, 1.77], [x, BUGGY_RIG.exhaust.y, 2.08], 0.08);
    rod(SILVER, [x, BUGGY_RIG.exhaust.y, 2.08], [x, BUGGY_RIG.exhaust.y, BUGGY_RIG.exhaust.z], 0.097);
    add(new THREE.CircleGeometry(0.071, 8), INK_COLOR, { x, y: BUGGY_RIG.exhaust.y, z: BUGGY_RIG.exhaust.z + 0.001, outline: false });
  }

  // Compact roof turret: the barrel origins deliberately match BUGGY_RIG.
  add(new THREE.CylinderGeometry(0.28, 0.31, 0.08, 8), DARK, { y: 1.54, z: 0.10 });
  box(STEEL, 0.46, 0.18, 0.40, 0, 1.65, 0.08);
  box(COLORS.bodyTop, 0.41, 0.04, 0.35, 0, 1.76, 0.08, roof);
  for (const side of [-1, 1]) {
    const x = side * BUGGY_RIG.muzzle.x;
    const { y, z } = BUGGY_RIG.muzzle;
    rod(STEEL, [x, y, -0.12], [x, y, z], 0.057);
    rod(DARK, [x, y, z + 0.13], [x, y, z], 0.077);
    add(new THREE.CircleGeometry(0.043, 8), INK, { x, y, z: z - 0.001, rx: Math.PI, outline: false });
  }
  return parts;
}

export function createPlayerWheelParts() {
  const { parts, add } = createChassisBuilder();
  add(new THREE.CylinderGeometry(0.378, 0.378, 0.306, 12).rotateZ(Math.PI / 2), TIRE, { threshold: 36 });
  add(new THREE.CylinderGeometry(0.208, 0.208, 0.32, 10).rotateZ(Math.PI / 2), STEEL, { threshold: 32 });
  add(new THREE.CylinderGeometry(0.125, 0.125, 0.334, 8).rotateZ(Math.PI / 2), DARK);
  add(new THREE.CylinderGeometry(0.065, 0.065, 0.344, 8).rotateZ(Math.PI / 2), SILVER);
  for (let i = 0; i < 6; i += 1) {
    const angle = i * Math.PI / 3;
    add(new THREE.BoxGeometry(0.30, 0.027, 0.10), 0x39434b, {
      y: Math.cos(angle) * 0.373, z: Math.sin(angle) * 0.373, rx: angle, outline: false,
    });
  }
  return parts;
}
