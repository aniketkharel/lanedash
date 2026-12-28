extends RefCounted
const Geometry = preload("res://src/render/models/shared.gd")
const SignFont = preload("res://assets/fonts/bungee-400.woff2")
const GuideFont = preload("res://assets/fonts/chakra-petch-700.woff2")
const ChevronShader = preload("res://src/render/shaders/chevron.gdshader")
const CHUNKS = 10
const CHUNK_LEN = 40.0
const TRACK_LEN = 400.0
const WRAP_Z = 45.0
const INITIAL_Z = 20.0
const ROAD_HALF = 4.5
const RAIL_X = 4.72
const CYAN = Color("#00f5d4")
const MAGENTA = Color("#ff2a85")
const INK = Color("#0a0a0f")
const DEFAULT_GUIDES = ["MILESTONE"]
var chunks: Array[Node3D] = []
var asphalt: ShaderMaterial
var terrain_material: ShaderMaterial
var guides: Array = []
var chevron_materials: Dictionary = {}
var gantries: Array[Node3D] = []
var root: Node3D
var scene_travel: float = 0.0

func build(parent: Node3D, geometry: Geometry, gantry_guides: Array = []) -> void:
	guides = gantry_guides.duplicate() if not gantry_guides.is_empty() else DEFAULT_GUIDES.duplicate()
	root=Node3D.new()
	root.name="Road"
	parent.add_child(root)
	var terrain:=geometry.box(root,Vector3(650,0.06,690),Vector3(0,-0.18,-245),Color("#3b2748"))
	terrain_material=ShaderMaterial.new()
	terrain_material.shader=preload("res://src/render/shaders/terrain.gdshader")
	terrain.material_override=terrain_material
	terrain.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	var road:=MeshInstance3D.new()
	var surface:=PlaneMesh.new()
	surface.size=Vector2(ROAD_HALF*2.0,TRACK_LEN)
	road.mesh=surface
	road.position=Vector3(0,-0.02,-175)
	road.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	asphalt=ShaderMaterial.new()
	asphalt.shader=preload("res://src/render/shaders/asphalt.gdshader")
	road.material_override=asphalt
	root.add_child(road)
	for side in [-1,1]:
		# Inked shoulder and guardrail with one narrow cyan edge.
		geometry.box(root,Vector3(0.09,0.025,TRACK_LEN),Vector3(side*3.525,0.012,-175),Color("#737f83"))
		geometry.box(root,Vector3(0.30,0.12,TRACK_LEN),Vector3(side*5.68,-0.035,-175),Color("#41404b"),0.020)
		geometry.box(root,Vector3(0.20,0.17,TRACK_LEN),Vector3(side*RAIL_X,0.39,-175),Color("#445563"),0.025)
		geometry.box(root,Vector3(0.12,0.08,TRACK_LEN),Vector3(side*RAIL_X,0.16,-175),Color("#36454e"),0.022)
		geometry.box(root,Vector3(0.25,0.085,TRACK_LEN),Vector3(side*RAIL_X,0.48,-175),Color("#6d858c"),0.025)
		geometry.box(root,Vector3(0.055,0.045,TRACK_LEN),Vector3(side*(RAIL_X-0.135),0.48,-175),CYAN)
	chevron_materials[-1]=_chevron_material(-1)
	chevron_materials[1]=_chevron_material(1)
	scene_travel=0.0
	chunks.clear()
	for i in range(CHUNKS):
		var chunk:=Node3D.new()
		chunk.name="RoadChunk_%d" % i
		root.add_child(chunk)
		chunk.position.z=INITIAL_Z-float(i)*CHUNK_LEN
		# Five dashed lane cycles per 40 m chunk.
		for k in range(5):
			var dz:=-16.0+float(k)*8.0
			for x in [-1.175,1.175]:
				geometry.box(chunk,Vector3(0.19,0.018,2.86),Vector3(x,0.005,dz),INK)
				geometry.box(chunk,Vector3(0.13,0.02,2.8),Vector3(x,0.014,dz),Color("#bfc9cc"))
		# Bollard posts every 10 m on both shoulders.
		for k in range(4):
			var dz:=-15.0+float(k)*10.0
			_bollard(chunk,geometry,1,dz,MAGENTA if (k+i)%4==0 else CYAN)
			_bollard(chunk,geometry,-1,dz,MAGENTA if (k+i+2)%5==0 else CYAN)
		chunks.append(chunk)
	gantries.clear()
	for i in range(2):
		var gantry:=_build_gantry(root,geometry)
		gantry.position.z=-250.0*float(i+1)
		_set_gantry_text(gantry,_milestone_text(i+1))
		gantries.append(gantry)

