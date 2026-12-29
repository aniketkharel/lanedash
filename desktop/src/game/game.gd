extends Node3D
const Checks = preload("res://tests/prototype_checks.gd")
const LANES = [-2.35, 0.0, 2.35]
const Progress = preload("res://src/game/run_progress.gd")
const Collision = preload("res://src/game/collision.gd")
const ArcadeAudio = preload("res://src/audio/arcade_audio.gd")
const Geometry = preload("res://src/render/models/shared.gd")
const Backdrop = preload("res://src/render/backdrop.gd")
const Road = preload("res://src/render/road.gd")
const Roadside = preload("res://src/render/roadside.gd")
const WideRunner = preload("res://src/render/routes/wide_runner.gd")
const StartupLoading = preload("res://src/ui/startup_loading.gd")
const RouteKit = preload("res://src/render/routes/route_kit.gd")
const DayCycle = preload("res://src/render/day_cycle.gd")
const CameraRig = preload("res://src/render/camera_rig.gd")
const JuiceOverlay = preload("res://src/ui/juice_overlay.gd")
const DynamicAudioManager = preload("res://src/audio/dynamic_audio_manager.gd")
const StuntPool = preload("res://src/render/stunt_pool.gd")
const EncounterPool = preload("res://src/render/encounter_pool.gd")
const RollingTire = preload("res://src/render/models/rolling_tire.gd")
const RivalBoss = preload("res://src/game/rival_boss_controller.gd")
const Contract = preload("res://src/game/contract_manager.gd")
const GhostRecorder = preload("res://src/game/ghost_recorder.gd")
const Daily = preload("res://src/game/daily_challenge.gd")
const MiniContracts = preload("res://src/game/mini_contracts.gd")
const HeatGate = preload("res://src/game/heat_gate.gd")
const CarCosmetics = preload("res://src/render/models/car_cosmetics.gd")
@export var highway_billboards: Array[String] = ["COIN CRUISE", "X5 MULTIPLIER", "SCATTERSHIFT"]
@export var gantry_guides: Array[String] = ["MILESTONE"]
const ModelLibrary = preload("res://src/render/models/model_library.gd")
const PickupFinish = preload("res://src/render/models/pickup_finish.gd")
const Appearance = preload("res://src/render/models/car_appearance.gd")
const VehicleMotion = preload("res://src/render/models/vehicle_motion.gd")
const GroundGlow = preload("res://src/render/ground_glow.gd")
const ImpactParticles = preload("res://src/render/impact_particles.gd")
const ScreenFeedback = preload("res://src/ui/screen_feedback.gd")
@export var environment_scene: PackedScene = preload("res://scenes/environment/sunset.tscn")
@export var projectile_scene: PackedScene = preload("res://scenes/models/projectile.tscn")
@export var model_library: ModelLibrary
const SoundBank = preload("res://src/audio/sound_bank.gd")
@export var sound_bank: SoundBank

const SpeedLines = preload("res://src/render/speed_lines.gd")
const WaveDirector = preload("res://src/game/wave_director.gd")
const Difficulty = preload("res://src/game/difficulty.gd")
const Hud = preload("res://scenes/ui/hud.tscn")
const Menus = preload("res://scenes/ui/menus.tscn")
const Settings = preload("res://src/core/settings.gd")
const Controls = preload("res://src/ui/input.gd")
const Storage = preload("res://src/core/storage.gd")
var geometry = Geometry.new()
var road = Road.new()
var roadside = Roadside.new()
var wide_runner
var loading_overlay: CanvasLayer
var player_marker: Node3D
var player_marker_halo: MeshInstance3D
var marker_clock: float=0.0
var wide_mode: bool=true
var wide_active: bool=false
var wide_style_id: String="cruise"
var day_cycle = DayCycle.new()
var camera_rig = CameraRig.new()
var juice = JuiceOverlay.new()
var music = DynamicAudioManager.new()
var stunt_pool = StuntPool.new()
var encounter_pool = EncounterPool.new()
var boss = RivalBoss.new()
var ghost = GhostRecorder.new()
var run_time: float=0.0
var contract: Dictionary = Contract.preset("standard")
var contract_medal_awarded: bool=false
var run_gold_payout: int=0
var boss_wins: int=0
var daily_active: bool=false
var daily_date: String=""
var daily_recorded: bool=false
var daily_result: Dictionary={}
var objectives = MiniContracts.new()
var heat_gate = HeatGate.new()
var heat_level: int=0
var heat_pot: float=0.0
var heat_lost: int=0
var ground_glow = GroundGlow.new()
var particles = ImpactParticles.new()
var feedback = ScreenFeedback.new()
var speed_lines = SpeedLines.new()
var wave_director = WaveDirector.new()
var hud = Hud.instantiate()
var menus = Menus.instantiate()
var settings = Settings.new()
var applied_paint: int=-1
var progress = Progress.new()
var audio: Node
var trails: Dictionary = {}
var shake: float = 0
var boost_cooldown: float = 0
var shot_cooldown: float = 0
var effect_time: float = 0.0
var car: Node3D
var car_shadow: Node3D
var vehicle_motion:=VehicleMotion.new()
var objects: Array[Dictionary] = []
var velocity: float = 0
var speed: float = 26
var travel: float = 0
var nitro: int = 0
var ammo: int = 0
var boost: float = 0
var jump: float = 0
var reload_active: bool=false
var reload_cursor: float=0.0
var reload_direction: float=1.0
var reload_sweet_min: float=0.38
var reload_sweet_max: float=0.62
var reload_speed: float=1.25
var reload_fail_cooldown: float=0.0
var rail_beam_ready: bool=false
var slam_pressed: bool=false
var slam_used: bool=false
var apex_slowmo_active: bool=false
var trick_rotation: float = 0
var trick_done: bool = false
var boost_pressed: bool = false
var fire_pressed: bool = false
var rounds: Array[Dictionary] = []
var playing: bool = false
var paused: bool = false
var wipeout_pending: bool = false
var best: int = 0
var active_difficulty: String = "Normal"
var difficulty_preset: Dictionary = Difficulty.preset("Normal")
var camera: Camera3D
var flames: Array[Node3D] = []
var rng := RandomNumberGenerator.new()
var lan_rng := RandomNumberGenerator.new()
var lan = preload("res://src/net/lan_session.gd").new()
var lan_ui = preload("res://src/ui/lan_lobby.gd").new()
var remote_cars: Dictionary={}
var respawn: float=0.0
var draft_time: float=0.0
var draft_lane: int=1
var slingshot: float=0.0
var momentum: float=0.0
var race_fever: float=0.0
var fever_cooldown: float=0.0
var draft_rewarded: bool=false
var lan_button: Button

