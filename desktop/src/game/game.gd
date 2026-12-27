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
@export var roadside_scene: PackedScene = preload("res://scenes/environment/roadside_district.tscn")
const ModelLibrary = preload("res://src/render/models/model_library.gd")
const Appearance = preload("res://src/render/models/car_appearance.gd")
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
const Hud = preload("res://scenes/ui/hud.tscn")
const Menus = preload("res://scenes/ui/menus.tscn")
const Settings = preload("res://src/core/settings.gd")
const Controls = preload("res://src/ui/input.gd")
const Storage = preload("res://src/core/storage.gd")
var geometry = Geometry.new()
var road = Road.new()
var roadside = Roadside.new()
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
var camera: Camera3D
var flames: Array[Node3D] = []
var rng := RandomNumberGenerator.new()

func _ready() -> void:
	rng.randomize()
	settings.load_settings()
	var args := OS.get_cmdline_user_args()
	if "--preview" in args or "--benchmark" in args or "--boost-demo" in args: settings.fullscreen="--fullscreen" in args
	audio=ArcadeAudio.new()
	audio.bank=sound_bank
	add_child(audio)
	best=Storage.load_best()
	camera=Backdrop.build(self,geometry,rng,environment_scene)
	road.build(self,geometry)
	roadside.build(self,roadside_scene)
	car=model_library.instantiate("car")
	add_child(car)
	car.position.z=-9.2
	for mount_name in ["ExhaustLeft","ExhaustRight"]:
		var mount := car.get_node_or_null(mount_name) as Node3D
		if mount: flames.append(mount)
	ground_glow.add_glow(car,Vector2(3.6,5.6),Color(0,0,0,0.84))
	ground_glow.add_glow(car,Vector2(3.0,4.5),Color(0.1,0.75,0.85,0.35),0.035)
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
	apply_settings()
	speed_lines.build(self,geometry,rng)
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
	match kind:
		"coin": ground_glow.add_glow(root,Vector2(1.4,1.4),Color(1,0.65,0.08,0.55))
		"nitro": ground_glow.add_glow(root,Vector2(2.2,2.2),Color(0.08,0.75,1,0.8))
		"ammo": ground_glow.add_glow(root,Vector2(2.0,2.0),Color(1,0.65,0.15,0.65))
		_: ground_glow.add_glow(root,Vector2(2.4,1.6),Color(0,0,0,0.8))
	objects.append({"node":root,"kind":kind,"trail":trail_id,"passed":false,"threat":false})

func reset() -> void:
	for item in objects:
		item.node.queue_free()
	objects.clear()
	for shot in rounds:
		shot.node.queue_free()
	rounds.clear()
	travel=0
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
	playing=true
	paused=false
	wipeout_pending=false
	menus.hide_menu()
	for f in flames: f.hide()

