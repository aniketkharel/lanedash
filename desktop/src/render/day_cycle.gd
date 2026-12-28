extends RefCounted
## Desktop port of the web dayCycle.js keyframes and 4 Hz theme rhythm.
## Colors are adapted to the quieter comic palette used by the 3D renderer.

const DAY_CYCLE_SECONDS := 150.0
const Weather = preload("res://src/render/weather_director.gd")
const RACE_START_SECONDS := 112.5
const CYCLE_PHASES := ["night", "dawn", "day", "dusk"]
const THEME_HZ := 4.0
const UPDATE_STEP := 0.25
const SUN_BASE_RADIUS := 57.0
static var _frames_cache: Array=[]

static func _base_dusk() -> Dictionary:
	return {
		"name":"dusk",
		"sky_zenith":Color(0.075,0.071,0.133,1),
		"sky_upper":Color(0.16,0.13,0.235,1),
		"sky_mid":Color(0.38,0.23,0.34,1),
		"sky_low":Color(0.66,0.35,0.43,1),
		"sky_horizon":Color(0.82,0.48,0.40,1),
		"halo_color":Color(0.56,0.20,0.10,1),
		"glow_color":Color(0.95,0.54,0.35,1),
		"core_color":Color(1.0,0.82,0.55,1),
		"halo_alpha":1.0,
		"glow_alpha":1.0,
		"star_alpha":0.72,
		"streak_color":Color(0.14,0.10,0.19,1),
		"streak_warm_color":Color(0.34,0.18,0.25,1),
		"streak_alpha":0.20,
		"sun_top":Color(0.94,0.36,0.48,1),
		"sun_bottom":Color(1.0,0.73,0.46,1),
		"sun_stripe_color":Color(0.48,0.22,0.31,1),
		"sun_stripes":1.0,
		"sun_y":30.0,
		"sun_radius":57.0,
		"ambient_color":Color(0.62,0.68,0.76,1),
		"ambient_energy":0.72,
		"key_color":Color(1.0,0.70,0.52,1),
		"key_energy":0.65,
		"key_pitch":-13.0,
		"fill_color":Color(0.65,0.77,0.88,1),
		"fill_energy":0.45,
		"skyline_far":Color("#584354"),
		"skyline_near":Color("#363143"),
		"skyline_haze":Color(0.30,0.20,0.26,1),
		"skyline_haze_mix":0.0,
		"window_brightness":1.0,
		"neon_brightness":1.0,
		"mountain_tint":Color(1,1,1,1),
		"mountain_fill":Color(0.5,0.55,0.62,1),
		"mountain_fill_mix":0.0,
		"mountain_haze":Color(0.28,0.19,0.23,1),
		"mountain_haze_mix":0.0,
		"asphalt_near":Color(0.095,0.108,0.135,1),
		"asphalt_far":Color(0.26,0.16,0.21,1),
		"asphalt_stroke":Color(0.035,0.041,0.055,1),
		"asphalt_edge":Color(0.01,0.065,0.062,1),
		"terrain_earth_near":Color(0.16,0.125,0.17,1),
		"terrain_earth_far":Color(0.20,0.15,0.19,1),
		"terrain_ink":Color(0.065,0.055,0.082,1),
		"terrain_hatch":Color(0.095,0.077,0.105,1),
		"terrain_grain":Color(0.035,0.018,0.026,1),
		"terrain_paving_light":Color(0.215,0.205,0.237,1),
		"terrain_paving_dark":Color(0.086,0.078,0.108,1),
		"terrain_paving_ink":Color(0.075,0.07,0.09,1),
		"terrain_haze":Color(0.30,0.18,0.23,1),
		"terrain_haze_mix":0.55,
		"scenery_tint":Color(1,1,1,1),
		"scenery_haze":Color(0.28,0.19,0.23,1),
		"scenery_haze_mix":0.42,
		"scenery_ink":Color(0.035,0.032,0.043,1),
		"scenery_shade":0.67,
		"scenery_lit":1.07,
		"paint_boost":1.0,
		"neon_boost":1.0,
		"window_boost":1.0,
		"lamp_boost":1.0,
		"shadow_alpha":0.76,
		"billboard_boost":1.0,
	}

