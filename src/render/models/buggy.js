import * as THREE from 'three';
import { COLORS } from '../../core/config.js';
import { INK_COLOR } from '../ink.js';

export const BUGGY_RIG = {
  muzzle: { x: 0.115, y: 1.67, z: -0.82 },
  exhaust: { x: 0.53, y: 0.27, z: 2.294 },
  plate: { y: 0.455, z: 2.22 },
};

const FRAME = 0x6a8494;
const STEEL = 0xc8d7df;
const DARK = 0x34485c;
const SHOCK = 0xf0ad55;
const LUG = 0x6d8594;
const SPOKE = 0xabc0cc;
const VARIANTS = {
  player: { body: COLORS.body, roof: COLORS.bodyTop },
  pursuer: { body: 0xf08b4f, roof: 0xffc08e },
  truck: { body: 0x9db88f, roof: 0xf2d69f },
  boss: { body: 0xe14b5e, roof: 0xff8b7c },
  weaver: { body: 0x35c9c2, roof: 0xb9fff3 },
  seeker: { body: 0x9b7bff, roof: 0xe6d7ff },
  sniper: { body: 0x7c91c9, roof: 0xe8f0ff },
  ravager: { body: 0x8b46c9, roof: 0xd9b4ff },
  harbinger: { body: 0xd0a13e, roof: 0xffe2a0 },
};

