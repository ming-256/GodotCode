# GodotCode

CLI toolkit for AI-Godot interaction. Provides instant project orientation and file validation so any AI agent can work with Godot projects efficiently.

## What it does

**`godot-code index`** — Scans a Godot project and generates a compact `.godot-context/INDEX.md` with all scenes, scripts, signals, exports, and relationships in ~1 line per entity. The AI reads this instead of scanning hundreds of files.

**`godot-code validate`** — Checks .tscn integrity (ext_resource references, node parent paths, script existence, signal targets) and GDScript patterns ($path without @onready, Godot 3.x syntax, missing type annotations). Catches errors before Godot does.

**`reference/GODOT_REFERENCE.md`** — Deep .tscn format and GDScript 4.x knowledge. The AI reads this once per session for format competence.

## Install

```bash
npm install
npm run build
```

## Usage

```bash
# Generate project index
npx godot-code index /path/to/godot/project

# Validate entire project
npx godot-code validate /path/to/godot/project

# Validate a single file
npx godot-code validate /path/to/godot/project/scenes/main.tscn
npx godot-code validate /path/to/godot/project/scripts/player.gd
```

## AI workflow

1. Read `.godot-context/INDEX.md` — instant project orientation
2. Read `reference/GODOT_REFERENCE.md` — format knowledge (once per session)
3. Work on project using own file tools
4. Run `godot-code validate` — catch errors before opening Godot
5. Run `godot-code index` — refresh index for next iteration

## Test

```bash
npm test
```
