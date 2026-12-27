shader_type sky;

uniform vec3 sun_direction=vec3(0.0,0.085,-1.0);
uniform vec4 zenith : source_color=vec4(0.045,0.038,0.12,1);
uniform vec4 horizon : source_color=vec4(0.75,0.29,0.35,1);
uniform vec4 upper_cloud : source_color=vec4(0.36,0.20,0.42,1);

float hash(vec2 p) { return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
float noise(vec2 p) {
	vec2 i=floor(p), f=fract(p);
	vec2 u=f*f*(3.0-2.0*f);
	return mix(mix(hash(i),hash(i+vec2(1,0)),u.x),mix(hash(i+vec2(0,1)),hash(i+1.0),u.x),u.y);
}
float fbm(vec2 p) {
	float n=0.0;
	float amplitude=0.5;
	for(int i=0;i<4;i++) {
		n+=noise(p)*amplitude;
		p=p*2.03+vec2(17.1,9.3);
		amplitude*=0.5;
	}
	return n;
}
void sky() {
	vec3 direction=normalize(EYEDIR);
	float elevation=max(direction.y,0.0);
	float angle=atan(direction.x,-direction.z);
	float sunset=max(dot(direction,normalize(sun_direction)),0.0);
	float warmth=pow(sunset,5.0);
	vec3 color=mix(vec3(0.075,0.055,0.15),horizon.rgb*mix(0.35,0.9,warmth),exp(-elevation*8.0));
	color=mix(color,zenith.rgb,smoothstep(0.08,0.72,elevation));
	float corona=pow(sunset,34.0);
	float haze=pow(sunset,110.0);
	color+=vec3(0.64,0.20,0.075)*corona*0.29+vec3(0.92,0.41,0.13)*haze*0.24;
	vec2 cloud_uv=vec2(angle*4.4,elevation*36.0);
	float cloud=fbm(cloud_uv+vec2(8.4,3.1));
	float clouds=smoothstep(0.49,0.76,cloud)*smoothstep(0.005,0.07,elevation)*(1.0-smoothstep(0.23,0.61,elevation));
	vec3 cloud_col=mix(upper_cloud.rgb,vec3(0.95,0.38,0.31),warmth*exp(-elevation*4.0));
	color=mix(color,cloud_col,clouds*0.50);
	vec2 stars=vec2(angle*140.0,elevation*210.0);
	float star=hash(floor(stars));
	float point=1.0-smoothstep(0.045,0.18,length(fract(stars)-0.5));
	color+=vec3(0.63,0.76,1.0)*point*step(0.996,star)*smoothstep(0.14,0.44,elevation)*(1.0-corona);
	COLOR=max(color,vec3(0.0));
}
