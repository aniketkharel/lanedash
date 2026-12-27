shader_type spatial;
render_mode unshaded;
uniform vec4 paint : source_color = vec4(0.36, 0.79, 0.87, 1.0);
varying vec3 local_normal;
void vertex() {
	local_normal = NORMAL;
}
void fragment() {
	float tone = local_normal.y > 0.45 ? 1.0 : (local_normal.z > 0.35 ? 0.75 : 0.59);
	ALBEDO = paint.rgb * tone;
}
