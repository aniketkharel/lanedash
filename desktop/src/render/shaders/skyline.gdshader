shader_type spatial;
render_mode unshaded, cull_disabled, blend_mix, depth_draw_never;
uniform vec4 far_color : source_color = vec4(0.42, 0.24, 0.58, 1.0);
uniform vec4 near_color : source_color = vec4(0.20, 0.12, 0.35, 1.0);
uniform vec4 window_color : source_color = vec4(1.0, 0.80, 0.52, 1.0);
uniform vec4 window_cool : source_color = vec4(0.55, 0.9, 0.92, 1.0);
uniform vec4 neon_a : source_color = vec4(0.0, 0.96, 0.83, 1.0);
uniform vec4 neon_b : source_color = vec4(1.0, 0.165, 0.52, 1.0);
uniform vec4 ink_color : source_color = vec4(0.0392157, 0.0392157, 0.0588235, 1.0);
uniform vec4 haze_color : source_color = vec4(0.30, 0.20, 0.26, 1.0);
uniform float haze_mix = 0.0;
uniform float window_brightness = 1.0;
uniform float neon_brightness = 1.0;
uniform float seed = 3.7;
uniform float height_scale = 1.0;
uniform float center_gap = 0.022;

float hash(float n) { return fract(sin(n*127.1+seed*311.7)*43758.5453); }

void fragment() {
	float x=UV.x;
	float y=1.0-UV.y;
	float gap_mask=smoothstep(center_gap,center_gap+0.008,abs(x-0.5));

	float far_id=floor(x*96.0);
	float far_off=seed;
	float far_top=(0.20+0.50*pow(hash(far_id*2.71+far_off*1.9),1.75))*height_scale*step(0.16,hash(far_id*5.03+far_off*0.4));

	float near_id=floor(x*49.0);
	float near_off=seed+9.0;
	float near_shape=hash(near_id*5.03+near_off*0.4);
	float local_x=fract(x*49.0);
	float near_top=(0.17+0.59*pow(hash(near_id*2.71+near_off*1.9),1.45))*height_scale*step(0.07,near_shape);
	float roof_step=step(0.55,near_shape)*step(0.32,abs(local_x-0.5))*0.045;
	near_top-=roof_step;
	float antenna=step(0.80,near_shape)*step(abs(local_x-0.5),0.025)*step(near_top,y)*step(y,near_top+0.08);

	vec3 color=far_color.rgb;
	float alpha=0.0;
	float ink_edge=0.0;
	if (y<far_top) {
		color=far_color.rgb;
		alpha=1.0;
	}
	if (y<near_top) {
		color=near_color.rgb;
		alpha=1.0;
		ink_edge=max(1.0-smoothstep(0.0,0.014,near_top-y),1.0-smoothstep(0.015,0.05,min(fract(x*49.0),1.0-fract(x*49.0))));
		vec2 wgrid=vec2(x*260.0,y*58.0);
		vec2 wid=floor(wgrid);
		vec2 wf=fract(wgrid);
		float wseed=hash(wid.x*3.17+wid.y*7.31+seed);
		float lit=step(0.87,wseed)*step(0.25,wf.x)*step(wf.x,0.72)*step(0.28,wf.y)*step(wf.y,0.70);
		float far_enough=step(0.06,near_top-y);
		vec3 wcol=mix(window_color.rgb,window_cool.rgb,step(0.70,hash(wid.x*1.13+wid.y*2.21+seed*4.0)));
		color=mix(color,wcol,clamp(lit*far_enough*0.56*window_brightness,0.0,1.0));
		float sign_pick=hash(near_id*4.13+seed*2.0);
		if (sign_pick>0.985 && y>0.10 && y<0.10+0.22*sign_pick) {
			vec3 sc=mod(floor(near_id*0.37*4.0),2.0)<0.5?neon_a.rgb:neon_b.rgb;
			if (wf.x>0.15 && wf.x<0.85) color=mix(color,sc,clamp(0.30*neon_brightness,0.0,1.0));
		}
	}
	if (alpha>0.0 && y<far_top && y>=near_top) {
		vec2 wgrid=vec2(x*380.0,y*72.0);
		vec2 wf=fract(wgrid);
		float lit=step(0.90,hash(floor(wgrid.x)*2.1+floor(wgrid.y)*4.7+seed*3.0))*step(0.25,wf.x)*step(wf.x,0.7);
		color=mix(color,window_color.rgb,clamp(lit*0.25*window_brightness,0.0,1.0));
	}
	if (antenna>0.5) {
		color=ink_color.rgb;
		alpha=1.0;
	}
	color=mix(color,haze_color.rgb,haze_mix);
	float hatch=step(0.82,fract(x*920.0+y*90.0));
	color=mix(color,ink_color.rgb,max(ink_edge*0.85,hatch*0.14));
	ALBEDO=color;
	ALPHA=alpha*gap_mask;
}
