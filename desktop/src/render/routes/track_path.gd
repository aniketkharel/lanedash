extends RefCounted
## Road-coordinate layer for curved tracks.
##   s = metres along the centreline in the race direction
##   u = lateral offset from the centreline (+ = right)
##   h = height above the local road surface
## Frames use local -Z as forward, +X as right and +Y as up, matching the game camera.
const DEFAULT_CENTERLINE = preload("res://assets/models/roads/wide_course_centerline.tres")
const SAMPLE_STEP := 0.5

var curve: Curve3D
var arc_length: float=0.0
var loop_shift: Vector3=Vector3.ZERO
var loop_ready: bool=false
var _positions: PackedVector3Array=PackedVector3Array()
var _frames: Array[Transform3D]=[]

func _init(centerline: Curve3D=null) -> void:
	curve=centerline if centerline!=null else DEFAULT_CENTERLINE
	arc_length=curve.get_baked_length() if curve!=null else 0.0
	_build_cache()
	_configure_loop()

func _build_cache() -> void:
	_positions=PackedVector3Array()
	_frames.clear()
	if curve==null or arc_length<=0.0:
		return
	var count:=ceili(arc_length/SAMPLE_STEP)+1
	_positions.resize(count)
	for i in range(count):
		var dist:=minf(float(i)*SAMPLE_STEP,arc_length)
		_positions[i]=curve.sample_baked(dist,true)
	for i in range(count):
		var prev: Vector3=_positions[maxi(i-1,0)]
		var next: Vector3=_positions[mini(i+1,count-1)]
		var tangent:Vector3=(next-prev)
		if tangent.length()<0.00001:
			tangent=Vector3(0,0,-1)
		tangent=tangent.normalized()
		_frames.append(_frame_from_tangent(tangent,_positions[i]))

static func _frame_from_tangent(tangent: Vector3, origin: Vector3) -> Transform3D:
	var forward:=tangent.normalized()
	var right:=forward.cross(Vector3.UP)
	if right.length()<0.0001:
		right=Vector3(1,0,0)
	right=right.normalized()
	var up:=right.cross(forward).normalized()
	return Transform3D(Basis(right,up,-forward),origin)

## Frame at arc distance s. Basis columns are right/up/back (forward = -Z).
func frame_at(s: float) -> Transform3D:
	if _frames.is_empty():
		return Transform3D.IDENTITY
	if s<=0.0:
		return _frames[0]
	if s>=arc_length:
		return _frames[_frames.size()-1]
	var exact:=s/SAMPLE_STEP
	var i0:=clampi(floori(exact),0,_frames.size()-1)
	var i1:=mini(i0+1,_frames.size()-1)
	var t:=exact-float(i0)
	if t<=0.00001:
		return _frames[i0]
	var a:=_frames[i0]
	var b:=_frames[i1]
	var basis:=a.basis.slerp(b.basis,t).orthonormalized()
	return Transform3D(basis,a.origin.lerp(b.origin,t))

## Map track coordinates (s,u,h) to baked track space.
func map(s: float, u: float, h: float=0.0) -> Vector3:
	return frame_at(s)*Vector3(u,h,0.0)

## Object transform aligned with the road tangent at (s,u,h) in baked track space.
func track_transform(s: float, u: float, h: float=0.0, extra_yaw: float=0.0) -> Transform3D:
	var local:=Transform3D(Basis(Vector3.UP,extra_yaw),Vector3(u,h,0.0))
	return frame_at(s)*local

## Inverse of the player's centreline frame: rebase all track content near the origin.
func rebased_transform(player_s: float) -> Transform3D:
	return frame_at(player_s).affine_inverse()

## Future tangent expressed in the player's rebased frame (for camera look-ahead).
func local_tangent(player_s: float, sample_s: float) -> Vector3:
	var player_basis:=frame_at(player_s).basis
	var tangent:Vector3=-frame_at(sample_s).basis.z
	return (player_basis.inverse()*tangent).normalized()

## Looped-course support: the baked tile starts and ends with matching heading, so repeated
## copies can be placed along the seam to form an endless highway.
func _configure_loop() -> void:
	loop_ready=false
	loop_shift=Vector3.ZERO
	if arc_length<=1.0:
		return
	var start_frame:=frame_at(0.0)
	var end_frame:=frame_at(arc_length)
	var forward:Vector3=-start_frame.basis.z
	if forward.dot(-end_frame.basis.z)<0.999:
		return
	var advance:float=(end_frame.origin-start_frame.origin).dot(forward)
	if advance<=1.0:
		return
	loop_shift=forward*advance
	loop_ready=true

## Frame at arbitrary global arc distance, offset by whole tile loops.
func frame_ext(s_global: float) -> Transform3D:
	if arc_length<=0.0:
		return Transform3D.IDENTITY
	var loops:=floorf(s_global/arc_length)
	var local_s:=s_global-loops*arc_length
	var frame:=frame_at(clampf(local_s,0.0,arc_length))
	if loop_ready:
		frame.origin+=loop_shift*loops
	return frame

## Object transform at global arc distance; wraps around the looped cookie when needed.
func ext_transform(s_global: float, u: float, h: float=0.0, extra_yaw: float=0.0) -> Transform3D:
	var local:=Transform3D(Basis(Vector3.UP,extra_yaw),Vector3(u,h,0.0))
	return frame_ext(s_global)*local

## Rebased transform for the player's global arc position on a looped course.
func rebased_transform_ext(player_s: float) -> Transform3D:
	return frame_ext(player_s).affine_inverse()

## Future tangent in the player's rebased frame across loop seams.
func local_tangent_ext(player_s: float, sample_s: float) -> Vector3:
	var player_basis:=frame_ext(player_s).basis
	var tangent:Vector3=-frame_ext(sample_s).basis.z
	return (player_basis.inverse()*tangent).normalized()
