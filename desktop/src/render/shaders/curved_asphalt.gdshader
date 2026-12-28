shader_type spatial;
render_mode unshaded;
// Curved-road asphalt. Metric road coordinates arrive in UV2:
//   UV2.x = lateral offset from the centreline in metres (+ = right)
//   UV2.y = distance along the centreline in metres
uniform vec4 asphalt_near : source_color=vec4(0.095,0.108,0.135,1);
uniform vec4 asphalt_far : source_color=vec4(0.26,0.16,0.21,1);
uniform vec4 asphalt_stroke : source_color=vec4(0.035,0.041,0.055,1);
uniform vec4 asphalt_edge : source_color=vec4(0.01,0.065,0.062,1);
uniform float wetness=0.0;
// Half-width of the painted lane field and of the full asphalt (defaults = 3-lane 9 m road).
uniform float road_lane_half = 3.525;
uniform float road_edge_half = 4.5;
varying vec3 world_pos;
float hash(vec2 v) { return fract(sin(dot(v,vec2(127.1,311.7)))*43758.5453); }
void vertex() { world_pos=(MODEL_MATRIX*vec4(VERTEX,1.0)).xyz; }
void fragment() {
	vec2 p=UV2;
	float ax=abs(p.x);
	// Camera-relative depth stays correct while the track frame is rebased.
	float depth=-world_pos.z;
	float fog=smoothstep(45.0,275.0,depth);
	vec3 surface=mix(asphalt_near.rgb,asphalt_far.rgb,fog);
	// Fine longitudinal ink strokes are fixed to the road coordinates.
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
	// Equal 2.35 m driving lanes end at the painted shoulder line.
	surface*=mix(1.0,0.79,smoothstep(road_lane_half,road_lane_half+0.125,ax));
	// A restrained strip of reflected teal along the guardrail.
	surface+=asphalt_edge.rgb*pow(smoothstep(road_lane_half-0.225,road_edge_half,ax),3.0)*3.0;
	if (wetness>0.005) {
		float pulse=hash(floor(vec2(p.x*5.0,p.y*0.22)));
		float smear=0.45+0.55*smoothstep(0.12,0.88,pulse);
		float edge=exp(-pow((ax-(road_edge_half-0.75))/0.85,2.0));
		float wet_patch=0.50+0.50*hash(floor(vec2(p.x*0.8,p.y*0.13)));
		surface*=1.0-wetness*wet_patch*0.15;
		surface+=vec3(0.04,0.31,0.29)*edge*smear*wetness*0.40;
		vec2 puddle_grid=p*vec2(0.82,0.17);
		vec2 pool=fract(puddle_grid)-0.5;
		float pool_seed=hash(floor(puddle_grid));
		float puddle=(1.0-smoothstep(0.25,0.48,length(pool*vec2(1.35,1.0))))*step(0.42,pool_seed);
		vec3 reflected_sky=mix(asphalt_far.rgb,vec3(0.16,0.24,0.30),0.35);
		surface=mix(surface,reflected_sky,puddle*wetness*0.20);
		float shine=exp(-pow(p.x/1.5,2.0))*fog;
		surface+=asphalt_far.rgb*shine*wetness*0.12;
	}
	ALBEDO=surface;
}