func _ready() -> void:
	rng.randomize()
	settings.load_settings()
	var args := OS.get_cmdline_user_args()
	if "--classic" in args or "--smoke" in args or "--preview" in args or "--benchmark" in args or "--boost-demo" in args:
		wide_mode=false
	if "--preview" in args or "--benchmark" in args or "--boost-demo" in args: settings.fullscreen="--fullscreen" in args
	if wide_mode:
		# Draw a branded loader for the heavy first-frame setup + Terrain3D import instead of
		# ever exposing the unfinished world (or Terrain3D's default checker material).
		loading_overlay=StartupLoading.new()
		loading_overlay.name="StartupLoading"
		add_child(loading_overlay)
	ArcadeAudio.ensure_buses()
	audio=ArcadeAudio.new()
	audio.bank=sound_bank
	add_child(audio)
	add_child(music)
	active_difficulty=Difficulty.resolve(settings.difficulty)
	difficulty_preset=Difficulty.preset(active_difficulty)
	best=Storage.load_best(active_difficulty)
	camera=Backdrop.build(self,geometry,rng,environment_scene)
	add_child(camera_rig)
	camera_rig.bind(camera)
	add_child(juice)
	road.build(self,geometry,gantry_guides)
	roadside.build(self,geometry,highway_billboards)
	stunt_pool.build(self,geometry)
	encounter_pool.build(self,model_library,ground_glow)
	boss.build(self,geometry,model_library)
	boss.reset()
	heat_gate.build(self,geometry)
	heat_gate.reset()
	ghost.build(self,geometry,model_library)
	ghost.load_best()
	add_child(objectives)
	objectives.objective_completed.connect(_on_objective_completed)
	day_cycle.bind(self,geometry,road,roadside,camera)
	car=model_library.instantiate("car")
	add_child(car)
	car.position.z=Backdrop.TITLE_CAR_Z
	vehicle_motion.bind(car)
	for mount_name in ["ExhaustLeft","ExhaustRight"]:
		var mount := car.get_node_or_null(mount_name) as Node3D
		if mount: flames.append(mount)
	car_shadow=Node3D.new()
	car_shadow.name="CarContactShadow"
	add_child(car_shadow)
	car_shadow.position.z=car.position.z
	ground_glow.add_glow(car_shadow,Vector2(4.3,6.3),Color(0,0,0,1.0),0.065)
	ground_glow.add_glow(car_shadow,Vector2(3.0,4.5),Color(0.1,0.75,0.85,0.19),0.075)
	# Floating "you" dot above the player's car (especially useful in LAN packs).
	player_marker=Node3D.new()
	player_marker.name="PlayerMarker"
	player_marker.visible=false
	add_child(player_marker)
	var marker_dot:=MeshInstance3D.new()
	var marker_mesh:=SphereMesh.new()
	marker_mesh.radius=0.082
	marker_mesh.height=0.164
	marker_mesh.radial_segments=12
	marker_mesh.rings=6
	marker_dot.mesh=marker_mesh
	var marker_mat:=StandardMaterial3D.new()
	marker_mat.shading_mode=BaseMaterial3D.SHADING_MODE_UNSHADED
	marker_mat.albedo_color=Color("#efffff")
	marker_dot.material_override=marker_mat
	marker_dot.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	player_marker.add_child(marker_dot)
	player_marker_halo=RouteKit.glow_quad(player_marker,Vector3.ZERO,0.74,Color(0.45,0.98,1.0,0.62))
	player_marker_halo.name="Halo"
	add_child(particles)
	add_child(feedback)
	add_child(hud)
	hud.pause_requested.connect(toggle_pause)
	hud.mute_requested.connect(toggle_mute)
	hud.fullscreen_requested.connect(toggle_fullscreen)
	menus.settings=settings
	menus.wide_mode=wide_mode
	menus.model_library=model_library
	menus.geometry=geometry
	menus.objectives_path=objectives.profile_path
	add_child(menus)
	menus.action_requested.connect(_start_or_resume)
	menus.title_requested.connect(return_to_title)
	menus.settings_changed.connect(apply_settings)
	menus.fullscreen_requested.connect(_set_fullscreen)
	menus.difficulty_changed.connect(_difficulty_changed)
	menus.contract_changed.connect(_contract_changed)
	menus.style_changed.connect(_style_changed)
	menus.cosmetics_changed.connect(_cosmetics_changed)
	boss_wins=Storage.load_boss_wins()
	setup_lan()
	_apply_window_mode()
	apply_settings()
	speed_lines.build(self,geometry,rng)
	wide_style_id=settings.race_style
	if wide_mode:
		wide_runner=WideRunner.new()
		wide_runner.name="WideRunner"
		add_child(wide_runner)
		wide_runner.setup(self,geometry)
		wide_runner.select_style(wide_style_id)
	if wide_runner!=null:
		wide_runner.prepare_title(self)
		_set_wide_visibility(true)
		var terrain=wide_runner.wide_terrain
		if terrain!=null:
			terrain.build_progress.connect(_on_terrain_build_progress)
			terrain.terrain_ready.connect(_on_terrain_ready)
			if terrain.is_ready():
				_on_terrain_ready()
	else:
		_set_wide_visibility(false)
		_finish_loading()
	day_cycle.show_title()
	juice.reset_fx()
	camera_rig.reset_state()
	music.stop_race()
	show_menu("SCATTERSHIFT", "%d POINTS" % best, "PLAY")
	if "--smoke" in OS.get_cmdline_user_args():
		Checks.smoke_test.call_deferred(self)
	if "--wide-check" in OS.get_cmdline_user_args():
		Checks.wide_integration_check.call_deferred(self)
	for arg in args:
		if arg=="--wide-shot" or arg.begins_with("--wide-shot="):
			Checks.wide_shot.call_deferred(self)
			break
	if "--title-shot" in args:
		Checks.wide_title_shot.call_deferred(self)
	if "--wide-bench" in args:
		Checks.wide_bench.call_deferred(self)
	if "--preview" in OS.get_cmdline_user_args():
		Checks.capture_preview.call_deferred(self)
	if "--benchmark" in OS.get_cmdline_user_args():
		Checks.benchmark.call_deferred(self)
	if "--boost-demo" in args:
		Checks.boost_demo.call_deferred(self)

func _on_terrain_build_progress(done: int, total: int) -> void:
	if loading_overlay!=null and is_instance_valid(loading_overlay) and loading_overlay.has_method("set_progress"):
		loading_overlay.set_progress(done,total)

func _on_terrain_ready() -> void:
	_finish_loading()

func _finish_loading() -> void:
	if loading_overlay!=null and is_instance_valid(loading_overlay):
		loading_overlay.finish()

func spawn(kind: String, lane: int, z: float, trail_id: int = -1) -> void:
	if kind in ["cargo","tire"]:
		var prop: Node3D=encounter_pool.acquire(kind)
		if prop==null:
			return
		prop.position=Vector3(LANES[lane],0,z)
		if prop is RollingTire:
			prop.configure(LANES[lane])
		objects.append({"node":prop,"kind":kind,"trail":trail_id,"passed":false,"threat":false})
		return
	if kind=="ramp":
		var ramp:=stunt_pool.acquire_ramp()
		ramp.position=Vector3(LANES[lane],0,z)
		objects.append({"node":ramp,"kind":kind,"trail":trail_id,"passed":false,"threat":false})
		return
	if kind=="mine":
		var mine:=stunt_pool.acquire_mine()
		mine.position=Vector3(LANES[lane],0,z)
		objects.append({"node":mine,"kind":kind,"trail":trail_id,"passed":false,"threat":false})
		return
	var root := model_library.instantiate(kind)
	add_child(root)
	root.position=Vector3(LANES[lane],0,z)
	if root is PickupFinish:
		root.phase=fposmod(absf(z)*0.4,TAU)
	match kind:
		"coin": ground_glow.add_glow(root,Vector2(1.05,1.05),Color(1,0.65,0.08,0.50))
		"nitro": ground_glow.add_glow(root,Vector2(1.55,1.55),Color(0.08,0.75,1,0.75))
		"ammo": ground_glow.add_glow(root,Vector2(1.45,1.45),Color(1,0.65,0.15,0.60))
		"cone": ground_glow.add_glow(root,Vector2(1.0,1.0),Color(0,0,0,0.8))
		"ramp": ground_glow.add_glow(root,Vector2(2.0,2.35),Color(0,0,0,0.8))
		_: ground_glow.add_glow(root,Vector2(2.15,1.3),Color(0,0,0,0.8))
	objects.append({"node":root,"kind":kind,"trail":trail_id,"passed":false,"threat":false})

func _release_object_node(item: Dictionary) -> void:
	var n:Node3D=item.node
	match item.kind:
		"ramp": stunt_pool.release_ramp(n)
		"mine": stunt_pool.release_mine(n)
		"cargo","tire": encounter_pool.release(n)
		_: n.queue_free()

