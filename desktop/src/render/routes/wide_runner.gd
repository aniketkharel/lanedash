extends Node
## Wide 7-lane curved-highway runner used by the main build's default solo Play mode.
## Owns the looped wide tile visuals, seeded infinite rows, styles/perks and the wide run state;
## drives the game's existing car, camera rig, particles, audio, HUD and progression shell.
const TrackPath = preload("res://src/render/routes/track_path.gd")
const WideTileBuilder = preload("res://src/render/routes/wide_tile_builder.gd")
const Kit = preload("res://src/render/routes/route_kit.gd")
const WideTerrain = preload("res://src/render/routes/wide_terrain.gd")
const WideInterceptors = preload("res://src/render/routes/wide_interceptors.gd")
const WideScatter = preload("res://src/render/routes/wide_scatter.gd")
const Settings = preload("res://src/core/settings.gd")
const Controls = preload("res://src/ui/input.gd")
const WideSfx = preload("res://src/audio/wide_sfx.gd")
const CoinScene = preload("res://scenes/models/coin.tscn")
const NitroScene = preload("res://scenes/models/nitro.tscn")
const AmmoScene = preload("res://scenes/models/ammo.tscn")
const ConeScene = preload("res://scenes/models/cone.tscn")
const ConePairScene = preload("res://scenes/models/cone_pair.tscn")
const BarrierScene = preload("res://scenes/models/barrier.tscn")
const RoadblockScene = preload("res://scenes/models/roadblock.tscn")
const CargoScene = preload("res://scenes/models/cargo.tscn")
const TireScene = preload("res://scenes/models/tire.tscn")
const ProjectileScene = preload("res://scenes/models/projectile.tscn")
const LANES := [-7.05,-4.70,-2.35,0.0,2.35,4.70,7.05]
const LANE_COUNT := 7
const CAR_LIMIT := 7.70
const STEER_SPEED := 11.0
const BOOST_MULTIPLIER := 1.38
const ROW_START := 42.5
const ROW_SPACING := 19.0
const SPAWN_AHEAD := 132.0
const DESPAWN_BEHIND := 22.0
const LAYOUT_SEED := 20261230
const MAX_COMBO := 8
const COMBO_STEP := 4
const RACE_STYLES := {
	"cruise":{"name":"CRUISE","description":"balanced coins, nitro, ammo and ballistic drops","max_shield":4,"start_shield":4,"speed_scale":1.0,"boost_time":3.0,"boost_cooldown":3.9,"combo_decay":3.2,"score_scale":1.0,"smash_scale":1.0,"frenzy_time":6.0,"start_nitro":1},
	"bounty":{"name":"BOUNTY","description":"heavier cargo, more ammo and ballistic drops","max_shield":5,"start_shield":4,"speed_scale":1.0,"boost_time":3.0,"boost_cooldown":3.4,"combo_decay":3.6,"score_scale":1.1,"smash_scale":1.15,"frenzy_time":7.0,"start_nitro":1},
	"gauntlet":{"name":"GAUNTLET","description":"dense hazards, 3 shields, faster and worth more","max_shield":4,"start_shield":3,"speed_scale":1.07,"boost_time":2.6,"boost_cooldown":3.7,"combo_decay":2.7,"score_scale":1.3,"smash_scale":1.3,"frenzy_time":5.0,"start_nitro":1},
}
const MAX_AMMO := 5
const MAX_BALLISTIC := 3
const BALLISTIC_KEY := KEY_G
const BULLET_COOLDOWN := 0.15
const BULLET_SPEED := 108.0
const BULLET_RANGE := 175.0
const BULLET_MAX_AGE := 1.65
const BULLET_HEIGHT := 0.74
const MISSILE_COOLDOWN := 0.62
const MISSILE_SPEED := 92.0
const MISSILE_RANGE := 150.0
const BLAST_HALF_S := 11.0
const BLAST_HALF_U := 15.0
const AIR_DURATION := 1.2
const AIR_HEIGHT := 3.15
const AIR_CLEAR_HEIGHT := 0.55
const RAMP_EVERY_ROWS := 6
const RAMP_ROW_OFFSET := 3
const RAMP_LEAD := 4.8
const SLAM_HALF_S := 9.0
const SLAM_HALF_U := 7.5
const CHAIN_ROW_EVERY := 5
const CHAIN_FORMATIONS := [
	["cargo","cone","fuel"],
	["tire","cargo","cone"],
	["fuel","barrier","cone"],
]
const HAZARDS := {
	"cone":{"scene":ConeScene,"width":0.66,"base":25},
	"cone_pair":{"scene":ConePairScene,"width":1.34,"base":40},
	"barrier":{"scene":BarrierScene,"width":1.08,"base":50},
	"roadblock":{"scene":RoadblockScene,"width":1.02,"base":60},
	"cargo":{"scene":CargoScene,"width":1.26,"base":120},
	"tire":{"scene":TireScene,"width":0.84,"base":80},
	"fuel":{"scene":null,"width":0.74,"base":90},
}
const CYAN := Color("#00f5d4")
const MAGENTA := Color("#ff2a85")
const YELLOW := Color("#ffd166")
const CREAM := Color("#fff4dd")
var game_ref
var geometry
var sun_node: DirectionalLight3D
var settings: Settings
var path
var world_root: Node3D
var wide_terrain: Node3D
var wide_interceptors
var wide_scatter
var track_root: Node3D
var tile_a: Node3D
var tile_b: Node3D
var items_root: Node3D
var style_id: String="cruise"
var layout_rng:=RandomNumberGenerator.new()
var items: Array[Dictionary]=[]
var pickup_anims: Array[Node]=[]
var row_cursor_s: float=ROW_START
var safe_lane: int=3
var row_index: int=0
# Run state.
var player_s: float=0.0
var car_u: float=0.0
var velocity: float=0.0
var speed: float=26.0
var nitro: int=2
var ammo: int=0
var ballistic: int=0
var shield: int=4
var boost: float=0.0
var boost_cooldown: float=0.0
var boost_pressed: bool=false
var stumble: float=0.0
var invuln: float=0.0
var shot_cooldown: float=0.0
var ballistic_cooldown: float=0.0
var lan_shoot_cd: float=0.0
var airborne: float=0.0
var air_elapsed: float=0.0
var air_height: float=0.0
var air_pitch: float=0.0
var air_roll: float=0.0
var air_roll_time: float=0.0
var air_trick: bool=false
var air_slam_latch: bool=false
var bullets: Array[Dictionary]=[]
var grenades: Array[Dictionary]=[]
var explosions: Array[Dictionary]=[]
var rings: Array[Dictionary]=[]
var combo: int=1
var combo_progress: int=0
var combo_timer: float=0.0
var max_combo: int=1
var frenzy_timer: float=0.0
var coins_collected: int=0
var score: int=0
var wiped_out: bool=false
var look_yaw: float=0.0
var look_pitch: float=0.0
var _built: bool=false
var _cleanup_cursor: int=0

func _style() -> Dictionary:
	return RACE_STYLES[style_id]

func setup(game_node, shared_geometry) -> void:
	if _built:
		return
	_built=true
	game_ref=game_node
	geometry=shared_geometry
	settings=Settings.new()
	settings.load_settings()
	path=TrackPath.new()
	sun_node=WideTerrain.configure_sun(game_node,true)
	world_root=Node3D.new()
	world_root.name="WideWorld"
	add_child(world_root)
	# Asphalt underlay behind the tile start keeps the title/early-run camera bottom clean.
	var underlay: MeshInstance3D=geometry.box(world_root,Vector3(18.4,0.02,80.0),Vector3(0,-0.04,24.0),Color("#141827"))
	underlay.name="NearRoadUnderlay"
	underlay.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	wide_terrain=WideTerrain.new()
	wide_terrain.name="WideTerrainRoot"
	world_root.add_child(wide_terrain)
	wide_terrain.setup(game_node.camera)
	track_root=Node3D.new()
	track_root.name="WideTrackRoot"
	world_root.add_child(track_root)
	tile_a=Node3D.new()
	tile_a.name="WideTileA"
	var builder=WideTileBuilder.new(path,geometry,20261230)
	builder.build(tile_a)
	tile_b=tile_a.duplicate() as Node3D
	tile_b.name="WideTileB"
	track_root.add_child(tile_a)
	track_root.add_child(tile_b)
	items_root=Node3D.new()
	items_root.name="WideItems"
	track_root.add_child(items_root)
	WideSfx.ensure(game_node.audio.bank)
	wide_interceptors=WideInterceptors.new()
	wide_interceptors.build(self,game_node,geometry)
	wide_scatter=WideScatter.new()
	wide_scatter.build(self,game_node,geometry)
	set_world_visible(false)
	reset_state()

func set_world_visible(active: bool) -> void:
	if world_root!=null:
		world_root.visible=active
	if sun_node!=null:
		sun_node.shadow_enabled=active

func reset_state() -> void:
	var cfg: Dictionary=_style()
	player_s=0.0
	car_u=0.0
	velocity=0.0
	nitro=int(cfg["start_nitro"])
	ammo=0
	ballistic=0
	shield=int(cfg["start_shield"])
	boost=0.0
	boost_cooldown=0.0
	boost_pressed=false
	stumble=0.0
	invuln=0.0
	shot_cooldown=0.0
	ballistic_cooldown=0.0
	lan_shoot_cd=0.0
	airborne=0.0
	air_elapsed=0.0
	air_height=0.0
	air_pitch=0.0
	air_roll=0.0
	air_roll_time=0.0
	air_trick=false
	air_slam_latch=false
	combo=1
	combo_progress=0
	combo_timer=0.0
	max_combo=1
	frenzy_timer=0.0
	coins_collected=0
	score=0
	wiped_out=false
	look_yaw=0.0
	look_pitch=0.0
	if wide_interceptors!=null:
		wide_interceptors.reset()
	if wide_scatter!=null:
		wide_scatter.reset()

