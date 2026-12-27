shader_type spatial;
render_mode unshaded, cull_disabled, depth_draw_never;
uniform vec4 tint : source_color = vec4(1.0,0.67,0.18,1);
uniform float age = 0.0;
void fragment() {
	vec2 p=(UV-0.5)*2.0;
	float r=length(p);
	float angle=atan(p.y,p.x);
	float wave=0.39+age*0.60;
	float jagged=wave+0.09*sin(angle*9.0)+0.045*sin(angle*17.0);
	float edge=abs(r-jagged);
	float ink=1.0-smoothstep(0.055,0.085,edge);
	float rim=1.0-smoothstep(0.028,0.05,edge);
	float star=pow(max(0.0,sin(angle*7.0)),20.0)*smoothstep(wave-0.05,wave,r)*(1.0-smoothstep(wave+0.21,wave+0.30,r));
	ALBEDO=mix(vec3(0.025,0.025,0.045),mix(tint.rgb,vec3(1.0,0.96,0.75),0.55),max(rim,star));
	ALPHA=max(ink,star)*(1.0-age);
}
