extends CanvasLayer
signal back_requested
const Difficulty = preload("res://src/game/difficulty.gd")
var session: Node
var card: PanelContainer
var status: Label
var name_input: LineEdit
var address_input: LineEdit
var formats: OptionButton
var difficulties: OptionButton
var styles: OptionButton
var start_button: Button
var standings: Label
var perk_status: Label
var warning: Label
var countdown_label: Label

func _ready() -> void:
	layer=8
	card=PanelContainer.new()
	add_child(card)
	card.set_anchors_and_offsets_preset(Control.PRESET_CENTER)
	card.offset_left=-250
	card.offset_right=250
	card.offset_top=-255
	card.offset_bottom=255
	card.theme=preload("res://assets/ui/menu_theme.tres")
	var column:=VBoxContainer.new()
	card.add_child(column)
	var heading:=Label.new()
	heading.text="LAN RACING"
	heading.horizontal_alignment=HORIZONTAL_ALIGNMENT_CENTER
	heading.add_theme_font_size_override("font_size",28)
	column.add_child(heading)
	name_input=LineEdit.new()
	name_input.placeholder_text="Callsign"
	name_input.text="Racer"
	column.add_child(name_input)
	address_input=LineEdit.new()
	address_input.placeholder_text="Host IP (192.168.x.x)"
	column.add_child(address_input)
	button(column,"HOST ROOM",func(): report(session.host(name_input.text)))
	button(column,"JOIN ROOM",func(): report(session.join(address_input.text,name_input.text)))
	var race_settings:=HBoxContainer.new()
	column.add_child(race_settings)
	formats=OptionButton.new()
	formats.size_flags_horizontal=Control.SIZE_EXPAND_FILL
	for format in ["Sprint","Distance","Knockout"]: formats.add_item(format)
	race_settings.add_child(formats)
	difficulties=OptionButton.new()
	difficulties.size_flags_horizontal=Control.SIZE_EXPAND_FILL
	for id in Difficulty.IDS: difficulties.add_item(id)
	difficulties.tooltip_text="Host chooses the race difficulty"
	difficulties.item_selected.connect(func(index): session.set_difficulty(difficulties.get_item_text(index)); refresh())
	race_settings.add_child(difficulties)
	styles=OptionButton.new()
	styles.size_flags_horizontal=Control.SIZE_EXPAND_FILL
	for style_name in ["CRUISE","BOUNTY","GAUNTLET"]: styles.add_item(style_name)
	styles.tooltip_text="Host chooses the wide-highway style"
	styles.item_selected.connect(func(index): session.set_style(styles.get_item_text(index).to_lower()); refresh())
	race_settings.add_child(styles)
	start_button=button(column,"START RACE",func(): session.start(formats.get_item_text(formats.selected),difficulties.get_item_text(difficulties.selected)))
	status=Label.new()
	status.autowrap_mode=TextServer.AUTOWRAP_WORD_SMART
	column.add_child(status)
	button(column,"BACK",func(): session.close(); hide(); back_requested.emit())
	standings=Label.new()
	add_child(standings)
	standings.set_anchors_and_offsets_preset(Control.PRESET_TOP_RIGHT)
	standings.offset_left=-230
	standings.offset_top=80
	standings.offset_right=-12
	standings.horizontal_alignment=HORIZONTAL_ALIGNMENT_RIGHT
	perk_status=Label.new()
	add_child(perk_status)
	perk_status.set_anchors_and_offsets_preset(Control.PRESET_CENTER_BOTTOM)
	perk_status.offset_left=-180
	perk_status.offset_right=180
	perk_status.offset_top=-120
	perk_status.horizontal_alignment=HORIZONTAL_ALIGNMENT_CENTER
	perk_status.hide()
	warning=Label.new()
	add_child(warning)
	warning.set_anchors_and_offsets_preset(Control.PRESET_CENTER_TOP)
	warning.offset_top=190
	warning.offset_left=-170
	warning.offset_right=170
	warning.horizontal_alignment=HORIZONTAL_ALIGNMENT_CENTER
	warning.add_theme_color_override("font_color",Color("#ffbe59"))
	warning.add_theme_font_size_override("font_size",24)
	countdown_label=Label.new()
	add_child(countdown_label)
	countdown_label.set_anchors_and_offsets_preset(Control.PRESET_CENTER)
	countdown_label.offset_left=-180
	countdown_label.offset_right=180
	countdown_label.horizontal_alignment=HORIZONTAL_ALIGNMENT_CENTER
	countdown_label.add_theme_font_size_override("font_size",54)
	countdown_label.hide()
	session.room_changed.connect(refresh)
	refresh()
	hide()