func clear_items() -> void:
	for item in items:
		var node_ref=item["node"]
		if node_ref!=null and is_instance_valid(node_ref):
			var node=node_ref as Node3D
			if node!=null:
				node.queue_free()
	items.clear()
	pickup_anims.clear()

func prepare_run(game_node, run_seed: int=0) -> void:
	if not _built:
		return
	reset_state()
	_cleanup_cursor=0
	layout_rng.seed=run_seed if run_seed!=0 else LAYOUT_SEED
	clear_items()
	clear_fx()
	row_cursor_s=ROW_START
	safe_lane=3
	row_index=0
	var preset: Dictionary=game_node.difficulty_preset
	var start_speed: float=float(preset.get("start_speed",26.0))*float(_style()["speed_scale"])
	speed=start_speed
	# Starter trail in the center lane: a short coin line and one nitro canister.
	for i in range(6):
		_add_pickup("coin",12.0+float(i)*2.6,0.0)
	_add_pickup("nitro",32.0,0.0)
	if wide_terrain!=null:
		wide_terrain.position.z=0.0
	_spawn_rows_ahead()
	_apply_world(game_node,0.0)
	_sync_progress(game_node)

## Title / loading backdrop: the same linear wide road, Terrain3D hills and roadside
## structure scrolling at 14 m/s behind the main menu, with gameplay rows cleared.
func prepare_title(game_node) -> void:
	if not _built:
		return
	reset_state()
	clear_items()
	clear_fx()
	row_cursor_s=ROW_START
	safe_lane=3
	row_index=0
	_advance_title_world(0.0)
	if game_node!=null:
		game_node.nitro=0
		game_node.ammo=0
		game_node.boost=0
		game_node.speed=26.0
		game_node.car.position=Vector3(0,0,-11.5)
		game_node.car.rotation=Vector3.ZERO
		game_node.car_shadow.position=Vector3(0,0.02,-11.5)
		game_node.hud.set_wide_header("",0.0)

func advance_title(_game_node, distance: float, title_s: float) -> void:
	if not _built:
		return
	_advance_title_world(title_s)

func _advance_title_world(title_s: float) -> void:
	var loop_index:=floori(title_s/maxf(path.arc_length,1.0))
	if tile_a!=null:
		tile_a.position=path.loop_shift*float(loop_index)
		tile_b.position=path.loop_shift*float(loop_index+1)
	if track_root!=null:
		track_root.transform=path.rebased_transform_ext(title_s)
	if wide_terrain!=null:
		wide_terrain.position.z=0.0

func select_style(wanted: String) -> bool:
	if not RACE_STYLES.has(wanted):
		return false
	style_id=wanted
	return true

func _difficulty_preset() -> Dictionary:
	if game_ref!=null and game_ref.difficulty_preset!=null:
		return game_ref.difficulty_preset
	return {"start_speed":26.0,"max_speed":47.0,"speed_per_metre":0.012}

func physics_step(game, dt: float) -> String:
	if not _built or wiped_out:
		return ""
	dt=clampf(dt,0.0,0.05)
	var cfg: Dictionary=_style()
	var preset: Dictionary=_difficulty_preset()
	invuln=maxf(0.0,invuln-dt)
	stumble=maxf(0.0,stumble-dt)
	shot_cooldown=maxf(0.0,shot_cooldown-dt)
	ballistic_cooldown=maxf(0.0,ballistic_cooldown-dt)
	lan_shoot_cd=maxf(0.0,lan_shoot_cd-dt)
	frenzy_timer=maxf(0.0,frenzy_timer-dt)
	var steer: float=Controls.steering(game.settings)
	velocity=lerpf(velocity,steer*STEER_SPEED,1.0-exp(-13.0*dt))
	car_u=clampf(car_u+velocity*dt,-CAR_LIMIT,CAR_LIMIT)
	boost_cooldown=maxf(0.0,boost_cooldown-dt)
	var boost_in: bool=Controls.pressed(game.settings,"boost")
	if boost_in and not boost_pressed:
		_try_boost(game)
	boost_pressed=boost_in
	boost=maxf(0.0,boost-dt)
	if combo_timer>0.0:
		combo_timer=maxf(0.0,combo_timer-dt)
		if combo_timer<=0.0 and combo>1:
			combo=1
			combo_progress=0
	_update_air(game,dt)
	var speed_scale: float=float(cfg["speed_scale"])
	var base_start: float=float(preset.get("start_speed",26.0))
	var base_max: float=float(preset.get("max_speed",47.0))
	var base_per_m: float=float(preset.get("speed_per_metre",0.012))
	speed=minf(base_max*speed_scale,(base_start+player_s*base_per_m)*speed_scale)*(BOOST_MULTIPLIER if boost>0.0 else 1.0)*(0.70 if stumble>0.0 else 1.0)
	game.audio.set_engine(speed,true,boost>0.0,dt)
	var dx:=speed*dt
	player_s+=dx
	game.vehicle_motion.advance(dx,velocity)
	game.speed_lines.advance(boost,dx,speed,dt)
	var glowing_exhaust: bool=boost>0.0 or frenzy_timer>0.0
	for f in game.flames:
		f.visible=glowing_exhaust
		f.scale.z=1.05+sin(player_s*3.0)*0.13
	_spawn_rows_ahead()
	_cleanup_items()
	_process_combat(game,dt)
	_process_items(game)
	_animate_custom_pickups()
	if wide_scatter!=null:
		wide_scatter.update(game,dt)
	if wide_interceptors!=null:
		wide_interceptors.update(game,dt)
	_update_combat_fx(game,dt)
	game.particles.advance(dt,speed)
	for anim in pickup_anims:
		if anim!=null and is_instance_valid(anim):
			anim.call("advance",dt)
	_animate_perk_pickups(dt)
	_apply_world(game,dt)
	_sync_progress(game)
	if wiped_out:
		return "wipeout"
	return ""

func _update_air(game, dt: float) -> void:
	var slam_held: bool=Controls.slam()
	if airborne<=0.0:
		air_height=0.0
		air_pitch=0.0
		air_roll=0.0
		air_slam_latch=slam_held
		return
	airborne=maxf(0.0,airborne-dt)
	air_elapsed+=dt
	if not air_trick and Controls.pressed(game.settings,"trick"):
		air_trick=true
		air_roll_time=0.0
		game.audio.play_fx("perk",1.22)
		game.particles.burst(Vector3(car_u,air_height+0.85,0.0),CYAN,16,0.9)
		_show_message(game,"AIR TRICK ARMED // STICK THE LANDING")
		game.camera_rig.add_trauma(0.06)
	if air_trick:
		air_roll_time+=dt
		air_roll=TAU*clampf(air_roll_time/0.5,0.0,1.0)
	if slam_held and not air_slam_latch and air_elapsed>0.06:
		air_slam_latch=true
		_air_slam(game)
		return
	air_slam_latch=slam_held
	if airborne<=0.0:
		_finish_air(game)
		return
	var phase: float=1.0-airborne/AIR_DURATION
	air_height=sin(phase*PI)*AIR_HEIGHT
	air_pitch=cos(phase*PI)*0.24

func _finish_air(game) -> void:
	var tricked:=air_trick
	airborne=0.0
	air_elapsed=0.0
	air_height=0.0
	air_pitch=0.0
	air_roll=0.0
	air_roll_time=0.0
	air_trick=false
	var pts:=_award(190 if tricked else 110)
	_bump_combo(game,2 if tricked else 1)
	var cfg: Dictionary=_style()
	boost=minf(float(cfg["boost_time"])+0.5,boost+(0.9 if tricked else 0.55))
	var center:=Vector3(car_u,0.4,0.0)
	game.particles.burst(center,CYAN,26 if tricked else 16,1.1)
	game.particles.burst(center,YELLOW,18 if tricked else 10,0.95)
	game.audio.play_fx("perk",1.28 if tricked else 1.0)
	game.audio.play_fx("jump",0.72)
	game.camera_rig.add_trauma(0.3 if tricked else 0.16)
	game.feedback.flash(0.13 if tricked else 0.06)
	_spawn_ring(player_s+1.2,car_u,CYAN if tricked else YELLOW,5.2 if tricked else 3.4,0.46)
	_show_message(game,("AIR TRICK +%d // BOOST" if tricked else "CLEAN LANDING +%d // BOOST") % pts)

