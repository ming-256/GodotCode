# Godot 4.x Reference — Deep Format Knowledge

Read this once per session for .tscn/.gd format competence.

## .tscn File Format

Godot text scene files have strict section ordering and referencing rules.

### Section Order (must appear in this order)
```
[gd_scene load_steps=N format=3 uid="uid://..."]    ← header (required)
[ext_resource type="T" path="res://..." id="ID"]     ← external refs (0+)
[sub_resource type="T" id="ID"]                      ← embedded resources (0+)
  property = value
[node name="N" type="T" parent="P"]                  ← nodes (1+, root first)
  property = value
[connection signal="S" from="F" to="T" method="M"]   ← signals (0+)
```

### ext_resource (external file references)
```
[ext_resource type="Script" path="res://scripts/player.gd" id="1_abc"]
[ext_resource type="PackedScene" uid="uid://xyz" path="res://scenes/hud.tscn" id="2_def"]
[ext_resource type="Texture2D" path="res://art/sprite.png" id="3_ghi"]
```
- `id` is a string, must be unique within the scene, format: `"N_letters"` e.g. `"1_abc"`
- `uid` is optional (Godot auto-generates it)
- `path` must use `res://` prefix
- Referenced in nodes as `ExtResource("id")`

### sub_resource (embedded resources)
```
[sub_resource type="RectangleShape2D" id="RectangleShape2D_abc"]
size = Vector2(32, 64)

[sub_resource type="Animation" id="Animation_xyz"]
resource_name = "idle"
length = 1.0
```
- `id` is a string, must be unique, typically `"TypeName_letters"`
- Properties follow on subsequent lines until next section tag
- Referenced as `SubResource("id")`
- Must be declared BEFORE any node that references them

### Node declarations
```
[node name="Root" type="Node2D"]                       ← root (no parent)
[node name="Player" type="CharacterBody2D" parent="."] ← child of root
[node name="Arm" type="Node2D" parent="Player"]        ← child of Player
[node name="Hand" type="Node2D" parent="Player/Arm"]   ← child of Player/Arm
```
Parent path rules:
- Root node: no `parent` attribute
- Direct child of root: `parent="."`
- Deeper: `parent="ChildName"` or `parent="Child/Grandchild"`
- Parent node MUST be declared before its children

### Attaching a script to a node
Requires TWO parts:
1. Declare the ext_resource: `[ext_resource type="Script" path="res://player.gd" id="1_abc"]`
2. Set it on the node: `script = ExtResource("1_abc")`
```
[ext_resource type="Script" path="res://scripts/player.gd" id="1_abc"]
[node name="Player" type="CharacterBody2D" parent="."]
script = ExtResource("1_abc")
```

