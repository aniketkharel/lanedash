extends SceneTree
const Session=preload("res://src/net/lan_session.gd")
const Difficulty=preload("res://src/game/difficulty.gd")
var session: Node
var host_mode: bool
var round_count:=0
var hits:=0
var started:=false
const ROUND_DIFFICULTIES=["Hard","Easy"]

func _initialize() -> void:
	call_deferred("run")

func run() -> void:
	host_mode="--host" in OS.get_cmdline_user_args()
	session=Session.new()
	root.add_child(session)
	session.sabotage_received.connect(func(_lane): hits+=1)
	session.race_started.connect(_on_race_started)
	session.finished.connect(func(_results):
		if host_mode and round_count==1:
			await create_timer(0.3).timeout
			session.set_difficulty("Easy")
			session.start("Distance","Easy"))
	if host_mode:
		assert(session.host("Host")==OK)
		session.room_changed.connect(func():
			if session.racers.size()==2 and round_count==0 and not started:
				started=true
				session.set_difficulty("Hard")
				session.start("Sprint","Hard"))
	else:
		assert(session.join("127.0.0.1","Guest")==OK)
	await create_timer(60).timeout
	quit(1)

func _on_race_started(_seed: int,_mode: String) -> void:
	round_count+=1
	assert(session.difficulty==ROUND_DIFFICULTIES[round_count-1])
	call_deferred("sample")

func sample() -> void:
	var difficulty: String=ROUND_DIFFICULTIES[round_count-1]
	var hard:=difficulty=="Hard"
	var step:=0.1
	var rate:=Difficulty.max_rate(difficulty) if hard else 20.0
	for i in range(20):
		if i==2:
			var before: String=session.difficulty
			session.set_difficulty("Easy")
			assert(session.difficulty==before)
		var distance:=float(i+1)*rate*step
		session.update_local({"distance":distance,"score":i*10,"x":0.0,"boost":hard},step)
		if i==4: session.shoot(6)
		if i==8: session.wipeout()
		await create_timer(0.10).timeout
	assert(session.racers.size()==2)
	for racer in session.racers.values():
		assert(racer.score>0 and racer.lives==4)
	if hard:
		var max_distance:=0.0
		for racer in session.racers.values():
			max_distance=maxf(max_distance,float(racer.distance))
		assert(max_distance>180.0,"Hard boosted distance was clamped to %.1f" % max_distance)
	assert(hits>=round_count)
	if round_count==1:
		if host_mode: session.finish_match()
		return
	print("LAN LOOPBACK PASSED: countdown, Hard difficulty sync, boosted sanity, sabotage, lives, rematch difficulty")
	await create_timer(0.25 if host_mode else 0.5).timeout
	session.close()
	quit()
