extends SceneTree
## Headless checks for the baked LINEAR 7-lane RoadGenerator tile and loop seam.
## Run: godot --headless --path desktop --script res://tests/wide_track_check.gd
const TrackPath = preload("res://src/render/routes/track_path.gd")

func _initialize() -> void:
	call_deferred("_run")

func _run() -> void:
	var scene_text:=FileAccess.get_file_as_string("res://assets/models/roads/wide_course.tscn")
	assert(scene_text.length()>0 and not scene_text.contains("addons/"))
	var scene:=load("res://assets/models/roads/wide_course.tscn").instantiate() as Node3D
	get_root().add_child(scene)
	assert(int(scene.get_meta("lane_count"))==7)
	assert(is_equal_approx(float(scene.get_meta("lane_width")),2.35))
	assert(is_equal_approx(float(scene.get_meta("shoulder_width")),0.975))
	var mesh_node:=scene.get_node("RoadMesh") as MeshInstance3D
	assert(mesh_node!=null and mesh_node.mesh!=null)
	var mesh: Mesh=mesh_node.mesh
	assert(mesh.get_surface_count()>=10)
	var vertex_total:=0
	var lateral_min:=1.0e9
	var lateral_max:=-1.0e9
	var bounds:=mesh.get_aabb()
	for surface_index in range(mesh.get_surface_count()):
		var arrays:Array=mesh.surface_get_arrays(surface_index)
		var uv2=arrays[Mesh.ARRAY_TEX_UV2] as PackedVector2Array
		var verts=arrays[Mesh.ARRAY_VERTEX] as PackedVector3Array
		assert(uv2!=null and uv2.size()==verts.size())
		vertex_total+=verts.size()
		for uv in uv2:
			lateral_min=minf(lateral_min,uv.x)
			lateral_max=maxf(lateral_max,uv.x)
	assert(vertex_total>5000)
	assert(absf(lateral_min+9.2)<0.08 and absf(lateral_max-9.2)<0.08)
	# Straight 300 m tile: 18.4 m wide, z = 40 .. -260.
	assert(absf(bounds.position.z+260.0)<0.2 and absf(bounds.end.z-40.0)<0.2)
	assert(absf(bounds.position.x+9.2)<0.2 and absf(bounds.end.x-9.2)<0.2)
	var path=TrackPath.new(load("res://assets/models/roads/wide_course_centerline.tres") as Curve3D)
	assert(absf(path.arc_length-300.0)<0.2)
	var lane_centers: Array=[-7.05,-4.70,-2.35,0.0,2.35,4.70,7.05]
	for s in [0.0,30.0,90.0,150.0,210.0,270.0,299.5]:
		var frame:Transform3D=path.frame_at(float(s))
		# Linear course: every frame is a pure translation with identity orientation.
		assert(frame.origin.distance_to(Vector3(0,0,40.0-float(s)))<0.08)
		assert(frame.basis.z.z>0.999 and frame.basis.x.x>0.999 and frame.basis.y.y>0.999)
		for i in range(lane_centers.size()-1):
			var a:Vector3=path.map(float(s),float(lane_centers[i]),0.0)
			var b:Vector3=path.map(float(s),float(lane_centers[i+1]),0.0)
			assert(absf(a.distance_to(b)-2.35)<0.03)
		var left_edge:Vector3=path.map(float(s),-8.225,0.0)
		var right_edge:Vector3=path.map(float(s),8.225,0.0)
		assert(absf(left_edge.distance_to(right_edge)-16.45)<0.05)
	# Endless straight seam: 300 m loop shift, frames/ext transforms continuous across wrap.
	assert(path.loop_ready)
	assert(absf(path.loop_shift.z+300.0)<0.2 and absf(path.loop_shift.x)<0.01)
	var seam_before:Transform3D=path.frame_ext(path.arc_length-0.25)
	var seam_after:Transform3D=path.frame_ext(path.arc_length+0.25)
	assert(seam_before.origin.distance_to(seam_after.origin)<0.7)
	assert(seam_before.basis.z.dot(seam_after.basis.z)>0.999)
	assert(path.frame_ext(path.arc_length).origin.distance_to(path.frame_at(0.0).origin+path.loop_shift)<0.05)
	var wrap_a:Vector3=path.ext_transform(path.arc_length-0.1,-7.05,0.0).origin
	var wrap_b:Vector3=path.ext_transform(path.arc_length+0.1,-7.05,0.0).origin
	assert(wrap_a.distance_to(wrap_b)<0.35)
	print("WIDE TRACK PASSED: LINEAR lanes=7, lane_width=2.35, length=%.1f m, surfaces=%d, vertices=%d, UV2 lateral=%.2f..%.2f, loop_shift=%.1f m" % [path.arc_length,mesh.get_surface_count(),vertex_total,lateral_min,lateral_max,path.loop_shift.length()])
	scene.queue_free()
	quit()
