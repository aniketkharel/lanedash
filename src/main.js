import { mount, flushSync } from 'svelte';
import App from './ui/App.svelte';
import { createUiState } from './stores/ui.js';
import { Sfx } from './audio/sfx.js';
import { GRAPHICS_QUALITY, VEHICLE_MODELS, horizonForAspect } from './core/config.js';
import { loadGraphicsQuality, saveGraphicsQuality, loadVehicleModel, saveVehicleModel } from './core/storage.js';
import { graphicsPixelRatio } from './render/quality.js';
import { Game } from './game/game.js';
import { Backdrop } from './render/backdrop.js';
import { GameScene } from './render/scene.js';
import { Hud } from './ui/controllers/hud.js';
import { Input } from './ui/controllers/input.js';
import { Menus } from './ui/controllers/menus.js';
import { applyOfflineUpdate, registerOffline, setupInstall } from './ui/controllers/install.js';
import { shareResult } from './ui/controllers/share.js';

function init(ui, actions) {
  const stage = document.getElementById('stage');
  const skyCanvas = document.getElementById('sky');
  const gameCanvas = document.getElementById('game');

  const hud = new Hud(ui);
  const backdrop = new Backdrop(skyCanvas);
  const sfx = new Sfx();
  window.setTimeout(() => sfx.preload(), 350);

  let graphicsQuality = loadGraphicsQuality();
  ui.settings.patch({ graphicsQuality });
  let scene;
  try {
    scene = new GameScene(gameCanvas, document.getElementById("enemyMarkers"), { mobile: window.matchMedia('(pointer: coarse)').matches, graphicsQuality });
  } catch (error) {
    console.error(error);
    ui.shell.patch({ fatal: 'WebGL could not start in this browser. Try enabling hardware acceleration or opening Scattershift in Chrome, Edge, Firefox or Safari.' });
    window.dismissBootSplash?.();
    return;
  }

  const requestedVehicle = new URLSearchParams(window.location.search).get('vehicle');
  const vehicleModel = Object.hasOwn(VEHICLE_MODELS, requestedVehicle) ? requestedVehicle : loadVehicleModel();
  ui.settings.patch({ vehicleModel });
  const game = new Game({ scene, hud, sfx, backdrop, vehicleModel });
  const menus = new Menus(stage, game, ui);
  actions.install = setupInstall(ui.install);
  window.__laneDash = game;

  let resizePending = false;
  let lastSize = '';
  const resize = () => {
    resizePending = false;
    const rect = stage.getBoundingClientRect();
    const w = Math.max(1, Math.round(rect.width));
    const h = Math.max(1, Math.round(rect.height));
    stage.style.setProperty('--u', `${w / 100}px`);
    const dpr = graphicsPixelRatio(graphicsQuality, window.devicePixelRatio || 1);
    const size = `${w}/${h}/${dpr}`;
    if (size === lastSize) return;
    lastSize = size;
    const horizon = horizonForAspect(w / h);
    backdrop.resize(w, h, dpr, horizon);
    scene.resize(w, h, dpr, horizon);
  };
  const scheduleResize = () => {
    if (resizePending) return;
    resizePending = true;
    requestAnimationFrame(resize);
  };

  if (typeof ResizeObserver !== 'undefined') {
    new ResizeObserver(scheduleResize).observe(stage);
  }
  window.addEventListener('resize', scheduleResize);
  window.visualViewport?.addEventListener('resize', scheduleResize);
  resize();

  const input = new Input(stage, {
    menuKey: (event) => menus.handleKeyDown(event),
    canPlay: () => game.state === 'playing',
    steer: (value) => game.setSteer(value),
    moveTouch: (delta) => game.moveTouch(delta),
    cancelTouch: () => game.cancelTouch(),
    boost: () => game.handleBoost(),
    fire: () => game.fireRound(),
    upgrade: () => game.openDraft(),
    enter: () => game.handleEnter(),
    restart: () => game.handleRestart(),
    pause: () => game.handlePause(),
    mute: () => menus.toggleMute(),
  }, ui.shell);
  const onOrientationChange = () => {
    input.onBlur();
    game.pause('interruption');
    scheduleResize();
  };
  if (window.screen?.orientation?.addEventListener) window.screen.orientation.addEventListener('change', onOrientationChange);
  else window.addEventListener('orientationchange', onOrientationChange);

  menus.attachInput(input);
  ui.settings.patch({ steering: input.touchSteering, bindings: input.bindings });
  Object.assign(actions, {
    start: () => game.startRun(),
    heist: () => game.startHeistRun(),
    restart: () => game.restartCurrent(),
    resume: () => game.resume(),
    upgrade: () => game.openDraft(),
    deferUpgrade: () => game.deferUpgrade(),
    open: screen => menus.open(screen),
    back: () => menus.back(),
    home: () => menus.home(),
    daily: () => game.startDailyRun(),
    endless: () => game.startEndlessRun(),
    weekly: () => game.startWeeklyRun(),
    contract: () => game.cycleContract(),
    mutator: () => menus.cycleMutator(),
    volume: value => menus.setVolume(value),
    music: value => menus.setMusicVolume(value),
    effects: value => menus.setEffectsVolume(value),
    mute: () => menus.toggleMute(),
    haptics: () => menus.toggleHaptics(),
    autoFire: () => menus.toggleAutoFire(),
    reducedMotion: () => menus.toggleReducedMotion(),
    colorblind: () => menus.toggleColorblind(),
    vehicleModel: model => {
      if (!Object.hasOwn(VEHICLE_MODELS, model) || !game.setVehicleModel(model)) return;
      menus.uiSound('uiSelect');
      saveVehicleModel(model);
      ui.settings.patch({ vehicleModel: model });
    },
    graphicsQuality: preset => {
      if (!Object.hasOwn(GRAPHICS_QUALITY, preset) || preset === graphicsQuality) return;
      menus.uiSound('uiSelect');
      graphicsQuality = preset;
      scene.setGraphicsQuality(preset);
      saveGraphicsQuality(preset);
      ui.settings.patch({ graphicsQuality });
      resize();
    },
    leftHanded: () => menus.toggleLeftHanded(),
    bind: (action, code) => menus.bind(action, code),
    updateApp: () => applyOfflineUpdate(),
    share: () => shareResult(ui.result.value),
    vehicle: id => menus.selectVehicle(id),
    paint: id => menus.selectPaint(id),
    weapon: id => menus.selectWeapon(id),
    gear: id => menus.selectEquipment(id),
    steering: preset => {
      input.setTouchSteering(preset);
      ui.settings.patch({ steering: input.touchSteering });
    },
    pause: () => game.pause(),
    boost: () => {
      if (game.state === 'playing') {
        sfx.unlock();
        game.activateBoost();
      }
    },
    fire: () => {
      if (game.state === 'playing') {
        sfx.unlock();
        game.fireRound();
      }
    },
  });

  stage.addEventListener('contextmenu', (event) => {
    if (game.state === 'playing') event.preventDefault();
  });

  const params = new URLSearchParams(window.location.search);
  if (params.get('autostart') === '1') game.startRun();

  game.start();
  requestAnimationFrame(() => window.dismissBootSplash?.());
}

const ui = createUiState();
const actions = {};
mount(App, { target: document.getElementById("app"), props: { ui, actions } });
flushSync();
init(ui, actions);
if (import.meta.env.PROD) registerOffline(ui.install);
