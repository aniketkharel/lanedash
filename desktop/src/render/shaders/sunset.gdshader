shader_type spatial;
render_mode unshaded, cull_back;
uniform vec4 top_color : source_color=vec4(0.94,0.36,0.48,1);
uniform vec4 bottom_color : source_color=vec4(1.0,0.73,0.46,1);
uniform vec4 stripe_color : source_color=vec4(0.48,0.22,0.31,1);
uniform float stripe_opacity = 0.68;
uniform float stripe_count = 9.0;
uniform float stripe_zone = 0.53;
varying vec3 surface;

void vertex() {
	surface=normalize(VERTEX);
}

void fragment() {
	float v=clamp(surface.y*0.5+0.5,0.0,1.0);
	vec3 solar=mix(bottom_color.rgb,top_color.rgb,smoothstep(0.06,0.94,v));
	float band=0.5+0.5*sin(v*52.0);
	solar*=0.97+0.035*band;
	if (v<stripe_zone && stripe_opacity>0.001) {
		float t=v/stripe_zone;
		float gap=mix(0.54,0.10,t);
		float phase=fract(v*stripe_count);
		solar=mix(solar,stripe_color.rgb,smoothstep(1.0-gap,1.0-gap+0.025,phase)*stripe_opacity);
	}
	ALBEDO=solar;
}
