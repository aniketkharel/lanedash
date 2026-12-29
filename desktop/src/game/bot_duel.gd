extends RefCounted
## Offline Bot Duel: 1-3 smart AI racers sharing the wide highway. They use the same lane
## planner / spring steering / nitro bursts / ramp jumps as the interceptors, and race the
## player through Distance, Sprint or Knockout formats with lives and results.

const Difficulty = preload("res://src/game/difficulty.gd")
const WideRunner = preload("res://src/render/routes/wide_runner.gd")
const LANES := [-7.05,-4.70,-2.35,0.0,2.35,4.70,7.05]
const LANE_COUNT := 7
const BOT_NAMES := ["BLAZE","VANTA","RIFT"]
const BOT_PAINTS := [1,2,3]
const START_LANES := [2,4,1,5]

signal finished(results: Array)

var mode: String="Distance"
var difficulty: String="Normal"
var style: String="cruise"
var bot_count: int=2
var running: bool=false
var countdown: float=0.0
var elapsed: float=0.0
var next_cut: float=15.0
var seed_value: int=0
var finish_distance: float=1200.0
var sprint_time: float=60.0
var cut_interval: float=15.0
var racers: Dictionary={}
var bots: Dictionary={}
var results: Array=[]
var preset: Dictionary={}
var style_cfg: Dictionary={}

func resolve_style(value: String) -> String:
	var wanted:=value.to_lower()
	return wanted if wanted in ["cruise","bounty","gauntlet"] else "cruise"

func configure(config: Dictionary, paint: int) -> void:
	mode=str(config.get("mode","Distance"))
	if not mode in ["Distance","Sprint","Knockout"]:
		mode="Distance"
	difficulty=Difficulty.resolve(str(config.get("difficulty","Normal")))
	style=resolve_style(str(config.get("style","cruise")))
	bot_count=clampi(int(config.get("bots",2)),1,3)
	preset=Difficulty.preset(difficulty)
	style_cfg=WideRunner.RACE_STYLES.get(style,WideRunner.RACE_STYLES["cruise"])
	seed_value=int(randi())
	if seed_value==0:
		seed_value=1
	countdown=2.6
	running=false
	elapsed=0.0
	next_cut=cut_interval
	results=[]
	racers={}
	bots={}
	var max_shield:=int(style_cfg["max_shield"])
	var rng:=RandomNumberGenerator.new()
	rng.seed=seed_value
	racers[1]={"name":"YOU","distance":0.0,"score":0,"x":0.0,"boost":false,"lives":5,"eliminated":false,"shield":max_shield,"momentum":0.0,"air":0.0,"paint":clampi(paint,0,4)}
	for i in range(bot_count):
		var id:=2+i
		var lane_idx:int=int(START_LANES[i%START_LANES.size()])
		var lane_u:=float(LANES[lane_idx])
		var pace:=1.0
		match difficulty:
			"Easy":
				pace=0.93-0.03*float(i)
			"Hard":
				pace=1.035-0.022*float(i)
			_:
				pace=0.99-0.025*float(i)
		pace+=rng.randf_range(-0.015,0.015)
		var name:=str(BOT_NAMES[i%BOT_NAMES.size()])
		var bot_paint:=int(BOT_PAINTS[i%BOT_PAINTS.size()])
		var start_distance:=0.0 if i<2 else 5.0
		racers[id]={"name":name,"distance":start_distance,"score":0,"x":lane_u,"boost":false,"lives":5,"eliminated":false,"shield":max_shield,"momentum":0.0,"air":0.0,"paint":bot_paint}
		bots[id]={
			"distance":start_distance,"u":lane_u,"lane_vel":0.0,"speed":float(preset["start_speed"])*float(style_cfg["speed_scale"])*pace,
			"target_lane":lane_idx,"lane_timer":rng.randf_range(0.15,0.28),
			"boost_timer":0.0,"boost_cooldown":0.0,"sprint_timer":rng.randf_range(2.4,4.8),
			"shield":max_shield,"invuln":1.0,"lives":5,"eliminated":false,"score":0.0,
			"air_remaining":0.0,"air_elapsed":0.0,"air_height":0.0,"ramps":0,
			"pace":pace,"score_rate":rng.randf_range(6.6,8.2),"name":name,"paint":bot_paint,
			"rng":rng,
		}

func begin_race() -> void:
	running=true
	elapsed=0.0
	next_cut=cut_interval
	var base:=float(preset["start_speed"])*float(style_cfg["speed_scale"])
	for id in bots:
		var st:Dictionary=bots[id]
		st["speed"]=base*float(st["pace"])
		st["distance"]=0.0 if int(id)<4 else 5.0
		var racer:Dictionary=racers[id]
		racer["distance"]=st["distance"]

