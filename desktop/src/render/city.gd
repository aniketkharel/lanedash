extends RefCounted
const Geometry = preload("res://src/render/models/shared.gd")
const Facade = preload("res://src/render/shaders/city.gdshader")

static func facade(color: Color, density: float, brightness: float) -> ShaderMaterial:
	var material:=ShaderMaterial.new()
	material.shader=Facade
	material.set_shader_parameter("paint",color)
	material.set_shader_parameter("window_density",density)
	material.set_shader_parameter("window_brightness",brightness)
	return material

static func build(parent: Node3D, geometry: Geometry, rng: RandomNumberGenerator) -> void:
	var root:=Node3D.new()
	root.name="Skyline"
	parent.add_child(root)
	var distant:=facade(Color("#30263e"),0.24,0.28)
	var middle:=facade(Color("#29283e"),0.37,0.50)
	var front:=facade(Color("#1e263d"),0.48,0.68)
	var roof_color:=Color("#111623")
	for band in range(3):
		var z: float=-253.0+band*44.0
		var material: ShaderMaterial=[distant,middle,front][band]
		for i in range(-22,23):
			var x: float=i*(8.8-band*0.7)
			if abs(x)<6.5 and band==2: continue
			var width:=rng.randf_range(4.6,8.4)
			var altitude:=rng.randf_range(9.0,31.0)*(0.63+0.60*minf(abs(x)/76.0,1.0))
			var depth:=rng.randf_range(4.0,9.0)
			var floor_y: float=-3.0
			var building:=geometry.box(root,Vector3(width,altitude,depth),Vector3(x,floor_y+altitude/2,z),Color.WHITE)
			building.material_override=material
			geometry.box(root,Vector3(width+0.21,0.25,depth+0.22),Vector3(x,floor_y+altitude,z),roof_color)
			if (i+band)%4==0:
				var penthouse:=geometry.box(root,Vector3(width*0.58,2.4,depth*0.65),Vector3(x,floor_y+altitude+1.2,z),Color.WHITE)
				penthouse.material_override=material
				geometry.box(root,Vector3(0.13,4.5,0.13),Vector3(x,floor_y+altitude+4.6,z),roof_color)
				geometry.box(root,Vector3(0.20,0.18,0.20),Vector3(x,floor_y+altitude+6.84,z),Color("#ff8c75"))
			if i%6==0 and band>0:
				geometry.box(root,Vector3(width*0.88,0.16,0.08),Vector3(x,floor_y+altitude-0.43,z+depth*0.5+0.05),Color("#a86b9b"))
				geometry.box(root,Vector3(0.08,altitude*0.72,0.07),Vector3(x-width*0.46,floor_y+altitude*0.48,z+depth*0.5+0.04),Color("#397982"))

static func mountain_ridge(parent: Node3D, rng: RandomNumberGenerator, z: float, color: Color, height: float) -> void:
	var surface:=SurfaceTool.new()
	surface.begin(Mesh.PRIMITIVE_TRIANGLES)
	var left:=Vector3(-430,-20,z)
	var peak:=Vector3(-430,height,z)
	for i in range(1,50):
		var x: float=-430.0+i*17.55
		var slope:=0.55+0.45*minf(abs(x)/140.0,1.0)
		var next_peak:=Vector3(x,rng.randf_range(height*0.40,height)*slope,z+rng.randf_range(-4.0,4.0))
		var next_base:=Vector3(x,-20,z)
		for vertex in [left,peak,next_peak,left,next_peak,next_base]:
			surface.add_vertex(vertex)
		left=next_base
		peak=next_peak
	surface.generate_normals()
	var mesh:=MeshInstance3D.new()
	mesh.mesh=surface.commit()
	var material:=StandardMaterial3D.new()
	material.shading_mode=BaseMaterial3D.SHADING_MODE_UNSHADED
	material.cull_mode=BaseMaterial3D.CULL_DISABLED
	material.albedo_color=color
	mesh.material_override=material
	parent.add_child(mesh)
