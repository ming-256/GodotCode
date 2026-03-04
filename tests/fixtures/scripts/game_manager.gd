class_name GameManager
extends Node

signal game_over()
signal score_changed(new_score: int)

var score: int = 0
var is_paused: bool = false

func _ready() -> void:
	pass

func add_score(points: int) -> void:
	score += points
	score_changed.emit(score)

func reset() -> void:
	score = 0
	score_changed.emit(score)
