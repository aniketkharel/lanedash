extends Node3D
## Terrain3D 1.1.0 foothills + valley mountains for the linear wide highway.
## Twelve 512 m regions (x -1024..+1024, z -1024..+512), 256 samples at 2 m spacing each.
## The road corridor stays flat/low; rolling foothills rise on both sides into rocky,
## snow-capped 3D mountain ranges, with a distant range behind the city skyline.
const REGION_SIZE := 256
const VERTEX_SPACING := 2.0
const REGION_SPAN := 512.0
const CORRIDOR_Y := -0.16
const HEIGHT_SCALE := 185.0
const X_LOCATIONS := [-2,-1,0,1]
const Z_LOCATIONS := [-2,-1,0]

signal terrain_ready
signal build_progress(done: int, total: int)

static var _foothill: FastNoiseLite
static var _mountain: FastNoiseLite
static var _detail: FastNoiseLite

var terrain_node: Node
var _camera: Node3D
var _building: bool=false
var _ready_done: bool=false

func is_ready() -> bool:
	return _ready_done

func setup(camera_node: Node3D) -> void:
	_camera=camera_node
	if not _building and not _ready_done:
		_building=true
		call_deferred("_build_terrain")

## Gives the wide valley real directional shadows (terrain self-shadow + foliage shadows).
static func configure_sun(environment_parent: Node, enabled: bool) -> DirectionalLight3D:
	if environment_parent==null:
		return null
	var sun:=environment_parent.get_node_or_null("Environment/Sunlight") as DirectionalLight3D
	if sun==null:
		return null
	sun.shadow_enabled=enabled
	sun.directional_shadow_mode=DirectionalLight3D.SHADOW_PARALLEL_2_SPLITS
	sun.directional_shadow_max_distance=175.0
	sun.directional_shadow_fade_start=0.86
	sun.directional_shadow_split_1=0.30
	sun.shadow_bias=0.055
	sun.shadow_normal_bias=1.35
	return sun

static func _ensure_noise() -> void:
	if _foothill!=null:
		return
	_foothill=FastNoiseLite.new()
	_foothill.seed=7411
	_foothill.noise_type=FastNoiseLite.TYPE_SIMPLEX_SMOOTH
	_foothill.frequency=0.0058
	_foothill.fractal_type=FastNoiseLite.FRACTAL_FBM
	_foothill.fractal_octaves=3
	_foothill.fractal_gain=0.5
	_mountain=FastNoiseLite.new()
	_mountain.seed=1907
	_mountain.noise_type=FastNoiseLite.TYPE_SIMPLEX_SMOOTH
	_mountain.frequency=0.0031
	_mountain.fractal_type=FastNoiseLite.FRACTAL_FBM
	_mountain.fractal_octaves=4
	_mountain.fractal_gain=0.54
	_mountain.fractal_lacunarity=2.1
	_detail=FastNoiseLite.new()
	_detail.seed=305
	_detail.noise_type=FastNoiseLite.TYPE_SIMPLEX
	_detail.frequency=0.031
	_detail.fractal_type=FastNoiseLite.FRACTAL_FBM
	_detail.fractal_octaves=2
	_detail.fractal_gain=0.45

