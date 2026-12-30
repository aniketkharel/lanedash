import * as THREE from 'three';
import { createInkMesh } from '../ink.js';
import { getVertexToonMaterial, mergeColoredParts } from './shared.js';

const kits = new Map();

function buildKit(id) {
  const parts = [];
  const box = (color, w, h, d, x, y, z) => {
    const geometry = new THREE.BoxGeometry(w, h, d);
    geometry.translate(x, y, z);
    parts.push({ geometry, color });
  };
  const tube = (color, radius, length, x, y, z) => {
    const geometry = new THREE.CylinderGeometry(radius, radius, length, 8).rotateX(Math.PI / 2);
    geometry.translate(x, y, z);
    parts.push({ geometry, color });
  };
  const dark = 0x272e38;
  for (const side of [-1, 1]) {
    const x = side * 0.38;
    switch (id) {
      case 'outlaw':
        box(dark, 0.20, 0.12, 0.44, x, 0.81, -1.55);
        tube(0xa9b5bf, 0.045, 0.43, x, 0.88, -1.85);
        break;
      case 'wraith':
        box(0x554a79, 0.18, 0.16, 0.84, side * 0.53, 0.69, 0.02);
        box(0xc4aaff, 0.055, 0.07, 0.65, side * 0.60, 0.79, 0.02);
        break;
      case 'volt':
        tube(dark, 0.13, 0.52, x, 1.07, 1.47);
        tube(0x73dff9, 0.09, 0.10, x, 1.07, 1.75);
        break;
      case 'magnet':
        box(0xb58d3a, 0.22, 0.18, 0.30, x, 1.03, 1.66);
        box(0xffe4a2, 0.10, 0.08, 0.10, x, 1.15, 1.78);
        break;
      case 'juggernaut':
        box(0x48505a, 0.14, 0.34, 1.16, side * 0.56, 0.60, -0.05);
        box(0xb8c5b0, 0.045, 0.19, 0.94, side * 0.64, 0.62, -0.05);
        break;
    }
  }
  return mergeColoredParts(parts);
}

// One shared geometry batch and ink pass per vehicle. No part creation during movement.
export class VehicleKit {
  constructor(car) {
    for (const id of ['outlaw', 'wraith', 'volt', 'magnet', 'juggernaut']) {
      if (!kits.has(id)) kits.set(id, buildKit(id));
    }
    const assets = kits.get('outlaw');
    this.mesh = new THREE.Mesh(assets.geometry, getVertexToonMaterial());
    this.ink = createInkMesh(assets.edgeGeometry);
    this.mesh.add(this.ink);
    car.add(this.mesh);
  }

  select(id) {
    this.mesh.visible = kits.has(id);
    if (!this.mesh.visible) return;
    const assets = kits.get(id);
    this.mesh.geometry = assets.geometry;
    this.ink.geometry = assets.edgeGeometry;
  }
}
