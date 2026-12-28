# Lane Dash

**[Download the latest desktop release on GitHub](https://github.com/aniketkharel/lanedash/releases)**

![Lane Dash preview](./preview.png)

Lane Dash started as a small arcade game I built with Three.js, with the idea of making a PWA
I could play on my phone or in a browser on my PC. I got so hooked on playing it myself that I
kept thinking of things I wanted to add. Eventually, I took the same idea into Godot Engine and
built a native desktop version, keeping the synthwave art style and arcade feel I loved.

In the original web edition, you drive a cel-shaded low-poly car down a three-lane synthwave
highway, dodge barriers, chain coins, grab nitro and shoot the odd block out of your way. The car
and obstacles are flat-shaded 3D with heavy ink outlines, sitting over a hand-drawn 2D sky that
rolls from night into dawn, day and dusk while you play.

The web version runs on desktop and phones, installs as a PWA, and works offline after the first
visit. There's no bundler or build step — Three.js, the fonts and the Supabase browser bundle
are vendored right in the repo. You can play with keyboard or touch, race AI rivals in a few
different formats, or play a private best-of-three Duel against a friend over Supabase.

The live version is at [playlanedash.vercel.app](https://playlanedash.vercel.app/).

## Run it locally

All you need is Python 3 (or any static file server) and a modern browser.

```powershell
git clone https://github.com/aniketkharel/lanedash.git
cd lanedash
python -m http.server 5173
```

Then open <http://localhost:5173>. There is nothing to compile or install. Once the service worker
has finished caching the app shell, Lane Dash will keep working without a connection.

## What's in the game

### Endless

The main mode. Speed and obstacle density ramp up over the first 1,750 metres, with a wave
generator that always leaves a reachable route through each row.

- **Coin streak:** every four coins in a row bumps the multiplier up to `x5`. A missed coin only
  drops it one tier, and clearing a whole coin trail gives you a one-use **Shield** that absorbs
  the next miss. Score from every source uses the current multiplier.
- **Nitro:** collect floating nitro cans for a three-second burn with a pickup magnet, wider FOV,
  speed lines and blue-white exhaust flames, followed by a short rest. You can stack up to three
  charges, shown as nitro-can icons instead of a charge bar. A pity timer makes sure one shows up
  if you've gone five rows without a can.
- **Ammo and firing:** an ammo crate appears on the third wave and more show up as the run gets
  harder. Fire a tracer down your lane to smash the first barrier ahead.
- **Close calls and smashes:** close calls use a time-based danger window so they feel the same at
  any speed. Both close calls and barrier smashes pay 25% more while nitro is active.
- **Style rank:** a C → B → A → S meter builds from close calls, streaks, pickups, smashes,
  boosts and set pieces, and decays if you play too safely. Rank-ups give an instant score bonus.
- **Perks:** each Endless run has a small progression track — Trail Magnet at 150 m, Extended
  Shield at 350 m, Nitro Overcharge at 600 m, Twin Shot at 900 m, Style Surge at 1,300 m and
  Fever Horizon at 1,800 m. Progress resets every run.
- **Run goals and mastery:** Endless rotates through six small objectives (coins, close calls,
  distance, smashes, boosts, style). Finish five to unlock **Aurora** paint. Reaching 1,800 m
  earns a mastery clear and unlocks **Overdrive** paint; further clears earn Overdrive ranks.
- **Set pieces:** roughly every 460 m you'll hit a named event — Coin Rush, Slalom, Ramp Row,
  Gauntlet, Coin Gate or Zigzag.
- **Contracts:** cycle a risk contract from the title footer. **High Stakes** gives +12% pace and
  +50% coin value; **No Rest** removes nitro cooldown, shortens boosts by 28% and adds +10%
  score; **FRAGILE** gives Rivals four armour and better knockout bounties. Daily runs and
  non-matching modes always use Standard.
- **Best-run delta:** your best run is saved as a score/time profile, and a live `±N vs best`
  delta sits under your score while you chase it. The wipeout card tells you how close you got.

### Daily Run and Rivals

- **Daily challenge:** three date-seeded goals (two Endless and one Rivals), a shared seeded
  Daily Run, a common medal target and a local best score for the day. The obstacle layout and
  pickups come from the date seed and distance, not from your score, frame rate or boost use.
  Daily retries stay in Daily mode; goals reset at 00:00 UTC.
- **Grand Prix:** pick one to five AI rivals and Easy, Normal or Hard difficulty, then race
  2,000 m on a shared track. Each rival has a bit of personality — Vex shoots, Volt collects,
  Nyx chases, Axel brawls, Ghost mixes it up.
- **Duel:** a best-of-three series against one AI rival, 600 m per round.
- **Sprint:** six racers, 60 active seconds, scored by points and then distance. Everyone starts
  with five armour and no nitro or ammo, and wipeouts put you into a two-second ghosted respawn
  instead of ending your race.
- **Knockout:** six racers, with the lowest-ranked racer cut every 15 seconds until one is left.
  Same zeroed starting resources and respawn rules as Sprint.

In the timed modes every racer has their own score, style rank, shields and coin trails. Drafting
behind an active rival in the same lane for 1.2 seconds recharges nitro and gives you a +25%
slingshot when you pull out of their lane. Completing a trail or hitting S rank lets you steal
from the racer one rank ahead (their shield first, otherwise up to 150 points). Coins and close
calls fill a Golden Fever meter; when it fills, you get five seconds of free shots and double coin
score, then the meter locks for ten seconds. Shooting a cone, cone-pair or roadblock sends a
telegraphed lane hazard after the racer ahead — it only affects them, and the game always leaves
them a reachable lane.

Sprint and Knockout results don't touch classic medals, daily goals or paint-win records. Classic
Grand Prix keeps the original slipstream, comeback trickle and rubber-banding, and the older
2,000 m format.

### Online Duel (Supabase)

Private 1v1 Duel lives under **Multiplayer → Host room / Join room** when Supabase is configured.

- The host sets the round distance in the lobby: **600 m** (quick), **900 m**, **1200 m**
  (default) or **1500 m** (long). Offline AI Duel stays at 600 m.
- Rooms get a four-character code and a shareable `?room=CODE` link.
- The host runs the authoritative simulation and sends compact state at 15 Hz. The guest gets
  immediate local steering prediction, host-timestamp interpolation, a reconnect grace window
  with a resume countdown, and a clear connection-lost result if the other side disappears.
- Online matches stay separate from offline medals, daily goals, paint unlocks and Rivals wins.
- Opening Host or Join signs in anonymously and loads the vendored Supabase client lazily. If
  nothing is configured, or you're offline, those screens tell you online play is unavailable and
  everything else keeps working.

To set it up yourself:

1. Apply `supabase/migrations/20261227000000_duel_rooms.sql` to your Supabase project.
2. Enable **Anonymous Sign-Ins** in Authentication settings.
3. Turn off **Allow public access** in Realtime settings so private-channel policies are enforced.
4. Copy `.env.example` to `.env.local` and fill in `SUPABASE_URL` and
   `SUPABASE_PUBLISHABLE_KEY`.
5. Run `bun scripts/apply-public-config.mjs` for local development. It writes the gitignored
   `src/net/public-config.env.js`, so project values never end up in Git.

For Vercel, add those same two variables in **Project Settings → Environment Variables** and
deploy normally. There is no build command: `api/config.js` is a tiny serverless function that
returns only the public URL and publishable key from the runtime environment, and the browser
fetches `/api/config` when you open online play. Never put a `service_role` or `sb_secret_...`
key in either place. More detail on the schema, policies and limits is in
[`supabase/README.md`](supabase/README.md).

## Mobile, offline and install

- **Touch controls:** drag on the road to steer and use a second finger for nitro or fire.
  Touch sensitivity runs from 50% to 250% in Settings and is saved per device — values above 150%
  only affect touch/pen input, so keyboard steering stays the same. A short
  **DRAG ← → TO STEER** coach shows on your first touch run.
- **Haptics:** supported phones get short vibration pulses for coins, close calls, hits and
  crashes, with longer pulses for the big hits. You can toggle haptics in Settings; turning them
  on gives you a test buzz. iPhones and some browsers don't expose the vibration API, so the
  setting stays hidden there.
- **Adaptive rendering:** the canvas drops resolution down to 0.5× if frames stay slow and
  climbs back when things are smooth again. Warm-up stutters are ignored. Blurring or hiding the
  page pauses a run and clears held inputs.
- **Install:** Lane Dash is a proper PWA with standalone portrait display and home-screen icons.
  The title screen shows **Install app** when your browser offers an install prompt (or on iOS,
  where it explains Share → Add to Home Screen). Settings keeps the audio, haptics and touch
  sensitivity controls.
- **Offline:** `sw.js` precaches the app shell, scripts, models, styles, fonts, icons and vendored
  Three.js. After the first load you can play Endless, Daily Run and offline Rivals with no
  connection. All audio is generated with WebAudio, so there are no sound files to cache.

If you change anything under `src/`, `styles/`, `assets/` or `vendor/`, regenerate the service
worker cache with:

```powershell
node scripts/update-offline.mjs
```

Installed clients pick up the new cache once their old game windows are closed and the page is
reloaded.

## Art, audio and feel

- **Comic look:** two-tone cel shading, thick ink outlines, rear-glass reflection slashes, hatch
  marks on the car panels, an inked skyline and moving hand-lined asphalt. Neon rails, posts and
  lane dashes share the synthwave palette with the obstacles, coins, nitro and ammo.
- **Day/night loop:** a 2.5-minute cycle moves the sun, sky, stars, clouds, skyline lights, fog
  and road tint together. Night settles back into the original neon look.
- **Pickups vs obstacles:** coins are bright lemon-gold discs with a pale center, nitro bottles
  are electric blue and ammo crates are lime green. Cones are red-orange with white bands and a
  dark base, so they don't get confused with coins at speed.
- **Procedural sound:** engine pitch follows speed, UI and gameplay sounds are synthesized, the
  coin blip climbs a pentatonic ladder with your streak, and a lightweight bass/arpeggio bed
  follows your Style rank and opens up during nitro.
- **Performance:** the player and rivals share one baked car model and ink batch, with separate
  paint buffers. The road uses instanced posts and dashes, skyline/sky art is cached offscreen,
  sparks and score popups are bounded DOM pools, and resolution adapts before effect quality
  does.

## Controls

| Action | Desktop | Touch |
| --- | --- | --- |
| Steer | Hold `A`/`D` or `←`/`→` | Drag left or right |
| Boost | `Space`, `Shift` or `↑` | Swipe up or tap nitro |
| Fire | `F` | Tap ammo |
| Start / Restart | `Enter` / `R` | Tap buttons |
| Pause | `P` or `Esc` | Tap pause |
| Mute | `M` | Tap mute |

Menus work with the arrow keys or `W`/`A`/`S`/`D`, `Enter`/`Space` to select, and `Esc` to go
back. The Settings header has a small GitHub icon linking back to
[the repo](https://github.com/aniketkharel/lanedash).

## Project layout and checks

```text
index.html                  entry page and menu markup
src/main.js                 boot and wiring
src/game/                   game loop, modes, steering, scoring, Rivals simulation
src/render/                 Three.js scene, ink shader, road, cars and low-poly models
src/ui/                     HUD, menus, input, haptics, feedback, install/offline helpers
src/core/                   tuning config, storage, utilities
src/net/                    online Duel protocol, controllers and Supabase transport
styles/                     responsive CSS
assets/icons/               app icons, favicons and HUD SVG icons
vendor/                     local Three.js and Supabase browser bundle (with licenses)
api/config.js               Vercel runtime config endpoint for online play
supabase/                   SQL migration and online setup guide
scripts/                    offline cache generator and test scripts
sw.js                       generated service worker cache
```

There's no npm dependency tree; the checks run with Bun and plain Node.

```powershell
bun scripts/check-mobile.mjs      # touch input, install, offline cache, storage limits
bun scripts/check-retention.mjs   # objectives, daily fairness, haptics, persistence
bun scripts/check-render.mjs      # car batching, ink, road instancing, cached art
bun scripts/check-rivals.mjs      # Sprint/Knockout, sabotage, drafting, Fever, snapshots
bun scripts/check-network.mjs     # online protocol, interpolation, reconnect, rematch
```

`check-network.mjs` runs a full two-client Duel over an in-memory transport without touching
Supabase. I also tested the deployed flow live with two browsers: anonymous sign-in, room codes,
invite links, ready-up, synced countdown, steering and firing, round changes, results, rematch,
forfeit and connection-lost cleanup.

## Manual testing notes

If you're trying it with other people, run a few Endless runs, retry the Daily Run, play a Rivals
race and finish a private online Duel. Try installing from the title screen on Android and iOS,
then launch once with airplane mode on after the cache is ready. Switching tabs or locking the
phone during a run should pause it and wait for you to resume. Real-phone frame pacing and touch
comfort are still worth checking on older devices.

## Native desktop edition

The [desktop project](desktop/) is a native Godot 4.8 edition built around a wide seven-lane solo highway with boost ramps, trick/slam air moves, bullet and missile perks, a Terrain3D valley and a floating marker so you can spot your own car in LAN packs. It also includes local LAN rooms, a garage, separate music/effects volume controls and remappable keys, all in the same comic-inked style.

**LAN multiplayer is experimental.** Local connection and socket cleanup checks have passed, but complete LAN matches across separate computers still need proper playtesting.

Open [desktop/project.godot](desktop/project.godot) in Godot and press F5. See the [desktop README](desktop/README.md) for the model and sound asset workflow, controls, Git setup and development checks. Both editions share this repository.
