extends Node
const Difficulty = preload("res://src/game/difficulty.gd")
signal race_started(seed_value: int, format: String)
signal room_changed
signal finished(results: Array)
signal sabotage_received(lane: int)
signal lost_connection
signal countdown_started
var countdown: float=0.0
var round_id: int=0
var last_wipeout: Dictionary={}
const PORT=7777
const MAX_RACERS=6
var racers: Dictionary={}
var mode: String="Sprint"
var style: String="cruise"
var difficulty: String="Normal"
var running: bool=false
var elapsed: float=0.0
var sample_timer: float=0.0
var local_state: Dictionary={}
var next_cut: float=15.0


func _ready() -> void:
	multiplayer.peer_connected.connect(_joined)
	multiplayer.peer_disconnected.connect(_left)
	multiplayer.connected_to_server.connect(func(): register.rpc_id(1,local_state.get("name","Racer")))
	multiplayer.server_disconnected.connect(func(): close(); lost_connection.emit())
	multiplayer.connection_failed.connect(func(): close(); lost_connection.emit())

func _exit_tree() -> void:
	close()

func host(player_name: String) -> Error:
	close()
	var peer:=ENetMultiplayerPeer.new()
	peer.set_bind_ip("*")
	var error:=peer.create_server(PORT,MAX_RACERS-1)
	if error!=OK: return error
	local_state={"name":player_name}
	multiplayer.multiplayer_peer=peer
	difficulty=Difficulty.resolve(difficulty)
	racers[1]=new_racer(player_name)
	room_changed.emit()
	return OK

func join(address: String, player_name: String) -> Error:
	close()
	if not is_lan_address(address): return ERR_INVALID_PARAMETER
	var peer:=ENetMultiplayerPeer.new()
	var error:=peer.create_client(address,PORT)
	if error!=OK: return error
	local_state={"name":player_name}
	multiplayer.multiplayer_peer=peer
	return OK

static func is_lan_address(address: String) -> bool:
	if not address.is_valid_ip_address(): return false
	var parts:=address.split(".")
	if parts.size()!=4: return false
	var a:=int(parts[0])
	var b:=int(parts[1])
	return a==10 or a==127 or a==192 and b==168 or a==172 and b>=16 and b<=31 or a==169 and b==254

func new_racer(player_name: String) -> Dictionary:
	return {"name":player_name.substr(0,18),"distance":0.0,"score":0,"x":0.0,"boost":false,"lives":5,"eliminated":false,"shield":0,"momentum":0.0,"air":0.0,"paint":0}

func _joined(id: int) -> void:
	if multiplayer.is_server():
		var peer:=multiplayer.multiplayer_peer as ENetMultiplayerPeer
		var connection:=peer.get_peer(id)
		if running or countdown>0 or connection==null or not is_lan_address(connection.get_remote_address()):
			peer.disconnect_peer(id)

func _left(id: int) -> void:
	if multiplayer.is_server():
		racers.erase(id)
		sync_roster.rpc(racers)
		if running and racers.size()<2: finish_match()

@rpc("any_peer","call_remote","reliable")
func register(player_name: String) -> void:
	if not multiplayer.is_server() or running or countdown>0: return
	var id:=multiplayer.get_remote_sender_id()
	racers[id]=new_racer(player_name)
	sync_roster.rpc(racers)
	sync_difficulty.rpc_id(id,difficulty)
	sync_style.rpc_id(id,style)

@rpc("authority","call_local","reliable")
func sync_roster(data: Dictionary) -> void:
	racers=data.duplicate(true)
	room_changed.emit()

func set_difficulty(value: String) -> void:
	if not multiplayer.is_server() or running or countdown>0: return
	difficulty=Difficulty.resolve(value)
	sync_difficulty.rpc(difficulty)

@rpc("authority","call_local","reliable")
func sync_difficulty(value: String) -> void:
	difficulty=Difficulty.resolve(value)
	room_changed.emit()

static func resolve_style(value: String) -> String:
	var wanted:=value.to_lower()
	return wanted if wanted in ["cruise","bounty","gauntlet"] else "cruise"

func set_style(value: String) -> void:
	if not multiplayer.is_server() or running or countdown>0: return
	style=resolve_style(value)
	sync_style.rpc(style)

@rpc("authority","call_local","reliable")
func sync_style(value: String) -> void:
	style=resolve_style(value)
	room_changed.emit()

func start(format: String, difficulty_id: String = "Normal") -> void:
	if not multiplayer.is_server() or racers.size()<2 or running or countdown>0: return
	difficulty=Difficulty.resolve(difficulty_id)
	style=resolve_style(style)
	round_id+=1
	countdown=3.0
	last_attack.clear()
	last_wipeout.clear()
	for id in racers: racers[id]=new_racer(racers[id].name)
	sync_roster.rpc(racers)
	prepare.rpc(round_id,randi(),format,difficulty)

@rpc("authority","call_local","reliable")
func prepare(id: int, seed_value: int, format: String, difficulty_id: String = "Normal") -> void:
	round_id=id
	mode=format
	difficulty=Difficulty.resolve(difficulty_id)
	countdown=3.0
	countdown_started.emit()
	room_changed.emit()
	if multiplayer.is_server():
		await get_tree().create_timer(3.0).timeout
		if round_id==id and countdown>0 and racers.size()>=2:
			begin.rpc(seed_value,format,difficulty)
		elif round_id==id:
			countdown=0
			room_changed.emit()

