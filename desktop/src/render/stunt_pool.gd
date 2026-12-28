extends RefCounted
## Preallocated stunt props: inked ramps, shockwave rings, rail beams, spike mines and debris chunks.
const RAMP_POOL_SIZE := 4
const SHOCKWAVE_POOL_SIZE := 3
const BEAM_POOL_SIZE := 2
const MINE_POOL_SIZE := 12
const DEBRIS_POOL_SIZE := 24
var root: Node3D
var geometry
var ramps: Array[Node3D] = []
var shockwaves: Array[Dictionary] = []
var beams: Array[Dictionary] = []
var mines: Array[Node3D] = []
var mine_active: Array[bool] = []
var debris: Array[Dictionary] = []
var debris_tints: Dictionary={}
var rng := RandomNumberGenerator.new()

func build(parent: Node3D, shared_geometry) -> void:
	geometry=shared_geometry
	rng.seed=424242
	root=Node3D.new()
	root.name="StuntPool"
	parent.add_child(root)
	for i in range(RAMP_POOL_SIZE):
		var ramp:=_make_ramp()
		root.add_child(ramp)
		ramp.visible=false
		ramps.append(ramp)
	for i in range(SHOCKWAVE_POOL_SIZE):
		var wave:=_make_shockwave()
		root.add_child(wave.node)
		wave.node.visible=false
		wave.active=false
		shockwaves.append(wave)
	for i in range(BEAM_POOL_SIZE):
		var beam:=_make_beam()
		root.add_child(beam.node)
		beam.node.visible=false
		beam.active=false
		beams.append(beam)
	for i in range(MINE_POOL_SIZE):
		var mine:=_make_mine()
		root.add_child(mine)
		mine.visible=false
		mines.append(mine)
		mine_active.append(false)
	for i in range(DEBRIS_POOL_SIZE):
		var chunk:=_make_debris(i)
		debris.append(chunk)
	for tint in [Color("#ff6f9f"),Color("#55f7ea"),Color("#8afcf5"),Color("#c78b4d"),Color("#85858b")]:
		debris_tints[tint]=geometry.toon_material(tint,0.022)

func _make_ramp() -> Node3D:
	var ramp:=Node3D.new()
	ramp.name="InkedRamp"
	var deck:=Node3D.new()
	deck.rotation.x=deg_to_rad(16.0)
	ramp.add_child(deck)
	geometry.box(deck,Vector3(2.05,0.16,3.6),Vector3(0,0,0),Color("#274a5a"),0.055)
	geometry.box(deck,Vector3(0.10,0.055,3.45),Vector3(-0.93,0.11,0),Color("#57f6e6"))
	geometry.box(deck,Vector3(0.10,0.055,3.45),Vector3(0.93,0.11,0),Color("#57f6e6"))
	for z in [-1.15,-0.38,0.38,1.15]:
		geometry.box(deck,Vector3(1.45,0.03,0.16),Vector3(0,0.10,z),Color("#a4fff6"))
	geometry.box(ramp,Vector3(0.18,0.50,0.22),Vector3(-0.92,0.25,-1.25),Color("#162733"),0.03)
	geometry.box(ramp,Vector3(0.18,0.50,0.22),Vector3(0.92,0.25,-1.25),Color("#162733"),0.03)
	geometry.box(ramp,Vector3(2.02,0.10,0.16),Vector3(0,0.06,1.82),Color("#60efdf"))
	return ramp

func _make_shockwave() -> Dictionary:
	var mesh:=MeshInstance3D.new()
	mesh.name="ShockwaveRing"
	var torus:=TorusMesh.new()
	torus.inner_radius=0.86
	torus.outer_radius=1.0
	torus.rings=40
	torus.ring_segments=8
	mesh.mesh=torus
	mesh.material_override=geometry.toon_material(Color("#45f7ea"),0.055)
	mesh.position.y=0.07
	return {"node":mesh,"active":false,"age":0.0,"duration":0.5,"max_radius":15.0}

func _make_beam() -> Dictionary:
	var node:=Node3D.new()
	node.name="RailBeam"
	geometry.rod(node,Vector3(0,0.74,-1.8),Vector3(0,0.74,-138),0.27,Color("#35e9e2"),0.055)
	geometry.rod(node,Vector3(0,0.74,-1.8),Vector3(0,0.74,-138),0.115,Color("#f4fffe"))
	return {"node":node,"active":false,"age":0.0,"duration":0.30}

func _make_mine() -> Node3D:
	var mine:=Node3D.new()
	mine.name="SpikeMine"
	geometry.cylinder(mine,0.42,0.46,0.18,Vector3(0,0.09,0),Color("#242137"),0.035)
	geometry.cylinder(mine,0.05,0.16,0.62,Vector3(0,0.48,0),Color("#3a3550"),0.03)
	for i in range(6):
		var a:=TAU*float(i)/6.0
		var base:=Vector3(cos(a)*0.26,0.16,sin(a)*0.26)
		var tip:=Vector3(cos(a)*0.62,0.56,sin(a)*0.62)
		geometry.rod(mine,base,tip,0.07,Color("#3a3550"),0.022)
	geometry.cylinder(mine,0.45,0.45,0.035,Vector3(0,0.20,0),Color("#ff2a85"))
	geometry.box(mine,Vector3(0.16,0.16,0.16),Vector3(0,0.85,0),Color("#ff5f9e"))
	return mine

