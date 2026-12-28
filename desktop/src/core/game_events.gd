extends Node
## Central gameplay event bus so camera, juice, audio and HUD stay decoupled.

signal obstacle_smashed(kind: String, world_position: Vector3, points: int, source: String)
signal multiplier_changed(multiplier: int, previous: int)
signal boss_defeated(boss_name: String, world_position: Vector3)
signal fever_started(duration: float)
signal hitstop_requested(duration: float, flash_invert: bool)
signal ramp_launched(world_position: Vector3)
signal shockwave_slam(world_position: Vector3)
signal rail_beam_fired(lane: int)
signal active_reload_result(success: bool, quality: float)
signal contract_changed(contract_id: String)
signal close_call(world_position: Vector3)
signal coin_collected(value: int)
signal heat_changed(level: int, pot: float)
signal heat_gate_resolved(choice: String, amount: float)
