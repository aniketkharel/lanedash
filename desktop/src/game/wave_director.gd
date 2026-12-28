extends RefCounted
const Difficulty = preload("res://src/game/difficulty.gd")
var row: float = 0
var wave: int = 0
var last_ammo: int = 0
var last_nitro: int = 0
var preset: Dictionary = Difficulty.preset("Normal")
var spacing_scale: float = 1.0

func set_difficulty(value: String = "Normal") -> void:
	preset = Difficulty.preset(value)

func set_contract_spacing(scale: float) -> void:
	spacing_scale=clampf(scale,0.5,1.5)

func reset() -> void:
	row=0
	wave=0
	last_ammo=0
	last_nitro=0

func choose_obstacle(travel: float, rng: RandomNumberGenerator) -> String:
	if wave%9==0: return "ramp"
	var chance := rng.randf()
	if travel>float(preset.roadblock_unlock) and chance<0.20: return "roadblock"
	if travel>float(preset.cone_pair_unlock) and chance<0.38: return "cone_pair"
	if chance<0.60: return "cone"
	if chance<0.78: return "left" if rng.randf()<0.5 else "right"
	return "barrier"

func advance(dx: float, travel: float, progress, trails: Dictionary, rng: RandomNumberGenerator, spawn: Callable, notify: Callable, shared_track: bool=false) -> void:
	row-=dx
	if row>0: return
	var wave_distance:=travel+row if shared_track else travel
	var offset: float=-row if shared_track else 0.0
	row+=lerpf(float(preset.spacing_early),float(preset.spacing_late),clampf(wave_distance/1750,0,1))*spacing_scale
	wave+=1
	var lane:=rng.randi_range(0,2)
	var kind:=choose_obstacle(wave_distance,rng)
	var free_lane: int = (lane+1)%3
	if progress.surge_queued and not shared_track:
		progress.surge_queued=false
		trails[wave]={"remaining":8,"missed":false}
		for i in range(8): spawn.call("coin",free_lane,-95-i*3.6,wave)
		notify.call("STYLE SURGE / COIN RUSH")
		row+=25
		return
	spawn.call(kind,lane,-105+offset)
	if wave_distance>float(preset.double_block_unlock) and wave%int(preset.double_block_every)==0 and kind!="ramp":
		spawn.call("cone",(lane+2)%3,-105+offset)
	trails[wave]={"remaining":4,"missed":false}
	for i in range(4): spawn.call("coin",free_lane,-99-i*4+offset,wave)
	if wave==3 or (wave>3 and wave-last_ammo>=int(preset.pickup_repeat)):
		spawn.call("ammo",free_lane,-115+offset)
		last_ammo=wave
	elif wave==5 or (wave>5 and wave-last_nitro>=int(preset.pickup_repeat)):
		spawn.call("nitro",free_lane,-115+offset)
		last_nitro=wave
	if shared_track and progress.surge_queued:
		progress.surge_queued=false
		var surge_id:=100000+wave
		trails[surge_id]={"remaining":3,"missed":false}
		for i in range(3): spawn.call("coin",free_lane,-120-i*3.6+offset,surge_id)
		notify.call("STYLE SURGE / COIN RUSH")
