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

### Race difficulty

Give players an Easy, Normal or Hard setting before starting a solo run or hosting a LAN match. Normal should feel exactly like the current game. Easy gives more time to react, while Hard has a faster car and denser encounters. These values are a starting point for playtesting.

| Setting | Easy | Normal | Hard |
| --- | ---: | ---: | ---: |
| Starting speed (m/s) | 22 | 26 | 30 |
| Max base speed (m/s) | 39 | 47 | 53 |
| Speed increase per metre | 0.010 | 0.012 | 0.014 |
| Early to late row spacing (m) | 44–40 | 38–32 | 35–29 |
| Cone pairs unlock (m) | 600 | 350 | 225 |
| Double-blocked rows unlock (m) | 700 | 350 | 225 |
| Double-blocked row frequency | Every 6th | Every 4th | Every 3rd |
| Roadblocks unlock (m) | 1,100 | 750 | 500 |
| Minimum repeat interval for each pickup (waves) | 4 | 5 | 6 |

Keep the first ammo/nitro waves, six perk milestones, scores, collision clearance and steering response. Every row needs a safe lane. The LAN formats and five lives stay consistent across difficulty levels.

- Put validated presets in a small module under desktop/src/game. [game.gd](desktop/src/game/game.gd) reads the speed curve and [wave_director.gd](desktop/src/game/wave_director.gd) reads spacing, hazard thresholds and pickup timing. Preserve Normal's RNG draw order and shared-track distance-offset calculation.
- Add a compact selector beside Play in [home.tscn](desktop/scenes/ui/home.tscn) and connect it through [menus.gd](desktop/src/ui/menus.gd) and [settings.gd](desktop/src/core/settings.gd). Save the solo preference, display the active difficulty in the home/results UI and retain it on retry. Use separate solo best scores in [storage.gd](desktop/src/core/storage.gd), migrating the existing profile.best value to Normal.
- In LAN, the host picks difficulty beside the format. Guests see the host's choice and everyone receives the same validated preset with the seed, round ID and reliable prepare/begin RPCs. Assign it before resetting the race. Preserve the race_started signal signature and give start(format, difficulty) a Normal default for existing callers. Lock the choice during countdown and racing, and allow changes between rounds.
- Update the host's distance sanity limit from the preset's maximum speed, the existing boost/slingshot multipliers and a small snapshot timing allowance. The current fixed 75 m/s limit can reject a valid boosted Hard racer.

### Day and night cycle

The web game already has a 150-second night, dawn, day and dusk loop in [dayCycle.js](src/core/dayCycle.js). Port its keyframe interpolation and four-Hz theme update rhythm to the desktop renderer, adapting the colors to our quieter comic palette.

The title can keep the current sunset composition. Start races at dusk, transition into night, dawn and day, then return smoothly to dusk. Use a 150-second full cycle as the initial setting. The sky should change gradually, the sun should move through the horizon, stars should fade in at night, and shop windows, streetlights and neon should become more prominent as darkness arrives. A soft, desaturated blue daylight phase and warm dawn keep the synthwave identity throughout.

Implement this in a small renderer module, such as desktop/src/render/day_cycle.gd, with editable palette and timing data. Start from [sunset.tscn](desktop/scenes/environment/sunset.tscn), [backdrop.gd](desktop/src/render/backdrop.gd) and the existing sky/sun shaders. Update the directional lights and ambient lighting, the sun position and painted bands, skyline window brightness, mountain/terrain haze and road tones. The unshaded asphalt, terrain, skyline, mountain and scenery ink shaders need their own shared theme parameters because directional lights alone cannot change them. Keep the car, hazards, pickup glow and lane markings readable in every phase.

Use active race time in solo so pause freezes the cycle and retry starts consistently. In LAN, drive the cycle from the host's elapsed match time already included with snapshots. Interpolate the visual clock between snapshots to avoid jumps; everyone should see the same phase regardless of individual driving speed or difficulty.

Reuse the current sky, meshes, materials and pooled scenery. Update theme uniforms and light parameters at four Hz, with smooth interpolation for visible motion. Avoid rebuilding meshes, materials, skies or reflection maps during the race, and keep real-time shadow and lamp-light work bounded. A subtle phase icon or label is enough if the HUD needs to indicate local time. Preserve the current clean HUD.

### Checks for this pass

