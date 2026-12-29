extends RefCounted
## Builds the dressed wide-highway tile used by both the F6 sandbox and the main game.
## Geometry is authored in base track space (s = 0..arc_length), ready to be duplicated for looped play.
const Kit = preload("res://src/render/routes/route_kit.gd")
const WideCourseScene = preload("res://assets/models/roads/wide_course.tscn")
const RoadsideMeshes = preload("res://src/render/roadside_meshes.gd")
const RoadsideStop = preload("res://src/render/roadside_stop.gd")
const GlowShader = preload("res://src/render/shaders/glow.gdshader")
const LANES := [-7.05,-4.70,-2.35,0.0,2.35,4.70,7.05]
const LANE_COUNT := 7
const CREAM := Color("#fff4dd")
const INK := Color("#0a0a0f")
const CYAN := Color("#00f5d4")
const MAGENTA := Color("#ff2a85")
const YELLOW := Color("#ffd166")
const ORANGE := Color("#ffb347")
const STEEL := Color("#445563")
const RAIL_DARK := Color("#36454e")
const RAIL_TOP := Color("#6d858c")
## Roadside service stops: [s, side, variant] (variant 0 has the two fuel pumps).
const STOPS := [[92.0,1.0,0],[186.0,-1.0,2],[262.0,1.0,1]]
const STOP_CLEAR := 12.0

var path
var geometry
var rng:=RandomNumberGenerator.new()
var _st: SurfaceTool
var _lit_cache: Dictionary={}

func _lit_vertex_material(double_sided: bool=true, roughness: float=0.9) -> StandardMaterial3D:
	var key: String="v|%s|%s" % [str(double_sided),str(roughness)]
	if not _lit_cache.has(key):
		var mat:=StandardMaterial3D.new()
		mat.shading_mode=BaseMaterial3D.SHADING_MODE_PER_PIXEL
		mat.diffuse_mode=BaseMaterial3D.DIFFUSE_LAMBERT
		mat.specular_mode=BaseMaterial3D.SPECULAR_DISABLED
		mat.vertex_color_use_as_albedo=true
		mat.albedo_color=Color(1.14,1.14,1.14)
		mat.roughness=roughness
		mat.cull_mode=BaseMaterial3D.CULL_DISABLED if double_sided else BaseMaterial3D.CULL_BACK
		_lit_cache[key]=mat
	return _lit_cache[key]

func _lit_color_material(tint: Color, roughness: float=0.9) -> StandardMaterial3D:
	var key: String="c|%s|%s" % [str(tint),str(roughness)]
	if not _lit_cache.has(key):
		var mat:=StandardMaterial3D.new()
		mat.shading_mode=BaseMaterial3D.SHADING_MODE_PER_PIXEL
		mat.diffuse_mode=BaseMaterial3D.DIFFUSE_LAMBERT
		mat.specular_mode=BaseMaterial3D.SPECULAR_DISABLED
		mat.albedo_color=tint
		mat.roughness=roughness
		_lit_cache[key]=mat
	return _lit_cache[key]

static func _make_bush_mesh(seed_value: int, tint: Color) -> ArrayMesh:
	var sphere:=SphereMesh.new()
	sphere.radius=1.0
	sphere.height=2.0
	sphere.radial_segments=10
	sphere.rings=6
	var arrays:Array=sphere.get_mesh_arrays()
	var verts: PackedVector3Array=arrays[Mesh.ARRAY_VERTEX]
	var indices: PackedInt32Array=arrays[Mesh.ARRAY_INDEX]
	var colors: Array[Color]=[]
	colors.resize(verts.size())
	for i in range(verts.size()):
		var v:=verts[i]
		var n:=v.normalized()
		var bump:=1.0+0.22*sin(v.x*5.1+float(seed_value))+0.17*cos(v.z*4.6+float(seed_value)*1.3)+0.13*sin(v.y*6.2+float(seed_value)*0.7)
		var p:=v*bump
		p.y=p.y*0.82+0.18
		verts[i]=p
		var shade:=clampf(0.5+0.5*n.y,0.0,1.0)
		var col:=tint.darkened(0.40).lerp(tint.lightened(0.20),shade)
		col=col.lerp(tint.lightened(0.38),clampf(n.x*0.26+0.06,0.0,0.34))
		colors[i]=col
	var st:=SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	for idx in indices:
		st.set_color(colors[idx])
		st.add_vertex(verts[idx])
	st.generate_normals()
	return st.commit()

