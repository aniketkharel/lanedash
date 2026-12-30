<script>
  let { shell, actions } = $props();
</script>

<section
  id="exitScreen"
  class="overlay overlay-menu"
  data-menu-screen="exit"
  aria-label="Quit"
  inert={$shell.overlay !== "exit"}
>
  <div class="menu-shell exit-shell">
    <header class="menu-header">
      <h2>See you next run</h2>
    </header>
    <div class="menu-card exit-card">
      <p>
        Your best score and settings are saved. You can close this tab
        whenever you're ready.
      </p>
      <button
        type="button"
        class="cta menu-primary"
        data-menu-home onclick={() => actions.home()}
        data-initial-focus
      >
        Return to menu
      </button>
    </div>
  </div>
</section>
