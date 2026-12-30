// Run after bun run build. No browser required.
import assert from 'node:assert/strict';
import { readFile, access } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { graphicsPixelRatio } from '../src/render/quality.js';
import { Input, bindActionButton } from '../src/ui/controllers/input.js';
import { loadGraphicsQuality, saveGraphicsQuality, GRAPHICS_QUALITY_KEY, loadVehicleModel, saveVehicleModel, VEHICLE_MODEL_KEY, loadTouchSteering, TOUCH_KEY } from '../src/core/storage.js';
import { TOUCH_STEERING, WORLD, touchLanePixels } from '../src/core/config.js';
import { DriftSteering } from '../src/game/steering.js';
import { registerOffline, setupInstall } from '../src/ui/controllers/install.js';
import { createUiState } from '../src/stores/ui.js';
import { HudEffects } from '../src/ui/controllers/effects.js';

const root = fileURLToPath(new URL('../dist/', import.meta.url));
const ui = createUiState();
let updates = 0;
const unsubscribe = ui.race.subscribe(() => updates++);
ui.race.patch({ score: 0 });
assert.equal(updates, 1);
ui.race.patch({ score: 50, ammo: 2 });
assert.equal(updates, 2);
ui.race.patch({ score: 50, ammo: 2 });
assert.equal(updates, 2);
ui.race.reset();
assert.equal(ui.race.value.score, 0);
unsubscribe();

// Effects are bounded and cleared with their timers at the start of a new run.
const effects = new HudEffects(ui.effects);
effects.coinPop(10);
effects.coinPop(20);
assert.equal(ui.effects.value.pops.length, 1);
assert.equal(ui.effects.value.pops[0].text, '+30');
for (let i = 0; i < 20; i += 1) {
  effects.burst('boost');
  effects.scorePop(String(i), 'gold');
  effects.toast(String(i), 'teal');
}
assert.equal(ui.effects.value.sparks.length, 70);
assert.equal(ui.effects.value.pops.length, 5);
assert.equal(effects.toastQueue.length, 3);
effects.showCoach(100);
effects.reset();
assert.equal(ui.effects.value.sparks.length, 0);
assert.equal(ui.effects.value.pops.length, 0);
assert.equal(ui.effects.value.toast, null);
assert.equal(ui.effects.value.coach, 0);
assert.equal(effects.timers.size, 0);
assert.equal(graphicsPixelRatio('performance', 3), 1.5);
assert.equal(graphicsPixelRatio('balanced', 3), 2);
assert.equal(graphicsPixelRatio('high', 3.5), 3);
assert.equal(graphicsPixelRatio('high', 1), 1);
assert.equal(graphicsPixelRatio('bad-value', 3), 2);

