/**
 * Scans a Godot project and generates .godot-context/INDEX.md
 * Compact format: ~1 line per scene/script. AI-optimized.
 */

import * as fs from 'node:fs';
import * as path from 'node:path';
import { parseTscn, getNodePath, type ParsedScene, type SceneNode } from './tscn-parser.js';
import { scanGdScript, formatGdSummary } from './gd-scanner.js';

interface ProjectConfig {
  name: string;
  mainScene?: string;
  godotVersion?: string;
  autoloads: Record<string, string>;   // name → path
}

function walkDir(dir: string, ext: string, results: string[] = []): string[] {
  let entries: fs.Dirent[];
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch {
    return results;
  }
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      // Skip hidden dirs and .godot
      if (entry.name.startsWith('.') || entry.name === 'node_modules') continue;
      walkDir(full, ext, results);
    } else if (entry.name.endsWith(ext)) {
      results.push(full);
    }
  }
  return results;
}

function parseProjectGodot(filePath: string): ProjectConfig {
  const config: ProjectConfig = {
    name: 'Unknown',
    autoloads: {},
  };

  let content: string;
  try {
    content = fs.readFileSync(filePath, 'utf-8');
  } catch {
    return config;
  }

  let currentSection = '';
  for (const line of content.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (trimmed === '' || trimmed.startsWith(';')) continue;

    const sectionMatch = trimmed.match(/^\[(.+)\]/);
    if (sectionMatch) {
      currentSection = sectionMatch[1];
      continue;
    }

    const kvMatch = trimmed.match(/^([^=]+?)\s*=\s*(.*)/);
    if (!kvMatch) continue;

    const key = kvMatch[1].trim();
    let value = kvMatch[2].trim();

    // Strip quotes
    if (value.startsWith('"') && value.endsWith('"')) {
      value = value.slice(1, -1);
    }

    if (currentSection === 'application') {
      if (key === 'config/name') config.name = value;
      if (key === 'run/main_scene') config.mainScene = value;
    }

    if (currentSection === 'autoload') {
      // Format: Name="*res://path.gd" (the * means it's enabled)
      config.autoloads[key] = value.replace(/^\*/, '');
    }
  }

  // Try to detect Godot version from .godot/editor_state.cfg or similar
  // For now, leave as undefined
  return config;
}

function formatSceneSummary(relPath: string, scene: ParsedScene): string {
  const root = scene.nodes[0];
  if (!root) return `${relPath} | (empty scene)`;

  const rootType = root.type ?? 'inherited';
  const rootName = root.name;

  // Child node names (direct children only)
  const childNames = scene.nodes
    .filter(n => n.parent === '.')
    .map(n => n.name);

  // Scripts attached
  const scripts = scene.nodes
    .filter(n => n.script)
    .map(n => {
      const ext = scene.extResources.find(e => e.id === n.script);
      const scriptPath = ext?.path?.replace(/^res:\/\//, '') ?? n.script;
      return scriptPath;
    });

  // Signal connections summary
  const signals = scene.connections.map(c => `${c.signal}→${c.method}`);

  const parts = [`${relPath} | ${rootType}(${rootName})`];
  if (childNames.length > 0) parts.push(`nodes:[${childNames.join(',')}]`);
  if (scripts.length > 0) parts.push(`scripts:[${scripts.join(',')}]`);
  if (signals.length > 0) parts.push(`signals:[${signals.join(',')}]`);

  return parts.join(' | ');
}

function countResources(projectRoot: string): Record<string, number> {
  const counts: Record<string, number> = {};
  const extensions: Record<string, string> = {
    '.png': 'textures', '.jpg': 'textures', '.jpeg': 'textures', '.svg': 'textures',
    '.webp': 'textures', '.bmp': 'textures',
    '.tres': 'resources',
    '.wav': 'audio', '.ogg': 'audio', '.mp3': 'audio',
    '.ttf': 'fonts', '.otf': 'fonts', '.woff': 'fonts', '.woff2': 'fonts',
    '.glb': 'models', '.gltf': 'models', '.obj': 'models', '.fbx': 'models',
    '.gdshader': 'shaders', '.shader': 'shaders',
  };

  const walk = (dir: string) => {
    let entries: fs.Dirent[];
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      if (entry.name.startsWith('.') || entry.name === 'node_modules') continue;
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(full);
      } else {
        const ext = path.extname(entry.name).toLowerCase();
        const category = extensions[ext];
        if (category) counts[category] = (counts[category] ?? 0) + 1;
      }
    }
  };

  walk(projectRoot);
  return counts;
}

export function generateIndex(projectRoot: string): string {
  const configPath = path.join(projectRoot, 'project.godot');
  const config = parseProjectGodot(configPath);

  const lines: string[] = [];

  // Header
  const headerParts = [`Project: ${config.name}`];
  if (config.mainScene) headerParts.push(`Main: ${config.mainScene}`);
  lines.push(headerParts.join(' | '));
  lines.push('');

  // Autoloads
  const autoloadEntries = Object.entries(config.autoloads);
  if (autoloadEntries.length > 0) {
    lines.push('Autoloads:');
    for (const [name, autoloadPath] of autoloadEntries) {
      lines.push(`  ${name} → ${autoloadPath}`);
    }
    lines.push('');
  }

  // Scenes
  const sceneFiles = walkDir(projectRoot, '.tscn');
  if (sceneFiles.length > 0) {
    lines.push('Scenes:');
    for (const file of sceneFiles.sort()) {
      const relPath = path.relative(projectRoot, file).replace(/\\/g, '/');
      try {
        const content = fs.readFileSync(file, 'utf-8');
        const scene = parseTscn(content);
        lines.push(`  ${formatSceneSummary(relPath, scene)}`);
      } catch {
        lines.push(`  ${relPath} | (parse error)`);
      }
    }
    lines.push('');
  }

  // Scripts
  const scriptFiles = walkDir(projectRoot, '.gd');
  if (scriptFiles.length > 0) {
    lines.push('Scripts:');
    for (const file of scriptFiles.sort()) {
      const relPath = path.relative(projectRoot, file).replace(/\\/g, '/');
      try {
        const content = fs.readFileSync(file, 'utf-8');
        const info = scanGdScript(content);
        lines.push(`  ${relPath} | ${formatGdSummary(info)}`);
      } catch {
        lines.push(`  ${relPath} | (scan error)`);
      }
    }
    lines.push('');
  }

  // Resources
  const resourceCounts = countResources(projectRoot);
  const rcEntries = Object.entries(resourceCounts);
  if (rcEntries.length > 0) {
    const rcStr = rcEntries.map(([k, v]) => `${k}:${v}`).join(' ');
    lines.push(`Resources: ${rcStr}`);
    lines.push('');
  }

  return lines.join('\n');
}

export function runIndex(projectRoot: string): void {
  const absRoot = path.resolve(projectRoot);

  if (!fs.existsSync(path.join(absRoot, 'project.godot'))) {
    console.error(`Error: No project.godot found in ${absRoot}`);
    process.exit(1);
  }

  const index = generateIndex(absRoot);

  // Write to .godot-context/INDEX.md
  const contextDir = path.join(absRoot, '.godot-context');
  if (!fs.existsSync(contextDir)) {
    fs.mkdirSync(contextDir, { recursive: true });
  }

  const indexPath = path.join(contextDir, 'INDEX.md');
  fs.writeFileSync(indexPath, index, 'utf-8');

  // Output to stdout as well
  console.log(index);
  console.error(`Index written to ${indexPath}`);
}
