# Lane Dash for Desktop

Lane Dash is a three-lane arcade racer on a comic-inked synthwave highway. Dodge barriers, chain coins, collect nitro and ammo, and chase a longer run. The game also supports racing against friends on a local network.

## Run the game

Open Godot 4.8 (standard edition), import [project.godot](project.godot), and press F5. The editor imports the models, fonts, icons and sound files on first launch. Use a standalone game window for fullscreen.

| Action | Keyboard | Controller |
| --- | --- | --- |
| Steer | A / D or arrows | Left stick |
| Nitro | Space | A |
| Fire | F | X |
| Air trick | Q | Y |
| Shockwave Slam (airborne) | S / Down | B |
| Active reload / Rail-Beam | F at sweet spot (at 0/5 ammo) | X |
| Start or retry | Enter | |
| Pause or resume | Esc | |
| Fullscreen | F11 | |
| Mute | M | |

Fresh profiles open fullscreen. Settings offers volume, mute, camera shake, fullscreen, 4x MSAA, a **Personal Best Ghost** toggle (off by default; runs are still recorded so enabling it later shows your best run) and an **Interceptor Rival Boss** toggle (on by default). The Controls page lets you remap the five gameplay keyboard bindings. The Garage shows the actual car with five paint choices. Preferences and best scores are saved locally, and the UI adapts to widescreen and narrow windows.

The home screen uses a compact left-side menu in widescreen and a centered bottom menu in narrow windows. Play is the main action, with difficulty and contract selectors underneath. Daily Run and LAN Multiplayer sit together, and Daily Goals expands to show individual objectives and medal progress.

Choose **Easy / Normal / Hard** by clicking the difficulty selector or pressing Left/Right while focused. Each preset changes starting and top speed, acceleration, row spacing, obstacle unlock distances, double-block frequency and pickup intervals. The first ammo (wave 3) and nitro (wave 5) waves, six perk milestones, collision clearances and steering response stay the same. Normal keeps the original tuning. The chosen difficulty is saved, retained on retry, and keeps a separate solo best score per preset (legacy `profile.best` migrates to Normal).

Races begin at dusk and run a 150-second day/night cycle (dusk → night → dawn → day → dusk). The sky, striped sun, stars, city windows, mountains, terrain, road, scenery shading, lights and neon/lamp glow all blend through the cycle; the home title keeps the sunset composition. The current phase is shown subtly under the score. Solo time advances only while racing and freezes on pause; retry restarts at dusk. In LAN the cycle follows the host's shared match clock with a smoothed visual clock.

## Race with friends (LAN)

1. Open **LAN Multiplayer**, enter a callsign and select Host Room.
2. Friends on the same local network enter the host's private IPv4 address and select Join Room. A room supports up to six human racers over UDP port 7777.
3. The host chooses a race format and difficulty (Easy, Normal or Hard) side by side; guests see the host's selection. Start the three-second countdown, race, then return to the lobby for a rematch. Difficulty is locked during countdown and racing and can be changed between rounds. The host's choice overrides each player's solo preference only for that LAN race; the shared day/night phase follows the host's elapsed match clock.

| Format | Win condition |
| --- | --- |
| Sprint | Highest score after 60 seconds |
| Distance | First to 1,200 m |
| Knockout | Last active racer remaining, with a cut every 15 seconds |

Everyone starts with five lives and empty ammo/nitro. Wipeouts cost one life and briefly slow the racer down. Ammo can send a warned lane hazard to a nearby-ranked rival; drafting in the same lane 5–22 m behind a rival charges a slingshot and can earn nitro. Coins, close calls and drafting build Pack Fever, which grants five seconds of free ammo and increased coin value.

The host coordinates rounds, lives, sabotage and results. The shared track uses a race seed and distance-based scheduling. Up to two nearby cars are drawn with distance labels, while the standings track the full pack. The clients still simulate their own driving and score, suitable for trusted friends. Local two-instance tests have passed. The current focus is physical LAN playtesting, with public online play reserved for a later phase.

## Project layout

The main scene assembles the highway at runtime. Open [main.tscn](scenes/main.tscn) and select LaneDash to find the Model Library, Environment Scene, Highway Billboards, Gantry Guides, Sound Bank and Projectile Scene in the Inspector.

