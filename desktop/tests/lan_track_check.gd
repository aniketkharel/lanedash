extends SceneTree
const Director=preload("res://src/game/wave_director.gd")
const Progress=preload("res://src/game/run_progress.gd")

func _initialize() -> void:
	var slow:=track(0.37,false)
	var fast:=track(0.91,true)
	assert(slow.size()==fast.size())
	for index in range(slow.size()):
		assert(slow[index].kind==fast[index].kind and slow[index].lane==fast[index].lane)
		assert(absf(slow[index].distance-fast[index].distance)<0.02)
	print("LAN TRACK PASSED: ",slow.size()," seeded encounters across different speeds and perk states")
	quit()

func track(step: float, surge: bool) -> Array:
	var director:=Director.new()
	var rng:=RandomNumberGenerator.new()
	rng.seed=42
	var progress:=Progress.new()
	var trails:Dictionary={}
	var rows:Array=[]
	var distance:=0.0
	while distance<1800:
		distance+=step
		if surge and distance>500 and distance<501: progress.surge_queued=true
		director.advance(step,distance,progress,trails,rng,func(kind,lane,z,trail=-1):
			if trail<100000: rows.append({"kind":kind,"lane":lane,"distance":distance-z}),func(_message):pass,true)
	return rows