func reset() -> void:
	scene_travel=0.0
	asphalt.set_shader_parameter("travel",0.0)
	terrain_material.set_shader_parameter("travel",0.0)
	for i in range(chunks.size()):
		chunks[i].position.z=INITIAL_Z-float(i)*CHUNK_LEN
	for i in range(gantries.size()):
		gantries[i].position.z=-250.0*float(i+1)
		_set_gantry_text(gantries[i],_milestone_text(i+1))

func advance(distance: float, _travel: float) -> void:
	scene_travel+=distance
	asphalt.set_shader_parameter("travel",scene_travel)
	terrain_material.set_shader_parameter("travel",scene_travel)
	for chunk in chunks:
		chunk.position.z+=distance
		while chunk.position.z>WRAP_Z:
			chunk.position.z-=TRACK_LEN
	for gantry in gantries:
		gantry.position.z+=distance
		while gantry.position.z>WRAP_Z:
			gantry.position.z-=500.0
			_set_gantry_text(gantry,_milestone_text(roundi((scene_travel-gantry.position.z)/250.0)))

func _milestone_text(serial: int) -> String:
	var title:=str(guides[(serial-1)%guides.size()])
	return "%s\n%d M" % [title,serial*250] if title=="MILESTONE" else title

func _chevron_material(direction: int) -> ShaderMaterial:
	var mat:=ShaderMaterial.new()
	mat.shader=ChevronShader
	mat.set_shader_parameter("direction",float(direction))
	mat.set_shader_parameter("color_a",CYAN)
	mat.set_shader_parameter("color_b",MAGENTA)
	mat.set_shader_parameter("panel_color",Color("#0e1636"))
	return mat

func _bollard(chunk: Node3D, geometry: Geometry, side: int, z: float, tint: Color) -> void:
	var x:=float(side)*4.96
	geometry.box(chunk,Vector3(0.22,0.60,0.23),Vector3(float(side)*RAIL_X,0.16,z),Color("#465761"),0.027)
	geometry.box(chunk,Vector3(0.16,1.0,0.16),Vector3(x,0.43,z),Color("#24324e"),0.03)
	geometry.box(chunk,Vector3(0.085,0.64,0.05),Vector3(x,0.59,z+0.095),tint)
	geometry.box(chunk,Vector3(0.21,0.09,0.21),Vector3(x,0.93,z),Color("#131c30"),0.025)

