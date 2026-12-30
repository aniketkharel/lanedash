<script>
  import Icon from "../components/Icon.svelte";
  import { GRAPHICS_QUALITY, TOUCH_STEERING, VEHICLE_MODELS } from '../../core/config.js';
  import MenuTabs from '../components/MenuTabs.svelte';

  let { shell, settings, actions } = $props();
  let section = $state('driving');
  const sections = [
    { id: 'driving', label: 'Driving' },
    { id: 'vehicle', label: 'Vehicle' },
    { id: 'audio', label: 'Audio' },
    { id: 'display', label: 'Display' },
  ];
</script>

<section id="settingsScreen" class="overlay overlay-menu sectioned-menu"
  data-menu-screen="settings" aria-label="Settings" inert={$shell.overlay !== "settings"}>
  <div class="menu-shell sectioned-shell settings-shell">
    <header class="sectioned-header">
      <h2>Settings</h2>
      <button type="button" class="menu-back icon-back" aria-label="Back" title="Back" data-menu-back onclick={() => actions.back()}>
        <Icon name="back" size={21} />
      </button>
    </header>

    <MenuTabs label="Settings sections" options={sections} active={section} onselect={id => section = id} />

    {#if section === 'driving'}
      <div class="menu-card steering-card">
        <div class="setting-label" id="touchSteeringLabel">
          <span>Steering sensitivity</span><strong data-steering-current>{TOUCH_STEERING[$settings.steering].label}</strong>
        </div>
        <div class="steering-presets" role="group" aria-labelledby="touchSteeringLabel" aria-describedby="touchSteeringHint">
          {#each Object.entries(TOUCH_STEERING) as [id, preset]}
            <button type="button" class="menu-button" data-touch-steering={id} onclick={() => actions.steering(id)}
              aria-pressed={$settings.steering === id} data-initial-focus={$settings.steering === id ? "" : undefined}>
              {preset.label}
            </button>
          {/each}
        </div>
        <p class="steering-hint" id="touchSteeringHint" data-steering-hint aria-live="polite">{TOUCH_STEERING[$settings.steering].description}</p>
      </div>
      <div class="menu-card settings-card">
        <div class="setting-row sound-row">
          <span id="autoFireLabel">Auto fire (raid)</span>
          <button type="button" class="sound-switch" id="settingsAutoFire" onclick={() => actions.autoFire()}
            role="switch" aria-checked={$settings.autoFire} aria-labelledby="autoFireLabel">
            <span id="autoFireValue">{$settings.autoFire ? "On" : "Off"}</span><span class="switch-track" aria-hidden="true"><i></i></span>
          </button>
        </div>
        <div class="setting-row sound-row">
          <span id="leftHandedLabel">Left-handed controls</span>
          <button type="button" class="sound-switch" id="settingsLeftHanded" onclick={() => actions.leftHanded()}
            role="switch" aria-checked={$settings.leftHanded} aria-labelledby="leftHandedLabel">
            <span>{$settings.leftHanded ? "On" : "Off"}</span><span class="switch-track" aria-hidden="true"><i></i></span>
          </button>
        </div>
      </div>
    {:else if section === 'vehicle'}
      <div class="menu-card vehicle-model-card">
        <div class="setting-label" id="vehicleModelLabel"><span>Vehicle</span><strong>{VEHICLE_MODELS[$settings.vehicleModel].label}</strong></div>
        <div class="vehicle-model-options" role="group" aria-labelledby="vehicleModelLabel">
          {#each Object.entries(VEHICLE_MODELS) as [id, model]}
            <button type="button" class="menu-button" data-vehicle-model={id} aria-pressed={$settings.vehicleModel === id} onclick={() => actions.vehicleModel(id)}>
              <Icon name={model.icon} size={27} /><span>{model.label}</span><small>{model.description}</small>
            </button>
          {/each}
        </div>
        <p class="steering-hint">{$shell.state === 'paused' ? 'Selection applies to your next run.' : 'Choose your ride. Daily and Weekly runs use the car.'}</p>
      </div>
    {:else if section === 'audio'}
      <div class="menu-card settings-card">
        <div class="setting-row volume-row">
          <div class="setting-label"><label for="musicSlider">Music</label><output id="musicValue" for="musicSlider">{$settings.musicVolume}%</output></div>
          <input class="menu-range" type="range" id="musicSlider" oninput={event => actions.music(Number(event.currentTarget.value))}
            min="0" max="100" step="5" value={$settings.musicVolume} style:--range-fill={$settings.musicVolume + '%'} />
        </div>
        <div class="setting-row volume-row">
          <div class="setting-label"><label for="effectsSlider">Effects</label><output id="effectsValue" for="effectsSlider">{$settings.effectsVolume}%</output></div>
          <input class="menu-range" type="range" id="effectsSlider" oninput={event => actions.effects(Number(event.currentTarget.value))}
            min="0" max="100" step="5" value={$settings.effectsVolume} style:--range-fill={$settings.effectsVolume + '%'} />
        </div>
        <div class="setting-row sound-row">
          <span id="soundLabel">Sound</span>
          <button type="button" class="sound-switch" id="settingsSound" onclick={() => actions.mute()}
            role="switch" aria-checked={!$shell.muted} aria-labelledby="soundLabel">
            <span id="soundValue">{$shell.muted ? "Off" : "On"}</span><span class="switch-track" aria-hidden="true"><i></i></span>
          </button>
        </div>
        <div class="setting-row sound-row" id="hapticsRow" hidden={!$settings.hapticsSupported}>
          <span id="hapticsLabel">Haptic feedback</span>
          <button type="button" class="sound-switch" id="settingsHaptics" onclick={() => actions.haptics()}
            role="switch" aria-checked={$settings.haptics} disabled={!$settings.hapticsSupported} aria-labelledby="hapticsLabel">
            <span id="hapticsValue">{$settings.haptics ? "On" : "Off"}</span><span class="switch-track" aria-hidden="true"><i></i></span>
          </button>
        </div>
      </div>
    {:else}
      <div class="menu-card graphics-card">
        <div class="setting-label" id="graphicsQualityLabel">
          <span><Icon name="display" size={16} /> Graphics quality</span>
          <strong>{GRAPHICS_QUALITY[$settings.graphicsQuality].label}</strong>
        </div>
        <div class="steering-presets graphics-presets" role="group" aria-labelledby="graphicsQualityLabel" aria-describedby="graphicsQualityHint">
          {#each Object.entries(GRAPHICS_QUALITY) as [id, preset]}
            <button type="button" class="menu-button" data-graphics-quality={id} onclick={() => actions.graphicsQuality(id)}
              aria-pressed={$settings.graphicsQuality === id}>{preset.label}</button>
          {/each}
        </div>
        <p class="steering-hint" id="graphicsQualityHint" aria-live="polite">{GRAPHICS_QUALITY[$settings.graphicsQuality].description}</p>
      </div>
      <div class="menu-card settings-card">
        <div class="setting-row sound-row">
          <span id="motionLabel">Reduce motion</span>
          <button type="button" class="sound-switch" id="settingsMotion" onclick={() => actions.reducedMotion()}
            role="switch" aria-checked={$settings.reducedMotion} aria-labelledby="motionLabel">
            <span>{$settings.reducedMotion ? "On" : "Off"}</span><span class="switch-track" aria-hidden="true"><i></i></span>
          </button>
        </div>
        <div class="setting-row sound-row">
          <span id="colorblindLabel">Colourblind hazard cues</span>
          <button type="button" class="sound-switch" id="settingsColorblind" onclick={() => actions.colorblind()}
            role="switch" aria-checked={$settings.colorblind} aria-labelledby="colorblindLabel">
            <span>{$settings.colorblind ? "On" : "Off"}</span><span class="switch-track" aria-hidden="true"><i></i></span>
          </button>
        </div>
      </div>
    {/if}

    <div class="menu-grid settings-links">
      <button type="button" class="menu-button" data-menu-target="controls" onclick={() => actions.open('controls')}><Icon name="shortcuts" /> Controls</button>
      <button type="button" class="menu-button" data-menu-target="garage" onclick={() => actions.open('garage')}><Icon name="car" /> Garage</button>
    </div>
    <a class="settings-source" href="https://github.com/aniketkharel/lanedash" target="_blank" rel="noopener noreferrer">View source on GitHub ↗</a>
  </div>
</section>
