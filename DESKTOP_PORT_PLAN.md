# Lane Dash desktop port

The goal is a richer native arcade racer built on the web game's three-lane driving, synthwave art and fast reward loop. The Godot 4.8 project lives in [desktop/](desktop/) on the desktop-port branch. The web game remains our reference for the mechanics and overall feel.

## Where we are now

Endless is playable with keyboard and controller input, obstacles, coin trails, nitro, ammo, ramps, tricks and six distance perks. The main menu, settings, remappable keyboard controls, garage, pause and wipeout screens work. Paint, preferences and best scores are saved locally.

The supplied Cyan Hatch model has animated wheels, inked paint, rear-window glare, a closer chase camera and a contact shadow. Nitro uses twin exhaust flames, speed streaks and the original Rust-port boost, wind and roar samples. Single shots come from the nose; Twin Shot fires from the two headlights.

The highway uses muted comic shading, a coral sunset, hatched mountains, a distant city, cyan guardrails and pink/cyan bollards. Open stretches alternate with palm groves, utility lines, fences, small service stops and billboards. Both mountain ridges now have consistent black outlines. Ten 40 m road chunks and ten matched roadside chunks recycle in place. Two separate gantries maintain 250 m spacing.

The current model proportions make the road easier to read. The car is 1.85 m wide and 1.25 m tall, with three equal 2.35 m lanes. Cones are 0.83 m tall, barricades 1.23 m, coins 0.52 m across, nitro bottles 0.76 m tall and ammo cases 0.62 m wide. The cone pair reuses the single cone scene, collision widths match the resized hazards, and the ramp's import scale is corrected to 1.0. Pickups sway gently and missed ammo/nitro disappear shortly behind the car.

Race difficulty and the day/night cycle from the last handover are now implemented. The home screen has an Easy/Normal/Hard selector beside Play, each preset keeps its own solo best score (legacy `profile.best` migrates to Normal), and Normal retains the original speed curve and 290-encounter seeded schedule. LAN hosts choose difficulty beside the format; the validated preset is carried in the reliable prepare/begin RPCs and the lobby locks it during countdown and racing. The host's distance sanity limit derives from the preset's maximum speed with boost/slingshot multipliers and a snapshot timing allowance. A 150-second four-keyframe day/night cycle starts at dusk each race, is driven by active race time in solo and the host's shared elapsed clock in LAN, updates theme uniforms and lights at four Hz, and keeps the title on the sunset composition.

For editing models, sounds, the highway or UI, start with the [desktop README](desktop/README.md). It points to the actual resources and scripts used by the game.

## Progression

Each new run starts with empty ammo and nitro. Ammo first appears on wave 3, nitro on wave 5. Perks reset between runs.

| Distance | Perk | Effect |
| --- | --- | --- |
| 150 m | Trail Magnet | A completed coin trail briefly attracts nearby coins. |
| 350 m | Extended Shield | A completed trail grants two shield charges. |
| 600 m | Nitro Overcharge | Boosting through cones smashes them for points. |
| 900 m | Twin Shot | One ammo charge can clear the current and an adjacent lane. |
| 1,300 m | Style Surge | S rank triggers a coin rush once per run. |
| 1,800 m | Fever Horizon | X5 and a 30-coin streak trigger six seconds of free ammo and increased coin value. |

## LAN multiplayer

The local mode supports up to six human racers on private IPv4 addresses, using Godot ENet on UDP 7777. The host starts a shared countdown and seeded race. Players have five lives, recover after a wipeout, send telegraphed lane sabotage, draft rivals, earn Pack Fever and return to the lobby for rematches. Two nearby rivals are rendered in the world, with the rest represented in live standings.

Sprint lasts 60 seconds, Distance ends at 1,200 m, and Knockout eliminates the last active racer every 15 seconds. The network and lobby live in [lan_session.gd](desktop/src/net/lan_session.gd) and [lan_lobby.gd](desktop/src/ui/lan_lobby.gd). Each client currently simulates its own driving and score. LAN with friends is the current multiplayer priority.

## Handover for the next desktop pass

### Encounters and new obstacles