static func keyframes() -> Array:
	if _frames_cache.is_empty():
		var dusk:=_base_dusk()
		var night:=dusk.duplicate()
		night.name="night"
		night.sky_zenith=Color(0.02,0.024,0.06,1)
		night.sky_upper=Color(0.04,0.04,0.11,1)
		night.sky_mid=Color(0.08,0.06,0.19,1)
		night.sky_low=Color(0.20,0.10,0.29,1)
		night.sky_horizon=Color(0.35,0.16,0.35,1)
		night.halo_color=Color(0.35,0.14,0.28,1)
		night.glow_color=Color(0.85,0.30,0.46,1)
		night.core_color=Color(1.0,0.65,0.62,1)
		night.halo_alpha=0.70
		night.glow_alpha=0.75
		night.star_alpha=1.0
		night.streak_color=Color(0.06,0.05,0.12,1)
		night.streak_warm_color=Color(0.32,0.16,0.34,1)
		night.streak_alpha=0.10
		night.sun_top=Color(0.72,0.28,0.42,1)
		night.sun_bottom=Color(0.98,0.50,0.42,1)
		night.sun_stripe_color=Color(0.14,0.08,0.18,1)
		night.sun_stripes=1.0
		night.sun_y=-55.0
		night.sun_radius=52.0
		night.ambient_color=Color(0.34,0.40,0.68,1)
		night.ambient_energy=0.58
		night.key_color=Color(0.50,0.62,1.0,1)
		night.key_energy=0.42
		night.key_pitch=-8.0
		night.fill_color=Color(0.42,0.35,0.85,1)
		night.fill_energy=0.38
		night.skyline_far=Color(0.16,0.13,0.33,1)
		night.skyline_near=Color(0.05,0.06,0.15,1)
		night.skyline_haze=Color(0.10,0.08,0.19,1)
		night.skyline_haze_mix=0.30
		night.window_brightness=1.35
		night.neon_brightness=1.5
		night.mountain_tint=Color(0.55,0.58,0.80,1)
		night.mountain_fill=Color(0.05,0.05,0.12,1)
		night.mountain_fill_mix=0.15
		night.mountain_haze=Color(0.10,0.085,0.19,1)
		night.mountain_haze_mix=0.35
		night.asphalt_near=Color(0.045,0.055,0.095,1)
		night.asphalt_far=Color(0.08,0.08,0.15,1)
		night.asphalt_stroke=Color(0.014,0.018,0.035,1)
		night.asphalt_edge=Color(0.005,0.10,0.09,1)
		night.terrain_earth_near=Color(0.055,0.06,0.105,1)
		night.terrain_earth_far=Color(0.075,0.075,0.13,1)
		night.terrain_ink=Color(0.02,0.02,0.04,1)
		night.terrain_hatch=Color(0.03,0.03,0.055,1)
		night.terrain_grain=Color(0.012,0.008,0.02,1)
		night.terrain_paving_light=Color(0.12,0.13,0.18,1)
		night.terrain_paving_dark=Color(0.045,0.045,0.072,1)
		night.terrain_paving_ink=Color(0.03,0.03,0.055,1)
		night.terrain_haze=Color(0.12,0.095,0.19,1)
		night.terrain_haze_mix=0.50
		night.scenery_tint=Color(0.66,0.70,0.92,1)
		night.scenery_haze=Color(0.10,0.085,0.18,1)
		night.scenery_haze_mix=0.46
		night.scenery_ink=Color(0.02,0.02,0.035,1)
		night.scenery_shade=0.60
		night.scenery_lit=0.96
		night.paint_boost=1.16
		night.neon_boost=1.20
		night.window_boost=1.18
		night.lamp_boost=1.22
		night.shadow_alpha=0.84
		night.billboard_boost=1.12

		var dawn:=dusk.duplicate()
		dawn.name="dawn"
		dawn.sky_zenith=Color(0.08,0.13,0.31,1)
		dawn.sky_upper=Color(0.18,0.16,0.44,1)
		dawn.sky_mid=Color(0.42,0.23,0.50,1)
		dawn.sky_low=Color(0.70,0.32,0.44,1)
		dawn.sky_horizon=Color(0.88,0.56,0.40,1)
		dawn.halo_color=Color(0.62,0.32,0.22,1)
		dawn.glow_color=Color(0.95,0.58,0.38,1)
		dawn.core_color=Color(1.0,0.86,0.60,1)
		dawn.halo_alpha=0.90
		dawn.glow_alpha=0.95
		dawn.star_alpha=0.16
		dawn.streak_color=Color(0.25,0.18,0.30,1)
		dawn.streak_warm_color=Color(0.48,0.28,0.30,1)
		dawn.streak_alpha=0.26
		dawn.sun_top=Color(1.0,0.52,0.42,1)
		dawn.sun_bottom=Color(1.0,0.78,0.50,1)
		dawn.sun_stripe_color=Color(0.55,0.27,0.33,1)
		dawn.sun_stripes=0.45
		dawn.sun_y=2.0
		dawn.sun_radius=62.0
		dawn.ambient_color=Color(0.76,0.66,0.72,1)
		dawn.ambient_energy=0.76
		dawn.key_color=Color(1.0,0.76,0.62,1)
		dawn.key_energy=0.82
		dawn.key_pitch=-5.0
		dawn.fill_color=Color(0.78,0.66,1.0,1)
		dawn.fill_energy=0.42
		dawn.skyline_far=Color(0.40,0.28,0.44,1)
		dawn.skyline_near=Color(0.17,0.13,0.27,1)
		dawn.skyline_haze=Color(0.48,0.30,0.33,1)
		dawn.skyline_haze_mix=0.35
		dawn.window_brightness=0.55
		dawn.neon_brightness=0.80
		dawn.mountain_tint=Color(1.04,0.88,0.84,1)
		dawn.mountain_fill=Color(0.44,0.27,0.34,1)
		dawn.mountain_fill_mix=0.20
		dawn.mountain_haze=Color(0.38,0.22,0.26,1)
		dawn.mountain_haze_mix=0.34
		dawn.asphalt_near=Color(0.12,0.10,0.125,1)
		dawn.asphalt_far=Color(0.32,0.20,0.21,1)
		dawn.asphalt_stroke=Color(0.05,0.04,0.055,1)
		dawn.asphalt_edge=Color(0.012,0.075,0.068,1)
		dawn.terrain_earth_near=Color(0.20,0.145,0.16,1)
		dawn.terrain_earth_far=Color(0.26,0.18,0.19,1)
		dawn.terrain_ink=Color(0.08,0.055,0.07,1)
		dawn.terrain_hatch=Color(0.11,0.08,0.09,1)
		dawn.terrain_grain=Color(0.04,0.02,0.022,1)
		dawn.terrain_paving_light=Color(0.25,0.22,0.23,1)
		dawn.terrain_paving_dark=Color(0.10,0.085,0.10,1)
		dawn.terrain_paving_ink=Color(0.085,0.07,0.085,1)
		dawn.terrain_haze=Color(0.40,0.23,0.25,1)
		dawn.terrain_haze_mix=0.55
		dawn.scenery_tint=Color(1.06,0.90,0.84,1)
		dawn.scenery_haze=Color(0.34,0.21,0.24,1)
		dawn.scenery_haze_mix=0.44
		dawn.scenery_ink=Color(0.035,0.03,0.045,1)
		dawn.scenery_shade=0.68
		dawn.scenery_lit=1.05
		dawn.paint_boost=1.04
		dawn.neon_boost=1.06
		dawn.window_boost=0.92
		dawn.lamp_boost=0.90
		dawn.shadow_alpha=0.72
		dawn.billboard_boost=0.95

		var day:=dusk.duplicate()
		day.name="day"
		day.sky_zenith=Color(0.17,0.30,0.50,1)
		day.sky_upper=Color(0.29,0.45,0.65,1)
		day.sky_mid=Color(0.45,0.60,0.75,1)
		day.sky_low=Color(0.64,0.74,0.82,1)
		day.sky_horizon=Color(0.86,0.84,0.76,1)
		day.halo_color=Color(0.95,0.88,0.72,1)
		day.glow_color=Color(1.0,0.92,0.70,1)
		day.core_color=Color(1.0,0.98,0.88,1)
		day.halo_alpha=0.55
		day.glow_alpha=0.50
		day.star_alpha=0.0
		day.streak_color=Color(0.82,0.86,0.90,1)
		day.streak_warm_color=Color(0.95,0.92,0.85,1)
		day.streak_alpha=0.32
		day.sun_top=Color(1.0,0.97,0.88,1)
		day.sun_bottom=Color(1.0,0.80,0.50,1)
		day.sun_stripe_color=Color(0.90,0.85,0.75,1)
		day.sun_stripes=0.0
		day.sun_y=58.0
		day.sun_radius=30.0
		day.ambient_color=Color(0.82,0.86,0.90,1)
		day.ambient_energy=1.0
		day.key_color=Color(1.0,0.97,0.90,1)
		day.key_energy=1.05
		day.key_pitch=-46.0
		day.fill_color=Color(0.72,0.84,1.0,1)
		day.fill_energy=0.55
		day.skyline_far=Color(0.52,0.62,0.72,1)
		day.skyline_near=Color(0.28,0.37,0.46,1)
		day.skyline_haze=Color(0.68,0.74,0.77,1)
		day.skyline_haze_mix=0.45
		day.window_brightness=0.18
		day.neon_brightness=0.35
		day.mountain_tint=Color(1,1,1,1)
		day.mountain_fill=Color(0.56,0.66,0.74,1)
		day.mountain_fill_mix=0.58
		day.mountain_haze=Color(0.66,0.73,0.77,1)
		day.mountain_haze_mix=0.42
		day.asphalt_near=Color(0.17,0.19,0.225,1)
		day.asphalt_far=Color(0.42,0.46,0.49,1)
		day.asphalt_stroke=Color(0.07,0.08,0.10,1)
		day.asphalt_edge=Color(0.006,0.035,0.035,1)
		day.terrain_earth_near=Color(0.31,0.29,0.33,1)
		day.terrain_earth_far=Color(0.39,0.37,0.40,1)
		day.terrain_ink=Color(0.15,0.145,0.175,1)
		day.terrain_hatch=Color(0.19,0.185,0.215,1)
		day.terrain_grain=Color(0.045,0.04,0.045,1)
		day.terrain_paving_light=Color(0.38,0.40,0.41,1)
		day.terrain_paving_dark=Color(0.20,0.22,0.23,1)
		day.terrain_paving_ink=Color(0.15,0.17,0.18,1)
		day.terrain_haze=Color(0.62,0.68,0.70,1)
		day.terrain_haze_mix=0.50
		day.scenery_tint=Color(1.12,1.10,1.08,1)
		day.scenery_haze=Color(0.58,0.64,0.67,1)
		day.scenery_haze_mix=0.36
		day.scenery_ink=Color(0.045,0.05,0.065,1)
		day.scenery_shade=0.75
		day.scenery_lit=1.04
		day.paint_boost=1.04
		day.neon_boost=0.72
		day.window_boost=0.68
		day.lamp_boost=0.28
		day.shadow_alpha=0.42
		day.billboard_boost=0.76

		_frames_cache=[night,dawn,day,dusk]
	return _frames_cache

