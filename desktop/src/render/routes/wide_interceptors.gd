extends RefCounted
## Optional wide-highway interceptors: three archetypes with lane-reading AI, real nitro boosts,
## ramp jumps, telegraphed attacks, armor and counterplay through all player weapons.

const Appearance = preload("res://src/render/models/car_appearance.gd")
const RouteKit = preload("res://src/render/routes/route_kit.gd")
const LANES := [-7.05,-4.70,-2.35,0.0,2.35,4.70,7.05]
const LANE_COUNT := 7
const CAR_LIMIT := 7.70
const PLAYER_BOOST := 1.38
const PLAYER_STUMBLE := 0.70
const SPAWN_FIRST := 150.0
const SPAWN_AHEAD := 26.0
const RESPAWN_DELAY := 190.0
const SPAWN_WARNING := 1.25
const ORDER := ["hunter","warden","phantom"]
const STYLE_OFFSET := {"cruise":0,"bounty":1,"gauntlet":2}
const TYPES := {
	"hunter": {
		"name":"HUNTER","color":Color("#ff3d6e"),"paint":1,"scale":1.07,"hp":3,
		"base_pace":0.99,"spawn_gap":10.0,"close_gap":9.5,"far_gap":26.0,
		"phase_min":3.0,"phase_max":4.0,"lane_speed":7.6,"lane_accel":22.0,"accel":10.5,
		"boost_speed":1.32,"boost_time":1.6,"boost_cooldown":2.3,"reaction":0.26,
		"attack":"rail","attack_interval":2.7,"attack_first":1.4,"telegraph":0.62,
		"bounty":280,
	},
	"warden": {
		"name":"WARDEN","color":Color("#ffb347"),"paint":2,"scale":1.20,"hp":5,
		"base_pace":0.97,"spawn_gap":20.0,"close_gap":16.0,"far_gap":28.0,
		"phase_min":3.8,"phase_max":4.8,"lane_speed":5.2,"lane_accel":14.0,"accel":8.0,
		"boost_speed":1.24,"boost_time":1.5,"boost_cooldown":3.0,"reaction":0.34,
		"attack":"barricade","attack_interval":2.8,"attack_first":1.7,"telegraph":0.2,
		"bounty":420,
	},
	"phantom": {
		"name":"PHANTOM","color":Color("#65f7ff"),"paint":3,"scale":0.99,"hp":2,
		"base_pace":1.01,"spawn_gap":19.0,"close_gap":17.0,"far_gap":32.0,
		"phase_min":2.4,"phase_max":3.2,"lane_speed":9.2,"lane_accel":27.0,"accel":12.0,
		"boost_speed":1.34,"boost_time":2.0,"boost_cooldown":1.9,"reaction":0.20,
		"attack":"spread","attack_interval":3.1,"attack_first":1.6,"telegraph":0.72,
		"bounty":340,
	},
}

var runner
var game_ref
var geometry
var rng:=RandomNumberGenerator.new()
var root: Node3D
var active: Dictionary={}
var pending: Dictionary={}
var warnings: Array[Dictionary]=[]
var shots: Array[Dictionary]=[]
var next_spawn_s: float=SPAWN_FIRST
var spawn_index: int=0

func build(wide_runner, game_node, shared_geometry) -> void:
	runner=wide_runner
	game_ref=game_node
	geometry=shared_geometry
	rng.seed=20261231
	root=Node3D.new()
	root.name="WideInterceptors"
	runner.items_root.add_child(root)

func reset() -> void:
	clear_nodes()
	next_spawn_s=SPAWN_FIRST
	spawn_index=0
	if root!=null and is_instance_valid(root):
		root.visible=true

func clear_nodes() -> void:
	_free_active(false)
	_clear_pending()
	_clear_warnings()
	for s in shots:
		var node=s["node"] as Node3D
		if node!=null and is_instance_valid(node):
			node.queue_free()
	shots.clear()

func has_active() -> bool:
	return not active.is_empty()

func has_pending() -> bool:
	return not pending.is_empty()

func hud_status() -> Dictionary:
	if game_ref==null or not bool(game_ref.settings.boss_enabled):
		return {}
	if not pending.is_empty():
		var type_id:=str(pending["type"])
		var cfg: Dictionary=TYPES[type_id]
		return {"text":"! INTERCEPTOR INBOUND // %s  %.1fs" % [str(cfg["name"]),maxf(float(pending["timer"]),0.0)],"color":cfg["color"],"urgent":true}
	if not active.is_empty():
		return {"text":"INTERCEPTOR // %s  %d/%d" % [str(active["name"]),int(active["hp"]),int(active["max_hp"])],"color":active["color"],"urgent":false}
	return {}

func _clear_pending() -> void:
	if pending.is_empty():
		return
	for key in ["ring","pillar","tag"]:
		var node=pending.get(key) as Node3D
		if node!=null and is_instance_valid(node):
			node.queue_free()
	pending={}

func _clear_shots() -> void:
	for s in shots:
		var node=s["node"] as Node3D
		if node!=null and is_instance_valid(node):
			node.queue_free()
	shots.clear()

func active_type() -> String:
	return str(active.get("type",""))

func _free_active(announce: bool) -> void:
	if not active.is_empty():
		var node=active.get("node") as Node3D
		if node!=null and is_instance_valid(node):
			node.queue_free()
	_clear_warnings_cancel()
	active={}

func _clear_warnings() -> void:
	for w in warnings:
		var node=w["node"] as Node3D
		if node!=null and is_instance_valid(node):
			node.queue_free()
	warnings.clear()

func _clear_warnings_cancel() -> void:
	_clear_warnings()
	if not active.is_empty():
		active["attack_telegraph"]=""
		active["telegraph_left"]=0.0
		active["lock_lanes"]=[]

