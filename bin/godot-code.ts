#!/usr/bin/env node

/**
 * godot-code CLI
 *
 * Usage:
 *   godot-code index <project-path>     Scan project → .godot-context/INDEX.md
 *   godot-code validate <path>          Validate .tscn/.gd files or entire project
 */

import { runIndex } from '../src/index-cmd.js';
import { runValidate } from '../src/validate-cmd.js';

const [command, target] = process.argv.slice(2);

if (!command || command === '--help' || command === '-h') {
  console.log(`godot-code — AI-Godot bridge toolkit

Commands:
  index <project-path>    Scan project, generate .godot-context/INDEX.md
  validate <path>         Validate .tscn/.gd files (file or project directory)

Examples:
  godot-code index ./my-game
  godot-code validate ./my-game
  godot-code validate ./my-game/scenes/main.tscn
  godot-code validate ./my-game/scripts/player.gd`);
  process.exit(0);
}

if (!target) {
  console.error(`Error: Missing path argument. Run "godot-code --help" for usage.`);
  process.exit(1);
}

switch (command) {
  case 'index':
    runIndex(target);
    break;
  case 'validate':
    runValidate(target);
    break;
  default:
    console.error(`Unknown command: "${command}". Run "godot-code --help" for usage.`);
    process.exit(1);
}
