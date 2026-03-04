class_name Player
extends CharacterBody2D

signal died()
signal health_changed(new_health: int)

@export var speed: float = 200.0
@export var jump_force: float = -400.0
@export_group("Combat")
@export var max_health: int = 100

var health: int = max_health
var node = $Sprite

func _ready() -> void:
	health = max_health

func _physics_process(delta: float) -> void:
	var direction = Input.get_axis("move_left", "move_right")
	velocity.x = direction * speed
	move_and_slide()

func take_damage(amount) -> void:
	health -= amount
	health_changed.emit(health)
	if health <= 0:
		died.emit()

func heal(amount: int) -> void:
	health = min(health + amount, max_health)
	health_changed.emit(health)
