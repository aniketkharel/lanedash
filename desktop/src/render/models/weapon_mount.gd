extends Marker3D
var remaining: float=0.0
@onready var flash: MeshInstance3D=$Flash

func _ready() -> void:
	flash.hide()
	set_process(false)

func ignite() -> void:
	remaining=0.09
	flash.scale=Vector3.ONE
	flash.show()
	set_process(true)

func _process(dt: float) -> void:
	remaining=maxf(0,remaining-dt)
	flash.scale=Vector3.ONE*(0.55+remaining/0.09*0.45)
	if remaining==0:
		flash.hide()
		set_process(false)
