extends CanvasLayer
signal pause_requested
signal mute_requested
signal fullscreen_requested

const Progress = preload("res://src/game/run_progress.gd")
const SOUND_ON = preload("res://assets/ui/sound_on.svg")
const SOUND_OFF = preload("res://assets/ui/sound_off.svg")
const FULLSCREEN = preload("res://assets/ui/fullscreen.svg")
const WINDOWED = preload("res://assets/ui/windowed.svg")
const MISSILE_ICON = preload("res://assets/ui/missile.svg")
const LIFE_ICON = preload("res://assets/ui/life.svg")
const CYAN = Color("#3ef2d6")
const GOLD = Color("#ffd35c")

var notice_time: float = 0
var boost_key: String = "SPACE"
var fire_key: String = "F"
var ballistic_key: String = "G"
var ballistic_chip: PanelContainer
@onready var notice: Label = $Root/Notice
@onready var interceptor_alert: Label = $Root/InterceptorAlert
@onready var interceptor_life: HBoxContainer = $Root/InterceptorLife
@onready var stats: VBoxContainer = $Root/Stats
@onready var track: Control = $Root/Score/Progress
@onready var nitro_chip: PanelContainer = $Root/Bottom/Nitro
@onready var ammo_chip: PanelContainer = $Root/Bottom/Ammo
@onready var burn: ProgressBar = $Root/Bottom/Nitro/Content/Charge
@onready var cycle_label: Label = $Root/Score/Cycle
@onready var heat_label: Label = $Root/Score/Heat
@onready var reload_meter: Control = $Root/Reload

func _ready() -> void:
	var background := StyleBoxFlat.new()
	background.bg_color=Color(0.22,0.27,0.38,0.5)
	background.set_corner_radius_all(2)
	var fill := StyleBoxFlat.new()
	fill.bg_color=CYAN
	fill.set_corner_radius_all(2)
	burn.add_theme_stylebox_override("background",background)
	burn.add_theme_stylebox_override("fill",fill)
	var keycap:=StyleBoxFlat.new()
	keycap.bg_color=Color(0.05,0.085,0.145,0.96)
	keycap.border_color=Color(0.48,0.62,0.72,0.85)
	keycap.set_border_width_all(1)
	keycap.set_corner_radius_all(6)
	ammo_chip.get_node("Content/Key").add_theme_stylebox_override("normal",keycap)
	_build_ballistic_chip(keycap)
	var empty:=StyleBoxEmpty.new()
	nitro_chip.add_theme_stylebox_override("panel",empty)
	$Root/Bottom/Speed.add_theme_stylebox_override("panel",empty)
	$Root/Actions/Pause.pressed.connect(func(): pause_requested.emit())
	$Root/Actions/Sound.pressed.connect(func(): mute_requested.emit())
	$Root/Actions/Fullscreen.pressed.connect(func(): fullscreen_requested.emit())
	hide()

func _build_ballistic_chip(keycap: StyleBox):
	ballistic_chip=ammo_chip.duplicate() as PanelContainer
	ballistic_chip.name="Ballistic"
	ballistic_chip.visible=false
	ballistic_chip.custom_minimum_size=Vector2(186,0)
	ballistic_chip.get_node("Content/Key").text=ballistic_key
	ballistic_chip.get_node("Content/Key").add_theme_stylebox_override("normal",keycap)
	var slots=ballistic_chip.get_node("Content/Slots")
	slots.capacity=3
	slots.custom_minimum_size=Vector2(126,42)
	slots.icon=MISSILE_ICON
	$Root/Bottom.add_child(ballistic_chip)
	$Root/Bottom.move_child(ballistic_chip,ammo_chip.get_index())

func set_wide_ballistic(charges: int) -> void:
	if ballistic_chip==null:
		return
	ballistic_chip.visible=true
	ballistic_chip.get_node("Content/Slots").set_charges(maxi(charges,0))
	ballistic_chip.get_node("Content/Key").modulate=Color("#ffb347") if charges>0 else Color.WHITE

func advance(dt: float, _travel: float) -> void:
	notice_time=maxf(0,notice_time-dt)
	notice.modulate.a=minf(1,notice_time*3.5)

