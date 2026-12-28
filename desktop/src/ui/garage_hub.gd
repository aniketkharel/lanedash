extends Node3D
## 3D comic-inked garage turntable used inside the Garage page preview.

const CarCosmetics = preload("res://src/render/models/car_cosmetics.gd")
const Storage = preload("res://src/core/storage.gd")
const SignFont = preload("res://assets/fonts/bungee-400.woff2")
var turntable: Node3D
var car: Node3D
var geometry
var model_library: Resource
var settings
var boss_wins: int=0
var _built: bool=false
var _time: float=0.0

func setup(shared_geometry, library: Resource, settings_data, wins: int) -> void:
	geometry=shared_geometry
	model_library=library
	settings=settings_data
	boss_wins=wins
	if not _built:
		_built=true
		_build_stage()
	refresh_cosmetics()

func _build_stage() -> void:
	var env:=Environment.new()
	env.background_mode=Environment.BG_COLOR
	env.background_color=Color("#15132a")
	env.ambient_light_source=Environment.AMBIENT_SOURCE_COLOR
	env.ambient_light_color=Color("#9585c4")
	env.ambient_light_energy=0.85
	env.reflected_light_source=1
	var we:=WorldEnvironment.new()
	we.environment=env
	add_child(we)
	var key:=DirectionalLight3D.new()
	key.rotation_degrees=Vector3(-44,-34,0)
	key.light_color=Color("#ffe0c0")
	key.light_energy=1.55
	add_child(key)
	var fill:=DirectionalLight3D.new()
	fill.rotation_degrees=Vector3(-22,142,0)
	fill.light_color=Color("#7fe8ff")
	fill.light_energy=0.85
	add_child(fill)
	var rim:=DirectionalLight3D.new()
	rim.rotation_degrees=Vector3(-14,18,0)
	rim.light_color=Color("#ff5f9e")
	rim.light_energy=0.65
	add_child(rim)
	var camera:=Camera3D.new()
	camera.position=Vector3(3.2,2.0,7.6)
	add_child(camera)
	camera.look_at(Vector3(0,0.55,0))
	camera.fov=32
	camera.current=true
	# Toon-inked garage shell and props (compact for the card preview).
	geometry.box(self,Vector3(13,5.4,0.35),Vector3(0,2.45,-4.2),Color("#23213d"),0.055)
	geometry.box(self,Vector3(13,0.35,8.5),Vector3(0,-0.16,-0.4),Color("#1c1b32"),0.05)
	geometry.box(self,Vector3(0.48,4.6,0.48),Vector3(-4.6,2.1,-2.8),Color("#302b4f"),0.045)
	geometry.box(self,Vector3(0.48,4.6,0.48),Vector3(4.6,2.1,-2.8),Color("#302b4f"),0.045)
	geometry.box(self,Vector3(10.0,0.34,0.42),Vector3(0,4.18,-2.8),Color("#342d55"),0.045)
	geometry.box(self,Vector3(8.2,0.08,0.08),Vector3(0,3.96,-2.58),Color("#57f6e6"))
	geometry.box(self,Vector3(2.4,0.10,0.08),Vector3(-3.0,2.65,-4.0),Color("#ff5f9e"))
	geometry.box(self,Vector3(2.4,0.10,0.08),Vector3(3.0,2.65,-4.0),Color("#57f6e6"))
	geometry.cylinder(self,3.0,3.12,0.22,Vector3(0,0.04,0),Color("#2d304d"),0.05)
	geometry.cylinder(self,2.92,2.92,0.035,Vector3(0,0.165,0),Color("#5bf5e8"))
	geometry.cylinder(self,2.78,2.86,0.065,Vector3(0,0.195,0),Color("#3b3f66"),0.035)
	for i in range(8):
		var a:=TAU*float(i)/8.0
		geometry.box(self,Vector3(0.12,0.04,0.30),Vector3(cos(a)*2.98,0.18,sin(a)*2.98),Color("#ff5f9e") if i%2==0 else Color("#57f6e6"))
	geometry.box(self,Vector3(1.7,1.5,1.1),Vector3(-4.7,0.75,-1.6),Color("#27405a"),0.045)
	geometry.box(self,Vector3(1.5,0.12,0.9),Vector3(-4.7,1.56,-1.6),Color("#3b5a7d"),0.035)
	geometry.box(self,Vector3(1.7,1.3,1.1),Vector3(4.8,0.65,-1.7),Color("#3b2b4c"),0.045)
	geometry.box(self,Vector3(1.5,0.12,0.9),Vector3(4.8,1.37,-1.7),Color("#5a406f"),0.035)
	for side in [-1,1]:
		for k in range(2):
			geometry.cylinder(self,0.56,0.56,0.30,Vector3(float(side)*3.75,0.20+float(k)*0.31,1.35),Color("#232237"),0.035)
			geometry.cylinder(self,0.30,0.30,0.32,Vector3(float(side)*3.75,0.20+float(k)*0.31,1.35),Color("#343354"))
	for x in [-2.6,0.0,2.6]:
		geometry.box(self,Vector3(1.8,0.12,0.42),Vector3(x,4.02,0.4),Color("#26233f"),0.035)
		geometry.box(self,Vector3(1.5,0.05,0.26),Vector3(x,3.94,0.4),Color("#fff0c0"))
	var title:=Label3D.new()
	title.text="GARAGE HUB"
	title.font=SignFont
	title.font_size=96
	title.pixel_size=0.0045
	title.modulate=Color("#ffd8e6")
	title.outline_modulate=Color("#0a0a0f")
	title.outline_size=14
	title.position=Vector3(0,3.2,-3.95)
	add_child(title)
	var sub:=Label3D.new()
	sub.text="INTERCEPTOR MOTORWORKS"
	sub.font=SignFont
	sub.font_size=42
	sub.pixel_size=0.003
	sub.modulate=Color("#9ffcf3")
	sub.outline_modulate=Color("#0a0a0f")
	sub.outline_size=10
	sub.position=Vector3(0,2.86,-3.95)
	add_child(sub)
	turntable=Node3D.new()
	turntable.name="Turntable"
	add_child(turntable)
	car=model_library.instantiate("car")
	car.position=Vector3(0,0.24,0)
	turntable.add_child(car)

func refresh_cosmetics() -> void:
	if settings==null or car==null:
		return
	CarCosmetics.apply(car,geometry,int(settings.paint),int(settings.exhaust_color),int(settings.turret_style),boss_wins,true,Storage.load_gold_medals())

func set_boss_wins(wins: int) -> void:
	boss_wins=wins
	refresh_cosmetics()

func _process(dt: float) -> void:
	if not is_visible_in_tree() or turntable==null:
		return
	_time+=dt
	turntable.rotation.y+=dt*0.42
	car.position.y=0.24+sin(_time*1.3)*0.015
