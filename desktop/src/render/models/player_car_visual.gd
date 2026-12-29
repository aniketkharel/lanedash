extends Node3D
## High-detail Scattershift coupe, ported and expanded from the web build's car model.
## Built procedurally so it shares ink materials/meshes, supports live paint swaps and keeps
## the classic Muzzle/Exhaust marker rig, wheel pivots and ghost/garage compatibility.

const Appearance = preload("res://src/render/models/car_appearance.gd")
const Shared = preload("res://src/render/models/shared.gd")
const PaintShader = preload("res://src/render/shaders/car_paint.gdshader")
const InkShader = preload("res://src/render/shaders/ink_outline.gdshader")
const PlateTex = preload("res://assets/ui/car_plate.svg")

static var _geo: RefCounted
static var _ink_pass: ShaderMaterial
static var _mesh_cache: Dictionary={}
static var _mat_cache: Dictionary={}
static var _glass_mat: StandardMaterial3D

var _built: bool=false
var _body_mat: ShaderMaterial
var _roof_mat: ShaderMaterial

static func _shared() -> RefCounted:
	if _geo==null:
		_geo=Shared.new()
	return _geo

static func _ink() -> ShaderMaterial:
	if _ink_pass==null:
		_ink_pass=ShaderMaterial.new()
		_ink_pass.shader=InkShader
		_ink_pass.set_shader_parameter("outline_width",0.018)
	return _ink_pass

static func _box_mesh(size: Vector3) -> BoxMesh:
	var key: String="box/%.3f/%.3f/%.3f" % [size.x,size.y,size.z]
	if not _mesh_cache.has(key):
		var m:=BoxMesh.new()
		m.size=size
		_mesh_cache[key]=m
	return _mesh_cache[key]

static func _cyl_mesh(top: float, bottom: float, height: float, segments: int=12) -> CylinderMesh:
	var key: String="cyl/%.3f/%.3f/%.3f/%d" % [top,bottom,height,segments]
	if not _mesh_cache.has(key):
		var m:=CylinderMesh.new()
		m.top_radius=top
		m.bottom_radius=bottom
		m.height=height
		m.radial_segments=segments
		m.rings=1
		_mesh_cache[key]=m
	return _mesh_cache[key]

static func _st_tri(st: SurfaceTool, a: Vector3, b: Vector3, c: Vector3) -> void:
	st.add_vertex(a)
	st.add_vertex(b)
	st.add_vertex(c)

static func _st_quad(st: SurfaceTool, a: Vector3, b: Vector3, c: Vector3, d: Vector3) -> void:
	_st_tri(st,a,b,c)
	_st_tri(st,a,c,d)

static func _cabin_mesh() -> ArrayMesh:
	if _mesh_cache.has("cabin"):
		return _mesh_cache["cabin"]
	var bw:=1.86
	var bl:=2.14
	var tw:=1.44
	var tl:=1.14
	var h:=0.57
	var shift:=0.10
	var cy:=1.135
	var cz:=0.05
	var bfl:=Vector3(-bw*0.5,cy-h*0.5,cz-bl*0.5)
	var bfr:=Vector3(bw*0.5,cy-h*0.5,cz-bl*0.5)
	var bbl:=Vector3(-bw*0.5,cy-h*0.5,cz+bl*0.5)
	var bbr:=Vector3(bw*0.5,cy-h*0.5,cz+bl*0.5)
	var tfl:=Vector3(-tw*0.5,cy+h*0.5,cz-tl*0.5+shift)
	var tfr:=Vector3(tw*0.5,cy+h*0.5,cz-tl*0.5+shift)
	var tbl:=Vector3(-tw*0.5,cy+h*0.5,cz+tl*0.5+shift)
	var tbr:=Vector3(tw*0.5,cy+h*0.5,cz+tl*0.5+shift)
	var st:=SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	_st_quad(st,bfr,bfl,tfl,tfr)
	_st_quad(st,bfr,tfr,tbr,bbr)
	_st_quad(st,bbl,tbl,tfl,bfl)
	_st_quad(st,bbl,bbr,tbr,tbl)
	_st_quad(st,tfl,tbl,tbr,tfr)
	_st_quad(st,bfl,bfr,bbr,bbl)
	st.generate_normals()
	var mesh:=st.commit() as ArrayMesh
	_mesh_cache["cabin"]=mesh
	return mesh

