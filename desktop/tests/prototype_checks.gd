extends RefCounted
const Progress = preload("res://src/game/run_progress.gd")
const SettingsData = preload("res://src/core/settings.gd")
const Appearance = preload("res://src/render/models/car_appearance.gd")
const Difficulty = preload("res://src/game/difficulty.gd")
const Storage = preload("res://src/core/storage.gd")
const DayCycle = preload("res://src/render/day_cycle.gd")
const Collision = preload("res://src/game/collision.gd")
const Contract = preload("res://src/game/contract_manager.gd")
const CarCosmetics = preload("res://src/render/models/car_cosmetics.gd")
const Daily = preload("res://src/game/daily_challenge.gd")
const MiniContracts = preload("res://src/game/mini_contracts.gd")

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
	game.ghost.save_path=temp.path_join("smoke-ghost.dat")
	game.objectives.profile_path=temp.path_join("smoke-contracts.cfg")
	game.menus.objectives_path=game.objectives.profile_path
	var config_path := temp.path_join("settings-check.cfg")
	var test_settings := SettingsData.new()
	test_settings.volume=0.41
	test_settings.music_volume=0.33
	test_settings.sfx_volume=0.91
	test_settings.paint=3
	test_settings.difficulty="Hard"
	test_settings.contract="glass"
	test_settings.exhaust_color=1
	test_settings.turret_style=1
	test_settings.ghost_enabled=true
	test_settings.boss_enabled=false
	test_settings.keys["fire"]=KEY_G
	test_settings.save_settings(config_path)
	var loaded := SettingsData.new()
	loaded.load_settings(config_path)
	assert(is_equal_approx(loaded.volume,0.41) and is_equal_approx(loaded.music_volume,0.33) and is_equal_approx(loaded.sfx_volume,0.91) and loaded.paint==3 and loaded.keys.fire==KEY_G and loaded.difficulty=="Hard")
	assert(loaded.contract=="glass" and loaded.exhaust_color==1 and loaded.turret_style==1)
	assert(loaded.ghost_enabled and not loaded.boss_enabled)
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
	var boss_button: CheckButton=game.menus.options.get_node("Boss")
	var fullscreen_button: CheckButton=game.menus.options.get_node("Fullscreen")
	var original_boss: bool=game.settings.boss_enabled
	var original_fullscreen: bool=game.settings.fullscreen
	boss_button.button_pressed=not original_boss
	assert(game.settings.boss_enabled!=original_boss and game.settings.fullscreen==original_fullscreen)
	assert(fullscreen_button.button_pressed==original_fullscreen)
	fullscreen_button.button_pressed=not original_fullscreen
	assert(game.settings.fullscreen!=original_fullscreen and game.settings.boss_enabled!=original_boss)
	fullscreen_button.button_pressed=original_fullscreen
	boss_button.button_pressed=original_boss
	# Music and effects have independent volume sliders routed to separate audio buses.
	var music_slider: HSlider=game.menus.options.get_node("Music")
	var sfx_slider: HSlider=game.menus.options.get_node("Sfx")
	var original_music: float=game.settings.music_volume
	var original_sfx: float=game.settings.sfx_volume
	var original_muted: bool=game.settings.muted
	music_slider.value=21
	sfx_slider.value=94
	assert(is_equal_approx(game.settings.music_volume,0.21) and is_equal_approx(game.settings.sfx_volume,0.94))
	assert(game.menus.options.get_node("MusicLabel").text=="MUSIC  21%")
	assert(game.menus.options.get_node("SfxLabel").text=="EFFECTS  94%")
	assert(absf(AudioServer.get_bus_volume_db(AudioServer.get_bus_index("Music"))-linear_to_db(0.21))<0.05)
	assert(absf(AudioServer.get_bus_volume_db(AudioServer.get_bus_index("SFX"))-linear_to_db(0.94))<0.05)
	music_slider.value=original_music*100
	sfx_slider.value=original_sfx*100
	game.settings.muted=original_muted
	game.audio.set_volume(0.0,true)
	game.menus.options.get_node("Controls").pressed.emit()
	assert(game.menus.current_page=="controls")
	game.menus.controls.get_node("Back").pressed.emit()
	assert(game.menus.current_page=="settings")
	game.menus.options.get_node("Back").pressed.emit()
	game.menus.home.get_node("Options/Garage").pressed.emit()
	assert(game.menus.current_page=="garage" and game.menus.garage_car!=null)
	var garage_visual=game.menus.garage_car.get_node_or_null("Visual")
	assert(garage_visual!=null and garage_visual.has_method("apply_paint"))
	Appearance.apply(game.menus.garage_car,3)
	var paint_mat=garage_visual.get("_body_mat") as ShaderMaterial
	assert(paint_mat!=null and (paint_mat.get_shader_parameter("paint") as Color).is_equal_approx(Appearance.COLORS[3]))
	game.menus.garage.get_node("Back").pressed.emit()
	assert(game.menus.current_page=="home")
	# Difficulty selector: keyboard/controller focus, saving, persistence and Hard profile.
	var original_difficulty: String=game.settings.difficulty
	game.menus.show_page("home")
	var difficulty_button: Button=game.menus.difficulty_button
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
	# Stage 1: camera rig FOV/roll/trauma, hitstop flash and 4-stem music mixing.
	assert(game.camera_rig.camera==game.camera and game.music.players.size()==4)
	game.camera_rig.begin_race()
	game.camera_rig.roll=0.0
	game.camera_rig.roll_velocity=0.0
	game.camera_rig.update_rig(1.0/60.0,0.0,0.0,false,1,26.0,26.0,47.0,true)
	assert(absf(game.camera_rig.fov-65.0)<0.1)
	for i in range(30):
		game.camera_rig.update_rig(1.0/60.0,0.0,4.0,false,1,26.0,26.0,47.0,true)
	assert(absf(game.camera_rig.roll)>0.002)
	game.camera_rig.fov=65.0
	for i in range(120):
		game.camera_rig.update_rig(1.0/60.0,0.0,0.0,true,5,47.0,26.0,47.0,true)
	assert(game.camera_rig.fov>83.0)
	game.camera_rig.begin_race()
	Engine.time_scale=1.0
	game.juice.trigger_hitstop(0.035,true)
	assert(Engine.time_scale<0.1)
	assert(float(game.juice.material.get_shader_parameter("invert_flash"))>0.5 and game.juice.rect.visible)
	var hitstop_wait_start:=Time.get_ticks_msec()
	while Engine.time_scale<0.9 and Time.get_ticks_msec()-hitstop_wait_start<600:
		await game.get_tree().process_frame
	assert(Engine.time_scale>=0.9)
	game.juice.reset_fx()
	game.music.start_race()
	GameEvents.multiplier_changed.emit(3,1)
	for i in range(8): game.music._process(1.0/60.0)
	assert(game.music.targets.arp>0.3 and game.music.targets.lead<0.01)
	GameEvents.multiplier_changed.emit(5,3)
	for i in range(8): game.music._process(1.0/60.0)
	assert(game.music.targets.lead>0.3)
	GameEvents.multiplier_changed.emit(1,5)
	GameEvents.fever_started.emit(6.0)
	for i in range(8): game.music._process(1.0/60.0)
	assert(game.music.targets.arp>0.3 and game.music.targets.lead>0.3)
	game.music.start_race()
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
	# Stage 2: pooled ramp/mine/shockwave/beam/debris, apex slow-mo, slam and active reload.
	assert(game.stunt_pool.ramps.size()==4 and game.stunt_pool.shockwaves.size()==3 and game.stunt_pool.beams.size()==2 and game.stunt_pool.mines.size()==12 and game.stunt_pool.debris.size()==24)
	var pool_nodes:=game.get_tree().get_node_count()
	game.spawn("ramp",1,-4.0)
	assert(game.get_tree().get_node_count()==pool_nodes)
	game.spawn("mine",2,-4.0)
	assert(game.get_tree().get_node_count()==pool_nodes)
	game.reset()
	game.spawn("barrier",0,-4.0)
	game.spawn("cone_pair",2,-8.0)
	var slam_score_before: float=game.progress.points
	game._perform_shockwave_slam()
	assert(game.objects.all(func(item): return not Collision.is_hazard(item.kind)))
	assert(game.objects.any(func(item): return item.kind=="coin"))
	assert(game.progress.points>slam_score_before)
	assert(game.stunt_pool.shockwaves.any(func(wave): return wave.active))
	var slam_wait:=Time.get_ticks_msec()
	while Engine.time_scale<0.9 and Time.get_ticks_msec()-slam_wait<600:
		await game.get_tree().process_frame
	assert(Engine.time_scale>=0.9)
	game.juice.reset_fx()
	game.reset()
	game.jump=0.5
	game._physics_process(1.0/60.0)
	assert(Engine.time_scale>0.6 and Engine.time_scale<0.8)
	game.jump=0.0
	game._physics_process(1.0/60.0)
	assert(is_equal_approx(Engine.time_scale,1.0))
	game.reset()
	game._physics_process(1.0/60.0)
	assert(game.reload_active and game.hud.reload_meter.visible)
	game.reload_cursor=(game.reload_sweet_min+game.reload_sweet_max)*0.5
	game._attempt_active_reload()
	assert(game.ammo==5 and game.rail_beam_ready and not game.reload_active)
	game.spawn("barrier",0,-6.0)
	var barrier_node: Node3D=game.objects.back().node
	game.spawn("cone_pair",0,-11.0)
	var cone_pair_node: Node3D=game.objects.back().node
	game.spawn("cone",1,-6.0)
	var center_cone: Node3D=game.objects.back().node
	game.car.position.x=-2.35
	game._fire_rail_beam()
	assert(not game.objects.any(func(item): return item.node==barrier_node or item.node==cone_pair_node))
	assert(game.objects.any(func(item): return item.node==center_cone))
	assert(game.stunt_pool.beams.any(func(beam): return beam.active))
	game._start_active_reload()
	game.reload_cursor=0.02
	game.reload_fail_cooldown=0.0
	game._attempt_active_reload()
	assert(game.reload_active and game.reload_fail_cooldown>0.0)
	game.juice.reset_fx()
	game.reset()
	# Stage 3: contract selector/effects, boss spawn, mines, weak-spot defeat and rewards.
	var original_contract: String=game.settings.contract
	var profile_backup_exists:=FileAccess.file_exists("user://profile.cfg")
	var profile_backup: PackedByteArray=PackedByteArray()
	if profile_backup_exists:
		profile_backup=FileAccess.get_file_as_bytes("user://profile.cfg")
	game.menus.show_menu("SCATTERSHIFT","%d POINTS" % game.best,"PLAY")
	var contract_button: Button=game.menus.contract_button
	contract_button.grab_focus()
	await game.get_tree().process_frame
	assert(contract_button.has_focus())
	var contract_before: String=game.settings.contract
	var contract_event:=InputEventAction.new()
	contract_event.action="ui_right"
	contract_event.pressed=true
	game.menus._input(contract_event)
	assert(game.settings.contract==Contract.next(contract_before,1))
	while game.settings.contract!="glass":
		contract_button.pressed.emit()
	assert(game.settings.contract=="glass")
	game.reset()
	assert(game.contract.id=="glass" and is_equal_approx(game.progress.score_multiplier,2.0))
	assert(game.progress.glass_cannon and is_equal_approx(game.wave_director.spacing_scale,0.92))
	game.progress.unlocked=2
	game.progress.perfect_trail()
	assert(game.progress.shield==0)
	var base_progress:=Progress.new()
	var boosted_progress:=Progress.new()
	boosted_progress.score_multiplier=2.0
	base_progress.bonus(100)
	boosted_progress.bonus(100)
	assert(boosted_progress.points==base_progress.points*2.0)
	var gold_path:=temp.path_join("gold-check.cfg")
	if FileAccess.file_exists(gold_path):
		DirAccess.remove_absolute(ProjectSettings.globalize_path(gold_path))
	Storage.add_gold_medal(200,gold_path)
	assert(Storage.load_gold_medals(gold_path)==1)
	game.settings.set_contract(original_contract)
	game.menus.changed()
	game._contract_changed(original_contract)
	game.reset()
	var boss_node_count:=game.get_tree().get_node_count()
	game.boss.spawn_at(500.0,1)
	assert(game.boss.active and game.boss.boss_node.visible and game.boss.health==4)
	game.boss.mine_timer=0.0
	game.boss.update_boss(0.02,0.0,500.0,0.0,false,game._boss_spawn_mine)
	assert(game.objects.any(func(item): return item.kind=="mine"))
	assert(game.get_tree().get_node_count()==boss_node_count)
	game.boss.shift_interval=0.0
	game.boss.update_boss(0.02,0.0,500.0,0.0,false,game._boss_spawn_mine)
	assert(game.boss.telegraph_time>0.0)
	assert(game.boss.update_boss(0.02,0.0,500.0,0.0,true,game._boss_spawn_mine)!="defeat")
	game.boss.health=1
	if game.boss.damage(1,"weakspot"):
		game._on_boss_defeated()
	assert(not game.boss.active and not game.boss.boss_node.visible)
	assert(game.objects.filter(func(item): return item.kind=="coin").size()>=9)
	assert(game.boss.next_boss_distance>=500.0)
	game.boss.spawn_at(1000.0,1)
	game.boss.boss_node.position=Vector3(0.0,0.0,-2.0)
	assert(game.boss.update_boss(0.016,0.0,1000.0,0.0,true,func(_lane,_z): pass)=="defeat")
	game.boss.spawn_at(1500.0,0)
	game.boss.health=4
	game.boss.boss_node.position=Vector3(-2.35,0.0,-8.0)
	game.car.position.x=-2.35
	game._fire_rail_beam()
	assert(game.boss.health==2)
	if profile_backup_exists:
		var restore_file:=FileAccess.open("user://profile.cfg",FileAccess.WRITE)
		restore_file.store_buffer(profile_backup)
		restore_file.close()
	else:
		var profile_abs:=ProjectSettings.globalize_path("user://profile.cfg")
		if FileAccess.file_exists("user://profile.cfg"):
			DirAccess.remove_absolute(profile_abs)
	game.juice.reset_fx()
	game.reset()
	# Stage 4: ghost record/replay and live 3D garage hub with cosmetics.
	var ghost_old_path: String=game.ghost.save_path
	var ghost_path:=temp.path_join("ghost-check.dat")
	if FileAccess.file_exists(ghost_path):
		DirAccess.remove_absolute(ProjectSettings.globalize_path(ghost_path))
	game.ghost.save_path=ghost_path
	game.ghost.best_score=0.0
	game.ghost.begin_run(true)
	for i in range(12):
		game.ghost.record_frame(0.05,float(i)*0.05,lerpf(-1.0,1.0,float(i)/11.0),0.4*float(i%3),i>6)
	assert(game.ghost.end_run(12345.0) and FileAccess.file_exists(ghost_path))
	game.ghost.ghost_data=PackedFloat32Array()
	game.ghost.best_score=0.0
	assert(game.ghost.load_best(ghost_path))
	assert(game.ghost.ghost_data.size()>=8 and is_equal_approx(game.ghost.best_score,12345.0))
	game.ghost.update_ghost(0.25)
	assert(game.ghost.ghost_visible and game.ghost.ghost_car.visible)
	game.ghost.update_ghost(99.0)
	assert(not game.ghost.ghost_visible and not game.ghost.ghost_car.visible)
	game.ghost.save_path=ghost_old_path
	game.reset()
	for i in range(5):
		game._physics_process(1.0/60.0)
	assert(game.ghost.recording_active and game.ghost.record_count>0)
	assert(game.menus.garage_hub!=null and game.menus.garage_car!=null)
	game.playing=false
	game.audio.set_engine(0,false)
	game.menus.show_menu("SCATTERSHIFT","%d POINTS" % game.best,"PLAY")
	game.menus.show_page("garage")
	assert(game.menus.current_page=="garage" and game.menus.garage_hub.car==game.menus.garage_car)
	var rot_before: float=game.menus.garage_hub.turntable.rotation.y
	game.menus.garage_hub._process(0.1)
	assert(game.menus.garage_hub.turntable.rotation.y>rot_before)
	var orig_paint: int=int(game.settings.paint)
	var orig_flame: int=int(game.settings.exhaust_color)
	var orig_turret: int=int(game.settings.turret_style)
	game.menus.garage.get_node("Paints/Next").pressed.emit()
	assert(int(game.settings.paint)==posmod(orig_paint+1,Appearance.NAMES.size()))
	game.menus.garage.get_node("Flame").pressed.emit()
	assert(int(game.settings.exhaust_color)!=orig_flame)
	game.menus.garage.get_node("Turret").pressed.emit()
	assert(int(game.settings.turret_style)!=orig_turret)
	var jet:=game.car.get_node_or_null("ExhaustLeft/Jet") as MeshInstance3D
	assert(jet!=null and jet.material_override is ShaderMaterial)
	assert((jet.material_override as ShaderMaterial).get_shader_parameter("flame_primary")!=null)
	var cosmetics:=game.car.get_node_or_null("Cosmetics") as Node3D
	assert(cosmetics!=null)
	var resolved_turret: int=CarCosmetics.resolved_turret(int(game.settings.turret_style),game.boss_wins)
	var turret_style:=cosmetics.get_node_or_null("Style%d" % resolved_turret) as Node3D
	assert(turret_style!=null and turret_style.visible)
	assert(CarCosmetics.unlocked_flames(0)==2 and CarCosmetics.unlocked_turrets(0)==2)
	assert(CarCosmetics.unlocked_flames(1)==3 and CarCosmetics.unlocked_turrets(2)==3)
	game.settings.paint=orig_paint
	game.settings.exhaust_color=orig_flame
	game.settings.turret_style=orig_turret
	game.menus.changed()
	game._cosmetics_changed("paint")
	game.juice.reset_fx()
	game.reset()
	# Feature 1: Daily seeded challenge, streak and payout.
	var daily_path:=temp.path_join("daily-check.cfg")
	if FileAccess.file_exists(daily_path):
		DirAccess.remove_absolute(ProjectSettings.globalize_path(daily_path))
	assert(Daily.seed_for_date("2026-01-01")==Daily.seed_for_date("2026-01-01"))
	assert(Daily.seed_for_date("2026-01-01")!=Daily.seed_for_date("2026-01-02"))
	assert(Daily.day_number("2026-01-02")-Daily.day_number("2026-01-01")==1)
	var d1:=Daily.record_result("2026-01-01",100,daily_path)
	assert(int(d1.streak)==1 and int(d1.best_score)==100 and bool(d1.new_best) and int(d1.payout)==50)
	var d2:=Daily.record_result("2026-01-01",80,daily_path)
	assert(int(d2.streak)==1 and int(d2.best_score)==100 and not bool(d2.new_best) and int(d2.payout)==50)
	var d3:=Daily.record_result("2026-01-02",120,daily_path)
	assert(int(d3.streak)==2 and int(d3.payout)==75)
	var d4:=Daily.record_result("2026-01-04",140,daily_path)
	assert(int(d4.streak)==1)
	assert(Storage.load_gold_medals(daily_path)==4)
	var daily_backup_exists:=FileAccess.file_exists("user://profile.cfg")
	var daily_backup:=PackedByteArray()
	if daily_backup_exists:
		daily_backup=FileAccess.get_file_as_bytes("user://profile.cfg")
	game.menus.daily_mode=true
	game.reset()
	assert(game.daily_active and game.active_difficulty==Daily.difficulty_for_date(Daily.today()))
	assert(game.contract.id=="standard" and game.rng.seed==Daily.seed_for_date(Daily.today()))
	game.progress.points=4321.0
	game.travel=120.0
	game.daily_recorded=false
	game._finish_daily_run()
	assert(game.daily_recorded and not game.daily_result.is_empty() and int(game.daily_result.payout)>0 and int(game.daily_result.streak)>=1)
	game.playing=false
	game.menus.show_menu("SCATTERSHIFT","%d POINTS" % game.best,"PLAY")
	assert(game.menus.difficulty_button.disabled and game.menus.contract_button.disabled)
	game.menus.daily_button.pressed.emit()
	assert(not game.menus.daily_mode)
	assert(not game.menus.difficulty_button.disabled and not game.menus.contract_button.disabled)
	assert(not game.menus.home.get_node("Objectives").visible)
	game.menus.objectives_toggle.pressed.emit()
	assert(game.menus.home.get_node("Objectives").visible)
	game.menus.objectives_toggle.pressed.emit()
	assert(not game.menus.home.get_node("Objectives").visible)
	if daily_backup_exists:
		var daily_restore:=FileAccess.open("user://profile.cfg",FileAccess.WRITE)
		daily_restore.store_buffer(daily_backup)
		daily_restore.close()
	elif FileAccess.file_exists("user://profile.cfg"):
		DirAccess.remove_absolute(ProjectSettings.globalize_path("user://profile.cfg"))
	game.reset()
	# Feature 2: rotating mini-contracts, Gold Medal track and cosmetic unlock.
	var mini_path:=temp.path_join("mini-check.cfg")
	if FileAccess.file_exists(mini_path):
		DirAccess.remove_absolute(ProjectSettings.globalize_path(mini_path))
	var preview_a:=MiniContracts.preview("2026-01-01",mini_path)
	var preview_b:=MiniContracts.preview("2026-01-01",mini_path)
	assert(preview_a.size()==3 and str(preview_a[0].id)==str(preview_b[0].id))
	var mini:=MiniContracts.new()
	mini.begin("2026-01-01",mini_path)
	assert(mini.objectives.size()==3)
	var completed_events:Array=[]
	mini.objective_completed.connect(func(title,reward): completed_events.append([title,reward]))
	var target_metric:=str(mini.objectives[0].metric)
	var target_amount:=float(mini.objectives[0].target)
	mini.record(target_metric,target_amount)
	assert(completed_events.size()==1 and bool(mini.objectives[0].completed))
	assert(Storage.load_gold_medals(mini_path)>=1)
	mini.flush()
	mini.free()
	assert(CarCosmetics.unlocked_flames(0,4)==2 and CarCosmetics.unlocked_flames(0,5)==3)
	assert(game.objectives.active and game.objectives.objectives.size()==3)
	var contract_metric:=str(game.objectives.objectives[0].metric)
	var contract_target:=float(game.objectives.objectives[0].target)
	var medals_before:=Storage.load_gold_medals(game.objectives.profile_path)
	game.objectives.record(contract_metric,contract_target)
	assert(bool(game.objectives.objectives[0].completed))
	assert(Storage.load_gold_medals(game.objectives.profile_path)>=medals_before)
	assert(game.menus.home.get_node("Objectives/Line0").text.find("DONE")>=0)
	# Feature 3: Risk/Reward Heat Gates (BANK / KEEP / PUSH).
	game.reset()
	assert(not game.heat_gate.active and not game.heat_gate.gate.visible)
	assert(game.heat_gate.advance(0.016,0.0,game.heat_gate.next_gate_distance,0.0,true)=="spawn")
	assert(game.heat_gate.active and game.heat_gate.gate.visible)
	game.reset()
	game.heat_gate.active=true
	game.heat_gate.resolved=false
	game.heat_gate.gate.visible=true
	game.heat_gate.gate.position=Vector3(0,0,-0.05)
	game.car.position.x=2.35
	game._physics_process(1.0/60.0)
	assert(game.heat_level==1)
	for i in range(10):
		game._physics_process(1.0/60.0)
	assert(game.heat_pot>0.0 and game.hud.heat_label.text.begins_with("HEAT x1"))
	game.heat_gate.active=true
	game.heat_gate.resolved=false
	game.heat_gate.gate.visible=true
	game.heat_gate.gate.position=Vector3(0,0,-0.05)
	assert(game.heat_gate.advance(0.016,0.5,game.travel,0.0,true)=="keep")
	game.heat_gate.active=true
	game.heat_gate.resolved=false
	game.heat_gate.gate.visible=true
	game.heat_gate.gate.position=Vector3(0,0,-0.05)
	game.car.position.x=-2.35
	var bank_points_before: float=game.progress.points
	var bank_pot: float=game.heat_pot
	game._physics_process(1.0/60.0)
	assert(game.heat_level==0 and is_equal_approx(game.heat_pot,0.0))
	assert(game.progress.points>=bank_points_before+bank_pot-1.0)
	assert(game.hud.heat_label.text=="")
	game.heat_level=2
	game.heat_pot=500.0
	game.progress.shield=0
	game.spawn("barrier",0,0.0)
	game._physics_process(1.0/60.0)
	assert(not game.playing and game.heat_lost>=500 and game.heat_level==0)
	game.juice.reset_fx()
	game.reset()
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
	if "--garage-hub" in args:
		game.menus.show_menu("SCATTERSHIFT","%d POINTS" % game.best,"PLAY")
		game.menus.show_page("garage")
		suffix="garage-hub"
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

