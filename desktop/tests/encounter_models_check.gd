extends SceneTree
const Pool=preload("res://src/render/encounter_pool.gd")
const GroundGlow=preload("res://src/render/ground_glow.gd")
const Library=preload("res://assets/models/model_library.tres")

func _initialize() -> void:
	call_deferred("run")

func run() -> void:
	var parent:=Node3D.new()
	root.add_child(parent)
	var pool:=Pool.new()
	pool.build(parent,Library,GroundGlow.new())
	var count:=get_node_count()
	var cargo:=pool.acquire("cargo")
	assert(cargo.visible and cargo.find_child("Crate")!=null)
	pool.release(cargo)
	assert(pool.acquire("cargo")==cargo)
	var tire:=pool.acquire("tire")
	for start in [-2.35,2.35]:
		tire.position=Vector3(start,0,-100)
		tire.configure(start)
		assert(tire.indicator.visible)
		while tire.position.z<-20.0:
			tire.position.z+=0.5
			tire.advance(1.0/60.0)
			assert(absf(tire.position.x)<=absf(start)+0.01)
			assert(absf(tire.position.x+start)>2.0)
		assert(is_zero_approx(tire.position.x) and not tire.indicator.visible)
	pool.release(tire)
	assert(pool.acquire("tire")==tire)
	pool.reset()
	assert(not tire.visible and not cargo.visible)
	assert(get_node_count()==count)
	_check_rewards()
	print("ENCOUNTER MODELS PASSED: pooled cargo, two safe tyre directions, encounter bonus and optional coins")
	quit()

func _check_rewards() -> void:
	var game: Node=load("res://scenes/main.tscn").instantiate()
	root.add_child(game)
	game.audio.set_volume(0.0,true)
	game.settings.boss_enabled=false
	game.settings.contract="standard"
	game.objectives.profile_path=OS.get_temp_dir().path_join("lane-dash-desktop/encounter-reward-check.cfg")
	game.reset("Normal")
	game.objectives.active=false
	game.progress.streak=16
	game.progress.multiplier=5
	game.progress.shield=1
	game.spawn("coin",0,2.5)
	game._physics_process(1.0/60.0)
	assert(game.progress.shield==1 and game.progress.multiplier==5)
	game.trails[9000]={"remaining":1,"missed":false}
	game.spawn("coin",0,2.5,9000)
	game._physics_process(1.0/60.0)
	assert(game.progress.shield==0 and not game.trails.has(9000))
	game.progress.multiplier=1
	game.progress.style=0.0
	game.wave_director.encounter_progress[99]={"remaining":1,"clean":true,"label":"TEST","bonus":150}
	game.trails[9001]={"remaining":1,"missed":false,"encounter":99}
	var before: float=game.progress.points
	game.resolve_trail(9001,true)
	assert(is_equal_approx(game.progress.points-before,150.0))
	before=game.progress.points
	game.resolve_trail(9001,true)
	assert(is_equal_approx(game.progress.points,before))
	game.audio.stop_all()
	game.music.stop_race()
	game.free()
