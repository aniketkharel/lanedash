extends CanvasLayer
signal action_requested
signal title_requested
signal settings_changed
signal fullscreen_requested(enabled: bool)
signal difficulty_changed(difficulty: String)
signal contract_changed(contract: String)
signal style_changed(style: String)
signal cosmetics_changed(kind: String)
signal daily_changed(enabled: bool)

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
const Daily = preload("res://src/game/daily_challenge.gd")
const MiniContracts = preload("res://src/game/mini_contracts.gd")
const CONTRACT_CAPTIONS := {
	"standard": "STANDARD 1x",
	"hyper": "HYPER 1.5x",
	"glass": "GLASS 2x",
	"overdrive": "OVERDRIVE 2.5x",
}
@export var title_card_style: StyleBox
@export var title_badge_style: StyleBox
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
var daily_mode: bool=false
var wide_mode: bool=false
var objectives_path: String="user://profile.cfg"
var title_detail: String="0 POINTS"

@onready var screen: Control = $Screen
@onready var card: PanelContainer = $Screen/Card
@onready var home: VBoxContainer = $Screen/Card/Home
@onready var difficulty_button: Button = $Screen/Card/Home/RaceSetup/Difficulty
@onready var contract_button: Button = $Screen/Card/Home/RaceSetup/Contract
@onready var daily_button: Button = $Screen/Card/Home/DailyRow/Daily
@onready var objectives_toggle: Button = $Screen/Card/Home/ObjectivesToggle
@onready var options: VBoxContainer = $Screen/Card/Settings
@onready var controls: VBoxContainer = $Screen/Card/Controls
@onready var garage: VBoxContainer = $Screen/Card/Garage

func _ready() -> void:
	hover_sound=AudioStreamPlayer.new()
	hover_sound.stream=UI_HOVER_SOUND
	hover_sound.volume_db=-13.0
	hover_sound.bus="SFX"
	add_child(hover_sound)
	select_sound=AudioStreamPlayer.new()
	select_sound.stream=UI_SELECT_SOUND
	select_sound.volume_db=-6.0
	select_sound.bus="SFX"
	add_child(select_sound)
	home.get_node("PlayRow/Play").pressed.connect(func(): action_requested.emit())
	difficulty_button.pressed.connect(func(): _cycle_difficulty(1))
	contract_button.pressed.connect(func(): _cycle_contract(1))
	daily_button.pressed.connect(_toggle_daily)
	objectives_toggle.pressed.connect(_toggle_objectives)
	screen.resized.connect(_layout_menu)
	home.get_node("Options/Garage").pressed.connect(func(): show_page("garage"))
	home.get_node("Options/Settings").pressed.connect(func(): show_page("settings"))
	home.get_node("Options/Controls").pressed.connect(func(): open_controls("home"))
	home.get_node("Exit").pressed.connect(_exit_home)
	options.get_node("Music").value_changed.connect(_music_volume)
	options.get_node("Sfx").value_changed.connect(_sfx_volume)
	options.get_node("Sfx").drag_ended.connect(func(_changed): _preview_sfx())
	options.get_node("Mute").toggled.connect(func(value): settings.muted=value; changed())
	options.get_node("Shake").toggled.connect(func(value): settings.screen_shake=value; changed())
	options.get_node("Antialias").toggled.connect(func(value): settings.antialias=value; changed())
	options.get_node("Fullscreen").toggled.connect(func(value): fullscreen_requested.emit(value))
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
		var flame_idx:=CarCosmetics.resolved_flame(int(settings.exhaust_color),boss_wins,Storage.load_gold_medals())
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
	_refresh_daily_caption()
	_refresh_objectives()
	_refresh_garage_labels()
	options.get_node("Music").set_value_no_signal(settings.music_volume*100)
	options.get_node("MusicLabel").text="MUSIC  %d%%" % roundi(settings.music_volume*100)
	options.get_node("Sfx").set_value_no_signal(settings.sfx_volume*100)
	options.get_node("SfxLabel").text="EFFECTS  %d%%" % roundi(settings.sfx_volume*100)
	options.get_node("Mute").set_pressed_no_signal(settings.muted)
	options.get_node("Shake").set_pressed_no_signal(settings.screen_shake)
	options.get_node("Antialias").set_pressed_no_signal(settings.antialias)
	options.get_node("Fullscreen").set_pressed_no_signal(settings.fullscreen)
	options.get_node("Ghost").set_pressed_no_signal(settings.ghost_enabled)
	options.get_node("Boss").text="Interceptors (wide)" if wide_mode else "Interceptor Rival Boss"
	options.get_node("Boss").set_pressed_no_signal(settings.boss_enabled)
	for action in settings.keys:
		controls.get_node(action.capitalize()).text="%s    /    %s" % [action.to_upper(),OS.get_keycode_string(settings.keys[action])]

