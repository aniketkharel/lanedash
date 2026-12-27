import * as THREE from 'three';
import { COLORS } from '../../core/config.js';
import { createColoredGeometryBuilder } from './coloredGeometry.js';

export function createRoadblockGeometry() {
  const { add, box, plate, rect, build } = createColoredGeometryBuilder();
  const profile = [
    [-0.43, 0], [0.43, 0], [0.43, 0.17], [0.26, 0.42],
    [0.16, 0.92], [-0.16, 0.92], [-0.26, 0.42], [-0.43, 0.17],
  ];
  const shape = new THREE.Shape(profile.map(([z, y]) => new THREE.Vector2(z, y)));
  const concrete = new THREE.ExtrudeGeometry(shape, {
    depth: 2.3,
    bevelEnabled: false,
  });
  concrete.rotateY(Math.PI / 2).translate(-1.15, 0, 0);
  add(concrete, 0x9296a5);

  box(0x636a7b, 2.29, 0.1, 0.88, 0, 0.05, 0);
  rect(COLORS.barrierDark, 2.18, 0.36, 0.1, 0, 0.66, 0.24, 0.025);
  for (let i = -1; i <= 1; i += 1) {
    plate(COLORS.gold, [[-0.32, 0.16], [0.04, 0.16], [0.32, -0.16], [-0.04, -0.16]], 0.012, i * 0.67, 0.66, 0.296);
  }
  for (const side of [-1, 1]) {
    box(0xe6d59a, 0.13, 0.08, 0.025, side * 0.95, 0.88, 0.18);
  }
  return build();
}
