shader_type spatial;
render_mode unshaded, cull_back;
uniform vec4 glass_color : source_color = vec4(0.07,0.13,0.20,1.0);
varying vec3 local_pos;
varying vec3 local_normal;
void vertex() {
	local_pos=VERTEX;
	local_normal=NORMAL;
}
void fragment() {
	float upward=smoothstep(0.25,0.80,local_normal.y);
	vec3 glass=mix(glass_color.rgb*0.65,glass_color.rgb*1.15,upward);
	float rear=step(0.83,local_pos.z)*step(abs(local_pos.x),0.56)*step(1.13,local_pos.y);
	float diagonal=local_pos.x-(local_pos.y-1.20)*1.05;
	float width=max(fwidth(diagonal),0.008);
	float first=1.0-smoothstep(0.020,0.020+width,abs(diagonal+0.33));
	float second=1.0-smoothstep(0.011,0.011+width,abs(diagonal+0.20));
	float ends=smoothstep(1.16,1.20,local_pos.y)*(1.0-smoothstep(1.40,1.44,local_pos.y));
	ALBEDO=mix(glass,vec3(0.78,0.91,0.94),max(first,second)*rear*ends*0.92);
}