func refresh(progress, travel: float, nitro: int, ammo: int, speed: float, boost: float=0.0, cooldown: float=0.0, rail_ready: bool=false) -> void:
	var upcoming: String=Progress.NAMES[progress.unlocked] if progress.unlocked<6 else "ALL PERKS"
	var remaining: int=ceili(Progress.DISTANCES[progress.unlocked]-travel) if progress.unlocked<6 else 0
	var accent:=GOLD if progress.multiplier==5 else CYAN
	var ring=$Root/Stats/MultiplierRing
	ring.progress=1.0 if progress.multiplier==5 else float(progress.streak%4)/4.0
	ring.accent=accent
	ring.get_node("Multiplier").text="x%d" % progress.multiplier
	ring.get_node("Multiplier").modulate=accent
	stats.get_node("Counters/Streak").text=str(progress.streak)
	stats.get_node("Counters/Shield").text=str(progress.shield)
	stats.get_node("Counters/ShieldIcon").modulate=Color.WHITE if progress.shield>0 else Color(0.5,0.6,0.7,0.55)
	var rank: String=progress.rank()
	stats.get_node("Style/Rank").text=rank
	stats.get_node("Style/Rank").modulate=GOLD if rank=="S" else CYAN if rank=="A" else Color.WHITE
	$Root/Score/Value.text=str(int(progress.points))
	$Root/Score/NextPerk.text="%s  /  %d m" % [upcoming.to_upper(),remaining] if progress.unlocked<6 else "ALL PERKS UNLOCKED"
	track.set_run(travel,progress.unlocked)
	nitro_chip.get_node("Content/Slots").set_charges(nitro)
	burn.value=boost if boost>0 else 3.0*clampf(1.0-cooldown/0.9,0,1) if nitro>0 else 0.0
	nitro_chip.get_node("Content/Key").text="BOOST  %.1fs" % boost if boost>0 else "COOLDOWN" if cooldown>0 else boost_key
	nitro_chip.get_node("Content/Key").modulate=CYAN if boost>0 or nitro>0 and cooldown<=0 else Color.WHITE
	$Root/Bottom/Speed/Content/SpeedRow/Value.text=str(roundi(speed*4))
	ammo_chip.get_node("Content/Slots").set_charges(ammo,progress.fever>0)
	if rail_ready and ammo>0:
		ammo_chip.get_node("Content/Key").text="R"
		ammo_chip.get_node("Content/Key").modulate=CYAN
	else:
		ammo_chip.get_node("Content/Key").text="F" if fire_key=="F" else fire_key
		ammo_chip.get_node("Content/Key").modulate=GOLD if progress.fever>0 else Color.WHITE

func update_settings(settings) -> void:
	boost_key=OS.get_keycode_string(settings.keys.boost).to_upper()
	fire_key=OS.get_keycode_string(settings.keys.fire).to_upper()
	$Root/Actions/Sound.icon=SOUND_OFF if settings.muted else SOUND_ON
	$Root/Actions/Fullscreen.icon=WINDOWED if settings.fullscreen else FULLSCREEN

func reset() -> void:
	notice_time=0
	notice.text=""
	track.set_run(0,0)
	$Root/Score/Progress.visible=true
	$Root/Score/NextPerk.modulate=Color.WHITE
	$Root/Stats/Style.visible=true
	if ballistic_chip!=null:
		ballistic_chip.visible=false
	reload_meter.visible=false
	reload_meter.set_state(false,0.5,0.38,0.62)
	heat_label.text=""
	show()

## Wide mode folds its style/frenzy status into the existing score header instead of adding
## a second debug overlay; the legacy perk track and fire-key prompt are hidden/replaced.
func set_wide_interceptor(text: String, color: Color, urgent: bool=false, hp: int=-1, max_hp: int=-1) -> void:
	if interceptor_alert==null:
		return
	if text=="":
		interceptor_alert.visible=false
		if interceptor_life!=null:
			interceptor_life.visible=false
		return
	interceptor_alert.visible=true
	interceptor_alert.text=text
	var tint:=color.lightened(0.22)
	if urgent:
		tint.a=0.72+0.28*absf(sin(Time.get_ticks_msec()*0.009))
	interceptor_alert.add_theme_color_override("font_color",tint)
	if interceptor_life==null:
		return
	if hp>0 and max_hp>0:
		interceptor_life.visible=true
		while interceptor_life.get_child_count()<max_hp:
			var pip:=TextureRect.new()
			pip.texture=LIFE_ICON
			pip.custom_minimum_size=Vector2(22,22)
			pip.expand_mode=TextureRect.EXPAND_IGNORE_SIZE
			pip.stretch_mode=TextureRect.STRETCH_KEEP_ASPECT_CENTERED
			pip.mouse_filter=Control.MOUSE_FILTER_IGNORE
			interceptor_life.add_child(pip)
		for i in range(interceptor_life.get_child_count()):
			var pip:=interceptor_life.get_child(i) as TextureRect
			pip.visible=i<max_hp
			pip.modulate=color.lightened(0.28) if i<hp else Color(0.36,0.41,0.5,0.4)
	else:
		interceptor_life.visible=false

func set_wide_header(style_name: String, frenzy_time: float, position_text: String="") -> void:
	if style_name=="":
		$Root/Score/Progress.visible=true
		$Root/Score/NextPerk.modulate=Color.WHITE
		$Root/Stats/Style.visible=true
		if ballistic_chip!=null:
			ballistic_chip.visible=false
		if interceptor_alert!=null:
			interceptor_alert.visible=false
		if interceptor_life!=null:
			interceptor_life.visible=false
		return
	$Root/Score/Progress.visible=false
	$Root/Stats/Style.visible=false
	heat_label.text=position_text
	$Root/Score/NextPerk.text=("FRENZY x2  %.1fs" % frenzy_time) if frenzy_time>0.0 else ("STYLE  %s" % style_name)
	$Root/Score/NextPerk.modulate=Color("#ff8ac0") if frenzy_time>0.0 else Color("#fff4dd")
	if ballistic_chip!=null:
		ballistic_chip.visible=true

func set_reload(active: bool, cursor: float, sweet_min: float, sweet_max: float) -> void:
	reload_meter.visible=active
	reload_meter.set_state(active,cursor,sweet_min,sweet_max)

func notify(message: String) -> void:
	notice.text=message
	notice.modulate.a=1
	notice_time=1.6

func set_cycle(phase: String) -> void:
	cycle_label.text=phase.to_upper()

func set_heat(level: int, pot: float) -> void:
	heat_label.text="HEAT x%d  ·  POT %d" % [level,int(pot)] if level>0 else ""
