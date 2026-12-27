# Lane Dash for Desktop

Lane Dash is a three-lane arcade racer set on a neon synthwave highway. Dodge roadblocks, chain coins, collect nitro and ammo, and chase a longer run. This is the native Godot version of the game.

## Getting started

Use Godot 4.8 (standard edition). Import project.godot from this folder, then press F5. Godot will import the models, fonts, textures and sounds the first time you open the project.

The main scene assembles the highway at runtime. Open the individual scenes under scenes/models or scenes/ui to edit their artwork and layout directly in the editor.

## Controls

| Action | Keyboard | Controller |
| --- | --- | --- |
| Steer | A / D or arrows | Left stick |
| Nitro | Space | A |
| Fire | F | X |
| Air trick | Q | Y |
| Start or retry | Enter | |
| Pause or resume | Esc | |
| Fullscreen | F11 | |
| Mute sound | M | |

The Controls page lets you change the five gameplay keyboard bindings. Settings includes volume, mute, camera shake, fullscreen and 4x MSAA. Fresh profiles open fullscreen. Press F11 or use the fullscreen icon to switch to a resizable window. Saved window preferences take precedence on later launches. Run Godot in a standalone game window if its editor is embedding the game. The viewport expands to the monitor aspect ratio, including widescreen and portrait windows. The Garage has five paint colors and a rotating preview of the actual player model.

## How the game is organized

```text
desktop/
├── project.godot
├── assets/
│   ├── audio/        WAV effects, engine loops, sound bank
│   ├── fonts/        Original web game fonts
│   ├── models/       GLB meshes, model library
│   └── ui/           HUD icons and shared menu theme
├── scenes/
│   ├── main.tscn
│   ├── environment/  Editable sun, sky and roadside district scenes
│   ├── models/       Editable model wrappers, exhaust mounts, projectile
│   └── ui/           Editable HUD, home, settings, controls, garage
├── src/
│   ├── audio/        Audio playback and voice pool
│   ├── core/         Profile storage and settings
│   ├── game/         Run loop, scoring, collisions and encounter scheduling
│   ├── render/       Road, skyline, effects, models and shaders
│   └── ui/           Menus, HUD and input behavior
├── tools/            Optional web model export and sound synthesis
└── tests/            Smoke test and preview capture
```

Open [scenes/main.tscn](scenes/main.tscn) and select LaneDash to find the Model Library, Environment Scene, Roadside Scene, Sound Bank and Projectile Scene in the Inspector. These are the resources the actual gameplay uses.

## Editing the game in Godot

### Replace or adjust a model

You can design replacement assets in SolidCraft or another 3D tool. Export them as GLB (`.glb`), which keeps mesh data and materials together. glTF (`.gltf`) also works when its accompanying buffers and textures are kept with it.

1. Save the exported model in [assets/models/](assets/models/).
2. Open its corresponding scene under [scenes/models/](scenes/models/) in Godot.
3. Replace the `Visual` child with the new imported model, and adjust its position, rotation or scale to fit. Save the scene.
4. Press F5 to check it in gameplay. The garage uses the same car scene.

| Model | Imported asset | Editable scene |
| --- | --- | --- |
| Player car | [car.glb](assets/models/car.glb) | [car.tscn](scenes/models/car.tscn) |
| Cone | [cone.glb](assets/models/cone.glb) | [cone.tscn](scenes/models/cone.tscn) |
| Coin | [coin.glb](assets/models/coin.glb) | [coin.tscn](scenes/models/coin.tscn) |
| Barricade | [barrier.glb](assets/models/barrier.glb) | [barrier.tscn](scenes/models/barrier.tscn) |
| Nitro | [nitro.glb](assets/models/nitro.glb) | [nitro.tscn](scenes/models/nitro.tscn) |
| Ammo | [ammo.glb](assets/models/ammo.glb) | [ammo.tscn](scenes/models/ammo.tscn) |

For a direct swap, overwrite the existing GLB using the same filename. Godot reimports it and the existing scene keeps its reference. A replacement saved under a new filename can be assigned in the scene, making comparisons and later edits easier.

Godot uses metres as world units. Check the model dimensions against the original asset before exporting. Ground objects use a road-level origin, while the coin scene already raises its visual mesh by 0.98 m.

You can also create your own Node3D scene and assign it to the appropriate field in [model_library.tres](assets/models/model_library.tres). Open that resource from the FileSystem dock, or expand Model Library in the main scene Inspector.

The car points toward negative Z, with its origin at road level. It is about 1.8 m wide and fits the 2.35 m lane spacing. Keep the ExhaustLeft and ExhaustRight markers at the exhaust outlets if you want the existing boost flames to follow a replacement car. For paint selection, the two paintable MeshInstance3D children are named BodyPaint and RoofPaint. A replacement car can use its own materials and omit these names if it has fixed colors.

