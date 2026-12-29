extends RefCounted
const Geometry = preload("res://src/render/models/shared.gd")
const RoadsideStop = preload("res://src/render/roadside_stop.gd")
const Meshes = preload("res://src/render/roadside_meshes.gd")
const BillboardScene = preload("res://scenes/environment/billboard.tscn")
const GlowShader = preload("res://src/render/shaders/glow.gdshader")
const HazardShader = preload("res://src/render/shaders/hazard.gdshader")
const FenceShader = preload("res://src/render/shaders/fence.gdshader")
const CHUNKS=10
const CHUNK_LEN=40.0
const TRACK_LEN=400.0
const WRAP_Z=45.0
const INITIAL_Z=20.0
const GROUND_Y=-0.15
const CYAN=Color("#00f5d4")
const MAGENTA=Color("#ff2a85")
const INK=Color("#0a0a0f")
const DEFAULT_BILLBOARDS=["COIN RUSH","X5 MULTIPLIER","SCATTERSHIFT"]

var chunks: Array[Node3D]=[]
var data: Array[Dictionary]=[]
var rng := RandomNumberGenerator.new()
var billboards: Array=[]
var lamp_pool_material: ShaderMaterial
var lamp_pool_mesh := PlaneMesh.new()
var palm_shadow_mesh := PlaneMesh.new()
var shadow_material: ShaderMaterial
var palm_meshes: Array[ArrayMesh]=[]
var palm_material: ShaderMaterial
var tuft_meshes: Array[ArrayMesh]=[]
var tuft_material: StandardMaterial3D
var rock_mesh: ArrayMesh
var rock_material: ShaderMaterial
var outcrop_meshes: Array[ArrayMesh]=[]
var lamp_arcs: Array[ArrayMesh]=[]
var wire_mesh: ArrayMesh
var wire_material: StandardMaterial3D
var halo_quad := QuadMesh.new()
var halo_material: ShaderMaterial
var fence_material: ShaderMaterial
var hazard_material: ShaderMaterial
var root: Node3D

func build(parent: Node3D, geometry: Geometry, billboard_texts: Array=[]) -> void:
	billboards=billboard_texts.duplicate() if not billboard_texts.is_empty() else DEFAULT_BILLBOARDS.duplicate()
	rng.seed=7731
	_prepare_assets(geometry)
	root=Node3D.new()
	root.name="Roadside"
	parent.add_child(root)
	chunks.clear()
	data.clear()
	for i in range(CHUNKS):
		var chunk:=Node3D.new()
		chunk.name="RoadsideChunk_%d" % i
		root.add_child(chunk)
		chunk.position.z=INITIAL_Z-float(i)*CHUNK_LEN
		var info: Dictionary={"slot":i,"palms":[],"tufts":[],"rocks":[],"outcrops":[],"lamps":[],"poles":[],"wires":[],"fence":null,"barricade":null,"billboard":null,"panel":null,"stop":null}
		for side in [-1,1]:
			var lamp:=Node3D.new()
			chunk.add_child(lamp)
			_streetlamp(lamp,geometry,side)
			info.lamps.append(lamp)
			var pole:=Node3D.new()
			chunk.add_child(pole)
			_utility_pole(pole,geometry,side)
			info.poles.append(pole)
			var wires:=MeshInstance3D.new()
			wires.mesh=wire_mesh
			wires.material_override=wire_material
			wires.position=Vector3(float(side)*14.0,0.0,0.0)
			wires.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
			chunk.add_child(wires)
			info.wires.append(wires)
		for side in [-1,1]:
			for slot in range(3):
				var palm:=MeshInstance3D.new()
				palm.mesh=palm_meshes[0]
				palm.material_override=palm_material
				palm.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
				chunk.add_child(palm)
				var shadow:=MeshInstance3D.new()
				shadow.mesh=palm_shadow_mesh
				shadow.material_override=shadow_material
				shadow.position=Vector3(0,0.026,1.5)
				shadow.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
				palm.add_child(shadow)
				var base_grass:=MeshInstance3D.new()
				base_grass.mesh=tuft_meshes[slot%tuft_meshes.size()]
				base_grass.material_override=tuft_material
				base_grass.position=Vector3(0.24,0.01,0.16)
				base_grass.scale=Vector3(1.45,0.80,1.45)
				base_grass.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
				palm.add_child(base_grass)
				info.palms.append({"node":palm,"side":side,"slot":slot})
			for t in range(3):
				var tuft:=MeshInstance3D.new()
				tuft.mesh=tuft_meshes[0]
				tuft.material_override=tuft_material
				tuft.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
				chunk.add_child(tuft)
				info.tufts.append({"node":tuft,"side":side})
			var rock:=MeshInstance3D.new()
			rock.mesh=rock_mesh
			rock.material_override=rock_material
			rock.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
			chunk.add_child(rock)
			info.rocks.append({"node":rock,"side":side})
			var outcrop:=MeshInstance3D.new()
			outcrop.mesh=outcrop_meshes[(i+(0 if side==-1 else 1))%outcrop_meshes.size()]
			outcrop.material_override=rock_material
			outcrop.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
			chunk.add_child(outcrop)
			info.outcrops.append(outcrop)
		var fence:=_build_fence(geometry)
		chunk.add_child(fence)
		info.fence=fence
		var barricade:=_build_barricade(geometry)
		chunk.add_child(barricade)
		info.barricade=barricade
		var bb:=_build_billboard_rig(geometry)
		chunk.add_child(bb.rig)
		info.billboard=bb.rig
		info.panel=bb.panel
		bb.panel.set("headline",str(billboards[i%billboards.size()]))
		bb.panel.set("palette",i%3)
		bb.panel.set("brightness",0.82)
		var stop:=RoadsideStop.build(geometry,i%3)
		chunk.add_child(stop)
		info.stop=stop
		chunks.append(chunk)
		data.append(info)
		_reroll(i)

