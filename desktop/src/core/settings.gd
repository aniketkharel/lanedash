extends RefCounted
const Difficulty = preload("res://src/game/difficulty.gd")
const Contract = preload("res://src/game/contract_manager.gd")

const DEFAULT_KEYS = {"left": KEY_A, "right": KEY_D, "boost": KEY_SPACE, "fire": KEY_F, "trick": KEY_Q}
var volume: float = 0.7
var muted: bool = false
var screen_shake: bool = true
var fullscreen: bool = true
var antialias: bool = true
var ghost_enabled: bool = false
var boss_enabled: bool = true
var paint: int = 0
var difficulty: String = "Normal"
var contract: String = "standard"
var exhaust_color: int = 0
var turret_style: int = 0
var keys: Dictionary = DEFAULT_KEYS.duplicate()

func load_settings(path: String="user://settings.cfg") -> void:
	var config := ConfigFile.new()
	if config.load(path) != OK: return
	volume=clampf(float(config.get_value("audio","volume",volume)),0,1)
	muted=bool(config.get_value("audio","muted",muted))
	screen_shake=bool(config.get_value("display","shake",screen_shake))
	fullscreen=bool(config.get_value("display","fullscreen",fullscreen))
	antialias=bool(config.get_value("display","antialias",antialias))
	ghost_enabled=bool(config.get_value("display","ghost_enabled",ghost_enabled))
	boss_enabled=bool(config.get_value("display","boss_enabled",boss_enabled))
	paint=clampi(int(config.get_value("garage","paint",paint)),0,4)
	exhaust_color=clampi(int(config.get_value("garage","exhaust_color",exhaust_color)),0,3)
	turret_style=clampi(int(config.get_value("garage","turret_style",turret_style)),0,2)
	difficulty=Difficulty.resolve(str(config.get_value("game","difficulty",difficulty)))
	contract=Contract.resolve(str(config.get_value("game","contract",contract)))
	for action in keys:
		keys[action]=int(config.get_value("controls",action,keys[action]))

func save_settings(path: String="user://settings.cfg") -> void:
	var config := ConfigFile.new()
	config.set_value("audio","volume",volume)
	config.set_value("audio","muted",muted)
	config.set_value("display","shake",screen_shake)
	config.set_value("display","fullscreen",fullscreen)
	config.set_value("display","antialias",antialias)
	config.set_value("display","ghost_enabled",ghost_enabled)
	config.set_value("display","boss_enabled",boss_enabled)
	config.set_value("garage","paint",paint)
	config.set_value("garage","exhaust_color",clampi(exhaust_color,0,3))
	config.set_value("garage","turret_style",clampi(turret_style,0,2))
	config.set_value("game","difficulty",Difficulty.resolve(difficulty))
	config.set_value("game","contract",Contract.resolve(contract))
	for action in keys: config.set_value("controls",action,keys[action])
	config.save(path)

func set_difficulty(value: String) -> void:
	difficulty=Difficulty.resolve(value)

func set_contract(value: String) -> void:
	contract=Contract.resolve(value)
