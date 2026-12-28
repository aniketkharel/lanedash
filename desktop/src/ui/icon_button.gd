@tool
extends Button
## Draws the icon immediately next to a centered caption, unlike the built-in edge-aligned icon.

@export var caption: String = "":
	set(value):
		caption = value
		queue_redraw()
@export var glyph: Texture2D:
	set(value):
		glyph = value
		queue_redraw()
@export_range(12.0, 36.0, 1.0) var glyph_size: float = 22.0:
	set(value):
		glyph_size = value
		queue_redraw()
@export_range(0.0, 20.0, 1.0) var gap: float = 9.0:
	set(value):
		gap = value
		queue_redraw()
var _held: bool = false

func _ready() -> void:
	text = ""
	icon = null
	_held = false
	resized.connect(queue_redraw)
	mouse_entered.connect(queue_redraw)
	mouse_exited.connect(queue_redraw)
	focus_entered.connect(queue_redraw)
	focus_exited.connect(queue_redraw)
	button_down.connect(_on_down)
	button_up.connect(_on_up)
	queue_redraw()

func _on_down() -> void:
	_held = true
	queue_redraw()

func _on_up() -> void:
	_held = false
	queue_redraw()

func _draw() -> void:
	var font := get_theme_font("font")
	if font == null:
		return
	var font_size := get_theme_font_size("font_size")
	var text_width := font.get_string_size(caption, HORIZONTAL_ALIGNMENT_LEFT, -1, font_size).x if not caption.is_empty() else 0.0
	var has_glyph := glyph != null
	var icon_width := glyph_size if has_glyph else 0.0
	var grouped_gap := gap if has_glyph and not caption.is_empty() else 0.0
	var total_width := icon_width + grouped_gap + text_width
	var x := (size.x - total_width) * 0.5
	if has_glyph:
		var alpha := 0.45 if disabled else 1.0
		draw_texture_rect(glyph, Rect2(Vector2(x, (size.y - glyph_size) * 0.5), Vector2(glyph_size, glyph_size)), false, Color(1, 1, 1, alpha))
		x += icon_width + grouped_gap
	if not caption.is_empty():
		var ascent := font.get_ascent(font_size)
		var descent := font.get_descent(font_size)
		var baseline := (size.y + ascent - descent) * 0.5
		draw_string(font, Vector2(x, baseline), caption, HORIZONTAL_ALIGNMENT_LEFT, -1, font_size, _current_color())

func _current_color() -> Color:
	var color_name := "font_color"
	if disabled:
		color_name = "font_disabled_color"
	elif _held or is_pressed():
		color_name = "font_pressed_color"
	elif is_hovered():
		color_name = "font_hover_color"
	elif has_focus():
		color_name = "font_focus_color"
	if has_theme_color_override(color_name):
		return get_theme_color(color_name)
	if has_theme_color(color_name):
		return get_theme_color(color_name)
	if has_theme_color_override("font_color"):
		return get_theme_color("font_color")
	if has_theme_color("font_color"):
		return get_theme_color("font_color")
	return Color.WHITE