static func sample(seconds: float) -> Dictionary:
	var safe: float = seconds if is_finite(seconds) else 0.0
	var progress: float = fposmod(safe, DAY_CYCLE_SECONDS) / DAY_CYCLE_SECONDS
	var frames: Array = keyframes()
	var scaled: float = progress * float(frames.size())
	var index: int = int(floor(scaled)) % frames.size()
	var raw: float = scaled - floor(scaled)
	var eased: float = raw * raw * (3.0 - 2.0 * raw)
	var from: Dictionary = frames[index]
	var to: Dictionary = frames[(index + 1) % frames.size()]
	var theme: Dictionary = {
		"progress": progress,
		"phase": CYCLE_PHASES[index if raw < 0.5 else (index + 1) % frames.size()],
	}
	for key in from.keys():
		if key == "name":
			continue
		var a: Variant = from[key]
		var b: Variant = to[key]
		if a is Color:
			theme[key] = (a as Color).lerp(b as Color, eased)
		else:
			theme[key] = lerpf(float(a), float(b), eased)
	return theme

static func phase_name(seconds: float) -> String:
	return str(sample(seconds).phase)

var game: Node
var geometry
var road
var roadside
var camera: Camera3D
var environment: Environment
var sky_material: ShaderMaterial
var sun_mesh: MeshInstance3D
var sun_material: ShaderMaterial
var key_light: DirectionalLight3D
var fill_light: DirectionalLight3D
var skyline_material: ShaderMaterial
var mountain_materials: Array = []
var theme: Dictionary = {}
var weather := Weather.new()
var cycle_time: float = RACE_START_SECONDS
var phase: String = "dusk"
var _race_active: bool = false
var _lan_mode: bool = false
var _last_bucket: int = -2147483648
var _sun_y: float = 30.0
var _sun_radius: float = SUN_BASE_RADIUS
var _base_key_rotation: Vector3 = Vector3(-13,172,0)