func reset() -> void:
	rng.seed=7731
	for i in range(chunks.size()):
		chunks[i].position.z=INITIAL_Z-float(i)*CHUNK_LEN
		data[i].slot=i
		_reroll(i)

func advance(distance: float) -> void:
	for i in range(chunks.size()):
		var chunk:=chunks[i]
		chunk.position.z+=distance
		while chunk.position.z>WRAP_Z:
			chunk.position.z-=TRACK_LEN
			data[i].slot+=CHUNKS
			_reroll(i)

func _reroll(index: int) -> void:
	var info: Dictionary=data[index]
	var world_slot: int=info.slot
	# Sections alternate between open desert, palm groves and a service district.
	var section:=posmod(floori(float(world_slot)/5.0),3)
	var feature_side: int=-1 if posmod(world_slot,4)<2 else 1
	for j in range(2):
		var side: int=-1 if j==0 else 1
		info.lamps[j].visible=side==feature_side or posmod(world_slot,5)==1
		info.poles[j].visible=_utility_active(world_slot,side)
		info.wires[j].visible=info.poles[j].visible and _utility_active(world_slot-1,side)
	# Palms: re-use cached meshes, randomize offsets, facing and scale.
	for palm_info in info.palms:
		var palm: MeshInstance3D=palm_info.node
		var side: int=palm_info.side
		var slot: int=palm_info.slot
		palm.mesh=palm_meshes[rng.randi()%palm_meshes.size()]
		var chance:=0.40 if section==0 else 0.70 if section==1 else 0.36
		palm.visible=rng.randf()<chance*(1.0 if slot==0 else 0.72 if slot==1 else 0.45)
		if slot==0 and (world_slot%2==0 or side==feature_side):
			palm.visible=true
		if slot==0:
			var z:=rng.randf_range(-15.0,-6.0) if side==feature_side else rng.randf_range(7.0,15.0)
			palm.position=Vector3(float(side)*rng.randf_range(8.9,11.6),GROUND_Y,z)
			palm.scale=Vector3.ONE*rng.randf_range(0.85,1.12)
		elif slot==1:
			var z:=rng.randf_range(-19.0,-8.5) if rng.randf()<0.5 else rng.randf_range(2.0,19.0)
			palm.position=Vector3(float(side)*rng.randf_range(15.6,20.0),GROUND_Y,z)
			palm.scale=Vector3.ONE*rng.randf_range(0.68,0.94)
		else:
			palm.position=Vector3(float(side)*rng.randf_range(21.0,28.0),GROUND_Y,rng.randf_range(-19.0,19.0))
			palm.scale=Vector3.ONE*rng.randf_range(0.58,0.80)
		palm.rotation.y=rng.randf_range(0.0,TAU)
	# Sparse desert grass and rocks.
	for tuft_info in info.tufts:
		var tuft: MeshInstance3D=tuft_info.node
		var tside: int=tuft_info.side
		tuft.mesh=tuft_meshes[rng.randi()%tuft_meshes.size()]
		tuft.position=Vector3(float(tside)*rng.randf_range(9.25,12.4),GROUND_Y+0.01,rng.randf_range(-18.0,18.0))
		tuft.scale=Vector3.ONE*rng.randf_range(0.85,1.5)
		tuft.rotation.y=rng.randf_range(0.0,TAU)
		tuft.visible=rng.randf()<0.82
	for rock_info in info.rocks:
		var rock: MeshInstance3D=rock_info.node
		var rside: int=rock_info.side
		rock.position=Vector3(float(rside)*rng.randf_range(10.0,17.0),GROUND_Y,rng.randf_range(-18.0,18.0))
		rock.scale=Vector3.ONE*rng.randf_range(0.45,0.95)
		rock.rotation.y=rng.randf_range(0.0,TAU)
		rock.visible=rng.randf()<0.70
	for j in range(2):
		var outcrop: MeshInstance3D=info.outcrops[j]
		var side: int=-1 if j==0 else 1
		outcrop.visible=(section!=2 and rng.randf()<0.68) or rng.randf()<0.20
		outcrop.position=Vector3(float(side)*rng.randf_range(35.0,56.0),GROUND_Y,rng.randf_range(-13.0,13.0))
		outcrop.scale=Vector3(rng.randf_range(0.62,1.22),rng.randf_range(0.55,1.05),rng.randf_range(0.9,1.3))
		outcrop.rotation.y=rng.randf_range(-0.8,0.8)
	# Chain-link fence segment.
	var fence: Node3D=info.fence
	fence.visible=section==2 or rng.randf()<0.11
	var fence_side:=1 if rng.randf()<0.5 else -1
	fence.position=Vector3(float(fence_side)*8.6,GROUND_Y,rng.randf_range(-15.0,9.0))
	fence.rotation.y=PI*0.5
	# Striped hazard barricade outside the rail.
	var barricade: Node3D=info.barricade
	barricade.visible=rng.randf()<0.23
	var bar_side: int=-fence_side if rng.randf()<0.55 else fence_side
	barricade.position=Vector3(float(bar_side)*6.55,GROUND_Y,rng.randf_range(-15.0,12.0))
	barricade.rotation.y=-float(bar_side)*0.32+rng.randf_range(-0.08,0.08)
	# Billboard and low storefronts occupy different stretches of the route.
	var rig: Node3D=info.billboard
	var stop: Node3D=info.stop
	rig.visible=posmod(world_slot,4)==2
	rig.position=Vector3(float(feature_side)*12.8,GROUND_Y,-5.0)
	rig.rotation.y=-float(feature_side)*0.38
	stop.visible=(section==2 and posmod(world_slot,2)==0) or posmod(world_slot,9)==3
	stop.position=Vector3(float(-feature_side)*15.5,GROUND_Y,-7.0)
	stop.rotation.y=float(feature_side)*0.55
	if stop.visible:
		for palm_info in info.palms:
			if palm_info.side==-feature_side and palm_info.slot!=0:
				palm_info.node.visible=false

