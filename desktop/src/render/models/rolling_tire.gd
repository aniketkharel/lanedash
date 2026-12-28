extends Node3D
## Cross from an outside lane into the centre, well before reaching the car.
const CROSS_START_Z := -56.0
const CROSS_END_Z := -24.0
const RADIUS := 0.53
var start_x: float=0.0
var previous_x: float=0.0
var angle: float=0.0
@onready var wheel: Node3D=$Visual/Wheel
@onready var indicator: Label3D=$Visual/Warning

func configure(lane_x: float) -> void:
	start_x=lane_x
	previous_x=lane_x
	angle=0.0
	wheel.rotation.z=0.0
	indicator.text="<<<" if lane_x>0.0 else ">>>"
	indicator.show()

func advance(delta: float) -> void:
	var progress:=smoothstep(CROSS_START_Z,CROSS_END_Z,position.z)
	position.x=lerpf(start_x,0.0,progress)
	angle=fposmod(angle-(position.x-previous_x)/RADIUS,TAU)
	wheel.rotation.z=angle
	previous_x=position.x
	indicator.visible=position.z<CROSS_END_Z
	if indicator.visible:
		# The arrow stays readable and pulses only while the tyre is about to cross.
		indicator.modulate.a=0.65+0.35*absf(sin(position.z*0.24+delta))