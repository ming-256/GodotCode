# GodotCode — Comprehensive Design Review

## What problem this solves

An AI agent working on a Godot project faces three gaps:

**1. Orientation cost**
Every session or recursive iteration, the agent must rediscover the project by
reading dozens of files. A 50-scene project costs ~100K tokens and 150+ round-trips
just to understand the layout. Recursive agents multiply this per iteration.

**2. Format knowledge gap**
The AI knows Godot conceptually but not mechanically. .tscn files have
interdependent sections (ext_resource IDs, sub_resource references, node parent
paths, signal connection targets). One wrong ID and Godot won't load the scene.
The AI's training data covers Godot at a surface level — it knows CharacterBody3D
exists but may not know how ext_resource declarations work, how scene inheritance
is expressed in the file format, or that $NodePath without @onready fails
before _ready().

**3. No feedback loop**
When the AI modifies a .tscn or writes GDScript, it has no way to verify
correctness without opening Godot. Errors compound across recursive iterations.
A validation step catches mistakes immediately, saving the token cost of
discovering errors later.

## What this tool is

A CLI toolkit that provides:

| Component | Function | How the AI uses it |
|-----------|----------|-------------------|
| `godot-code index` | Scans project → compact INDEX.md | Reads once per session/iteration for instant orientation |
| `godot-code validate` | Checks .tscn integrity + GDScript patterns | Runs after modifications to catch errors before Godot does |
| `GODOT_REFERENCE.md` | Deep format knowledge | Reads once per session for format competence |

**Not** a server, framework, or AI wrapper. A bridge between the AI's capabilities
and Godot's requirements.

## Why these three components

### Index — eliminates orientation cost

Like Aider's "repo map" which is its key innovation. One file gives the agent
the entire project topology:

- Scenes: what nodes they contain, which scripts are attached, what signals connect
- Scripts: class_name, extends, exports, signals, method signatures
- Dependencies: which scenes instance which, which scripts preload which
- Config: autoloads, main scene, input actions

Format is AI-optimized: ~1 line per entity, maximum information density, no prose.

**Token savings**: ~95K per session start. ~98K per recursive iteration.
This alone justifies the tool's existence.

### Validate — the feedback loop

The AI modifies files, then runs validate, gets immediate structured errors:

```
FAIL scenes/main.tscn
  line 12: ExtResource("3_abc") referenced but no [ext_resource id="3_abc"] declared
  line 28: node "Player/Camera" has parent "Player" which does not exist in scene
  line 35: script path "res://scripts/playr.gd" does not exist on disk

FAIL scripts/player.gd
  line 5: $UI/HealthBar used without @onready — will fail before _ready()
  line 12: func take_damage(amount) — missing return type annotation
  line 23: connect("died", target, "method") — Godot 3.x syntax, use signal.connect(callable)

PASS scenes/ui/hud.tscn
```

This prevents the expensive cycle of: edit → open Godot → see error → read error →
fix → repeat. Each avoided cycle saves ~2-5K tokens.

**.tscn validation rules** (from Godot source, resource_format_text.cpp):
- All ExtResource("id") references have matching [ext_resource id="..."] declarations
- All SubResource("id") references have matching [sub_resource id="..."] declarations
- Node parent paths form a valid tree (every parent exists as a declared node)
- Referenced script/resource paths exist on disk
- Signal connection `from` and `to` node paths exist in the scene
- Node types are valid Godot class names
- No duplicate ext_resource or sub_resource IDs
- Properties use correct value syntax for their type

**GDScript checks** (targeted at AI-generated code patterns, not a full linter):
- `$NodePath` or `get_node()` in default values without `@onready` (Godot ERROR level)
- `@onready` combined with `@export` (Godot ERROR level — contradictory)
- Godot 3.x patterns in 4.x code:
  - `yield()` → should be `await`
  - `connect("signal", target, "method")` → should be `signal.connect(callable)`
  - `funcref()` → should be `Callable()`
- Missing type annotations on function parameters and returns
- Missing `class_name` when script is referenced by other files
- Shadowed variables (class var shadowed by local)
- Unused signals declared but never emitted or connected

These are the 48 warning categories from Godot's own gdscript_warning.h, filtered
to the ones AIs most commonly trigger. Not a replacement for Godot's analyzer —
a fast pre-flight check.

### Reference — fills the knowledge gap

The AI knows what CharacterBody3D is. It doesn't know:

**Format mechanics:**
- .tscn section ordering: gd_scene header → ext_resource → sub_resource → nodes → connections
- ext_resource ID format (string IDs like "1_j0gfq", must be unique per scene)
- How script attachment works: declare ext_resource, then `script = ExtResource("id")` on node
- How instanced scenes work: ext_resource type="PackedScene", then `instance = ExtResource("id")` on node
- Sub-resource embedding: declare sub_resource with properties, reference via SubResource("id")
- Node parent paths: "." = root, "NodeName" = child of root, "Parent/Child" = nested

**Godot 4.x conventions:**
- Signal declaration: `signal health_changed(new_health: int)`
- Signal connection: `health_changed.connect(_on_health_changed)` not string-based
- Typed arrays: `var items: Array[Item] = []`
- Typed dictionaries (4.4+): `var scores: Dictionary[String, int] = {}`
- Unique node names: `%NodeName` in scene, `get_node("%NodeName")` in code
- Export annotations: `@export var speed: float = 5.0`
- Export groups: `@export_group("Movement")`, `@export_subgroup("Jump")`
- Resource preloading: `const SCENE = preload("res://scene.tscn")`
- Autoload registration in project.godot: `GameManager="*res://autoload/game_manager.gd"`

