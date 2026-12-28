extends RefCounted
const Difficulty = preload("res://src/game/difficulty.gd")
const Encounters = preload("res://src/game/encounter_patterns.gd")
const FIRST_PATTERN_WAVE := 6
const TRAIL_OFFSET := 6.0
const LANE_CHANGE_SECONDS := 0.62
const COIN_TRAIL_LENGTH := 12.0
const MAX_HEAT_MULTIPLIER := 1.15

var row: float = 0
var wave: int = 0
var last_ammo: int = 0
var last_nitro: int = 0
var preset: Dictionary = Difficulty.preset("Normal")
var spacing_scale: float = 1.0
var contract_speed_scale: float = 1.0
var track_rng := RandomNumberGenerator.new()
var track_seeded: bool = false
var safe_lane: int = 1
var pattern: Dictionary = {}
var pattern_step: int=0
var pattern_index: int=0
var pattern_order: Array[int]=Encounters.order()
var pattern_direction: int=1
var pattern_attack_lane: int=0
var next_pattern_wave: int=FIRST_PATTERN_WAVE
var previous_wave_distance: float=0.0
var active_pattern_id: int=0
var encounter_progress: Dictionary={}

func set_difficulty(value: String = "Normal") -> void:
	preset = Difficulty.preset(value)

func set_contract_spacing(scale: float, speed_scale: float=-1.0) -> void:
	spacing_scale=clampf(scale,0.5,1.5)
	# Keep the existing one-argument call safe for contracts with extra speed.
	contract_speed_scale=clampf(speed_scale,1.0,2.0) if speed_scale>0.0 else (1.48 if spacing_scale<0.999 else 1.0)

func reset() -> void:
	row=0
	wave=0
	last_ammo=0
	last_nitro=0
	safe_lane=1
	pattern={}
	pattern_step=0
	pattern_index=0
	pattern_order=Encounters.order()
	pattern_direction=1
	pattern_attack_lane=0
	next_pattern_wave=FIRST_PATTERN_WAVE
	previous_wave_distance=0.0
	track_seeded=false
	active_pattern_id=0
	encounter_progress.clear()

func choose_obstacle(travel: float, rng: RandomNumberGenerator) -> String:
	if wave%9==0: return "ramp"
	var chance := rng.randf()
	if travel>float(preset.roadblock_unlock) and chance<0.20: return "roadblock"
	if travel>float(preset.cone_pair_unlock) and chance<0.38: return "cone_pair"
	if chance<0.60: return "cone"
	if chance<0.78: return "left" if rng.randf()<0.5 else "right"
	return "barrier"

func maximum_pace(distance: float) -> float:
	var base:=minf(float(preset.max_speed),float(preset.start_speed)+distance*float(preset.speed_per_metre))
	return base*Difficulty.BOOST_MULTIPLIER*Difficulty.SLINGSHOT_MULTIPLIER*contract_speed_scale*MAX_HEAT_MULTIPLIER

func lane_change_gap(distance: float) -> float:
	return ceilf(maximum_pace(distance)*LANE_CHANGE_SECONDS+COIN_TRAIL_LENGTH)

func approach_distance() -> float:
	var maximum:=float(preset.max_speed)*Difficulty.BOOST_MULTIPLIER*Difficulty.SLINGSHOT_MULTIPLIER*contract_speed_scale*MAX_HEAT_MULTIPLIER
	return maxf(105.0,ceilf(maximum*1.25))

func choice_clearance(distance: float) -> float:
	# A choice gate must allow cross-road steering before and after the decision.
	return maxf(28.0,ceilf(maximum_pace(distance)*0.75+8.0))

func _next_lane() -> int:
	if safe_lane+pattern_direction not in [0,1,2]:
		pattern_direction=-pattern_direction
	return safe_lane+pattern_direction

func _other_lanes() -> Array[int]:
	var lanes: Array[int]=[]
	for lane in range(3):
		if lane!=safe_lane:
			lanes.append(lane)
	return lanes

func _start_pattern(notify: Callable) -> void:
	if pattern_index>=pattern_order.size():
		var last: int=pattern_order.back()
		for i in range(pattern_order.size()-1,0,-1):
			var j:=track_rng.randi_range(0,i)
			var swap:=pattern_order[i]
			pattern_order[i]=pattern_order[j]
			pattern_order[j]=swap
		if pattern_order[0]==last:
			pattern_order[0]=pattern_order[1]
			pattern_order[1]=last
		pattern_index=0
	pattern=Encounters.choose(pattern_order[pattern_index])
	pattern_index+=1
	pattern_step=0
	pattern_direction=-1 if track_rng.randf()<0.5 else 1
	var options:=_other_lanes()
	pattern_attack_lane=options[track_rng.randi_range(0,options.size()-1)]
	active_pattern_id=wave
	encounter_progress[wave]={"label":str(pattern.label),"remaining":pattern.rows.size(),"clean":true,"bonus":pattern.rows.size()*50}
	notify.call(str(pattern.label))

func _end_pattern() -> void:
	pattern={}
	pattern_step=0
	next_pattern_wave=wave+3
	active_pattern_id=0

func resolve_encounter(id: int, clean: bool) -> Dictionary:
	if not encounter_progress.has(id):
		return {}
	var state: Dictionary=encounter_progress[id]
	state.remaining-=1
	state.clean=bool(state.clean) and clean
	if int(state.remaining)>0:
		return {}
	encounter_progress.erase(id)
	return state if bool(state.clean) else {}

