# Scattershift for Desktop

Scattershift is a Godot 4.8 arcade highway game with a comic-inked, cel-shaded look. Its direction is creative obstacle destruction, chain reactions and high-energy solo play. The main solo mode is a **seven-lane wide highway** with seeded obstacle rows, combat pickups, boost ramps, a live Terrain3D valley and a day/night cycle. Local LAN races and the older three-lane Daily mode still run on the classic flow.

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

### Wide interceptors (optional)

Wide solo runs can now spawn one **Interceptor** at a time, controlled by **Settings → Interceptors (wide)** (on by default; it shares the saved `boss_enabled` switch with the classic Interceptor Rival Boss, and the Settings label changes to match the mode). The first interceptor is announced around 150 m, and another arrives about 190 m after you destroy the current one. Each run cycles through three archetypes, offset by your chosen style:

| Interceptor | Armor | What it does | How to beat it |
| --- | --- | --- | --- |
| **HUNTER** (red/pink) | 3 | Chases just ahead, cycles between tailing close and pulling a lead, charges a glowing muzzle and fires a fast **rail slug** down a single-lane lock (red ring, 0.62 s warning). | Change lane or jump the red ring, shoot it down, missile it, or boost-ram it for 2 armor. |
| **WARDEN** (amber) | 5 | Heavy blocker that drives 16–28 m ahead, biases into your lane, and drops a destructible striped **barricade** behind itself. | Barricades can be shot, missile'd, slammed or Overcharge-smashed; the Warden itself is slow to boost and the easiest to catch with nitro. |
| **PHANTOM** (cyan/violet) | 2 | Fast lightweight that nitro-sprints ahead and fires a three-lane **spread** of glowing cyan plasma orbs (cyan ring warnings, 0.72 s telegraph). | Move two lanes or jump; it is fragile and dies fast to bullets, missiles or a single ramp slam. |

**Spawning is always announced.** Before a car appears, a persistent HUD line appears under the score (`! INTERCEPTOR INBOUND // HUNTER 0.8s`), a two-tone alert plays, and an on-road ring, tall beacon pillar and `! HUNTER INBOUND` label mark the exact lane ~26 m ahead. When the timer ends, the car arrives at that marker with a colour ring and particle burst, and the HUD line switches to its live name and armor (`INTERCEPTOR // HUNTER 3/3`). Interceptors no longer jump off golden ramps: they stay grounded and steer around them, so ramps remain a player-only mechanic and nobody flies out of nowhere.

The lane AI reads the road 58 m ahead roughly three times a second, but it now uses a damped spring steering model with lateral acceleration limits, car roll and a target-lane commitment window, so it eases across lanes like a car instead of snapping left and right. It avoids sitting in your lane when the gap is under ~5.5 m and aims to either hold a lead, pull ahead, or repass instead of camping beside you. Its speed is tied to your **base** pace (not your nitro speed), and your nitro triggers a visible counter-boost after a short reaction delay, so a well-timed boost can still get you past before it fires its own nitro to chase you back down. All three types boost with twin exhaust glows and trail particles and carry a colour-coded name/armor tag above the car.

**Shots are real projectiles now.** The pulsing lane rings are only the lock-on telegraph; while charging, the interceptor's front muzzle glows in its type colour. When it fires, HUNTER launches a layered magenta/white rail slug with a glow halo and trail; PHANTOM launches three cyan plasma orbs that arc toward the marked lanes with particle trails. Each projectile lands with its own impact ring and particle burst, and the hit is resolved on arrival, so lane-changing or jumping after the shot is fired is a genuine dodge (shown as `DODGED` or `AIR DODGE`). WARDEN still deploys destructible amber barricades between itself and you.

Hits from bullets (1), missiles (2), Shockwave Slam (2) and boost-rams (2) damage armor; each hit pays a small combo-scaled score and updates the tag. Destroying one triggers a large explosion, payouts and a two-step combo bump. Normal car contact is forgiving (a short stumble and push apart, no shield lost); shots that connect cost one shield and use the same hit-stun/invulnerability window as hazards. Turning the setting off removes any active interceptor, warning marker and pending spawn immediately.

