extends RefCounted
## Fixed pool for the new encounter props.
const CAPACITIES := {"cargo":16,"tire":4}
var root: Node3D
var props: Dictionary={}

func build(parent: Node3D, library: Resource, ground_glow) -> void:
	root=Node3D.new()
	root.name="EncounterProps"
	parent.add_child(root)
	for kind in CAPACITIES:
		var nodes: Array[Node3D]=[]
		for i in range(int(CAPACITIES[kind])):
			var node: Node3D=library.instantiate(kind)
			root.add_child(node)
			ground_glow.add_glow(node,Vector2(1.4,1.15),Color(0,0,0,0.8))
			node.hide()
			nodes.append(node)
		props[kind]=nodes

func acquire(kind: String) -> Node3D:
	for node in props[kind]:
		if not node.visible:
			node.show()
			return node
	return null

func release(node: Node3D) -> void:
	node.hide()

func reset() -> void:
	for nodes in props.values():
		for node in nodes:
			node.hide()