const storage = new Map();
globalThis.window = { localStorage: { getItem: (key) => storage.get(key) ?? null, setItem: (key, value) => storage.set(key, value) }, addEventListener() {} };
assert.equal(loadVehicleModel(), 'buggy');
for (const model of ['quad', 'bike', 'buggy']) {
  saveVehicleModel(model);
  assert.equal(loadVehicleModel(), model);
}
saveVehicleModel('invalid');
assert.equal(loadVehicleModel(), 'buggy');
storage.set(VEHICLE_MODEL_KEY, 'invalid');
assert.equal(loadVehicleModel(), 'buggy');
assert.equal(loadGraphicsQuality(), 'balanced');
for (const preset of ['performance', 'balanced', 'high']) {
  saveGraphicsQuality(preset);
  assert.equal(loadGraphicsQuality(), preset);
}
saveGraphicsQuality('invalid');
assert.equal(loadGraphicsQuality(), 'high');
storage.set(GRAPHICS_QUALITY_KEY, 'invalid');
assert.equal(loadGraphicsQuality(), 'balanced');
globalThis.document = { addEventListener() {}, hidden: false };
globalThis.Element = class {};
const stage = { clientWidth: 360, addEventListener() {}, setPointerCapture() {}, releasePointerCapture() {}, hasPointerCapture: () => false };
let playing = true;
let steer = 0;
let boost = 0;
const motion = new DriftSteering();
const input = new Input(stage, {
  canPlay: () => playing,
  steer: (value) => { steer = value; motion.setInput(value); },
  moveTouch: (delta) => motion.moveTouch(delta),
  cancelTouch: () => motion.cancelTouch(),
  boost: () => { boost += 1; },
}, ui.shell);
ui.shell.patch({ state: 'playing', overlay: 'none' });
const pointer = (id, x, y) => ({ pointerId: id, clientX: x, clientY: y, pointerType: 'touch', target: {} });
const advance = (frames = 36) => { for (let i = 0; i < frames; i += 1) motion.update(1 / 60); };
const drag = (preset, pixels) => {
  motion.reset();
  input.setTouchSteering(preset);
  input.onPointerDown(pointer(1, 100, 200));
  input.onPointerMove(pointer(1, 100 + pixels, 200));
  input.onPointerUp(pointer(1, 100 + pixels, 200));
  advance();
  return motion.x;
};
assert.equal(input.touchSteering, 'balanced');
const gentle = drag('gentle', 25);
const balanced = drag('balanced', 25);
const quick = drag('quick', 25);
assert(gentle < balanced && balanced < quick);
assert.equal(storage.get(TOUCH_KEY), 'quick');
const rapid = drag('rapid', 25);
assert(quick < rapid);
assert.equal(storage.get(TOUCH_KEY), 'rapid');
input.setTouchSteering('invalid');
assert.equal(input.touchSteering, 'rapid');
for (const [old, expected] of [['0.5', 'gentle'], ['1', 'balanced'], ['1.5', 'balanced'], ['1.9', 'quick'], ['2.5', 'rapid'], ['oops', 'balanced']]) {
  storage.set(TOUCH_KEY, old);
  assert.equal(loadTouchSteering(), expected);
}
for (const width of [320, 390, 430, 650]) {
  stage.clientWidth = width;
  for (const preset of Object.keys(TOUCH_STEERING)) {
    const position = drag(preset, touchLanePixels(width, preset));
    assert(Math.abs(position - WORLD.laneStep) < 0.02, 'Configured touch presets and actual steering use the same drag distance');
  }
}
stage.clientWidth = 360;
motion.reset();
input.setTouchSteering('balanced');
input.onPointerDown(pointer(1, 100, 200));
input.onPointerMove(pointer(1, 145, 200));
advance();
const stationary = motion.x;
advance(60);
assert.equal(motion.x, stationary, 'Holding the thumb still never drifts across the road');
input.onPointerMove(pointer(1, 125, 200));
advance();
assert(motion.x < stationary, 'A reversal reacts immediately without crossing the original press');
input.onPointerMove(pointer(1, 260, 200));
advance();
assert.equal(motion.x, WORLD.carMaxX);
input.onPointerMove(pointer(1, 250, 200));
advance();
assert(motion.x < WORLD.carMaxX, 'Reversing from the shoulder reacts immediately');
input.onPointerCancel(pointer(1, 250, 200));
motion.reset();
input.onPointerDown(pointer(2, 100, 200));
input.onPointerDown(pointer(3, 300, 400));
input.onPointerMove(pointer(3, 320, 400));
assert.equal(input.pointer.id, 2);
assert.equal(motion.touchTarget, null);
input.onPointerCancel(pointer(2, 100, 200));
input.onPointerDown(pointer(4, 120, 200));
input.onPointerMove(pointer(4, 120, 130));
assert.equal(boost, 1);
assert.equal(motion.touchTarget, null);
input.onPointerMove(pointer(4, 155, 130));
assert(motion.touchTarget > 0, 'Steering is available after a boost swipe');
input.onBlur();
assert.equal(motion.touchTarget, null);
input.onPointerDown(pointer(5, 100, 200));
input.onPointerMove(pointer(5, 160, 200));
playing = false;
ui.shell.patch({ state: 'paused', overlay: 'pause' });
assert.equal(input.pointer, null);
assert.equal(motion.touchTarget, null);
playing = true;
ui.shell.patch({ state: 'playing', overlay: 'none' });
input.onPointerDown({ ...pointer(9, 100, 200), pointerType: 'mouse', button: 0 });
input.onPointerMove({ ...pointer(9, 120, 200), pointerType: 'mouse' });
assert(steer > 0 && steer < 1);
assert.equal(motion.touchTarget, null);
input.onPointerCancel({ ...pointer(9, 120, 200), pointerType: 'mouse' });
assert.equal(steer, 0);

const handlers = {};
const button = { addEventListener: (name, handler) => { handlers[name] = handler; }, blur() {} };
let shots = 0;
bindActionButton(button, () => { shots += 1; }, true);
handlers.pointerdown({ pointerType: 'touch', button: 0, preventDefault() {} });
assert.equal(shots, 1);
handlers.pointerup({ pointerType: 'touch' });
handlers.click({ currentTarget: button, pointerType: 'touch', detail: 1 });
assert.equal(shots, 1, 'Synthetic click must not fire twice');
handlers.click({ currentTarget: button, detail: 0 });
handlers.click({ currentTarget: button, pointerType: 'mouse', detail: 1 });
assert.equal(shots, 3, 'Keyboard and mouse clicks must still work');