func _init(track_path, shared_geometry, seed_value: int=20261230) -> void:
	path=track_path
	geometry=shared_geometry
	rng.seed=seed_value

func build(parent: Node3D) -> void:
	var course:=WideCourseScene.instantiate() as Node3D
	course.name="WideCourse"
	parent.add_child(course)
	_build_dressing(parent)
	_build_roadside(parent)
	_build_stops(parent)
	_build_bushes(parent)
	_build_trees(parent)
	_build_gantry(parent)

## Flat-stacked spare tyres used as the wide-mode tire blocker (no classic crossing glyph).
static func make_tire_stack(shared_geometry) -> Node3D:
	var root:=Node3D.new()
	root.name="TireStack"
	var torus:=TorusMesh.new()
	torus.inner_radius=0.16
	torus.outer_radius=0.47
	torus.rings=18
	torus.ring_segments=8
	var rubber=shared_geometry.toon_material(Color("#303743"),0.028)
	var caution=shared_geometry.toon_material(Color("#e0a12b"),0.028)
	var hub=shared_geometry.toon_material(Color("#171b24"),0.022)
	for i in range(3):
		var tire:=MeshInstance3D.new()
		tire.mesh=torus
		tire.material_override=caution if i==1 else rubber
		tire.position=Vector3(-0.10 if i==1 else (0.08 if i==2 else 0.0),0.09+float(i)*0.25,-0.05 if i==2 else 0.0)
		tire.rotation.y=float(i)*0.66
		root.add_child(tire)
		shared_geometry.cylinder(root,0.15,0.15,0.10,Vector3(tire.position.x,0.11+float(i)*0.25,tire.position.z),Color("#171b24"),0.018)
	return root

## Fresh A-frame roadwork barricade: cream board, amber stripes, cyan ramp badge and beacons.
static func make_barricade(shared_geometry) -> Node3D:
	var root:=Node3D.new()
	root.name="Barricade"
	geometry_box(shared_geometry,root,Vector3(1.90,0.08,0.72),Vector3(0,0.04,0),Color("#192233"),0.03)
	for side in [-1.0,1.0]:
		var leg: MeshInstance3D=geometry_box(shared_geometry,root,Vector3(0.14,0.92,0.16),Vector3(side*0.68,0.44,0.18),Color("#28334a"),0.035)
		leg.rotation.x=deg_to_rad(-17.0)
		var backleg: MeshInstance3D=geometry_box(shared_geometry,root,Vector3(0.12,0.84,0.14),Vector3(side*0.68,0.40,-0.16),Color("#212a3c"),0.03)
		backleg.rotation.x=deg_to_rad(15.0)
	geometry_box(shared_geometry,root,Vector3(1.76,0.56,0.16),Vector3(0,0.60,0.0),Color("#fff0d2"),0.04)
	for i in range(4):
		var stripe: MeshInstance3D=geometry_box(shared_geometry,root,Vector3(0.20,0.66,0.19),Vector3(-0.66+float(i)*0.44,0.60,0),Color("#ffb347"),0.028)
		stripe.rotation.z=0.58
	geometry_box(shared_geometry,root,Vector3(1.86,0.10,0.22),Vector3(0,0.905,0),Color("#202a3d"),0.035)
	geometry_box(shared_geometry,root,Vector3(1.76,0.10,0.22),Vector3(0,0.295,0),Color("#202a3d"),0.035)
	# Dark centre badge with cyan up-chevrons: a readable "shoot me to launch" cue.
	geometry_box(shared_geometry,root,Vector3(0.62,0.46,0.08),Vector3(0,0.60,0.085),Color("#182135"),0.03)
	for sy in [-0.09,0.09]:
		for side in [-1.0,1.0]:
			var arm: MeshInstance3D=geometry_box(shared_geometry,root,Vector3(0.30,0.06,0.045),Vector3(side*0.10,0.60+sy,0.135),Color("#45f4e6"),0.018)
			arm.rotation.z=side*0.72
	for side in [-1.0,1.0]:
		geometry_box(shared_geometry,root,Vector3(0.15,0.17,0.17),Vector3(side*0.79,1.04,0),Color("#ffe066"),0.028)
	return root

