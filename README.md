# Lane Dash

![preview](./preview.png)

Lane Dash is a lightweight 2.5D arcade lane-dodging game built with Three.js. You drift a
cel-shaded low-poly car down a three-lane synthwave highway, dodging barrier rows, chaining
coins, grabbing nitro bottles and firing rounds to smash blocks. Flat-shaded 3D objects with ink
outlines sit over a hand-drawn 2D sky that cycles from night through dawn, day and dusk, and the
same run works on desktop and touch devices with no build step.

> **Rivals update:** offline Rivals now includes 60-second Sprint, 15-second-cut Knockout,
> targeted lane sabotage, same-lane drafting with slingshots, combo stealing, Golden Fever,
> translucent ghost rivals and a compact proximity HUD. Rules are detailed in the Rivals
> section below.
>
> **Online Duel beta:** private 1v1 Duel over Supabase is implemented and verified live with two
> browsers, including room codes, invite links, host-authoritative sync, rematch and reconnect
> handling. Add the public Supabase URL and publishable key to enable it; setup is covered in
> the Online Duel section below. Offline play stays unchanged without configuration.

## Setup

Requires Python 3 (or any static file server) and a modern browser.

```powershell
cd C:\Users\anike\Projects\lane-dash
python -m http.server 5173
```

Open <http://localhost:5173>. There is nothing to compile, bundle or install; Three.js and
the fonts are vendored locally. Once the offline cache has been installed, Lane Dash can run
without an internet connection.

## Mobile and PWA

- **Touch controls:** drag on the road to steer and use a second finger for nitro or fire;
  sensitivity is adjustable in Settings from 50% to 250% and saved (above 150% applies to
  touch/pen input only; keyboard steering is unchanged). The first touch run shows a short
  **DRAG ← → TO STEER** coach that disappears when you steer.
- **Touch HUD:** compact speed icon + number on the left, charged nitro-can icons in the
  centre, and the ammo button on the right. Layout adapts to viewport, orientation, safe areas
  and sustained low frame rates (warm-up stutter is ignored; resolution scales down to 0.5× and
  recovers). Backgrounding or blurring the page pauses a run and clears held input.
- **Install:** Lane Dash is an installable PWA with a relative-scope manifest, standalone
  portrait display and home-screen icons. The main menu shows **Install app** when a native
  install prompt is available or on iOS. Settings also offers installation help; on iPhone use
  Safari's **Share → Add to Home Screen**.
- **Haptic feedback:** supported touch devices get short, rate-limited pulses for coins, close
  calls and impacts. Haptics can be toggled in Settings and stop when a run pauses.
- **Offline:** `sw.js` precaches the app shell, scripts, models, styles, local fonts, icons and
  vendored Three.js. After the first load, Settings reports **Offline play ready** and Endless,
  Daily Run and Rivals work without a network connection. Audio is synthesized locally.
- **Hosting and updates:** publish the repository root to any HTTPS static host, keeping
  relative paths intact (`vendor/`, `src/`, `styles/`, `assets/`, `manifest.webmanifest`,
  `sw.js`). After changing app assets run `node scripts/update-offline.mjs` to regenerate
  `sw.js`; installed clients pick up the new cache after their old game windows close.
  `bun scripts/check-mobile.mjs` validates touch, install and offline logic, and
  `bun scripts/check-retention.mjs` checks objectives, daily repeatability, haptics, local records
  and interruption handling with the actual gameplay models. `bun scripts/check-render.mjs`
  checks ink batches, shared car meshes and backdrop caches. No API server is needed for
  Endless or offline Rivals.

## Online Duel (Supabase beta)

Private 1v1 Duel is available from **Multiplayer → Host room / Join room** when public Supabase
configuration is present. It keeps the best-of-three format with two human seats, four-character
room codes and shareable `?room=CODE` links. The host chooses the round distance in the lobby:
600 m (quick), 900 m, 1200 m (default standard) or 1500 m (long); offline AI Duel stays 600 m.
Online play uses synchronized countdowns, host-authoritative state at 15 Hz with server-timestamp
interpolation and local steering prediction, guest input throttled to 15 Hz plus keepalives,
state-piggybacked feedback events, reconnect checkpoints, and a connection-lost result without
awarding wins. Online results stay separate from offline medals, daily goals, paints and
`rivalsWins`. Creating a room or opening an invite signs in anonymously and loads the vendored
Supabase browser client lazily; without configuration or while offline the Host/Join screens show a
clear unavailable state and offline play remains unchanged.