func _utility_active(slot: int, side: int) -> bool:
	# Connected lines occur only in selected runs, with clear breaks between them.
	var phase:=posmod(slot,15)
	return (phase>=5 and phase<=8 and side==1) or (phase>=10 and phase<=13 and side==-1)

func apply_theme(theme: Dictionary) -> void:
	var lamp_boost: float=float(theme.get("lamp_boost",1.0))
	var shadow_alpha: float=float(theme.get("shadow_alpha",0.76))
	var billboard_boost: float=float(theme.get("billboard_boost",1.0))
	if halo_material:
		halo_material.set_shader_parameter("tint",Color(1.0,0.84,0.60,clampf(0.46*lamp_boost,0.0,1.0)))
	if lamp_pool_material:
		lamp_pool_material.set_shader_parameter("tint",Color(0.86,0.63,0.39,clampf(0.19*lamp_boost,0.0,1.0)))
	if shadow_material:
		shadow_material.set_shader_parameter("tint",Color(0.01,0.01,0.02,clampf(shadow_alpha,0.0,1.0)))
	if tuft_material:
		var tone: Color=theme.get("scenery_tint",Color.WHITE)
		tuft_material.albedo_color=Color(clampf(tone.r,0.0,1.0),clampf(tone.g,0.0,1.0),clampf(tone.b,0.0,1.0),1.0)
	for info in data:
		var panel: Variant=info.get("panel")
		if panel!=null:
			panel.set("theme_boost",billboard_boost)

