extends RefCounted
## 500 m rival boss encounter: THE INTERCEPTOR.
const Appearance = preload("res://src/render/models/car_appearance.gd")
const BOSS_ICON = preload("res://assets/ui/interceptor.svg")
const LANES := [-2.35, 0.0, 2.35]
const BOSS_NAME := "THE INTERCEPTOR"
const SPAWN_INTERVAL := 500.0
const MAX_HEALTH := 4
var root: Node3D
var boss_node: Node3D
var weak_spot: MeshInstance3D
var tag: Sprite3D
var geometry
var rng := RandomNumberGenerator.new()
var active: bool=false
var health: int=MAX_HEALTH
var lane_index: int=1
var target_lane: int=1
var shift_time: float=0.0
var shift_start_x: float=0.0
var telegraph_time: float=0.0
var shift_interval: float=2.0
var mine_timer: float=1.2
var hit_flash: float=0.0
var pulse_time: float=0.0
var next_boss_distance: float=SPAWN_INTERVAL
var defeat_position: Vector3=Vector3.ZERO

func build(parent: Node3D, shared_geometry, model_library: Resource) -> void:
	geometry=shared_geometry
	rng.seed=505500
	root=Node3D.new()
	root.name="RivalBoss"
	parent.add_child(root)
	boss_node=Node3D.new()
	boss_node.name="Interceptor"
	root.add_child(boss_node)
	boss_node.visible=false
	var car_visual: Node3D=model_library.instantiate("car")
	car_visual.scale=Vector3.ONE*1.22
	Appearance.apply(car_visual,1)
	boss_node.add_child(car_visual)
	# Aggressive inked armour, spoiler and spikes.
	geometry.box(boss_node,Vector3(2.15,0.14,0.54),Vector3(0,1.02,1.45),Color("#33253f"),0.045)
	geometry.box(boss_node,Vector3(0.16,0.42,0.20),Vector3(-0.72,0.78,1.42),Color("#231b2e"),0.035)
	geometry.box(boss_node,Vector3(0.16,0.42,0.20),Vector3(0.72,0.78,1.42),Color("#231b2e"),0.035)
	geometry.box(boss_node,Vector3(0.18,0.34,2.05),Vector3(-0.94,0.34,0.02),Color("#2b2237"),0.035)
	geometry.box(boss_node,Vector3(0.18,0.34,2.05),Vector3(0.94,0.34,0.02),Color("#2b2237"),0.035)
	geometry.box(boss_node,Vector3(0.07,0.06,1.7),Vector3(-0.94,0.53,0.02),Color("#ff4f8a"))
	geometry.box(boss_node,Vector3(0.07,0.06,1.7),Vector3(0.94,0.53,0.02),Color("#ff4f8a"))
	geometry.rod(boss_node,Vector3(-0.52,0.96,-0.35),Vector3(-0.68,1.52,-0.55),0.07,Color("#32243f"),0.03)
	geometry.rod(boss_node,Vector3(0.52,0.96,-0.35),Vector3(0.68,1.52,-0.55),0.07,Color("#32243f"),0.03)
	geometry.box(boss_node,Vector3(0.16,0.07,1.25),Vector3(0,0.12,2.02),Color("#47f4e6"))
	# Rear weak spot, facing the player.
	weak_spot=MeshInstance3D.new()
	weak_spot.name="WeakSpot"
	var sphere:=SphereMesh.new()
	sphere.radius=0.28
	sphere.height=0.56
	sphere.radial_segments=16
	sphere.rings=8
	weak_spot.mesh=sphere
	weak_spot.material_override=geometry.toon_material(Color("#ff4f86"),0.04)
	weak_spot.position=Vector3(0,0.72,1.95)
	boss_node.add_child(weak_spot)
	var core:=MeshInstance3D.new()
	var core_sphere:=SphereMesh.new()
	core_sphere.radius=0.13
	core_sphere.height=0.26
	core.mesh=core_sphere
	core.material_override=geometry.material(Color("#ffe7ef"))
	core.position=Vector3(0,0.72,2.08)
	boss_node.add_child(core)
	tag=Sprite3D.new()
	tag.name="BossIcon"
	tag.texture=BOSS_ICON
	tag.pixel_size=0.0105
	tag.modulate=Color.WHITE
	tag.billboard=BaseMaterial3D.BILLBOARD_ENABLED
	tag.shaded=false
	tag.position=Vector3(0,2.05,0)
	boss_node.add_child(tag)

