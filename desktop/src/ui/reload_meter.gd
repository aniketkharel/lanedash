extends Control
## Comic-inked active reload slider drawn above the bottom HUD.

const DisplayFont = preload("res://assets/fonts/chakra-petch-700.woff2")
var active: bool=false
var cursor: float=0.5
var sweet_min: float=0.38
var sweet_max: float=0.62

func set_state(is_active: bool, cursor_value: float, sweet_lo: float, sweet_hi: float) -> void:
	active=is_active
	cursor=clampf(cursor_value,0.0,1.0)
	sweet_min=clampf(sweet_lo,0.0,1.0)
	sweet_max=clampf(sweet_hi,0.0,1.0)
	queue_redraw()

func _draw() -> void:
	if not active:
		return
	var ink:=Color("#0a0a0f")
	var bar:=Rect2(10.0,20.0,size.x-20.0,22.0)
	draw_rect(Rect2(bar.position-Vector2(3.0,3.0),bar.size+Vector2(6.0,6.0)),ink)
	draw_rect(bar,Color("#141b2b"))
	var sx:=bar.position.x+bar.size.x*sweet_min
	var sw:=bar.size.x*(sweet_max-sweet_min)
	draw_rect(Rect2(sx,bar.position.y,sw,bar.size.y),Color("#ffd35c"))
	draw_rect(Rect2(sx+2.0,bar.position.y+2.0,sw-4.0,bar.size.y-4.0),Color("#fff0b5"))
	draw_rect(Rect2(sx,bar.position.y,sw,bar.size.y),ink,false,2.0)
	for i in range(1,10):
		var tx:=bar.position.x+bar.size.x*float(i)/10.0
		draw_line(Vector2(tx,bar.position.y+2.0),Vector2(tx,bar.end.y-2.0),Color(0.04,0.04,0.06,0.55),1.5)
	draw_rect(Rect2(bar.position,bar.size),ink,false,2.0)
	var cx:=bar.position.x+bar.size.x*cursor
	draw_rect(Rect2(cx-5.0,14.0,10.0,34.0),ink)
	draw_rect(Rect2(cx-2.0,17.0,4.0,28.0),Color("#f4fffe"))
	var label:="ACTIVE RELOAD  [F]"
	draw_string(DisplayFont,Vector2(12.0,14.0),label,HORIZONTAL_ALIGNMENT_LEFT,-1,12,Color("#f0f6ff"))
