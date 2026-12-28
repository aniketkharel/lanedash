extends RefCounted
## Authored rows use the existing hazard models, pickup rules and stunt actions.
## The selected safe lane is always passable without ammo or nitro.
const SKY_DROP := {
	"id":"sky_drop", "label":"SKY DROP",
	"rows":[
		{"primary":"", "ramp":true, "gap":20.0},
		{"primary":"cone_pair", "extra":"cone", "gap":24.0},
		{"primary":"barrier"},
	],
}
const SWITCHBACK := {
	"id":"switchback", "label":"SWITCHBACK",
	"rows":[
		{"primary":"cone", "secondary":"barrier"},
		{"move":true, "primary":"left", "secondary":"cone"},
		{"move":true, "primary":"cone_pair", "secondary":"barrier"},
		{"move":true, "primary":"right"},
	],
}
const DEMOLITION := {
	"id":"demolition", "label":"DEMOLITION ALLEY",
	"rows":[
		{"primary":"cone_pair"},
		{"primary":"cargo", "secondary":"barrier", "extra":"cargo"},
		{"primary":"cargo"},
		{"primary":"barrier"},
	],
}
const RAIL_RUN := {
	"id":"rail_run", "label":"RAIL RUN",
	"rows":[
		{"primary":"barrier"},
		{"primary":"left"},
		{"primary":"roadblock"},
	],
}
const RECOVERY := {
	"id":"recovery", "label":"COIN TRAIL",
	"rows":[
		{"primary":""},
		{"primary":"cone"},
	],
}
const TIRE_CROSSING := {
	"id":"tire_crossing", "label":"ROLLING TYRE",
	"rows":[
		{"primary":"cone"},
		{"edge":true, "primary":"tire"},
		{"primary":"cargo"},
	],
}
const PATTERNS := [SKY_DROP, SWITCHBACK, DEMOLITION, RAIL_RUN, TIRE_CROSSING, RECOVERY]

static func order() -> Array[int]:
	var indices: Array[int]=[]
	for i in range(PATTERNS.size()):
		indices.append(i)
	return indices

static func choose(index: int) -> Dictionary:
	return PATTERNS[posmod(index,PATTERNS.size())]

static func available_hazard(kind: String, distance: float, preset: Dictionary) -> String:
	if kind=="cone_pair" and distance<float(preset.cone_pair_unlock):
		return "cone"
	if kind=="roadblock" and distance<float(preset.roadblock_unlock):
		return "barrier"
	return kind
