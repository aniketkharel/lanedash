@tool
extends PanelContainer
## Draws neon corner brackets and a pulsing accent along the shared menu card.

const CYAN := Color(0.24, 0.95, 0.84)
const PINK := Color(1.0, 0.42, 0.62)
var _time: float = 0.0
var decorated: bool = true

func set_decorated(value: bool) -> void:
	decorated = value
	set_process(value and not Engine.is_editor_hint())
	queue_redraw()

func _ready() -> void:
	resized.connect(queue_redraw)
	set_process(not Engine.is_editor_hint())
	queue_redraw()

func _process(delta: float) -> void:
	_time += delta
	if is_visible_in_tree():
		queue_redraw()

func _draw() -> void:
	if not decorated:
		return
	var w := size.x
	var h := size.y
	if w < 80.0 or h < 80.0:
		return
	# Faint speed stripes in the upper-right corner.
	for i in range(4):
		var shift := 18.0 + float(i) * 11.0
		draw_line(Vector2(w - shift - 40.0, 12.0), Vector2(w - shift, 52.0), Color(1, 1, 1, 0.045), 2.0, true)
	# Pulsing neon accent on the top edge.
	var pulse := 0.74 + 0.26 * sin(_time * 2.1)
	var cx := w * 0.5
	draw_rect(Rect2(cx - 42.0, 0.0, 84.0, 3.0), Color(CYAN.r, CYAN.g, CYAN.b, pulse))
	draw_rect(Rect2(cx - 56.0, 0.0, 10.0, 3.0), Color(PINK.r, PINK.g, PINK.b, 0.82))
	draw_rect(Rect2(cx + 46.0, 0.0, 10.0, 3.0), Color(PINK.r, PINK.g, PINK.b, 0.82))
