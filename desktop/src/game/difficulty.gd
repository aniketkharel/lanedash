extends RefCounted
## Race difficulty presets shared by solo play, LAN validation and tests.

const IDS := ["Easy", "Normal", "Hard"]
const BOOST_MULTIPLIER := 1.38
const SLINGSHOT_MULTIPLIER := 1.25
const SNAPSHOT_ALLOWANCE := 12.0
const PRESETS := {
	"Easy": {
		"id": "Easy", "label": "Easy",
		"start_speed": 22.0, "max_speed": 39.0, "speed_per_metre": 0.010,
		"spacing_early": 44.0, "spacing_late": 40.0,
		"cone_pair_unlock": 600.0,
		"double_block_unlock": 700.0, "double_block_every": 6,
		"roadblock_unlock": 1100.0,
		"pickup_repeat": 4,
	},
	"Normal": {
		"id": "Normal", "label": "Normal",
		"start_speed": 26.0, "max_speed": 47.0, "speed_per_metre": 0.012,
		"spacing_early": 38.0, "spacing_late": 32.0,
		"cone_pair_unlock": 350.0,
		"double_block_unlock": 350.0, "double_block_every": 4,
		"roadblock_unlock": 750.0,
		"pickup_repeat": 5,
	},
	"Hard": {
		"id": "Hard", "label": "Hard",
		"start_speed": 30.0, "max_speed": 53.0, "speed_per_metre": 0.014,
		"spacing_early": 35.0, "spacing_late": 29.0,
		"cone_pair_unlock": 225.0,
		"double_block_unlock": 225.0, "double_block_every": 3,
		"roadblock_unlock": 500.0,
		"pickup_repeat": 6,
	},
}

static func resolve(value: String) -> String:
	for id in IDS:
		if id.to_lower() == value.to_lower():
			return id
	return "Normal"

static func preset(value: String) -> Dictionary:
	return PRESETS[resolve(value)].duplicate()

static func next(value: String, direction: int = 1) -> String:
	var index := IDS.find(resolve(value))
	return IDS[posmod(index + direction, IDS.size())]

static func label(value: String) -> String:
	return resolve(value).to_upper()

static func max_rate(value: String) -> float:
	var p: Dictionary = PRESETS[resolve(value)]
	return float(p.max_speed) * BOOST_MULTIPLIER * SLINGSHOT_MULTIPLIER + SNAPSHOT_ALLOWANCE
