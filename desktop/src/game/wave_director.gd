extends RefCounted
var row: float = 0
var wave: int = 0
var last_ammo: int = 0
var last_nitro: int = 0

func reset() -> void:
	row=0
	wave=0
	last_ammo=0
	last_nitro=0

func choose_obstacle(travel: float, rng: RandomNumberGenerator) -> String:
	if wave%9==0: return "ramp"
	var chance := rng.randf()
	if travel>750 and chance<0.20: return "roadblock"
	if travel>350 and chance<0.38: return "cone_pair"
	if chance<0.60: return "cone"
	if chance<0.78: return "left" if rng.randf()<0.5 else "right"
	return "barrier"

func advance(dx: float, travel: float, progress, trails: Dictionary, rng: RandomNumberGenerator, spawn: Callable, notify: Callable) -> void:
	row-=dx
	if row>0: return
	row+=lerpf(38,32,clampf(travel/1750,0,1))
	wave+=1
	var lane:=rng.randi_range(0,2)
	var kind:=choose_obstacle(travel,rng)
	var free_lane: int = (lane+1)%3
	if progress.surge_queued:
		progress.surge_queued=false
		trails[wave]={"remaining":8,"missed":false}
		for i in range(8): spawn.call("coin",free_lane,-95-i*3.6,wave)
		notify.call("STYLE SURGE / COIN RUSH")
		row+=25
		return
	spawn.call(kind,lane,-105)
	if travel>350 and wave%4==0 and kind!="ramp":
		spawn.call("cone",(lane+2)%3,-105)
	trails[wave]={"remaining":4,"missed":false}
	for i in range(4): spawn.call("coin",free_lane,-99-i*4,wave)
	if wave==3 or (wave>3 and wave-last_ammo>=5):
		spawn.call("ammo",free_lane,-115)
		last_ammo=wave
	elif wave==5 or (wave>5 and wave-last_nitro>=5):
		spawn.call("nitro",free_lane,-115)
		last_nitro=wave