func _prepare_assets(geometry: Geometry) -> void:
	palm_meshes.clear()
	for i in range(3):
		palm_meshes.append(Meshes.make_palm_mesh(31+i*17,8.0+float(i)*0.6,4.05+float(i)*0.26,(-0.85 if i==0 else 0.70 if i==1 else 0.20)))
	palm_material=geometry.toon_material(Color.WHITE,0.025,true)
	tuft_meshes.clear()
	for i in range(3):
		tuft_meshes.append(Meshes.make_tuft_mesh(101+i*23))
	tuft_material=StandardMaterial3D.new()
	tuft_material.shading_mode=BaseMaterial3D.SHADING_MODE_UNSHADED
	tuft_material.cull_mode=BaseMaterial3D.CULL_DISABLED
	tuft_material.vertex_color_use_as_albedo=true
	rock_mesh=Meshes.make_rock_mesh(57)
	outcrop_meshes.clear()
	for i in range(3):
		outcrop_meshes.append(Meshes.make_outcrop_mesh(129+i*41))
	lamp_arcs=[Meshes.make_lamp_arc(-1),Meshes.make_lamp_arc(1)]
	rock_material=geometry.toon_material(Color.WHITE,0.045,true)
	wire_mesh=Meshes.make_wire_mesh()
	wire_material=StandardMaterial3D.new()
	wire_material.shading_mode=BaseMaterial3D.SHADING_MODE_UNSHADED
	wire_material.cull_mode=BaseMaterial3D.CULL_DISABLED
	wire_material.albedo_color=INK
	halo_material=ShaderMaterial.new()
	halo_material.shader=GlowShader
	halo_material.set_shader_parameter("tint",Color(1.0,0.84,0.60,0.46))
	halo_quad.size=Vector2(1.8,1.8)
	lamp_pool_mesh.size=Vector2(8.5,11.0)
	palm_shadow_mesh.size=Vector2(3.3,6.6)
	shadow_material=ShaderMaterial.new()
	shadow_material.shader=GlowShader
	shadow_material.set_shader_parameter("tint",Color(0.01,0.01,0.02,0.76))
	lamp_pool_material=ShaderMaterial.new()
	lamp_pool_material.shader=GlowShader
	lamp_pool_material.set_shader_parameter("tint",Color(0.86,0.63,0.39,0.19))
	fence_material=ShaderMaterial.new()
	fence_material.shader=FenceShader
	fence_material.set_shader_parameter("line_color",INK)
	fence_material.set_shader_parameter("density",8.5)
	hazard_material=ShaderMaterial.new()
	hazard_material.shader=HazardShader

func _streetlamp(chunk: Node3D, geometry: Geometry, side: int) -> void:
	var pole_x:=float(side)*6.9
	var steel:=Color("#475760")
	var dark:=Color("#27343d")
	geometry.cylinder(chunk,0.30,0.40,0.48,Vector3(pole_x,GROUND_Y+0.24,0),dark,0.035)
	var pole_top:=GROUND_Y+5.15
	geometry.cylinder(chunk,0.11,0.16,4.80,Vector3(pole_x,GROUND_Y+0.48+2.4,0),steel,0.04)
	geometry.cylinder(chunk,0.17,0.17,0.14,Vector3(pole_x,GROUND_Y+1.15,0),Color("#41527a"),0.025)
	var arm:=MeshInstance3D.new()
	arm.mesh=lamp_arcs[0 if side==-1 else 1]
	arm.material_override=geometry.toon_material(steel,0.026)
	arm.position=Vector3(pole_x,pole_top,0)
	chunk.add_child(arm)
	var tip:=Vector3(pole_x-float(side)*1.8*(1.0-cos(1.38)),pole_top+1.8*sin(1.38),0)
	var housing:=geometry.cylinder(chunk,0.34,0.38,0.15,Vector3(tip.x,tip.y-0.06,0),dark,0.028)
	housing.scale=Vector3(1.45,1.0,0.82)
	var lens:=geometry.cylinder(chunk,0.28,0.28,0.05,Vector3(tip.x,tip.y-0.15,0),Color("#f0d7a8"))
	lens.scale=Vector3(1.45,1.0,0.82)
	var halo:=MeshInstance3D.new()
	halo.mesh=halo_quad
	halo.material_override=halo_material
	halo.position=Vector3(tip.x,tip.y-0.20,0.30)
	halo.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	chunk.add_child(halo)
	var pool:=MeshInstance3D.new()
	pool.mesh=lamp_pool_mesh
	pool.material_override=lamp_pool_material
	pool.position=Vector3(float(side)*4.25,0.022,0)
	pool.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	chunk.add_child(pool)

