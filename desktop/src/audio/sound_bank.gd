extends Resource
@export var engine: AudioStream
@export var rush: AudioStream
@export var wind: AudioStream
@export var effects: Dictionary[String,AudioStream]

@export_range(0.0,1.5,0.01) var boost_gain: float=1.0
@export_range(0.0,1.5,0.01) var wind_gain: float=0.9
@export_range(0.0,1.5,0.01) var rush_gain: float=0.45
