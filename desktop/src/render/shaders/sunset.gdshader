shader_type spatial;
render_mode unshaded;
uniform vec4 deep_color : source_color=vec4(1.0,0.24,0.12,1);
uniform vec4 hot_color : source_color=vec4(1.0,0.89,0.53,1);
varying vec3 surface;
float hash(vec3 p) { return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453); }
float noise(vec3 p) {
	vec3 i=floor(p),f=fract(p); vec3 u=f*f*(3.0-2.0*f);
	float a=mix(hash(i),hash(i+vec3(1,0,0)),u.x);
	float b=mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),u.x);
	float c=mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),u.x);
	float d=mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),u.x);
	return mix(mix(a,b,u.y),mix(c,d,u.y),u.z);
}
void vertex() { surface=normalize(VERTEX); }
void fragment() {
	vec3 p=normalize(surface);
	float limb=clamp(dot(normalize(NORMAL),normalize(VIEW)),0.0,1.0);
	float cell=noise(p*88.0+vec3(3.0,8.0,1.0));
	float gas=noise(p*12.0+vec3(cell*0.6,cell*0.3,0.0))*0.65+noise(p*27.0)*0.35;
	float channels=smoothstep(0.26,0.77,gas)*0.20+cell*0.08;
	float heat=clamp(0.30+0.66*pow(limb,0.45)+channels-0.13,0.0,1.0);
	vec3 solar=mix(deep_color.rgb,hot_color.rgb,heat);
	solar*=0.86+0.19*gas+0.06*cell;
	ALBEDO=solar;
}