func _make_debris(index: int) -> Dictionary:
	var palette:Array=[Color("#57f6e6"),Color("#ff5f9e"),Color("#ffd35c"),Color("#4a4464")]
	var tint:Color=palette[index%palette.size()]
	var node: MeshInstance3D=geometry.box(root,Vector3(0.20,0.11,0.24),Vector3.ZERO,tint,0.022)
	node.visible=false
	return {"node":node,"material":node.material_override,"active":false,"age":0.0,"life":0.55,"vel":Vector3.ZERO,"spin":Vector3.ZERO}

func acquire_ramp() -> Node3D:
	for ramp in ramps:
		if not ramp.visible:
			ramp.visible=true
			return ramp
	return ramps[0]

func release_ramp(node: Node3D) -> void:
	node.visible=false
	node.position=Vector3(0,-50,0)

func trigger_shockwave(world_position: Vector3) -> void:
	for wave in shockwaves:
		if not wave.active:
			wave.active=true
			wave.age=0.0
			wave.node.visible=true
			wave.node.position=Vector3(world_position.x,0.07,world_position.z)
			wave.node.scale=Vector3.ONE*0.5
			return

func fire_rail_beam(lane_x: float) -> void:
	for beam in beams:
		if not beam.active:
			beam.active=true
			beam.age=0.0
			beam.node.visible=true
			beam.node.position=Vector3(lane_x,0.0,0.0)
			return

func acquire_mine() -> Node3D:
	for i in range(mines.size()):
		if not mine_active[i]:
			mine_active[i]=true
			mines[i].visible=true
			return mines[i]
	return mines[0]

func release_mine(node: Node3D) -> void:
	var index:=mines.find(node)
	if index>=0:
		mine_active[index]=false
		mines[index].visible=false
		mines[index].position=Vector3(0,-50,0)
	else:
		node.visible=false

func burst_debris(world_position: Vector3, tint: Color=Color.WHITE, count: int=8) -> void:
	var spawned:=0
	for chunk in debris:
		if spawned>=count:
			break
		if chunk.active:
			continue
		chunk.active=true
		chunk.age=0.0
		chunk.life=rng.randf_range(0.42,0.72)
		chunk.vel=Vector3(rng.randf_range(-3.4,3.4),rng.randf_range(2.2,5.4),rng.randf_range(-1.8,1.8))
		chunk.spin=Vector3(rng.randf_range(-9,9),rng.randf_range(-9,9),rng.randf_range(-9,9))
		chunk.node.position=world_position+Vector3(rng.randf_range(-0.4,0.4),rng.randf_range(0.2,1.0),rng.randf_range(-0.3,0.3))
		chunk.node.rotation=Vector3.ZERO
		chunk.node.material_override=debris_tints.get(tint,chunk.material)
		chunk.node.visible=true
		spawned+=1

func advance(dt: float, dx: float) -> void:
	for wave in shockwaves:
		if not wave.active:
			continue
		wave.age+=dt
		var t: float=clampf(wave.age/float(wave.duration),0.0,1.0)
		var radius: float=lerpf(0.8,float(wave.max_radius),1.0-pow(1.0-t,2.2))
		wave.node.scale=Vector3(radius,0.55,t)
		if t>=1.0:
			wave.active=false
			wave.node.visible=false
	for beam in beams:
		if not beam.active:
			continue
		beam.age+=dt
		var t: float=clampf(beam.age/float(beam.duration),0.0,1.0)
		beam.node.scale=Vector3(1.0-0.55*t,1.0,1.0)
		beam.node.position.z+=dx
		if t>=1.0:
			beam.active=false
			beam.node.visible=false
	for chunk in debris:
		if not chunk.active:
			continue
		chunk.age+=dt
		var t: float=chunk.age/float(chunk.life)
		var vel: Vector3=chunk.vel
		vel.y-=11.5*dt
		chunk.vel=vel
		var pos: Vector3=chunk.node.position+vel*dt
		pos.z+=dx
		pos.y=maxf(0.06,pos.y)
		chunk.node.position=pos
		chunk.node.rotation+=chunk.spin*dt
		if t>=1.0:
			chunk.active=false
			chunk.node.visible=false

func reset() -> void:
	for ramp in ramps:
		release_ramp(ramp)
	for wave in shockwaves:
		wave.active=false
		wave.node.visible=false
	for beam in beams:
		beam.active=false
		beam.node.visible=false
	for i in range(mines.size()):
		mine_active[i]=false
		mines[i].visible=false
		mines[i].position=Vector3(0,-50,0)
	for chunk in debris:
		chunk.active=false
		chunk.node.visible=false
