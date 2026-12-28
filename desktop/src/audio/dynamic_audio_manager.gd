extends Node
## Four synchronized synthwave stems: bass/drums always, arp at X3+, lead at X5 or Fever.

const STEMS := [
	{"id":"bass","path":"res://assets/audio/music/stem_bass.wav","base":0.55},
	{"id":"drums","path":"res://assets/audio/music/stem_drums.wav","base":0.55},
	{"id":"arp","path":"res://assets/audio/music/stem_arp.wav","base":0.0},
	{"id":"lead","path":"res://assets/audio/music/stem_lead.wav","base":0.0},
]
const ARP_GAIN := 0.46
const LEAD_GAIN := 0.52
var players: Array[AudioStreamPlayer] = []
var levels: Dictionary = {}
var targets: Dictionary = {}
var racing: bool = false
var paused: bool = false
var multiplier: int = 1
var fever_time: float = 0.0

func _ready() -> void:
	for def in STEMS:
		var player:=AudioStreamPlayer.new()
		player.name="Stem_"+str(def.id)
		player.bus="Music"
		add_child(player)
		var source:=load(str(def.path)) as AudioStream
		var stream: AudioStream=null
		if source:
			stream=source.duplicate() as AudioStream
		if stream is AudioStreamWAV:
			stream.loop_mode=AudioStreamWAV.LOOP_FORWARD
			stream.loop_end=int(stream.get_length()*stream.mix_rate)
		player.stream=stream
		player.volume_db=-80.0
		players.append(player)
		levels[def.id]=0.0
		targets[def.id]=0.0
	GameEvents.multiplier_changed.connect(_on_multiplier_changed)
	GameEvents.fever_started.connect(_on_fever_started)

func start_race() -> void:
	racing=true
	paused=false
	multiplier=1
	fever_time=0.0
	for def in STEMS:
		levels[def.id]=0.0
		targets[def.id]=0.0
	for player in players:
		if player.stream:
			player.play(0.0)

func stop_race() -> void:
	racing=false
	for player in players:
		player.stop()
		player.volume_db=-80.0
	for def in STEMS:
		levels[def.id]=0.0
		targets[def.id]=0.0

func set_paused(value: bool) -> void:
	paused=value

func _on_multiplier_changed(value: int, _previous: int) -> void:
	multiplier=value

func _on_fever_started(duration: float) -> void:
	fever_time=maxf(fever_time,duration)

func _process(dt: float) -> void:
	if fever_time>0.0:
		fever_time=maxf(0.0,fever_time-dt)
	if not racing:
		return
	var duck:=0.35 if paused else 1.0
	var arp_on:=multiplier>=3 or fever_time>0.0
	var lead_on:=multiplier>=5 or fever_time>0.0
	targets["bass"]=float(STEMS[0].base)*duck
	targets["drums"]=float(STEMS[1].base)*duck
	targets["arp"]=(ARP_GAIN if arp_on else 0.0)*duck
	targets["lead"]=(LEAD_GAIN if lead_on else 0.0)*duck
	for i in range(players.size()):
		var id: String=str(STEMS[i].id)
		var level: float=lerpf(float(levels[id]),float(targets[id]),1.0-exp(-4.5*dt))
		levels[id]=level
		var player:=players[i]
		if level>0.002:
			if not player.playing and player.stream:
				player.play(0.0)
			player.volume_db=linear_to_db(maxf(level,0.001))
		else:
			player.volume_db=-80.0
			if player.playing:
				player.stop()
