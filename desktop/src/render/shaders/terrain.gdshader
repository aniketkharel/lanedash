shader_type spatial;
render_mode unshaded;
uniform float travel=0.0;
varying vec3 point;
float hash(vec2 v) { return fract(sin(dot(v,vec2(127.1,311.7)))*43758.5453); }
void vertex() { point=(MODEL_MATRIX*vec4(VERTEX,1.0)).xyz; }
void fragment() {
	float ax=abs(point.x);
	float z=point.z-travel;
	float depth=-point.z;
	float haze=smoothstep(65.0,350.0,depth);
	vec3 earth=mix(vec3(0.16,0.125,0.17),vec3(0.20,0.15,0.19),smoothstep(7.0,85.0,ax));
	// Widely spaced hand-inked ground marks, softened at a distance.
	vec2 grid=vec2(point.x/3.0,z/5.5);
	vec2 cell=floor(grid);
	vec2 uv=fract(grid);
	float scratch=step(0.56,hash(cell))*step(0.15,uv.x)*step(uv.x,0.86)*(1.0-smoothstep(0.015,0.055,abs(uv.y-0.35-uv.x*0.10)));
	earth=mix(earth,vec3(0.065,0.055,0.082),scratch*0.44*(1.0-haze));
	vec2 patch=vec2(point.x/6.0,z/9.0);
	vec2 tile=fract(patch);
	float density=hash(floor(patch));
	float mask=smoothstep(0.0,0.2,tile.x)*(1.0-smoothstep(0.75,1.0,tile.x))*smoothstep(0.0,0.2,tile.y)*(1.0-smoothstep(0.75,1.0,tile.y));
	float inks=fract(point.x*0.8+z*1.5);
	float hatch=(1.0-smoothstep(0.04,0.16,abs(inks-0.5)))*step(0.65,density)*mask;
	earth=mix(earth,vec3(0.095,0.077,0.105),hatch*0.40*(1.0-haze));
	earth+=vec3(0.035,0.018,0.026)*(density-0.5)*mask;
	float shoulder=step(4.5,ax)*step(ax,7.6);
	vec2 slab=fract(vec2(point.x/1.6,z/5.0));
	float seam=1.0-smoothstep(0.015,0.04,min(min(slab.x,1.0-slab.x),min(slab.y,1.0-slab.y)));
	vec3 paving=mix(vec3(0.215,0.205,0.237),vec3(0.086,0.078,0.108),seam*0.65);
	float drain=step(abs(ax-6.1),0.3)*step(abs(fract(z/20.0)-0.5),0.035);
	paving=mix(paving,vec3(0.075,0.07,0.09),drain*0.85);
	vec3 color=mix(earth,paving,shoulder);
	color=mix(color,vec3(0.30,0.18,0.23),haze*0.55);
	ALBEDO=color;
}