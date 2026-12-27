import { CONTRACTS } from '../core/config.js';
import { clamp } from '../core/utils.js';
import { RACE } from '../core/config.js';
import { PERK_TRACK } from '../game/perks.js';

const round = (value, digits = 3) => {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
};

function raceTime(seconds) {
  const tenths = Math.round(seconds * 10);
  const minutes = Math.floor(tenths / 600);
  return `${minutes}:${String(Math.floor(tenths / 10) % 60).padStart(2, '0')}.${tenths % 10}`;
}

export class Hud {
  constructor() {
    this.stage = document.getElementById('stage');
    this.overlays = Array.from(document.querySelectorAll('[data-menu-screen]'));
    this.scoreEl = document.getElementById('score');
    this.multEl = document.getElementById('mult');
    this.multBox = document.getElementById('multBox');
    this.multBar = document.getElementById('multBar');

    this.streakRow = document.getElementById('streakRow');
    this.streakChip = document.getElementById('streakChip');
    this.streakCount = document.getElementById('streakCount');
    this.shieldChip = document.getElementById('shieldChip');
    this.styleChip = document.getElementById('styleChip');
    this.styleRankEl = document.getElementById('styleRank');
    this.styleBar = document.getElementById('styleBar');
    this.bestDeltaEl = document.getElementById('bestDelta');
    this.contractTag = document.getElementById('contractTag');
    this.perkTrack = document.getElementById('perkTrack');
    this.perkNextName = document.getElementById('perkNextName');
    this.perkNextDistance = document.getElementById('perkNextDistance');
    this.perkProgress = document.getElementById('perkProgress');
    this.perkFill = document.getElementById('perkFill');
    this.perkNodes = Array.from(this.perkTrack.querySelectorAll('.perk-nodes i'));

    this.boostBtn = document.getElementById('boostBtn');
    this.boostIcons = Array.from(document.querySelectorAll('#boostIcons .nitro-slot'));
    this.boostState = document.getElementById('boostState');

    this.fireBtn = document.getElementById('fireBtn');
    this.ammoCount = document.getElementById('ammoCount');

    this.speedValue = document.getElementById('speedValue');
    this.burstLayer = document.getElementById('burstLayer');
    this.scorePops = document.getElementById('scorePops');
    this.edgeFx = document.getElementById('edgeFx');
    this.touchCoach = document.getElementById('touchCoach');
    this.cyclePhase = 'night';

    this.racePosition = document.getElementById('racePosition');
    this.raceHealth = document.getElementById('raceHealth');
    this.raceHealthPips = Array.from(document.querySelectorAll('#raceHealth i'));
    this.raceDistance = document.getElementById('raceDistance');
    this.raceProgressBar = document.getElementById('raceProgressBar');
    this.raceTarget = document.getElementById('raceTarget');
    this.raceTargetName = document.getElementById('raceTargetName');
    this.raceTargetHealth = document.getElementById('raceTargetHealth');
    this.raceTargetPips = Array.from(document.querySelectorAll('#raceTargetHealth i'));
    this.raceDraft = document.getElementById('raceDraft');
    this.raceDuel = document.getElementById('raceDuel');
    this.raceTimerRow = document.getElementById('raceTimerRow');
    this.raceClock = document.getElementById('raceClock');
    this.raceScore = document.getElementById('raceScore');
    this.raceMomentum = document.getElementById('raceMomentum');
    this.raceMomentumFill = document.getElementById('raceMomentumFill');
    this.raceMomentumRef = document.getElementById('raceMomentumRef');
    this.raceMomentumLabel = document.getElementById('raceMomentumLabel');
    this.raceSpectator = document.getElementById('raceSpectator');
    this.onlineStatus = document.getElementById('onlineStatus');
    this.onlineForfeitBtn = document.getElementById('onlineForfeitBtn');
    this.racePack = document.getElementById('racePack');
    this.racePackRank = document.getElementById('racePackRank');
    this.racePackDots = Array.from(document.querySelectorAll('#racePack .race-pack-rail i'));
    this.raceWarnings = document.getElementById('raceWarnings');
    this.raceWarningBadges = Array.from(document.querySelectorAll('#raceWarnings .race-lane-warning'));
    this.raceCountdown = document.getElementById('raceCountdown');
    this.raceResultTitle = document.getElementById('raceResultTitle');
    this.raceResultPosition = document.getElementById('raceResultPosition');
    this.raceResultTime = document.getElementById('raceResultTime');
    this.raceResultHealth = document.getElementById('raceResultHealth');
    this.raceResultHits = document.getElementById('raceResultHits');
    this.raceResultKnockouts = document.getElementById('raceResultKnockouts');
    this.raceResultDistance = document.getElementById('raceResultDistance');
    this.raceResultCoins = document.getElementById('raceResultCoins');
    this.raceResultScoreRow = document.getElementById('raceResultScoreRow');
    this.raceResultScore = document.getElementById('raceResultScore');
    this.raceRestartBtn = document.getElementById('raceRestartBtn');
    this.raceNewTrackBtn = document.getElementById('raceNewTrackBtn');
    this.raceStandings = document.getElementById('raceStandings');

    this.titleBest = document.getElementById('titleBest');
    this.finalScore = document.getElementById('finalScore');
    this.finalBest = document.getElementById('finalBest');
    this.newBest = document.getElementById('newBest');
    this.statDistance = document.getElementById('statDistance');
    this.statCoins = document.getElementById('statCoins');
    this.statClose = document.getElementById('statClose');
    this.statNitro = document.getElementById('statNitro');
    this.statSmashed = document.getElementById('statSmashed');
    this.runDaily = document.getElementById('runDaily');
    this.runHighlights = document.getElementById('runHighlights');
    this.runPerks = document.getElementById('runPerks');
    this.runPerkName = document.getElementById('runPerkName');
    this.runPerkRemaining = document.getElementById('runPerkRemaining');
    this.runPerkFill = document.getElementById('runPerkFill');
    this.runObjective = document.getElementById('runObjective');
    this.pausedObjective = document.getElementById('pausedObjective');
    this.runDailyGoals = document.getElementById('runDailyGoals');
    this.raceDailyGoals = document.getElementById('raceDailyGoals');
    this.contractName = document.getElementById('contractName');
    this.contractBtn = document.getElementById('contractBtn');
    this.contractMedal = document.getElementById('contractMedal');
    this.runMedal = document.getElementById('runMedal');
    this.runMedalLabel = document.getElementById('runMedalLabel');
    this.runMedalHint = document.getElementById('runMedalHint');
    this.runContract = document.getElementById('runContract');
    this.raceMedal = document.getElementById('raceMedal');
    this.raceMedalLabel = document.getElementById('raceMedalLabel');
    this.raceMedalHint = document.getElementById('raceMedalHint');
    this.raceContract = document.getElementById('raceContract');
    this.raceSeed = document.getElementById('raceSeed');

    this.muteBtn = document.getElementById('muteBtn');
    this.pauseBtn = document.getElementById('pauseBtn');
    this.toastEl = document.getElementById('toast');

    this.cache = {};
    this.toastQueue = [];
    this.toastBusy = false;
    this.toastTimer = 0;
    this.coachTimer = 0;
    this.coinPopEl = null;
    this.coinPopSum = 0;
    this.coinPopAt = 0;
    this.fireBtn.addEventListener('animationend', () => this.fireBtn.classList.remove('dry'));
  }

