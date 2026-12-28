@tool
extends Node3D
## Shared pickup styling and readable idle motion.
const InkOutline = preload("res://src/render/shaders/ink_outline.gdshader")
static var materials: Dictionary={}
static var outline: ShaderMaterial

@export_range(0.0, 1.0, 0.01) var emission_boost: float = 0.35:
	set(value):
		emission_boost = value
		_apply()
@export_range(0.0, 1.0, 0.01) var max_metallic: float = 0.12:
	set(value):
		max_metallic = value
		_apply()

@export_range(0.0, 1.0, 0.01) var idle_sway: float=0.0
@export_range(0.0, 0.15, 0.005) var idle_bob: float=0.0
var visual: Node3D
var rest_position: Vector3
var rest_rotation: Vector3
var phase: float=0.0

func _ready() -> void:
	visual=get_node_or_null("Visual") as Node3D
	if visual:
		rest_position=visual.position
		rest_rotation=visual.rotation
	_apply()

func advance(delta: float) -> void:
	if visual==null:
		return
	phase=fposmod(phase+delta*2.6,TAU)
	visual.rotation.y=rest_rotation.y+sin(phase)*idle_sway
	visual.position.y=rest_position.y+sin(phase*2.0)*idle_bob

func _apply() -> void:
	if not is_inside_tree():
		return
	if outline==null:
		outline=ShaderMaterial.new()
		outline.shader=InkOutline
		outline.set_shader_parameter("outline_width",0.022)
	for node in find_children("*", "MeshInstance3D", true, false):
		var mesh := node as MeshInstance3D
		if mesh == null or mesh.mesh == null:
			continue
		for surface in range(mesh.mesh.get_surface_count()):
			var base := mesh.mesh.surface_get_material(surface) as StandardMaterial3D
			if base == null:
				continue
			var key: String="%d/%s/%s" % [base.get_instance_id(), emission_boost, max_metallic]
			if not materials.has(key):
				var tuned := base.duplicate() as StandardMaterial3D
				tuned.metallic=minf(tuned.metallic,max_metallic)
				tuned.emission_enabled=true
				tuned.emission=tuned.albedo_color
				tuned.emission_energy_multiplier=emission_boost
				tuned.diffuse_mode=BaseMaterial3D.DIFFUSE_TOON
				tuned.specular_mode=BaseMaterial3D.SPECULAR_TOON
				tuned.next_pass=outline
				materials[key]=tuned
			mesh.set_surface_override_material(surface,materials[key])