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
const context = () => new Proxy({ createRadialGradient: gradient, createLinearGradient: gradient, measureText: text => ({ width: text.length * 11 }), drawImage: () => { blits += 1; } }, {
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
const { createCar, setCarPaint, setCarMasteryTrim, updateBoostExhaust, createBarrierAssets, createBarrierInstance, setBarrierVariant, createCoinAssets, createCoinInstance, CoinBatch, createNitroAssets, createNitroInstance, createAmmoAssets, createAmmoInstance, createRampAssets } = await import('../src/render/models/index.js');
const { ChainBlast } = await import('../src/render/chainBlast.js');
const { GameScene } = await import('../src/render/scene.js');
const { EnemyMarkers } = await import('../src/render/enemyMarkers.js');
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
const quad = createCar('quad');
assert.equal(quad.userData.model, 'quad');
assert.equal(calls(quad), calls(car));
assert.equal(quad.userData.wheels.length, 4);
assert.equal(quad.userData.exhaust.position.z, quad.userData.rig.exhaust.z);
assert.equal(quad.userData.exhaust.position.y, quad.userData.rig.exhaust.y);
assert.notEqual(quad.userData.paintGeometry.attributes.position, car.userData.paintGeometry.attributes.position);
setCarPaint(quad, CAR_PAINTS.coral);
updateBoostExhaust(quad, 1, 0.1);
assert(quad.userData.exhaust.visible);
updateBoostExhaust(quad, 0);
const bike = createCar('bike');
assert.equal(bike.userData.wheels.length, 2);
assert(calls(bike) < calls(car));
assert(bike.userData.collisionHalfWidth < quad.userData.collisionHalfWidth);
assert.equal(bike.userData.exhaust.position.z, bike.userData.rig.exhaust.z);
assert.notEqual(bike.userData.exhaust.geometry, quad.userData.exhaust.geometry);
setCarPaint(bike, CAR_PAINTS.coral);
const nearbyBarrier = { x: 0.9, z: 0, halfWidth: 0.25, halfDepth: 0.5 };
assert(barrierOverlapsCar(nearbyBarrier, 0, quad.userData.collisionHalfWidth));
assert(!barrierOverlapsCar(nearbyBarrier, 0, bike.userData.collisionHalfWidth));
assert(barrierOverlapsCar(nearbyBarrier, 0.9, bike.userData.collisionHalfWidth));
const beforeTrim = calls(bike);
setCarMasteryTrim(bike, true);
assert.equal(calls(bike), beforeTrim + 1);
const trim = bike.userData.masteryTrim;
setCarMasteryTrim(bike, false);
assert.equal(calls(bike), beforeTrim);
setCarMasteryTrim(bike, true);
assert.equal(bike.userData.masteryTrim, trim);
setCarPaint(secondCar, CAR_PAINTS.coral);
// Body batch + ink, plate, shadow, underglow, and four shared wheel batches with ink.
assert.equal(calls(car), 13);
assert.equal(calls(secondCar), 13);
assert.equal(car.userData.wheels.length, 4);
assert.equal(car.userData.wheels.filter((wheel) => wheel.front).length, 2);
assert.equal(car.userData.wheels[0].spin.children[0].geometry, car.userData.wheels[3].spin.children[0].geometry);
assert.equal(car.userData.exhaust.geometry, secondCar.userData.exhaust.geometry);
assert.equal(car.userData.exhaust.material.map, secondCar.userData.exhaust.material.map);
updateBoostExhaust(car, 1, 0.1);
assert.equal(calls(car), 14);
assert(car.userData.exhaust.visible);
assert(!secondCar.userData.exhaust.visible);
assert.equal(car.userData.exhaust.geometry.index.count, 12);
updateBoostExhaust(car, 0);
assert.equal(calls(car), 13);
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

const mobileCoinAssets = createCoinAssets();
const mobileCoins = Array.from({ length: WORLD.coinPool }, (_, i) => {
  const root = createCoinInstance(mobileCoinAssets, true);
  root.position.set(0, 0.5, -i * 3);
  return { root, active: true, z: -i * 3 };
});
const coinScene = new THREE.Scene();
const coinBatch = new CoinBatch(mobileCoinAssets, mobileCoins, coinScene);
coinBatch.update();
assert.equal(coinBatch.mesh.count, WORLD.coinPool);
assert.equal(calls(coinScene), 1);
assert(!mobileCoins[WORLD.coinPool - 1].root.userData.ink.visible);
mobileCoins[0].active = false;
coinBatch.update();
assert.equal(coinBatch.mesh.count, WORLD.coinPool - 1);
const firstCoinMatrix = new THREE.Matrix4();
coinBatch.mesh.getMatrixAt(0, firstCoinMatrix);
assert.equal(firstCoinMatrix.elements[14], -3);

const barrierAssets = createBarrierAssets();
playerGeometry.computeBoundingBox();
const carBounds = playerGeometry.boundingBox.clone();
for (const wheel of car.userData.wheels) {
  const geometry = wheel.spin.children[0].geometry;
  geometry.computeBoundingBox();
  carBounds.union(geometry.boundingBox.clone().translate(wheel.steer.position));
}
const renderedCarHeight = (carBounds.max.y - carBounds.min.y) * WORLD.carScale;
const renderedCarWidth = (carBounds.max.x - carBounds.min.x) * WORLD.carScale;
assert(renderedCarWidth >= WORLD.laneStep * 0.48 && renderedCarWidth <= WORLD.laneStep * 0.56, 'Buggy should occupy roughly half a lane');
assert(renderedCarWidth / 2 <= WORLD.carCollisionHalfWidth + 0.12, 'Exposed tyres must stay close to the collision envelope');
assert(carBounds.min.z * WORLD.carScale >= WORLD.carFrontZ - 0.12);
assert(carBounds.max.z * WORLD.carScale <= WORLD.carRearZ + 0.18);
assert.deepEqual(WORLD.laneDividers, [-WORLD.laneStep / 2, WORLD.laneStep / 2]);
assert.equal(WORLD.edgeLineX, WORLD.laneStep * 1.5);
assert(WORLD.carMaxX + renderedCarWidth / 2 < WORLD.edgeLineX, 'The outer steering limit must leave room for the tyres');
const rampGeometry = createRampAssets().geometry;
rampGeometry.computeBoundingBox();
assert(Math.abs(rampGeometry.boundingBox.max.x - rampGeometry.boundingBox.min.x - WORLD.rampWidth) < 0.001);
assert(WORLD.laneRampWidth < WORLD.laneStep);
for (const variant of Object.values(barrierAssets.variants)) {
  const bounds = variant.geometry.boundingBox;
  const rule = OBSTACLES[variant.type];
  assert(Math.abs(bounds.max.y - bounds.min.y - rule.height) < 0.001);
  assert(Math.abs(bounds.min.y) < 0.001);
  assert(Math.abs(bounds.min.x + bounds.max.x) < 0.001);
  assert(Math.abs(bounds.min.z + bounds.max.z) < 0.001);
  assert(Math.abs(variant.halfWidth * 2 - rule.width) < 0.001);
  assert(Math.abs(variant.halfDepth * 2 - rule.depth) < 0.001);
  if (['gacha', 'beatbot', 'pursuer', 'truck', 'bomber', 'boss', 'weaver', 'seeker', 'sniper', 'ravager', 'harbinger'].includes(variant.type)) {
    assert(rule.width < WORLD.laneStep);
    assert(rule.height <= renderedCarHeight * 1.8);
    if (variant.type === 'beatbot') assert(rule.depth < (carBounds.max.z - carBounds.min.z) * WORLD.carScale * 0.75);
    else assert(rule.depth >= (carBounds.max.z - carBounds.min.z) * WORLD.carScale * 0.9, 'Enemy cars must have comparable proportions');
  } else {
    assert(rule.height < renderedCarHeight);
  }
  for (const lane of [0, 2]) {
    const barrier = { x: WORLD.lanes[lane], z: 0, halfWidth: variant.halfWidth, halfDepth: variant.halfDepth };
    assert(!barrierOverlapsCar(barrier, Math.sign(barrier.x) * 0.9), 'Middle lane must have generous steering tolerance');
    assert(barrierOverlapsCar(barrier, barrier.x));
  }
}

// Exercise the actual camera projection without needing a WebGL context.
const cameraScene = Object.create(GameScene.prototype);
Object.assign(cameraScene, {
  renderer: { setPixelRatio: noop, setSize: noop },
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
  assert(right.left - left.left > 87 && right.left - left.left < 92);
  const bumper = cameraScene.projectPoint(0, 0, WORLD.carRearZ);
  assert(bumper.top >= 73 && bumper.top <= 80);
  const side = cameraScene.projectPoint(WORLD.carMaxX + renderedCarWidth / 2, 0.6, 0);
  assert(side.left < 95);
  const rearWheelZ = 1.39 * WORLD.carScale;
  const playerLeft = cameraScene.projectPoint(-renderedCarWidth / 2, 0.42 * WORLD.carScale, rearWheelZ);
  const playerRight = cameraScene.projectPoint(renderedCarWidth / 2, 0.42 * WORLD.carScale, rearWheelZ);
  assert(playerRight.left - playerLeft.left > 14 && playerRight.left - playerLeft.left < 18, 'The car stays readable while leaving room in the lane');
}

// Hostile markers use pre-rendered badges, prioritise the closest enemies
// and skip scenery/defeated enemies without adding Three.js meshes.
{
const markerCanvas = document.createElement('canvas');
const markers = new EnemyMarkers(markerCanvas);
markers.resize(390, 844, 1);
cameraScene.resize(390, 844, 1);
cameraScene.positionCamera();
cameraScene.camera.updateMatrixWorld();
const enemy = (type, x, z, extra = {}) => ({ type, x, z, active: true, health: 2, ...extra });
const initialMarkerCanvases = canvases;
const initialBlits = blits;
markers.draw(cameraScene.camera, [
  enemy('cone', 0, -5),
  enemy('pursuer', -3.2, -10),
  enemy('truck', 3.2, -14),
  enemy('bomber', 0, -20),
  enemy('sniper', 0, -30),
  enemy('boss', 0, -9, { hit: true }),
]);
assert(markers.previousCount > 0 && markers.previousCount <= 3);
assert.equal(markers.targets[0].type, 'pursuer');
assert.equal(markers.targets[1].type, 'truck');
assert.equal(markers.targets[2].type, 'bomber');
assert(blits - initialBlits <= 3);
markers.draw(cameraScene.camera, []);
assert.equal(markers.previousCount, 0);
assert.equal(canvases, initialMarkerCanvases);
}

const pooled = [
  createBarrierInstance(barrierAssets),
  createCoinInstance(createCoinAssets()),
  createNitroInstance(createNitroAssets()),
  createAmmoInstance(createAmmoAssets()),
];
assert.deepEqual(pooled.map(calls), [3, 2, 4, 4]);
for (const kind of ['cargo', 'tyre', 'fuel', 'pursuer', 'truck', 'bomber', 'boss', 'weaver', 'seeker', 'sniper', 'ravager', 'harbinger', 'debris']) {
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
  assert.equal(edges.length, asset === car || asset === secondCar ? 5 : 1);
  for (const { geometry, material } of edges) {
    assert.equal(geometry.attributes.position.count, geometry.attributes.inkOther.count);
    assert.equal(geometry.index.count / 6, geometry.attributes.position.count / 4);
    const shader = { uniforms: {}, vertexShader: THREE.ShaderLib.basic.vertexShader };
    material.onBeforeCompile(shader);
    assert(shader.vertexShader.includes('inkViewport'));
    assert(shader.vertexShader.includes('perpendicular'));
  }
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
const daylight = sampleDayCycle(75);
assert.equal(daylight.sky1, 0x1d5fc9);
assert.equal(daylight.groundColor, 0x487e79);
for (const time of [0, 37.5, 75, 112.5, 149]) {
  const theme = sampleDayCycle(time);
  assert.equal(theme.sunStripes, 0);
  assert((theme.sky1 & 255) > ((theme.sky1 >> 16) & 255), 'Every phase keeps a blue sky base');
  assert(((theme.groundColor >> 8) & 255) >= (theme.groundColor & 255), 'The ground stays in the jade palette');
}
road.applyTheme(sampleDayCycle(0));
const nightPosts = road.postMesh.instanceColor.array.slice();
road.applyTheme(sampleDayCycle(75));
assert.notDeepEqual(road.postMesh.instanceColor.array, nightPosts, 'Night reflectors use their own muted colours');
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