func bind(game_node: Node, shared_geometry, road_controller, roadside_controller, race_camera: Camera3D) -> void:
	game=game_node
	geometry=shared_geometry
	road=road_controller
	roadside=roadside_controller
	camera=race_camera
	weather.build(game_node)
	var env_node:=game_node.get_node_or_null("Environment") as Node3D
	if env_node==null:
		return
	var world_env:=env_node.get_node_or_null("WorldEnvironment") as WorldEnvironment
	if world_env:
		environment=world_env.environment
		if environment and environment.sky:
			sky_material=environment.sky.sky_material as ShaderMaterial
	sun_mesh=env_node.get_node_or_null("Sun") as MeshInstance3D
	if sun_mesh:
		sun_material=sun_mesh.material_override as ShaderMaterial
	key_light=env_node.get_node_or_null("Sunlight") as DirectionalLight3D
	fill_light=env_node.get_node_or_null("CoolFill") as DirectionalLight3D
	if key_light:
		_base_key_rotation=key_light.rotation_degrees
	var refs: Dictionary=game_node.get_meta("horizon_refs",{})
	skyline_material=refs.get("skyline_material")
	mountain_materials=refs.get("mountain_materials",[])

func show_title() -> void:
	_race_active=false
	_lan_mode=false
	weather.reset(0)
	cycle_time=RACE_START_SECONDS
	_apply(true)
	if game and game.hud and game.hud.has_method("set_cycle"):
		game.hud.set_cycle(phase)

