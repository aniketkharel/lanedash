import * as THREE from 'three';

// Bake model parts into one vertex-colored mesh so pooled instances share geometry.
export function createColoredGeometryBuilder() {
  const positions = [];
  const normals = [];
  const colors = [];
  const color = new THREE.Color();

  function add(geometry, tint, x = 0, y = 0, z = 0, rz = 0, rx = 0) {
    const source = geometry.index ? geometry.toNonIndexed() : geometry;
    source.rotateX(rx).rotateZ(rz).translate(x, y, z);
    positions.push(...source.attributes.position.array);
    normals.push(...source.attributes.normal.array);
    color.set(tint);
    for (let i = 0; i < source.attributes.position.count; i += 1) {
      colors.push(color.r, color.g, color.b);
    }
    if (source !== geometry) source.dispose();
    geometry.dispose();
  }

  function box(color, w, h, d, x, y, z, angle = 0) {
    add(new THREE.BoxGeometry(w, h, d), color, x, y, z, angle);
  }

  function tube(color, top, bottom, height, y, x = 0, z = 0, segments = 12) {
    add(new THREE.CylinderGeometry(top, bottom, height, segments), color, x, y, z);
  }

  function plate(color, points, depth, x, y, z, bevel = 0) {
    const shape = new THREE.Shape(points.map(([u, v]) => new THREE.Vector2(u, v)));
    const geometry = new THREE.ExtrudeGeometry(shape, {
      depth,
      bevelEnabled: bevel > 0,
      bevelThickness: bevel,
      bevelSize: bevel,
      bevelSegments: 1,
    });
    add(geometry, color, x, y, z - depth / 2);
  }

  function rect(color, w, h, d, x, y, z, bevel) {
    const u = w / 2 - bevel;
    const v = h / 2 - bevel;
    plate(color, [[-u, -v], [u, -v], [u, v], [-u, v]], d - 2 * bevel, x, y, z, bevel);
  }

  function face(color, points, x, y, z, back = false) {
    const shape = new THREE.Shape(points.map(([u, v]) => new THREE.Vector2(u, back ? -v : v)));
    add(new THREE.ShapeGeometry(shape), color, x, y, z, 0, back ? Math.PI : 0);
  }

  function panel(color, w, h, x, y, z, back = false) {
    face(color, [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]], x, y, z, back);
  }

  function build({ compact = false } = {}) {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geometry.center();
    if (compact) {
      geometry.computeVertexNormals();
      const packed = packFlatGeometry(geometry);
      geometry.dispose();
      return packed;
    }
    return geometry;
  }

  return { add, box, tube, plate, rect, face, panel, build };
}

function packFlatGeometry(geometry) {
  const { position, normal, color } = geometry.attributes;
  const vertices = new Map();
  const positions = [];
  const normals = [];
  const colors = [];
  const indices = [];
  for (let i = 0; i < position.count; i += 1) {
    const p = [position.getX(i), position.getY(i), position.getZ(i)];
    const n = [normal.getX(i), normal.getY(i), normal.getZ(i)].map((value) => Math.round(value * 127));
    const c = [color.getX(i), color.getY(i), color.getZ(i)].map((value) => Math.round(value * 255));
    const key = [...p.map((value) => value.toFixed(5)), ...n, ...c].join(',');
    if (!vertices.has(key)) {
      vertices.set(key, positions.length / 3);
      positions.push(...p);
      normals.push(...n);
      colors.push(...c);
    }
    indices.push(vertices.get(key));
  }
  const packed = new THREE.BufferGeometry();
  packed.setIndex(indices);
  packed.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  packed.setAttribute('normal', new THREE.Int8BufferAttribute(normals, 3, true));
  packed.setAttribute('color', new THREE.Uint8BufferAttribute(colors, 3, true));
  return packed;
}