| Folder | What belongs here |
| --- | --- |
| assets/models | Imported GLB meshes and the model library |
| assets/audio | WAV effects, engine loops and the sound bank |
| assets/fonts, assets/ui | Original fonts, HUD icons and menu themes |
| scenes/models | Editable model wrappers, weapon and exhaust mounts |
| scenes/environment | Sunset, lights and editable billboard panel |
| scenes/ui | Home, garage, settings, controls and HUD |
| src/game | Driving loop, collisions, progression and wave generation |
| src/render | Road, scenery, camera, models, shaders and effects |
| src/net | LAN sessions, shared race state and transport |
| src/audio, src/core, src/ui | Sound playback, saved settings and UI logic |
| tools, tests | Optional asset export and development checks |

## Edit a model

Export your model from SolidCraft or another 3D tool as GLB. Godot uses metres as world units, and GLB keeps the mesh and materials in one file. glTF also works with its associated buffers and textures.

1. Put the asset in [assets/models](assets/models/).
2. Open the corresponding [model scene](scenes/models/) and replace its Visual child with your imported model.
3. Adjust the position, rotation and scale in the Inspector. Press F5 to check the result in gameplay.
4. If your replacement has its own scene, assign it in [model_library.tres](assets/models/model_library.tres) or the Model Library field on LaneDash.

| Model | Asset | Scene to edit |
| --- | --- | --- |
| Car | [cyan_hatch.glb](assets/models/cyan_hatch.glb) | [car.tscn](scenes/models/car.tscn) |
| Cone | [cone.glb](assets/models/cone.glb) | [cone.tscn](scenes/models/cone.tscn), [cone_pair.tscn](scenes/models/cone_pair.tscn) |
| Barricade | [barrier.glb](assets/models/barrier.glb) | [barrier.tscn](scenes/models/barrier.tscn) |
| Direction signs | [left.glb](assets/models/left.glb), [right.glb](assets/models/right.glb) | [left.tscn](scenes/models/left.tscn), [right.tscn](scenes/models/right.tscn) |
| Roadblock and ramp | [roadblock.glb](assets/models/roadblock.glb), [ramp.glb](assets/models/ramp.glb) | [roadblock.tscn](scenes/models/roadblock.tscn), [ramp.tscn](scenes/models/ramp.tscn) |
| Coin | [coin.glb](assets/models/coin.glb) | [coin.tscn](scenes/models/coin.tscn) |
| Nitro | [nitro.glb](assets/models/nitro.glb) | [nitro.tscn](scenes/models/nitro.tscn) |
| Ammo | [ammo.glb](assets/models/ammo.glb) | [ammo.tscn](scenes/models/ammo.tscn) |

Overwriting a GLB under the same filename keeps the scene reference. Saving a replacement under a new name makes it easy to compare or switch models later. The optional [web model export script](tools/export_web_models.mjs) regenerates the original imported GLBs, so keep custom replacements under their own names if using that tool.

```powershell
bun desktop/tools/export_web_models.mjs
```

### Scale and car customization

The car measures 1.85 m wide and 1.25 m tall, with its origin at road level and facing negative Z. Each lane is 2.35 m wide. Cones are 0.83 m tall, barricades 1.23 m, coins 0.52 m in diameter, nitro bottles 0.76 m tall and ammo cases 0.62 m wide. The paired cone scene shares two single cone instances. The ramp import uses a root scale of 1.0 and is about 1.8 m wide. Use these proportions when importing models, and adjust the half-width in [collision.gd](src/game/collision.gd) if the actual obstacle width changes. [wave_director.gd](src/game/wave_director.gd) controls encounter timing.

The current Cyan Hatch is scaled to 0.82. On a replacement car, position ExhaustLeft and ExhaustRight at the exhaust tips; MuzzleCenter at the nose; MuzzleLeft and MuzzleRight at the front headlights. These markers drive the boost flames, muzzle flashes and single/twin projectiles. Wheel_FL, Wheel_FR, Wheel_RL and Wheel_RR are optional wheel pivots animated by [vehicle_motion.gd](src/render/models/vehicle_motion.gd). The contact shadow follows the lane independently of the car's banking and jumping.

[car_appearance.gd](src/render/models/car_appearance.gd) recognizes the named Lagoon cyan paint, Roof cyan, Shadow teal paint and Smoked blue glass materials. Older models can use BodyPaint and RoofPaint mesh names. The garage uses the same car scene, and the original web car remains available as car.glb.

The editable [cargo crate](scenes/models/cargo.tscn) and [rolling tyre](scenes/models/tire.tscn) scenes are registered in the model library and recycled through [EncounterPool](src/render/encounter_pool.gd). Their collision widths are in collision.gd. The tyre's warning and lane crossing are handled by [rolling_tire.gd](src/render/models/rolling_tire.gd). Cargo can be broken with shots, an aerial slam or Nitro Overcharge.