const installHandlers = {};
let registered = null;
let prompted = false;
window.matchMedia = () => ({ matches: false });
window.isSecureContext = true;
window.addEventListener = (name, fn) => { installHandlers[name] = fn; };
document.readyState = 'complete';
Object.defineProperty(globalThis, 'navigator', {
  configurable: true,
  value: { serviceWorker: { register: async (url) => { registered = url; return { active: {} }; }, ready: Promise.resolve({}) } },
});
const install = setupInstall(ui.install);
assert(!ui.install.value.visible);
installHandlers.beforeinstallprompt({ preventDefault() {}, prompt: async () => { prompted = true; }, userChoice: Promise.resolve({ outcome: 'accepted' }) });
assert(ui.install.value.visible);
await install();
assert(prompted);
installHandlers.appinstalled();
assert(!ui.install.value.visible);
Object.defineProperty(navigator, 'userAgent', { value: 'iPhone Safari', configurable: true });
const installIos = setupInstall(ui.install);
assert(ui.install.value.visible);
await installIos();
assert(ui.install.value.help.includes('Add to Home Screen'));
registerOffline(ui.install);
await new Promise((resolve) => setTimeout(resolve, 0));
assert.equal(registered, './sw.js');

const manifest = JSON.parse(await readFile(join(root, 'manifest.webmanifest'), 'utf8'));
assert.equal(manifest.display, 'standalone');
assert.equal(manifest.scope, './');
for (const icon of manifest.icons) {
  const image = await readFile(join(root, icon.src));
  assert.equal(`${image.readUInt32BE(16)}x${image.readUInt32BE(20)}`, icon.sizes);
}

const workerHandlers = {};
const cacheMap = new Map();
const scope = 'https://example.test/lane-dash/';
globalThis.self = { registration: { scope }, location: { origin: 'https://example.test' }, addEventListener: (name, handler) => { workerHandlers[name] = handler; } };
globalThis.caches = {
  async open(name) {
    if (!cacheMap.has(name)) cacheMap.set(name, new Map());
    const cache = cacheMap.get(name);
    return {
      async addAll(requests) {
        for (const request of requests) {
          const path = new URL(request.url).pathname.slice('/lane-dash/'.length);
          await access(join(root, path));
          cache.set(request.url, new Response(path));
        }
      },
      async match(key) { return cache.get(key); },
    };
  },
  keys: async () => [...cacheMap.keys()],
  delete: async (key) => cacheMap.delete(key),
};
await import('../dist/sw.js');
let promise;
workerHandlers.install({ waitUntil: (value) => { promise = value; } });
await promise;
const cacheName = [...cacheMap.keys()][0];
assert(cacheMap.get(cacheName).size >= 20);
cacheMap.set('unrelated-cache', new Map());
cacheMap.set(`lane-dash:${scope}:old`, new Map());
workerHandlers.activate({ waitUntil: (value) => { promise = value; } });
await promise;
assert(cacheMap.has('unrelated-cache'));
assert(!cacheMap.has(`lane-dash:${scope}:old`));
globalThis.fetch = () => { throw new Error('Network unavailable'); };
async function offline(url, mode = 'cors') {
  let response;
  workerHandlers.fetch({ request: { url, mode, method: 'GET' }, respondWith: (value) => { response = value; } });
  assert(response);
  return (await response).text();
}
assert.equal(await offline(`${scope}?autostart=1`, 'navigate'), 'index.html');
const entry = (await readFile(join(root, 'index.html'), 'utf8')).match(/<script type="module"[^>]*src="\.\/([^"]+)"/)[1];
assert.equal(await offline(`${scope}${entry}`), entry);
const { readdir } = await import('node:fs/promises');
for (const file of await readdir(root, { recursive: true, withFileTypes: true })) {
  if (!file.isFile() || file.name === 'sw.js' || file.name.endsWith('.map')) continue;
  const { relative } = await import('node:path');
  const path = relative(root, join(file.parentPath || file.path, file.name)).replaceAll('\\', '/');
  assert(cacheMap.get(cacheName).has(new URL(path, scope).href), `Offline cache missing ${path}`);
}
let intercepted = false;
workerHandlers.fetch({ request: { url: 'https://elsewhere.test/file', method: 'GET' }, respondWith: () => { intercepted = true; } });
assert(!intercepted);
console.log(`Passed Svelte stores, bounded effects, input, touch action deduplication, graphics presets, icon dimensions, offline navigation and ${cacheMap.get(cacheName).size} cached assets.`);