func spawn_type(game, target_type: String, at_s: float, lane: int=-1) -> Dictionary:
	if not TYPES.has(target_type):
		return {}
	_free_active(false)
	_clear_pending()
	var cfg: Dictionary=TYPES[target_type]
	if lane<0 or lane>=LANE_COUNT:
		lane=_pick_spawn_lane(target_type,at_s)
	var built:=_build_car(target_type,cfg)
	var player_base:=_player_base_speed()
	var a:={
		"type":target_type,"name":str(cfg["name"]),"cfg":cfg,"color":cfg["color"],
		"node":built["node"],"visual":built["visual"],"tag":built["tag"],"glows":built["glows"],"charge":built["charge"],
		"s":at_s,"u":float(LANES[lane]),"speed":player_base*float(cfg["base_pace"]),
		"lane":lane,"target_lane":lane,"lane_timer":rng.randf_range(0.12,0.24),
		"lane_vel":0.0,"roll":0.0,
		"hp":int(cfg["hp"]),"max_hp":int(cfg["hp"]),"hit_flash":0.0,
		"boost_timer":0.0,"boost_cooldown":0.35,"boost_delay":0.0,
		"reacting":false,"boost_reacted":false,
		"phase_close":true,"phase_timer":rng.randf_range(2.4,3.2),"target_gap":float(cfg["spawn_gap"]),
		"sprint_timer":rng.randf_range(1.6,2.6),
		"attack":str(cfg["attack"]),"attack_timer":float(cfg["attack_first"]),
		"attack_telegraph":"","telegraph_left":0.0,"lock_lanes":[],
		"trail_timer":0.0,"ram_cooldown":0.0,"avoid_player_timer":0.0,
		"rng":RandomNumberGenerator.new(),
	}
	a["rng"].seed=int(at_s*31.0)+spawn_index*977+int(cfg["hp"])*13
	active=a
	_update_tag(a)
	_update_visual_transform(a,0.0)
	game.audio.play_fx("perk",0.72)
	game.camera_rig.add_trauma(0.1)
	runner._spawn_ring(at_s,a["u"],a["color"],3.8,0.36)
	var arrival: Vector3=runner._scene_pos_at(at_s,a["u"],0.82)
	game.particles.burst(arrival,a["color"],24,1.15)
	game.particles.burst(arrival,Color("#fff1cf"),12,0.9)
	runner._show_message(game,"INTERCEPTOR: %s // %d ARMOR" % [a["name"],a["hp"]])
	return a

func _next_type() -> String:
	var style_offset:=int(STYLE_OFFSET.get(runner.style_id,0))
	return ORDER[(spawn_index+style_offset)%ORDER.size()]

func _begin_spawn_warning(game) -> void:
	if pending!=null and not pending.is_empty():
		return
	var type_id:=_next_type()
	var cfg: Dictionary=TYPES[type_id]
	spawn_index+=1
	var lane:=_pick_spawn_lane(type_id,runner.player_s+SPAWN_AHEAD)
	var ring:=MeshInstance3D.new()
	var mesh:=TorusMesh.new()
	mesh.inner_radius=0.80
	mesh.outer_radius=1.0
	mesh.rings=32
	mesh.ring_segments=6
	ring.mesh=mesh
	var ring_mat:=_additive(cfg["color"],0.9)
	ring.material_override=ring_mat
	ring.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	root.add_child(ring)
	var pillar:=MeshInstance3D.new()
	var pillar_mesh:=BoxMesh.new()
	pillar_mesh.size=Vector3(0.36,8.2,0.36)
	pillar.mesh=pillar_mesh
	var pillar_mat:=_additive(cfg["color"],0.30)
	pillar.material_override=pillar_mat
	pillar.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	root.add_child(pillar)
	var tag:=Label3D.new()
	tag.billboard=BaseMaterial3D.BILLBOARD_ENABLED
	tag.shaded=false
	tag.no_depth_test=true
	tag.font_size=62
	tag.pixel_size=0.0090
	tag.outline_size=16
	tag.outline_modulate=Color(0.02,0.025,0.05,0.95)
	tag.modulate=Color("#ffffff")
	tag.horizontal_alignment=HORIZONTAL_ALIGNMENT_CENTER
	tag.text="! %s INBOUND" % str(cfg["name"])
	root.add_child(tag)
	pending={"type":type_id,"lane":lane,"timer":SPAWN_WARNING,"total":SPAWN_WARNING,"ring":ring,"ring_mat":ring_mat,"pillar":pillar,"pillar_mat":pillar_mat,"tag":tag}
	game.audio.play_fx("interceptor_alert",1.0)
	game.camera_rig.add_trauma(0.07)
	runner._show_message(game,"INTERCEPTOR INBOUND // %s" % str(cfg["name"]))

func _update_pending(game, dt: float) -> void:
	if pending.is_empty():
		return
	pending["timer"]=float(pending["timer"])-dt
	var type_id:=str(pending["type"])
	var cfg: Dictionary=TYPES[type_id]
	var color: Color=cfg["color"]
	var lane_u:=float(LANES[int(pending["lane"])])
	var mark_s:=float(runner.player_s)+SPAWN_AHEAD
	var pulse:=0.5+0.5*sin(Time.get_ticks_msec()*0.014)
	var ring:=pending["ring"] as MeshInstance3D
	if ring!=null and is_instance_valid(ring):
		ring.transform=runner.path.ext_transform(mark_s,lane_u,0.075)*Transform3D(Basis.IDENTITY.scaled(Vector3(2.8+0.32*pulse,1.0,2.8+0.32*pulse)),Vector3.ZERO)
		var ring_mat:=pending["ring_mat"] as StandardMaterial3D
		if ring_mat!=null:
			var rc:=color
			rc.a=0.6+0.4*pulse
			ring_mat.albedo_color=rc
	var pillar:=pending["pillar"] as MeshInstance3D
	if pillar!=null and is_instance_valid(pillar):
		pillar.transform=runner.path.ext_transform(mark_s,lane_u,4.0)
		var pillar_mat:=pending["pillar_mat"] as StandardMaterial3D
		if pillar_mat!=null:
			var pc:=color
			pc.a=0.18+0.20*pulse
			pillar_mat.albedo_color=pc
		pillar.scale=Vector3(1.0,0.9+0.18*pulse,1.0)
	var tag:=pending["tag"] as Label3D
	if tag!=null and is_instance_valid(tag):
		tag.transform=runner.path.ext_transform(mark_s,lane_u,5.4)
		var tc: Color=color.lightened(0.45)
		tag.modulate=Color(tc.r,tc.g,tc.b,0.75+0.25*pulse)
	if float(pending["timer"])<=0.0:
		var at_s:=float(runner.player_s)+SPAWN_AHEAD
		var spawn_lane:=int(pending["lane"])
		spawn_type(game,type_id,at_s,spawn_lane)

func _pick_spawn_lane(type_id: String, at_s: float) -> int:
	var player_lane:=_lane_index(runner.car_u)
	var best_lane:=clampi(player_lane+(1 if spawn_index%2==0 else -1),0,LANE_COUNT-1)
	var best_cost:=INF
	for lane in range(LANE_COUNT):
		var lane_u:=float(LANES[lane])
		var cost:=_hazard_risk(lane_u,at_s,3.0,56.0)
		cost+=_ramp_penalty(lane_u,at_s)
		cost+=absf(float(lane-player_lane))*1.4
		if lane==player_lane:
			cost+=12.0
		if type_id=="warden":
			cost+=absf(float(lane-player_lane)-1.0)*0.8
		if cost<best_cost:
			best_cost=cost
			best_lane=lane
	return best_lane

