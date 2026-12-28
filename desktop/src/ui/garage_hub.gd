extends CanvasLayer
## Full-screen live 3D garage turntable backdrop for the main menu.
signal cosmetic_changed(kind: String)

const Appearance = preload("res://src/render/models/car_appearance.gd")
const CarCosmetics = preload("res://src/render/models/car_cosmetics.gd")
const SignFont = preload("res://assets/fonts/bungee-400.woff2")
const MenuTheme = preload("res://assets/ui/menu_theme.tres")
const Storage = preload("res://src/core/storage.gd")

var viewport: SubViewport
var world: Node3D
var turntable: Node3D
var car: Node3D
var geometry
var model_library: Resource
var settings
var boss_wins: int=0
var active: bool=false
var _built_3d: bool=false
var _built_ui: bool=false
var _time: float=0.0
var ui: Control
var wrap_button: Button
var flame_button: Button
var turret_button: Button
var info_label: Label

func _ready() -> void:
	visible=false
	viewport=$ViewportContainer/Viewport

func setup(shared_geometry, library: Resource, settings_data, wins: int) -> void:
	geometry=shared_geometry
	model_library=library
	settings=settings_data
	boss_wins=wins
	if not _built_3d:
		_built_3d=true
		_build_3d()
	if not _built_ui:
		_built_ui=true
		_build_ui()
	refresh_cosmetics()

func _build_3d() -> void:
	world=Node3D.new()
	world.name="GarageWorld"
	viewport.add_child(world)
	var env:=Environment.new()
	env.background_mode=Environment.BG_COLOR
	env.background_color=Color("#15132a")
	env.ambient_light_source=Environment.AMBIENT_SOURCE_COLOR
	env.ambient_light_color=Color("#9585c4")
	env.ambient_light_energy=0.85
	env.reflected_light_source=1
	var we:=WorldEnvironment.new()
	we.environment=env
	world.add_child(we)
	var key:=DirectionalLight3D.new()
	key.rotation_degrees=Vector3(-44,-34,0)
	key.light_color=Color("#ffe0c0")
	key.light_energy=1.55
	world.add_child(key)
	var fill:=DirectionalLight3D.new()
	fill.rotation_degrees=Vector3(-22,142,0)
	fill.light_color=Color("#7fe8ff")
	fill.light_energy=0.85
	world.add_child(fill)
	var rim:=DirectionalLight3D.new()
	rim.rotation_degrees=Vector3(-14,18,0)
	rim.light_color=Color("#ff5f9e")
	rim.light_energy=0.65
	world.add_child(rim)
	var camera:=Camera3D.new()
	camera.position=Vector3(4.4,2.8,8.2)
	world.add_child(camera)
	camera.look_at(Vector3(0,-0.55,0))
	camera.fov=36
	camera.current=true
	# Toon-inked garage shell and props.
	geometry.box(world,Vector3(13,5.4,0.35),Vector3(0,2.45,-4.2),Color("#23213d"),0.055)
	geometry.box(world,Vector3(13,0.35,8.5),Vector3(0,-0.16,-0.4),Color("#1c1b32"),0.05)
	geometry.box(world,Vector3(0.48,4.6,0.48),Vector3(-4.6,2.1,-2.8),Color("#302b4f"),0.045)
	geometry.box(world,Vector3(0.48,4.6,0.48),Vector3(4.6,2.1,-2.8),Color("#302b4f"),0.045)
	geometry.box(world,Vector3(10.0,0.34,0.42),Vector3(0,4.18,-2.8),Color("#342d55"),0.045)
	geometry.box(world,Vector3(8.2,0.08,0.08),Vector3(0,3.96,-2.58),Color("#57f6e6"))
	geometry.box(world,Vector3(2.4,0.10,0.08),Vector3(-3.0,2.65,-4.0),Color("#ff5f9e"))
	geometry.box(world,Vector3(2.4,0.10,0.08),Vector3(3.0,2.65,-4.0),Color("#57f6e6"))
	# Turntable platform.
	geometry.cylinder(world,3.0,3.12,0.22,Vector3(0,0.04,0),Color("#2d304d"),0.05)
	geometry.cylinder(world,2.92,2.92,0.035,Vector3(0,0.165,0),Color("#5bf5e8"))
	geometry.cylinder(world,2.78,2.86,0.065,Vector3(0,0.195,0),Color("#3b3f66"),0.035)
	for i in range(8):
		var a:=TAU*float(i)/8.0
		geometry.box(world,Vector3(0.12,0.04,0.30),Vector3(cos(a)*2.98,0.18,sin(a)*2.98),Color("#ff5f9e") if i%2==0 else Color("#57f6e6"))
	# Side cabinets and tire stacks.
	geometry.box(world,Vector3(1.7,1.5,1.1),Vector3(-4.7,0.75,-1.6),Color("#27405a"),0.045)
	geometry.box(world,Vector3(1.5,0.12,0.9),Vector3(-4.7,1.56,-1.6),Color("#3b5a7d"),0.035)
	geometry.box(world,Vector3(1.7,1.3,1.1),Vector3(4.8,0.65,-1.7),Color("#3b2b4c"),0.045)
	geometry.box(world,Vector3(1.5,0.12,0.9),Vector3(4.8,1.37,-1.7),Color("#5a406f"),0.035)
	for side in [-1,1]:
		for k in range(2):
			geometry.cylinder(world,0.56,0.56,0.30,Vector3(float(side)*3.75,0.20+float(k)*0.31,1.35),Color("#232237"),0.035)
			geometry.cylinder(world,0.30,0.30,0.32,Vector3(float(side)*3.75,0.20+float(k)*0.31,1.35),Color("#343354"))
	# Overhead lamps.
	for x in [-2.6,0.0,2.6]:
		geometry.box(world,Vector3(1.8,0.12,0.42),Vector3(x,4.02,0.4),Color("#26233f"),0.035)
		geometry.box(world,Vector3(1.5,0.05,0.26),Vector3(x,3.94,0.4),Color("#fff0c0"))
	# Wall signage.
	var title:=Label3D.new()
	title.text="GARAGE HUB"
	title.font=SignFont
	title.font_size=96
	title.pixel_size=0.0045
	title.modulate=Color("#ffd8e6")
	title.outline_modulate=Color("#0a0a0f")
	title.outline_size=14
	title.position=Vector3(0,3.2,-3.95)
	world.add_child(title)
	var sub:=Label3D.new()
	sub.text="INTERCEPTOR MOTORWORKS"
	sub.font=SignFont
	sub.font_size=42
	sub.pixel_size=0.003
	sub.modulate=Color("#9ffcf3")
	sub.outline_modulate=Color("#0a0a0f")
	sub.outline_size=10
	sub.position=Vector3(0,2.86,-3.95)
	world.add_child(sub)
	turntable=Node3D.new()
	turntable.name="Turntable"
	world.add_child(turntable)
	car=model_library.instantiate("car")
	car.position=Vector3(0,0.24,0)
	turntable.add_child(car)

