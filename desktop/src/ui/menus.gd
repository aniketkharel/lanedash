extends CanvasLayer
signal action_requested
signal title_requested
signal settings_changed
signal difficulty_changed(difficulty: String)
signal contract_changed(contract: String)
signal garage_view_toggled(enabled: bool)

const SettingsData = preload("res://src/core/settings.gd")
const Difficulty = preload("res://src/game/difficulty.gd")
const Contract = preload("res://src/game/contract_manager.gd")
const Appearance = preload("res://src/render/models/car_appearance.gd")
const ICON_TROPHY = preload("res://assets/ui/trophy.svg")
const ICON_PAUSE = preload("res://assets/ui/pause.svg")
const ICON_STREAK = preload("res://assets/ui/streak.svg")
const ICON_BACK = preload("res://assets/ui/back.svg")
const ICON_QUIT = preload("res://assets/ui/quit.svg")
const ICON_GARAGE = preload("res://assets/ui/garage.svg")
const ICON_PLAY = preload("res://assets/ui/play.svg")
const CarCosmetics = preload("res://src/render/models/car_cosmetics.gd")
var settings: SettingsData
var model_library: Resource
var current_page: String = "home"
var home_mode: String = "title"
var controls_parent: String = "home"
var binding: String = ""
var garage_car: Node3D
var garage_view_active: bool=false

@onready var screen: Control = $Screen
@onready var card: PanelContainer = $Screen/Card
@onready var home: VBoxContainer = $Screen/Card/Home
@onready var difficulty_button: Button = $Screen/Card/Home/PlayRow/Difficulty
@onready var contract_button: Button = $Screen/Card/Home/ContractRow/Contract
@onready var options: VBoxContainer = $Screen/Card/Settings
@onready var controls: VBoxContainer = $Screen/Card/Controls
@onready var garage: VBoxContainer = $Screen/Card/Garage
@onready var view_toggle: Button = $Screen/ViewToggle

func _ready() -> void:
	home.get_node("PlayRow/Play").pressed.connect(func(): action_requested.emit())
	difficulty_button.pressed.connect(func(): _cycle_difficulty(1))
	contract_button.pressed.connect(func(): _cycle_contract(1))
	home.get_node("Options/Garage").pressed.connect(func(): show_page("garage"))
	home.get_node("Options/Settings").pressed.connect(func(): show_page("settings"))
	home.get_node("Options/Controls").pressed.connect(func(): open_controls("home"))
	home.get_node("Exit").pressed.connect(_exit_home)
	view_toggle.pressed.connect(_toggle_garage_view)
	options.get_node("Volume").value_changed.connect(_volume)
	options.get_node("Mute").toggled.connect(func(value): settings.muted=value; changed())
	options.get_node("Shake").toggled.connect(func(value): settings.screen_shake=value; changed())
	options.get_node("Antialias").toggled.connect(func(value): settings.antialias=value; changed())
	options.get_node("Fullscreen").toggled.connect(func(value): settings.fullscreen=value; changed())
	options.get_node("Controls").pressed.connect(func(): open_controls("settings"))
	options.get_node("Back").pressed.connect(back)
	controls.get_node("Back").pressed.connect(back)
	controls.get_node("Reset").pressed.connect(_reset_keys)
	for action in settings.keys:
		controls.get_node(action.capitalize()).pressed.connect(_bind.bind(action))
	garage.get_node("Paints/Previous").pressed.connect(_paint.bind(-1))
	garage.get_node("Paints/Next").pressed.connect(_paint.bind(1))
	garage.get_node("Back").pressed.connect(back)
	_build_garage()
	refresh_settings()

func _build_garage() -> void:
	var viewport: SubViewport = garage.get_node("Preview/Viewport")
	garage_car=model_library.instantiate("car")
	viewport.add_child(garage_car)
	var lighting:=WorldEnvironment.new()
	var environment:=Environment.new()
	environment.background_mode=Environment.BG_COLOR
	environment.ambient_light_source=Environment.AMBIENT_SOURCE_COLOR
	environment.ambient_light_color=Color("#b3d5ed")
	environment.ambient_light_energy=0.7
	var sky:=Sky.new()
	var sky_material:=ProceduralSkyMaterial.new()
	sky_material.sky_top_color=Color("#718bb5")
	sky_material.sky_horizon_color=Color("#e9d5bd")
	sky.sky_material=sky_material
	environment.sky=sky
	environment.reflected_light_source=1
	lighting.environment=environment
	viewport.add_child(lighting)
	var key:=DirectionalLight3D.new()
	key.rotation_degrees=Vector3(-48,-38,0)
	key.light_color=Color("#ffe3be")
	key.light_energy=1.7
	viewport.add_child(key)
	var fill:=DirectionalLight3D.new()
	fill.rotation_degrees=Vector3(-28,142,0)
	fill.light_color=Color("#86c9ff")
	fill.light_energy=0.8
	viewport.add_child(fill)
	var view := Camera3D.new()
	viewport.add_child(view)
	view.position=Vector3(3.2,2.4,4.1)
	view.look_at(Vector3(0,0.65,0))
	view.fov=35
	view.current=true
	CarCosmetics.apply(garage_car,null,settings.paint,settings.exhaust_color,settings.turret_style,0)
	garage.get_node("PaintName").text=Appearance.NAMES[settings.paint].to_upper()