func _air_slam(game) -> void:
	var blast_s:=player_s+2.6
	var blast_u:=car_u
	airborne=0.0
	air_elapsed=0.0
	air_height=0.0
	air_pitch=0.0
	air_roll=0.0
	air_roll_time=0.0
	air_trick=false
	var victims: Array=[]
	for item in items:
		if not bool(item["alive"]) or str(item["group"])!="hazard":
			continue
		if absf(float(item["s"])-blast_s)<=SLAM_HALF_S and absf(float(item["u"])-blast_u)<=SLAM_HALF_U:
			victims.append(item)
	var total_pts:=0
	var killed:=0
	for item in victims:
		item["alive"]=false
		if wide_scatter!=null:
			wide_scatter.area_side_effects(game,item)
		var node=item["node"] as Node3D
		if node!=null:
			node.visible=false
		killed+=1
		total_pts+=_award(roundi(float(item["base"])*1.2))
		_bump_combo(game,1)
		var origin:=_scene_item_pos(item)
		game.particles.burst(origin,CYAN,18,1.1)
		game.particles.burst(origin,YELLOW,12,0.95)
		_spawn_explosion(game,float(item["s"]),float(item["u"]),0.55,false,0.04+0.03*float(killed))
	if killed>=2:
		total_pts+=_award(120)
	elif killed==1:
		total_pts+=_award(40)
	_spawn_ring(blast_s,blast_u,CYAN,13.0,0.5)
	_spawn_ring(blast_s,blast_u,YELLOW,8.0,0.38)
	if wide_interceptors!=null:
		wide_interceptors.blast_hit(game,blast_s,blast_u,SLAM_HALF_S,SLAM_HALF_U,2)
	var center:=Vector3(car_u,0.42,0.0)
	game.particles.burst(center,CYAN,34,1.32)
	game.particles.burst(center,YELLOW,22,1.14)
	game.particles.burst(center+Vector3(0,0.3,-2.5),Color("#7df9ee"),18,1.2)
	game.audio.play_fx("ballistic_boom",1.28)
	game.audio.play_fx("smash",0.82)
	game.camera_rig.add_trauma(0.68)
	game.feedback.flash(0.2)
	if killed>0:
		_show_message(game,"SHOCKWAVE SLAM x%d // +%d" % [killed,total_pts])
	else:
		_show_message(game,"SHOCKWAVE SLAM")

func _trigger_ramp(game, item: Dictionary) -> void:
	item["used"]=true
	airborne=AIR_DURATION
	air_elapsed=0.0
	air_height=0.0
	air_pitch=0.24
	air_roll=0.0
	air_roll_time=0.0
	air_trick=false
	air_slam_latch=Controls.slam()
	var center:=Vector3(car_u,0.48,-0.4)
	game.audio.play_fx("jump",1.05)
	game.particles.burst(center,CYAN,20,1.0)
	game.particles.burst(center,YELLOW,14,0.9)
	_spawn_ring(float(item["s"])+0.6,car_u,YELLOW,4.4,0.38)
	game.camera_rig.add_trauma(0.22)
	game.feedback.flash(0.09)
	_show_message(game,"BOOST RAMP // Q TRICK // S SLAM")

## LAN sabotage: drop a telegraphed cone into `lane` (0-6) at the next clear stretch.
func add_lan_sabotage(game, lane: int) -> void:
	if not _built or wiped_out:
		return
	var lane_idx:=clampi(lane,0,LANE_COUNT-1)
	var lane_u:=float(LANES[lane_idx])
	for offset in [46.0,56.0,38.0,64.0]:
		var s: float=player_s+float(offset)
		var blocked:=false
		for item in items:
			if not bool(item["alive"]) or str(item["group"])!="hazard":
				continue
			if absf(float(item["s"])-s)<5.5 and absf(float(item["u"])-lane_u)<1.35:
				blocked=true
				break
		if not blocked:
			_add_hazard("cone",s,lane_u)
			_spawn_ring(s,lane_u,MAGENTA,3.2,0.36)
			if game!=null:
				var wp:=_scene_pos_at(s,lane_u,0.6)
				game.particles.burst(wp,MAGENTA,14,0.9)
			return

func _spawn_ring(s: float, u: float, color: Color, radius: float, duration: float) -> void:
	var node:=MeshInstance3D.new()
	node.name="JumpRing"
	var ring:=TorusMesh.new()
	ring.inner_radius=0.88
	ring.outer_radius=1.0
	ring.rings=32
	ring.ring_segments=6
	node.mesh=ring
	var mat:=_fx_material(color)
	node.material_override=mat
	node.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	node.transform=path.ext_transform(s,u,0.075)
	node.scale=Vector3(0.6,1.0,0.6)
	items_root.add_child(node)
	rings.append({"node":node,"mat":mat,"age":0.0,"duration":duration,"radius":radius,"base":color})

func _apply_world(game, dt: float) -> void:
	var loop_index:=floori(player_s/maxf(path.arc_length,1.0))
	if tile_a!=null:
		tile_a.position=path.loop_shift*float(loop_index)
		tile_b.position=path.loop_shift*float(loop_index+1)
	if track_root!=null:
		track_root.transform=path.rebased_transform_ext(player_s)
	if wide_terrain!=null:
		wide_terrain.position.z=0.0
	if game==null:
		return
	game.car.position=Vector3(car_u,air_height,0.0)
	game.car.rotation=Vector3(air_pitch,clampf(-velocity*0.018,-0.145,0.145),clampf(-velocity*0.017,-0.135,0.135)+air_roll)
	game.car_shadow.position=Vector3(car_u,0.022,0)
	game.car_shadow.scale=Vector3.ONE*(1.0-0.26*clampf(air_height/AIR_HEIGHT,0.0,1.0))
	var preset: Dictionary=_difficulty_preset()
	var base_start: float=float(preset.get("start_speed",26.0))*float(_style()["speed_scale"])
	var base_max: float=float(preset.get("max_speed",47.0))*float(_style()["speed_scale"])
	game.camera_rig.update_rig(dt,car_u,velocity,boost>0.0,combo,speed,base_start,base_max,game.settings.screen_shake,air_height)
	if dt>0.0:
		var look_s:=player_s+10.0+speed*0.28
		var tangent: Vector3=path.local_tangent_ext(player_s,look_s)
		var yaw_target:=atan2(-tangent.x,-tangent.z)
		var pitch_target:=asin(clampf(tangent.y,-0.45,0.45))
		look_yaw=lerpf(look_yaw,yaw_target,1.0-exp(-4.5*dt))
		look_pitch=lerpf(look_pitch,pitch_target,1.0-exp(-4.5*dt))
		game.camera.rotation.y=clampf(look_yaw*0.72,-0.48,0.48)
		game.camera.rotation.x+=look_pitch*0.55

func _sync_progress(game) -> void:
	game.nitro=nitro
	game.ammo=ammo
	game.boost=boost
	game.boost_cooldown=boost_cooldown
	game.speed=speed
	game.velocity=velocity
	game.travel=player_s
	var prog=game.progress
	prog.points=float(score)
	prog.multiplier=combo
	prog.streak=coins_collected
	prog.shield=shield
	prog.magnet=0.0
	prog.fever=1.0 if frenzy_timer>0.0 else 0.0
	prog.unlocked=6
	game.hud.refresh(prog,player_s,nitro,ammo,speed,boost,boost_cooldown,false)
	game.hud.set_wide_header(str(_style()["name"]),frenzy_timer)
	game.hud.set_wide_ballistic(ballistic)
	if wide_interceptors!=null:
		var status: Dictionary=wide_interceptors.hud_status()
		game.hud.set_wide_interceptor(str(status.get("text","")),status.get("color",Color.WHITE),bool(status.get("urgent",false)),int(status.get("hp",-1)),int(status.get("max_hp",-1)))

func _show_message(game, text: String) -> void:
	if game!=null and game.has_method("notify"):
		game.notify(text)

func _try_boost(game) -> bool:
	if boost>0.0 or boost_cooldown>0.0 or nitro<=0:
		return false
	var cfg: Dictionary=_style()
	nitro-=1
	boost=float(cfg["boost_time"])
	boost_cooldown=float(cfg["boost_cooldown"])
	game.audio.play_fx("boost")
	_show_message(game,"OVERCHARGE // BOOST")
	return true

func _award(base: int) -> int:
	var cfg: Dictionary=_style()
	var mult:=combo*(2 if frenzy_timer>0.0 else 1)
	var pts:=roundi(float(base)*float(mult)*float(cfg["score_scale"]))
	score+=pts
	combo_timer=float(cfg["combo_decay"])
	return pts

func _bump_combo(game, amount: int=1) -> void:
	combo_progress+=amount
	while combo_progress>=COMBO_STEP and combo<MAX_COMBO:
		combo_progress-=COMBO_STEP
		combo+=1
		max_combo=maxi(max_combo,combo)
		_show_message(game,"COMBO x%d" % combo)
		game.audio.play_fx("perk",0.9+0.03*float(combo))
		game.camera_rig.add_trauma(0.08)
	if combo>=MAX_COMBO:
		combo_progress=0

# ---------------------------------------------------------------------------
# Procedural rows (global arc space, endless across loops)
# ---------------------------------------------------------------------------