func start_race(lan_mode: bool=false) -> void:
	_race_active=true
	_lan_mode=lan_mode
	var seed_value: int=0
	if game:
		seed_value=game.lan_rng.seed if lan_mode else game.rng.seed
	weather.reset(seed_value)
	cycle_time=RACE_START_SECONDS
	_apply(true)
	if game and game.hud and game.hud.has_method("set_cycle"):
		game.hud.set_cycle(phase)

func advance_solo(dt: float) -> void:
	if not _race_active or _lan_mode:
		return
	cycle_time+=dt
	_apply_if_due()
	_smooth_sun(dt,false)
	_animate_weather()

func drive_lan(host_elapsed: float, dt: float) -> void:
	if not _race_active or not _lan_mode:
		return
	var target:=RACE_START_SECONDS+maxf(0.0,host_elapsed)
	cycle_time+=dt
	cycle_time+=(target-cycle_time)*(1.0-exp(-minf(dt*5.0,1.0)))
	_apply_if_due()
	_smooth_sun(dt,false)
	_animate_weather()

func set_cycle_time(seconds: float) -> void:
	_race_active=true
	cycle_time=seconds if is_finite(seconds) else RACE_START_SECONDS
	_apply(true)
	if game and game.hud and game.hud.has_method("set_cycle"):
		game.hud.set_cycle(phase)

