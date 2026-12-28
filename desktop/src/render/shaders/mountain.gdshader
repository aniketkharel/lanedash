shader_type spatial;
render_mode unshaded, cull_disabled;
uniform vec4 wire_color : source_color = vec4(0.10,0.09,0.13,1);
uniform float wire_alpha = 0.35;
uniform vec4 tint : source_color = vec4(1.0);
uniform vec4 fill_color : source_color = vec4(0.5,0.55,0.62,1);
uniform float fill_mix = 0.0;
uniform vec4 haze_color : source_color = vec4(0.28,0.19,0.23,1);
uniform float haze_mix = 0.0;
varying vec3 bary;
varying vec4 vcol;
varying vec3 local_pos;
void vertex() {
	bary=vec3(UV,1.0-UV.x-UV.y);
	vcol=COLOR;
	local_pos=VERTEX;
}
void fragment() {
	float m=min(bary.x,min(bary.y,bary.z));
	float w=max(fwidth(m),0.0005);
	float line=1.0-smoothstep(0.0,w*1.15,m);
	vec3 base=mix(vcol.rgb*tint.rgb,fill_color.rgb,fill_mix);
	vec3 col=mix(base,wire_color.rgb,line*wire_alpha);
	float h=fract(local_pos.x*0.65+local_pos.y*0.85);
	float hatch=1.0-smoothstep(0.03,max(fwidth(h),0.10),abs(h-0.5));
	col=mix(col,wire_color.rgb,hatch*0.18);
	col=mix(col,haze_color.rgb,haze_mix);
	ALBEDO=col;
}
