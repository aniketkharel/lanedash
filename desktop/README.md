# Lane Dash for Desktop

Lane Dash is a Godot 4.8 arcade racer with a comic-inked, cel-shaded look. The main solo mode is a **seven-lane wide highway** with seeded obstacle rows, combat pickups, boost ramps, a live Terrain3D valley and a day/night cycle. Local LAN races and the older three-lane Daily mode still run on the classic flow.

Open [project.godot](project.godot) in Godot 4.8 (standard build) and press **F5**. The first launch imports fonts, meshes, icons and audio, then shows a loading screen while the Terrain3D valley and title backdrop build. Fresh profiles start in fullscreen; fullscreen can be toggled in Settings or with **F11**.

## Controls

| Action | Keyboard | Controller |
| --- | --- | --- |
| Steer | A / D or arrows | Left stick |
| Nitro | Space | A |
| Fire (regular ammo) | F | X |
| Ballistic missile (wide mode) | G | |
| Air trick | Q | Y |
| Shockwave Slam (while airborne) | S / Down | B |
| Active reload / Rail-Beam (classic mode) | F at the sweet spot at 0/5 ammo | X |
| Start / retry | Enter | |
| Pause / resume | Esc | |
| Fullscreen | F11 | |
| Mute | M | |

The five gameplay keyboard actions can be rebound from **Settings → Controls**. `G` (missile) and `S`/Down (slam) are fixed. In a wide run, `1 / 2 / 3` switch between CRUISE, BOUNTY and GAUNTLET and restart the run.

## Solo wide highway (default Play)

Solo **Play** drops you on a straight seven-lane highway instead of the older three-lane road. Each lane is 2.35 m wide, the asphalt is 18.4 m across and the road is a baked 300 m tile that loops seamlessly. New obstacle rows arrive every 17 m and always leave a moving safe lane, so there is a readable route through the traffic.

There are three styles, chosen from **Race Setup → STYLE** on the home screen and saved between sessions:

| Style | Shields (max / start) | Feel |
| --- | --- | --- |
| CRUISE | 4 / 4 | Baseline speed and boost, balanced drops and hazards. |
| BOUNTY | 5 / 4 | More cargo crates, more ammo/missile/frenzy drops, slightly higher score and smash value. |
| GAUNTLET | 4 / 3 | Faster, denser late rows, fewer nitro drops, higher score/smash multipliers. |

Hazards are cones, cone pairs, barriers, roadblocks, cargo crates and stacked spare tyres. Before boosting, a hit costs one shield and briefly stumbles the car; at zero shields the run ends on the WIPEOUT screen with your best score saved. While boosting, the same contact becomes an **Overcharge Smash**: the hazard breaks, you keep your shield and the boost timer extends.

Pickups are deliberately light at the start: six coins in the centre lane, one nitro canister and one starting nitro charge. Regular ammo starts empty. Each pickup pays a small base score and adds to the combo counter, which climbs every four events up to x8 and resets if you go too long between pickups, smashes or shots. Frenzy doubles base score while it lasts. The HUD tracks nitro (blue bottle icons), speed, shield, score, combo, regular ammo (brass cartridge icons on the F chip) and ballistic ammo (orange rocket icons on the G chip).

### Ammo and combat

- **Regular ammo (`F`)** fires actual tracer projectiles down the current lane at 108 m/s, up to 175 m. Hold `F` to stream them. A bullet hits the first hazard in its lane and pays 65 × combo. From combo 4, a free side bullet peels into whichever neighboring lane has more hazards ahead; from combo 7 both neighbors get one too.
- **Ballistic ammo (`G`)** launches a visible 3D rocket at 92 m/s toward the densest obstacle row 35–108 m ahead. The orange ring on the road shows the target row before you fire. It ignores everything on the way there and detonates downrange in a full-width grenade blast (±11 m along the road, all seven lanes), paying 1.15 × base × combo per hazard, with multi-kill bonuses and chained secondary explosions. Hold `G` to ripple-fire your remaining missiles.
- The cyan ring marks the next obstacle your lane bullet will hit. Muzzle flashes, impact bursts, screen flash, shake and runtime-synthesised launch/explosion sounds in `src/audio/wide_sfx.gd` handle the feedback. Both perks use the same 3D projectile and FX pools as the classic mode.

### Boost ramps and air moves

