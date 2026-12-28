shader_type spatial;
render_mode unshaded;
uniform float travel=0.0;
uniform vec4 asphalt_near : source_color=vec4(0.095,0.108,0.135,1);
uniform vec4 asphalt_far : source_color=vec4(0.26,0.16,0.21,1);
uniform vec4 asphalt_stroke : source_color=vec4(0.035,0.041,0.055,1);
uniform vec4 asphalt_edge : source_color=vec4(0.01,0.065,0.062,1);
varying vec3 world_pos;
float hash(vec2 v) { return fract(sin(dot(v,vec2(127.1,311.7)))*43758.5453); }
void vertex() { world_pos=(MODEL_MATRIX*vec4(VERTEX,1.0)).xyz; }
void fragment() {
	vec2 p=vec2(world_pos.x,world_pos.z-travel);
	float ax=abs(p.x);
	float depth=-world_pos.z;
	float fog=smoothstep(45.0,275.0,depth);
	vec3 surface=mix(asphalt_near.rgb,asphalt_far.rgb,fog);
	// Fine longitudinal ink strokes are fixed to the moving asphalt.
	vec2 stroke_grid=p*vec2(16.0,0.23);
	vec2 cell=floor(stroke_grid);
	vec2 f=fract(stroke_grid);
	float stroke_seed=hash(cell);
	float stroke=step(0.74,stroke_seed)*(1.0-smoothstep(0.02,0.13,abs(f.x-0.5)))*smoothstep(0.04,0.28,f.y)*(1.0-smoothstep(0.68,0.98,f.y));
	stroke*=1.0-smoothstep(26.0,100.0,depth);
	surface=mix(surface,asphalt_stroke.rgb,stroke*0.54);
	float grain=hash(floor(p*vec2(20.0,22.0)))-0.5;
	surface+=grain*0.007*(1.0-fog);
	float lane_local=p.x-2.35*round(p.x/2.35);
	float tracks=exp(-pow((abs(lane_local)-0.62)/0.33,2.0));
	surface*=1.0-0.075*tracks;
	float seam=1.0-smoothstep(0.01,0.024,abs(fract(p.y/16.0)-0.5));
	surface*=1.0-seam*0.12;
	// The three equal 2.35 m driving lanes end at the painted shoulder line.
	surface*=mix(1.0,0.79,smoothstep(3.525,3.65,ax));
	// A restrained strip of reflected teal along the guardrail.
	surface+=asphalt_edge.rgb*pow(smoothstep(3.3,4.5,ax),3.0)*3.0;
	ALBEDO=surface;
}
