shader_type spatial;
render_mode unshaded, cull_front;
uniform vec4 ink : source_color = vec4(0.0392157, 0.0392157, 0.0588235, 1.0);
uniform float outline_width = 0.04;
// Global fine-tune for the ink silhouette so outlines stay readable without looking heavy.
const float OUTLINE_SCALE = 0.72;

void vertex() {
	VERTEX += NORMAL * outline_width * OUTLINE_SCALE * 1.45;
}

void fragment() {
	ALBEDO = ink.rgb;
}
