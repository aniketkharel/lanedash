<script>
  let { shell, actions } = $props();
</script>

<section
  id="controlsScreen"
  class="overlay overlay-menu"
  data-menu-screen="controls"
  aria-label="Controls"
  inert={$shell.overlay !== "controls"}
>
  <div class="menu-shell">
    <header class="menu-header">
      <button
        type="button"
        class="menu-back"
        data-menu-back onclick={() => actions.back()}
        data-initial-focus
      >
        <span aria-hidden="true">←</span> Back
      </button>
      <h2>Controls</h2>
    </header>
    <div class="menu-card controls-card">
      <div class="control-row">
        <span>Steer</span>
        <div class="control-binding">
          <span><kbd>A</kbd><kbd>D</kbd> <kbd>←</kbd><kbd>→</kbd></span
          ><small>Drag to move · choose your steering feel in Settings</small>
        </div>
      </div>
      <div class="control-row">
        <span>Boost</span>
        <div class="control-binding">
          <span><kbd>SPACE</kbd><kbd>SHIFT</kbd><kbd>↑</kbd></span
          ><small>Swipe up or tap nitro</small>
        </div>
      </div>
      <div class="control-row">
        <span>Fire</span>
        <div class="control-binding">
          <kbd>F</kbd><small>Tap ammo or enable Auto fire in Settings</small>
        </div>
      </div>
      <div class="control-row">
        <span>Pause</span>
        <div class="control-binding">
          <span><kbd>P</kbd><kbd>ESC</kbd></span
          ><small>Tap pause</small>
        </div>
      </div>
      <div class="control-row">
        <span>Restart</span>
        <div class="control-binding">
          <kbd>R</kbd><small>After a run</small>
        </div>
      </div>
      <div class="control-row">
        <span>Mute</span>
        <div class="control-binding">
          <kbd>M</kbd><small>Tap sound</small>
        </div>
      </div>
    </div>
  </div>
</section>
