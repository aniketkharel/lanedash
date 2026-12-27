extends RefCounted

static func load_best() -> int:
	var save := ConfigFile.new()
	if save.load("user://profile.cfg")==OK:
		return int(save.get_value("profile","best",0))
	return 0

static func save_best(best: int) -> void:
	var save := ConfigFile.new()
	save.set_value("profile","best",best)
	save.save("user://profile.cfg")