Pickups use a ground-level root and raised Visual child. The coin's centre is currently 0.72 m above the road. [pickup_finish.gd](src/render/models/pickup_finish.gd) caches the comic materials, preserves the pickup contrast and adds a gentle bob and sway. Missed ammo and nitro despawn shortly behind the player.

## Edit the highway

[Sunset](scenes/environment/sunset.tscn) contains the actual sun sphere, sky and directional lights. [Backdrop](src/render/backdrop.gd) configures the chase camera. The roadside layout is built by these focused scripts.

| File | What to adjust |
| --- | --- |
| [road.gd](src/render/road.gd) | Asphalt, lane and shoulder markings, rails, bollards and 250 m gantries |
| [roadside.gd](src/render/roadside.gd) | Variations, prop placement, visibility and recycling |
| [roadside_meshes.gd](src/render/roadside_meshes.gd) | Palms, rocks, outcrops, lamps and cables |
| [roadside_stop.gd](src/render/roadside_stop.gd) | Fuel stop, arcade and motor shop details |
| [city.gd](src/render/city.gd) | Skyline, mountains and matching inked ridge crests |
| [day_cycle.gd](src/render/day_cycle.gd) | Editable 150 s day/night keyframes, 4 Hz theme updates, lights, sun and shared shader theme uniforms |
| [difficulty.gd](src/game/difficulty.gd) | Easy/Normal/Hard presets and LAN distance sanity rate |
| [encounter_patterns.gd](src/game/encounter_patterns.gd) | Authored obstacle and stunt sequences |
| [weather_director.gd](src/render/weather_director.gd) | Seeded clear, rain and mist transitions, fixed GPU effect batches |
| [Shaders](src/render/shaders/) | Comic shading, outlines, road/terrain textures, sky, sun, haze, neon and effects |

We use ten 40 m road chunks and ten matching roadside chunks. They scroll past the car and wrap by 400 m when a chunk's Z exceeds 45 m. Two reusable gantries scroll separately with exact 250 m spacing. All scenery is created at startup, then recycled by changing transforms, visibility and milestone text.

Open [billboard.tscn](scenes/environment/billboard.tscn) to adjust Headline, Subline, Palette and Brightness. The labels fit automatically. The LaneDash node's Highway Billboards array supplies the runtime text (COIN RUSH, X5 MULTIPLIER, LANE DASH); Gantry Guides sets the overhead labels. The default MILESTONE includes the actual distance.

The day/night cycle lives in [day_cycle.gd](src/render/day_cycle.gd). It ports the web `dayCycle.js` four-keyframe interpolation (`night`, `dawn`, `day`, `dusk`) at 4 Hz over a 150-second loop, with editable palette data adapted to the muted comic look. Races start at dusk (`RACE_START_SECONDS = 112.5`); the title keeps the sunset composition. Theme updates change sky/sun uniforms, ambient and directional lights, skyline windows, mountain/terrain haze, road tones, scenery ink shading, lit windows/neon and streetlamp glow without rebuilding meshes, materials or skies. Sun position/scale is smoothed between updates. [asphalt.gdshader](src/render/shaders/asphalt.gdshader), [terrain.gdshader](src/render/shaders/terrain.gdshader), [scenery_ink.gdshader](src/render/shaders/scenery_ink.gdshader), [skyline.gdshader](src/render/shaders/skyline.gdshader) and [mountain.gdshader](src/render/shaders/mountain.gdshader) expose shared theme uniforms.

## Sensory juice, stunts, rivals and ghost garage