- Verify all three presets, especially Normal's existing speed and wave schedule, first pickup timings and safe lanes. Extend [lan_track_check.gd](desktop/tests/lan_track_check.gd) to compare each difficulty at different simulation step sizes and local perk states.
- Test the selector with keyboard/controller input, saving/loading, pause, retry and solo best-score migration. Test two local LAN peers with different solo preferences, a host-selected difficulty, a change for the rematch and legal boosted Hard speeds.
- Capture day, dusk, night and dawn at fixed cycle times to check the transition wrap, sky, car, obstacles, pickup readability, and coordinated LAN phase. Verify pause/resume and retry without sudden lighting jumps.
- Run the smoke and weapon checks, confirm the scenery pool retains a constant node count and profile Hard plus a full visual cycle. Save test screenshots and logs in the machine-local temporary folder.

## What comes after this

First, run real two-PC LAN matches, tune disconnection handling, latency, rival visibility and competitive perks, and play full runs through the six perks. Keep the 60 FPS target and check other GPUs and controller behavior.

Then bring across the browser game's daily challenges, contracts, objectives and deeper statistics. Expand the native garage with car unlocks, tuning and cosmetics. Different routes, more handling character, tricks and a longer-term career can give the desktop edition its own identity.

Offline AI rivals can use the existing web bot difficulty ideas in [config.js](src/core/config.js) and a shared racer state alongside human racers. Expand competitive formats as the simulation becomes stable. Internet Duel can follow LAN. For a proper Windows release, finish controller remapping, robust saving, graphics/audio options, hardware testing and standalone export.

## Stage pass: sensory juice, stunts, rivals, ghost and garage

Implemented in sequence: GameEvents autoload; CameraRig FOV 65→85, spring roll and trauma shake; JuiceOverlay speed-line canvas shader, black/white invert flash and `trigger_hitstop`; DynamicAudioManager four synchronized synthwave stems (bass/drums always, arp at X3, lead at X5/Fever); pooled inked ramps, shockwave slam (S/Down, 15 m hazard-to-coin conversion), 0/5 active-reload slider and F-timed Piercing Rail-Beam; 500 m THE INTERCEPTOR boss with weak spot, mines, telegraphs, coin shower and persistent boss wins; contract heat modifiers and gold-medal payouts; 20 Hz PB ghost recording/replay at `user://best_ghost.dat` (faint ghost with PB rosette icon); and GarageHub 3D turntable inside the Garage page with wraps, flame colors and slim hood turrets (boss uses the radar-warning icon). HUD reflowed to corner-aligned boost/speed/ammo pills with flame/bullet icons and a right-aligned comic reload slider. All new 3D meshes use toon + inverted-hull ink materials, new pooled props allocate at `_ready()`, and gameplay decouples through GameEvents.

## Verification so far

The smoke test passes menu navigation, settings, difficulty selection and saving with keyboard/controller actions, legacy best-score migration, day/night fixed-time phases and wrap, pause/retry cycle behavior, garage paint, progression, boost, projectiles, wipeout and retry. The environment check recycled the road and roadside for 1.88 km with constant node count, aligned chunks, connected wires and 250 m gantry spacing. Weapon checks passed for both muzzle configurations. The extended seeded LAN track check passed for Easy, Normal and Hard across two step sizes and perk states with safe lanes and pickup timing checks: Normal kept its original 290 encounters (Easy 239, Hard 315). Two actual local Godot game instances passed the LAN loopback (Hard boosted distance sanity, difficulty lock, rematch change to Easy) and the full integration check (different solo preferences, host-selected difficulty, synchronized dusk clock and locked selector).

The latest short fullscreen benchmark measured 240.0 FPS with a 5.35 ms 95th-percentile frame time (720 frames at 2440 x 1373 on the local RTX 4060); the previous 20-second run measured 239.4 FPS / 5.28 ms p95. Fixed-time Hard-profile day cycle screenshots (`preview-hard-night.png`, `preview-hard-dawn.png`, `preview-hard-day.png`, `preview-hard-dusk.png`), the Hard title screenshot and `cycle-capture.log` were saved under `%TEMP%/lane-dash-desktop`, after checking title/drive previews, car, obstacles, pickups and HUD readability across phases. Longer sessions, six-player performance and a physical LAN test remain to be measured.

The [desktop README](desktop/README.md#development-checks) has the commands. Screenshots, measurement scripts and logs live under %TEMP%/lane-dash-desktop on Windows.