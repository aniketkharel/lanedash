import * as THREE from 'three';
import { COLORS } from '../../core/config.js';
import {
  createGlowMaterial,
  getShadowGeometry,
  getShadowMaterial,
  getVertexToonMaterial,
  mergeColoredParts,
} from './shared.js';
import { createInkMesh } from '../ink.js';

function makeBulletParts(x, z) {
  const rim = new THREE.CylinderGeometry(0.094, 0.098, 0.06, 8, 1, false);
  rim.translate(x, 0.03, z);

  const casing = new THREE.CylinderGeometry(0.086, 0.086, 0.28, 8, 1, true);
  casing.translate(x, 0.19, z);

  const profile = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.086, 0),
    new THREE.Vector2(0.086, 0.03),
    new THREE.Vector2(0.078, 0.085),
    new THREE.Vector2(0.062, 0.135),
    new THREE.Vector2(0.042, 0.185),
    new THREE.Vector2(0, 0.24),
  ];
  const tip = new THREE.LatheGeometry(profile, 8);
  tip.rotateY(Math.PI / 8);
  tip.translate(x, 0.33, z);

  return [
    { geometry: rim, color: 0xd5a13a },
    { geometry: casing, color: COLORS.brass },
    { geometry: tip, color: COLORS.olive },
  ];
}

export function createAmmoAssets() {
  const parts = [...makeBulletParts(-0.17, 0), ...makeBulletParts(0, 0.04), ...makeBulletParts(0.17, 0)];
  for (const part of parts) part.geometry.scale(1.18, 1.18, 1.18);
  const { geometry, edgeGeometry } = mergeColoredParts(
    parts,
    { edgeThreshold: 28, inkWeight: 0.72 },
  );

  return {
    geometry,
    edgeGeometry,
    fillMaterial: getVertexToonMaterial(),
    shadowGeometry: getShadowGeometry(),
    shadowMaterial: getShadowMaterial(),
    glowMaterial: createGlowMaterial(COLORS.gold, 0.24),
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
