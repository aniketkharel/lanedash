<script>
  import { TOUCH_STEERING } from "../../core/config.js";
  let { shell, settings, actions } = $props();
</script>

<section
  id="settingsScreen"
  class="overlay overlay-menu"
  data-menu-screen="settings"
  aria-label="Settings"
  inert={$shell.overlay !== "settings"}
>
  <div class="menu-shell">
    <header class="menu-header">
      <button type="button" class="menu-back" data-menu-back onclick={() => actions.back()}>
        <span aria-hidden="true">←</span> Back
      </button>
      <h2>Settings</h2>
      <a
        class="menu-icon-link"
        href="https://github.com/aniketkharel/lanedash"
        target="_blank"
        rel="noopener noreferrer"
        aria-label="View game source on GitHub"
        title="View source on GitHub"
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path
            fill="currentColor"
            d="M12 .5C5.73.5.5 5.73.5 12c0 5.08 3.29 9.39 7.86 10.91.58.11.79-.25.79-.56 0-.28-.01-1.02-.02-2-3.2.7-3.88-1.54-3.88-1.54-.52-1.33-1.28-1.68-1.28-1.68-1.05-.72.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.77 2.7 1.26 3.36.96.1-.75.4-1.26.73-1.55-2.55-.29-5.23-1.28-5.23-5.7 0-1.26.45-2.29 1.19-3.1-.12-.29-.52-1.46.11-3.05 0 0 .97-.31 3.18 1.18a11.1 11.1 0 0 1 5.8 0c2.21-1.49 3.18-1.18 3.18-1.18.63 1.59.23 2.76.11 3.05.74.81 1.19 1.84 1.19 3.1 0 4.43-2.69 5.41-5.25 5.69.41.35.78 1.05.78 2.12 0 1.53-.01 2.76-.01 3.14 0 .31.21.67.8.56A11.51 11.51 0 0 0 23.5 12C23.5 5.73 18.27.5 12 .5z"
          />
        </svg>
      </a>
    </header>
    <div class="menu-card steering-card">
      <div class="setting-label" id="touchSteeringLabel">
        <span>Steering sensitivity</span><strong data-steering-current>{TOUCH_STEERING[$settings.steering].label}</strong>
      </div>
      <div class="steering-presets" role="group" aria-labelledby="touchSteeringLabel" aria-describedby="touchSteeringHint">
        {#each Object.entries(TOUCH_STEERING) as [id, preset]}
          <button type="button" class="menu-button" data-touch-steering={id} onclick={() => actions.steering(id)} aria-pressed={$settings.steering === id} data-initial-focus={$settings.steering === id ? "" : undefined}>{preset.label}</button>
        {/each}
      </div>
      <p class="steering-hint" id="touchSteeringHint" data-steering-hint aria-live="polite">{TOUCH_STEERING[$settings.steering].description}</p>
      <div class="setting-row sound-row auto-fire-row">
        <span id="autoFireLabel">Auto fire (raid)</span>
        <button type="button" class="sound-switch" id="settingsAutoFire" onclick={() => actions.autoFire()} role="switch" aria-checked={$settings.autoFire} aria-labelledby="autoFireLabel">
          <span id="autoFireValue">{$settings.autoFire ? "On" : "Off"}</span><span class="switch-track" aria-hidden="true"><i></i></span>
        </button>
      </div>
    </div>
    <div class="menu-card settings-card">
      <div class="setting-row volume-row">
        <div class="setting-label">
          <label for="musicSlider">Music</label
          ><output id="musicValue" for="musicSlider">{$settings.musicVolume}%</output>
        </div>
        <input
          class="menu-range"
          type="range"
          id="musicSlider" oninput={(event) => actions.music(Number(event.currentTarget.value))}
          min="0"
          max="100"
          step="5"
          value={$settings.musicVolume} style:--range-fill={`${$settings.musicVolume}%`}
        />
      </div>
      <div class="setting-row volume-row">
        <div class="setting-label">
          <label for="effectsSlider">Effects</label
          ><output id="effectsValue" for="effectsSlider">{$settings.effectsVolume}%</output>
        </div>
        <input
          class="menu-range"
          type="range"
          id="effectsSlider" oninput={(event) => actions.effects(Number(event.currentTarget.value))}
          min="0"
          max="100"
          step="5"
          value={$settings.effectsVolume} style:--range-fill={`${$settings.effectsVolume}%`}
        />
      </div>
      <div class="setting-row sound-row">
        <span id="soundLabel">Sound</span>
        <button
          type="button"
          class="sound-switch"
          id="settingsSound" onclick={() => actions.mute()}
          role="switch"
          aria-checked={!$shell.muted}
          aria-labelledby="soundLabel"
        >
          <span id="soundValue">{$shell.muted ? "Off" : "On"}</span
          ><span class="switch-track" aria-hidden="true"><i></i></span>
        </button>
      </div>
      <div class="setting-row sound-row" id="hapticsRow" hidden={!$settings.hapticsSupported}>
        <span id="hapticsLabel">Haptic feedback</span>
        <button
          type="button"
          class="sound-switch"
          id="settingsHaptics" onclick={() => actions.haptics()}
          role="switch"
          aria-checked={$settings.haptics} disabled={!$settings.hapticsSupported}
          aria-labelledby="hapticsLabel"
        >
          <span id="hapticsValue">{$settings.haptics ? "On" : "Off"}</span
          ><span class="switch-track" aria-hidden="true"><i></i></span>
        </button>
      </div>
      <div class="setting-row sound-row">
        <span id="motionLabel">Reduce motion</span>
        <button type="button" class="sound-switch" id="settingsMotion" onclick={() => actions.reducedMotion()} role="switch" aria-checked={$settings.reducedMotion} aria-labelledby="motionLabel">
          <span>{$settings.reducedMotion ? "On" : "Off"}</span><span class="switch-track" aria-hidden="true"><i></i></span>
        </button>
      </div>
      <div class="setting-row sound-row">
        <span id="colorblindLabel">Colorblind hazard cues</span>
        <button type="button" class="sound-switch" id="settingsColorblind" onclick={() => actions.colorblind()} role="switch" aria-checked={$settings.colorblind} aria-labelledby="colorblindLabel">
          <span>{$settings.colorblind ? "On" : "Off"}</span><span class="switch-track" aria-hidden="true"><i></i></span>
        </button>
      </div>
      <div class="setting-row sound-row">
        <span id="leftHandedLabel">Left-handed touch buttons</span>
        <button type="button" class="sound-switch" id="settingsLeftHanded" onclick={() => actions.leftHanded()} role="switch" aria-checked={$settings.leftHanded} aria-labelledby="leftHandedLabel">
          <span>{$settings.leftHanded ? "On" : "Off"}</span><span class="switch-track" aria-hidden="true"><i></i></span>
        </button>
      </div>
    </div>
    <div class="menu-grid">
      <button
        type="button"
        class="menu-button"
        data-menu-target="garage" onclick={() => actions.open('garage')}
      >
        Garage <span aria-hidden="true">›</span>
      </button>
      <button
        type="button"
        class="menu-button"
        data-menu-target="controls" onclick={() => actions.open('controls')}
      >
        Controls <span aria-hidden="true">›</span>
      </button>
    </div>
  </div>
</section>
