extends CanvasLayer
## Multiplayer hub: Bot Duel setup/results + entry into the LAN room UI.
signal back_requested
signal duel_requested(config: Dictionary)
signal leave_requested
signal lan_requested
const Difficulty = preload("res://src/game/difficulty.gd")

var settings
var card: PanelContainer
var shade: ColorRect
var column: VBoxContainer
var main_box: VBoxContainer
var setup_box: VBoxContainer
var results_box: VBoxContainer
var mode_select: OptionButton
var rival_select: OptionButton
var diff_select: OptionButton
var style_select: OptionButton
var mode_info: Label
var results_text: Label
var standings: Label
var status: Label
var countdown_label: Label
var leave_button: Button
var _view: String="hidden"
var _current_config: Dictionary={}

func _ready() -> void:
	layer=7
	shade=ColorRect.new()
	shade.color=Color(0.02,0.03,0.06,0.62)
	shade.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	shade.mouse_filter=Control.MOUSE_FILTER_STOP
	add_child(shade)
	card=PanelContainer.new()
	add_child(card)
	card.theme=preload("res://assets/ui/menu_theme.tres")
	card.set_anchors_and_offsets_preset(Control.PRESET_CENTER)
	card.offset_left=-275
	card.offset_right=275
	card.offset_top=-265
	card.offset_bottom=265
	column=VBoxContainer.new()
	column.add_theme_constant_override("separation",10)
	card.add_child(column)
	_build_main()
	_build_setup()
	_build_results()
	standings=Label.new()
	add_child(standings)
	standings.set_anchors_and_offsets_preset(Control.PRESET_TOP_RIGHT)
	standings.offset_left=-300
	standings.offset_top=76
	standings.offset_right=-16
	standings.horizontal_alignment=HORIZONTAL_ALIGNMENT_RIGHT
	standings.hide()
	status=Label.new()
	add_child(status)
	status.set_anchors_and_offsets_preset(Control.PRESET_CENTER_BOTTOM)
	status.offset_left=-260
	status.offset_right=260
	status.offset_top=-128
	status.horizontal_alignment=HORIZONTAL_ALIGNMENT_CENTER
	status.add_theme_font_size_override("font_size",15)
	status.hide()
	countdown_label=Label.new()
	add_child(countdown_label)
	countdown_label.set_anchors_and_offsets_preset(Control.PRESET_CENTER)
	countdown_label.offset_left=-200
	countdown_label.offset_right=200
	countdown_label.horizontal_alignment=HORIZONTAL_ALIGNMENT_CENTER
	countdown_label.add_theme_font_size_override("font_size",76)
	countdown_label.add_theme_color_override("font_color",Color("#ffd35c"))
	countdown_label.add_theme_color_override("font_outline_color",Color(0.02,0.03,0.06,1))
	countdown_label.add_theme_constant_override("outline_size",10)
	countdown_label.hide()
	leave_button=Button.new()
	add_child(leave_button)
	leave_button.text="LEAVE MATCH"
	leave_button.set_anchors_and_offsets_preset(Control.PRESET_BOTTOM_LEFT)
	leave_button.offset_left=18
	leave_button.offset_top=-62
	leave_button.offset_right=162
	leave_button.offset_bottom=-18
	leave_button.add_theme_font_size_override("font_size",14)
	leave_button.pressed.connect(func(): leave_requested.emit())
	leave_button.hide()
	hide_all()

func _heading(parent: Node, text: String, size: int=30) -> Label:
	var label:=Label.new()
	label.text=text
	label.theme_type_variation=&"DisplayLabel"
	label.horizontal_alignment=HORIZONTAL_ALIGNMENT_CENTER
	label.add_theme_font_size_override("font_size",size)
	parent.add_child(label)
	return label

func _caption(parent: Node, text: String) -> Label:
	var label:=Label.new()
	label.text=text
	label.theme_type_variation=&"CaptionLabel"
	label.horizontal_alignment=HORIZONTAL_ALIGNMENT_CENTER
	label.add_theme_font_size_override("font_size",14)
	label.add_theme_color_override("font_color",Color(0.68,0.8,0.9,1))
	parent.add_child(label)
	return label

