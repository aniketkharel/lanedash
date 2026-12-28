extends RefCounted
## Shared building blocks for the split-lane route-fork chunks.
const SignFont = preload("res://assets/fonts/bungee-400.woff2")
const GuideFont = preload("res://assets/fonts/chakra-petch-700.woff2")
const GlowShader = preload("res://src/render/shaders/glow.gdshader")
const CYAN = Color("#00f5d4")
const MAGENTA = Color("#ff2a85")
const CREAM = Color("#fff4dd")
const ORANGE = Color("#ffb347")
const YELLOW = Color("#ffd166")
const PANEL = Color("#0e1636")
const INK = Color("#0a0a0f")
const STEEL = Color("#465b74")
const DARK_STEEL = Color("#222d45")
static var GLOW_MATERIALS: Dictionary = {}

static func label(parent: Node3D, text: String, pos: Vector3, max_width: float, max_height: float, tint: Color, font: Font, outline_size: int=10, outline_tint: Color=INK) -> Label3D:
	var label:=Label3D.new()
	label.text=text
	label.font=font
	label.font_size=96
	label.modulate=tint
	label.outline_modulate=outline_tint
	label.outline_size=outline_size
	label.shaded=false
	label.position=pos
	parent.add_child(label)
	fit_label_size(label,text,max_width,max_height)
	return label

static func fit_label_size(label: Label3D, text: String, max_width: float, max_height: float) -> void:
	var font:=label.font
	if font==null:
		return
	var lines:=text.split("\n")
	var widest:=0.0
	for line in lines:
		widest=maxf(widest,font.get_string_size(line,HORIZONTAL_ALIGNMENT_LEFT,-1,96).x)
	var full_height:=font.get_height(96)*float(lines.size())
	label.pixel_size=minf(max_width/maxf(widest,1.0),max_height/maxf(full_height,1.0))

static func panel(parent: Node3D, geometry, size: Vector3, pos: Vector3, fill: Color, frame: Color, outline: float=0.035) -> MeshInstance3D:
	var body: MeshInstance3D=geometry.box(parent,size,pos,fill,outline)
	var z_front:=pos.z+size.z*0.5+0.012
	var bar:=0.055
	geometry.box(parent,Vector3(size.x-0.08,bar,0.04),Vector3(pos.x,pos.y+size.y*0.5-bar*0.7,z_front),frame)
	geometry.box(parent,Vector3(size.x-0.08,bar,0.04),Vector3(pos.x,pos.y-size.y*0.5+bar*0.7,z_front),frame)
	geometry.box(parent,Vector3(bar,size.y-0.10,0.04),Vector3(pos.x-size.x*0.5+bar*0.7,pos.y,z_front),frame)
	geometry.box(parent,Vector3(bar,size.y-0.10,0.04),Vector3(pos.x+size.x*0.5-bar*0.7,pos.y,z_front),frame)
	return body

static func chevron(parent: Node3D, geometry, center: Vector3, direction: int, tint: Color, scale: float=1.0) -> void:
	var sign:=float(-1 if direction<0 else 1)
	var tip:=Vector2(center.x-sign*0.20*scale,center.y)
	for wing in [-1.0,1.0]:
		var dir:=Vector2(sign*0.52,float(wing)*0.28)
		var angle:=atan2(dir.y,dir.x)
		var mid:=tip-dir*0.5*scale
		var bar: MeshInstance3D=geometry.box(parent,Vector3(0.59*scale,0.08*scale,0.06),Vector3(mid.x,mid.y,center.z),tint)
		bar.rotation.z=angle

static func floor_arrow(parent: Node3D, geometry, lane_x: float, z: float, tint: Color, length: float=2.8, y: float=0.038) -> void:
	var tip_z:=z-length*0.5
	var width:=length*0.165
	geometry.box(parent,Vector3(0.22,0.024,length*0.68),Vector3(lane_x,y,z+length*0.16),tint)
	for side in [-1.0,1.0]:
		var wing_dx:=float(side)*width
		var wing_dz:=length*0.36
		var wing_len:=sqrt(wing_dx*wing_dx+wing_dz*wing_dz)
		var bar: MeshInstance3D=geometry.box(parent,Vector3(0.20,0.024,wing_len),Vector3(lane_x+wing_dx*0.5,y,tip_z+wing_dz*0.5),tint)
		bar.rotation.y=atan2(wing_dx,wing_dz)

static func hazard_bar(parent: Node3D, geometry, size: Vector3, pos: Vector3, count: int, axis: String="z", tint_a: Color=YELLOW, tint_b: Color=INK) -> void:
	var segments:=maxi(1,count)
	for i in range(segments):
		var t:float=(float(i)+0.5)/float(segments)-0.5
		var p:=pos
		var seg:=size
		if axis=="z":
			p.z+=t*size.z
			seg.z=size.z/float(segments)
		else:
			p.x+=t*size.x
			seg.x=size.x/float(segments)
		geometry.box(parent,seg,p,tint_a if i%2==0 else tint_b)