// All four rigs share open wheels, a tubular chassis and visible suspension.
// Parts are baked by the caller; nothing here is created during a run.
export function createBuggyParts(kind = 'player', { includeWheels = true } = {}) {
  const palette = VARIANTS[kind];
  const player = kind === 'player';
  const truck = kind === 'truck';
  const boss = kind === 'boss';
  const weaver = kind === 'weaver';
  const seeker = kind === 'seeker';
  const sniper = kind === 'sniper';
  const ravager = kind === 'ravager';
  const harbinger = kind === 'harbinger';
  const parts = [];

  function add(geometry, color, { x = 0, y = 0, z = 0, rx = 0, rz = 0, slot, outline = true, threshold = 28 } = {}) {
    geometry.rotateX(rx).rotateZ(rz).translate(x, y, z);
    parts.push({ geometry, color, slot, outline, threshold });
  }

  function box(color, w, h, d, x, y, z, options = {}) {
    add(new THREE.BoxGeometry(w, h, d), color, { x, y, z, ...options });
  }

  function paint(slot, w, h, d, x, y, z, options = {}) {
    box(palette[slot], w, h, d, x, y, z, { ...options, slot: player ? slot : undefined });
  }

  function rod(a, b, radius, color, segments = 6, slot) {
    const start = new THREE.Vector3(...a);
    const end = new THREE.Vector3(...b);
    const delta = end.clone().sub(start);
    const mesh = new THREE.CylinderGeometry(radius, radius, delta.length(), player ? segments : Math.min(segments, 5));
    mesh.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), delta.normalize()));
    mesh.translate(...start.lerp(end, 0.5).toArray());
    parts.push({ geometry: mesh, color, slot: player ? slot : undefined, threshold: slot ? 34 : 65 });
  }

  function wheel(x, z) {
    if (!includeWheels) return;
    add(new THREE.CylinderGeometry(0.42, 0.42, 0.34, player ? 10 : 8).rotateZ(Math.PI / 2), COLORS.tire, { x, y: 0.425, z, threshold: 35 });
    add(new THREE.CylinderGeometry(0.23, 0.23, 0.36, player ? 8 : 6).rotateZ(Math.PI / 2), STEEL, { x, y: 0.425, z, threshold: 35 });
    if (player) add(new THREE.CylinderGeometry(0.12, 0.12, 0.373, 8).rotateZ(Math.PI / 2), DARK, { x, y: 0.425, z });
    if (player && z > 0) {
      for (let i = 0; i < 6; i += 1) {
        const angle = i * Math.PI / 3;
        box(LUG, 0.28, 0.025, 0.11, x, 0.425 + Math.cos(angle) * 0.413, z + Math.sin(angle) * 0.413, { rx: angle, outline: false });
      }
    }
  }

  function suspension(side, z) {
    const hub = [side * 0.87, player ? 0.383 : 0.425, z];
    const mount = [side * 0.43, 0.94, z - 0.05];
    rod([side * 0.36, 0.31, z - 0.29], hub, 0.045, STEEL);
    if (player) rod([side * 0.36, 0.31, z + 0.29], hub, 0.045, FRAME);
    rod(hub, mount, 0.064, STEEL);
    // A few broad coil bands read at gameplay scale without dense spring geometry.
    const axis = new THREE.Vector3(...mount).sub(new THREE.Vector3(...hub));
    for (let i = 0; i < (player ? 3 : 1); i += 1) {
      const center = new THREE.Vector3(...hub).addScaledVector(axis, 0.32 + i * 0.19);
      const end = center.clone().addScaledVector(axis, 0.055);
      rod(center.toArray(), end.toArray(), 0.093, SHOCK);
    }
  }

  // Low floor, longitudinal rails and front/rear bumpers. No wheel arches.
  box(DARK, 0.96, 0.12, 3.58, 0, 0.29, 0);
  box(FRAME, 0.24, 0.14, 3.64, 0, 0.39, 0);
  for (const side of [-1, 1]) {
    rod([side * 0.46, 0.35, -1.99], [side * 0.46, 0.35, 1.97], 0.07, FRAME);
    if (player) {
      rod([side * 0.46, 0.35, -1.99], [side * 0.28, 0.65, -2.05], 0.055, STEEL);
      rod([side * 0.46, 0.35, 1.97], [side * 0.40, 0.63, 2.03], 0.055, STEEL);
    }
    paint('body', player ? 0.12 : 0.11, boss ? 0.44 : 0.34, 1.55, side * 0.52, 0.58, -0.08, { rz: -side * 0.10 });
    if (player) paint('roof', 0.056, 0.075, 1.42, side * 0.58, 0.71, -0.08);
    for (const z of [-1.38, 1.39]) {
      wheel(side * 0.87, z);
      suspension(side, z);
    }
    if (truck) wheel(side * 0.87, 0.47);
  }
  rod([-0.70, 0.45, -2.10], [0.70, 0.45, -2.10], 0.075, FRAME);
  rod([-0.68, 0.46, 2.10], [0.68, 0.46, 2.10], 0.075, FRAME);
  paint('body', 1.00, 0.13, 1.12, 0, 0.70, -1.44, { rx: -0.12 });
  box(FRAME, 0.42, 0.08, 0.45, 0, 0.78, -1.34);
  for (const side of [-1, 1]) {
    rod([side * 0.45, 0.67, -1.95], [side * 0.45, 0.67, -2.08], 0.099, DARK, 8);
    rod([side * 0.45, 0.67, -2.08], [side * 0.45, 0.67, -2.10], 0.075, COLORS.headlight, 8);
  }

  // Open cockpit and diagonal cage supports. The seat and harness remain visible.
  box(0x486174, 0.46, 0.13, 0.49, 0, 0.47, -0.12);
  box(0x486174, 0.46, 0.62, 0.13, 0, 0.79, 0.18, { rx: -0.13 });
  box(DARK, 0.30, 0.20, 0.15, 0, 1.12, 0.24);
  for (const side of [-1, 1]) {
    if (player) box(0xd5a65d, 0.045, 0.43, 0.035, side * 0.13, 0.82, 0.105, { rx: -0.13 });
    const front = [side * 0.45, 1.35, -0.74];
    const rear = [side * 0.46, 1.49, 0.45];
    rod([side * 0.50, 0.43, -1.01], front, 0.077, palette.body, 6, 'body');
    rod(front, rear, 0.074, palette.roof, 6, 'roof');
    rod(rear, [side * 0.51, 0.43, 1.03], 0.077, palette.body, 6, 'body');
    rod(rear, [side * 0.45, 0.60, 1.79], 0.063, STEEL);
    if (player) rod([side * 0.50, 0.43, -0.92], [side * 0.49, 0.87, 0.45], 0.045, FRAME);
  }
  rod([-0.45, 1.35, -0.74], [0.45, 1.35, -0.74], 0.074, palette.roof, 6, 'roof');
  rod([-0.46, 1.49, 0.45], [0.46, 1.49, 0.45], 0.074, palette.roof, 6, 'roof');
  rod([-0.46, 1.49, 0.45], [0.46, 0.57, 0.72], 0.043, STEEL);
  box(DARK, 0.82, 0.14, 0.24, 0, 0.88, -0.79);
  if (player) {
    rod([0, 0.77, -0.84], [0, 0.98, -0.48], 0.035, STEEL);
    add(new THREE.TorusGeometry(0.14, 0.025, 4, 8).rotateX(0.65), DARK, { x: 0, y: 0.98, z: -0.48 });
  }

  if (truck) {
    // Payload remains a readable separate block on an exposed transport frame.
    box(0x64836f, 0.91, 0.81, 1.18, 0, 0.88, 1.27);
    box(0xf0d698, 0.85, 0.51, 0.045, 0, 0.88, 1.88);
    box(0x64836f, 0.12, 0.65, 0.055, 0, 0.88, 1.91);
    box(0x64836f, 0.85, 0.12, 0.055, 0, 0.88, 1.91);
    for (const side of [-1, 1]) rod([side * 0.53, 0.47, 0.78], [side * 0.53, 1.31, 1.88], 0.055, STEEL);
  } else {
    // Exposed rear powerplant with distinct metal heads and intake.
    box(0x4c6578, 0.66, 0.39, 0.83, 0, 0.65, 1.22);
    for (const side of [-1, 1]) {
      box(STEEL, 0.24, 0.17, 0.71, side * 0.30, 0.92, 1.22, { rz: side * 0.25 });
      if (player) {
        for (let i = 0; i < 3; i += 1) box(DARK, 0.24, 0.045, 0.055, side * 0.30, 1.025, 1.00 + i * 0.20, { outline: false });
      }
      if (player) rod([side * 0.35, 0.80, 1.08], [side * 0.53, 0.46, 1.52], 0.066, STEEL);
    }
    box(DARK, 0.28, 0.18, 0.46, 0, 1.02, 1.22);
    box(STEEL, 0.23, 0.09, 0.045, 0, 1.04, 1.46);
  }

  paint('body', 1.08, 0.22, 0.20, 0, 0.67, 1.98);
  for (const side of [-1, 1]) {
    box(COLORS.tail, 0.27, 0.115, 0.045, side * 0.37, 0.69, 2.10);
    if (player) box(COLORS.tailHot, 0.14, 0.025, 0.015, side * 0.37, 0.70, 2.127, { outline: false });
    if (player) {
      const x = side * BUGGY_RIG.exhaust.x;
      rod([x, 0.46, 1.52], [x, BUGGY_RIG.exhaust.y, 1.89], 0.073, STEEL, 8);
      rod([x, BUGGY_RIG.exhaust.y, 1.89], [x, BUGGY_RIG.exhaust.y, BUGGY_RIG.exhaust.z], 0.098, STEEL, 8);
      add(new THREE.CircleGeometry(0.077, 8), INK_COLOR, { x, y: BUGGY_RIG.exhaust.y, z: BUGGY_RIG.exhaust.z + 0.001, outline: false });
    }
  }
  if (player) box(FRAME, 0.74, 0.22, 0.045, 0, BUGGY_RIG.plate.y, 2.19);

  // Small cage-mounted weapon; the heavy boss carries a larger rear-facing twin cannon.
  if (!truck && !sniper && !harbinger) {
    box(FRAME, boss ? 0.79 : 0.59, 0.075, 0.56, 0, 1.45, 0.10);
    add(new THREE.CylinderGeometry(boss ? 0.32 : 0.23, boss ? 0.34 : 0.25, 0.105, 8), STEEL, { y: 1.53, z: 0.10 });
    box(DARK, boss ? 0.52 : 0.34, boss ? 0.29 : 0.17, 0.36, 0, boss ? 1.72 : 1.65, 0.04);
    paint('roof', boss ? 0.48 : 0.31, 0.055, 0.27, 0, boss ? 1.88 : 1.76, 0.04);
    for (const side of [-1, 1]) {
      const x = side * (boss ? 0.17 : BUGGY_RIG.muzzle.x);
      const y = boss ? 1.74 : BUGGY_RIG.muzzle.y;
      const z = boss ? 0.98 : BUGGY_RIG.muzzle.z;
      rod([x, y, boss ? 0.17 : -0.12], [x, y, z], boss ? 0.095 : 0.052, STEEL, 8);
      rod([x, y, z + (boss ? -0.11 : 0.11)], [x, y, z], boss ? 0.12 : 0.075, DARK, 8);
      add(new THREE.CircleGeometry(boss ? 0.072 : 0.046, 8), INK_COLOR, { x, y, z: z + (boss ? 0.001 : -0.001), rx: boss ? 0 : Math.PI, outline: false });
    }
  }
  if (weaver) {
    // Low rear wing and side fins read as a quick, fragile lane dancer.
    box(STEEL, 0.98, 0.055, 0.22, 0, 1.36, 1.72);
    for (const side of [-1, 1]) {
      rod([side * 0.41, 1.28, 1.70], [side * 0.41, 1.48, 1.72], 0.045, palette.body);
      box(palette.roof, 0.08, 0.18, 0.46, side * 0.57, 1.10, 0.72);
    }
  }
  if (seeker) {
    // Wide ram bar and searchlight make the lane-locking rammer obvious.
    box(STEEL, 1.36, 0.17, 0.26, 0, 0.57, -2.18);
    for (const side of [-1, 1]) rod([side * 0.50, 0.57, -2.18], [side * 0.40, 0.86, -1.96], 0.055, FRAME);
    box(palette.roof, 0.50, 0.13, 0.30, 0, 1.83, 0.04);
    box(COLORS.headlight, 0.18, 0.16, 0.08, 0, 1.83, -0.14, { outline: false });
  }
  if (ravager) {
    // Wedge ram, twin horns and a low bonnet scoop mark the homing bruiser.
    box(STEEL, 1.28, 0.22, 0.34, 0, 0.59, -2.16);
    for (const side of [-1, 1]) {
      rod([side * 0.52, 0.68, -2.06], [side * 0.66, 1.08, -2.46], 0.065, palette.roof, 6);
      box(DARK, 0.22, 0.16, 0.62, side * 0.56, 1.16, 0.92);
    }
    box(palette.roof, 0.74, 0.10, 0.44, 0, 1.28, -1.22, { rx: -0.12 });
  }
  if (harbinger) {
    // Twin artillery pods on the flanks sell the staggered crossfire pattern.
    for (const side of [-1, 1]) {
      box(DARK, 0.36, 0.38, 1.12, side * 0.60, 1.35, 0.34);
      rod([side * 0.60, 1.42, -0.22], [side * 0.60, 1.42, -1.86], 0.08, STEEL, 8);
      rod([side * 0.60, 1.42, -1.86], [side * 0.60, 1.42, -2.10], 0.115, palette.roof, 8);
    }
    box(FRAME, 0.84, 0.08, 0.62, 0, 1.55, 0.36);
    box(palette.roof, 0.40, 0.12, 0.32, 0, 1.72, 0.28);
  }
  if (sniper) {
    // Long rail cannon over a compact mount telegraphs the lane strike.
    box(FRAME, 0.72, 0.075, 0.62, 0, 1.45, 0.10);
    add(new THREE.CylinderGeometry(0.27, 0.29, 0.11, 8), STEEL, { y: 1.53, z: 0.10 });
    box(DARK, 0.42, 0.24, 0.62, 0, 1.66, -0.08);
    paint('roof', 0.30, 0.055, 0.50, 0, 1.80, -0.08);
    rod([0, 1.66, -0.36], [0, 1.66, -2.36], 0.085, STEEL, 8);
    rod([0, 1.66, -2.36], [0, 1.66, -2.66], 0.13, DARK, 8);
    box(DARK, 0.20, 0.10, 0.20, 0, 1.84, -0.62);
  }
  return parts;
}

