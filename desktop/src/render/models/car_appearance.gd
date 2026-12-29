extends RefCounted
const PAINT = preload("res://src/render/shaders/car_paint.gdshader")
const INK = preload("res://src/render/shaders/ink_outline.gdshader")
const GLASS = preload("res://src/render/shaders/car_glass.gdshader")
const COLORS = [Color("#45bace"), Color("#dc8ba4"), Color("#e8b66b"), Color("#b4a4ed"), Color("#b6e4ad")]
const NAMES = ["Glacier", "Sunset", "Amber", "Violet", "Mint"]
static var paint_cache: Dictionary={}
static var ink_pass: ShaderMaterial
static var glass_cache: Dictionary={}

static func apply(car: Node3D, index: int) -> void:
	index=clampi(index,0,COLORS.size()-1)
	var procedural_visual=car.get_node_or_null("Visual")
	if procedural_visual!=null and procedural_visual.has_method("apply_paint"):
		if procedural_visual.has_method("ensure_built"):
			procedural_visual.ensure_built()
		procedural_visual.apply_paint(index)
		return
	var color: Color=COLORS[index]
	if ink_pass==null:
		ink_pass=ShaderMaterial.new()
		ink_pass.shader=INK
		ink_pass.set_shader_parameter("outline_width",0.014)
	# Apply the comic finish to the named paint and glass surfaces of the imported car.
	for mesh in car.find_children("*","MeshInstance3D",true,false):
		if mesh.mesh==null: continue
		for surface in range(mesh.mesh.get_surface_count()):
			var source:=mesh.mesh.surface_get_material(surface) as StandardMaterial3D
			if source==null: continue
			var name:=source.resource_name
			if name=="Smoked blue glass":
				var glass_key:=source.get_instance_id()
				if not glass_cache.has(glass_key):
					var glass:=ShaderMaterial.new()
					glass.shader=GLASS
					glass.set_shader_parameter("glass_color",source.albedo_color)
					glass_cache[glass_key]=glass
				mesh.set_surface_override_material(surface,glass_cache[glass_key])
				continue
			if name not in ["Lagoon cyan paint","Roof cyan","Shadow teal paint"]: continue
			var key: String="%d/%d"%[source.get_instance_id(),index]
			if not paint_cache.has(key):
				var paint:=source.duplicate() as StandardMaterial3D
				if index!=0:
					paint.albedo_color=color.lightened(0.28) if name=="Roof cyan" else color.darkened(0.31) if name=="Shadow teal paint" else color
				# A restrained color fill keeps the silhouette readable under sunset backlighting.
				paint.emission_enabled=true
				paint.emission=paint.albedo_color
				paint.emission_energy_multiplier=0.36
				paint.metallic=source.metallic*0.65
				paint.diffuse_mode=BaseMaterial3D.DIFFUSE_TOON
				paint.specular_mode=BaseMaterial3D.SPECULAR_TOON
				paint.next_pass=ink_pass
				paint_cache[key]=paint
			mesh.set_surface_override_material(surface,paint_cache[key])
	# Older or independently authored models can still use the existing paint-slot convention.
	for name in ["BodyPaint","RoofPaint"]:
		var mesh:=car.find_child(name,true,false) as MeshInstance3D
		if mesh:
			var material:=ShaderMaterial.new()
			material.shader=PAINT
			material.set_shader_parameter("paint",color.lightened(0.25) if name=="RoofPaint" else color)
			mesh.material_override=material
