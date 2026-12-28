shader_type spatial;
render_mode unshaded, cull_front, blend_mix;
uniform vec4 ink : source_color = vec4(0.0392157, 0.0392157, 0.0588235, 1.0);
uniform float outline_width = 0.012;
uniform float outline_alpha = 0.26;
void vertex() {
	VERTEX += NORMAL * outline_width;
}
void fragment() {
	ALBEDO = ink.rgb;
	ALPHA = outline_alpha;
}
