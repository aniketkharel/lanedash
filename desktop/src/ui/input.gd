extends RefCounted
const Settings = preload("res://src/core/settings.gd")

static func steering(settings: Settings) -> float:
	var steer := float(pressed(settings,"right"))-float(pressed(settings,"left"))
	var pads := Input.get_connected_joypads()
	if not pads.is_empty():
		var axis := Input.get_joy_axis(pads[0],JOY_AXIS_LEFT_X)
		if abs(axis)>0.15: steer=axis
	return steer

static func pressed(settings: Settings, action: String) -> bool:
	if Input.is_physical_key_pressed(settings.keys[action]): return true
	if action=="left": return Input.is_physical_key_pressed(KEY_LEFT)
	if action=="right": return Input.is_physical_key_pressed(KEY_RIGHT)
	var pads := Input.get_connected_joypads()
	if pads.is_empty(): return false
	match action:
		"boost": return Input.is_joy_button_pressed(pads[0],JOY_BUTTON_A)
		"fire": return Input.is_joy_button_pressed(pads[0],JOY_BUTTON_X)
		"trick": return Input.is_joy_button_pressed(pads[0],JOY_BUTTON_Y)
	return false
