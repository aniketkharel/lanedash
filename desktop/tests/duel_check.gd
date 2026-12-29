extends SceneTree

var game: Node

func _initialize() -> void:
	call_deferred("run")

func run() -> void:
	game=load("res://scenes/main.tscn").instantiate()
	root.add_child(game)
	await process_frame
	await process_frame
	game.audio.set_volume(0.0,true)
	var multiplayer_button: Button=game.menus.home.get_node("DailyRow/Lan")
	assert(multiplayer_button.text=="MULTIPLAYER")
	multiplayer_button.pressed.emit()
	assert(game.mp_hub.visible and game.mp_hub.main_box.visible and game.mp_hub._view=="main")
	assert(not game.menus.screen.visible)
	# LAN lives inside the Multiplayer hub and Back returns to the hub.
	game.mp_hub.lan_requested.emit()
	assert(game.lan_ui.visible and not game.mp_hub.visible)
	game.lan_ui.back_requested.emit()
	assert(game.mp_hub.visible and game.mp_hub._view=="main" and not game.lan_ui.visible)
	# Bot Duel setup.
	game.mp_hub.open_duel_setup()
	assert(game.mp_hub.setup_box.visible and game.mp_hub._view=="setup")
	game.mp_hub.mode_select.select(0)
	game.mp_hub.rival_select.select(1)
	game.mp_hub.diff_select.select(0)
	game.mp_hub.style_select.select(0)
	game.mp_hub._refresh_duel_info()
	game.mp_hub._start_duel()
	assert(game.duel!=null and game.duel_counting and game.mp_hub.countdown_label.visible)
	assert(game.duel.bot_count==2 and game.duel.mode=="Distance" and game.duel.difficulty=="Easy" and game.duel.style=="cruise")
	var waited:=0.0
	while game.duel_counting and waited<5.0:
		await create_timer(0.1).timeout
		waited+=0.1
	assert(game.duel_active and game.duel!=null and game.duel.running and game.playing and game.wide_active)
	assert(game.wide_runner.style_id=="cruise" and game.wide_runner.layout_rng.seed==game.duel_seed)
	assert(game.duel.racers.size()==3 and game.duel_cars.size()==2)
	assert(game.mp_hub.standings.visible and game.mp_hub.leave_button.visible and not game.mp_hub.card.visible)
	await create_timer(1.4).timeout
	for id in game.duel.bots:
		var st:Dictionary=game.duel.bots[id]
		assert(float(st["distance"])>8.0 and int(game.duel.racers[id]["score"])>0)
		assert(is_finite(float(st["u"])) and is_finite(float(st["score"])) and is_finite(float(st["speed"])))
	assert(float(game.duel.racers[1]["distance"])>10.0)
	assert(game.mp_hub.standings.text.contains("YOU") and game.mp_hub.standings.text.contains("BLAZE"))
	# Bots use nitro bursts and ramp jumps like the interceptor AI.
	for id in game.duel.bots:
		game.duel.bots[id]["sprint_timer"]=0.0
	await create_timer(0.25).timeout
	var any_boost:=false
	for id in game.duel.bots:
		if float(game.duel.bots[id]["boost_timer"])>0.0:
			any_boost=true
	assert(any_boost,"a bot should trigger its nitro burst")
	# Wipeout costs a life, then the racer respawns and keeps racing.
	var lives_before:=int(game.duel.racers[1]["lives"])
	game.wide_runner.shield=1
	game.wide_runner.wiped_out=true
	game._on_wide_duel_wipeout()
	assert(not game.wide_runner.wiped_out and game.wide_runner.shield==1 and game.wide_runner.invuln>=2.0)
	assert(int(game.duel.racers[1]["lives"])==lives_before-1)
	# Distance format finishes when a racer crosses the target and shows results.
	game.duel.finish_distance=float(game.duel.racers[1]["distance"])+6.0
	var finish_guard:=0.0
	while game.duel_active and finish_guard<3.0:
		await create_timer(0.1).timeout
		finish_guard+=0.1
	assert(not game.duel_active and game.mp_hub.results_box.visible and game.mp_hub._view=="results")
	assert(game.mp_hub.results_text.text.contains("YOU") and game.mp_hub.results_text.text.contains("DISTANCE"))
	# Rematch re-enters countdown with the same setup; leaving returns to the hub.
	game.mp_hub.duel_requested.emit(game.mp_hub._current_config.duplicate())
	assert(game.duel_counting and game.duel!=null and game.duel.bot_count==2)
	game._leave_duel_to_hub()
	await process_frame
	await process_frame
	assert(game.mp_hub.visible and game.mp_hub._view=="main" and not game.duel_counting and not game.duel_active)
	print("BOT DUEL PASSED: multiplayer hub, LAN entry, 2 smart rivals, boost, lives/respawn, results and rematch")
	quit()
