import * as THREE from 'three';
import { WORLD } from '../../core/config.js';
import { createColoredGeometryBuilder } from './coloredGeometry.js';

const COLORS = [0xffd35c, 0x3ef2d6, 0xff7fb2];
const INK = 0x0a0a0f;

// A single baked mesh marks all three lanes. It is created once per Game
// instance, moved with the road and hidden outside route decisions.
export function createRouteGate() {
  const b = createColoredGeometryBuilder();
  const span = WORLD.laneStep * 3 + 0.5;
  for (const x of [-span / 2, span / 2]) {
    b.box(INK, 0.22, 3.85, 0.26, x, 1.925, 0);
    b.box(0x3b4658, 0.12, 3.75, 0.27, x, 1.925, 0);
  }
  b.box(INK, span + 0.25, 0.38, 0.32, 0, 3.86, 0);
  b.box(0x435169, span, 0.18, 0.34, 0, 3.86, 0);

  for (let lane = 0; lane < 3; lane += 1) {
    const x = WORLD.lanes[lane];
    const color = COLORS[lane];
    b.box(INK, WORLD.laneStep - 0.24, 0.92, 0.19, x, 3.36, 0.13);
    b.box(color, WORLD.laneStep - 0.40, 0.75, 0.21, x, 3.36, 0.13);
    // Dark downward arrows above each passable lane, plus matching road stripes.
    b.box(INK, 0.15, 0.42, 0.02, x, 3.37, 0.25);
    b.box(INK, 0.13, 0.42, 0.02, x - 0.13, 3.2, 0.25, Math.PI / 4);
    b.box(INK, 0.13, 0.42, 0.02, x + 0.13, 3.2, 0.25, -Math.PI / 4);
    b.box(INK, WORLD.laneStep - 0.12, 0.025, 0.72, x, 0.026, 0);
    b.box(color, WORLD.laneStep - 0.3, 0.03, 0.48, x, 0.042, 0);
  }

  const geometry = b.build({ compact: true });
  geometry.computeBoundingBox();
  const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ vertexColors: true, fog: false }));
  mesh.position.y = -geometry.boundingBox.min.y + 0.02;
  mesh.visible = false;
  return mesh;
}
