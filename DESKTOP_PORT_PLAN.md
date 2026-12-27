# Lane Dash desktop port

Lane Dash started as a browser arcade game. The desktop version takes the same three-lane highway, synthwave palette and fast reward-driven gameplay into Godot. The aim is to make a fuller game with more room for cars, environments, racing modes and progression.

The native build lives on the desktop-port branch under [desktop/](desktop/). It uses Godot 4.8 with GDScript. The web version is our reference for the game feel, artwork and mechanics.

## Where we are now

The first native build is playable. You can start a run, dodge obstacles, collect coins and pickups, boost, shoot, jump from ramps and retry after a wipeout. It has the basic look of Lane Dash, including the sunset skyline, cyan car, ink outlines and roadside neon.

The current native foundation includes the following.

- Three-lane driving, banking, keyboard and controller controls.
- The actual web car and traffic meshes in Godot-importable GLB assets. Original fonts and HUD icons also carry over.
- Cones, cone pairs, directional signs, barricades, roadblocks, ramps, coins, nitro and ammo. Encounter scheduling scales with distance and introduces ammo on the third wave and nitro on the fifth.
- Score multipliers, streak shields, style ranks, close calls and six distance perks.
- A 3D solar sphere, atmospheric sky, layered buildings and mountains, moving roadside districts, raised highway, neon rails, pickup glows and configurable 4x MSAA. Fullscreen expands to the Windows monitor with a compact, aspect-adaptive HUD.
- Twin exhaust jets, wider boost FOV, pooled perspective speed streaks, subtle peripheral streaks, projectile cores and trails, debris, comic impact bursts and screen feedback.
- Editable WAV effects for pickups, shooting, impacts, crash and gameplay events. Nitro uses the supplied original Rust-port activation sample, wind and sustained roar bed with adjustable gains. The three WAV files are stored directly in [desktop/assets/audio/](desktop/assets/audio/), alongside the other sound effects.
- Main menu, pause, wipeout, settings, remappable gameplay controls and a garage with five selectable paints and a rotating car preview. Preferences and best scores are saved locally.

The native Endless loop is now playable with these assets and screens. The game still needs more detailed vehicle and environmental art, full-run balancing, sustained performance measurements and a broader progression system. Daily challenges, AI racing and online Duel remain future desktop work.

## The perk track

Perks give each run a reason to keep going after the first few waves. They unlock as distance increases and reset on a new run.

| Distance | Perk | Current native behavior |
| --- | --- | --- |
| 150 m | Trail Magnet | Completing a coin trail briefly attracts nearby coins. |
| 350 m | Extended Shield | A complete trail grants two shield charges. |
| 600 m | Nitro Overcharge | Boosting through a cone smashes it for points. |
| 900 m | Twin Shot | A shot can clear the current and an adjacent lane. |
| 1,300 m | Style Surge | Reaching S rank triggers a coin rush once per run. |
| 1,800 m | Fever Horizon | A x5 multiplier and a 30-coin streak trigger six seconds of free ammo and increased coin value. |

These are the current native rules. We can adjust the timings and rewards as the game becomes more balanced.

## How the project fits together

The desktop source follows the layout of our web project, with Godot's asset and scene folders for editor-first work.

- [Model library](desktop/assets/models/model_library.tres) maps the actors and pickups to their editable [model scenes](desktop/scenes/models/). Swap a scene from the Inspector when replacing a model.
- [Sound bank](desktop/assets/audio/sound_bank.tres) maps events to editable audio assets, and [audio playback](desktop/src/audio/arcade_audio.gd) manages their pooled voices.
- [Game loop](desktop/src/game/game.gd) coordinates input, encounters, run state and collision events. [Collision rules](desktop/src/game/collision.gd), [progression](desktop/src/game/run_progress.gd) and [wave generation](desktop/src/game/wave_director.gd) remain focused gameplay modules.
- [Environment scenes](desktop/scenes/environment/) contain the editable sun, atmospheric sky, lights and roadside district. [Rendering](desktop/src/render/) handles the road, skyline, recycled districts, visual shaders and pooled effects.
- [UI scenes](desktop/scenes/ui/) and [UI scripts](desktop/src/ui/) own the editable layouts, menus, HUD, settings and input behavior.
- [Storage and settings](desktop/src/core/) handle persistent profiles and preferences.
- [Tools](desktop/tools/) preserve the optional web model export and sound synthesis workflows.
- [Tests](desktop/tests/) contain the smoke check and preview capture.

The [desktop README](desktop/README.md) includes a step-by-step guide to exporting replacement assets from SolidCraft as GLB, swapping them in the Godot model scenes, editing paint slots and exhaust mounts, tuning sounds and changing menu scenes. As gameplay grows, move steering and weapon simulation into independent modules and introduce a shared racer state for AI and human opponents.

## What we want to build next

### 1. Finish the foundation

This is the immediate priority.

- Refine the imported car and vehicle silhouettes, comic shading, road detailing and pickup readability. Expand the visual assets through Godot scenes and the model library.
- Tune steering, collision widths, obstacle spacing and pickup frequency.
- Bring encounter patterns and score feedback closer to the web game.
- Play full runs through the complete perk track, refine sound mixing and impact effects, and test controls and settings across machines.
- Measure actual frame times and maintain a stable 60 FPS target.

### 2. Bring over the rest of the web game

Once Endless feels right, expand the menus and game systems. Add daily challenges, contracts, run objectives, progression and detailed results. Expand the existing garage and settings with car unlocks, tuning and additional options. Reuse the web game's established art direction and rules wherever they fit the native experience.

### 3. Give the desktop edition its own depth

The desktop game can grow beyond the original highway loop. Different routes, cars with their own handling, cosmetic unlocks, richer jumps and tricks, and a longer-term career are all possible directions. Choose and develop these features around the core driving experience.

### 4. Bring back competitive racing

Start with offline AI rivals, using a common racer state for every participant. Port Sprint and Knockout, then Grand Prix and Duel as the racing systems mature. Human online Duel can follow once the local race simulation is stable.

### 5. Prepare a Windows release

Expand the existing keyboard remapping and graphics/audio options, add controller remapping, robust save handling and a proper Windows export. Test on different hardware and package a standalone build once the game is ready.

## Testing and development notes

The native project can be opened and played directly in Godot. The [desktop README](desktop/README.md) explains the controls, project layout and verification commands.

The headless smoke test and graphical preview captures have passed. The smoke test covers initialization, menu navigation, settings persistence, garage paint materials, nitro activation, projectile impacts, pause/resume, wipeout, retry and perk rules. The final smoke test passed after moving the boost audio files into the main audio folder. A native fullscreen capture confirmed 1920 × 1080 window mode. The latest short local RTX 4060 fullscreen benchmark measured approximately 237 FPS with a 4.95 ms 95th-percentile frame time. The live boost demo confirmed that the original activation sample, wind and roar play together with the speed streaks. Long runs, other GPUs, subjective audio mixing and controller behavior still need playtesting.

Generated screenshots and verification logs belong in the machine-local temporary folder, outside Git. Godot also generates its own editor cache, which is ignored.