The original random obstacle rows now alternate with authored sequences from [encounter_patterns.gd](desktop/src/game/encounter_patterns.gd). [WaveDirector](desktop/src/game/wave_director.gd) chooses and mirrors them using its own seeded RNG. Coin trails guide an accessible lane through each sequence.

| Encounter | What the player can do |
| --- | --- |
| Sky Drop | Use a ramp to trick or slam nearby hazards. |
| Switchback | Follow a zigzag route through staggered cones, signs and barriers. |
| Demolition Alley | Shoot or overcharge-smash a line of crates and cones; the parallel lane stays open. |
| Rail Run | Line up the piercing rail beam with destructible barriers. |
| Rolling Tyre | Dodge or shoot a warned tyre crossing from an outside lane toward the centre. |
| Coin Trail | Recover with a quieter coin sequence before the next challenge. |

The breakaway cargo and rolling tyre have editable [model scenes](desktop/scenes/models/). [EncounterPool](desktop/src/render/encounter_pool.gd) preallocates 16 cargo crates and four tyres. The [rolling tyre script](desktop/src/render/models/rolling_tire.gd) controls its arrow warning, roll and lateral crossing by world distance. The tyre finishes crossing before player contact, and the opposite edge lane stays open. Cargo breaks under ammo, a slam or Nitro Overcharge; its debris uses the existing stunt pool. Hazard widths and rewards are in [collision.gd](desktop/src/game/collision.gd).

The director keeps first ammo on wave 3, nitro on wave 5 and the difficulty-specific pickup interval. Its warning distance and lane-change gap account for peak speed, boost, slingshot, contracts and Heat. The encounter seed is independent of input-driven reload timing, and local Style Surge coins fit between the regular trail coins without shifting the base road. Heat gates reserve a clear approach and won't appear amid an existing traffic row; boss mines are checked against occupied lanes and active gates. LAN sabotages continue to use the existing safe-row rules.

A complete sequence of perfect trails now earns one encounter-clear bonus (50 base points per row, multiplied by the current score multiplier) and style. A missed trail or interrupted sequence forfeits that bonus. Ordinary smash and trail rewards still apply; bonus coins from boss showers and shockwaves can be missed without losing a shield or streak. Additional moving vehicles or gates and more advanced routes are worthwhile follow-up work.

### Dynamic weather

[WeatherDirector](desktop/src/render/weather_director.gd) now layers clear skies, passing rain and shoulder mist over the existing day/night theme. A race starts clear, then weather rolls in gently and clears again on a 58-second event rhythm. The daily/room seed selects the conditions; the solo or shared match clock determines their timing. Pause and retry follow the existing day cycle.

Rain uses one batch of 300 GPU streaks, wet asphalt puddles and neon reflections. Mist uses one batch of 40 low-opacity drifting patches outside the road, with softer distant buildings and mountains. The two batches are created once, and the existing four-Hz palette updates handle clouds, haze and wetness. The car, nearby hazards, coins and HUD remain readable. No new steering penalties were introduced. Rain ambience generation completed, but the audio download was unavailable in this session; importing the loop is still pending.

### Checks and handoff

The updated seeded-track check compares all difficulties and contracts across step sizes, local perk states and unrelated RNG draws. It checks reachable coin corridors, pickup intervals, tyre crossing direction and clear heat-gate sections. The model and weather checks verify constant pool counts, both tyre directions, repeatable weather transitions and preserved daytime/near-road colors. An actual protected Hard run verified three clear heat gates. The new checks passed for 2.2 km tracks on Easy, Normal and Hard (289, 331 and 346 objects at the reference seed with standard contracts). The cargo/tyre pool, optional coin rewards and one-time clear bonus, weather sampling, full smoke, both weapons and local LAN integration/rematch checks passed. The 20-second Hard rain benchmark averaged 234.7 FPS with 5.61 ms p95 across 4,695 rainy frames at 2440 x 1373 on the local RTX 4060. Keep these checks when adding more encounters.

The parallel retention pass has integrated daily seeded challenges, mini-contracts, Gold Medal rewards, cosmetic unlocks and heat-gate UI/payouts. Encounter generation and weather stay in their own modules. Continue to use GameEvents for smash, close-call, coin and stunt rewards.

## What comes after this

