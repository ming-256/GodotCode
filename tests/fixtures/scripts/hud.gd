extends Control

func _ready() -> void:
	pass

func update_health(value: int) -> void:
	$HealthBar.value = value

func update_score(value: int) -> void:
	$ScoreLabel.text = "Score: " + str(value)
