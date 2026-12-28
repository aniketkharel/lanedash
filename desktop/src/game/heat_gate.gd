extends RefCounted
## Pooled mid-run risk/reward heat gates: BANK (lock in heat pot), KEEP (neutral) or PUSH (raise heat).
const SignFont = preload("res://assets/fonts/bungee-400.woff2")
const FIRST_GATE := 220.0
const INTERVAL := 360.0
const SPAWN_Z := -95.0
var root: Node3D
var gate: Node3D
var geometry
var active: bool=false
var resolved: bool=false
var next_gate_distance: float=FIRST_GATE

func build(parent: Node3D, shared_geometry) -> void:
	geometry=shared_geometry
	root=Node3D.new()
	root.name="HeatGates"
	parent.add_child(root)
	gate=Node3D.new()
	gate.name="HeatGate"
	root.add_child(gate)
	gate.visible=false
	var steel:=Color("#2a3654")
	var dark:=Color("#141c30")
	for side in [-1,1]:
		geometry.box(gate,Vector3(0.26,6.35,0.26),Vector3(float(side)*5.05,3.175,0),steel,0.04)
		geometry.box(gate,Vector3(0.50,0.34,0.50),Vector3(float(side)*5.05,0.17,0),dark,0.035)
	geometry.box(gate,Vector3(10.5,0.24,0.28),Vector3(0,6.28,0),steel,0.04)
	geometry.box(gate,Vector3(10.2,0.06,0.08),Vector3(0,6.43,0.15),Color("#57f6e6"))
	var lanes_data: Array=[
		{"x":-2.35,"text":"BANK","color":Color("#3ef2d6")},
		{"x":0.0,"text":"KEEP","color":Color("#9aa3bd")},
		{"x":2.35,"text":"PUSH","color":Color("#ff5f9e")},
	]
	for data in lanes_data:
		var x: float=float(data.x)
		var tint: Color=data.color
		geometry.box(gate,Vector3(2.18,0.88,0.14),Vector3(x,5.56,0.02),Color("#10182b"),0.035)
		geometry.box(gate,Vector3(2.02,0.06,0.05),Vector3(x,5.96,0.12),tint)
		geometry.box(gate,Vector3(2.02,0.06,0.05),Vector3(x,5.16,0.12),tint)
		geometry.box(gate,Vector3(0.06,0.78,0.05),Vector3(x-0.99,5.56,0.12),tint)
		geometry.box(gate,Vector3(0.06,0.78,0.05),Vector3(x+0.99,5.56,0.12),tint)
		var label:=Label3D.new()
		label.text=str(data.text)
		label.font=SignFont
		label.font_size=64
		label.pixel_size=0.0058
		label.modulate=tint.lightened(0.25)
		label.outline_modulate=Color("#0a0a0f")
		label.outline_size=12
		label.position=Vector3(x,5.56,0.13)
		gate.add_child(label)
		# Road-level lane markers frame the choice.
		for z in [-0.75,0.75]:
			geometry.box(gate,Vector3(2.12,0.035,0.16),Vector3(x,0.035,z),tint)
		geometry.box(gate,Vector3(0.12,0.035,1.65),Vector3(x-1.0,0.035,0),tint)
		geometry.box(gate,Vector3(0.12,0.035,1.65),Vector3(x+1.0,0.035,0),tint)

func reset() -> void:
	active=false
	resolved=false
	next_gate_distance=FIRST_GATE
	if gate:
		gate.visible=false
		gate.position=Vector3(0,0,SPAWN_Z)

func advance(dt: float, dx: float, travel: float, car_x: float, allow_spawn: bool=true) -> String:
	if not active:
		if allow_spawn and travel>=next_gate_distance:
			active=true
			resolved=false
			gate.visible=true
			gate.position=Vector3(0,0,SPAWN_Z)
			return "spawn"
		return ""
	gate.position.z+=dx
	if not resolved and gate.position.z>=0.0:
		resolved=true
		active=false
		gate.visible=false
		next_gate_distance=travel+INTERVAL
		if car_x<-0.55:
			return "bank"
		if car_x>0.55:
			return "push"
		return "keep"
	return ""