To enable it: apply `supabase/migrations/20261227000000_duel_rooms.sql`, enable Anonymous Sign-Ins,
disable Realtime **Allow public access**, copy `.env.example` to `.env.local`, set
`SUPABASE_URL` and the public `SUPABASE_PUBLISHABLE_KEY`, then run
`bun scripts/apply-public-config.mjs`. The generator writes the gitignored
`src/net/public-config.env.js`, so project values are never committed to the repository. For Vercel,
add those same two variables in **Project Settings → Environment Variables** and deploy normally;
there is no build command. The `/api/config` serverless function reads them at runtime and the
browser loads that public config when online play is opened. Never put a secret or service-role
key in either place. Full setup, limits and security notes are in
`supabase/README.md`. `bun scripts/check-network.mjs` covers the online engine, protocol,
interpolation, reconnection, message budget and two-client in-memory integration without contacting
Supabase.

## Features

- **Drift steering:** hold `A`/`D` or `←`/`→` on desktop, or drag and hold on the road on
  touch. Lanes are guides — release and the car settles where you leave it, including on a
  lane divider.
- **Coin-streak multiplier:** every 4 consecutive coins raises the multiplier one step up to
  `x5`. A missed coin now drops the multiplier by only one tier instead of resetting to `x1`,
  and collecting every coin in a trail grants a one-use **SHIELD** that absorbs the next miss
  and keeps the streak alive. All score sources pay at the current multiplier.
- **Close calls:** the danger window is now time-based (about 0.3 seconds of approach at any
  speed), so late dodges feel equally fair at every pace. Close calls and barrier smashes pay
  25% more while a nitro burn is active.
- **Nitro boost:** collect floating nitro bottles (worth one charge, or two while your streak is hot),
  then press `Space`/`Shift` or tap the nitro button for a 3-second burst of speed, pickup magnet,
  wider FOV, speed lines and twin cyan-white exhaust flames with warm tips, followed by a short
  rest before the next burn. Held charges are shown
  as full nitro-can icons — one icon disappears per burn, and the button label switches to
  `BOOSTING` / `RESTING` while a charge is burning or recovering. No charge bars. A pity
  timer guarantees a nitro drop within five rows without one.
- **Ammo and firing:** the third wave includes a guaranteed ammo crate, followed by drops that
  become more frequent as the run gets harder. Press `F` or tap the ammo icon to send a tracer
  up your lane and smash the first barrier ahead; an empty magazine clicks.
- **Endless, fair wave generator:** speed and the chance of two blocked lanes increase over
  the first 1,750 metres. Each previous open lane has a reachable route into the next row,
  and consecutive coin trails require at most a one-lane swerve. Every double-blocked row is
  followed by an easier breather row, and optional **greed coin lines** occasionally appear in
  a lane a barrier just vacated — safe lanes stay safe, but late swerves pay extra.
- **Style / Heat rank:** a C → B → A → S style meter fills from close calls, coin streaks, nitro
  pickups, smashes, boosts, ammo and set pieces, and decays if you play too safe. Each rank-up
  grants an instant score bonus and a callout.
- **Endless perk track:** each regular run unlocks Trail Magnet at 150 m (perfect trails attract
  coins for 2 seconds), Extended Shield at 350 m (two protected misses per perfect trail), Nitro
  Overcharge at 600 m (boosting smashes cones), Twin Shot at 900 m (one ammo can clear two lanes),
  Style Surge at 1,300 m (S rank earns a one-time bonus coin trail), and Fever Horizon at 1,800 m
  (x5 and a 30-coin streak trigger 6 seconds of free shots and 50% extra coin points, once per run).
  The compact HUD and wipeout card show distance to the next perk. Progress resets each run;
  seeded Daily Runs and Rivals retain their own rules.
- **Run goals and mastery:** regular Endless runs rotate through six small objectives covering
  coins, close calls, distance, smashes, boosts and style. The start callout, pause panel and
  wipeout card show the objective; completing five permanently unlocks Aurora paint. Reaching
  1,800 m in a run adds one mastery clear, unlocks Overdrive paint on the first clear, and earns
  Overdrive ranks I, II and III at 1, 3 and 10 clears. These rewards are cosmetic and saved as
  soon as earned.
- **Set pieces:** every ~460 m the wave generator weaves in a named event from a six-piece
  rotation — **Coin Rush** (12 coins across all lanes), **Slalom** (three staggered barriers
  with a guided coin path), **Ramp Row** (launch over a full-width barrier wall for a bonus and
  three smashed blocks), **Gauntlet** (three quick blockers with a safe swerving coin line),
  **Coin Gate** (outer-lane roadblocks squeezing a coin trail and nitro through the centre) and
  **Zigzag** (four staggered blockers with a guided right-to-left coin path).
