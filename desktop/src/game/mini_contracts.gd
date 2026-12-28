extends Node
## Daily rotating mini-contracts with persisted progress and Gold Medal payouts.
signal objective_completed(title: String, reward: int)
const Storage = preload("res://src/core/storage.gd")
const Daily = preload("res://src/game/daily_challenge.gd")
const PROFILE_PATH := "user://profile.cfg"
const POOL := [
	{"id":"coins","title":"Collect %d coins","metric":"coins","target":35,"reward":80},
	{"id":"smash","title":"Smash %d obstacles","metric":"smashed","target":10,"reward":100},
	{"id":"near","title":"Land %d near misses","metric":"near_miss","target":5,"reward":90},
	{"id":"shock","title":"Shockwave %d hazards","metric":"shockwave","target":3,"reward":130},
	{"id":"rail","title":"Rail-Beam %d hazards","metric":"rail","target":4,"reward":120},
	{"id":"boss","title":"Defeat THE INTERCEPTOR","metric":"boss","target":1,"reward":180},
	{"id":"x3","title":"Reach X3 multiplier","metric":"reach_x3","target":1,"reward":70},
	{"id":"dist","title":"Drive %d m today","metric":"distance","target":900,"reward":100},
]
var date_str: String=""
var profile_path: String=PROFILE_PATH
var objectives: Array[Dictionary]=[]
var dirty: bool=false
var active: bool=false

func _ready() -> void:
	GameEvents.obstacle_smashed.connect(_on_obstacle_smashed)
	GameEvents.close_call.connect(func(_pos): record("near_miss",1))
	GameEvents.boss_defeated.connect(func(_name,_pos): record("boss",1))
	GameEvents.coin_collected.connect(func(_value): record("coins",1))
	GameEvents.multiplier_changed.connect(func(multiplier,_prev):
		if multiplier>=3:
			record("reach_x3",1))

static func _roll_for(date_value: String) -> Array[Dictionary]:
	var seed_value:=Daily.seed_for_date(date_value)
	var indices: Array[int]=[]
	var chosen: Array[Dictionary]=[]
	for slot in range(3):
		var idx:=posmod(seed_value+slot*7+slot*slot*3,POOL.size())
		while idx in indices:
			idx=(idx+1)%POOL.size()
		indices.append(idx)
		var base: Dictionary=POOL[idx]
		var title:=str(base.title)
		if title.contains("%d"):
			title=title % int(base.target)
		chosen.append({
			"id":base.id,
			"title":title,
			"metric":base.metric,
			"target":float(base.target),
			"reward":int(base.reward),
			"progress":0.0,
			"completed":false,
		})
	return chosen

static func _read_saved(date_value: String, path: String) -> Array[Dictionary]:
	var save:=ConfigFile.new()
	save.load(path)
	if str(save.get_value("mini_contracts","date",""))!=date_value:
		return []
	var ids: Array=save.get_value("mini_contracts","ids",[])
	var titles: Array=save.get_value("mini_contracts","titles",[])
	var metrics: Array=save.get_value("mini_contracts","metrics",[])
	var targets: Array=save.get_value("mini_contracts","targets",[])
	var rewards: Array=save.get_value("mini_contracts","rewards",[])
	var progress: Array=save.get_value("mini_contracts","progress",[])
	var completed: Array=save.get_value("mini_contracts","completed",[])
	var result: Array[Dictionary]=[]
	if ids.size()<3:
		return []
	for i in range(3):
		result.append({
			"id":str(ids[i]),
			"title":str(titles[i]) if i<titles.size() else str(ids[i]),
			"metric":str(metrics[i]) if i<metrics.size() else "",
			"target":float(targets[i]) if i<targets.size() else 1.0,
			"reward":int(rewards[i]) if i<rewards.size() else 50,
			"progress":float(progress[i]) if i<progress.size() else 0.0,
			"completed":bool(completed[i]) if i<completed.size() else false,
		})
	return result

func begin(date_value: String=Daily.today(), path: String=PROFILE_PATH) -> void:
	date_str=date_value
	profile_path=path
	active=true
	dirty=false
	var saved:=_read_saved(date_str,profile_path)
	if saved.size()>=3:
		objectives=saved
	else:
		objectives=_roll_for(date_str)
		_save()
		dirty=false

func _save() -> void:
	if date_str=="":
		return
	var save:=ConfigFile.new()
	save.load(profile_path)
	var ids: Array=[]
	var titles: Array=[]
	var metrics: Array=[]
	var targets: Array=[]
	var rewards: Array=[]
	var progress: Array=[]
	var completed: Array=[]
	for obj in objectives:
		ids.append(obj.id)
		titles.append(obj.title)
		metrics.append(obj.metric)
		targets.append(obj.target)
		rewards.append(obj.reward)
		progress.append(obj.progress)
		completed.append(obj.completed)
	save.set_value("mini_contracts","date",date_str)
	save.set_value("mini_contracts","ids",ids)
	save.set_value("mini_contracts","titles",titles)
	save.set_value("mini_contracts","metrics",metrics)
	save.set_value("mini_contracts","targets",targets)
	save.set_value("mini_contracts","rewards",rewards)
	save.set_value("mini_contracts","progress",progress)
	save.set_value("mini_contracts","completed",completed)
	save.save(profile_path)

func flush() -> void:
	if not active or date_str=="":
		return
	if dirty:
		_save()
		dirty=false

func record(metric: String, amount: float) -> void:
	if not active or amount<=0.0:
		return
	for i in range(objectives.size()):
		var obj:=objectives[i]
		if obj.completed or obj.metric!=metric:
			continue
		var progress:=minf(float(obj.target),float(obj.progress)+amount)
		if not is_equal_approx(progress,float(obj.progress)):
			obj.progress=progress
			dirty=true
		if progress>=float(obj.target) and not obj.completed:
			obj.completed=true
			dirty=true
			_save()
			dirty=false
			Storage.add_gold_medal(int(obj.reward),profile_path)
			objective_completed.emit(str(obj.title),int(obj.reward))

func _on_obstacle_smashed(_kind: String, _pos: Vector3, _points: int, source: String) -> void:
	record("smashed",1)
	if source=="shockwave":
		record("shockwave",1)
	elif source=="rail_beam":
		record("rail",1)

static func preview(date_value: String, path: String=PROFILE_PATH) -> Array[Dictionary]:
	var saved:=_read_saved(date_value,path)
	if saved.size()>=3:
		return saved
	return _roll_for(date_value)
