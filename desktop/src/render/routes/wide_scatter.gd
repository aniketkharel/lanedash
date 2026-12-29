extends RefCounted
## Scattershift chain reactions for the wide highway.
## Shooting or blasting a hazard sets it moving in 3D road space; when it reaches a nearby
## intact hazard it strikes it and keeps the chain going (max 4 links, +40 base per link).

const MAX_HITS := 4
const BONUS_PER_LINK := 40
const BASE_HIT_SCORE := 65
const GRAVITY := 12.5
const LANE_STEP := 2.35
const LANE_COUNT := 7
const LANES := [-7.05,-4.70,-2.35,0.0,2.35,4.70,7.05]
const ORANGE := Color("#ffb347")
const YELLOW := Color("#ffd166")
const CYAN := Color("#00f5d4")
const MOTION := {
	"cone":{"range":9.0,"arc":0.95,"spin":11.0,"forward":false},
	"cone_pair":{"range":9.0,"arc":0.85,"spin":9.0,"forward":false},
	"barrier":{"range":10.0,"arc":0.40,"spin":5.0,"forward":false},
	"roadblock":{"range":7.0,"arc":0.24,"spin":3.0,"forward":false},
	"cargo":{"range":38.0,"arc":0.65,"spin":6.0,"forward":true},
	"tire":{"range":38.0,"arc":0.35,"spin":16.0,"forward":true},
	"fuel":{"range":12.0,"arc":0.80,"spin":8.0,"forward":false},
	"warden_gate":{"range":7.0,"arc":0.24,"spin":3.0,"forward":false},
}
const LABELS := {
	"cone":"CONE SCATTER",
	"cone_pair":"CONES SCATTER",
	"barrier":"BARRICADE TO RAMP",
	"roadblock":"ROADBLOCK SCATTER",
	"cargo":"CARGO TUMBLE",
	"tire":"TYRE ROLL",
	"fuel":"FUEL BARREL",
	"warden_gate":"GATE SCATTER",
}
const COLORS := {
	"cone":Color("#ffd166"),
	"cone_pair":Color("#ffd166"),
	"barrier":Color("#45f4e6"),
	"roadblock":Color("#45f4e6"),
	"cargo":Color("#ffb347"),
	"tire":Color("#9fe8ff"),
	"fuel":Color("#ff7a3d"),
	"warden_gate":Color("#ffb347"),
}

var runner
var game_ref
var geometry
var movers: Array[Dictionary]=[]
var stats: Dictionary={
	"scatter_hits":0,
	"chains":0,
	"best_chain":1,
	"fuel_blasts":0,
	"ramps":0,
	"movers_done":0,
}

func build(wide_runner, game_node, shared_geometry) -> void:
	runner=wide_runner
	game_ref=game_node
	geometry=shared_geometry

func reset() -> void:
	clear()
	stats={
		"scatter_hits":0,
		"chains":0,
		"best_chain":1,
		"fuel_blasts":0,
		"ramps":0,
		"movers_done":0,
	}

func clear() -> void:
	for m in movers:
		var target: Dictionary=m.get("target",{})
		if not target.is_empty():
			target["scatter_reserved"]=false
		var node=m.get("node") as Node3D
		if node!=null and is_instance_valid(node):
			node.queue_free()
	movers.clear()

func has_movers() -> bool:
	return not movers.is_empty()

func _motion_for(kind: String) -> Dictionary:
	return MOTION.get(kind,MOTION["roadblock"])

func _register_hit(hits: int) -> void:
	stats["scatter_hits"]=int(stats["scatter_hits"])+1
	if hits>1:
		stats["chains"]=int(stats["chains"])+1
		stats["best_chain"]=maxi(int(stats["best_chain"]),hits)

func _award_hit(game, hits: int) -> int:
	var pts: int=runner._award(BASE_HIT_SCORE)
	if hits>1:
		pts+=runner._award(BONUS_PER_LINK*(hits-1))
	runner._bump_combo(game,1)
	_register_hit(hits)
	return pts

