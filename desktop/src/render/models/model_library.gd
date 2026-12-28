extends Resource
## Swap these scenes in the main scene Inspector. Every model uses a ground-level origin.
@export var car: PackedScene
@export var barrier: PackedScene
@export var cone: PackedScene
@export var roadblock: PackedScene
@export var coin: PackedScene
@export var nitro: PackedScene
@export var ammo: PackedScene
@export var ramp: PackedScene
@export var cone_pair: PackedScene
@export var left: PackedScene
@export var right: PackedScene
@export var cargo: PackedScene
@export var tire: PackedScene

func instantiate(kind: String) -> Node3D:
	var scene := get(kind) as PackedScene
	return scene.instantiate() as Node3D if scene else Node3D.new()
