extends RefCounted
const Geometry = preload("res://src/render/models/shared.gd")
const WireShader = preload("res://src/render/shaders/mountain.gdshader")
const SkylineShader = preload("res://src/render/shaders/skyline.gdshader")

static func build(parent: Node3D, geometry: Geometry, _rng: RandomNumberGenerator) -> Dictionary:
	var root:=Node3D.new()
	root.name="Horizon"
	parent.add_child(root)
	var skyline:=_build_skyline(root)
	var mountains:=_build_mountains(root,geometry)
	return {"skyline_material":skyline,"mountain_materials":mountains}

static func _build_skyline(parent: Node3D) -> ShaderMaterial:
	var quad:=QuadMesh.new()
	quad.size=Vector2(660,80)
	var mesh:=MeshInstance3D.new()
	mesh.name="Skyline"
	mesh.mesh=quad
	mesh.position=Vector3(0,39.5,-320)
	mesh.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	var material:=ShaderMaterial.new()
	material.shader=SkylineShader
	material.set_shader_parameter("far_color",Color("#584354"))
	material.set_shader_parameter("near_color",Color("#363143"))
	material.set_shader_parameter("window_color",Color("#d5ad8b"))
	material.set_shader_parameter("window_cool",Color("#83a7a1"))
	material.set_shader_parameter("neon_a",Color("#00f5d4"))
	material.set_shader_parameter("neon_b",Color("#ff2a85"))
	material.set_shader_parameter("seed",6.4)
	material.set_shader_parameter("height_scale",1.12)
	material.set_shader_parameter("center_gap",0.017)
	mesh.material_override=material
	parent.add_child(mesh)
	return material

static func _build_mountains(parent: Node3D, geometry: Geometry) -> Array:
	var far_palette: Array=[Color("#514355"),Color("#57475c"),Color("#493c50"),Color("#604a5c")]
	var near_palette: Array=[Color("#302d40"),Color("#3c3449"),Color("#30283b"),Color("#473749")]
	var materials:Array=[]
	for side in [-1,1]:
		materials.append(_add_ridge(parent,geometry,side,-360.0,-402.0,72.0,385.0,8.0,36.0,far_palette,Color("#211e2b"),0.35,900+side,0.35))
		materials.append(_add_ridge(parent,geometry,side,-238.0,-277.0,66.0,355.0,3.0,31.0,near_palette,Color("#171821"),0.46,400+side,0.55))
	return materials

static func _add_tri(st: SurfaceTool, p0: Vector3, p1: Vector3, p2: Vector3, color: Color) -> void:
	var normal:=(p1-p0).cross(p2-p0)
	if normal.z<0.0:
		var swap:=p1
		p1=p2
		p2=swap
	var bary := [Vector2(1,0),Vector2(0,1),Vector2(0,0)]
	var points := [p0,p1,p2]
	for k in range(3):
		st.set_color(color)
		st.set_uv(bary[k])
		st.add_vertex(points[k])

static func _add_ridge(parent: Node3D, geometry: Geometry, side: int, z_base: float, z_crest: float, inner_x: float, outer_x: float, base_h: float, peak_h: float, palette: Array, wire_color: Color, wire_alpha: float, seed_value: int, outline_width: float) -> ShaderMaterial:
	var local:=RandomNumberGenerator.new()
	local.seed=seed_value
	var cols:=14
	var xs: Array[float]=[]
	var crest: Array[float]=[]
	for i in range(cols+1):
		var t:=float(i)/float(cols)
		var x:=lerpf(inner_x,outer_x,t)
		xs.append(float(side)*x)
		var envelope:=0.24+0.76*sin(PI*pow(t,0.82))
		var peak_noise:=0.68+0.58*local.randf()
		var peak_wave:=0.78+0.22*sin(t*PI*3.1+float(seed_value)*0.07)
		crest.append(base_h+peak_h*envelope*peak_noise*peak_wave)
	var mid_z:=lerpf(z_base,z_crest,0.56)
	var verts: Array=[]
	verts.resize(cols+1)
	for i in range(cols+1):
		var jitter_x:=local.randf_range(-3.2,3.2)
		var mid_y:=maxf(-0.2,crest[i]*local.randf_range(0.32,0.56))
		verts[i]=[Vector3(xs[i],-0.8,z_base),Vector3(xs[i]+jitter_x,mid_y,mid_z),Vector3(xs[i],crest[i],z_crest)]
	var st:=SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	for i in range(cols):
		var a0: Vector3=verts[i][0]
		var a1: Vector3=verts[i][1]
		var a2: Vector3=verts[i][2]
		var b0: Vector3=verts[i+1][0]
		var b1: Vector3=verts[i+1][1]
		var b2: Vector3=verts[i+1][2]
		var c_low: Color=palette[local.randi()%palette.size()]
		var c_high: Color=palette[local.randi()%palette.size()].lightened(0.07)
		_add_tri(st,a0,b0,b1,c_low)
		_add_tri(st,a0,b1,a1,c_low.darkened(0.06))
		_add_tri(st,a1,b1,b2,c_high)
		_add_tri(st,a1,b2,a2,c_high.lightened(0.05))
	st.generate_normals()
	var mesh:=st.commit()
	var node:=MeshInstance3D.new()
	node.name="Mountain"
	node.mesh=mesh
	var material:=ShaderMaterial.new()
	material.shader=WireShader
	material.set_shader_parameter("wire_color",wire_color)
	material.set_shader_parameter("wire_alpha",wire_alpha)
	material.next_pass=geometry.ink_material(outline_width)
	node.material_override=material
	node.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	node.add_to_group("legacy_mountains")
	parent.add_child(node)
	# Bold ink line following the crest against the sky.
	var ink_st:=SurfaceTool.new()
	ink_st.begin(Mesh.PRIMITIVE_TRIANGLES)
	var ink_z:=z_crest+1.8
	for i in range(cols):
		var p0:=Vector3(xs[i],crest[i]+0.45,ink_z)
		var p1:=Vector3(xs[i+1],crest[i+1]+0.45,ink_z)
		var p2:=Vector3(xs[i],crest[i]-1.10,ink_z)
		var p3:=Vector3(xs[i+1],crest[i+1]-1.10,ink_z)
		var triangles:= [[p0,p1,p3],[p0,p3,p2]] if side>0 else [[p0,p3,p1],[p0,p2,p3]]
		for tri in triangles:
			for v in tri:
				ink_st.set_normal(Vector3(0,0,1))
				ink_st.add_vertex(v)
	var ink_mesh:=ink_st.commit()
	var ink_node:=MeshInstance3D.new()
	ink_node.name="RidgeInk"
	ink_node.mesh=ink_mesh
	ink_node.material_override=geometry.material(Color("#0a0a0f"))
	ink_node.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	ink_node.add_to_group("legacy_mountains")
	parent.add_child(ink_node)
	return material