func _build_gantry(chunk: Node3D, geometry: Geometry) -> Node3D:
	var g:=Node3D.new()
	g.name="Gantry"
	chunk.add_child(g)
	var steel:=Color("#384752")
	var dark:=Color("#212932")
	var post_x:=6.0
	for side in [-1,1]:
		var outer_x:=float(side)*(post_x+0.35)
		var inner_x:=float(side)*(post_x-0.35)
		geometry.box(g,Vector3(0.16,7.0,0.17),Vector3(outer_x,3.34,0),steel,0.03)
		geometry.box(g,Vector3(0.16,7.0,0.17),Vector3(inner_x,3.34,0),steel,0.03)
		for k in range(5):
			var bottom:=0.22+float(k)*1.25
			var top:=bottom+1.25
			geometry.rod(g,Vector3(outer_x,bottom,0),Vector3(inner_x,top,0),0.04,dark,0.02)
			geometry.rod(g,Vector3(inner_x,bottom,0),Vector3(outer_x,top,0),0.04,dark,0.02)
		geometry.box(g,Vector3(0.54,0.42,0.54),Vector3(float(side)*post_x,0.04,0),dark,0.04)
		geometry.box(g,Vector3(0.08,2.1,0.05),Vector3(float(side)*post_x,2.1,0.17),CYAN)
		geometry.box(g,Vector3(0.055,1.0,0.05),Vector3(float(side)*post_x,4.6,0.17),MAGENTA)
	geometry.box(g,Vector3(12.7,0.18,0.24),Vector3(0,6.55,0),steel,0.04)
	geometry.box(g,Vector3(12.7,0.16,0.20),Vector3(0,6.0,0),steel,0.04)
	geometry.box(g,Vector3(12.45,0.06,0.08),Vector3(0,6.67,0.14),CYAN)
	geometry.box(g,Vector3(12.45,0.035,0.06),Vector3(0,5.91,0.14),MAGENTA)
	for k in range(-5,5):
		var x0:=float(k)*1.25
		var x1:=x0+1.25
		if posmod(k,2)==0:
			geometry.rod(g,Vector3(x0+0.06,6.09,0),Vector3(x1-0.06,6.46,0),0.045,dark,0.025)
		else:
			geometry.rod(g,Vector3(x0+0.06,6.46,0),Vector3(x1-0.06,6.09,0),0.045,dark,0.025)
	# Center milestone sign.
	var sign_y:=5.37
	geometry.box(g,Vector3(3.76,1.34,0.12),Vector3(0,sign_y,0.02),Color("#d5efec"),0.035)
	geometry.box(g,Vector3(3.52,1.10,0.08),Vector3(0,sign_y,0.10),Color("#26343e"),0.025)
	for hx in [-1.05,1.05]:
		geometry.box(g,Vector3(0.07,0.16,0.07),Vector3(hx,6.0,0.02),dark,0.02)
	var label:=_fit_label(g,"MILESTONE",Vector3(0,sign_y,0.17),3.05,0.72,Color("#fff5df"),INK,12,SignFont)
	label.name="SignLabel"
	var header:=_fit_label(g,"MILESTONE",Vector3(0,sign_y+0.27,0.18),3.05,0.26,Color("#c9d6d7"),INK,7,GuideFont)
	header.name="SignHeader"
	header.hide()
	# Neon chevron arrow panels on both sides.
	for side in [-1,1]:
		var cx:=float(side)*3.86
		geometry.box(g,Vector3(2.86,1.16,0.10),Vector3(cx,sign_y,0.03),Color("#131d40"),0.035)
		for hx in [-0.82,0.82]:
			geometry.box(g,Vector3(0.07,0.16,0.07),Vector3(cx+hx,6.0,0.02),dark,0.02)
		var quad_mesh:=QuadMesh.new()
		quad_mesh.size=Vector2(2.68,1.0)
		var screen:=MeshInstance3D.new()
		screen.name="Chevrons_%s" % ("R" if side>0 else "L")
		screen.mesh=quad_mesh
		screen.position=Vector3(cx,sign_y,0.10)
		screen.material_override=chevron_materials[side]
		screen.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		g.add_child(screen)
	return g

func _set_gantry_text(gantry: Node3D, text: String) -> void:
	var label:=gantry.get_node("SignLabel") as Label3D
	var header:=gantry.get_node("SignHeader") as Label3D
	var lines:=text.split("\n")
	if lines.size()==2 and lines[0]=="MILESTONE":
		header.show()
		header.text=lines[0]
		label.text=lines[1]
		label.position.y=5.21
		_fit_label_size(label,label.text,3.05,0.48)
	else:
		header.hide()
		label.text=text
		label.position.y=5.37
		_fit_label_size(label,label.text,3.05,0.72)

func _fit_label(parent: Node3D, text: String, pos: Vector3, max_width: float, max_height: float, color: Color, outline: Color, outline_size: int, font: Font) -> Label3D:
	var label:=Label3D.new()
	label.text=text
	label.font=font
	label.font_size=96
	label.modulate=color
	label.outline_modulate=outline
	label.outline_size=outline_size
	label.shaded=false
	label.position=pos
	parent.add_child(label)
	_fit_label_size(label,text,max_width,max_height)
	return label

func _fit_label_size(label: Label3D, text: String, max_width: float, max_height: float) -> void:
	var font:=label.font
	if font==null:
		return
	var lines:=text.split("\n")
	var widest:=0.0
	for line in lines:
		widest=maxf(widest,font.get_string_size(line,HORIZONTAL_ALIGNMENT_LEFT,-1,96).x)
	var full_height:=font.get_height(96)*float(lines.size())
	label.pixel_size=minf(max_width/maxf(widest,1.0),max_height/maxf(full_height,1.0))
