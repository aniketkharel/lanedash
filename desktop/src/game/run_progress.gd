extends RefCounted
## Endless scoring and distance unlocks, matching the web rules.
const NAMES = ["Trail Magnet", "Extended Shield", "Nitro Overcharge", "Twin Shot", "Style Surge", "Fever Horizon"]
const DISTANCES = [150, 350, 600, 900, 1300, 1800]
var points: float = 0.0
var streak: int = 0
var multiplier: int = 1
var shield: int = 0
var unlocked: int = 0
var style: float = 0
var style_idle: float = 0
var magnet: float = 0
var magnet_cooldown: float = 0
var fever: float = 0
var fever_used: bool = false
var surge_used: bool = false
var surge_queued: bool = false
var score_multiplier: float = 1.0
var glass_cannon: bool = false

func advance(dt: float, distance: float, dx: float) -> String:
	points += dx * 0.8 * multiplier * score_multiplier
	magnet = maxf(0, magnet-dt)
	magnet_cooldown = maxf(0, magnet_cooldown-dt)
	fever = maxf(0, fever-dt)
	style_idle += dt
	if style_idle > 3.2:
		style = maxf(0, style-dt*4.5)
	var notice := ""
	while unlocked < DISTANCES.size() and distance >= DISTANCES[unlocked]:
		notice = NAMES[unlocked].to_upper()+" UNLOCKED"
		unlocked += 1
	if unlocked >= 5 and style >= 120 and not surge_used:
		surge_used=true
		surge_queued=true
	if unlocked >= 6 and multiplier == 5 and streak >= 30 and not fever_used:
		fever_used=true
		fever=6
		notice="FEVER HORIZON"
	return notice

func rank() -> String:
	return "S" if style>=120 else "A" if style>=70 else "B" if style>=30 else "C"

func heat(amount: float) -> void:
	var before := rank()
	style=minf(160,style+amount)
	style_idle=0
	var after := rank()
	if before!=after:
		points += (600 if after=="S" else 300 if after=="A" else 120)*multiplier*score_multiplier

func coin() -> void:
	streak+=1
	multiplier=mini(5,1+int(streak/4.0))
	points+=roundi(10*multiplier*(1.5 if fever>0 else 1.0)*score_multiplier)
	heat(2.5)

func miss() -> bool:
	if glass_cannon:
		return false
	if shield>0:
		shield-=1
		return true
	multiplier=maxi(1,multiplier-1)
	streak=(multiplier-1)*4
	return false

func perfect_trail() -> void:
	shield=0 if glass_cannon else (2 if unlocked>=2 else 1)
	if unlocked>=1 and magnet_cooldown<=0:
		magnet=2
		magnet_cooldown=6

func bonus(amount: int, heat_amount: float=0.0) -> void:
	points+=amount*multiplier*score_multiplier
	if heat_amount>0: heat(heat_amount)
