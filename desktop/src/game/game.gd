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
const DayCycle = preload("res://src/render/day_cycle.gd")
@export var highway_billboards: Array[String] = ["COIN RUSH", "X5 MULTIPLIER", "LANE DASH"]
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
var day_cycle = DayCycle.new()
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
	if "--preview" in args or "--benchmark" in args or "--boost-demo" in args: settings.fullscreen="--fullscreen" in args
	audio=ArcadeAudio.new()
	audio.bank=sound_bank
	add_child(audio)
	active_difficulty=Difficulty.resolve(settings.difficulty)
	difficulty_preset=Difficulty.preset(active_difficulty)
	best=Storage.load_best(active_difficulty)
	camera=Backdrop.build(self,geometry,rng,environment_scene)
	road.build(self,geometry,gantry_guides)
	roadside.build(self,geometry,highway_billboards)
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
	add_child(particles)
	add_child(feedback)
	add_child(hud)
	hud.pause_requested.connect(toggle_pause)
	hud.mute_requested.connect(toggle_mute)
	hud.fullscreen_requested.connect(toggle_fullscreen)
	menus.settings=settings
	menus.model_library=model_library
	add_child(menus)
	menus.action_requested.connect(_start_or_resume)
	menus.title_requested.connect(return_to_title)
	menus.settings_changed.connect(apply_settings)
	menus.difficulty_changed.connect(_difficulty_changed)
	setup_lan()
	apply_settings()
	speed_lines.build(self,geometry,rng)
	day_cycle.show_title()
	show_menu("LANE DASH", "%d POINTS" % best, "PLAY")
	if "--smoke" in OS.get_cmdline_user_args():
		Checks.smoke_test.call_deferred(self)
	if "--preview" in OS.get_cmdline_user_args():
		Checks.capture_preview.call_deferred(self)
	if "--benchmark" in OS.get_cmdline_user_args():
		Checks.benchmark.call_deferred(self)
	if "--boost-demo" in args:
		Checks.boost_demo.call_deferred(self)

func spawn(kind: String, lane: int, z: float, trail_id: int = -1) -> void:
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

func reset(difficulty_id: String = "") -> void:
	if difficulty_id!="":
		active_difficulty=Difficulty.resolve(difficulty_id)
	elif lan.running:
		active_difficulty=Difficulty.resolve(lan.difficulty)
	else:
		active_difficulty=Difficulty.resolve(settings.difficulty)
	difficulty_preset=Difficulty.preset(active_difficulty)
	wave_director.set_difficulty(active_difficulty)
	speed=float(difficulty_preset.start_speed)
	respawn=0
	draft_time=0
	draft_rewarded=false
	slingshot=0
	momentum=0
	race_fever=0
	fever_cooldown=0
	for item in objects:
		item.node.queue_free()
	objects.clear()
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
	trails.clear()
	hud.show()
	hud.reset()
	boost_cooldown=0
	shot_cooldown=0
	nitro=0
	ammo=0
	boost=0
	jump=0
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
	playing=true
	paused=false
	wipeout_pending=false
	day_cycle.start_race(lan.running)
	menus.hide_menu()
	for f in flames: f.hide()

