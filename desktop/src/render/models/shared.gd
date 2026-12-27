extends RefCounted
const ComicShader = preload("res://src/render/shaders/comic.gdshader")
var paints: Dictionary = {}
var meshes: Dictionary = {}
var materials: Dictionary = {}
var outline_material: StandardMaterial3D

func material(tint: Color) -> StandardMaterial3D:
	if not materials.has(tint):
		var mat := StandardMaterial3D.new()
		mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
		mat.albedo_color = tint
		materials[tint]=mat
	return materials[tint]

func box(parent: Node3D, size: Vector3, pos: Vector3, tint: Color) -> MeshInstance3D:
	var m := MeshInstance3D.new()
	var key := Vector4(size.x,size.y,size.z,0)
	if not meshes.has(key):
		var shape := BoxMesh.new()
		shape.size = size
		meshes[key]=shape
	m.mesh=meshes[key]
	m.material_override=material(tint)
	m.position=pos
	parent.add_child(m)
	return m

func cylinder(parent: Node3D, radius_top: float, radius_bottom: float, height: float, pos: Vector3, tint: Color) -> MeshInstance3D:
	var mesh := MeshInstance3D.new()
	var key := Vector4(radius_top,radius_bottom,height,1)
	if not meshes.has(key):
		var shape := CylinderMesh.new()
		shape.top_radius=radius_top
		shape.bottom_radius=radius_bottom
		shape.height=height
		shape.radial_segments=12
		meshes[key]=shape
	mesh.mesh=meshes[key]
	mesh.material_override=material(tint)
	mesh.position=pos
	parent.add_child(mesh)
	return mesh

func panel(parent: Node3D, size: Vector3, pos: Vector3, tint: Color) -> void:
	if outline_material==null:
		outline_material=material(Color("#0a0a0f")).duplicate()
		outline_material.cull_mode=BaseMaterial3D.CULL_FRONT
	box(parent,size+Vector3(0.045,0.045,0.045),pos,Color("#0a0a0f")).material_override=outline_material
	var fill := box(parent, size, pos, tint)
	if not paints.has(tint):
		var toon := ShaderMaterial.new()
		toon.shader=ComicShader
		toon.set_shader_parameter("paint",tint)
		paints[tint]=toon
	fill.material_override=paints[tint]