## Fresh ink-styled concrete jersey barrier with hazard panel and cyan reflectors.
static func make_roadblock(shared_geometry) -> Node3D:
	var root:=Node3D.new()
	root.name="JerseyBarrier"
	geometry_box(shared_geometry,root,Vector3(1.78,0.25,0.52),Vector3(0,0.125,0),Color("#7d8a9d"),0.04)
	geometry_box(shared_geometry,root,Vector3(1.54,0.44,0.36),Vector3(0,0.46,0),Color("#98a5b8"),0.04)
	geometry_box(shared_geometry,root,Vector3(1.22,0.24,0.30),Vector3(0,0.79,0),Color("#b5c1d2"),0.038)
	geometry_box(shared_geometry,root,Vector3(1.08,0.31,0.06),Vector3(0,0.48,0.195),Color("#222b3c"),0.026)
	for i in range(3):
		var stripe: MeshInstance3D=geometry_box(shared_geometry,root,Vector3(0.17,0.34,0.045),Vector3(-0.34+float(i)*0.34,0.48,0.23),Color("#ffb347"),0.02)
		stripe.rotation.z=0.52
	for side in [-1.0,1.0]:
		geometry_box(shared_geometry,root,Vector3(0.19,0.11,0.06),Vector3(side*0.43,0.83,0.165),Color("#45f4e6"),0.022)
	geometry_box(shared_geometry,root,Vector3(1.14,0.07,0.26),Vector3(0,0.945,0),Color("#8a98ab"),0.03)
	return root

## Reactive fuel barrel: red drum with dark hoops, top bung and a diamond hazard placard.
static func make_fuel_barrel(shared_geometry) -> Node3D:
	var root:=Node3D.new()
	root.name="FuelBarrel"
	var red:=Color("#a84542")
	var dark:=Color("#65353b")
	var rim:=Color("#7a3f47")
	shared_geometry.cylinder(root,0.40,0.42,0.94,Vector3(0,0.48,0),red,0.038)
	shared_geometry.cylinder(root,0.425,0.425,0.085,Vector3(0,0.12,0),dark,0.028)
	shared_geometry.cylinder(root,0.425,0.425,0.085,Vector3(0,0.50,0),dark,0.028)
	shared_geometry.cylinder(root,0.425,0.425,0.085,Vector3(0,0.88,0),dark,0.028)
	shared_geometry.cylinder(root,0.41,0.42,0.07,Vector3(0,0.985,0),rim,0.034)
	shared_geometry.cylinder(root,0.11,0.13,0.085,Vector3(0.17,1.055,0),Color("#62434a"),0.026)
	shared_geometry.cylinder(root,0.075,0.075,0.05,Vector3(-0.16,1.035,-0.05),Color("#53707a"),0.022)
	var placard: MeshInstance3D=geometry_box(shared_geometry,root,Vector3(0.34,0.34,0.055),Vector3(0,0.66,0.395),Color("#efc883"),0.028)
	placard.rotation.z=PI*0.25
	geometry_box(shared_geometry,root,Vector3(0.065,0.19,0.035),Vector3(0,0.70,0.432),Color("#5a2c31"),0.016)
	geometry_box(shared_geometry,root,Vector3(0.065,0.065,0.035),Vector3(0,0.565,0.432),Color("#5a2c31"),0.016)
	return root