## World-space elevation. The 7-lane corridor stays level; gentle foothills rise first,
## then real 3D mountain ridges build up farther from the highway.
static func height_at(wx: float, wz: float) -> float:
	_ensure_noise()
	var ax:=absf(wx)
	var valley_half:=48.0+18.0*smoothstep(0.0,1.0,clampf((-wz-60.0)/900.0,0.0,1.0))
	var foot:=smoothstep(0.0,1.0,clampf((ax-valley_half)/78.0,0.0,1.0))
	var mte:=smoothstep(0.0,1.0,clampf((ax-132.0)/385.0,0.0,1.0))
	var ahead:=smoothstep(0.0,1.0,clampf((-wz-30.0)/440.0,0.0,1.0))
	var foothill_n:=_foothill.get_noise_2d(wx,wz)
	var mountain_n:=_mountain.get_noise_2d(wx,wz)*0.5+0.5
	var detail_n:=_detail.get_noise_2d(wx,wz)
	# Rolling grassy foothills right outside the roadside.
	var hills:=foot*((foothill_n*0.5+0.5)*10.5+detail_n*0.55+foot*1.8)
	# Sharp ridged mountains, stronger to the sides and down the valley.
	var ridge:=1.0-absf(_mountain.get_noise_2d(wx*1.45+70.0,wz*1.15)*2.0-1.0)
	ridge=pow(clampf(ridge,0.0,1.0),1.5)
	var env:=mte*(40.0+100.0*mte)*(0.58+0.5*ahead)*(0.68+0.32*(foothill_n*0.5+0.5))
	var peaks:=ridge*env+(mountain_n-0.32)*mte*26.0
	# Distant range across the horizon behind the city.
	var far_mask:=smoothstep(0.0,1.0,clampf((-wz-720.0)/280.0,0.0,1.0))
	var far_range:=maxf(0.0,far_mask*(ridge*134.0+mountain_n*28.0+14.0)*(0.65+0.35*ahead))
	return maxf(CORRIDOR_Y,CORRIDOR_Y+hills+peaks+far_range)

static func color_at(wx: float, wz: float, h: float, slope: float) -> Color:
	var n:=sin(wx*0.071+sin(wz*0.043)*1.7)+0.5*cos(wx*0.19-wz*0.11)
	var n2:=sin(wx*0.31+wz*0.23)
	var ax:=absf(wx)
	# Sunlit grass valley floor -> forested foothills -> warm grey/purple rock -> pale snow.
	var grass:=Color("#5f915d").lerp(Color("#8eb07a"),clampf(0.5+0.30*n,0.0,1.0))
	var dry:=Color("#b0a371").lerp(Color("#d0bf84"),clampf(0.5+0.28*n2,0.0,1.0))
	var forest:=Color("#3f785d").lerp(Color("#69a179"),clampf(0.5+0.38*n,0.0,1.0))
	var rock:=Color("#a59da8").lerp(Color("#d6c4bf"),clampf(0.5+0.34*n2,0.0,1.0))
	var rock_dark:=Color("#7e748e")
	var snow:=Color("#f4f1f8").lerp(Color("#fffdf9"),clampf(0.5+0.35*n,0.0,1.0))
	# Multi-scale meadow patches near the road keep the valley floor from reading flat.
	var patch:=sin(wx*0.16+sin(wz*0.11)*1.8)+0.55*sin(wx*0.37-wz*0.27)
	var c:=grass.lerp(dry,clampf(0.22+0.30*n+0.12*patch,0.0,0.72))
	var mottle:=0.5+0.5*sin(wx*0.58+sin(wz*0.51)*1.4)
	var clover:=clampf(0.5+0.5*sin(wx*0.27-wz*0.23+1.1),0.0,1.0)
	c=c.lerp(Color("#3c6b4c"),mottle*0.24*(1.0-smoothstep(18.0,52.0,h)))
	c=c.lerp(Color("#b9aa75"),clover*0.14)
	if h>2.5:
		c=c.lerp(forest,smoothstep(2.5,26.0,h)*0.68)
	c=c.lerp(rock,smoothstep(34.0,74.0,h)*(0.55+0.32*clampf(slope*1.5,0.0,1.0)))
	c=c.lerp(rock_dark,smoothstep(0.50,1.15,slope)*0.40)
	var snow_line:=78.0+7.0*n
	var snow_amount:=smoothstep(snow_line-8.0,snow_line+9.0,h-slope*20.0)
	c=c.lerp(snow,snow_amount)
	if ax<14.0:
		c=c.lerp(Color("#93836f"),smoothstep(14.0,9.5,ax)*0.86)
	elif ax<50.0:
		c=c.lerp(grass.lightened(0.08),0.26)
	return c

