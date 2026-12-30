import { CAR_PAINTS } from '../../core/config.js';
import { masteryRank, masteryTarget } from '../../game/objectives.js';
import { medalForScore } from '../../game/medals.js';
import { EQUIPMENT, VEHICLES, WEAPONS } from '../../game/roguelite.js';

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
  constructor(stage, game, ui) {
    this.ui = ui;
    this.stage = stage;
    this.game = game;
    this.history = [];
    this.denial = 0;
    this.syncAudio();
    this.syncAutoFire();
    this.syncVehicles();
    this.syncLoadout();
    this.syncHaptics();
    this.syncPaint();
    this.syncDaily();
  }

  uiSound(name) {
    this.game.sfx?.[name]?.();
  }

  get screen() {
    return this.ui.shell.value.overlay;
  }

  open(screen) {
    if (ROOT_SCREENS.includes(this.screen)) this.history.length = 0;
    this.history.push(this.screen);
    this.uiSound('uiClick');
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
      this.syncLoadout();
    }
    if (screen === 'daily') this.syncDaily();
    if (screen === 'exit') this.game.exit();
    this.game.hud.setOverlay(screen);
  }

  back() {
    this.uiSound('uiClick');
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
    this.ui.settings.patch({
      musicVolume: Math.round(this.game.musicVolume * 100),
      effectsVolume: Math.round(this.game.effectsVolume * 100),
      volume: Math.round(this.game.effectsVolume * 100),
    });
  }

  syncAutoFire() {
    this.ui.settings.patch({ autoFire: this.game.autoFire });
  }

  setMusicVolume(percent) {
    this.game.setMusicVolume(percent / 100);
    this.syncAudio();
  }

  setEffectsVolume(percent) {
    this.game.setEffectsVolume(percent / 100);
    this.syncAudio();
  }

  setVolume(percent) {
    this.game.setVolume(percent / 100);
    this.syncAudio();
  }

  toggleAutoFire() {
    this.uiSound('uiClick');
    this.game.setAutoFire(!this.game.autoFire);
    this.syncAutoFire();
  }

  toggleHaptics() {
    this.game.haptics.setEnabled(!this.game.haptics.enabled);
    if (this.game.haptics.enabled) this.game.haptics.pulse('hit');
    this.syncHaptics();
  }

  selectVehicle(id) {
    const vehicle = VEHICLES[id];
    const selected = this.game.selectVehicle(id);
    this.uiSound(selected ? 'uiSelect' : 'uiError');
    this.syncVehicles();
    this.ui.garage.patch({
      vehicleHint: selected ? vehicle.ability : this.game.state !== 'title'
        ? 'Choose your vehicle before starting a raid.' : `Need ${vehicle.cost - this.game.garage.coins} more coins.`,
    });
    this.syncPaint();
  }

  syncVehicles() {
    const garage = this.game.garage;
    this.game.hud.updateGarage(garage);
    this.ui.garage.patch({
      vehicles: Object.entries(VEHICLES).map(([id, vehicle]) => ({
        id, name: vehicle.name, ability: vehicle.ability,
        selected: garage.selected === id,
        cost: garage.selected === id ? 'EQUIPPED' : garage.owned.has(id) ? 'EQUIP' : `${vehicle.cost} COINS`,
      })),
      vehicleHint: VEHICLES[garage.selected].ability,
    });
  }

  selectWeapon(id) {
    const weapon = WEAPONS[id];
    if (!weapon) return;
    const selected = this.game.selectWeapon(id);
    this.uiSound(selected ? 'uiSelect' : 'uiError');
    this.syncLoadout();
    if (!selected) {
      this.ui.garage.patch({
        weaponHint: this.game.state !== 'title'
          ? 'Choose your loadout before starting a raid.'
          : `Need ${weapon.cost - this.game.garage.coins} more coins.`,
      });
    }
  }

  selectEquipment(id) {
    const gear = EQUIPMENT[id];
    if (!gear) return;
    const selected = this.game.selectEquipment(id);
    this.uiSound(selected ? 'uiSelect' : 'uiError');
    this.syncLoadout();
    if (!selected) {
      this.ui.garage.patch({
        gearHint: this.game.state !== 'title'
          ? 'Choose your loadout before starting a raid.'
          : `Need ${gear.cost - this.game.garage.coins} more coins.`,
      });
    }
  }

  syncLoadout() {
    const garage = this.game.garage;
    this.game.hud.updateGarage(garage);
    this.ui.garage.patch({
      weapons: Object.entries(WEAPONS).map(([id, weapon]) => ({
        id, name: weapon.name, detail: weapon.detail,
        selected: garage.selectedWeapon === id,
        cost: garage.selectedWeapon === id ? 'EQUIPPED' : garage.ownedWeapons.has(id) ? 'EQUIP' : `${weapon.cost} COINS`,
      })),
      equipment: Object.entries(EQUIPMENT).map(([id, gear]) => ({
        id, name: gear.name, detail: gear.detail,
        selected: garage.selectedEquipment === id,
        cost: garage.selectedEquipment === id ? 'EQUIPPED' : garage.ownedEquipment.has(id) ? 'EQUIP' : `${gear.cost} COINS`,
      })),
      weaponHint: WEAPONS[garage.selectedWeapon].detail,
      gearHint: EQUIPMENT[garage.selectedEquipment].detail,
    });
  }

  selectPaint(id) {
    if (!this.game.isPaintUnlocked(id)) {
      this.uiSound('uiError');
      this.syncPaint(id);
      return;
    }
    this.game.setPaint(id);
    this.uiSound('uiSelect');
    this.syncPaint();
  }

  syncHaptics() {
    const haptics = this.game.haptics;
    this.ui.settings.patch({ haptics: haptics.enabled, hapticsSupported: haptics.supported });
  }

  syncPaint(lockedId = '') {
    const selectedPaint = CAR_PAINTS[this.game.paint];
    const lockedPaint = CAR_PAINTS[lockedId];
    const profile = this.game.profile;
    const goalTarget = CAR_PAINTS.aurora.unlock.target;
    const goalProgress = profile.objectivesCompleted < goalTarget ? `${profile.objectivesCompleted}/${goalTarget} run goals` : `${profile.objectivesCompleted} run goals`;
    const target = masteryTarget(profile.masteryRuns);
    const progress = target ? `${profile.masteryRuns}/${target}` : String(profile.masteryRuns);
    const mastery = profile.masteryRuns > 0 ? `${masteryRank(profile.masteryRuns)} · ${progress} mastery runs` : 'Reach 1,800 m for Overdrive';
    this.ui.garage.patch({
      paintName: selectedPaint.name,
      mastery: `${goalProgress} · ${mastery}`,
      paints: Object.entries(CAR_PAINTS).map(([id, paint]) => {
        const unlocked = this.game.isPaintUnlocked(id);
        return {
          id, name: paint.name, color: `#${paint.body.toString(16).padStart(6, '0')}`,
          unlocked, selected: id === this.game.paint && unlocked,
          title: paint.unlock ? `${unlocked ? 'Unlocked' : 'Locked'} · ${paint.unlock.label}` : '',
          requirement: paint.unlock ? (unlocked ? 'UNLOCKED' : 'LOCKED') : '',
        };
      }),
      lockedPaint: lockedId,
      denial: lockedPaint ? ++this.denial : 0,
      paintHint: lockedPaint ? `Locked — ${lockedPaint.unlock.label}` : selectedPaint.unlock
        ? `Unlocked · ${selectedPaint.unlock.label}` : 'Earn new paints by completing milestones.',
    });
  }

  syncDaily() {
    const daily = this.game.daily.goalsForDisplay();
    const medal = medalForScore(daily.bestScore);
    this.ui.daily.patch({
      ...daily,
      medalTarget: medal.nextTier ? `NEXT MEDAL · ${medal.nextTier.toUpperCase()} ${medal.nextTarget.toLocaleString('en-US')} PTS` : 'DAILY GOLD EARNED',
    });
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

    const controls = Array.from(panel.querySelectorAll('button:not([disabled]), input:not([disabled])')).filter((control) => !control.closest('[hidden]') && !control.closest('details:not([open])'));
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