Traffic and pickup scenes use the same ground-level origin. Their imported meshes and wrapper transforms determine visual appearance. [collision.gd](src/game/collision.gd) contains the arcade contact widths and obstacle scores, while [wave_director.gd](src/game/wave_director.gd) controls when they appear.

The original web meshes were exported into the GLB files using [export_web_models.mjs](tools/export_web_models.mjs). To deliberately regenerate the imported originals, run the following from the repository root with Bun installed.

```powershell
bun desktop/tools/export_web_models.mjs
```

That command overwrites the exported GLBs. Keep custom replacements under their own filenames and point the model wrappers at those files. Hand-edited scene wrappers are preserved.

### Edit the environment

Open [sunset.tscn](scenes/environment/sunset.tscn) to edit the 3D sun sphere, sky and directional lights. Its shader gives the sun a warm, granular surface and darker limb. The sky shader adds atmospheric color, wispy clouds and stars.

The [roadside district scene](scenes/environment/roadside_district.tscn) contains building meshes, roof equipment and facades. Edit this scene to adjust the city beside the highway, or make another district scene and assign it to Roadside Scene in the main Inspector. [city.gd](src/render/city.gd) builds the distant skyline and mountains, and [roadside.gd](src/render/roadside.gd) recycles the near districts as the car drives.

### Edit menus and HUD

The UI scenes are directly editable in Godot.

- [Home](scenes/ui/home.tscn), [Settings](scenes/ui/settings.tscn), [Controls](scenes/ui/controls.tscn) and [Garage](scenes/ui/garage.tscn) define the menu pages.
- [Menus](scenes/ui/menus.tscn) brings those pages together with the title and navigation.
- [HUD](scenes/ui/hud.tscn) contains the in-game score, perk bar, pause button and pickup/speed display.
- [Menu theme](assets/ui/menu_theme.tres) and [HUD theme](assets/ui/hud_theme.tres) define the font hierarchy, colors and styles. We use the same Bungee display font and Chakra Petch 500, 600 and 700 weights as the web game. The multiplier ring, perk nodes and charge icons have their own lightweight drawing scripts.

The scripts in src/ui connect those scenes to the game. Keep the named UI nodes used by the scripts, or update the corresponding node paths when renaming them.

### Edit sounds and effects

All gameplay audio is stored as WAV files in [assets/audio/](assets/audio/). Open [sound_bank.tres](assets/audio/sound_bank.tres) in the Inspector to replace an effect or the engine/boost loop with an imported AudioStream. The audio bank uses a small pool of playback voices.

The boost uses the supplied Rust-port activation sample and the matching wind and roar loops from that project, stored as [boost.wav](assets/audio/boost.wav), [wind.wav](assets/audio/wind.wav) and [roar.wav](assets/audio/roar.wav). In the Inspector, expand the Sound Bank and adjust Boost Gain, Wind Gain or Rush Gain to tune their individual levels. The activation plays once and the two loops ease in and out with vehicle speed and boost state.

The optional generator is [generate_sfx.mjs](tools/generate_sfx.mjs). Running it with Bun regenerates the desktop synthesized effects and engine loop. It preserves the imported boost, wind and roar files.

The [projectile](scenes/models/projectile.tscn) and exhaust jets in the car scene can be edited visually. [speed_lines.gd](src/render/speed_lines.gd) creates the pooled perspective streaks used during nitro, and the screen feedback shader adds subtle peripheral motion. [impact_particles.gd](src/render/impact_particles.gd) controls pooled debris and impact bursts. The shader files under src/render/shaders control the comic paint, sky, road texture, glow, projectile trails, exhaust and screen feedback.

## Development checks

If Godot is available on your PATH, these commands can be run from the repository root.

```powershell
godot --headless --editor --path desktop --import
godot --headless --path desktop -- --smoke
godot --path desktop -- --preview --drive
godot --path desktop -- --preview --garage
godot --path desktop -- --preview --boost --fullscreen
godot --path desktop -- --boost-demo
godot --path desktop -- --benchmark --fullscreen
```

The smoke test exercises progression, menu navigation, settings persistence, garage paint, nitro activation, projectile impacts, pause and retry. The preview command supports --title, --settings, --controls, --garage, --drive, --boost and --impact. Add --fullscreen for a monitor-sized capture or --portrait for a narrow window. The boost demo plays a short run with one test charge, using the actual boost trigger, audio and visuals, then exits. The benchmark runs a short rendered Endless sample and reports average FPS and the 95th-percentile frame time. Screenshots and verification logs live under %TEMP%/lane-dash-desktop on Windows, outside the repository.

Settings and best scores are saved in Godot's user data directory. Godot's .godot/ cache is ignored. Keep .gd.uid and asset .import sidecars so resource paths and import settings travel with the project.

## Where to work next

The native Endless mode is playable, with the original models, improved visual feedback, sounds and menus. The next focus is a deeper driving and art pass, longer playtests, richer encounter patterns, full run stats, and performance profiling. The [desktop port plan](../DESKTOP_PORT_PLAN.md) tracks the broader game roadmap.