func reset(difficulty_id: String = "") -> void:
	var previous_multiplier:int=progress.multiplier
	daily_active=menus.daily_mode and not lan.running and difficulty_id==""
	daily_date=Daily.today() if daily_active else ""
	daily_recorded=false
	daily_result={}
	if difficulty_id!="":
		active_difficulty=Difficulty.resolve(difficulty_id)
	elif lan.running:
		active_difficulty=Difficulty.resolve(lan.difficulty)
	else:
		active_difficulty=Difficulty.resolve(settings.difficulty)
	if daily_active:
		active_difficulty=Daily.difficulty_for_date(daily_date)
	difficulty_preset=Difficulty.preset(active_difficulty)
	wave_director.set_difficulty(active_difficulty)
	contract=Contract.preset("standard" if lan.running or daily_active else settings.contract)
	wave_director.set_contract_spacing(float(contract.spacing_scale),float(contract.speed_multiplier))
	contract_medal_awarded=false
	run_gold_payout=0
	heat_level=0
	heat_pot=0.0
	heat_lost=0
	heat_gate.reset()
	GameEvents.heat_changed.emit(0,0.0)
	if daily_active:
		rng.seed=Daily.seed_for_date(daily_date)
	else:
		rng.randomize()
	objectives.flush()
	if lan.running:
		objectives.active=false
	else:
		objectives.begin(Daily.today(),objectives.profile_path)
	boss.reset()
	run_time=0.0
	ghost.begin_run(not lan.running)
	if not settings.ghost_enabled:
		ghost.hide_ghost()
	speed=float(difficulty_preset.start_speed)
	respawn=0
	draft_time=0
	draft_rewarded=false
	slingshot=0
	momentum=0
	race_fever=0
	fever_cooldown=0
	for item in objects:
		_release_object_node(item)
	objects.clear()
	stunt_pool.reset()
	encounter_pool.reset()
	for shot in rounds:
		shot.node.queue_free()
	rounds.clear()
	travel=0
	road.reset()
	roadside.reset()
	particles.clear()
	feedback.hit=0
	feedback.burn=0
	feedback.kickoff=0
	speed_lines.hide()
	progress=Progress.new()
	progress.score_multiplier=float(contract.score_multiplier)
	progress.glass_cannon=bool(contract.glass_cannon)
	trails.clear()
	hud.show()
	hud.reset()
	boost_cooldown=0
	shot_cooldown=0
	nitro=0
	ammo=0
	boost=0
	jump=0
	slam_pressed=false
	slam_used=false
	apex_slowmo_active=false
	reload_active=false
	reload_cursor=0.0
	reload_direction=1.0
	reload_fail_cooldown=0.0
	rail_beam_ready=false
	trick_rotation=0
	trick_done=false
	boost_pressed=false
	fire_pressed=false
	wave_director.reset()
	velocity=0
	car.position=Vector3.ZERO
	car.rotation=Vector3.ZERO
	car_shadow.position=Vector3.ZERO
	vehicle_motion.reset()
	Backdrop.race_view(camera)
	camera_rig.begin_race()
	juice.reset_fx()
	juice.set_apex_slowmo(false)
	music.start_race()
	shake=0.0
	playing=true
	paused=false
	wipeout_pending=false
	day_cycle.start_race(lan.running)
	GameEvents.multiplier_changed.emit(1,previous_multiplier)
	menus.hide_menu()
	for f in flames: f.hide()
	wide_active=wide_mode and wide_runner!=null and not lan.running and not daily_active
	_set_wide_visibility(wide_active)
	if wide_active:
		wide_runner.prepare_run(self)

func _set_wide_visibility(active: bool) -> void:
	if road!=null and road.root!=null:
		road.root.visible=not active
	if roadside!=null and roadside.root!=null:
		roadside.root.visible=not active
	# Wide mode uses real 3D Terrain3D mountains; hide the legacy flat mountain cut-outs.
	if is_inside_tree():
		for node in get_tree().get_nodes_in_group("legacy_mountains"):
			node.visible=not active
	if wide_runner!=null:
		wide_runner.set_world_visible(active)

func _wide_physics(dt: float) -> void:
	feedback.advance(dt,boost>0 and playing and not paused,false)
	if not paused:
		particles.advance(dt,speed if playing else 0.0)
	if paused or not playing:
		audio.set_engine(0,false)
		juice.advance_visual(dt,0.0,false,false)
		return
	day_cycle.advance_solo(dt)
	run_time+=dt
	effect_time+=dt
	hud.advance(dt,wide_runner.player_s)
	var event:String=wide_runner.physics_step(self,dt)
	ghost.record_frame(dt,run_time,wide_runner.car_u/2.35,wide_runner.air_height,wide_runner.boost>0.0)
	if settings.ghost_enabled:
		ghost.update_ghost(run_time)
	else:
		ghost.hide_ghost()
	if event=="wipeout":
		_on_wide_wipeout()

func _on_wide_wipeout() -> void:
	if not wide_active or not playing:
		return
	playing=false
	_sync_player_marker(0.0)
	hud.set_wide_interceptor("",Color.WHITE)
	audio.set_engine(0,false)
	audio.play_fx("crash")
	music.stop_race()
	var final_score:int=int(wide_runner.score)
	if final_score>best:
		best=final_score
		save_best()
	ghost.end_run(float(final_score))
	ghost.hide_ghost()
	notify("WIPEOUT // WIDE %s" % wide_runner.style_wins())
	show_menu("WIPEOUT","WIDE %s  •  %d points / %.0f m  •  Best %d" % [wide_runner.style_wins(),final_score,wide_runner.player_s,best],"RUN IT BACK")

func _sync_player_marker(dt: float) -> void:
	if player_marker==null or car==null:
		return
	var active:=playing and not wipeout_pending
	player_marker.visible=active
	if not active:
		return
	marker_clock+=dt
	var bob:=sin(marker_clock*3.4)*0.045
	player_marker.position=car.position+Vector3(0,2.04+bob,0)
	if player_marker_halo!=null:
		var pulse:=1.0+0.08*sin(marker_clock*4.2)
		player_marker_halo.scale=Vector3(pulse,pulse,pulse)