func _physics_process(dt: float) -> void:
	feedback.advance(dt,boost>0 and playing and not paused,progress.fever>0 and playing and not paused)
	if not paused: particles.advance(dt,speed if playing else 0.0)
	if menus.home_mode=="title" and not playing and not paused:
		road.advance(14.0*dt,travel+effect_time*14.0)
		roadside.advance(14.0*dt)
		effect_time+=dt
	if wipeout_pending:
		car.rotation.z=lerpf(car.rotation.z,0.23,1-exp(-9*dt))
	if paused or not playing:
		audio.set_engine(0,false)
		return
	var steer := Controls.steering(settings)
	velocity=lerpf(velocity,steer*8.2,1-exp(-13*dt))
	car.position.x=clampf(car.position.x+velocity*dt,-2.85,2.85)
	car.rotation.z=clampf(-velocity*0.032,-0.26,0.26)
	car.rotation.y=clampf(-velocity*0.02,-0.16,0.16)
	var boost_down := Controls.pressed(settings,"boost")
	boost_cooldown=maxf(0,boost_cooldown-dt)
	shot_cooldown=maxf(0,shot_cooldown-dt)
	if boost_down and not boost_pressed: try_boost()
	boost_pressed=boost_down
	boost=maxf(0,boost-dt)
	for f in flames:
		f.visible=boost>0
		f.scale.z=1.05+sin(travel*3)*0.13
	speed=minf(47,26+travel*0.012)*(1.38 if boost>0 else 1)
	audio.set_engine(speed,true,boost>0,dt)
	var dx:=speed*dt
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
	wave_director.advance(dx,travel,progress,trails,rng,spawn,notify)
	var fire_down := Controls.pressed(settings,"fire")
	if fire_down and not fire_pressed and (ammo>0 or progress.fever>0) and rounds.size()<3 and shot_cooldown<=0:
		if progress.fever<=0: ammo-=1
		shot_cooldown=0.45 if progress.fever>0 else 0.15
		var lane_index:=clampi(roundi(car.position.x/2.35)+1,0,2)
		launch_shot(LANES[lane_index])
		if progress.unlocked>=4 and rounds.size()<3:
			launch_shot(LANES[1 if lane_index!=1 else (2 if velocity>0 else 0)])
		audio.play_fx("shot")
	elif fire_down and not fire_pressed and ammo==0 and progress.fever<=0: audio.play_fx("empty")
	fire_pressed=fire_down
	for s in range(rounds.size()-1,-1,-1):
		var shot := rounds[s]
		var tracer: Node3D=shot.node
		var old_z:=tracer.position.z
		tracer.position.z-=78*dt
		shot.age+=dt
		var hit: Dictionary={}
		for item in objects:
			if Collision.is_hazard(item.kind) and abs(item.node.position.x-tracer.position.x)<Collision.projectile_width(item.kind) and item.node.position.z<=old_z and item.node.position.z+dx>=tracer.position.z:
				if hit.is_empty() or item.node.position.z>hit.node.position.z: hit=item
		if not hit.is_empty():
			particles.burst(hit.node.position+Vector3(0,0.65,0),Color("#ffb34e"),22)
			hit.node.queue_free()
			objects.erase(hit)
			var smash_points: int=Collision.HAZARDS[hit.kind].smash
			progress.bonus(smash_points,24)
			notify("SMASH +%d" % (smash_points*progress.multiplier))
			audio.play_fx("smash")
		if not hit.is_empty() or shot.age>=1.8:
			tracer.queue_free()
			rounds.remove_at(s)
	for i in range(objects.size()-1,-1,-1):
		var item:=objects[i]
		var n: Node3D=item.node
		n.position.z+=dx
		if item.kind=="coin":
			n.rotation.y+=dt*2.1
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
					elif jump<0.1:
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
				audio.play_fx("close")
		elif n.position.z>12:
			n.queue_free()
			objects.remove_at(i)
	hud.refresh(progress,travel,nitro,ammo,speed,boost,boost_cooldown)
	camera.fov=lerpf(camera.fov,lerpf(52.0,60.0,speed_lines.intensity),1-exp(-9*dt))
	shake=move_toward(shake,0,dt*0.8)
	camera.position.x=lerpf(camera.position.x,car.position.x*0.12,1-exp(-6*dt))
	camera.position.y=6.2+sin(effect_time*65)*shake*0.15*float(settings.screen_shake)

func show_menu(heading: String, detail: String, action: String) -> void:
	menus.show_menu(heading,detail,action)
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
		elif event.keycode==KEY_ENTER and not wipeout_pending and (not playing or paused) and menus.current_page=="home":
			_start_or_resume()
		elif event.keycode==KEY_ESCAPE and menus.screen.visible and menus.current_page!="home":
			menus.back()
		elif event.keycode==KEY_ESCAPE and playing:
			toggle_pause()

func launch_shot(x: float) -> void:
	var shot := projectile_scene.instantiate() as Node3D
	add_child(shot)
	shot.position=Vector3(x,0.70,-1.95)
	particles.burst(shot.position,Color("#a8f4ff"),8,0.55)
	rounds.append({"node":shot,"age":0.0})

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
	Storage.save_best(best)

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
	reset()
	playing=false
	audio.set_engine(0,false)
	car.position.z=-9.2
	hud.hide()
	show_menu("LANE DASH","%d POINTS" % best,"PLAY")
func toggle_pause() -> void:
	if not playing: return
	paused=not paused
	if paused:
		show_menu("PAUSED","Take a breath","RESUME")
	else:
		menus.hide_menu()
func finish_wipeout() -> void:
	await get_tree().create_timer(0.32).timeout
	if not wipeout_pending: return
	wipeout_pending=false
	show_menu("WIPEOUT","%d points / %.0f m / Best %d" % [int(progress.points),travel,best],"RUN IT BACK")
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
