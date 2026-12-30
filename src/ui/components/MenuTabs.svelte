<script>
  import Icon from "./Icon.svelte";
  let { label, options, active, onselect } = $props();
</script>

<div class="section-tabs" role="group" aria-label={label}>
  {#each options as option (option.id)}
    <button type="button" class="section-tab" data-section={option.id}
      aria-pressed={active === option.id} onclick={() => onselect(option.id)}>
      <Icon name={option.id} size={19} /><span>{option.label}</span>
    </button>
  {/each}
</div>
