extends RefCounted
const Progress = preload("res://src/game/run_progress.gd")
const SettingsData = preload("res://src/core/settings.gd")
const Appearance = preload("res://src/render/models/car_appearance.gd")
const Difficulty = preload("res://src/game/difficulty.gd")
const Storage = preload("res://src/core/storage.gd")
const DayCycle = preload("res://src/render/day_cycle.gd")

static func smoke_test(game: Node) -> void:
	# Headless runs validate audio resources without starting a dummy audio driver playback.
	assert(game.audio.bank.effects.has("smash") and game.audio.bank.engine!=null)
	game.audio.set_volume(0.0,true)
	_check_scenery_pool(game)
	var rules = Progress.new()
	for i in range(30): rules.coin()
	assert(rules.multiplier==5 and rules.streak==30)
	rules.advance(0,350,0)
	rules.perfect_trail()
	assert(rules.shield==2 and rules.magnet==2)
	assert(rules.miss() and rules.shield==1)
	rules.heat(150)
	rules.advance(0,1800,0)
	assert(rules.unlocked==6 and rules.surge_queued and rules.fever==6)
	rules.advance(6.1,1801,0)
	assert(rules.fever==0 and rules.fever_used)
	# Round-trip settings in the machine-local test folder.
	var temp := OS.get_temp_dir().path_join("lane-dash-desktop")
	DirAccess.make_dir_recursive_absolute(temp)
	var config_path := temp.path_join("settings-check.cfg")
	var test_settings := SettingsData.new()
	test_settings.volume=0.41
	test_settings.paint=3
	test_settings.difficulty="Hard"
	test_settings.keys["fire"]=KEY_G
	test_settings.save_settings(config_path)
	var loaded := SettingsData.new()
	loaded.load_settings(config_path)
	assert(is_equal_approx(loaded.volume,0.41) and loaded.paint==3 and loaded.keys.fire==KEY_G and loaded.difficulty=="Hard")
	# Solo bests stay separate per difficulty, and legacy profile.best migrates to Normal.
	var profile_path:=temp.path_join("profile-check.cfg")
	var legacy:=ConfigFile.new()
	legacy.set_value("profile","best",4321)
	legacy.save(profile_path)
	assert(Storage.load_best("Normal",profile_path)==4321 and Storage.load_best("Hard",profile_path)==0)
	Storage.save_best(700,"Hard",profile_path)
	assert(Storage.load_best("Hard",profile_path)==700 and Storage.load_best("Normal",profile_path)==4321)
	Storage.save_best(2200,"Normal",profile_path)
	assert(Storage.load_best("Normal",profile_path)==2200 and Storage.load_best("Hard",profile_path)==700)
	# Day cycle keyframe phases, wrap and interpolation.
	assert(DayCycle.phase_name(0.0)=="night" and DayCycle.phase_name(37.5)=="dawn" and DayCycle.phase_name(75.0)=="day" and DayCycle.phase_name(112.5)=="dusk")
	var cycle_a:=DayCycle.sample(0.0)
	var cycle_b:=DayCycle.sample(DayCycle.DAY_CYCLE_SECONDS)
	assert(cycle_a.sky_zenith.is_equal_approx(cycle_b.sky_zenith) and is_equal_approx(float(cycle_a.sun_y),float(cycle_b.sun_y)))
	assert(DayCycle.sample(10.0).key_energy!=DayCycle.sample(80.0).key_energy)
	var cycle_wrap_before:=DayCycle.sample(DayCycle.DAY_CYCLE_SECONDS-0.05)
	var cycle_wrap_after:=DayCycle.sample(0.05)
	var wrap_color_gap:=absf(cycle_wrap_before.sky_zenith.r-cycle_wrap_after.sky_zenith.r)+absf(cycle_wrap_before.sky_zenith.g-cycle_wrap_after.sky_zenith.g)+absf(cycle_wrap_before.sky_zenith.b-cycle_wrap_after.sky_zenith.b)
	assert(wrap_color_gap<0.03)
	var normal_preset:=Difficulty.preset("Normal")
	assert(is_equal_approx(float(normal_preset.start_speed),26.0) and is_equal_approx(float(normal_preset.max_speed),47.0) and is_equal_approx(float(normal_preset.speed_per_metre),0.012))
	assert(is_equal_approx(float(normal_preset.spacing_early),38.0) and is_equal_approx(float(normal_preset.spacing_late),32.0))
	assert(float(normal_preset.cone_pair_unlock)==350.0 and float(normal_preset.double_block_unlock)==350.0 and int(normal_preset.double_block_every)==4)
	assert(float(normal_preset.roadblock_unlock)==750.0 and int(normal_preset.pickup_repeat)==5)
	# Test real menu button connections and the preview car.
	game.menus.home.get_node("Options/Settings").pressed.emit()
	assert(game.menus.current_page=="settings")
	game.menus.options.get_node("Controls").pressed.emit()
	assert(game.menus.current_page=="controls")
	game.menus.controls.get_node("Back").pressed.emit()
	assert(game.menus.current_page=="settings")
	game.menus.options.get_node("Back").pressed.emit()
	game.menus.home.get_node("Options/Garage").pressed.emit()
	assert(game.menus.current_page=="garage" and game.menus.garage_car!=null)
	Appearance.apply(game.menus.garage_car,3)
	var paint_mesh := game.menus.garage_car.find_child("Body",true,false) as MeshInstance3D
	assert(paint_mesh!=null and paint_mesh.get_surface_override_material(0) is StandardMaterial3D)
	game.menus.garage.get_node("Back").pressed.emit()
	assert(game.menus.current_page=="home")
	# Difficulty selector: keyboard/controller focus, saving, persistence and Hard profile.
	var original_difficulty: String=game.settings.difficulty
	game.menus.show_page("home")
	var difficulty_button: Button=game.menus.home.get_node("PlayRow/Difficulty")
	difficulty_button.grab_focus()
	var start_difficulty: String=game.settings.difficulty
	var right_event:=InputEventAction.new()
	right_event.action="ui_right"
	right_event.pressed=true
	game.menus._input(right_event)
	assert(game.settings.difficulty==Difficulty.next(start_difficulty,1))
	assert(game.active_difficulty==game.settings.difficulty and game.best==Storage.load_best(game.settings.difficulty))
	var left_event:=InputEventAction.new()
	left_event.action="ui_left"
	left_event.pressed=true
	game.menus._input(left_event)
	assert(game.settings.difficulty==start_difficulty)
	while game.settings.difficulty!="Hard":
		difficulty_button.pressed.emit()
	assert(game.settings.difficulty=="Hard" and game.active_difficulty=="Hard")
	var saved_settings:=SettingsData.new()
	saved_settings.load_settings()
	assert(saved_settings.difficulty=="Hard")
	game.menus.home.get_node("PlayRow/Play").pressed.emit()
	assert(game.playing and game.ammo==0 and game.nitro==0)
	assert(game.active_difficulty=="Hard" and game.wave_director.preset.id=="Hard")
	assert(game.day_cycle.phase=="dusk" and is_equal_approx(game.day_cycle.cycle_time,DayCycle.RACE_START_SECONDS))
	assert(game.audio.bank.effects["boost"].resource_path.ends_with("assets/audio/boost.wav"))
	assert(game.audio.bank.rush!=null and game.audio.bank.wind!=null)
	game.nitro=1
	assert(game.try_boost() and game.nitro==0 and game.boost==3.0)
	assert(not game.try_boost())
	game._physics_process(1.0/60.0)
	assert(game.speed_lines.intensity>0 and game.feedback.burn>0)
	game.reset()
	for i in range(120):
		game._physics_process(1.0/60.0)
	assert(game.travel>30)
	assert(game.objects.size()>0)
	assert(game.playing)
	assert(game.active_difficulty=="Hard" and game.day_cycle.cycle_time>DayCycle.RACE_START_SECONDS+1.0)
	# Exercise swept shot collision, particle activation, pause and resume.
	game.spawn("cone",1,-4)
	var target: Node3D=game.objects.back().node
	game.launch_shot(0.0)
	for i in range(7): game._physics_process(1.0/60.0)
	assert(target.is_queued_for_deletion())
	assert(game.particles.cursor>0 and game.particles.ring_cursor>0)
	game.toggle_pause()
	assert(game.paused and game.menus.home_mode=="pause")
	var paused_cycle: float=game.day_cycle.cycle_time
	for i in range(10): game._physics_process(1.0/60.0)
	assert(is_equal_approx(game.day_cycle.cycle_time,paused_cycle))
	game.menus.home.get_node("PlayRow/Play").pressed.emit()
	assert(not game.paused)
	game._physics_process(1.0/60.0)
	assert(game.day_cycle.cycle_time>paused_cycle)
	# Wipeouts should play their feedback before opening results, then retry cleanly.
	var original_best: int=game.best
	game.best=2147483647
	game.progress.shield=0
	game.spawn("barrier",1,0)
	game._physics_process(1.0/60.0)
	assert(game.wipeout_pending and not game.playing)
	await game.get_tree().process_frame
	await game.get_tree().create_timer(0.4).timeout
	assert(game.menus.home_mode=="wipeout" and not game.wipeout_pending)
	assert(game.active_difficulty=="Hard" and game.menus.home.get_node("RunBadge/Row/Texts/Detail").text.begins_with("HARD"))
	game.best=original_best
	game.menus.home.get_node("PlayRow/Play").pressed.emit()
	assert(game.playing and game.travel==0 and game.ammo==0 and game.nitro==0)
	assert(game.active_difficulty=="Hard" and game.wave_director.preset.id=="Hard")
	assert(game.day_cycle.phase=="dusk" and is_equal_approx(game.day_cycle.cycle_time,DayCycle.RACE_START_SECONDS))
	# Fixed cycle captures/frames keep the HUD phase label in sync.
	for entry in [[0.0,"night"],[37.5,"dawn"],[75.0,"day"],[112.5,"dusk"]]:
		game.day_cycle.set_cycle_time(entry[0])
		assert(game.day_cycle.phase==entry[1] and game.hud.cycle_label.text==String(entry[1]).to_upper())
	game.settings.set_difficulty(original_difficulty)
	game.menus.changed()
	game._difficulty_changed(original_difficulty)
	game.audio.stop_all()
	print("DESKTOP SMOKE PASSED: settings, difficulty, best migration, day cycle, menus, progression, projectile impact, pause, wipeout and retry")
	await game.get_tree().create_timer(0.2).timeout
	game.get_tree().quit()