func _physics_process(dt: float) -> void:
	feedback.advance(dt,boost>0 and playing and not paused,progress.fever>0 and playing and not paused)
	if not paused: particles.advance(dt,speed if playing else 0.0)
	if menus.home_mode=="title" and not playing and not paused:
		road.advance(14.0*dt,travel+effect_time*14.0)
		roadside.advance(14.0*dt)
		vehicle_motion.advance(14.0*dt,0.0)
		effect_time+=dt
	if wipeout_pending:
		car.rotation.z=lerpf(car.rotation.z,0.23,1-exp(-9*dt))
	if lan.running: update_lan(dt)
	if lan.running: day_cycle.drive_lan(lan.elapsed,dt)
	if paused or not playing:
		audio.set_engine(0,false)
		return
	day_cycle.advance_solo(dt)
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
	speed=minf(float(difficulty_preset.max_speed),float(difficulty_preset.start_speed)+travel*float(difficulty_preset.speed_per_metre))*(1.38 if boost>0 else 1)*(0.58 if respawn>0 else 1.0)*(1.25 if slingshot>0 else 1.0)
	audio.set_engine(speed,true,boost>0,dt)
	var dx:=speed*dt
	vehicle_motion.advance(dx,velocity)
	effect_time+=dt
	speed_lines.advance(boost,dx,speed,dt)
	travel+=dx
	road.advance(dx,travel)
	roadside.advance(dx)
	var unlocked: String=progress.advance(dt,travel,dx)
	if unlocked!="":
		notify(unlocked)
		audio.play_fx("perk")
	hud.advance(dt,travel)
	var was_airborne := jump>0
	jump=maxf(0,jump-dt)
	car.position.y=sin(jump/0.95*PI)*1.85
	if jump>0 and not trick_done and Controls.pressed(settings,"trick"):
		trick_done=true
	if jump>0 and trick_done:
		trick_rotation=TAU*(1-jump/0.95)
		car.rotation.z+=trick_rotation
	if was_airborne and jump<=0:
		if trick_done:
			progress.bonus(250,18)
			notify("AIR TRICK +250")
			audio.play_fx("perk")
		trick_done=false
		trick_rotation=0
	wave_director.advance(dx,travel,progress,trails,lan_rng if lan.running else rng,spawn,notify,lan.running)
	var fire_down := Controls.pressed(settings,"fire")
	if fire_down and not fire_pressed and (ammo>0 or progress.fever>0) and rounds.size()+(2 if progress.unlocked>=4 else 1)<=6 and shot_cooldown<=0:
		if progress.fever<=0: ammo-=1
		shot_cooldown=0.45 if progress.fever>0 else 0.15
		fire_volley()
		audio.play_fx("shot")

	elif fire_down and not fire_pressed and ammo==0 and progress.fever<=0: audio.play_fx("empty")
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
		var hit: Dictionary={}
		for item in objects:
			if Collision.is_hazard(item.kind) and item.node.position.z<=old_z and item.node.position.z+dx>=tracer.position.z:
				var hit_fraction:=clampf((old_z-item.node.position.z)/(78.0*dt+dx),0,1)
				var impact_x:=lerpf(old_x,tracer.position.x,hit_fraction)
				if absf(item.node.position.x-impact_x)>=Collision.projectile_width(item.kind): continue
				if hit.is_empty() or item.node.position.z>hit.node.position.z: hit=item
		if not hit.is_empty():
			particles.burst(hit.node.position+Vector3(0,0.65,0),Color("#ffb34e"),22)
			hit.node.queue_free()
			objects.erase(hit)
			var smash_points: int=Collision.HAZARDS[hit.kind].smash
			progress.bonus(smash_points,24)
			notify("SMASH +%d" % (smash_points*progress.multiplier))
			audio.play_fx("smash")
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
		if item.kind=="coin":
			if (boost>0 or progress.magnet>0) and n.position.z>-15 and n.position.z<2 and abs(n.position.x-car.position.x)<2.65:
				n.position.x=lerpf(n.position.x,car.position.x,1-exp(-8*dt))
		if Collision.is_hazard(item.kind) and n.position.z>-12 and n.position.z<-2 and abs(n.position.x-car.position.x)<Collision.contact_width(item.kind)+0.18:
			item.threat=true
		if abs(n.position.z)<1.3 and abs(n.position.x-car.position.x)<Collision.contact_width(item.kind):
			match item.kind:
				"barrier","cone","roadblock","cone_pair","left","right":
					if item.kind in ["cone","cone_pair"] and boost>0 and progress.unlocked>=3:
						progress.bonus(15,24)
						particles.burst(n.position+Vector3(0,0.55,0),Color("#ffb34e"),20)
						notify("OVERCHARGE SMASH")
						audio.play_fx("smash")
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
						if int(progress.points)>best:
							best=int(progress.points)
							save_best()
						audio.play_fx("crash")
						particles.burst(car.position+Vector3(0,0.7,-0.6),Color("#ff7447"),42,1.3)
						feedback.flash(1.0)
						for f in flames: f.hide()
						wipeout_pending=true
						finish_wipeout.call_deferred()
						return
				"ramp":
					jump=0.95
					trick_done=false
					progress.bonus(150,18)
					notify("RAMP JUMP / Q TO TRICK")
					audio.play_fx("jump")
				"coin":
					var previous_multiplier: int=progress.multiplier
					progress.coin()
					if lan.running:
						add_momentum(0.055)
						if race_fever>0: progress.bonus(5)
					if progress.multiplier>previous_multiplier: audio.play_fx("perk")
					particles.burst(n.position+Vector3(0,0.85,0),Color("#ffe372"),6,0.45)
					resolve_trail(item.trail,true)
					audio.play_fx("coin",1.0+minf(progress.streak*0.025,0.7))
				"ammo":
					ammo=mini(6,ammo+2)
					progress.heat(6)
					notify("+2 AMMO")
					audio.play_fx("ammo")
				"nitro":
					nitro=mini(3,nitro+1)
					progress.bonus(25,10)
					notify("+1 NITRO")
					audio.play_fx("nitro")
			n.queue_free()
			objects.remove_at(i)
		elif item.kind=="coin" and n.position.z>2.3:
			if progress.miss():
				notify("SHIELD SAVED")
				audio.play_fx("shield")
			resolve_trail(item.trail,false)
			n.queue_free()
			objects.remove_at(i)
		elif n.position.z>3 and Collision.is_hazard(item.kind) and not item.passed:
			item.passed=true
			progress.bonus(Collision.HAZARDS[item.kind].pass)
			if item.threat:
				progress.bonus(Collision.HAZARDS[item.kind].close,20)
				notify("CLOSE CALL")
				if lan.running: add_momentum(0.12)
				audio.play_fx("close")
		elif item.kind in ["ammo","nitro"] and n.position.z>2.3:
			n.queue_free()
			objects.remove_at(i)
		elif n.position.z>5.0:
			n.queue_free()
			objects.remove_at(i)
	hud.refresh(progress,travel,nitro,ammo,speed,boost,boost_cooldown)
	camera.fov=lerpf(camera.fov,lerpf(Backdrop.CAMERA_FOV,69.0,speed_lines.intensity),1-exp(-9*dt))
	shake=move_toward(shake,0,dt*0.8)
	camera.position.x=lerpf(camera.position.x,car.position.x*0.30,1-exp(-6*dt))
	camera.position.y=Backdrop.CAMERA_POSITION.y+sin(effect_time*65)*shake*0.10*float(settings.screen_shake)

