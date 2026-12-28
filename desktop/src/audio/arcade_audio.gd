extends Node
const SoundBank = preload("res://src/audio/sound_bank.gd")
var bank: SoundBank
var voices: Array[AudioStreamPlayer] = []
var voice_index: int = 0
var engine: AudioStreamPlayer
var rush: AudioStreamPlayer
var wind: AudioStreamPlayer
var muted: bool = false
var rush_level: float = 0.0
var wind_level: float = 0.0

static func ensure_buses() -> void:
	for bus_name in ["Music","SFX"]:
		if AudioServer.get_bus_index(bus_name)<0:
			AudioServer.add_bus()
			var idx:=AudioServer.bus_count-1
			AudioServer.set_bus_name(idx,bus_name)
			AudioServer.set_bus_send(idx,"Master")

func _ready() -> void:
	ensure_buses()
	engine=make_loop(bank.engine,-16)
	rush=make_loop(bank.rush,-60)
	wind=make_loop(bank.wind,-60)
	for i in range(12):
		var player := AudioStreamPlayer.new()
		player.bus="SFX"
		add_child(player)
		voices.append(player)

func make_loop(source: AudioStream, level: float) -> AudioStreamPlayer:
	var player := AudioStreamPlayer.new()
	player.bus="SFX"
	add_child(player)
	var stream := source.duplicate() as AudioStream
	if stream is AudioStreamWAV:
		stream.loop_mode=AudioStreamWAV.LOOP_FORWARD
		stream.loop_end=int(stream.get_length()*stream.mix_rate)
	elif stream is AudioStreamOggVorbis:
		stream.loop=true
	player.stream=stream
	player.volume_db=level
	return player

func play_fx(id: String, pitch: float = 1.0) -> void:
	if muted or not bank.effects.has(id): return
	var voice := voices[voice_index]
	voice_index=(voice_index+1)%voices.size()
	voice.stream=bank.effects[id]
	voice.pitch_scale=pitch
	voice.volume_db=linear_to_db(maxf(bank.boost_gain,0.001)) if id=="boost" else -3
	voice.play()

func set_engine(speed: float, active: bool, boosting: bool=false, dt: float=1.0/60.0) -> void:
	if active and not muted:
		if not engine.playing: engine.play()
		engine.pitch_scale=0.72+speed/35.0
		engine.volume_db=-18+speed*0.10
		# The original Rust build blended wind and charge roar independently.
		var revs:=clampf(speed/65.0,0,1)
		var ease:=1.0-exp(-9.0*dt)
		rush_level=lerpf(rush_level,bank.rush_gain if boosting else 0.0,ease)
		wind_level=lerpf(wind_level,bank.wind_gain*revs*revs,ease)
		if not wind.playing: wind.play()
		wind.volume_db=linear_to_db(maxf(wind_level,0.001))
		if rush_level>0.002:
			if not rush.playing: rush.play()
			rush.volume_db=linear_to_db(maxf(rush_level,0.001))
		elif rush.playing: rush.stop()
	else:
		stop_bed()

func stop_bed() -> void:
	if engine.playing: engine.stop()
	if rush.playing: rush.stop()
	if wind.playing: wind.stop()
	rush_level=0.0
	wind_level=0.0

func apply_volumes(music_volume: float, sfx_volume: float, mute: bool) -> void:
	ensure_buses()
	muted=mute
	var music_bus:=AudioServer.get_bus_index("Music")
	var sfx_bus:=AudioServer.get_bus_index("SFX")
	AudioServer.set_bus_volume_db(0,0.0)
	AudioServer.set_bus_volume_db(music_bus,linear_to_db(maxf(music_volume,0.001)))
	AudioServer.set_bus_volume_db(sfx_bus,linear_to_db(maxf(sfx_volume,0.001)))
	AudioServer.set_bus_mute(0,mute)
	if mute: stop_all()

func set_volume(volume: float, mute: bool) -> void:
	ensure_buses()
	muted=mute
	AudioServer.set_bus_volume_db(0,linear_to_db(maxf(volume,0.001)))
	AudioServer.set_bus_mute(0,mute)
	if mute: stop_all()

func stop_all() -> void:
	stop_bed()
	for voice in voices: voice.stop()

func _exit_tree() -> void:
	stop_all()
