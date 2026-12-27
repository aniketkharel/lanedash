import { Sfx } from './audio/sfx.js';
import { VIEW, horizonForAspect } from './core/config.js';
import { Game } from './game/game.js';
import { Backdrop } from './render/backdrop.js';
import { GameScene } from './render/scene.js';
import { Hud } from './ui/hud.js';
import { bindActionButton, Input } from './ui/input.js';
import { Menus } from './ui/menus.js';
import { OnlineUI } from './net/online-ui.js';
import { registerOffline, setupInstall } from './ui/install.js';

function showFatal(message) {
  const el = document.getElementById('fatal');
  if (!el) return;
  el.hidden = false;
  el.textContent = message;
}

function init() {
  const stage = document.getElementById('stage');
  const skyCanvas = document.getElementById('sky');
  const gameCanvas = document.getElementById('game');

  const hud = new Hud();
  const backdrop = new Backdrop(skyCanvas);
  const sfx = new Sfx();

  let scene;
  try {
    scene = new GameScene(gameCanvas);
  } catch (error) {
    console.error(error);
    showFatal(
      'WebGL could not start in this browser. Try enabling hardware acceleration or opening Lane Dash in Chrome, Edge, Firefox or Safari.',
    );
    return;
  }

  const game = new Game({ scene, hud, sfx, backdrop });
  const menus = new Menus(stage, game);
  const onlineUi = new OnlineUI({ game, menus, stage });
  game.onlineUi = onlineUi;
  setupInstall();
  window.__laneDash = game;
  window.__laneDashOnline = onlineUi;

  let resizePending = false;
  let lastSize = '';
  const resize = () => {
    resizePending = false;
    const rect = stage.getBoundingClientRect();
    const w = Math.max(1, Math.round(rect.width));
    const h = Math.max(1, Math.round(rect.height));
    stage.style.setProperty('--u', `${w / 100}px`);
    const touch = window.matchMedia('(pointer: coarse)').matches;
    const dpr = Math.min(window.devicePixelRatio || 1, touch ? 1.5 : VIEW.maxDpr);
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
    boost: () => game.handleBoost(),
    fire: () => game.fireRound(),
    enter: () => game.handleEnter(),
    restart: () => game.handleRestart(),
    pause: () => game.handlePause(),
    mute: () => menus.toggleMute(),
  });
  const onOrientationChange = () => {
    input.onBlur();
    game.pause('interruption');
    scheduleResize();
  };
  if (window.screen?.orientation?.addEventListener) window.screen.orientation.addEventListener('change', onOrientationChange);
  else window.addEventListener('orientationchange', onOrientationChange);

  const sensitivity = document.getElementById('touchSensitivity');
  const sensitivityValue = document.getElementById('touchSensitivityValue');
  const syncSensitivity = () => {
    const percent = Math.round(input.sensitivity * 100);
    const min = Number(sensitivity.min) || 50;
    const max = Number(sensitivity.max) || 250;
    sensitivity.value = String(percent);
    sensitivityValue.textContent = `${percent}%`;
    sensitivity.style.setProperty('--range-fill', `${((percent - min) / (max - min)) * 100}%`);
  };
  sensitivity.addEventListener('input', () => {
    input.setSensitivity(Number(sensitivity.value) / 100);
    syncSensitivity();
  });
  syncSensitivity();

  const bindClick = (id, action, immediateTouch = false) => {
    bindActionButton(document.getElementById(id), action, immediateTouch);
  };

  bindClick('startBtn', () => game.startRun());
  bindClick('restartBtn', () => game.restartCurrent());
  bindClick('raceRestartBtn', () => game.restartCurrent());
  bindClick('resumeBtn', () => game.resume());
  bindClick('boostBtn', () => {
    if (game.state === 'playing') {
      sfx.unlock();
      game.activateBoost();
    }
  }, true);
  bindClick('fireBtn', () => {
    if (game.state === 'playing') {
      sfx.unlock();
      game.fireRound();
    }
  }, true);
  bindClick('pauseBtn', () => game.pause());
  bindClick('onlineForfeitBtn', () => game.forfeitOnline());
  bindClick('muteBtn', () => menus.toggleMute());

  stage.addEventListener('contextmenu', (event) => {
    if (game.state === 'playing') event.preventDefault();
  });

  const params = new URLSearchParams(window.location.search);
  const hasRoomInvite = Boolean(params.get('room'));
  if (hasRoomInvite) onlineUi.initFromUrl();
  else if (params.get('autostart') === '1') game.startRun();

  game.start();
}

init();
registerOffline();