func _spawn_rows_ahead() -> void:
	while row_cursor_s<player_s+SPAWN_AHEAD:
		var step:=layout_rng.randi_range(-1,1)
		safe_lane=clampi(safe_lane+step,0,LANE_COUNT-1)
		if row_index==0:
			safe_lane=3
		var phase:=row_index%CHAIN_ROW_EVERY
		var cycle:=int(row_index/CHAIN_ROW_EVERY)
		var hazard_lanes: Array[int]=[]
		match phase:
			0:
				hazard_lanes=_spawn_gate_row(row_cursor_s,safe_lane,cycle)
			1:
				hazard_lanes=_spawn_convoy_row(row_cursor_s,safe_lane,cycle)
			2:
				hazard_lanes=_spawn_slalom_row(row_cursor_s,safe_lane,cycle)
			3:
				hazard_lanes=_spawn_prepare_row(row_cursor_s,safe_lane,cycle)
			_:
				hazard_lanes=_spawn_chain_formation(row_cursor_s,safe_lane,row_index)
		if row_index>0 and row_index%RAMP_EVERY_ROWS==RAMP_ROW_OFFSET and not hazard_lanes.is_empty():
			_add_ramp(row_cursor_s-RAMP_LEAD,float(LANES[int(hazard_lanes[0])]))
		_add_safe_reward(row_cursor_s,row_index,phase)
		if row_index>0 and row_index%6==0:
			var free:=_free_lanes_for(hazard_lanes,safe_lane)
			var side_kind:=_side_reward_kind(row_index)
			if not free.is_empty() and side_kind!="coin":
				var side_lane:int=int(free[int(row_index/6)%free.size()])
				_add_pickup(side_kind,row_cursor_s+3.0,float(LANES[side_lane]))
		row_cursor_s+=ROW_SPACING
		row_index+=1

func _free_lanes_for(used_lanes: Array[int], safe_lane_now: int) -> Array[int]:
	var free: Array[int]=[]
	for lane in range(LANE_COUNT):
		if lane==safe_lane_now or used_lanes.has(lane):
			continue
		free.append(lane)
	return free

func _add_safe_reward(row_s: float, index: int, phase: int) -> void:
	var kind:=_safe_reward_kind(index)
	var lane_u:=float(LANES[safe_lane])
	if kind=="coin":
		if phase==0 or phase==2:
			_add_pickup("coin",row_s+2.2,lane_u)
			_add_pickup("coin",row_s,lane_u)
			_add_pickup("coin",row_s-2.2,lane_u)
		else:
			_add_pickup("coin",row_s,lane_u)
	else:
		_add_pickup(kind,row_s,lane_u)

## Phase 0: a clean gate with two hazards flanking an open corridor and a coin trail.
func _spawn_gate_row(row_s: float, safe_lane_now: int, cycle: int) -> Array[int]:
	var lanes: Array[int]=[]
	var left:=safe_lane_now-2
	var right:=safe_lane_now+2
	if left>=0 and right<LANE_COUNT:
		lanes=[left,right]
	elif safe_lane_now<=2:
		lanes=[mini(safe_lane_now+2,LANE_COUNT-1),mini(safe_lane_now+3,LANE_COUNT-1)]
	else:
		lanes=[maxi(safe_lane_now-3,0),maxi(safe_lane_now-2,0)]
	var cleaned: Array[int]=[]
	for lane in lanes:
		if lane!=safe_lane_now and not cleaned.has(lane):
			cleaned.append(lane)
	var themes: Array=[["barrier","roadblock"],["roadblock","fuel"],["barrier","cargo"]]
	var kinds: Array=themes[cycle%themes.size()]
	for i in range(cleaned.size()):
		_add_hazard(str(kinds[i%kinds.size()]),row_s,float(LANES[cleaned[i]]))
	return cleaned

## Phase 1: a two-vehicle convoy on one side of the road (cargo/tyre/fuel combinations).
func _spawn_convoy_row(row_s: float, safe_lane_now: int, cycle: int) -> Array[int]:
	var side:=1 if cycle%2==0 else -1
	var candidates: Array=[[5,6],[4,5],[3,4],[2,3],[1,2]] if side>0 else [[0,1],[1,2],[2,3],[3,4],[4,5]]
	var picked: Array[int]=[]
	for pair in candidates:
		if int(pair[0])==safe_lane_now or int(pair[1])==safe_lane_now:
			continue
		picked=[int(pair[0]),int(pair[1])]
		break
	if picked.is_empty():
		for lane in range(LANE_COUNT):
			if lane!=safe_lane_now:
				picked.append(lane)
				if picked.size()==2:
					break
	var forms: Array=[["cargo","tire"],["cargo","fuel"],["tire","roadblock"]]
	var kinds: Array=forms[cycle%forms.size()]
	for i in range(picked.size()):
		var kind:=str(kinds[i%kinds.size()])
		if kind=="fuel" and row_s<80.0:
			kind="tire"
		_add_hazard(kind,row_s,float(LANES[picked[i]]))
	return picked

## Phase 2: one hazard on alternating sides with a short coin line weaving beside it.
func _spawn_slalom_row(row_s: float, safe_lane_now: int, cycle: int) -> Array[int]:
	var side:=1 if cycle%2==0 else -1
	var hazard_lane:=safe_lane_now+side*2
	if hazard_lane<0 or hazard_lane>=LANE_COUNT:
		hazard_lane=safe_lane_now+side
	if hazard_lane<0 or hazard_lane>=LANE_COUNT:
		side=-side
		hazard_lane=safe_lane_now+side*2
		if hazard_lane<0 or hazard_lane>=LANE_COUNT:
			hazard_lane=safe_lane_now+side
	if hazard_lane<0 or hazard_lane>=LANE_COUNT or hazard_lane==safe_lane_now:
		hazard_lane=clampi(safe_lane_now+(1 if safe_lane_now<LANE_COUNT/2 else -1),0,LANE_COUNT-1)
	var kinds=["cone_pair","cargo","barrier","fuel"]
	var kind: String=str(kinds[cycle%kinds.size()])
	if kind=="fuel" and row_s<80.0:
		kind="barrier"
	_add_hazard(kind,row_s,float(LANES[hazard_lane]))
	var trail_lane:=safe_lane_now+side
	if trail_lane!=safe_lane_now and trail_lane!=hazard_lane and trail_lane>=0 and trail_lane<LANE_COUNT:
		_add_pickup("coin",row_s+1.8,float(LANES[trail_lane]))
		_add_pickup("coin",row_s-1.8,float(LANES[trail_lane]))
	return [hazard_lane]

## Phase 3: single-hazard breather before a chain row (often paired with the row ramp).
func _spawn_prepare_row(row_s: float, safe_lane_now: int, cycle: int) -> Array[int]:
	var side:=1 if cycle%2==0 else -1
	var lane:=safe_lane_now+side*2
	if lane<0 or lane>=LANE_COUNT:
		lane=safe_lane_now+side
	if lane<0 or lane>=LANE_COUNT:
		lane=safe_lane_now-side
	_add_hazard(_pick_hazard_kind(row_s),row_s,float(LANES[lane]))
	return [lane]

## Three adjacent hazards just off the safe lane, built as a deliberate Scattershift setup.
func _spawn_chain_formation(row_s: float, safe_lane_now: int, index: int) -> Array[int]:
	var starts: Array[int]=[]
	var best_dist:=99
	for start in range(0,LANE_COUNT-2):
		if safe_lane_now>=start and safe_lane_now<=start+2:
			continue
		var dist:=start-safe_lane_now if safe_lane_now<start else safe_lane_now-(start+2)
		if dist<best_dist:
			best_dist=dist
			starts=[start]
		elif dist==best_dist:
			starts.append(start)
	if starts.is_empty():
		return []
	var start_lane:int=int(starts[layout_rng.randi_range(0,starts.size()-1)])
	var forms: Array=CHAIN_FORMATIONS[int((index-4)/CHAIN_ROW_EVERY)%CHAIN_FORMATIONS.size()] if index>=4 else CHAIN_FORMATIONS[0]
	var kinds: Array=forms.duplicate()
	if start_lane>safe_lane_now:
		kinds.reverse()
	var lanes: Array[int]=[]
	for i in range(kinds.size()):
		var lane:=start_lane+i
		if lane>=LANE_COUNT:
			break
		lanes.append(lane)
		_add_hazard(str(kinds[i]),row_s,float(LANES[lane]))
	return lanes

func _cleanup_items() -> void:
	_cleanup_cursor+=1
	if _cleanup_cursor%8!=0:
		return
	for i in range(items.size()-1,-1,-1):
		var item=items[i]
		if float(item["s"])<player_s-DESPAWN_BEHIND:
			var node_ref=item["node"]
			if node_ref!=null and is_instance_valid(node_ref):
				var node=node_ref as Node3D
				if node!=null:
					node.queue_free()
			items.remove_at(i)
	for i in range(pickup_anims.size()-1,-1,-1):
		var anim=pickup_anims[i]
		if anim==null or not is_instance_valid(anim):
			pickup_anims.remove_at(i)

func _pick_hazard_kind(s: float) -> String:
	var late:=clampf((s-70.0)/190.0,0.0,1.0)
	var entries: Array=[]
	match style_id:
		"gauntlet":
			entries=[
				["cone",maxf(0.08,0.18-0.08*late)],["barrier",maxf(0.10,0.22-0.06*late)],
				["cone_pair",0.07],["roadblock",0.18],["cargo",0.13],
				["tire",0.10+0.02*late],["fuel",(0.10+0.08*late) if s>=64.0 else 0.0],
			]
		"bounty":
			entries=[
				["cone",maxf(0.08,0.18-0.05*late)],["barrier",maxf(0.10,0.20-0.05*late)],
				["cone_pair",0.09],["roadblock",0.16],["cargo",0.18],
				["tire",0.09],["fuel",(0.10+0.07*late) if s>=64.0 else 0.0],
			]
		_:
			entries=[
				["cone",maxf(0.10,0.26-0.10*late)],["barrier",maxf(0.10,0.24-0.08*late)],
				["cone_pair",0.10],["roadblock",0.18],["cargo",0.11+0.03*late],
				["tire",0.07+0.03*late],["fuel",(0.08+0.07*late) if s>=70.0 else 0.0],
			]
	var total:=0.0
	for e in entries:
		total+=float(e[1])
	if total<=0.0:
		return "cone"
	var roll:=layout_rng.randf()*total
	for e in entries:
		roll-=float(e[1])
		if roll<=0.0:
			return str(e[0])
	return str(entries[0][0])

