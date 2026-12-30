<script>
  import Icon from "./Icon.svelte";
  import { immediateAction } from "../controllers/input.js";
  import { replayAnimation } from "../controllers/effects.js";
  import RoutePanel from "./RoutePanel.svelte";
  let { race, raid, perk, actions, effects, heist } = $props();
</script>

<header class="hud" id="hud">
  <div class="hud-upper">
    <div class="hud-top">
      <div class={["mult", { max: $race.max }]} id="multBox">
        <div class="mult-main">
          <span class="mult-value" id="mult" {@attach replayAnimation(effects, 'mult', 'pop')}>x{$race.multiplier}</span>
          <span
            class="style-chip"
            id="styleChip" {@attach replayAnimation(effects, 'rank', 'rankup')}
            data-rank={$race.rank}
            role="img"
            aria-label={`Style rank ${$race.rank}`}
          >
            <span class="style-letter" id="styleRank">{$race.rank}</span>
            <span class="style-info"
              ><span class="style-label">STYLE</span
              ><span class="style-bar" aria-hidden="true"
                ><i id="styleBar" style:transform={`scaleX(${$race.styleFill})`}></i></span
            ></span>
          </span>
        </div>
        <span class="mult-bar" aria-hidden="true"
          ><i id="multBar" style:transform={`scaleX(${$race.streakFill})`}></i
        ></span>
        <span class="streak-row" id="streakRow" hidden={!$race.streak && !$race.shield}>
          <span class="streak-chip" id="streakChip" {@attach replayAnimation(effects, 'streak', 'pop')} hidden={!$race.streak}
             aria-label={`Streak ${$race.streak}`}><Icon name="streak" size={14} /><b id="streakCount">{$race.streak}</b></span
          >
          <span class="shield-chip" id="shieldChip" {@attach replayAnimation(effects, 'shield', 'pop')} hidden={!$race.shield} aria-label={`Shield charges ${$race.shield}`}><Icon name="shield" size={14} /> {$race.shield}</span>
        </span>
      </div>

      <div class="score-wrap">
        <span class="score-label">SCORE</span>
        <span class="score" id="score" {@attach replayAnimation(effects, 'bump', 'bump')}>{$race.score}</span>
        <div class="score-tags">
          <span class={["best-delta", { ahead: $race.bestDelta >= 0 && $race.bestDelta !== null, behind: $race.bestDelta < 0 }]} id="bestDelta" hidden={$race.bestDelta === null}>{$race.bestDelta >= 0 ? "+" : ""}{$race.bestDelta} vs best</span>
          <span class="contract-tag" id="contractTag" hidden={!$race.contractName} data-tone={$race.contractTone}>{$race.contractName}</span>
        </div>
        <div class="raid-status" id="raidStatus" hidden={!$raid.enabled}>
          <span id="raidTime">{$raid.time}</span>
          <span id="raidUpgrade" hidden={$heist.options.length > 0 || !$raid.upgrade}>{$raid.upgrade}</span>
          <span id="raidThreat" hidden={!$raid.threat}>{$raid.threat}</span>
          {#if $heist.enabled}<span class="heist-salvage"><Icon name="salvage" size={13} /> {$heist.salvage} AT RISK</span>{/if}
          {#if $heist.challenge}<span class="heist-challenge">{$heist.challenge}</span>{:else if $raid.chassisGoal && !$raid.threat && !$heist.options.length}<span class="chassis-goal">{$raid.chassisGoal}</span>{/if}
        </div>
        <div class="perk-track" id="perkTrack" hidden={!$perk.enabled}>
          <div class="perk-caption">
            <span id="perkNextName">{$perk.name}</span>
            <span id="perkNextDistance">{$perk.remaining}</span>
          </div>
          <div
            class="perk-line"
            id="perkProgress"
            role="progressbar"
            aria-label="Run perk progress"
            aria-valuemin="0"
            aria-valuemax="100"
            aria-valuenow={$perk.percent} aria-valuetext={`${$perk.name}, ${$perk.remaining}`}
          >
            <i class="perk-fill" id="perkFill" style:transform={`scaleX(${$perk.percent / 100})`}></i>
            <span class="perk-nodes" aria-hidden="true"
              >{#each [0, 1, 2, 3, 4, 5] as index}<i class={{ on: index < $perk.unlocked, next: index === $perk.unlocked }}></i>{/each}</span>
          </div>
        </div>
      </div>
      <div aria-hidden="true"></div>
    </div>

    <RoutePanel {heist} />
  </div>

  {#if $raid.upgradeReady}
    <button type="button" class="upgrade-pick" id="upgradePickBtn" onclick={(event) => { event.currentTarget.blur(); actions.upgrade(); }}>
      <Icon name="upgrade" size={17} /> <strong>CHOOSE UPGRADE</strong><kbd class="desktop-only">U</kbd>
    </button>
  {/if}
  <div class="hud-bottom">
    <button
      type="button"
      class={["boost-btn", { ready: $race.ready, active: $race.boosting, cooling: $race.cooling }]}
      id="boostBtn" {@attach immediateAction(() => actions.boost())}
      aria-label={`${$race.boostLabel}, ${$race.charges} of 3 nitro charges`}
      title="Boost (Space)"
    >
      <span class="nitro-charges" id="boostIcons" aria-hidden="true">
        {#each [0, 1, 2] as index}<span class={["nitro-slot", { on: index < $race.charges }]}><img src="./assets/icons/hud/nitro.svg" alt="" /></span>{/each}
      </span>
      <span class="boost-hint">
        <span class="desktop-only">SPACE</span>
        <span class="touch-only">BOOST</span>
      </span>
      <span class="boost-state" id="boostState">{$race.boostState}</span>
    </button>

    <div class={["speed-chip", "speedometer", { boosting: $race.boosting }]} role="img" aria-label={`Speed ${$race.speed} kilometers per hour`}>
      <svg class="speed-dial" viewBox="0 0 100 48" aria-hidden="true">
        <g class="speed-ticks">
          <line x1="50" y1="7" x2="50" y2="13" transform="rotate(-90 50 44)" />
          <line x1="50" y1="7" x2="50" y2="12" transform="rotate(-45 50 44)" />
          <line x1="50" y1="7" x2="50" y2="13" />
          <line x1="50" y1="7" x2="50" y2="12" transform="rotate(45 50 44)" />
          <line x1="50" y1="7" x2="50" y2="13" transform="rotate(90 50 44)" />
        </g>
        <path class="speed-arc-bg" d="M13 44 A37 37 0 0 1 87 44" pathLength="100" />
        <path class="speed-arc-fill" d="M13 44 A37 37 0 0 1 87 44" pathLength="100" stroke-dasharray="100" stroke-dashoffset={100 - ((Math.max(0, Math.min(1, $race.speed / 260))) * 100)} />
        <line class="speed-needle" x1="50" y1="44" x2="50" y2="15" transform={`rotate(${-90 + Math.max(0, Math.min(1, $race.speed / 260)) * 180} 50 44)`} />
        <circle class="speed-hub" cx="50" cy="44" r="3.6" />
      </svg>
      <span class="speed-readout"
        ><b id="speedValue">{$race.speed}</b><small>KM/H</small></span
      >
    </div>

    <button
      type="button"
      class={["fire-btn", { "has-ammo": $race.freeAmmo || $race.ammo > 0 }]}
      id="fireBtn" {@attach replayAnimation(effects, 'dry', 'dry')} {@attach immediateAction(() => actions.fire())}
      aria-label={$race.freeAmmo ? "Fire round, free ammo active" : $race.ammo > 0 ? `Fire round, ${$race.ammo} loaded` : "Fire round, empty magazine"}
      title="Fire (F)"
    >
      <img class="ammo-perk-icon" src="./assets/icons/hud/ammo.svg" alt="" />
      <span class="fire-count"
        ><b id="ammoCount">{$race.freeAmmo ? "∞" : $race.ammo}</b><small>/ {$race.ammoMax}</small></span
      >
      <kbd class="desktop-only">F</kbd>
      <span id="autoFireBadge" class="auto-fire-badge">{$raid.fireLabel}</span>
    </button>
  </div>
</header>