### Title and first launch

The title screen is the same wide highway scrolling at 14 m/s with the car parked on it, the seven-lane tile and the live Terrain3D valley behind it. On a cold start, `src/ui/startup_loading.gd` covers the window with a progress loader while `wide_terrain.gd` imports the twelve terrain regions one per frame with the default checkered material disabled and the Terrain3D node hidden. Only once every region is uploaded does it reveal the terrain and fade the loader into the title. If the Terrain3D add-on is missing, the loader still finishes and the run falls back to the road tile without the valley.

## Classic three-lane mode and LAN

Daily runs, LAN multiplayer and the dev flags `--classic`, `--smoke`, `--preview`, `--benchmark` and `--boost-demo` use the older three-lane gameplay in `src/game/game.gd`. It is also where the remaining classic systems live: the classic Interceptor boss, contracts, active reload and rail-beam, heat gates, daily mini-contracts and medals, weather, three-lane AI rivals and the classic ramp/slam/trick kit. Those systems are separate from the wide highway's new interceptor squad, which lives in `src/render/routes/wide_interceptors.gd`.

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

**Settings** has independent **MUSIC** and **EFFECTS** volume sliders (defaults 62% and 86%), plus mute, camera shake, fullscreen, 4× MSAA, Personal Best Ghost and the AI toggle. The AI toggle reads **Interceptors (wide)** in wide mode and **Interceptor Rival Boss** in classic mode; both use the saved `boss_enabled` value. Music runs through a `Music` bus and gameplay/UI effects through an `SFX` bus; the sliders are saved in `user://settings.cfg`. Older configs that only have a master `volume` value are migrated proportionally. Dragging the Effects slider previews a click on release.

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

Run from the repo root, replacing `godot` with your Godot 4.8 executable if it is not on PATH. On Windows, test captures and throwaway profiles belong in the system's temporary directory. The commands below support `--headless` unless they capture frames.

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
godot --path desktop -- --wide-shot=incoming --wide-seconds=3.5 --wide-combat=incoming
godot --path desktop -- --wide-shot=hunter --wide-seconds=3.5 --wide-combat=hunter
godot --path desktop -- --wide-shot=warden --wide-seconds=3.5 --wide-combat=warden
godot --path desktop -- --wide-shot=phantom --wide-seconds=3.5 --wide-combat=phantom
godot --path desktop -- --preview --settings      # classic UI captures: --title/--settings/--controls/--garage

# Performance
godot --path desktop -- --wide-bench --benchmark-seconds=5
godot --path desktop -- --benchmark --benchmark-seconds=20 --fullscreen
```

`--wide-check` boots the real main scene and covers the cold-start loader, hidden/revealed Terrain3D, overhead player dot, forward-flying bullets plus combo side tracers, far-targeted missile multi-kill, ramp launch, hazard fly-over, slam shockwave, trick landing, loop seam, scheduled ramps, all three wide interceptors (inbound warning marker + persistent HUD alert, nitro counter-boost, committed/eased lane changes, grounded ramp avoidance, bullet/missile armor damage, Warden barricade drop, Phantom plasma spread projectile and shield hit, off-toggle cleanup), style selector, ghost recording, tyre hazard, pause and title restore. `--smoke` covers the classic/LAN setup: settings persistence, separate Music/Effects bus levels, difficulty migration, day/night, menus, progression, projectile impact, pause, wipeout and retry. `--wide-shot` waits for the loader/terrain before capturing, and `--title-shot` waits for the title backdrop to finish loading.

On the local RTX 4060 at 2440×1373, the wide benchmark sits in the **220–230 FPS range with ~6–6.5 ms p95** frame time (`--wide-bench --benchmark-seconds=5`), including terrain, shadows, foliage, combat, ramps and interceptors. If numbers look off, check that you are not running a debug build or a fullscreen capture on a busy desktop.

Settings, best scores, profiles and ghosts live in Godot's user-data directory (`user://settings.cfg`, `profile.cfg`, `best_ghost.dat`). Screenshots and checks belong in the temp folder; don't commit them. Godot's `.godot/` cache is ignored — keep `.gd.uid` files and `.import` metadata with the project.