func _safe_reward_kind(index: int) -> String:
	if index<=0:
		return "coin"
	match style_id:
		"bounty":
			if index%8==2:
				return "ballistic"
			if index%5==0:
				return "ammo"
			if index%7==3:
				return "frenzy"
			if index%9==6:
				return "nitro"
			if index%11==8:
				return "shield"
			return "coin"
		"gauntlet":
			if index%10==7:
				return "ballistic"
			if index%6==0:
				return "shield"
			if index%8==3:
				return "nitro"
			if index%9==5:
				return "ammo"
			if index%13==10:
				return "frenzy"
			return "coin"
		_:
			if index%11==6:
				return "ballistic"
			if index%7==3:
				return "nitro"
			if index%7==5:
				return "ammo"
			if index%9==8:
				return "frenzy"
			if index%13==11:
				return "shield"
			return "coin"

func _side_reward_kind(index: int) -> String:
	match style_id:
		"bounty":
			var cycle:=index%10
			if cycle==0:
				return "ammo"
			if cycle==2:
				return "shield"
			if cycle==4:
				return "frenzy"
			if cycle==6:
				return "ballistic"
			if cycle==8:
				return "nitro"
			return "coin"
		"gauntlet":
			var cycle:=index%10
			if cycle==0:
				return "shield"
			if cycle==2:
				return "ballistic"
			if cycle==4:
				return "nitro"
			if cycle==6:
				return "ammo"
			return "coin"
		_:
			var cycle:=index%10
			if cycle==0:
				return "nitro"
			if cycle==2:
				return "shield"
			if cycle==4:
				return "ammo"
			if cycle==6:
				return "frenzy"
			if cycle==8:
				return "ballistic"
			return "coin"

func _add_hazard(kind: String, s: float, u: float) -> void:
	var info: Dictionary=HAZARDS[kind]
	var node: Node3D
	if kind=="tire":
		node=WideTileBuilder.make_tire_stack(geometry)
	elif kind=="fuel":
		node=WideTileBuilder.make_fuel_barrel(geometry)
	elif kind=="barrier":
		node=WideTileBuilder.make_barricade(geometry)
	elif kind=="roadblock":
		node=WideTileBuilder.make_roadblock(geometry)
	else:
		var scene: PackedScene=info["scene"]
		node=scene.instantiate() as Node3D
	items_root.add_child(node)
	node.transform=path.ext_transform(s,u,0.0)
	items.append({"node":node,"s":s,"u":u,"kind":kind,"group":"hazard","alive":true,"width":float(info["width"]),"base":int(info["base"]),"visual":null})

func _add_ramp(s: float, u: float) -> void:
	var node:=WideTileBuilder.make_ramp(geometry)
	items_root.add_child(node)
	node.transform=path.ext_transform(s,u,0.0)
	items.append({"node":node,"s":s,"u":u,"kind":"ramp","group":"ramp","alive":true,"width":1.32,"base":0,"visual":null,"used":false})

func _animate_custom_pickups() -> void:
	var t:=Time.get_ticks_msec()*0.001
	for item in items:
		if not bool(item["alive"]) or str(item["group"])!="pickup":
			continue
		var visual=item.get("visual") as Node3D
		if visual==null or not is_instance_valid(visual):
			continue
		var phase:=float(item["s"])*0.65
		visual.position.y=sin(t*2.2+phase)*0.055
		visual.rotation.y=sin(t*1.15+phase)*0.45

func _add_pickup(kind: String, s: float, u: float) -> void:
	var node: Node3D
	var visual: Node3D=null
	if kind=="shield" or kind=="frenzy" or kind=="ballistic":
		node=Node3D.new()
		visual=Node3D.new()
		node.add_child(visual)
		_build_perk_visual(node,visual,kind)
	else:
		var scene: PackedScene=CoinScene if kind=="coin" else (NitroScene if kind=="nitro" else AmmoScene)
		node=scene.instantiate() as Node3D
		if node.has_method("advance"):
			pickup_anims.append(node)
	items_root.add_child(node)
	node.transform=path.ext_transform(s,u,0.0)
	items.append({"node":node,"s":s,"u":u,"kind":kind,"group":"pickup","alive":true,"width":1.3,"base":25,"visual":visual})

func _build_perk_visual(node: Node3D, visual: Node3D, kind: String) -> void:
	if kind=="shield":
		var outer: MeshInstance3D=geometry.box(visual,Vector3(0.64,0.64,0.13),Vector3(0,0.90,0),Color("#18e6ef"),0.035)
		outer.rotation.z=PI*0.25
		var inner: MeshInstance3D=geometry.box(visual,Vector3(0.44,0.44,0.15),Vector3(0,0.90,0),Color("#0b3550"),0.02)
		inner.rotation.z=PI*0.25
		var core: MeshInstance3D=geometry.box(visual,Vector3(0.24,0.24,0.17),Vector3(0,0.90,0),CREAM,0.018)
		core.rotation.z=PI*0.25
		Kit.glow_quad(node,Vector3(0,0.92,0.16),1.7,Color(CYAN.r,CYAN.g,CYAN.b,0.5))
	elif kind=="ballistic":
		# Proper hovering collectible rocket: cream body, orange warhead, fins, bands, flame and glow.
		Kit.glow_quad(node,Vector3(0,0.95,0.17),2.5,Color(1.0,0.60,0.24,0.55))
		Kit.glow_quad(node,Vector3(0,0.30,0.16),1.35,Color(1.0,0.86,0.45,0.72))
		geometry.cylinder(visual,0.14,0.02,0.30,Vector3(0,0.23,0),Color("#ffb347"),0.024)
		geometry.cylinder(visual,0.075,0.012,0.18,Vector3(0,0.19,0),Color("#fff1a8"),0.016)
		geometry.cylinder(visual,0.13,0.165,0.16,Vector3(0,0.44,0),Color("#2f3640"),0.026)
		geometry.cylinder(visual,0.175,0.175,0.66,Vector3(0,0.86,0),Color("#f2ead8"),0.032)
		geometry.cylinder(visual,0.025,0.175,0.40,Vector3(0,1.39,0),Color("#ff8a3d"),0.032)
		geometry.cylinder(visual,0.012,0.05,0.10,Vector3(0,1.63,0),Color("#ffe066"),0.018)
		geometry.cylinder(visual,0.182,0.182,0.09,Vector3(0,1.08,0),CYAN,0.024)
		geometry.cylinder(visual,0.182,0.182,0.075,Vector3(0,0.66,0),YELLOW,0.024)
		geometry.cylinder(visual,0.178,0.178,0.08,Vector3(0,0.55,0),Color("#3a4354"),0.024)
		for side in [-1.0,1.0]:
			var fin: MeshInstance3D=geometry.box(visual,Vector3(0.34,0.36,0.075),Vector3(side*0.27,0.61,0),Color("#2f3640"),0.026)
			fin.rotation.z=side*0.32
		var fin_front: MeshInstance3D=geometry.box(visual,Vector3(0.075,0.32,0.32),Vector3(0,0.61,-0.19),Color("#2f3640"),0.026)
		fin_front.rotation.x=-0.2
		var fin_back: MeshInstance3D=geometry.box(visual,Vector3(0.075,0.32,0.32),Vector3(0,0.61,0.19),Color("#2f3640"),0.026)
		fin_back.rotation.x=0.2
		var port: MeshInstance3D=geometry.cylinder(visual,0.075,0.075,0.05,Vector3(0,0.93,0.168),Color("#192233"),0.022)
		port.rotation.x=PI*0.5
		var port_lens: MeshInstance3D=geometry.cylinder(visual,0.042,0.042,0.055,Vector3(0,0.93,0.178),Color("#45f4e6"),0.014)
		port_lens.rotation.x=PI*0.5
	else:
		var bolt_a: MeshInstance3D=geometry.box(visual,Vector3(0.68,0.19,0.13),Vector3(0,0.92,0),MAGENTA,0.03)
		bolt_a.rotation.z=0.62
		var bolt_b: MeshInstance3D=geometry.box(visual,Vector3(0.68,0.19,0.13),Vector3(0,0.92,0),YELLOW,0.03)
		bolt_b.rotation.z=-0.62
		geometry.box(visual,Vector3(0.68,0.16,0.16),Vector3(0,0.92,0),Color("#ffb347"),0.03)
		Kit.glow_quad(node,Vector3(0,0.92,0.16),1.9,Color(MAGENTA.r,MAGENTA.g,MAGENTA.b,0.5))

func _scene_item_pos(item: Dictionary) -> Vector3:
	var node=item["node"] as Node3D
	if node==null:
		return Vector3.ZERO
	return track_root.transform*node.position+Vector3(0,0.7,0)