func _apply_if_due() -> void:
	var bucket:=floori(cycle_time*THEME_HZ)
	if bucket==_last_bucket:
		return
	_apply(false)

func _apply(force: bool) -> void:
	_last_bucket=floori(cycle_time*THEME_HZ)
	theme=sample(cycle_time)
	phase=str(theme.get("phase","dusk"))
	weather.compose(theme,maxf(0.0,cycle_time-RACE_START_SECONDS),_race_active)
	_apply_theme(theme)
	_animate_weather()
	if game and game.hud and game.hud.has_method("set_cycle"):
		game.hud.set_cycle(phase)
	if force:
		_smooth_sun(0.0,true)

func _animate_weather() -> void:
	weather.animate(maxf(0.0,cycle_time-RACE_START_SECONDS),road.scene_travel if road else 0.0)

func _apply_theme(t: Dictionary) -> void:
	if sky_material:
		sky_material.set_shader_parameter("zenith",t.sky_zenith)
		sky_material.set_shader_parameter("upper",t.sky_upper)
		sky_material.set_shader_parameter("mid",t.sky_mid)
		sky_material.set_shader_parameter("low",t.sky_low)
		sky_material.set_shader_parameter("horizon",t.sky_horizon)
		sky_material.set_shader_parameter("halo_color",t.halo_color)
		sky_material.set_shader_parameter("glow_color",t.glow_color)
		sky_material.set_shader_parameter("core_color",t.core_color)
		sky_material.set_shader_parameter("halo_alpha",float(t.halo_alpha))
		sky_material.set_shader_parameter("glow_alpha",float(t.glow_alpha))
		sky_material.set_shader_parameter("star_alpha",float(t.star_alpha))
		sky_material.set_shader_parameter("streak_color",t.streak_color)
		sky_material.set_shader_parameter("streak_warm_color",t.streak_warm_color)
		sky_material.set_shader_parameter("streak_alpha",float(t.streak_alpha))
		sky_material.set_shader_parameter("weather_cloud",float(t.weather_cloud))
	if sun_material:
		sun_material.set_shader_parameter("top_color",t.sun_top)
		sun_material.set_shader_parameter("bottom_color",t.sun_bottom)
		sun_material.set_shader_parameter("stripe_color",t.sun_stripe_color)
		sun_material.set_shader_parameter("stripe_opacity",0.68*float(t.sun_stripes))
	if environment:
		environment.ambient_light_color=t.ambient_color
		environment.ambient_light_energy=float(t.ambient_energy)
	if key_light:
		key_light.light_color=t.key_color
		key_light.light_energy=float(t.key_energy)
		key_light.rotation_degrees=Vector3(float(t.key_pitch),_base_key_rotation.y,_base_key_rotation.z)
	if fill_light:
		fill_light.light_color=t.fill_color
		fill_light.light_energy=float(t.fill_energy)
	if skyline_material:
		skyline_material.set_shader_parameter("far_color",t.skyline_far)
		skyline_material.set_shader_parameter("near_color",t.skyline_near)
		skyline_material.set_shader_parameter("haze_color",t.skyline_haze)
		skyline_material.set_shader_parameter("haze_mix",float(t.skyline_haze_mix))
		skyline_material.set_shader_parameter("window_brightness",float(t.window_brightness))
		skyline_material.set_shader_parameter("neon_brightness",float(t.neon_brightness))
	for mat in mountain_materials:
		if mat is ShaderMaterial:
			mat.set_shader_parameter("tint",t.mountain_tint)
			mat.set_shader_parameter("fill_color",t.mountain_fill)
			mat.set_shader_parameter("fill_mix",float(t.mountain_fill_mix))
			mat.set_shader_parameter("haze_color",t.mountain_haze)
			mat.set_shader_parameter("haze_mix",float(t.mountain_haze_mix))
	if road:
		if road.asphalt:
			road.asphalt.set_shader_parameter("asphalt_near",t.asphalt_near)
			road.asphalt.set_shader_parameter("asphalt_far",t.asphalt_far)
			road.asphalt.set_shader_parameter("asphalt_stroke",t.asphalt_stroke)
			road.asphalt.set_shader_parameter("asphalt_edge",t.asphalt_edge)
			road.asphalt.set_shader_parameter("wetness",float(t.weather_wetness))
		if road.terrain_material:
			road.terrain_material.set_shader_parameter("terrain_earth_near",t.terrain_earth_near)
			road.terrain_material.set_shader_parameter("terrain_earth_far",t.terrain_earth_far)
			road.terrain_material.set_shader_parameter("terrain_ink",t.terrain_ink)
			road.terrain_material.set_shader_parameter("terrain_hatch",t.terrain_hatch)
			road.terrain_material.set_shader_parameter("terrain_grain",t.terrain_grain)
			road.terrain_material.set_shader_parameter("terrain_paving_light",t.terrain_paving_light)
			road.terrain_material.set_shader_parameter("terrain_paving_dark",t.terrain_paving_dark)
			road.terrain_material.set_shader_parameter("terrain_paving_ink",t.terrain_paving_ink)
			road.terrain_material.set_shader_parameter("terrain_haze",t.terrain_haze)
			road.terrain_material.set_shader_parameter("terrain_haze_mix",float(t.terrain_haze_mix))
	if geometry:
		for mat in geometry.toon_materials.values():
			if mat is ShaderMaterial:
				mat.set_shader_parameter("sc_tone",t.scenery_tint)
				mat.set_shader_parameter("sc_haze_color",t.scenery_haze)
				mat.set_shader_parameter("sc_haze_mix",float(t.scenery_haze_mix))
				mat.set_shader_parameter("sc_ink",t.scenery_ink)
				mat.set_shader_parameter("sc_shade",float(t.scenery_shade))
				mat.set_shader_parameter("sc_lit",float(t.scenery_lit))
		for base in geometry.materials.keys():
			var mat: StandardMaterial3D=geometry.materials[base]
			mat.albedo_color=_flat_color(base,t)
	if roadside and roadside.has_method("apply_theme"):
		roadside.apply_theme(t)