func _process(dt: float) -> void:
	if current_page=="garage" and screen.visible and garage_car:
		garage_car.rotation.y+=dt*0.45

func refresh_settings() -> void:
	difficulty_button.caption=Difficulty.label(settings.difficulty)
	contract_button.caption=Contract.caption(settings.contract)
	options.get_node("Volume").set_value_no_signal(settings.volume*100)
	options.get_node("VolumeLabel").text="VOLUME  %d%%" % roundi(settings.volume*100)
	options.get_node("Mute").set_pressed_no_signal(settings.muted)
	options.get_node("Shake").set_pressed_no_signal(settings.screen_shake)
	options.get_node("Antialias").set_pressed_no_signal(settings.antialias)
	options.get_node("Fullscreen").set_pressed_no_signal(settings.fullscreen)
	for action in settings.keys:
		controls.get_node(action.capitalize()).text="%s    /    %s" % [action.to_upper(),OS.get_keycode_string(settings.keys[action])]

func changed() -> void:
	settings.save_settings()
	refresh_settings()
	settings_changed.emit()

func _cycle_difficulty(direction: int) -> void:
	if home_mode!="title" or current_page!="home":
		return
	settings.set_difficulty(Difficulty.next(settings.difficulty,direction))
	changed()
	difficulty_changed.emit(settings.difficulty)

func _toggle_garage_view() -> void:
	if current_page!="home" or home_mode!="title":
		return
	set_garage_view(not garage_view_active)
	garage_view_toggled.emit(garage_view_active)

func set_garage_view(active: bool) -> void:
	garage_view_active=active
	if view_toggle:
		view_toggle.caption="HIGHWAY VIEW" if active else "GARAGE VIEW"
		view_toggle.glyph=ICON_PLAY if active else ICON_GARAGE

func _cycle_contract(direction: int) -> void:
	if home_mode!="title" or current_page!="home":
		return
	settings.set_contract(Contract.next(settings.contract,direction))
	changed()
	contract_changed.emit(settings.contract)

func set_title_best(best: int, difficulty: String) -> void:
	settings.set_difficulty(difficulty)
	difficulty_button.caption=Difficulty.label(settings.difficulty)
	if home_mode=="title":
		home.get_node("RunBadge/Row/Texts/Detail").text="%d POINTS" % best

func _volume(value: float) -> void:
	settings.volume=value/100.0
	changed()

func _paint(direction: int) -> void:
	settings.paint=posmod(settings.paint+direction,Appearance.NAMES.size())
	CarCosmetics.apply(garage_car,null,settings.paint,settings.exhaust_color,settings.turret_style,0)
	garage.get_node("PaintName").text=Appearance.NAMES[settings.paint].to_upper()
	changed()

func _reset_keys() -> void:
	settings.keys=SettingsData.DEFAULT_KEYS.duplicate()
	binding=""
	controls.get_node("Help").text="Select an action to change its keyboard binding."
	changed()

func _bind(action: String) -> void:
	binding=action
	controls.get_node("Help").text="Press a key for %s  (Esc to cancel)" % action

func _input(event: InputEvent) -> void:
	if binding=="" and screen.visible and current_page=="home" and home_mode=="title":
		if difficulty_button.has_focus():
			if event.is_action_pressed("ui_left"):
				get_viewport().set_input_as_handled()
				_cycle_difficulty(-1)
				return
			if event.is_action_pressed("ui_right"):
				get_viewport().set_input_as_handled()
				_cycle_difficulty(1)
				return
		elif contract_button.has_focus():
			if event.is_action_pressed("ui_left"):
				get_viewport().set_input_as_handled()
				_cycle_contract(-1)
				return
			if event.is_action_pressed("ui_right"):
				get_viewport().set_input_as_handled()
				_cycle_contract(1)
				return
	if binding=="" or not screen.visible or not event is InputEventKey or not event.pressed or event.echo: return
	get_viewport().set_input_as_handled()
	var key: int=event.physical_keycode
	if key==KEY_ESCAPE:
		binding=""
		controls.get_node("Help").text="Select an action to change its keyboard binding."
		return
	if key in [KEY_F11,KEY_M,KEY_ENTER,KEY_LEFT,KEY_RIGHT,KEY_NONE] or (key in settings.keys.values() and settings.keys[binding]!=key):
		controls.get_node("Help").text="That key is already in use. Choose another."
		return
	settings.keys[binding]=key
	binding=""
	controls.get_node("Help").text="Binding saved. Select another action to edit."
	changed()