static func _wait_for_wide_ready(game: Node) -> void:
	var terrain=game.wide_runner.wide_terrain if game.wide_runner!=null else null
	for _f in range(240):
		if terrain==null or terrain.is_ready():
			break
		await game.get_tree().process_frame
	for _f in range(240):
		if game.loading_overlay==null or not is_instance_valid(game.loading_overlay):
			break
		await game.get_tree().process_frame

static func wide_integration_check(game: Node) -> void:
	var temp:=OS.get_temp_dir().path_join("lane-dash-desktop")
	DirAccess.make_dir_recursive_absolute(temp)
	game.ghost.save_path=temp.path_join("wide-check-ghost.dat")
	game.objectives.profile_path=temp.path_join("wide-check-contracts.cfg")
	game.menus.objectives_path=game.objectives.profile_path
	assert(game.wide_mode and game.wide_runner!=null and not game.wide_active)
	var original_style: String=game.settings.race_style
	game.settings.set_race_style("cruise")
	game.menus.refresh_settings()
	assert(game.menus.contract_button.caption=="STYLE: CRUISE")
	# The cold-start loader covers terrain import, reveals Terrain3D only when ready, then fades out.
	var terrain=game.wide_runner.wide_terrain
	assert(game.loading_overlay!=null and is_instance_valid(game.loading_overlay))
	await _wait_for_wide_ready(game)
	assert(terrain!=null and terrain.is_ready() and terrain.terrain_node!=null and terrain.terrain_node.visible)
	assert(game.loading_overlay==null or not is_instance_valid(game.loading_overlay))
	assert(game.player_marker!=null and not game.player_marker.visible)
	game.menus.home.get_node("PlayRow/Play").pressed.emit()
	assert(game.playing and game.wide_active and not game.road.root.visible and not game.roadside.root.visible)
	game._physics_process(1.0/60.0)
	assert(game.player_marker.visible and absf(game.player_marker.position.y-game.car.position.y-2.04)<0.1)
	assert(game.hud.ballistic_chip.visible)
	assert(game.hud.ammo_chip.get_node("Content/Key").text==game.hud.fire_key)
	assert(game.audio.bank.effects.has("ballistic_launch") and game.audio.bank.effects.has("ballistic_boom"))
	# Regular ammo fires a real tracer projectile that flies downrange and smashes far hazards.
	game.wide_runner.ammo=2
	var shot_s: float=game.wide_runner.player_s+24.0
	game.wide_runner._add_hazard("cone",shot_s,0.0)
	var shot_item: Dictionary=game.wide_runner.items[game.wide_runner.items.size()-1]
	var score_before_shot: int=game.wide_runner.score
	game.wide_runner._fire_regular(game)
	assert(game.wide_runner.ammo==1 and game.wide_runner.bullets.size()==1 and bool(shot_item["alive"]))
	for _f in range(16):
		game.wide_runner.invuln=1.0
		game.wide_runner.car_u=0.0
		game._physics_process(1.0/60.0)
	assert(not bool(shot_item["alive"]) and game.wide_runner.bullets.is_empty())
	assert(game.wide_runner.score>score_before_shot)
	# At combo 4+, a single round fans out a free side tracer into a neighboring lane.
	game.wide_runner.combo=5
	game.wide_runner.ammo=2
	var side_s: float=game.wide_runner.player_s+26.0
	game.wide_runner._add_hazard("barrier",side_s,-2.35)
	var left_item: Dictionary=game.wide_runner.items[game.wide_runner.items.size()-1]
	game.wide_runner._add_hazard("barrier",side_s,2.35)
	var right_item: Dictionary=game.wide_runner.items[game.wide_runner.items.size()-1]
	game.wide_runner._fire_regular(game)
	assert(game.wide_runner.ammo==1 and game.wide_runner.bullets.size()==2)
	for _f in range(18):
		game.wide_runner.invuln=1.0
		game.wide_runner.car_u=0.0
		game._physics_process(1.0/60.0)
	assert(not bool(left_item["alive"]) or not bool(right_item["alive"]))
	game.wide_runner.clear_fx()
	# Ballistic ammo flies straight down the current lane like a bullet and blasts the first hazard it hits.
	assert(game.wide_runner.items_root.get_node_or_null("AimMarker")==null and game.wide_runner.items_root.get_node_or_null("MissileMarker")==null)
	for item in game.wide_runner.items:
		if bool(item["alive"]) and str(item["group"])=="hazard":
			item["alive"]=false
	game.wide_runner.ballistic=1
	var blast_s: float=game.wide_runner.player_s+42.0
	game.wide_runner._add_hazard("barrier",blast_s,0.0)
	game.wide_runner._add_hazard("cone",blast_s-1.0,-2.35)
	game.wide_runner._add_hazard("roadblock",blast_s+2.0,2.35)
	game.wide_runner._add_hazard("roadblock",blast_s+0.5,-7.05)
	var score_before_blast: int=game.wide_runner.score
	var fire_s: float=game.wide_runner.player_s
	game.wide_runner._fire_ballistic(game)
	assert(game.wide_runner.ballistic==0 and game.wide_runner.grenades.size()==1)
	var fire_lane_u:=float(game.wide_runner.LANES[game.wide_runner._lane_index_for_u(game.wide_runner.car_u)])
	assert(is_equal_approx(float(game.wide_runner.grenades[0]["target_u"]),fire_lane_u))
	for _f in range(8):
		game.wide_runner.invuln=1.0
		game.wide_runner.car_u=0.0
		game._physics_process(1.0/60.0)
	assert(game.wide_runner.grenades.size()==1 and float(game.wide_runner.grenades[0]["s"])>fire_s+11.0)
	for _f in range(72):
		game.wide_runner.invuln=1.0
		game.wide_runner.car_u=0.0
		game._physics_process(1.0/60.0)
	assert(game.wide_runner.grenades.is_empty())
	var cluster_alive:=0
	for item in game.wide_runner.items:
		if bool(item["alive"]) and str(item["group"])=="hazard" and absf(float(item["s"])-blast_s)<=4.5 and absf(float(item["u"]))<=7.5:
			cluster_alive+=1
	assert(cluster_alive==0)
	assert(game.wide_runner.score>=score_before_blast+300)
	# Boost ramp: drive onto it, fly over a ground hazard, slam-clear hazards, land for boost.
	game.wide_runner.clear_fx()
	game.wide_runner.airborne=0.0
	game.wide_runner.air_trick=false
	game.wide_runner.car_u=0.0
	game.wide_runner.shield=4
	var ramp_s: float=game.wide_runner.player_s+9.0
	game.wide_runner._add_ramp(ramp_s,0.0)
	var ramp_item: Dictionary=game.wide_runner.items[game.wide_runner.items.size()-1]
	for _f in range(90):
		game.wide_runner.invuln=1.0
		game.wide_runner.car_u=0.0
		game._physics_process(1.0/60.0)
		if game.wide_runner.airborne>0.0:
			break
	assert(game.wide_runner.airborne>0.0 and bool(ramp_item["used"]))
	for _f in range(20):
		game.wide_runner.invuln=1.0
		game.wide_runner.car_u=0.0
		game._physics_process(1.0/60.0)
	assert(game.wide_runner.air_height>2.0 and game.car.position.y>1.5 and absf(game.car.rotation.x)>0.01)
	# Airborne skips ground-hazard contact directly in the lane.
	game.wide_runner.invuln=0.0
	game.wide_runner._add_hazard("barrier",game.wide_runner.player_s+0.4,0.0)
	var flew_item: Dictionary=game.wide_runner.items[game.wide_runner.items.size()-1]
	var shield_before_fly: int=game.wide_runner.shield
	game._physics_process(1.0/60.0)
	assert(bool(flew_item["alive"]) and game.wide_runner.shield==shield_before_fly)
	# S slam cuts the jump into a shockwave that clears nearby hazards.
	game.wide_runner._add_hazard("cone",game.wide_runner.player_s+2.8,2.35)
	var slam_item: Dictionary=game.wide_runner.items[game.wide_runner.items.size()-1]
	var score_before_slam: int=game.wide_runner.score
	game.wide_runner._air_slam(game)
	assert(not bool(slam_item["alive"]) and game.wide_runner.airborne==0.0 and game.wide_runner.score>score_before_slam)
	assert(not game.wide_runner.rings.is_empty())
	# Q trick landing grants extra bonus and a mini boost.
	game.wide_runner.invuln=1.0
	game.wide_runner.boost=0.0
	game.wide_runner.airborne=0.01
	game.wide_runner.air_elapsed=1.1
	game.wide_runner.air_trick=true
	game.wide_runner.air_height=1.2
	var score_before_land: int=game.wide_runner.score
	game._physics_process(1.0/60.0)
	assert(game.wide_runner.airborne==0.0 and game.wide_runner.boost>0.0 and game.wide_runner.score>score_before_land)
	var loop_distance:=0.0
	for i in range(60*16):
		game.wide_runner.invuln=1.0
		game.wide_runner.car_u=0.0
		game._physics_process(1.0/60.0)
		if not game.playing:
			break
		loop_distance=game.wide_runner.player_s
	assert(game.playing and loop_distance>355.0)
	assert(game.travel>355.0 and game.wide_runner.score>0 and game.wide_runner.items.size()>0)
	assert(game.ghost.record_count>0)
	var scheduled_ramps:=0
	for item in game.wide_runner.items:
		if str(item["group"])=="ramp":
			scheduled_ramps+=1
	assert(scheduled_ramps>=1)
	# Fixed wide tyre blocker uses the flat spare-tyre stack instead of the lane-crossing scene.
	game.wide_runner._add_hazard("tire",1300.0,0.0)
	var tire_item: Dictionary=game.wide_runner.items[game.wide_runner.items.size()-1]
	var tire_stack=tire_item["node"] as Node3D
	assert(tire_stack!=null and str(tire_item["kind"])=="tire" and tire_stack.get_child_count()>=5)
	assert(tire_stack.get_node_or_null("Visual/Warning")==null)
	# Wide interceptors: three archetypes, nitro response, lane reading, weapon damage and toggle.
	var wi=game.wide_runner.wide_interceptors
	assert(wi!=null and wi.has_active())
	game.menus.refresh_settings()
	assert(game.menus.options.get_node("Boss").text=="Interceptors (wide)")
	wi.next_spawn_s=game.wide_runner.player_s+100000.0
	game.wide_runner.boost=0.0
	game.wide_runner.car_u=0.0
	game.wide_runner.airborne=0.0
	game.wide_runner.air_height=0.0
	game.wide_runner.air_pitch=0.0
	game.wide_runner.air_roll=0.0
	game.wide_runner.row_cursor_s=game.wide_runner.player_s+10000.0
	for item in game.wide_runner.items:
		if str(item["group"])=="ramp":
			item["used"]=true
	var hunter=wi.spawn_type(game,"hunter",game.wide_runner.player_s+26.0,3)
	assert(str(hunter["type"])=="hunter" and int(hunter["hp"])==3 and int(hunter["max_hp"])==3)
	assert(hunter.has("pips") and hunter["pips"].size()==3 and hunter["badge"] is Sprite3D)
	assert(wi.has_active() and wi.active_type()=="hunter")
	# Player nitro triggers the interceptor's own delayed nitro response.
	game.wide_runner.boost=2.0
	for _f in range(60):
		game.wide_runner.invuln=1.0
		game.wide_runner.car_u=0.0
		game._physics_process(1.0/60.0)
	assert(float(wi.active["boost_timer"])>0.0)
	var shown_life:=0
	for pip in game.hud.interceptor_life.get_children():
		if (pip as Control).visible:
			shown_life+=1
	assert(game.hud.interceptor_life.visible and shown_life==3)
	assert(not game.hud.interceptor_alert.text.contains("3/3"))
	# Side-by-side camping is rejected: an interceptor level with the player vacates the lane.
	game.wide_runner.boost=0.0
	wi.active["s"]=game.wide_runner.player_s+2.0
	wi.active["u"]=0.0
	wi.active["target_lane"]=3
	wi.active["avoid_player_timer"]=0.0
	wi.active["lane_timer"]=0.0
	wi.active["boost_cooldown"]=999.0
	wi.active["attack_timer"]=999.0
	for _f in range(5):
		game.wide_runner.invuln=1.0
		game.wide_runner.car_u=0.0
		game._physics_process(1.0/60.0)
	assert(int(wi.active["target_lane"])!=3 and float(wi.active["target_gap"])>0.0)
	# Lane planner swerves out of a blocked lane well before contact.
	var blocked_lane:int=wi._lane_index(float(wi.active["u"]))
	var blocked_u: float=[-7.05,-4.70,-2.35,0.0,2.35,4.70,7.05][blocked_lane]
	wi.active["target_lane"]=blocked_lane
	wi.active["lane_vel"]=0.0
	wi.active["lane_timer"]=0.0
	game.wide_runner._add_hazard("barrier",float(wi.active["s"])+12.0,blocked_u)
	var lateral_before:=float(wi.active["u"])
	for _f in range(10):
		game.wide_runner.invuln=1.0
		game.wide_runner.car_u=0.0
		game._physics_process(1.0/60.0)
	assert(int(wi.active["target_lane"])!=blocked_lane)
	# Steering eases into the new lane instead of snapping laterally on the first frame.
	assert(absf(float(wi.active["u"])-lateral_before)<0.45 and absf(float(wi.active["lane_vel"]))>0.0)
	# Interceptors no longer launch off player ramps; they stay grounded and steer around them.
	wi.active["s"]=game.wide_runner.player_s+18.0
	wi.active["u"]=0.0
	wi.active["lane_vel"]=0.0
	wi.active["target_lane"]=3
	wi.active["lane_timer"]=999.0
	wi.active["air_height"]=0.0
	game.wide_runner._add_ramp(float(wi.active["s"])+8.0,0.0)
	for _f in range(24):
		game.wide_runner.invuln=1.0
		game.wide_runner.car_u=0.0
		game._physics_process(1.0/60.0)
	assert(is_zero_approx(float(wi.active["air_height"])) and absf((wi.active["node"] as Node3D).position.y)<0.01)
	for item in game.wide_runner.items:
		if str(item["group"])=="ramp":
			item["used"]=true
	game.wide_runner.airborne=0.0
	game.wide_runner.air_height=0.0
	# Regular bullets damage interceptor armor.
	for item in game.wide_runner.items:
		if bool(item["alive"]) and str(item["group"])=="hazard":
			item["alive"]=false
			var node=item["node"] as Node3D
			if node!=null:
				node.visible=false
	var a=wi.active
	a["s"]=game.wide_runner.player_s+20.0
	a["u"]=0.0
	a["target_lane"]=3
	a["lane_timer"]=999.0
	a["boost_timer"]=0.0
	a["boost_cooldown"]=999.0
	a["attack_timer"]=999.0
	a["air_remaining"]=0.0
	a["air_height"]=0.0
	game.wide_runner.ammo=2
	game.wide_runner.combo=1
	var hp_before_bullet:int=int(a["hp"])
	var score_before_bullet:int=game.wide_runner.score
	game.wide_runner._fire_regular(game)
	for _f in range(25):
		game.wide_runner.invuln=1.0
		game.wide_runner.car_u=0.0
		game._physics_process(1.0/60.0)
	assert(int(wi.active["hp"])==hp_before_bullet-1 and game.wide_runner.score>score_before_bullet)
	# A straight-lane missile collides with the interceptor and its blast finishes the hunt.
	var score_before_kill:int=game.wide_runner.score
	a["s"]=game.wide_runner.player_s+35.0
	a["u"]=0.0
	a["target_lane"]=3
	a["lane_timer"]=999.0
	a["speed"]=game.wide_runner.speed
	a["attack_timer"]=999.0
	game.wide_runner.ballistic=1
	game.wide_runner._fire_ballistic(game)
	assert(game.wide_runner.grenades.size()==1)
	for _f in range(70):
		game.wide_runner.invuln=1.0
		game.wide_runner.car_u=0.0
		game._physics_process(1.0/60.0)
		if not wi.has_active():
			break
	assert(game.wide_runner.grenades.is_empty() and not wi.has_active())
	assert(game.wide_runner.score>score_before_kill)
	assert(wi.next_spawn_s>game.wide_runner.player_s+150.0)
	# Warden drops a destructible barricade hazard between itself and the player.
	var warden=wi.spawn_type(game,"warden",game.wide_runner.player_s+22.0,4)
	assert(str(warden["type"])=="warden" and int(warden["hp"])==5 and warden["pips"].size()==5)
	wi.active["attack_timer"]=0.0
	for _f in range(8):
		game.wide_runner.invuln=1.0
		game.wide_runner.car_u=0.0
		game._physics_process(1.0/60.0)
	var gate_count:=0
	for item in game.wide_runner.items:
		if bool(item["alive"]) and str(item.get("kind",""))=="warden_gate":
			gate_count+=1
	assert(gate_count>=1)
	wi.next_spawn_s=game.wide_runner.player_s+100000.0
	# Phantom telegraphs a three-lane spread; staying in a locked lane costs one shield.
	var phantom=wi.spawn_type(game,"phantom",game.wide_runner.player_s+20.0,3)
	assert(str(phantom["type"])=="phantom" and int(phantom["hp"])==2 and phantom["pips"].size()==2)
	wi.active["attack_timer"]=0.0
	game.wide_runner.row_cursor_s=game.wide_runner.player_s+10000.0
	for _f in range(6):
		game.wide_runner.invuln=1.0
		game.wide_runner.car_u=0.0
		for item in game.wide_runner.items:
			if str(item["group"])=="ramp":
				item["used"]=true
		game._physics_process(1.0/60.0)
	assert(str(wi.active["attack_telegraph"])=="spread" and wi.warnings.size()==3)
	var shield_before_hit:int=game.wide_runner.shield
	wi.active["telegraph_left"]=0.01
	game.wide_runner.invuln=0.0
	game.wide_runner.car_u=0.0
	game._physics_process(1.0/60.0)
	assert(wi.warnings.is_empty() and wi.shots.size()==3)
	for _f in range(24):
		game.wide_runner.car_u=0.0
		for item in game.wide_runner.items:
			if str(item["group"])=="ramp":
				item["used"]=true
		game._physics_process(1.0/60.0)
	assert(game.wide_runner.shield==shield_before_hit-1 and wi.shots.is_empty())
	# Incoming interceptors are announced with an on-road warning marker before spawning.
	wi.clear_nodes()
	wi.next_spawn_s=game.wide_runner.player_s-1.0
	game.wide_runner.invuln=1.0
	game._physics_process(1.0/60.0)
	assert(not wi.has_active() and wi.has_pending())
	assert(wi.pending.has("ring") and not wi.pending.has("pillar") and not wi.pending.has("tag"))
	assert(game.hud.interceptor_alert.visible and game.hud.interceptor_alert.text.contains("INBOUND"))
	var pending_frames:=0
	while wi.has_pending() and pending_frames<140:
		game.wide_runner.invuln=1.0
		game.wide_runner.car_u=0.0
		game._physics_process(1.0/60.0)
		pending_frames+=1
	assert(wi.has_active() and not wi.has_pending() and pending_frames>=60)
	assert(game.hud.interceptor_alert.visible and game.hud.interceptor_alert.text.contains(str(wi.active["name"])))
	wi.next_spawn_s=game.wide_runner.player_s+100000.0
	# Toggling Interceptors off clears an active interceptor without touching the classic boss setting.
	game.settings.boss_enabled=false
	game.wide_runner.invuln=1.0
	game._physics_process(1.0/60.0)
	assert(not wi.has_active())
	assert(not game.hud.interceptor_alert.visible)
	game.settings.boss_enabled=true
	# Wide LAN sabotage helper drops a telegraphed cone into the requested wide lane.
	for item in game.wide_runner.items:
		if str(item["group"])=="hazard":
			item["alive"]=false
	game.wide_runner.add_lan_sabotage(game,6)
	var sabotage_found:=false
	for item in game.wide_runner.items:
		if bool(item["alive"]) and str(item["group"])=="hazard" and str(item["kind"])=="cone" and absf(float(item["u"])-7.05)<0.2:
			sabotage_found=true
	assert(sabotage_found)
	# Scattershift: fuel barrels, chain formations, reactive debris, fuel blasts and barricade ramps.
	var ws=game.wide_runner.wide_scatter
	assert(ws!=null and not ws.has_movers())
	game.wide_runner.clear_fx()
	for item in game.wide_runner.items:
		if str(item["group"])=="hazard":
			item["alive"]=false
		elif str(item["group"])=="ramp":
			item["used"]=true
	game.wide_runner.row_cursor_s=game.wide_runner.player_s+10000.0
	game.wide_runner.car_u=0.0
	game.wide_runner.boost=0.0
	game.wide_runner.airborne=0.0
	game.wide_runner.air_height=0.0
	# Fuel barrel model and formation setup.
	game.wide_runner._add_hazard("fuel",1300.2,0.0)
	var barrel_item: Dictionary=game.wide_runner.items[game.wide_runner.items.size()-1]
	var barrel_node=barrel_item["node"] as Node3D
	assert(str(barrel_item["kind"])=="fuel" and barrel_node!=null and barrel_node.get_child_count()>=8)
	barrel_item["alive"]=false
	game.wide_runner._add_pickup("ballistic",1300.4,0.0)
	var rocket_pick: Dictionary=game.wide_runner.items[game.wide_runner.items.size()-1]
	var rocket_visual=rocket_pick["visual"] as Node3D
	assert(str(rocket_pick["kind"])=="ballistic" and rocket_visual!=null and rocket_visual.get_child_count()>=14)
	rocket_pick["alive"]=false
	(rocket_pick["node"] as Node3D).visible=false
	assert(game.hud.ballistic_chip.get_node("Content/Slots").icon!=null)
	var formation_lanes: Array[int]=game.wide_runner._spawn_chain_formation(game.wide_runner.player_s+44.0,3,4)
	assert(formation_lanes.size()==3 and formation_lanes[1]==formation_lanes[0]+1 and formation_lanes[2]==formation_lanes[1]+1)
	assert(not formation_lanes.has(3))
	var formation_kinds: Array=[]
	for item in game.wide_runner.items:
		if bool(item["alive"]) and str(item["group"])=="hazard" and absf(float(item["s"])-(game.wide_runner.player_s+44.0))<0.5:
			formation_kinds.append(str(item["kind"]))
			item["alive"]=false
	assert(formation_kinds.has("cargo") and formation_kinds.has("fuel") and formation_kinds.size()==3)
	# The five-row rhythm: clean flanking gate, two-lane convoy, single-hazard slalom, prepare, chain.
	var row_test_s: float=game.wide_runner.player_s+48.0
	var gate_lanes: Array[int]=game.wide_runner._spawn_gate_row(row_test_s,3,0)
	assert(gate_lanes==[1,5])
	var convoy_lanes: Array[int]=game.wide_runner._spawn_convoy_row(row_test_s,3,0)
	assert(convoy_lanes==[5,6])
	var slalom_lanes: Array[int]=game.wide_runner._spawn_slalom_row(row_test_s,3,0)
	assert(slalom_lanes.size()==1 and slalom_lanes[0]!=3)
	for item in game.wide_runner.items:
		if bool(item["alive"]) and str(item["group"])=="hazard" and absf(float(item["s"])-row_test_s)<0.5:
			item["alive"]=false
	# A shot cone knocks a barricade (which becomes a ramp) into a fuel barrel that explodes.
	ws.reset()
	game.wide_runner.car_u=0.0
	var chain_s: float=game.wide_runner.player_s+30.0
	game.wide_runner._add_hazard("cone",chain_s,0.0)
	var chain_cone: Dictionary=game.wide_runner.items[game.wide_runner.items.size()-1]
	game.wide_runner._add_hazard("barrier",chain_s,2.35)
	var chain_barrier: Dictionary=game.wide_runner.items[game.wide_runner.items.size()-1]
	game.wide_runner._add_hazard("fuel",chain_s,4.70)
	var chain_fuel: Dictionary=game.wide_runner.items[game.wide_runner.items.size()-1]
	var score_before_chain: int=game.wide_runner.score
	ws.strike(game,chain_cone,0,1)
	assert(not bool(chain_cone["alive"]))
	var chain_guard:=0
	var ramp_seen:=false
	while ws.has_movers() and chain_guard<100:
		game.wide_runner.invuln=1.0
		game.wide_runner.car_u=0.0
		for item in game.wide_runner.items:
			if str(item["group"])=="ramp":
				item["used"]=true
		game._physics_process(1.0/60.0)
		chain_guard+=1
		for item in game.wide_runner.items:
			if bool(item["alive"]) and str(item["group"])=="ramp" and absf(float(item["s"])-chain_s)<1.0 and absf(float(item["u"])-2.35)<0.35:
				ramp_seen=true
	assert(chain_guard<100 and not ws.has_movers())
	assert(not bool(chain_barrier["alive"]) and not bool(chain_fuel["alive"]))
	assert(ramp_seen and int(ws.stats["ramps"])>=1 and int(ws.stats["fuel_blasts"])>=1)
	assert(int(ws.stats["best_chain"])>=3 and int(ws.stats["chains"])>=2)
	assert(game.wide_runner.score>score_before_chain+250)
	# A regular bullet starts the chain through the real weapon path.
	ws.reset()
	game.wide_runner.clear_fx()
	for item in game.wide_runner.items:
		if str(item["group"])=="hazard":
			item["alive"]=false
		elif str(item["group"])=="ramp":
			item["used"]=true
	var bullet_s: float=game.wide_runner.player_s+60.0
	game.wide_runner._add_hazard("cone",bullet_s,0.0)
	var bullet_cone: Dictionary=game.wide_runner.items[game.wide_runner.items.size()-1]
	game.wide_runner._add_hazard("cone",bullet_s,2.35)
	var bullet_next: Dictionary=game.wide_runner.items[game.wide_runner.items.size()-1]
	game.wide_runner.ammo=2
	game.wide_runner.combo=1
	game.wide_runner._fire_regular(game)
	for _f in range(72):
		game.wide_runner.invuln=1.0
		game.wide_runner.car_u=0.0
		for item in game.wide_runner.items:
			if str(item["group"])=="ramp":
				item["used"]=true
		game._physics_process(1.0/60.0)
	var bullet_guard:=0
	while ws.has_movers() and bullet_guard<80:
		game.wide_runner.invuln=1.0
		game.wide_runner.car_u=0.0
		game._physics_process(1.0/60.0)
		bullet_guard+=1
	assert(not bool(bullet_cone["alive"]) and not bool(bullet_next["alive"]))
	assert(int(ws.stats["chains"])>=1 and int(ws.stats["best_chain"])>=2)
	# Fuel barrel area blast clears neighboring lanes as chained links.
	ws.reset()
	game.wide_runner.clear_fx()
	for item in game.wide_runner.items:
		if str(item["group"])=="hazard":
			item["alive"]=false
		elif str(item["group"])=="ramp":
			item["used"]=true
	var fuel_s: float=game.wide_runner.player_s+22.0
	game.wide_runner._add_hazard("fuel",fuel_s,0.0)
	var fuel_src: Dictionary=game.wide_runner.items[game.wide_runner.items.size()-1]
	game.wide_runner._add_hazard("cone",fuel_s+1.0,-2.35)
	var fuel_n1: Dictionary=game.wide_runner.items[game.wide_runner.items.size()-1]
	game.wide_runner._add_hazard("cargo",fuel_s-1.2,2.35)
	var fuel_n2: Dictionary=game.wide_runner.items[game.wide_runner.items.size()-1]
	var score_before_fuel: int=game.wide_runner.score
	ws.strike(game,fuel_src,0,1)
	assert(not bool(fuel_src["alive"]) and not bool(fuel_n1["alive"]) and not bool(fuel_n2["alive"]))
	assert(int(ws.stats["fuel_blasts"])>=1 and int(ws.stats["best_chain"])>=3)
	var fuel_guard:=0
	while ws.has_movers() and fuel_guard<80:
		game.wide_runner.invuln=1.0
		game.wide_runner.car_u=0.0
		game._physics_process(1.0/60.0)
		fuel_guard+=1
	assert(fuel_guard<80 and game.wide_runner.score>score_before_fuel+150)
	# Style selection is part of the real home menu and persists before Play.
	game.return_to_title()
	game.settings.set_race_style("cruise")
	game.menus.refresh_settings()
	game.menus.contract_button.pressed.emit()
	assert(game.settings.race_style=="bounty" and game.wide_style_id=="bounty" and game.wide_runner.style_wins()=="BOUNTY")
	assert(game.menus.contract_button.caption=="STYLE: BOUNTY")
	game.menus.home.get_node("PlayRow/Play").pressed.emit()
	assert(game.wide_active and game.wide_runner.style_wins()=="BOUNTY" and int(game.wide_runner.shield)==4 and game.wide_runner.player_s==0.0)
	game._physics_process(1.0/60.0)
	assert(game.wide_runner.player_s>0.3)
	var paused_s: float=game.wide_runner.player_s
	game.toggle_pause()
	assert(game.paused)
	game._physics_process(0.1)
	assert(is_equal_approx(game.wide_runner.player_s,paused_s))
	game.toggle_pause()
	assert(not game.paused)
	game._physics_process(1.0/60.0)
	assert(game.wide_runner.player_s>paused_s)
	game.return_to_title()
	assert(not game.wide_active and not game.playing)
	assert(game.wide_mode and game.wide_runner.world_root.visible and not game.road.root.visible and not game.roadside.root.visible)
	game.settings.set_race_style(original_style)
	game.settings.save_settings()
	print("WIDE INTEGRATION PASSED: default Play launches linear wide run (%.1f m in 16 s), Scattershift chains (cone->barricade ramp->fuel blast, fuel AoE, bullet chain, formations), interceptors (inbound HUD alert, hunter/warden/phantom, projectile shots, smooth lanes), menu style selector, ghost recording, tyre fix, pause and title restore" % loop_distance)
	game.get_tree().quit(0)

