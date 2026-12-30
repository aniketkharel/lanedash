import * as THREE from 'three';
import { COLORS } from '../../core/config.js';
import { createColoredGeometryBuilder } from './coloredGeometry.js';

export function createCargoGeometry() {
  const { box, build } = createColoredGeometryBuilder();
  box(0x775541, 1.4, 1.05, 1.12, 0, 0.525, 0);
  for (const x of [-0.59, 0.59]) {
    box(0xc19a62, 0.16, 1.13, 1.18, x, 0.565, 0);
  }
  for (const y of [0.12, 0.94]) {
    box(0xb18b57, 1.46, 0.16, 1.2, 0, y, 0);
  }
  for (const z of [-0.61, 0.61]) {
    box(COLORS.cargoMark, 0.15, 1.3, 0.055, 0, 0.53, z, 0.86);
    box(COLORS.cargoMark, 0.15, 1.3, 0.06, 0, 0.53, z, -0.86);
  }
  return build();
}

export function createTyreGeometry() {
  const { add, build } = createColoredGeometryBuilder();
  const wheel = new THREE.TorusGeometry(0.35, 0.17, 6, 14);
  add(wheel, 0x383c48, 0, 0.52, 0, 0, 0);
  add(new THREE.TorusGeometry(0.29, 0.075, 5, 14), COLORS.tyreMark, 0, 0.52, 0.13);
  add(new THREE.TorusGeometry(0.29, 0.075, 5, 14), COLORS.tyreMark, 0, 0.52, -0.13);
  return build();
}

export function createFuelGeometry() {
  const { tube, box, build } = createColoredGeometryBuilder();
  tube(COLORS.fuelBody, 0.48, 0.48, 1.12, 0.56, 0, 0, 12);
  for (const y of [0.1, 0.56, 1.02]) {
    tube(0x65353b, 0.51, 0.51, 0.095, y, 0, 0, 12);
  }
  tube(0x62434a, 0.13, 0.13, 0.045, 1.14, 0.19, 0, 8);
  box(0xfaf2df, 0.31, 0.31, 0.035, 0, 0.72, 0.48, Math.PI / 4);
  box(0x63353a, 0.075, 0.17, 0.04, 0, 0.746, 0.503);
  box(0x63353a, 0.075, 0.06, 0.04, 0, 0.62, 0.503);
  return build();
}
