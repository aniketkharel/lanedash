extends RefCounted
const Geometry = preload("res://src/render/models/shared.gd")
const City = preload("res://src/render/city.gd")

static func build(parent: Node3D, geometry: Geometry, rng: RandomNumberGenerator, scene: PackedScene) -> Camera3D:
	var environment:=scene.instantiate() as Node3D
	parent.add_child(environment)
	var camera:=Camera3D.new()
	camera.name="RaceCamera"
	parent.add_child(camera)
	camera.position=Vector3(0,6.2,14)
	camera.rotation.x=-0.16
	camera.fov=52
	camera.far=1100
	camera.keep_aspect=Camera3D.KEEP_HEIGHT
	camera.current=true
	City.mountain_ridge(parent,rng,-312,Color("#6e3c58"),38.0)
	City.mountain_ridge(parent,rng,-292,Color("#3f304c"),25.0)
	City.build(parent,geometry,rng)
	return camera
