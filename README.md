# Scattershift

**[Download the latest desktop release on GitHub](https://github.com/aniketkharel/lanedash/releases)**

![Scattershift on web and desktop](./preview.png)

Scattershift started as a small arcade game I built with Three.js, with the idea of making a PWA
I could play on my phone or in a browser on my PC. I got so hooked on playing it myself that I
kept thinking of things I wanted to add. Eventually, I took the same idea into Godot Engine and
built a native desktop version, keeping the synthwave art style and arcade feel I loved.

In the original web edition, you drive a cel-shaded low-poly car down a three-lane synthwave
highway, dodge barriers, chain coins, grab nitro and shoot the odd block out of your way. The car
and obstacles are flat-shaded 3D with heavy ink outlines, sitting over a hand-drawn 2D sky that
rolls from night into dawn, day and dusk while you play.

Scattershift is evolving into an arcade game built around chain reactions that reward well-placed
shots. Both the web and Godot desktop editions share that direction. The web version runs on desktop and phones,
installs as a PWA, and works offline after the first visit. There's no bundler or build step.
Three.js and the fonts are vendored in the repo.
Play with keyboard or touch and chase your best score in Endless or the Daily Run.

The live version is at [playlanedash.vercel.app](https://playlanedash.vercel.app/).

## Run it locally

All you need is Python 3 (or any static file server) and a modern browser.

```powershell
git clone https://github.com/aniketkharel/lanedash.git
cd lanedash
python -m http.server 5173
```

Then open <http://localhost:5173>. There is nothing to compile or install. Once the service worker
has finished caching the app shell, Scattershift will keep working without a connection.

## Web gameplay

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
- **Chain reactions (Endless):** shoot cones to send them sideways, cargo to tumble into other
  hazards, tyres to roll ahead, fuel barrels to trigger a nearby blast, or barricades to uncover a
  lane-wide jump ramp. Each shot can link up to four hazards with increasing score bonuses.
  Debris is safe to pass through. Daily Run uses the original encounter rules.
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
  score. Daily Run always uses Standard.
- **Best-run delta:** your best run is saved as a score/time profile, and a live `±N vs best`
  delta sits under your score while you chase it. The wipeout card tells you how close you got.

### Daily Run

Each UTC date has a deterministic highway seed, three rotating solo goals and a personal daily best.
Both Endless and Daily Run can complete the goals. The Daily Run uses a standard contract and medal targets.

## Mobile, offline and install

- **Touch controls:** drag on the road to move the car. It follows the distance your thumb moves,
  including quick swipes, and settles when you stop. Use a second finger for nitro or fire.
  Choose **Gentle**, **Balanced** or **Quick** steering in Settings. Gentle offers finer control,
  while Quick needs shorter swipes. Your selection is saved on the device.
- **Haptics:** supported phones get short vibration pulses for coins, close calls, hits and
  crashes, with longer pulses for the big hits. You can toggle haptics in Settings; turning them
  on gives you a test buzz. iPhones and some browsers don't expose the vibration API, so the
  setting stays hidden there.
- **Adaptive rendering:** the canvas drops resolution down to 0.5× if frames stay slow and
  climbs back when things are smooth again. Warm-up stutters are ignored. Blurring or hiding the
  page pauses a run and clears held inputs.
- **Install:** Scattershift is a PWA with standalone portrait display and home-screen icons.
  The title screen shows **Install app** when your browser offers an install prompt (or on iOS,
  where it explains Share → Add to Home Screen). Settings keeps the audio, haptics and touch
  steering controls.
- **Offline:** `sw.js` precaches the app shell, scripts, models, styles, fonts, icons and vendored
  Three.js. After the first load you can play Endless and Daily Run with no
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
  marks on the car panels, layered inked ridges and skyline, and moving hand-lined asphalt.
  The roadside has sparse palms, streetlamps, scrub and service stops inspired by the desktop
  edition. The title and menus use flat arcade panels and a restrained cream, cyan and ink palette.
- **Day/night loop:** the first drive opens at dusk. The 2.5-minute cycle moves the sun, sky,
  stars, clouds, skyline lights, fog, roadside colours and road tint together.
- **Pickups vs obstacles:** coins are bright lemon-gold discs with a pale center, nitro bottles
  are electric blue and ammo pickups are warm gold. Cones are red-orange with white bands and a
  dark base, so they don't get confused with coins at speed.
- **Scale:** the three lanes have equal widths. Hazard dimensions are set relative to the car,
  and the camera keeps the same road proportions on compact and tall screens.
- **Procedural sound:** engine pitch follows speed, UI and gameplay sounds are synthesized, the
  coin blip climbs a pentatonic ladder with your streak, and a lightweight bass/arpeggio bed
  follows your Style rank and opens up during nitro.
- **Performance:** the player car uses a baked model and ink batch with an editable paint buffer. The road uses instanced posts, dashes and three pooled roadside compositions.
  Skyline and ridge art are cached offscreen,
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
src/game/                   game loop, steering, scoring, objectives and chain reactions
src/render/                 Three.js scene, ink shader, road, cars and low-poly models
src/ui/                     HUD, menus, input, haptics, feedback, install/offline helpers
src/core/                   tuning config, storage, utilities
styles/                     responsive CSS
assets/icons/               Scattershift app icons, favicons, Apple and maskable PWA icons, HUD SVGs
vendor/                     local Three.js (with license)
scripts/                    offline cache generator and test scripts
sw.js                       generated service worker cache
```

There's no npm dependency tree; the checks run with Bun and plain Node.

```powershell
bun scripts/check-mobile.mjs      # touch input, install, offline cache, storage limits
bun scripts/check-retention.mjs   # objectives, daily fairness, haptics, persistence
bun scripts/check-render.mjs      # car batching, ink, road instancing, cached art
```

## Manual testing notes

Run a few Endless runs and retry the Daily Run. Try installing from the title screen on Android and iOS,
then launch once with airplane mode on after the cache is ready. Switching tabs or locking the
phone during a run should pause it and wait for you to resume. Real-phone frame pacing and touch
comfort are still worth checking on older devices.

## Desktop edition

The [desktop project](desktop/) is a native Godot 4.8 edition built around a wide seven-lane highway with **Scattershift chain reactions** (reactive cones, tumbling cargo, rolling tyres, exploding fuel barrels and barricades that become boost ramps), boost ramps, trick/slam air moves, bullet and missile perks, optional Hunter/Warden/Phantom interceptors, a Terrain3D valley and a high-detail procedural Scattershift coupe. Its **Multiplayer** hub adds offline **Bot Duel** (1-3 smart AI rivals, Distance/Sprint/Knockout, difficulty and style) and wide 7-lane **LAN rooms** with smooth remote cars, alongside a garage, separate music/effects volume controls and remappable keys, all in the same comic-inked style.

Open [desktop/project.godot](desktop/project.godot) in Godot and press F5. See the [desktop README](desktop/README.md) for the model and sound asset workflow, controls, Git setup and development checks. Both editions share this repository.
