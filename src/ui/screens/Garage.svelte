<script>
  import Icon from "../components/Icon.svelte";
  import MenuTabs from '../components/MenuTabs.svelte';

  let { shell, actions, garage } = $props();
  let section = $state('car');
  let codex = $state('machines');
  let page = $state(0);
  let selectedWeapon = $derived($garage.weapons.find(weapon => weapon.selected)?.name ?? '');
  let selectedGear = $derived($garage.equipment.find(gear => gear.selected)?.name ?? '');
  const sections = [
    { id: 'car', label: 'Car' },
    { id: 'gear', label: 'Gear' },
    { id: 'progress', label: 'Progress' },
    { id: 'codex', label: 'Codex' },
  ];
  const categories = [
    { id: 'machines', label: 'Machine intel' },
    { id: 'synergies', label: 'Synergies' },
  ];
  const PAGE_SIZE = 3;
  let entries = $derived(codex === 'machines' ? $garage.enemies : $garage.synergies);
  let pageCount = $derived(Math.max(1, Math.ceil(entries.length / PAGE_SIZE)));
  let visibleEntries = $derived(entries.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE));

  function chooseCategory(id) {
    codex = id;
    page = 0;
  }
</script>

<section id="garageScreen" class="overlay overlay-menu garage-screen sectioned-menu"
  data-menu-screen="garage" aria-label="Garage" inert={$shell.overlay !== "garage"}>
  <div class="menu-shell garage-shell sectioned-shell">
    <header class="sectioned-header">
      <h2>Garage</h2>
      <button type="button" class="menu-back icon-back" aria-label="Back" title="Back" data-menu-back onclick={() => actions.back()}>
        <Icon name="back" size={21} />
      </button>
    </header>

    <div class="garage-balance">
      <span>Garage coins</span>
      <strong id="garageCoins"><i class="garage-coin" aria-hidden="true"></i>{$garage.coins}</strong>
    </div>

    <MenuTabs label="Garage sections" options={sections} active={section} onselect={id => section = id} />

    {#if section === 'car'}
      <div class="menu-card vehicle-card">
        <div class="setting-label"><span>Vehicle</span><strong>{$garage.vehicles.find(vehicle => vehicle.selected)?.name ?? ''}</strong></div>
        <div id="vehicleOptions" class="vehicle-options" role="group" aria-label="Vehicle selection">
          {#each $garage.vehicles as vehicle (vehicle.id)}
            <button type="button" class="vehicle-choice" data-vehicle={vehicle.id} aria-pressed={vehicle.selected}
              aria-label={vehicle.name + ': ' + vehicle.ability + '. ' + vehicle.cost} title={vehicle.ability}
              data-initial-focus={vehicle.selected ? "" : undefined} onclick={() => actions.vehicle(vehicle.id)}>
              <strong>{vehicle.name}</strong><span class="vehicle-cost">{vehicle.cost}</span>
            </button>
          {/each}
        </div>
        <p id="vehicleHint" class="paint-hint" aria-live="polite">{$garage.vehicleHint}</p>
      </div>
      <div class="menu-card garage-card">
        <div class="setting-label"><span>Paint</span><strong id="paintName">{$garage.paintName}</strong></div>
        <div class="paint-options" id="paintOptions" role="group" aria-label="Car paint options">
          {#each $garage.paints as paint (paint.id)}
            <button type="button" class={["paint-choice", { locked: !paint.unlocked, denied: $garage.lockedPaint === paint.id }]}
              style:--paint={paint.color} data-paint={paint.id}
              aria-label={paint.name + (paint.unlocked ? '' : ' locked: ' + paint.title)}
              aria-disabled={!paint.unlocked} aria-pressed={paint.selected}
              title={paint.title} onclick={() => actions.paint(paint.id)}>
              <span class="paint-swatch" aria-hidden="true"></span>
              {#if !paint.unlocked}<span class="paint-lock" aria-hidden="true">×</span>{/if}
            </button>
          {/each}
        </div>
        {#key $garage.denial}
          <p class={["paint-hint", { locked: !!$garage.lockedPaint, denied: !!$garage.lockedPaint }]} id="paintHint">{$garage.paintHint}</p>
        {/key}
      </div>

    {:else if section === 'gear'}
      <div class="menu-card loadout-card">
        <div class="setting-label"><span>Weapon</span><strong>{selectedWeapon}</strong></div>
        <div id="weaponOptions" class="loadout-options" role="group" aria-label="Weapon selection">
          {#each $garage.weapons as weapon (weapon.id)}
            <button type="button" class="vehicle-choice loadout-choice" data-weapon={weapon.id} aria-pressed={weapon.selected}
              aria-label={weapon.name + ': ' + weapon.detail + '. ' + weapon.cost} title={weapon.detail}
              onclick={() => actions.weapon(weapon.id)}>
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
            <button type="button" class="vehicle-choice loadout-choice" data-equipment={gear.id} aria-pressed={gear.selected}
              aria-label={gear.name + ': ' + gear.detail + '. ' + gear.cost} title={gear.detail}
              onclick={() => actions.gear(gear.id)}>
              <strong>{gear.name}</strong><span class="vehicle-cost">{gear.cost}</span>
            </button>
          {/each}
        </div>
        <p id="gearHint" class="paint-hint" aria-live="polite">{$garage.gearHint}</p>
      </div>

    {:else if section === 'progress'}
      {#if $garage.garageGoal}
        <div class="menu-card garage-goal-card">
          <div class="setting-label"><span>Weekly goal</span><strong>{$garage.garageGoal.claimed ? "CLAIMED" : '+' + $garage.garageGoal.reward + ' COINS'}</strong></div>
          <p class="garage-goal-text">{$garage.garageGoal.label}</p>
          <div class="perk-line" role="progressbar" aria-label="Weekly goal" aria-valuemin="0" aria-valuemax={$garage.garageGoal.target} aria-valuenow={$garage.garageGoal.progress}>
            <i class="perk-fill" style:transform={'scaleX(' + $garage.garageGoal.progress / $garage.garageGoal.target + ')'}></i>
          </div>
          <p class="mastery-status">{$garage.garageGoal.progress}/{$garage.garageGoal.target}</p>
        </div>
      {/if}
      <div class="menu-card progress-card">
        <div class="setting-label"><span>Loadout mastery</span></div>
        <p id="vehicleMastery" class="progress-value">{$garage.vehicleMasteryLine}</p>
        <div class="setting-label"><span>Chassis mastery</span></div>
        {#each $garage.chassisMasteries as chassis}
          <div class="chassis-mastery-row"><Icon name={chassis.icon} size={18} /><span>{chassis.label}</span><strong>{chassis.name} {chassis.next ? `${chassis.points}/${chassis.next}` : 'MAX'}</strong></div>
        {/each}
        <p class="steering-hint">Tuned unlocks paint · Master unlocks gold exhaust trim.</p>
        <div class="setting-label"><span>Run milestones</span></div>
        <p id="masteryStatus" class="progress-value">{$garage.mastery}</p>
      </div>

    {:else}
      <div class="menu-card codex-card" id="compendium">
        <div class="setting-label"><span>Codex</span><strong>{codex === 'machines' ? $garage.intelCount : $garage.synergyCount}</strong></div>
        <MenuTabs label="Codex category" options={categories} active={codex} onselect={chooseCategory} />
        <ul class="codex-list">
          {#each visibleEntries as entry (entry.id)}
            <li class={["codex-entry", { found: entry.found }]}>
              <strong>{entry.found ? entry.name : '???'}</strong>
              <small>{codex === 'machines' ? (entry.found ? entry.detail : 'Not encountered yet') : (entry.found ? entry.pair + ' · ' + entry.detail : 'Pair: ' + entry.pair)}</small>
            </li>
          {/each}
        </ul>
        <div class="codex-pagination">
          <button class="menu-button" type="button" aria-label="Previous codex page" disabled={page === 0} onclick={() => page -= 1}>←</button>
          <span aria-live="polite">{page + 1} / {pageCount}</span>
          <button class="menu-button" type="button" aria-label="Next codex page" disabled={page >= pageCount - 1} onclick={() => page += 1}>→</button>
        </div>
      </div>
    {/if}
  </div>
</section>
