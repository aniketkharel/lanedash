extends SceneTree
const Session=preload("res://src/net/lan_session.gd")
var session: Node
var host_mode: bool
var round_count:=0
var hits:=0
func _initialize() -> void:
	call_deferred("run")
func run() -> void:
	host_mode="--host" in OS.get_cmdline_user_args()
	session=Session.new()
	root.add_child(session)
	session.sabotage_received.connect(func(_lane): hits+=1)
	session.race_started.connect(func(_seed,_mode): round_count+=1; call_deferred("sample"))
	session.finished.connect(func(_results):
		if host_mode and round_count==1:
			await create_timer(0.3).timeout
			session.start("Distance"))
	if host_mode:
		assert(session.host("Host")==OK)
		session.room_changed.connect(func():
			if session.racers.size()==2 and round_count==0: session.start("Sprint"))
	else:
		assert(session.join("127.0.0.1","Guest")==OK)
	await create_timer(20).timeout
	quit(1)
func sample() -> void:
	for i in range(20):
		session.update_local({"distance":i*2.0,"score":i*10,"x":0.0,"boost":false},0.1)
		if i==4: session.shoot(1)
		if i==8: session.wipeout()
		await create_timer(0.10).timeout
	assert(session.racers.size()==2)
	for racer in session.racers.values():
		assert(racer.score>0 and racer.lives==4)
	assert(hits>=round_count)
	if round_count==1:
		if host_mode: session.finish_match()
		return
	print("LAN LOOPBACK PASSED: countdown, snapshots, sabotage, lives, rematch")
	await create_timer(0.25 if host_mode else 0.5).timeout
	session.close()
	quit()