func open_controls(parent: String) -> void:
	controls_parent=parent
	show_page("controls")

func show_page(page: String) -> void:
	current_page=page
	home.visible=page=="home"
	options.visible=page=="settings"
	controls.visible=page=="controls"
	garage.visible=page=="garage"
	$Screen/Shade.visible=page!="home" or home_mode!="title"
	$Screen/Logo.visible=page=="home" and home_mode=="title"
	$Screen/Tagline.visible=page=="home" and home_mode=="title"
	$Screen/ViewToggle.visible=page=="home" and home_mode=="title"
	if page!="home" and garage_view_active:
		set_garage_view(false)
		garage_view_toggled.emit(false)
	card.set_anchors_preset(Control.PRESET_CENTER_BOTTOM if page=="home" else Control.PRESET_CENTER)
	card.offset_left=-280
	card.offset_right=280
	if page=="home":
		card.offset_top=-356
		card.offset_bottom=-24
	else:
		card.offset_top=-245
		card.offset_bottom=245
	if page=="home":
		home.get_node("PlayRow/Play").grab_focus()
	elif page=="settings":
		options.get_node("Volume").grab_focus()
	elif page=="controls":
		controls.get_node("Left").grab_focus()
	elif page=="garage":
		garage.get_node("Paints/Next").grab_focus()

func back() -> void:
	binding=""
	show_page(controls_parent if current_page=="controls" else "home")

func _exit_home() -> void:
	if home_mode=="title": get_tree().quit()
	else: title_requested.emit()

func show_menu(heading: String, detail: String, action: String) -> void:
	home_mode="title" if heading=="LANE DASH" else "pause" if heading=="PAUSED" else "wipeout"
	var heading_label: Label=home.get_node("RunBadge/Row/Texts/Heading")
	var detail_label: Label=home.get_node("RunBadge/Row/Texts/Detail")
	var badge_icon: TextureRect=home.get_node("RunBadge/Row/Icon")
	var exit_button := home.get_node("Exit")
	if home_mode=="title":
		heading_label.theme_type_variation=&"CaptionLabel"
		heading_label.text="BEST RUN"
		heading_label.add_theme_font_size_override("font_size",13)
		heading_label.add_theme_color_override("font_color",Color(0.64,0.79,0.9,1))
		detail_label.theme_type_variation=&"DisplayLabel"
		detail_label.text=detail
		detail_label.add_theme_font_size_override("font_size",27)
		detail_label.add_theme_color_override("font_color",Color(1,0.86,0.52,1))
		badge_icon.texture=ICON_TROPHY
		exit_button.caption="QUIT"
		exit_button.glyph=ICON_QUIT
	elif home_mode=="pause":
		heading_label.theme_type_variation=&"DisplayLabel"
		heading_label.text=heading
		heading_label.add_theme_font_size_override("font_size",30)
		heading_label.add_theme_color_override("font_color",Color(0.86,1,0.97,1))
		detail_label.theme_type_variation=&"BodyLabel"
		detail_label.text=detail
		detail_label.add_theme_font_size_override("font_size",16)
		detail_label.add_theme_color_override("font_color",Color(0.78,0.87,0.95,1))
		badge_icon.texture=ICON_PAUSE
		exit_button.caption="MAIN MENU"
		exit_button.glyph=ICON_BACK
	else:
		heading_label.theme_type_variation=&"DisplayLabel"
		heading_label.text=heading
		heading_label.add_theme_font_size_override("font_size",26)
		heading_label.add_theme_color_override("font_color",Color(1,0.6,0.47,1))
		detail_label.theme_type_variation=&"BodyLabel"
		detail_label.text=detail
		detail_label.add_theme_font_size_override("font_size",14)
		detail_label.add_theme_color_override("font_color",Color(0.87,0.91,0.97,1))
		badge_icon.texture=ICON_STREAK
		exit_button.caption="MAIN MENU"
		exit_button.glyph=ICON_BACK
	if home_mode!="title" and garage_view_active:
		set_garage_view(false)
		garage_view_toggled.emit(false)
	home.get_node("PlayRow/Play").caption=action
	home.get_node("PlayRow/Difficulty").visible=home_mode=="title"
	home.get_node("ContractRow").visible=home_mode=="title"
	home.get_node("Options/Garage").visible=home_mode!="pause"
	screen.show()
	show_page("home")

func hide_menu() -> void:
	binding=""
	screen.hide()