- **Daily challenge + seeded run:** the Daily screen offers three date-seeded goals (two
  Endless objectives plus one Rivals objective), a separate **Daily Run** built from today's
  shared seed with a standard contract, a common medal target, and a persistent today's-best
  score on the device. The daily obstacle layout and pickup quantities are determined by the
  seed and scheduled distance, independent of player score, frame rate or boost use. Daily
  retries stay in Daily mode. Goals track progress across Endless, Daily Run and Rivals and
  reset at 00:00 UTC for all players.
- **Best-run pressure:** your best run records a score/time profile. During a new run a live
  `±N vs best` delta appears under the score, and the wipeout card highlights how close you
  were (`43 points from your best`, `2 coins from x3`, daily-best deltas, completed goals).
- **Risk contracts:** cycle a contract from the title footer. **High Stakes** (Endless: +12%
  pace, coins worth +50%), **No Rest** (Endless: no nitro cooldown, 28% shorter boost, +10%
  score) or **FRAGILE** (Rivals: 4 armor, knockouts pay +2 ammo and +1 nitro). Daily runs and
  non-matching modes use the Standard contract.
- **Road obstacles:** small traffic cones and directional chevron signs dominate early runs.
  Striped barricades, paired cones and concrete roadblocks become more common with distance.
  Chevron signs point toward an adjacent open lane. Dodges, close calls and smashes award
  points according to the obstacle's difficulty, with the coin-streak multiplier applied.
- **Pickup visibility:** bright gold coins, electric-blue nitro bottles and lime-green ammo crates
  use luminous shading to stand apart from the darker road obstacles.
- **Forgiving collisions:** hitboxes cover the car's front, sides and rear with a small margin,
  and follow each obstacle's individual footprint. Wider obstacles leave room to steer through
  the middle lane.
- **Callouts and juice:** multiplier tiers, close calls, pickups, barrier smashes, a tally
  every 1,000 points, a `NEW BEST!` shout when you pass your record, and a 6-stat wipeout
  summary. Coin pickups fire floating score numbers (rapid coins merge into one growing `+N`),
  a live `STREAK n` chip, spark bursts, gold/pink/teal edge flashes, speed-line surges and a
  boost FOV kick keep the loop punchy. Best score, sound settings and car paint persist in
  `localStorage`.
- **Menus & garage:** main menu with Daily and contract selector, pause, results, settings,
  garage, controls and quit screens. Settings include a volume slider, sound toggle, touch
  sensitivity and optional haptics. Ten car paints have a live preview — four are available
  from the start and six unlock through
  milestones (Mint: 10 close calls, Ember: win 2 Rivals, Midnight: reach Style rank A, Chrome:
  smash 25 barriers, Aurora: 5 run goals, Overdrive: 1 mastery clear). Locked paints show their
  requirement, and unlocks persist in the player profile. Multiplayer includes **Rivals** offline bot races and host and join screen layouts,
  with networked room actions awaiting networking.
- **Medals & contract badges:** every run and race earns a Bronze, Silver or Gold medal with
  the next target shown on the result card (`2396 pts to Gold`, `Win top 2 for Silver`,
  `Win 2–0 for Gold`). Medals are saved per contract (Standard, High Stakes, No Rest) and per
  Rivals difficulty, shown as small indicators on the title contract button and Rivals
  difficulty buttons, and the active contract appears as a coloured badge on results.
- **Rivals:** choose one to five AI rivals — each with a personality (Vex shoots, Volt collects,
  Nyx chases, Axel brawls, Ghost mixes it up) — and Easy, Normal or Hard difficulty. **Grand
  Prix** races run 2,000 m on a shared track, **Duel** is a best-of-three series, and the
  six-racer **Sprint** and **Knockout** formats always field five rivals on a 6 km course.
  Sprint lasts 60 active seconds and ranks by score, then distance; Knockout removes the
  lowest-ranked racer every 15 seconds until one survivor remains. Both timed formats start
  every racer with zero nitro, zero ammo and five armor, and wipeouts cause a 2-second ghosted
  respawn instead of ending the race. Sprint and Knockout leave classic medals, daily goals and
  paint-win records untouched.
