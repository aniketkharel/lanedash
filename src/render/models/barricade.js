import * as THREE from 'three';
import { COLORS } from '../../core/config.js';
import { createColoredGeometryBuilder } from './coloredGeometry.js';

export function createBarricadeGeometry() {
  const { add, box, face, panel, build } = createColoredGeometryBuilder();
  const { barrierDark: ink, barrierSteel: steel, barrierWhite: white, barrierOrange: orange } = COLORS;

  for (const x of [-0.85, 0.85]) {
    for (const side of [-1, 1]) {
      add(new THREE.BoxGeometry(0.22, 2.05, 0.16), steel, x, -0.16, side * 0.31, 0, -side * 0.32);
    }
    box(ink, 0.16, 0.45, 0.14, x, 0.91, 0);
    add(new THREE.CylinderGeometry(0.245, 0.245, 0.12, 8), ink, x, 1.16, 0.04, 0, Math.PI / 2);
    add(new THREE.CircleGeometry(0.196, 8), 0xffdf18, x, 1.16, 0.104);
    face(white, [[-0.05, 0], [0, -0.04], [0.05, 0], [0, 0.045]], x - 0.06, 1.23, 0.109);
  }

  box(ink, 1.75, 0.11, 0.12, 0, -0.78, 0.52);
  for (const y of [0.59, -0.1]) {
    const z = 0.31 - y * 0.33;
    box(steel, 2.84, 0.56, 0.135, 0, y, z);
    panel(white, 2.78, 0.51, 0, y, z + 0.073);
    for (let i = -1; i <= 1; i += 1) {
      face(orange, [[-0.46, 0.255], [-0.05, 0.255], [0.46, -0.255], [0.05, -0.255]], i * 0.925, y, z + 0.08);
    }
  }
  return build({ compact: true });
}