**Common patterns:**
- State machine architecture
- Signal bus (autoload for global signals)
- Component pattern (child nodes as components)
- Scene inheritance for variants
- Input action mapping in project.godot

**Type serialization in .tscn:**
```
Vector2(1, 2)
Vector3(1, 2, 3)
Color(1, 0, 0, 1)
Rect2(0, 0, 100, 100)
Transform3D(1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0)
NodePath("../Sibling")
SubResource("Animation_d1pub")
ExtResource("1_j0gfq")
```

This is ~3K tokens of knowledge that transforms the AI from "knows Godot exists"
to "knows how Godot works at the file format level."

## What the tool does NOT do

The AI handles these itself with its existing capabilities:

| Task | AI's own tool | Why not this toolkit |
|------|--------------|---------------------|
| Read .gd scripts | File read | They're text files, AI reads them fine |
| Write .gd scripts | File write/edit | AI knows GDScript syntax well |
| Read .tscn files | File read | Text format, AI reads with reference knowledge |
| Write .tscn files | File write/edit | AI writes with reference knowledge, validates after |
| Search files | Glob/grep | Standard file operations |
| Git operations | Terminal | Standard git commands |
| Project settings | File read/edit | project.godot is readable INI-like text |

**The tool provides CONTEXT and VERIFICATION, not file manipulation.**
The AI is smart enough to edit files. The tool ensures it knows WHAT to edit
and verifies it did so CORRECTLY.

## Token cost comparison

### Scenario: AI starts working on a 50-scene Godot project

**Without toolkit:**
| Step | Tokens | Calls |
|------|--------|-------|
| Discover files | 100 | 1 |
| Read 50 scenes to understand structure | 40,000 | 50 |
| Read 100 scripts to understand interfaces | 60,000 | 100 |
| Make 10 scene modifications | 5,000 | 10 |
| Discover 3 broke due to format errors | 3,000 | 6 |
| Fix errors, re-edit | 3,000 | 6 |
| **Total** | **~111,000** | **173** |

**With toolkit:**
| Step | Tokens | Calls |
|------|--------|-------|
| Read INDEX.md | 2,000 | 1 |
| Read GODOT_REFERENCE.md | 3,000 | 1 |
| Make 10 scene modifications | 5,000 | 10 |
| Run validate (catches all errors immediately) | 500 | 1 |
| Fix errors, validate again | 1,500 | 2 |
| **Total** | **~12,000** | **15** |

**Savings: ~99K tokens, ~158 fewer round-trips.**

For recursive agents running 5 iterations, the INDEX read replaces full
re-discovery each time: 5 × 2K = 10K vs 5 × 100K = 500K. **490K tokens saved.**

## Design for recursive/iterative agents

```
Iteration 1:
  Agent reads INDEX.md + GODOT_REFERENCE.md    → understands project + format
  Agent works (creates scenes, writes scripts)
  Agent runs: godot-code validate              → catches errors
  Agent fixes errors
  Agent runs: godot-code index                 → updates INDEX.md

Iteration 2:
  Agent reads INDEX.md                         → sees updated project state
  Agent continues work
  Agent runs: godot-code validate
  ...
```

INDEX.md is the shared ground truth. Each iteration starts oriented.
Validate is the safety net. Each iteration ends verified.

## Architecture

```
GodotCode/
├── package.json
├── tsconfig.json
├── bin/
│   └── godot-code.ts          # CLI entry: index | validate [path]
├── src/
│   ├── index-cmd.ts           # Scan project → INDEX.md
│   ├── validate-cmd.ts        # .tscn + .gd validation
│   ├── tscn-parser.ts         # Parse .tscn into structured data
│   ├── gd-scanner.ts          # Regex scan .gd for class/signals/exports/methods
│   └── godot-classes.ts       # Known Godot class names for type validation
├── reference/
│   └── GODOT_REFERENCE.md     # Deep format knowledge for AI
└── tests/
    ├── fixtures/              # Real .tscn and .gd samples
    └── validate.test.ts
```

7 source files. 1 CLI. 1 reference doc.

## Build order

1. `tscn-parser.ts` — core parser, everything depends on it
2. `gd-scanner.ts` — lightweight regex extraction
3. `index-cmd.ts` + CLI entry — test on a real Godot project
4. `validate-cmd.ts` — .tscn integrity + GDScript pattern checks
5. `GODOT_REFERENCE.md` — the deep knowledge document
6. `godot-classes.ts` — valid class name list (extracted from Godot source)
7. Tests with real fixture files

## Why not MCP

MCP adds value when the tool needs to maintain state, provide streaming responses,
or integrate with a discovery protocol. This tool is stateless:
- `index` reads files, writes INDEX.md, exits.
- `validate` reads files, prints errors, exits.

CLI is simpler, has zero per-call token overhead, works with any AI that has
terminal access (Claude Code, Cursor, Windsurf, Aider, custom agents), and
supports recursive agents naturally (just run the command each iteration).

If a future component requires persistent state (e.g., live editor bridge via TCP),
that specific component can be an MCP server. The CLI tools remain CLI.