## Add-ons, exports and repo notes

This repo shares its root with the web edition. Always import `desktop/project.godot`, and use Git from the repo root.

- **Terrain3D 1.1.0 is a real runtime dependency for wide mode.** It is installed under Git-ignored `desktop/addons/terrain_3d`; `wide_terrain.gd` loads it dynamically and degrades to just the road tile if the class is missing. Install Terrain3D on another machine (or vendor/export it deliberately) if you want the 3D valley and mountains.
- **RoadGenerator 0.9.5** is only needed for the local authoring pipeline under `desktop/demo/road_generator/`. The baked road resources in `assets/models/roads/` are committed and have no add-on references.
- **@icons 1.5.0** is an editor icon add-on; the wide HUD's bullet silhouette was taken from its `bullet.svg` and copied into `assets/ui/bullet.svg`, so the game does not load the add-on at runtime.
- **LimboAI 1.8.1** is installed locally but not required at runtime. The wide interceptors are native GDScript (`wide_interceptors.gd`) so they ship in the normal export without the add-on; LimboAI is still available if a future traffic/rival system wants hand-built behaviour trees.
- `.gitignore` excludes `/desktop/addons/`, `/desktop/demo/`, `/desktop/road_demos/`, the @icons picker, `.godot/`, exports and local logs. I removed the unused wide preview sandbox, old local demo clutter, orphaned icons and dead combat helpers in the final cleanup pass.
- Git attributes enforce LF line endings and mark binary assets; `.editorconfig` uses tabs for GDScript and shaders.

### Windows beta build

`desktop/export_presets.cfg` is committed and defines the **Windows Desktop** release preset. Project metadata is set in `project.godot` (`config/version = 0.1.0-beta.1`, app icon and dark boot splash). The green Scattershift icon is shared with the web edition. In `assets/ui/`, `app_icon.png` is the 512 px project icon, and `app_icon.ico` contains 16, 32, 48, 64, 128 and 256 px icons for the Windows executable and taskbar.

Build the beta from the repo root with:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File desktop/tools/build_windows_beta.ps1 -Godot "C:\path\to\Godot_v4.8-stable_win64_console.exe"
```

The script runs `--wide-check` and `--smoke` first (pass `-SkipTests` to skip them), imports assets, exports the release build with an embedded PCK, and moves Terrain3D's Windows release DLL from beside the exe into `addons/terrain_3d/bin/` so its library can load. Keep that folder next to `Scattershift.exe`. The script then adds `README.txt`, third-party license texts, a zip archive and a `.sha256` file under the ignored `desktop/exports/` folder.

New Windows builds produce `desktop/exports/Scattershift-0.1.0-beta.1-win64.zip` and the unpacked `desktop/exports/Scattershift-beta-win64/` folder. The executable is `Scattershift.exe`. Player saves and logs continue to use the existing Godot user-data directory so earlier progress remains available. Export output and credentials are ignored by Git. The renamed beta still needs a fresh export and release check.

## Known gaps / next pass

The wide highway is the default solo experience with optional Hunter/Warden/Phantom interceptors, ghost playback, styles, combat, ramps, cosmetics and settings. Contracts, heat gates, Daily mini-contracts, the classic Interceptor boss and weather are still waiting to be ported from the classic mode, and the wide AI currently runs one active interceptor at a time. The next useful passes are a real LAN playtest with the overhead marker, a feel pass on interceptor attack cadence and armor once more people have played it, and then porting the remaining classic systems (or experimenting with multiple simultaneous interceptors in Gauntlet).
