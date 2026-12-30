import * as THREE from 'three';
import { COLORS, WORLD } from '../../core/config.js';
import {
  createGlowMaterial,
  getGradientMap,
  getShadowGeometry,
  getShadowMaterial,
} from './shared.js';
import { createInkGeometry, createInkMesh } from '../ink.js';

function mergeParts(parts) {
  const positions = [];
  const normals = [];
  const colors = [];
  const edges = [];
  const color = new THREE.Color();
  for (const part of parts) {
    const geometry = new THREE.BoxGeometry(part.size[0], part.size[1], part.size[2]);
    if (part.yaw) geometry.rotateY(part.yaw);
    geometry.translate(part.pos[0], part.pos[1], part.pos[2]);
    const nonIndexed = geometry.index ? geometry.toNonIndexed() : geometry;
    const pos = nonIndexed.attributes.position.array;
    const nor = nonIndexed.attributes.normal.array;
    color.set(part.color);
    for (let i = 0; i < pos.length; i += 1) positions.push(pos[i]);
    for (let i = 0; i < nor.length; i += 1) normals.push(nor[i]);
    for (let i = 0; i < pos.length / 3; i += 1) colors.push(color.r, color.g, color.b);
    const edge = new THREE.EdgesGeometry(geometry, 20);
    const edgeArray = edge.attributes.position.array;
    for (let i = 0; i < edgeArray.length; i += 1) edges.push(edgeArray[i]);
    if (nonIndexed !== geometry) nonIndexed.dispose();
    edge.dispose();
    geometry.dispose();
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  const edgeGeometry = new THREE.BufferGeometry();
  edgeGeometry.setAttribute('position', new THREE.Float32BufferAttribute(edges, 3));
  return { geometry, edgeGeometry: createInkGeometry(edgeGeometry) };
}

export function createRampAssets() {
  const parts = [];
  const width = WORLD.rampWidth;
  const steps = [
    { z: 0.8, h: 0.16, color: 0x6240a7 },
    { z: 0, h: 0.34, color: COLORS.rampBase },
    { z: -0.8, h: 0.52, color: COLORS.rampLight },
  ];
  for (const step of steps) {
    parts.push({ size: [width, step.h, 0.8], pos: [0, step.h / 2, step.z], color: step.color });
    for (const side of [-1, 1]) {
      parts.push({ size: [0.18, 0.04, 0.7], pos: [side * (width / 2 - 0.26), step.h + 0.02, step.z], color: 0xf6e6ff });
    }
    // Forward arrows identify the safe jump surface even at small screen sizes.
    for (const laneX of WORLD.lanes) {
      for (const side of [-1, 1]) {
        parts.push({
          size: [0.13, 0.025, 0.52],
          pos: [laneX + side * 0.17, step.h + 0.017, step.z],
          yaw: side * 0.72,
          color: 0xf6e6ff,
        });
      }
    }
  }
  const { geometry, edgeGeometry } = mergeParts(parts);
  return {
    geometry,
    edgeGeometry,
    fillMaterial: new THREE.MeshToonMaterial({ color: 0xffffff, vertexColors: true, gradientMap: getGradientMap() }),
    glowGeometry: getShadowGeometry(),
    glowMaterial: createGlowMaterial(COLORS.rampBase, 0.24),
    shadowGeometry: getShadowGeometry(),
    shadowMaterial: getShadowMaterial(),
  };
}

export function createRampInstance(assets) {
  const root = new THREE.Group();
  const fill = new THREE.Mesh(assets.geometry, assets.fillMaterial);
  const edges = createInkMesh(assets.edgeGeometry);
  const glow = new THREE.Mesh(assets.glowGeometry, assets.glowMaterial);
  glow.scale.set(WORLD.rampWidth + 1, 1, 3.4);
  glow.position.y = 0.03;
  glow.renderOrder = 2;
  root.add(glow, fill, edges);
  return root;
}
