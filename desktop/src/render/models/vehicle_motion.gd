extends RefCounted
## Optional wheel animation for imported vehicles with named wheel pivots.
const DEFAULT_WHEEL_RADIUS=0.328
var wheel_radius: float=DEFAULT_WHEEL_RADIUS
var wheels: Array[Node3D]=[]
var rest_rotations: Array[Vector3]=[]
var is_front: Array[bool]=[]
var angle: float=0.0

func bind(car: Node3D) -> void:
	wheel_radius=DEFAULT_WHEEL_RADIUS
	wheels.clear()
	rest_rotations.clear()
	is_front.clear()
	for name in ["Wheel_FL","Wheel_FR","Wheel_RL","Wheel_RR"]:
		var wheel:=car.find_child(name,true,false) as Node3D
		if wheel==null:
			continue
		if wheels.is_empty() and wheel is MeshInstance3D and wheel.mesh!=null:
			wheel_radius=maxf(0.1,wheel.get_aabb().size.y*wheel.global_transform.basis.get_scale().y*0.5)
		wheels.append(wheel)
		rest_rotations.append(wheel.rotation)
		is_front.append(name in ["Wheel_FL","Wheel_FR"])

func reset() -> void:
	angle=0.0
	for i in range(wheels.size()):
		wheels[i].rotation=rest_rotations[i]

func advance(distance: float, steering_velocity: float) -> void:
	angle=fposmod(angle-distance/wheel_radius,TAU)
	var yaw:=clampf(-steering_velocity*0.018,-0.13,0.13)
	for i in range(wheels.size()):
		wheels[i].rotation=rest_rotations[i]+Vector3(angle,yaw if is_front[i] else 0.0,0.0)