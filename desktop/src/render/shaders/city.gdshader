shader_type spatial;
render_mode unshaded;
uniform vec4 paint : source_color=vec4(0.13,0.13,0.23,1);
uniform float window_density=0.58;
uniform float window_brightness=0.8;
varying vec3 local_point;
varying vec3 local_normal;
varying vec3 world_point;
float hash(vec2 p) { return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
void vertex() {
	local_point=VERTEX;
	local_normal=NORMAL;
	world_point=(MODEL_MATRIX*vec4(VERTEX,1.0)).xyz;
}
void fragment() {
	float facing=abs(local_normal.y);
	float horizontal=abs(local_normal.z)>0.5?local_point.x:local_point.z;
	vec2 grid=vec2(horizontal/1.28,local_point.y/1.52);
	vec2 tile=fract(grid);
	float seed=hash(floor(grid)+vec2(MODEL_MATRIX[3].x,MODEL_MATRIX[3].y)*1.72);
	float window_mask=step(0.25,tile.x)*step(tile.x,0.69)*step(0.25,tile.y)*step(tile.y,0.76)*(1.0-step(0.5,facing));
	float frame=step(0.19,tile.x)*step(tile.x,0.75)*step(0.19,tile.y)*step(tile.y,0.82)*(1.0-step(0.5,facing));
	float floor_line=step(0.93,tile.y)*(1.0-step(0.5,facing));
	float hatch=step(0.9,fract((local_point.x+local_point.z+local_point.y*0.55)*5.0));
	float angle=abs(local_normal.x)>0.5?0.73:1.0;
	vec3 wall=paint.rgb*(angle+facing*0.13)*(1.0-floor_line*0.24-hatch*0.08);
	wall=mix(wall,vec3(0.020,0.025,0.055),frame*0.64);
	vec3 glass=mix(vec3(0.13,0.35,0.42),vec3(0.98,0.71,0.38),step(0.73,seed));
	float light=step(1.0-window_density,seed);
	wall=mix(wall,glass*window_brightness,window_mask*light);
	float haze=smoothstep(115.0,360.0,-world_point.z);
	ALBEDO=mix(wall,vec3(0.19,0.105,0.19),haze*0.35);
}
