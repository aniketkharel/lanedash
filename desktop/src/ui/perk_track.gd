@tool
extends Control
const Progress = preload("res://src/game/run_progress.gd")
var distance: float=0.0
var unlocked: int=0

func set_run(value: float, count: int) -> void:
	if is_equal_approx(distance,value) and unlocked==count: return
	distance=value
	unlocked=count
	queue_redraw()

func _draw() -> void:
	var start:=Vector2(7,size.y*0.5)
	var finish:=Vector2(size.x-7,size.y*0.5)
	draw_line(start,finish,Color(0.50,0.58,0.69,0.40),2,true)
	var count:=Progress.DISTANCES.size()
	var stage:=mini(unlocked,count-1)
	var previous: float=0.0 if stage==0 else Progress.DISTANCES[stage-1]
	var current: float=Progress.DISTANCES[stage]
	var fill: float=1.0 if unlocked>=count else (float(stage)+clampf((distance-previous)/(current-previous),0,1))/count
	draw_line(start,start.lerp(finish,fill),Color("#3ef2d6"),2.5,true)
	for i in range(count):
		var center:=start.lerp(finish,float(i+1)/count)
		var active:=i<unlocked
		draw_circle(center,5,Color("#141a2a"),true,-1,true)
		draw_circle(center,3.6,Color("#3ef2d6") if active else Color("#617180"),true,-1,true)
		if i==unlocked: draw_arc(center,5.5,0,TAU,24,Color("#ffd35c"),1.3,true)
