extends CanvasLayer
## Full-screen comic speed lines, invert flash and hitstop time control.

const JuiceShader = preload("res://src/render/shaders/juice_overlay.gdshader")
const BASE_TIME_SCALE := 1.0
const HITSTOP_TIME_SCALE := 0.05
const APEX_SLOWMO_SCALE := 0.72
var rect: ColorRect
var material: ShaderMaterial
var intensity: float=0.0
var nitro_level: float=0.0
var _hitstop_end_usec: int=0
var _apex_slowmo: bool=false
var _flash_end_usec: int=0
var _boss_sequence_active: bool=false
var _active: bool=false

func _ready() -> void:
	layer=4
	rect=ColorRect.new()
	rect.name="JuiceRect"
	rect.mouse_filter=Control.MOUSE_FILTER_IGNORE
	rect.set_anchors_preset(Control.PRESET_FULL_RECT)
	rect.anchor_right=1.0
	rect.anchor_bottom=1.0
	rect.offset_left=0.0
	rect.offset_top=0.0
	rect.offset_right=0.0
	rect.offset_bottom=0.0
	material=ShaderMaterial.new()
	material.shader=JuiceShader
	rect.material=material
	add_child(rect)
	rect.visible=false
	get_viewport().size_changed.connect(_update_aspect)
	_update_aspect()
	GameEvents.obstacle_smashed.connect(_on_obstacle_smashed)
	GameEvents.boss_defeated.connect(_on_boss_defeated)
	GameEvents.hitstop_requested.connect(trigger_hitstop)
	GameEvents.shockwave_slam.connect(_on_shockwave_slam)

func _update_aspect() -> void:
	var size:=get_viewport().get_visible_rect().size
	if size.y>0.0 and material:
		material.set_shader_parameter("aspect",size.x/size.y)

func reset_fx() -> void:
	intensity=0.0
	nitro_level=0.0
	_hitstop_end_usec=0
	_apex_slowmo=false
	_flash_end_usec=0
	_boss_sequence_active=false
	_active=false
	Engine.time_scale=BASE_TIME_SCALE
	if material:
		material.set_shader_parameter("intensity",0.0)
		material.set_shader_parameter("nitro",0.0)
		material.set_shader_parameter("invert_flash",0.0)
	if rect:
		rect.visible=false

func advance_visual(dt: float, speed_ratio: float, boosting: bool, active: bool) -> void:
	_active=active
	if not active:
		intensity=lerpf(intensity,0.0,1.0-exp(-6.0*dt))
		nitro_level=lerpf(nitro_level,0.0,1.0-exp(-8.0*dt))
	else:
		intensity=lerpf(intensity,clampf(speed_ratio,0.0,1.0),1.0-exp(-5.0*dt))
		nitro_level=lerpf(nitro_level,1.0 if boosting else 0.0,1.0-exp(-8.0*dt))
	if material:
		material.set_shader_parameter("intensity",intensity)
		material.set_shader_parameter("nitro",nitro_level)
	_refresh_visibility()

func _refresh_visibility() -> void:
	if rect==null:
		return
	var flashing:=Time.get_ticks_usec()<_flash_end_usec
	var show_rect:=flashing or (intensity>0.005 or nitro_level>0.01) and _active
	rect.visible=show_rect
	if material:
		material.set_shader_parameter("invert_flash",1.0 if flashing else 0.0)

func trigger_hitstop(duration_sec: float=0.035, flash_invert: bool=true) -> void:
	var duration:=maxf(0.01,duration_sec)
	Engine.time_scale=HITSTOP_TIME_SCALE
	_hitstop_end_usec=maxi(_hitstop_end_usec,Time.get_ticks_usec()+int(duration*1000000.0))
	if flash_invert:
		_flash_end_usec=Time.get_ticks_usec()+int(0.042*1000000.0)
	_refresh_visibility()

func set_apex_slowmo(active: bool) -> void:
	_apex_slowmo=active
	_apply_time_scale()

func _apply_time_scale() -> void:
	if Time.get_ticks_usec()<_hitstop_end_usec:
		Engine.time_scale=HITSTOP_TIME_SCALE
	elif _apex_slowmo:
		Engine.time_scale=APEX_SLOWMO_SCALE
	else:
		Engine.time_scale=BASE_TIME_SCALE

func _process(_dt: float) -> void:
	var now:=Time.get_ticks_usec()
	if _hitstop_end_usec>0 and now>=_hitstop_end_usec:
		_hitstop_end_usec=0
		_apply_time_scale()
	if _flash_end_usec>0 and now>=_flash_end_usec:
		_flash_end_usec=0
	_refresh_visibility()

func _on_obstacle_smashed(_kind: String, _world_position: Vector3, points: int, source: String) -> void:
	if source in ["rail_beam","boss"] or points>=80:
		trigger_hitstop(0.035,true)

func _on_shockwave_slam(_world_position: Vector3) -> void:
	trigger_hitstop(0.035,true)

func _on_boss_defeated(_boss_name: String, _world_position: Vector3) -> void:
	if _boss_sequence_active:
		return
	_boss_sequence_active=true
	_run_boss_hitstop_sequence()

func _run_boss_hitstop_sequence() -> void:
	for i in range(3):
		trigger_hitstop(0.035,true)
		await get_tree().create_timer(0.085,true,false,true).timeout
	_boss_sequence_active=false

func _exit_tree() -> void:
	Engine.time_scale=BASE_TIME_SCALE