### Instancing a scene (sub-scene)
```
[ext_resource type="PackedScene" path="res://scenes/enemy.tscn" id="2_def"]
[node name="Enemy1" parent="." instance=ExtResource("2_def")]
```
- No `type` attribute on the node (type comes from the instanced scene's root)
- Can override properties of the instanced scene's nodes below

### Signal connections
```
[connection signal="body_entered" from="Player" to="." method="_on_player_body_entered"]
[connection signal="pressed" from="UI/StartButton" to="." method="_on_start" flags=1]
```
- `from` and `to` are node paths within this scene
- `"."` refers to the root node
- `flags`: 1=ONE_SHOT, 2=REFERENCE_COUNTED
- `unbinds`: int, number of signal params to drop
- `binds`: array of extra values to pass

### Property value types in .tscn
```
# Primitives
property = 42
property = 3.14
property = true
property = "text"

# Vectors & transforms
position = Vector2(100, 200)
position = Vector3(1, 2, 3)
rotation = Quaternion(0, 0, 0, 1)
transform = Transform3D(1, 0, 0, 0, 1, 0, 0, 0, 1, 10, 20, 30)

# Other built-in types
color = Color(1, 0, 0, 1)
rect = Rect2(0, 0, 100, 100)
path = NodePath("../Sibling")

# Resource references
shape = SubResource("RectangleShape2D_abc")
script = ExtResource("1_abc")
texture = ExtResource("3_ghi")

# Collections
groups = ["enemies", "damageable"]
layers = PackedInt32Array(1, 2, 3)

# Nested property paths
theme_override_constants/separation = 25
theme_override_colors/font_color = Color(1, 1, 1, 1)
```

## GDScript 4.x Conventions

### Class structure (recommended order)
```gdscript
class_name MyClass           # Optional, PascalCase
extends BaseType             # Required (or implicit Node)

# Signals
signal health_changed(new_health: int)
signal died

# Constants & enums
const MAX_SPEED: float = 400.0
enum State { IDLE, RUNNING, JUMPING }

# Exports (appear in Godot inspector)
@export var speed: float = 200.0
@export var max_health: int = 100
@export_group("Combat")
@export var damage: int = 10
@export_subgroup("Projectile")
@export var projectile_scene: PackedScene

# Public variables
var health: int = 100
var current_state: State = State.IDLE

# Private variables (prefix with _)
var _internal_timer: float = 0.0

# @onready — initialized after _ready(), required for $ node access
@onready var sprite: Sprite2D = $Sprite2D
@onready var collision: CollisionShape2D = $CollisionShape2D

# Virtual methods
func _ready() -> void:
    pass

func _process(delta: float) -> void:
    pass

func _physics_process(delta: float) -> void:
    pass

# Public methods
func take_damage(amount: int) -> void:
    health -= amount
    health_changed.emit(health)

# Private methods
func _update_animation() -> void:
    pass
```

### Signal connection (4.x style — NOT string-based)
```gdscript
# Correct (4.x)
health_changed.connect(_on_health_changed)
button.pressed.connect(_on_button_pressed)
timer.timeout.connect(func(): print("done"))

# Wrong (3.x — do not use)
connect("health_changed", self, "_on_health_changed")
```

### Type annotations
```gdscript
# Variables
var speed: float = 5.0
var items: Array[Item] = []
var scores: Dictionary[String, int] = {}  # 4.4+

# Function signatures
func calculate(a: float, b: float) -> float:
    return a + b

# Typed signals
signal hit(damage: int, source: Node)
```

### Node references
```gdscript
# Preferred: @onready with $ shorthand
@onready var player: CharacterBody2D = $Player

# Preferred: unique names (set in editor, prefixed with %)
@onready var health_bar: ProgressBar = %HealthBar

# Alternative: @export NodePath (set in inspector)
@export var target_path: NodePath
@onready var target: Node = get_node(target_path)

# WRONG: $ without @onready
var player = $Player  # Fails — scene tree not ready yet
```

### Common patterns
```gdscript
# Preloading scenes/resources (compile-time, preferred)
const BULLET_SCENE: PackedScene = preload("res://scenes/bullet.tscn")

# Instantiating a scene
var bullet: Node2D = BULLET_SCENE.instantiate()
add_child(bullet)
bullet.global_position = global_position

# Awaiting signals
await get_tree().create_timer(1.0).timeout
var result = await some_async_function()

# Input actions (defined in project.godot → [input] section)
if Input.is_action_just_pressed("jump"):
    velocity.y = jump_force
var direction: float = Input.get_axis("move_left", "move_right")
```

### Autoloads (project.godot)
```ini
[autoload]
GameManager="*res://scripts/autoload/game_manager.gd"
AudioManager="*res://scripts/autoload/audio_manager.gd"
```
- The `*` prefix means it's enabled
- Accessible globally by name: `GameManager.add_score(10)`
- Must extend Node (they're added to the scene tree root)

### project.godot key sections
```ini
[application]
config/name="My Game"
run/main_scene="res://scenes/main.tscn"
config/features=PackedStringArray("4.6")

[autoload]
# name="*res://path"

[input]
# action_name={ "deadzone": 0.2, "events": [...] }

[display]
window/size/viewport_width=1920
window/size/viewport_height=1080
window/stretch/mode="viewport"

[rendering]
renderer/rendering_method="forward_plus"  # or "mobile" or "gl_compatibility"

[layer_names]
2d_physics/layer_1="player"
2d_physics/layer_2="enemies"
2d_physics/layer_3="world"
```

## Common Node Hierarchy Patterns

### 2D Character
```
Player (CharacterBody2D)
├── CollisionShape2D
├── Sprite2D (or AnimatedSprite2D)
├── Camera2D
└── HitboxArea (Area2D)
    └── CollisionShape2D
```

### 3D Character
```
Player (CharacterBody3D)
├── CollisionShape3D
├── MeshInstance3D (or scene instance)
├── Camera3D (or SpringArm3D → Camera3D)
├── AnimationPlayer
└── RayCast3D
```

### UI Screen
```
MenuScreen (Control)
├── VBoxContainer
│   ├── Label (title)
│   ├── Button (start)
│   ├── Button (options)
│   └── Button (quit)
└── AnimationPlayer
```

### Game Root
```
Main (Node2D/Node3D)
├── World (Node2D/Node3D)
│   ├── TileMap / GridMap
│   ├── Player (instanced scene)
│   └── Enemies (Node — container)
├── UI (CanvasLayer)
│   └── HUD (instanced scene)
└── AudioStreamPlayer (background music)
```
