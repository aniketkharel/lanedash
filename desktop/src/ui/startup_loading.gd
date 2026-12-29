extends CanvasLayer
## Full-screen startup loader shown while the wide highway, Terrain3D valley and title
## backdrop build. Covers the very first frames on a cold launch, then fades into the title.

signal finished

const HUD_THEME = preload("res://assets/ui/hud_theme.tres")
const APP_ICON = preload("res://assets/ui/app_icon.png")
const CYAN = Color("#3ef2d6")
const GOLD = Color("#ffd35c")
const MUTED = Color(0.62, 0.74, 0.84, 0.9)

var _root: Control
var _bar: ProgressBar
var _status: Label
var _spinner: Label
var _target: float=0.06
var _shown: float=0.0
var _closing: bool=false
var _clock: float=0.0

func _ready() -> void:
	layer=80
	process_mode=Node.PROCESS_MODE_ALWAYS
	var root:=Control.new()
	_root=root
	root.name="Loader"
	root.theme=HUD_THEME
	root.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	root.mouse_filter=Control.MOUSE_FILTER_STOP
	add_child(root)
	var bg:=ColorRect.new()
	bg.color=Color("#080b16")
	bg.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	bg.mouse_filter=Control.MOUSE_FILTER_IGNORE
	root.add_child(bg)
	var stripe_top:=ColorRect.new()
	stripe_top.color=Color(CYAN.r,CYAN.g,CYAN.b,0.10)
	stripe_top.anchor_right=1.0
	stripe_top.offset_top=0.0
	stripe_top.offset_bottom=5.0
	stripe_top.mouse_filter=Control.MOUSE_FILTER_IGNORE
	root.add_child(stripe_top)
	var stripe_bottom:=ColorRect.new()
	stripe_bottom.color=Color(GOLD.r,GOLD.g,GOLD.b,0.12)
	stripe_bottom.anchor_top=1.0
	stripe_bottom.anchor_right=1.0
	stripe_bottom.anchor_bottom=1.0
	stripe_bottom.offset_top=-5.0
	stripe_bottom.mouse_filter=Control.MOUSE_FILTER_IGNORE
	root.add_child(stripe_bottom)
	var center:=CenterContainer.new()
	center.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	center.mouse_filter=Control.MOUSE_FILTER_IGNORE
	root.add_child(center)
	var stack:=VBoxContainer.new()
	stack.alignment=BoxContainer.ALIGNMENT_CENTER
	stack.add_theme_constant_override("separation",11)
	stack.mouse_filter=Control.MOUSE_FILTER_IGNORE
	center.add_child(stack)
	var icon_frame:=PanelContainer.new()
	icon_frame.size_flags_horizontal=Control.SIZE_SHRINK_CENTER
	icon_frame.mouse_filter=Control.MOUSE_FILTER_IGNORE
	var frame_style:=StyleBoxFlat.new()
	frame_style.bg_color=Color(0.065,0.09,0.16,0.96)
	frame_style.set_corner_radius_all(18)
	frame_style.set_border_width_all(2)
	frame_style.border_color=Color(CYAN.r,CYAN.g,CYAN.b,0.5)
	frame_style.set_content_margin_all(7)
	frame_style.shadow_color=Color(CYAN.r,CYAN.g,CYAN.b,0.2)
	frame_style.shadow_size=16
	icon_frame.add_theme_stylebox_override("panel",frame_style)
	stack.add_child(icon_frame)
	var icon:=TextureRect.new()
	icon.texture=APP_ICON
	icon.custom_minimum_size=Vector2(96,96)
	icon.expand_mode=TextureRect.EXPAND_IGNORE_SIZE
	icon.stretch_mode=TextureRect.STRETCH_KEEP_ASPECT_CENTERED
	icon.mouse_filter=Control.MOUSE_FILTER_IGNORE
	icon_frame.add_child(icon)
	var kicker:=Label.new()
	kicker.text="SCATTERSHIFT  //  WIDE HIGHWAY"
	kicker.horizontal_alignment=HORIZONTAL_ALIGNMENT_CENTER
	kicker.add_theme_font_size_override("font_size",14)
	kicker.add_theme_color_override("font_color",CYAN)
	stack.add_child(kicker)
	var heading:=Label.new()
	heading.text="LOADING HIGHWAY"
	heading.theme_type_variation=&"DisplayLabel"
	heading.horizontal_alignment=HORIZONTAL_ALIGNMENT_CENTER
	heading.add_theme_font_size_override("font_size",46)
	heading.add_theme_color_override("font_color",GOLD)
	stack.add_child(heading)
	_spinner=Label.new()
	_spinner.text="BUILDING TERRAIN + SCENERY"
	_spinner.theme_type_variation=&"StrongLabel"
	_spinner.horizontal_alignment=HORIZONTAL_ALIGNMENT_CENTER
	_spinner.add_theme_font_size_override("font_size",14)
	_spinner.add_theme_color_override("font_color",MUTED)
	stack.add_child(_spinner)
	var bar_holder:=CenterContainer.new()
	bar_holder.mouse_filter=Control.MOUSE_FILTER_IGNORE
	stack.add_child(bar_holder)
	_bar=ProgressBar.new()
	_bar.custom_minimum_size=Vector2(390,10)
	_bar.min_value=0.0
	_bar.max_value=100.0
	_bar.value=6.0
	_bar.show_percentage=false
	_bar.mouse_filter=Control.MOUSE_FILTER_IGNORE
	var bg_style:=StyleBoxFlat.new()
	bg_style.bg_color=Color(0.14,0.19,0.28,0.95)
	bg_style.set_corner_radius_all(5)
	bg_style.set_border_width_all(1)
	bg_style.border_color=Color(0.34,0.48,0.58,0.6)
	_bar.add_theme_stylebox_override("background",bg_style)
	var fill_style:=StyleBoxFlat.new()
	fill_style.bg_color=CYAN
	fill_style.set_corner_radius_all(5)
	_bar.add_theme_stylebox_override("fill",fill_style)
	bar_holder.add_child(_bar)
	_status=Label.new()
	_status.text="GET READY TO RUN  //  0%"
	_status.horizontal_alignment=HORIZONTAL_ALIGNMENT_CENTER
	_status.add_theme_font_size_override("font_size",12)
	_status.add_theme_color_override("font_color",Color(0.55,0.66,0.78,0.95))
	stack.add_child(_status)

func set_progress(done: int, total: int) -> void:
	if total<=0:
		return
	_target=clampf(float(done)/float(total),0.06,1.0)

func _process(delta: float) -> void:
	_clock+=delta
	_shown=move_toward(_shown,maxf(_shown,_target),_target-_shown if _target-_shown<0.22 else delta*1.1)
	_bar.value=_shown*100.0
	var dots:=int(_clock*3.0)%4
	_spinner.text="BUILDING TERRAIN + SCENERY"+".".repeat(dots)
	_status.text="GET READY TO RUN  //  %d%%" % roundi(_shown*100.0)
	if _closing and (_root==null or _root.modulate.a<=0.01):
		visible=false
		set_process(false)
		finished.emit()
		queue_free()

func finish() -> void:
	if _closing:
		return
	_closing=true
	_target=1.0
	_shown=1.0
	_bar.value=100.0
	_status.text="GET READY TO RUN  //  100%"
	if _root==null:
		visible=false
		queue_free()
		return
	var tween:=create_tween()
	tween.tween_property(_root,"modulate:a",0.0,0.22)
