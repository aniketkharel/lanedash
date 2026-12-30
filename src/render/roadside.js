import * as THREE from 'three';
import { WORLD } from '../core/config.js';
import { mergeColoredParts } from './models/shared.js';

const SECTION_LENGTH = 38;
const COPIES = 3;
const NEAR_Z = 50;
const INK = 0x292a35;

function addBox(parts, x, y, z, width, height, depth, color) {
  parts.push({
    geometry: new THREE.BoxGeometry(width, height, depth).translate(x, y, z),
    color,
  });
}

function shadow(parts, x, z, width, depth) {
  const geometry = new THREE.CircleGeometry(1, 8);
  geometry.rotateX(-Math.PI / 2).scale(width, 1, depth).translate(x, -0.012, z);
  parts.push({ geometry, color: 0x23222c });
}

function groundPatch(parts, x, z, width, depth, color) {
  const geometry = new THREE.CircleGeometry(1, 7);
  geometry.rotateX(-Math.PI / 2).scale(width, 1, depth).rotateY(x * 0.08);
  geometry.translate(x, -0.021, z);
  parts.push({ geometry, color });
}

function grass(parts, x, z, scale) {
  const positions = [];
  for (const [dx, dz, lean] of [[-0.16, 0.05, -0.3], [0, -0.11, 0.05], [0.18, 0.06, 0.3]]) {
    positions.push(
      x + dx * scale - 0.08 * scale, 0, z + dz * scale,
      x + (dx + lean) * scale, 0.42 * scale, z + dz * scale + 0.06,
      x + dx * scale + 0.08 * scale, 0, z + dz * scale,
    );
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.computeVertexNormals();
  parts.push({ geometry, color: 0x569e88 });
}

function rock(parts, x, z, scale) {
  const geometry = new THREE.DodecahedronGeometry(1, 0);
  geometry.scale(scale * 1.25, scale * 0.62, scale * 0.85);
  geometry.rotateY(x * 0.6).translate(x, scale * 0.34, z);
  parts.push({ geometry, color: 0x77698f });
}

function shrub(parts, x, z, scale) {
  for (const [offset, rise, color] of [
    [-0.5, 0.44, 0x26685e], [0.25, 0.58, 0x479b79], [0.65, 0.36, 0x317c70],
  ]) {
    const geometry = new THREE.IcosahedronGeometry(scale, 0);
    geometry.scale(0.72, rise, 0.67).translate(x + offset * scale, rise * scale * 0.6, z);
    parts.push({ geometry, color });
  }
}

function palm(parts, x, z, height, lean) {
  shadow(parts, x, z, 0.95, 1.4);
  const trunkAngle = -Math.atan2(lean, height);
  const trunkLength = Math.hypot(height, lean);
  const trunk = new THREE.CylinderGeometry(0.11, 0.21, trunkLength, 7, 1);
  trunk.rotateZ(trunkAngle).translate(x + lean * 0.5, height * 0.5, z);
  parts.push({ geometry: trunk, color: 0x9b795e });
  for (let i = 1; i < 7; i += 1) {
    const t = i / 7;
    const radius = 0.21 - t * 0.1 + 0.008;
    const band = new THREE.CylinderGeometry(radius, radius, 0.035, 7);
    band.rotateZ(trunkAngle).translate(x + lean * t, height * t, z);
    parts.push({ geometry: band, color: 0x423a39 });
  }

  // Fold each frond down its spine into two narrow, shaded leaf surfaces.
  const light = [];
  const dark = [];
  const crown = new THREE.Vector3(x + lean, height, z);
  const steps = 8;
  for (let i = 0; i < 9; i += 1) {
    const angle = i * Math.PI * 2 / 9 + z * 0.035;
    const length = height * (0.45 + (i % 3) * 0.035);
    const dx = Math.cos(angle);
    const dz = Math.sin(angle);
    const rows = [];
    for (let step = 0; step <= steps; step += 1) {
      const t = step / steps;
      const reach = length * t;
      const spine = new THREE.Vector3(
        crown.x + dx * reach,
        crown.y + length * (0.62 * t - 0.97 * t * t),
        crown.z + dz * reach,
      );
      const width = Math.sin(Math.PI * t) * length * 0.18 * (step % 2 ? 0.74 : 1);
      rows.push([
        new THREE.Vector3(spine.x - dz * width, spine.y - width * 0.32, spine.z + dx * width),
        spine,
        new THREE.Vector3(spine.x + dz * width, spine.y - width * 0.32, spine.z - dx * width),
      ]);
    }
    for (let step = 0; step < steps; step += 1) {
      const [a, b, c] = rows[step];
      const [d, e, f] = rows[step + 1];
      for (const point of [a, b, d, b, e, d]) light.push(point.x, point.y, point.z);
      for (const point of [b, c, e, c, f, e]) dark.push(point.x, point.y, point.z);
    }
  }
  for (const [positions, color] of [[light, 0x65b68d], [dark, 0x25746c]]) {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.computeVertexNormals();
    parts.push({ geometry, color });
  }
}

function streetlamp(parts, x, z) {
  const side = Math.sign(x);
  const reach = x - side * 1.55;
  shadow(parts, x, z, 0.5, 0.6);
  addBox(parts, x, 0.13, z, 0.46, 0.26, 0.46, INK);
  const pole = new THREE.CylinderGeometry(0.08, 0.115, 4.9, 6);
  pole.translate(x, 2.55, z);
  parts.push({ geometry: pole, color: 0x62747a });
  const curve = new THREE.QuadraticBezierCurve3(
    new THREE.Vector3(x, 5, z),
    new THREE.Vector3(x, 6.02, z),
    new THREE.Vector3(reach, 5.72, z),
  );
  parts.push({ geometry: new THREE.TubeGeometry(curve, 7, 0.085, 5, false), color: 0x62747a });
  addBox(parts, reach, 5.7, z, 0.58, 0.16, 0.25, INK);
  addBox(parts, reach, 5.58, z, 0.45, 0.08, 0.18, 0xe7d7aa);
}

function serviceStop(parts, x, z) {
  const side = Math.sign(x);
  const front = x - side * 2.2;
  const canopy = front - side * 1.15;
  shadow(parts, x, z, 4.5, 3.4);
  addBox(parts, x, 1.25, z, 4.3, 2.5, 5.7, 0x64587f);
  addBox(parts, x, 2.58, z, 4.65, 0.25, 6.1, INK);
  addBox(parts, front, 1.28, z - 1.4, 0.055, 1.3, 1.9, 0xe0b98b);
  addBox(parts, front, 1.06, z + 1.35, 0.06, 1.95, 1.2, 0x383c49);
  addBox(parts, canopy, 2.93, z, 2.8, 0.28, 6.3, 0x373451);
  addBox(parts, canopy - side * 1.38, 2.91, z, 0.12, 0.13, 6.3, 0x75bcb1);
  for (const offset of [-2.1, 2.1]) {
    addBox(parts, canopy - side * 0.95, 1.4, z + offset, 0.15, 2.8, 0.15, INK);
    addBox(parts, canopy, 0.68, z + offset * 0.68, 0.36, 1.36, 0.48, 0x81776a);
    addBox(parts, canopy - side * 0.19, 0.96, z + offset * 0.68, 0.04, 0.26, 0.27, 0x303942);
  }
  const signX = front - side * 1.9;
  const signZ = z + 5;
  addBox(parts, signX, 1.23, signZ, 0.15, 2.46, 0.15, INK);
  addBox(parts, signX, 2.6, signZ, 0.95, 0.92, 0.13, INK);
  addBox(parts, signX, 2.6, signZ + 0.075, 0.82, 0.79, 0.025, 0x6d6897);
  addBox(parts, signX - 0.09, 2.54, signZ + 0.1, 0.32, 0.43, 0.025, 0xe3ca9c);
  addBox(parts, signX - 0.09, 2.65, signZ + 0.12, 0.21, 0.14, 0.02, INK);
  addBox(parts, signX + 0.15, 2.53, signZ + 0.1, 0.09, 0.31, 0.025, 0xe3ca9c);
}

// Three deliberately sparse roadside compositions repeat outside the driving area.
function sectionGeometry(variant) {
  const parts = [];
  if (variant === 0) {
    groundPatch(parts, -9.0, -5, 2.7, 6.0, 0x494568);
    groundPatch(parts, 10.5, -12, 3.3, 5.5, 0x40546a);
    palm(parts, -7.4, -9, 6.6, 0.72);
    streetlamp(parts, 6.3, 11);
    shrub(parts, 10.5, -13, 0.88);
    grass(parts, 7.0, -5, 1.1);
    grass(parts, -6.5, 11, 0.8);
    rock(parts, -10.2, 8, 0.8);
    rock(parts, -12.1, 11, 0.48);
  } else if (variant === 1) {
    groundPatch(parts, 10, 3, 4.3, 7.0, 0x45566a);
    groundPatch(parts, -13.4, -9, 6.3, 6.2, 0x594966);
    palm(parts, 8.4, 3, 7.1, -0.7);
    streetlamp(parts, -6.4, 12);
    serviceStop(parts, -13.4, -9);
    shrub(parts, 12.5, -13, 1.05);
    grass(parts, 6.9, 11, 1.0);
  } else {
    groundPatch(parts, -10.2, 10, 4.8, 5.5, 0x44546c);
    groundPatch(parts, 10.7, 7, 3.8, 5.7, 0x514969);
    streetlamp(parts, 6.5, -9);
    palm(parts, -9.3, 12, 5.8, -0.45);
    rock(parts, 9.4, 6, 1.15);
    shrub(parts, -11.8, -12, 1.15);
    rock(parts, 12.1, 10, 0.58);
    grass(parts, -6.9, 3, 1.2);
    grass(parts, 7.5, 12, 0.88);
  }

  // The compositions were authored beside a 5.1-unit shoulder. Move each
  // side outward with the road while preserving the prop dimensions and spacing.
  const shoulderOffset = WORLD.shoulderOuterX - 5.1;
  for (const part of parts) {
    part.geometry.computeBoundingBox();
    const { min, max } = part.geometry.boundingBox;
    part.geometry.translate(Math.sign(min.x + max.x) * shoulderOffset, 0, 0);
  }
  const { geometry } = mergeColoredParts(parts, { outline: false });
  // Bake subtle face shading once, so props can use a single unlit material.
  const colors = geometry.attributes.color;
  const normals = geometry.attributes.normal;
  for (let i = 0; i < colors.count; i += 1) {
    const shade = 0.8 + 0.2 * Math.max(0, normals.getY(i) * 0.7 - normals.getX(i) * 0.3);
    colors.setXYZ(i, colors.getX(i) * shade, colors.getY(i) * shade, colors.getZ(i) * shade);
  }
  return geometry;
}

export class Roadside {
  constructor(scene) {
    this.matrix = new THREE.Matrix4();
    this.material = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide });
    this.meshes = Array.from({ length: 3 }, (_, variant) => {
      const mesh = new THREE.InstancedMesh(sectionGeometry(variant), this.material, COPIES);
      mesh.frustumCulled = false;
      scene.add(mesh);
      return mesh;
    });
    this.span = SECTION_LENGTH * this.meshes.length * COPIES;
    this.update(0);
  }

  applyTheme(theme) {
    this.material.color.setHex(theme.roadsideColor);
  }

  update(travel) {
    for (let variant = 0; variant < this.meshes.length; variant += 1) {
      const mesh = this.meshes[variant];
      for (let copy = 0; copy < COPIES; copy += 1) {
        const slot = variant + copy * this.meshes.length;
        const z = NEAR_Z - this.span + (slot * SECTION_LENGTH + travel) % this.span;
        this.matrix.makeTranslation(0, 0, z);
        mesh.setMatrixAt(copy, this.matrix);
      }
      mesh.instanceMatrix.needsUpdate = true;
    }
  }
}
