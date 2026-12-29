import { plugin } from "bun";
import { mkdir, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

// Run with Bun. Imports our original web meshes and writes self-contained Godot-importable GLBs.
const repo = fileURLToPath(new URL("../../", import.meta.url)).replaceAll("\\", "/");
const output = new URL("../assets/models/", import.meta.url);
plugin({
  name: "scattershift-three",
  setup(build) {
    build.onResolve({ filter: /^three$/ }, () => ({ path: repo + "vendor/three/three.module.min.js" }));
  },
});
const THREE = await import(repo + "vendor/three/three.module.min.js");
const { createCar, createBarrierAssets, createCoinAssets, createNitroAssets, createAmmoAssets, createRampAssets } =
  await import(repo + "src/render/models/index.js");

// The web builders also create canvas-only textures. Mesh export needs only their geometry.
globalThis.document = {
  createElement() {
    return {
      width: 0, height: 0,
      getContext() {
        return new Proxy({}, {
          get(_, key) {
            if (key === "createRadialGradient" || key === "createLinearGradient") {
              return () => ({ addColorStop() {} });
            }
            return () => {};
          },
          set() { return true; },
        });
      },
    };
  },
};

function coloredMesh(geometry, indices) {
  const position = [], color = [], normal = [];
  const { position: p, color: c, normal: n } = geometry.attributes;
  for (const i of indices) {
    position.push(p.getX(i), p.getY(i), p.getZ(i));
    normal.push(n.getX(i), n.getY(i), n.getZ(i));
    // A subtle fixed cel shade keeps exported vertex colors consistent under every renderer.
    const tone = n.getY(i) > 0.45 ? 1 : n.getZ(i) > 0.35 ? 0.80 : 0.68;
    color.push(c.getX(i) * tone, c.getY(i) * tone, c.getZ(i) * tone);
  }
  return { position, normal, color };
}

function allIndices(geometry) {
  return geometry.index ? Array.from(geometry.index.array) :
    Array.from({ length: geometry.attributes.position.count }, (_, i) => i);
}

// Web ink is extruded in screen space. Convert the same edges to thin solid mesh strips.
function inkMesh(geometry, thickness) {
  const position = [], color = [], normal = [];
  const { position: p, inkOther: other } = geometry.attributes;
  const start = new THREE.Vector3(), end = new THREE.Vector3();
  const direction = new THREE.Vector3(), midpoint = new THREE.Vector3();
  const rotation = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
  const cylinder = new THREE.CylinderGeometry(thickness, thickness, 1, 4, 1, true).toNonIndexed();
  const vertices = cylinder.attributes.position;
  for (let i = 0; i < p.count; i += 4) {
    start.fromBufferAttribute(p, i);
    end.fromBufferAttribute(other, i);
    direction.subVectors(end, start);
    const length = direction.length();
    if (length < 0.012) continue;
    rotation.setFromUnitVectors(up, direction.normalize());
    midpoint.addVectors(start, end).multiplyScalar(0.5);
    for (let j = 0; j < vertices.count; j++) {
      const vertex = new THREE.Vector3().fromBufferAttribute(vertices, j);
      vertex.y *= length;
      vertex.applyQuaternion(rotation).add(midpoint);
      position.push(vertex.x, vertex.y, vertex.z);
      normal.push(0, 1, 0);
      color.push(0.003, 0.003, 0.005);
    }
  }
  return { position, normal, color };
}

async function saveModel(name, parts) {
  const chunks = [], bufferViews = [], accessors = [], meshes = [], nodes = [];
  let byteLength = 0;
  function accessor(values, bounds = false) {
    const data = Buffer.from(new Float32Array(values).buffer);
    const view = bufferViews.length;
    bufferViews.push({ buffer: 0, byteOffset: byteLength, byteLength: data.length, target: 34962 });
    chunks.push(data);
    byteLength += data.length;
    const item = { bufferView: view, componentType: 5126, count: values.length / 3, type: "VEC3" };
    if (bounds) {
      item.min = [Infinity, Infinity, Infinity];
      item.max = [-Infinity, -Infinity, -Infinity];
      for (let i = 0; i < values.length; i++) {
        const axis = i % 3;
        item.min[axis] = Math.min(item.min[axis], values[i]);
        item.max[axis] = Math.max(item.max[axis], values[i]);
      }
    }
    accessors.push(item);
    return accessors.length - 1;
  }
  for (const [partName, part] of parts) {
    if (!part.position.length) continue;
    nodes.push({ name: partName, mesh: meshes.length });
    meshes.push({ name: partName, primitives: [{ attributes: {
      POSITION: accessor(part.position, true), NORMAL: accessor(part.normal), COLOR_0: accessor(part.color),
    }, material: 0 }] });
  }
  const gltf = {
    asset: { version: "2.0", generator: "Scattershift web model export" },
    extensionsUsed: ["KHR_materials_unlit"],
    scene: 0, scenes: [{ nodes: nodes.map((_, index) => index) }],
    nodes, meshes, accessors, bufferViews, buffers: [{ byteLength }],
    materials: [{ name: "Comic colors", extensions: { KHR_materials_unlit: {} },
      doubleSided: false, pbrMetallicRoughness: { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0, roughnessFactor: 1 } }],
  };
  const json = Buffer.from(JSON.stringify(gltf));
  const jsonLength = Math.ceil(json.length / 4) * 4;
  const header = Buffer.alloc(20);
  header.writeUInt32LE(0x46546c67, 0);
  header.writeUInt32LE(2, 4);
  header.writeUInt32LE(20 + jsonLength + 8 + byteLength, 8);
  header.writeUInt32LE(jsonLength, 12);
  header.writeUInt32LE(0x4e4f534a, 16);
  const binaryHeader = Buffer.alloc(8);
  binaryHeader.writeUInt32LE(byteLength, 0);
  binaryHeader.writeUInt32LE(0x004e4942, 4);
  await writeFile(new URL(name + ".glb", output), Buffer.concat([
    header, json, Buffer.alloc(jsonLength - json.length, 0x20), binaryHeader, ...chunks,
  ]));
  console.log("Exported", name);
}

await mkdir(output, { recursive: true });
const car = createCar();
const { paintGeometry, paintRanges, edges } = car.userData;
const painted = new Set();
const carParts = [];
for (const [slot, ranges] of Object.entries(paintRanges)) {
  const indices = ranges.flatMap(({ start, count }) => Array.from({ length: count }, (_, i) => start + i));
  indices.forEach(i => painted.add(i));
  carParts.push([slot === "body" ? "BodyPaint" : "RoofPaint", coloredMesh(paintGeometry, indices)]);
}
carParts.push(["Trim", coloredMesh(paintGeometry, allIndices(paintGeometry).filter(i => !painted.has(i)))]);
carParts.push(["Ink", inkMesh(edges.geometry, 0.011)]);
await saveModel("car", carParts);

const barriers = createBarrierAssets().variants;
const models = {
  barrier: barriers.barricade, cone: barriers.cone, roadblock: barriers.roadblock,
  cone_pair: barriers.conePair, left: barriers.left, right: barriers.right,
  coin: createCoinAssets(), nitro: createNitroAssets(), ammo: createAmmoAssets(), ramp: createRampAssets(),
};
for (const [name, assets] of Object.entries(models)) {
  await saveModel(name, [
    ["Color", coloredMesh(assets.geometry, allIndices(assets.geometry))],
    ["Ink", inkMesh(assets.edgeGeometry, 0.009)],
  ]);
}