- **GameEvents autoload** ([game_events.gd](src/core/game_events.gd)) is the shared signal bus for `obstacle_smashed`, `multiplier_changed`, `boss_defeated`, `fever_started`, hitstop, reload, slam and rail-beam events.
- **Camera and juice:** [camera_rig.gd](src/render/camera_rig.gd) lerps FOV 65→85 from base speed to max multiplier + Nitro, adds spring-damped lane-bank roll and trauma shake. [juice_overlay.gd](src/ui/juice_overlay.gd) + [juice_overlay.gdshader](src/render/shaders/juice_overlay.gdshader) draw radial inked speed lines, a 1-frame black/white comic invert flash and `trigger_hitstop(duration, flash_invert)` (0.05× time-scale for 0.035 s).
- **Four-stem music:** [dynamic_audio_manager.gd](src/audio/dynamic_audio_manager.gd) plays synchronized `bass`, `drums`, `arp` and `lead` loops from `assets/audio/music/` (regenerate with [generate_music.mjs](tools/generate_music.mjs)); arp fades in at X3 and lead at X5/Fever.
- **Stunts:** [stunt_pool.gd](src/render/stunt_pool.gd) preallocates inked glowing ramps, shockwave rings, rail beams, spike mines and debris chunks at `_ready()`. Ramps launch a parabola with slight slow-mo apex; S/Down in air triggers Shockwave Slam (15 m hazard conversion into coins, hitstop and cyan ring). At 0/5 ammo an active-reload slider appears in the HUD; hitting F in the sweet spot refills to 5 and arms the next shot as a Piercing Rail-Beam that vaporizes the lane ahead.
- **Boss & contracts:** [rival_boss_controller.gd](src/game/rival_boss_controller.gd) spawns THE INTERCEPTOR every 500 m (toggle in Settings) with lane-shift telegraphs, spike mines, rear weak spot (shoot it or Nitro-ram from behind), multi-hitstop defeat, coin shower and persistent boss-win unlock progress. [contract_manager.gd](src/game/contract_manager.gd) drives the home CONTRACT selector: Standard 1.0×, Hyper Traffic 1.5×, Glass Cannon 2.0× and Overdrive Speed 2.5× with spacing/speed/glass-cannon changes and Gold Medal payouts saved in `profile.cfg`.
- **Ghost & garage:** [ghost_recorder.gd](src/game/ghost_recorder.gd) records 20 Hz snapshots (`time`, `lane`, `pos_y`, `is_boosting`), saves the highest-scoring solo run to `user://best_ghost.dat`, and replays a very faint translucent inked ghost car marked with a small PB rosette icon when **Personal Best Ghost** is enabled. [garage_hub.tscn](scenes/ui/garage_hub.tscn) + [garage_hub.gd](src/ui/garage_hub.gd) build the live 3D garage turntable inside the **Garage page preview**, with controls for wraps, exhaust flame colors and slim hood turret attachments ([car_cosmetics.gd](src/render/models/car_cosmetics.gd)); Interceptor Pink flame unlocks at 1 boss win and Interceptor Rail turret at 2. THE INTERCEPTOR uses the radar-warning icon above the boss instead of a text label.
- **HUD:** boost charges sit bottom-left with cyan flame icons, speed bottom-centre, ammo bottom-right with bullet slots and an F keycap; the compact round-ended active-reload slider sits above the ammo pill on the right.

## Retention pass: daily runs, contracts and heat gates

- **Daily Seeded Challenge:** [daily_challenge.gd](src/game/daily_challenge.gd) derives a deterministic seed and fixed difficulty preset from the local date. Select **Daily Run**, then **Play Daily**. The race uses Standard contract, locks the difficulty/contract selectors, and records the daily best, consecutive-day streak and Gold Medal payouts in `profile.cfg`. The menu badge shows the daily best and streak while the challenge is selected.
- **Daily Mini-Contracts + Medal Track:** [mini_contracts.gd](src/game/mini_contracts.gd) picks three objectives each day from a pool and persists progress across runs. Open **Daily Goals** in the home menu to see all three, their progress and the total Gold Medals. Completing one pays Gold Medals, notifies in-game and saves immediately. Reaching five Gold Medals unlocks the **GOLD RUSH** exhaust flame in the Garage page (alongside Interceptor Pink at one boss win and Interceptor Rail turret at two).
- **Risk/Reward Heat Gates:** [heat_gate.gd](src/game/heat_gate.gd) spawns a pooled inked three-lane gate every ~360 m (first at 220 m). Left lane **BANK** locks in the accumulated Heat pot as score and clears heat; center **KEEP** leaves everything unchanged; right lane **PUSH** raises Heat level (max x3), increasing speed by 5%/level and raising the pot rate by 50%/level — but Heat pot is lost on wipeout. HUD shows `HEAT xN · POT` under the score, and wipeout results include any lost Heat. Gates are disabled in LAN.
- **UI polish:** added UI hover and select sounds (`assets/audio/ui_hover.wav`, `ui_select.wav`) wired to all menu buttons, and removed the decorative yellow card corner brackets.

## Menus, sound and effects

The [UI scenes](scenes/ui/) define the home, settings, controls, garage and HUD. Keep the named nodes that the scripts in src/ui use, or update their paths when renaming them. Shared styles live in [menu_theme.tres](assets/ui/menu_theme.tres) and [hud_theme.tres](assets/ui/hud_theme.tres); the original Bungee and Chakra Petch fonts are retained. Menu panels, icon buttons and HUD meters have small reusable scripts.

