<script>
  let { shell, actions, result } = $props();
</script>

<section
  id="overScreen"
  class="overlay overlay-dark"
  data-menu-screen="over"
  aria-label="Run over"
  inert={$shell.overlay !== "over"}
>
  <div class="panel over-panel">
    <div class="over-head">
      <h2 class="over-title" id="resultTitle">{$result.title}</h2>
      <div class="final-score" id="finalScore">{$result.score}</div>
      <p class={["newbest", { show: $result.isNewBest }]} id="newBest">NEW BEST</p>
      <p class="run-daily" id="runDaily" hidden={!$result.daily}>{$result.daily}</p>
      <p class="run-daily run-weekly" id="runWeekly" hidden={!$result.weekly}>{$result.weekly}</p>
    </div>

    <div class="result-badges" id="runBadges">
      <span class={["medal-badge", { "new-medal": $result.medal?.isNew }]} id="runMedal" hidden={!$result.medal} data-tier={$result.medal?.tier}
        ><i class="medal-dot"></i
        ><span
          ><b id="runMedalLabel">{$result.medal?.label}</b
          ><small id="runMedalHint">{$result.medal?.hint}</small></span
      ></span>
      <span class="contract-badge" id="runContract" hidden={!$result.contract} data-tone={$result.contract?.tone}>{$result.contract?.name}</span>
      <span class="contract-badge mutator-badge" id="runMutator" hidden={!$result.mutator} data-tone={$result.mutator?.tone}>{$result.mutator?.name}</span>
    </div>

    <div class="stats">
      <div><span>BEST</span><b id="finalBest">{$result.best}</b></div>
      <div><span>DISTANCE</span><b id="statDistance">{$result.distance} m</b></div>
      <div><span>COINS</span><b id="statCoins">{$result.coins}</b></div>
      <div><span>CLOSE CALLS</span><b id="statClose">{$result.closeCalls}</b></div>
      <div><span>NITRO</span><b id="statNitro">{$result.nitros}</b></div>
      <div><span>SMASHED</span><b id="statSmashed">{$result.smashed}</b></div>
    </div>

    {#if $result.heist}
      <div class={["heist-result", { secured: $result.heist.outcome !== 'lost' }]}>
        <span>{$result.heist.outcome === 'lost' ? 'SALVAGE LOST' : 'SALVAGE SECURED'}</span>
        <strong>{$result.heist.outcome === 'lost' ? $result.heist.salvage : '+' + $result.heist.secured} <small>COINS</small></strong>
        <span>{$result.heist.routes} routes chosen · regular coins kept</span>
      </div>
    {/if}
    <p class="run-highlights" id="runHighlights" hidden={!$result.highlights}>{$result.highlights}</p>

    {#if $result.raid || $result.perk || $result.objective || $result.rewards.length}
      <details class="over-report" id="runReport">
        <summary>
          <span>RUN REPORT</span>
          <span class="over-report-count">{$result.rewards.length + ($result.raid ? 1 : 0) + ($result.perk ? 1 : 0) + ($result.objective ? 1 : 0)}</span>
        </summary>
        <div class="over-report-body">
          {#if $result.raid}
            <div id="raidResult" class="raid-result">{$result.raid}</div>
            {#if $result.progression}
              <button type="button" id="raidGarageBtn" class="menu-button raid-garage-btn" data-menu-target="garage" onclick={() => actions.open('garage')}>{$result.progression}</button>
            {/if}
          {/if}
          {#if $result.perk}
            <div class="run-perks" id="runPerks">
              <div class="perk-caption">
                <span id="runPerkName">{$result.perk?.name}</span>
                <span id="runPerkRemaining">{$result.perk?.remaining}</span>
              </div>
              <div class="perk-line">
                <i class="perk-fill" id="runPerkFill" style:transform={`scaleX(${$result.perk?.progress ?? 0})`}></i>
              </div>
            </div>
          {/if}
          {#if $result.objective}
            <p class={["run-objective", { complete: $result.objective?.complete }]} id="runObjective">{$result.objective?.text}</p>
          {/if}
          {#if $result.rewards.length}
            <ul class="daily-done" id="runDailyGoals">{#each $result.rewards as reward}<li>{reward}</li>{/each}</ul>
          {/if}
        </div>
      </details>
    {/if}

    <div class="over-actions">
      <button
        type="button"
        class="cta"
        id="restartBtn" onclick={() => actions.restart()}
        data-initial-focus
      >
        <span>RUN IT BACK</span>
        <kbd>R</kbd>
      </button>
      <button type="button" class="menu-button over-menu-btn" id="shareBtn" onclick={() => actions.share()}>
        Share result
      </button>
      <button type="button" class="menu-button over-menu-btn" data-menu-home onclick={() => actions.home()}>
        Main menu
      </button>
    </div>
  </div>
</section>
