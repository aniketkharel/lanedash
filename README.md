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
installs as a PWA, and works offline after the first visit. The web UI uses Svelte 5, while Three.js handles the road and game rendering. Vite builds everything into a static PWA.
Three.js and the fonts are vendored in the repo.
Play with keyboard or touch, build a different vehicle loadout each raid, and chase your best score in the Daily Run.

The live version is at [playlanedash.vercel.app](https://playlanedash.vercel.app/).

## Run it locally

Install [Bun](https://bun.sh/) and use a modern browser.

```powershell
git clone https://github.com/aniketkharel/lanedash.git
cd lanedash
bun install
bun run dev
```

Open the development URL printed by Vite (normally http://localhost:5173). Changes reload automatically.

To test or publish the production PWA:

```powershell
bun run build
bun run preview
```

Vite outputs the static site to `dist/`. The build generates the offline worker automatically.
Vercel uses the same build command and serves only that directory. Once the production service worker
has finished caching the app, Scattershift will keep working without a connection.

## Web gameplay

### Raid (Play)

The main mode is a roughly 150-second arcade driving roguelite. Speed and obstacle density ramp up
over the first 1,750 metres. Fight the convoy, choose upgrades and survive until the final boss is
destroyed. If the final boss escapes, another encounter follows. Coins collected during the run
and bonuses from enemies are deposited in the garage at the end of the run, including when you
return to the menu from a paused run.

After eight seconds, the road freezes and you choose one of three random upgrades. New choices
appear every 30 seconds. Upgrades can reach level three and combine with each other.

| Upgrade | Effect |
| --- | --- |
| Ricochet | A hit redirects the projectile toward a hazard in an adjacent lane. |
| Domino | Each level adds two links to destruction chains. |
| Black Hole | Fuel blasts pull in hazards from farther away. |
| Ghost Drive | Phase through hazards periodically, with longer phases at higher levels. |
| Afterburn | Nitro destroys hazards in your path and exhaust trail. |
| Jackpot | Linked destruction pays extra garage coins and score. |

Pursuers can chase from behind and overtake, supply trucks pay extra garage coins, and bosses
need multiple hits to destroy. The boss convoy slows down and temporarily holds ordinary wave
spawning so there is space to fight. Rolling tyre attacks announce their lane before spawning.
Ammo pickups appear ahead of the larger encounters. Touch players have optional auto fire,
enabled by default, and can drag to steer with one thumb.

The garage offers five vehicles with distinct kits and abilities. Outlaw is free and starts with
three rounds. Wraith (65 coins) phases periodically, Volt (90) has longer boosts and an extra
starting charge, Magnet (110) attracts coins from neighbouring lanes, and Juggernaut (140)
absorbs a collision every 25 seconds. Purchases and the equipped vehicle are saved locally.
The five vehicles use an open-frame wasteland buggy with interchangeable equipment batches.
The pursuer, supply truck and boss share the same exposed-wheel chassis language, with lighter
enemy meshes, distinct paint, cargo or gun silhouettes, and collision dimensions matched to the
visible models. The two small roof-mounted barrels launch the player's shots, and the paired
rear exhausts remain aligned with the nitro flames. The shared chassis geometry lives in
`src/render/models/buggy.js`.

The original score, streak and style mechanics still contribute to the raid. Raid best scores and
medals have their own records because the scoring and extraction rules have changed. Earlier
Endless records, paints and Daily Run results are kept in local storage.

- **Coin streak:** every four coins in a row bumps the multiplier up to `x5`. A missed coin only
  drops it one tier, and clearing a whole coin trail gives you a one-use **Shield** that absorbs
  the next miss. Score from every source uses the current multiplier.
- **Nitro:** collect floating nitro cans for a three-second burn with a pickup magnet, wider FOV,
  speed lines and blue-white exhaust flames, followed by a short rest. You can stack up to three
  charges, shown as three compact HUD segments. A pity timer makes sure one shows up
  if you've gone five rows without a can.
- **Ammo and firing:** a green ammo crate appears on the third wave and more show up as the run gets
  harder. Fire a tracer down your lane to smash the first barrier ahead.
- **Chain reactions (Raid):** shoot cones to send them sideways, cargo to tumble into other
  hazards, tyres to roll ahead, fuel barrels to trigger a nearby blast, or barricades to uncover a
  lane-wide jump ramp. Each shot can link up to four hazards with increasing score bonuses before Domino upgrades.
  Debris is safe to pass through. Daily Run uses the original encounter rules.
- **Close calls and smashes:** close calls use a time-based danger window so they feel the same at
  any speed. Both close calls and barrier smashes pay 25% more while nitro is active.
- **Style rank:** a C → B → A → S meter builds from close calls, streaks, pickups, smashes,
  boosts and set pieces, and decays if you play too safely. Rank-ups give an instant score bonus.
- **Distance perks:** each Raid also retains the original progression — Trail Magnet at 150 m, Extended
  Shield at 350 m, Nitro Overcharge at 600 m, Twin Shot at 900 m, Style Surge at 1,300 m and
  Fever Horizon at 1,800 m. Progress resets every run.
- **Run goals and mastery:** Raid rotates through six small objectives (coins, close calls,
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
Both Raid and Daily Run can complete the goals. Daily Run uses the original endless encounter rules,
standard contract, medal targets and identical starting equipment for every player.

## Mobile, offline and install

- **Touch controls:** drag on the road to move the car. It follows the distance your thumb moves,
  including quick swipes, and settles when you stop. Optional auto fire lets you steer and shoot
  with one thumb. Swipe up for nitro or tap the compact boost and fire buttons.
  **Steering sensitivity** is visible under the title and directly on the pause screen.
  Choose **Low**, **Medium**, **High** or **Max**. Higher levels need shorter swipes for a lane change.
  The draggable test car in Settings uses the same steering response as the game, and the
  selected level is saved on the device.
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
  Three.js. After the first load you can play Raid and Daily Run with no
  connection. Vehicle purchases, random upgrades and convoy encounters all work offline.
  All audio is generated with WebAudio, so there are no sound files to cache.

Run `bun run build` after changing game code, styles or assets. The offline manifest is generated
from the actual output, including hashed JavaScript, CSS and font files.

Installed clients pick up the new cache once their old game windows are closed and the page is
reloaded.

## Art, audio and feel

- **Comic look:** two-tone cel shading, thick ink outlines, exposed tubular vehicle frames,
  visible suspension and painted metal panels, layered inked ridges and skyline, and moving hand-lined asphalt.
  The roadside has sparse palms, streetlamps, scrub and service stops inspired by the desktop
  edition. The title and menus use flat arcade panels and a restrained cream, cyan and ink palette.
- **Day/night loop:** the first drive opens in daylight. The 2.5-minute cycle retains the
  blue skyline, jade ground and neutral road through a soft golden dawn and dusk and a cooler
  moonlit night. Sky, fog, scenery lighting and roadside reflectors transition together.
- **Pickups vs obstacles:** coins are bright gold discs, nitro bottles are electric blue and ammo
  comes in bright green cases with a white cartridge mark. Pickups have consistent brightness in
  every lighting phase. Hazards use dark bodies, orange/red markings and recognizable shapes
  such as crossed cargo panels, circular tyre rims and red fuel barrels. Safe ramps are violet
  with pale forward arrows. The scenery uses deeper indigo and jade tones so the moving objects
  keep their colour contrast across the day/night cycle.
- **Scale:** the three lanes are 3.2 world units wide, and the buggy occupies roughly half
  of a lane. The wider road, smaller vehicle, matching enemy dimensions and forgiving collision
  bounds leave room to squeeze between obstacles. Touch and keyboard steering retain comparable
  lane-change timing, and the camera keeps consistent road proportions across phone sizes.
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
index.html                  HTML entry and PWA metadata
src/main.js                 boot and wiring
src/game/                   game loop, steering, scoring, objectives and chain reactions
src/render/                 Three.js scene, ink shader, road, cars and low-poly models
src/ui/App.svelte           Svelte root layout
src/ui/screens/             individual Svelte menu screens
src/ui/components/          race HUD, effects and steering preview
src/ui/controllers/         HUD adapter, menus, input, install, effects and haptics bridges
src/stores/                 UI snapshots and shared interface state
src/core/                   tuning config, storage, utilities
assets/fonts/               bundled Chakra Petch and Bungee webfonts
styles/                     responsive CSS
public/assets/icons/        Scattershift app icons, favicons, Apple and maskable PWA icons
public/assets/icons/hud/    runtime HUD toast icons (ammo, nitro)
vendor/                     local Three.js (with license)
scripts/                    offline cache generator and test scripts
public/manifest.webmanifest PWA metadata
vite.config.js              static build and offline cache integration
svelte.config.js            Svelte preprocessing configuration
dist/                       generated deployable PWA (ignored by Git)
```

The game loop owns gameplay state. Svelte receives display snapshots through the HUD adapter,
which publishes only when displayed values change. All screens, settings, garage, daily goals,
results and short-lived effects use Svelte components and shared stores. The game engine, browser
input and audio stay in their existing modules.

Run the production build and regression checks together with `bun run test`.

```powershell
bun run build                    # required before running the mobile checks individually
bun scripts/check-mobile.mjs      # UI stores, effects, touch, install, offline cache
bun scripts/check-retention.mjs   # objectives, daily fairness, haptics, persistence
bun scripts/check-render.mjs      # car batching, ink, road instancing, cached art
```

## Manual testing notes

Run a few raids with different upgrade combinations and retry the Daily Run. Try installing from the title screen on Android and iOS,
then launch once with airplane mode on after the cache is ready. Switching tabs or locking the
phone during a run should pause it and wait for you to resume. Real-phone frame pacing and touch
comfort are still worth checking on older devices.

## Desktop edition

The [desktop project](desktop/) is a native Godot 4.8 edition built around a wide seven-lane highway with **Scattershift chain reactions** (reactive cones, tumbling cargo, rolling tyres, exploding fuel barrels and barricades that become boost ramps), boost ramps, trick/slam air moves, bullet and missile perks, optional Hunter/Warden/Phantom interceptors, a Terrain3D valley and a high-detail procedural Scattershift coupe. Its **Multiplayer** hub adds offline **Bot Duel** (1-3 smart AI rivals, Distance/Sprint/Knockout, difficulty and style) and wide 7-lane **LAN rooms** with smooth remote cars, alongside a garage, separate music/effects volume controls and remappable keys, all in the same comic-inked style.

Open [desktop/project.godot](desktop/project.godot) in Godot and press F5. See the [desktop README](desktop/README.md) for the model and sound asset workflow, controls, Git setup and development checks. Both editions share this repository.