Every sixth row places a golden chevron **Boost Ramp** in one of the hazard lanes, 4.8 m before the row. The ramp is harmless if you miss it; if you line it up, you launch into a 1.2 s, 3.15 m arc that clears the ground hazards underneath while the camera lifts and the car pitches through the jump.

While airborne:

- Press **Q** to arm a 360° barrel-roll trick. Sticking the landing adds a trick bonus, an extra combo step and a longer mini-boost.
- Press **S / Down** to cut the jump into a **Shockwave Slam**. The landing blast clears hazards within about 9 m ahead/behind and ±7.5 m sideways, chains explosions and expanding cyan/gold rings, and shakes the camera.
- Doing nothing lands cleanly for a smaller flat bonus, one combo step and a short Overcharge boost.

The airborne height is recorded in Personal Best ghosts, so a saved run replays the jump too.

### Finding your car

A tiny cyan-white glowing dot floats above the player's car whenever you are racing. It follows the car through jumps and stays upright, and is hidden on the title and wipeout screens. It is mostly there so you can pick yourself out in LAN packs, but it also gives solo runs a clear anchor above the roof.

### Title and first launch

The title screen is the same wide highway scrolling at 14 m/s with the car parked on it, the seven-lane tile and the live Terrain3D valley behind it. On a cold start, `src/ui/startup_loading.gd` covers the window with a progress loader while `wide_terrain.gd` imports the twelve terrain regions one per frame with the default checkered material disabled and the Terrain3D node hidden. Only once every region is uploaded does it reveal the terrain and fade the loader into the title. If the Terrain3D add-on is missing, the loader still finishes and the run falls back to the road tile without the valley.

## Classic three-lane mode and LAN

Daily runs, LAN multiplayer and the dev flags `--classic`, `--smoke`, `--preview`, `--benchmark` and `--boost-demo` use the older three-lane gameplay in `src/game/game.gd`. It is also where the remaining classic systems live: the Interceptor boss, contracts, active reload and rail-beam, heat gates, daily mini-contracts and medals, weather, AI rivals and the classic ramp/slam/trick kit. Those systems have not been ported to the wide highway yet, and solo wide runs deliberately ship without AI rivals while the wide loop is tuned.

LAN rooms support up to six human racers over UDP port 7777. Open **LAN Multiplayer**, enter a callsign and host or join by private IPv4 address. The host picks the format and difficulty; everyone sees the same three-second countdown and shared day/night clock. Each racer has five lives, and wipeouts cost one life and briefly slow you down.

**LAN is experimental.** Local socket and lobby checks have passed. Real matches across separate computers with different local network and firewall configurations still need verification. The host opens UDP 7777 for the lifetime of the room, including the results screen so rematches work. A joining player uses a temporary UDP port. Leaving the room, disconnecting or removing the LAN session closes the corresponding socket.

| Format | How it ends |
| --- | --- |
| Sprint | Highest score after 60 seconds |
| Distance | First racer to 1,200 m |
| Knockout | Last active racer standing; one cut every 15 seconds |

Ammo can send a telegraphed lane hazard at a rival, drafting charges a slingshot and nitro, and coins/close calls/drafting build Pack Fever for free ammo and richer coins. Clients simulate their own driving and score, which is fine for trusted friends on a local network. The host owns the round state. The overhead "you" dot is especially handy here when cars bunch up.

Daily mode uses a date-seeded three-lane run with its own daily best/streak and three mini-objectives that pay Gold Medals. The garage and cosmetics work in both modes.

## Settings and audio

**Settings** has independent **MUSIC** and **EFFECTS** volume sliders (defaults 62% and 86%), plus mute, camera shake, fullscreen, 4× MSAA, Personal Best Ghost and the Interceptor Rival Boss toggle. Music runs through a `Music` bus and gameplay/UI effects through an `SFX` bus; the sliders are saved in `user://settings.cfg`. Older configs that only have a master `volume` value are migrated proportionally. Dragging the Effects slider previews a click on release.

The four-stem music manager fades bass/drums in from the start, arp from x3 and lead from x5 or Fever. `sound_bank.tres` holds the effect streams and boost/wind/rush gains; `arcade_audio.gd` manages the voice pool and bus volumes, and `dynamic_audio_manager.gd` keeps the stems in sync. `wide_sfx.gd` synthesises the missile launch/boom sounds at runtime so no extra WAV files are needed.

## Projects, models and highway authoring

