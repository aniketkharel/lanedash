extends Control
## Compact inked active-reload slider sized to match the ammo pill.

const DisplayFont = preload("res://assets/fonts/chakra-petch-700.woff2")
var active: bool=false
var cursor: float=0.5
var sweet_min: float=0.38
var sweet_max: float=0.62
var _bg: StyleBoxFlat
var _sweet_border: StyleBoxFlat
var _sweet_fill: StyleBoxFlat
var _cursor_outer: StyleBoxFlat
var _cursor_inner: StyleBoxFlat

func _ready() -> void:
	_bg=StyleBoxFlat.new()
	_bg.bg_color=Color(0.035,0.06,0.11,0.94)
	_bg.border_color=Color(0.28,0.42,0.52,0.95)
	_bg.set_border_width_all(1)
	_bg.set_corner_radius_all(10)
	_sweet_border=StyleBoxFlat.new()
	_sweet_border.bg_color=Color("#ffd35c")
	_sweet_border.border_color=Color("#0a0a0f")
	_sweet_border.set_border_width_all(2)
	_sweet_border.set_corner_radius_all(5)
	_sweet_fill=StyleBoxFlat.new()
	_sweet_fill.bg_color=Color("#fff0b5")
	_sweet_fill.set_corner_radius_all(3)
	_cursor_outer=StyleBoxFlat.new()
	_cursor_outer.bg_color=Color("#0a0a0f")
	_cursor_outer.set_corner_radius_all(4)
	_cursor_inner=StyleBoxFlat.new()
	_cursor_inner.bg_color=Color("#f4fffe")
	_cursor_inner.set_corner_radius_all(2)

func set_state(is_active: bool, cursor_value: float, sweet_lo: float, sweet_hi: float) -> void:
	active=is_active
	cursor=clampf(cursor_value,0.0,1.0)
	sweet_min=clampf(sweet_lo,0.0,1.0)
	sweet_max=clampf(sweet_hi,0.0,1.0)
	queue_redraw()

func _draw() -> void:
	if not active or _bg==null:
		return
	var w:=size.x
	draw_string(DisplayFont,Vector2(2.0,11.0),"ACTIVE RELOAD  [F]",HORIZONTAL_ALIGNMENT_LEFT,-1,10,Color("#dbe7f2"))
	var bar:=Rect2(2.0,18.0,w-4.0,20.0)
	draw_style_box(_bg,bar)
	var sx:=bar.position.x+bar.size.x*sweet_min
	var sw:=bar.size.x*(sweet_max-sweet_min)
	draw_style_box(_sweet_border,Rect2(sx-1.0,bar.position.y-1.0,sw+2.0,bar.size.y+2.0))
	draw_style_box(_sweet_fill,Rect2(sx+2.5,bar.position.y+3.5,maxf(2.0,sw-5.0),bar.size.y-7.0))
	for i in range(1,10):
		if float(i)/10.0>=sweet_min and float(i)/10.0<=sweet_max:
			continue
		var tx:=bar.position.x+bar.size.x*float(i)/10.0
		draw_line(Vector2(tx,bar.position.y+3.5),Vector2(tx,bar.end.y-3.5),Color(0.55,0.64,0.74,0.28),1.2)
	var cx:=bar.position.x+bar.size.x*cursor
	draw_style_box(_cursor_outer,Rect2(cx-3.0,14.0,6.0,28.0))
	draw_style_box(_cursor_inner,Rect2(cx-1.2,16.0,2.4,24.0))
