import * as THREE from 'three';
import { COLORS } from '../../core/config.js';
import { getVertexToonMaterial, mergeColoredParts } from './shared.js';
import { createInkMesh } from '../ink.js';

export function createCoinAssets() {
  const rimGeometry = new THREE.CylinderGeometry(0.37, 0.37, 0.115, 8, 1, false);
  rimGeometry.rotateX(Math.PI / 2);
  rimGeometry.rotateZ(Math.PI / 8);
  const faceGeometry = new THREE.CylinderGeometry(0.27, 0.27, 0.15, 8, 1, false);
  faceGeometry.rotateX(Math.PI / 2);
  faceGeometry.rotateZ(Math.PI / 8);
  faceGeometry.translate(0, 0, 0.012);
  const centerGeometry = new THREE.CylinderGeometry(0.135, 0.135, 0.166, 8, 1, false);
  centerGeometry.rotateX(Math.PI / 2);
  centerGeometry.rotateZ(Math.PI / 8);
  centerGeometry.translate(0, 0, 0.012);
  for (const geometry of [rimGeometry, faceGeometry, centerGeometry]) {
    geometry.scale(0.92, 0.92, 0.92);
  }

  const { geometry, edgeGeometry } = mergeColoredParts(
    [
      { geometry: rimGeometry, color: COLORS.coin },
      { geometry: faceGeometry, color: COLORS.coinInner },
      { geometry: centerGeometry, color: COLORS.coinHighlight },
    ],
    { edgeThreshold: 26, inkWeight: 0.90 },
  );

  return {
    geometry,
    edgeGeometry,
    fillMaterial: getVertexToonMaterial(),
  };
}

export function createCoinInstance(assets) {
  const root = new THREE.Group();
  const fill = new THREE.Mesh(assets.geometry, assets.fillMaterial);
  fill.add(createInkMesh(assets.edgeGeometry));
  root.add(fill);
  return root;
}