@rpc("authority","call_local","reliable")
func begin(seed_value: int, format: String, difficulty_id: String = "Normal") -> void:
	mode=format
	difficulty=Difficulty.resolve(difficulty_id)
	countdown=0
	running=true
	elapsed=0
	next_cut=15
	sample_timer=0
	race_started.emit(seed_value,format)

func _process(dt: float) -> void:
	if countdown>0: countdown=maxf(0.001,countdown-dt)

func update_local(state: Dictionary, dt: float) -> void:
	if not running: return
	elapsed+=dt
	sample_timer+=dt
	if sample_timer>=0.10:
		sample_timer=0
		if multiplayer.is_server(): accept_state(1,state); snapshot.rpc(round_id,racers,elapsed)
		else: submit.rpc_id(1,round_id,state)
	if multiplayer.is_server():
		if mode=="Sprint" and elapsed>=60 or mode=="Distance" and state.distance>=1200: finish_match()
		elif mode=="Knockout" and elapsed>=next_cut:
			next_cut+=15
			var order:=ranked()
			for i in range(order.size()-1,-1,-1):
				if not racers[order[i]].eliminated:
					racers[order[i]].eliminated=true
					break
			var active:=0
			for racer in racers.values():
				if not racer.eliminated: active+=1
			if active<=1: finish_match()

@rpc("any_peer","call_remote","unreliable_ordered")
func submit(id: int,state: Dictionary) -> void:
	if multiplayer.is_server() and (running or countdown>0): accept_state(multiplayer.get_remote_sender_id(),state)

func accept_state(id: int,state: Dictionary) -> void:
	if not racers.has(id) or racers[id].eliminated: return
	var racer: Dictionary=racers[id]
	var distance:=float(state.get("distance",0))
	if not is_finite(distance): return
	racer.distance=maxf(racer.distance,minf(distance,elapsed*Difficulty.max_rate(difficulty)+20.0))
	racer.score=maxi(racer.score,clampi(int(state.get("score",0)),0,10000000))
	racer.x=clampf(float(state.get("x",0)),-7.7,7.7)
	racer.boost=bool(state.get("boost",false))
	racer.shield=clampi(int(state.get("shield",0)),0,5)
	racer.momentum=clampf(float(state.get("momentum",0)),0,1)
	racer.air=clampf(float(state.get("air",0)),0,4.5)
	racer.paint=clampi(int(state.get("paint",racer.get("paint",0))),0,4)
	if mode=="Distance" and racer.distance>=1200: finish_match()

@rpc("authority","call_remote","unreliable_ordered")
func snapshot(id: int,data: Dictionary,time: float) -> void:
	if not running or id!=round_id: return
	racers=data
	elapsed=time

func ranked() -> Array:
	var ids:=racers.keys()
	ids.sort_custom(func(a,b):
		if racers[a].eliminated!=racers[b].eliminated: return not racers[a].eliminated
		if mode=="Distance": return racers[a].distance>racers[b].distance
		if racers[a].score!=racers[b].score: return racers[a].score>racers[b].score
		if racers[a].distance!=racers[b].distance: return racers[a].distance>racers[b].distance
		return int(a)<int(b))
	return ids

func shoot(lane: int) -> void:
	if not running: return
	if multiplayer.is_server(): attack(1,lane)
	else: request_attack.rpc_id(1,round_id,lane)

@rpc("any_peer","call_remote","reliable")
func request_attack(id: int,lane: int) -> void:
	if multiplayer.is_server() and id==round_id: attack(multiplayer.get_remote_sender_id(),lane)

var last_attack: Dictionary={}
func attack(id: int,lane: int) -> void:
	if not running or not racers.has(id) or racers[id].eliminated or lane<0 or lane>6: return
	if elapsed-float(last_attack.get(id,-10))<1.5: return
	last_attack[id]=elapsed
	var ids:=ranked().filter(func(peer_id): return not racers[peer_id].eliminated)
	if ids.size()<2: return
	var position:=ids.find(id)
	var target: int=ids[position-1] if position>0 else ids[1]
	if racers[target].eliminated: return
	if target==1: sabotage_received.emit(lane)
	else: sabotage.rpc_id(target,round_id,lane)

@rpc("authority","call_remote","reliable")
func sabotage(id: int,lane: int) -> void:
	if running and id==round_id: sabotage_received.emit(lane)

func finish_match() -> void:
	if not running: return
	var result:Array=[]
	for id in ranked(): result.append(racers[id].duplicate())
	end_match.rpc(result)

@rpc("authority","call_local","reliable")
func end_match(result: Array) -> void:
	running=false
	finished.emit(result)

func close() -> void:
	running=false
	countdown=0
	round_id+=1
	racers.clear()
	last_attack.clear()
	if multiplayer and multiplayer.multiplayer_peer:
		multiplayer.multiplayer_peer.close()
		multiplayer.multiplayer_peer=null

func wipeout() -> void:
	if not running: return
	if multiplayer.is_server(): apply_wipeout(1)
	else: report_wipeout.rpc_id(1,round_id)

@rpc("any_peer","call_remote","reliable")
func report_wipeout(id: int) -> void:
	if multiplayer.is_server() and id==round_id: apply_wipeout(multiplayer.get_remote_sender_id())

func apply_wipeout(id: int) -> void:
	if not running or not racers.has(id) or racers[id].eliminated: return
	if elapsed-float(last_wipeout.get(id,-10))<1.8: return
	last_wipeout[id]=elapsed
	racers[id].lives=maxi(0,racers[id].lives-1)
	if racers[id].lives==0:
		racers[id].eliminated=true
		var active:=0
		for racer in racers.values():
			if not racer.eliminated: active+=1
		if active<=1: finish_match()
