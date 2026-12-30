<script>
  import Icon from "./Icon.svelte";
  let { heist } = $props();
</script>

{#if $heist.options.length}
  <div class="route-panel" aria-live="off">
    <div class="route-caption">
      <strong>{$heist.checkpoint ? 'EXTRACTION CHECKPOINT' : 'CHOOSE YOUR ROUTE'}</strong>
      <span>{$heist.distance} m</span>
    </div>
    <div class="route-options">
      {#each $heist.options as route, lane (route.id)}
        <div class={["route-option", { selected: $heist.lane === lane }]} data-tone={route.tone}>
          <span class="route-lane">{['LEFT', 'CENTRE', 'RIGHT'][lane]}</span>
          <strong><Icon name={route.id} size={16} /> {route.name}</strong>
          <small>{route.detail}</small>
        </div>
      {/each}
    </div>
    <div class="route-instruction">Steer into a lane to choose</div>
  </div>
{/if}