func _player_base_speed() -> float:
	var base:=maxf(float(runner.speed),14.0)
	if runner.boost>0.0:
		base/=PLAYER_BOOST
	if runner.stumble>0.0:
		base/=PLAYER_STUMBLE
	return base

func _lane_index(u: float) -> int:
	return clampi(roundi((u-LANES[0])/2.35),0,LANE_COUNT-1)

func _hazard_risk(lane_u: float, from_s: float, min_rel: float, max_rel: float) -> float:
	var risk:=0.0
	for item in runner.items:
		if not bool(item["alive"]) or str(item["group"])!="hazard":
			continue
		var rel:=float(item["s"])-from_s
		if rel<min_rel or rel>max_rel:
			continue
		if absf(float(item["u"])-lane_u)<=float(item["width"])+0.58:
			risk+=1200.0/(maxf(rel,0.0)+2.0)
	return risk

func _ramp_penalty(lane_u: float, from_s: float) -> float:
	for item in runner.items:
		if not bool(item["alive"]) or str(item["group"])!="ramp":
			continue
		var rel:=float(item["s"])-from_s
		if rel>1.0 and rel<30.0 and absf(float(item["u"])-lane_u)<=1.35:
			return 30.0
	return 0.0

func update(game, dt: float) -> void:
	if runner==null or dt<=0.0:
		return
	if not bool(game.settings.boss_enabled):
		if not active.is_empty() or not pending.is_empty():
			_free_active(false)
			_clear_pending()
			runner._show_message(game,"INTERCEPTORS OFF")
		next_spawn_s=maxf(next_spawn_s,runner.player_s+80.0)
		_update_effects(game,dt)
		return
	if not pending.is_empty():
		_update_pending(game,dt)
		_update_effects(game,dt)
		return
	if active.is_empty():
		if runner.player_s>=next_spawn_s and not runner.wiped_out:
			_begin_spawn_warning(game)
		_update_effects(game,dt)
		return
	_update_active(game,dt)
	_update_effects(game,dt)

func _update_active(game, dt: float) -> void:
	var a:=active
	var cfg: Dictionary=a["cfg"]
	var type_id:=str(a["type"])
	a["hit_flash"]=maxf(0.0,float(a["hit_flash"])-dt)
	a["ram_cooldown"]=maxf(0.0,float(a["ram_cooldown"])-dt)
	a["avoid_player_timer"]=maxf(0.0,float(a["avoid_player_timer"])-dt)
	a["boost_cooldown"]=maxf(0.0,float(a["boost_cooldown"])-dt)
	var gap: float=float(a["s"])-float(runner.player_s)
	if float(a["boost_timer"])>0.0:
		a["boost_timer"]=maxf(0.0,float(a["boost_timer"])-dt)
		a["trail_timer"]=float(a["trail_timer"])-dt
		if float(a["trail_timer"])<=0.0:
			a["trail_timer"]=0.04
			var rear: Vector3=runner._scene_pos_at(float(a["s"])-1.9,float(a["u"]),0.68+float(a["air_height"]))
			game.particles.burst(rear,a["color"],2,0.6)
			game.particles.burst(rear,Color("#ffe9a8"),1,0.45)
	# Pace cycling: pull close enough to fight, then burst ahead so it never parks beside you.
	a["phase_timer"]=float(a["phase_timer"])-dt
	if float(a["phase_timer"])<=0.0:
		a["phase_timer"]=float(a["rng"].randf_range(float(cfg["phase_min"]),float(cfg["phase_max"])))
		a["phase_close"]=not bool(a["phase_close"])
		a["target_gap"]=float(cfg["close_gap"]) if bool(a["phase_close"]) else float(cfg["far_gap"])
	# Nitro response: react to the player's boost with a short delay, then use its own boost.
	if runner.boost>0.0:
		if not bool(a["reacting"]):
			a["reacting"]=true
			a["boost_reacted"]=false
			a["boost_delay"]=float(cfg["reaction"])
		else:
			a["boost_delay"]=maxf(0.0,float(a["boost_delay"])-dt)
		if not bool(a["boost_reacted"]) and float(a["boost_delay"])<=0.0 and float(a["boost_cooldown"])<=0.0 and float(a["boost_timer"])<=0.0:
			_trigger_boost(game,a,"counter")
			a["boost_reacted"]=true
	else:
		a["reacting"]=false
		a["boost_reacted"]=false
		a["boost_delay"]=0.0
	if float(a["boost_timer"])<=0.0 and float(a["boost_cooldown"])<=0.0:
		if gap<5.5:
			_trigger_boost(game,a,"repass")
		elif gap<-16.0:
			_trigger_boost(game,a,"catchup")
		elif type_id=="phantom":
			a["sprint_timer"]=float(a["sprint_timer"])-dt
			if float(a["sprint_timer"])<=0.0:
				a["sprint_timer"]=float(a["rng"].randf_range(2.1,3.3))
				_trigger_boost(game,a,"sprint")
	var pbase:=_player_base_speed()
	var err: float=float(a["target_gap"])-gap
	var target_speed:=pbase*float(cfg["base_pace"])+clampf(err*1.35,-8.0,9.0)
	if float(a["boost_timer"])>0.0:
		target_speed*=float(cfg["boost_speed"])
	else:
		target_speed=minf(target_speed,pbase*1.12)
		if gap<-14.0:
			target_speed=maxf(target_speed,pbase*1.08)
	if gap>52.0:
		target_speed=minf(target_speed,pbase*0.82)
	target_speed=clampf(target_speed,12.0,110.0)
	var accel:=float(cfg["accel"])*(1.8 if float(a["boost_timer"])>0.0 else 1.0)
	a["speed"]=move_toward(float(a["speed"]),target_speed,accel*dt)
	a["s"]=float(a["s"])+float(a["speed"])*dt
	gap=float(a["s"])-runner.player_s
	# Lane planning with commitment, then damped spring steering so lane changes feel driven
	# rather than snapping between rail positions.
	a["lane_timer"]=float(a["lane_timer"])-dt
	if float(a["lane_timer"])<=0.0:
		a["lane_timer"]=float(a["rng"].randf_range(0.28,0.40))
		a["target_lane"]=_choose_lane(a,type_id,cfg,gap)
	var target_u:=float(LANES[int(a["target_lane"])])
	var max_lane_speed:=float(cfg["lane_speed"])
	var desired_vel:=clampf((target_u-float(a["u"]))*4.6,-max_lane_speed,max_lane_speed)
	var prev_vel:=float(a["lane_vel"])
	a["lane_vel"]=move_toward(prev_vel,desired_vel,float(cfg["lane_accel"])*dt)
	var new_u:=float(a["u"])+float(a["lane_vel"])*dt
	var u_min:=float(LANES[0])
	var u_max:=float(LANES[LANE_COUNT-1])
	if new_u<=u_min:
		new_u=u_min
		a["lane_vel"]=0.0
	elif new_u>=u_max:
		new_u=u_max
		a["lane_vel"]=0.0
	if absf(target_u-new_u)<0.02 and absf(float(a["lane_vel"]))<0.09:
		new_u=target_u
		a["lane_vel"]=0.0
	a["u"]=new_u
	var dt_safe:=maxf(dt,0.001)
	var lateral_accel: float=(float(a["lane_vel"])-prev_vel)/dt_safe
	var target_roll: float=clampf(-float(a["lane_vel"])*0.018-lateral_accel*0.0035,-0.17,0.17)
	a["roll"]=lerpf(float(a["roll"]),target_roll,1.0-exp(-9.0*dt))
	# Interceptors stay grounded and steer around golden ramps; ramps are player-only launches.
	a["air_height"]=0.0
	a["air_pitch"]=0.0
	_update_attacks(game,a,type_id,cfg,gap,dt)
	_player_contact(game,a)
	if active.is_empty():
		return
	# Visual transform, hit flash and boost glow.
	var yaw:=atan2(-float(a["lane_vel"]),maxf(float(a["speed"]),6.0))*0.92
	_update_visual_transform(a,yaw)
	var boost_on:=float(a["boost_timer"])>0.0
	for g in a["glows"]:
		var glow:=g as MeshInstance3D
		if glow!=null and is_instance_valid(glow):
			glow.visible=boost_on
			if boost_on:
				var pulse:=1.0+0.14*sin(float(a["s"])*2.2+Time.get_ticks_msec()*0.01)
				glow.scale=Vector3(pulse,pulse,pulse)
	var charge:=a.get("charge") as MeshInstance3D
	if charge!=null and is_instance_valid(charge):
		var charging:=str(a["attack_telegraph"])!=""
		charge.visible=charging
		if charging:
			var progress:=1.0-clampf(float(a["telegraph_left"])/maxf(float(cfg["telegraph"]),0.01),0.0,1.0)
			var charge_scale:=0.55+1.25*progress+0.12*sin(Time.get_ticks_msec()*0.03)
			charge.scale=Vector3(charge_scale,charge_scale,charge_scale)
	_update_tag(a)

