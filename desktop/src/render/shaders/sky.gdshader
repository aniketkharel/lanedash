shader_type sky;

uniform vec3 sun_direction=vec3(0.0,0.105,-1.0);
uniform vec4 zenith : source_color=vec4(0.075,0.071,0.133,1);
uniform vec4 upper : source_color=vec4(0.16,0.13,0.235,1);
uniform vec4 mid : source_color=vec4(0.38,0.23,0.34,1);
uniform vec4 low : source_color=vec4(0.66,0.35,0.43,1);
uniform vec4 horizon : source_color=vec4(0.82,0.48,0.40,1);
uniform vec4 halo_color : source_color=vec4(0.56,0.20,0.10,1);
uniform vec4 glow_color : source_color=vec4(0.95,0.54,0.35,1);
uniform vec4 core_color : source_color=vec4(1.0,0.82,0.55,1);
uniform vec4 streak_color : source_color=vec4(0.14,0.10,0.19,1);
uniform vec4 streak_warm_color : source_color=vec4(0.34,0.18,0.25,1);
uniform float halo_alpha = 1.0;
uniform float glow_alpha = 1.0;
uniform float star_alpha = 1.0;
uniform float streak_alpha = 0.20;
uniform float weather_cloud = 0.0;

float hash(vec2 p) { return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
float noise(vec2 p) {
	vec2 i=floor(p), f=fract(p);
	vec2 u=f*f*(3.0-2.0*f);
	return mix(mix(hash(i),hash(i+vec2(1,0)),u.x),mix(hash(i+vec2(0,1)),hash(i+1.0),u.x),u.y);
}

void sky() {
	vec3 direction=normalize(EYEDIR);
	float elevation=max(direction.y,0.0);
	float angle=atan(direction.x,-direction.z);
	float sunset=max(dot(direction,normalize(sun_direction)),0.0);
	float warmth=pow(sunset,4.0);

	vec3 color=horizon.rgb;
	color=mix(color,low.rgb,smoothstep(0.0,0.055,elevation));
	color=mix(color,mid.rgb,smoothstep(0.045,0.135,elevation));
	color=mix(color,upper.rgb,smoothstep(0.115,0.245,elevation));
	color=mix(color,zenith.rgb,smoothstep(0.21,0.47,elevation));

	float horizon_glow=exp(-elevation*13.0)*warmth;
	float wide=pow(sunset,9.0);
	float tight=pow(sunset,70.0);
	float core=pow(sunset,420.0);
	color+=halo_color.rgb*halo_alpha*(horizon_glow*0.18+wide*0.12);
	color+=glow_color.rgb*glow_alpha*tight*0.09;
	color+=core_color.rgb*glow_alpha*core*0.05;

	// Thin horizontal dusk streaks low over the horizon.
	float band=noise(vec2(angle*3.4,elevation*58.0))*0.62+noise(vec2(angle*7.0+4.0,elevation*112.0))*0.38;
	float streaks=smoothstep(0.57,0.81,band)*smoothstep(0.008,0.045,elevation)*(1.0-smoothstep(0.12,0.25,elevation));
	vec3 streak=mix(streak_color.rgb,streak_warm_color.rgb,warmth);
	color=mix(color,streak,streaks*streak_alpha);

	// Sparse cool stars in the upper sky.
	vec2 stars=vec2(angle*155.0,elevation*240.0);
	float star=hash(floor(stars));
	float point=1.0-smoothstep(0.045,0.16,length(fract(stars)-0.5));
	color+=vec3(0.78,0.86,1.0)*point*step(0.9885,star)*smoothstep(0.16,0.38,elevation)*(1.0-core)*0.95*star_alpha;
	color+=(hash(floor(vec2(angle,elevation)*1500.0))-0.5)*0.008;
	if (weather_cloud>0.005) {
		float cloud=noise(vec2(angle*2.5,elevation*17.0))*0.65+noise(vec2(angle*5.5+2.0,elevation*33.0))*0.35;
		float sheet=smoothstep(0.27,0.76,cloud)*smoothstep(0.018,0.12,elevation);
		color=mix(color,vec3(0.10,0.12,0.19),sheet*weather_cloud*0.54);
	}
	COLOR=max(color,vec3(0.0));
}
