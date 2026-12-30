import * as THREE from 'three';
import { createColoredGeometryBuilder } from './coloredGeometry.js';

export function createDebrisGeometry() {
  const builder = createColoredGeometryBuilder();
  const main = new THREE.DodecahedronGeometry(0.72, 0);
  main.scale(1.0, 0.72, 1.05).translate(0, 0.5, 0);
  builder.add(main, 0x837482);
  const chunk = new THREE.DodecahedronGeometry(0.35, 0);
  chunk.scale(1.1, 0.7, 0.9).translate(0.54, 0.24, 0.3);
  builder.add(chunk, 0x625866);
  const shard = new THREE.TetrahedronGeometry(0.3, 0);
  shard.scale(1.0, 0.8, 0.9).translate(-0.5, 0.2, -0.28);
  builder.add(shard, 0x9c8d84);
  return builder.build({ compact: true });
}
