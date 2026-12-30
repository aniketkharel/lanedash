# Scattershift

**[Play Scattershift in your browser](https://playsshift.vercel.app/)** | **[Download the desktop release](https://github.com/aniketkharel/lanedash/releases)**

![Scattershift on web and desktop](./preview.png)

Scattershift is an arcade driving roguelite about keeping a streak alive, lining up shots, and
turning one good hit into a chain reaction. It started as a small Three.js side project I could
play on my phone or in a browser, then grew into a full PWA and a native Godot desktop edition
that share the same comic-ink, synthwave look.

The web build is the main focus of this repository. It runs on desktop and phones, installs as a
PWA, and keeps working offline once the cache is ready. Svelte 5 handles the interface, Three.js
renders the road and low-poly world, and Vite builds everything into a static site. Three.js and
the fonts are vendored so there is no CDN dependency.

## Run it locally

Install [Bun](https://bun.sh/) and use a modern browser.

```powershell
git clone https://github.com/aniketkharel/lanedash.git
cd lanedash
bun install
bun run dev
```

Vite prints the local URL (usually `http://localhost:5173`). `bun run dev` also listens on your
LAN, so you can open it on a phone.

```powershell
bun run build       # production build in dist/
bun run preview     # serve the production build locally
bun run test        # build + render, gameplay and PWA regression checks
bun run deploy      # deploy to Vercel
```

`vercel.json` tells Vercel to install with Bun, run `bun run build`, and serve `dist/`. The
service worker is generated from the actual build output, so new hashed scripts, fonts and audio
are picked up automatically.

## How it plays

### Raid

Raid is a roughly two-and-a-half-minute driving roguelite. Speed and traffic ramp up over the
first 1,750 metres while you steer through lanes, grab coins, shoot obstacles and chain hazards
together. Your first upgrade becomes available after eight seconds. Tap **Choose Upgrade** or press
`U` to pause and pick one of three upgrades when you are ready, or continue driving and choose later.
The next offer arrives 30 seconds after taking an upgrade. Offers wait during route gates, active
route challenges and boss fights, and each upgrade goes up to level three.

| Upgrade     | What it does                                                        |
| ----------- | ------------------------------------------------------------------- |
| Ricochet    | A hit redirects the shot into an adjacent lane.                     |
| Domino      | Each level adds two links to destruction chains.                    |
| Black Hole  | Fuel blasts pull hazards from farther away.                         |
| Ghost Drive | Periodically phase through hazards; higher levels phase for longer. |
| Afterburn   | Nitro burns hazards in your path and exhaust trail.                 |
| Jackpot     | Chained destruction pays extra coins and score.                     |

Owning both halves of a pair turns on a named synergy, and the draft flags a pick that will
complete one:

- **Vortex** (Domino + Black Hole): +1 chain link, and fuel blasts pull from 4 m farther.
- **Wraith Rounds** (Ghost Drive + Ricochet): shoot for free while phasing; +1 ricochet bounce during a phase.
- **Trick Shot** (Ricochet + Jackpot): +1 bounce; each bounce pays +2 coins and bonus score.
- **Phase Burn** (Afterburn + Ghost Drive): nitro also phases through hazards Afterburn misses.
- **Gold Rush** (Afterburn + Jackpot): boosted smashes pay +2 coins and bonus score.

**Raiders and bosses.** Pursuers pull alongside and overtake from behind, supply trucks take
three hits and drop ammo, weavers slide between lanes, rammers commit to your lane, and
snipers mark a lane before dropping a roadblock. Fuel carriers (Bombers) take two hits and detonate
nearby ordinary hazards, creating an opportunity for a chain bonus. Bombers appear in regular Raid,
Heist and Endless while Weekly retains its previous encounter schedule. Bosses rotate through three multi-phase fights:
Bulwark fires rolling tyre volleys (twin-lane in phase two), Ravager homes into your lane and
leaves fuel trails in phase two, and Harbinger fires staggered barrages that widen in phase two.
Boss convoys slow the road and pause normal wave spawning so there is room to fight, and an ammo
cache always shows up before the bigger encounters.

Hostile cars have compact, colour-coded name badges when nearby, with supply convoys marked as
ammo targets. Only the nearest three receive markers, drawn from cached canvas badges.

**Biomes and hazards.** Each raid cycles through three environments:

- **Scrap Wasteland** - dust, plus marked lanes where falling rocks drop a smashable boulder.
- **Frostline** - snow and black-ice patches that cut steering grip for a moment.
- **Cinder Rift** - ash and telegraphed magma vents that erupt under a lane.

Reactive fuel tanks sit on the shoulder. Boost past one, or catch it in a blast, and it explodes,
clearing hazards in the neighbouring lane for extra score.

**Garage.** The phone-friendly Car, Gear, Progress and Codex tabs keep vehicle selection, paints,
loadout, mastery, weekly goals and the paged discovery catalogue easy to access. Coins earned in
raids (and from enemy kills) are banked in the garage, including
when you leave a paused run.

- Vehicles: **Outlaw** (free, starts with 3 rounds), **Wraith** (65, periodic phase), **Volt**
  (90, longer boost and an extra charge), **Magnet** (110, pulls coins from neighbouring lanes)
  and **Juggernaut** (140, absorbs a collision every 25 seconds).
- Weapons: **Twin Carbines** (stock), **Pulse Repeater** (faster shots, quicker rounds, +1
  starting ammo) and **Rail Slug** (2 damage, slower cycle).
- Equipment: **Stock Frame**, **Shield Cell** (start with a shield), **Aux Nitro** (+1 starting
  charge) and **Salvage Claw** (+1 coin per smash).

Unlocks, paints and loadout choices are saved locally. Each vehicle also earns **mastery points**
from Raid/Endless distance and bosses: 12 points unlocks Tuned I (+5% score), 40 unlocks Tuned II
(+10%). The garage lists a rotating **weekly garage goal** (smash, coins, distance or bosses) that
pays +60 coins, and a **Compendium** tracks which of the nine raiders and five synergies you have
discovered. Daily and Weekly runs always use standard weapons and equipment so everyone gets the
same seeds and tools.

**Biome changes.** Raid, Endless and Weekly start in one biome then transition mid-run between Scrap Wasteland,
Frostline and Cinder Rift with a 2.2 s palette blend and a lane/weather reset. Weather also affects
handling in Raid and Endless: snow trims base grip, wasteland has telegraphed dust crosswind gusts,
and ash shortens visibility with thicker fog.

**Other things worth knowing.** Four coins in a row raises the coin multiplier up to x5; missing
one only drops it a step, and clearing a whole trail earns a shield. Nitro gives a three-second
burn with a pickup magnet, speed lines and wider FOV, with up to three charges and a pity timer
for dry spells. Ammo crates start on the third wave. Shots can bounce cones sideways, tumble
cargo, roll tyres, detonate fuel or knock a barricade into a jump ramp. Close calls and smashes
pay 25% more during nitro, and the C-to-S style meter decays if you play too safely. Distance
milestones unlock Trail Magnet, Extended Shield, Nitro Overcharge, Twin Shot, Style Surge and
Fever Horizon, resetting each run. Run goals rotate between six small objectives; five clears
unlock the Aurora paint, and reaching 1,800 m unlocks Overdrive. Named set pieces appear about
every 460 m, and the title footer cycles risk contracts (High Stakes or No Rest). Your best run
is saved as a score/time profile so you can watch the live delta against it.

### Arcade encounters

Golden Gacha Trucks release bonus coins with each shot and a three-lane coin shower on destruction. Beat-Bots move rhythmically between lanes and burst into coins. Cyan pinball bumpers are safe to touch, award a multiplier step and steer toward an adjacent lane when clear. Bonus coins can be missed without losing a streak. Encounter spacing tightens with difficulty and score, with a cap on simultaneous regular enemies. Weekly preserves its earlier encounter schedule. Upgrade prompts disappear after seven seconds; pending picks remain accessible through Pause or U.

### Heist (experimental)

Choose **Play Heist** alongside the regular Raid. This is a lane-based route and extraction
experiment using the same cars, upgrades, weather, bosses and steering controls. At the first
gantry, steer through one of three lanes to choose the next encounter:

| Route | Effect |
| --- | --- |
| Chain Cache | Link three hazards in a prepared formation to earn 24 salvage. |
| Resupply | Add up to three ammo, one nitro charge and six salvage. |
| Ambush | Destroy the marked supply truck before it escapes to earn 30 salvage. |

Each non-final boss awards 18 salvage and opens an extraction gantry. Choose Extract to end
the run and bank all accumulated salvage, or continue through Resupply or Ambush to risk a
larger payout. Clearing the final boss adds another 30 salvage and completes the heist at the
normal Raid finish. A wipeout or abandoning the run forfeits unsecured salvage; ordinary raid
earnings are still retained. Heist has its own personal best, earned on successful extraction
or completion, and does not change classic Raid, Daily, Weekly or Endless records.

The road remains the three-lane highway, with alternate encounters selected by crossing the
colored gantry. No extra touch buttons, world streaming or network connection are required.
The gantry is a single reusable mesh and uses one extra draw call while visible. Route mechanics
live in `src/game/heist.js`, the gantry in `src/render/models/routeGate.js`, and the route display
in `src/ui/components/RoutePanel.svelte`.

### Daily Run, Weekly Challenge and Endless

**Daily Run** gives every UTC day a shared highway seed, three rotating goals and a personal best.
Finishing one extends your consecutive-day streak; miss a UTC day and it resets. Every third day
pays a +25 coin bonus, and completed Daily goals each pay 10 extra coins. Daily runs use the
original endless encounter rules and standard gear for comparable scores.

**Weekly Challenge** is a seeded Raid with a rotating weekly mutator (Glass Cannon, No Brakes,
Heavy Traffic or Boss Rush), standard Outlaw loadout and its own local weekly best. Scores are
deterministic for the week.

**Endless** skips the extraction timer: bosses keep rotating, speed can reach 120% of the Raid cap,
and the run continues until you crash. Endless has its own local best score and medal track
separate from Raid.

**Mutators** can be cycled from the title footer for Raid and Endless: Standard, Glass Cannon (2x
score, no shields/armour), No Brakes (+15% pace, +25% score, shorter nitro), Heavy Traffic (denser
waves, +40% score) and Boss Rush (boss every 28 s, +35% score, one spare round).

## Controls

| Action          | Desktop                           | Touch                              | Gamepad            |
| --------------- | --------------------------------- | ---------------------------------- | ------------------ |
| Steer           | `A`/`D` or left/right arrows      | Drag left or right                 | Left stick / D-pad |
| Boost           | `Space`, `Shift`, up arrow or `W` | Swipe up or tap nitro              | RT / LT            |
| Fire            | `F`                               | Tap fire (auto fire on by default) | A / RB             |
| Start / restart | `Enter` / `R`                     | Tap buttons                        | —                  |
| Upgrade         | `U`                               | Tap Choose Upgrade              | —                  |
| Pause           | `P` or `Esc`                      | Tap pause                          | Start              |
| Mute            | `M`                               | Tap mute                           | —                  |

Menus work with arrows or `W`/`A`/`S`/`D`, `Enter`/`Space` to confirm, and `Esc` to go back.
Settings opens directly to Driving (steering sensitivity, auto fire and left-handed controls).
Audio and Display have separate tabs for volume, vibration and accessibility options.
You can rebind Steer Left, Steer Right, Boost and Fire under **Settings -> Controls**; arrow keys
and the extra default boost keys stay available as alternates. Touch steering uses a
distance-based drag, so your thumb position maps directly to the car's lane; pick Low, Medium, High
or Max sensitivity from the title or pause screen.

## Audio

Gameplay SFX come from Sound FX Starter Pack Vol. 1. The useful short clips were trimmed, faded
and loudness-matched into one mono 64 kbps MP3 sprite at `public/audio/sfx.mp3` (about 161 KB for
31 cues, 20.6 s). It is fetched once, decoded into a single Web Audio buffer, and played as short
slices using offsets in `src/audio/sfxManifest.js`. That means one cached asset instead of dozens
of requests, and the service worker precaches it for offline play.

The soundtrack and engine hum are generated with Web Audio so they loop forever without
shipping long files. The in-game score is an adaptive synthwave loop (A-minor progression with
kick/snare/hat drums, filtered bass, detuned pads, a delayed arpeggio and a sparse lead) that
opens up with Style rank and nitro. If the sprite has not decoded yet, or Web Audio is unavailable, every sound
method falls back to its original synthesized version. Rebuild the sprite after editing the cue
table (needs Python 3 and ffmpeg, with `FFMPEG` set if ffmpeg is not on PATH):

```powershell
python scripts/build_audio_sprite.py
```

The source sound pack is ignored by git; the generated sprite, manifest and build script are
tracked.

## Phones, offline and install

- **Touch controls:** drag on the road to steer; the car follows the distance your thumb moves,
  including quick swipes. Auto fire is on by default so you can steer and shoot with one thumb.
- **Haptics:** supported phones vibrate for coins, close calls, hits and crashes. Haptics can be
  toggled in Settings; iPhones and browsers without the vibration API hide the option.
- **Adaptive rendering:** the canvas lowers resolution when frames stay slow and climbs back when
  things smooth out. Warm-up spikes are ignored, and hiding or blurring the page pauses the run
  and clears held inputs.
- **Accessibility:** Settings can force **Reduce motion** (dimmer static weather, far less camera
  shake and boost FOV), **Colorblind hazard cues** (blue/white warning rings and stronger cue
  text) and **Left-handed touch buttons** (swap boost and fire sides).
- **Game feel and onboarding:** kills get short hit-stop, boss phase changes land with a small
  freeze and shake, crashes have a brief slow-motion beat, and the first run walks new players
  through steering, firing and nitro, with a choice hint when upgrades become available.
- **Updates and sharing:** when a new service worker waits, a small **UPDATE READY - RESTART**
  banner applies it on demand. The result screen can generate a Canvas share card for Web Share
  or image download without shipping any extra asset.
- **Audio controls:** Settings has independent **Music** and **Effects** volume sliders plus a
  master Sound switch. New saves default to 25% music and 35% effects; older saved single-volume
  settings carry over to both channels.
- **Install:** Scattershift is a standalone PWA with home-screen icons. The title screen offers
  **Install app** when the browser allows it (on iOS it explains Share -> Add to Home Screen).
  Phones play in a centered portrait stage; in landscape the stage widens for more road, and
  landscape tablets use the full viewport width.
- **Offline:** `sw.js` precaches the shell, scripts, styles, fonts, icons, vendored Three.js and
  the audio sprite. After the first load, Raid and Daily Run work with no connection, including
  garage purchases, drafts and boss fights. A new build is picked up after old windows are closed
  and the page reloads.

## Look and tech notes

The world uses two-tone cel shading, comic road outlines, softer slate-coloured vehicle ink,
armoured rally cars and exposed tyres,
layered ridges and skyline, and hand-lined asphalt. The sky and lighting move through a 2.5-minute
day/night cycle, and each biome recolours the sky, road, fog, lights and roadside to match its
weather. Pickups stay bright in every lighting state: gold coins, blue nitro and green ammo; safe
ramps are violet, hazards stay dark with orange/red markings.

The web UI uses Svelte 5 runes and stores for every screen, HUD panel, garage loadout, daily card,
result screen and the CSS-only weather layer. The game loop, browser input and Web Audio stay in
plain modules. The player car is a baked mesh with an editable paint buffer and one ink batch, the
road uses instancing and pooled roadside art, and environment hazards use shared instanced meshes
so they stay predictable in draw calls. Skyline and ridge art are cached offscreen, effects and
score popups are bounded pools, and resolution adapts before effect quality does.

## Project layout and checks

```text
index.html                    HTML entry and PWA metadata
src/main.js                   boot and wiring
src/audio/                    sprite playback, adaptive synthwave score and generated cue manifest
src/game/                     game loop, steering, scoring, roguelite, modes, biomes, mutators, bosses and hazards
src/render/                   Three.js scene, ink shader, road, models, environment FX
src/ui/App.svelte             Svelte root layout
src/ui/screens/               title, garage, daily, draft, settings, results, etc.
src/ui/components/            race HUD, effects, weather layer and shared UI
src/ui/controllers/           HUD adapter, menus, input/gamepad, install/updates, sharing, effects and haptics
src/stores/                   UI snapshots and shared state
src/core/                     tuning config, storage and utilities
assets/fonts/                 bundled Chakra Petch and Bungee webfonts
styles/                       responsive CSS
public/assets/icons/          app icons, favicons, maskable and Apple icons
public/assets/icons/hud/      runtime HUD icons
public/audio/sfx.mp3          generated audio sprite
vendor/                       vendored Three.js (with license)
scripts/                      offline cache generator, audio sprite builder and test scripts
public/manifest.webmanifest   PWA metadata
vite.config.js                static build and offline cache integration
dist/                         generated deployable PWA (ignored by git)
```

`bun run test` builds the PWA and runs three suites:

```powershell
bun run build
bun scripts/check-render.mjs      # car batching, paints, ink pools, road instancing, cached art
bun scripts/check-retention.mjs   # objectives, daily fairness/streaks, haptics, raid, bosses, biomes, loadouts
bun scripts/check-mobile.mjs      # stores, effects, touch, install, offline cache, Svelte/mobile behavior
```

Before shipping, try a few raids with different upgrades and biomes, retry a Daily Run, install
the PWA on Android/iOS, and launch it once in airplane mode after the cache is ready. Real-phone
frame pacing and touch comfort are always worth checking on older hardware.

Settings > Display offers Performance (up to 1.5x), Balanced (up to 2x), and High (up to 3x).\nEach choice keeps antialiasing enabled and uses a fixed resolution throughout the run. Coin fills
share one instanced mesh on phones, distant ink is simplified, and HUD
labels refresh at 20 Hz. Test a full three-minute run on a real phone before deploying a
rendering change, since browser emulation cannot reproduce mobile GPU heat and throttling.

## Vehicle models

Choose Car, Quad or Bike under Settings > Vehicle. All three have individual paintable models, animated wheels, weapon origins and exhaust positions. The bike has narrower collision bounds. Selection is saved locally and changes made during a paused run apply to the next run. Daily and Weekly runs use the standard car so seeded scores remain comparable.

The car extends destruction chains, the quad has longer jumps and landing bonuses, and the bike steers faster and earns 30% more for close calls. Each chassis has an exclusive upgrade and rotating run challenge. Completed challenges pay 20 garage coins. Independent mastery reaches Tuned at 12 points (paint) and Master at 40 points (gold exhaust trim).

Raid, Heist and Endless include breakable shortcuts, lane-specific stunt ramps, narrow precision gaps and moving Beat-Bots alongside the existing set pieces. All reuse the existing obstacle and ramp pools. Seeded Daily and Weekly runs retain the previous rules.

## Desktop edition

The [desktop project](desktop/) is a native Godot 4.8 edition built around a wide seven-lane
highway with Scattershift chain reactions, boost ramps, trick/slam air moves, bullet and missile
perks, optional Hunter/Warden/Phantom interceptors, a Terrain3D valley and a procedural
Scattershift coupe. Its Multiplayer hub includes offline Bot Duel (1-3 AI rivals across
Distance/Sprint/Knockout) and wide 7-lane LAN rooms, plus a garage, separate music/effects volume
controls and remappable keys. Open `desktop/project.godot` in Godot and press F5; see the
[desktop README](desktop/README.md) for asset workflows, controls and checks.
