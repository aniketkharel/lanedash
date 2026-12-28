extends RefCounted
## Low roadside architecture, built once per recycled scenery chunk.
const Geometry = preload("res://src/render/models/shared.gd")
const DisplayFont = preload("res://assets/fonts/chakra-petch-700.woff2")

static func build(geometry: Geometry, variant: int) -> Node3D:
	var stop:=Node3D.new()
	stop.name="ServiceStop"
	var wall:=Color("#514e56")
	var trim:=Color("#384b4e")
	var dark:=Color("#282a35")
	var glass:=Color("#b19777")
	var sign_color:=Color("#a6c6bc")
	var names:=["PIT STOP","ARCADE","MOTOR SHOP"]
	var width:=7.0 if variant==1 else 8.5
	geometry.box(stop,Vector3(width+4,0.10,10.0),Vector3(0,0.04,0),Color("#35343e"),0.025)
	geometry.box(stop,Vector3(width,3.0,5.6),Vector3(0,1.55,-1.2),wall,0.055)
	geometry.box(stop,Vector3(width+0.35,0.22,5.95),Vector3(0,3.15,-1.2),dark,0.045)
	geometry.box(stop,Vector3(width+0.40,0.20,1.7),Vector3(0,2.45,2.35),trim,0.04)
	geometry.box(stop,Vector3(width+0.33,0.065,0.07),Vector3(0,2.46,3.24),sign_color)
	for x in [-2.65,2.65]:
		if variant==2 and x>0.0:
			_garage_door(stop,geometry,x,dark)
		else:
			_window(stop,geometry,x,dark,glass,variant)
		geometry.box(stop,Vector3(0.10,2.45,0.10),Vector3(x*1.35,1.22,3.02),trim,0.025)
	geometry.box(stop,Vector3(1.35,2.07,0.12),Vector3(0,1.08,1.68),dark,0.032)
	geometry.box(stop,Vector3(1.05,1.64,0.08),Vector3(0,1.23,1.75),Color("#708484"))
	geometry.box(stop,Vector3(3.2,0.8,0.14),Vector3(0,3.55,1.56),dark,0.035)
	var label:=Label3D.new()
	label.text=names[variant]
	label.font=DisplayFont
	label.font_size=64
	label.pixel_size=0.0045
	label.modulate=sign_color
	label.outline_size=5
	label.outline_modulate=Color("#0a0a0f")
	label.position=Vector3(0,3.55,1.66)
	stop.add_child(label)
	geometry.box(stop,Vector3(1.30,0.47,0.9),Vector3(2.0,3.48,-1.5),trim,0.035)
	# Small parking markings lend scale without adding bright signage.
	for x in [-3.6,-1.8,1.8,3.6]:
		geometry.box(stop,Vector3(0.06,0.015,1.5),Vector3(x,0.10,4.0),Color("#78747a"))
	if variant==0:
		# Two fuel pumps and a low protective island outside the store.
		geometry.box(stop,Vector3(3.6,0.15,1.25),Vector3(1.4,0.11,4.2),trim,0.025)
		for x in [0.25,2.55]:
			geometry.box(stop,Vector3(0.64,1.40,0.54),Vector3(x,0.84,4.2),Color("#62696b"),0.03)
			geometry.box(stop,Vector3(0.50,0.34,0.08),Vector3(x,1.14,4.50),dark,0.018)
			geometry.box(stop,Vector3(0.38,0.20,0.08),Vector3(x,1.14,4.55),Color("#91a7a1"))
	elif variant==1:
		# Arcade marquee and a pair of recessed cabinet silhouettes.
		geometry.box(stop,Vector3(5.6,0.15,0.18),Vector3(0,2.70,1.75),Color("#ba9c78"),0.02)
	if variant!=0:
		_parked_car(stop,geometry,variant)
	return stop

static func _window(stop: Node3D, geometry: Geometry, x: float, dark: Color, glass: Color, variant: int) -> void:
	geometry.box(stop,Vector3(2.15,1.48,0.08),Vector3(x,1.12,1.65),dark,0.025)
	geometry.box(stop,Vector3(1.92,1.23,0.09),Vector3(x,1.12,1.71),glass)
	if variant==1:
		for offset in [-0.50,0.50]:
			geometry.box(stop,Vector3(0.38,0.80,0.045),Vector3(x+offset,0.93,1.77),Color("#39484b"))
			geometry.box(stop,Vector3(0.27,0.20,0.045),Vector3(x+offset,1.10,1.80),Color("#85b1a7"))
	else:
		geometry.box(stop,Vector3(1.78,0.25,0.045),Vector3(x,0.64,1.77),Color("#806b57"))
	var glare:=geometry.box(stop,Vector3(0.08,0.76,0.018),Vector3(x-0.52,1.25,1.777),Color("#d3bd99"))
	glare.rotation.z=-0.60
	geometry.box(stop,Vector3(0.055,1.25,0.07),Vector3(x,1.12,1.81),dark)
	geometry.box(stop,Vector3(1.95,0.055,0.07),Vector3(x,1.12,1.81),dark)

static func _garage_door(stop: Node3D, geometry: Geometry, x: float, dark: Color) -> void:
	geometry.box(stop,Vector3(2.65,2.25,0.09),Vector3(x,1.19,1.65),dark,0.035)
	geometry.box(stop,Vector3(2.42,2.08,0.08),Vector3(x,1.19,1.72),Color("#68636b"),0.025)
	for i in range(7):
		geometry.box(stop,Vector3(2.35,0.04,0.035),Vector3(x,0.27+float(i)*0.30,1.78),dark)
	geometry.box(stop,Vector3(0.54,0.10,0.10),Vector3(x,0.54,1.82),Color("#a5a4a0"),0.015)
static func _parked_car(stop: Node3D, geometry: Geometry, variant: int) -> void:
	var parked:=Node3D.new()
	parked.name="ParkedCar"
	parked.position=Vector3(-4.3,0.11,3.0)
	parked.rotation.y=PI*0.42
	stop.add_child(parked)
	var paint:=Color("#55676b") if variant==1 else Color("#665c58")
	var dark:=Color("#272b32")
	geometry.box(parked,Vector3(1.48,0.52,2.8),Vector3(0,0.45,0),paint,0.035)
	geometry.box(parked,Vector3(1.30,0.43,1.34),Vector3(0,0.92,-0.10),paint.lightened(0.08),0.025)
	geometry.box(parked,Vector3(1.15,0.33,0.06),Vector3(0,0.93,0.60),Color("#39434b"),0.018)
	geometry.box(parked,Vector3(1.15,0.33,0.06),Vector3(0,0.93,-0.80),Color("#39434b"),0.018)
	geometry.box(parked,Vector3(1.49,0.15,0.12),Vector3(0,0.28,1.43),dark,0.02)
	for x in [-0.75,0.75]:
		for z in [-0.91,0.91]:
			var wheel:=geometry.cylinder(parked,0.28,0.28,0.17,Vector3(x,0.30,z),dark,0.018)
			wheel.rotation.z=PI*0.5