static func wide_shot(game: Node) -> void:
	var shot_name: String="main"
	var seconds:=4.5
	var style: String="cruise"
	var combat_mode: String=""
	for arg in OS.get_cmdline_user_args():
		if arg.begins_with("--wide-shot="):
			shot_name=arg.trim_prefix("--wide-shot=")
		elif arg.begins_with("--wide-seconds="):
			seconds=clampf(float(arg.trim_prefix("--wide-seconds=")),0.2,20.0)
		elif arg.begins_with("--wide-style="):
			style=arg.trim_prefix("--wide-style=")
		elif arg.begins_with("--wide-combat="):
			combat_mode=arg.trim_prefix("--wide-combat=")
	var temp:=OS.get_temp_dir().path_join("lane-dash-desktop")
	DirAccess.make_dir_recursive_absolute(temp)
	game.ghost.save_path=temp.path_join("wide-shot-ghost.dat")
	game.objectives.profile_path=temp.path_join("wide-shot-contracts.cfg")
	game.menus.objectives_path=game.objectives.profile_path
	game.audio.set_volume(0.0,true)
	await _wait_for_wide_ready(game)
	game.wide_runner.select_style(style)
	game.wide_style_id=style
	game.menus.home.get_node("PlayRow/Play").pressed.emit()
	if combat_mode!="":
		game.wide_runner.ammo=5
		game.wide_runner.ballistic=3
	if combat_mode=="ammo":
		game.wide_runner.combo=5
	var interceptor_mode: bool=combat_mode in ["hunter","warden","phantom"]
	var scatter_mode: bool=combat_mode=="scatter"
	var scatter_source: Dictionary={}
	if interceptor_mode or combat_mode=="incoming" or scatter_mode:
		game.wide_runner.wide_interceptors.next_spawn_s=game.wide_runner.player_s+100000.0
	var steps:=int(round(seconds*60.0))
	for i in range(steps):
		game.wide_runner.invuln=1.0
		if i==50:
			game.wide_runner.boost=3.0
		if combat_mode=="ballistic" and i==steps-58:
			for item in game.wide_runner.items:
				if bool(item["alive"]) and str(item["group"])=="hazard":
					item["alive"]=false
					var old_node=item["node"] as Node3D
					if old_node!=null:
						old_node.visible=false
			var blast_s: float=game.wide_runner.player_s+82.0
			game.wide_runner._add_hazard("cone",blast_s,-2.35)
			game.wide_runner._add_hazard("barrier",blast_s+1.2,0.0)
			game.wide_runner._add_hazard("roadblock",blast_s,2.35)
			game.wide_runner._add_hazard("cargo",blast_s+2.4,0.0)
			game.wide_runner._add_hazard("tire",blast_s+0.6,-4.7)
			game.wide_runner._fire_ballistic(game)
		if combat_mode=="ammo" and i>=steps-22 and i%5==0:
			game.wide_runner._fire_regular(game)
		if combat_mode=="ramp" and i==steps-3:
			game.wide_runner._add_ramp(game.wide_runner.player_s+15.0,0.0)
		if combat_mode=="jump" and i==steps-30:
			game.wide_runner._add_ramp(game.wide_runner.player_s+4.5,0.0)
		if interceptor_mode and i==steps-70:
			game.wide_runner.wide_interceptors.spawn_type(game,combat_mode,game.wide_runner.player_s+24.0,4)
			var capture_attack_delay:=0.50 if combat_mode=="hunter" else (0.38 if combat_mode=="phantom" else 0.9)
			game.wide_runner.wide_interceptors.active["attack_timer"]=capture_attack_delay
		if interceptor_mode and i==steps-48:
			game.wide_runner.boost=1.2
		if combat_mode=="incoming" and i==steps-45:
			game.wide_runner.wide_interceptors.next_spawn_s=game.wide_runner.player_s-0.1
		if scatter_mode and i==steps-45:
			var scatter_s: float=game.wide_runner.player_s+40.0
			game.wide_runner._add_hazard("cone",scatter_s,0.0)
			scatter_source=game.wide_runner.items[game.wide_runner.items.size()-1]
			game.wide_runner._add_hazard("barrier",scatter_s,2.35)
			game.wide_runner._add_hazard("fuel",scatter_s,4.70)
		if scatter_mode and i==steps-30:
			game.wide_runner.wide_scatter.strike(game,scatter_source,0,1)
		if combat_mode=="props" and i==steps-4:
			var showcase: Array=["cone","cone_pair","barrier","roadblock","cargo","tire","fuel"]
			for lane in range(7):
				game.wide_runner._add_hazard(str(showcase[lane]),game.wide_runner.player_s+15.0,float(game.wide_runner.LANES[lane]))
		if combat_mode=="perks" and i==steps-4:
			var perks: Array=["nitro","shield","ballistic","ammo","frenzy"]
			for i2 in range(perks.size()):
				game.wide_runner._add_pickup(str(perks[i2]),game.wide_runner.player_s+14.0,float(game.wide_runner.LANES[i2+1]))
		if interceptor_mode or scatter_mode:
			for item in game.wide_runner.items:
				if str(item["group"])=="ramp":
					item["used"]=true
		game._physics_process(1.0/60.0)
	for _f in range(5):
		await game.get_tree().process_frame
	await RenderingServer.frame_post_draw
	var image:=game.get_viewport().get_texture().get_image()
	var out_path:=temp.path_join("wide-main-%s.png" % shot_name)
	var result:=image.save_png(out_path)
	print("WIDE MAIN SHOT: ",out_path," err=",result," s=",game.wide_runner.player_s," style=",game.wide_runner.style_wins()," score=",game.wide_runner.score," shield=",game.wide_runner.shield," combo=",game.wide_runner.combo)
	game.get_tree().quit(0 if result==OK else 1)

