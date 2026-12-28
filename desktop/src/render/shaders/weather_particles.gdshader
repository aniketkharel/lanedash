shader_type spatial;
render_mode unshaded, cull_disabled, blend_mix, depth_draw_never, shadows_disabled;
uniform float weather_intensity=0.0;
uniform float weather_clock=0.0;
uniform float road_travel=0.0;
uniform bool dust=false;
varying float variation;

void vertex() {
	vec4 seed=INSTANCE_CUSTOM;
	variation=seed.w;
	float depth=mod(seed.y*92.0+road_travel*(dust?0.62:0.92)+weather_clock*2.0,92.0)-85.0;
	if (dust) {
		float side=seed.x<0.5?-1.0:1.0;
		float x=side*(6.1+fract(seed.x*2.0+weather_clock*0.015)*8.0);
		float y=0.38+seed.z*0.92;
		VERTEX.x*=0.8+seed.w*1.2;
		VERTEX.y*=0.65+seed.z;
		VERTEX+=vec3(x,y,depth);
	} else {
		float y=mod(seed.z*8.5-weather_clock*(15.0+seed.w*5.0),8.5);
		float x=fract(seed.x+weather_clock*0.033)*26.0-13.0;
		VERTEX.y*=0.85+seed.w*0.7;
		VERTEX.x+=VERTEX.y*0.20;
		VERTEX+=vec3(x,y,depth);
	}
}
void fragment() {
	if (dust) {
		float radial=length((UV-0.5)*2.0);
		ALBEDO=vec3(0.52,0.45,0.47);
		ALPHA=(1.0-smoothstep(0.13,1.0,radial))*weather_intensity*(0.08+variation*0.08);
	} else {
		float across=1.0-smoothstep(0.12,0.48,abs(UV.x-0.5));
		float taper=sin(UV.y*3.14159265);
		ALBEDO=vec3(0.65,0.78,0.86);
		ALPHA=across*taper*weather_intensity*(0.19+variation*0.26);
	}
}
