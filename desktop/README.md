# Scattershift for Desktop

Scattershift is a Godot 4.8 arcade highway game with a comic-inked, cel-shaded look. Its direction is creative obstacle destruction, chain reactions and high-energy solo play. The main solo mode is a **seven-lane wide highway** with seeded obstacle rows, combat pickups, boost ramps, a live Terrain3D valley and a day/night cycle. The Multiplayer hub runs wide 7-lane Bot Duels and LAN rooms; only the older three-lane Daily mode, the dev flags and `--classic` still use the classic flow.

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

Solo **Play** drops you on a straight seven-lane highway instead of the older three-lane road. Each lane is 2.35 m wide, the asphalt is 18.4 m across and the road is a baked 300 m tile that loops seamlessly. Obstacle rows arrive every 19 m and always leave a moving safe lane, so there is a readable route through the traffic without turning the road into noise.

There are three styles, chosen from **Race Setup → STYLE** on the home screen and saved between sessions:

| Style | Shields (max / start) | Feel |
| --- | --- | --- |
| CRUISE | 4 / 4 | Baseline speed and boost, balanced drops and hazards. |
| BOUNTY | 5 / 4 | More cargo crates, more ammo/missile/frenzy drops, slightly higher score and smash value. |
| GAUNTLET | 4 / 3 | Faster, denser late rows, fewer nitro drops, higher score/smash multipliers. |

Hazards are cones, cone pairs, barricades, roadblocks, cargo crates, stacked spare tyres and red fuel barrels. Before boosting, a hit costs one shield and briefly stumbles the car; at zero shields the run ends on the WIPEOUT screen with your best score saved. While boosting, the same contact becomes an **Overcharge Smash**: the hazard breaks, you keep your shield and the boost timer extends.

Pickups are deliberately light at the start: six coins in the centre lane, one nitro canister and one starting nitro charge. Regular ammo starts empty. Each pickup pays a small base score and adds to the combo counter, which climbs every four events up to x8 and resets if you go too long between pickups, smashes or shots. Frenzy doubles base score while it lasts. The HUD tracks nitro (blue bottle icons), speed, shield, score, combo, regular ammo (brass cartridge icons on the F chip) and ballistic ammo (diagonal orange missile icons on the G chip, redrawn from the @icons missile shape). The custom shield, frenzy and ballistic pickups gently bob and sway in-world; the ballistic pickup is a proper hovering rocket with a cream body, orange warhead, four fins, cyan/yellow bands, porthole and twin exhaust glow.

### Ammo and combat

- **Regular ammo (`F`)** fires actual tracer projectiles down the current lane at 108 m/s, up to 175 m. Hold `F` to stream them. A bullet hits the first hazard in its lane, pays 65 × combo and **starts a Scattershift chain** (see below). From combo 4, a free side bullet peels into whichever neighboring lane has more hazards ahead; from combo 7 both neighbors get one too.
- **Ballistic ammo (`G`)** fires a visible 3D rocket straight down your current lane at 92 m/s, like a bullet with a much bigger payload. There are no target rings or obstacle cues: it hits the first hazard **or interceptor** in its path, or self-detonates at the end of its 150 m range, in a full-width grenade blast (±11 m along the road, all seven lanes), paying 1.15 × base × combo per hazard, with multi-kill bonuses and chained secondary explosions. Fuel barrels caught in the blast still detonate with their own shockwave rings, and barricades still pop into Boost Ramps. Hold `G` to ripple-fire your remaining missiles.
- No aim markers or rings are drawn on hazards for regular or ballistic ammo — you read the road yourself. Muzzle flashes, impact bursts, screen flash, shake and runtime-synthesised launch/explosion sounds in `src/audio/wide_sfx.gd` handle the feedback. Both perks use the same 3D projectile and FX pools as the classic mode.

### Scattershift chain reactions

Shooting a hazard no longer just deletes it. The first hit knocks it into a 3D tumble, roll or slide in road space, and if it reaches another intact hazard it strikes that too and keeps the chain going. Each link is worth `65 + 40 × (link - 1)` base score (times combo and style multipliers), bumps combo, raises the smash sound pitch, shakes the camera a little harder and announces `CHAIN x2`, `CHAIN x3` or `CHAIN x4`. The cap is four links per chain, matching the web build's `CHAIN_RULES` (`maxHits: 4`, `bonusPerLink: 40`).

