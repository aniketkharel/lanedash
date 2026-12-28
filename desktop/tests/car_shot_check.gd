extends SceneTree
func _initialize() -> void:
	call_deferred("run")
func run() -> void:
	var game=load("res://scenes/main.tscn").instantiate()
	root.add_child(game)
	game.audio.set_volume(0.0,true)
	game.reset()
	game.progress.unlocked=4
	game.velocity=1.0
	var left:Vector3=game.car.get_node("MuzzleLeft").global_position
	var right:Vector3=game.car.get_node("MuzzleRight").global_position
	assert(left.x<right.x and is_equal_approx(left.z,right.z))
	game.fire_volley()
	assert(game.rounds.size()==2)
	assert(game.rounds[0].origin.is_equal_approx(left) and game.rounds[1].origin.is_equal_approx(right))
	assert(game.rounds[0].target_x==0.0 and game.rounds[1].target_x==2.35)
	assert(not game.rounds[0].node.get_node("Trail").visible)
	game.spawn("cone",1,-16)
	var first:Node3D=game.objects.back().node
	game.spawn("cone",2,-16)
	var second:Node3D=game.objects.back().node
	for i in range(18): game._physics_process(1.0/60.0)
	assert(first.is_queued_for_deletion() and second.is_queued_for_deletion())
	game.reset()
	game.progress.unlocked=0
	game.car.position.x=-2.35
	var origin:Vector3=game.car.get_node("MuzzleCenter").global_position
	game.fire_volley()
	assert(game.rounds.size()==1 and game.rounds[0].origin.is_equal_approx(origin))
	print("CAR WEAPONS PASSED: single nose, twin headlights, adjacent-lane hits")
	quit()
