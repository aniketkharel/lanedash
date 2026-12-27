shader_type spatial;
render_mode unshaded;
uniform vec4 paint : source_color = vec4(0.3,0.7,0.8,1.0);
void fragment() {
	float light = dot(normalize(NORMAL), normalize(vec3(-0.3,0.8,0.6)));
	float tone = light > 0.25 ? 1.0 : 0.64;
	ALBEDO = paint.rgb * tone;
}
