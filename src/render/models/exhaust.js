import * as THREE from 'three';
import { clamp } from '../../core/utils.js';
import { BUGGY_RIG } from './buggy.js';

let flameTexture;
const flameGeometries = new Map();

function getFlameTexture() {
  if (flameTexture) return flameTexture;
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  const path = (fill, points) => {
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.moveTo(...points[0]);
    for (const point of points.slice(1)) ctx.lineTo(...point);
    ctx.closePath();
    ctx.fill();
  };

  // Paint the glow into the sprite once, then layer crisp comic-shaped flames on top.
  const glow = ctx.createRadialGradient(64, 48, 4, 64, 68, 61);
  glow.addColorStop(0, 'rgba(79, 235, 255, 0.48)');
  glow.addColorStop(0.48, 'rgba(42, 203, 247, 0.22)');
  glow.addColorStop(1, 'rgba(42, 203, 247, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, 128, 144);

  const outer = ctx.createLinearGradient(0, 0, 0, 250);
  outer.addColorStop(0, '#6ef7ff');
  outer.addColorStop(0.36, '#37cde9');
  outer.addColorStop(0.58, '#ffd08c');
  outer.addColorStop(0.82, '#ff9966');
  outer.addColorStop(1, '#ff6555');
  path(outer, [
    [57, 0], [72, 0], [84, 18], [88, 40], [81, 55], [94, 74],
    [86, 96], [100, 122], [82, 113], [86, 152], [74, 140], [83, 185],
    [71, 171], [73, 213], [63, 250], [53, 208], [42, 180], [49, 152],
    [32, 169], [40, 127], [28, 139], [37, 100], [29, 77], [37, 49], [44, 21],
  ]);

  const inner = ctx.createLinearGradient(0, 0, 0, 218);
  inner.addColorStop(0, '#e6ffff');
  inner.addColorStop(0.20, '#8ffaff');
  inner.addColorStop(0.54, '#62e6ef');
  inner.addColorStop(0.78, '#fff1b2');
  inner.addColorStop(1, '#ffb17f');
  path(inner, [
    [59, 0], [69, 0], [77, 21], [73, 41], [84, 61], [74, 78],
    [84, 104], [70, 96], [75, 131], [65, 118], [68, 164], [62, 211],
    [52, 168], [45, 142], [51, 111], [40, 119], [47, 86], [39, 69], [48, 38],
  ]);

  path('#f3ffff', [
    [61, 0], [67, 0], [72, 20], [65, 34], [75, 56], [60, 49],
    [70, 83], [60, 73], [64, 116], [57, 144], [51, 110], [55, 83], [46, 71], [53, 32],
  ]);
  path('#caffff', [[43, 43], [50, 57], [54, 94], [46, 81]]);
  path('#ffe2a5', [[77, 112], [83, 151], [74, 141], [70, 119]]);

  flameTexture = new THREE.CanvasTexture(canvas);
  flameTexture.colorSpace = THREE.SRGBColorSpace;
  return flameTexture;
}

function getFlameGeometry(exhaustX) {
  if (flameGeometries.has(exhaustX)) return flameGeometries.get(exhaustX);
  const positions = [];
  const uvs = [];
  const indices = [];
  for (const side of [-1, 1]) {
    const x = side * exhaustX;
    const width = Math.min(0.68, exhaustX * 1.28);
    const length = side < 0 ? 1.92 : 1.78;
    const base = positions.length / 3;
    positions.push(x - width / 2, 0, 0, x + width / 2, 0, 0, x - width / 2, -0.02, length, x + width / 2, -0.02, length);
    const left = side < 0 ? 0 : 1;
    const right = 1 - left;
    uvs.push(left, 1, right, 1, left, 0, right, 0);
    indices.push(base, base + 2, base + 1, base + 1, base + 2, base + 3);
  }
  const flameGeometry = new THREE.BufferGeometry();
  flameGeometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  flameGeometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  flameGeometry.setIndex(indices);
  flameGeometries.set(exhaustX, flameGeometry);
  return flameGeometry;
}

export function createBoostExhaust(rig = BUGGY_RIG) {
  const material = new THREE.MeshBasicMaterial({
    map: getFlameTexture(),
    transparent: true,
    opacity: 0,
    depthWrite: false,
    side: THREE.DoubleSide,
    forceSinglePass: true,
  });
  const exhaust = new THREE.Mesh(getFlameGeometry(rig.exhaust.x), material);
  exhaust.position.set(0, rig.exhaust.y, rig.exhaust.z);
  exhaust.visible = false;
  exhaust.renderOrder = 3;
  return exhaust;
}

export function updateBoostExhaust(car, intensity, time = 0) {
  const exhaust = car.userData.exhaust;
  if (intensity <= 0.025) {
    if (exhaust.visible) {
      exhaust.visible = false;
      exhaust.material.opacity = 0;
    }
    return;
  }

  const strength = clamp(intensity, 0, 1);
  const flicker = 0.94 + Math.sin(time * 37) * 0.08 + Math.sin(time * 61) * 0.035;
  exhaust.visible = true;
  exhaust.scale.z = (0.25 + strength * 0.75) * flicker;
  exhaust.material.opacity = Math.min(1, strength * 1.45);
}
