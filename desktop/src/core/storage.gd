extends RefCounted
const Difficulty = preload("res://src/game/difficulty.gd")
const PROFILE_PATH := "user://profile.cfg"

static func _key(difficulty: String) -> String:
	return "best_"+Difficulty.resolve(difficulty).to_lower()

static func _migrate(save: ConfigFile) -> void:
	if save.has_section_key("profile","best") and not save.has_section_key("profile","best_normal"):
		save.set_value("profile","best_normal",int(save.get_value("profile","best",0)))

static func load_best(difficulty: String="Normal", path: String=PROFILE_PATH) -> int:
	var save := ConfigFile.new()
	if save.load(path)!=OK: return 0
	_migrate(save)
	return int(save.get_value("profile",_key(difficulty),0))

static func save_best(best: int, difficulty: String="Normal", path: String=PROFILE_PATH) -> void:
	var save := ConfigFile.new()
	save.load(path)
	_migrate(save)
	save.set_value("profile",_key(difficulty),maxi(0,best))
	if save.has_section_key("profile","best"):
		save.erase_section_key("profile","best")
	save.save(path)

static func load_boss_wins(path: String=PROFILE_PATH) -> int:
	var save:=ConfigFile.new()
	if save.load(path)!=OK: return 0
	return int(save.get_value("profile","boss_wins",0))

static func add_boss_win(path: String=PROFILE_PATH) -> int:
	var save:=ConfigFile.new()
	save.load(path)
	var wins:=int(save.get_value("profile","boss_wins",0))+1
	save.set_value("profile","boss_wins",wins)
	save.save(path)
	return wins

static func load_gold_medals(path: String=PROFILE_PATH) -> int:
	var save:=ConfigFile.new()
	if save.load(path)!=OK: return 0
	return int(save.get_value("profile","gold_medals",0))

static func add_gold_medal(payout: int, path: String=PROFILE_PATH) -> int:
	var save:=ConfigFile.new()
	save.load(path)
	var medals:=int(save.get_value("profile","gold_medals",0))+1
	var total:=int(save.get_value("profile","contract_payout",0))+maxi(0,payout)
	save.set_value("profile","gold_medals",medals)
	save.set_value("profile","contract_payout",total)
	save.save(path)
	return medals