| Hazard | What it does when struck | Reach / shape |
| --- | --- | --- |
| **Cone / cone pair** | Hops sideways with a high arc and fast spin into the next lane. | 9 m, mostly into adjacent lanes. |
| **Cargo crate** | Heavy tumble down its lane or across to a neighboring lane. | Up to 38 m, so it can bridge rows. |
| **Spare tyre** | Rolls across lanes or forward with a proper wheel spin. | Up to 38 m. |
| **Fuel barrel** | Detonates immediately: a fireball, double shockwave rings and a low punchy boom clear every hazard within 8.5 m along the road and one lane either side. | Area blast + its own flying barrel. |
| **Barricade** | Flings debris onward **and leaves a live golden Boost Ramp** at its original spot, so a well-aimed shot turns a blocker into a launch ramp. | 10 m chain + ramp. |
| **Roadblock** | Short, heavy hop that can finish a chain. | 7 m. |

The debris checks for nearby targets before it is thrown (adjacent lane in the knock direction, or same-lane forward for cargo and tyres) and skips anything the player's car would reach before the animation finishes, so chains resolve in front of you instead of hiding a collision. Fuel blasts mark neighbor lanes dead immediately, which makes barrels a great combo starter when the row is crowded. Missiles, the Shockwave Slam and Overcharge Smash don't spawn flying debris, but they still trigger barrel explosions and barricade-to-ramp conversions.

The road runs on a repeating five-row rhythm instead of random hazard soup. Each cycle is **gate → convoy → slalom → prepare → chain**:

- **Gate:** two hazards two lanes either side of the safe lane, leaving a clean open corridor with a three-coin trail down the middle. Themes rotate through barricade + roadblock, roadblock + fuel barrel, and barricade + cargo.
- **Convoy:** two fresh cargo/tyre/fuel vehicles travelling together on one side of the road, alternating sides each cycle.
- **Slalom:** one hazard two lanes off the safe lane, alternating sides, with a short two-coin guide line weaving beside it.
- **Prepare:** one breather hazard before the chain row (often paired with the golden ramp that launches just before it).
- **Chain:** three hazards spawn **contiguously just off the safe lane** using cargo → cone → fuel, tyre → cargo → cone, or fuel → barricade → cone, alternating sides so the chain sweeps across the road.

Perks are rarer and more readable now: the safe lane carries the main pickup trail, and side perks only appear every sixth row on a free lane instead of scattering single coins across every even row. Regular picker weights still sprinkle cargo, tyres and fuel barrels between set pieces, with fuel unlocking after 64–70 m depending on style. All hazard footprints are kept inside the 2.35 m lanes, and the old GLB barricade/roadblock were replaced in wide mode by fresh procedural ink props: a cream/amber A-frame **barricade** with a cyan ramp badge and amber beacons, and a concrete **jersey barrier** (roadblock) with a striped hazard panel and cyan reflectors. The red fuel barrel, cargo crate and tyre stack complete the refreshed set.

### Boost ramps and air moves

Every sixth row places a golden chevron **Boost Ramp** in one of the hazard lanes, 4.8 m before the row, and shooting a barricade creates another one at its exact position. The ramp is harmless if you miss it; if you line it up, you launch into a 1.2 s, 3.15 m arc that clears the ground hazards underneath while the camera lifts and the car pitches through the jump.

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

**Spawning is always announced, without visual noise.** Before a car appears, a persistent HUD line appears under the score (`! INTERCEPTOR INBOUND // HUNTER 0.8s`) and a two-tone alert plays. The only world marker is one subtle, slow-pulsing coloured ring flat on the road at the target lane ~26 m ahead — no pillars, beams or floating text. When the timer ends, the car arrives at that spot with a modest ring and small particle puff, and the HUD line switches to its live name (`INTERCEPTOR // HUNTER`) with a row of heart armor icons underneath (no `3/3` text). Interceptors stay grounded and steer around golden ramps, so ramps remain a player-only mechanic and nobody flies out of nowhere.