func _utility_pole(chunk: Node3D, geometry: Geometry, side: int) -> void:
	var pole:=Node3D.new()
	pole.position=Vector3(float(side)*14.0,0.0,10.0)
	chunk.add_child(pole)
	var wood:=Color("#57483e")
	var wood_dark:=Color("#3e3434")
	geometry.cylinder(pole,0.16,0.26,7.15,Vector3(0,GROUND_Y+3.575,0),wood,0.038)
	geometry.box(pole,Vector3(2.85,0.17,0.17),Vector3(0,6.25,0),wood,0.032)
	geometry.box(pole,Vector3(2.35,0.15,0.15),Vector3(0,5.65,0),wood_dark,0.03)
	geometry.rod(pole,Vector3(-0.95,6.17,0),Vector3(0,5.8,0),0.05,wood_dark,0.02)
	geometry.rod(pole,Vector3(0.95,6.17,0),Vector3(0,5.8,0),0.05,wood_dark,0.02)
	for ix in [-1.12,1.12]:
		geometry.box(pole,Vector3(0.13,0.24,0.13),Vector3(ix,6.45,0),Color("#a9c4d6"),0.025)
	for ix in [-0.85,0.85]:
		geometry.box(pole,Vector3(0.12,0.22,0.12),Vector3(ix,5.85,0),Color("#a9c4d6"),0.025)

func _build_fence(geometry: Geometry) -> Node3D:
	var rig:=Node3D.new()
	rig.name="FenceRig"
	var steel:=Color("#4a4763")
	for ix in [-2.5,2.5]:
		geometry.box(rig,Vector3(0.12,1.95,0.12),Vector3(ix,0.95,0),steel,0.03)
		geometry.box(rig,Vector3(0.24,0.10,0.24),Vector3(ix,0.03,0),Color("#2d2a45"),0.02)
	geometry.box(rig,Vector3(5.1,0.08,0.08),Vector3(0,1.78,0),steel,0.025)
	geometry.box(rig,Vector3(5.1,0.06,0.06),Vector3(0,0.10,0),steel,0.025)
	var quad:=QuadMesh.new()
	quad.size=Vector2(4.9,1.64)
	var mesh:=MeshInstance3D.new()
	mesh.mesh=quad
	mesh.position=Vector3(0,0.94,0)
	mesh.material_override=fence_material
	mesh.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	rig.add_child(mesh)
	return rig

func _build_barricade(geometry: Geometry) -> Node3D:
	var rig:=Node3D.new()
	rig.name="BarricadeRig"
	var steel:=Color("#323a55")
	for ix in [-0.72,0.72]:
		geometry.box(rig,Vector3(0.14,1.15,0.14),Vector3(ix,0.56,0.12),steel,0.03)
		geometry.box(rig,Vector3(0.14,1.15,0.14),Vector3(ix,0.56,-0.12),steel,0.03)
		geometry.box(rig,Vector3(0.34,0.08,0.62),Vector3(ix,0.04,0),Color("#1d2438"),0.025)
	geometry.box(rig,Vector3(1.80,0.64,0.10),Vector3(0,0.95,0),Color("#1b2238"),0.035)
	var quad:=QuadMesh.new()
	quad.size=Vector2(1.64,0.50)
	var mesh:=MeshInstance3D.new()
	mesh.mesh=quad
	mesh.position=Vector3(0,0.95,0.12)
	mesh.material_override=hazard_material
	mesh.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	rig.add_child(mesh)
	for ix in [-0.58,0.58]:
		geometry.cylinder(rig,0.10,0.10,0.09,Vector3(ix,1.31,0),Color("#ffbe3d"))
		geometry.cylinder(rig,0.16,0.16,0.04,Vector3(ix,1.36,0),Color("#1e2438"),0.02)
	return rig

func _build_billboard_rig(geometry: Geometry) -> Dictionary:
	var rig:=Node3D.new()
	rig.name="BillboardRig"
	var steel:=Color("#3a3554")
	for ix in [-1.65,1.65]:
		geometry.box(rig,Vector3(0.20,5.7,0.20),Vector3(ix,2.85,-0.10),steel,0.035)
		geometry.box(rig,Vector3(0.46,0.30,0.46),Vector3(ix,0.15,-0.10),Color("#25213c"),0.03)
		geometry.rod(rig,Vector3(ix,3.2,-0.05),Vector3(ix*0.60,4.45,-0.05),0.06,steel,0.025)
	geometry.box(rig,Vector3(4.2,0.16,0.16),Vector3(0,4.45,-0.12),steel,0.03)
	geometry.box(rig,Vector3(4.2,0.14,0.16),Vector3(0,3.25,-0.12),steel,0.03)
	var panel:=BillboardScene.instantiate() as Node3D
	panel.name="Panel"
	panel.position=Vector3(0,4.78,0.05)
	panel.scale=Vector3.ONE*0.84
	panel.set("brightness",1.0)
	rig.add_child(panel)
	return {"rig":rig,"panel":panel}
