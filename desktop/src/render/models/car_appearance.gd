extends RefCounted
const PAINT = preload("res://src/render/shaders/car_paint.gdshader")
const COLORS = [Color("#69c8e0"), Color("#dc8ba4"), Color("#e8b66b"), Color("#b4a4ed"), Color("#b6e4ad")]
const NAMES = ["Glacier", "Sunset", "Amber", "Violet", "Mint"]

static func apply(car: Node3D, index: int) -> void:
	var color: Color = COLORS[clampi(index, 0, COLORS.size()-1)]
	for name in ["BodyPaint", "RoofPaint"]:
		var mesh := car.find_child(name, true, false) as MeshInstance3D
		if mesh:
			var material := ShaderMaterial.new()
			material.shader=PAINT
			material.set_shader_parameter("paint", color.lightened(0.25) if name=="RoofPaint" else color)
			mesh.material_override=material
