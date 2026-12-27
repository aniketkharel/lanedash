extends RefCounted
const Geometry = preload("res://src/render/models/shared.gd")
var marks: Array[Node3D] = []
var asphalt: ShaderMaterial
var terrain_material: ShaderMaterial

func build(parent: Node3D, geometry: Geometry) -> void:
	var terrain:=geometry.box(parent,Vector3(650,0.05,690),Vector3(0,-3.23,-245),Color("#090b16"))
	terrain_material=ShaderMaterial.new()
	terrain_material.shader=preload("res://src/render/shaders/terrain.gdshader")
	terrain.material_override=terrain_material
	geometry.box(parent,Vector3(9.05,0.64,400),Vector3(0,-0.39,-175),Color("#141b2b"))
	geometry.box(parent,Vector3(9.22,0.12,400),Vector3(0,-0.12,-175),Color("#3c4d5e"))
	var road := MeshInstance3D.new()
	var surface := PlaneMesh.new()
	surface.size=Vector2(8.1,400)
	road.mesh=surface
	road.position=Vector3(0,-0.02,-175)
	asphalt=ShaderMaterial.new()
	asphalt.shader=preload("res://src/render/shaders/asphalt.gdshader")
	road.material_override=asphalt
	parent.add_child(road)
	for side in [-1,1]:
		geometry.box(parent,Vector3(0.43,0.045,400),Vector3(side*3.80,0,-175),Color("#16464e"))
		geometry.box(parent,Vector3(0.25,0.06,400),Vector3(side*3.88,0.025,-175),Color("#258b91"))
		geometry.box(parent,Vector3(0.13,0.08,400),Vector3(side*3.92,0.055,-175),Color("#6affeb"))
		geometry.box(parent,Vector3(0.22,0.55,400),Vector3(side*4.42,0.25,-175),Color("#090d19"))
		geometry.box(parent,Vector3(0.20,0.10,400),Vector3(side*4.42,0.53,-175),Color("#394b62"))
		geometry.box(parent,Vector3(0.035,0.10,400),Vector3(side*4.30,0.39,-175),Color("#35767e"))
	for i in range(30):
		var segment := Node3D.new()
		parent.add_child(segment)
		segment.position.z = 8-i*7.6
		for x in [-1.175,1.175]:
			geometry.box(segment,Vector3(0.17,0.018,2.6),Vector3(x,-0.004,0),Color("#080c15"))
			geometry.box(segment,Vector3(0.11,0.02,2.5),Vector3(x,0.008,0),Color("#b9c6d8"))
		for side in [-1,1]:
			if i%3==0:
				geometry.box(segment,Vector3(0.74,2.7,0.88),Vector3(side*3.55,-1.83,0),Color("#202b40"))
			geometry.box(segment,Vector3(0.22,0.20,0.22),Vector3(side*4.56,0.1,0),Color("#101827"))
			geometry.panel(segment,Vector3(0.13,0.9,0.13),Vector3(side*4.56,0.55,0),Color("#ff5f9e") if i%5==0 else Color("#3af2d8"))
			geometry.box(segment,Vector3(0.08,0.78,0.05),Vector3(side*4.56,0.56,0.085),Color("#ffd3e2") if i%5==0 else Color("#aafff8"))
		marks.append(segment)

func advance(distance: float, travel: float) -> void:
	asphalt.set_shader_parameter("travel",travel)
	terrain_material.set_shader_parameter("travel",travel)
	for mark in marks:
		mark.position.z+=distance
		if mark.position.z>15: mark.position.z-=30*7.6
