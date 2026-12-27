shader_type spatial;
render_mode unshaded, cull_disabled, blend_mix, depth_draw_never;
uniform vec4 tint : source_color = vec4(0.12, 0.9, 0.85, 0.48);
void fragment() {
	float r = length((UV - 0.5) * 2.0);
	ALBEDO = tint.rgb;
	ALPHA = tint.a * pow(max(0.0, 1.0 - r), 2.0);
}
