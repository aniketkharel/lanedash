// Run with bun scripts/check-mobile.mjs. No browser or extra packages required.
import assert from 'node:assert/strict';
import { readFile, access } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { AdaptiveQuality } from '../src/render/quality.js';
import { Input, bindActionButton } from '../src/ui/input.js';
import { loadTouchSensitivity, TOUCH_KEY } from '../src/core/storage.js';
import { registerOffline, setupInstall } from '../src/ui/install.js';

const root = fileURLToPath(new URL('../', import.meta.url));
const quality = new AdaptiveQuality();
for (let i = 0; i < 300; i += 1) quality.sample(1 / 30);
assert.equal(quality.scale, 0.5);
for (let i = 0; i < 3600; i += 1) quality.sample(1 / 60);
assert.equal(quality.scale, 1);
for (let i = 0; i < 100; i += 1) quality.sample(0);
assert.equal(quality.scale, 1);

const storage = new Map();
const listeners = {};
globalThis.window = { localStorage: { getItem: (key) => storage.get(key) ?? null, setItem: (key, value) => storage.set(key, value) }, addEventListener() {} };
globalThis.document = { addEventListener() {}, hidden: false };
globalThis.Element = class {};
globalThis.MutationObserver = class {
  constructor(callback) { listeners.mutation = callback; }
  observe() {}
};
const stage = { clientWidth: 360, addEventListener() {}, setPointerCapture() {}, releasePointerCapture() {}, hasPointerCapture: () => false };
let playing = true;
let steer = 0;
let boost = 0;
const input = new Input(stage, { canPlay: () => playing, steer: (value) => { steer = value; }, boost: () => { boost += 1; } });
const pointer = (id, x, y) => ({ pointerId: id, clientX: x, clientY: y, pointerType: 'touch', target: {} });
input.onPointerDown(pointer(1, 100, 200));
input.onPointerMove(pointer(1, 120, 200));
const normal = steer;
assert(normal > 0 && normal < 1);
input.setSensitivity(1.5);
input.onPointerMove(pointer(1, 120, 200));
const at150 = steer;
assert(at150 > normal);
assert.equal(storage.get('laneDash.touchSensitivity'), '1.5');
input.setSensitivity(2.5);
assert.equal(input.sensitivity, 2.5);
input.onPointerMove(pointer(1, 120, 200));
const at250 = steer;
assert(at250 > at150, '250% touch sensitivity should steer faster than 150%');
assert.equal(storage.get('laneDash.touchSensitivity'), '2.5');
input.setSensitivity(9);
assert.equal(input.sensitivity, 2.5, 'touch sensitivity is clamped to 250%');
input.onPointerCancel(pointer(1, 120, 200));
input.onPointerDown({ ...pointer(9, 100, 200), pointerType: 'mouse', button: 0 });
input.onPointerMove({ ...pointer(9, 120, 200), pointerType: 'mouse' });
assert(Math.abs(steer - at150) < 0.01, 'mouse drag keeps the 150% ceiling; higher values are phone/pen only');
input.onPointerCancel({ ...pointer(9, 120, 200), pointerType: 'mouse' });
storage.set(TOUCH_KEY, '9');
assert.equal(loadTouchSensitivity(), 2.5);
storage.set(TOUCH_KEY, 'oops');
assert.equal(loadTouchSensitivity(), 1);
storage.set(TOUCH_KEY, '2.5');
input.onPointerDown(pointer(1, 100, 200));
input.onPointerDown(pointer(2, 300, 400));
input.onPointerMove(pointer(2, 320, 400));
assert.equal(input.pointer.id, 1);
input.onPointerCancel(pointer(1, 120, 200));
assert.equal(steer, 0);
input.onPointerDown(pointer(3, 120, 200));
input.onPointerMove(pointer(3, 120, 130));
assert.equal(boost, 1);
assert.equal(steer, 0);
input.onBlur();
input.onPointerDown(pointer(4, 100, 200));
input.onPointerMove(pointer(4, 160, 200));
playing = false;
listeners.mutation();
assert.equal(steer, 0);
assert.equal(input.pointer, null);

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
const titleHandlers = {};
const appButton = { hidden: false, addEventListener: (name, fn) => { installHandlers[name] = fn; } };
const installHelp = { hidden: true, textContent: '' };
const titleButton = { hidden: true, addEventListener: (name, fn) => { titleHandlers[name] = fn; } };
const titleHelp = { hidden: true, textContent: '' };
const offlineStatus = { hidden: true, textContent: '' };
let registered = null;
let prompted = false;
window.matchMedia = () => ({ matches: false });
window.isSecureContext = true;
window.addEventListener = (name, fn) => { installHandlers[name] = fn; };
document.readyState = 'complete';
document.getElementById = (id) => ({ installApp: appButton, installHelp, installTitle: titleButton, installTitleHelp: titleHelp, offlineStatus })[id];
Object.defineProperty(globalThis, 'navigator', {
  configurable: true,
  value: { serviceWorker: { register: async (url) => { registered = url; return { active: {} }; }, ready: Promise.resolve({}) } },
});
setupInstall();
assert(titleButton.hidden);
await installHandlers.click();
assert(installHelp.textContent.includes('Add to Home Screen'));
installHandlers.beforeinstallprompt({ preventDefault() {}, prompt: async () => { prompted = true; }, userChoice: Promise.resolve({ outcome: 'accepted' }) });
assert(!titleButton.hidden);
await titleHandlers.click();
assert(prompted);
installHandlers.appinstalled();
assert(appButton.hidden);
assert(titleButton.hidden);
Object.defineProperty(navigator, 'userAgent', { value: 'iPhone Safari', configurable: true });
setupInstall();
assert(!titleButton.hidden);
await titleHandlers.click();
assert(titleHelp.textContent.includes('Add to Home Screen'));
assert(!titleHelp.hidden);
registerOffline();
await new Promise((resolve) => setTimeout(resolve, 0));
assert.equal(registered, './sw.js');
assert.equal(offlineStatus.textContent, 'Offline play ready');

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
await import('../sw.js');
let promise;
workerHandlers.install({ waitUntil: (value) => { promise = value; } });
await promise;
const cacheName = [...cacheMap.keys()][0];
assert(cacheMap.get(cacheName).size >= 60);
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
assert.equal(await offline(`${scope}src/game/race/session.js`), 'src/game/race/session.js');
let intercepted = false;
workerHandlers.fetch({ request: { url: 'https://elsewhere.test/file', method: 'GET' }, respondWith: () => { intercepted = true; } });
assert(!intercepted);
console.log(`Passed input, touch action deduplication, quality adaptation, icon dimensions, offline navigation and ${cacheMap.get(cacheName).size} cached assets.`);
