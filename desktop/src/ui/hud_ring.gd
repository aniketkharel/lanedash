@tool
extends Control

@export var progress: float=0.0:
	set(value):
		progress=clampf(value,0,1)
		queue_redraw()
@export var accent: Color=Color("#3ef2d6"):
	set(value):
		accent=value
		queue_redraw()

func _draw() -> void:
	var radius:=minf(size.x,size.y)*0.5-4.0
	if radius<=0: return
	var center:=size*0.5
	draw_circle(center,radius+3,Color(0.025,0.033,0.07,0.67),true,-1,true)
	draw_arc(center,radius,-PI*0.5,PI*1.5,64,Color(0.30,0.42,0.50,0.62),3,true)
	if progress>0:
		draw_arc(center,radius,-PI*0.5,-PI*0.5+TAU*progress,64,accent,4,true)