The lane AI reads the road 58 m ahead roughly three times a second, but it now uses a damped spring steering model with lateral acceleration limits, car roll and a target-lane commitment window, so it eases across lanes like a car instead of snapping left and right. It avoids sitting in your lane when the gap is under ~5.5 m and aims to either hold a lead, pull ahead, or repass instead of camping beside you. Its speed is tied to your **base** pace (not your nitro speed), and your nitro triggers a visible counter-boost after a short reaction delay, so a well-timed boost can still get you past before it fires its own nitro to chase you back down. All three types boost with twin exhaust glows and trail particles and carry icon-only overhead markers: a colour-coded interceptor badge plus one heart pip per armor point. Spent pips dim and shrink, active pips flash white on hits and pale yellow while the car is charging a shot, and Hunter/Warden/Phantom show 3, 5 and 2 hearts respectively.

**Shots are real projectiles now.** The pulsing lane rings are only the lock-on telegraph; while charging, the interceptor's front muzzle glows in its type colour. When it fires, HUNTER launches a layered magenta/white rail slug with a glow halo and trail; PHANTOM launches three cyan plasma orbs that arc toward the marked lanes with particle trails. Each projectile lands with its own impact ring and particle burst, and the hit is resolved on arrival, so lane-changing or jumping after the shot is fired is a genuine dodge (shown as `DODGED` or `AIR DODGE`). WARDEN still deploys destructible amber barricades between itself and you.

Hits from bullets (1), missiles (2), Shockwave Slam (2) and boost-rams (2) damage armor; each hit pays a small combo-scaled score and updates the tag. Destroying one triggers a large explosion, payouts and a two-step combo bump. Normal car contact is forgiving (a short stumble and push apart, no shield lost); shots that connect cost one shield and use the same hit-stun/invulnerability window as hazards. Turning the setting off removes any active interceptor, warning marker and pending spawn immediately.

### Title and first launch

The title screen is the same wide highway scrolling at 14 m/s with the car parked on it, the seven-lane tile and the live Terrain3D valley behind it. On a cold start, `src/ui/startup_loading.gd` covers the window with the green Scattershift app icon, a progress bar and a status line while `wide_terrain.gd` imports the twelve terrain regions one per frame with the default checkered material disabled and the Terrain3D node hidden. Only once every region is uploaded does it reveal the terrain and fade the loader into the title. If the Terrain3D add-on is missing, the loader still finishes and the run falls back to the road tile without the valley.

## Multiplayer hub: Bot Duel and LAN

The **MULTIPLAYER** button on the home screen opens a two-option hub instead of dropping straight into LAN setup:

- **BOT DUEL** - offline race against **1-3 smart AI rivals**. Ideal is **2 rivals** (a three-car pack that fits the seven lanes cleanly); 3 rivals is the full-pack maximum, 1 is a warm-up. Pick **Distance** (first to 1,200 m), **Sprint** (60-second score attack) or **Knockout** (lowest-ranked racer drops every 15 seconds), plus **difficulty** (Easy/Normal/Hard) and **wide style** (CRUISE/BOUNTY/GAUNTLET). A three-second countdown starts the race; everyone has five lives, wipeouts respawn you with one shield and a 2.2 s mercy window, and reaching zero lives or a Knockout cut puts that racer into spectator mode. Results offer Rematch or Change Setup.
- **LAN ROOM** - host or join a local network room (UDP 7777, up to six racers) using the same wide highway and mechanics. Back from the LAN card returns to the Multiplayer hub.

**Bot Duel AI** uses the same lane-reading approach as the interceptors: it scans roughly 52 m ahead for hazards, changes lanes with committed hysteresis and damped spring steering, avoids riding on the player's door, prefers lanes that line up with golden ramps, and jumps ramps for air time and bonus score. Bots fire periodic nitro bursts and react when they fall behind, with pace, scoring rate, burst duration and catch-up tuned by difficulty. They are native GDScript (`src/game/bot_duel.gd` and `src/ui/multiplayer_hub.gd`), so they ship in normal exports without needing the LimboAI runtime; LimboAI remains installed locally for a future behaviour-tree pass.