func button(parent: Node,text: String, action: Callable) -> Button:
	var control:=Button.new()
	control.text=text
	control.custom_minimum_size.y=40
	parent.add_child(control)
	control.pressed.connect(action)
	return control

func report(error: Error) -> void:
	if error!=OK: status.text="Connection error: "+error_string(error)
	else: status.text="Connecting / waiting for friends..."
	refresh()

func refresh() -> void:
	var online: bool=multiplayer.has_multiplayer_peer()
	var host: bool=online and multiplayer.is_server()
	var locked: bool=bool(session.running) or float(session.countdown)>0.0
	start_button.disabled=not host or session.racers.size()<2 or locked
	formats.disabled=not host or locked
	difficulties.disabled=not host or locked
	if styles!=null:
		styles.disabled=not host or locked
		var style_index: int=["CRUISE","BOUNTY","GAUNTLET"].find(str(session.style).to_upper())
		if style_index>=0:
			styles.select(style_index)
	var difficulty_index: int=Difficulty.IDS.find(Difficulty.resolve(str(session.difficulty)))
	if difficulty_index>=0:
		difficulties.select(difficulty_index)
	if session.racers.is_empty(): return
	var names:Array[String]=[]
	for racer in session.racers.values(): names.append(racer.name)
	var ips:Array[String]=[]
	for ip in IP.get_local_addresses():
		if ip.begins_with("192.168.") or ip.begins_with("10.") or ip.begins_with("172."): ips.append(ip)
	status.text="WIDE 7-LANE  |  Port 7777  |  "+str(session.racers.size())+"/6\n"+", ".join(names)+"\n"+", ".join(ips)

func race_view() -> void:
	show()
	card.hide()
	standings.show()
	perk_status.show()
	countdown_label.hide()

func lobby_view() -> void:
	show()
	card.show()
	standings.hide()
	perk_status.hide()
	warning.text=""
	countdown_label.hide()
	refresh()

func update_race() -> void:
	var left: int=maxi(0,ceili(60-session.elapsed)) if session.mode=="Sprint" else maxi(0,ceili(session.next_cut-session.elapsed)) if session.mode=="Knockout" else 0
	var heading_text:="DISTANCE / 1200m" if session.mode=="Distance" else "%s  %02d:%02d"%[session.mode.to_upper(),left/60,left%60]
	var lines:Array[String]=["WIDE  •  "+heading_text+"  •  "+Difficulty.label(session.difficulty)+"  •  "+str(session.style).to_upper()]
	var rank:=0
	for id in session.ranked():
		rank+=1
		var racer:Dictionary=session.racers[id]
		lines.append("%d  %s  %d  [%d]"%[rank,racer.name,racer.score,racer.lives])
	standings.text="\n".join(lines)

func results(result: Array) -> void:
	lobby_view()
	var names:Array[String]=["RESULTS  •  "+Difficulty.label(session.difficulty)]
	for racer in result: names.append("%s  %d points"%[racer.name,racer.score])
	status.text="\n".join(names)
	start_button.text="REMATCH"

func countdown_view() -> void:
	show()
	card.hide()
	standings.hide()
	perk_status.hide()
	countdown_label.show()

func _process(_dt: float) -> void:
	if countdown_label and countdown_label.visible:
		countdown_label.text=str(maxi(1,ceili(session.countdown)))
		if session.countdown<=0: lobby_view()

func warn_lane(lane: int) -> void:
	warning.text="!  HAZARD / LANE %d  !"%[lane+1]
	await get_tree().create_timer(0.85).timeout
	warning.text=""