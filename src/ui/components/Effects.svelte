<script>
  let { effects } = $props();
</script>

{#key $effects.edge?.id}
  <div id="edgeFx" class={["fx fx-edge", $effects.edge?.tone, { show: !!$effects.edge }]} aria-hidden="true"></div>
{/key}
<div class="fx fx-boost" aria-hidden="true"></div>
{#key $effects.hit}
  <div class={["fx fx-hit", { show: !!$effects.hit }]} aria-hidden="true"></div>
{/key}
<div class="fx fx-vignette" aria-hidden="true"></div>

<div role="status" aria-live="polite">
{#key $effects.toast?.id}
<div id="toast" class={["toast", $effects.toast?.icon === 'ammo' ? 'ammo-tone' : $effects.toast?.icon === 'nitro' ? 'nitro-tone' : $effects.toast?.tone, { show: !!$effects.toast }]}>
  {#if $effects.toast}
    {#if $effects.toast.icon}
      <img src={"./assets/icons/hud/" + $effects.toast.icon + ".svg"} alt={$effects.toast.icon === 'nitro' ? 'Nitro' : 'Ammo'} />
    {/if}
    {$effects.toast.text}
  {/if}
</div>
{/key}
</div>

<div id="burstLayer" class="burst-layer" aria-hidden="true">
  {#each $effects.sparks as spark (spark.id)}
    <i class="spark" style:--dx={spark.dx + 'px'} style:--dy={spark.dy + 'px'} style:--size={spark.size + 'px'} style:--color={spark.color} style:--delay={spark.delay + 'ms'}></i>
  {/each}
</div>
<div id="scorePops" class="score-pops" aria-hidden="true">
  {#each $effects.pops as pop (pop.id)}
    <span class={["score-pop", pop.tone]} style:--pop-x={pop.x + '%'} style:--pop-y={pop.y + '%'}>{pop.text}</span>
  {/each}
</div>
{#key $effects.coach}
  <div id="touchCoach" class={["touch-coach", { show: !!$effects.coach }]} role="status" aria-live="polite">
    {$effects.coachText || "Drag to steer · Pause to adjust sensitivity"}
  </div>
{/key}