**LAN is now wide by default.** Host and guests share the seed, wide style, difficulty, and day/night clock; all local mechanics are the same as solo (Scattershift chains, cargo/tyres/fuel barrels, barricade ramps, ammo, straight-lane missiles, boost ramps, tricks/slams, interceptors, styles and pickups). Each peer reports distance, score, seven-lane lateral position, boost, shield, jump height and paint; the host validates distance/score and snapshots racers about ten times a second. Remote cars no longer snap to those snapshots: `remote_motion` extrapolates speed, eases lane changes and jump height, tilts with lateral motion, shows the rival's boost flames, syncs paint and draws a name + gap badge, with visibility limited to the three closest rivals within 34 m. LAN wipeouts spend a life through `lan_session` and recover locally like Bot Duel, and Knockout/Sprint/Distance finish through the host. Landing hits sends a telegraphed sabotage cone at the next-ranked rival in any of the seven lanes (`wide_runner.add_lan_sabotage`); lane warnings show `LANE 1` to `LANE 7`. Host selects format, difficulty and style in the room card; selectors lock while a race or countdown is running.

 **LAN is still experimental**: loopback host/guest checks pass, including the wide 7-lane race, style/seed sync, smooth remote motion, wipeout respawn, sabotage and rematches, but real matches across separate computers with different firewalls still need a proper playtest.

### Classic three-lane fallback

Daily runs and the dev flags `--classic`, `--smoke`, `--preview`, `--benchmark` and `--boost-demo` still use the older three-lane gameplay in `src/game/game.gd`. It is where the remaining classic systems live: the classic Interceptor boss, contracts, active reload and rail-beam, heat gates, daily mini-contracts and medals, weather and the classic ramp/slam/trick kit. Daily mode uses a date-seeded three-lane run with its own daily best/streak and three mini-objectives that pay Gold Medals. The garage and cosmetics work in both modes.

## Settings and audio

**Settings** has independent **MUSIC** and **EFFECTS** volume sliders (defaults 62% and 86%), plus mute, camera shake, fullscreen, 4× MSAA, Personal Best Ghost and the AI toggle. Settings text uses StrongLabel headings and 18 px controls with sharper font imports (normal hinting, auto subpixel positioning, autohinter) so the options card stays crisp when the window stretches. The AI toggle reads **Interceptors (wide)** in wide mode and **Interceptor Rival Boss** in classic mode; both use the saved `boss_enabled` value. Music runs through a `Music` bus and gameplay/UI effects through an `SFX` bus; the sliders are saved in `user://settings.cfg`. Older configs that only have a master `volume` value are migrated proportionally. Dragging the Effects slider previews a click on release.

The four-stem music manager fades bass/drums in from the start, arp from x3 and lead from x5 or Fever. `sound_bank.tres` holds the effect streams and boost/wind/rush gains; `arcade_audio.gd` manages the voice pool and bus volumes, and `dynamic_audio_manager.gd` keeps the stems in sync. `wide_sfx.gd` synthesises the missile launch/boom sounds at runtime so no extra WAV files are needed.

## Projects, models and highway authoring

| Folder | What is in it |
| --- | --- |
| `src/game`, `src/core` | Classic game loop, difficulty/contracts, storage and settings |
| `src/render/routes` | Wide runner, terrain, tile builder, track path maths and route helpers |
| `src/render` | Classic road/roadside, camera, models, foliage, shaders and effects |
| `src/ui` | HUD, menus, settings, garage, loading screen, Multiplayer hub, HUD slot renderers |
| `src/audio`, `src/net` | Audio playback/music, synthesized wide SFX, LAN transport/state and `bot_duel.gd` |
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

Most props are imported GLB files referenced from `assets/models/model_library.tres` and small wrapper scenes under `scenes/models/`. Put a replacement GLB in `assets/models/`, swap or assign it in the wrapper/model library, and press F5 to check it in game. The web export generator `tools/export_web_models.mjs` regenerates the original imported GLBs, so keep custom replacements under new filenames if you still use that tool.

The **player car is now a procedural high-detail Scattershift coupe** in `src/render/models/player_car_visual.gd`, ported from the web coupe and expanded for desktop: paneled body/hood/deck, tapered glass greenhouse with roof cap and C-pillars, hood scoop and intake, front grille/splitter/indicators, rear diffuser fins, ducktail lip, roof fin, flared arches, door seams/handles, side vents, mirrors, chrome exhaust tips, detailed 5-spoke wheels on animated pivots, comic rear-glass slashes and a vector `33` plate. It shares cached meshes/materials across all car instances, supports live paint swaps through two shader materials (`Appearance.apply` delegates to `apply_paint`), and keeps the `ExhaustLeft/Right` + `MuzzleCenter/Left/Right` rig. `ghost_recorder.gd` now overrides `material_override` directly so every procedural part ghosts cleanly.