| Folder | What is in it |
| --- | --- |
| `src/game`, `src/core` | Classic game loop, difficulty/contracts, storage and settings |
| `src/render/routes` | Wide runner, terrain, tile builder, track path maths and route helpers |
| `src/render` | Classic road/roadside, camera, models, foliage, shaders and effects |
| `src/ui` | HUD, menus, settings, garage, loading screen, HUD slot renderers |
| `src/audio`, `src/net` | Audio playback/music, synthesized wide SFX and LAN transport/state |
| `assets/models`, `assets/audio` | Imported GLB meshes, baked wide road resources, WAVs and the sound bank |
| `assets/fonts`, `assets/ui` | Fonts, themes and SVG icons |
| `scenes` | Main scene, model wrappers, UI scenes and environment pieces |
| `tests`, `tools` | Headless checks, LAN/capture harnesses and asset generators |

### Wide highway data and authoring

The wide road is baked ahead of time into `assets/models/roads/`:

- `wide_course.tscn` / `wide_course_mesh.res` — 300 m straight mesh, 25 surfaces, 6,175 vertices, UV2 lateral `-9.2..9.2` m.
- `wide_course_centerline.tres` — centreline curve used by `TrackPath`.
- `wide_asphalt.tres` + `src/render/shaders/curved_asphalt.gdshader` — seven-lane asphalt material (`road_lane_half = 8.225`, `road_edge_half = 9.2`).

`TrackPath` works in road space `(s, u, h)`: `s` is distance along the highway, `u` is lateral metres (+ right), `h` is height. Gameplay objects are placed with `ext_transform(global_s, u, h)` and the two tile copies wrap every 300 m, so rows and pickups survive across loops. The road is intentionally locked to a straight seven-lane layout — curves, split lanes and forks were tried and dropped. Please don't reintroduce them without revisiting the whole route/row system.

Authoring lives in the local Git-ignored `desktop/demo/road_generator/` folder (RoadGenerator 0.9.5). The baked files above are committed, so a clean checkout does not need the authoring add-on just to run the game. If you change the road shape or width, rebuild and verify with:

```powershell
godot --headless --path desktop --script res://demo/road_generator/create_wide_authoring_scene.gd
godot --headless --path desktop --script res://demo/road_generator/bake_wide_course.gd
godot --headless --path desktop --script res://tests/wide_track_check.gd
```

The visual roadside is built in code by `wide_tile_builder.gd`: lit 3D palms, 96 grass tufts, 52 shrubs, pines, broadleaf trees, boulders, lamps every 22 m, an overhead gantry and three service stops per tile (PIT STOP at 92 m right, MOTOR SHOP at 186 m left, ARCADE at 262 m right). `wide_terrain.gd` builds twelve 512 m Terrain3D regions (`x -1024..1024`, `z -1024..512`, 256 samples at 2 m spacing) as a flat valley corridor, foothills, rocky snow-capped ridges and a far horizon range; it also sets up the two-split sun shadows used in wide mode. The legacy flat mountain cut-outs are hidden while wide mode is active.

### Models and scale

Models are imported GLB files referenced from `assets/models/model_library.tres` and small wrapper scenes under `scenes/models/`. Put a replacement GLB in `assets/models/`, swap or assign it in the wrapper/model library, and press F5 to check it in game. The web export generator `tools/export_web_models.mjs` regenerates the original imported GLBs, so keep custom replacements under new filenames if you still use that tool.

Scale reference: lanes are 2.35 m wide; the car is about 1.85 m wide and 1.25 m tall with its origin at road level, facing -Z, and is currently scaled to 0.82. Cones are 0.83 m tall, barricades 1.23 m, coins 0.52 m across, nitro bottles 0.76 m and ammo cases 0.62 m wide. Collision widths live in `src/game/collision.gd`; rows and encounter pacing live in `src/game/wave_director.gd` for classic and `wide_runner.gd` for wide.

Model mounts that matter: `ExhaustLeft` / `ExhaustRight` drive the boost flames, `MuzzleCenter` / `MuzzleLeft` / `MuzzleRight` drive muzzle flashes and classic shots, and `Wheel_FL`, `Wheel_FR`, `Wheel_RL`, `Wheel_RR` are optional wheel pivots for `vehicle_motion.gd`. The contact shadow is a separate node that follows the lane and scales down while the car is airborne. Paint/material names recognized by `car_appearance.gd` include Lagoon cyan, Roof cyan, Shadow teal and Smoked blue glass, with `BodyPaint` / `RoofPaint` as fallbacks. Cargo crates and spare tyres reuse pooled scenes in `src/render/encounter_pool.gd`; pickups use `pickup_finish.gd` for their bob/sway.

