extends RefCounted
## Records lightweight 20 Hz snapshots (time, lane, pos_y, boosting) and replays the best run as a PB ghost.
const DEFAULT_PATH := "user://best_ghost.dat"
const MAGIC := "LDGH1"
const SAMPLE_INTERVAL := 0.05
const MAX_SNAPSHOTS := 6000
const PB_ICON = preload("res://assets/ui/pb_icon.svg")
const GHOST_OUTLINE = preload("res://src/render/shaders/ghost_outline.gdshader")
var root: Node3D
var ghost_car: Node3D
var ghost_tag: Sprite3D
var ghost_material: StandardMaterial3D
var save_path: String=DEFAULT_PATH
var record_buffer := PackedFloat32Array()
var record_count: int=0
var record_timer: float=0.0
var recording_active: bool=false
var best_score: float=0.0
var ghost_data := PackedFloat32Array()
var ghost_duration: float=0.0
var ghost_visible: bool=false
var ghost_index: int=0
var hue_time: float=0.0

func build(parent: Node3D, geometry, model_library: Resource) -> void:
	root=Node3D.new()
	root.name="GhostReplay"
	parent.add_child(root)
	record_buffer.resize(MAX_SNAPSHOTS*4)
	ghost_car=model_library.instantiate("car")
	ghost_car.name="PBGhostCar"
	root.add_child(ghost_car)
	ghost_material=StandardMaterial3D.new()
	ghost_material.albedo_color=Color(0.42,0.95,1.0,0.10)
	ghost_material.shading_mode=BaseMaterial3D.SHADING_MODE_PER_PIXEL
	ghost_material.transparency=BaseMaterial3D.TRANSPARENCY_ALPHA
	ghost_material.diffuse_mode=BaseMaterial3D.DIFFUSE_TOON
	ghost_material.specular_mode=BaseMaterial3D.SPECULAR_TOON
	ghost_material.emission_enabled=true
	ghost_material.emission=Color(0.26,0.86,1.0)
	ghost_material.emission_energy_multiplier=0.14
	var outline:=ShaderMaterial.new()
	outline.shader=GHOST_OUTLINE
	outline.set_shader_parameter("outline_width",0.010)
	outline.set_shader_parameter("outline_alpha",0.22)
	ghost_material.next_pass=outline
	for mesh in ghost_car.find_children("*","MeshInstance3D",true,false):
		var mi:=mesh as MeshInstance3D
		if mi.mesh==null:
			continue
		for surface in range(mi.mesh.get_surface_count()):
			mi.set_surface_override_material(surface,ghost_material)
	ghost_tag=Sprite3D.new()
	ghost_tag.name="GhostIcon"
	ghost_tag.texture=PB_ICON
	ghost_tag.pixel_size=0.0075
	ghost_tag.modulate=Color(1,1,1,0.42)
	ghost_tag.billboard=BaseMaterial3D.BILLBOARD_ENABLED
	ghost_tag.shaded=false
	ghost_tag.position=Vector3(0,1.72,0)
	ghost_car.add_child(ghost_tag)
	ghost_car.visible=false

func load_best(path: String=DEFAULT_PATH) -> bool:
	if not FileAccess.file_exists(path):
		return false
	var file:=FileAccess.open(path,FileAccess.READ)
	if file==null:
		return false
	var magic:=file.get_buffer(MAGIC.length()).get_string_from_utf8()
	if magic!=MAGIC:
		return false
	var score:=file.get_double()
	var count:=int(file.get_32())
	if count<=0 or count>MAX_SNAPSHOTS:
		return false
	var raw:=file.get_buffer(count*16)
	if raw.size()!=count*16:
		return false
	var data:=raw.to_float32_array()
	if data.size()!=count*4:
		return false
	ghost_data=data
	best_score=score
	ghost_duration=float(ghost_data[(count-1)*4])
	ghost_index=0
	return true

func save_best(path: String=save_path, count: int=0) -> bool:
	var use_count:=count if count>0 else record_count
	if use_count<=1:
		return false
	var file:=FileAccess.open(path,FileAccess.WRITE)
	if file==null:
		return false
	file.store_buffer(MAGIC.to_utf8_buffer())
	file.store_double(best_score)
	file.store_32(use_count)
	var data:=record_buffer.slice(0,use_count*4)
	file.store_buffer(data.to_byte_array())
	file.close()
	return true

func begin_run(record_run: bool=true) -> void:
	record_count=0
	record_timer=0.0
	recording_active=record_run
	ghost_index=0
	ghost_visible=false
	if ghost_car:
		ghost_car.visible=false

func record_frame(dt: float, elapsed: float, lane: float, pos_y: float, boosting: bool) -> void:
	if not recording_active:
		return
	record_timer-=dt
	if record_timer>0.0:
		return
	record_timer+=SAMPLE_INTERVAL
	if record_count>=MAX_SNAPSHOTS:
		recording_active=false
		return
	if record_count==0 and elapsed>0.0:
		# Anchor the first snapshot at the run origin so playback starts immediately.
		var base:=record_count*4
		record_buffer[base]=0.0
		record_buffer[base+1]=0.0
		record_buffer[base+2]=0.0
		record_buffer[base+3]=0.0
		record_count+=1
	var offset:=record_count*4
	if offset+4>record_buffer.size():
		recording_active=false
		return
	record_buffer[offset]=elapsed
	record_buffer[offset+1]=clampf(lane,-3.3,3.3)
	record_buffer[offset+2]=maxf(0.0,pos_y)
	record_buffer[offset+3]=1.0 if boosting else 0.0
	record_count+=1

func end_run(score: float) -> bool:
	if not recording_active:
		return false
	recording_active=false
	if record_count<2 or score<=best_score:
		return false
	best_score=score
	ghost_data=record_buffer.slice(0,record_count*4)
	ghost_duration=float(ghost_data[(record_count-1)*4])
	ghost_index=0
	save_best(save_path,record_count)
	return true

func update_ghost(elapsed: float) -> void:
	if ghost_car==null:
		return
	var count: int=int(ghost_data.size()/4)
	if count<2 or elapsed<0.0 or elapsed>ghost_duration:
		ghost_car.visible=false
		ghost_visible=false
		return
	while ghost_index<count-2 and float(ghost_data[(ghost_index+1)*4])<=elapsed:
		ghost_index+=1
	var i0:=ghost_index*4
	var i1: int=mini(i0+4,ghost_data.size()-4)
	var t0:=float(ghost_data[i0])
	var t1:=float(ghost_data[i1])
	var span:=maxf(t1-t0,0.0001)
	var alpha:=clampf((elapsed-t0)/span,0.0,1.0)
	var lane:=lerpf(float(ghost_data[i0+1]),float(ghost_data[i1+1]),alpha)
	var y:=lerpf(float(ghost_data[i0+2]),float(ghost_data[i1+2]),alpha)
	var boosting:=float(ghost_data[i0+3])>0.5 or float(ghost_data[i1+3])>0.5
	ghost_car.position=Vector3(lane*2.35,y,0.0)
	ghost_car.visible=true
	ghost_visible=true
	hue_time+=0.016
	ghost_material.albedo_color=Color(0.42,0.95,1.0,0.14 if boosting else 0.09)
	if ghost_tag:
		ghost_tag.modulate=Color(1,1,1,0.52) if boosting else Color(1,1,1,0.36)

func hide_ghost() -> void:
	ghost_visible=false
	if ghost_car:
		ghost_car.visible=false