Scale reference: lanes are 2.35 m wide; the car is about 1.8 m wide and 1.3 m tall with its origin at road level, facing -Z, with the Visual node scaled to 0.88 (web-equivalent parts use the 0.88 scale so the Muzzle/Exhaust markers line up). Cones are 0.83 m tall, coins 0.52 m across, nitro bottles 0.76 m, ammo cases 0.62 m wide, the procedural wide barricade is about 1.8 m wide with a 1.08 m collision footprint, the concrete roadblock is about 1.8 m wide with a 1.02 m footprint, and the fuel barrel is about 1.05 m tall in a 0.74 m footprint. Collision widths live in `src/game/collision.gd`; rows and encounter pacing live in `src/game/wave_director.gd` for classic and `wide_runner.gd` for wide (five-row gate/convoy/slalom/prepare/chain rhythm). Wide Scattershift motion, fuel blasts and barricade ramps live in `src/render/routes/wide_scatter.gd`; `WideTileBuilder` builds the procedural fuel barrel, barricade and roadblock props (`make_fuel_barrel`, `make_barricade`, `make_roadblock`).

Model mounts that matter: `ExhaustLeft` / `ExhaustRight` drive the boost flames, `MuzzleCenter` / `MuzzleLeft` / `MuzzleRight` drive muzzle flashes and classic shots, and `Wheel_FL`, `Wheel_FR`, `Wheel_RL`, `Wheel_RR` are wheel pivots for `vehicle_motion.gd` (the new coupe includes real spoked wheels on those pivots). The contact shadow is a separate node that follows the lane and scales down while the car is airborne. For the procedural coupe, paint lives in `_body_mat` / `_roof_mat` and `Appearance.apply` calls `Visual.apply_paint(index)`; the old `car_appearance.gd` GLB conventions (Lagoon cyan, Roof cyan, Shadow teal, Smoked blue glass, `BodyPaint`/`RoofPaint`) remain as a fallback for any custom wrapper. Cargo crates and spare tyres reuse pooled scenes in `src/render/encounter_pool.gd`; pickups use `pickup_finish.gd` for their bob/sway.

### Classic scenery and systems (reference)

Classic mode builds the three-lane highway from ten 40 m road chunks and matching roadside chunks recycled every 400 m, with two gantries on a 250 m cadence. `road.gd` owns the asphalt/lane markings, `roadside.gd` and `roadside_meshes.gd` own props/cables/lamps/stops, `city.gd` owns the skyline and ridge silhouettes, and `day_cycle.gd` blends the 150-second dusk → night → dawn → day loop (starting at dusk, `RACE_START_SECONDS = 112.5`) across sky, sun, lights, road, terrain and shader uniforms. `camera_rig.gd` handles FOV escalation, lane-bank roll and trauma shake (and now the higher look during wide ramp jumps). `juice_overlay.gd` adds speed lines and comic invert flashes/hitstop. `stunt_pool.gd` pools classic ramps, shockwave rings, rail beams, spike mines and debris; `rival_boss_controller.gd` runs THE INTERCEPTOR every 500 m; `contract_manager.gd`, `heat_gate.gd`, `daily_challenge.gd` and `mini_contracts.gd` handle contracts, risk gates, Daily seeds and medals.

Ghost runs record at 20 Hz (`time`, lane, height, boost) in `user://best_ghost.dat`; the wide recorder stores all seven lanes and jump height. The garage hub renders the live car with paints, exhaust colours and hood turret styles, unlocking extras from boss wins and Gold Medals via `profile.cfg`.

Shared ink outlines come from `src/render/shaders/ink_outline.gdshader`, which applies a global `OUTLINE_SCALE = 0.72` in the vertex pass. Thinning the outline globally keeps silhouettes consistent across geometry, roadside props, pickups, hazards, cars and signs without editing every material.

## LAN development loop

For a two-instance loopback test, run these in separate terminals from the repo root (or launch the host first and the guest a couple of seconds later). `lan_game_check.gd` boots the real game scene and races the full wide 7-lane flow:

```powershell
godot --headless --path desktop --script res://tests/lan_game_check.gd -- --host
godot --headless --path desktop --script res://tests/lan_game_check.gd -- --guest

godot --headless --path desktop --script res://tests/lan_loopback.gd -- --host
godot --headless --path desktop --script res://tests/lan_loopback.gd -- --guest
```

