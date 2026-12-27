import * as THREE from 'three';
import { COLORS, WORLD } from '../../core/config.js';
import { createGhostInkMaterial, createInkMesh, INK_COLOR } from '../ink.js';
import { createBoostExhaust } from './exhaust.js';
import {
  createGlowMaterial,
  getGradientMap,
  getShadowGeometry,
  getShadowMaterial,
  getVertexToonMaterial,
  makeTransform,
  mergeColoredParts,
} from './shared.js';

function createPlateTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 72;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#f4efdf';
  ctx.fillRect(0, 0, 256, 72);
  ctx.strokeStyle = '#151a24';
  ctx.lineWidth = 8;
  ctx.strokeRect(7, 7, 242, 58);
  ctx.fillStyle = '#1c2333';
  ctx.font = '700 36px Arial, Helvetica, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('LANE 33', 134, 38);
  ctx.fillStyle = '#2aa8c7';
  ctx.fillRect(20, 21, 8, 30);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

function makeTaperedBox(bottomW, height, bottomL, topW, topL, topShiftZ = 0) {
  const geometry = new THREE.BoxGeometry(1, 1, 1, 1, 1, 1);
  const position = geometry.attributes.position;
  for (let i = 0; i < position.count; i += 1) {
    const x = position.getX(i);
    const y = position.getY(i);
    const z = position.getZ(i);
    const t = y + 0.5;
    position.setXYZ(
      i,
      x * (bottomW + (topW - bottomW) * t),
      y * height,
      z * (bottomL + (topL - bottomL) * t) + topShiftZ * t,
    );
  }
  geometry.computeVertexNormals();
  return geometry;
}

function quad(points) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute([
    ...points[0], ...points[1], ...points[2], ...points[0], ...points[2], ...points[3],
  ], 3));
  geometry.computeVertexNormals();
  return geometry;
}

function rearGlassPoint(x, t) {
  return [x, 0.85 + 0.57 * t, 1.126 - 0.4 * t];
}

function addComicDetails(addPart) {
  const detail = (color, points) => addPart(quad(points), color, 0, 0, 0, { outline: false });
  const glassQuad = (color, corners) => detail(color, corners.map(([x, t]) => rearGlassPoint(x, t)));
  for (const t of [0.07, 0.86]) {
    glassQuad(INK_COLOR, [[-0.69, t], [0.69, t], [0.69, t + 0.045], [-0.69, t + 0.045]]);
  }
  // The paired slashes follow the actual sloped rear glass as the car banks.
  for (const x of [-0.64, 0.14]) {
    glassQuad(0xe8faff, [[x, 0.23], [x + 0.045, 0.23], [x + 0.31, 0.74], [x + 0.27, 0.74]]);
    glassQuad(0xb6d8e4, [[x + 0.09, 0.23], [x + 0.112, 0.23], [x + 0.31, 0.61], [x + 0.29, 0.61]]);
  }

  const topStroke = (x1, z1, x2, z2, y, width = 0.02) => {
    const length = Math.hypot(x2 - x1, z2 - z1);
    const nx = -(z2 - z1) / length * width / 2;
    const nz = (x2 - x1) / length * width / 2;
    detail(INK_COLOR, [[x1 + nx, y, z1 + nz], [x2 + nx, y, z2 + nz], [x2 - nx, y, z2 - nz], [x1 - nx, y, z1 - nz]]);
  };
  for (const side of [-1, 1]) {
    topStroke(side * 0.83, 1.02, side * 0.83, 1.86, 0.994);
    topStroke(side * 0.81, -1.98, side * 0.81, -1.16, 0.939);
    for (let i = 0; i < 4; i += 1) {
      const z = 1.40 + i * 0.105;
      topStroke(side * 0.65, z, side * 0.79, z + 0.11, 0.995, 0.016);
    }
    topStroke(side * 0.67, 1.83, side * 0.79, 1.54, 0.996, 0.014);
    for (let i = 0; i < 3; i += 1) {
      const x = side * 0.76 + i * 0.052;
      detail(INK_COLOR, [[x, 0.38, 2.194], [x + 0.018, 0.38, 2.194], [x + 0.075, 0.50, 2.194], [x + 0.056, 0.50, 2.194]]);
    }
  }
}