func _refresh_objectives() -> void:
	if not home.has_node("Objectives"):
		return
	var box:=home.get_node("Objectives")
	var date_str:=Daily.today()
	var objectives:=MiniContracts.preview(date_str,objectives_path)
	var completed:=0
	for i in range(3):
		var label:=box.get_node("Line%d" % i) as Label
		if i>=objectives.size():
			label.text=""
			continue
		var obj: Dictionary=objectives[i]
		if bool(obj.completed):
			completed+=1
			label.text="✓  %s  ·  DONE" % str(obj.title)
			label.add_theme_color_override("font_color",Color("#ffd35c"))
		else:
			label.text="%s   %d/%d" % [str(obj.title),int(float(obj.progress)),int(float(obj.target))]
			label.add_theme_color_override("font_color",Color(0.68,0.79,0.89,1))
	var marker:="−" if box.visible else "+"
	objectives_toggle.text="DAILY GOALS %d/%d  ·  %d GOLD   %s" % [completed,objectives.size(),Storage.load_gold_medals(objectives_path),marker]

func _toggle_objectives() -> void:
	var box: Control=home.get_node("Objectives")
	box.visible=not box.visible
	_refresh_objectives()
	_layout_menu.call_deferred()

func _refresh_daily_caption() -> void:
	var date_str:=Daily.today()
	var selected_difficulty:=Daily.difficulty_for_date(date_str) if daily_mode else settings.difficulty
	var selected_contract:="standard" if daily_mode else settings.contract
	difficulty_button.caption=Difficulty.label(selected_difficulty)
	if wide_mode:
		var style_names: Dictionary={"cruise":"CRUISE","bounty":"BOUNTY","gauntlet":"GAUNTLET"}
		contract_button.caption="STYLE: %s" % str(style_names.get(settings.race_style,"CRUISE"))
		contract_button.tooltip_text="Race style · Left/Right to change (or 1/2/3 in race)"
	else:
		contract_button.caption=CONTRACT_CAPTIONS[Contract.resolve(selected_contract)]
		contract_button.tooltip_text="%s · Left/Right to change" % Contract.caption(selected_contract)
	difficulty_button.disabled=daily_mode
	contract_button.disabled=daily_mode
	daily_button.caption="DAILY SELECTED" if daily_mode else "DAILY RUN"
	if daily_mode:
		daily_button.add_theme_color_override("font_color",Color("#79eee2"))
	else:
		daily_button.remove_theme_color_override("font_color")
	daily_button.tooltip_text="%s · Fixed track and daily streak" % Daily.preset_caption(date_str)
	if home_mode!="title":
		return
	var heading: Label=home.get_node("RunBadge/Row/Texts/Heading")
	var detail: Label=home.get_node("RunBadge/Row/Texts/Detail")
	home.get_node("PlayRow/Play").caption="PLAY DAILY" if daily_mode else "PLAY"
	if daily_mode:
		var state:=Daily.load_state()
		var streak:=int(state.streak) if int(state.last_day)>=Daily.day_number(date_str)-1 else 0
		var daily_best:=int(state.best_score) if str(state.best_date)==date_str else 0
		heading.text="DAILY BEST · STREAK %d" % streak
		detail.text="%d POINTS" % daily_best
	else:
		heading.text="BEST RUN · %s" % Difficulty.label(settings.difficulty)
		detail.text=title_detail

func _toggle_daily() -> void:
	if home_mode!="title" or current_page!="home":
		return
	daily_mode=not daily_mode
	_refresh_daily_caption()
	daily_changed.emit(daily_mode)

func changed() -> void:
	settings.save_settings()
	refresh_settings()
	settings_changed.emit()

func _cycle_difficulty(direction: int) -> void:
	if home_mode!="title" or current_page!="home" or daily_mode:
		return
	settings.set_difficulty(Difficulty.next(settings.difficulty,direction))
	changed()
	difficulty_changed.emit(settings.difficulty)

func _cycle_contract(direction: int) -> void:
	if home_mode!="title" or current_page!="home" or daily_mode:
		return
	if wide_mode:
		_cycle_style(direction)
		return
	settings.set_contract(Contract.next(settings.contract,direction))
	changed()
	contract_changed.emit(settings.contract)

func _cycle_style(direction: int) -> void:
	if home_mode!="title" or current_page!="home" or daily_mode:
		return
	var order: Array=["cruise","bounty","gauntlet"]
	var index:=maxi(0,order.find(settings.race_style))
	settings.set_race_style(str(order[posmod(index+direction,order.size())]))
	changed()
	style_changed.emit(settings.race_style)

