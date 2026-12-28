extends RefCounted
## Pre-run contract heat modifiers: risk/density/speed in exchange for score and Gold Medal payouts.
const IDS := ["standard","hyper","glass","overdrive"]
const PRESETS := {
	"standard": {
		"id":"standard","label":"STANDARD","caption":"STANDARD 1.0x",
		"score_multiplier":1.0,"speed_multiplier":1.0,"spacing_scale":1.0,
		"glass_cannon":false,"medal_distance":500.0,"medal_payout":100,
	},
	"hyper": {
		"id":"hyper","label":"HYPER TRAFFIC","caption":"HYPER TRAFFIC 1.5x",
		"score_multiplier":1.5,"speed_multiplier":1.02,"spacing_scale":0.78,
		"glass_cannon":false,"medal_distance":750.0,"medal_payout":150,
	},
	"glass": {
		"id":"glass","label":"GLASS CANNON","caption":"GLASS CANNON 2.0x",
		"score_multiplier":2.0,"speed_multiplier":1.10,"spacing_scale":0.92,
		"glass_cannon":true,"medal_distance":1000.0,"medal_payout":200,
	},
	"overdrive": {
		"id":"overdrive","label":"OVERDRIVE SPEED","caption":"OVERDRIVE SPEED 2.5x",
		"score_multiplier":2.5,"speed_multiplier":1.48,"spacing_scale":0.88,
		"glass_cannon":false,"medal_distance":1250.0,"medal_payout":250,
	},
}

static func resolve(value: String) -> String:
	for id in IDS:
		if id.to_lower()==value.to_lower():
			return id
	return "standard"

static func preset(value: String) -> Dictionary:
	return PRESETS[resolve(value)].duplicate()

static func next(value: String, direction: int=1) -> String:
	var index:=IDS.find(resolve(value))
	return IDS[posmod(index+direction,IDS.size())]

static func caption(value: String) -> String:
	return str(PRESETS[resolve(value)].caption)
