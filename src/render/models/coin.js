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

export function createCoinInstance(assets, batched = false) {
  const root = new THREE.Group();
  const ink = createInkMesh(assets.edgeGeometry);
  if (batched) {
    root.add(ink);
  } else {
    const fill = new THREE.Mesh(assets.geometry, assets.fillMaterial);
    fill.add(ink);
    root.add(fill);
  }
  root.userData.ink = ink;
  return root;
}

// Keep the existing coin transforms and collision pool; submit all fills in one draw call.
export class CoinBatch {
  constructor(assets, coins, scene) {
    this.coins = coins;
    this.mesh = new THREE.InstancedMesh(assets.geometry, assets.fillMaterial, coins.length);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
    scene.add(this.mesh);
  }

  update(outlineDistance = 32) {
    let count = 0;
    for (const coin of this.coins) {
      if (!coin.active || !coin.root.visible) continue;
      coin.root.updateMatrix();
      this.mesh.setMatrixAt(count++, coin.root.matrix);
      coin.root.userData.ink.visible = coin.z > -outlineDistance;
    }
    this.mesh.count = count;
    if (count) this.mesh.instanceMatrix.needsUpdate = true;
  }
}
