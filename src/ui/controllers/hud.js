import { flushSync } from 'svelte';
import { HudEffects } from './effects.js';
import { CONTRACTS } from '../../core/config.js';
import { clamp } from '../../core/utils.js';
import { PERK_TRACK } from '../../game/perks.js';
import { RAID_SECONDS, SYNERGIES, UPGRADES, VEHICLES } from '../../game/roguelite.js';
import { ROUTES } from '../../game/heist.js';
import { BOSS_INFO, isBossType } from '../../game/raidThreats.js';

const round = (value, digits = 3) => {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
};

export class Hud {
  constructor(ui) {
    this.ui = ui;
    this.effects = new HudEffects(ui.effects);
  }

  setCycle(phase) {
    this.ui.shell.patch({ cycle: phase });
  }

  setEnvironment(biome, weather) {
    this.ui.shell.patch({ biome, weather });
  }

  flashEdge(tone = 'teal') { this.effects.flashEdge(tone); }
  scorePop(text, tone = 'gold') { this.effects.scorePop(text, tone); }
  coinPop(points) { this.effects.coinPop(points); }
  burst(kind = 'coin') { this.effects.burst(kind); }
  showCoach(ms = 4200) { this.effects.showCoach(ms); }
  hideCoach() { this.effects.hideCoach(); }

  setState(state) {
    this.ui.shell.patch({ state });
  }

  setContract(contract, medalTier = 'none') {
    this.ui.contract.patch({
      name: contract.name, tone: contract.tone, desc: contract.desc,
      medalTier, medal: { gold: 'G', silver: 'S', bronze: 'B' }[medalTier] || '',
    });
  }

  get overlay() { return this.ui.shell.value.overlay; }