func advance(dx: float, travel: float, progress, trails: Dictionary, rng: RandomNumberGenerator, spawn: Callable, notify: Callable, shared_track: bool=false, reserved_distance: float=INF) -> void:
	if not track_seeded:
		# Isolate road generation from input-driven reloads, boss RNG and effects.
		track_rng.seed=rng.seed
		safe_lane=track_rng.randi_range(0,2)
		track_seeded=true
	row-=dx
	while row<=0.0:
		var wave_distance:=travel+row
		var offset: float=-row
		_generate_row(wave_distance,offset,progress,trails,spawn,notify,shared_track,reserved_distance)

func _generate_row(wave_distance: float, offset: float, progress, trails: Dictionary, spawn: Callable, notify: Callable, shared_track: bool, reserved_distance: float) -> void:
	var gap: float=lerpf(float(preset.spacing_early),float(preset.spacing_late),clampf(wave_distance/1750,0,1))*spacing_scale
	var lead:=approach_distance()
	wave+=1
	var reserved: bool=absf(wave_distance+lead-reserved_distance)<=choice_clearance(wave_distance+lead)+10.0
	if reserved:
		# The gate has a completely open approach. Defer a partially queued pattern.
		if not pattern.is_empty():
			encounter_progress.erase(active_pattern_id)
			active_pattern_id=0
			pattern_index=maxi(0,pattern_index-1)
			pattern={}
			pattern_step=0
			next_pattern_wave=wave+1
		_spawn_pickup(offset,lead,safe_lane,spawn)
		previous_wave_distance=wave_distance
		row+=maxf(gap,18.0)
		return
	if pattern.is_empty() and wave>=next_pattern_wave:
		_start_pattern(notify)
	var encounter_id:=active_pattern_id

	var lanes: Array[int]=[]
	var kinds: Array[String]=[]
	var ramp_lane: int=-1
	var extra_kind: String=""
	var extra_lane: int=-1
	if pattern.is_empty():
		# A new coin lane may be selected only when the previous row left time to move.
		if wave>1 and wave_distance-previous_wave_distance>=lane_change_gap(wave_distance) and track_rng.randf()<0.55:
			safe_lane=_next_lane()
		var options:=_other_lanes()
		var blocked_lane:=options[track_rng.randi_range(0,options.size()-1)]
		var kind:=choose_obstacle(wave_distance,track_rng)
		if kind in ["left","right"]:
			kind="left" if safe_lane<blocked_lane else "right"
		if kind=="ramp":
			ramp_lane=safe_lane
		else:
			lanes.append(blocked_lane)
			kinds.append(kind)
			if wave_distance>float(preset.double_block_unlock) and wave%int(preset.double_block_every)==0:
				lanes.append(options[0] if options[1]==blocked_lane else options[1])
				kinds.append("cone")
	else:
		var steps: Array=pattern.rows
		var step: Dictionary=steps[pattern_step]
		if bool(step.get("move",false)) or (bool(step.get("edge",false)) and safe_lane==1):
			safe_lane=_next_lane()
		var options:=_other_lanes()
		# Keep the demolition and beam targets aligned in one lane.
		var primary:=pattern_attack_lane if pattern_attack_lane in options else options[0]
		var secondary:=options[0] if options[1]==primary else options[1]
		var kind:=Encounters.available_hazard(str(step.primary),wave_distance,preset)
		if kind=="tire":
			# Both occupied lanes are outside the reserved safe edge lane.
			primary=2-safe_lane
		if kind in ["left","right"]:
			kind="left" if safe_lane<primary else "right"
		if not kind.is_empty():
			lanes.append(primary)
			kinds.append(kind)
		if step.has("secondary") and wave_distance>=float(preset.double_block_unlock):
			lanes.append(secondary)
			kinds.append(Encounters.available_hazard(str(step.secondary),wave_distance,preset))
		if step.has("extra"):
			extra_kind=Encounters.available_hazard(str(step.extra),wave_distance,preset)
			extra_lane=primary
		if bool(step.get("ramp",false)):
			ramp_lane=safe_lane
		if step.has("gap"):
			gap=maxf(float(step.gap),gap*0.65)
		pattern_step+=1
		if pattern_step>=steps.size():
			_end_pattern()
		elif bool(steps[pattern_step].get("move",false)) or (bool(steps[pattern_step].get("edge",false)) and safe_lane==1):
			gap=maxf(gap,lane_change_gap(wave_distance+100.0))

	var free_lane:=safe_lane
	for i in range(kinds.size()):
		spawn.call(kinds[i],lanes[i],-lead+offset)
	if extra_lane>=0:
		spawn.call(extra_kind,extra_lane,-lead-4.0+offset)
	if ramp_lane>=0:
		spawn.call("ramp",ramp_lane,-lead+offset)
	trails[wave]={"remaining":4,"missed":false,"encounter":encounter_id}
	for i in range(4):
		spawn.call("coin",free_lane,-lead+TRAIL_OFFSET-i*4+offset,wave)
	_spawn_pickup(offset,lead,free_lane,spawn)

	# Local perk rewards fill the existing trail; they never move the shared base track.
	if progress.surge_queued:
		progress.surge_queued=false
		var surge_id:=1000000+wave
		var extra_count:=3 if shared_track else 4
		trails[surge_id]={"remaining":extra_count,"missed":false}
		for i in range(extra_count):
			spawn.call("coin",free_lane,-lead+4.0-i*4+offset,surge_id)
		notify.call("STYLE SURGE / COIN RUSH")
	previous_wave_distance=wave_distance
	row+=maxf(gap,18.0)

func _spawn_pickup(offset: float, lead: float, lane: int, spawn: Callable) -> void:
	if wave==3 or (wave>3 and wave-last_ammo>=int(preset.pickup_repeat)):
		spawn.call("ammo",lane,-lead-10.0+offset)
		last_ammo=wave
	elif wave==5 or (wave>5 and wave-last_nitro>=int(preset.pickup_repeat)):
		spawn.call("nitro",lane,-lead-10.0+offset)
		last_nitro=wave
