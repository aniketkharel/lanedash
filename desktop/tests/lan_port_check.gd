extends SceneTree
## Local socket lifecycle regression. Run with UDP 7777 available.
const Session=preload("res://src/net/lan_session.gd")

func _initialize() -> void:
	call_deferred("run")

func _session(branch_name: String) -> Node:
	var branch:=Node.new()
	branch.name=branch_name
	root.add_child(branch)
	set_multiplayer(SceneMultiplayer.new(),branch.get_path())
	var session=Session.new()
	session.name="LanSession"
	branch.add_child(session)
	return session

func _port_available(port: int) -> bool:
	var probe:=ENetMultiplayerPeer.new()
	var available:=probe.create_server(port,1)==OK
	if available:
		probe.close()
	return available

func _wait_for_room(host: Node, guest: Node) -> bool:
	var deadline:=Time.get_ticks_msec()+5000
	while Time.get_ticks_msec()<deadline:
		if host.racers.size()==2 and guest.racers.size()==2:
			return true
		await process_frame
	return false

func _fail(message: String) -> void:
	push_error(message)
	quit(1)

func run() -> void:
	var host:=_session("HostBranch")
	var guest:=_session("GuestBranch")
	if host.host("Host")!=OK or guest.join("127.0.0.1","Guest")!=OK:
		_fail("Could not open LAN test room. Check UDP 7777 is available.")
		return
	if not await _wait_for_room(host,guest):
		_fail("LAN test guest did not connect.")
		return
	var client: ENetMultiplayerPeer=guest.multiplayer.multiplayer_peer
	var client_port:=client.get_host().get_local_port()
	guest.close()
	await process_frame
	if client_port<=0 or client_port==Session.PORT or not _port_available(client_port):
		_fail("Guest socket was not released.")
		return
	if guest.join("127.0.0.1","Guest")!=OK or not await _wait_for_room(host,guest):
		_fail("Host could not accept a guest after the first guest left.")
		return
	client=guest.multiplayer.multiplayer_peer
	client_port=client.get_host().get_local_port()
	var disconnected: Array[bool]=[false]
	guest.lost_connection.connect(func(): disconnected[0]=true)
	host.close()
	var deadline:=Time.get_ticks_msec()+5000
	while not disconnected[0] and Time.get_ticks_msec()<deadline:
		await process_frame
	if not disconnected[0] or client_port<=0 or not _port_available(client_port) or not _port_available(Session.PORT):
		_fail("Host shutdown did not release both sockets.")
		return
	if host.host("Rehost")!=OK:
		_fail("Could not reopen the released host port.")
		return
	host.queue_free()
	await process_frame
	await process_frame
	if not _port_available(Session.PORT):
		_fail("Removing the LAN session left its socket open.")
		return
	print("LAN PORT CHECK PASSED: guest leave, rejoin, host shutdown and session teardown")
	quit()