func _update_visual_transform(a: Dictionary, yaw: float) -> void:
	var node:=a["node"] as Node3D
	if node==null or not is_instance_valid(node):
		return
	var basis:=Basis.from_euler(Vector3(0.0,yaw,float(a["roll"])))
	node.transform=runner.path.ext_transform(float(a["s"]),float(a["u"]),0.0)*Transform3D(basis,Vector3.ZERO)
	var cfg: Dictionary=a["cfg"]
	var visual:=a["visual"] as Node3D
	if visual!=null:
		var flash:=float(a["hit_flash"])
		var punch:=1.0+0.06*sin(flash*24.0)*minf(1.0,flash/0.12)
		visual.scale=Vector3.ONE*float(cfg["scale"])*punch

func _update_tag(a: Dictionary) -> void:
	var tag:=a["tag"] as Label3D
	if tag==null or not is_instance_valid(tag):
		return
	var flash:=float(a["hit_flash"])>0.0
	var telegraphing:=str(a.get("attack_telegraph",""))!=""
	tag.modulate=Color("#ffffff") if flash else (Color("#fff1a8") if telegraphing else a["color"])
	tag.text=_tag_text(a)

func _tag_text(a: Dictionary) -> String:
	return "%s  %d/%d" % [str(a["name"]),int(a["hp"]),int(a["max_hp"])]

func _choose_lane(a: Dictionary, type_id: String, cfg: Dictionary, gap: float) -> int:
	var current_target:=int(a["target_lane"])
	var current_lane:=_lane_index(float(a["u"]))
	var player_lane:=_lane_index(runner.car_u)
	var avoid_player:=float(a["avoid_player_timer"])>0.0
	var raw: Array[float]=[]
	for lane in range(LANE_COUNT):
		var lane_u:=float(LANES[lane])
		var cost:=_hazard_risk(lane_u,float(a["s"]),2.5,58.0)
		cost+=_ramp_penalty(lane_u,float(a["s"]))
		var player_near:=absf(lane_u-runner.car_u)<1.9
		if player_near:
			if absf(gap)<5.5:
				cost+=240.0
			if avoid_player:
				cost+=340.0
			elif type_id=="warden" and gap>2.0:
				cost-=14.0
			elif type_id=="hunter" and gap>4.0:
				cost-=6.0
			elif type_id=="phantom":
				cost+=8.0
		cost+=absf(lane_u)*0.30
		raw.append(cost)
	var best:=current_target
	var best_eff:=raw[current_target]-30.0
	for lane in range(LANE_COUNT):
		if lane==current_target:
			continue
		var eff:=raw[lane]+absf(float(lane-current_target))*6.5
		if lane==current_lane:
			eff-=5.0
		if eff<best_eff:
			best_eff=eff
			best=lane
	# Strong hysteresis: only commit to a new lane for a clear safety win or a dangerous current lane.
	if best!=current_target and raw[current_target]<90.0 and raw[best]>raw[current_target]-48.0:
		return current_target
	return best

func _trigger_boost(game, a: Dictionary, reason: String) -> void:
	var cfg: Dictionary=a["cfg"]
	var duration:=float(cfg["boost_time"])*(1.15 if reason=="repass" else 1.0)
	a["boost_timer"]=duration
	a["boost_cooldown"]=float(cfg["boost_cooldown"])
	a["boost_delay"]=0.0
	a["trail_timer"]=0.0
	var pitch:=0.64+float(a["rng"].randf_range(-0.04,0.06))
	game.audio.play_fx("boost",pitch)
	var rear: Vector3=runner._scene_pos_at(float(a["s"])-1.8,float(a["u"]),0.72+float(a["air_height"]))
	game.particles.burst(rear,a["color"],14,0.85)
	game.particles.burst(rear,Color("#ffe9a8"),6,0.65)