func _button(parent: Node, text: String, action: Callable, variation: String="") -> Button:
	var b:=Button.new()
	b.text=text
	b.custom_minimum_size.y=48
	b.add_theme_font_size_override("font_size",17)
	if variation!="":
		b.theme_type_variation=StringName(variation)
	parent.add_child(b)
	b.pressed.connect(action)
	return b

func _option_row(parent: Node, caption: String, items: Array, selected: String, changed: Callable) -> OptionButton:
	var row:=HBoxContainer.new()
	row.add_theme_constant_override("separation",10)
	parent.add_child(row)
	var label:=Label.new()
	label.text=caption
	label.custom_minimum_size.x=132
	label.theme_type_variation=&"CaptionLabel"
	label.add_theme_font_size_override("font_size",14)
	row.add_child(label)
	var opt:=OptionButton.new()
	opt.size_flags_horizontal=Control.SIZE_EXPAND_FILL
	opt.add_theme_font_size_override("font_size",16)
	for item in items:
		opt.add_item(str(item))
	var idx:=items.find(selected)
	opt.select(idx if idx>=0 else 0)
	if changed.is_valid():
		opt.item_selected.connect(changed)
	row.add_child(opt)
	return opt

func _build_main() -> void:
	main_box=VBoxContainer.new()
	main_box.add_theme_constant_override("separation",10)
	column.add_child(main_box)
	_heading(main_box,"MULTIPLAYER",32)
	_caption(main_box,"WIDE 7-LANE  |  SCATTERSHIFT RULES")
	_button(main_box,"BOT DUEL",open_duel_setup,"PrimaryButton")
	_caption(main_box,"1-3 smart AI rivals  |  Distance / Sprint / Knockout")
	_button(main_box,"LAN ROOM",func(): lan_requested.emit())
	_caption(main_box,"Host or join friends on port 7777")
	_button(main_box,"BACK",func(): back_requested.emit())

func _build_setup() -> void:
	setup_box=VBoxContainer.new()
	setup_box.add_theme_constant_override("separation",9)
	column.add_child(setup_box)
	_heading(setup_box,"BOT DUEL",30)
	mode_select=_option_row(setup_box,"MODE",["Distance","Sprint","Knockout"],"Distance",func(_i): _refresh_duel_info())
	rival_select=_option_row(setup_box,"AI RIVALS",["1 RIVAL","2 RIVALS","3 RIVALS"],"2 RIVALS",Callable())
	diff_select=_option_row(setup_box,"DIFFICULTY",Difficulty.IDS,"Normal",Callable())
	style_select=_option_row(setup_box,"WIDE STYLE",["CRUISE","BOUNTY","GAUNTLET"],"CRUISE",Callable())
	mode_info=_caption(setup_box,"")
	_button(setup_box,"START DUEL",func(): _start_duel(),"PrimaryButton")
	_button(setup_box,"BACK",open_main)
	setup_box.hide()

func _build_results() -> void:
	results_box=VBoxContainer.new()
	results_box.add_theme_constant_override("separation",10)
	column.add_child(results_box)
	_heading(results_box,"DUEL RESULTS",30)
	results_text=Label.new()
	results_text.horizontal_alignment=HORIZONTAL_ALIGNMENT_CENTER
	results_text.add_theme_font_size_override("font_size",17)
	results_box.add_child(results_text)
	_button(results_box,"REMATCH",func(): duel_requested.emit(_current_config.duplicate()),"PrimaryButton")
	_button(results_box,"CHANGE SETUP",open_duel_setup)
	_button(results_box,"MULTIPLAYER MENU",func(): back_requested.emit())
	results_box.hide()

func _sync_defaults() -> void:
	if settings!=null:
		var d_idx:=Difficulty.IDS.find(Difficulty.resolve(str(settings.difficulty)))
		if d_idx>=0:
			diff_select.select(d_idx)
		var s_idx:=["CRUISE","BOUNTY","GAUNTLET"].find(str(settings.race_style).to_upper())
		if s_idx>=0:
			style_select.select(s_idx)
	_refresh_duel_info()

func _refresh_duel_info() -> void:
	if mode_info==null or mode_select==null:
		return
	match mode_select.get_item_text(mode_select.selected):
		"Sprint":
			mode_info.text="60-second score attack. Keep boosting and chaining."
		"Knockout":
			mode_info.text="Lowest-ranked racer drops every 15 seconds. Last one wins."
		_:
			mode_info.text="First racer to 1,200 m wins. Clean driving beats raw speed."