static func wide_bench(game: Node) -> void:
	var temp:=OS.get_temp_dir().path_join("lane-dash-desktop")
	DirAccess.make_dir_recursive_absolute(temp)
	game.ghost.save_path=temp.path_join("wide-bench-ghost.dat")
	game.objectives.profile_path=temp.path_join("wide-bench-contracts.cfg")
	game.menus.objectives_path=game.objectives.profile_path
	game.audio.set_volume(0.0,true)
	game.wide_runner.select_style("gauntlet")
	game.wide_style_id="gauntlet"
	game.menus.home.get_node("PlayRow/Play").pressed.emit()
	game.wide_runner.ammo=5
	game.wide_runner.ballistic=3
	await game.get_tree().create_timer(1.6).timeout
	var frame_times: Array[float]=[]
	var start:=Time.get_ticks_usec()
	var previous:=start
	var seconds:=4.0
	for arg in OS.get_cmdline_user_args():
		if arg.begins_with("--benchmark-seconds="):
			seconds=clampf(float(arg.trim_prefix("--benchmark-seconds=")),3.0,20.0)
	while Time.get_ticks_usec()-start<int(seconds*1_000_000):
		game.wide_runner.invuln=1.0
		if game.wide_runner.boost<=0.0 and game.wide_runner.boost_cooldown<=0.0:
			game.wide_runner.nitro=maxi(game.wide_runner.nitro,1)
			game.wide_runner._try_boost(game)
		await game.get_tree().process_frame
		var now:=Time.get_ticks_usec()
		frame_times.append(float(now-previous)/1000.0)
		previous=now
	frame_times.sort()
	var fps: float=frame_times.size()*1000.0/frame_times.reduce(func(total,value):return total+float(value),0.0)
	var p95: float=frame_times[mini(frame_times.size()-1,int(frame_times.size()*0.95))]
	print("WIDE BENCHMARK: %.1f FPS, %.2f ms p95, %d frames, %s" % [fps,p95,frame_times.size(),game.get_viewport().get_texture().get_size()])
	game.get_tree().quit()

static func wide_loading_shot(game: Node) -> void:
	for _f in range(3):
		await game.get_tree().process_frame
	await RenderingServer.frame_post_draw
	var temp:=OS.get_temp_dir().path_join("lane-dash-desktop")
	DirAccess.make_dir_recursive_absolute(temp)
	var image:=game.get_viewport().get_texture().get_image()
	var out_path:=temp.path_join("wide-main-loading.png")
	var result:=image.save_png(out_path)
	print("WIDE MAIN SHOT: ",out_path," err=",result)
	game.get_tree().quit(0 if result==OK else 1)

static func wide_title_shot(game: Node) -> void:
	await _wait_for_wide_ready(game)
	for _f in range(6):
		await game.get_tree().process_frame
	await RenderingServer.frame_post_draw
	var image:=game.get_viewport().get_texture().get_image()
	var temp:=OS.get_temp_dir().path_join("lane-dash-desktop")
	DirAccess.make_dir_recursive_absolute(temp)
	var out_path:=temp.path_join("wide-main-title.png")
	var result:=image.save_png(out_path)
	print("WIDE TITLE SHOT: ",out_path," err=",result)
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
