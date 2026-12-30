import { CAR_PAINTS } from '../core/config.js';
import { masteryRank, masteryTarget } from '../game/objectives.js';
import { medalForScore } from '../game/medals.js';
import { VEHICLES } from '../game/roguelite.js';

const ROOT_SCREENS = ['title', 'pause', 'over'];
const NAVIGATION = {
  ArrowUp: -1,
  ArrowLeft: -1,
  KeyW: -1,
  KeyA: -1,
  ArrowDown: 1,
  ArrowRight: 1,
  KeyS: 1,
  KeyD: 1,
};

export class Menus {
  constructor(stage, game) {
    this.stage = stage;
    this.game = game;
    this.history = [];
    this.volumeSlider = document.getElementById('volumeSlider');
    this.volumeValue = document.getElementById('volumeValue');
    this.soundSwitch = document.getElementById('settingsSound');
    this.soundValue = document.getElementById('soundValue');
    this.hapticsRow = document.getElementById('hapticsRow');
    this.hapticsSwitch = document.getElementById('settingsHaptics');
    this.hapticsValue = document.getElementById('hapticsValue');
    this.paintOptions = document.getElementById('paintOptions');
    this.paintName = document.getElementById('paintName');
    this.paintHint = document.getElementById('paintHint');
    this.masteryStatus = document.getElementById('masteryStatus');
    this.lockedPaintMessage = '';
    this.contractBtn = document.getElementById('contractBtn');
    this.dailyDate = document.getElementById('dailyDate');
    this.dailyCount = document.getElementById('dailyCount');
    this.dailyBest = document.getElementById('dailyBest');
    this.dailyMedalTarget = document.getElementById('dailyMedalTarget');
    this.dailyGoals = document.getElementById('dailyGoals');
    this.autoFireSwitch = document.getElementById('settingsAutoFire');
    this.autoFireValue = document.getElementById('autoFireValue');
    this.vehicleOptions = document.getElementById('vehicleOptions');
    this.vehicleHint = document.getElementById('vehicleHint');
    this.autoFireSwitch.addEventListener('click', () => {
      this.game.setAutoFire(!this.game.autoFire);
      this.syncAutoFire();
    });
    for (const [id, vehicle] of Object.entries(VEHICLES)) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'vehicle-choice';
      button.dataset.vehicle = id;
      const name = document.createElement('strong');
      name.textContent = vehicle.name;
      const ability = document.createElement('small');
      ability.textContent = vehicle.ability;
      const cost = document.createElement('span');
      cost.className = 'vehicle-cost';
      button.append(name, ability, cost);
      button.addEventListener('click', () => {
        const selected = this.game.selectVehicle(id);
        this.syncVehicles();
        this.vehicleHint.textContent = selected ? vehicle.ability : this.game.state !== 'title'
          ? 'Choose your vehicle before starting a raid.' : `Need ${vehicle.cost - this.game.garage.coins} more coins.`;
        this.syncPaint();
      });
      this.vehicleOptions.append(button);
    }
    for (const button of stage.querySelectorAll('[data-menu-target]')) {
      button.addEventListener('click', () => this.open(button.dataset.menuTarget));
    }
    for (const button of stage.querySelectorAll('[data-menu-back]')) {
      button.addEventListener('click', () => this.back());
    }
    for (const button of stage.querySelectorAll('[data-menu-home]')) {
      button.addEventListener('click', () => this.home());
    }

    this.volumeSlider.addEventListener('input', () => {
      this.game.setVolume(Number(this.volumeSlider.value) / 100);
      this.syncAudio();
    });
    this.soundSwitch.addEventListener('click', () => this.toggleMute());
    this.hapticsSwitch.addEventListener('click', () => {
      this.game.haptics.setEnabled(!this.game.haptics.enabled);
      if (this.game.haptics.enabled) this.game.haptics.pulse('hit');
      this.syncHaptics();
    });
    this.contractBtn.addEventListener('click', () => this.game.cycleContract());
    document.getElementById('dailyStartBtn').addEventListener('click', () => {
      this.game.startDailyRun();
    });

