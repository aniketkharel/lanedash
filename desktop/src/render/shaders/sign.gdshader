shader_type spatial;
render_mode unshaded, cull_disabled;
uniform vec4 tint_a : source_color = vec4(0.12,0.06,0.28,1);
uniform vec4 tint_b : source_color = vec4(0.78,0.20,0.44,1);
uniform vec4 accent : source_color = vec4(1.0,0.82,0.45,1);
uniform float grid_strength = 0.16;
uniform int motif = 0;

float coin(vec2 uv, vec2 center, vec2 scale) {
	vec2 p=(uv-center)*scale;
	return 1.0-smoothstep(0.92,1.0,length(p));
}
void fragment() {
	vec2 uv=UV;
	vec3 col=mix(tint_a.rgb,tint_b.rgb,pow(uv.y,1.25));
	vec3 ink=vec3(0.035,0.032,0.048);
	if (motif==1) {
		float c1=coin(uv,vec2(0.21,0.37),vec2(10.0,4.6));
		float c2=coin(uv,vec2(0.76,0.29),vec2(12.0,5.5));
		float inset1=coin(uv,vec2(0.21,0.37),vec2(13.0,6.0));
		float inset2=coin(uv,vec2(0.76,0.29),vec2(15.0,7.0));
		col=mix(col,ink,max(c1,c2));
		col=mix(col,accent.rgb,max(inset1,inset2)*0.85);
		float slash=step(0.47,fract(uv.x*6.0-uv.y*2.0))*step(fract(uv.x*6.0-uv.y*2.0),0.58);
		col=mix(col,accent.rgb*1.2,slash*max(inset1,inset2));
	} else if (motif==2) {
		float angle=abs(uv.y-0.43)*0.5;
		float stripe=fract((uv.x-angle)*5.0);
		col=mix(col,accent.rgb,step(0.12,stripe)*step(stripe,0.30)*0.25);
	} else {
		float rad=length((uv-vec2(0.5,0.40))*vec2(1.0,1.3));
		float disc=1.0-smoothstep(0.25,0.26,rad);
		float cuts=step(0.48,uv.y)*step(0.55,fract((uv.y-0.48)*10.0));
		col=mix(col,accent.rgb,disc*(1.0-cuts)*0.7);
	}
	float frame=min(min(uv.x,1.0-uv.x),min(uv.y,1.0-uv.y));
	col=mix(ink,col,smoothstep(0.015,0.035,frame));
	ALBEDO=col;
}