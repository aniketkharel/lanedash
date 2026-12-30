import * as THREE from 'three';
import { createColoredGeometryBuilder } from './models/coloredGeometry.js';

function createTankGeometry() {
  const builder = createColoredGeometryBuilder();
  const body = new THREE.CylinderGeometry(0.42, 0.46, 1.25, 8);
  body.translate(0, 0.64, 0);
  builder.add(body, 0xd9682d);
  for (const y of [0.28, 1.02]) {
    const band = new THREE.CylinderGeometry(0.47, 0.47, 0.12, 8);
    band.translate(0, y, 0);
    builder.add(band, 0x262d3b);
  }
  const cap = new THREE.CylinderGeometry(0.22, 0.3, 0.22, 6);
  cap.translate(0, 1.37, 0);
  builder.add(cap, 0xffd35c);
  const pipe = new THREE.BoxGeometry(0.14, 0.55, 0.14);
  pipe.translate(0.36, 1.02, 0);
  builder.add(pipe, 0x6d7d8a);
  return builder.build({ compact: true });
}

// Pooled instanced effects: one draw call per hazard layer, no per-frame meshes.
export class EnvironmentFx {
  constructor(scene) {
    const ringGeometry = new THREE.RingGeometry(0.72, 1.0, 18).rotateX(-Math.PI / 2);
    this.rings = new THREE.InstancedMesh(
      ringGeometry,
      new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.78, side: THREE.DoubleSide, depthWrite: false }),
      4,
    );
    const iceGeometry = new THREE.PlaneGeometry(2.3, 8.5).rotateX(-Math.PI / 2);
    this.ice = new THREE.InstancedMesh(
      iceGeometry,
      new THREE.MeshBasicMaterial({ color: 0xa8efff, transparent: true, opacity: 0.46, depthWrite: false }),
      2,
    );
    const eruptGeometry = new THREE.CylinderGeometry(0.18, 0.92, 3.2, 7, 1, true).translate(0, 1.6, 0);
    this.eruptions = new THREE.InstancedMesh(
      eruptGeometry,
      new THREE.MeshBasicMaterial({ color: 0xff7c3d, transparent: true, opacity: 0.78, side: THREE.DoubleSide, depthWrite: false }),
      2,
    );
    this.tanks = new THREE.InstancedMesh(
      createTankGeometry().geometry,
      new THREE.MeshBasicMaterial({ vertexColors: true }),
      3,
    );
    for (const mesh of [this.rings, this.ice, this.eruptions, this.tanks]) {
      mesh.frustumCulled = false;
      mesh.count = 0;
      scene.add(mesh);
    }
    this.matrix = new THREE.Matrix4();
    this.quaternion = new THREE.Quaternion();
    this.position = new THREE.Vector3();
    this.scale = new THREE.Vector3();
    this.color = new THREE.Color();
  }

  update({ rings = [], ice = [], eruptions = [], tanks = [] }) {
    this.setInstances(this.rings, rings, (item) => {
      this.position.set(item.x, 0.03, item.z);
      const size = item.size ?? 1;
      this.scale.set(size, 1, size * 1.35);
      return true;
    }, (mesh, index, item) => mesh.setColorAt(index, this.color.setHex(item.color ?? 0xff8a4c)));
    this.setInstances(this.ice, ice, (item) => {
      this.position.set(item.x, 0.016, item.z);
      this.scale.set(1, 1, 1);
      return true;
    });
    this.setInstances(this.eruptions, eruptions, (item) => {
      this.position.set(item.x, 0.02, item.z);
      const size = item.size ?? 1;
      this.scale.set(size, size, size);
      return true;
    });
    this.setInstances(this.tanks, tanks, (item) => {
      this.position.set(item.x, 0, item.z);
      this.scale.set(1, 1, 1);
      return true;
    });
  }

  setInstances(mesh, items, setMatrix, setColor) {
    const count = Math.min(items.length, mesh.instanceMatrix.count);
    mesh.count = count;
    for (let index = 0; index < count; index += 1) {
      const item = items[index];
      if (setMatrix(item) === false) continue;
      this.matrix.compose(this.position, this.quaternion, this.scale);
      mesh.setMatrixAt(index, this.matrix);
      if (setColor) setColor(mesh, index, item);
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (setColor && mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }
}