`lan_game_check.gd` checks the hub entry points, host/guest wide race, shared seed/style/difficulty, smooth per-frame remote sampling, wipeout life recovery, synced day/night clock, locked style/difficulty selectors and rematch changes. `lan_loopback.gd` checks the raw protocol: countdown, difficulty sync, boosted distance sanity, lane-6 sabotage, lives and rematch. Run `godot --headless --path desktop --script res://tests/lan_port_check.gd` with UDP 7777 available to verify socket release, reconnecting, host shutdown and session teardown on one machine. Run `godot --headless --path desktop --script res://tests/duel_check.gd` for the Multiplayer hub + Bot Duel flow.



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
godot --headless --path desktop --script res://tests/car_shot_check.gd -- --classic
godot --headless --path desktop --script res://tests/encounter_models_check.gd
godot --headless --path desktop --script res://tests/weather_check.gd
godot --headless --path desktop --script res://tests/duel_check.gd

# Visual captures (windowed; writes PNGs to the temp folder)
godot --path desktop -- --title-shot
godot --path desktop -- --loading-shot
godot --path desktop -- --wide-shot=drive --wide-seconds=4 --wide-style=cruise
godot --path desktop -- --wide-shot=ammo --wide-seconds=3.5 --wide-combat=ammo
godot --path desktop -- --wide-shot=scatter --wide-seconds=3.5 --wide-combat=scatter
godot --path desktop -- --wide-shot=missile --wide-seconds=3.5 --wide-combat=ballistic
godot --path desktop -- --wide-shot=ramp --wide-seconds=3.5 --wide-combat=ramp
godot --path desktop -- --wide-shot=jump --wide-seconds=3.5 --wide-combat=jump
godot --path desktop -- --wide-shot=incoming --wide-seconds=3.5 --wide-combat=incoming
godot --path desktop -- --wide-shot=props --wide-seconds=2.4 --wide-combat=props
godot --path desktop -- --wide-shot=hunter --wide-seconds=3.5 --wide-combat=hunter
godot --path desktop -- --wide-shot=warden --wide-seconds=3.5 --wide-combat=warden
godot --path desktop -- --wide-shot=phantom --wide-seconds=3.5 --wide-combat=phantom
godot --path desktop -- --preview --settings      # classic UI captures: --title/--settings/--controls/--garage

# Performance
godot --path desktop -- --wide-bench --benchmark-seconds=5
godot --path desktop -- --benchmark --benchmark-seconds=20 --fullscreen
```

`--wide-check` boots the real main scene and covers the cold-start loader, hidden/revealed Terrain3D, overhead player dot, forward-flying bullets plus combo side tracers, straight-lane missile impact and full-width blast (and absence of aim marker nodes), ramp launch, hazard fly-over, slam shockwave, trick landing, loop seam, scheduled ramps, Scattershift chain reactions (fuel barrel model, five-row gate/convoy/slalom/prepare/chain rhythm, contiguous chain formations, cone → barricade ramp → fuel barrel chain, fuel area blast, bullet-started chain, chain bonuses and ramp count), all three wide interceptors (subtle ring-only inbound marker + persistent HUD alert, nitro counter-boost, committed/eased lane changes, grounded ramp avoidance, bullet/missile armor damage, Warden barricade drop, Phantom plasma spread projectile and shield hit, off-toggle cleanup), style selector, ghost recording, tyre hazard, pause and title restore. `--smoke` covers the classic setup: settings persistence, separate Music/Effects bus levels, difficulty migration, day/night, menus, progression, projectile impact, pause, wipeout and retry. `--wide-shot` waits for the loader/terrain before capturing, `--title-shot` waits for the title backdrop to finish loading, and `--loading-shot` captures the branded cold-start loader mid-import. `duel_check.gd` drives the new Multiplayer hub end to end: home entry, LAN card round-trip, 2-rival Bot Duel setup, countdown, bot boost/jump simulation, wipeout life recovery, Distance finish, results and rematch; the two-process `lan_game_check.gd` now verifies the wide 7-lane LAN race, seed/style sync, smooth remote sampling, wipeout recovery, shared day cycle, locked selectors and rematch.

On the local RTX 4060 at 2440×1373, the wide benchmark sits roughly in the **200–230 FPS range with ~6–6.5 ms p95** frame time (`--wide-bench --benchmark-seconds=5`), including terrain, shadows, foliage, combat, chains, ramps and interceptors. If numbers look off, check that you are not running a debug build or a fullscreen capture on a busy desktop.

Settings, best scores, profiles and ghosts live in Godot's user-data directory (`user://settings.cfg`, `profile.cfg`, `best_ghost.dat`). Screenshots and checks belong in the temp folder; don't commit them. Godot's `.godot/` cache is ignored — keep `.gd.uid` files and `.import` metadata with the project.

