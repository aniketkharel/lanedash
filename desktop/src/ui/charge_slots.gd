@tool
extends Control
@export var icon: Texture2D:
	set(value):
		icon=value
		queue_redraw()
@export_range(1, 8) var capacity: int=3:
	set(value):
		capacity=value
		queue_redraw()
@export var charges: int=0:
	set(value):
		charges=value
		queue_redraw()
var infinite: bool=false

func set_charges(value: int, unlimited: bool=false) -> void:
	if charges==value and infinite==unlimited: return
	charges=value
	infinite=unlimited
	queue_redraw()

func _draw() -> void:
	if icon==null: return
	var step:=minf(size.x/capacity,24.0)
	var width:=step*capacity
	for i in range(capacity):
		var active:=i<charges or infinite
		var rect:=Rect2(Vector2((size.x-width)*0.5+i*step+1,1),Vector2(step-2,size.y-2))
		var ratio:=minf(rect.size.x/icon.get_width(),rect.size.y/icon.get_height())
		var icon_size:=Vector2(icon.get_size())*ratio
		draw_texture_rect(icon,Rect2(rect.get_center()-icon_size*0.5,icon_size),false,Color.WHITE if active else Color(0.66,0.70,0.79,0.50))