func update_local(state: Dictionary, dt: float, game) -> void:
	if not running:
		return
	elapsed+=dt
	var player:Dictionary=racers[1]
	if not bool(player["eliminated"]):
		player["distance"]=maxf(float(player["distance"]),minf(float(state.get("distance",0.0)),elapsed*Difficulty.max_rate(difficulty)+20.0))
		player["score"]=maxi(int(player["score"]),int(state.get("score",0)))
		player["x"]=clampf(float(state.get("x",0.0)),-7.7,7.7)
		player["boost"]=bool(state.get("boost",false))
		player["shield"]=clampi(int(state.get("shield",player["shield"])),0,5)
		player["momentum"]=clampf(float(state.get("momentum",0.0)),0.0,1.0)
		player["air"]=clampf(float(state.get("air",0.0)),0.0,4.5)
		player["paint"]=clampi(int(state.get("paint",player["paint"])),0,4)
	if game!=null and game.wide_runner!=null:
		for id in bots.keys():
			_update_bot(id,dt,game.wide_runner)
	_update_format()

func report_player_wipeout() -> void:
	if not running:
		return
	var player:Dictionary=racers[1]
	if bool(player["eliminated"]):
		return
	player["lives"]=maxi(0,int(player["lives"])-1)
	if int(player["lives"])==0:
		player["eliminated"]=true
	_update_format()

func _active_count() -> int:
	var count:=0
	for racer in racers.values():
		if not bool(racer["eliminated"]):
			count+=1
	return count

func _update_format() -> void:
	if not running:
		return
	if mode=="Distance":
		for racer in racers.values():
			if not bool(racer["eliminated"]) and float(racer["distance"])>=finish_distance:
				finish_match()
				return
	elif mode=="Sprint":
		if elapsed>=sprint_time:
			finish_match()
			return
	elif mode=="Knockout":
		if elapsed>=next_cut:
			next_cut+=cut_interval
			var order:=ranked()
			for i in range(order.size()-1,-1,-1):
				var cid:=int(order[i])
				if not bool(racers[cid]["eliminated"]):
					racers[cid]["eliminated"]=true
					if bots.has(cid):
						bots[cid]["eliminated"]=true
					break
	if _active_count()<=1:
		finish_match()

func finish_match() -> void:
	if not running:
		return
	running=false
	results=[]
	for id in ranked():
		results.append(racers[id].duplicate())
	finished.emit(results)

func ranked() -> Array:
	var ids:=racers.keys()
	ids.sort_custom(func(a,b):
		if bool(racers[a]["eliminated"])!=bool(racers[b]["eliminated"]):
			return not bool(racers[a]["eliminated"])
		if mode=="Distance":
			return float(racers[a]["distance"])>float(racers[b]["distance"])
		if int(racers[a]["score"])!=int(racers[b]["score"]):
			return int(racers[a]["score"])>int(racers[b]["score"])
		if float(racers[a]["distance"])!=float(racers[b]["distance"]):
			return float(racers[a]["distance"])>float(racers[b]["distance"])
		return int(a)<int(b))
	return ids