func _physics_process(dt: float) -> void:
	_sync_player_marker(dt)
	if wide_active:
		_wide_physics(dt)
		return
	feedback.advance(dt,boost>0 and playing and not paused,progress.fever>0 and playing and not paused)
	if not paused: particles.advance(dt,speed if playing else 0.0)
	if menus.home_mode=="title" and not playing and not paused:
		effect_time+=dt
		if wide_runner!=null:
			wide_runner.advance_title(self,14.0*dt,effect_time*14.0)
		else:
			road.advance(14.0*dt,travel+effect_time*14.0)
			roadside.advance(14.0*dt)
		vehicle_motion.advance(14.0*dt,0.0)
	if wipeout_pending:
		car.rotation.z=lerpf(car.rotation.z,0.23,1-exp(-9*dt))
	if lan.running: update_lan(dt)
	if lan.running: day_cycle.drive_lan(lan.elapsed,dt)
	if paused or not playing:
		audio.set_engine(0,false)
		juice.advance_visual(dt,0.0,false,false)
		return
	day_cycle.advance_solo(dt)
	run_time+=dt
	var steer := Controls.steering(settings)
	velocity=lerpf(velocity,steer*8.2,1-exp(-13*dt))
	car.position.x=clampf(car.position.x+velocity*dt,-2.85,2.85)
	car.rotation.z=clampf(-velocity*0.017,-0.135,0.135)
	car.rotation.y=clampf(-velocity*0.018,-0.145,0.145)
	car_shadow.position.x=car.position.x
	var boost_down := Controls.pressed(settings,"boost")
	boost_cooldown=maxf(0,boost_cooldown-dt)
	shot_cooldown=maxf(0,shot_cooldown-dt)
	if boost_down and not boost_pressed: try_boost()
	boost_pressed=boost_down
	boost=maxf(0,boost-dt)
	for f in flames:
		f.visible=boost>0
		f.scale.z=1.05+sin(travel*3)*0.13
	respawn=maxf(0,respawn-dt)
	speed=minf(float(difficulty_preset.max_speed),float(difficulty_preset.start_speed)+travel*float(difficulty_preset.speed_per_metre))*(1.38 if boost>0 else 1)*(0.58 if respawn>0 else 1.0)*(1.25 if slingshot>0 else 1.0)*float(contract.speed_multiplier)*(1.0+0.05*float(heat_level))
	audio.set_engine(speed,true,boost>0,dt)
	var dx:=speed*dt
	vehicle_motion.advance(dx,velocity)
	effect_time+=dt
	speed_lines.advance(boost,dx,speed,dt)
	travel+=dx
	road.advance(dx,travel)
	roadside.advance(dx)
	stunt_pool.advance(dt,dx)
	if not lan.running and objectives.active:
		objectives.record("distance",dx)
	var previous_multiplier:int=progress.multiplier
	var previous_fever:float=progress.fever
	var unlocked: String=progress.advance(dt,travel,dx)
	if progress.multiplier!=previous_multiplier:
		GameEvents.multiplier_changed.emit(progress.multiplier,previous_multiplier)
	if progress.fever>0.0 and previous_fever<=0.0:
		GameEvents.fever_started.emit(progress.fever)
	if unlocked!="":
		notify(unlocked)
		audio.play_fx("perk")
	if not lan.running and heat_level>0:
		heat_pot+=dx*0.8*progress.multiplier*progress.score_multiplier*(0.5*float(heat_level))
	if not contract_medal_awarded and travel>=float(contract.medal_distance):
		contract_medal_awarded=true
		run_gold_payout=int(contract.medal_payout)
		Storage.add_gold_medal(run_gold_payout)
		notify("GOLD MEDAL / +%d PAYOUT" % run_gold_payout)
		audio.play_fx("perk")
	hud.advance(dt,travel)
	var was_airborne := jump>0
	jump=maxf(0,jump-dt)
	var slam_down := Controls.slam()
	var slam_triggered := slam_down and not slam_pressed
	slam_pressed=slam_down
	if slam_triggered and jump>0.05 and not slam_used:
		jump=0.0
		slam_used=true
		car.position.y=0.0
		apex_slowmo_active=false
		juice.set_apex_slowmo(false)
		_perform_shockwave_slam()
	else:
		car.position.y=sin(jump/0.95*PI)*1.85
		if jump>0 and not trick_done and Controls.pressed(settings,"trick"):
			trick_done=true
		if jump>0 and trick_done:
			trick_rotation=TAU*(1-jump/0.95)
			car.rotation.z+=trick_rotation
	var jump_phase: float=(1.0-jump/0.95) if jump>0.0 else 0.0
	var apex_now: bool=jump>0.0 and jump_phase>0.34 and jump_phase<0.66
	if apex_now!=apex_slowmo_active:
		apex_slowmo_active=apex_now
		juice.set_apex_slowmo(apex_now)
	if was_airborne and jump<=0.0:
		if apex_slowmo_active:
			apex_slowmo_active=false
			juice.set_apex_slowmo(false)
		if trick_done:
			progress.bonus(250,18)
			notify("AIR TRICK +250")
			audio.play_fx("perk")
		trick_done=false
		trick_rotation=0
	# Active reload meter at 0/5.
	reload_fail_cooldown=maxf(0.0,reload_fail_cooldown-dt)
	if progress.fever<=0.0 and ammo<=0 and not reload_active and not rail_beam_ready and reload_fail_cooldown<=0.0:
		_start_active_reload()
	if reload_active:
		if ammo>0 or progress.fever>0.0:
			reload_active=false
		else:
			reload_cursor+=reload_direction*reload_speed*dt
			if reload_cursor>=1.0:
				reload_cursor=1.0
				reload_direction=-1.0
			elif reload_cursor<=0.0:
				reload_cursor=0.0
				reload_direction=1.0
	var reserved_gate_distance: float=INF
	if not lan.running:
		if heat_gate.active:
			reserved_gate_distance=travel-dx-heat_gate.gate.position.z
		elif not (settings.boss_enabled and boss.active):
			reserved_gate_distance=maxf(travel,heat_gate.next_gate_distance)-HeatGate.SPAWN_Z
	wave_director.advance(dx,travel,progress,trails,lan_rng if lan.running else rng,spawn,notify,lan.running,reserved_gate_distance)
	if not lan.running:
		var gate_event:=heat_gate.advance(dt,dx,travel,car.position.x,not (settings.boss_enabled and boss.active) and _heat_gate_clear())
		if gate_event=="spawn":
			notify("HEAT GATE / LEFT BANK · RIGHT PUSH")
		elif gate_event!="":
			_resolve_heat_gate(gate_event)
	if settings.boss_enabled:
		var boss_event:=boss.update_boss(dt,dx,travel,car.position.x,boost>0,_boss_spawn_mine)
		if boss_event=="defeat":
			_on_boss_defeated()
		elif boss_event=="bump":
			camera_rig.add_trauma(0.35)
			notify("INTERCEPTOR RAM / BOOST TO SMASH")
		elif boss_event=="escaped":
			notify("INTERCEPTOR ESCAPED")
	elif boss.active:
		boss.reset()
	var fire_down := Controls.pressed(settings,"fire")
	if fire_down and not fire_pressed:
		if ammo<=0 and progress.fever<=0.0 and reload_active:
			if reload_fail_cooldown<=0.0:
				_attempt_active_reload()
		elif shot_cooldown<=0.0 and rail_beam_ready and ammo>0:
			ammo-=1
			rail_beam_ready=false
			shot_cooldown=0.42
			_fire_rail_beam()
		elif (ammo>0 or progress.fever>0) and rounds.size()+(2 if progress.unlocked>=4 else 1)<=6 and shot_cooldown<=0.0:
			if progress.fever<=0.0: ammo-=1
			shot_cooldown=0.45 if progress.fever>0 else 0.15
			fire_volley()
			audio.play_fx("shot")
		elif ammo==0 and progress.fever<=0.0:
			audio.play_fx("empty")
	fire_pressed=fire_down
	for s in range(rounds.size()-1,-1,-1):
		var shot := rounds[s]
		var tracer: Node3D=shot.node
		var old_z:=tracer.position.z
		var old_x:=tracer.position.x
		tracer.position.z-=78*dt
		var traveled: float=shot.origin.z-tracer.position.z
		var lane_progress:=smoothstep(0.0,8.0,traveled)
		tracer.position.x=lerpf(shot.origin.x,shot.target_x,lane_progress)
		tracer.position.y=lerpf(shot.origin.y,0.70,lane_progress)
		tracer.rotation.y=atan2(old_x-tracer.position.x,78.0*dt)
		var trail:=tracer.get_node_or_null("Trail") as Node3D
		if trail:
			var length:=minf(traveled,shot.trail_length)
			trail.visible=length>0.02
			trail.position.z=length*0.5
			trail.scale.y=length/maxf(0.001,shot.trail_length)*shot.trail_scale
		shot.age+=dt
		if boss.active and absf(tracer.position.x-boss.boss_node.position.x)<1.25 and boss.boss_node.position.z<=old_z+dx and boss.boss_node.position.z>=tracer.position.z-0.8:
			particles.burst(boss.boss_node.position+Vector3(0,0.75,0.4),Color("#ff7fa8"),20,1.1)
			audio.play_fx("smash",1.15)
			if boss.damage(1,"weakspot"):
				_on_boss_defeated()
			tracer.queue_free()
			rounds.remove_at(s)
			continue
		var hit: Dictionary={}
		for item in objects:
			if Collision.is_hazard(item.kind) and item.node.position.z<=old_z and item.node.position.z+dx>=tracer.position.z:
				var hit_fraction:=clampf((old_z-item.node.position.z)/(78.0*dt+dx),0,1)
				var impact_x:=lerpf(old_x,tracer.position.x,hit_fraction)
				if absf(item.node.position.x-impact_x)>=Collision.projectile_width(item.kind): continue
				if hit.is_empty() or item.node.position.z>hit.node.position.z: hit=item
		if not hit.is_empty():
			particles.burst(hit.node.position+Vector3(0,0.65,0),Color("#ffb34e"),22)
			if hit.kind=="cargo":
				stunt_pool.burst_debris(hit.node.position,Color("#c78b4d"),6)
			elif hit.kind=="tire":
				stunt_pool.burst_debris(hit.node.position,Color("#85858b"),5)
			_release_object_node(hit)
			objects.erase(hit)
			var smash_points: int=Collision.HAZARDS[hit.kind].smash
			progress.bonus(smash_points,24)
			notify("SMASH +%d" % (smash_points*progress.multiplier))
			audio.play_fx("smash")
			GameEvents.obstacle_smashed.emit(hit.kind,hit.node.position,smash_points,"shot")
			if lan.running: lan.shoot(clampi(roundi(tracer.position.x/2.35)+1,0,2))
		if not hit.is_empty() or shot.age>=1.8:
			tracer.queue_free()
			rounds.remove_at(s)
	for i in range(objects.size()-1,-1,-1):
		var item:=objects[i]
		var n: Node3D=item.node
		n.position.z+=dx
		if n is PickupFinish:
			n.advance(dt)
		elif n is RollingTire:
			n.advance(dt)
		if item.kind=="coin":
			if (boost>0 or progress.magnet>0) and n.position.z>-15 and n.position.z<2 and abs(n.position.x-car.position.x)<2.65:
				n.position.x=lerpf(n.position.x,car.position.x,1-exp(-8*dt))
		if Collision.is_hazard(item.kind) and n.position.z>-12 and n.position.z<-2 and abs(n.position.x-car.position.x)<Collision.contact_width(item.kind)+0.18:
			item.threat=true
		if abs(n.position.z)<1.3 and abs(n.position.x-car.position.x)<Collision.contact_width(item.kind):
			match item.kind:
				"barrier","cone","roadblock","cone_pair","left","right","mine","cargo","tire":
					if item.kind in ["cone","cone_pair","cargo"] and boost>0 and progress.unlocked>=3:
						var smash_bonus: int=Collision.HAZARDS[item.kind].smash if item.kind=="cargo" else 15
						progress.bonus(smash_bonus,24)
						if item.kind=="cargo":
							stunt_pool.burst_debris(n.position,Color("#c78b4d"),6)
						particles.burst(n.position+Vector3(0,0.55,0),Color("#ffb34e"),20)
						notify("OVERCHARGE SMASH")
						audio.play_fx("smash")
						GameEvents.obstacle_smashed.emit(item.kind,n.position,smash_bonus,"boost")
					elif jump<0.1 and progress.shield>0:
						progress.shield-=1
						particles.burst(car.position+Vector3(0,0.7,-0.6),Color("#61f6f5"),26)
						feedback.flash(0.24)
						notify("SHIELD BLOCK")
						audio.play_fx("shield")
					elif jump<0.1 and lan.running and respawn<=0:
						respawn=2.0
						lan.wipeout()
						notify("RECOVERING")
						audio.play_fx("crash")
					elif jump<0.1 and not lan.running:
						playing=false
						if heat_level>0 and heat_pot>0.0:
							heat_lost+=int(round(heat_pot))
						heat_level=0
						heat_pot=0.0
						GameEvents.heat_changed.emit(0,0.0)
						if daily_active:
							_finish_daily_run()
						elif int(progress.points)>best:
							best=int(progress.points)
							save_best()
						objectives.flush()
						ghost.end_run(progress.points)
						audio.play_fx("crash")
						particles.burst(car.position+Vector3(0,0.7,-0.6),Color("#ff7447"),42,1.3)
						feedback.flash(1.0)
						for f in flames: f.hide()
						wipeout_pending=true
						finish_wipeout.call_deferred()
						return
				"ramp":
					jump=0.95
					slam_used=false
					trick_done=false
					progress.bonus(150,18)
					notify("RAMP JUMP / S SLAM / Q TRICK")
					audio.play_fx("jump")
					GameEvents.ramp_launched.emit(n.position)
				"coin":
					var coin_mult_before: int=progress.multiplier
					progress.coin()
					GameEvents.coin_collected.emit(1)
					if progress.multiplier!=coin_mult_before:
						GameEvents.multiplier_changed.emit(progress.multiplier,coin_mult_before)
					if lan.running:
						add_momentum(0.055)
						if race_fever>0: progress.bonus(5)
					if progress.multiplier>coin_mult_before: audio.play_fx("perk")
					particles.burst(n.position+Vector3(0,0.85,0),Color("#ffe372"),6,0.45)
					resolve_trail(item.trail,true)
					audio.play_fx("coin",1.0+minf(progress.streak*0.025,0.7))
				"ammo":
					ammo=mini(5,ammo+2)
					reload_active=false
					progress.heat(6)
					notify("+2 AMMO")
					audio.play_fx("ammo")
				"nitro":
					nitro=mini(3,nitro+1)
					progress.bonus(25,10)
					notify("+1 NITRO")
					audio.play_fx("nitro")
			_release_object_node(item)
			objects.remove_at(i)
		elif item.kind=="coin" and n.position.z>2.3:
			# Only authored coin trails demand a perfect collection. Boss showers and
			# slam-generated rewards use trail -1 and can span all three lanes.
			if trails.has(item.trail):
				var miss_before:int=progress.multiplier
				if progress.miss():
					notify("SHIELD SAVED")
					audio.play_fx("shield")
				elif progress.multiplier!=miss_before:
					GameEvents.multiplier_changed.emit(progress.multiplier,miss_before)
				resolve_trail(item.trail,false)
			_release_object_node(item)
			objects.remove_at(i)
		elif n.position.z>3 and Collision.is_hazard(item.kind) and not item.passed:
			item.passed=true
			progress.bonus(Collision.HAZARDS[item.kind].pass)
			if item.threat:
				progress.bonus(Collision.HAZARDS[item.kind].close,20)
				notify("CLOSE CALL")
				GameEvents.close_call.emit(n.position)
				if lan.running: add_momentum(0.12)
				audio.play_fx("close")
		elif item.kind in ["ammo","nitro"] and n.position.z>2.3:
			_release_object_node(item)
			objects.remove_at(i)
		elif n.position.z>5.0:
			_release_object_node(item)
			objects.remove_at(i)
	if not lan.running:
		ghost.record_frame(dt,run_time,car.position.x/2.35,car.position.y,boost>0)
		if settings.ghost_enabled:
			ghost.update_ghost(run_time)
		else:
			ghost.hide_ghost()
	else:
		ghost.hide_ghost()
	hud.refresh(progress,travel,nitro,ammo,speed,boost,boost_cooldown,rail_beam_ready)
	hud.set_reload(reload_active,reload_cursor,reload_sweet_min,reload_sweet_max)
	hud.set_heat(heat_level,heat_pot)
	if not camera_rig.active:
		camera_rig.begin_race()
	var min_speed:=float(difficulty_preset.start_speed)
	var max_base:=float(difficulty_preset.max_speed)
	camera_rig.update_rig(dt,car.position.x,velocity,boost>0,progress.multiplier,speed,min_speed,max_base,settings.screen_shake)
	var speed_ratio:=clampf((speed-min_speed)/maxf(max_base-min_speed,0.001),0.0,1.0)
	juice.advance_visual(dt,speed_ratio,boost>0,true)

