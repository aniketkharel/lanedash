<script>
  let { name, size = 18 } = $props();
  const paths = {
    back: 'M19 12H5m6-6-6 6 6 6',
    car: 'M4 16v-5l2-5h12l2 5v5H4m2 0v2m12-2v2M4 11h16M7 14h2m6 0h2',
    vehicle: 'M4 16v-5l2-5h12l2 5v5H4m2 0v2m12-2v2M4 11h16M7 14h2m6 0h2',
    quad: 'M5 4h3v5H5zM16 4h3v5h-3zM5 15h3v5H5zM16 15h3v5h-3zM9 6h6l1 4v4l-1 4H9l-1-4v-4zM8 8h8M10 13h4',
    bike: 'M5 14a4 4 0 1 0 0 8 4 4 0 0 0 0-8m14 0a4 4 0 1 0 0 8 4 4 0 0 0 0-8M5 18l5-9 4 2 5 7M10 9l-2-3h5m4 5-1-6h4M5 18h8l4-7',
    gear: 'M14 6a5 5 0 0 0-7 6l-4 4 4 4 4-4a5 5 0 0 0 6-7l-3 3-3-3z',
    progress: 'M4 20V4m0 16h16M7 16l4-5 4 2 5-7m-5 0h5v5',
    codex: 'M3 5h7l2 3 2-3h7v14h-7l-2 2-2-2H3zM12 8v13',
    driving: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18ZM3 12h18m-9 0v9m-5-9 5 5 5-5',
    drive: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18ZM3 12h18m-9 0v9',
    audio: 'M4 9v6h4l5 4V5L8 9H4m12-1a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14',
    display: 'M3 4h18v13H3zM8 21h8m-4-4v4',
    shortcuts: 'M3 6h18v12H3zM6 9h2m3 0h2m3 0h2M6 12h2m3 0h2m3 0h2M8 15h8',
    machines: 'M5 8h14v11H5zM12 8V4m-3 0h6M8 12h1m6 0h1M9 16h6',
    synergies: 'M9 7 5 3 2 6l5 5m8 6 4 4 3-3-5-5M8 16l8-8m-6 0 6 6',
    shield: 'M12 3 4 6v6c0 5 8 9 8 9s8-4 8-9V6zM8 12l3 3 5-6',
    streak: 'M12 3c3 4 2 6 4 7l2-3c4 6 1 14-6 14-8 0-10-8-5-13 0 4 3 4 3 1z',
    salvage: 'm12 2 9 6-3 10-6 4-6-4L3 8zM3 8h18M6 18l6-10 6 10',
    upgrade: 'M12 2l2.5 7.5L22 12l-7.5 2.5L12 22l-2.5-7.5L2 12l7.5-2.5z',
    extract: 'M3 4h11v16H3m9-8h9m-4-4 4 4-4 4',
    supply: 'M4 9h16v11H4zM8 9V5h8v4m-7 5h6m-3-3v6',
    chain: 'm9 7-2-2a4 4 0 0 0-6 6l4 4a4 4 0 0 0 6 0l2-2m2 4 2 2a4 4 0 0 0 6-6l-4-4a4 4 0 0 0-6 0l-2 2',
    ambush: 'M12 3v3m0 12v3M3 12h3m12 0h3M12 6a6 6 0 1 0 0 12 6 6 0 0 0 0-12zM12 10v4m-2-2h4',
  };
</script>
{#if paths[name]}
  <svg class="ui-symbol" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d={paths[name]} /></svg>
{/if}
