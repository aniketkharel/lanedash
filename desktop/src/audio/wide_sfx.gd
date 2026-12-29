extends RefCounted
## Runtime-synthesised ballistic SFX so the launcher/explosion ship without extra imported assets.
const RATE := 22050

static func ensure(bank) -> void:
	if bank==null:
		return
	var effects: Dictionary=bank.effects
	if not effects.has("ballistic_launch"):
		effects["ballistic_launch"]=make_launch()
	if not effects.has("ballistic_boom"):
		effects["ballistic_boom"]=make_boom()
	if not effects.has("interceptor_alert"):
		effects["interceptor_alert"]=make_alert()
	if not effects.has("interceptor_shot"):
		effects["interceptor_shot"]=make_shot()

static func _to_stream(samples: PackedFloat32Array) -> AudioStreamWAV:
	var data:=PackedByteArray()
	data.resize(samples.size()*2)
	for i in range(samples.size()):
		var v:=clampf(samples[i],-1.0,1.0)
		data.encode_s16(i*2,int(round(v*32767.0)))
	var stream:=AudioStreamWAV.new()
	stream.format=AudioStreamWAV.FORMAT_16_BITS
	stream.mix_rate=RATE
	stream.stereo=false
	stream.data=data
	return stream

static func make_launch() -> AudioStreamWAV:
	var duration:=0.34
	var count:=int(duration*RATE)
	var samples:=PackedFloat32Array()
	samples.resize(count)
	var noise_state:=0.0
	var phase:=0.0
	for i in range(count):
		var t:=float(i)/float(RATE)
		var u:=t/duration
		var freq:=lerpf(190.0,46.0,u*u)
		phase+=TAU*freq/float(RATE)
		var thump:=sin(phase)*pow(1.0-u,1.8)*0.85
		var raw:=sin(float(i)*12.9898+1.7)*43758.5453
		raw=fposmod(raw,1.0)*2.0-1.0
		noise_state=lerpf(noise_state,raw,0.34)
		var whoosh:=noise_state*pow(1.0-u,2.2)*0.62*(0.4+0.6*u)
		var crack:=raw*exp(-t*42.0)*0.45
		samples[i]=tanh((thump+whoosh+crack)*1.5)*0.82
	return _to_stream(samples)

static func make_boom() -> AudioStreamWAV:
	var duration:=1.15
	var count:=int(duration*RATE)
	var samples:=PackedFloat32Array()
	samples.resize(count)
	var rng_state:=93271
	var low_noise:=0.0
	var rumble:=0.0
	var phase:=0.0
	for i in range(count):
		var t:=float(i)/float(RATE)
		rng_state=(rng_state*1664525+1013904223) & 0x7fffffff
		var raw:=float(rng_state)/1073741824.0-1.0
		low_noise=lerpf(low_noise,raw,0.12)
		rumble=lerpf(rumble,raw,0.025)
		var env_main:=exp(-t*4.1)
		var sub_freq:=lerpf(108.0,29.0,pow(clampf(t/0.55,0.0,1.0),0.7))
		phase+=TAU*sub_freq/float(RATE)
		var sub:=sin(phase)*env_main*0.95
		var crack:=raw*exp(-t*30.0)*0.9+low_noise*exp(-t*9.0)*0.85
		var body:=low_noise*exp(-t*5.2)*0.65+rumble*exp(-t*2.4)*1.6
		var t2:=maxf(t-0.11,0.0)
		var second: float=sin(TAU*72.0*t2)*exp(-t2*9.0)*0.52 if t>0.11 else 0.0
		var t3:=maxf(t-0.23,0.0)
		var debris:=low_noise*exp(-t3*16.0)*0.28 if t>0.23 else 0.0
		var value:=sub+crack+body+second+debris
		samples[i]=tanh(value*1.35)*0.94
	# Short fade-out tail to avoid a click at the end.
	var fade:=int(0.05*RATE)
	for i in range(fade):
		var idx:=count-1-i
		samples[idx]*=float(i)/float(fade)
	return _to_stream(samples)

static func make_alert() -> AudioStreamWAV:
	var duration:=0.56
	var count:=int(duration*RATE)
	var samples:=PackedFloat32Array()
	samples.resize(count)
	var phase:=0.0
	for i in range(count):
		var t:=float(i)/float(RATE)
		var first:=t<0.22
		var local:=t if first else t-0.28
		var env:=0.0
		if first:
			env=sin(clampf(local/0.22,0.0,1.0)*PI)
		elif local>=0.0 and local<0.24:
			env=sin(clampf(local/0.24,0.0,1.0)*PI)*0.9
		var freq:=980.0 if first else 735.0
		phase+=TAU*freq/float(RATE)
		var tone:=sin(phase)*0.5+sin(phase*2.0)*0.16
		samples[i]=tanh(tone*1.2)*env*0.62
	return _to_stream(samples)

static func make_shot() -> AudioStreamWAV:
	var duration:=0.26
	var count:=int(duration*RATE)
	var samples:=PackedFloat32Array()
	samples.resize(count)
	var phase:=0.0
	var noise:=0.0
	for i in range(count):
		var t:=float(i)/float(RATE)
		var u:=t/duration
		var freq:=lerpf(1500.0,190.0,u*u)
		phase+=TAU*freq/float(RATE)
		var raw:=sin(float(i)*12.9898+3.1)*43758.5453
		raw=fposmod(raw,1.0)*2.0-1.0
		noise=lerpf(noise,raw,0.25)
		var env:=pow(1.0-u,1.6)*minf(t/0.006,1.0)
		var zap:=sin(phase)*0.72+sin(phase*1.5)*0.22
		var crack:=raw*exp(-t*34.0)*0.5+noise*exp(-t*10.0)*0.28
		samples[i]=tanh((zap+crack)*1.45)*env*0.8
	return _to_stream(samples)