let carAssets;

function getCarAssets() {
  if (carAssets) return carAssets;
  const parts = [];
  const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
  const addPart = (geometry, color, x, y, z, options = {}) => {
    const { outline = true, threshold = 20, rx = 0, ry = 0, rz = 0, slot } = options;
    parts.push({ geometry, color, outline, threshold, slot, matrix: makeTransform(x, y, z, rx, ry, rz) });
  };
  const painted = (geometry, slot, x, y, z, options = {}) => addPart(geometry, slot === 'body' ? COLORS.body : COLORS.bodyTop, x, y, z, { ...options, slot });

  painted(box(2.02, 0.42, 4.14), 'body', 0, 0.63, -0.03);
  painted(box(1.9, 0.1, 1.0), 'body', 0, 0.885, -1.55);
  painted(box(1.92, 0.15, 1.1), 'body', 0, 0.915, 1.44);
  painted(box(1.86, 0.06, 0.2), 'roof', 0, 1.015, 1.92);
  addPart(box(0.08, 0.14, 2.35), COLORS.bumper, -1.0, 0.43, 0.0);
  addPart(box(0.08, 0.14, 2.35), COLORS.bumper, 1.0, 0.43, 0.0);

  const cabin = makeTaperedBox(1.86, 0.57, 2.14, 1.44, 1.14, 0.1);
  addPart(cabin, COLORS.glass, 0, 1.135, 0.05, { threshold: 22 });
  painted(box(1.5, 0.09, 1.2), 'roof', 0, 1.455, 0.15);
  painted(box(0.17, 0.56, 0.11), 'roof', -0.8, 1.2, 0.88, { rx: -0.63 });
  painted(box(0.17, 0.56, 0.11), 'roof', 0.8, 1.2, 0.88, { rx: -0.63 });
  painted(box(0.15, 0.09, 0.24), 'body', -1.05, 0.98, -0.62);
  painted(box(0.15, 0.09, 0.24), 'body', 1.05, 0.98, -0.62);

  addPart(box(1.84, 0.24, 0.05), COLORS.rearPanel, 0, 0.78, 2.048);
  addPart(box(0.54, 0.16, 0.06), COLORS.tail, -0.62, 0.79, 2.09);
  addPart(box(0.54, 0.16, 0.06), COLORS.tail, 0.62, 0.79, 2.09);
  addPart(box(0.36, 0.045, 0.025), COLORS.tailHot, -0.62, 0.805, 2.123, { outline: false });
  addPart(box(0.36, 0.045, 0.025), COLORS.tailHot, 0.62, 0.805, 2.123, { outline: false });
  addPart(box(2.08, 0.22, 0.3), COLORS.bumper, 0, 0.455, 2.04);
  addPart(box(2.0, 0.2, 0.24), COLORS.bumper, 0, 0.46, -2.09);
  addPart(box(0.72, 0.225, 0.035), COLORS.bumper, 0, 0.455, 2.196);
  addPart(new THREE.PlaneGeometry(0.64, 0.17), 0xf4efdf, 0, 0.455, 2.217, { outline: false });

  for (const x of [-0.53, 0.53]) {
    addPart(new THREE.CylinderGeometry(0.068, 0.068, 0.34, 8).rotateX(Math.PI / 2), COLORS.chrome, x, 0.27, 2.12, { threshold: 35 });
    addPart(new THREE.CircleGeometry(0.05, 8), INK_COLOR, x, 0.27, 2.293, { outline: false });
  }
  addPart(box(0.46, 0.11, 0.05), COLORS.headlight, -0.62, 0.8, -2.12);
  addPart(box(0.46, 0.11, 0.05), COLORS.headlight, 0.62, 0.8, -2.12);

  const addWheel = (x, z) => {
    addPart(new THREE.CylinderGeometry(0.36, 0.36, 0.28, 12).rotateZ(Math.PI / 2), COLORS.tire, x, 0.36, z, { threshold: 35 });
    addPart(new THREE.CylinderGeometry(0.19, 0.19, 0.3, 10).rotateZ(Math.PI / 2), COLORS.hub, x, 0.36, z, { threshold: 35 });
  };
  [-1.32, 1.33].forEach((z) => {
    addWheel(-0.955, z);
    addWheel(0.955, z);
  });
  addComicDetails(addPart);

  carAssets = {
    ...mergeColoredParts(parts),
    plateGeometry: new THREE.PlaneGeometry(0.64, 0.17),
    plateMaterial: new THREE.MeshBasicMaterial({ map: createPlateTexture() }),
  };
  return carAssets;
}