## Called for any hazard struck by a bullet or another piece of Scattershift debris.
func strike(game, item: Dictionary, direction: int=0, hits: int=1) -> void:
	if item.is_empty() or not bool(item.get("alive",false)) or str(item.get("group",""))!="hazard":
		return
	hits=clampi(hits,1,MAX_HITS)
	item["scatter_reserved"]=false
	item["alive"]=false
	item["scatter_hit"]=true
	var kind:=str(item.get("kind","roadblock"))
	var color: Color=COLORS.get(kind,YELLOW)
	var s: float=float(item["s"])
	var u: float=float(item["u"])
	var pts:=_award_hit(game,hits)
	var origin: Vector3=runner._scene_item_pos(item)
	game.particles.burst(origin,color,20+4*hits,1.0+0.08*hits)
	game.particles.burst(origin,YELLOW,10,0.85)
	game.audio.play_fx("smash",1.15+0.16*float(hits-1))
	game.camera_rig.add_trauma(0.1+0.05*float(hits-1))
	game.feedback.flash(0.06+0.03*float(hits-1))
	if hits>1:
		runner._show_message(game,"CHAIN x%d // +%d" % [hits,pts])
	else:
		runner._show_message(game,"%s +%d" % [str(LABELS.get(kind,"SCATTER")),pts])
	if kind=="barrier":
		_maybe_spawn_ramp(game,item)
	var base_dir:=direction
	if base_dir==0:
		if u<-0.1:
			base_dir=1
		elif u>0.1:
			base_dir=-1
		else:
			base_dir=1 if runner.velocity>=0.0 else -1
	var local_hits:=hits
	if kind=="fuel":
		local_hits=_fuel_blast(game,item,hits,base_dir)
	var target: Dictionary={}
	if local_hits<MAX_HITS:
		target=_find_target(item,kind,base_dir,local_hits)
		if target.is_empty():
			var alt: Dictionary=_find_target(item,kind,-base_dir,local_hits)
			if not alt.is_empty():
				target=alt
				base_dir=-base_dir
	_start_mover(item,kind,base_dir,local_hits,target)

## Side effects for hazards destroyed by missiles, the Shockwave Slam or boost-ramming.
func area_side_effects(game, item: Dictionary) -> void:
	if item.is_empty():
		return
	var kind:=str(item.get("kind",""))
	if kind=="barrier":
		_maybe_spawn_ramp(game,item)
	elif kind=="fuel":
		_fuel_visual(game,item)

func _maybe_spawn_ramp(game, item: Dictionary) -> void:
	var s: float=float(item["s"])
	var u: float=float(item["u"])
	if s<runner.player_s+2.5:
		return
	for other in runner.items:
		if not bool(other.get("alive",false)) or str(other.get("group",""))!="ramp":
			continue
		if absf(float(other["s"])-s)<2.0 and absf(float(other["u"])-u)<1.2:
			return
	runner._add_ramp(s,u)
	stats["ramps"]=int(stats["ramps"])+1
	runner._spawn_ring(s,u,CYAN,3.8,0.36)
	var world: Vector3=runner._scene_pos_at(s,u,0.5)
	game.particles.burst(world,CYAN,14,0.95)
	game.particles.burst(world,YELLOW,8,0.8)

func _fuel_visual(game, item: Dictionary) -> void:
	stats["fuel_blasts"]=int(stats["fuel_blasts"])+1
	var s: float=float(item["s"])
	var u: float=float(item["u"])
	runner._spawn_explosion(game,s,u,1.12,true,0.0)
	runner._spawn_ring(s,u,ORANGE,9.0,0.48)
	runner._spawn_ring(s,u,YELLOW,5.8,0.36)
	var bp: Vector3=runner._scene_pos_at(s,u,0.82)
	game.particles.burst(bp,ORANGE,34,1.36)
	game.particles.burst(bp,YELLOW,22,1.14)
	game.particles.burst(bp,Color("#fff1cf"),12,0.95)
	game.particles.burst(bp+Vector3(0,0.4,0.7),Color("#6f6a72"),16,0.85)
	game.audio.play_fx("ballistic_boom",randf_range(1.2,1.32))
	game.audio.play_fx("smash",0.95)
	game.camera_rig.add_trauma(0.42)
	game.feedback.flash(0.2)