static func _scoop_mesh() -> ArrayMesh:
	if _mesh_cache.has("scoop"):
		return _mesh_cache["scoop"]
	var bw:=0.58
	var bl:=0.82
	var tw:=0.40
	var tl:=0.56
	var h:=0.11
	var shift:=0.11
	var cy:=0.0
	var cz:=0.0
	var bfl:=Vector3(-bw*0.5,cy-h*0.5,cz-bl*0.5)
	var bfr:=Vector3(bw*0.5,cy-h*0.5,cz-bl*0.5)
	var bbl:=Vector3(-bw*0.5,cy-h*0.5,cz+bl*0.5)
	var bbr:=Vector3(bw*0.5,cy-h*0.5,cz+bl*0.5)
	var tfl:=Vector3(-tw*0.5,cy+h*0.5,cz-tl*0.5+shift)
	var tfr:=Vector3(tw*0.5,cy+h*0.5,cz-tl*0.5+shift)
	var tbl:=Vector3(-tw*0.5,cy+h*0.5,cz+tl*0.5+shift)
	var tbr:=Vector3(tw*0.5,cy+h*0.5,cz+tl*0.5+shift)
	var st:=SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	_st_quad(st,bfr,bfl,tfl,tfr)
	_st_quad(st,bfr,tfr,tbr,bbr)
	_st_quad(st,bbl,tbl,tfl,bfl)
	_st_quad(st,bbl,bbr,tbr,tbl)
	_st_quad(st,tfl,tbl,tbr,tfr)
	_st_quad(st,bfl,bfr,bbr,bbl)
	st.generate_normals()
	var mesh:=st.commit() as ArrayMesh
	_mesh_cache["scoop"]=mesh
	return mesh

static func _glass_material() -> StandardMaterial3D:
	if _glass_mat==null:
		_glass_mat=StandardMaterial3D.new()
		_glass_mat.shading_mode=BaseMaterial3D.SHADING_MODE_UNSHADED
		_glass_mat.albedo_color=Color("#18202d")
		_glass_mat.cull_mode=BaseMaterial3D.CULL_BACK
		_glass_mat.next_pass=_ink()
	return _glass_mat

static func _detail_material(color: Color, double_sided: bool=false) -> StandardMaterial3D:
	var key: String="%s|%s" % [str(color),str(double_sided)]
	if not _mat_cache.has(key):
		var m:=StandardMaterial3D.new()
		m.shading_mode=BaseMaterial3D.SHADING_MODE_UNSHADED
		m.albedo_color=color
		if double_sided:
			m.cull_mode=BaseMaterial3D.CULL_DISABLED
		_mat_cache[key]=m
	return _mat_cache[key]

func _make_paint_material() -> ShaderMaterial:
	var m:=ShaderMaterial.new()
	m.shader=PaintShader
	m.set_shader_parameter("paint",Appearance.COLORS[0])
	m.next_pass=_ink()
	return m

func ensure_built() -> void:
	if _built:
		return
	_built=true
	_body_mat=_make_paint_material()
	_roof_mat=_make_paint_material()
	_build_car()
	apply_paint(0)

func apply_paint(index: int) -> void:
	ensure_built()
	index=clampi(index,0,Appearance.COLORS.size()-1)
	var color: Color=Appearance.COLORS[index]
	_body_mat.set_shader_parameter("paint",color)
	_roof_mat.set_shader_parameter("paint",color.lightened(0.28))

func _ready() -> void:
	ensure_built()

func _paint_box(size: Vector3, pos: Vector3, mat: ShaderMaterial, rot: Vector3=Vector3.ZERO) -> MeshInstance3D:
	var m:=MeshInstance3D.new()
	m.mesh=_box_mesh(size)
	m.material_override=mat
	m.position=pos
	m.rotation=rot
	add_child(m)
	return m

