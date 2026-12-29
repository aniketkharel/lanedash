// Run with bun scripts/check-render.mjs. Checks the batched models and offscreen caches.
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { CAR_PAINTS, OBSTACLES, VIEW, WORLD, horizonForAspect } from '../src/core/config.js';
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
const { createCar, setCarPaint, updateBoostExhaust, createBarrierAssets, createBarrierInstance, setBarrierVariant, createCoinAssets, createCoinInstance, createNitroAssets, createNitroInstance, createAmmoAssets, createAmmoInstance } = await import('../src/render/models/index.js');
const { ChainBlast } = await import('../src/render/chainBlast.js');
const { GameScene } = await import('../src/render/scene.js');
const { barrierOverlapsCar } = await import('../src/game/collision.js');

function calls(root) {
  let count = 0;
  root.traverseVisible((object) => {
    if (object.isMesh || object.isLineSegments) count += 1;
  });
  return count;
}

const car = createCar();
const secondCar = createCar();
setCarPaint(secondCar, CAR_PAINTS.coral);
assert.equal(calls(car), 5);
assert.equal(calls(secondCar), 5);
assert.equal(car.userData.exhaust.geometry, secondCar.userData.exhaust.geometry);
assert.equal(car.userData.exhaust.material.map, secondCar.userData.exhaust.material.map);
updateBoostExhaust(car, 1, 0.1);
assert.equal(calls(car), 6);
assert(car.userData.exhaust.visible);
assert(!secondCar.userData.exhaust.visible);
assert.equal(car.userData.exhaust.geometry.index.count, 12);
updateBoostExhaust(car, 0);
assert.equal(calls(car), 5);
assert(!car.userData.exhaust.visible);
const playerGeometry = car.userData.paintGeometry;
const secondGeometry = secondCar.userData.paintGeometry;
assert.equal(playerGeometry.attributes.position, secondGeometry.attributes.position);
assert.notEqual(playerGeometry.attributes.color, secondGeometry.attributes.color);
const secondColors = secondGeometry.attributes.color.array.slice();
const oldColors = playerGeometry.attributes.color.array.slice();
setCarPaint(car, CAR_PAINTS.overdrive);
assert.notDeepEqual(playerGeometry.attributes.color.array, oldColors);
assert.deepEqual(secondGeometry.attributes.color.array, secondColors);

const barrierAssets = createBarrierAssets();
const carBounds = car.userData.paintGeometry.boundingBox ?? (car.userData.paintGeometry.computeBoundingBox(), car.userData.paintGeometry.boundingBox);
const renderedCarHeight = (carBounds.max.y - carBounds.min.y) * WORLD.carScale;
const renderedCarWidth = (carBounds.max.x - carBounds.min.x) * WORLD.carScale;
assert(renderedCarWidth < WORLD.laneStep * 0.8);
assert.deepEqual(WORLD.laneDividers, [-WORLD.laneStep / 2, WORLD.laneStep / 2]);
assert.equal(WORLD.edgeLineX, WORLD.laneStep * 1.5);
for (const variant of Object.values(barrierAssets.variants)) {
  const bounds = variant.geometry.boundingBox;
  const rule = OBSTACLES[variant.type];
  assert(Math.abs(bounds.max.y - bounds.min.y - rule.height) < 0.001);
  assert(Math.abs(bounds.min.y) < 0.001);
  assert(Math.abs(variant.halfWidth * 2 - rule.width) < 0.001);
  assert(Math.abs(variant.halfDepth * 2 - rule.depth) < 0.001);
  assert(rule.height < renderedCarHeight);
  for (const lane of [0, 2]) {
    const barrier = { x: WORLD.lanes[lane], z: 0, halfWidth: variant.halfWidth, halfDepth: variant.halfDepth };
    assert(!barrierOverlapsCar(barrier, Math.sign(barrier.x) * 0.5), 'Middle lane must have steering tolerance');
    assert(barrierOverlapsCar(barrier, barrier.x));
  }
}

// Exercise the actual camera projection without needing a WebGL context.
const cameraScene = Object.create(GameScene.prototype);
Object.assign(cameraScene, {
  renderer: { setPixelRatio: noop, setSize: noop },
  quality: { scale: 1 },
  camera: new THREE.PerspectiveCamera(VIEW.baseFov, VIEW.aspect, VIEW.near, VIEW.far),
  camBase: new THREE.Vector3(),
  projectVector: new THREE.Vector3(),
  focus: 0,
  boost: 0,
});
for (const [width, height] of [[320, 568], [390, 844], [430, 932], [564, 846], [352, 390], [320, 320]]) {
  cameraScene.resize(width, height, 1, horizonForAspect(width / height));
  const left = cameraScene.projectPoint(-WORLD.roadHalf, 0, 0);
  const right = cameraScene.projectPoint(WORLD.roadHalf, 0, 0);
  assert(right.left - left.left > 82 && right.left - left.left < 88);
  const bumper = cameraScene.projectPoint(0, 0, WORLD.carRearZ);
  assert(bumper.top >= 73 && bumper.top <= 80);
  const side = cameraScene.projectPoint(WORLD.carMaxX + renderedCarWidth / 2, 0.6, 0);
  assert(side.left < 95);
}

const pooled = [
  createBarrierInstance(barrierAssets),
  createCoinInstance(createCoinAssets()),
  createNitroInstance(createNitroAssets()),
  createAmmoInstance(createAmmoAssets()),
];
assert.deepEqual(pooled.map(calls), [3, 2, 4, 4]);
for (const kind of ['cargo', 'tyre', 'fuel']) {
  const variant = setBarrierVariant(pooled[0], barrierAssets, kind);
  assert.equal(calls(pooled[0]), 3);
  assert(variant.halfWidth > 0 && variant.halfDepth > 0);
  assert(variant.geometry.attributes.position.count < 2400);
}
setBarrierVariant(pooled[0], barrierAssets, 'barricade');
const blastScene = new THREE.Scene();
const blasts = new ChainBlast(blastScene);
assert.equal(calls(blastScene), 0);
for (let i = 0; i < 10; i += 1) blasts.trigger(0, -20);
assert.equal(calls(blastScene), WORLD.roundPool);
blasts.update(0.5, 5);
assert.equal(calls(blastScene), 0);
for (const asset of [car, secondCar, ...pooled]) {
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
assert.equal(calls(scene), 8);
assert.equal(road.dashMesh.count, 2 * WORLD.dashCount);
assert.equal(road.postMesh.count, 2 * WORLD.postCount);
const roadside = road.roadside.meshes;
assert.equal(roadside.length, 3);
assert(roadside.every((mesh) => mesh.isInstancedMesh && mesh.count === 3));
const roadsideGeometries = roadside.map((mesh) => mesh.geometry);
const before = roadside[0].instanceMatrix.array.slice();
road.applyTheme(sampleDayCycle(75));
const offset = road.asphaltTexture.offset.y;
road.update(30);
assert.notEqual(road.asphaltTexture.offset.y, offset);
assert.notDeepEqual(roadside[0].instanceMatrix.array, before);
road.update(road.roadside.span + 30);
assert.equal(calls(scene), 8);
assert.deepEqual(roadside.map((mesh) => mesh.geometry), roadsideGeometries);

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

console.log('Passed car batching, independent paints, pooled ink meshes, road/roadside instancing and reusable skyline/sun buffers.');