func _fuel_blast(game, source: Dictionary, hits: int, direction: int) -> int:
	_fuel_visual(game,source)
	var s: float=float(source["s"])
	var u: float=float(source["u"])
	var victims: Array=[]

	for other in runner.items:
		if other==source or not bool(other.get("alive",false)) or str(other.get("group",""))!="hazard":
			continue
		if absf(float(other["s"])-s)<=8.5 and absf(float(other["u"])-u)<=LANE_STEP+0.25:
			victims.append(other)
	victims.sort_custom(func(a,b):
		var da:=absf(float(a["s"])-s)+absf(float(a["u"])-u)
		var db:=absf(float(b["s"])-s)+absf(float(b["u"])-u)
		return da<db
	)
	var local_hits:=hits
	for victim in victims:
		if local_hits>=MAX_HITS:
			break
		if not bool(victim.get("alive",false)):
			continue
		victim["scatter_reserved"]=false
		local_hits+=1
		_blast_destroy(game,victim,local_hits,direction)
	return local_hits

func _blast_destroy(game, item: Dictionary, hits: int, direction: int) -> void:
	var kind:=str(item.get("kind","roadblock"))
	item["alive"]=false
	item["scatter_hit"]=true
	var node:=item["node"] as Node3D
	if node!=null and is_instance_valid(node):
		node.visible=false
	var pts:=_award_hit(game,hits)
	var s: float=float(item["s"])
	var u: float=float(item["u"])
	var color: Color=COLORS.get(kind,YELLOW)
	var origin: Vector3=runner._scene_item_pos(item)
	game.particles.burst(origin,color,22,1.15)
	game.particles.burst(origin,YELLOW,12,0.95)
	runner._spawn_explosion(game,s,u,0.62,false,0.03+0.02*float(hits))
	if kind=="barrier":
		_maybe_spawn_ramp(game,item)
	elif kind=="fuel":
		_fuel_visual(game,item)
	game.audio.play_fx("smash",1.15+0.16*float(hits-1))
	runner._show_message(game,"CHAIN x%d // +%d" % [hits,pts])

func _find_target(source: Dictionary, kind: String, direction: int, next_hits: int) -> Dictionary:
	if next_hits>=MAX_HITS:
		return {}
	var motion:=_motion_for(kind)
	var max_range:=float(motion["range"])
	var fwd_enabled:=bool(motion["forward"])
	var s0: float=float(source["s"])
	var u0: float=float(source["u"])
	var best: Dictionary={}
	var best_cost:=INF
	for cand in runner.items:
		if cand==source or not bool(cand.get("alive",false)) or str(cand.get("group",""))!="hazard":
			continue
		if bool(cand.get("scatter_reserved",false)):
			continue
		var cs: float=float(cand["s"])
		var cu: float=float(cand["u"])
		var ds:=cs-s0
		if ds< -3.0 or ds>max_range:
			continue
		if cs<runner.player_s-2.0:
			continue
		var lat:=cu-u0
		var adjacent:=absf(lat-float(direction)*LANE_STEP)<0.45
		var forward:=fwd_enabled and absf(lat)<0.45 and ds>2.0
		if not adjacent and not forward:
			continue
		var duration:=minf(0.72,0.22+absf(ds)/80.0)
		if float(runner.speed)*duration > (cs-float(runner.player_s)-2.0):
			continue
		var cost:=absf(ds)+(5.0 if forward else 0.0)
		if cost<best_cost:
			best_cost=cost
			best=cand
	return best

