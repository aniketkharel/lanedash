<script>
  let { shell, draft, actions } = $props();
</script>

<section
  id="draftScreen"
  class="overlay overlay-dark"
  data-menu-screen="draft"
  aria-label="Choose a run upgrade"
  inert={$shell.overlay !== "draft"}
>
  <div class="panel draft-panel">
    <div class="draft-head">
      <div>
        <h2>BUILD YOUR RUN</h2>
        <p>Pick one upgrade to keep for this run.</p>
      </div>
      <button class="menu-text-button draft-end" type="button" data-menu-home onclick={() => actions.home()}>End run</button>
    </div>
    <div id="draftOptions" class="draft-options">
      {#each $draft.offers as offer (offer.id)}
        <button type="button" class="draft-choice" data-upgrade={offer.id} onclick={() => $draft.choose?.(offer.id)}>
          <span class="upgrade-symbol" aria-hidden="true">{offer.symbol}</span>
          <span><strong>{offer.name} · LV {offer.level}</strong><small>{offer.detail}</small>
            {#if offer.synergies?.length}<em class="synergy-hint">✦ SYNERGY · {offer.synergies.map(synergy => synergy.name).join(" + ")}</em>{/if}
          </span>
        </button>
      {/each}
    </div>
    <p id="draftBuild" class="draft-build">{$draft.build}</p>
  </div>
</section>
