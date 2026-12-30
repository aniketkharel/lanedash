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

export function createNitroAssets() {
  const base = new THREE.CylinderGeometry(0.25, 0.25, 0.22, 16, 1, false);
  base.translate(0, 0.11, 0);

  const body = new THREE.CylinderGeometry(0.23, 0.236, 0.56, 16, 1, true);
  body.translate(0, 0.5, 0);

  const band = new THREE.CylinderGeometry(0.243, 0.243, 0.055, 16, 1, true);
  band.translate(0, 0.7, 0);

  const shoulder = new THREE.CylinderGeometry(0.105, 0.23, 0.17, 16, 1, false);
  shoulder.translate(0, 0.865, 0);

  const neck = new THREE.CylinderGeometry(0.07, 0.07, 0.1, 10, 1, true);
  neck.translate(0, 1.0, 0);

  const valve = new THREE.CylinderGeometry(0.055, 0.055, 0.36, 10, 1, true);
  valve.rotateZ(Math.PI / 2);
  valve.translate(0, 1.075, 0);

  const capLeft = new THREE.CylinderGeometry(0.068, 0.068, 0.055, 10, 1, false);
  capLeft.rotateZ(Math.PI / 2);
  capLeft.translate(-0.185, 1.075, 0);
  const capRight = capLeft.clone();
  capRight.translate(0.37, 0, 0);
  for (const geometry of [base, body, band, shoulder, neck, valve, capLeft, capRight]) {
    geometry.scale(0.86, 0.82, 0.86);
  }
  const lowerBand = new THREE.CylinderGeometry(0.241, 0.241, 0.04, 16, 1, true);
  lowerBand.translate(0, 0.28, 0);
  lowerBand.scale(0.86, 0.82, 0.86);
  const labelPlate = new THREE.BoxGeometry(0.16, 0.23, 0.045);
  labelPlate.translate(0, 0.39, 0.198);

  const { geometry, edgeGeometry } = mergeColoredParts(
    [
      { geometry: base, color: 0x30465f },
      { geometry: body, color: COLORS.nitroBody },
      { geometry: lowerBand, color: 0x8fe6ff },
      { geometry: band, color: 0xe4fcff },
      { geometry: labelPlate, color: 0xd8f7ff },
      { geometry: shoulder, color: COLORS.nitroBody },
      { geometry: neck, color: 0xc8d8e2 },
      { geometry: valve, color: 0xc8d8e2 },
      { geometry: capLeft, color: 0x36506a },
      { geometry: capRight, color: 0x36506a },
    ],
    { edgeThreshold: 42, inkWeight: 0.46 },
  );

  return {
    geometry,
    edgeGeometry,
    fillMaterial: getPickupMaterial(),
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