func _start_mover(source: Dictionary, kind: String, direction: int, hits: int, target: Dictionary) -> void:
	var motion:=_motion_for(kind)
	var node:=source["node"] as Node3D
	if node==null or not is_instance_valid(node):
		if not target.is_empty() and bool(target.get("alive",false)):
			strike(game_ref,target,direction,hits+1)
		return
	var start_s: float=float(source["s"])
	var start_u: float=float(source["u"])
	var end_s: float
	var end_u: float
	var duration: float
	if not target.is_empty():
		target["scatter_reserved"]=true
		end_s=float(target["s"])
		end_u=float(target["u"])
		duration=clampf(0.22+absf(end_s-start_s)/80.0,0.2,0.72)
	else:
		end_s=start_s+3.0
		end_u=clampf(start_u+float(direction)*LANE_STEP,float(LANES[0]),float(LANES[LANE_COUNT-1]))
		duration=0.3
	var arc:=float(motion["arc"])
	if kind=="fuel":
		arc*=0.78
	movers.append({
		"node":node,
		"kind":kind,
		"age":0.0,
		"duration":duration,
		"start_s":start_s,
		"start_u":start_u,
		"end_s":end_s,
		"end_u":end_u,
		"arc":arc,
		"spin":float(motion["spin"]),
		"side":float(direction),
		"hits":hits,
		"direction":direction,
		"target":target,
		"has_target":not target.is_empty(),
		"euler":Vector3.ZERO,
		"trail_timer":0.0,
	})

func update(game, dt: float) -> void:
	if runner==null or dt<=0.0:
		return
	for i in range(movers.size()-1,-1,-1):
		var m:=movers[i]
		m["age"]=float(m["age"])+dt
		var t:=clampf(float(m["age"])/float(m["duration"]),0.0,1.0)
		var start_s: float=float(m["start_s"])
		var end_s: float=float(m["end_s"])
		var start_u: float=float(m["start_u"])
		var end_u: float=float(m["end_u"])
		var s:=lerpf(start_s,end_s,t)
		var u:=lerpf(start_u,end_u,t)
		var height:=sin(t*PI)*float(m["arc"])
		var kind:=str(m["kind"])
		var euler: Vector3=m["euler"]
		var spin:=float(m["spin"])
		var side:=float(m["side"])
		if kind=="tire":
			var lat_delta:=end_u-start_u
			if absf(lat_delta)>absf(end_s-start_s)*0.35:
				euler.z-=spin*dt*signf(lat_delta)
			else:
				euler.x-=spin*dt
		else:
			euler.x+=spin*0.35*dt
			euler.z+=spin*side*dt
		m["euler"]=euler
		var node:=m["node"] as Node3D
		if node==null or not is_instance_valid(node):
			movers.remove_at(i)
			continue
		node.transform=runner.path.ext_transform(s,u,height)*Transform3D(Basis.from_euler(euler),Vector3.ZERO)
		m["trail_timer"]=float(m["trail_timer"])-dt
		if float(m["trail_timer"])<=0.0:
			m["trail_timer"]=0.055
			var world: Vector3=runner._scene_pos_at(s,u,0.45+height*0.7)
			if kind=="fuel":
				game.particles.burst(world,ORANGE,2,0.7)
				game.particles.burst(world,Color("#6f6a72"),1,0.45)
			elif kind=="tire" or kind=="cargo" or kind=="cone_pair":
				game.particles.burst(world,Color("#b8c2cc"),1,0.35)
		if t<1.0:
			continue
		var target: Dictionary=m.get("target",{})
		var hits:=int(m["hits"])
		var direction:=int(m["direction"])
		node.visible=false
		node.queue_free()
		movers.remove_at(i)
		stats["movers_done"]=int(stats["movers_done"])+1
		if not target.is_empty():
			target["scatter_reserved"]=false
			if bool(target.get("alive",false)):
				strike(game,target,direction,hits+1)