func _paint_mesh(mesh: Mesh, pos: Vector3, mat: Material) -> MeshInstance3D:
	var m:=MeshInstance3D.new()
	m.mesh=mesh
	m.material_override=mat
	m.position=pos
	add_child(m)
	return m

func _trim_box(size: Vector3, pos: Vector3, tint: Color, outline: float=0.022, rot: Vector3=Vector3.ZERO) -> MeshInstance3D:
	var m:=MeshInstance3D.new()
	m.mesh=_box_mesh(size)
	m.material_override=_shared().toon_material(tint,outline)
	m.position=pos
	m.rotation=rot
	add_child(m)
	return m

func _trim_cyl(top: float, bottom: float, height: float, pos: Vector3, tint: Color, outline: float=0.022, rot: Vector3=Vector3.ZERO, segments: int=12) -> MeshInstance3D:
	var m:=MeshInstance3D.new()
	m.mesh=_cyl_mesh(top,bottom,height,segments)
	m.material_override=_shared().toon_material(tint,outline)
	m.position=pos
	m.rotation=rot
	add_child(m)
	return m

func _decal_quad(points: Array, color: Color) -> void:
	var st:=SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	for i in range(1,points.size()-1):
		_st_tri(st,points[0],points[i],points[i+1])
	st.generate_normals()
	var m:=MeshInstance3D.new()
	m.mesh=st.commit()
	m.material_override=_detail_material(color,true)
	m.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	add_child(m)

func _rear_glass_point(x: float, t: float) -> Vector3:
	var p:=Vector3(x,0.85+0.57*t,1.126-0.4*t)
	return p+Vector3(0,0.4,0.57).normalized()*0.012