func set_title_best(best: int, difficulty: String) -> void:
	settings.set_difficulty(difficulty)
	title_detail="%d POINTS" % best
	_refresh_daily_caption()

func _music_volume(value: float) -> void:
	settings.music_volume=value/100.0
	changed()

func _sfx_volume(value: float) -> void:
	settings.sfx_volume=value/100.0
	changed()
	if not Input.is_mouse_button_pressed(MOUSE_BUTTON_LEFT):
		_preview_sfx()

func _preview_sfx() -> void:
	if select_sound!=null:
		select_sound.pitch_scale=1.0
		select_sound.play()

func _paint(direction: int) -> void:
	settings.paint=posmod(settings.paint+direction,Appearance.NAMES.size())
	_apply_garage_cosmetics()
	changed()
	cosmetics_changed.emit("paint")

func _cycle_flame(direction: int) -> void:
	var flames:=CarCosmetics.unlocked_flames(boss_wins,Storage.load_gold_medals())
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
	_layout_menu()
	_layout_menu.call_deferred()
	if page=="home":
		home.get_node("PlayRow/Play").grab_focus()
	elif page=="settings":
		options.get_node("Music").grab_focus()
	elif page=="controls":
		controls.get_node("Left").grab_focus()
	elif page=="garage":
		garage.get_node("Paints/Next").grab_focus()

func _layout_menu() -> void:
	var title:=current_page=="home" and home_mode=="title"
	var wide:=screen.size.x>=940.0 and screen.size.x>screen.size.y*1.25
	var badge: PanelContainer=home.get_node("RunBadge")
	var logo: Label=$Screen/Logo
	card.set_decorated(not title)
	if title:
		card.add_theme_stylebox_override("panel",title_card_style)
		badge.add_theme_stylebox_override("panel",title_badge_style)
		var width:=minf(432.0 if wide else 540.0,screen.size.x-36.0)
		card.set_anchors_preset(Control.PRESET_BOTTOM_LEFT if wide else Control.PRESET_CENTER_BOTTOM)
		card.offset_left=26.0 if wide else -width*0.5
		card.offset_right=card.offset_left+width
		card.offset_bottom=-24.0
		card.offset_top=card.offset_bottom-card.get_combined_minimum_size().y
		logo.horizontal_alignment=HORIZONTAL_ALIGNMENT_LEFT if wide else HORIZONTAL_ALIGNMENT_CENTER
		return
	card.remove_theme_stylebox_override("panel")
	badge.remove_theme_stylebox_override("panel")
	card.set_anchors_preset(Control.PRESET_CENTER_BOTTOM if current_page=="home" else Control.PRESET_CENTER)
	var half_width:=minf(280.0,(screen.size.x-28.0)*0.5)
	card.offset_left=-half_width
	card.offset_right=half_width
	if current_page=="home":
		card.offset_top=-356
		card.offset_bottom=-24
	elif current_page=="garage":
		card.offset_top=-305
		card.offset_bottom=305
	elif current_page=="settings":
		card.offset_top=-315
		card.offset_bottom=315
	else:
		card.offset_top=-245
		card.offset_bottom=245

func back() -> void:
	binding=""
	show_page(controls_parent if current_page=="controls" else "home")

func _exit_home() -> void:
	if home_mode=="title": get_tree().quit()
	else: title_requested.emit()

func show_menu(heading: String, detail: String, action: String) -> void:
	home_mode="title" if heading=="SCATTERSHIFT" else "pause" if heading=="PAUSED" else "wipeout"
	var heading_label: Label=home.get_node("RunBadge/Row/Texts/Heading")
	var detail_label: Label=home.get_node("RunBadge/Row/Texts/Detail")
	var badge_icon: TextureRect=home.get_node("RunBadge/Row/Icon")
	var exit_button := home.get_node("Exit")
	if home_mode=="title":
		title_detail=detail
		heading_label.theme_type_variation=&"CaptionLabel"
		heading_label.text="BEST RUN"
		heading_label.add_theme_font_size_override("font_size",13)
		heading_label.add_theme_color_override("font_color",Color(0.64,0.79,0.9,1))
		detail_label.theme_type_variation=&"DisplayLabel"
		detail_label.text=detail
		detail_label.add_theme_font_size_override("font_size",23)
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
	home.get_node("RaceSetup").visible=home_mode=="title"
	home.get_node("DailyRow").visible=home_mode=="title"
	objectives_toggle.visible=home_mode=="title"
	home.get_node("Objectives").hide()
	_refresh_daily_caption()
	_refresh_objectives()
	home.get_node("Options/Garage").visible=home_mode!="pause"
	screen.show()
	show_page("home")

func hide_menu() -> void:
	binding=""
	screen.hide()
