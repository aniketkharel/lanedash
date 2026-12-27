shader_type spatial;
render_mode unshaded, cull_disabled, blend_mix, depth_draw_never;
void fragment() {
	float t=UV.y;
	float center=0.5+sin(t*19.0+TIME*22.0)*0.024*t;
	float edge=abs(UV.x-center);
	float serration=abs(fract(t*7.0+TIME*3.0)-0.5)*0.10;
	float width=(0.11+0.29*sin(t*3.14159))*pow(1.0-t,0.68)+serration*(1.0-t);
	float gold=smoothstep(0.24,0.91,t);
	vec3 outer=mix(vec3(0.08,0.85,1.0),vec3(1.0,0.30,0.08),gold);
	vec3 inner=mix(vec3(0.94,1.0,1.0),vec3(1.0,0.78,0.28),gold);
	float core=1.0-smoothstep(width*0.24,width*0.60,edge);
	float alpha=1.0-smoothstep(width*0.92,width*1.05,edge);
	float aura=exp(-edge*edge*45.0)*(1.0-t)*0.28;
	ALBEDO=mix(outer,inner,core);
	ALPHA=max(alpha,aura)*(1.0-smoothstep(0.94,1.0,t));
}
