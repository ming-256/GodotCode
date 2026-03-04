Project: TestGame | Main: res://scenes/main.tscn

Autoloads:
  GameManager → res://scripts/game_manager.gd

Scenes:
  scenes/main.tscn | Node2D(Main) | nodes:[Player,HUD] | scripts:[scripts/player.gd] | signals:[body_entered→_on_player_body_entered,tree_exiting→_on_player_tree_exiting]
  scenes/ui/hud.tscn | Control(HUD) | nodes:[HealthBar,ScoreLabel] | scripts:[scripts/hud.gd]

Scripts:
  scripts/game_manager.gd | GameManager extends Node | signals:[game_over(),score_changed(new_score: int)] | methods:[_ready,add_score,reset]
  scripts/hud.gd | (unnamed) extends Control | methods:[_ready,update_health,update_score]
  scripts/player.gd | Player extends CharacterBody2D | exports:[speed:float,jump_force:float,max_health:int,health:int] | signals:[died(),health_changed(new_health: int)] | methods:[_ready,_physics_process,take_damage,heal]
