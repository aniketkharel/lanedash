<script>
  let { shell, settings, actions } = $props();
  let capturing = $state('');

  const DEFAULTS = { left: 'KeyA', right: 'KeyD', boost: 'Space', fire: 'KeyF' };
  const LABELS = { KeyA: 'A', KeyB: 'B', KeyC: 'C', KeyD: 'D', KeyE: 'E', KeyF: 'F', KeyG: 'G', KeyQ: 'Q',
    KeyR: 'R', KeyS: 'S', KeyT: 'T', KeyW: 'W', KeyX: 'X', KeyZ: 'Z', Space: 'SPACE', ShiftLeft: 'SHIFT',
    ShiftRight: 'SHIFT', ArrowUp: 'UP', ArrowDown: 'DOWN', ArrowLeft: 'LEFT', ArrowRight: 'RIGHT' };
  let bindings = $derived({ ...DEFAULTS, ...($settings.bindings || {}) });
  const keyLabel = (code) => LABELS[code] || String(code || '?').replace(/^Key/, '').toUpperCase();

  $effect(() => {
    const action = capturing;
    if (!action) return;
    const onKey = (event) => {
      event.preventDefault();
      event.stopPropagation();
      if (event.code !== 'Escape') actions.bind(action, event.code);
      capturing = '';
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  });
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
          <span class="rebind-group">
            <button type="button" class={["rebind-btn", { listening: capturing === 'left' }]} onclick={() => { capturing = 'left'; }} aria-label={`Rebind steer left, currently ${keyLabel(bindings.left)}`}>{capturing === 'left' ? 'PRESS KEY' : keyLabel(bindings.left)}</button>
            <button type="button" class={["rebind-btn", { listening: capturing === 'right' }]} onclick={() => { capturing = 'right'; }} aria-label={`Rebind steer right, currently ${keyLabel(bindings.right)}`}>{capturing === 'right' ? 'PRESS KEY' : keyLabel(bindings.right)}</button>
          </span>
          <small>Arrow keys also work · drag on touch · left stick on gamepad</small>
        </div>
      </div>
      <div class="control-row">
        <span>Boost</span>
        <div class="control-binding">
          <button type="button" class={["rebind-btn", { listening: capturing === 'boost' }]} onclick={() => { capturing = 'boost'; }} aria-label={`Rebind boost, currently ${keyLabel(bindings.boost)}`}>{capturing === 'boost' ? 'PRESS KEY' : keyLabel(bindings.boost)}</button>
          <small>Shift / Up / W also work · swipe up or tap nitro · RT on gamepad</small>
        </div>
      </div>
      <div class="control-row">
        <span>Fire</span>
        <div class="control-binding">
          <button type="button" class={["rebind-btn", { listening: capturing === 'fire' }]} onclick={() => { capturing = 'fire'; }} aria-label={`Rebind fire, currently ${keyLabel(bindings.fire)}`}>{capturing === 'fire' ? 'PRESS KEY' : keyLabel(bindings.fire)}</button>
          <small>Tap ammo or enable Auto fire in Settings · A on gamepad</small>
        </div>
      </div>
      <div class="control-row">
        <span>Pause</span>
        <div class="control-binding">
          <span><kbd>P</kbd><kbd>ESC</kbd></span>
          <small>Tap pause · Start on gamepad</small>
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
