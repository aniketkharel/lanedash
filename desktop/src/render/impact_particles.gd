extends Node3D
## Fixed-size particle pool. The complete burst is rendered with a single MultiMesh.
const CAPACITY = 96
var batch := MultiMesh.new()
var positions := PackedVector3Array()
var velocities := PackedVector3Array()
var ages := PackedFloat32Array()
var lifetimes := PackedFloat32Array()
var sizes := PackedFloat32Array()
var colors := PackedColorArray()
var cursor: int = 0
var rings: Array[MeshInstance3D] = []
var ring_timers := PackedFloat32Array()
var ring_cursor: int=0
var rng := RandomNumberGenerator.new()

func _ready() -> void:
	rng.randomize()
	var mesh := BoxMesh.new()
	mesh.size=Vector3(1,1,1)
	var material := StandardMaterial3D.new()
	material.shading_mode=BaseMaterial3D.SHADING_MODE_UNSHADED
	material.vertex_color_use_as_albedo=true
	mesh.material=material
	batch.transform_format=MultiMesh.TRANSFORM_3D
	batch.use_colors=true
	batch.mesh=mesh
	batch.instance_count=CAPACITY
	var instance := MultiMeshInstance3D.new()
	instance.multimesh=batch
	instance.custom_aabb=AABB(Vector3(-15,-5,-160),Vector3(30,25,200))
	add_child(instance)
	positions.resize(CAPACITY)
	velocities.resize(CAPACITY)
	ages.resize(CAPACITY)
	lifetimes.resize(CAPACITY)
	sizes.resize(CAPACITY)
	colors.resize(CAPACITY)
	var quad := QuadMesh.new()
	quad.size=Vector2(2.6,2.6)
	for i in range(6):
		var ring := MeshInstance3D.new()
		ring.mesh=quad
		var ink := ShaderMaterial.new()
		ink.shader=preload("res://src/render/shaders/impact_ring.gdshader")
		ring.material_override=ink
		add_child(ring)
		rings.append(ring)
	ring_timers.resize(rings.size())
	clear()

func clear() -> void:
	for i in range(rings.size()):
		rings[i].hide()
		ring_timers[i]=0
	for i in range(CAPACITY):
		ages[i]=0
		lifetimes[i]=0
		batch.set_instance_transform(i,Transform3D(Basis.from_scale(Vector3.ZERO),Vector3.ZERO))

func burst(origin: Vector3, color: Color, count: int=18, force: float=1.0) -> void:
	if count>=15:
		var ring := rings[ring_cursor]
		ring.position=origin
		ring.scale=Vector3.ONE*force
		ring.rotation.x=-0.16
		ring.material_override.set_shader_parameter("tint",color)
		ring.material_override.set_shader_parameter("age",0.0)
		ring_timers[ring_cursor]=0.30
		ring.show()
		ring_cursor=(ring_cursor+1)%rings.size()
	for i in range(count):
		var slot := cursor
		cursor=(cursor+1)%CAPACITY
		positions[slot]=origin
		velocities[slot]=Vector3(rng.randf_range(-5,5),rng.randf_range(1.5,7),rng.randf_range(-5,6))*force
		lifetimes[slot]=rng.randf_range(0.2,0.58)
		ages[slot]=lifetimes[slot]
		sizes[slot]=rng.randf_range(0.055,0.19)*force
		colors[slot]=color.lightened(rng.randf_range(0,0.55))
		batch.set_instance_color(slot,colors[slot])

func advance(dt: float, road_speed: float) -> void:
	for i in range(rings.size()):
		if ring_timers[i]<=0: continue
		ring_timers[i]=maxf(0,ring_timers[i]-dt)
		var ring := rings[i]
		ring.position.z+=road_speed*dt
		ring.material_override.set_shader_parameter("age",1.0-ring_timers[i]/0.3)
		ring.visible=ring_timers[i]>0
	for i in range(CAPACITY):
		if ages[i]<=0: continue
		ages[i]=maxf(0,ages[i]-dt)
		if ages[i]==0:
			batch.set_instance_transform(i,Transform3D(Basis.from_scale(Vector3.ZERO),Vector3.ZERO))
			continue
		velocities[i].y-=dt*19.0
		positions[i]+=(velocities[i]+Vector3(0,0,road_speed))*dt
		var ratio := ages[i]/lifetimes[i]
		var size := sizes[i]*sqrt(ratio)
		var basis := Basis.from_euler(Vector3(i*0.3,ratio*7.0,ratio*5.0)).scaled(Vector3(size,size,size*2.5))
		batch.set_instance_transform(i,Transform3D(basis,positions[i]))
