extends RefCounted
## Arcade contact rules stay independent of the visual mesh. Values are in metres.
const CAR_HALF_WIDTH = 0.80
const HAZARDS = {
	"cone": {"half_width":0.315, "pass":3, "close":10, "smash":15},
	"cone_pair": {"half_width":0.875, "pass":6, "close":18, "smash":30},
	"left": {"half_width":0.85, "pass":5, "close":15, "smash":25},
	"right": {"half_width":0.85, "pass":5, "close":15, "smash":25},
	"barrier": {"half_width":0.88, "pass":7, "close":20, "smash":35},
	"roadblock": {"half_width":1.04, "pass":10, "close":30, "smash":50},
	"mine": {"half_width":0.55, "pass":5, "close":16, "smash":24},
	"cargo": {"half_width":0.54, "pass":6, "close":14, "smash":30},
	"tire": {"half_width":0.53, "pass":8, "close":20, "smash":36},
}

static func is_hazard(kind: String) -> bool:
	return HAZARDS.has(kind)

static func contact_width(kind: String) -> float:
	# A small margin makes near misses feel fair when the car is banking.
	return CAR_HALF_WIDTH+HAZARDS[kind].half_width-0.22 if is_hazard(kind) else 1.15

static func projectile_width(kind: String) -> float:
	return HAZARDS[kind].half_width+0.10
