shader_type canvas_item;
uniform sampler2D screen_texture : hint_screen_texture, repeat_disable, filter_linear;
uniform float intensity=0.0;
uniform float nitro=0.0;
uniform float invert_flash=0.0;
uniform float aspect=1.7777778;
uniform vec4 ink_color : source_color=vec4(0.039,0.039,0.059,1);
uniform vec4 line_color : source_color=vec4(0.96,0.98,1.0,1);

float hash(float n) { return fract(sin(n*127.1+31.7)*43758.5453); }

void fragment() {
	vec2 uv=UV;
	vec2 centered=uv-0.5;
	vec2 q=centered*vec2(aspect,1.0);
	float edge=0.5*length(vec2(aspect,1.0));
	float rn=length(q)/edge;
	float ang=atan(q.y,q.x);
	float seg=(ang+PI)*98.0/PI;
	float id=floor(seg);
	float f=fract(seg);
	float rnd=hash(id*2.17+3.3);
	float rnd2=hash(id*7.41+9.1);
	float inner=mix(0.96,0.72,clamp(intensity*0.85+nitro*0.15,0.0,1.0))-rnd2*0.07;
	float mask=smoothstep(inner,inner+0.18,rn)*(1.0-smoothstep(0.98,1.28,rn));
	float line_presence=step(0.60,rnd);
	float width=0.09+0.17*rnd2;
	float d=abs(f-0.5);
	float core=1.0-smoothstep(width*0.08,width*0.26,d);
	float soft_halo=1.0-smoothstep(width*0.18,width*2.05,d);
	float opacity=clamp(intensity*0.36+nitro*0.16,0.0,0.40);
	vec3 line_col=mix(ink_color.rgb,line_color.rgb,smoothstep(0.0,0.60,core));
	float line_alpha=mask*line_presence*opacity*mix(soft_halo*0.38,0.72,core);
	vec4 out_color=vec4(line_col,line_alpha);
	if (invert_flash>0.001) {
		vec3 scr=texture(screen_texture,SCREEN_UV).rgb;
		float luma=dot(scr,vec3(0.299,0.587,0.114));
		float bw=step(0.47,luma);
		vec3 comic=mix(vec3(0.035,0.033,0.050),vec3(0.98,0.96,0.90),bw);
		out_color=vec4(mix(out_color.rgb,comic,invert_flash),max(out_color.a,invert_flash));
	}
	COLOR=out_color;
}
