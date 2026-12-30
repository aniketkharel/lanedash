import * as THREE from 'three';

// Shared primitives for the baked player and raider rigs. Loft sections run
// from the nose (-Z) to the tail (+Z), keeping broad flat panels readable.
export function createChassisBuilder() {
  const parts = [];

  function add(geometry, color, { x = 0, y = 0, z = 0, rx = 0, rz = 0, slot, outline = true, threshold = 28 } = {}) {
    geometry.rotateX(rx).rotateZ(rz).translate(x, y, z);
    parts.push({ geometry, color, slot, outline, threshold });
  }

  function box(color, w, h, d, x, y, z, options = {}) {
    add(new THREE.BoxGeometry(w, h, d), color, { x, y, z, ...options });
  }

  function rod(color, a, b, radius, segments = 8, options = {}) {
    const start = new THREE.Vector3(...a);
    const end = new THREE.Vector3(...b);
    const axis = end.clone().sub(start);
    const geometry = new THREE.CylinderGeometry(radius, radius, axis.length(), segments);
    geometry.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), axis.normalize()));
    geometry.translate(...start.lerp(end, 0.5).toArray());
    add(geometry, color, options);
  }

  function surface(color, points, options = {}) {
    const positions = [...points[0], ...points[1], ...points[2], ...points[0], ...points[2], ...points[3]];
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.computeVertexNormals();
    add(geometry, color, options);
  }

  function loft(color, sections, options = {}) {
    const rings = sections.map(([z, width, bottom, top, chamfer = 0.06]) => {
      const bevel = Math.min(chamfer, width * 0.4, (top - bottom) * 0.45);
      return [
        [-width + bevel, bottom, z], [width - bevel, bottom, z],
        [width, bottom + bevel, z], [width, top - bevel, z],
        [width - bevel, top, z], [-width + bevel, top, z],
        [-width, top - bevel, z], [-width, bottom + bevel, z],
      ];
    });
    const positions = [];
    function triangle(a, b, c) { positions.push(...a, ...b, ...c); }
    for (let i = 0; i < rings.length - 1; i += 1) {
      for (let j = 0; j < 8; j += 1) {
        const k = (j + 1) % 8;
        triangle(rings[i][j], rings[i][k], rings[i + 1][j]);
        triangle(rings[i][k], rings[i + 1][k], rings[i + 1][j]);
      }
    }
    const first = rings[0];
    const last = rings[rings.length - 1];
    for (let i = 1; i < 7; i += 1) {
      triangle(first[0], first[i + 1], first[i]);
      triangle(last[0], last[i], last[i + 1]);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.computeVertexNormals();
    add(geometry, color, options);
  }

  return { parts, add, box, rod, loft, surface };
}