func _start_duel() -> void:
	_current_config={
		"mode":mode_select.get_item_text(mode_select.selected),
		"bots":rival_select.selected+1,
		"difficulty":diff_select.get_item_text(diff_select.selected),
		"style":style_select.get_item_text(style_select.selected).to_lower(),
	}
	duel_requested.emit(_current_config.duplicate())

func open_main() -> void:
	_view="main"
	_sync_defaults()
	show()
	shade.show()
	card.show()
	main_box.show()
	setup_box.hide()
	results_box.hide()
	countdown_label.hide()
	standings.hide()
	status.hide()
	leave_button.hide()

func open_duel_setup() -> void:
	_view="setup"
	_sync_defaults()
	show()
	shade.show()
	card.show()
	main_box.hide()
	setup_box.show()
	results_box.hide()
	countdown_label.hide()
	standings.hide()
	status.hide()
	leave_button.hide()

func show_countdown() -> void:
	_view="countdown"
	show()
	shade.show()
	card.hide()
	standings.hide()
	status.hide()
	leave_button.hide()
	countdown_label.show()
	update_countdown(3.0)

func update_countdown(seconds: float) -> void:
	countdown_label.text=str(maxi(1,ceili(seconds)))

func race_view() -> void:
	_view="race"
	show()
	shade.hide()
	card.hide()
	countdown_label.hide()
	standings.show()
	status.show()
	leave_button.show()

func update_race(duel, shield: int) -> void:
	if duel==null:
		return
	var left:=0
	if duel.mode=="Sprint":
		left=maxi(0,ceili(duel.sprint_time-duel.elapsed))
	elif duel.mode=="Knockout":
		left=maxi(0,ceili(duel.next_cut-duel.elapsed))
	var heading:=("DISTANCE / %dm"%int(duel.finish_distance)) if duel.mode=="Distance" else ("%s  %02d:%02d"%[duel.mode.to_upper(),left/60,left%60])
	var lines:Array[String]=["WIDE  |  "+heading+"  |  "+Difficulty.label(duel.difficulty)+"  |  "+duel.style.to_upper()]
	var rank:=0
	for id in duel.ranked():
		rank+=1
		var racer:Dictionary=duel.racers[id]
		var tail: String="ELIM" if bool(racer["eliminated"]) else "%dm"%roundi(float(racer["distance"]))
		lines.append("%d  %s  %d pts  [%d]  %s"%[rank,racer["name"],int(racer["score"]),int(racer["lives"]),tail])
	standings.text="\n".join(lines)
	var own:Dictionary=duel.racers.get(1,{})
	status.text="%s  |  SHIELD %d  |  LIVES %d"%[duel.style.to_upper(),shield,int(own.get("lives",5))]
	if bool(own.get("eliminated",false)):
		status.text+="  |  SPECTATING"

func results_view(results: Array, config: Dictionary) -> void:
	_view="results"
	_current_config=config.duplicate()
	show()
	shade.show()
	card.show()
	main_box.hide()
	setup_box.hide()
	results_box.show()
	countdown_label.hide()
	standings.hide()
	status.hide()
	leave_button.hide()
	var lines:Array[String]=["%s  |  %s  |  %s"%[str(config.get("mode","Distance")).to_upper(),Difficulty.label(str(config.get("difficulty","Normal"))),str(config.get("style","cruise")).to_upper()]]
	var rank:=0
	for racer in results:
		rank+=1
		var label_text:=str(racer.get("name","Racer"))
		if bool(racer.get("eliminated",false)):
			label_text+=" (OUT)"
		lines.append("%d  %s  |  %d pts  |  %dm"%[rank,label_text,int(racer.get("score",0)),roundi(float(racer.get("distance",0.0)))])
	results_text.text="\n".join(lines)

func handle_back() -> void:
	match _view:
		"setup":
			open_main()
		_:
			back_requested.emit()

func is_race_view() -> bool:
	return _view=="race" or _view=="countdown"

func hide_all() -> void:
	hide()
	_view="hidden"
	if card!=null:
		card.hide()
	if standings!=null:
		standings.hide()
	if status!=null:
		status.hide()
	if countdown_label!=null:
		countdown_label.hide()
	if leave_button!=null:
		leave_button.hide()
	if shade!=null:
		shade.hide()