## Golden boost ramp (inked wedge with forward chevrons and cyan edge light).
static func make_ramp(shared_geometry) -> Node3D:
	var root:=Node3D.new()
	root.name="BoostRamp"
	var deck:=Node3D.new()
	deck.name="Deck"
	deck.position.y=0.42
	deck.rotation.x=deg_to_rad(17.0)
	root.add_child(deck)
	geometry_box(shared_geometry,deck,Vector3(2.10,0.15,3.95),Vector3.ZERO,Color("#27344a"),0.055)
	geometry_box(shared_geometry,deck,Vector3(1.76,0.035,3.60),Vector3(0,0.088,-0.02),Color("#182131"),0.04)
	geometry_box(shared_geometry,deck,Vector3(0.09,0.06,3.76),Vector3(-0.94,0.11,0.0),Color("#ffd35c"),0.03)
	geometry_box(shared_geometry,deck,Vector3(0.09,0.06,3.76),Vector3(0.94,0.11,0.0),Color("#ffd35c"),0.03)
	for i in range(3):
		var cz: float=-1.12+float(i)*1.06
		var left: MeshInstance3D=geometry_box(shared_geometry,deck,Vector3(0.84,0.055,0.20),Vector3(-0.27,0.126,cz+0.02),Color("#ffe066"),0.034)
		left.rotation.y=0.78
		var right: MeshInstance3D=geometry_box(shared_geometry,deck,Vector3(0.84,0.055,0.20),Vector3(0.27,0.126,cz+0.02),Color("#ffe066"),0.034)
		right.rotation.y=-0.78
	geometry_box(shared_geometry,root,Vector3(2.14,0.20,0.30),Vector3(0,0.10,1.84),Color("#182131"),0.04)
	geometry_box(shared_geometry,root,Vector3(0.16,0.84,0.22),Vector3(-0.96,0.42,-1.32),Color("#27344a"),0.04)
	geometry_box(shared_geometry,root,Vector3(0.16,0.84,0.22),Vector3(0.96,0.42,-1.32),Color("#27344a"),0.04)
	geometry_box(shared_geometry,root,Vector3(2.12,0.08,0.16),Vector3(0,0.06,2.0),Color("#45f4e6"),0.03)
	geometry_box(shared_geometry,root,Vector3(0.13,0.05,3.86),Vector3(-1.05,0.05,0.0),Color("#45f4e6"),0.025)
	geometry_box(shared_geometry,root,Vector3(0.13,0.05,3.86),Vector3(1.05,0.05,0.0),Color("#45f4e6"),0.025)
	# Tall amber beacons make ramps readable from far downrange.
	for sx in [-1.08,1.08]:
		geometry_box(shared_geometry,root,Vector3(0.12,0.92,0.12),Vector3(float(sx),0.46,1.72),Color("#ffd35c"),0.035)
		geometry_box(shared_geometry,root,Vector3(0.20,0.20,0.20),Vector3(float(sx),0.98,1.72),Color("#fff1a8"),0.03)
		geometry_box(shared_geometry,root,Vector3(0.10,0.26,0.14),Vector3(float(sx),0.78,1.62),Color("#ff8a3d"),0.025)
	return root

static func geometry_box(shared_geometry, parent: Node3D, size: Vector3, pos: Vector3, color: Color, outline: float) -> MeshInstance3D:
	return shared_geometry.box(parent,size,pos,color,outline)

func _near_stop(s: float, side: float) -> bool:
	for entry in STOPS:
		if absf(s-float(entry[0]))<STOP_CLEAR and signf(side)==signf(float(entry[1])):
			return true
	return false

func _build_dressing(parent: Node3D) -> void:
	_st=SurfaceTool.new()
	_st.begin(Mesh.PRIMITIVE_TRIANGLES)
	var length: float=path.arc_length
	# The roadside floor is now real Terrain3D ground; only paint and metalwork stay in this mesh.
	for u in [-5.875,-3.525,-1.175,1.175,3.525,5.875]:
		var s:=2.5
		while s<length-2.0:
			_flat_rect(float(u),0.13,s-1.48,s+1.48,0.011,INK)
			_flat_rect(float(u),0.08,s-1.40,s+1.40,0.020,CREAM)
			s+=8.0
	for side in [-1.0,1.0]:
		var sf:=float(side)
		_strip(sf*9.00-0.085,sf*9.00+0.085,0.010,INK,0.0,length,2.0)
		_strip(sf*9.00-0.045,sf*9.00+0.045,0.019,CYAN,0.0,length,2.0)
		var inner: float=sf*9.32
		var outer: float=sf*9.52
		_vstrip(inner,0.06,0.16,RAIL_DARK,0.0,length,1.5)
		_vstrip(inner,0.16,0.48,STEEL,0.0,length,1.5)
		_vstrip(outer,0.06,0.48,RAIL_DARK,0.0,length,1.5)
		_strip(inner,outer,0.48,RAIL_TOP,0.0,length,1.5)
		_strip(sf*9.23,sf*9.32,0.492,CYAN,0.0,length,1.5)
		_strip(outer-sf*0.035,outer,0.486,INK,0.0,length,1.5)
	var bollard_index:=0
	for side in [-1.0,1.0]:
		var bs:=5.0
		while bs<length-3.0:
			var tint: Color=MAGENTA if (bollard_index+(0 if side<0.0 else 2))%4==0 else CYAN
			_bollard(bs,float(side)*9.68,0.0,tint)
			bs+=10.0
			bollard_index+=1
	_st.generate_normals()
	var mesh:=_st.commit()
	_st=null
	var material:=StandardMaterial3D.new()
	material.shading_mode=BaseMaterial3D.SHADING_MODE_UNSHADED
	material.vertex_color_use_as_albedo=true
	material.cull_mode=BaseMaterial3D.CULL_DISABLED
	material.albedo_color=Color.WHITE
	var node:=MeshInstance3D.new()
	node.name="TrackDressing"
	node.mesh=mesh
	node.material_override=material
	node.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	parent.add_child(node)