    for (const [id, paint] of Object.entries(CAR_PAINTS)) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'paint-choice';
      button.dataset.paint = id;
      button.style.setProperty('--paint', `#${paint.body.toString(16).padStart(6, '0')}`);
      const swatch = document.createElement('span');
      swatch.className = 'paint-swatch';
      swatch.setAttribute('aria-hidden', 'true');
      const label = document.createElement('span');
      label.textContent = paint.name;
      button.append(swatch, label);
      if (paint.unlock) {
        const req = document.createElement('small');
        req.className = 'paint-req';
        req.textContent = 'LOCKED';
        button.append(req);
      }
      button.addEventListener('click', () => {
        if (!this.game.isPaintUnlocked(id)) {
          this.lockedPaintMessage = id;
          this.syncPaint();
          return;
        }
        this.lockedPaintMessage = '';
        this.game.setPaint(id);
        this.syncPaint();
      });
      this.paintOptions.append(button);
    }
    this.syncAudio();
    this.syncAutoFire();
    this.syncVehicles();
    this.syncHaptics();
    this.syncPaint();
    this.syncDaily();
  }

  get screen() {
    return this.stage.dataset.overlay;
  }

  open(screen) {
    if (ROOT_SCREENS.includes(this.screen)) this.history.length = 0;
    this.history.push(this.screen);
    this.show(screen);
  }

  show(screen) {
    if (screen === 'settings') {
      this.syncAudio();
      this.syncHaptics();
      this.syncAutoFire();
    }
    if (screen === 'garage') {
      this.syncPaint();
      this.syncVehicles();
    }
    if (screen === 'daily') this.syncDaily();
    if (screen === 'exit') this.game.exit();
    this.game.hud.setOverlay(screen);
  }

  back() {
    if (this.screen === 'exit') {
      this.home();
      return;
    }
    const parent = this.history.pop() || (this.game.state === 'paused' ? 'pause' : 'title');
    this.show(parent);
  }

  home() {
    this.history.length = 0;
    this.game.enterTitle();
  }

  toggleMute() {
    this.game.handleMute();
    this.syncAudio();
  }

  syncAudio() {
    const percent = Math.round(this.game.volume * 100);
    this.volumeSlider.value = String(percent);
    this.volumeSlider.style.setProperty('--range-fill', `${percent}%`);
    this.volumeValue.textContent = `${percent}%`;
    this.soundSwitch.setAttribute('aria-checked', String(!this.game.muted));
    this.soundValue.textContent = this.game.muted ? 'Off' : 'On';
  }

  syncAutoFire() {
    this.autoFireSwitch.setAttribute('aria-checked', String(this.game.autoFire));
    this.autoFireValue.textContent = this.game.autoFire ? 'On' : 'Off';
  }

  syncVehicles() {
    const garage = this.game.garage;
    this.game.hud.updateGarage(garage);
    for (const button of this.vehicleOptions.querySelectorAll('button')) {
      const id = button.dataset.vehicle;
      const owned = garage.owned.has(id);
      const selected = garage.selected === id;
      button.setAttribute('aria-pressed', String(selected));
      button.querySelector('.vehicle-cost').textContent = selected ? 'EQUIPPED' : owned ? 'EQUIP' : `${VEHICLES[id].cost} COINS`;
    }
    this.vehicleHint.textContent = VEHICLES[garage.selected].ability;
  }

  syncHaptics() {
    const haptics = this.game.haptics;
    this.hapticsRow.hidden = !haptics.supported;
    this.hapticsSwitch.disabled = !haptics.supported;
    this.hapticsSwitch.setAttribute('aria-checked', String(haptics.enabled));
    this.hapticsValue.textContent = haptics.enabled ? 'On' : 'Off';
  }

  syncPaint() {
    const selectedPaint = CAR_PAINTS[this.game.paint];
    this.paintName.textContent = selectedPaint.name;
    const lockedId = this.lockedPaintMessage;
    const lockedPaint = lockedId ? CAR_PAINTS[lockedId] : null;
    const profile = this.game.profile;
    const goalTarget = CAR_PAINTS.aurora.unlock.target;
    const goalProgress = profile.objectivesCompleted < goalTarget ? `${profile.objectivesCompleted}/${goalTarget} run goals` : `${profile.objectivesCompleted} run goals`;
    const target = masteryTarget(profile.masteryRuns);
    const progress = target ? `${profile.masteryRuns}/${target}` : String(profile.masteryRuns);
    const mastery = profile.masteryRuns > 0 ? `${masteryRank(profile.masteryRuns)} · ${progress} mastery runs` : 'Reach 1,800 m for Overdrive';
    this.masteryStatus.textContent = `${goalProgress} · ${mastery}`;

    for (const button of this.paintOptions.querySelectorAll('button')) {
      const id = button.dataset.paint;
      const paint = CAR_PAINTS[id];
      const unlocked = this.game.isPaintUnlocked(id);
      const selected = id === this.game.paint && unlocked;
      button.classList.toggle('locked', !unlocked);
      button.classList.toggle('denied', lockedId === id && !unlocked);
      button.setAttribute('aria-disabled', String(!unlocked));
      button.setAttribute('aria-pressed', String(selected));
      button.toggleAttribute('data-initial-focus', selected);
      if (paint.unlock) {
        const req = button.querySelector('.paint-req');
        if (req) {
          req.textContent = unlocked ? 'UNLOCKED' : 'LOCKED';
          req.classList.toggle('unlocked', unlocked);
        }
        button.title = unlocked ? `Unlocked · ${paint.unlock.label}` : `Locked · ${paint.unlock.label}`;
      }
    }

    if (lockedPaint) {
      this.paintHint.textContent = `Locked — ${lockedPaint.unlock.label}`;
      this.paintHint.classList.add('locked');
      this.paintHint.classList.remove('denied');
      void this.paintHint.offsetWidth;
      this.paintHint.classList.add('denied');
      this.lockedPaintMessage = null;
    } else {
      this.paintHint.classList.remove('locked', 'denied');
      this.paintHint.textContent = selectedPaint.unlock
        ? `Unlocked · ${selectedPaint.unlock.label}`
        : 'Earn new paints by completing milestones.';
    }
  }

  syncDaily() {
    const daily = this.game.daily.goalsForDisplay();
    this.dailyDate.textContent = daily.date;
    this.dailyCount.textContent = `${daily.done} / ${daily.goals.length} complete`;
    this.dailyBest.textContent = String(daily.bestScore);
    const medal = medalForScore(daily.bestScore);
    this.dailyMedalTarget.textContent = medal.nextTier ? `NEXT MEDAL · ${medal.nextTier.toUpperCase()} ${medal.nextTarget.toLocaleString('en-US')} PTS` : 'DAILY GOLD EARNED';
    this.dailyGoals.replaceChildren();
    for (const goal of daily.goals) {
      const item = document.createElement('li');
      item.className = `daily-goal${goal.done ? ' done' : ''}`;
      const check = document.createElement('span');
      check.className = 'daily-check';
      check.textContent = goal.done ? '✓' : '○';
      check.setAttribute('aria-hidden', 'true');
      const body = document.createElement('div');
      body.className = 'daily-goal-body';
      const label = document.createElement('strong');
      label.textContent = goal.label;
      const meta = document.createElement('span');
      meta.className = 'daily-meta';
      meta.textContent = `${Math.min(goal.progress, goal.target)} / ${goal.target}`;
      const bar = document.createElement('span');
      bar.className = 'daily-progress';
      bar.setAttribute('aria-hidden', 'true');
      const fill = document.createElement('i');
      fill.style.transform = `scaleX(${Math.min(1, goal.progress / goal.target)})`;
      bar.append(fill);
      body.append(label, meta, bar);
      item.append(check, body);
      this.dailyGoals.append(item);
    }
  }

  handleKeyDown(event) {
    const screen = this.screen;
    if (screen === 'none') return false;
    const panel = this.stage.querySelector(`[data-menu-screen="${screen}"]`);
    if (!panel) return false;

    const { code } = event;
    if (code === 'Escape') {
      event.preventDefault();
      if (event.repeat) return true;
      if (screen === 'draft') return true;
      if (screen === 'pause') this.game.resume();
      else if (screen === 'over') this.home();
      else if (screen === 'title') this.open('exit');
      else this.back();
      return true;
    }

    // Let the browser handle typing and horizontal slider adjustments.
    const target = event.target;
    if (target?.matches?.('input[type="text"]')) return true;
    if (target?.matches?.('input[type="range"]') && ['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(code)) return true;

    if (code === 'KeyM' || (code === 'KeyP' && screen === 'pause') || (code === 'KeyR' && ['title', 'over'].includes(screen))) {
      event.preventDefault();
      if (event.repeat) return true;
      if (code === 'KeyM') this.toggleMute();
      else if (code === 'KeyP') this.game.resume();
      else this.game.handleRestart();
      return true;
    }

    const controls = Array.from(panel.querySelectorAll('button:not([disabled]), input:not([disabled])')).filter((control) => !control.closest('[hidden]'));
    const current = controls.indexOf(document.activeElement);
    const direction = NAVIGATION[code];
    if (direction && controls.length) {
      event.preventDefault();
      const next = current < 0 ? 0 : (current + direction + controls.length) % controls.length;
      controls[next].focus({ preventScroll: false });
    } else if (code === 'Space' || code === 'Enter') {
      event.preventDefault();
      if (event.repeat) return true;
      const selected = controls[current] || panel.querySelector('[data-initial-focus]:not([disabled])') || controls[0];
      if (selected?.matches('button')) selected.click();
      else selected?.focus();
    }
    return true;
  }
}