// One detailed wheel geometry, reused for all four animated player wheels.
// Spokes, an accent centre cap and tread lugs make the constant fake spin readable.
export function createPlayerWheelParts() {
  const parts = [];
  function add(geometry, color, { x = 0, y = 0, z = 0, rx = 0, rz = 0, outline = true, threshold = 28 } = {}) {
    geometry.rotateX(rx).rotateZ(rz).translate(x, y, z);
    geometry.scale(0.9, 0.9, 0.9);
    parts.push({ geometry, color, outline, threshold });
  }
  add(new THREE.CylinderGeometry(0.42, 0.42, 0.34, 12).rotateZ(Math.PI / 2), COLORS.tire, { threshold: 35 });
  add(new THREE.CylinderGeometry(0.235, 0.235, 0.362, 10).rotateZ(Math.PI / 2), STEEL, { threshold: 32 });
  add(new THREE.CylinderGeometry(0.12, 0.12, 0.378, 8).rotateZ(Math.PI / 2), DARK, { threshold: 26 });
  add(new THREE.CylinderGeometry(0.06, 0.06, 0.386, 8).rotateZ(Math.PI / 2), SHOCK, { threshold: 22 });
  for (let i = 0; i < 5; i += 1) {
    const angle = i * Math.PI * 2 / 5;
    const geometry = new THREE.BoxGeometry(0.372, 0.21, 0.082);
    geometry.rotateX(angle);
    geometry.translate(0, Math.cos(angle) * 0.112, Math.sin(angle) * 0.112);
    parts.push({ geometry, color: SPOKE, outline: false });
  }
  for (let i = 0; i < 6; i += 1) {
    const angle = i * Math.PI / 3;
    const geometry = new THREE.BoxGeometry(0.36, 0.072, 0.11);
    geometry.rotateX(angle);
    geometry.translate(0, Math.cos(angle) * 0.408, Math.sin(angle) * 0.408);
    parts.push({ geometry, color: LUG, outline: false, threshold: 32 });
  }
  return parts;
}