## Add-ons, exports and repo notes

This repo shares its root with the web edition. Always import `desktop/project.godot`, and use Git from the repo root.

- **Terrain3D 1.1.0 is a real runtime dependency for wide mode.** It is installed under Git-ignored `desktop/addons/terrain_3d`; `wide_terrain.gd` loads it dynamically and degrades to just the road tile if the class is missing. Install Terrain3D on another machine (or vendor/export it deliberately) if you want the 3D valley and mountains.
- **RoadGenerator 0.9.5** is only needed for the local authoring pipeline under `desktop/demo/road_generator/`. The baked road resources in `assets/models/roads/` are committed and have no add-on references.
- **@icons 1.5.0** is an editor icon add-on; the wide HUD's bullet silhouette was taken from its `bullet.svg` and copied into `assets/ui/bullet.svg`, so the game does not load the add-on at runtime.
- **LimboAI 1.8.1** is installed locally but not required at runtime. Both the wide interceptors (`wide_interceptors.gd`) and Bot Duel racers (`bot_duel.gd`) are native GDScript, so they ship in normal exports without the add-on; LimboAI is still available if a future traffic/rival system wants hand-built behaviour trees.
- `.gitignore` excludes `/desktop/addons/`, `/desktop/demo/`, `/desktop/road_demos/`, the @icons picker, `.godot/`, exports and local logs. I removed the unused wide preview sandbox, old local demo clutter, orphaned icons and dead combat helpers in the final cleanup pass.
- Git attributes enforce LF line endings and mark binary assets; `.editorconfig` uses tabs for GDScript and shaders.

### Windows beta build

`desktop/export_presets.cfg` is committed and defines the **Windows Desktop** release preset. Project metadata is set in `project.godot` (`config/version = 0.1.0-beta.1`, app icon and dark boot splash). The green Scattershift icon is shared with the web edition. In `assets/ui/`, `app_icon.png` is the 512 px project icon, and `app_icon.ico` contains 16, 32, 48, 64, 128 and 256 px icons for the Windows executable and taskbar.

Build the beta from the repo root with:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File desktop/tools/build_windows_beta.ps1 -Godot "C:\path\to\Godot_v4.8-stable_win64_console.exe"
```

The script runs `--wide-check` and `--smoke` first (pass `-SkipTests` to skip them), imports assets, exports the release build with an embedded PCK, and moves Terrain3D's Windows release DLL from beside the exe into `addons/terrain_3d/bin/` so its library can load. Keep that folder next to `Scattershift.exe`. The script then adds `README.txt`, third-party license texts, a zip archive and a `.sha256` file under the ignored `desktop/exports/` folder.

New Windows builds produce `desktop/exports/Scattershift-0.1.0-beta.1-win64.zip` and the unpacked `desktop/exports/Scattershift-beta-win64/` folder. The executable is `Scattershift.exe`. Player saves and logs continue to use the existing Godot user-data directory so earlier progress remains available. Export output and credentials are ignored by Git. The current beta zip was rebuilt with the new Scattershift wheel icon and passes the headless wide/smoke checks before export.

## Known gaps / next pass

The wide highway is the default experience for solo play, Bot Duels and LAN rooms, with Scattershift chain reactions, optional Hunter/Warden/Phantom interceptors, ghost playback, styles, combat, ramps, cosmetics and settings. Contracts, heat gates, Daily mini-contracts, the classic Interceptor boss and weather are still waiting to be ported from the classic mode, the classic three-lane flow still uses its older obstacle collision, and the wide AI currently runs one active interceptor at a time. The next useful passes are playtesting chain formations and barrel frequency, a real multi-PC LAN session with different firewall setups, tuning Bot Duel pace at each difficulty, an interceptor feel pass once more people have played it, and then porting the remaining classic systems (or experimenting with multiple simultaneous interceptors in Gauntlet).