func _update_attacks(game, a: Dictionary, type_id: String, cfg: Dictionary, gap: float, dt: float) -> void:
	a["attack_timer"]=maxf(0.0,float(a["attack_timer"])-dt)
	if str(a["attack_telegraph"])!="":
		a["telegraph_left"]=float(a["telegraph_left"])-dt
		if float(a["telegraph_left"])<=0.0:
			_fire_telegraphed_attack(game,a,type_id)
		return
	if float(a["attack_timer"])>0.0 or runner.wiped_out:
		return
	if type_id=="warden":
		if gap>13.5 and gap<38.0:
			_drop_warden_gate(game,a)
		return
	# Rail / spread attacks need the interceptor in front of (or alongside) the player.
	if gap<-3.0 or gap>60.0:
		return
	_begin_telegraph(game,a,type_id)

func _begin_telegraph(game, a: Dictionary, type_id: String) -> void:
	var cfg: Dictionary=a["cfg"]
	var player_lane:=_lane_index(runner.car_u)
	var lanes: Array[int]=[]
	if str(a["attack"])=="rail":
		lanes.append(player_lane)
	else:
		for off in [-1,0,1]:
			var lane: int=player_lane+int(off)
			if lane>=0 and lane<LANE_COUNT:
				lanes.append(lane)
	a["attack_telegraph"]=str(a["attack"])
	a["telegraph_left"]=float(cfg["telegraph"])
	a["lock_lanes"]=lanes
	_clear_warnings()
	for lane in lanes:
		var ring:=MeshInstance3D.new()
		var mesh:=TorusMesh.new()
		mesh.inner_radius=0.82
		mesh.outer_radius=1.0
		mesh.rings=28
		mesh.ring_segments=6
		ring.mesh=mesh
		var mat:=_unshaded(a["color"])
		ring.material_override=mat
		ring.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		root.add_child(ring)
		warnings.append({"node":ring,"mat":mat,"lane_u":float(LANES[lane]),"color":a["color"],"phase":float(lane)*1.3})
	game.audio.play_fx("close",1.12)
	if str(a["attack"])=="rail":
		runner._show_message(game,"HUNTER LOCK // CHANGE LANE")
	else:
		runner._show_message(game,"PHANTOM SPREAD // MOVE TWO LANES")

func _fire_telegraphed_attack(game, a: Dictionary, type_id: String) -> void:
	var cfg: Dictionary=a["cfg"]
	var lanes: Array=a.get("lock_lanes",[])
	var color: Color=a["color"]
	var spread:=type_id=="phantom"
	var travel:=0.24 if spread else 0.16
	var target_s:=float(runner.player_s)+float(runner.speed)*travel+0.9
	for lane in lanes:
		_spawn_shot(game,a,int(lane),target_s,travel,color,type_id)
	var muzzle_world: Vector3=runner._scene_pos_at(float(a["s"])+1.6,float(a["u"]),0.86)
	game.particles.burst(muzzle_world,color,18,1.05)
	game.particles.burst(muzzle_world,Color("#fff1cf"),10,0.85)
	game.audio.play_fx("interceptor_shot",1.12 if spread else 0.94)
	game.camera_rig.add_trauma(0.08)
	var charge:=a.get("charge") as MeshInstance3D
	if charge!=null and is_instance_valid(charge):
		charge.visible=false
	a["attack_telegraph"]=""
	a["telegraph_left"]=0.0
	a["lock_lanes"]=[]
	a["attack_timer"]=float(cfg["attack_interval"])*float(a["rng"].randf_range(0.88,1.14))
	_clear_warnings()

func _spawn_shot(game, a: Dictionary, lane: int, target_s: float, travel: float, color: Color, type_id: String) -> void:
	var lane_u:=float(LANES[lane])
	var from: Vector3=runner.path.ext_transform(float(a["s"])+1.3,float(a["u"]),0.84).origin
	var to: Vector3=runner.path.ext_transform(target_s,lane_u,0.74).origin
	var node:=Node3D.new()
	root.add_child(node)
	var dir: Vector3=(to-from).normalized()
	if type_id=="hunter":
		node.transform=Transform3D(Basis.looking_at(dir,Vector3.UP),from)
		var outer:=MeshInstance3D.new()
		var outer_mesh:=BoxMesh.new()
		outer_mesh.size=Vector3(0.30,0.30,2.4)
		outer.mesh=outer_mesh
		outer.material_override=_additive(color,0.42)
		outer.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		node.add_child(outer)
		var core:=MeshInstance3D.new()
		var core_mesh:=BoxMesh.new()
		core_mesh.size=Vector3(0.11,0.11,2.0)
		core.mesh=core_mesh
		core.material_override=_unshaded(Color("#fff4f7"))
		core.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		node.add_child(core)
		var glow:=RouteKit.glow_quad(node,Vector3.ZERO,3.0,Color(color.r,color.g,color.b,0.9))
		glow.name="ShotGlow"
	else:
		node.position=from
		var shell:=MeshInstance3D.new()
		var sphere:=SphereMesh.new()
		sphere.radius=0.24
		sphere.height=0.48
		sphere.radial_segments=12
		sphere.rings=6
		shell.mesh=sphere
		shell.material_override=_additive(color,0.85)
		shell.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		node.add_child(shell)
		var core:=MeshInstance3D.new()
		var core_sphere:=SphereMesh.new()
		core_sphere.radius=0.11
		core_sphere.height=0.22
		core_sphere.radial_segments=10
		core_sphere.rings=4
		core.mesh=core_sphere
		core.material_override=_unshaded(Color("#f2ffff"))
		core.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		node.add_child(core)
		var glow:=RouteKit.glow_quad(node,Vector3.ZERO,2.7,Color(color.r,color.g,color.b,0.9))
		glow.name="ShotGlow"
	shots.append({
		"node":node,"kind":type_id,"from":from,"to":to,"target_s":target_s,
		"lane":lane,"lane_u":lane_u,"attack_lane":lane,"color":color,
		"attacker":a,"age":0.0,"duration":travel,"trail_timer":0.0,
	})

