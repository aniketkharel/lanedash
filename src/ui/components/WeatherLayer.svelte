<script>
  let { weather = '' } = $props();
</script>

{#if weather}
  <div class="weather-layer" data-weather={weather} aria-hidden="true"></div>
{/if}
