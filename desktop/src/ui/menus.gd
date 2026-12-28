extends CanvasLayer
signal action_requested
signal title_requested
signal settings_changed
signal difficulty_changed(difficulty: String)
signal contract_changed(contract: String)
signal cosmetics_changed(kind: String)

const SettingsData = preload("res://src/core/settings.gd")
const Difficulty = preload("res://src/game/difficulty.gd")
const Contract = preload("res://src/game/contract_manager.gd")
const Appearance = preload("res://src/render/models/car_appearance.gd")
const ICON_TROPHY = preload("res://assets/ui/trophy.svg")
const ICON_PAUSE = preload("res://assets/ui/pause.svg")
const ICON_STREAK = preload("res://assets/ui/streak.svg")
const ICON_BACK = preload("res://assets/ui/back.svg")
const ICON_QUIT = preload("res://assets/ui/quit.svg")
const CarCosmetics = preload("res://src/render/models/car_cosmetics.gd")
const GarageHubScene = preload("res://scenes/ui/garage_hub.tscn")
const Storage = preload("res://src/core/storage.gd")
const UI_HOVER_SOUND = preload("res://assets/audio/ui_hover.wav")
const UI_SELECT_SOUND = preload("res://assets/audio/ui_select.wav")
var settings: SettingsData
var model_library: Resource
var current_page: String = "home"
var home_mode: String = "title"
var controls_parent: String = "home"
var binding: String = ""
var garage_car: Node3D
var garage_hub: Node3D
var geometry
var boss_wins: int=0
var hover_sound: AudioStreamPlayer
var select_sound: AudioStreamPlayer

@onready var screen: Control = $Screen
@onready var card: PanelContainer = $Screen/Card
@onready var home: VBoxContainer = $Screen/Card/Home
@onready var difficulty_button: Button = $Screen/Card/Home/PlayRow/Difficulty
@onready var contract_button: Button = $Screen/Card/Home/ContractRow/Contract
@onready var options: VBoxContainer = $Screen/Card/Settings
@onready var controls: VBoxContainer = $Screen/Card/Controls
@onready var garage: VBoxContainer = $Screen/Card/Garage

func _ready() -> void:
	hover_sound=AudioStreamPlayer.new()
	hover_sound.stream=UI_HOVER_SOUND
	hover_sound.volume_db=-13.0
	add_child(hover_sound)
	select_sound=AudioStreamPlayer.new()
	select_sound.stream=UI_SELECT_SOUND
	select_sound.volume_db=-6.0
	add_child(select_sound)
	home.get_node("PlayRow/Play").pressed.connect(func(): action_requested.emit())
	difficulty_button.pressed.connect(func(): _cycle_difficulty(1))
	contract_button.pressed.connect(func(): _cycle_contract(1))
	home.get_node("Options/Garage").pressed.connect(func(): show_page("garage"))
	home.get_node("Options/Settings").pressed.connect(func(): show_page("settings"))
	home.get_node("Options/Controls").pressed.connect(func(): open_controls("home"))
	home.get_node("Exit").pressed.connect(_exit_home)
	options.get_node("Volume").value_changed.connect(_volume)
	options.get_node("Mute").toggled.connect(func(value): settings.muted=value; changed())
	options.get_node("Shake").toggled.connect(func(value): settings.screen_shake=value; changed())
	options.get_node("Antialias").toggled.connect(func(value): settings.antialias=value; changed())
	options.get_node("Fullscreen").toggled.connect(func(value): settings.fullscreen=value; changed())
	options.get_node("Ghost").toggled.connect(func(value): settings.ghost_enabled=value; changed())
	options.get_node("Boss").toggled.connect(func(value): settings.boss_enabled=value; changed())
	options.get_node("Controls").pressed.connect(func(): open_controls("settings"))
	options.get_node("Back").pressed.connect(back)
	controls.get_node("Back").pressed.connect(back)
	controls.get_node("Reset").pressed.connect(_reset_keys)
	for action in settings.keys:
		controls.get_node(action.capitalize()).pressed.connect(_bind.bind(action))
	garage.get_node("Paints/Previous").pressed.connect(_paint.bind(-1))
	garage.get_node("Paints/Next").pressed.connect(_paint.bind(1))
	garage.get_node("Flame").pressed.connect(_cycle_flame.bind(1))
	garage.get_node("Turret").pressed.connect(_cycle_turret.bind(1))
	garage.get_node("Back").pressed.connect(back)
	_build_garage()
	attach_ui_sounds(self)
	refresh_settings()