  setOverlay(name) {
    this.ui.shell.patch({ overlay: name });
    flushSync();
    const overlays = document.querySelectorAll('[data-menu-screen]');
    const active = document.querySelector(`[data-menu-screen="${name}"]`);
    for (const overlay of overlays) {
      if (overlay !== active && overlay.contains(document.activeElement)) document.activeElement.blur();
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
    this.ui.shell.patch({ best });
  }

  setEndlessBest(endlessBest) {
    this.ui.shell.patch({ endlessBest });
  }

  setHeistBest(heistBest) {
    this.ui.shell.patch({ heistBest });
  }

  setMutator(mutator, id) {
    this.ui.mutator.patch({
      id, name: mutator.name, tone: mutator.tone, desc: mutator.desc, active: id !== 'standard',
    });
  }

  setMuted(muted) {
    this.ui.shell.patch({ muted });
  }

  resetRun() {
    this.ui.race.reset();
    this.ui.raid.reset();
    this.ui.heist.reset();
    this.ui.perk.reset();
    this.effects.reset();
    this.ui.result.reset();
    this.ui.pause.reset();
    this.ui.draft.reset();
  }

  clearToasts() { this.effects.clearToasts(); }
  bumpScore() { this.effects.trigger('bump'); }
  flashHit() { this.effects.trigger('hit'); }
  pulseFire() { this.effects.trigger('dry'); }
  setBoostFx(active) { this.ui.effects.patch({ boosting: active }); }
  toast(text, tone = 'teal', icon = null) { this.effects.toast(text, tone, icon); }

  update(data) {
    const previous = this.ui.race.value;
    const {
      score, multiplier, maxMultiplier, streakProgress, streak, shield, styleRank,
      styleProgress, contractName, contractTone, bestDelta, nitroCharges, boosting,
      boostCooldown, ammo, ammoMax, freeAmmo = false, speedKmh,
    } = data;
    const cooling = !boosting && boostCooldown > 0.001;
    const ready = !boosting && !cooling && nitroCharges > 0;
    const rank = styleRank || 'C';
    this.ui.race.patch({
      score, multiplier, max: multiplier >= maxMultiplier,
      streakFill: round(clamp(streakProgress, 0, 1)), streak: Math.max(0, streak || 0), shield,
      rank, styleFill: round(clamp(styleProgress || 0, 0, 1)),
      contractName: contractName || '', contractTone: contractTone || 'teal',
      bestDelta: typeof bestDelta === 'number' ? bestDelta : null,
      charges: clamp(nitroCharges, 0, 3), boosting: Boolean(boosting), cooling, ready,
      boostLabel: boosting ? 'Boosting' : cooling ? 'Cooling down' : ready ? 'Boost ready' : 'Nitro empty',
      boostState: boosting ? 'BOOSTING' : cooling ? 'RESTING' : '',
      ammo, ammoMax, freeAmmo, speed: Math.round(speedKmh),
    });
    if (previous.multiplier !== multiplier) this.effects.trigger('mult');
    if (streak > 0 && previous.streak !== streak) this.effects.trigger('streak');
    if (shield > 0 && previous.shield !== shield) this.effects.trigger('shield');
    if (previous.rank !== rank) this.effects.trigger('rank');
    this.setBoostFx(Boolean(boosting));
  }

  updatePerks(perks) {
    if (!perks.enabled) return;
    const next = perks.next;
    const name = next?.name ?? (perks.feverActive ? 'Fever Horizon' : perks.feverUsed ? 'All perks' : 'Fever ready');
    const remaining = next ? `${Math.ceil((next.at - perks.distance) / 5) * 5} m` : perks.feverActive ? `${Math.ceil(perks.feverTime)} s` : perks.feverUsed ? '6/6' : '30 streak';
    this.ui.perk.patch({
      enabled: true, unlocked: perks.unlocked,
      percent: Math.min(100, Math.round((perks.unlocked + perks.progress) / PERK_TRACK.length * 100)),
      name, remaining,
    });
    this.ui.effects.patch({ fever: Boolean(perks.feverActive) });
  }

  updateGarage(garage) {
    this.ui.garage.patch({ coins: garage.coins });
  }

  showDraft(run, choose) {
    this.ui.draft.patch({
      offers: run.offers.map(id => ({ id, ...UPGRADES[id], level: run.level(id) + 1, synergies: run.synergiesForOffer(id) })),
      build: [
        ...Object.entries(run.levels).filter(([, level]) => level > 0)
          .map(([id, level]) => `${UPGRADES[id].name} ×${level}`),
        ...run.activeSynergies().map(id => `✦ ${SYNERGIES[id].name}`),
      ].join(' · '),
      choose,
    });
  }

  updateChassis(run) {
    this.ui.raid.patch({ chassisGoal: run.challenge ? `${run.challenge.label} ${run.progress}/${run.challenge.target}` : '' });
  }

  updateRaid(run, time, barriers, autoFire, upgradeReady = false) {
    this.ui.raid.patch({ enabled: run.enabled, upgradeReady, fireLabel: run.enabled && autoFire ? 'AUTO FIRE' : 'FIRE' });
    if (!run.enabled) return;
    const remaining = Math.max(0, Math.ceil(RAID_SECONDS - time));
    const timer = remaining ? `${Math.floor(remaining / 60)}:${String(remaining % 60).padStart(2, '0')}` : 'FINAL BOSS';
    const next = Math.max(0, Math.ceil(run.nextDraft - time));
    const status = `${timer}  ·  ${run.wallet} COINS`;
    const upgrade = run.phaseTimer > 0 ? 'PHASING' : run.offers.length ? '' : !Number.isFinite(next) ? 'ALL UPGRADES' : next > 0 ? `UPGRADE IN ${next}s` : '';
    const boss = barriers.find(barrier => barrier.active && !barrier.hit && !barrier.passed && isBossType(barrier.type));
    const pursuer = barriers.find(barrier => barrier.active && barrier.pursuit);
    const sniper = barriers.find(barrier => barrier.active && !barrier.hit && !barrier.passed && barrier.type === 'sniper');
    const warningLanes = run.warningLanes?.length ? run.warningLanes : run.warningLane >= 0 ? [run.warningLane] : [];
    const warningText = warningLanes.map(lane => ['LEFT', 'MIDDLE', 'RIGHT'][lane]).join(' + ');
    const bossText = boss ? `${BOSS_INFO[boss.type].name}${boss.finalBoss ? ' FINAL' : ''} · P${boss.phase ?? 1} ${boss.health}/${boss.maxHealth} HP` : '';
    const threat = warningLanes.length ? `DODGE · ${warningText}${warningLanes.length > 1 ? ' LANES' : ' LANE'}`
      : boss ? bossText
        : pursuer ? 'PURSUER BEHIND YOU' : sniper ? 'SNIPER LOCK' : '';
    this.ui.raid.patch({ time: status, upgrade, threat });
  }

  updateHeist(run, lane, state) {
    const enabled = run.enabled && state !== 'over';
    const gate = enabled ? run.gate : null;
    const previous = this.ui.heist.value;
    const ids = gate?.options;
    const options = ids && (previous.options[0]?.id !== ids[0] || !previous.options.length)
      ? ids.map(id => ({ id, ...ROUTES[id] }))
      : ids ? previous.options : previous.options.length ? [] : previous.options;
    const challenge = enabled && run.challenge
      ? `${run.challenge.route === 'chain' ? 'LINK 3 HAZARDS' : 'DESTROY THE TRUCK'} · ${Math.ceil(run.challenge.remaining)}s` : '';
    this.ui.heist.patch({
      enabled, salvage: run.salvage, options, lane: gate ? lane : 1,
      checkpoint: Boolean(gate?.checkpoint),
      distance: gate ? Math.max(0, Math.ceil(-gate.z / 5) * 5) : 0,
      challenge,
    });
  }

  showTitle(best, endlessBest = 0, heistBest = 0) {
    this.setBest(best);
    this.setEndlessBest(endlessBest);
    this.setHeistBest(heistBest);
    this.setOverlay('title');
  }

  objectiveView(objective) {
    if (!objective?.goal) return null;
    return { text: `${objective.goal.label} · ${objective.completed ? 'GOAL COMPLETE' : objective.status}`, complete: objective.completed };
  }

  showPausedObjective(objective, upgrade = false) {
    this.ui.pause.patch({ objective: this.objectiveView(objective), upgrade });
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
    weekly = '',
    endless = false,
    mutator = null,
    runMode = 'raid',
    heist = null,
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
    let raid = '';
    let progression = '';
    if (rogue) {
      const build = Object.entries(rogue.levels).filter(([, level]) => level > 0)
        .map(([id, level]) => `${UPGRADES[id].name} ×${level}`).join(' · ');
      const next = Object.entries(VEHICLES).find(([id]) => !garage.owned.has(id))?.[1];
      progression = next ? garage.coins >= next.cost ? `${next.name} ready to unlock` : `${next.name} ${garage.coins}/${next.cost} coins` : 'All vehicles unlocked';
      const modeTag = endless ? 'ENDLESS · ' : runMode === 'weekly' ? 'WEEKLY · ' : '';
      raid = `${modeTag}${VEHICLES[rogue.vehicle].name} · +${garageEarned} coins · ${rogue.bosses} bosses${build ? ` | ${build}` : ''}`;
    }
    const next = perks?.next;
    const contractDef = contract || CONTRACTS.standard;
    this.ui.result.patch({
      title: heist?.outcome === 'extracted' ? 'EXTRACTED' : rogue?.victory ? (heist ? 'HEIST CLEARED' : 'RAID CLEARED') : endless ? 'ENDLESS END' : 'WIPEOUT',
      heist,
      score, best, isNewBest, distance, coins, closeCalls, nitros, smashed,
      daily: dailyRun ? `DAILY BEST ${dailyBest}` : '',
      weekly,
      highlights: highlights.join(' · '), raid, progression,
      perk: !rogue && perks?.enabled ? {
        name: next ? `Next perk · ${next.name}` : 'All perks unlocked',
        remaining: next ? `${Math.ceil(next.at - perks.distance)} m to go` : `${PERK_TRACK.length}/${PERK_TRACK.length}`,
        progress: perks.progress,
      } : null,
      objective: this.objectiveView(objective),
      medal: medal ? { tier: medal.tier, isNew: newMedal, label: newMedal ? `NEW ${medal.label || 'BEST'}` : medal.label || 'NO MEDAL', hint: medal.hint } : null,
      contract: contractDef.id === 'standard' ? null : { name: `${contractDef.name} CONTRACT`, tone: contractDef.tone },
      mutator,
      rewards: [...goalsCompleted.map(label => `DAILY GOAL · ${label}`), ...unlocks.map(name => `PAINT UNLOCKED · ${name}`)],
    });
    this.setOverlay('over');
  }
}
