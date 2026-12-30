import * as THREE from 'three';
import { COLORS } from '../../core/config.js';
import { getPickupMaterial, mergeColoredParts } from './shared.js';
import { createInkMesh } from '../ink.js';

export function createCoinAssets() {
  const rimGeometry = new THREE.CylinderGeometry(0.37, 0.37, 0.115, 20, 1, false);
  rimGeometry.rotateX(Math.PI / 2);
  rimGeometry.rotateZ(Math.PI / 8);
  const faceGeometry = new THREE.CylinderGeometry(0.27, 0.27, 0.15, 20, 1, false);
  faceGeometry.rotateX(Math.PI / 2);
  faceGeometry.rotateZ(Math.PI / 8);
  faceGeometry.translate(0, 0, 0.012);
  const centerGeometry = new THREE.CylinderGeometry(0.135, 0.135, 0.166, 20, 1, false);
  centerGeometry.rotateX(Math.PI / 2);
  centerGeometry.rotateZ(Math.PI / 8);
  centerGeometry.translate(0, 0, 0.012);
  const diamondGeometry = new THREE.CylinderGeometry(0.105, 0.105, 0.172, 4, 1, false);
  diamondGeometry.rotateX(Math.PI / 2);
  diamondGeometry.rotateZ(Math.PI / 4);
  diamondGeometry.translate(0, 0, 0.012);
  for (const geometry of [rimGeometry, faceGeometry, centerGeometry, diamondGeometry]) {
    geometry.scale(0.92, 0.92, 0.92);
  }

  const { geometry, edgeGeometry } = mergeColoredParts(
    [
      { geometry: rimGeometry, color: COLORS.coin },
      { geometry: faceGeometry, color: COLORS.coinInner },
      { geometry: centerGeometry, color: COLORS.coinHighlight },
      { geometry: diamondGeometry, color: 0xfff9d6, outline: false },
    ],
    { edgeThreshold: 46, inkWeight: 0.48 },
  );

  return {
    geometry,
    edgeGeometry,
    fillMaterial: getPickupMaterial(),
  };
}

export function createCoinInstance(assets) {
  const root = new THREE.Group();
  const fill = new THREE.Mesh(assets.geometry, assets.fillMaterial);
  fill.add(createInkMesh(assets.edgeGeometry));
  root.add(fill);
  return root;
}