func _emit_quad(a: Vector3, b: Vector3, c: Vector3, d: Vector3, color: Color) -> void:
	for vertex in [a,b,c,a,c,d]:
		_st.set_color(color)
		_st.set_normal(Vector3.UP)
		_st.add_vertex(vertex)

func _flat_rect(u_center: float, half_width: float, s0: float, s1: float, y: float, color: Color) -> void:
	_emit_quad(path.map(s0,u_center-half_width,y),path.map(s0,u_center+half_width,y),path.map(s1,u_center+half_width,y),path.map(s1,u_center-half_width,y),color)

func _strip(u0: float, u1: float, y: float, color: Color, s_start: float, s_end: float, step: float) -> void:
	var count:=ceili((s_end-s_start)/step)
	for i in range(count):
		var sa:=lerpf(s_start,s_end,float(i)/float(count))
		var sb:=lerpf(s_start,s_end,float(i+1)/float(count))
		_emit_quad(path.map(sa,u0,y),path.map(sa,u1,y),path.map(sb,u1,y),path.map(sb,u0,y),color)

func _vstrip(u: float, y0: float, y1: float, color: Color, s_start: float, s_end: float, step: float) -> void:
	var count:=ceili((s_end-s_start)/step)
	for i in range(count):
		var sa:=lerpf(s_start,s_end,float(i)/float(count))
		var sb:=lerpf(s_start,s_end,float(i+1)/float(count))
		_emit_quad(path.map(sa,u,y0),path.map(sa,u,y1),path.map(sb,u,y1),path.map(sb,u,y0),color)

func _box_track(s: float, u: float, y0: float, y1: float, half_s: float, half_u: float, color: Color) -> void:
	var a:=s-half_s
	var b:=s+half_s
	var l:=u-half_u
	var r:=u+half_u
	_emit_quad(path.map(a,l,y0),path.map(a,r,y0),path.map(a,r,y1),path.map(a,l,y1),color)
	_emit_quad(path.map(b,l,y0),path.map(b,r,y0),path.map(b,r,y1),path.map(b,l,y1),color)
	_emit_quad(path.map(a,l,y0),path.map(b,l,y0),path.map(b,l,y1),path.map(a,l,y1),color)
	_emit_quad(path.map(a,r,y0),path.map(b,r,y0),path.map(b,r,y1),path.map(a,r,y1),color)
	_emit_quad(path.map(a,l,y1),path.map(b,l,y1),path.map(b,r,y1),path.map(a,r,y1),color)

func _bollard(s: float, u: float, y0: float, tint: Color) -> void:
	_box_track(s,u,y0,y0+0.58,0.11,0.11,Color("#465761"))
	_box_track(s,u,y0+0.42,y0+0.64,0.14,0.14,tint)
	_box_track(s,u,y0+0.64,y0+0.72,0.12,0.12,Color("#2b3742"))

