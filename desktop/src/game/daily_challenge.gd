extends RefCounted
## Deterministic daily seeded challenge: fixed seed/preset per local date, daily best and streak rewards.
const Difficulty = preload("res://src/game/difficulty.gd")
const Storage = preload("res://src/core/storage.gd")
const PROFILE_PATH := "user://profile.cfg"

static func today() -> String:
	return Time.get_date_string_from_system()

static func day_number(date_str: String) -> int:
	var parts:=date_str.split("-")
	if parts.size()<3:
		return 0
	var y:=int(parts[0])
	var m:=int(parts[1])
	var d:=int(parts[2])
	if m<=2:
		y-=1
		m+=12
	var era:=floori(float(y)/400.0)
	var yoe:=y-era*400
	var doy:=floori(float(153*(m-3)+2)/5.0)+d-1
	var doe:=yoe*365+floori(float(yoe)/4.0)-floori(float(yoe)/100.0)+doy
	return era*146097+doe-719468

static func seed_for_date(date_str: String) -> int:
	var value:=5381
	for byte in date_str.to_utf8_buffer():
		value=((value*33)^int(byte))&0x7fffffff
	return maxi(1,value)

static func difficulty_for_date(date_str: String) -> String:
	var index:=seed_for_date(date_str)%Difficulty.IDS.size()
	return Difficulty.IDS[index]

static func preset_caption(date_str: String) -> String:
	return "DAILY %s · %s" % [date_str, difficulty_for_date(date_str).to_upper()]

static func load_state(path: String=PROFILE_PATH) -> Dictionary:
	var save:=ConfigFile.new()
	save.load(path)
	return {
		"last_day":int(save.get_value("daily","last_day",0)),
		"streak":int(save.get_value("daily","streak",0)),
		"best_date":str(save.get_value("daily","best_date","")),
		"best_score":int(save.get_value("daily","best_score",0)),
	}

static func record_result(date_str: String, score: int, path: String=PROFILE_PATH) -> Dictionary:
	var save:=ConfigFile.new()
	save.load(path)
	var state:=load_state(path)
	var day:=day_number(date_str)
	var new_best:=false
	if save.has_section_key("daily","best_date") and state.best_date==date_str:
		if score>int(state.best_score):
			state.best_score=score
			new_best=true
	else:
		state.best_date=date_str
		state.best_score=maxi(0,score)
		new_best=true
	if day!=int(state.last_day):
		if day==int(state.last_day)+1:
			state.streak=maxi(1,int(state.streak)+1)
		else:
			state.streak=1
		state.last_day=day
	elif int(state.streak)<=0:
		state.streak=1
	var payout:=50+25*mini(int(state.streak)-1,4)
	save.set_value("daily","last_day",int(state.last_day))
	save.set_value("daily","streak",int(state.streak))
	save.set_value("daily","best_date",str(state.best_date))
	save.set_value("daily","best_score",int(state.best_score))
	save.save(path)
	if score>0:
		Storage.add_gold_medal(payout,path)
	state["new_best"]=new_best
	state["payout"]=payout if score>0 else 0
	state["date"]=date_str
	return state

static func caption(date_str: String, path: String=PROFILE_PATH) -> String:
	var state:=load_state(path)
	var streak:=int(state.streak) if str(state.best_date)==date_str or int(state.last_day)==day_number(date_str) else 0
	var best:=int(state.best_score) if str(state.best_date)==date_str else 0
	return "DAILY  %s  ·  STREAK %d  ·  BEST %d" % [date_str,streak,best]