func attach_ui_sounds(node: Node) -> void:
	if node is BaseButton:
		var button:=node as BaseButton
		if not button.has_meta("ui_sound_attached"):
			button.set_meta("ui_sound_attached",true)
			button.mouse_entered.connect(_play_hover_sound)
			button.focus_entered.connect(func():
				if not button.is_hovered():
					_play_hover_sound())
			button.pressed.connect(_play_select_sound)
	for child in node.get_children():
		attach_ui_sounds(child)

func _play_hover_sound() -> void:
	if hover_sound==null:
		return
	hover_sound.pitch_scale=randf_range(0.97,1.03)
	hover_sound.play()

func _play_select_sound() -> void:
	if select_sound==null:
		return
	select_sound.pitch_scale=1.0
	select_sound.play()

func _build_garage() -> void:
	if geometry==null:
		geometry=preload("res://src/render/models/shared.gd").new()
	var viewport: SubViewport = garage.get_node("Preview/Viewport")
	boss_wins=Storage.load_boss_wins()
	garage_hub=GarageHubScene.instantiate() as Node3D
	viewport.add_child(garage_hub)
	garage_hub.setup(geometry,model_library,settings,boss_wins)
	garage_car=garage_hub.car
	_refresh_garage_labels()

func _refresh_garage_labels() -> void:
	if garage_car==null:
		return
	var paint_idx:=clampi(int(settings.paint),0,Appearance.NAMES.size()-1)
	garage.get_node("PaintName").text=Appearance.NAMES[paint_idx].to_upper()
	if garage.has_node("Flame"):
		var flame_idx:=CarCosmetics.resolved_flame(int(settings.exhaust_color),boss_wins)
		var turret_idx:=CarCosmetics.resolved_turret(int(settings.turret_style),boss_wins)
		garage.get_node("Flame").text="FLAME  /  %s" % CarCosmetics.FLAME_NAMES[flame_idx]
		garage.get_node("Turret").text="TURRET  /  %s" % CarCosmetics.TURRET_NAMES[turret_idx]

func _apply_garage_cosmetics() -> void:
	if garage_hub:
		garage_hub.set_boss_wins(boss_wins)
		garage_hub.refresh_cosmetics()
	_refresh_garage_labels()

func set_boss_wins(wins: int) -> void:
	boss_wins=wins
	if garage_hub:
		garage_hub.set_boss_wins(boss_wins)
	_refresh_garage_labels()

func refresh_settings() -> void:
	difficulty_button.caption=Difficulty.label(settings.difficulty)
	contract_button.caption=Contract.caption(settings.contract)
	_refresh_garage_labels()
	options.get_node("Volume").set_value_no_signal(settings.volume*100)
	options.get_node("VolumeLabel").text="VOLUME  %d%%" % roundi(settings.volume*100)
	options.get_node("Mute").set_pressed_no_signal(settings.muted)
	options.get_node("Shake").set_pressed_no_signal(settings.screen_shake)
	options.get_node("Antialias").set_pressed_no_signal(settings.antialias)
	options.get_node("Fullscreen").set_pressed_no_signal(settings.fullscreen)
	options.get_node("Ghost").set_pressed_no_signal(settings.ghost_enabled)
	options.get_node("Boss").set_pressed_no_signal(settings.boss_enabled)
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
	_apply_garage_cosmetics()
	changed()
	cosmetics_changed.emit("paint")

func _cycle_flame(direction: int) -> void:
	var flames:=CarCosmetics.unlocked_flames(boss_wins)
	settings.exhaust_color=posmod(int(settings.exhaust_color)+direction,flames)
	_apply_garage_cosmetics()
	changed()
	cosmetics_changed.emit("exhaust_color")

func _cycle_turret(direction: int) -> void:
	var turrets:=CarCosmetics.unlocked_turrets(boss_wins)
	settings.turret_style=posmod(int(settings.turret_style)+direction,turrets)
	_apply_garage_cosmetics()
	changed()
	cosmetics_changed.emit("turret_style")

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
	card.set_anchors_preset(Control.PRESET_CENTER_BOTTOM if page=="home" else Control.PRESET_CENTER)
	card.offset_left=-280
	card.offset_right=280
	if page=="home":
		card.offset_top=-356
		card.offset_bottom=-24
	elif page=="garage":
		card.offset_top=-305
		card.offset_bottom=305
	elif page=="settings":
		card.offset_top=-315
		card.offset_bottom=315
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
	home.get_node("PlayRow/Play").caption=action
	home.get_node("PlayRow/Difficulty").visible=home_mode=="title"
	home.get_node("ContractRow").visible=home_mode=="title"
	home.get_node("Options/Garage").visible=home_mode!="pause"
	screen.show()
	show_page("home")

func hide_menu() -> void:
	binding=""
	screen.hide()
