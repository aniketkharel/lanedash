extends Node
## Dynamic camera rig: FOV escalation, spring-damped lane roll and trauma shake.

const Backdrop = preload("res://src/render/backdrop.gd")
const BASE_FOV := 65.0
const MAX_FOV := 85.0
const ROLL_STIFFNESS := 95.0
const ROLL_DAMPING := 16.0
var camera: Camera3D
var fov: float = BASE_FOV
var roll: float = 0.0
var roll_velocity: float = 0.0
var trauma: float = 0.0
var shake_time: float = 0.0
var cam_x: float = 0.0
var active: bool = false

func _ready() -> void:
	GameEvents.obstacle_smashed.connect(_on_obstacle_smashed)
	GameEvents.boss_defeated.connect(_on_boss_defeated)
	GameEvents.shockwave_slam.connect(func(_pos): add_trauma(0.55))
	GameEvents.rail_beam_fired.connect(func(_lane): add_trauma(0.32))

func bind(camera_node: Camera3D) -> void:
	camera=camera_node
	reset_state()

func reset_state() -> void:
	fov=BASE_FOV
	roll=0.0
	roll_velocity=0.0
	trauma=0.0
	shake_time=0.0
	cam_x=0.0
	active=false
	if camera:
		camera.fov=BASE_FOV
		camera.rotation.z=0.0

func begin_race() -> void:
	reset_state()
	active=true
	if camera:
		camera.position=Backdrop.CAMERA_POSITION
		camera.rotation.x=Backdrop.CAMERA_PITCH
		camera.rotation.z=0.0
		camera.fov=BASE_FOV

func add_trauma(amount: float) -> void:
	trauma=clampf(trauma+amount,0.0,1.0)

func _on_obstacle_smashed(_kind: String, _world_position: Vector3, points: int, source: String) -> void:
	if source in ["rail_beam","shockwave","boss"]:
		add_trauma(0.42)
	elif points>=25:
		add_trauma(0.26)
	else:
		add_trauma(0.16)

func _on_boss_defeated(_boss_name: String, _world_position: Vector3) -> void:
	add_trauma(1.0)

func update_rig(dt: float, car_x: float, velocity: float, boost_active: bool, multiplier: int, speed: float, min_speed: float, max_speed: float, shake_enabled: bool, car_y: float=0.0) -> void:
	if camera==null or not active:
		return
	dt=clampf(dt,0.0,0.05)
	var speed_norm:=clampf((speed-min_speed)/maxf(max_speed-min_speed,0.001),0.0,1.0)
	var mult_norm:=clampf(float(multiplier-1)/4.0,0.0,1.0)
	var boost_norm:=1.0 if boost_active else 0.0
	var target_intensity:=clampf(0.45*mult_norm+0.55*boost_norm+0.06*speed_norm,0.0,1.0)
	var air_lift:=clampf(car_y,0.0,4.0)
	var target_fov:=lerpf(BASE_FOV,MAX_FOV,target_intensity)+clampf(air_lift*1.1,0.0,4.5)
	fov=lerpf(fov,target_fov,1.0-exp(-6.5*dt))
	# Spring-damped roll follows the car's lane-switch banking.
	var roll_target:=clampf(-velocity*0.0075,-0.065,0.065)
	roll_velocity+=(roll_target-roll)*ROLL_STIFFNESS*dt
	roll_velocity-=roll_velocity*ROLL_DAMPING*dt
	roll+=roll_velocity*dt
	# Damped trauma screen shake.
	trauma=maxf(0.0,trauma-dt*1.35)
	var shake:=trauma*trauma*(1.0 if shake_enabled else 0.0)
	shake_time+=dt*(34.0+14.0*shake)
	var sx:=sin(shake_time*1.17+1.3)*0.55+sin(shake_time*2.31+4.1)*0.45
	var sy:=sin(shake_time*1.53+2.7)*0.55+sin(shake_time*2.77+0.4)*0.45
	var sr:=sin(shake_time*1.91+0.9)*0.5
	cam_x=lerpf(cam_x,car_x*0.30,1.0-exp(-6.0*dt))
	camera.position.x=Backdrop.CAMERA_POSITION.x+cam_x+sx*0.24*shake
	camera.position.y=Backdrop.CAMERA_POSITION.y+air_lift*0.48+sy*0.19*shake
	camera.position.z=Backdrop.CAMERA_POSITION.z
	camera.rotation.x=Backdrop.CAMERA_PITCH-air_lift*0.016+sy*0.010*shake
	camera.rotation.y=0.0
	camera.rotation.z=roll+sr*0.018*shake
	camera.fov=fov