func _collect(game, item: Dictionary) -> void:
	item["alive"]=false
	var node=item["node"] as Node3D
	if node==null:
		return
	node.visible=false
	var origin:=_scene_item_pos(item)
	match str(item["kind"]):
		"coin":
			coins_collected+=1
			var pts:=_award(25)
			_bump_combo(game,1)
			game.particles.burst(origin,YELLOW,8,0.8)
			game.audio.play_fx("coin",1.0+0.035*float(combo-1))
		"nitro":
			nitro=mini(3,nitro+1)
			var pts:=_award(100)
			_bump_combo(game,1)
			game.particles.burst(origin,CYAN,16,0.95)
			game.audio.play_fx("nitro")
			_show_message(game,"NITRO +1 // +%d" % pts)
		"shield":
			var cfg: Dictionary=_style()
			shield=mini(int(cfg["max_shield"]),shield+1)
			var pts:=_award(80)
			_bump_combo(game,1)
			game.particles.burst(origin,CYAN,18,1.0)
			game.audio.play_fx("shield")
			_show_message(game,"SHIELD +1 // %d/%d // +%d" % [shield,int(cfg["max_shield"]),pts])
		"frenzy":
			var cfg: Dictionary=_style()
			frenzy_timer=float(cfg["frenzy_time"])
			var pts:=_award(120)
			_bump_combo(game,1)
			game.particles.burst(origin,MAGENTA,20,1.0)
			game.particles.burst(origin,YELLOW,10,0.8)
			game.audio.play_fx("perk",1.25)
			_show_message(game,"FRENZY x2 // %.0fs // +%d" % [frenzy_timer,pts])
		"ammo":
			ammo=mini(MAX_AMMO,ammo+3)
			var pts:=_award(80)
			_bump_combo(game,1)
			game.particles.burst(origin,YELLOW,16,0.95)
			game.audio.play_fx("ammo")
			_show_message(game,"AMMO +3 // %s TO FIRE // +%d" % [fire_key_label(game),pts])
		"ballistic":
			ballistic=mini(MAX_BALLISTIC,ballistic+1)
			var pts:=_award(150)
			_bump_combo(game,1)
			game.particles.burst(origin,Color("#ff9d3d"),20,1.1)
			game.particles.burst(origin,YELLOW,10,0.85)
			game.audio.play_fx("perk",0.82)
			_show_message(game,"MISSILE +1 // G TO STRIKE // +%d" % pts)
		_:
			var pts:=_award(25)

func fire_key_label(game) -> String:
	if game!=null and game.settings!=null:
		return OS.get_keycode_string(game.settings.keys.get("fire",KEY_F)).to_upper()
	return "F"

func _hit_hazard(game, item: Dictionary) -> void:
	if invuln>0.0 and boost<=0.0:
		return
	item["alive"]=false
	if wide_scatter!=null:
		wide_scatter.area_side_effects(game,item)
	var node=item["node"] as Node3D
	if node!=null:
		node.visible=false
	var origin:=_scene_item_pos(item)
	if boost>0.0:
		var cfg: Dictionary=_style()
		var pts:=_award(roundi(float(item["base"])*float(cfg["smash_scale"])))
		_bump_combo(game,1)
		boost=minf(float(cfg["boost_time"])+0.5,boost+0.25)
		game.particles.burst(origin,Color("#ffb347"),22,1.0)
		game.audio.play_fx("smash",1.1)
		game.camera_rig.add_trauma(0.18)
		_show_message(game,"OVERCHARGE SMASH +%d" % pts)
		return
	shield-=1
	invuln=1.0
	stumble=0.65
	game.particles.burst(game.car.position+Vector3(0,0.8,-0.4),CYAN,26,1.1)
	game.audio.play_fx("shield")
	game.camera_rig.add_trauma(0.55)
	if shield<=0:
		wiped_out=true
		boost=0.0
		game.particles.burst(game.car.position+Vector3(0,0.8,-0.4),Color("#ff7447"),42,1.3)
		game.particles.burst(origin,Color("#ff7447"),18,1.0)
	else:
		_show_message(game,"SHIELD BLOCK // %d LEFT" % shield)

func _fx_material(color: Color) -> StandardMaterial3D:
	var mat:=StandardMaterial3D.new()
	mat.shading_mode=BaseMaterial3D.SHADING_MODE_UNSHADED
	mat.transparency=BaseMaterial3D.TRANSPARENCY_ALPHA
	mat.cull_mode=BaseMaterial3D.CULL_DISABLED
	mat.albedo_color=color
	return mat



func clear_fx() -> void:
	for entry in bullets:
		var node=entry["node"] as Node3D
		if node!=null and is_instance_valid(node):
			node.queue_free()
	bullets.clear()
	for entry in grenades:
		var node=entry["node"] as Node3D
		if node!=null and is_instance_valid(node):
			node.queue_free()
	grenades.clear()
	for entry in explosions:
		var node=entry["node"] as Node3D
		if node!=null and is_instance_valid(node):
			node.queue_free()
	explosions.clear()
	for entry in rings:
		var node=entry["node"] as Node3D
		if node!=null and is_instance_valid(node):
			node.queue_free()
	rings.clear()
	if wide_interceptors!=null:
		wide_interceptors.clear_nodes()
	if wide_scatter!=null:
		wide_scatter.clear()

func _scene_pos_at(s: float, u: float, h: float=0.0) -> Vector3:
	var ext: Transform3D=path.ext_transform(s,u,h)
	return track_root.transform*ext.origin

func _lane_index_for_u(u: float) -> int:
	return clampi(roundi((u-LANES[0])/2.35),0,LANE_COUNT-1)

func _lane_hazard_ahead_count(lane_idx: int, min_rel: float, max_rel: float) -> int:
	if lane_idx<0 or lane_idx>=LANE_COUNT:
		return 0
	var count:=0
	var lane_u: float=float(LANES[lane_idx])
	for item in items:
		if not bool(item["alive"]) or str(item["group"])!="hazard":
			continue
		var rel: float=float(item["s"])-player_s
		if rel<min_rel or rel>max_rel:
			continue
		if absf(float(item["u"])-lane_u)<=float(item["width"])+0.30:
			count+=1
	return count

func _process_combat(game, dt: float) -> void:
	if wiped_out or dt<=0.0:
		return
	# Regular ammo: hold F to stream tracer rounds down the current lane. At high combo
	# side rounds peel off into neighboring lanes for a wider desktop-port-style volley.
	var fire_down: bool=Controls.pressed(game.settings,"fire")
	if fire_down and shot_cooldown<=0.0:
		_fire_regular(game)
	# Ballistic ammo: hold G to fire a straight lane missile with a big blast.
	var heavy_down: bool=Input.is_physical_key_pressed(BALLISTIC_KEY) or Input.is_key_pressed(BALLISTIC_KEY)
	if heavy_down and ballistic_cooldown<=0.0:
		_fire_ballistic(game)
	_update_bullets(game,dt)

func _side_bullet_lanes(primary: int, both_sides: bool) -> Array[int]:
	var left:=primary-1
	var right:=primary+1
	var sides: Array[int]=[]
	if both_sides:
		if left>=0:
			sides.append(left)
		if right<LANE_COUNT:
			sides.append(right)
		return sides
	var left_count:=_lane_hazard_ahead_count(left,8.0,BULLET_RANGE)
	var right_count:=_lane_hazard_ahead_count(right,8.0,BULLET_RANGE)
	if left_count==0 and right_count==0:
		if velocity>=0.0 and right<LANE_COUNT:
			sides.append(right)
		elif left>=0:
			sides.append(left)
		elif right<LANE_COUNT:
			sides.append(right)
		return sides
	if right_count>=left_count and right<LANE_COUNT:
		sides.append(right)
	elif left>=0:
		sides.append(left)
	elif right<LANE_COUNT:
		sides.append(right)
	return sides

func _fire_regular(game) -> void:
	shot_cooldown=BULLET_COOLDOWN
	if ammo<=0:
		shot_cooldown=0.35
		game.audio.play_fx("empty",1.2)
		return
	ammo-=1
	var primary:=_lane_index_for_u(car_u)
	var volley: Array[int]=[primary]
	if combo>=4:
		for extra in _side_bullet_lanes(primary,combo>=7):
			if not volley.has(extra):
				volley.append(extra)
	for lane_idx in volley:
		_launch_bullet(lane_idx)
	game.particles.burst(Vector3(car_u,0.86,-1.15),CYAN,7,0.62)
	game.particles.burst(Vector3(car_u,0.86,-1.15),YELLOW,4,0.5)
	game.audio.play_fx("shot",randf_range(0.95,1.08))
	game.camera_rig.add_trauma(0.05)

func _launch_bullet(lane_idx: int) -> void:
	var node:=ProjectileScene.instantiate() as Node3D
	items_root.add_child(node)
	var start_s:=player_s+2.4
	node.transform=path.ext_transform(start_s,car_u,BULLET_HEIGHT)*Transform3D(Basis.IDENTITY.scaled(Vector3(1.45,1.45,1.55)),Vector3.ZERO)
	var glow:=Kit.glow_quad(node,Vector3(0,0,0.32),1.6,Color(0.58,0.98,1.0,0.82))
	glow.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	bullets.append({
		"node":node,
		"s":start_s,
		"start_u":car_u,
		"target_u":float(LANES[lane_idx]),
		"lane":lane_idx,
		"travel":0.0,
		"age":0.0,
	})

func _bullet_u_at(entry: Dictionary, traveled: float) -> float:
	return lerpf(float(entry["start_u"]),float(entry["target_u"]),smoothstep(0.0,8.0,traveled))

