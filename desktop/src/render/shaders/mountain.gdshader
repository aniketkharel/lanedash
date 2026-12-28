shader_type spatial;
render_mode unshaded, cull_disabled;
uniform vec4 wire_color : source_color = vec4(0.10,0.09,0.13,1);
uniform float wire_alpha = 0.35;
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
	vec3 col=mix(vcol.rgb,wire_color.rgb,line*wire_alpha);
	float h=fract(local_pos.x*0.65+local_pos.y*0.85);
	float hatch=1.0-smoothstep(0.03,max(fwidth(h),0.10),abs(h-0.5));
	col=mix(col,wire_color.rgb,hatch*0.18);
	ALBEDO=col;
}