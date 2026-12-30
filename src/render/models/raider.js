import * as THREE from 'three';
import { createColoredGeometryBuilder } from './coloredGeometry.js';
import { createChassisBuilder } from './chassis.js';

const INK = 0x263541;
const TIRE = 0x27323d;
const STEEL = 0x98aab9;
const GLASS = 0x34516a;
const TAIL = 0xff655b;
const PALETTES = {
  gacha: { body: 0xe6af32, accent: 0x67efd3 },
  beatbot: { body: 0xa77bdb, accent: 0x63e9ee },
  pursuer: { body: 0xe08648, accent: 0xffc47c },
  truck: { body: 0x8c9f69, accent: 0xf1d37b },
  bomber: { body: 0xc96d42, accent: 0xffce72 },
  boss: { body: 0xbf5261, accent: 0xffa385 },
  weaver: { body: 0x8b77bb, accent: 0xd9d0ff },
  seeker: { body: 0xb94d55, accent: 0xffa486 },
  sniper: { body: 0x6684a6, accent: 0xc6dafa },
  ravager: { body: 0xa97958, accent: 0xffb977 },
  harbinger: { body: 0xa9914c, accent: 0xffd368 },
};

function createRaiderParts(kind) {
  const { parts, add, box, loft, rod } = createChassisBuilder();
  const { body, accent } = PALETTES[kind];
  const heavy = ['truck', 'gacha', 'bomber', 'boss', 'harbinger'].includes(kind);
  const axleZ = heavy ? [-1.40, 0.72, 1.44] : [-1.38, 1.38];
  const wheelX = heavy ? 0.89 : 0.84;

  for (const side of [-1, 1]) {
    for (const z of axleZ) {
      add(new THREE.CylinderGeometry(0.40, 0.40, 0.34, 8).rotateZ(Math.PI / 2), TIRE, { x: side * wheelX, y: 0.40, z });
      add(new THREE.CylinderGeometry(0.21, 0.21, 0.36, 6).rotateZ(Math.PI / 2), STEEL, { x: side * wheelX, y: 0.40, z });
    }
  }

  if (kind === 'bomber') {
    // Volatile fuel carrier: two bright tanks, hazard bands and circular
    // rear caps distinguish the blast opportunity from a supply truck.
    box(INK, 1.42, 0.24, 4.10, 0, 0.43, 0);
    loft(body, [[-2.04, 0.72, 0.55, 0.88], [-1.55, 0.78, 0.55, 1.22], [-0.6, 0.78, 0.55, 1.25]]);
    box(GLASS, 1.36, 0.30, 0.05, 0, 1.12, -1.71, { rx: -0.30 });
    box(accent, 1.45, 0.10, 0.94, 0, 1.28, -1.06);
    box(STEEL, 1.70, 0.15, 2.42, 0, 0.59, 0.83);
    for (const side of [-1, 1]) {
      const x = side * 0.45;
      rod(0xf28445, [x, 0.99, -0.37], [x, 0.99, 1.91], 0.34, 10);
      for (const z of [0.03, 1.40]) rod(0xffd881, [x, 0.99, z - 0.09], [x, 0.99, z + 0.09], 0.356, 10);
      add(new THREE.CircleGeometry(0.30, 10), accent, { x, y: 0.99, z: 1.916 });
      box(INK, 0.24, 0.24, 0.018, x, 0.99, 1.928, { rz: Math.PI / 4 });
      box(TAIL, 0.26, 0.12, 0.055, side * 0.57, 0.54, 2.07);
    }
    box(STEEL, 1.56, 0.14, 0.16, 0, 0.46, 2.08);
    return parts;
  }

  if (kind === 'beatbot') {
    box(INK, 1.55, 0.28, 3.0, 0, 0.53, 0);
    box(body, 1.45, 1.05, 2.5, 0, 1.02, 0);
    box(accent, 1.49, 0.12, 2.52, 0, 1.57, 0);
    for (const side of [-1, 1]) {
      rod(INK, [side * 0.38, 1.03, 1.24], [side * 0.38, 1.03, 1.38], 0.34, 12);
      rod(accent, [side * 0.38, 1.03, 1.38], [side * 0.38, 1.03, 1.42], 0.22, 12);
    }
    return parts;
  }
  if (kind === 'truck' || kind === 'gacha') {
    // Tall cab with a separately coloured cargo container and rear straps.
    box(INK, 1.38, 0.22, 4.25, 0, 0.43, 0);
    loft(body, [
      [-2.04, 0.79, 0.55, 1.20], [-1.62, 0.82, 0.55, 1.55],
      [-0.57, 0.81, 0.55, 1.55],
    ]);
    box(GLASS, 1.39, 0.38, 0.05, 0, 1.28, -1.81, { rx: -0.32 });
    box(accent, 1.62, 0.09, 1.03, 0, 1.57, -1.09);
    box(kind === 'gacha' ? body : 0x4f5c49, 1.52, 1.05, 2.43, 0, 1.12, 0.71);
    box(body, 1.43, 0.92, 0.045, 0, 1.12, 1.95);
    box(accent, 1.36, 0.12, 0.055, 0, 1.12, 1.984);
    for (const side of [-1, 1]) {
      box(accent, 0.12, 0.94, 0.055, side * 0.38, 1.12, 1.984);
      box(INK, 0.06, 0.80, 2.21, side * 0.78, 1.12, 0.71);
      box(TAIL, 0.27, 0.12, 0.06, side * 0.58, 0.53, 2.10);
    }
    box(STEEL, 1.48, 0.14, 0.15, 0, 0.43, 2.10);
    return parts;
  }

  if (heavy) {
    // Full-width plated assault vehicle. Bulwark has rear-facing barrels,
    // Harbinger has two elevated artillery pods.
    loft(INK, [[-2.13, 0.89, 0.32, 0.68], [2.13, 0.89, 0.32, 0.68]]);
    loft(body, [
      [-2.10, 0.79, 0.55, 0.96], [-1.35, 0.91, 0.52, 1.28],
      [1.55, 0.91, 0.52, 1.30], [2.10, 0.77, 0.55, 1.05],
    ]);
    loft(GLASS, [[-1.42, 0.66, 1.03, 1.30], [-0.84, 0.60, 1.03, 1.62], [0.58, 0.64, 1.03, 1.62], [1.13, 0.70, 1.03, 1.30]]);
    box(accent, 1.26, 0.10, 1.28, 0, 1.66, -0.12);
    box(INK, 1.57, 0.40, 0.10, 0, 0.83, 2.11);
    for (const side of [-1, 1]) {
      box(body, 0.20, 0.24, 2.85, side * 0.91, 0.91, 0.05);
      box(accent, 0.12, 0.09, 0.75, side * 0.94, 1.08, 1.25);
      box(TAIL, 0.37, 0.12, 0.045, side * 0.53, 0.85, 2.18);
      if (kind === 'boss') {
        box(INK, 0.39, 0.30, 0.56, side * 0.39, 1.72, 0.65);
        rod(STEEL, [side * 0.39, 1.75, 0.73], [side * 0.39, 1.75, 1.91], 0.12, 8);
        rod(INK, [side * 0.39, 1.75, 1.75], [side * 0.39, 1.75, 2.01], 0.17, 8);
        add(new THREE.CircleGeometry(0.12, 8), INK, { x: side * 0.39, y: 1.75, z: 2.02 });
      } else {
        box(INK, 0.48, 0.43, 1.60, side * 0.56, 1.64, 0.16);
        box(accent, 0.44, 0.34, 0.10, side * 0.56, 1.64, 0.99);
        for (const offset of [-0.11, 0.11]) {
          rod(INK, [side * 0.56 + offset, 1.64, 0.95], [side * 0.56 + offset, 1.64, 1.10], 0.078, 6);
        }
      }
    }
    return parts;
  }

  // Fast raiders use the same wheelbase but have separate body profiles,
  // rear treatments and roof weapons instead of an exposed shared cage.
  const slim = kind === 'weaver' || kind === 'sniper';
  const ram = kind === 'seeker' || kind === 'ravager';
  loft(INK, [[-2.00, 0.68, 0.34, 0.59], [2.03, 0.72, 0.34, 0.60]]);
  loft(body, [
    [-2.07, ram ? 0.78 : 0.62, 0.45, ram ? 0.86 : 0.66],
    [-1.27, slim ? 0.68 : 0.82, 0.44, ram ? 1.00 : 0.79],
    [0.72, slim ? 0.66 : 0.82, 0.44, 0.89],
    [1.66, 0.81, 0.44, ram ? 1.01 : 0.78],
    [2.01, 0.72, 0.44, 0.72],
  ]);
  loft(GLASS, [
    [-0.99, 0.50, 0.82, 0.92], [-0.55, slim ? 0.44 : 0.55, 0.82, ram ? 1.41 : 1.27],
    [0.31, slim ? 0.44 : 0.55, 0.82, ram ? 1.41 : 1.27], [0.91, 0.57, 0.82, 0.94],
  ]);
  box(accent, slim ? 0.93 : 1.13, 0.09, 0.91, 0, ram ? 1.43 : 1.29, -0.12);
  box(INK, 1.28, 0.20, 0.08, 0, 0.66, 2.05);
  for (const side of [-1, 1]) {
    box(TAIL, 0.38, 0.12, 0.04, side * 0.42, 0.67, 2.10);
    if (ram) {
      box(body, 0.20, 0.24, 0.86, side * 0.88, 0.79, 1.38);
      box(accent, 0.12, 0.10, 0.63, side * 0.94, 0.94, 1.38);
    }
  }
  if (kind === 'pursuer') {
    box(INK, 1.45, 0.08, 0.29, 0, 1.07, 1.69);
    for (const side of [-1, 1]) box(STEEL, 0.11, 0.24, 0.13, side * 0.55, 0.94, 1.69);
    box(accent, 0.52, 0.12, 0.28, 0, 1.36, 0.10);
  } else if (kind === 'weaver') {
    box(accent, 1.40, 0.075, 0.28, 0, 1.25, 1.72);
    for (const side of [-1, 1]) {
      box(INK, 0.09, 0.40, 0.16, side * 0.58, 1.07, 1.72);
      box(accent, 0.11, 0.18, 0.62, side * 0.68, 0.70, 0.94);
    }
  } else if (kind === 'sniper') {
    box(INK, 0.49, 0.25, 0.52, 0, 1.43, 0.04);
    rod(STEEL, [0, 1.46, -0.14], [0, 1.46, -2.25], 0.09);
    rod(INK, [0, 1.46, -2.18], [0, 1.46, -2.52], 0.13);
  } else {
    box(INK, 1.60, 0.24, 0.32, 0, 0.59, -2.12);
    box(accent, 1.22, 0.12, 0.08, 0, 0.64, -2.30);
    if (kind === 'ravager') {
      // Prominent rear engine and twin pipes, plus the front ram horns.
      box(INK, 0.82, 0.27, 0.78, 0, 1.15, 1.36);
      for (const side of [-1, 1]) {
        rod(STEEL, [side * 0.53, 0.70, -2.16], [side * 0.60, 1.12, -2.43], 0.08, 6);
        rod(STEEL, [side * 0.42, 1.20, 1.24], [side * 0.42, 1.55, 1.69], 0.10, 6);
      }
    } else {
      box(accent, 0.72, 0.15, 0.31, 0, 1.58, 0.04);
      box(0xfff1ca, 0.42, 0.08, 0.045, 0, 1.60, 0.21);
    }
  }
  return parts;
}

// Each enemy is still a single pooled fill mesh with one ink pass.
export function createRaiderGeometry(kind) {
  const builder = createColoredGeometryBuilder();
  for (const part of createRaiderParts(kind)) builder.add(part.geometry, part.color);
  return builder.build({ compact: true });
}