func _resolve_heat_gate(choice: String) -> void:
	match choice:
		"push":
			heat_level=mini(3,heat_level+1)
			notify("HEAT UP x%d / PUSH" % heat_level)
			audio.play_fx("perk")
			GameEvents.heat_gate_resolved.emit("push",0.0)
		"bank":
			var banked:=int(round(heat_pot))
			if banked>0:
				progress.points+=heat_pot
				notify("BANKED +%d / HEAT CLEAR" % banked)
				audio.play_fx("coin")
			else:
				notify("HEAT CLEAR")
			heat_level=0
			heat_pot=0.0
			GameEvents.heat_gate_resolved.emit("bank",float(banked))
		_:
			if heat_level>0:
				notify("HEAT KEPT x%d" % heat_level)
			else:
				notify("HEAT GATE / NO CHANGE")
			GameEvents.heat_gate_resolved.emit("keep",heat_pot)
	GameEvents.heat_changed.emit(heat_level,heat_pot)

func _on_objective_completed(title: String, reward: int) -> void:
	notify("CONTRACT COMPLETE / %s (+%d GOLD)" % [title,reward])
	audio.play_fx("perk")
	if menus:
		menus.refresh_settings()

func _finish_daily_run() -> void:
	if not daily_active or daily_recorded or daily_date=="":
		return
	daily_recorded=true
	if travel<5.0:
		return
	daily_result=Daily.record_result(daily_date,int(progress.points))
	if menus:
		menus.refresh_settings()