  setCycle(phase) {
    if (this.cyclePhase === phase) return;
    this.cyclePhase = phase;
    this.stage.dataset.cycle = phase;
  }

  flashEdge(tone = 'teal') {
    this.edgeFx.classList.remove('show', 'gold', 'pink', 'teal');
    void this.edgeFx.offsetWidth;
    this.edgeFx.classList.add('show', tone);
  }

  scorePop(text, tone = 'gold') {
    if (this.scorePops.childElementCount >= 5) this.scorePops.firstElementChild.remove();
    const pop = document.createElement('span');
    pop.className = `score-pop ${tone}`;
    pop.textContent = text;
    pop.style.setProperty('--pop-x', `${Math.round(45 + Math.random() * 10)}%`);
    pop.style.setProperty('--pop-y', `${Math.round(60 + Math.random() * 8)}%`);
    pop.addEventListener('animationend', () => pop.remove(), { once: true });
    this.scorePops.append(pop);
    return pop;
  }

  coinPop(points) {
    const now = performance.now();
    if (this.coinPopEl && this.coinPopEl.isConnected && now - this.coinPopAt < 460) {
      this.coinPopSum += points;
      this.coinPopEl.textContent = `+${this.coinPopSum}`;
      this.coinPopEl.style.animation = 'none';
      void this.coinPopEl.offsetWidth;
      this.coinPopEl.style.animation = '';
      this.coinPopAt = now;
      return;
    }
    this.coinPopEl = this.scorePop(`+${points}`, 'gold');
    this.coinPopSum = points;
    this.coinPopAt = now;
  }

  burst(kind = 'coin') {
    if (this.burstLayer.childElementCount > 70) return;
    const presets = {
      coin: { count: 5, colors: ['#ffd35c', '#fff1b8', '#ffb84d'], spread: 60, size: 5 },
      tier: { count: 14, colors: ['#ff7fb2', '#ffd35c', '#7ff7e7'], spread: 130, size: 7 },
      close: { count: 9, colors: ['#3ef2d6', '#c7fff8'], spread: 105, size: 6 },
      nitro: { count: 9, colors: ['#3ef2d6', '#8ffbf0', '#ffd35c'], spread: 95, size: 6 },
      ammo: { count: 7, colors: ['#ffd35c', '#d9e58a'], spread: 75, size: 5 },
      boost: { count: 16, colors: ['#ffd35c', '#fff2b8', '#3ef2d6'], spread: 150, size: 7 },
      smash: { count: 12, colors: ['#ff8a5c', '#ffd35c', '#ff5661'], spread: 125, size: 7 },
      hit: { count: 10, colors: ['#ff5661', '#ffb0a8'], spread: 110, size: 7 },
    };
    const preset = presets[kind] || presets.coin;
    const fragment = document.createDocumentFragment();
    for (let i = 0; i < preset.count; i += 1) {
      const spark = document.createElement('i');
      const angle = (Math.PI * 2 * i) / preset.count + Math.random() * 0.7;
      const distance = preset.spread * (0.45 + Math.random() * 0.65);
      spark.className = 'spark';
      spark.style.setProperty('--dx', `${Math.cos(angle) * distance}px`);
      spark.style.setProperty('--dy', `${Math.sin(angle) * distance * 0.72}px`);
      spark.style.setProperty('--size', `${(preset.size * (0.65 + Math.random() * 0.7)).toFixed(1)}px`);
      spark.style.setProperty('--color', preset.colors[i % preset.colors.length]);
      spark.style.setProperty('--delay', `${Math.round(Math.random() * 70)}ms`);
      spark.addEventListener('animationend', () => spark.remove(), { once: true });
      fragment.append(spark);
    }
    this.burstLayer.append(fragment);
  }

