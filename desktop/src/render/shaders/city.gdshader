shader_type spatial;
render_mode unshaded;
uniform vec4 paint : source_color=vec4(0.13,0.13,0.23,1);
uniform float window_density=0.58;
uniform float window_brightness=0.8;
uniform float storefront=1.0;
varying vec3 local_point;
varying vec3 local_normal;
varying vec3 world_point;
float hash(vec2 p) { return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
void vertex() {
	local_point=VERTEX;
	local_normal=NORMAL;
	world_point=(MODEL_MATRIX*vec4(VERTEX,1.0)).xyz;
}
vec3 window_tint(float pick) {
	if (pick<0.60) return vec3(1.0,0.78,0.48);
	if (pick<0.84) return vec3(0.94,0.55,0.68);
	return vec3(0.44,0.84,0.81);
}
vec3 shop_tint(float pick) {
	if (pick<0.72) return vec3(1.0,0.80,0.52);
	if (pick<0.88) return vec3(0.42,0.85,0.82);
	return vec3(0.96,0.55,0.70);
}
void fragment() {
	float facing=abs(local_normal.y);
	float side_face=1.0-step(0.5,facing);
	float along_x=abs(local_normal.x)>0.5?1.0:0.0;
	float horizontal=along_x>0.5?local_point.z:local_point.x;
	float face_id=along_x>0.5?(local_normal.x>0.0?7.0:13.0):(local_normal.z>0.0?3.0:17.0);
	float seed=hash(vec2(MODEL_MATRIX[3].x*1.72+face_id,MODEL_MATRIX[3].y*2.31));
	vec3 wall=paint.rgb*(0.93+0.14*hash(vec2(seed,3.1)));

	vec2 grid=vec2(horizontal/1.34,local_point.y/1.52);
	grid.x+=face_id*0.37;
	vec2 id=floor(grid);
	vec2 tile=fract(grid);
	float cell_seed=hash(id+vec2(seed*57.0,face_id*11.0));
	float floor_shade=0.90+0.12*hash(vec2(id.y*0.5,seed*31.0));

	float edge_strip=step(tile.x,0.055)+step(0.945,tile.x);
	float spandrel=step(0.84,tile.y);
	float grain=hash(floor(vec2(horizontal*5.0,local_point.y*2.5))+seed)*0.06;
	wall*=floor_shade*(1.0-edge_strip*0.22-spandrel*0.16-grain);

	float in_window=step(0.20,tile.x)*step(tile.x,0.76)*step(0.24,tile.y)*step(tile.y,0.78)*side_face;
	float frame=step(0.15,tile.x)*step(tile.x,0.81)*step(0.19,tile.y)*step(tile.y,0.83)*side_face;

	vec3 frame_col=vec3(0.030,0.037,0.072);
	vec3 glass=mix(vec3(0.045,0.075,0.125),vec3(0.10,0.16,0.25),tile.y);
	float slash=fract((tile.x*0.8+tile.y*0.55)*1.7);
	glass+=vec3(0.07,0.11,0.15)*smoothstep(0.42,0.50,slash)*(1.0-smoothstep(0.54,0.62,slash));
	float lit=step(1.0-window_density,cell_seed);
	float glow=0.72+0.36*hash(vec2(cell_seed*91.0,id.x));
	vec3 lit_col=window_tint(hash(vec2(cell_seed*37.0,id.y*3.0)))*glow;
	float blinds=step(0.72,hash(vec2(id.x+seed,id.y*2.7)));
	float slat=mix(1.0,0.72+0.28*step(0.5,fract(tile.y*14.0)),blinds);
	lit_col*=slat*(0.86+0.24*tile.y);
	vec3 pane=mix(glass,lit_col*window_brightness,lit);

	vec3 surface=mix(wall,frame_col,frame*0.72);
	surface=mix(surface,pane,in_window);
	float glass_divider=max(step(0.475,tile.x)*step(tile.x,0.505),step(0.47,tile.y)*step(tile.y,0.53));
	surface=mix(surface,frame_col*0.85,glass_divider*in_window);

	if (storefront>0.5 && world_point.y<-1.50 && world_point.y>-3.40 && side_face>0.5) {
		float bay=horizontal/1.95+face_id*0.21;
		float bay_id=floor(bay);
		float bay_x=fract(bay);
		float shop_seed=hash(vec2(bay_id+seed*43.0,face_id));
		float plinth=step(world_point.y,-3.05);
		float awning=step(-1.94,world_point.y);
		float shop_win=step(0.07,bay_x)*step(bay_x,0.93)*step(-3.02,world_point.y)*step(world_point.y,-1.99);
		float shop_frame=step(0.025,bay_x)*step(bay_x,0.975)*step(-3.04,world_point.y)*step(world_point.y,-1.96);
		float open=step(0.32,shop_seed);
		vec3 shop_col=shop_tint(hash(vec2(shop_seed*29.0,face_id+seed)));
		float shop_light=0.40+0.22*hash(vec2(shop_seed*11.0,1.0));
		float shelf=0.84+0.16*step(0.45,fract((world_point.y+3.0)*6.5));
		float pane_split=step(0.32,bay_x)*step(bay_x,0.355)+step(0.645,bay_x)*step(bay_x,0.68);
		vec3 shop_glass=mix(vec3(0.04,0.07,0.11),shop_col*shop_light*shelf,open*(1.0-pane_split*0.9));
		float door=step(0.42,bay_x)*step(bay_x,0.58);
		shop_glass*=1.0-0.38*door;
		vec3 shop=mix(wall*0.62,frame_col,shop_frame*0.85);
		shop=mix(shop,shop_glass,shop_win);
		shop=mix(shop,shop_glass*0.40,plinth*shop_win);
		vec3 awning_base=mix(shop_col*0.34,wall*0.72,0.40);
		float stripes=step(0.5,fract(bay*4.0));
		vec3 awning_col=awning_base*(0.82+0.18*stripes);
		float lip=step(-1.62,world_point.y)*step(world_point.y,-1.50);
		shop=mix(shop,vec3(0.035,0.045,0.070),lip);
		shop=mix(shop,awning_col,awning-lip);
		surface=shop;
	}

	vec3 roof=vec3(0.030,0.040,0.075)*(0.85+0.30*hash(floor(vec2(local_point.x,local_point.z)*1.4)+seed));
	float roof_rx=min(fract(local_point.x/1.8),1.0-fract(local_point.x/1.8));
	float roof_rz=min(fract(local_point.z/1.8),1.0-fract(local_point.z/1.8));
	roof*=1.0-(1.0-smoothstep(0.0,0.035,min(roof_rx,roof_rz)))*0.38;
	surface=mix(surface,roof,step(0.5,facing));

	float haze=smoothstep(90.0,350.0,-world_point.z);
	surface=mix(surface,vec3(0.19,0.105,0.19),haze*0.56);
	ALBEDO=max(surface,vec3(0.0));
}
