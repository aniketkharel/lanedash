// Run with bun scripts/check-render.mjs. Checks the batched models and offscreen caches.
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { CAR_PAINTS, WORLD } from '../src/core/config.js';
import { sampleDayCycle } from '../src/core/dayCycle.js';

Bun.plugin({
  name: 'vendored-three',
  setup(build) {
    build.onResolve({ filter: /^three$/ }, () => ({ path: fileURLToPath(new URL('../vendor/three/three.module.min.js', import.meta.url)) }));
  },
});

let canvases = 0;
let blits = 0;
const noop = () => {};
const gradient = () => ({ addColorStop: noop });
const context = () => new Proxy({ createRadialGradient: gradient, createLinearGradient: gradient, drawImage: () => { blits += 1; } }, {
  get(target, key) { return key in target ? target[key] : noop; },
  set(target, key, value) {
    assert.notEqual(key, 'shadowBlur');
    target[key] = value;
    return true;
  },
});
globalThis.document = {
  createElement() {
    canvases += 1;
    const ctx = context();
    return { width: 1, height: 1, getContext: () => ctx };
  },
};

const THREE = await import('three');
const { Backdrop } = await import('../src/render/backdrop.js');
const { Road } = await import('../src/render/road.js');
const { createCar, createMergedCar, setCarPaint, updateBoostExhaust, createBarrierAssets, createBarrierInstance, createCoinAssets, createCoinInstance, createNitroAssets, createNitroInstance, createAmmoAssets, createAmmoInstance } = await import('../src/render/models/index.js');

function calls(root) {
  let count = 0;
  root.traverseVisible((object) => {
    if (object.isMesh || object.isLineSegments) count += 1;
  });
  return count;
}

const car = createCar();
const rival = createMergedCar(CAR_PAINTS.coral);
assert.equal(calls(car), 5);
assert.equal(calls(rival), 4);
assert.equal(car.userData.exhaust.geometry, rival.userData.exhaust.geometry);
assert.equal(car.userData.exhaust.material.map, rival.userData.exhaust.material.map);
updateBoostExhaust(car, 1, 0.1);
assert.equal(calls(car), 6);
assert(car.userData.exhaust.visible);
assert(!rival.userData.exhaust.visible);
assert.equal(car.userData.exhaust.geometry.index.count, 12);
updateBoostExhaust(car, 0);
assert.equal(calls(car), 5);
assert(!car.userData.exhaust.visible);
const playerGeometry = car.userData.paintGeometry;
const rivalGeometry = rival.userData.paintGeometry;
assert.equal(playerGeometry.attributes.position, rivalGeometry.attributes.position);
assert.notEqual(playerGeometry.attributes.color, rivalGeometry.attributes.color);
const rivalColors = rivalGeometry.attributes.color.array.slice();
const oldColors = playerGeometry.attributes.color.array.slice();
setCarPaint(car, CAR_PAINTS.overdrive);
assert.notDeepEqual(playerGeometry.attributes.color.array, oldColors);
assert.deepEqual(rivalGeometry.attributes.color.array, rivalColors);

const barrierAssets = createBarrierAssets();
const pooled = [
  createBarrierInstance(barrierAssets),
  createCoinInstance(createCoinAssets()),
  createNitroInstance(createNitroAssets()),
  createAmmoInstance(createAmmoAssets()),
];
assert.deepEqual(pooled.map(calls), [3, 2, 4, 4]);
for (const asset of [car, rival, ...pooled]) {
  const edges = [];
  asset.traverse((object) => {
    if (object.geometry?.attributes.inkOther) edges.push(object);
  });
  assert.equal(edges.length, 1);
  const { geometry, material } = edges[0];
  assert.equal(geometry.attributes.position.count, geometry.attributes.inkOther.count);
  assert.equal(geometry.index.count / 6, geometry.attributes.position.count / 4);
  const shader = { uniforms: {}, vertexShader: THREE.ShaderLib.basic.vertexShader };
  material.onBeforeCompile(shader);
  assert(shader.vertexShader.includes('inkViewport'));
  assert(shader.vertexShader.includes('perpendicular'));
}

const scene = new THREE.Scene();
const road = new Road(scene);
assert.equal(calls(scene), 5);
assert.equal(road.dashMesh.count, 2 * WORLD.dashCount);
assert.equal(road.postMesh.count, 2 * WORLD.postCount);
road.applyTheme(sampleDayCycle(75));
const offset = road.asphaltTexture.offset.y;
road.update(30);
assert.notEqual(road.asphaltTexture.offset.y, offset);

const backdrop = new Backdrop(document.createElement('canvas'));
backdrop.resize(390, 844, 1.5);
const initialCanvases = canvases;
const city = backdrop.city;
const sun = backdrop.sunCanvas;
const initialBlits = blits;
for (const time of [0, 18.75, 37.5, 75, 112.5, 149.75]) backdrop.setTheme(sampleDayCycle(time));
assert.equal(canvases, initialCanvases, 'Theme transitions must reuse offscreen canvases');
assert.equal(backdrop.city, city);
assert.equal(backdrop.sunCanvas, sun);
assert(blits > initialBlits);

console.log('Passed car and rival batching, independent paints, pooled ink meshes, road instancing and reusable skyline/sun buffers.');