func _update_bot(id: int, dt: float, wr) -> void:
	var st:Dictionary=bots[id]
	var racer:Dictionary=racers[id]
	if bool(st["eliminated"]):
		racer["eliminated"]=true
		return
	var speed_scale:=float(style_cfg["speed_scale"])
	var base_start:=float(preset["start_speed"])*speed_scale
	var base_max:=float(preset["max_speed"])*speed_scale
	var base_per:=float(preset["speed_per_metre"])*speed_scale
	var base_speed:=minf(base_max,base_start+float(st["distance"])*base_per)
	var player_s: float=float(wr.player_s)
	var gap: float=float(st["distance"])-player_s
	st["boost_cooldown"]=maxf(0.0,float(st["boost_cooldown"])-dt)
	st["boost_timer"]=maxf(0.0,float(st["boost_timer"])-dt)
	st["invuln"]=maxf(0.0,float(st["invuln"])-dt)
	st["sprint_timer"]=float(st["sprint_timer"])-dt
	var bot_rng: RandomNumberGenerator=st["rng"]
	if float(st["boost_timer"])<=0.0 and float(st["boost_cooldown"])<=0.0 and (float(st["sprint_timer"])<=0.0 or gap<-8.0):
		var duration:=bot_rng.randf_range(1.4,2.0)
		if difficulty=="Hard":
			duration*=1.12
		elif difficulty=="Easy":
			duration*=0.90
		st["boost_timer"]=duration
		st["boost_cooldown"]=bot_rng.randf_range(3.2,4.6)
		st["sprint_timer"]=bot_rng.randf_range(4.2,6.4)
	var target:=base_speed*float(st["pace"])
	if gap<-20.0:
		target=maxf(target,base_speed*1.04)
	if gap>34.0:
		target=minf(target,base_speed*0.93)
	if float(st["boost_timer"])>0.0:
		target*=1.30
	target=clampf(target,12.0,110.0)
	var accel:=11.0*(1.7 if float(st["boost_timer"])>0.0 else 1.0)
	st["speed"]=move_toward(float(st["speed"]),target,accel*dt)
	var old_distance:=float(st["distance"])
	var new_distance:=old_distance+float(st["speed"])*dt
	st["distance"]=new_distance
	st["score"]=float(st["score"])+(new_distance-old_distance)*float(st["score_rate"])
	st["lane_timer"]=float(st["lane_timer"])-dt
	if float(st["lane_timer"])<=0.0:
		st["lane_timer"]=bot_rng.randf_range(0.28,0.40)
		st["target_lane"]=_choose_lane(st,gap,wr)
	var target_u:=float(LANES[int(st["target_lane"])])
	var desired:=clampf((target_u-float(st["u"]))*4.6,-8.5,8.5)
	st["lane_vel"]=move_toward(float(st["lane_vel"]),desired,23.0*dt)
	var new_u:=clampf(float(st["u"])+float(st["lane_vel"])*dt,float(LANES[0]),float(LANES[LANE_COUNT-1]))
	if absf(target_u-new_u)<0.02 and absf(float(st["lane_vel"]))<0.09:
		new_u=target_u
		st["lane_vel"]=0.0
	st["u"]=new_u
	if float(st["air_remaining"])>0.0:
		st["air_remaining"]=maxf(0.0,float(st["air_remaining"])-dt)
		st["air_elapsed"]=float(st["air_elapsed"])+dt
		var phase:=clampf(float(st["air_elapsed"])/1.2,0.0,1.0)
		st["air_height"]=sin(phase*PI)*3.15
		if float(st["air_remaining"])<=0.0:
			st["air_height"]=0.0
	else:
		st["air_height"]=0.0
		st["air_elapsed"]=0.0
		for item in wr.items:
			if not bool(item["alive"]) or str(item["group"])!="ramp":
				continue
			if absf(float(item["s"])-new_distance)<=1.4 and absf(float(item["u"])-new_u)<=1.35:
				st["air_remaining"]=1.2
				st["air_elapsed"]=0.0
				st["score"]=float(st["score"])+120.0
				st["ramps"]=int(st["ramps"])+1
				break
	if float(st["air_height"])<=0.55 and float(st["invuln"])<=0.0:
		for item in wr.items:
			if not bool(item["alive"]) or str(item["group"])!="hazard":
				continue
			if absf(float(item["s"])-new_distance)>=1.45:
				continue
			if absf(float(item["u"])-new_u)<float(item["width"])+0.25:
				st["shield"]=int(st["shield"])-1
				st["invuln"]=1.2
				st["speed"]=float(st["speed"])*0.78
				if int(st["shield"])<=0:
					st["lives"]=int(st["lives"])-1
					st["shield"]=1
					st["invuln"]=2.2
					if int(st["lives"])<=0:
						st["eliminated"]=true
				break
	racer["distance"]=float(st["distance"])
	racer["score"]=int(float(st["score"]))
	racer["x"]=float(st["u"])
	racer["boost"]=float(st["boost_timer"])>0.0
	racer["shield"]=int(st["shield"])
	racer["lives"]=int(st["lives"])
	racer["eliminated"]=bool(st["eliminated"])
	racer["air"]=float(st["air_height"])

func _lane_index(u: float) -> int:
	return clampi(roundi((u-LANES[0])/2.35),0,LANE_COUNT-1)

func _choose_lane(st: Dictionary, gap: float, wr) -> int:
	var current_target:=int(st["target_lane"])
	var current_lane:=_lane_index(float(st["u"]))
	var player_lane:=_lane_index(float(wr.car_u))
	var raw: Array[float]=[]
	var bot_s: float=float(st["distance"])
	for lane in range(LANE_COUNT):
		var lane_u:=float(LANES[lane])
		var cost:=0.0
		for item in wr.items:
			if not bool(item["alive"]):
				continue
			var rel:=float(item["s"])-bot_s
			if str(item["group"])=="hazard":
				if rel>=2.0 and rel<=52.0 and absf(float(item["u"])-lane_u)<=float(item["width"])+0.55:
					cost+=1000.0/(maxf(rel,0.0)+2.0)
			elif str(item["group"])=="ramp":
				if rel>=2.0 and rel<=28.0 and absf(float(item["u"])-lane_u)<=1.35:
					cost-=16.0
		if absf(lane_u-float(wr.car_u))<1.9 and absf(gap)<5.2:
			cost+=180.0
		cost+=absf(lane_u)*0.25
		raw.append(cost)
	var best:=current_target
	var best_eff:=raw[current_target]-24.0
	for lane in range(LANE_COUNT):
		if lane==current_target:
			continue
		var eff:=raw[lane]+absf(float(lane-current_target))*5.5
		if lane==current_lane:
			eff-=4.0
		if eff<best_eff:
			best_eff=eff
			best=lane
	if best!=current_target and raw[current_target]<85.0 and raw[best]>raw[current_target]-40.0:
		return current_target
	return best