func _contract_changed(contract_id: String) -> void:
	if playing or paused or wipeout_pending:
		return
	contract=Contract.preset(contract_id)
	GameEvents.contract_changed.emit(contract.id)

func _cosmetics_changed(_kind: String) -> void:
	CarCosmetics.apply(car,geometry,int(settings.paint),int(settings.exhaust_color),int(settings.turret_style),boss_wins,true,Storage.load_gold_medals())
	applied_paint=int(settings.paint)

func _boss_spawn_mine(lane: int, z: float) -> void:
	if heat_gate.active and absf(heat_gate.gate.position.z-z)<wave_director.choice_clearance(travel):
		return
	var occupied: Dictionary={}
	for item in objects:
		if Collision.is_hazard(item.kind) and absf(item.node.position.z-z)<6.0:
			occupied[clampi(roundi(item.node.position.x/2.35)+1,0,2)]=true
	if occupied.has(lane) or occupied.size()>=2:
		return
	spawn("mine",lane,z)

func _heat_gate_clear() -> bool:
	if heat_gate.active or travel<heat_gate.next_gate_distance:
		return true
	var clearance: float=wave_director.choice_clearance(travel-HeatGate.SPAWN_Z)
	for item in objects:
		if absf(item.node.position.z-HeatGate.SPAWN_Z)>clearance:
			continue
		if Collision.is_hazard(item.kind) or item.kind in ["ramp","coin"]:
			return false
	return true

func _on_boss_defeated() -> void:
	var pos: Vector3=boss.defeat_position
	boss.active=false
	boss.boss_node.visible=false
	boss.next_boss_distance=float((floori((travel+1.0)/500.0)+1)*500)
	GameEvents.boss_defeated.emit(RivalBoss.BOSS_NAME,pos)
	particles.burst(pos,Color("#ffd35c"),54,1.6)
	particles.burst(pos,Color("#ff6f9f"),34,1.35)
	stunt_pool.burst_debris(pos,Color("#ff6f9f"),12)
	for lane in range(3):
		for k in range(3):
			spawn("coin",lane,-9.0-float(k)*3.6-float(lane)*0.8)
	progress.bonus(1000,60)
	boss_wins=Storage.add_boss_win()
	if menus:
		menus.set_boss_wins(boss_wins)
	notify("THE INTERCEPTOR DEFEATED / SHOWER +1000")
	audio.play_fx("perk")
	audio.play_fx("smash")

func _start_active_reload() -> void:
	reload_active=true
	reload_cursor=0.0
	reload_direction=1.0
	reload_speed=rng.randf_range(1.05,1.35)
	reload_sweet_min=rng.randf_range(0.28,0.48)
	reload_sweet_max=reload_sweet_min+rng.randf_range(0.20,0.28)

func _attempt_active_reload() -> void:
	var in_sweet:=reload_cursor>=reload_sweet_min and reload_cursor<=reload_sweet_max
	if in_sweet:
		var center: float=(reload_sweet_min+reload_sweet_max)*0.5
		var quality: float=1.0-clampf(absf(reload_cursor-center)/maxf((reload_sweet_max-reload_sweet_min)*0.5,0.001),0.0,1.0)
		ammo=5
		reload_active=false
		rail_beam_ready=true
		shot_cooldown=0.0
		progress.bonus(50,12)
		notify("RAIL BEAM READY")
		audio.play_fx("perk")
		GameEvents.active_reload_result.emit(true,quality)
	else:
		reload_fail_cooldown=0.32
		audio.play_fx("empty")
		notify("RELOAD MISSED")
		GameEvents.active_reload_result.emit(false,0.0)

func _perform_shockwave_slam() -> void:
	var converted: Array=[]
	var destroyed:=0
	for index in range(objects.size()-1,-1,-1):
		var item: Dictionary=objects[index]
		if not Collision.is_hazard(item.kind):
			continue
		var node: Node3D=item.node
		var offset_x: float=node.position.x-car.position.x
		var offset_z: float=node.position.z
		if Vector2(offset_x,offset_z).length()>15.0:
			continue
		var world_pos:=node.position
		var kind: String=item.kind
		var lane:=clampi(roundi(node.position.x/2.35)+1,0,2)
		objects.remove_at(index)
		_release_object_node(item)
		destroyed+=1
		var smash_value: int=Collision.HAZARDS[kind].smash
		progress.bonus(smash_value,24)
		particles.burst(world_pos+Vector3(0,0.55,0),Color("#55f7ea"),18)
		stunt_pool.burst_debris(world_pos,Color("#55f7ea"),6)
		GameEvents.obstacle_smashed.emit(kind,world_pos,smash_value,"shockwave")
		converted.append([lane,world_pos.z])
	for spec in converted:
		for k in range(2):
			spawn("coin",int(spec[0]),float(spec[1])-float(k)*2.2)
	stunt_pool.trigger_shockwave(car.position)
	GameEvents.shockwave_slam.emit(car.position)
	if destroyed>0:
		notify("SHOCKWAVE SLAM / %d SMASHED" % destroyed)
	else:
		notify("SHOCKWAVE SLAM")

func _fire_rail_beam() -> void:
	var lane:=clampi(roundi(car.position.x/2.35)+1,0,2)
	var lane_x: float=float(LANES[lane])
	stunt_pool.fire_rail_beam(lane_x)
	GameEvents.rail_beam_fired.emit(lane)
	if boss.active and absf(boss.boss_node.position.x-lane_x)<1.6 and boss.boss_node.position.z<-1.0 and boss.boss_node.position.z>-150.0:
		particles.burst(boss.boss_node.position+Vector3(0,0.75,0.4),Color("#8afcf5"),30,1.25)
		if boss.damage(2,"rail_beam"):
			_on_boss_defeated()
	audio.play_fx("shot",0.75)
	audio.play_fx("perk",1.1)
	var count:=0
	for index in range(objects.size()-1,-1,-1):
		var item: Dictionary=objects[index]
		if not Collision.is_hazard(item.kind):
			continue
		var node: Node3D=item.node
		if node.position.z>-1.0 or node.position.z<-150.0:
			continue
		if absf(node.position.x-lane_x)>1.65:
			continue
		var world_pos:=node.position
		var kind: String=item.kind
		var smash_value: int=Collision.HAZARDS[kind].smash*4
		objects.remove_at(index)
		_release_object_node(item)
		count+=1
		progress.bonus(smash_value,30)
		particles.burst(world_pos+Vector3(0,0.6,0),Color("#8afcf5"),26,1.15)
		stunt_pool.burst_debris(world_pos,Color("#8afcf5"),8)
		GameEvents.obstacle_smashed.emit(kind,world_pos,smash_value,"rail_beam")
	if count>0:
		notify("RAIL BEAM / %d VAPORIZED" % count)
	else:
		notify("RAIL BEAM")

