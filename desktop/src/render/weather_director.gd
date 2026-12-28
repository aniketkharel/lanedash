extends RefCounted
## Weather is a deterministic overlay on the existing day-cycle theme.
## Fixed GPU particle batches, no scene instantiation or particle allocation during a run.
const PARTICLE_SHADER = preload("res://src/render/shaders/weather_particles.gdshader")
const FIRST_CHANGE := 14.0
const INTERVAL := 58.0
const FADE_SECONDS := 9.0
const HOLD_SECONDS := 25.0
const RAIN_COUNT := 300
const DUST_COUNT := 40

var seed_value: int=0
var phase: String="clear"
var rain: float=0.0
var mist: float=0.0
var effect_root: Node3D
var rain_instance: MultiMeshInstance3D
var dust_instance: MultiMeshInstance3D
var rain_material: ShaderMaterial
var dust_material: ShaderMaterial

static func sample(elapsed: float, session_seed: int) -> Dictionary:
	if elapsed<FIRST_CHANGE or not is_finite(elapsed):
		return {"phase":"clear","rain":0.0,"mist":0.0}
	var since:=elapsed-FIRST_CHANGE
	var event:=floori(since/INTERVAL)
	var position:=fposmod(since,INTERVAL)
	var amount:=smoothstep(0.0,FADE_SECONDS,position)*(1.0-smoothstep(FADE_SECONDS+HOLD_SECONDS,FADE_SECONDS*2.0+HOLD_SECONDS,position))
	var is_rain:=posmod(session_seed+event,2)==0
	var name:="rain" if is_rain else "mist"
	return {"phase":name if amount>0.01 else "clear", "rain":amount if is_rain else 0.0, "mist":amount if not is_rain else 0.0}

func build(parent: Node3D) -> void:
	effect_root=Node3D.new()
	effect_root.name="WeatherEffects"
	parent.add_child(effect_root)
	rain_material=_material(false)
	dust_material=_material(true)
	rain_instance=_batch(RAIN_COUNT,Vector2(0.055,0.75),rain_material,1734)
	dust_instance=_batch(DUST_COUNT,Vector2(3.8,0.80),dust_material,5291)
	reset(0)

func _material(is_dust: bool) -> ShaderMaterial:
	var mat:=ShaderMaterial.new()
	mat.shader=PARTICLE_SHADER
	mat.set_shader_parameter("dust",is_dust)
	return mat

func _batch(capacity: int, size: Vector2, mat: ShaderMaterial, layout_seed: int) -> MultiMeshInstance3D:
	var quad:=QuadMesh.new()
	quad.size=size
	quad.material=mat
	var batch:=MultiMesh.new()
	batch.transform_format=MultiMesh.TRANSFORM_3D
	batch.use_custom_data=true
	batch.mesh=quad
	batch.instance_count=capacity
	var layout:=RandomNumberGenerator.new()
	layout.seed=layout_seed
	for i in range(capacity):
		batch.set_instance_transform(i,Transform3D.IDENTITY)
		batch.set_instance_custom_data(i,Color(layout.randf(),layout.randf(),layout.randf(),layout.randf()))
	var instance:=MultiMeshInstance3D.new()
	instance.multimesh=batch
	instance.custom_aabb=AABB(Vector3(-20,-2,-90),Vector3(40,14,102))
	instance.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	instance.visible=false
	effect_root.add_child(instance)
	return instance

func reset(session_seed: int) -> void:
	seed_value=session_seed
	phase="clear"
	rain=0.0
	mist=0.0
	if rain_instance:
		rain_instance.hide()
	if dust_instance:
		dust_instance.hide()

func compose(theme: Dictionary, elapsed: float, race_active: bool) -> void:
	var state:=sample(elapsed,seed_value) if race_active else sample(0.0,seed_value)
	phase=str(state.phase)
	rain=float(state.rain)
	mist=float(state.mist)
	if rain_instance:
		rain_instance.visible=rain>0.005
	if dust_instance:
		dust_instance.visible=mist>0.005
	var overcast:=rain*0.64
	var haze:=maxf(rain*0.34,mist*0.66)
	var cool:=Color("#545f74")
	var dusty:=Color("#967f75")
	var horizon_color:=cool.lerp(dusty,mist)
	theme.sky_zenith=theme.sky_zenith.lerp(cool,overcast*0.28)
	theme.sky_upper=theme.sky_upper.lerp(cool,overcast*0.42)
	theme.sky_mid=theme.sky_mid.lerp(horizon_color,overcast*0.62+mist*0.13)
	theme.sky_low=theme.sky_low.lerp(horizon_color,haze*0.58)
	theme.sky_horizon=theme.sky_horizon.lerp(horizon_color,haze*0.55)
	theme.halo_alpha*=1.0-rain*0.60
	theme.glow_alpha*=1.0-rain*0.60
	theme.star_alpha*=1.0-rain*0.83
	theme.sun_top=theme.sun_top.lerp(cool,rain*0.37)
	theme.sun_bottom=theme.sun_bottom.lerp(horizon_color,rain*0.29)
	theme.key_energy*=1.0-rain*0.23
	theme.key_color=theme.key_color.lerp(Color("#adb8ce"),rain*0.36)
	theme.skyline_haze=theme.skyline_haze.lerp(horizon_color,haze*0.72)
	theme.skyline_haze_mix=maxf(float(theme.skyline_haze_mix),rain*0.43+mist*0.66)
	theme.mountain_haze=theme.mountain_haze.lerp(horizon_color,haze*0.66)
	theme.mountain_haze_mix=maxf(float(theme.mountain_haze_mix),rain*0.40+mist*0.64)
	theme.terrain_haze=theme.terrain_haze.lerp(horizon_color,haze*0.62)
	theme.terrain_haze_mix=maxf(float(theme.terrain_haze_mix),rain*0.52+mist*0.78)
	theme.scenery_haze=theme.scenery_haze.lerp(horizon_color,haze*0.60)
	theme.scenery_haze_mix=maxf(float(theme.scenery_haze_mix),rain*0.42+mist*0.60)
	theme.asphalt_far=theme.asphalt_far.lerp(horizon_color,haze*0.38)
	# Near road, hazard paint and pickups retain their normal contrast.
	theme["weather_cloud"]=rain
	theme["weather_wetness"]=rain

func animate(elapsed: float, distance: float) -> void:
	if rain_instance and rain_instance.visible:
		rain_material.set_shader_parameter("weather_intensity",rain)
		rain_material.set_shader_parameter("weather_clock",elapsed)
		rain_material.set_shader_parameter("road_travel",distance)
	if dust_instance and dust_instance.visible:
		dust_material.set_shader_parameter("weather_intensity",mist)
		dust_material.set_shader_parameter("weather_clock",elapsed)
		dust_material.set_shader_parameter("road_travel",distance)