- **Rivals mechanics:** every racer keeps independent score, style, streak shields and coin
  trails. **Drafting** requires holding 5–22 m behind an active rival in the same lane for 1.2 s,
  shows a wind arc to the ghost, recharges nitro at one charge per 5 s, and grants one +25%
  slingshot when you leave that lane. Perfect Trails and S-rank style transitions trigger a
  combo steal against the racer exactly one rank ahead (a streak shield first, otherwise up to
  150 points, with a 3 s cooldown). Coins and close calls fill a **Golden Fever** meter against a
  ranked rival reference — the rival gaining momentum pushes yours back 25% of the gain. At 100
  momentum Fever runs for 5 s with free-ammo shots (keeping the 0.7 s fire rate) and doubled coin
  score, then locks the meter for 10 s. In timed formats, shooting an ordinary cone, cone-pair or
  roadblock sends a 0.85 s warned lane hazard after the racer one rank ahead (rank two when you
  lead); only that racer can hit or shoot it, and placement always leaves a reachable lane.
  Classic Grand Prix keeps the original slipstream, comeback ammo/nitro trickle, rubber-banding
  and 2,000 m rules; Easy still starts with one nitro, and ammo/nitro rows still mirror into
  every open lane. The HUD adds a timer, score, momentum bar with rival reference marker, a
  six-dot pack rail, projected lane warnings, and at most two nearest rivals shown as inked
  translucent ghosts with distance pills — all six racers stay in the simulation.
- **Day/night cycle:** the world runs a 2.5-minute loop (night → dawn → day → dusk → night) that
  keeps moving across runs, races, menus and pauses. Sky gradient, stars, sun height/colours,
  striped sun cut-outs, clouds, skyline, warm window lights, fog, road tint, neon edges and
  the Three.js key/fill/rim lights all cross-fade together, and night falls back to the exact
  neon look. A light HUD scrim keeps scores and icons readable in daylight.
- **Compact HUD:** multiplier + streak chip, score and a small Endless perk track up top;
  a small speed icon + number, nitro-can charge icons and an ammo button along the bottom.
- **Comic art:** two-tone cel shading, bold ink outlines, rear-glass reflection slashes and
  hatch marks on the car panels, an inked skyline, and a moving, hand-lined asphalt texture.
  Dark-framed neon rails, posts and lane dashes share the synthwave day/night palette with
  the illustrated obstacles, coins, nitro bottles and ammo. Drifting lean, contact shadows,
  boost streaks, camera shake, crash spin and the existing HUD are retained.
- **Performance:** the player car and rivals share one baked model and ink batch (5 vehicle
  draw calls for the player, 4 per rival), with independent paint buffers. A shared flame sprite
  adds one draw call per boosting car. The road uses 5
  draw calls including instanced posts and dashes. Skyline masks, hatch art, stars, windows
  and the sun buffer are cached offscreen; the theme composite is updated 4 times a second.
  Sparks/popups are bounded DOM pools, and
  adaptive resolution drops further (down to 0.5×) before recovering on sustained smooth
  frames.
- **Procedural audio & music:** engine note that rises with speed, synthesised UI, pickup,
  boost, firing and crash sounds, a coin blip that climbs a pentatonic ladder with your streak,
  and a lightweight scheduled synth bed (bass + arpeggio) whose intensity follows Style rank
  and opens up during nitro. Everything is generated with WebAudio — no audio files.
- **Controls:** hold-to-steer, `Space`/`Shift`/`↑` boost, `F` fire, `Enter` start, `P`/`Esc`
  pause, `R` restart, `M` mute; on touch, drag to steer and use the on-screen nitro and
  ammo buttons. Navigate menus with the arrow keys or `W`/`A`/`S`/`D`, select with `Enter`
  or `Space`, and go back with `Esc`.

## Playtesting

**Settings → Export playtest report** downloads a local JSON report. It contains runs started,
replays, wipeouts, finished races, abandoned runs, interruptions, completed objectives, average
wipeout distance and the highest perk reached in each recorded Endless run. Unresolved starts
include runs that are still paused or ended through a browser close/reload. The report uses
aggregate counters, contains no player identifier and is never uploaded by the game.

For a beta session, ask players to try several Endless runs, retry the Daily Run, and play one
Rivals race. Test Android and iOS installation, launch once with airplane mode enabled after
**Offline play ready**, and switch tabs or lock the device during a run to verify that resuming
requires an explicit action. Ask for the exported report plus any feedback about steering,
pickup visibility and where runs feel too difficult. Real-device frame pacing, touch comfort
and player retention still need testing on the target phones.
