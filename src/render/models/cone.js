import * as THREE from 'three';
import { COLORS } from '../../core/config.js';
import { createColoredGeometryBuilder } from './coloredGeometry.js';

export function createConeGeometry(paired = false) {
  const { add, build } = createColoredGeometryBuilder();
  const heights = [-0.86, -0.42, -0.04, 0.34, 0.59, 1.12];
  const radius = (y) => 0.08 + (1.12 - y) * 0.32;
  const offsets = paired ? [[-1.25, -0.18], [1.25, 0.18]] : [[0, 0]];

  for (const [x, z] of offsets) {
    add(new THREE.CylinderGeometry(1.08, 1.14, 0.16, 16), 0x3c4a60, x, -0.94, z);
    for (let i = 1; i < heights.length; i += 1) {
      const top = heights[i];
      const bottom = heights[i - 1];
      add(new THREE.CylinderGeometry(radius(top), radius(bottom), top - bottom, 20, 1, true), i % 2 ? COLORS.coneOrange : COLORS.barrierWhite, x, (top + bottom) / 2, z);
    }
    add(new THREE.CircleGeometry(0.08, 20), 0xa63620, x, 1.12, z, 0, -Math.PI / 2);
  }
  return build({ compact: true });
}