func _build_roadside(parent: Node3D) -> void:
	var palm_material=_lit_vertex_material(true,0.86)
	var palm_meshes: Array[ArrayMesh]=[
		RoadsideMeshes.make_palm_mesh(31,8.0,4.05,-0.85),
		RoadsideMeshes.make_palm_mesh(48,8.6,4.31,0.70),
		RoadsideMeshes.make_palm_mesh(65,9.2,4.57,0.20),
		RoadsideMeshes.make_palm_mesh(82,7.4,3.80,-0.30),
	]
	# Denser palm line with a mix of near verge trees and taller back-row palms.
	var s:=5.0
	var k:=0
	while s<path.arc_length-4.0:
		var side: float=-1.0 if k%2==0 else 1.0
		if _near_stop(s,side):
			s+=4.0
			k+=1
			continue
		var u: float=side*rng.randf_range(15.2,20.2)
		var holder:=Node3D.new()
		holder.transform=path.track_transform(s,u,-0.14)
		holder.rotate_y(rng.randf_range(0.0,TAU))
		holder.scale=Vector3.ONE*rng.randf_range(0.86,1.18)
		var palm:=MeshInstance3D.new()
		palm.mesh=palm_meshes[k%palm_meshes.size()]
		palm.material_override=palm_material
		holder.add_child(palm)
		parent.add_child(holder)
		s+=rng.randf_range(8.0,12.5)
		k+=1
	var arms: Dictionary={1:RoadsideMeshes.make_lamp_arc(1),-1:RoadsideMeshes.make_lamp_arc(-1)}
	var lamp_s:=7.0
	var lamp_side:=1.0
	while lamp_s<path.arc_length-6.0:
		_add_lamp(parent,lamp_s,lamp_side,arms[int(lamp_side)])
		lamp_side=-lamp_side
		lamp_s+=22.0
	# Roadside ground cover: many lit 3D grass tufts and a few natural boulders.
	# Large distant shapes are now real Terrain3D mountain geometry instead of flat outcrop props.
	var tuft_material=_lit_vertex_material(true,0.82)
	var tuft_meshes: Array[ArrayMesh]=[
		RoadsideMeshes.make_tuft_mesh(101),RoadsideMeshes.make_tuft_mesh(124),RoadsideMeshes.make_tuft_mesh(147),
		RoadsideMeshes.make_tuft_mesh(162),RoadsideMeshes.make_tuft_mesh(183),
	]
	var rock_material=_lit_vertex_material(false,0.95)
	var rock_mesh: ArrayMesh=RoadsideMeshes.make_rock_mesh(57)
	for i in range(96):
		var side: float=-1.0 if i%2==0 else 1.0
		var ts:=rng.randf_range(2.5,path.arc_length-2.5)
		var near_band:=i%2==0
		var tu: float=side*(rng.randf_range(12.2,20.5) if near_band else rng.randf_range(18.0,29.0))
		if _near_stop(ts,side):
			tu=side*rng.randf_range(30.0,40.0)
		var holder:=Node3D.new()
		holder.transform=path.track_transform(ts,tu,-0.16)
		holder.rotate_y(rng.randf_range(0.0,TAU))
		holder.scale=Vector3(1.0,1.0,rng.randf_range(0.95,1.15))*rng.randf_range(1.25,2.35)
		var tuft:=MeshInstance3D.new()
		tuft.mesh=tuft_meshes[i%tuft_meshes.size()]
		tuft.material_override=tuft_material
		holder.add_child(tuft)
		parent.add_child(holder)
	for i in range(12):
		var side: float=-1.0 if i%2==0 else 1.0
		var rs:=rng.randf_range(8.0,path.arc_length-8.0)
		var ru: float=side*rng.randf_range(17.0,33.0)
		if _near_stop(rs,side):
			ru=side*rng.randf_range(35.0,41.0)
		var holder:=Node3D.new()
		holder.transform=path.track_transform(rs,ru,-0.17)
		holder.rotate_y(rng.randf_range(0.0,TAU))
		holder.scale=Vector3(1.0,rng.randf_range(0.75,1.05),1.0)*rng.randf_range(0.65,1.25)
		var rock:=MeshInstance3D.new()
		rock.mesh=rock_mesh
		rock.material_override=rock_material
		holder.add_child(rock)
		parent.add_child(holder)

func _build_stops(parent: Node3D) -> void:
	for entry in STOPS:
		var stop_s: float=float(entry[0])
		var stop_side: float=float(entry[1])
		var variant: int=int(entry[2])
		var stop:=RoadsideStop.build(geometry,variant)
		stop.transform=path.track_transform(stop_s,stop_side*25.0,-0.15,-stop_side*(PI*0.5+0.06))
		parent.add_child(stop)

func _build_bushes(parent: Node3D) -> void:
	var tints: Array=[Color("#4a7a56"),Color("#5c8c5b"),Color("#3f755a"),Color("#729a5c")]
	var bush_meshes: Array[ArrayMesh]=[]
	for i in range(4):
		bush_meshes.append(_make_bush_mesh(37+i*19,tints[i]))
	var material:=_lit_vertex_material(true,0.88)
	var shrub_tufts: Array[ArrayMesh]=[RoadsideMeshes.make_tuft_mesh(211),RoadsideMeshes.make_tuft_mesh(233)]
	for i in range(52):
		var side: float=-1.0 if i%2==0 else 1.0
		var bs:=rng.randf_range(4.0,path.arc_length-4.0)
		var bu: float=side*rng.randf_range(13.0,33.0)
		if _near_stop(bs,side):
			bu=side*rng.randf_range(35.0,44.0)
		var holder:=Node3D.new()
		holder.transform=path.track_transform(bs,bu,-0.16)
		holder.rotate_y(rng.randf_range(0.0,TAU))
		var scale_factor:=rng.randf_range(0.55,1.08)
		var bush_count:=3 if i%3!=0 else 4
		for b in range(bush_count):
			var blob:=MeshInstance3D.new()
			blob.mesh=bush_meshes[(i+b)%bush_meshes.size()]
			blob.material_override=material
			blob.position=Vector3(float(b)*rng.randf_range(0.48,0.78),0.18+float(b%2)*0.15,float(b)*rng.randf_range(-0.34,0.34))
			blob.scale=Vector3(1.08,0.80,1.04)*scale_factor*float(bush_count-b)*0.62
			blob.rotation.y=rng.randf_range(0.0,TAU)
			holder.add_child(blob)
		if i%3==0:
			var spray:=MeshInstance3D.new()
			spray.mesh=shrub_tufts[int(i/3)%shrub_tufts.size()]
			spray.material_override=material
			spray.position=Vector3(0.15,0.12,0.0)
			spray.scale=Vector3.ONE*scale_factor*rng.randf_range(1.9,2.8)
			spray.rotation.y=rng.randf_range(0.0,TAU)
			holder.add_child(spray)
		parent.add_child(holder)