### Classic scenery and systems (reference)

Classic mode builds the three-lane highway from ten 40 m road chunks and matching roadside chunks recycled every 400 m, with two gantries on a 250 m cadence. `road.gd` owns the asphalt/lane markings, `roadside.gd` and `roadside_meshes.gd` own props/cables/lamps/stops, `city.gd` owns the skyline and ridge silhouettes, and `day_cycle.gd` blends the 150-second dusk → night → dawn → day loop (starting at dusk, `RACE_START_SECONDS = 112.5`) across sky, sun, lights, road, terrain and shader uniforms. `camera_rig.gd` handles FOV escalation, lane-bank roll and trauma shake (and now the higher look during wide ramp jumps). `juice_overlay.gd` adds speed lines and comic invert flashes/hitstop. `stunt_pool.gd` pools classic ramps, shockwave rings, rail beams, spike mines and debris; `rival_boss_controller.gd` runs THE INTERCEPTOR every 500 m; `contract_manager.gd`, `heat_gate.gd`, `daily_challenge.gd` and `mini_contracts.gd` handle contracts, risk gates, Daily seeds and medals.

Ghost runs record at 20 Hz (`time`, lane, height, boost) in `user://best_ghost.dat`; the wide recorder stores all seven lanes and jump height. The garage hub renders the live car with paints, exhaust colours and hood turret styles, unlocking extras from boss wins and Gold Medals via `profile.cfg`.

Shared ink outlines come from `src/render/shaders/ink_outline.gdshader`, which applies a global `OUTLINE_SCALE = 0.72` in the vertex pass. Thinning the outline globally keeps silhouettes consistent across geometry, roadside props, pickups, hazards, cars and signs without editing every material.

## LAN development loop

For a two-instance loopback test, run these in separate terminals from the repo root, or use `tests/lan_game_check.gd`:

```powershell
godot --headless --path desktop --script res://tests/lan_loopback.gd -- --host
godot --headless --path desktop --script res://tests/lan_loopback.gd -- --guest
```

Run `godot --headless --path desktop --script res://tests/lan_port_check.gd` with UDP 7777 available to verify socket release, reconnecting, host shutdown and session teardown on one machine.

The LAN transport is a small UDP protocol; there is no dedicated server or internet matchmaking. Matchmaking and accounts belong to the web edition.

## Checks and benchmarks

Run from the repo root, replacing `godot` with your Godot 4.8 executable if it is not on PATH. On Windows I keep test captures and a throwaway profile under `%TEMP%/lane-dash-desktop`; the commands below are safe to run with `--headless` unless they capture frames.

```powershell
# Reimport assets after adding or replacing files
godot --headless --editor --path desktop --import --quit

# Main checks
godot --headless --path desktop -- --wide-check
godot --headless --path desktop -- --smoke
godot --headless --path desktop --script res://tests/wide_track_check.gd
godot --headless --path desktop --script res://tests/lan_track_check.gd
godot --headless --path desktop --script res://tests/car_shot_check.gd
godot --headless --path desktop --script res://tests/encounter_models_check.gd
godot --headless --path desktop --script res://tests/weather_check.gd

# Visual captures (windowed; writes PNGs to the temp folder)
godot --path desktop -- --title-shot
godot --path desktop -- --wide-shot=drive --wide-seconds=4 --wide-style=cruise
godot --path desktop -- --wide-shot=ammo --wide-seconds=3.5 --wide-combat=ammo
godot --path desktop -- --wide-shot=missile --wide-seconds=3.5 --wide-combat=ballistic
godot --path desktop -- --wide-shot=ramp --wide-seconds=3.5 --wide-combat=ramp
godot --path desktop -- --wide-shot=jump --wide-seconds=3.5 --wide-combat=jump
godot --path desktop -- --preview --settings      # classic UI captures: --title/--settings/--controls/--garage

# Performance
godot --path desktop -- --wide-bench --benchmark-seconds=5
godot --path desktop -- --benchmark --benchmark-seconds=20 --fullscreen
```

`--wide-check` boots the real main scene and covers the cold-start loader, hidden/revealed Terrain3D, overhead player dot, forward-flying bullets plus combo side tracers, far-targeted missile multi-kill, ramp launch, hazard fly-over, slam shockwave, trick landing, loop seam, scheduled ramps, style selector, ghost recording, tyre hazard, pause and title restore. `--smoke` covers the classic/LAN setup: settings persistence, separate Music/Effects bus levels, difficulty migration, day/night, menus, progression, projectile impact, pause, wipeout and retry. `--wide-shot` waits for the loader/terrain before capturing, and `--title-shot` waits for the title backdrop to finish loading.

