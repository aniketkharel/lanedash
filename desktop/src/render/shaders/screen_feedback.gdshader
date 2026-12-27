shader_type canvas_item;
uniform float hit=0.0;
uniform float boost=0.0;
uniform float kickoff=0.0;
uniform float fever=0.0;
float hash(float x) { return fract(sin(x*127.1)*43758.5453); }
void fragment() {
	vec2 p=(UV-0.5)*2.0;
	float edge=pow(clamp(max(abs(p.x),abs(p.y)),0.0,1.0),5.0);
	float rush=pow(abs(p.x),6.0)*boost*0.10;
	float pulse=edge*kickoff*0.17;
	vec3 color=mix(vec3(0.26,0.58,0.96),vec3(1.0,0.68,0.12),fever);
	color=mix(color,vec3(1.0,0.20,0.22),hit);
	float wash=clamp(edge*(hit*0.72+fever*0.30)+rush+pulse,0.0,0.75);
	// Sparse outward-moving air streaks are confined to the lower outer view.
	vec2 direction=vec2((UV.x-0.5)*SCREEN_PIXEL_SIZE.y/SCREEN_PIXEL_SIZE.x,UV.y-0.37);
	float angle=atan(direction.y,direction.x);
	float sector=(angle+3.14159265)*18.0;
	float number=floor(sector);
	float seed=hash(number);
	float radial=length(direction);
	float head=fract(seed*7.0+TIME*(0.65+seed*0.45))*1.0;
	float segment=smoothstep(head,head+0.025,radial)*(1.0-smoothstep(head+0.10+seed*0.13,head+0.17+seed*0.13,radial));
	float streak=(1.0-smoothstep(0.016,0.055,abs(fract(sector)-0.5)))*segment*step(0.63,seed);
	float outer=smoothstep(0.27,0.43,abs(UV.x-0.5))*smoothstep(0.37,0.52,UV.y)*(1.0-smoothstep(0.89,0.99,UV.y));
	float air=streak*outer*boost*0.24;
	COLOR=vec4(mix(color,vec3(0.75,0.93,1.0),air/max(wash+air,0.001)),clamp(wash+air,0.0,0.8));
}
