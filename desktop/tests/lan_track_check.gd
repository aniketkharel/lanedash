extends SceneTree
const Director=preload("res://src/game/wave_director.gd")
const Progress=preload("res://src/game/run_progress.gd")
const Difficulty=preload("res://src/game/difficulty.gd")
const HAZARD_KINDS=["cone","cone_pair","roadblock","barrier","left","right"]

func _initialize() -> void:
	var counts: Dictionary={}
	for id in Difficulty.IDS:
		var slow:=track(0.37,false,id)
		var fast:=track(0.91,true,id)
		assert(slow.size()==fast.size())
		for index in range(slow.size()):
			assert(slow[index].kind==fast[index].kind and slow[index].lane==fast[index].lane)
			assert(absf(slow[index].distance-fast[index].distance)<0.02)
		_check_safe_lanes(slow,id)
		_check_pickups(slow,id)
		counts[id]=slow.size()
	assert(int(counts["Normal"])==290)
	assert(int(counts["Easy"])!=int(counts["Hard"]))
	print("LAN TRACK PASSED: ",counts," seeded encounters across step sizes, perks and all difficulties")
	quit()

func track(step: float, surge: bool, difficulty: String) -> Array:
	var director:=Director.new()
	director.set_difficulty(difficulty)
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
			if trail<100000: rows.append({"kind":kind,"lane":lane,"distance":distance-z,"wave":director.wave}),func(_message):pass,true)
	return rows

func _check_safe_lanes(rows: Array, id: String) -> void:
	var covered: Dictionary={}
	var waves: Dictionary={}
	for row in rows:
		var wave: int=int(row.wave)
		if not waves.has(wave):
			waves[wave]={}
		if row.kind in HAZARD_KINDS:
			waves[wave][int(row.lane)]=true
	for wave in waves:
		assert(waves[wave].size()<3,"%s wave %d blocks every lane" % [id,wave])

func _check_pickups(rows: Array, id: String) -> void:
	var repeat: int=int(Difficulty.preset(id).pickup_repeat)
	for kind in ["ammo","nitro"]:
		var waves: Array[int]=[]
		for row in rows:
			if row.kind==kind:
				waves.append(int(row.wave))
		assert(waves.size()>0)
		assert(waves[0]==(3 if kind=="ammo" else 5),"%s first %s wave %d" % [id,kind,waves[0]])
		for i in range(1,waves.size()):
			assert(waves[i]-waves[i-1]>=repeat,"%s %s repeat gap %d < %d" % [id,kind,waves[i]-waves[i-1],repeat])