func show_menu(heading: String, detail: String, action: String) -> void:
	menus.show_menu(heading,detail,action)
	if lan_button: lan_button.visible=heading=="LAN DASH" or heading=="LANE DASH"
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
		trails.erase(id)

func notify(message: String) -> void:
	hud.notify(message)
	if "SMASH" in message or "CLOSE CALL" in message: shake=0.18

func save_best() -> void:
	Storage.save_best(best,active_difficulty)

func _difficulty_changed(difficulty_id: String) -> void:
	if playing or paused or wipeout_pending:
		return
	active_difficulty=Difficulty.resolve(difficulty_id)
	difficulty_preset=Difficulty.preset(active_difficulty)
	best=Storage.load_best(active_difficulty)
	menus.set_title_best(best,active_difficulty)

func apply_settings() -> void:
	audio.set_volume(settings.volume,settings.muted)
	get_viewport().msaa_3d=Viewport.MSAA_4X if settings.antialias else Viewport.MSAA_DISABLED
	if DisplayServer.get_name()!="headless":
		var mode := DisplayServer.WINDOW_MODE_FULLSCREEN if settings.fullscreen else DisplayServer.WINDOW_MODE_WINDOWED
		if DisplayServer.window_get_mode()!=mode: DisplayServer.window_set_mode(mode)
	if applied_paint!=settings.paint:
		Appearance.apply(car,settings.paint)
		applied_paint=settings.paint
	hud.update_settings(settings)

func return_to_title() -> void:
	lan.close()
	for rival in remote_cars.values(): rival.queue_free()
	remote_cars.clear()
	lan_ui.hide()
	active_difficulty=Difficulty.resolve(settings.difficulty)
	difficulty_preset=Difficulty.preset(active_difficulty)
	best=Storage.load_best(active_difficulty)
	reset()
	playing=false
	audio.set_engine(0,false)
	car.position.z=Backdrop.TITLE_CAR_Z
	car_shadow.position.z=car.position.z
	Backdrop.title_view(camera)
	day_cycle.show_title()
	hud.hide()
	menus.refresh_settings()
	show_menu("LANE DASH","%d POINTS" % best,"PLAY")
func toggle_pause() -> void:
	if not playing: return
	if lan.running:
		notify("LAN RACE CANNOT PAUSE")
		return
	paused=not paused
	if paused:
		show_menu("PAUSED","%s  •  Take a breath" % Difficulty.label(active_difficulty),"RESUME")
	else:
		menus.hide_menu()
func finish_wipeout() -> void:
	await get_tree().create_timer(0.32).timeout
	if not wipeout_pending: return
	wipeout_pending=false
	show_menu("WIPEOUT","%s  •  %d points / %.0f m / Best %d" % [Difficulty.label(active_difficulty),int(progress.points),travel,best],"RUN IT BACK")
func toggle_fullscreen() -> void:
	settings.fullscreen=not settings.fullscreen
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
	var button:=Button.new()
	lan_button=button
	button.text="LAN MULTIPLAYER"
	button.custom_minimum_size.y=44
	menus.home.add_child(button)
	menus.home.move_child(button,2)
	button.pressed.connect(func():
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
		for rival in remote_cars.values(): rival.hide()
		lan_ui.results(results))
	lan.lost_connection.connect(func():
		playing=false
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