static func _check_scenery_pool(game: Node) -> void:
	assert(game.road.chunks.size()==10 and game.roadside.chunks.size()==10)
	assert(game.road.gantries.size()==2)
	var count:=game.get_tree().get_node_count()
	for step in range(40):
		game.road.advance(47.0,47.0*float(step+1))
		game.roadside.advance(47.0)
		var slots: Dictionary={}
		for i in range(10):
			assert(is_equal_approx(game.road.chunks[i].position.z,game.roadside.chunks[i].position.z))
			assert(game.road.chunks[i].position.z<=45.0 and game.road.chunks[i].position.z>-355.0)
			var info: Dictionary=game.roadside.data[i]
			slots[info.slot]=true
			for side_index in range(2):
				if info.wires[side_index].visible:
					assert(info.poles[side_index].visible)
					assert(game.roadside._utility_active(info.slot-1,-1 if side_index==0 else 1))
		assert(slots.size()==10)
		assert(is_equal_approx(absf(game.road.gantries[0].position.z-game.road.gantries[1].position.z),250.0))
		assert(game.get_tree().get_node_count()==count)
	game.road.reset()
	game.roadside.reset()
	assert(game.road.gantries[0].position.z==-250.0)
	assert(game.roadside.data[0].slot==0)
	print("SCENERY POOL PASSED: synchronized 40 m chunks, connected wires, 250 m gantries, constant node count")

