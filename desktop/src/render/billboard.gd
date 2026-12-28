@tool
extends Node3D
## Editable roadside billboard panel. Change the headline, subline or palette in the Inspector.

const FONT_HEADLINE: Font = preload("res://assets/fonts/bungee-400.woff2")
const FONT_SUBLINE: Font = preload("res://assets/fonts/chakra-petch-700.woff2")
const PALETTES := [
	{"dark": Color("#263c42"), "mid": Color("#49686c"), "accent": Color("#dabd78"), "text": Color("#e8d6a6")},
	{"dark": Color("#29353d"), "mid": Color("#466268"), "accent": Color("#90c8bd"), "text": Color("#dceae3")},
	{"dark": Color("#342e42"), "mid": Color("#644b59"), "accent": Color("#c48c8b"), "text": Color("#e9d8ce")},
]

@export_multiline var headline: String = "NITRO":
	set(value):
		headline = value
		_refresh()
@export var subline: String = "":
	set(value):
		subline = value
		_refresh()
@export_enum("Sunset Magenta", "Neon Teal", "Amber Dusk") var palette: int = 0:
	set(value):
		palette = clampi(value, 0, PALETTES.size() - 1)
		_refresh()
@export_range(0.4, 1.3, 0.01) var brightness: float = 1.0:
	set(value):
		brightness = value
		_refresh()
var theme_boost: float = 1.0:
	set(value):
		theme_boost = value
		_refresh()

func _ready() -> void:
	_refresh()

func _refresh() -> void:
	if not is_inside_tree():
		return
	var screen := get_node_or_null("Screen") as MeshInstance3D
	var border := get_node_or_null("BorderTop") as MeshInstance3D
	var headline_label := get_node_or_null("Headline") as Label3D
	var subline_label := get_node_or_null("Subline") as Label3D
	if screen == null or border == null or headline_label == null or subline_label == null:
		return
	var p: Dictionary = PALETTES[clampi(palette, 0, PALETTES.size() - 1)]
	var boost := brightness * theme_boost
	var dark: Color = _scaled(p.dark, boost)
	var mid: Color = _scaled(p.mid, boost)
	var accent: Color = _scaled(p.accent, boost)
	var text_col: Color = _scaled(p.text, boost)
	var screen_mat := screen.get_active_material(0) as ShaderMaterial
	if screen_mat:
		screen_mat.set_shader_parameter("tint_a", dark)
		screen_mat.set_shader_parameter("tint_b", mid)
		screen_mat.set_shader_parameter("accent", accent)
		var motif:=1 if "COIN" in headline.to_upper() else 2 if "X5" in headline.to_upper() else 0
		screen_mat.set_shader_parameter("motif",motif)
	var border_mat := border.get_active_material(0) as StandardMaterial3D
	if border_mat:
		border_mat.albedo_color = accent
	headline_label.text = headline
	headline_label.modulate = text_col
	var has_subline := not subline.strip_edges().is_empty()
	headline_label.position.y = -0.52 if has_subline else -0.70
	_fit_label(headline_label, headline, 5.35, 0.74 if has_subline else 0.92)
	subline_label.visible = has_subline
	if has_subline:
		subline_label.text = subline
		subline_label.modulate = text_col.lerp(Color.WHITE, 0.35)
		subline_label.position.y = -1.20
		_fit_label(subline_label, subline, 5.15, 0.40)

func _fit_label(label: Label3D, text: String, max_width: float, max_height: float) -> void:
	var font := label.font
	if font == null or text.strip_edges().is_empty():
		return
	var lines := text.split("\n")
	var max_line_width := 0.0
	for line in lines:
		max_line_width = maxf(max_line_width, font.get_string_size(line, HORIZONTAL_ALIGNMENT_LEFT, -1, 96).x)
	var total_height := font.get_height(96) * float(lines.size())
	label.pixel_size = minf(max_width / maxf(max_line_width, 1.0), max_height / maxf(total_height, 1.0))

func _scaled(color: Color, factor: float) -> Color:
	return Color(clampf(color.r * factor, 0.0, 1.0), clampf(color.g * factor, 0.0, 1.0), clampf(color.b * factor, 0.0, 1.0), color.a)
