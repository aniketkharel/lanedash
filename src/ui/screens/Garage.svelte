<script>
  let { shell, actions, garage } = $props();
  let selectedWeapon = $derived($garage.weapons.find((weapon) => weapon.selected)?.name ?? '');
  let selectedGear = $derived($garage.equipment.find((gear) => gear.selected)?.name ?? '');
</script>

<section
  id="garageScreen"
  class="overlay overlay-menu garage-screen"
  data-menu-screen="garage"
  aria-label="Garage"
  inert={$shell.overlay !== "garage"}
>
  <div class="menu-shell garage-shell">
    <header class="menu-header">
      <button type="button" class="menu-back" data-menu-back onclick={() => actions.back()}>
        <span aria-hidden="true">←</span> Back
      </button>
      <h2>Garage</h2>
    </header>
    <div class="menu-card vehicle-card">
      <div class="setting-label"><span>Vehicle</span><strong id="garageCoins">{$garage.coins} coins</strong></div>
      <div id="vehicleOptions" class="vehicle-options" role="group" aria-label="Vehicle selection">
        {#each $garage.vehicles as vehicle (vehicle.id)}
          <button type="button" class="vehicle-choice" data-vehicle={vehicle.id} aria-pressed={vehicle.selected} aria-label={`${vehicle.name}: ${vehicle.ability}`} title={vehicle.ability} onclick={() => actions.vehicle(vehicle.id)}>
            <strong>{vehicle.name}</strong><span class="vehicle-cost">{vehicle.cost}</span>
          </button>
        {/each}
      </div>
      <p id="vehicleHint" class="paint-hint" aria-live="polite">{$garage.vehicleHint}</p>
    </div>
    <div class="menu-card loadout-card">
      <div class="setting-label"><span>Weapon</span><strong>{selectedWeapon}</strong></div>
      <div id="weaponOptions" class="loadout-options" role="group" aria-label="Weapon selection">
        {#each $garage.weapons as weapon (weapon.id)}
          <button type="button" class="vehicle-choice loadout-choice" data-weapon={weapon.id} aria-pressed={weapon.selected} aria-label={`${weapon.name}: ${weapon.detail}`} title={weapon.detail} onclick={() => actions.weapon(weapon.id)}>
            <strong>{weapon.name}</strong><span class="vehicle-cost">{weapon.cost}</span>
          </button>
        {/each}
      </div>
      <p id="weaponHint" class="paint-hint" aria-live="polite">{$garage.weaponHint}</p>
    </div>
    <div class="menu-card loadout-card">
      <div class="setting-label"><span>Equipment</span><strong>{selectedGear}</strong></div>
      <div id="equipmentOptions" class="loadout-options" role="group" aria-label="Equipment selection">
        {#each $garage.equipment as gear (gear.id)}
          <button type="button" class="vehicle-choice loadout-choice" data-equipment={gear.id} aria-pressed={gear.selected} aria-label={`${gear.name}: ${gear.detail}`} title={gear.detail} onclick={() => actions.gear(gear.id)}>
            <strong>{gear.name}</strong><span class="vehicle-cost">{gear.cost}</span>
          </button>
        {/each}
      </div>
      <p id="gearHint" class="paint-hint" aria-live="polite">{$garage.gearHint}</p>
    </div>
    <div class="menu-card garage-card">
      <div class="setting-label">
        <span>Car paint</span><strong id="paintName">{$garage.paintName}</strong>
      </div>
      <div
        class="paint-options"
        id="paintOptions"
        role="group"
        aria-label="Car paint options"
      >
        {#each $garage.paints as paint (paint.id)}
          <button type="button" class={["paint-choice", { locked: !paint.unlocked, denied: $garage.lockedPaint === paint.id }]} style:--paint={paint.color} data-paint={paint.id} aria-label={`${paint.name}${paint.unlocked ? '' : ' locked: ' + paint.title}`} aria-disabled={!paint.unlocked} aria-pressed={paint.selected} data-initial-focus={paint.selected ? "" : undefined} title={paint.title} onclick={() => actions.paint(paint.id)}>
            <span class="paint-swatch" aria-hidden="true"></span>
            {#if !paint.unlocked}<span class="paint-lock" aria-hidden="true">×</span>{/if}
          </button>
        {/each}
      </div>
      {#key $garage.denial}<p class={["paint-hint", { locked: !!$garage.lockedPaint, denied: !!$garage.lockedPaint }]} id="paintHint">{$garage.paintHint}</p>{/key}
      <p class="mastery-status" id="masteryStatus">{$garage.mastery}</p>
    </div>
  </div>
</section>