All audio files are in [assets/audio](assets/audio/). Open [sound_bank.tres](assets/audio/sound_bank.tres) to replace events with imported AudioStreams or edit the boost/wind/rush gains. The boost uses [boost.wav](assets/audio/boost.wav), [wind.wav](assets/audio/wind.wav) and [roar.wav](assets/audio/roar.wav) from the earlier Rust port. The activation plays once and the wind/roar loops ease with speed and boost state. [arcade_audio.gd](src/audio/arcade_audio.gd) manages the voice pool. The optional [generate_sfx.mjs](tools/generate_sfx.mjs) regenerates synthesized effects and the engine loop while preserving those three imported WAVs.

The [projectile scene](scenes/models/projectile.tscn), exhaust jets and flashes in the car scene are editable. [speed_lines.gd](src/render/speed_lines.gd) and [impact_particles.gd](src/render/impact_particles.gd) handle pooled motion streaks, debris and impacts. The shaders control the actual flame, trail and screen feedback.

## Development checks

Run the commands from the repository root with Godot on your PATH, or substitute the path to your Godot executable. For an isolated Windows test profile, set APPDATA in the test terminal to a folder under %TEMP%/lane-dash-desktop before starting Godot.

```powershell
godot --headless --editor --path desktop --import --quit
godot --headless --path desktop -- --smoke
godot --headless --path desktop --script res://tests/car_shot_check.gd
godot --headless --path desktop --script res://tests/lan_track_check.gd
godot --headless --path desktop --script res://tests/encounter_models_check.gd
godot --headless --path desktop --script res://tests/weather_check.gd
godot --path desktop -- --preview --drive --fullscreen
godot --path desktop -- --preview --boost --fullscreen
godot --path desktop -- --preview --drive --road-at=465 --fullscreen
godot --path desktop -- --preview --drive --difficulty=Hard --cycle-at=0
godot --path desktop -- --preview --drive --difficulty=Hard --cycle-at=37.5
godot --path desktop -- --preview --drive --difficulty=Hard --cycle-at=75
godot --path desktop -- --preview --drive --difficulty=Hard --cycle-at=112.5
godot --path desktop -- --preview --garage-hub --fullscreen
godot --path desktop -- --boost-demo
godot --path desktop -- --benchmark --benchmark-seconds=20 --fullscreen
```

The smoke test covers menus, settings, difficulty selection (keyboard/controller actions), per-difficulty best migration, day/night phases and wrap, pause/retry cycle behavior, camera rig/hitstop/audio stems, pooled ramps/shockwave/rail beams/debris, active reload, boss encounters and rewards, contract effects, ghost save/load/replay, garage hub cosmetics, progression, weapons, nitro, collision feedback and the scenery pool. The seeded [lan_track_check.gd](tests/lan_track_check.gd) compares Easy, Normal and Hard at two step sizes and perk states, verifies first pickup waves, repeat intervals and safe lanes, and checks the new authored sequences, reachable lane transitions and heat-gate reservations across difficulties and contracts. Preview options include `--title`, `--settings`, `--controls`, `--garage`, `--twin-shot`, `--impact`, `--portrait`, `--difficulty=` and `--cycle-at=<seconds>`; fixed cycle times 0 / 37.5 / 75 / 112.5 capture night / dawn / day / dusk. The road-at option captures a protected run at a chosen distance. The benchmark reports FPS and 95th-percentile frame time.

For LAN testing, run both of these in separate terminals. The first hosts a room and the second joins it on the same machine. The [lan_game_check.gd](tests/lan_game_check.gd) harness can be used the same way to verify the full game integration.

```powershell
godot --headless --path desktop --script res://tests/lan_loopback.gd -- --host
godot --headless --path desktop --script res://tests/lan_loopback.gd -- --guest
```

Settings and scores live in Godot's user data directory. Screenshots, measurement scripts and verification logs belong in %TEMP%/lane-dash-desktop on Windows. Godot's .godot/ cache is ignored; keep .gd.uid and asset .import files with the project.

## Next development pass

Difficulty presets, multi-row encounters, encounter-clear bonuses and clear/rain/mist weather are implemented. The 20-second Hard rain benchmark measured 234.7 FPS / 5.61 ms p95 on the local RTX 4060. The next pass can expand the pattern library, playtest the risk/reward loop and refine weather ambience. The [desktop port plan](../DESKTOP_PORT_PLAN.md#handover-for-the-next-desktop-pass) has the current encounter and weather handover.
