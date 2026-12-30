<script>
  import { TOUCH_STEERING } from "../../core/config.js";
  let { shell, settings, actions, contract, mutator, install } = $props();
</script>

<section
  id="titleScreen"
  class="overlay overlay-title"
  data-menu-screen="title"
  aria-label="Start screen" inert={$shell.overlay !== "title"}
>
  <div class="brand">
    <h1 class="logo" aria-label="Scattershift">
      <span class="logo-a">SCATTER</span><span class="logo-b">SHIFT</span>
    </h1>
    <button type="button" class="title-settings" data-menu-target="settings" onclick={() => actions.open('settings')}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m10 3-.6 2.6-2 .9-2.4-1.3-2.1 3.6 2.1 1.8v2.8l-2.1 1.8L5 19l2.4-1.3 2 .9.6 2.4h4l.6-2.4 2-.9 2.4 1.3 2.1-3.8-2.1-1.8v-2.8l2.1-1.8L19 5.2l-2.4 1.3-2-.9L14 3z"/><circle cx="12" cy="12" r="3.2"/></svg>
      <span><strong>Settings</strong><small>Steering sensitivity · Sound</small></span>
      <b data-steering-current>{TOUCH_STEERING[$settings.steering].label}</b>
    </button>
  </div>

  <div class="title-dock">
    <div class="title-record">
      <span>BEST RAID</span>
      <b id="titleBest">{$shell.best}</b>
      {#if $shell.endlessBest > 0}<small class="title-endless-best">ENDLESS <b>{$shell.endlessBest}</b></small>{/if}
      <button
        type="button"
        class="menu-text-button"
        id="installTitle" onclick={() => actions.install()}
        hidden={!$install.visible}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M12 3v12m-5-5 5 5 5-5M4 17v4h16v-4" />
        </svg>
        Install app
      </button>
    </div>
    <p
      class="menu-status"
      id="installTitleHelp"
      role="status"
      hidden={!$install.help}
    >{$install.help}</p>
    <div class="title-play-grid">
      <button
        type="button"
        class="cta menu-primary"
        id="startBtn" onclick={() => actions.start()}
        data-initial-focus
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path fill="currentColor" d="M8 4.5v15l12-7.5z" />
        </svg>
        <span>PLAY RAID</span>
        <kbd class="desktop-only">↵</kbd>
      </button>
      <button type="button" class="cta heist-cta" id="heistBtn" onclick={() => actions.heist()}>
        <span>PLAY HEIST</span>
        {#if $shell.heistBest > 0}<small>BEST {$shell.heistBest}</small>{:else}<small>RISK · EXTRACT</small>{/if}
      </button>
    </div>
    <div class="menu-grid title-menu-grid">
      <button type="button" class="menu-button" data-menu-target="garage" onclick={() => actions.open('garage')}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 10 12 4l9 6v10H3zM7 20v-7h10v7"/></svg>
        <span>Garage</span>
      </button>
      <button
        type="button"
        class="menu-button"
        data-menu-target="daily" onclick={() => actions.open('daily')}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <rect x="4" y="5" width="16" height="15" rx="2" />
          <path d="M8 3v4m8-4v4M4 10h16m-11 4h2m4 0h2m-8 3h2m4 0h2" />
        </svg>
        <span>Daily</span>
      </button>
      <button type="button" class="menu-button" id="endlessBtn" onclick={() => actions.endless()}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>
        <span>Endless</span>
      </button>
      <button type="button" class="menu-button" id="weeklyBtn" onclick={() => actions.weekly()}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16v13H4zM8 4v6m8-6v6M4 12h16"/></svg>
        <span>Weekly</span>
      </button>
    </div>
    <div class="title-footer">
      <button
        type="button"
        class="contract-button mutator-button"
        id="mutatorBtn" onclick={() => actions.mutator()}
        title={$mutator.desc} data-tone={$mutator.tone}
        aria-label={`Run mutator: ${$mutator.name}. ${$mutator.desc} Tap to change.`}
      >
        <span>MUTATOR</span><b>{$mutator.name}</b>
      </button>
      <button
        type="button"
        class="contract-button"
        id="contractBtn" onclick={() => actions.contract()}
        title={$contract.desc} data-tone={$contract.tone} aria-label={`Run contract: ${$contract.name}. ${$contract.desc} Tap to change.`}
      >
        <span>CONTRACT</span><b id="contractName">{$contract.name}</b
        ><span class="contract-medal" id="contractMedal" hidden={!$contract.medal} data-tier={$contract.medalTier}>{$contract.medal}</span>
      </button>
      <button
        type="button"
        class="menu-text-button"
        data-menu-target="exit" onclick={() => actions.open('exit')}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M13 5h7v14h-7M3 12h12m-4-4 4 4-4 4" />
        </svg>
        Quit
      </button>
    </div>
  </div>
</section>
