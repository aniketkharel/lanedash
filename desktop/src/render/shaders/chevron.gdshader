shader_type spatial;
render_mode unshaded, cull_disabled;
uniform vec4 color_a : source_color = vec4(0.0, 0.96, 0.83, 1.0);
uniform vec4 color_b : source_color = vec4(1.0, 0.165, 0.52, 1.0);
uniform vec4 panel_color : source_color = vec4(0.05, 0.065, 0.16, 1.0);
uniform float direction = 1.0;

void fragment() {
	vec2 uv=UV;
	vec3 col=panel_color.rgb;
	col+=vec3(0.05,0.06,0.15)*(1.0-uv.y);
	float edge=min(min(uv.x,1.0-uv.x),min(uv.y,1.0-uv.y));
	vec3 border=mix(color_a.rgb,color_b.rgb,clamp(uv.x,0.0,1.0));
	col+=border*0.12*exp(-edge*16.0);
	float frame=1.0-smoothstep(0.030,0.052,edge);
	col=mix(col,border,frame);
	float u=direction>0.0?uv.x:1.0-uv.x;
	float y=abs(uv.y-0.5)*2.0;
	float s=u-(1.0-y)*0.22;
	float pattern=s*4.2;
	float idx=floor(pattern);
	float f=fract(pattern);
	float band=smoothstep(0.0,0.05,f)*(1.0-smoothstep(0.34,0.40,f));
	float inset=smoothstep(0.16,0.25,y)*(1.0-smoothstep(0.78,0.87,y));
	vec3 chev_col=mod(idx,2.0)<0.5?color_a.rgb:color_b.rgb;
	col=mix(col,chev_col,band*inset);
	col+=chev_col*0.30*band*inset;
	ALBEDO=col;
}
