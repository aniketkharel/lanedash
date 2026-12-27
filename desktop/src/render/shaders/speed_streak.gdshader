shader_type spatial;
render_mode unshaded, cull_disabled, depth_draw_never;
uniform float intensity=0.0;
void fragment() {
	float edge=abs(UV.x-0.5)*2.0;
	float taper=sin(UV.y*3.14159);
	float line=1.0-smoothstep(max(0.05,taper*0.35),max(0.08,taper),edge);
	ALBEDO=mix(vec3(0.39,0.78,0.9),vec3(0.9,0.99,1.0),taper);
	ALPHA=line*taper*intensity*COLOR.a;
}
