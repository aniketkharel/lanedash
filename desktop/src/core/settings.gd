extends RefCounted
const Difficulty = preload("res://src/game/difficulty.gd")

const DEFAULT_KEYS = {"left": KEY_A, "right": KEY_D, "boost": KEY_SPACE, "fire": KEY_F, "trick": KEY_Q}
var volume: float = 0.7
var muted: bool = false
var screen_shake: bool = true
var fullscreen: bool = true
var antialias: bool = true
var paint: int = 0
var difficulty: String = "Normal"
var keys: Dictionary = DEFAULT_KEYS.duplicate()

func load_settings(path: String="user://settings.cfg") -> void:
	var config := ConfigFile.new()
	if config.load(path) != OK: return
	volume=clampf(float(config.get_value("audio","volume",volume)),0,1)
	muted=bool(config.get_value("audio","muted",muted))
	screen_shake=bool(config.get_value("display","shake",screen_shake))
	fullscreen=bool(config.get_value("display","fullscreen",fullscreen))
	antialias=bool(config.get_value("display","antialias",antialias))
	paint=clampi(int(config.get_value("garage","paint",paint)),0,4)
	difficulty=Difficulty.resolve(str(config.get_value("game","difficulty",difficulty)))
	for action in keys:
		keys[action]=int(config.get_value("controls",action,keys[action]))

func save_settings(path: String="user://settings.cfg") -> void:
	var config := ConfigFile.new()
	config.set_value("audio","volume",volume)
	config.set_value("audio","muted",muted)
	config.set_value("display","shake",screen_shake)
	config.set_value("display","fullscreen",fullscreen)
	config.set_value("display","antialias",antialias)
	config.set_value("garage","paint",paint)
	config.set_value("game","difficulty",Difficulty.resolve(difficulty))
	for action in keys: config.set_value("controls",action,keys[action])
	config.save(path)

func set_difficulty(value: String) -> void:
	difficulty=Difficulty.resolve(value)
