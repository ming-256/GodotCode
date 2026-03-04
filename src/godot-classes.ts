/**
 * Known Godot 4.x class names for validation.
 * Extracted from Godot ClassDB — covers all built-in node and resource types.
 * This is not exhaustive for user-defined classes (those use class_name).
 */

export const GODOT_CLASSES = new Set([
  // Core
  'Object', 'RefCounted', 'Resource', 'Node', 'Viewport',

  // 2D Nodes
  'Node2D', 'Sprite2D', 'AnimatedSprite2D', 'Camera2D',
  'CharacterBody2D', 'RigidBody2D', 'StaticBody2D', 'AnimatableBody2D',
  'Area2D', 'CollisionShape2D', 'CollisionPolygon2D',
  'TileMap', 'TileMapLayer', 'ParallaxBackground', 'ParallaxLayer',
  'Path2D', 'PathFollow2D', 'Line2D', 'Polygon2D',
  'RayCast2D', 'ShapeCast2D', 'NavigationAgent2D', 'NavigationRegion2D',
  'Light2D', 'PointLight2D', 'DirectionalLight2D', 'LightOccluder2D',
  'AudioStreamPlayer2D', 'GPUParticles2D', 'CPUParticles2D',
  'Marker2D', 'RemoteTransform2D', 'VisibleOnScreenNotifier2D',
  'Joint2D', 'PinJoint2D', 'DampedSpringJoint2D', 'GrooveJoint2D',
  'Skeleton2D', 'Bone2D', 'PhysicalBone2D',
  'BackBufferCopy', 'CanvasGroup', 'CanvasModulate',
  'TouchScreenButton', 'NavigationLink2D', 'NavigationObstacle2D',
  'MultiMeshInstance2D',

  // 3D Nodes
  'Node3D', 'MeshInstance3D', 'MultiMeshInstance3D',
  'Camera3D', 'Sprite3D', 'AnimatedSprite3D', 'Decal', 'Label3D',
  'CharacterBody3D', 'RigidBody3D', 'StaticBody3D', 'AnimatableBody3D',
  'Area3D', 'CollisionShape3D', 'CollisionPolygon3D',
  'RayCast3D', 'ShapeCast3D', 'SpringArm3D',
  'DirectionalLight3D', 'OmniLight3D', 'SpotLight3D',
  'WorldEnvironment', 'FogVolume', 'ReflectionProbe', 'VoxelGI', 'LightmapGI',
  'GPUParticles3D', 'CPUParticles3D', 'GPUParticlesAttractor3D', 'GPUParticlesCollision3D',
  'AudioStreamPlayer3D', 'AudioListener3D',
  'NavigationAgent3D', 'NavigationRegion3D', 'NavigationLink3D', 'NavigationObstacle3D',
  'Path3D', 'PathFollow3D', 'CSGBox3D', 'CSGCylinder3D', 'CSGMesh3D',
  'CSGPolygon3D', 'CSGSphere3D', 'CSGTorus3D', 'CSGCombiner3D',
  'Skeleton3D', 'BoneAttachment3D', 'PhysicalBone3D',
  'Joint3D', 'PinJoint3D', 'HingeJoint3D', 'SliderJoint3D',
  'ConeTwistJoint3D', 'Generic6DOFJoint3D',
  'VehicleBody3D', 'VehicleWheel3D',
  'SoftBody3D', 'GridMap', 'OccluderInstance3D',
  'VisibleOnScreenNotifier3D', 'Marker3D', 'RemoteTransform3D',
  'ImporterMeshInstance3D', 'XRCamera3D', 'XRController3D', 'XROrigin3D',
  'OpenXRHand', 'OpenXRCompositionLayer',

  // Control / UI
  'Control', 'Button', 'LinkButton', 'OptionButton', 'MenuButton', 'CheckButton',
  'CheckBox', 'TextureButton',
  'Label', 'RichTextLabel', 'LineEdit', 'TextEdit', 'CodeEdit',
  'SpinBox', 'ProgressBar', 'HSlider', 'VSlider', 'HScrollBar', 'VScrollBar',
  'Panel', 'PanelContainer', 'TabContainer', 'TabBar',
  'HBoxContainer', 'VBoxContainer', 'GridContainer', 'FlowContainer',
  'HFlowContainer', 'VFlowContainer',
  'HSplitContainer', 'VSplitContainer',
  'CenterContainer', 'MarginContainer', 'AspectRatioContainer',
  'SubViewportContainer', 'ScrollContainer',
  'Tree', 'ItemList', 'ColorPicker', 'ColorPickerButton', 'ColorRect',
  'TextureRect', 'NinePatchRect', 'VideoStreamPlayer',
  'FileDialog', 'AcceptDialog', 'ConfirmationDialog',
  'Range', 'Container', 'BoxContainer', 'SplitContainer', 'BaseButton',
  'Popup', 'PopupMenu', 'PopupPanel', 'MenuBar',
  'GraphEdit', 'GraphNode', 'GraphElement',
  'ReferenceRect', 'Separator', 'HSeparator', 'VSeparator',
  'FoldableContainer',

  // Animation
  'AnimationPlayer', 'AnimationTree', 'AnimationMixer', 'Tween',

  // Audio
  'AudioStreamPlayer', 'AudioBusLayout',

  // Networking
  'HTTPRequest', 'MultiplayerSpawner', 'MultiplayerSynchronizer',

  // Misc Nodes
  'Timer', 'CanvasLayer', 'SubViewport', 'Window',
  'ResourcePreloader', 'ShaderGlobalsOverride',
  'SkeletonIK3D', 'SkeletonProfile', 'SkeletonProfileHumanoid',
  'NavigationMeshSourceGeometryData2D', 'NavigationMeshSourceGeometryData3D',

  // Resources (commonly referenced in .tscn)
  'PackedScene', 'Script', 'GDScript',
  'Texture2D', 'ImageTexture', 'AtlasTexture', 'CompressedTexture2D',
  'Shader', 'ShaderMaterial', 'StandardMaterial3D', 'ORMMaterial3D',
  'Environment', 'Sky', 'ProceduralSkyMaterial', 'PhysicalSkyMaterial',
  'BoxShape3D', 'SphereShape3D', 'CapsuleShape3D', 'CylinderShape3D',
  'ConcavePolygonShape3D', 'ConvexPolygonShape3D', 'WorldBoundaryShape3D',
  'RectangleShape2D', 'CircleShape2D', 'CapsuleShape2D', 'SegmentShape2D',
  'ConcavePolygonShape2D', 'ConvexPolygonShape2D', 'WorldBoundaryShape2D',
  'BoxMesh', 'SphereMesh', 'CapsuleMesh', 'CylinderMesh', 'PlaneMesh',
  'PrismMesh', 'TorusMesh', 'TubeTrailMesh', 'RibbonTrailMesh',
  'ArrayMesh', 'ImmediateMesh',
  'Animation', 'AnimationLibrary',
  'AudioStream', 'AudioStreamWAV', 'AudioStreamOggVorbis', 'AudioStreamMP3',
  'Font', 'FontFile', 'FontVariation', 'SystemFont', 'LabelSettings',
  'Theme', 'StyleBox', 'StyleBoxFlat', 'StyleBoxTexture', 'StyleBoxLine', 'StyleBoxEmpty',
  'Curve', 'Curve2D', 'Curve3D', 'Gradient', 'GradientTexture1D', 'GradientTexture2D',
  'NavigationMesh', 'NavigationPolygon',
  'TileSet', 'PhysicsMaterial',
  'CanvasItemMaterial', 'ParticleProcessMaterial',
  'InputEventAction', 'InputEventKey', 'InputEventMouseButton',
]);
