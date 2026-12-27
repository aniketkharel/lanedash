shader_type spatial;
render_mode unshaded;
uniform float travel=0.0;
varying vec3 point;
void vertex() { point=(MODEL_MATRIX*vec4(VERTEX,1.0)).xyz; }
void fragment() {
	float haze=smoothstep(60.0,310.0,-point.z);
	vec3 color=mix(vec3(0.035,0.049,0.082),vec3(0.20,0.10,0.17),haze);
	float z=point.z-travel;
	float street_z=abs(fract(z/40.0+0.5)-0.5);
	float street_x=abs(fract((abs(point.x)-21.0)/22.0+0.5)-0.5);
	float road=1.0-smoothstep(0.07,0.10,min(street_z,street_x));
	float curb=1.0-smoothstep(0.015,0.045,abs(min(street_z,street_x)-0.10));
	float blocks=step(0.92,fract(point.x*0.19+z*0.023))*0.045;
	color=mix(color,vec3(0.018,0.025,0.047),road*0.82);
	color+=vec3(0.055,0.085,0.10)*curb*0.50;
	ALBEDO=color*(1.0-blocks);
}