func _build_car() -> void:
	var bumper:=Color("#1c2332")
	var rear_panel:=Color("#111722")
	var tail:=Color("#ff4c5d")
	var tail_hot:=Color("#ffc0b6")
	var headlight:=Color("#fff0bd")
	var tire:=Color("#0a0d13")
	var hub:=Color("#9ba8bf")
	var chrome:=Color("#a8b4c8")
	var cyan:=Color("#45f4e6")
	# Core body tub, hood, rear deck and ducktail lip (painted).
	_paint_box(Vector3(2.02,0.42,4.14),Vector3(0,0.63,-0.03),_body_mat)
	_paint_box(Vector3(1.90,0.10,1.00),Vector3(0,0.885,-1.55),_body_mat)
	_paint_box(Vector3(1.92,0.15,1.10),Vector3(0,0.915,1.44),_body_mat)
	_paint_box(Vector3(1.86,0.06,0.20),Vector3(0,1.015,1.92),_roof_mat)
	# Underbody block.
	_trim_box(Vector3(1.66,0.14,3.40),Vector3(0,0.34,0.02),rear_panel,0.02)
	# Side sills, skirts and cyan accent line.
	for side in [-1.0,1.0]:
		_trim_box(Vector3(0.08,0.14,2.35),Vector3(side*1.00,0.43,0.0),bumper,0.024)
		_trim_box(Vector3(0.035,0.045,1.72),Vector3(side*1.035,0.37,0.0),cyan,0.012)
		# Fender flares over both wheels.
		for wheel_z in [-1.32,1.32]:
			_paint_box(Vector3(0.13,0.18,0.94),Vector3(side*1.02,0.64,wheel_z),_body_mat)
		# Door seam, handle and side intake slats.
		_trim_box(Vector3(0.014,0.32,0.025),Vector3(side*1.012,0.65,-0.18),rear_panel,0.008)
		_trim_box(Vector3(0.014,0.32,0.025),Vector3(side*1.012,0.65,0.78),rear_panel,0.008)
		_trim_box(Vector3(0.045,0.035,0.24),Vector3(side*1.03,0.78,0.16),chrome,0.016)
		for i in range(3):
			_trim_box(Vector3(0.016,0.19,0.055),Vector3(side*1.016,0.66,0.98+float(i)*0.10),rear_panel,0.01)
		# Roof C-pillars and mirrors (painted).
		_paint_box(Vector3(0.17,0.56,0.11),Vector3(side*0.80,1.20,0.88),_roof_mat,Vector3(-0.63,0,0))
		_paint_box(Vector3(0.15,0.09,0.24),Vector3(side*1.06,0.99,-0.62),_body_mat)
		_trim_box(Vector3(0.025,0.065,0.10),Vector3(side*1.09,0.99,-0.49),_glass_material().albedo_color,0.012)
	# Cabin greenhouse + roof cap.
	_paint_mesh(_cabin_mesh(),Vector3.ZERO,_glass_material())
	_paint_box(Vector3(1.50,0.09,1.20),Vector3(0,1.455,0.15),_roof_mat)
	# Roof fin / shark antenna.
	_paint_box(Vector3(0.10,0.10,0.34),Vector3(0,1.50,0.72),_roof_mat,Vector3(0.22,0,0))
	# Hood scoop with dark intake, and hood/trunk panel seams.
	_paint_mesh(_scoop_mesh(),Vector3(0,0.955,-1.18),_body_mat)
	_trim_box(Vector3(0.42,0.075,0.07),Vector3(0,0.972,-1.53),rear_panel,0.016)
	for side in [-1.0,1.0]:
		_trim_box(Vector3(0.022,0.018,0.82),Vector3(side*0.81,0.942,-1.55),rear_panel,0.008)
		_trim_box(Vector3(0.022,0.018,0.86),Vector3(side*0.83,0.995,1.44),rear_panel,0.008)
		_trim_box(Vector3(0.10,0.018,0.72),Vector3(side*0.58,0.941,-1.40),rear_panel,0.008)
	# Front bumper, splitter, grille, headlights and indicators.
	_trim_box(Vector3(2.00,0.20,0.24),Vector3(0,0.46,-2.09),bumper,0.026)
	_trim_box(Vector3(1.86,0.06,0.36),Vector3(0,0.305,-2.02),bumper,0.022)
	_trim_box(Vector3(1.50,0.028,0.06),Vector3(0,0.333,-2.20),cyan,0.01)
	_trim_box(Vector3(1.12,0.15,0.055),Vector3(0,0.535,-2.212),rear_panel,0.02)
	for i in range(3):
		_trim_box(Vector3(0.88,0.022,0.03),Vector3(0,0.49+float(i)*0.045,-2.243),chrome,0.006)
	for side in [-1.0,1.0]:
		_trim_box(Vector3(0.46,0.11,0.055),Vector3(side*0.62,0.80,-2.12),headlight,0.018)
		_trim_box(Vector3(0.18,0.045,0.03),Vector3(side*0.62,0.82,-2.152),Color("#fffbe0"),0.006)
		_trim_box(Vector3(0.10,0.075,0.055),Vector3(side*0.91,0.67,-2.10),Color("#ffb347"),0.016)
	# Rear panel, tail lights, plate, bumper and diffuser.
	_trim_box(Vector3(1.84,0.24,0.05),Vector3(0,0.78,2.048),rear_panel,0.02)
	for side in [-1.0,1.0]:
		_trim_box(Vector3(0.54,0.16,0.06),Vector3(side*0.62,0.79,2.09),tail,0.018)
		_trim_box(Vector3(0.36,0.045,0.025),Vector3(side*0.62,0.805,2.123),tail_hot,0.006)
	_trim_box(Vector3(2.08,0.22,0.30),Vector3(0,0.455,2.04),bumper,0.026)
	_trim_box(Vector3(0.74,0.20,0.04),Vector3(0,0.455,2.196),rear_panel,0.016)
	var plate:=MeshInstance3D.new()
	var plate_mesh:=QuadMesh.new()
	plate_mesh.size=Vector2(0.64,0.17)
	plate.mesh=plate_mesh
	var plate_mat:=StandardMaterial3D.new()
	plate_mat.shading_mode=BaseMaterial3D.SHADING_MODE_UNSHADED
	plate_mat.albedo_texture=PlateTex
	plate_mat.texture_filter=BaseMaterial3D.TEXTURE_FILTER_LINEAR_WITH_MIPMAPS
	plate_mat.cull_mode=BaseMaterial3D.CULL_DISABLED
	plate.material_override=plate_mat
	plate.position=Vector3(0,0.455,2.224)
	add_child(plate)
	for i in range(4):
		_trim_box(Vector3(0.06,0.14,0.20),Vector3(-0.54+float(i)*0.36,0.30,2.13),bumper,0.016)
	_trim_box(Vector3(1.25,0.03,0.04),Vector3(0,0.325,2.195),cyan,0.01)
	# Chrome exhaust tips at the rear (aligned with the Exhaust markers).
	for side in [-1.0,1.0]:
		_trim_cyl(0.068,0.068,0.34,Vector3(side*0.53,0.27,2.12),chrome,0.018,Vector3(PI*0.5,0,0),10)
		_trim_cyl(0.05,0.05,0.03,Vector3(side*0.53,0.27,2.293),Color("#0a0a0f"),0.0,Vector3(PI*0.5,0,0),10)
	# Rear-glass comic slashes and upper/lower ink bars (ported from the web coupe).
	for t in [0.07,0.86]:
		_decal_quad([
			_rear_glass_point(-0.69,t),_rear_glass_point(0.69,t),
			_rear_glass_point(0.69,t+0.045),_rear_glass_point(-0.69,t+0.045),
		],Color("#0a0a0f"))
	for x in [-0.64,0.14]:
		_decal_quad([
			_rear_glass_point(x,0.23),_rear_glass_point(x+0.045,0.23),
			_rear_glass_point(x+0.31,0.74),_rear_glass_point(x+0.27,0.74),
		],Color("#e8faff"))
		_decal_quad([
			_rear_glass_point(x+0.09,0.23),_rear_glass_point(x+0.112,0.23),
			_rear_glass_point(x+0.31,0.61),_rear_glass_point(x+0.29,0.61),
		],Color("#b6d8e4"))
	# Wheels with pivots (front-left/right named for vehicle_motion).
	_add_wheel("Wheel_FL",-0.955,-1.32,tire,hub,bumper)
	_add_wheel("Wheel_FR",0.955,-1.32,tire,hub,bumper)
	_add_wheel("Wheel_RL",-0.955,1.33,tire,hub,bumper)
	_add_wheel("Wheel_RR",0.955,1.33,tire,hub,bumper)