function createCarRoot(paint, detailed, { ghost = false, accent = null } = {}) {
  const assets = getCarAssets();
  const root = new THREE.Group();
  root.scale.setScalar(WORLD.carScale);
  const body = new THREE.Group();
  root.add(body);

  // All car instances share the baked geometry and ink. Only the color buffer varies by paint.
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', assets.geometry.attributes.position);
  geometry.setAttribute('normal', assets.geometry.attributes.normal);
  geometry.setAttribute('color', assets.geometry.attributes.color.clone());
  const fillMaterial = ghost
    ? new THREE.MeshToonMaterial({
      color: 0xffffff, vertexColors: true, gradientMap: getGradientMap(), transparent: true, opacity: 0.55, depthWrite: false,
    })
    : getVertexToonMaterial();
  const fill = new THREE.Mesh(geometry, fillMaterial);
  const edges = createInkMesh(assets.edgeGeometry);
  if (ghost) edges.material = createGhostInkMaterial(0.5);
  body.add(fill, edges);
  if (detailed) {
    const plate = new THREE.Mesh(assets.plateGeometry, assets.plateMaterial);
    plate.position.set(0, 0.455, 2.22);
    body.add(plate);
  }

  const fakeShadow = new THREE.Mesh(getShadowGeometry(), getShadowMaterial());
  fakeShadow.scale.set(3.5, 1, 5.9);
  fakeShadow.position.y = 0.022;
  fakeShadow.renderOrder = 1;
  root.add(fakeShadow);

  const underglow = new THREE.Mesh(getShadowGeometry(), createGlowMaterial(accent ?? 0x2fe6d4, ghost ? 0.26 : 0.22));
  underglow.scale.set(3.5, 1, 5.4);
  underglow.position.y = 0.028;
  underglow.renderOrder = 2;
  root.add(underglow);
  const exhaust = createBoostExhaust();
  root.add(exhaust);

  root.userData = {
    body, underglow, fakeShadow, exhaust, paintGeometry: geometry, paintRanges: assets.paintRanges,
    fillMaterial, edges, ghost,
  };
  setCarPaint(root, paint);
  return root;
}

export function createCar() {
  return createCarRoot({ body: COLORS.body, roof: COLORS.bodyTop }, true);
}

export function setCarPaint(car, paint) {
  const { paintGeometry, paintRanges } = car.userData;
  const { color, normal } = paintGeometry.attributes;
  const paperHighlight = new THREE.Color(0xe8f6f7);
  for (const slot of ['body', 'roof']) {
    const base = new THREE.Color(paint[slot]);
    const highlight = base.clone().lerp(paperHighlight, 0.23).multiplyScalar(0.78);
    const shade = base.clone().multiplyScalar(0.59);
    for (const range of paintRanges[slot]) {
      for (let i = range.start; i < range.start + range.count; i += 1) {
        const tone = normal.getY(i) > 0.5 ? highlight : shade;
        color.setXYZ(i, tone.r, tone.g, tone.b);
      }
    }
  }
  color.needsUpdate = true;
}

export function createMergedCar(paint) {
  return createCarRoot(paint, false);
}

export function createGhostCar(paint, accent = null) {
  return createCarRoot(paint, false, { ghost: true, accent });
}
