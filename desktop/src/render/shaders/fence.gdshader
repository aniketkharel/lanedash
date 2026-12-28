shader_type spatial;
render_mode unshaded, cull_disabled;
uniform vec4 line_color : source_color = vec4(0.0392157, 0.0392157, 0.0588235, 1.0);
uniform float density = 9.0;
void fragment() {
	vec2 uv=UV;
	vec2 p=vec2(uv.x*density*1.55,uv.y*density);
	float a=abs(fract(p.x+p.y)-0.5);
	float b=abs(fract(p.x-p.y)-0.5);
	float m=min(a,b);
	if (m>0.105) discard;
	float edge=abs(uv.x-0.5)*2.0;
	ALBEDO=line_color.rgb;
}
