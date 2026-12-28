extends RefCounted
const ComicShader = preload("res://src/render/shaders/comic.gdshader")
const InkOutline = preload("res://src/render/shaders/ink_outline.gdshader")
const SceneryInk = preload("res://src/render/shaders/scenery_ink.gdshader")
var paints: Dictionary = {}
var meshes: Dictionary = {}
var materials: Dictionary = {}
var toon_materials: Dictionary = {}
var ink_materials: Dictionary = {}
var outline_material: StandardMaterial3D

func material(tint: Color) -> StandardMaterial3D:
	if not materials.has(tint):
		var mat := StandardMaterial3D.new()
		mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
		mat.albedo_color = tint
		materials[tint]=mat
	return materials[tint]

func ink_material(width: float) -> ShaderMaterial:
	var key := snappedf(width, 0.005)
	if not ink_materials.has(key):
		var mat := ShaderMaterial.new()
		mat.shader=InkOutline
		mat.set_shader_parameter("outline_width",width)
		mat.set_shader_parameter("ink",Color("#0a0a0f"))
		ink_materials[key]=mat
	return ink_materials[key]

func toon_material(tint: Color, outline_width: float=0.0, vertex_colors: bool=false) -> ShaderMaterial:
	var key := "%s|%s|%s" % [str(tint),str(outline_width),str(vertex_colors)]
	if not toon_materials.has(key):
		var mat := ShaderMaterial.new()
		mat.shader=SceneryInk
		mat.set_shader_parameter("paint",tint)
		mat.set_shader_parameter("use_vertex_color",vertex_colors)
		if outline_width>0.0:
			mat.next_pass=ink_material(outline_width)
		toon_materials[key]=mat
	return toon_materials[key]

func box(parent: Node3D, size: Vector3, pos: Vector3, tint: Color, outline: float=0.0) -> MeshInstance3D:
	var m := MeshInstance3D.new()
	var key := Vector4(size.x,size.y,size.z,0)
	if not meshes.has(key):
		var shape := BoxMesh.new()
		shape.size = size
		meshes[key]=shape
	m.mesh=meshes[key]
	m.material_override=toon_material(tint,outline) if outline>0.0 else material(tint)
	m.position=pos
	parent.add_child(m)
	return m

func cylinder(parent: Node3D, radius_top: float, radius_bottom: float, height: float, pos: Vector3, tint: Color, outline: float=0.0) -> MeshInstance3D:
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
	mesh.material_override=toon_material(tint,outline) if outline>0.0 else material(tint)
	mesh.position=pos
	parent.add_child(mesh)
	return mesh

func rod(parent: Node3D, a: Vector3, b: Vector3, radius: float, tint: Color, outline: float=0.0) -> MeshInstance3D:
	var delta:=b-a
	var length:=delta.length()
	if length<0.001:
		return null
	var node:=cylinder(parent,radius,radius,1.0,Vector3.ZERO,tint,outline)
	var y:=delta/length
	var ref:=Vector3.FORWARD if absf(y.dot(Vector3.FORWARD))<0.95 else Vector3.RIGHT
	var x:=y.cross(ref).normalized()
	var z:=x.cross(y).normalized()
	node.transform=Transform3D(Basis(x,y*length,z),(a+b)*0.5)
	return node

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