func reset() -> void:
	active=false
	health=MAX_HEALTH
	lane_index=1
	target_lane=1
	shift_time=0.0
	telegraph_time=0.0
	shift_interval=2.0
	mine_timer=1.2
	hit_flash=0.0
	pulse_time=0.0
	next_boss_distance=SPAWN_INTERVAL
	if boss_node:
		boss_node.visible=false
		boss_node.position=Vector3(0,-40,0)

func _update_tag() -> void:
	if tag:
		var ratio:=clampf(float(health)/float(MAX_HEALTH),0.0,1.0)
		tag.modulate=Color(1.0,1.0,1.0,0.45+0.55*ratio)
		tag.scale=Vector3.ONE*(0.88+0.12*ratio)

func spawn_at(travel: float, lane: int) -> void:
	active=true
	health=MAX_HEALTH
	lane_index=clampi(lane,0,2)
	target_lane=lane_index
	boss_node.visible=true
	boss_node.position=Vector3(LANES[lane_index],0,-16.0)
	boss_node.rotation=Vector3.ZERO
	telegraph_time=0.0
	shift_time=0.0
	shift_interval=rng.randf_range(1.7,2.4)
	mine_timer=1.2
	hit_flash=0.0
	next_boss_distance=float((floori((travel+1.0)/SPAWN_INTERVAL)+1)*int(SPAWN_INTERVAL))
	_update_tag()

func update_boss(dt: float, dx: float, travel: float, car_x: float, boosting: bool, spawn_mine: Callable) -> String:
	if not active:
		if travel>=next_boss_distance:
			spawn_at(travel,rng.randi_range(0,2))
		return ""
	pulse_time+=dt
	hit_flash=maxf(0.0,hit_flash-dt*5.0)
	# Slight forward drift makes the player gradually catch the Interceptor.
	var net_advance:=dx*0.035+0.18*dt
	boss_node.position.z+=net_advance
	# Lane shift telegraph and motion.
	if telegraph_time>0.0:
		telegraph_time-=dt
		boss_node.rotation.z=sin(telegraph_time*48.0)*0.07
		if telegraph_time<=0.0:
			shift_time=0.36
			shift_start_x=boss_node.position.x
			boss_node.rotation.z=0.0
	elif shift_time>0.0:
		shift_time=maxf(0.0,shift_time-dt)
		var t: float=1.0-shift_time/0.36
		boss_node.position.x=lerpf(shift_start_x,LANES[target_lane],smoothstep(0.0,1.0,t))
		if shift_time<=0.0:
			lane_index=target_lane
	else:
		shift_interval-=dt
		if shift_interval<=0.0:
			var options:Array[int]=[]
			for i in range(3):
				if i!=lane_index: options.append(i)
			target_lane=options[rng.randi_range(0,options.size()-1)]
			telegraph_time=0.55
			shift_interval=rng.randf_range(1.8,2.7)
	# Drop spike mines from the boss trail.
	mine_timer-=dt
	if mine_timer<=0.0:
		mine_timer=rng.randf_range(1.5,2.2)
		spawn_mine.call(lane_index,boss_node.position.z+2.5)
	# Weak-spot pulse.
	var pulse:=1.0+0.10*sin(pulse_time*7.5)
	if hit_flash>0.0:
		pulse+=0.35*hit_flash
	weak_spot.scale=Vector3.ONE*pulse
	hit_flash=maxf(0.0,hit_flash-dt*3.0)
	# Ram check from behind.
	if boss_node.position.z>-2.2 and absf(car_x-boss_node.position.x)<1.35:
		if boosting:
			return "defeat"
		boss_node.position.z-=4.5
		return "bump"
	if boss_node.position.z>4.0:
		active=false
		boss_node.visible=false
		next_boss_distance=float((floori((travel+1.0)/SPAWN_INTERVAL)+1)*int(SPAWN_INTERVAL))
		return "escaped"
	return ""

func damage(amount: int, _source: String="weakspot") -> bool:
	if not active:
		return false
	health=maxi(0,health-amount)
	hit_flash=1.0
	_update_tag()
	if health<=0:
		defeat_position=boss_node.position+Vector3(0,0.7,0)
		active=false
		boss_node.visible=false
		return true
	return false