func _resolve_shot(game, shot: Dictionary) -> bool:
	var kind:=str(shot["kind"])
	var lane_u:=float(shot["lane_u"])
	var target_s:=float(shot["target_s"])
	var color: Color=shot["color"]
	var attacker: Dictionary=shot["attacker"]
	var target_world: Vector3=runner._scene_pos_at(target_s,lane_u,0.74)
	game.particles.burst(target_world,color,22,1.12)
	game.particles.burst(target_world,Color("#fff1cf"),10,0.85)
	runner._spawn_ring(target_s,lane_u,color,4.8 if kind=="hunter" else 3.4,0.36)
	game.audio.play_fx("smash",1.02 if kind=="hunter" else 1.2)
	game.camera_rig.add_trauma(0.16 if kind=="hunter" else 0.1)
	var grounded:=not (float(runner.airborne)>0.0 and float(runner.air_height)>0.55)
	var lane_hit: bool=absf(float(runner.car_u)-lane_u)<=1.34 and grounded and not runner.wiped_out
	if lane_hit:
		_damage_player(game,attacker)
	return lane_hit

func _drop_warden_gate(game, a: Dictionary) -> void:
	var cfg: Dictionary=a["cfg"]
	var gate_s:=maxf(float(a["s"])-2.3,float(runner.player_s)+11.5)
	var gate_u:=float(a["u"])
	var node:=_build_warden_gate()
	runner.items_root.add_child(node)
	node.transform=runner.path.ext_transform(gate_s,gate_u,0.0)
	runner.items.append({
		"node":node,"s":gate_s,"u":gate_u,"kind":"warden_gate","group":"hazard",
		"alive":true,"width":1.20,"base":90,"visual":null,"interceptor":true,
	})
	a["attack_timer"]=float(cfg["attack_interval"])*float(a["rng"].randf_range(0.9,1.15))
	var origin: Vector3=runner._scene_pos_at(gate_s,gate_u,0.5)
	game.particles.burst(origin,Color("#ffb347"),14,0.95)
	game.audio.play_fx("perk",0.68)
	game.camera_rig.add_trauma(0.06)
	runner._show_message(game,"WARDEN BARRICADE DROP")

func _build_warden_gate() -> Node3D:
	var node:=Node3D.new()
	node.name="WardenGate"
	geometry.box(node,Vector3(2.02,0.16,0.42),Vector3(0,0.10,0),Color("#262d3d"),0.045)
	geometry.box(node,Vector3(1.86,0.74,0.18),Vector3(0,0.52,0),Color("#3c465c"),0.045)
	geometry.box(node,Vector3(1.96,0.16,0.28),Vector3(0,0.97,0),Color("#ffb347"),0.04)
	for i in range(4):
		var stripe: MeshInstance3D=geometry.box(node,Vector3(0.26,0.62,0.22),Vector3(-0.68+float(i)*0.45,0.52,0),Color("#ffd166"),0.03)
		stripe.rotation.z=0.42
	geometry.box(node,Vector3(0.18,0.24,0.26),Vector3(-0.78,1.06,0),Color("#ff3d6e"),0.03)
	geometry.box(node,Vector3(0.18,0.24,0.26),Vector3(0.78,1.06,0),Color("#ff3d6e"),0.03)
	geometry.box(node,Vector3(0.12,0.88,0.14),Vector3(-0.9,0.44,0.16),Color("#1b2231"),0.03)
	geometry.box(node,Vector3(0.12,0.88,0.14),Vector3(0.9,0.44,0.16),Color("#1b2231"),0.03)
	return node

func _damage_player(game, a: Dictionary) -> bool:
	if runner.wiped_out or runner.invuln>0.0:
		return false
	if runner.airborne>0.0 and runner.air_height>0.55:
		return false
	runner.shield-=1
	runner.invuln=1.0
	runner.stumble=0.55
	var center:=Vector3(runner.car_u,0.86,0.0)
	game.particles.burst(center,a["color"],28,1.18)
	game.particles.burst(center,Color("#fff1cf"),14,0.9)
	game.audio.play_fx("shield")
	game.camera_rig.add_trauma(0.56)
	game.feedback.flash(0.13)
	if runner.shield<=0:
		runner.wiped_out=true
		runner.boost=0.0
		game.particles.burst(center,Color("#ff7447"),42,1.3)
		game.audio.play_fx("crash")
	else:
		runner._show_message(game,"%s HIT // SHIELD %d" % [str(a["name"]),runner.shield])
	return true

func _player_contact(game, a: Dictionary) -> void:
	if runner.wiped_out:
		return
	if runner.airborne>0.0 and runner.air_height>1.0:
		return
	if float(a["air_height"])>1.05:
		return
	var gap: float=float(a["s"])-float(runner.player_s)
	var lateral:=absf(float(a["u"])-runner.car_u)
	if absf(gap)>2.15 or lateral>=1.58:
		return
	if runner.boost>0.0:
		if float(a["ram_cooldown"])>0.0:
			return
		a["ram_cooldown"]=0.55
		runner.invuln=maxf(runner.invuln,0.55)
		var dir:=signf(float(a["u"])-runner.car_u)
		if absf(dir)<0.01:
			dir=1.0
		a["u"]=clampf(float(a["u"])+dir*0.9,-CAR_LIMIT,CAR_LIMIT)
		a["target_lane"]=clampi(_lane_index(float(a["u"]))+int(dir),0,LANE_COUNT-1)
		a["lane_timer"]=1.5
		a["avoid_player_timer"]=1.8
		game.camera_rig.add_trauma(0.24)
		game.feedback.flash(0.08)
		game.audio.play_fx("smash",1.25)
		_damage_interceptor(game,2,"ram")
		return
	if runner.invuln>0.0:
		return
	runner.invuln=0.7
	runner.stumble=maxf(runner.stumble,0.34)
	var away:=signf(runner.car_u-float(a["u"]))
	if absf(away)<0.01:
		away=1.0
	runner.car_u=clampf(runner.car_u+away*0.38,-runner.CAR_LIMIT,runner.CAR_LIMIT)
	a["avoid_player_timer"]=1.6
	a["target_lane"]=clampi(_lane_index(float(a["u"]))+int(away),0,LANE_COUNT-1)
	a["lane_timer"]=1.2
	game.particles.burst(Vector3(runner.car_u,0.75,0.2),Color("#ffe066"),12,0.8)
	game.audio.play_fx("empty",0.85)
	game.camera_rig.add_trauma(0.18)

func bullet_hit(game, old_s: float, new_s: float, old_u: float, new_u: float) -> bool:
	if active.is_empty():
		return false
	var a:=active
	if float(a["air_height"])>1.15:
		return false
	var lo:=minf(old_s,new_s)-2.0
	var hi:=maxf(old_s,new_s)+2.0
	if float(a["s"])<lo or float(a["s"])>hi:
		return false
	var span:=maxf(new_s-old_s,0.001)
	var t:=clampf((float(a["s"])-old_s)/span,0.0,1.0)
	var shot_u:=lerpf(old_u,new_u,t)
	if absf(shot_u-float(a["u"]))>1.48:
		return false
	_damage_interceptor(game,1,"bullet")
	return true