func _finish_ready(t: Node=null) -> void:
	terrain_node=t
	_ready_done=true
	_building=false
	terrain_ready.emit()

func _build_terrain() -> void:
	if not ClassDB.class_exists("Terrain3D"):
		push_warning("Terrain3D add-on unavailable; wide run uses road tile only.")
		_finish_ready()
		return
	await get_tree().process_frame
	if not is_inside_tree():
		return
	var t=ClassDB.instantiate("Terrain3D")
	if t==null:
		_finish_ready()
		return
	t.name="Terrain3D"
	# Configure everything and keep the terrain hidden until every region is imported, so
	# the default Terrain3D checker material is never drawn on a cold first launch.
	t.visible=false
	t.set("region_size",REGION_SIZE)
	t.set("vertex_spacing",VERTEX_SPACING)
	t.set("free_editor_textures",false)
	t.set("cast_shadows",1)
	add_child(t)
	var mat=t.get("material")
	var data=t.get("data")
	if mat==null or data==null:
		t.queue_free()
		_finish_ready()
		return
	for key in ["show_colormap","show_checkered","show_grey","show_heightmap","show_autoshader","show_texture_albedo","show_region_grid","show_vertex_grid","show_contours","show_slope","show_jaggedness"]:
		mat.set(key,key=="show_colormap")
	if _camera!=null and is_instance_valid(_camera):
		t.call("set_camera",_camera)
		t.set("clipmap_target",_camera)
	var grid_dim:=REGION_SIZE+2
	var heights:=PackedFloat32Array()
	heights.resize(grid_dim*grid_dim)
	var total:=X_LOCATIONS.size()*Z_LOCATIONS.size()
	var done:=0
	build_progress.emit(0,total)
	for loc_x in X_LOCATIONS:
		for loc_z in Z_LOCATIONS:
			var origin_x:=float(loc_x)*REGION_SPAN
			var origin_z:=float(loc_z)*REGION_SPAN
			for j in range(grid_dim):
				var wz:=origin_z+(float(j)-1.0)*VERTEX_SPACING
				var row:=j*grid_dim
				for i in range(grid_dim):
					heights[row+i]=height_at(origin_x+(float(i)-1.0)*VERTEX_SPACING,wz)
			var height_img:=Image.create(REGION_SIZE,REGION_SIZE,false,Image.FORMAT_RF)
			var color_img:=Image.create(REGION_SIZE,REGION_SIZE,false,Image.FORMAT_RGB8)
			for py in range(REGION_SIZE):
				var grid_row: int=(py+1)*grid_dim+1
				var wz:=origin_z+float(py)*VERTEX_SPACING
				for px in range(REGION_SIZE):
					var wx:=origin_x+float(px)*VERTEX_SPACING
					var idx: int=grid_row+px
					var hh:=heights[idx]
					var hn:=clampf((hh-CORRIDOR_Y)/HEIGHT_SCALE,0.0,1.0)
					height_img.set_pixel(px,py,Color(hn,hn,hn,1.0))
					var gx: float=(heights[idx+1]-heights[idx-1])/(2.0*VERTEX_SPACING)
					var gz: float=(heights[idx+grid_dim]-heights[idx-grid_dim])/(2.0*VERTEX_SPACING)
					var slope:=sqrt(gx*gx+gz*gz)
					color_img.set_pixel(px,py,color_at(wx,wz,hh,slope))
			var imgs: Array=[null,null,null]
			imgs[0]=height_img
			imgs[2]=color_img
			data.call("import_images",imgs,Vector3(origin_x,0.0,origin_z),CORRIDOR_Y,HEIGHT_SCALE)
			done+=1
			build_progress.emit(done,total)
			await get_tree().process_frame
			if not is_inside_tree():
				return
	# Let Terrain3D upload its imported regions while hidden, then reveal the finished valley.
	await get_tree().process_frame
	if not is_instance_valid(t):
		_finish_ready()
		return
	t.visible=true
	_finish_ready(t)
