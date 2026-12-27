shader_type spatial;
render_mode unshaded, cull_disabled, blend_add, depth_draw_never;
uniform vec4 tint : source_color = vec4(0.55, 0.94, 1.0, 1.0);
void fragment() {
	float t = UV.y;
	float x = abs(UV.x - 0.5)*2.0;
	float width = mix(0.14, 1.0, pow(1.0-t, 2.0));
	float a = max(0.0,1.0-x/max(width,0.01));
	ALBEDO = mix(tint.rgb, vec3(1.0), smoothstep(0.65, 0.98, a));
	ALPHA = a * (1.0-t*0.9);
}