func show_menu(heading: String, detail: String, action: String) -> void:
	menus.show_menu(heading,detail,action)
	if lan_button: lan_button.visible=heading=="SCATTERSHIFT"
	if not playing: speed_lines.hide()

func _start_or_resume() -> void:
	if wipeout_pending: return
	if paused:
		paused=false
		menus.hide_menu()
	else:
		reset()

func _unhandled_input(event: InputEvent) -> void:
	if event is InputEventKey and event.pressed and not event.echo:
		if event.keycode==KEY_F11:
			toggle_fullscreen()
		elif event.keycode==KEY_M:
			toggle_mute()
		elif event.keycode==KEY_ENTER and not wipeout_pending and (not playing or paused) and menus.current_page=="home" and not lan_ui.visible:
			_start_or_resume()
		elif event.keycode==KEY_ESCAPE and lan_ui.visible and not lan.running:
			return_to_title()
		elif event.keycode==KEY_ESCAPE and menus.screen.visible and menus.current_page!="home":
			menus.back()
		elif event.keycode==KEY_ESCAPE and playing:
			toggle_pause()
		elif wide_active and (event.keycode==KEY_1 or event.keycode==KEY_2 or event.keycode==KEY_3):
			var wanted: String="cruise" if event.keycode==KEY_1 else ("bounty" if event.keycode==KEY_2 else "gauntlet")
			if wide_runner.select_style(wanted):
				wide_style_id=wanted
				settings.set_race_style(wanted)
				settings.save_settings()
				menus.refresh_settings()
				if not paused:
					reset()
					notify("WIDE STYLE // %s" % wide_runner.style_wins())

func fire_volley() -> void:
	var lane_index:=clampi(roundi(car.position.x/2.35)+1,0,2)
	if progress.unlocked<4:
		launch_shot(LANES[lane_index],"MuzzleCenter")
		return
	var adjacent:=1 if lane_index!=1 else (2 if velocity>0 else 0)
	launch_shot(LANES[mini(lane_index,adjacent)],"MuzzleLeft")
	launch_shot(LANES[maxi(lane_index,adjacent)],"MuzzleRight")

func launch_shot(x: float, muzzle_name: String="MuzzleCenter") -> void:
	var shot:=projectile_scene.instantiate() as Node3D
	add_child(shot)
	var muzzle:=car.get_node_or_null(muzzle_name) as Marker3D
	var origin:=muzzle.global_position if muzzle else car.to_global(Vector3(0,0.54,-1.86))
	shot.global_position=origin
	var trail:=shot.get_node_or_null("Trail") as Node3D
	var trail_length:=2.5
	var trail_scale:=1.0
	if trail:
		trail_length=maxf(0.01,absf(trail.position.z)*2.0)
		trail_scale=trail.scale.y
		trail.hide()
	if muzzle and muzzle.has_method("ignite"): muzzle.ignite()
	rounds.append({"node":shot,"age":0.0,"origin":origin,"target_x":x,"trail_length":trail_length,"trail_scale":trail_scale})

func resolve_trail(id: int, collected: bool) -> void:
	if not trails.has(id): return
	var trail: Dictionary=trails[id]
	trail.remaining-=1
	if not collected: trail.missed=true
	if trail.remaining==0:
		if not trail.missed:
			progress.perfect_trail()
			notify("PERFECT TRAIL / SHIELD")
			audio.play_fx("perk")
		var encounter_result: Dictionary=wave_director.resolve_encounter(int(trail.get("encounter",0)),not trail.missed)
		if not encounter_result.is_empty():
			var bonus: int=int(encounter_result.bonus)
			var awarded:=roundi(bonus*progress.multiplier*float(progress.score_multiplier))
			progress.bonus(bonus,12)
			notify("%s CLEAR / +%d" % [encounter_result.label,awarded])
		trails.erase(id)

func notify(message: String) -> void:
	hud.notify(message)
	if "SMASH" in message or "CLOSE CALL" in message:
		shake=0.18
		if camera_rig:
			camera_rig.add_trauma(0.18)

func save_best() -> void:
	Storage.save_best(best,active_difficulty)

func _style_changed(style: String) -> void:
	wide_style_id=style
	if wide_runner!=null:
		wide_runner.select_style(style)

func _difficulty_changed(difficulty_id: String) -> void:
	if playing or paused or wipeout_pending:
		return
	active_difficulty=Difficulty.resolve(difficulty_id)
	difficulty_preset=Difficulty.preset(active_difficulty)
	best=Storage.load_best(active_difficulty)
	menus.set_title_best(best,active_difficulty)

func apply_settings() -> void:
	audio.apply_volumes(settings.music_volume,settings.sfx_volume,settings.muted)
	get_viewport().msaa_3d=Viewport.MSAA_4X if settings.antialias else Viewport.MSAA_DISABLED
	if applied_paint!=settings.paint:
		CarCosmetics.apply(car,geometry,int(settings.paint),int(settings.exhaust_color),int(settings.turret_style),boss_wins,true,Storage.load_gold_medals())
		applied_paint=settings.paint
	if not settings.ghost_enabled:
		ghost.hide_ghost()
	if not settings.boss_enabled and boss.active:
		boss.reset()
	hud.update_settings(settings)

func _apply_window_mode() -> void:
	if DisplayServer.get_name()=="headless":
		return
	var mode := DisplayServer.WINDOW_MODE_FULLSCREEN if settings.fullscreen else DisplayServer.WINDOW_MODE_WINDOWED
	if DisplayServer.window_get_mode()!=mode:
		DisplayServer.window_set_mode(mode)

func return_to_title() -> void:
	if not lan.running:
		objectives.flush()
	if daily_active and playing and not lan.running:
		_finish_daily_run()
	if ghost.recording_active and not lan.running:
		ghost.end_run(progress.points)
	ghost.hide_ghost()
	lan.close()
	for rival in remote_cars.values(): rival.queue_free()
	remote_cars.clear()
	lan_ui.hide()
	active_difficulty=Difficulty.resolve(settings.difficulty)
	difficulty_preset=Difficulty.preset(active_difficulty)
	best=Storage.load_best(active_difficulty)
	reset()
	wide_active=false
	if wide_runner!=null:
		wide_runner.prepare_title(self)
		_set_wide_visibility(true)
	else:
		_set_wide_visibility(false)
	playing=false
	audio.set_engine(0,false)
	car.position.z=Backdrop.TITLE_CAR_Z
	car_shadow.position.z=car.position.z
	_sync_player_marker(0.0)
	Backdrop.title_view(camera)
	camera_rig.reset_state()
	juice.reset_fx()
	music.stop_race()
	day_cycle.show_title()
	if menus:
		menus.set_boss_wins(boss_wins)
	CarCosmetics.apply(car,geometry,int(settings.paint),int(settings.exhaust_color),int(settings.turret_style),boss_wins,true,Storage.load_gold_medals())
	hud.hide()
	menus.refresh_settings()
	show_menu("SCATTERSHIFT","%d POINTS" % best,"PLAY")
