extends RefCounted
const Progress = preload("res://src/game/run_progress.gd")
const SettingsData = preload("res://src/core/settings.gd")
const Appearance = preload("res://src/render/models/car_appearance.gd")

static func smoke_test(game: Node) -> void:
	# Headless runs validate audio resources without starting a dummy audio driver playback.
	assert(game.audio.bank.effects.has("smash") and game.audio.bank.engine!=null)
	game.audio.set_volume(0.0,true)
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
	test_settings.keys["fire"]=KEY_G
	test_settings.save_settings(config_path)
	var loaded := SettingsData.new()
	loaded.load_settings(config_path)
	assert(is_equal_approx(loaded.volume,0.41) and loaded.paint==3 and loaded.keys.fire==KEY_G)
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
	var paint_mesh := game.menus.garage_car.find_child("BodyPaint",true,false) as MeshInstance3D
	assert(paint_mesh!=null and paint_mesh.material_override is ShaderMaterial)
	game.menus.garage.get_node("Back").pressed.emit()
	assert(game.menus.current_page=="home")
	game.menus.home.get_node("Play").pressed.emit()
	assert(game.playing and game.ammo==0 and game.nitro==0)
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
	# Exercise swept shot collision, particle activation, pause and resume.
	game.spawn("cone",1,-4)
	var target: Node3D=game.objects.back().node
	game.launch_shot(0.0)
	for i in range(7): game._physics_process(1.0/60.0)
	assert(target.is_queued_for_deletion())
	assert(game.particles.cursor>0 and game.particles.ring_cursor>0)
	game.toggle_pause()
	assert(game.paused and game.menus.home_mode=="pause")
	game.menus.home.get_node("Play").pressed.emit()
	assert(not game.paused)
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
	game.best=original_best
	game.menus.home.get_node("Play").pressed.emit()
	assert(game.playing and game.travel==0 and game.ammo==0 and game.nitro==0)
	game.audio.stop_all()
	print("DESKTOP SMOKE PASSED: settings, menus, progression, projectile impact, pause, wipeout and retry")
	await game.get_tree().create_timer(0.2).timeout
	game.get_tree().quit()

static func capture_preview(game: Node) -> void:
	var args := OS.get_cmdline_user_args()
	var suffix := "title"
	if "--portrait" in args and DisplayServer.get_name()!="headless":
		DisplayServer.window_set_size(Vector2i(600,850))
	game.audio.set_volume(0.0,true)
	for page in ["settings","controls","garage"]:
		if ("--"+page) in args:
			game.menus.show_page(page)
			suffix=page
	if "--drive" in args or "--boost" in args or "--impact" in args:
		game.reset()
		for i in range(200): game._physics_process(1.0/60.0)
		suffix="drive"
		if "--boost" in args:
			game.nitro=1
			game.try_boost()
			game.spawn("nitro",0,-13)
			game.spawn("ammo",2,-9)
			game.launch_shot(0)
			for i in range(8): game._physics_process(1.0/60.0)
			suffix="boost"
		if "--impact" in args:
			game.particles.burst(Vector3(2.35,0.75,-7),Color("#ffb34e"),38,1.2)
			for i in range(6): game.particles.advance(1.0/60.0,0)
			suffix="impact"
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
	while Time.get_ticks_usec()-start<3_000_000:
		await game.get_tree().process_frame
		var now := Time.get_ticks_usec()
		frame_times.append(float(now-previous)/1000.0)
		previous=now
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
