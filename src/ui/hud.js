import { CONTRACTS } from '../core/config.js';
import { clamp } from '../core/utils.js';
import { PERK_TRACK } from '../game/perks.js';
import { RAID_SECONDS, UPGRADES, VEHICLES } from '../game/roguelite.js';

const round = (value, digits = 3) => {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
};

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
    this.raidStatus = document.getElementById('raidStatus');
    this.raidTime = document.getElementById('raidTime');
    this.raidUpgrade = document.getElementById('raidUpgrade');
    this.raidThreat = document.getElementById('raidThreat');
    this.autoFireBadge = document.getElementById('autoFireBadge');
    this.draftOptions = document.getElementById('draftOptions');
    this.draftBuild = document.getElementById('draftBuild');
    this.raidResult = document.getElementById('raidResult');
    this.raidGarageBtn = document.getElementById('raidGarageBtn');
    this.resultTitle = document.getElementById('resultTitle');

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
    this.contractName = document.getElementById('contractName');
    this.contractBtn = document.getElementById('contractBtn');
    this.contractMedal = document.getElementById('contractMedal');
    this.runMedal = document.getElementById('runMedal');
    this.runMedalLabel = document.getElementById('runMedalLabel');
    this.runMedalHint = document.getElementById('runMedalHint');
    this.runContract = document.getElementById('runContract');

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
      nitro: { count: 9, colors: ['#28bbff', '#8de5ff', '#e4faff'], spread: 95, size: 6 },
      ammo: { count: 7, colors: ['#64ed8b', '#c7ffd6'], spread: 75, size: 5 },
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

  resetRun() {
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
    this.raidStatus.hidden = true;
    this.runPerks.hidden = true;
    this.runObjective.hidden = true;
    this.pausedObjective.hidden = true;
    this.styleChip.dataset.rank = 'C';
    this.styleRankEl.textContent = 'C';
    this.styleBar.style.transform = 'scaleX(0)';
    this.hideCoach();
  }

  clearToasts() {
    window.clearTimeout(this.toastTimer);
    this.toastQueue.length = 0;
    this.toastBusy = false;
    this.toastEl.classList.remove('show', 'teal', 'gold', 'pink', 'ammo-tone', 'nitro-tone');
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
    this.toastEl.classList.remove('show', 'teal', 'gold', 'pink', 'ammo-tone', 'nitro-tone');
    void this.toastEl.offsetWidth;
    this.toastEl.textContent = '';
    if (icon) {
      const image = document.createElement('img');
      image.src = `./assets/icons/${icon}.svg`;
      image.alt = icon === 'nitro' ? 'Nitro' : 'Ammo';
      this.toastEl.append(image);
    }
    this.toastEl.append(text);
    this.toastEl.classList.add('show', icon === 'ammo' ? 'ammo-tone' : icon === 'nitro' ? 'nitro-tone' : tone);
    window.clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => {
      this.toastEl.classList.remove('show', 'teal', 'gold', 'pink', 'ammo-tone', 'nitro-tone');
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

  updateGarage(garage) {
    document.getElementById('garageCoins').textContent = String(garage.coins);
  }

  showDraft(run, choose) {
    this.draftOptions.replaceChildren();
    for (const id of run.offers) {
      const upgrade = UPGRADES[id];
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'draft-choice';
      button.dataset.upgrade = id;
      const symbol = document.createElement('span');
      symbol.className = 'upgrade-symbol';
      symbol.textContent = upgrade.symbol;
      symbol.setAttribute('aria-hidden', 'true');
      const text = document.createElement('span');
      const title = document.createElement('strong');
      title.textContent = `${upgrade.name} · LV ${run.level(id) + 1}`;
      const detail = document.createElement('small');
      detail.textContent = upgrade.detail;
      text.append(title, detail);
      button.append(symbol, text);
      button.addEventListener('click', () => choose(id), { once: true });
      this.draftOptions.append(button);
    }
    this.draftBuild.textContent = Object.entries(run.levels)
      .filter(([, level]) => level > 0).map(([id, level]) => `${UPGRADES[id].name} ×${level}`).join(' · ');
  }

  updateRaid(run, time, barriers, autoFire) {
    this.raidStatus.hidden = !run.enabled;
    const fireLabel = run.enabled && autoFire ? 'AUTO FIRE' : 'FIRE';
    if (this.cache.fireLabel !== fireLabel) {
      this.autoFireBadge.textContent = fireLabel;
      this.cache.fireLabel = fireLabel;
    }
    if (!run.enabled) return;
    const remaining = Math.max(0, Math.ceil(RAID_SECONDS - time));
    const timer = remaining ? `${Math.floor(remaining / 60)}:${String(remaining % 60).padStart(2, '0')}` : 'FINAL BOSS';
    const next = Math.max(0, Math.ceil(run.nextDraft - time));
    const status = `${timer}  ·  ${run.wallet} COINS`;
    const upgrade = run.phaseTimer > 0 ? 'PHASING' : `UPGRADE IN ${next}s`;
    const boss = barriers.find(barrier => barrier.active && !barrier.hit && !barrier.passed && barrier.type === 'boss');
    const pursuer = barriers.find(barrier => barrier.active && barrier.pursuit);
    const threat = run.warningLane >= 0 ? `DODGE · ${['LEFT', 'MIDDLE', 'RIGHT'][run.warningLane]} LANE`
      : boss ? `ARMOURED BOSS  ${boss.health}/${boss.maxHealth} HP` : pursuer ? 'PURSUER BEHIND YOU' : '';
    if (this.cache.raidStatus !== status) {
      this.raidTime.textContent = status;
      this.cache.raidStatus = status;
    }
    if (this.cache.raidUpgrade !== upgrade) {
      this.raidUpgrade.textContent = upgrade;
      this.cache.raidUpgrade = upgrade;
    }
    if (this.cache.raidThreat !== threat) {
      this.raidThreat.textContent = threat;
      this.raidThreat.hidden = !threat;
      this.cache.raidThreat = threat;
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
    rogue = null,
    garageEarned = 0,
    garage = null,
  }) {
    this.resultTitle.textContent = rogue?.victory ? 'RAID CLEARED' : 'WIPEOUT';
    this.raidResult.hidden = !rogue;
    this.raidGarageBtn.hidden = !rogue;
    if (rogue) {
      const build = Object.entries(rogue.levels).filter(([, level]) => level > 0)
        .map(([id, level]) => `${UPGRADES[id].name} ×${level}`).join(' · ');
      const next = Object.entries(VEHICLES).find(([id]) => !garage.owned.has(id))?.[1];
      const progression = next ? garage.coins >= next.cost ? `${next.name} ready to unlock` : `${next.name} ${garage.coins}/${next.cost} coins` : 'All vehicles unlocked';
      this.raidResult.textContent = `${VEHICLES[rogue.vehicle].name} · +${garageEarned} coins · ${rogue.bosses} bosses${build ? ` | ${build}` : ''}`;
      this.raidGarageBtn.textContent = progression;
    }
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

    this.runPerks.hidden = Boolean(rogue) || !perks?.enabled;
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
