<script>
  import Icon from "../components/Icon.svelte";
  let { shell, daily, actions } = $props();
  let streakLabel = $derived($daily.streak === 1 ? '1 DAY STREAK' : `${$daily.streak} DAY STREAK`);
  let streakNextLabel = $derived(
    $daily.streakNext === 1
      ? `Next reward tomorrow: +${$daily.streakReward} coins`
      : `Next reward in ${$daily.streakNext} days: +${$daily.streakReward} coins`,
  );
</script>

<section
  id="dailyScreen"
  class="overlay overlay-menu"
  data-menu-screen="daily"
  aria-label="Daily challenges"
  inert={$shell.overlay !== "daily"}
>
  <div class="menu-shell">
    <header class="menu-header">
      <button
        type="button"
        class="menu-back icon-back" title="Back"
        data-menu-back onclick={() => actions.back()}
        aria-label="Back to main menu"
      >
        <Icon name="back" size={21} />
      </button>
      <h2>Daily</h2>
    </header>
    <div class="menu-card daily-card">
      <div class="daily-head">
        <div class="daily-title">
          <span class="daily-date" id="dailyDate">{$daily.date}</span>
          <strong id="dailyCount">{$daily.done} / {$daily.goals.length} complete</strong>
        </div>
        <div class="daily-best">
          <span>TODAY'S BEST</span><b id="dailyBest">{$daily.bestScore}</b>
        </div>
      </div>
      <div class="daily-streak" id="dailyStreak">
        <strong>{streakLabel}</strong>
        <span>Best {$daily.bestStreak} · {streakNextLabel}</span>
      </div>
      <ol class="daily-goals" id="dailyGoals">
        {#each $daily.goals as goal}
          <li class={["daily-goal", { done: goal.done }]}>
            <span class="daily-check" aria-hidden="true">{goal.done ? '✓' : '○'}</span>
            <div class="daily-goal-body">
              <strong>{goal.label}</strong>
              <span class="daily-meta">{Math.min(goal.progress, goal.target)} / {goal.target}</span>
              <span class="daily-progress" aria-hidden="true"><i style:transform={`scaleX(${Math.min(1, goal.progress / goal.target)})`}></i></span>
            </div>
          </li>
        {/each}
      </ol>
      <p class="daily-note" id="dailyMedalTarget">{$daily.medalTarget}</p>
      <p class="daily-note">
        Daily Run uses today's shared seed and a standard contract.
        Resets at 00:00 UTC. Goals can be completed in Raid or Daily Run.
      </p>
      <button
        type="button"
        class="cta daily-start"
        id="dailyStartBtn" onclick={() => actions.daily()}
        data-initial-focus
      >
        <span>START DAILY RUN</span>
      </button>
    </div>
  </div>
</section>