On the local RTX 4060 at 2440×1373, the current wide benchmark is around **231 FPS with 6.1 ms p95** frame time (`--wide-bench --benchmark-seconds=5`), including terrain, shadows, foliage, combat and ramps. If numbers look off, check that you are not running a debug build or a fullscreen capture on a busy desktop.

Settings, best scores, profiles and ghosts live in Godot's user-data directory (`user://settings.cfg`, `profile.cfg`, `best_ghost.dat`). Screenshots and checks belong in the temp folder; don't commit them. Godot's `.godot/` cache is ignored — keep `.gd.uid` files and `.import` metadata with the project.

## Add-ons, exports and repo notes

This repo shares its root with the web edition. Always import `desktop/project.godot`, and use Git from the repo root.

- **Terrain3D 1.1.0 is a real runtime dependency for wide mode.** It is installed under Git-ignored `desktop/addons/terrain_3d`; `wide_terrain.gd` loads it dynamically and degrades to just the road tile if the class is missing. Install Terrain3D on another machine (or vendor/export it deliberately) if you want the 3D valley and mountains.
- **RoadGenerator 0.9.5** is only needed for the local authoring pipeline under `desktop/demo/road_generator/`. The baked road resources in `assets/models/roads/` are committed and have no add-on references.
- **@icons 1.5.0** is an editor icon add-on; the wide HUD's bullet silhouette was taken from its `bullet.svg` and copied into `assets/ui/bullet.svg`, so the game does not load the add-on at runtime.
- **LimboAI 1.8.1** is installed locally and intentionally unused for now. It is reserved for a later wide-mode AI rival/Interceptor pass once the solo balance and layout feel right.
- `.gitignore` excludes `/desktop/addons/`, `/desktop/demo/`, `/desktop/road_demos/`, the @icons picker, `.godot/`, exports and local logs. I removed the unused wide preview sandbox, old local demo clutter, orphaned icons and dead combat helpers in the final cleanup pass.
- Git attributes enforce LF line endings and mark binary assets; `.editorconfig` uses tabs for GDScript and shaders.

### Windows beta build

`desktop/export_presets.cfg` is committed and defines the **Windows Desktop** release preset. Project metadata is set in `project.godot` (`config/version = 0.1.0-beta.1`, app icon and dark boot splash); the app icon comes from the web edition's `app-512.png` and a matching multi-size `.ico` lives in `assets/ui/`.

Build the beta from the repo root with:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File desktop/tools/build_windows_beta.ps1 -Godot "C:\path\to\Godot_v4.8-stable_win64_console.exe"
```

The script runs `--wide-check` and `--smoke` first (pass `-SkipTests` to skip them), imports assets, exports the release build with an embedded PCK, and moves Terrain3D's Windows release DLL from beside the exe into `addons/terrain_3d/bin/` — the exported `.gdextension` resolves its library at that relative addon path, so keep that folder next to `LaneDash.exe`. It then adds `README.txt`, third-party license texts, a zip archive and a `.sha256` file under the ignored `desktop/exports/` folder.

The current artifact is `desktop/exports/LaneDash-0.1.0-beta.1-win64.zip` (~40 MB compressed; the single-file `LaneDash.exe` is ~103 MB with the PCK embedded) and `desktop/exports/LaneDash-beta-win64/` is the unzipped stage. The exported build was verified from a fresh extraction of the zip: `--wide-check`, `--smoke` and a windowed `--title-shot` all pass with the Terrain3D valley loading and no missing-extension warnings. The exe is unsigned, so Windows SmartScreen may warn on first launch; testers can use **More info → Run anyway**. Testers' saves and logs live in `%APPDATA%\Godot\app_userdata\Lane Dash`. Export output and credentials are ignored by Git; only the preset, icons and build script are committed.

## Known gaps / next pass

The wide highway is the default solo experience. Contracts, heat gates, Daily mini-contracts, the boss, weather and AI rivals are still waiting to be ported from the classic mode. Ghost playback, styles, combat, ramps, cosmetics and settings are available, and the classic LAN mode is ready for further playtesting. The next useful pass is a real LAN playtest with the new overhead marker and a focused balance pass on ammo/ramp rewards before bringing LimboAI in for wide rivals.
