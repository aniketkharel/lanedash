shader_type spatial;
render_mode unshaded, cull_disabled;
uniform vec4 stripe_a : source_color = vec4(1.0, 0.82, 0.24, 1.0);
uniform vec4 stripe_b : source_color = vec4(0.07, 0.06, 0.12, 1.0);
uniform float stripes = 4.2;
void fragment() {
	vec2 uv=UV;
	float edge=min(min(uv.x,1.0-uv.x),min(uv.y,1.0-uv.y));
	float band=fract((uv.x+uv.y*1.35)*stripes);
	vec3 col=band<0.5?stripe_a.rgb:stripe_b.rgb;
	col=mix(col,vec3(0.04,0.04,0.06),1.0-smoothstep(0.0,0.055,edge));
	col+=stripe_a.rgb*0.10*exp(-edge*18.0);
	ALBEDO=col;
}
