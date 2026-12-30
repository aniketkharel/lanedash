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
      <span class="draft-status">RACE PAUSED</span>
      <h2>CHOOSE AN UPGRADE</h2>
      <p>Choose one bonus for this raid. Driving resumes after your selection.</p>
    </div>
    <div id="draftOptions" class="draft-options">
      {#each $draft.offers as offer (offer.id)}
        <button type="button" class="draft-choice" data-upgrade={offer.id} data-initial-focus={offer.id === $draft.offers[0]?.id ? "" : undefined} onclick={() => $draft.choose?.(offer.id)}>
          <span class="upgrade-symbol" aria-hidden="true">{offer.symbol}</span>
          <span><strong>{offer.name} · LV {offer.level}</strong><small>{offer.detail}</small>
            {#if offer.synergies?.length}<em class="synergy-hint">✦ SYNERGY · {offer.synergies.map(synergy => synergy.name).join(" + ")}</em>{/if}
          </span>
        </button>
      {/each}
    </div>
    {#if $draft.build}<p id="draftBuild" class="draft-build">ACTIVE · {$draft.build}</p>{/if}
    <button class="menu-button draft-later" type="button" onclick={() => actions.deferUpgrade()}>Continue driving · choose later</button>
  </div>
</section>