static func glow_plane(parent: Node3D, size: Vector2, pos: Vector3, tint: Color) -> MeshInstance3D:
	var quad:=MeshInstance3D.new()
	var plane:=PlaneMesh.new()
	plane.size=size
	quad.mesh=plane
	var key:=str(tint)
	if not GLOW_MATERIALS.has(key):
		var mat:=ShaderMaterial.new()
		mat.shader=GlowShader
		mat.set_shader_parameter("tint",tint)
		GLOW_MATERIALS[key]=mat
	quad.material_override=GLOW_MATERIALS[key]
	quad.position=pos
	quad.rotation.x=-PI*0.5
	quad.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	parent.add_child(quad)
	return quad

static func glow_quad(parent: Node3D, pos: Vector3, size: float, tint: Color) -> MeshInstance3D:
	var quad:=MeshInstance3D.new()
	var mesh:=QuadMesh.new()
	mesh.size=Vector2(size,size)
	quad.mesh=mesh
	var key:=str(tint)
	if not GLOW_MATERIALS.has(key):
		var mat:=ShaderMaterial.new()
		mat.shader=GlowShader
		mat.set_shader_parameter("tint",tint)
		GLOW_MATERIALS[key]=mat
	quad.material_override=GLOW_MATERIALS[key]
	quad.position=pos
	quad.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	parent.add_child(quad)
	return quad

static func beacon(parent: Node3D, geometry, pos: Vector3, tint: Color, phase: float) -> Node3D:
	var holder:=Node3D.new()
	holder.position=pos
	holder.set_meta("phase",phase)
	parent.add_child(holder)
	geometry.box(holder,Vector3(0.21,0.21,0.21),Vector3.ZERO,tint)
	geometry.box(holder,Vector3(0.30,0.08,0.30),Vector3(0,0.14,0),DARK_STEEL,0.025)
	glow_quad(holder,Vector3(0,0,0.16),1.05,Color(tint.r,tint.g,tint.b,0.72))
	return holder

static func animate_beacons(beacons: Array, time: float) -> void:
	for node in beacons:
		if node==null or not is_instance_valid(node):
			continue
		var holder:=node as Node3D
		var phase:float=float(holder.get_meta("phase",0.0))
		var cycle:=fposmod(time*1.35+phase,1.0)
		holder.visible=cycle<0.62

static func tunnel_portal(parent: Node3D, geometry, z: float, header: String, title: String, arrow: int, beacons: Array, wing: bool=false) -> void:
	var wall_dark:=Color("#13203e")
	var pillar_color:=Color("#243a66")
	var pillar_x:=-5.04
	geometry.box(parent,Vector3(0.66,5.90,1.0),Vector3(pillar_x,2.92,z),pillar_color,0.045)
	geometry.box(parent,Vector3(0.74,0.48,1.06),Vector3(pillar_x,0.24,z),DARK_STEEL,0.03)
	hazard_bar(parent,geometry,Vector3(0.62,0.32,0.06),Vector3(pillar_x,0.28,z+0.54),5,"x")
	geometry.box(parent,Vector3(0.14,4.15,0.06),Vector3(pillar_x,2.64,z+0.53),CYAN)
	geometry.box(parent,Vector3(0.20,3.95,0.06),Vector3(pillar_x+0.20,2.64,z+0.51),Color("#122247"))
	geometry.box(parent,Vector3(0.22,1.65,0.75),Vector3(-1.36,4.86,z),wall_dark,0.035)
	geometry.box(parent,Vector3(0.07,1.42,0.06),Vector3(-1.36,4.86,z+0.405),CYAN)
	geometry.box(parent,Vector3(4.35,1.50,1.0),Vector3(-3.07,4.95,z),wall_dark,0.045)
	geometry.box(parent,Vector3(4.10,0.08,0.06),Vector3(-3.07,5.74,z+0.53),CYAN)
	geometry.box(parent,Vector3(4.10,0.06,0.06),Vector3(-3.07,4.22,z+0.53),MAGENTA)
	panel(parent,geometry,Vector3(3.55,1.16,0.10),Vector3(-3.10,4.95,z+0.56),Color("#0c1730"),CYAN,0.03)
	label(parent,header,Vector3(-3.10,5.34,z+0.64),3.05,0.20,CYAN.lightened(0.22),GuideFont,6)
	var has_arrow:=arrow!=0
	var title_x:float=-3.10-float(arrow)*0.34 if has_arrow else -3.10
	label(parent,title,Vector3(title_x,4.90,z+0.64),1.95 if has_arrow else 3.0,0.52,CREAM,SignFont,10)
	if has_arrow:
		chevron(parent,geometry,Vector3(-3.10+float(arrow)*1.24,4.90,z+0.65),arrow,CYAN.lightened(0.12),0.86)
	if wing:
		geometry.box(parent,Vector3(1.10,3.20,0.70),Vector3(-5.72,1.55,z-0.30),Color("#1b2c52"),0.04)
		geometry.box(parent,Vector3(0.86,0.08,0.06),Vector3(-5.72,2.62,z+0.07),MAGENTA)
		geometry.box(parent,Vector3(0.80,0.50,0.06),Vector3(-5.72,0.42,z+0.07),YELLOW)
		geometry.box(parent,Vector3(0.62,0.34,0.06),Vector3(-5.72,0.42,z+0.11),INK)
	beacons.append(beacon(parent,geometry,Vector3(pillar_x,6.06,z+0.30),Color("#00f5d4"),0.0))
	beacons.append(beacon(parent,geometry,Vector3(-1.36,5.90,z+0.30),Color("#ff2a85"),0.46))