func blast_hit(game, blast_s: float, blast_u: float, half_s: float, half_u: float, amount: int=2) -> bool:
	if active.is_empty():
		return false
	var a:=active
	if absf(float(a["s"])-blast_s)>half_s+1.6 or absf(float(a["u"])-blast_u)>half_u+0.9:
		return false
	_damage_interceptor(game,amount,"blast")
	return true

func damage_active(game, amount: int, source: String="debug") -> void:
	if active.is_empty():
		return
	_damage_interceptor(game,amount,source)

func _damage_interceptor(game, amount: int, source: String) -> void:
	if active.is_empty():
		return
	var a:=active
	if a.has("dead") and bool(a["dead"]):
		return
	a["hp"]=maxi(0,int(a["hp"])-amount)
	a["hit_flash"]=0.30
	a["ram_cooldown"]=maxf(float(a["ram_cooldown"]),0.3)
	var pts: int=runner._award(45*amount)
	var pos: Vector3=runner._scene_pos_at(float(a["s"]),float(a["u"]),float(a["air_height"])+0.78)
	game.particles.burst(pos,a["color"],18,1.1)
	game.particles.burst(pos,Color("#ffe066"),10,0.85)
	game.audio.play_fx("smash",1.15)
	game.camera_rig.add_trauma(0.11 if amount<2 else 0.22)
	game.feedback.flash(0.05)
	if int(a["hp"])<=0:
		_destroy_interceptor(game,a,pts)
		return
	_update_tag(a)
	runner._show_message(game,"%s ARMOR %d/%d // +%d" % [str(a["name"]),int(a["hp"]),int(a["max_hp"]),pts])
	if amount>=2 and str(a["attack_telegraph"])!="":
		_clear_warnings_cancel()
		a["attack_timer"]=maxf(float(a["attack_timer"]),0.7)

func _destroy_interceptor(game, a: Dictionary, last_pts: int) -> void:
	a["dead"]=true
	var cfg: Dictionary=a["cfg"]
	var s: float=float(a["s"])
	var u: float=float(a["u"])
	var color: Color=a["color"]
	var name:=str(a["name"])
	var node:=a["node"] as Node3D
	if node!=null and is_instance_valid(node):
		node.visible=false
		node.queue_free()
	_clear_warnings_cancel()
	active={}
	var bonus: int=runner._award(int(cfg["bounty"]))
	runner._bump_combo(game,2)
	runner._spawn_explosion(game,s,u,1.42,true,0.0)
	runner._spawn_ring(s,u,color,8.0,0.5)
	var bp: Vector3=runner._scene_pos_at(s,u,0.86)
	game.particles.burst(bp,color,42,1.5)
	game.particles.burst(bp,Color("#ffe066"),26,1.25)
	game.particles.burst(bp,Color("#ff8a2a"),22,1.35)
	game.particles.burst(bp+Vector3(0,0.4,0.8),Color("#6f6a72"),16,0.9)
	game.audio.play_fx("ballistic_boom",1.08)
	game.audio.play_fx("crash",0.9)
	game.camera_rig.add_trauma(0.72)
	game.feedback.flash(0.3)
	runner._show_message(game,"INTERCEPTOR DOWN // %s +%d" % [name,bonus])
	next_spawn_s=runner.player_s+RESPAWN_DELAY

func _update_effects(game, dt: float) -> void:
	for w in warnings:
		var node=w["node"] as MeshInstance3D
		if node==null or not is_instance_valid(node):
			continue
		var phase:=float(w["phase"])
		var pulse:=1.92+0.16*sin(Time.get_ticks_msec()*0.018+phase)
		node.transform=runner.path.ext_transform(runner.player_s+0.9,float(w["lane_u"]),0.075)*Transform3D(Basis.IDENTITY.scaled(Vector3(pulse,1.0,pulse)),Vector3.ZERO)
		var mat:=w["mat"] as StandardMaterial3D
		if mat!=null:
			var c: Color=w["color"]
			c.a=0.62+0.28*sin(Time.get_ticks_msec()*0.022+phase)
			mat.albedo_color=c
	var completed: Array[Dictionary]=[]
	for i in range(shots.size()-1,-1,-1):
		var shot:=shots[i]
		shot["age"]=float(shot["age"])+dt
		var node:=shot["node"] as Node3D
		if node==null or not is_instance_valid(node):
			shots.remove_at(i)
			continue
		var t:=clampf(float(shot["age"])/float(shot["duration"]),0.0,1.0)
		var kind:=str(shot["kind"])
		var pos: Vector3=(shot["from"] as Vector3).lerp(shot["to"] as Vector3,t)
		if kind=="phantom":
			pos.y+=sin(t*PI)*0.34
		node.position=pos
		shot["trail_timer"]=float(shot["trail_timer"])-dt
		if float(shot["trail_timer"])<=0.0:
			shot["trail_timer"]=0.026
			var world_pos: Vector3=runner.track_root.transform*pos
			var trail_color: Color=shot["color"]
			game.particles.burst(world_pos,trail_color,2 if kind=="phantom" else 1,0.42)
			if kind=="hunter":
				game.particles.burst(world_pos,Color("#ffe9ef"),1,0.3)
		if t>=1.0:
			completed.append(shot)
			node.queue_free()
			shots.remove_at(i)
	if not completed.is_empty():
		var hit_any:=false
		for shot in completed:
			if _resolve_shot(game,shot):
				hit_any=true
		if not hit_any and not runner.wiped_out:
			var attacker: Dictionary=completed[0]["attacker"]
			var air_dodge: bool=float(runner.airborne)>0.0 and float(runner.air_height)>0.55
			runner._show_message(game,("AIR DODGE // %s" if air_dodge else "DODGED // %s") % str(attacker["name"]))

func _unshaded(color: Color) -> StandardMaterial3D:
	var mat:=StandardMaterial3D.new()
	mat.shading_mode=BaseMaterial3D.SHADING_MODE_UNSHADED
	mat.transparency=BaseMaterial3D.TRANSPARENCY_ALPHA
	mat.cull_mode=BaseMaterial3D.CULL_DISABLED
	mat.albedo_color=color
	return mat

func _additive(color: Color, alpha: float) -> StandardMaterial3D:
	var mat:=_unshaded(color)
	mat.albedo_color=Color(color.r,color.g,color.b,alpha)
	mat.blend_mode=BaseMaterial3D.BLEND_MODE_ADD
	return mat