func _build_ui() -> void:
	ui=Control.new()
	ui.name="HubControls"
	ui.set_anchors_preset(Control.PRESET_FULL_RECT)
	ui.anchor_right=1.0
	ui.anchor_bottom=1.0
	ui.mouse_filter=Control.MOUSE_FILTER_IGNORE
	ui.theme=MenuTheme
	add_child(ui)
	var column:=VBoxContainer.new()
	column.position=Vector2(26,190)
	column.custom_minimum_size=Vector2(248,0)
	ui.add_child(column)
	wrap_button=Button.new()
	wrap_button.custom_minimum_size=Vector2(248,42)
	wrap_button.add_theme_font_size_override("font_size",13)
	wrap_button.pressed.connect(func(): _cycle_field("paint",1))
	column.add_child(wrap_button)
	flame_button=Button.new()
	flame_button.custom_minimum_size=Vector2(248,42)
	flame_button.add_theme_font_size_override("font_size",13)
	flame_button.pressed.connect(func(): _cycle_field("exhaust_color",1))
	column.add_child(flame_button)
	turret_button=Button.new()
	turret_button.custom_minimum_size=Vector2(248,42)
	turret_button.add_theme_font_size_override("font_size",13)
	turret_button.pressed.connect(func(): _cycle_field("turret_style",1))
	column.add_child(turret_button)
	info_label=Label.new()
	info_label.theme_type_variation=&"CaptionLabel"
	info_label.add_theme_font_size_override("font_size",11)
	info_label.modulate=Color(0.78,0.88,0.96,0.9)
	info_label.autowrap_mode=TextServer.AUTOWRAP_WORD_SMART
	info_label.custom_minimum_size=Vector2(248,0)
	column.add_child(info_label)

func _cycle_field(field: String, direction: int) -> void:
	if settings==null:
		return
	match field:
		"paint":
			settings.paint=posmod(int(settings.paint)+direction,Appearance.NAMES.size())
		"exhaust_color":
			var flames:=CarCosmetics.unlocked_flames(boss_wins)
			settings.exhaust_color=posmod(int(settings.exhaust_color)+direction,flames)
		"turret_style":
			var turrets:=CarCosmetics.unlocked_turrets(boss_wins)
			settings.turret_style=posmod(int(settings.turret_style)+direction,turrets)
	settings.save_settings()
	refresh_cosmetics()
	cosmetic_changed.emit(field)

func refresh_cosmetics() -> void:
	if settings==null or car==null:
		return
	CarCosmetics.apply(car,geometry,int(settings.paint),int(settings.exhaust_color),int(settings.turret_style),boss_wins)
	var paint_idx:=clampi(int(settings.paint),0,Appearance.NAMES.size()-1)
	var flame_idx:=CarCosmetics.resolved_flame(int(settings.exhaust_color),boss_wins)
	var turret_idx:=CarCosmetics.resolved_turret(int(settings.turret_style),boss_wins)
	if wrap_button:
		wrap_button.text="WRAP  /  %s" % Appearance.NAMES[paint_idx].to_upper()
		flame_button.text="FLAME  /  %s" % CarCosmetics.FLAME_NAMES[flame_idx]
		turret_button.text="TURRET  /  %s" % CarCosmetics.TURRET_NAMES[turret_idx]
		info_label.text="BOSS WINS: %d   GOLD MEDALS: %d\nClick a row to cycle unlocked cosmetics." % [boss_wins,Storage.load_gold_medals()]

func set_boss_wins(wins: int) -> void:
	boss_wins=wins
	refresh_cosmetics()

func activate() -> void:
	active=true
	refresh_cosmetics()
	visible=true

func deactivate() -> void:
	active=false
	visible=false

func _process(dt: float) -> void:
	if not active or turntable==null:
		return
	_time+=dt
	turntable.rotation.y+=dt*0.42
	car.position.y=0.24+sin(_time*1.3)*0.015