func _build_trees(parent: Node3D) -> void:
	var trunk_mesh:=CylinderMesh.new()
	trunk_mesh.top_radius=0.12
	trunk_mesh.bottom_radius=0.26
	trunk_mesh.height=3.0
	trunk_mesh.radial_segments=8
	var trunk_mat:=_lit_color_material(Color("#6e4c3b"),0.93)
	var cone_mesh:=CylinderMesh.new()
	cone_mesh.top_radius=0.04
	cone_mesh.bottom_radius=1.35
	cone_mesh.height=2.3
	cone_mesh.radial_segments=9
	cone_mesh.rings=1
	var pine_mats: Array=[
		_lit_color_material(Color("#356c52"),0.9),
		_lit_color_material(Color("#417e5d"),0.9),
		_lit_color_material(Color("#4f8f69"),0.9),
		_lit_color_material(Color("#62a078"),0.9),
	]
	# Tall conifers forming a layered 3D tree line beyond the service stops.
	for i in range(16):
		var side: float=-1.0 if i%2==0 else 1.0
		var ts:=rng.randf_range(8.0,path.arc_length-8.0)
		var tu: float=side*(rng.randf_range(26.0,35.0) if i%3==0 else rng.randf_range(33.0,48.0))
		if _near_stop(ts,side):
			tu=side*rng.randf_range(39.0,50.0)
		var holder:=Node3D.new()
		holder.transform=path.track_transform(ts,tu,-0.16)
		holder.rotate_y(rng.randf_range(0.0,TAU))
		holder.scale=Vector3.ONE*rng.randf_range(1.02,1.68)
		var trunk:=MeshInstance3D.new()
		trunk.mesh=trunk_mesh
		trunk.material_override=trunk_mat
		trunk.position=Vector3(0,1.48,0)
		holder.add_child(trunk)
		for tier in range(5):
			var cone:=MeshInstance3D.new()
			cone.mesh=cone_mesh
			cone.material_override=pine_mats[tier%pine_mats.size()]
			var tier_scale:=1.0-float(tier)*0.185
			cone.position=Vector3(0,2.55+float(tier)*1.02,0)
			cone.scale=Vector3(tier_scale,0.9+float(tier)*0.04,tier_scale)
			holder.add_child(cone)
		parent.add_child(holder)
	# Broadleaf trees with clustered, lit leaf masses for fuller 3D silhouettes.
	var leaf_tints: Array=[Color("#4c8159"),Color("#5e8d5e"),Color("#427a5b")]
	var leaf_meshes: Array[ArrayMesh]=[]
	for i in range(3):
		leaf_meshes.append(_make_bush_mesh(401+i*23,leaf_tints[i]))
	var leaf_mat:=_lit_vertex_material(true,0.9)
	for i in range(12):
		var side: float=1.0 if i%2==0 else -1.0
		var ts:=rng.randf_range(10.0,path.arc_length-10.0)
		var tu: float=side*(rng.randf_range(27.0,37.0) if i%3==0 else rng.randf_range(31.0,44.0))
		if _near_stop(ts,side):
			tu=side*rng.randf_range(38.0,48.0)
		var holder:=Node3D.new()
		holder.transform=path.track_transform(ts,tu,-0.16)
		holder.rotate_y(rng.randf_range(0.0,TAU))
		var tree_scale:=rng.randf_range(0.96,1.36)
		holder.scale=Vector3.ONE*tree_scale
		var trunk:=MeshInstance3D.new()
		trunk.mesh=trunk_mesh
		trunk.material_override=trunk_mat
		trunk.position=Vector3(0,1.75,0)
		trunk.scale=Vector3(1.2,1.2,1.2)
		holder.add_child(trunk)
		for b in range(5):
			var angle:=float(b)/4.0*TAU+float(i)*0.7
			var radius:=0.0 if b==0 else 1.15
			var blob:=MeshInstance3D.new()
			blob.mesh=leaf_meshes[(i+b)%leaf_meshes.size()]
			blob.material_override=leaf_mat
			blob.position=Vector3(cos(angle)*radius,3.75+float(b%2)*0.80+float(b)*0.05,sin(angle)*radius)
			blob.scale=Vector3(1.65,1.25,1.65)*rng.randf_range(0.9,1.2)*(1.0 if b==0 else 0.8)
			holder.add_child(blob)
		parent.add_child(holder)

