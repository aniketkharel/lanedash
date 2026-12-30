<script>
  import Title from './screens/Title.svelte';
  import Settings from './screens/Settings.svelte';
  import Garage from './screens/Garage.svelte';
  import Daily from './screens/Daily.svelte';
  import Controls from './screens/Controls.svelte';
  import Exit from './screens/Exit.svelte';
  import Over from './screens/Over.svelte';
  import Draft from './screens/Draft.svelte';
  import Pause from './screens/Pause.svelte';
  import RaceHud from './components/RaceHud.svelte';
  import Effects from './components/Effects.svelte';
  import WeatherLayer from './components/WeatherLayer.svelte';
  let { ui, actions } = $props();
  let { shell, race, raid, perk, settings, daily, draft, garage, result, contract, mutator, pause, install, effects, heist } = $derived(ui);
</script>

<main class="page">
  <section
    id="stage"
    class={["stage", { boosting: $effects.boosting, fever: $effects.fever }]}
    data-state={$shell.state}
    data-overlay={$shell.overlay}
    data-cycle={$shell.cycle}
    data-biome={$shell.biome}
    data-weather={$shell.weather}
    data-reduced-motion={$settings.reducedMotion ? "true" : "false"}
    data-colorblind={$settings.colorblind ? "true" : "false"}
    data-left-handed={$settings.leftHanded ? "true" : "false"}
    aria-label="Scattershift game"
  >
    <canvas id="sky" class="layer layer-sky" aria-hidden="true"></canvas>
    <canvas id="game" class="layer layer-game" aria-hidden="true"></canvas>
    <canvas id="enemyMarkers" class="layer layer-enemy-markers" aria-hidden="true"></canvas>

    {#if $install.updateReady}
      <button type="button" class="update-banner" id="updateBanner" onclick={() => actions.updateApp()}>
        UPDATE READY · RESTART
      </button>
    {/if}

    <WeatherLayer weather={$shell.weather} />

    <Effects {effects} />

    <RaceHud {race} {raid} {perk} {actions} {effects} {heist} />

    <div class="corner-actions">
      <button
        type="button"
        class={["icon-btn", { muted: $shell.muted }]}
        id="muteBtn" onclick={() => actions.mute()}
        aria-label={$shell.muted ? "Unmute sound" : "Mute sound"}
        aria-pressed={$shell.muted}
        title={$shell.muted ? "Unmute (M)" : "Mute (M)"}
      >
        <svg class="ico ico-sound" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M4 9.5v5h3.6l4.9 3.8V5.7L7.6 9.5H4z" />
          <path d="M15.8 9.2a4 4 0 0 1 0 5.6" />
          <path d="M18.3 6.7a7.5 7.5 0 0 1 0 10.6" />
        </svg>
        <svg class="ico ico-muted" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M4 9.5v5h3.6l4.9 3.8V5.7L7.6 9.5H4z" />
          <path d="M16.2 9.6l4.8 4.8M21 9.6l-4.8 4.8" />
        </svg>
      </button>
      <button
        type="button"
        class="icon-btn"
        id="pauseBtn" onclick={() => actions.pause()}
        aria-label="Pause game"
        title="Pause (P)"
      >
        <svg class="ico ico-pause" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M8.5 6v12M15.5 6v12" />
        </svg>
      </button>
    </div>

    <Title {shell} {settings} {actions} {contract} {mutator} {install} />

    <Settings {shell} {settings} {actions} />

    <Garage {shell} {actions} {garage} />

    <Daily {shell} {daily} {actions} />

    <Controls {shell} {settings} {actions} />

    <Exit {shell} {actions} />

    <Over {shell} {actions} {result} />

    <Draft {shell} {draft} {actions} />

    <Pause {shell} {settings} {actions} {pause} {heist} />

    <div id="fatal" class="fatal" hidden={!$shell.fatal}>{$shell.fatal}</div>
  </section>
</main>
