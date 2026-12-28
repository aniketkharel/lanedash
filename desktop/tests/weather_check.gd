extends SceneTree
const Weather=preload("res://src/render/weather_director.gd")
const DayCycle=preload("res://src/render/day_cycle.gd")

func _initialize() -> void:
	call_deferred("run")

func run() -> void:
	assert(Weather.sample(0.0,2).phase=="clear")
	assert(Weather.sample(30.0,2).rain>0.99)
	assert(Weather.sample(30.0,3).mist>0.99)
	assert(Weather.sample(60.0,2).phase=="clear")
	assert(Weather.sample(86.0,2).phase=="mist")
	var parent:=Node3D.new()
	root.add_child(parent)
	var weather:=Weather.new()
	weather.build(parent)
	var count:=get_node_count()
	weather.reset(2)
	for tick in range(720):
		var elapsed:=float(tick)*0.25
		var theme:=DayCycle.sample(DayCycle.RACE_START_SECONDS+elapsed)
		var near_color: Color=theme.asphalt_near
		var day_phase: String=theme.phase
		weather.compose(theme,elapsed,true)
		weather.animate(elapsed,elapsed*30.0)
		var expected:=Weather.sample(elapsed,2)
		assert(weather.phase==expected.phase)
		assert(is_equal_approx(weather.rain,float(expected.rain)))
		assert(is_equal_approx(weather.mist,float(expected.mist)))
		assert(theme.asphalt_near==near_color and theme.phase==day_phase)
		assert(get_node_count()==count)
	weather.reset(2)
	assert(weather.phase=="clear" and not weather.rain_instance.visible and not weather.dust_instance.visible)
	assert(weather.rain_instance.multimesh.instance_count==Weather.RAIN_COUNT)
	assert(weather.dust_instance.multimesh.instance_count==Weather.DUST_COUNT)
	print("WEATHER PASSED: deterministic transitions, preserved day phase and near-road colors, constant particle batches")
	quit()