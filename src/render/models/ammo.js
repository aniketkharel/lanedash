import * as THREE from 'three';
import { COLORS } from '../../core/config.js';
import {
  createGlowMaterial,
  getShadowGeometry,
  getShadowMaterial,
  getPickupMaterial,
  mergeColoredParts,
} from './shared.js';
import { createInkMesh } from '../ink.js';

export function createAmmoAssets() {
  const parts = [];
  const box = (color, w, h, d, x, y, z) => {
    const geometry = new THREE.BoxGeometry(w, h, d);
    geometry.translate(x, y, z);
    parts.push({ geometry, color });
  };
  // A green supply case is distinct from the circular gold coin and blue nitro.
  box(COLORS.ammoCase, 0.84, 0.58, 0.36, 0, 0.31, 0);
  box(COLORS.ammoDark, 0.92, 0.14, 0.41, 0, 0.62, 0);
  box(COLORS.ammoMark, 0.22, 0.07, 0.16, 0, 0.75, 0);
  for (const side of [-1, 1]) {
    box(0x9df5b4, 0.055, 0.60, 0.40, side * 0.39, 0.31, 0);
    box(COLORS.ammoDark, 0.63, 0.38, 0.025, 0, 0.30, side * 0.19);
    for (const x of [-0.18, 0, 0.18]) {
      box(COLORS.ammoMark, 0.075, 0.25, 0.025, x, 0.30, side * 0.21);
    }
  }
  // A bright carry handle reads as a supply case instead of a dark block.
  box(0xb7ffc8, 0.34, 0.055, 0.10, 0, 0.66, 0);
  const { geometry, edgeGeometry } = mergeColoredParts(parts, { edgeThreshold: 38, inkWeight: 0.44 });
  return {
    geometry,
    edgeGeometry,
    fillMaterial: getPickupMaterial(),
    shadowGeometry: getShadowGeometry(),
    shadowMaterial: getShadowMaterial(),
    glowMaterial: createGlowMaterial(COLORS.ammoCase, 0.38),
  };
}

export function createAmmoInstance(assets) {
  const root = new THREE.Group();
  const shadow = new THREE.Mesh(assets.shadowGeometry, assets.shadowMaterial);
  shadow.scale.set(1.95, 1, 1.45);
  shadow.position.y = 0.022;
  shadow.renderOrder = 1;
  const glow = new THREE.Mesh(assets.shadowGeometry, assets.glowMaterial);
  glow.scale.set(2.7, 1, 2.05);
  glow.position.y = 0.032;
  glow.renderOrder = 2;

  const spinner = new THREE.Group();
  const fill = new THREE.Mesh(assets.geometry, assets.fillMaterial);
  fill.add(createInkMesh(assets.edgeGeometry));
  spinner.add(fill);
  spinner.position.y = 0.34;
  root.add(shadow, glow, spinner);
  root.userData.spinner = spinner;
  root.userData.baseY = 0.34;
  return root;
}
