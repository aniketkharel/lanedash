extends CanvasLayer
var material := ShaderMaterial.new()
var hit: float = 0.0
var burn: float = 0.0
var kickoff: float = 0.0

func _ready() -> void:
	layer=0
	var overlay := ColorRect.new()
	add_child(overlay)
	overlay.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	overlay.mouse_filter=Control.MOUSE_FILTER_IGNORE
	material.shader=preload("res://src/render/shaders/screen_feedback.gdshader")
	overlay.material=material

func flash(strength: float) -> void:
	hit=maxf(hit,strength)

func kick_boost() -> void:
	kickoff=1.0

func advance(dt: float, boosting: bool, fever: bool) -> void:
	hit=move_toward(hit,0,dt*2.8)
	burn=lerpf(burn,float(boosting),1.0-exp(-10.0*dt))
	kickoff=move_toward(kickoff,0,dt*4.5)
	material.set_shader_parameter("hit",hit)
	material.set_shader_parameter("boost",burn)
	material.set_shader_parameter("kickoff",kickoff)
	material.set_shader_parameter("fever",float(fever))
