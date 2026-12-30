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
  const dark = 0x43515d;
  for (const side of [-1, 1]) {
    const x = side * 0.38;
    switch (id) {
      case 'outlaw':
        box(dark, 0.21, 0.07, 0.37, x, 0.88, -1.38);
        box(0x768a9c, 0.16, 0.025, 0.22, x, 0.934, -1.38);
        break;
      case 'wraith':
        box(0x554a79, 0.18, 0.16, 0.84, side * 0.80, 0.66, 0.02);
        box(0xc4aaff, 0.055, 0.07, 0.65, side * 0.91, 0.73, 0.02);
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
        box(0x48505a, 0.14, 0.34, 1.16, side * 0.80, 0.60, -0.05);
        box(0xb8c5b0, 0.045, 0.19, 0.94, side * 0.89, 0.62, -0.05);
        break;
    }
  }
  return mergeColoredParts(parts, { inkWeight: 0.55 });
}

// One shared geometry batch and ink pass per vehicle. No part creation during movement.
export class VehicleKit {
  constructor(car) {
    this.enabled = car.userData.model === 'buggy';
    if (!this.enabled) {
      this.mesh = new THREE.Group();
      this.mesh.visible = false;
      return;
    }
    for (const id of ['outlaw', 'wraith', 'volt', 'magnet', 'juggernaut']) {
      if (!kits.has(id)) kits.set(id, buildKit(id));
    }
    const assets = kits.get('outlaw');
    this.mesh = new THREE.Mesh(assets.geometry, getVertexToonMaterial());
    this.ink = createInkMesh(assets.edgeGeometry, 'vehicle');
    this.mesh.add(this.ink);
    car.add(this.mesh);
  }

  select(id) {
    if (!this.enabled) return;
    this.mesh.visible = kits.has(id);
    if (!this.mesh.visible) return;
    const assets = kits.get(id);
    this.mesh.geometry = assets.geometry;
    this.ink.geometry = assets.edgeGeometry;
  }
}