func toggle_pause() -> void:
	if not playing: return
	if lan.running:
		notify("LAN RACE CANNOT PAUSE")
		return
	paused=not paused
	music.set_paused(paused)
	if paused:
		show_menu("PAUSED","%s  •  Take a breath" % Difficulty.label(active_difficulty),"RESUME")
	else:
		menus.hide_menu()
func finish_wipeout() -> void:
	music.stop_race()
	await get_tree().create_timer(0.32).timeout
	if not wipeout_pending: return
	wipeout_pending=false
	var wipeout_detail: String
	if daily_active and not daily_result.is_empty():
		wipeout_detail="DAILY %s  •  STREAK %d  •  BEST %d  •  %d pts / %.0f m  •  +%d GOLD%s" % [
			daily_date,int(daily_result.get("streak",1)),int(daily_result.get("best_score",0)),
			int(progress.points),travel,int(daily_result.get("payout",0)),
			"  •  NEW DAILY BEST" if bool(daily_result.get("new_best",false)) else "",
		]
	else:
		wipeout_detail="%s  •  %s  •  %d points / %.0f m / Best %d" % [Difficulty.label(active_difficulty),Contract.caption(contract.id),int(progress.points),travel,best]
	if heat_lost>0:
		wipeout_detail+="  •  HEAT LOST %d" % heat_lost
	show_menu("WIPEOUT",wipeout_detail,"RUN IT BACK")
func toggle_fullscreen() -> void:
	var fullscreen: bool=settings.fullscreen
	if DisplayServer.get_name()!="headless":
		fullscreen=DisplayServer.window_get_mode() in [DisplayServer.WINDOW_MODE_FULLSCREEN,DisplayServer.WINDOW_MODE_EXCLUSIVE_FULLSCREEN]
	_set_fullscreen(not fullscreen)

func _set_fullscreen(enabled: bool) -> void:
	settings.fullscreen=enabled
	_apply_window_mode()
	menus.changed()

func toggle_mute() -> void:
	settings.muted=not settings.muted
	menus.changed()
func try_boost() -> bool:
	if not playing or paused or boost>0 or boost_cooldown>0 or nitro<=0: return false
	nitro-=1
	boost=3.0
	boost_cooldown=3.9
	progress.heat(8)
	audio.play_fx("boost")
	feedback.kick_boost()
	notify("BOOSTING")
	return true

func setup_lan() -> void:
	add_child(lan)
	lan_ui.session=lan
	add_child(lan_ui)
	lan_button=menus.home.get_node("DailyRow/Lan")
	lan_button.pressed.connect(func():
		menus.hide_menu()
		lan_ui.lobby_view())
	lan_ui.back_requested.connect(return_to_title)
	lan.countdown_started.connect(func(): lan_ui.countdown_view())
	lan.race_started.connect(func(seed_value, _format):
		lan_rng.seed=seed_value
		for rival in remote_cars.values(): rival.queue_free()
		remote_cars.clear()
		reset(lan.difficulty)
		lan_ui.race_view())
	lan.finished.connect(func(results):
		playing=false
		audio.stop_all()
		music.stop_race()
		juice.reset_fx()
		for rival in remote_cars.values(): rival.hide()
		lan_ui.results(results))
	lan.lost_connection.connect(func():
		playing=false
		audio.stop_all()
		music.stop_race()
		juice.reset_fx()
		for rival in remote_cars.values(): rival.hide()
		lan_ui.lobby_view()
		lan_ui.status.text="Connection lost")
	lan.sabotage_received.connect(func(lane):
		var match_id: int=lan.round_id
		notify("LAN SABOTAGE / LANE %d"%(lane+1))
		lan_ui.warn_lane(lane)
		await get_tree().create_timer(0.85).timeout
		if lan.running and lan.round_id==match_id: spawn_sabotage(lane))

func update_lan(dt: float) -> void:
	lan.update_local({"distance":travel,"score":int(progress.points),"x":car.position.x,"boost":boost>0,"shield":progress.shield,"momentum":momentum},dt)
	if not lan.running: return
	if playing: competitive_perks(dt)
	lan_ui.update_race()
	var own:=multiplayer.get_unique_id()
	for id in remote_cars.keys():
		if not lan.racers.has(id):
			remote_cars[id].queue_free()
			remote_cars.erase(id)
	var nearby:Array=lan.racers.keys().filter(func(id): return id!=own and not lan.racers[id].eliminated and absf(lan.racers[id].distance-travel)<=25.0)
	nearby.sort_custom(func(a,b): return absf(lan.racers[a].distance-travel)<absf(lan.racers[b].distance-travel))
	if nearby.size()>2: nearby.resize(2)
	for id in lan.racers:
		if id==own: continue
		var racer:Dictionary=lan.racers[id]
		var difference:float=racer.distance-travel
		if not remote_cars.has(id):
			var rival:=model_library.instantiate("car")
			add_child(rival)
			Appearance.apply(rival,id%5)
			var badge:=Label3D.new()
			badge.name="DistanceLabel"
			badge.position.y=1.75
			badge.billboard=BaseMaterial3D.BILLBOARD_ENABLED
			badge.font_size=34
			badge.outline_size=9
			badge.pixel_size=0.013
			rival.add_child(badge)
			remote_cars[id]=rival
		var rival:Node3D=remote_cars[id]
		rival.visible=id in nearby
		if rival.visible: rival.get_node("DistanceLabel").text="%s  %+dm"%[racer.name,roundi(difference)]
		rival.position=rival.position.lerp(Vector3(racer.x,0,-difference),minf(1,dt*12))
	var own_state:Dictionary=lan.racers.get(own,{})
	if own_state.get("eliminated",false):
		playing=false
		lan_ui.standings.text+="\nELIMINATED — SPECTATING"
func add_momentum(amount: float) -> void:
	if fever_cooldown<=0 and race_fever<=0:
		momentum=minf(1,momentum+amount)

func competitive_perks(dt: float) -> void:
	slingshot=maxf(0,slingshot-dt)
	race_fever=maxf(0,race_fever-dt)
	fever_cooldown=maxf(0,fever_cooldown-dt)
	if momentum>=1 and race_fever<=0 and fever_cooldown<=0:
		momentum=0
		race_fever=5
		fever_cooldown=15
		notify("PACK FEVER")
	if race_fever>0: progress.fever=maxf(progress.fever,race_fever)
	var current_lane:=clampi(roundi(car.position.x/2.35)+1,0,2)
	var drafting:=false
	var own:=multiplayer.get_unique_id()
	for id in lan.racers:
		if id==own: continue
		var racer:Dictionary=lan.racers[id]
		var gap:float=racer.distance-travel
		if not racer.eliminated and gap>=5 and gap<=22 and absf(racer.x-car.position.x)<0.72:
			drafting=true
			break
	if draft_time>=1.2 and current_lane!=draft_lane:
		slingshot=1.2
		notify("SLIPSTREAM +25%")
		draft_time=0
		draft_rewarded=false
	elif drafting:
		draft_lane=current_lane
		draft_time+=dt
		if draft_time>=1.2: add_momentum(dt*0.10)
		if draft_time>=3.0 and not draft_rewarded:
			draft_rewarded=true
			nitro=mini(3,nitro+1)
			notify("DRAFT +1 NITRO")
	else:
		draft_time=maxf(0,draft_time-dt*2)
		if draft_time==0: draft_rewarded=false
	lan_ui.perk_status.text="DRAFT %d%%  |  FEVER %d%%"%[roundi(minf(1,draft_time/1.2)*100),roundi(momentum*100)]
func spawn_sabotage(lane: int) -> void:
	# Search for an empty row, so the telegraphed hazard never seals all three lanes.
	for z in [-48.0,-57.0,-66.0,-75.0]:
		var occupied:=false
		for item in objects:
			if Collision.is_hazard(item.kind) and absf(item.node.position.z-z)<6.0:
				occupied=true
				break
		if not occupied:
			spawn("cone",lane,z)
			return