  showCoach(ms = 4200) {
    window.clearTimeout(this.coachTimer);
    this.touchCoach.classList.remove('show');
    void this.touchCoach.offsetWidth;
    this.touchCoach.classList.add('show');
    this.coachTimer = window.setTimeout(() => this.touchCoach.classList.remove('show'), ms);
  }

  hideCoach() {
    window.clearTimeout(this.coachTimer);
    this.touchCoach.classList.remove('show');
  }

  setState(state) {
    this.stage.dataset.state = state;
  }

  setMode(mode) {
    this.stage.dataset.mode = mode;
    this.perkTrack.hidden = true;
    this.stage.classList.remove('fever');
    this.raceCountdown.hidden = true;
    this.raceTarget.hidden = true;
    this.raceDraft.hidden = true;
    this.raceDuel.hidden = true;
    this.raceTimerRow.hidden = true;
    this.raceMomentum.hidden = true;
    this.raceSpectator.hidden = true;
    this.racePack.hidden = true;
    this.updateRaceWarnings([]);
  }

  setContract(contract, medalTier = 'none') {
    this.contractName.textContent = contract.name;
    this.contractBtn.dataset.tone = contract.tone;
    this.contractBtn.title = contract.desc;
    this.contractBtn.setAttribute('aria-label', `Run contract: ${contract.name}. ${contract.desc} Tap to change.`);
    const hasMedal = medalTier && medalTier !== 'none';
    this.contractMedal.hidden = !hasMedal;
    this.contractMedal.dataset.tier = medalTier || 'none';
    this.contractMedal.textContent = hasMedal ? ({ gold: 'G', silver: 'S', bronze: 'B' }[medalTier] || '') : '';
  }

  setOverlay(name) {
    this.overlay = name;
    this.stage.dataset.overlay = name;
    const active = this.overlays.find((overlay) => overlay.dataset.menuScreen === name);
    for (const overlay of this.overlays) {
      if (overlay !== active && overlay.contains(document.activeElement)) document.activeElement.blur();
      overlay.toggleAttribute('inert', overlay !== active);
    }
    if (!active || active.contains(document.activeElement)) return;

    const first =
      active.querySelector('[data-initial-focus]:not([disabled])') ||
      active.querySelector('button:not([disabled]), input:not([disabled])');
    if (!first) return;

    const applyFocus = () => {
      if (this.overlay === name && !active.contains(document.activeElement)) first.focus({ preventScroll: true });
    };
    void active.offsetWidth;
    applyFocus();
    if (document.activeElement !== first) {
      requestAnimationFrame(() => {
        applyFocus();
        if (document.activeElement !== first) requestAnimationFrame(applyFocus);
      });
    }
  }

  setBest(best) {
    this.titleBest.textContent = String(best);
  }

  setMuted(muted) {
    this.muteBtn.classList.toggle('muted', muted);
    this.muteBtn.setAttribute('aria-pressed', String(muted));
    this.muteBtn.setAttribute('aria-label', muted ? 'Unmute sound' : 'Mute sound');
    this.muteBtn.title = muted ? 'Unmute (M)' : 'Mute (M)';
  }

  setOnlineStatus(text = '', tone = 'pink') {
    const value = String(text || '');
    if (this.onlineStatus.textContent !== value) this.onlineStatus.textContent = value;
    this.onlineStatus.hidden = !value;
    this.onlineStatus.dataset.tone = tone;
  }

  setOnlineActive(active) {
    this.stage.classList.toggle('online-match', Boolean(active));
    this.onlineForfeitBtn.hidden = !active;
    if (!active) this.setOnlineStatus('');
  }

  resetRun() {
    this.setOnlineActive(false);
    this.cache = {};
    this.clearToasts();
    this.stage.classList.remove('hit', 'boosting', 'fever');
    this.boostBtn.classList.remove('ready', 'active', 'cooling');
    this.boostState.textContent = '';
    this.fireBtn.classList.remove('dry');
    this.edgeFx.classList.remove('show', 'gold', 'pink', 'teal');
    this.burstLayer.replaceChildren();
    this.scorePops.replaceChildren();
    this.coinPopEl = null;
    this.coinPopSum = 0;
    this.streakChip.hidden = true;
    this.streakRow.hidden = true;
    this.shieldChip.hidden = true;
    this.bestDeltaEl.hidden = true;
    this.contractTag.hidden = true;
    this.perkTrack.hidden = true;
    this.runPerks.hidden = true;
    this.runObjective.hidden = true;
    this.pausedObjective.hidden = true;
    this.styleChip.dataset.rank = 'C';
    this.styleRankEl.textContent = 'C';
    this.styleBar.style.transform = 'scaleX(0)';
    this.hideCoach();
    this.raceCountdown.hidden = true;
    this.raceTarget.hidden = true;
    this.raceDraft.hidden = true;
    this.raceDuel.hidden = true;
    this.raceTimerRow.hidden = true;
    this.raceMomentum.hidden = true;
    this.raceSpectator.hidden = true;
    this.racePack.hidden = true;
    this.updateRaceWarnings([]);
  }

