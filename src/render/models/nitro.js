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

export function createNitroAssets() {
  const base = new THREE.CylinderGeometry(0.25, 0.25, 0.22, 8, 1, false);
  base.translate(0, 0.11, 0);

  const body = new THREE.CylinderGeometry(0.23, 0.236, 0.56, 8, 1, true);
  body.translate(0, 0.5, 0);

  const band = new THREE.CylinderGeometry(0.243, 0.243, 0.055, 8, 1, true);
  band.translate(0, 0.7, 0);

  const shoulder = new THREE.CylinderGeometry(0.105, 0.23, 0.17, 8, 1, false);
  shoulder.translate(0, 0.865, 0);

  const neck = new THREE.CylinderGeometry(0.07, 0.07, 0.1, 6, 1, true);
  neck.translate(0, 1.0, 0);

  const valve = new THREE.CylinderGeometry(0.055, 0.055, 0.36, 6, 1, true);
  valve.rotateZ(Math.PI / 2);
  valve.translate(0, 1.075, 0);

  const capLeft = new THREE.CylinderGeometry(0.068, 0.068, 0.055, 6, 1, false);
  capLeft.rotateZ(Math.PI / 2);
  capLeft.translate(-0.185, 1.075, 0);
  const capRight = capLeft.clone();
  capRight.translate(0.37, 0, 0);
  for (const geometry of [base, body, band, shoulder, neck, valve, capLeft, capRight]) {
    geometry.scale(0.86, 0.82, 0.86);
  }

  const { geometry, edgeGeometry } = mergeColoredParts(
    [
      { geometry: base, color: 0x151b28 },
      { geometry: body, color: COLORS.nitroBody },
      { geometry: band, color: COLORS.gold },
      { geometry: shoulder, color: COLORS.nitroBody },
      { geometry: neck, color: 0x9aa7ba },
      { geometry: valve, color: 0x9aa7ba },
      { geometry: capLeft, color: 0x151b28 },
      { geometry: capRight, color: 0x151b28 },
    ],
    { edgeThreshold: 24, inkWeight: 0.86 },
  );

  return {
    geometry,
    edgeGeometry,
    fillMaterial: getVertexToonMaterial(),
    shadowGeometry: getShadowGeometry(),
    shadowMaterial: getShadowMaterial(),
    glowMaterial: createGlowMaterial(COLORS.nitroBody, 0.26),
  };
}

export function createNitroInstance(assets) {
  const root = new THREE.Group();
  const shadow = new THREE.Mesh(assets.shadowGeometry, assets.shadowMaterial);
  shadow.scale.set(1.5, 1, 1.25);
  shadow.position.y = 0.022;
  shadow.renderOrder = 1;
  const glow = new THREE.Mesh(assets.shadowGeometry, assets.glowMaterial);
  glow.scale.set(2.8, 1, 2.05);
  glow.position.y = 0.032;
  glow.renderOrder = 2;

  const spinner = new THREE.Group();
  const fill = new THREE.Mesh(assets.geometry, assets.fillMaterial);
  fill.add(createInkMesh(assets.edgeGeometry));
  spinner.add(fill);
  spinner.position.y = 0.1;

  root.add(shadow, glow, spinner);
  root.userData.spinner = spinner;
  root.userData.baseY = 0.1;
  return root;
}