First, run real two-PC LAN matches, tune disconnection handling, latency, rival visibility and competitive perks, and play full runs through the six perks. Keep the 60 FPS target and check other GPUs and controller behavior.

Playtest the daily challenges, risk contracts, mini-objectives and heat gates, then broaden run statistics and garage unlocks. Different routes, more handling character, tricks and a longer-term career can give the desktop edition its own identity.

Offline AI rivals can use the existing web bot difficulty ideas in [config.js](src/core/config.js) and a shared racer state alongside human racers. Expand competitive formats as the simulation becomes stable. Internet Duel can follow LAN. For a proper Windows release, finish controller remapping, robust saving, graphics/audio options, hardware testing and standalone export.

## Stage pass: sensory juice, stunts, rivals, ghost and garage

Implemented in sequence: GameEvents autoload; CameraRig FOV 65→85, spring roll and trauma shake; JuiceOverlay speed-line canvas shader, black/white invert flash and `trigger_hitstop`; DynamicAudioManager four synchronized synthwave stems (bass/drums always, arp at X3, lead at X5/Fever); pooled inked ramps, shockwave slam (S/Down, 15 m hazard-to-coin conversion), 0/5 active-reload slider and F-timed Piercing Rail-Beam; 500 m THE INTERCEPTOR boss with weak spot, mines, telegraphs, coin shower and persistent boss wins; contract heat modifiers and gold-medal payouts; 20 Hz PB ghost recording/replay at `user://best_ghost.dat` (faint ghost with PB rosette icon); and GarageHub 3D turntable inside the Garage page with wraps, flame colors and slim hood turrets (boss uses the radar-warning icon). HUD reflowed to corner-aligned boost/speed/ammo pills with flame/bullet icons and a right-aligned comic reload slider. All new 3D meshes use toon + inverted-hull ink materials, new pooled props allocate at `_ready()`, and gameplay decouples through GameEvents.

## Retention pass

Implemented three parallel-safe retention features: a deterministic Daily Seeded Challenge with fixed daily preset, daily best/streak persistence and Gold Medal payouts; daily rotating Mini-Contracts (three objectives with home-screen progress tracker, immediate Gold Medal rewards and a 5-medal GOLD RUSH flame unlock); and pooled Risk/Reward Heat Gates (left BANK locks in heat pot, center KEEP, right PUSH raises heat level/speed/pot rate with wipeout loss risk, HUD heat readout). Also added menu hover/select sounds and removed the decorative card corner brackets.

## Verification so far

The smoke test passes menu navigation, settings, difficulty selection and saving with keyboard/controller actions, legacy best-score migration, day/night fixed-time phases and wrap, pause/retry cycle behavior, garage paint, progression, boost, projectiles, wipeout and retry. The environment check recycled the road and roadside for 1.88 km with constant node count, aligned chunks, connected wires and 250 m gantry spacing. Weapon checks passed for both muzzle configurations. The original seeded LAN track check matched 290 Normal objects over 1.8 km before the new encounter director. The current 2.2 km encounter check covers the new patterns, all contracts, safe paths, pickup timing, and independent RNG streams. Two actual local Godot game instances passed the LAN loopback (Hard boosted distance sanity, difficulty lock, rematch change to Easy) and the full integration check (different solo preferences, host-selected difficulty, synchronized dusk clock and locked selector).

The earlier short fullscreen benchmark measured 240.0 FPS with a 5.35 ms 95th-percentile frame time (720 frames at 2440 x 1373 on the local RTX 4060); the previous 20-second run measured 239.4 FPS / 5.28 ms p95. Fixed-time Hard-profile day cycle screenshots (`preview-hard-night.png`, `preview-hard-dawn.png`, `preview-hard-day.png`, `preview-hard-dusk.png`), the Hard title screenshot and `cycle-capture.log` were saved under `%TEMP%/lane-dash-desktop`, after checking title/drive previews, car, obstacles, pickups and HUD readability across phases. Longer sessions, six-player performance and a physical LAN test remain to be measured.

The [desktop README](desktop/README.md#development-checks) has the commands. Screenshots, measurement scripts and logs live under %TEMP%/lane-dash-desktop on Windows.