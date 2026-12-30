<script>
  import { TOUCH_STEERING } from "../../core/config.js";
  let { shell, settings, actions, pause, heist } = $props();
</script>

<section
  id="pauseScreen"
  class="overlay overlay-dark"
  data-menu-screen="pause"
  aria-label="Paused"
  inert={$shell.overlay !== "pause"}
>
  <div class="panel pause-panel">
    <h2 class="pause-title">PAUSED</h2>
    <p class={["run-objective", { complete: $pause.objective?.complete }]} id="pausedObjective" hidden={!$pause.objective}>{$pause.objective?.text}</p>
    <div class="pause-steering">
      <div class="setting-label" id="pauseSteeringLabel"><span>Steering sensitivity</span><strong data-steering-current>{TOUCH_STEERING[$settings.steering].label}</strong></div>
      <div class="steering-presets" role="group" aria-labelledby="pauseSteeringLabel" aria-describedby="pauseSteeringHint">
        {#each Object.entries(TOUCH_STEERING) as [id, preset]}
          <button type="button" class="menu-button" data-touch-steering={id} onclick={() => actions.steering(id)} aria-pressed={$settings.steering === id}>{preset.label}</button>
        {/each}
      </div>
      <p id="pauseSteeringHint" class="steering-hint" data-steering-hint aria-live="polite">{TOUCH_STEERING[$settings.steering].description}</p>
    </div>
    {#if $pause.upgrade}<button type="button" class="menu-button" onclick={() => { actions.resume(); actions.upgrade(); }}>Choose available upgrade</button>{/if}
    <button type="button" class="cta" id="resumeBtn" onclick={() => actions.resume()} data-initial-focus>
      <span>RESUME</span>
      <kbd>P</kbd>
    </button>
    <button
      type="button"
      class="menu-button"
      data-menu-target="settings" onclick={() => actions.open('settings')}
    >
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m10 3-.6 2.6-2 .9-2.4-1.3-2.1 3.6 2.1 1.8v2.8l-2.1 1.8L5 19l2.4-1.3 2 .9.6 2.4h4l.6-2.4 2-.9 2.4 1.3 2.1-3.8-2.1-1.8v-2.8l2.1-1.8L19 5.2l-2.4 1.3-2-.9L14 3z"/><circle cx="12" cy="12" r="3.2"/></svg>
      All settings
    </button>
    {#if $heist.enabled && $heist.salvage > 0}<p class="heist-salvage">Ending the run forfeits {$heist.salvage} unsecured salvage.</p>{/if}
    <button type="button" class="menu-button" data-menu-home onclick={() => actions.home()}>
      End run · Main menu
    </button>
  </div>
</section>
