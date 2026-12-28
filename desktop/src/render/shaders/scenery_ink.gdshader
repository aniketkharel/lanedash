shader_type spatial;
render_mode unshaded, cull_disabled;
uniform vec4 paint : source_color = vec4(1.0);
uniform bool use_vertex_color = false;
uniform vec4 sc_tone : source_color = vec4(1.0);
uniform vec4 sc_haze_color : source_color = vec4(0.28,0.19,0.23,1);
uniform float sc_haze_mix = 0.42;
uniform vec4 sc_ink : source_color = vec4(0.035,0.032,0.043,1);
uniform float sc_shade = 0.67;
uniform float sc_lit = 1.07;
varying vec3 local_pos;
varying vec3 world_pos;
varying vec3 world_normal;
varying vec4 vertex_col;

void vertex() {
	local_pos=VERTEX;
	world_pos=(MODEL_MATRIX*vec4(VERTEX,1.0)).xyz;
	world_normal=normalize(MODEL_NORMAL_MATRIX*NORMAL);
	vertex_col=COLOR;
}

float ink_band(float coord) {
	float width=max(fwidth(coord),0.025);
	return (1.0-smoothstep(0.065,0.065+width,abs(fract(coord)-0.5)))*(1.0-smoothstep(0.15,0.40,width));
}

void fragment() {
	vec3 n=normalize(world_normal);
	vec3 color=(use_vertex_color?vertex_col.rgb:paint.rgb)*sc_tone.rgb;
	float facing=dot(n,normalize(vec3(-0.36,0.78,0.51)));
	float lit=smoothstep(0.23,0.29,facing);
	color*=mix(sc_shade,sc_lit,lit);
	// Fine ink hatching is concentrated on the shaded planes.
	vec2 p=vec2(local_pos.x+local_pos.z*0.68,local_pos.y+local_pos.z*0.35);
	float hatch=ink_band((p.x+p.y)*8.5);
	float cross_hatch=ink_band((p.x-p.y)*10.0);
	float shadow=1.0-lit;
	color=mix(color,sc_ink.rgb,max(hatch*0.28,cross_hatch*0.10)*shadow);
	float haze=smoothstep(50.0,340.0,-world_pos.z);
	color=mix(color,sc_haze_color.rgb,haze*sc_haze_mix);
	ALBEDO=color;
}