func _update_bullets(game, dt: float) -> void:
	for i in range(bullets.size()-1,-1,-1):
		var entry:=bullets[i]
		var node=entry["node"] as Node3D
		if node==null or not is_instance_valid(node):
			bullets.remove_at(i)
			continue
		var old_travel:=float(entry["travel"])
		var step:=BULLET_SPEED*dt
		var old_s:=float(entry["s"])
		var new_s:=old_s+step
		entry["s"]=new_s
		entry["travel"]=old_travel+step
		entry["age"]=float(entry["age"])+dt
		var old_u:=_bullet_u_at(entry,old_travel)
		var new_u:=_bullet_u_at(entry,old_travel+step)
		var yaw:=atan2(old_u-new_u,maxf(step,0.001))
		node.transform=path.ext_transform(new_s,new_u,BULLET_HEIGHT)*Transform3D(Basis(Vector3.UP,yaw).scaled(Vector3(1.45,1.45,1.55)),Vector3.ZERO)
		var hit:=_bullet_hazard_hit(old_s,new_s,old_u,new_u)
		if not hit.is_empty():
			_bullet_impact(game,hit)
			node.queue_free()
			bullets.remove_at(i)
			continue
		if wide_interceptors!=null and wide_interceptors.bullet_hit(game,old_s,new_s,old_u,new_u):
			node.queue_free()
			bullets.remove_at(i)
			continue
		if float(entry["age"])>=BULLET_MAX_AGE or new_s-player_s>BULLET_RANGE:
			node.queue_free()
			bullets.remove_at(i)

func _missile_hazard_hit(old_s: float, new_s: float, old_u: float, new_u: float) -> Dictionary:
	var hit: Dictionary={}
	var hit_s:=INF
	var span:=maxf(new_s-old_s,0.001)
	for item in items:
		if not bool(item["alive"]) or str(item["group"])!="hazard":
			continue
		var s: float=float(item["s"])
		if s<old_s-0.3 or s>new_s+0.3:
			continue
		var frac:=clampf((s-old_s)/span,0.0,1.0)
		var u_at:=lerpf(old_u,new_u,frac)
		if absf(float(item["u"])-u_at)>float(item["width"])+0.36:
			continue
		if s<hit_s:
			hit_s=s
			hit=item
	return hit

func _bullet_hazard_hit(old_s: float, new_s: float, old_u: float, new_u: float) -> Dictionary:
	var hit: Dictionary={}
	var hit_s:=INF
	var span:=maxf(new_s-old_s,0.001)
	for item in items:
		if not bool(item["alive"]) or str(item["group"])!="hazard":
			continue
		var s: float=float(item["s"])
		if s<old_s-0.25 or s>new_s+0.25:
			continue
		var frac:=clampf((s-old_s)/span,0.0,1.0)
		var u_at:=lerpf(old_u,new_u,frac)
		if absf(float(item["u"])-u_at)>float(item["width"])+0.30:
			continue
		if s<hit_s:
			hit_s=s
			hit=item
	return hit

func _lan_attempt_shot(game, lane_idx: int) -> void:
	if lan_shoot_cd>0.0 or game==null or not game.lan.running:
		return
	lan_shoot_cd=1.6
	game.lan.shoot(clampi(lane_idx,0,LANE_COUNT-1))

func _bullet_impact(game, item: Dictionary) -> void:
	_lan_attempt_shot(game,_lane_index_for_u(float(item["u"])))
	if wide_scatter!=null:
		wide_scatter.strike(game,item,0,1)
		return
	item["alive"]=false
	var node=item["node"] as Node3D
	if node!=null:
		node.visible=false
	var s: float=float(item["s"])
	var u: float=float(item["u"])
	var origin:=_scene_item_pos(item)
	var pts:=_award(65)
	_bump_combo(game,1)
	game.particles.burst(origin,YELLOW,24,1.15)
	game.particles.burst(origin,CYAN,12,0.9)
	_spawn_explosion(game,s,u,0.52,false,0.0)
	game.audio.play_fx("smash",1.35)
	game.camera_rig.add_trauma(0.1)
	game.feedback.flash(0.07)
	_show_message(game,"AMMO HIT +%d" % pts)

func _build_missile_visual() -> Node3D:
	# Local forward is -Z so the rocket streaks away from the camera with a bright exhaust.
	var node:=Node3D.new()
	node.name="BallisticMissile"
	var body: MeshInstance3D=geometry.cylinder(node,0.16,0.19,1.02,Vector3(0,0,0),Color("#ece5d0"),0.036)
	body.rotation.x=PI*0.5
	var nose: MeshInstance3D=geometry.cylinder(node,0.025,0.175,0.46,Vector3(0,0,-0.72),Color("#ff8a3d"),0.036)
	nose.rotation.x=-PI*0.5
	var band: MeshInstance3D=geometry.cylinder(node,0.198,0.198,0.11,Vector3(0,0,-0.24),CYAN,0.028)
	band.rotation.x=PI*0.5
	var collar: MeshInstance3D=geometry.cylinder(node,0.198,0.198,0.09,Vector3(0,0,0.14),YELLOW,0.028)
	collar.rotation.x=PI*0.5
	var nozzle: MeshInstance3D=geometry.cylinder(node,0.14,0.19,0.20,Vector3(0,0,0.58),Color("#2f3640"),0.03)
	nozzle.rotation.x=PI*0.5
	var fin_v: MeshInstance3D=geometry.box(node,Vector3(0.06,0.44,0.36),Vector3(0,0.22,0.44),Color("#39465f"),0.026)
	fin_v.rotation.z=0.04
	var fin_bottom: MeshInstance3D=geometry.box(node,Vector3(0.06,0.40,0.36),Vector3(0,-0.20,0.44),Color("#39465f"),0.026)
	fin_bottom.rotation.z=-0.04
	geometry.box(node,Vector3(0.44,0.06,0.36),Vector3(0.22,0,0.44),Color("#39465f"),0.026)
	geometry.box(node,Vector3(0.44,0.06,0.36),Vector3(-0.22,0,0.44),Color("#39465f"),0.026)
	Kit.glow_quad(node,Vector3(0,0,0.84),3.1,Color(1.0,0.56,0.22,0.85))
	Kit.glow_quad(node,Vector3(0,0,0.74),1.5,Color(1.0,0.92,0.55,0.95))
	return node

func _fire_ballistic(game) -> void:
	if ballistic_cooldown>0.0 or wiped_out:
		return
	if ballistic<=0:
		ballistic_cooldown=0.3
		game.audio.play_fx("empty",0.8)
		return
	ballistic-=1
	ballistic_cooldown=MISSILE_COOLDOWN
	var lane_u:=float(LANES[_lane_index_for_u(car_u)])
	var start_s:=player_s+2.8
	var end_s:=player_s+MISSILE_RANGE
	var node:=_build_missile_visual()
	items_root.add_child(node)
	node.transform=path.ext_transform(start_s,car_u,0.92)
	grenades.append({
		"node":node,
		"s":start_s,
		"start_s":start_s,
		"start_u":car_u,
		"u":car_u,
		"target_u":lane_u,
		"end_s":end_s,
		"trail_timer":0.0,
	})
	game.audio.play_fx("ballistic_launch",randf_range(0.96,1.05))
	game.camera_rig.add_trauma(0.16)
	game.particles.burst(Vector3(car_u,0.9,-1.2),Color("#ffb347"),12,0.85)
	game.particles.burst(Vector3(car_u,0.9,-1.2),Color("#ffe066"),6,0.65)
	_show_message(game,"MISSILE AWAY")

func _spawn_explosion(game, s: float, u: float, scale: float, big: bool, delay: float=0.0) -> void:
	var node:=Node3D.new()
	items_root.add_child(node)
	var root_xf: Transform3D=path.ext_transform(s,u,0.16)
	node.transform=root_xf
	var core_mat:=_fx_material(Color(1.0,0.54,0.14,0.95))
	var core:=MeshInstance3D.new()
	var core_mesh:=SphereMesh.new()
	core_mesh.radius=0.8
	core_mesh.height=1.6
	core_mesh.radial_segments=12
	core_mesh.rings=6
	core.mesh=core_mesh
	core.material_override=core_mat
	core.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	node.add_child(core)
	var inner_mat:=_fx_material(Color(1.0,0.90,0.48,0.95))
	var inner:=MeshInstance3D.new()
	var inner_mesh:=SphereMesh.new()
	inner_mesh.radius=0.45
	inner_mesh.height=0.9
	inner_mesh.radial_segments=10
	inner_mesh.rings=5
	inner.mesh=inner_mesh
	inner.material_override=inner_mat
	inner.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	node.add_child(inner)
	var ring_mat:=_fx_material(Color(1.0,0.88,0.55,0.85))
	var ring:=MeshInstance3D.new()
	var torus:=TorusMesh.new()
	torus.inner_radius=0.78
	torus.outer_radius=0.98
	torus.rings=24
	torus.ring_segments=6
	ring.mesh=torus
	ring.material_override=ring_mat
	ring.position=Vector3(0,0.10,0)
	ring.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	node.add_child(ring)
	var glow:=Kit.glow_quad(node,Vector3(0,0.85,0.05),2.9*scale,Color(1.0,0.60,0.22,0.52))
	glow.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	node.visible=delay<=0.0
	explosions.append({"node":node,"age":-delay,"duration":0.66 if big else 0.36,"scale":scale,"big":big,"core":core,"core_mat":core_mat,"inner":inner,"inner_mat":inner_mat,"ring":ring,"ring_mat":ring_mat,"glow":glow})

