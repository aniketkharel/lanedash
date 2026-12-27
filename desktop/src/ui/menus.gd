extends CanvasLayer
signal action_requested
signal title_requested
signal settings_changed

const SettingsData = preload("res://src/core/settings.gd")
const Appearance = preload("res://src/render/models/car_appearance.gd")
var settings: SettingsData
var model_library: Resource
var current_page: String = "home"
var home_mode: String = "title"
var controls_parent: String = "home"
var binding: String = ""
var garage_car: Node3D

@onready var screen: Control = $Screen
@onready var card: PanelContainer = $Screen/Card
@onready var home: VBoxContainer = $Screen/Card/Home
@onready var options: VBoxContainer = $Screen/Card/Settings
@onready var controls: VBoxContainer = $Screen/Card/Controls
@onready var garage: VBoxContainer = $Screen/Card/Garage

func _ready() -> void:
	home.get_node("Play").pressed.connect(func(): action_requested.emit())
	home.get_node("Options/Garage").pressed.connect(func(): show_page("garage"))
	home.get_node("Options/Settings").pressed.connect(func(): show_page("settings"))
	home.get_node("Options/Controls").pressed.connect(func(): open_controls("home"))
	home.get_node("Exit").pressed.connect(_exit_home)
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
	var view := Camera3D.new()
	viewport.add_child(view)
	view.position=Vector3(3.8,2.8,4.9)
	view.look_at(Vector3(0,0.65,0))
	view.fov=38
	view.current=true
	Appearance.apply(garage_car,settings.paint)
	garage.get_node("PaintName").text=Appearance.NAMES[settings.paint].to_upper()

func _process(dt: float) -> void:
	if current_page=="garage" and screen.visible and garage_car:
		garage_car.rotation.y+=dt*0.45

func refresh_settings() -> void:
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

func _volume(value: float) -> void:
	settings.volume=value/100.0
	changed()

func _paint(direction: int) -> void:
	settings.paint=posmod(settings.paint+direction,Appearance.NAMES.size())
	Appearance.apply(garage_car,settings.paint)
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
	card.set_anchors_preset(Control.PRESET_CENTER_BOTTOM if page=="home" else Control.PRESET_CENTER)
	card.offset_left=-270
	card.offset_right=270
	card.offset_top=-255 if page=="home" else -220
	card.offset_bottom=-24 if page=="home" else 220
	if page=="home":
		home.get_node("Play").grab_focus()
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
	home.get_node("Heading").text="BEST RUN" if home_mode=="title" else heading
	home.get_node("Heading").add_theme_font_size_override("font_size",20 if home_mode=="title" else 38)
	home.get_node("Detail").text=detail
	home.get_node("Play").text=action
	home.get_node("Exit").text="QUIT" if home_mode=="title" else "MAIN MENU"
	home.get_node("Options/Garage").visible=home_mode!="pause"
	screen.show()
	show_page("home")

func hide_menu() -> void:
	binding=""
	screen.hide()
