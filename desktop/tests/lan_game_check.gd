extends SceneTree
const Difficulty=preload("res://src/game/difficulty.gd")
const DayCycle=preload("res://src/render/day_cycle.gd")
var game: Node
var host_mode: bool
var started_round:=false
var round_count:=0

func _initialize() -> void:
	call_deferred("run")

func run() -> void:
	host_mode="--host" in OS.get_cmdline_user_args()
	game=load("res://scenes/main.tscn").instantiate()
	root.add_child(game)
	game.audio.set_volume(0.0,true)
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
	assert(game.lan.racers.size()==2 and game.remote_cars.size()==1)
	assert(game.lan_ui.standings.visible)
	assert(game.lan.difficulty=="Hard" and game.active_difficulty=="Hard")
	assert(game.wave_director.preset.id=="Hard")
	assert(game.settings.difficulty==("Normal" if host_mode else "Easy"))
	assert(game.day_cycle.phase==DayCycle.phase_name(game.day_cycle.cycle_time))
	assert(game.day_cycle.cycle_time>DayCycle.RACE_START_SECONDS+0.5)
	assert(absf(game.day_cycle.cycle_time-(DayCycle.RACE_START_SECONDS+game.lan.elapsed))<2.0)
	assert(game.lan_ui.difficulties.disabled)
	assert(game.lan_ui.difficulties.get_item_text(game.lan_ui.difficulties.selected)=="Hard")
	if host_mode:
		await create_timer(0.4).timeout
		var before: String=game.lan.difficulty
		game.lan.set_difficulty("Easy")
		assert(game.lan.difficulty==before)
		game.lan.finish_match()
		await create_timer(0.35).timeout
		assert(not game.lan.running and game.lan_ui.card.visible)
		game.lan.set_difficulty("Easy")
		game.lan.start("Distance","Easy")
		await game.lan.race_started
		await _check_rematch()
		game.lan.finish_match()
		await create_timer(0.25).timeout
	else:
		await game.lan.finished
		await game.lan.race_started
		await _check_rematch()
		await game.lan.finished
	await create_timer(0.25).timeout
	assert(not game.lan.running and game.lan_ui.card.visible)
	print("LAN GAME INTEGRATION PASSED: host difficulty, synced cycle, locked selector and rematch change")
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
	assert(game.lan.difficulty=="Easy" and game.active_difficulty=="Easy")
	assert(game.wave_director.preset.id=="Easy")
	assert(game.settings.difficulty==("Normal" if host_mode else "Easy"))
	assert(game.day_cycle.phase==DayCycle.phase_name(game.day_cycle.cycle_time))
	assert(absf(game.day_cycle.cycle_time-(DayCycle.RACE_START_SECONDS+game.lan.elapsed))<2.0)
	assert(game.lan_ui.difficulties.disabled)
	assert(game.lan_ui.difficulties.get_item_text(game.lan_ui.difficulties.selected)=="Easy")
	print("LAN phase: ", game.day_cycle.phase, " clock=", snappedf(fposmod(game.day_cycle.cycle_time,DayCycle.DAY_CYCLE_SECONDS),0.01), " elapsed=", snappedf(game.lan.elapsed,0.01))