static func capture_preview(game: Node) -> void:
	var args := OS.get_cmdline_user_args()
	var suffix := "title"
	for arg in args:
		if arg.begins_with("--difficulty="):
			game.settings.set_difficulty(arg.trim_prefix("--difficulty="))
			game.active_difficulty=game.settings.difficulty
			game.difficulty_preset=Difficulty.preset(game.active_difficulty)
			game.best=Storage.load_best(game.active_difficulty)
			game.menus.refresh_settings()
			game.menus.set_title_best(game.best,game.active_difficulty)
	if "--cyan" in args:
		Appearance.apply(game.car,0)
		Appearance.apply(game.menus.garage_car,0)
		game.menus.garage.get_node("PaintName").text=Appearance.NAMES[0].to_upper()
	if "--portrait" in args and DisplayServer.get_name()!="headless":
		DisplayServer.window_set_size(Vector2i(600,850))
	game.audio.set_volume(0.0,true)
	for page in ["settings","controls","garage"]:
		if ("--"+page) in args:
			game.menus.show_page(page)
			suffix=page
	if "--drive" in args or "--boost" in args or "--impact" in args or "--twin-shot" in args:
		game.reset()
		for i in range(200): game._physics_process(1.0/60.0)
		suffix="drive"
		for arg in args:
			if arg.begins_with("--road-at="):
				var target:=clampf(float(arg.trim_prefix("--road-at=")),game.travel,3000.0)
				game.progress.shield=99
				while game.playing and game.travel<target:
					game.progress.shield=99
					game._physics_process(1.0/60.0)
				suffix="drive-%dm"%int(game.travel)
		if "--boost" in args:
			game.nitro=1
			game.try_boost()
			game.spawn("nitro",0,-13)
			game.spawn("ammo",2,-9)
			game.launch_shot(0)
			for i in range(8): game._physics_process(1.0/60.0)
			suffix="boost"
		if "--twin-shot" in args:
			game.progress.unlocked=4
			game.velocity=1.0
			game.fire_volley()
			for i in range(2): game._physics_process(1.0/60.0)
			game.paused=true
			suffix="twin-shot"
		if "--impact" in args:
			game.particles.burst(Vector3(2.35,0.75,-7),Color("#ffb34e"),38,1.2)
			for i in range(6): game.particles.advance(1.0/60.0,0)
			suffix="impact"
	for arg in args:
		if arg.begins_with("--cycle-at="):
			game.playing=false
			game.day_cycle.set_cycle_time(float(arg.trim_prefix("--cycle-at=")))
			suffix="cycle-"+game.day_cycle.phase
	await RenderingServer.frame_post_draw
	await RenderingServer.frame_post_draw
	var image := game.get_viewport().get_texture().get_image()
	var output_dir := OS.get_temp_dir().path_join("lane-dash-desktop")
	var result := DirAccess.make_dir_recursive_absolute(output_dir)
	if result != OK:
		push_error("Cannot create local preview directory: %s" % output_dir)
		game.get_tree().quit(1)
		return
	if "--fullscreen" in args: suffix+="-fullscreen"
	if "--portrait" in args: suffix+="-portrait"
	var output_path := output_dir.path_join("preview-"+suffix+".png")
	result=image.save_png(output_path)
	print("Preview capture: ",output_path," (",result,") | ",image.get_size()," | window mode ",DisplayServer.window_get_mode())
	game.audio.stop_all()
	await game.get_tree().create_timer(0.2).timeout
	game.get_tree().quit(0 if result==OK else 1)