  clearToasts() {
    window.clearTimeout(this.toastTimer);
    this.toastQueue.length = 0;
    this.toastBusy = false;
    this.toastEl.classList.remove('show', 'teal', 'gold', 'pink');
    this.toastEl.textContent = '';
  }

  retrigger(el, className) {
    el.classList.remove(className);
    void el.offsetWidth;
    el.classList.add(className);
  }

  bumpScore() {
    this.retrigger(this.scoreEl, 'bump');
  }

  flashHit() {
    this.retrigger(this.stage, 'hit');
  }

  pulseFire() {
    this.retrigger(this.fireBtn, 'dry');
  }

  setBoostFx(active) {
    this.stage.classList.toggle('boosting', active);
  }

  toast(text, tone = 'teal', icon = null) {
    const entry = { text, tone, icon };
    if (this.toastBusy) {
      this.toastQueue.push(entry);
      if (this.toastQueue.length > 3) this.toastQueue.shift();
      return;
    }
    this.showToast(entry);
  }

  showToast({ text, tone, icon }) {
    this.toastBusy = true;
    this.toastEl.classList.remove('show', 'teal', 'gold', 'pink');
    void this.toastEl.offsetWidth;
    this.toastEl.textContent = '';
    if (icon) {
      const image = document.createElement('img');
      image.src = `./assets/icons/${icon}.svg`;
      image.alt = icon === 'nitro' ? 'Nitro' : 'Ammo';
      this.toastEl.append(image);
    }
    this.toastEl.append(text);
    this.toastEl.classList.add('show', tone);
    window.clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => {
      this.toastEl.classList.remove('show', 'teal', 'gold', 'pink');
      this.toastBusy = false;
      if (this.toastQueue.length) this.showToast(this.toastQueue.shift());
    }, 880);
  }

  update(data) {
    const {
      score,
      multiplier,
      maxMultiplier,
      streakProgress,
      streak,
      shield,
      styleRank,
      styleProgress,
      contractName,
      contractTone,
      bestDelta,
      nitroCharges,
      boosting,
      boostCooldown,
      ammo,
      ammoMax,
      freeAmmo = false,
      speedKmh,
    } = data;
    const cache = this.cache;

    if (cache.score !== score) {
      this.scoreEl.textContent = String(score);
      cache.score = score;
    }

    const multKey = `${multiplier}/${maxMultiplier}`;
    if (cache.mult !== multKey) {
      this.multEl.textContent = `x${multiplier}`;
      this.multBox.classList.toggle('max', multiplier >= maxMultiplier);
      if (cache.mult !== undefined) this.retrigger(this.multEl, 'pop');
      cache.mult = multKey;
    }

    const streakFill = round(clamp(streakProgress, 0, 1));
    if (cache.streak !== streakFill) {
      this.multBar.style.transform = `scaleX(${streakFill})`;
      cache.streak = streakFill;
    }

    const streakCount = Math.max(0, streak || 0);
    if (cache.streakCount !== streakCount) {
      if (streakCount > 0) {
        this.streakCount.textContent = String(streakCount);
        this.streakChip.hidden = false;
        if (cache.streakCount !== undefined) this.retrigger(this.streakChip, 'pop');
      } else {
        this.streakChip.hidden = true;
      }
      cache.streakCount = streakCount;
    }

    const shieldOn = shield > 0;
    if (cache.shield !== shield) {
      this.shieldChip.hidden = !shieldOn;
      if (shieldOn) {
        this.shieldChip.textContent = shield > 1 ? `SHIELD ×${shield}` : 'SHIELD';
        this.retrigger(this.shieldChip, 'pop');
      }
      cache.shield = shield;
    }
    const streakRowVisible = streakCount > 0 || shieldOn;
    if (cache.streakRow !== streakRowVisible) {
      this.streakRow.hidden = !streakRowVisible;
      cache.streakRow = streakRowVisible;
    }

    const rankKey = styleRank || 'C';
    if (cache.styleRank !== rankKey) {
      this.styleChip.dataset.rank = rankKey;
      this.styleRankEl.textContent = rankKey;
      this.styleChip.setAttribute('aria-label', `Style rank ${rankKey}`);
      if (cache.styleRank !== undefined) this.retrigger(this.styleChip, 'rankup');
      cache.styleRank = rankKey;
    }
    const styleFill = round(clamp(styleProgress || 0, 0, 1));
    if (cache.styleFill !== styleFill) {
      this.styleBar.style.transform = `scaleX(${styleFill})`;
      cache.styleFill = styleFill;
    }

    const contractKey = contractName ? `${contractName}|${contractTone || 'teal'}` : null;
    if (cache.contract !== contractKey) {
      this.contractTag.hidden = !contractName;
      if (contractName) {
        this.contractTag.textContent = contractName;
        this.contractTag.dataset.tone = contractTone || 'teal';
      }
      cache.contract = contractKey;
    }

    const deltaKey = typeof bestDelta === 'number' ? bestDelta : null;
    if (cache.bestDelta !== deltaKey) {
      const hasDelta = deltaKey !== null;
      this.bestDeltaEl.hidden = !hasDelta;
      if (hasDelta) {
        this.bestDeltaEl.textContent = `${deltaKey >= 0 ? '+' : ''}${deltaKey} vs best`;
        this.bestDeltaEl.classList.toggle('ahead', deltaKey >= 0);
        this.bestDeltaEl.classList.toggle('behind', deltaKey < 0);
      }
      cache.bestDelta = deltaKey;
    }

    const cooling = !boosting && boostCooldown > 0.001;
    const ready = !boosting && !cooling && nitroCharges > 0;

    if (cache.ready !== ready) {
      this.boostBtn.classList.toggle('ready', ready);
      cache.ready = ready;
    }
    if (cache.active !== Boolean(boosting)) {
      this.boostBtn.classList.toggle('active', Boolean(boosting));
      cache.active = Boolean(boosting);
    }
    if (cache.cooling !== cooling) {
      this.boostBtn.classList.toggle('cooling', cooling);
      cache.cooling = cooling;
    }

    const status = boosting ? 'Boosting' : cooling ? 'Cooling down' : ready ? 'Boost ready' : 'Nitro empty';
    const label = `${status}, ${nitroCharges} of ${this.boostIcons.length} nitro charges`;
    if (cache.boostLabel !== label) {
      this.boostBtn.setAttribute('aria-label', label);
      cache.boostLabel = label;
    }

    const stateText = boosting ? 'BOOSTING' : cooling ? 'RESTING' : '';
    if (cache.boostState !== stateText) {
      this.boostState.textContent = stateText;
      cache.boostState = stateText;
    }

    const charges = clamp(nitroCharges, 0, this.boostIcons.length);
    if (cache.boostIcons !== charges) {
      this.boostIcons.forEach((icon, index) => icon.classList.toggle('on', index < charges));
      cache.boostIcons = charges;
    }

    const ammoKey = freeAmmo ? 'fever' : `${ammo}/${ammoMax}`;
    if (cache.ammo !== ammoKey) {
      this.ammoCount.textContent = freeAmmo ? '∞' : String(ammo);
      this.fireBtn.classList.toggle('has-ammo', freeAmmo || ammo > 0);
      this.fireBtn.setAttribute('aria-label', freeAmmo ? 'Fire round, free ammo during Fever' : ammo > 0 ? `Fire round, ${ammo} loaded` : 'Fire round, empty magazine');
      cache.ammo = ammoKey;
    }

    const speedKey = Math.round(speedKmh);
    if (cache.speedKey !== speedKey) {
      this.speedValue.textContent = String(speedKey);
      cache.speedKey = speedKey;
    }

    this.setBoostFx(Boolean(boosting));
  }

  updatePerks(perks) {
    if (!perks.enabled) return;
    const cache = this.cache;
    if (this.perkTrack.hidden) this.perkTrack.hidden = false;

    if (cache.perksUnlocked !== perks.unlocked) {
      this.perkNodes.forEach((node, index) => {
        node.classList.toggle('on', index < perks.unlocked);
        node.classList.toggle('next', index === perks.unlocked);
      });
      cache.perksUnlocked = perks.unlocked;
    }

    const percent = Math.min(100, Math.round((perks.unlocked + perks.progress) / PERK_TRACK.length * 100));
    if (cache.perkPercent !== percent) {
      this.perkFill.style.transform = `scaleX(${percent / 100})`;
      this.perkProgress.setAttribute('aria-valuenow', String(percent));
      cache.perkPercent = percent;
    }

    const next = perks.next;
    const name = next?.name ?? (perks.feverActive ? 'Fever Horizon' : perks.feverUsed ? 'All perks' : 'Fever ready');
    const remaining = next ? `${Math.ceil((next.at - perks.distance) / 5) * 5} m` : perks.feverActive ? `${Math.ceil(perks.feverTime)} s` : perks.feverUsed ? '6/6' : '30 streak';
    if (cache.perkName !== name) {
      this.perkNextName.textContent = name;
      cache.perkName = name;
    }
    if (cache.perkRemaining !== remaining) {
      this.perkNextDistance.textContent = remaining;
      this.perkProgress.setAttribute('aria-valuetext', `${name}, ${remaining}`);
      cache.perkRemaining = remaining;
    }
    if (cache.fever !== perks.feverActive) {
      this.stage.classList.toggle('fever', perks.feverActive);
      cache.fever = perks.feverActive;
    }
  }

  showTitle(best) {
    this.setBest(best);
    this.setOverlay('title');
  }

  showPausedObjective(objective) {
    this.showObjective(this.pausedObjective, objective);
  }

  showObjective(element, objective) {
    element.hidden = !objective?.goal;
    if (element.hidden) return;
    element.textContent = `${objective.goal.label} · ${objective.completed ? 'GOAL COMPLETE' : objective.status}`;
    element.classList.toggle('complete', objective.completed);
  }

  updateRace({
    position, total, health, healthMax = RACE.health, distance, length, target, countdown,
    drafting = false, duel = null, format = 'gp', timed = false, score = 0, clock = 0,
    momentum = 0, maxMomentum = RACE.momentumMax, referenceName = '', referenceMomentum = 0,
    feverActive = false, feverTime = 0, feverCooldown = 0, draftProgress = 0, slingshotTimer = 0,
    pack = null, spectating = false, spectatorRank = 0,
  }) {
    const cache = this.cache;
    const rank = `${position}/${total}`;
    if (cache.racePosition !== rank) {
      this.racePosition.textContent = rank;
      cache.racePosition = rank;
    }
    const healthKey = `${health}/${healthMax}`;
    if (cache.raceHealth !== healthKey) {
      this.raceHealthPips.forEach((pip, index) => {
        pip.classList.toggle('on', index < health);
        pip.style.display = index < healthMax ? '' : 'none';
      });
      this.raceHealth.setAttribute('aria-label', `${health} of ${healthMax} armor`);
      cache.raceHealth = healthKey;
    }
    const meters = Math.floor(clamp(distance, 0, length));
    if (cache.raceDistance !== meters) {
      this.raceDistance.textContent = `${meters} / ${length} m`;
      this.raceProgressBar.style.transform = `scaleX(${meters / length})`;
      cache.raceDistance = meters;
    }
    const targetKey = target ? `${target.id}/${target.health}` : null;
    if (cache.raceTarget !== targetKey) {
      this.raceTarget.hidden = !target;
      if (target) {
        this.raceTargetName.textContent = target.name;
        this.raceTargetPips.forEach((pip, index) => pip.classList.toggle('on', index < target.health));
        this.raceTargetHealth.setAttribute('aria-label', `${target.health} of ${target.maxHealth ?? RACE.health} health`);
      }
      cache.raceTarget = targetKey;
    }

    const draftVisible = drafting || (timed && slingshotTimer > 0);
    const draftLabel = slingshotTimer > 0 ? 'SLINGSHOT' : timed ? 'DRAFTING' : 'SLIPSTREAM';
    const draftKey = draftVisible ? draftLabel : null;
    if (cache.raceDraft !== draftKey) {
      this.raceDraft.hidden = !draftVisible;
      if (draftVisible) this.raceDraft.textContent = draftLabel;
      cache.raceDraft = draftKey;
    }

    const duelKey = duel ? `${duel.round}/${duel.winsPlayer}/${duel.winsBot}` : null;
    if (cache.raceDuel !== duelKey) {
      this.raceDuel.hidden = !duel;
      if (duel) this.raceDuel.textContent = `DUEL · ${duel.winsPlayer}–${duel.winsBot} · ROUND ${duel.round}`;
      cache.raceDuel = duelKey;
    }

    const timedKey = timed ? format : null;
    if (cache.raceTimed !== timedKey) {
      this.raceTimerRow.hidden = !timed;
      this.raceMomentum.hidden = !timed;
      this.racePack.hidden = !timed;
      cache.raceTimed = timedKey;
      cache.raceClock = null;
      cache.raceScore = null;
      cache.raceMomentum = null;
      cache.packRank = null;
      cache.packKeys = [];
    }
    if (timed) {
      const totalSeconds = Math.max(0, Math.ceil(clock - 1e-6));
      const minutes = Math.floor(totalSeconds / 60);
      const seconds = String(totalSeconds % 60).padStart(2, '0');
      const clockKey = `${format}|${minutes}:${seconds}`;
      if (cache.raceClock !== clockKey) {
        this.raceClock.textContent = format === 'knockout' ? `CUT ${minutes}:${seconds}` : `${minutes}:${seconds}`;
        cache.raceClock = clockKey;
      }
      const scoreText = `${Math.floor(score).toLocaleString('en-US')} PTS`;
      if (cache.raceScore !== scoreText) {
        this.raceScore.textContent = scoreText;
        cache.raceScore = scoreText;
      }
      const fill = clamp(feverActive ? 1 : momentum / Math.max(1, maxMomentum), 0, 1);
      const reference = clamp(referenceMomentum / Math.max(1, maxMomentum), 0, 1);
      const label = feverActive
        ? `GOLDEN FEVER · ${Math.max(0, Math.ceil(feverTime))}s`
        : feverCooldown > 0
          ? 'MOMENTUM LOCKED'
          : `MOMENTUM · ${referenceName ? referenceName.toUpperCase() : 'PACK'}`;
      const momentumKey = `${fill.toFixed(2)}|${reference.toFixed(3)}|${label}|${feverActive}`;
      if (cache.raceMomentum !== momentumKey) {
        this.raceMomentumFill.style.transform = `scaleX(${fill})`;
        this.raceMomentumRef.style.left = `${reference * 100}%`;
        this.raceMomentumLabel.textContent = label;
        this.raceMomentum.classList.toggle('fever', Boolean(feverActive));
        this.raceMomentum.classList.toggle('locked', feverCooldown > 0 && !feverActive);
        cache.raceMomentum = momentumKey;
      }
      this.stage.classList.toggle('fever', Boolean(feverActive));

      if (pack && pack.length) {
        let min = Infinity;
        let max = -Infinity;
        for (const item of pack) {
          if (!item.inMatch) continue;
          if (item.distance < min) min = item.distance;
          if (item.distance > max) max = item.distance;
        }
        if (!Number.isFinite(min)) {
          for (const item of pack) {
            if (item.distance < min) min = item.distance;
            if (item.distance > max) max = item.distance;
          }
        }
        const anchor = Math.max(0, max - 220);
        const span = Math.max(8, max - anchor);
        const order = (cache.packOrder ??= []);
        order.length = 0;
        for (const item of pack) {
          let index = order.length;
          while (index > 0) {
            const previous = order[index - 1];
            if (previous.distance > item.distance || (previous.distance === item.distance && previous.rank < item.rank)) break;
            index -= 1;
          }
          order.splice(index, 0, item);
        }
        const tops = (cache.packTops ??= []);
        const gap = 8;
        let previous = -Infinity;
        for (let index = 0; index < order.length; index += 1) {
          let top = 5 + (1 - clamp((order[index].distance - anchor) / span, 0, 1)) * 81;
          if (top < previous + gap) top = previous + gap;
          tops[index] = top;
          previous = top;
        }
        const low = tops[0];
        const high = tops[order.length - 1];
        if (high > 95 || low < 4) {
          const spread = Math.max(0.0001, high - low);
          if (spread > 91) {
            for (let index = 0; index < order.length; index += 1) tops[index] = 4 + ((tops[index] - low) / spread) * 91;
          } else {
            const shift = low < 4 ? 4 - low : 95 - high;
            for (let index = 0; index < order.length; index += 1) tops[index] += shift;
          }
        }
        const rankKey = String(position);
        if (cache.packRank !== rankKey) {
          this.racePackRank.textContent = rankKey;
          cache.packRank = rankKey;
        }
        cache.packKeys ??= [];
        for (let index = 0; index < order.length; index += 1) {
          const item = order[index];
          const dot = this.racePackDots[item.slot];
          if (!dot) continue;
          const top = tops[index];
          const key = `${top.toFixed(1)}|${item.accent}|${item.isPlayer}|${item.eliminated}|${item.status}`;
          if (cache.packKeys[item.slot] === key) continue;
          cache.packKeys[item.slot] = key;
          dot.style.top = `${top}%`;
          dot.style.setProperty('--dot', item.accent);
          dot.classList.toggle('player', Boolean(item.isPlayer));
          dot.classList.toggle('out', Boolean(item.eliminated));
          dot.classList.toggle('ghosted', item.status === 'respawning');
          dot.hidden = false;
        }
      }

      const spectatorKey = spectating ? String(spectatorRank) : null;
      if (cache.raceSpectator !== spectatorKey) {
        this.raceSpectator.hidden = !spectating;
        if (spectating) this.raceSpectator.textContent = `SPECTATING · OUT #${spectatorRank}`;
        cache.raceSpectator = spectatorKey;
      }
    } else {
      this.stage.classList.remove('fever');
      this.raceSpectator.hidden = true;
    }

    const seconds = Math.ceil(countdown);
    if (cache.raceCountdown !== seconds) {
      this.raceCountdown.hidden = seconds <= 0;
      this.raceCountdown.textContent = seconds > 0 ? String(seconds) : '';
      cache.raceCountdown = seconds;
    }
  }

  updateRaceWarnings(points = []) {
    const keys = (this.cache.raceWarnings ??= []);
    for (let index = 0; index < this.raceWarningBadges.length; index += 1) {
      const badge = this.raceWarningBadges[index];
      const point = index < points.length ? points[index] : null;
      const visible = Boolean(point && point.visible !== false);
      const key = visible ? `${Math.round(point.left * 10)}|${Math.round(point.top * 10)}` : 'hidden';
      if (keys[index] === key) continue;
      keys[index] = key;
      badge.classList.toggle('show', visible);
      if (visible) {
        badge.style.left = `${point.left}%`;
        badge.style.top = `${point.top}%`;
      }
    }
  }

  showRaceOver(result, { goalsCompleted = [], unlocks = [], contract = 'standard', medal = null, newMedal = false, seed = null } = {}) {
    this.raceCountdown.hidden = true;
    this.raceTarget.hidden = true;
    this.raceDraft.hidden = true;
    this.raceDuel.hidden = true;
    this.raceTimerRow.hidden = true;
    this.raceMomentum.hidden = true;
    this.raceSpectator.hidden = true;
    this.racePack.hidden = true;
    this.updateRaceWarnings([]);
    const duel = result.mode === 'duel' && result.duelWins;
    const timed = Boolean(result.timed);
    const connectionLost = Boolean(result.connectionLost);
    const online = Boolean(result.online);
    const format = result.format || result.mode;
    this.setOnlineActive(false);
    this.raceResultTitle.textContent = connectionLost
      ? 'Connection lost'
      : duel
      ? result.position === 1
        ? 'Duel won'
        : 'Duel lost'
      : timed && format === 'sprint'
        ? result.position === 1 ? 'Sprint won' : 'Sprint complete'
        : timed && format === 'knockout'
          ? result.position === 1
            ? 'Knockout won'
            : result.reason === 'eliminated' ? 'Knocked out' : 'Knockout complete'
          : result.reason === 'eliminated'
            ? 'Eliminated'
            : result.reason === 'last-survivor'
              ? 'Last standing'
              : result.position === 1
                ? 'Victory'
                : 'Race complete';
    this.raceResultPosition.textContent = connectionLost ? 'ABORTED' : duel ? `${result.duelWins.player}–${result.duelWins.bot}` : `${result.position}/${result.total}`;
    this.raceResultPosition.classList.toggle('connection-lost', connectionLost);
    this.raceResultTime.textContent = connectionLost ? '—' : raceTime(result.time);
    this.raceResultHealth.textContent = `${result.health}/${result.maxHealth ?? RACE.health}`;
    this.raceResultHits.textContent = String(result.hits);
    this.raceResultKnockouts.textContent = String(result.knockouts);
    this.raceResultDistance.textContent = `${result.distance} m`;
    this.raceResultCoins.textContent = String(result.coins);
    this.raceResultScoreRow.hidden = !timed;
    if (timed) this.raceResultScore.textContent = String(result.score ?? 0);

    this.raceMedal.hidden = !medal;
    if (medal) {
      this.raceMedal.dataset.tier = medal.tier;
      this.raceMedal.classList.toggle('new-medal', Boolean(newMedal));
      this.raceMedalLabel.textContent = newMedal ? `NEW ${medal.label || 'BEST'}` : medal.label || 'NO MEDAL';
      this.raceMedalHint.textContent = medal.hint;
    }
    const contractDef = CONTRACTS[contract] || CONTRACTS.standard;
    this.raceContract.hidden = contract === 'standard';
    if (contract !== 'standard') {
      this.raceContract.textContent = `${contractDef.name} CONTRACT`;
      this.raceContract.dataset.tone = contractDef.tone;
    }
    this.raceSeed.hidden = connectionLost || seed === null || seed === undefined;
    if (seed !== null && seed !== undefined) {
      this.raceSeed.textContent = `TRACK SEED · ${(seed >>> 0).toString(16).toUpperCase().padStart(8, '0')}`;
    }
    const restartLabel = this.raceRestartBtn?.firstChild;
    if (restartLabel?.nodeType === 3) {
      restartLabel.textContent = connectionLost ? 'Rematch unavailable ' : online ? 'Rematch ' : 'Rematch · same seed ';
    }
    if (this.raceRestartBtn) {
      this.raceRestartBtn.disabled = connectionLost;
      const key = this.raceRestartBtn.querySelector('kbd');
      if (key) key.hidden = connectionLost;
    }
    if (this.raceNewTrackBtn) this.raceNewTrackBtn.hidden = online;

    this.raceStandings.replaceChildren();
    result.standings.forEach((racer, index) => {
      const row = document.createElement('li');
      row.classList.toggle('player', racer.isPlayer === true || racer.id === 'player' || racer.id === 0);
      const position = document.createElement('span');
      position.textContent = String(index + 1);
      const name = document.createElement('span');
      name.textContent = racer.name;
      const status = document.createElement('span');
      status.textContent = connectionLost
        ? 'NO RESULT'
        : duel
        ? `${racer.wins} round${racer.wins === 1 ? '' : 's'}`
        : timed
          ? racer.status === 'eliminated'
            ? racer.eliminatedReason === 'schedule' ? 'CUT' : 'OUT'
            : `${racer.score ?? 0} PTS`
          : racer.status === 'eliminated'
            ? 'OUT'
            : racer.time !== null
              ? raceTime(racer.time)
              : `${racer.distance} m`;
      row.append(position, name, status);
      this.raceStandings.append(row);
    });

    this.raceDailyGoals.replaceChildren();
    for (const label of goalsCompleted) {
      const item = document.createElement('li');
      item.textContent = `DAILY GOAL · ${label}`;
      this.raceDailyGoals.append(item);
    }
    for (const name of unlocks) {
      const item = document.createElement('li');
      item.textContent = `PAINT UNLOCKED · ${name}`;
      this.raceDailyGoals.append(item);
    }
    this.raceDailyGoals.hidden = goalsCompleted.length === 0 && unlocks.length === 0;
    this.setOverlay('race-over');
  }

  showGameOver({
    score,
    best,
    isNewBest,
    distance,
    coins,
    closeCalls,
    nitros,
    smashed,
    highlights = [],
    dailyRun = false,
    dailyBest = 0,
    goalsCompleted = [],
    medal = null,
    newMedal = false,
    contract = null,
    unlocks = [],
    perks = null,
    objective = null,
  }) {
    this.finalScore.textContent = String(score);
    this.finalBest.textContent = String(best);
    this.newBest.classList.toggle('show', isNewBest);
    this.statDistance.textContent = `${distance} m`;
    this.statCoins.textContent = String(coins);
    this.statClose.textContent = String(closeCalls);
    this.statNitro.textContent = String(nitros);
    this.statSmashed.textContent = String(smashed);
    this.runDaily.hidden = !dailyRun;
    this.runDaily.textContent = dailyRun ? `DAILY BEST ${dailyBest}` : '';
    this.runHighlights.hidden = highlights.length === 0;
    this.runHighlights.textContent = highlights.join(' · ');

    this.runPerks.hidden = !perks?.enabled;
    if (perks?.enabled) {
      const next = perks.next;
      this.runPerkName.textContent = next ? `Next perk · ${next.name}` : 'All perks unlocked';
      this.runPerkRemaining.textContent = next ? `${Math.ceil(next.at - perks.distance)} m to go` : `${PERK_TRACK.length}/${PERK_TRACK.length}`;
      this.runPerkFill.style.transform = `scaleX(${perks.progress})`;
    }
    this.showObjective(this.runObjective, objective);

    this.runMedal.hidden = !medal;
    if (medal) {
      this.runMedal.dataset.tier = medal.tier;
      this.runMedal.classList.toggle('new-medal', Boolean(newMedal));
      this.runMedalLabel.textContent = newMedal ? `NEW ${medal.label || 'BEST'}` : medal.label || 'NO MEDAL';
      this.runMedalHint.textContent = medal.hint;
    }
    const contractDef = contract || CONTRACTS.standard;
    this.runContract.hidden = contractDef.id === 'standard';
    if (contractDef.id !== 'standard') {
      this.runContract.textContent = `${contractDef.name} CONTRACT`;
      this.runContract.dataset.tone = contractDef.tone;
    }

    this.runDailyGoals.replaceChildren();
    for (const label of goalsCompleted) {
      const item = document.createElement('li');
      item.textContent = `DAILY GOAL · ${label}`;
      this.runDailyGoals.append(item);
    }
    for (const name of unlocks) {
      const item = document.createElement('li');
      item.textContent = `PAINT UNLOCKED · ${name}`;
      this.runDailyGoals.append(item);
    }
    this.runDailyGoals.hidden = goalsCompleted.length === 0 && unlocks.length === 0;
    this.setOverlay('over');
  }
}
