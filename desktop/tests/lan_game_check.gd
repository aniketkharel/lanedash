extends SceneTree
var game: Node
var host_mode: bool
func _initialize() -> void:
	call_deferred("run")
func run() -> void:
	host_mode="--host" in OS.get_cmdline_user_args()
	game=load("res://scenes/main.tscn").instantiate()
	root.add_child(game)
	game.audio.set_volume(0.0,true)
	game.menus.hide_menu()
	game.lan_ui.lobby_view()
	if host_mode:
		assert(game.lan.host("Host")==OK)
		game.lan.room_changed.connect(func():
			if game.lan.racers.size()==2 and not game.lan.running and game.lan.countdown==0: game.lan.start("Sprint"))
	else: assert(game.lan.join("127.0.0.1","Guest")==OK)
	await game.lan.race_started
	await create_timer(2.0).timeout
	assert(game.lan.running and game.playing and game.travel>10)
	assert(game.lan.racers.size()==2 and game.remote_cars.size()==1)
	assert(game.lan_ui.standings.visible)
	if host_mode:
		await create_timer(0.5).timeout
		game.lan.finish_match()
	else:
		await game.lan.finished
	await create_timer(0.25).timeout
	assert(not game.lan.running and game.lan_ui.card.visible)
	print("LAN GAME INTEGRATION PASSED")
	game.lan.close()
	quit()
