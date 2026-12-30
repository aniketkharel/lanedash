import * as THREE from 'three';
import { createInkGeometry } from '../ink.js';

let gradientMap;
let shadowGeometry;
let shadowMaterial;
let glowMap;

export function getGradientMap() {
  if (!gradientMap) {
    const steps = new Uint8Array([102, 255]);
    gradientMap = new THREE.DataTexture(steps, steps.length, 1, THREE.RedFormat);
    gradientMap.minFilter = THREE.NearestFilter;
    gradientMap.magFilter = THREE.NearestFilter;
    gradientMap.generateMipmaps = false;
    gradientMap.needsUpdate = true;
  }
  return gradientMap;
}

export function getShadowGeometry() {
  if (!shadowGeometry) {
    shadowGeometry = new THREE.PlaneGeometry(1, 1);
    shadowGeometry.rotateX(-Math.PI / 2);
  }
  return shadowGeometry;
}

export function getGlowMap() {
  if (!glowMap) {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');
    const gradient = ctx.createRadialGradient(64, 64, 2, 64, 64, 64);
    gradient.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
    gradient.addColorStop(0.42, 'rgba(255, 255, 255, 0.38)');
    gradient.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 128, 128);
    glowMap = new THREE.CanvasTexture(canvas);
  }
  return glowMap;
}

export function getShadowMaterial() {
  if (!shadowMaterial) {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');
    const gradient = ctx.createRadialGradient(64, 64, 4, 64, 64, 64);
    gradient.addColorStop(0, 'rgba(0, 0, 0, 0.92)');
    gradient.addColorStop(0.5, 'rgba(0, 0, 0, 0.5)');
    gradient.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 128, 128);
    const texture = new THREE.CanvasTexture(canvas);
    shadowMaterial = new THREE.MeshBasicMaterial({
      map: texture,
      transparent: true,
      opacity: 0.6,
      depthWrite: false,
      fog: false,
    });
  }
  return shadowMaterial;
}

export function createGlowMaterial(color, opacity) {
  return new THREE.MeshBasicMaterial({
    map: getGlowMap(),
    color,
    transparent: true,
    opacity,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    fog: false,
  });
}

let vertexToonMaterial = null;
let pickupMaterial = null;

export function getPickupMaterial() {
  if (!pickupMaterial) pickupMaterial = new THREE.MeshBasicMaterial({ vertexColors: true });
  return pickupMaterial;
}

export function getVertexToonMaterial() {
  if (!vertexToonMaterial) {
    vertexToonMaterial = new THREE.MeshToonMaterial({
      color: 0xffffff,
      vertexColors: true,
      gradientMap: getGradientMap(),
    });
  }
  return vertexToonMaterial;
}

export function mergeColoredParts(parts, options = {}) {
  const threshold = options.edgeThreshold ?? 28;
  const positions = [];
  const normals = [];
  const colors = [];
  const edgePositions = [];
  const paintRanges = {};
  const color = new THREE.Color();

  for (const part of parts) {
    const geometry = part.geometry.clone();
    if (part.matrix) geometry.applyMatrix4(part.matrix);
    const source = geometry.index ? geometry.toNonIndexed() : geometry;
    const pos = source.attributes.position.array;
    const nor = source.attributes.normal.array;
    if (part.slot) {
      (paintRanges[part.slot] ??= []).push({ start: positions.length / 3, count: pos.length / 3 });
    }
    color.set(part.color);
    for (let i = 0; i < pos.length; i += 1) positions.push(pos[i]);
    for (let i = 0; i < nor.length; i += 1) normals.push(nor[i]);
    for (let i = 0; i < pos.length / 3; i += 1) colors.push(color.r, color.g, color.b);

    if (options.outline !== false && part.outline !== false) {
      const edges = new THREE.EdgesGeometry(geometry, part.threshold ?? threshold);
      const edgeArray = edges.attributes.position.array;
      for (let i = 0; i < edgeArray.length; i += 1) edgePositions.push(edgeArray[i]);
      edges.dispose();
    }

    if (source !== geometry) source.dispose();
    geometry.dispose();
    part.geometry.dispose();
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  let edgeGeometry = null;
  if (edgePositions.length) {
    const edges = new THREE.BufferGeometry();
    edges.setAttribute('position', new THREE.Float32BufferAttribute(edgePositions, 3));
    edgeGeometry = createInkGeometry(edges, options.inkWeight);
  }
  return { geometry, edgeGeometry, paintRanges };
}

export function applyPartColors(geometry, ranges, palette) {
  const colors = geometry.attributes.color;
  const color = new THREE.Color();
  for (const [slot, value] of Object.entries(palette)) {
    const parts = ranges[slot];
    if (!parts) continue;
    color.set(value);
    for (const range of parts) {
      for (let i = range.start; i < range.start + range.count; i += 1) colors.setXYZ(i, color.r, color.g, color.b);
    }
  }
  colors.needsUpdate = true;
}

export function makeTransform(x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
  return new THREE.Matrix4().compose(
    new THREE.Vector3(x, y, z),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)),
    new THREE.Vector3(1, 1, 1),
  );
}