func _add_lamp(parent: Node3D, s: float, side: float, arm_mesh: ArrayMesh) -> void:
	var holder:=Node3D.new()
	holder.name="Streetlamp"
	holder.transform=path.track_transform(s,side*11.6,-0.14)
	parent.add_child(holder)
	geometry.cylinder(holder,0.10,0.15,5.5,Vector3(0,2.75,0),Color("#3f4a59"),0.028)
	var arm:=MeshInstance3D.new()
	arm.mesh=arm_mesh
	arm.material_override=geometry.toon_material(Color("#3f4a59"),0.026)
	arm.position=Vector3(0,5.25,0)
	holder.add_child(arm)
	var head_pos:=Vector3(-side*1.58,7.02,0.0)
	geometry.box(holder,Vector3(0.62,0.14,0.34),head_pos,CREAM,0.03)
	var glow:=MeshInstance3D.new()
	var quad:=QuadMesh.new()
	quad.size=Vector2(1.9,1.9)
	glow.mesh=quad
	var mat:=ShaderMaterial.new()
	mat.shader=GlowShader
	mat.set_shader_parameter("tint",Color(1.0,0.82,0.58,0.42))
	glow.material_override=mat
	glow.position=head_pos+Vector3(0,0.08,0.12)
	glow.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	holder.add_child(glow)

func _build_gantry(parent: Node3D) -> void:
	var holder:=Node3D.new()
	holder.name="WideGantry"
	holder.transform=path.track_transform(20.0,0.0,0.0)
	parent.add_child(holder)
	var steel:=Color("#3d4f62")
	var dark:=Color("#1b2538")
	for side in [-1.0,1.0]:
		var x: float=float(side)*10.15
		geometry.box(holder,Vector3(0.34,8.0,0.34),Vector3(x,4.0,0),steel,0.045)
		geometry.box(holder,Vector3(0.72,0.36,0.72),Vector3(x,0.18,0),dark,0.04)
		geometry.box(holder,Vector3(0.09,2.1,0.06),Vector3(x,2.6,0.18),CYAN if side<0.0 else MAGENTA)
		geometry.rod(holder,Vector3(float(side)*10.15,5.2,0),Vector3(float(side)*8.0,6.42,0),0.055,dark,0.022)
		geometry.rod(holder,Vector3(float(side)*10.15,7.55,0),Vector3(float(side)*8.6,7.5,0),0.055,dark,0.022)
	geometry.box(holder,Vector3(21.0,0.20,0.28),Vector3(0,6.42,0),steel,0.045)
	geometry.box(holder,Vector3(21.0,0.20,0.28),Vector3(0,7.52,0),steel,0.045)
	geometry.box(holder,Vector3(20.6,0.06,0.08),Vector3(0,6.56,0.17),CYAN)
	geometry.box(holder,Vector3(20.6,0.055,0.08),Vector3(0,7.40,0.17),MAGENTA)
	Kit.panel(holder,geometry,Vector3(13.6,0.62,0.16),Vector3(0,7.14,0.04),Kit.PANEL,Kit.CREAM,0.038)
	Kit.label(holder,"SCATTERSHIFT // WIDE 7-LANE HIGHWAY",Vector3(0,7.14,0.14),12.7,0.36,Kit.CREAM,Kit.SignFont,10)
	for i in range(LANE_COUNT):
		var x: float=float(LANES[i])
		var tint: Color=Kit.CYAN if i<3 else (Kit.MAGENTA if i>3 else Kit.CREAM)
		geometry.box(holder,Vector3(1.7,0.08,0.12),Vector3(x,5.78,0.08),tint)