func _build_car(type_id: String, cfg: Dictionary) -> Dictionary:
	var node:=Node3D.new()
	node.name="Interceptor_"+str(cfg["name"])
	root.add_child(node)
	var visual:=Node3D.new()
	visual.name="Visual"
	visual.scale=Vector3.ONE*float(cfg["scale"])
	node.add_child(visual)
	var car_model: Node3D=game_ref.model_library.instantiate("car")
	Appearance.apply(car_model,int(cfg["paint"]))
	visual.add_child(car_model)
	var accent: Color=cfg["color"]
	if type_id=="hunter":
		geometry.box(visual,Vector3(2.15,0.13,0.50),Vector3(0,1.02,1.45),Color("#2d2238"),0.045)
		geometry.box(visual,Vector3(0.16,0.40,0.20),Vector3(-0.72,0.78,1.42),Color("#221a2c"),0.03)
		geometry.box(visual,Vector3(0.16,0.40,0.20),Vector3(0.72,0.78,1.42),Color("#221a2c"),0.03)
		geometry.box(visual,Vector3(0.18,0.30,1.95),Vector3(-0.93,0.34,0.04),Color("#2b2237"),0.03)
		geometry.box(visual,Vector3(0.18,0.30,1.95),Vector3(0.93,0.34,0.04),Color("#2b2237"),0.03)
		geometry.box(visual,Vector3(0.07,0.06,1.6),Vector3(-0.93,0.51,0.04),accent)
		geometry.box(visual,Vector3(0.07,0.06,1.6),Vector3(0.93,0.51,0.04),accent)
		geometry.box(visual,Vector3(0.15,0.14,0.9),Vector3(-0.55,1.12,-0.15),Color("#3b2a46"),0.03)
		geometry.box(visual,Vector3(0.15,0.14,0.9),Vector3(0.55,1.12,-0.15),Color("#3b2a46"),0.03)
		geometry.box(visual,Vector3(0.16,0.07,1.1),Vector3(0,0.12,1.95),accent)
	elif type_id=="warden":
		geometry.box(visual,Vector3(2.12,0.30,0.42),Vector3(0,0.44,-1.28),Color("#3c465c"),0.045)
		geometry.box(visual,Vector3(2.16,0.12,0.60),Vector3(0,0.74,-1.32),accent,0.035)
		geometry.box(visual,Vector3(0.20,0.44,2.15),Vector3(-0.96,0.46,0.06),Color("#303a4e"),0.035)
		geometry.box(visual,Vector3(0.20,0.44,2.15),Vector3(0.96,0.46,0.06),Color("#303a4e"),0.035)
		geometry.box(visual,Vector3(0.08,0.08,1.85),Vector3(-0.96,0.72,0.06),accent)
		geometry.box(visual,Vector3(0.08,0.08,1.85),Vector3(0.96,0.72,0.06),accent)
		geometry.box(visual,Vector3(1.30,0.12,0.34),Vector3(0,1.08,0.42),Color("#303a4e"),0.03)
		for i in range(3):
			geometry.box(visual,Vector3(0.22,0.12,0.22),Vector3(-0.42+float(i)*0.42,1.18,0.42),Color("#ffe066"),0.025)
		geometry.box(visual,Vector3(2.16,0.14,0.46),Vector3(0,1.02,1.46),Color("#303a4e"),0.04)
		geometry.box(visual,Vector3(0.16,0.07,1.2),Vector3(0,0.12,1.96),accent)
	else:
		geometry.box(visual,Vector3(2.22,0.11,0.46),Vector3(0,1.04,1.24),Color("#26324a"),0.04)
		geometry.box(visual,Vector3(0.16,0.36,0.20),Vector3(-0.78,0.82,1.22),Color("#1f2b3f"),0.03)
		geometry.box(visual,Vector3(0.16,0.36,0.20),Vector3(0.78,0.82,1.22),Color("#1f2b3f"),0.03)
		geometry.box(visual,Vector3(0.18,0.22,1.85),Vector3(-0.95,0.32,0.02),Color("#233049"),0.03)
		geometry.box(visual,Vector3(0.18,0.22,1.85),Vector3(0.95,0.32,0.02),Color("#233049"),0.03)
		geometry.box(visual,Vector3(0.07,0.06,1.7),Vector3(-0.95,0.47,0.02),accent)
		geometry.box(visual,Vector3(0.07,0.06,1.7),Vector3(0.95,0.47,0.02),accent)
		geometry.box(visual,Vector3(0.36,0.10,0.80),Vector3(-0.70,1.14,-0.20),Color("#28425a"),0.03)
		geometry.box(visual,Vector3(0.36,0.10,0.80),Vector3(0.70,1.14,-0.20),Color("#28425a"),0.03)
		geometry.box(visual,Vector3(0.16,0.07,1.1),Vector3(0,0.12,1.92),accent)
	var glows: Array=[]
	for sx in [-0.43,0.43]:
		var glow:=RouteKit.glow_quad(node,Vector3(float(sx)*float(cfg["scale"]),0.60*float(cfg["scale"]),1.86*float(cfg["scale"])),2.35,Color(accent.r,accent.g,accent.b,0.9))
		glow.name="BoostGlow"
		glow.visible=false
		glows.append(glow)
		var inner:=RouteKit.glow_quad(node,Vector3(float(sx)*float(cfg["scale"]),0.58*float(cfg["scale"]),1.98*float(cfg["scale"])),1.25,Color(1.0,0.86,0.55,0.95))
		inner.name="BoostCore"
		inner.visible=false
		glows.append(inner)
	var charge:=RouteKit.glow_quad(node,Vector3(0,0.82*float(cfg["scale"]),-1.78*float(cfg["scale"])),2.2,Color(accent.r,accent.g,accent.b,0.95))
	charge.name="MuzzleCharge"
	charge.visible=false
	var tag:=Label3D.new()
	tag.name="InterceptorTag"
	tag.billboard=BaseMaterial3D.BILLBOARD_ENABLED
	tag.shaded=false
	tag.no_depth_test=true
	tag.fixed_size=false
	tag.font_size=54
	tag.pixel_size=0.0072
	tag.outline_size=14
	tag.outline_modulate=Color(0.02,0.025,0.05,0.95)
	tag.modulate=accent
	tag.position=Vector3(0,2.18,0)
	tag.horizontal_alignment=HORIZONTAL_ALIGNMENT_CENTER
	tag.text="%s  %d/%d" % [str(cfg["name"]),int(cfg["hp"]),int(cfg["hp"])]
	node.add_child(tag)
	return {"node":node,"visual":visual,"tag":tag,"glows":glows,"charge":charge}

