extends SceneTree
const Difficulty=preload("res://src/game/difficulty.gd")
const DayCycle=preload("res://src/render/day_cycle.gd")
var game: Node
var host_mode: bool
var started_round:=false
var round_count:=0
var sampling:=false
var remote_samples:Array=[]

func _sample_remote() -> void:
	if sampling and game!=null and game.remote_motion.size()>0:
		remote_samples.append(float(game.remote_motion.values()[0]["display_distance"]))

func _initialize() -> void:
	call_deferred("run")

func run() -> void:
	host_mode="--host" in OS.get_cmdline_user_args()
	game=load("res://scenes/main.tscn").instantiate()
	root.add_child(game)
	game.audio.set_volume(0.0,true)
	physics_frame.connect(_sample_remote)
	game.settings.difficulty="Normal" if host_mode else "Easy"
	game.menus.hide_menu()
	game.lan_ui.lobby_view()
	if host_mode:
		assert(game.lan.host("Host")==OK)
		game.lan.room_changed.connect(_maybe_start)
	else:
		assert(game.lan.join("127.0.0.1","Guest")==OK)
	await game.lan.race_started
	await create_timer(1.2).timeout
	assert(game.lan.running and game.playing and game.travel>10)
	assert(game.wide_active and game.wide_runner!=null)
	assert(game.wide_runner.player_s>10.0 and game.wide_runner.shield>0)
	assert(game.wide_runner.style_id==game.lan.style and game.lan.style=="cruise")
	assert(game.wide_runner.layout_rng.seed==game.lan_seed)
	assert(game.wide_runner.wide_scatter!=null and game.wide_runner.wide_interceptors!=null)
	assert(game.lan.racers.size()==2 and game.remote_cars.size()==1 and game.remote_motion.size()==1)
	var remote_node:Node3D=game.remote_cars.values()[0]
	assert(remote_node.get_node_or_null("Visual")!=null and remote_node.get_node_or_null("DistanceLabel")!=null)
	var motion:Dictionary=game.remote_motion.values()[0]
	assert(motion.has("display_distance") and motion.has("display_x") and motion.has("speed"))
	assert(remote_node.visible and absf(float(remote_node.get_meta("difference",999.0)))<=34.0)
	var any_racer:Dictionary=game.lan.racers.values()[0]
	assert(any_racer.has("air") and any_racer.has("paint") and any_racer.has("lives"))
	assert(game.lan_ui.standings.visible)
	assert(game.lan.difficulty=="Hard" and game.active_difficulty=="Hard")
	assert(game.wave_director.preset.id=="Hard")
	assert(game.settings.difficulty==("Normal" if host_mode else "Easy"))
	assert(game.day_cycle.phase==DayCycle.phase_name(game.day_cycle.cycle_time))
	assert(game.day_cycle.cycle_time>DayCycle.RACE_START_SECONDS+0.5)
	assert(absf(game.day_cycle.cycle_time-(DayCycle.RACE_START_SECONDS+game.lan.elapsed))<2.0)
	assert(game.lan_ui.difficulties.disabled and game.lan_ui.styles.disabled)
	assert(game.lan_ui.difficulties.get_item_text(game.lan_ui.difficulties.selected)=="Hard")
	assert(game.lan_ui.styles.get_item_text(game.lan_ui.styles.selected)=="CRUISE")
	# Remote car distance must ease forward every physics frame, not snap at snapshot rate.
	remote_samples.clear()
	sampling=true
	await create_timer(0.3).timeout
	sampling=false
	assert(remote_samples.size()>=8)
	var max_remote_step:=0.0
	for i in range(1,remote_samples.size()):
		max_remote_step=maxf(max_remote_step,absf(remote_samples[i]-remote_samples[i-1]))
	assert(remote_samples[-1]>remote_samples[0] and max_remote_step<2.5,"remote car jittered: max step %.2f" % max_remote_step)
	# Wide LAN wipeout spends a life, respawns with a shield/mercy window, and keeps racing.
	game.wide_runner.shield=0
	game.wide_runner.wiped_out=true
	game._on_wide_lan_wipeout()
	assert(not game.wide_runner.wiped_out and game.wide_runner.shield==1 and game.wide_runner.invuln>=2.0)
	await create_timer(0.35).timeout
	assert(int(game.lan.racers[game.multiplayer.get_unique_id()].lives)==4)
	if host_mode:
		await create_timer(0.4).timeout
		var before: String=game.lan.difficulty
		game.lan.set_difficulty("Easy")
		assert(game.lan.difficulty==before)
		var before_style: String=game.lan.style
		game.lan.set_style("gauntlet")
		assert(game.lan.style==before_style)
		game.lan.finish_match()
		await create_timer(0.35).timeout
		assert(not game.lan.running and game.lan_ui.card.visible)
		game.lan.set_difficulty("Easy")
		game.lan.set_style("bounty")
		game.lan.start("Distance","Easy")
		await game.lan.race_started
		await _check_rematch()
		await create_timer(0.45).timeout
		game.lan.finish_match()
		await create_timer(0.25).timeout
	else:
		await game.lan.finished
		await game.lan.race_started
		await _check_rematch()
		await game.lan.finished
	await create_timer(0.25).timeout
	assert(not game.lan.running and game.lan_ui.card.visible)
	print("LAN GAME INTEGRATION PASSED: wide 7-lane host race, synced seed/difficulty/style, smooth remote car, day cycle, locked selectors and rematch")
	game.lan.close()
	quit()

func _maybe_start() -> void:
	if not started_round and game.lan.racers.size()==2 and not game.lan.running and game.lan.countdown==0:
		started_round=true
		game.lan.set_difficulty("Hard")
		game.lan.start("Sprint","Hard")

func _check_rematch() -> void:
	round_count+=1
	await create_timer(1.0).timeout
	assert(game.lan.running and game.playing)
	assert(game.lan.difficulty=="Easy" and game.active_difficulty=="Easy" and game.lan.style=="bounty")
	assert(game.wide_active and game.wide_runner.style_id=="bounty" and game.wide_runner.player_s>5.0)
	assert(game.wave_director.preset.id=="Easy")
	assert(game.settings.difficulty==("Normal" if host_mode else "Easy"))
	assert(game.day_cycle.phase==DayCycle.phase_name(game.day_cycle.cycle_time))
	assert(absf(game.day_cycle.cycle_time-(DayCycle.RACE_START_SECONDS+game.lan.elapsed))<2.0)
	assert(game.lan_ui.difficulties.disabled and game.lan_ui.styles.disabled)
	assert(game.lan_ui.difficulties.get_item_text(game.lan_ui.difficulties.selected)=="Easy")
	assert(game.lan_ui.styles.get_item_text(game.lan_ui.styles.selected)=="BOUNTY")
	print("LAN phase: ", game.day_cycle.phase, " clock=", snappedf(fposmod(game.day_cycle.cycle_time,DayCycle.DAY_CYCLE_SECONDS),0.01), " elapsed=", snappedf(game.lan.elapsed,0.01))