func _update_combat_fx(game, dt: float) -> void:
	for i in range(grenades.size()-1,-1,-1):
		var g=grenades[i]
		var old_s:=float(g["s"])
		var gs:=old_s+MISSILE_SPEED*dt
		g["s"]=gs
		var traveled:=gs-float(g["start_s"])
		var old_u:=lerpf(float(g["start_u"]),float(g["target_u"]),smoothstep(0.0,8.0,maxf(traveled-MISSILE_SPEED*dt,0.0)))
		var u:=lerpf(float(g["start_u"]),float(g["target_u"]),smoothstep(0.0,8.0,traveled))
		g["u"]=u
		var node=g["node"] as Node3D
		if node!=null and is_instance_valid(node):
			var yaw:=atan2(old_u-u,maxf(gs-old_s,0.001))
			node.transform=path.ext_transform(gs,u,0.92+sin(gs*0.4)*0.035)*Transform3D(Basis(Vector3.UP,yaw),Vector3.ZERO)
		g["trail_timer"]=float(g["trail_timer"])-dt
		if float(g["trail_timer"])<=0.0:
			g["trail_timer"]=0.028
			var trail_pos:=_scene_pos_at(gs,u,0.94)
			game.particles.burst(trail_pos,Color("#ff9d3d"),2,0.6)
			game.particles.burst(trail_pos,Color("#ffe9a8"),1,0.4)
		var hit:=_missile_hazard_hit(old_s,gs,old_u,u)
		var interceptor_s:=INF
		if wide_interceptors!=null:
			interceptor_s=wide_interceptors.missile_hit_s(old_s,gs,old_u,u)
		if interceptor_s<INF and (hit.is_empty() or interceptor_s<=float(hit["s"])):
			if node!=null and is_instance_valid(node):
				node.queue_free()
			grenades.remove_at(i)
			var interceptor_u: float=float(wide_interceptors.active.get("u",u))
			_detonate_ballistic(game,interceptor_s,interceptor_u)
			continue
		if not hit.is_empty():
			if node!=null and is_instance_valid(node):
				node.queue_free()
			grenades.remove_at(i)
			_detonate_ballistic(game,float(hit["s"]),float(hit["u"]))
			continue
		if gs>=float(g["end_s"]) or gs-player_s>MISSILE_RANGE+6.0:
			if node!=null and is_instance_valid(node):
				node.queue_free()
			grenades.remove_at(i)
			_detonate_ballistic(game,gs,u)
	for i in range(explosions.size()-1,-1,-1):
		var e=explosions[i]
		e["age"]=float(e["age"])+dt
		var e_node=e["node"] as Node3D
		if e_node==null or not is_instance_valid(e_node):
			explosions.remove_at(i)
			continue
		if float(e["age"])<0.0:
			e_node.visible=false
			continue
		e_node.visible=true
		var ratio:=clampf(float(e["age"])/float(e["duration"]),0.0,1.0)
		var grow:=1.0-pow(1.0-ratio,2.2)
		var sc: float=float(e["scale"])
		var core=e["core"] as MeshInstance3D
		var core_mat=e["core_mat"] as StandardMaterial3D
		core.scale=Vector3.ONE*(0.25+grow*1.65*sc)
		core_mat.albedo_color=Color(1.0,0.54,0.14,0.92*pow(1.0-ratio,1.35))
		var inner=e["inner"] as MeshInstance3D
		var inner_mat=e["inner_mat"] as StandardMaterial3D
		inner.scale=Vector3.ONE*(0.2+grow*1.25*sc)
		inner_mat.albedo_color=Color(1.0,0.90,0.48,0.95*pow(1.0-ratio,1.8))
		var ring=e["ring"] as MeshInstance3D
		var ring_mat=e["ring_mat"] as StandardMaterial3D
		ring.scale=Vector3(1.0,1.0,1.0)*(0.5+grow*3.3*sc)
		ring_mat.albedo_color=Color(1.0,0.88,0.55,0.78*pow(1.0-ratio,1.25))
		var glow=e["glow"] as MeshInstance3D
		glow.scale=Vector3.ONE*(1.0+grow*0.35*sc)
		glow.visible=ratio<0.62
		if float(e["age"])>=float(e["duration"]):
			e_node.queue_free()
			explosions.remove_at(i)
	for i in range(rings.size()-1,-1,-1):
		var ring_entry=rings[i]
		ring_entry["age"]=float(ring_entry["age"])+dt
		var r_node=ring_entry["node"] as Node3D
		if r_node==null or not is_instance_valid(r_node):
			rings.remove_at(i)
			continue
		var rt:=clampf(float(ring_entry["age"])/float(ring_entry["duration"]),0.0,1.0)
		var r_scale:=lerpf(0.55,float(ring_entry["radius"]),1.0-pow(1.0-rt,2.0))
		r_node.scale=Vector3(r_scale,1.0+1.1*rt,r_scale)
		var r_color: Color=ring_entry["base"]
		r_color.a=(1.0-rt)*0.95
		var r_mat=ring_entry["mat"] as StandardMaterial3D
		r_mat.albedo_color=r_color
		if rt>=1.0:
			r_node.queue_free()
			rings.remove_at(i)

func _detonate_ballistic(game, blast_s: float, blast_u: float) -> void:
	var victims: Array=[]
	for item in items:
		if not bool(item["alive"]) or str(item["group"])!="hazard":
			continue
		if absf(float(item["s"])-blast_s)<=BLAST_HALF_S and absf(float(item["u"])-blast_u)<=BLAST_HALF_U:
			victims.append(item)
	var total_pts:=0
	var killed:=0
	if not victims.is_empty():
		_lan_attempt_shot(game,_lane_index_for_u(blast_u))
	for item in victims:
		item["alive"]=false
		if wide_scatter!=null:
			wide_scatter.area_side_effects(game,item)
		var node=item["node"] as Node3D
		if node!=null:
			node.visible=false
		killed+=1
		var origin:=_scene_item_pos(item)
		var pts:=_award(roundi(float(item["base"])*1.15))
		total_pts+=pts
		_bump_combo(game,1)
		game.particles.burst(origin,Color("#ffb347"),22,1.3)
		game.particles.burst(origin,YELLOW,12,1.0)
		game.particles.burst(origin,Color("#6f6a72"),8,0.75)
		_spawn_explosion(game,float(item["s"]),float(item["u"]),0.78,false,0.045+0.03*float(killed))
	if killed>=2:
		total_pts+=_award(180)
	elif killed==1:
		total_pts+=_award(60)
	_spawn_explosion(game,blast_s,blast_u,2.05,true,0.0)
	_spawn_explosion(game,blast_s,blast_u,1.25,true,0.09)
	var bp:=_scene_pos_at(blast_s,blast_u,0.8)
	game.particles.burst(bp,Color("#ff8a2a"),44,1.55)
	game.particles.burst(bp,Color("#ffe066"),30,1.3)
	game.particles.burst(bp,Color("#fff1cf"),16,1.05)
	game.particles.burst(bp+Vector3(0,0.4,0.9),Color("#6f6a72"),24,0.95)
	game.particles.burst(bp+Vector3(1.2,0.2,-0.8),Color("#ffb347"),22,1.45)
	game.particles.burst(bp+Vector3(-1.4,0.3,-0.4),Color("#ff5d2a"),16,1.35)
	if wide_interceptors!=null:
		wide_interceptors.blast_hit(game,blast_s,blast_u,BLAST_HALF_S,BLAST_HALF_U,2)
	game.audio.play_fx("ballistic_boom",randf_range(0.93,1.03))
	game.audio.play_fx("smash",0.78)
	game.camera_rig.add_trauma(0.85 if killed>=2 else 0.66)
	game.feedback.flash(0.44 if killed>=2 else 0.3)
	if killed>0:
		_show_message(game,"MISSILE STRIKE x%d // +%d" % [killed,total_pts])
	else:
		_show_message(game,"MISSILE IMPACT")

func _process_items(game) -> void:
	var coin_radius:=2.42 if boost>0.0 else 1.28
	var tip_forward:=2.0 if boost>0.0 else 1.45
	for item in items:
		if not bool(item["alive"]):
			continue
		var group:=str(item["group"])
		var rel: float=float(item["s"])-player_s
		if group=="ramp":
			if not bool(item.get("used",false)) and airborne<=0.0 and rel<=1.6 and rel>=-1.6 and absf(float(item["u"])-car_u)<=1.38:
				_trigger_ramp(game,item)
			continue
		if rel<-2.0 or rel>6.0:
			continue
		if group=="pickup":
			if absf(rel)>=tip_forward:
				continue
			var radius: float=coin_radius if str(item["kind"])=="coin" else 1.55
			if absf(float(item["u"])-car_u)<radius:
				_collect(game,item)
		else:
			if absf(rel)>=1.45:
				continue
			if absf(float(item["u"])-car_u)<float(item["width"]):
				if airborne>0.0 and air_height>AIR_CLEAR_HEIGHT:
					continue
				_hit_hazard(game,item)

func _animate_perk_pickups(dt: float) -> void:
	for item in items:
		var visual=item.get("visual")
		if visual==null or not bool(item["alive"]):
			continue
		var visual_node: Node3D=visual
		visual_node.rotation.y+=dt*2.4
		visual_node.position.y=sin(player_s*1.8+float(item["s"])*0.33)*0.06

func style_wins() -> String:
	return str(_style()["name"])
