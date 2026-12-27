extends RefCounted
const SPACING=40.0
const COUNT=8
var districts: Array[Node3D]=[]

func build(parent: Node3D, scene: PackedScene) -> void:
	var root:=Node3D.new()
	root.name="RoadsideDistricts"
	parent.add_child(root)
	for i in range(COUNT):
		var section:=Node3D.new()
		section.position.z=12.0-i*SPACING
		root.add_child(section)
		for side in [-1,1]:
			var district:=scene.instantiate() as Node3D
			section.add_child(district)
			district.rotation.y=PI if side<0 else 0.0
			district.position.z=7.0 if side<0 else 0.0
			district.scale.y=0.82+0.15*float((i+side+3)%4)
		districts.append(section)

func advance(distance: float) -> void:
	for section in districts:
		section.position.z+=distance
		if section.position.z>46.0: section.position.z-=COUNT*SPACING