func _flat_color(base: Color, t: Dictionary) -> Color:
	var sat:=base.s
	var val:=base.v
	if val<0.25 and sat<0.55:
		return base
	if sat>0.5 and val>0.55:
		return _scale(base,float(t.neon_boost))
	if base.r>base.b*1.08 and val>0.5 and sat>0.10:
		return _scale(base,float(t.window_boost))
	if sat<0.26 and val>0.32:
		return _scale(base,float(t.paint_boost))
	return _tint(base,t.scenery_tint)

func _scale(c: Color, factor: float) -> Color:
	return Color(clampf(c.r*factor,0,1),clampf(c.g*factor,0,1),clampf(c.b*factor,0,1),1.0)

func _tint(c: Color, tint: Color) -> Color:
	return Color(clampf(c.r*tint.r,0,1),clampf(c.g*tint.g,0,1),clampf(c.b*tint.b,0,1),1.0)

func _smooth_sun(dt: float, snap: bool) -> void:
	if theme.is_empty():
		return
	var target_y:=float(theme.get("sun_y",30.0))
	var target_radius:=float(theme.get("sun_radius",SUN_BASE_RADIUS))
	if snap or dt<=0.0:
		_sun_y=target_y
		_sun_radius=target_radius
	else:
		var k:=1.0-exp(-dt*7.0)
		_sun_y=lerpf(_sun_y,target_y,k)
		_sun_radius=lerpf(_sun_radius,target_radius,k)
	if sun_mesh:
		sun_mesh.position.y=_sun_y
		sun_mesh.scale=Vector3.ONE*(_sun_radius/SUN_BASE_RADIUS)
	if sky_material and camera:
		var dir:=(Vector3(0.0,_sun_y,-348.0)-camera.global_position).normalized()
		sky_material.set_shader_parameter("sun_direction",dir)