static func benchmark(game: Node) -> void:
	# Real rendered frames, with a controlled run that cannot wipe out during the sample.
	game.reset()
	game.progress.shield=99
	game.audio.set_volume(0.0,true)
	game.nitro=1
	game.try_boost()
	await game.get_tree().create_timer(1.0).timeout
	var frame_times: Array[float] = []
	var start := Time.get_ticks_usec()
	var previous := start
	var seconds:=3.0
	for arg in OS.get_cmdline_user_args():
		if arg.begins_with("--benchmark-seconds="):
			seconds=clampf(float(arg.trim_prefix("--benchmark-seconds=")),3.0,30.0)
	while Time.get_ticks_usec()-start<int(seconds*1_000_000):
		game.progress.shield=99
		await game.get_tree().process_frame
		var now := Time.get_ticks_usec()
		frame_times.append(float(now-previous)/1000.0)
		previous=now
	assert(game.playing)
	frame_times.sort()
	var fps: float=frame_times.size()*1000.0/frame_times.reduce(func(total, value):return total+value,0.0)
	var p95: float=frame_times[mini(frame_times.size()-1,int(frame_times.size()*0.95))]
	print("DESKTOP BENCHMARK: %.1f FPS, %.2f ms p95, %d frames, %s" % [fps,p95,frame_times.size(),game.get_viewport().get_texture().get_size()])
	game.get_tree().quit()
static func boost_demo(game: Node) -> void:
	# A short real-time preview of the actual trigger, audio bed and visual effects.
	game.reset()
	game.progress.shield=99
	game.nitro=1
	await game.get_tree().create_timer(0.65).timeout
	assert(game.try_boost())
	await game.get_tree().create_timer(0.5).timeout
	print("BOOST DEMO: ",game.audio.bank.effects["boost"].resource_path," | wind=",game.audio.wind.playing," | roar=",game.audio.rush.playing," | streak strength=",game.speed_lines.intensity)
	await game.get_tree().create_timer(3.0).timeout
	game.return_to_title()
	game.audio.stop_all()
	await game.get_tree().create_timer(0.4).timeout
	game.get_tree().quit()
