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
