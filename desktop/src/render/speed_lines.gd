extends RefCounted
const CAPACITY=48
const SPAN=88.0
var batch := MultiMesh.new()
var material := ShaderMaterial.new()
var instance: MultiMeshInstance3D
var positions := PackedVector3Array()
var lengths := PackedFloat32Array()
var widths := PackedFloat32Array()
var intensity: float=0.0

func build(parent: Node3D, _geometry, rng: RandomNumberGenerator) -> void:
	var mesh:=PlaneMesh.new()
	mesh.size=Vector2.ONE
	material.shader=preload("res://src/render/shaders/speed_streak.gdshader")
	mesh.material=material
	batch.transform_format=MultiMesh.TRANSFORM_3D
	batch.use_colors=true
	batch.mesh=mesh
	batch.instance_count=CAPACITY
	instance=MultiMeshInstance3D.new()
	instance.name="SpeedStreaks"
	instance.multimesh=batch
	instance.custom_aabb=AABB(Vector3(-12,-1,-130),Vector3(24,8,150))
	parent.add_child(instance)
	positions.resize(CAPACITY)
	lengths.resize(CAPACITY)
	widths.resize(CAPACITY)
	for i in range(CAPACITY):
		var x: float=lerpf(-5.7,5.7,fposmod(i*0.6180339,1.0))
		var y:=rng.randf_range(0.035,0.14) if i%4!=0 else rng.randf_range(0.45,1.5)
		positions[i]=Vector3(x,y,-SPAN*fposmod(i*0.371,1.0))
		lengths[i]=rng.randf_range(6.0,14.0)
		widths[i]=rng.randf_range(0.044,0.086)
		batch.set_instance_color(i,Color(1,1,1,rng.randf_range(0.28,0.68)))
	hide()

func advance(boost: float, dx: float, speed: float, dt: float) -> void:
	var target:=1.0 if boost>0 else clampf((speed-23.0)/42.0,0.0,0.23)
	intensity=lerpf(intensity,target,1.0-exp(-(13.0 if target>intensity else 7.0)*dt))
	if intensity<0.01:
		instance.hide()
		return
	instance.show()
	material.set_shader_parameter("intensity",intensity)
	for i in range(CAPACITY):
		var point:=positions[i]
		point.z+=dx*(1.4+intensity*1.6)
		if point.z>16: point.z-=SPAN
		positions[i]=point
		var stretch:=Vector3(widths[i],1,lengths[i]*(0.45+intensity*0.55))
		batch.set_instance_transform(i,Transform3D(Basis.from_scale(stretch),point))

func hide() -> void:
	intensity=0.0
	if instance: instance.hide()