func _add_wheel(wheel_name: String, x: float, z: float, tire: Color, hub: Color, dark: Color) -> void:
	var pivot:=Node3D.new()
	pivot.name=wheel_name
	pivot.position=Vector3(x,0.36,z)
	add_child(pivot)
	var side:=signf(x)
	var tire_mesh:=MeshInstance3D.new()
	tire_mesh.mesh=_cyl_mesh(0.36,0.36,0.28,16)
	tire_mesh.material_override=_shared().toon_material(tire,0.026)
	tire_mesh.rotation.z=PI*0.5
	pivot.add_child(tire_mesh)
	var rim:=MeshInstance3D.new()
	rim.mesh=_cyl_mesh(0.23,0.23,0.302,12)
	rim.material_override=_shared().toon_material(hub,0.016)
	rim.rotation.z=PI*0.5
	pivot.add_child(rim)
	var inset:=MeshInstance3D.new()
	inset.mesh=_cyl_mesh(0.17,0.17,0.314,12)
	inset.material_override=_shared().toon_material(dark,0.0)
	inset.rotation.z=PI*0.5
	pivot.add_child(inset)
	for i in range(5):
		var spoke:=MeshInstance3D.new()
		spoke.mesh=_box_mesh(Vector3(0.328,0.335,0.05))
		spoke.material_override=_shared().toon_material(hub,0.0)
		spoke.rotation.x=float(i)*TAU/5.0
		pivot.add_child(spoke)
	var cap:=MeshInstance3D.new()
	cap.mesh=_cyl_mesh(0.062,0.062,0.33,10)
	cap.material_override=_shared().toon_material(Color("#ffd35c" if side>0 else "#45f4e6"),0.012)
	cap.rotation.z=PI*0.5
	pivot.add_child(cap)
