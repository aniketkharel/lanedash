extends SceneTree
const Director=preload("res://src/game/wave_director.gd")
const Progress=preload("res://src/game/run_progress.gd")
const Difficulty=preload("res://src/game/difficulty.gd")
const Collision=preload("res://src/game/collision.gd")
const Contract=preload("res://src/game/contract_manager.gd")

func _initialize() -> void:
	var counts: Dictionary={}
	for id in Difficulty.IDS:
		for contract_id in Contract.IDS:
			var slow:=track(0.37,false,id,contract_id,42)
			var fast:=track(0.91,true,id,contract_id,42)
			assert(slow.rows.size()==fast.rows.size())
			for index in range(slow.rows.size()):
				assert(slow.rows[index].kind==fast.rows[index].kind and slow.rows[index].lane==fast.rows[index].lane)
				assert(absf(slow.rows[index].distance-fast.rows[index].distance)<0.02)
			assert(slow.patterns==fast.patterns)
			_check_safe_route(slow,id,contract_id)
			_check_pickups(slow.rows,id)
			assert("SKY DROP" in slow.patterns and "SWITCHBACK" in slow.patterns and "DEMOLITION ALLEY" in slow.patterns)
			if contract_id=="standard":
				counts[id]=slow.rows.size()
		# Same safety properties across unrelated seeds.
		for seed_value in [17,123,887]:
			_check_safe_route(track(0.68,false,id,"standard",seed_value),id,"standard")
		_check_reserved_choice(id)
	assert(int(counts["Easy"])!=int(counts["Hard"]))
	_check_encounter_payout()
	print("ENCOUNTER TRACK PASSED: ",counts," rows/objects, all presets, contracts, seeded patterns, reachable coin routes")
	quit()

func _check_encounter_payout() -> void:
	var director:=Director.new()
	var progress:=Progress.new()
	var trails: Dictionary={}
	var rng:=RandomNumberGenerator.new()
	rng.seed=42
	var distance:=0.0
	while director.wave<14:
		distance+=1.0
		director.advance(1.0,distance,progress,trails,rng,func(_kind,_lane,_z,_trail=-1):pass,func(_message):pass)
	var first: int=trails[6].encounter
	assert(first>0 and trails[7].encounter==first and trails[8].encounter==first)
	assert(director.resolve_encounter(first,true).is_empty())
	assert(director.resolve_encounter(first,true).is_empty())
	assert(director.resolve_encounter(first,true).bonus==150)
	assert(director.resolve_encounter(first,true).is_empty())
	var second: int=trails[11].encounter
	assert(second>0)
	for i in range(4):
		assert(director.resolve_encounter(second,i!=1).is_empty())

func track(step: float, surge: bool, difficulty: String, contract_id: String, seed_value: int, reserved_distance: float=INF) -> Dictionary:
	var director:=Director.new()
	director.set_difficulty(difficulty)
	var contract:=Contract.preset(contract_id)
	director.set_contract_spacing(float(contract.spacing_scale),float(contract.speed_multiplier))
	var rng:=RandomNumberGenerator.new()
	rng.seed=seed_value
	var progress:=Progress.new()
	var trails:Dictionary={}
	var rows:Array=[]
	var patterns:Array=[]
	var distance:=0.0
	while distance<2200.0:
		var dx:=minf(step,2200.0-distance)
		distance+=dx
		if surge:
			# Simulate unrelated reload RNG and local perk rewards.
			rng.randf()
			if distance>500 and distance<501.0:
				progress.surge_queued=true
		director.advance(dx,distance,progress,trails,rng,func(kind,lane,z,trail=-1):
			if trail<100000: rows.append({"kind":kind,"lane":lane,"distance":distance-z,"wave":director.wave}),func(message):
				if message!="STYLE SURGE / COIN RUSH": patterns.append(message),not surge,reserved_distance)
	return {"rows":rows,"patterns":patterns,"lead":director.approach_distance()}

func _check_reserved_choice(difficulty: String) -> void:
	var director:=Director.new()
	director.set_difficulty(difficulty)
	var gate_distance:=315.0
	var result:=track(0.55,false,difficulty,"standard",42,gate_distance)
	var clearance:=director.choice_clearance(gate_distance)
	for item in result.rows:
		if Collision.is_hazard(item.kind) or item.kind in ["ramp","coin"]:
			assert(absf(float(item.distance)-gate_distance)>clearance,"%s gate overlaps %s" % [difficulty,item.kind])

func _check_safe_route(result: Dictionary, id: String, contract_id: String) -> void:
	var director:=Director.new()
	director.set_difficulty(id)
	var contract:=Contract.preset(contract_id)
	director.set_contract_spacing(float(contract.spacing_scale),float(contract.speed_multiplier))
	var waves: Dictionary={}
	for item in result.rows:
		var wave: int=int(item.wave)
		if not waves.has(wave):
			waves[wave]={"hazards":{},"coins":[],"tires":[]}
		if Collision.is_hazard(item.kind):
			waves[wave].hazards[item.lane]=true
			if item.kind=="tire":
				waves[wave].tires.append(item.lane)
		elif item.kind=="coin":
			waves[wave].coins.append(item)
	var previous_lane: int=-1
	var previous_distance: float=0.0
	for wave in waves:
		var record: Dictionary=waves[wave]
		assert(record.hazards.size()<3,"%s wave %d blocks every lane" % [id,wave])
		assert(record.coins.size()==4)
		var coin_lane: int=record.coins[0].lane
		var coin_distance: float=record.coins[0].distance
		for coin in record.coins:
			assert(coin.lane==coin_lane and not record.hazards.has(coin_lane))
		for tire_lane in record.tires:
			assert(coin_lane!=1 and int(tire_lane)==2-coin_lane,"rolling tyre route crosses the safe lane")
		if previous_lane>=0 and coin_lane!=previous_lane:
			assert(abs(coin_lane-previous_lane)==1)
			var wave_distance: float=coin_distance-float(result.lead)+6.0
			assert(coin_distance-previous_distance+0.02>=director.lane_change_gap(wave_distance),
				"%s %s wave %d requires an impossible lane change" % [id,contract_id,wave])
		previous_lane=coin_lane
		previous_distance=coin_distance

func _check_pickups(rows: Array, id: String) -> void:
	var repeat: int=int(Difficulty.preset(id).pickup_repeat)
	for kind in ["ammo","nitro"]:
		var waves: Array[int]=[]
		for item in rows:
			if item.kind==kind:
				waves.append(int(item.wave))
		assert(waves.size()>0)
		assert(waves[0]==(3 if kind=="ammo" else 5),"%s first %s wave %d" % [id,kind,waves[0]])
		for i in range(1,waves.size()):
			assert(waves[i]-waves[i-1]>=repeat,"%s %s repeat gap %d < %d" % [id,kind,waves[i]-waves[i-1],repeat])
