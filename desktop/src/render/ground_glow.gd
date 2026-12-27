extends RefCounted
const GLOW = preload("res://src/render/shaders/glow.gdshader")
var materials: Dictionary = {}
var plane := PlaneMesh.new()

func _init() -> void:
	plane.size=Vector2.ONE

func add_glow(parent: Node3D, size: Vector2, color: Color, height: float=0.025) -> MeshInstance3D:
	var glow := MeshInstance3D.new()
	glow.mesh=plane
	glow.scale=Vector3(size.x,1,size.y)
	glow.position.y=height
	if not materials.has(color):
		var material := ShaderMaterial.new()
		material.shader=GLOW
		material.set_shader_parameter("tint",color)
		materials[color]=material
	glow.material_override=materials[color]
	parent.add_child(glow)
	return glow
