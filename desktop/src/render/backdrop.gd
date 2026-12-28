extends RefCounted
const Geometry = preload("res://src/render/models/shared.gd")
const City = preload("res://src/render/city.gd")
const CAMERA_POSITION=Vector3(0,4.45,10.4)
const CAMERA_PITCH=-0.12
const CAMERA_FOV=63.0
const TITLE_CAR_Z=-11.5

static func build(parent: Node3D, geometry: Geometry, rng: RandomNumberGenerator, scene: PackedScene) -> Camera3D:
	var environment:=scene.instantiate() as Node3D
	environment.name="Environment"
	parent.add_child(environment)
	var camera:=Camera3D.new()
	camera.name="RaceCamera"
	parent.add_child(camera)
	title_view(camera)
	camera.far=1100
	camera.keep_aspect=Camera3D.KEEP_HEIGHT
	camera.current=true
	parent.set_meta("horizon_refs",City.build(parent,geometry,rng))
	return camera

static func race_view(camera: Camera3D) -> void:
	camera.position=CAMERA_POSITION
	camera.rotation.x=CAMERA_PITCH
	camera.fov=CAMERA_FOV

static func title_view(camera: Camera3D) -> void:
	camera.position=Vector3(0,3.1,CAMERA_POSITION.z)
	camera.rotation.x=-0.15
	camera.fov=CAMERA_FOV