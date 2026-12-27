shader_type spatial;
render_mode unshaded;
uniform float travel = 0.0;
varying vec3 world_pos;
float hash(vec2 v) { return fract(sin(dot(v,vec2(127.1,311.7)))*43758.5453); }
void vertex() { world_pos=(MODEL_MATRIX*vec4(VERTEX,1.0)).xyz; }
void fragment() {
	vec2 p=vec2(world_pos.x,world_pos.z-travel);
	float fog=smoothstep(24.0,160.0,-world_pos.z);
	vec3 asphalt=mix(vec3(0.075,0.095,0.145),vec3(0.17,0.085,0.17),fog);
	float edge=smoothstep(2.5,4.0,abs(p.x));
	vec2 grid=vec2(p.x*14.0,p.y*0.95);
	float cell=hash(floor(grid));
	float stroke=step(0.80,cell)*smoothstep(0.72,0.81,fract(grid.x))*(1.0-smoothstep(0.90,0.98,fract(grid.x)))*step(0.32,fract(grid.y));
	float wear=hash(floor(p*vec2(6.0,1.5)))*0.035;
	float longline=step(0.96,hash(floor(vec2(p.x*5.0,p.y*0.12))))*step(0.87,fract(p.x*5.0));
	vec3 reflected=vec3(0.02,0.085,0.087)*pow(edge,2.3);
	vec3 dusk=vec3(0.13,0.045,0.02)*fog*exp(-abs(p.x)*0.54);
	ALBEDO=asphalt*(1.0-stroke*0.32-longline*0.35-edge*0.15-wear)+reflected+dusk;
}
