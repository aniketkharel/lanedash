extends RefCounted
## Comic cosmetics: wraps, exhaust flame colors and prebuilt hood turret attachments.
const Appearance = preload("res://src/render/models/car_appearance.gd")
const FLAME_NAMES := ["CYAN FLARE", "AMBER BURN", "INTERCEPTOR PINK"]
const FLAME_PRIMARY := [Color("#14d9ff"), Color("#ffc44d"), Color("#ff5f9e")]
const FLAME_SECONDARY := [Color("#ff4d14"), Color("#ff5f2e"), Color("#b96bff")]
const TURRET_NAMES := ["NOSE BLASTER", "TWIN PODS", "INTERCEPTOR RAIL"]

static func unlocked_flames(boss_wins: int) -> int:
	return 2 + (1 if boss_wins>=1 else 0)

static func unlocked_turrets(boss_wins: int) -> int:
	return 2 + (1 if boss_wins>=2 else 0)

static func resolved_flame(index: int, boss_wins: int) -> int:
	return clampi(index,0,unlocked_flames(boss_wins)-1)

static func resolved_turret(index: int, boss_wins: int) -> int:
	return clampi(index,0,unlocked_turrets(boss_wins)-1)

static func apply(car: Node3D, geometry, paint_index: int, flame_index: int=0, turret_index: int=0, boss_wins: int=0, include_turrets: bool=true) -> void:
	Appearance.apply(car,paint_index)
	var flame:=resolved_flame(flame_index,boss_wins)
	var primary: Color=FLAME_PRIMARY[flame]
	var secondary: Color=FLAME_SECONDARY[flame]
	for side in ["ExhaustLeft","ExhaustRight"]:
		var jet:=car.get_node_or_null(side+"/Jet") as MeshInstance3D
		if jet==null:
			continue
		var source:=jet.material_override as ShaderMaterial
		if source==null:
			continue
		var material: ShaderMaterial
		if source.has_meta("cosmetic_flame"):
			material=source
		else:
			material=source.duplicate() as ShaderMaterial
			material.set_meta("cosmetic_flame",true)
			jet.material_override=material
		material.set_shader_parameter("flame_primary",primary)
		material.set_shader_parameter("flame_secondary",secondary)
	if include_turrets and geometry!=null:
		var turret:=_ensure_turrets(car,geometry)
		var style:=resolved_turret(turret_index,boss_wins)
		for i in range(3):
			var style_node:=turret.get_node_or_null("Style%d" % i) as Node3D
			if style_node:
				style_node.visible=(i==style)

static func _ensure_turrets(car: Node3D, geometry) -> Node3D:
	var existing:=car.get_node_or_null("Cosmetics") as Node3D
	if existing:
		return existing
	var root:=Node3D.new()
	root.name="Cosmetics"
	car.add_child(root)
	var center_marker:=car.get_node_or_null("MuzzleCenter") as Node3D
	var left_marker:=car.get_node_or_null("MuzzleLeft") as Node3D
	var right_marker:=car.get_node_or_null("MuzzleRight") as Node3D
	var center: Vector3=center_marker.position if center_marker else Vector3(0,0.66,-1.15)
	var left: Vector3=left_marker.position if left_marker else center+Vector3(-0.48,0,-0.1)
	var right: Vector3=right_marker.position if right_marker else center+Vector3(0.48,0,-0.1)
	var steel:=Color("#2b3550")
	var ink_dark:=Color("#191f30")
	# Style 0: single nose blaster.
	var s0:=Node3D.new()
	s0.name="Style0"
	root.add_child(s0)
	geometry.box(s0,Vector3(0.32,0.22,0.46),center+Vector3(0,0.10,0.20),ink_dark,0.03)
	geometry.rod(s0,center+Vector3(0,0.10,-0.02),center+Vector3(0,0.14,-0.92),0.105,steel,0.03)
	geometry.cylinder(s0,0.16,0.18,0.14,center+Vector3(0,0.14,-0.94),ink_dark,0.025)
	geometry.box(s0,Vector3(0.14,0.05,0.32),center+Vector3(0,0.27,-0.25),Color("#57f6e6"))
	# Style 1: twin headlight pods.
	var s1:=Node3D.new()
	s1.name="Style1"
	root.add_child(s1)
	for marker_pos in [left,right]:
		geometry.box(s1,Vector3(0.22,0.18,0.36),marker_pos+Vector3(0,0.10,0.18),ink_dark,0.025)
		geometry.rod(s1,marker_pos+Vector3(0,0.10,0.0),marker_pos+Vector3(0,0.12,-0.72),0.085,steel,0.025)
		geometry.cylinder(s1,0.13,0.14,0.10,marker_pos+Vector3(0,0.12,-0.74),ink_dark,0.022)
		geometry.box(s1,Vector3(0.10,0.04,0.28),marker_pos+Vector3(0,0.23,-0.22),Color("#ff9ac2"))
	# Style 2: Interceptor rail cannon.
	var s2:=Node3D.new()
	s2.name="Style2"
	root.add_child(s2)
	geometry.box(s2,Vector3(0.42,0.26,0.60),center+Vector3(0,0.12,0.18),Color("#30243f"),0.035)
	geometry.rod(s2,center+Vector3(0,0.12,-0.08),center+Vector3(0,0.15,-1.18),0.12,Color("#3d2a4e"),0.035)
	geometry.box(s2,Vector3(0.08,0.14,0.95),center+Vector3(-0.17,0.13,-0.62),Color("#ffd35c"))
	geometry.box(s2,Vector3(0.08,0.14,0.95),center+Vector3(0.17,0.13,-0.62),Color("#ffd35c"))
	geometry.cylinder(s2,0.16,0.18,0.12,center+Vector3(0,0.15,-1.20),Color("#22192e"),0.025)
	return root
