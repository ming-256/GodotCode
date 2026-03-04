/**
 * Validates .tscn integrity and GDScript patterns.
 * Catches errors before Godot does.
 */

import * as fs from 'node:fs';
import * as path from 'node:path';
import { parseTscn, getNodePath, getAllNodePaths, type ParsedScene } from './tscn-parser.js';
import { GODOT_CLASSES } from './godot-classes.js';

export interface ValidationError {
  file: string;
  line?: number;
  rule: string;
  message: string;
  severity: 'error' | 'warning';
}

// ── .tscn validation ─────────────────────────────────────────────

function validateTscn(filePath: string, content: string): ValidationError[] {
  const errors: ValidationError[] = [];
  const rel = filePath;

  let scene: ParsedScene;
  try {
    scene = parseTscn(content);
  } catch (e) {
    errors.push({ file: rel, rule: 'parse', message: `Failed to parse: ${e}`, severity: 'error' });
    return errors;
  }

  const extIds = new Set(scene.extResources.map(r => r.id));
  const subIds = new Set(scene.subResources.map(r => r.id));
  const nodePaths = getAllNodePaths(scene.nodes);

  // Check for duplicate ext_resource IDs
  const seenExtIds = new Set<string>();
  for (const ext of scene.extResources) {
    if (seenExtIds.has(ext.id)) {
      errors.push({ file: rel, rule: 'duplicate-ext-id', message: `Duplicate ext_resource id="${ext.id}"`, severity: 'error' });
    }
    seenExtIds.add(ext.id);
  }

  // Check for duplicate sub_resource IDs
  const seenSubIds = new Set<string>();
  for (const sub of scene.subResources) {
    if (seenSubIds.has(sub.id)) {
      errors.push({ file: rel, rule: 'duplicate-sub-id', message: `Duplicate sub_resource id="${sub.id}"`, severity: 'error' });
    }
    seenSubIds.add(sub.id);
  }

  // Check ext_resource paths exist on disk
  const projectRoot = findProjectRoot(filePath);
  if (projectRoot) {
    for (const ext of scene.extResources) {
      if (ext.path) {
        const absPath = resolvePath(ext.path, projectRoot);
        if (!fs.existsSync(absPath)) {
          errors.push({
            file: rel, rule: 'missing-resource',
            message: `ext_resource path "${ext.path}" does not exist on disk`,
            severity: 'error',
          });
        }
      }
    }
  }

  // Check node types are valid
  for (const node of scene.nodes) {
    if (node.type && !GODOT_CLASSES.has(node.type)) {
      // Could be a user class_name — only warn
      errors.push({
        file: rel, rule: 'unknown-type',
        message: `Node "${node.name}" has type "${node.type}" — not a built-in Godot class (may be a custom class_name)`,
        severity: 'warning',
      });
    }
  }

  // Check node parent paths are valid
  for (const node of scene.nodes) {
    if (!node.parent) continue; // root node
    if (node.parent === '.') continue; // direct child of root

    // Parent path must correspond to an existing node
    if (!nodePaths.has(node.parent)) {
      errors.push({
        file: rel, rule: 'invalid-parent',
        message: `Node "${node.name}" references parent "${node.parent}" which does not exist in scene`,
        severity: 'error',
      });
    }
  }

  // Check script references point to valid ext_resources
  for (const node of scene.nodes) {
    if (node.script && !extIds.has(node.script)) {
      errors.push({
        file: rel, rule: 'invalid-script-ref',
        message: `Node "${node.name}" references script ExtResource("${node.script}") but no ext_resource with that id exists`,
        severity: 'error',
      });
    }
  }

  // Check instance references point to valid ext_resources
  for (const node of scene.nodes) {
    if (node.instance && !extIds.has(node.instance)) {
      errors.push({
        file: rel, rule: 'invalid-instance-ref',
        message: `Node "${node.name}" references instance ExtResource("${node.instance}") but no ext_resource with that id exists`,
        severity: 'error',
      });
    }
  }

  // Check signal connections reference valid node paths
  for (const conn of scene.connections) {
    if (!nodePaths.has(conn.from) && conn.from !== '.') {
      errors.push({
        file: rel, rule: 'invalid-signal-source',
        message: `Signal "${conn.signal}" from="${conn.from}" — source node not found in scene`,
        severity: 'error',
      });
    }
    if (!nodePaths.has(conn.to) && conn.to !== '.') {
      errors.push({
        file: rel, rule: 'invalid-signal-target',
        message: `Signal "${conn.signal}" to="${conn.to}" method="${conn.method}" — target node not found in scene`,
        severity: 'error',
      });
    }
  }

  // Check for SubResource/ExtResource references in property values
  const lines = content.split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];

    // Find ExtResource references in property values
    const extRefs = line.matchAll(/ExtResource\("([^"]+)"\)/g);
    for (const m of extRefs) {
      if (!extIds.has(m[1])) {
        errors.push({
          file: rel, line: i + 1, rule: 'dangling-ext-ref',
          message: `ExtResource("${m[1]}") referenced but no [ext_resource id="${m[1]}"] declared`,
          severity: 'error',
        });
      }
    }

    // Find SubResource references in property values
    const subRefs = line.matchAll(/SubResource\("([^"]+)"\)/g);
    for (const m of subRefs) {
      if (!subIds.has(m[1])) {
        errors.push({
          file: rel, line: i + 1, rule: 'dangling-sub-ref',
          message: `SubResource("${m[1]}") referenced but no [sub_resource id="${m[1]}"] declared`,
          severity: 'error',
        });
      }
    }
  }

  return errors;
}

// ── GDScript validation ─────────────────────────────────────────

function validateGdScript(filePath: string, content: string): ValidationError[] {
  const errors: ValidationError[] = [];
  const rel = filePath;
  const lines = content.split(/\r?\n/);

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const trimmed = line.trim();
    const lineNum = i + 1;

    // Skip comments
    if (trimmed.startsWith('#')) continue;

    // $NodePath or get_node() without @onready in var defaults
    if (trimmed.match(/^var\s+\w+.*=.*(\$|get_node\s*\()/) && !trimmed.startsWith('@onready')) {
      // Check the previous line for @onready too
      const prevLine = i > 0 ? lines[i - 1].trim() : '';
      if (!prevLine.startsWith('@onready')) {
        errors.push({
          file: rel, line: lineNum, rule: 'get-node-without-onready',
          message: `$ or get_node() in default value without @onready — will fail before _ready()`,
          severity: 'error',
        });
      }
    }

    // @onready + @export conflict
    if (trimmed.startsWith('@onready') && i > 0) {
      const prevLine = lines[i - 1].trim();
      if (prevLine.startsWith('@export')) {
        errors.push({
          file: rel, line: lineNum, rule: 'onready-with-export',
          message: `@onready combined with @export — these are contradictory`,
          severity: 'error',
        });
      }
    }
    if (trimmed.match(/@export\w*.*@onready/) || trimmed.match(/@onready.*@export/)) {
      errors.push({
        file: rel, line: lineNum, rule: 'onready-with-export',
        message: `@onready combined with @export on same line — these are contradictory`,
        severity: 'error',
      });
    }

    // Godot 3.x → 4.x: yield → await
    if (trimmed.match(/\byield\s*\(/)) {
      errors.push({
        file: rel, line: lineNum, rule: 'godot3-yield',
        message: `yield() is Godot 3.x — use "await" in Godot 4.x`,
        severity: 'error',
      });
    }

    // Godot 3.x → 4.x: string-based connect
    if (trimmed.match(/\.connect\s*\(\s*"/)) {
      errors.push({
        file: rel, line: lineNum, rule: 'godot3-connect',
        message: `String-based connect() is Godot 3.x — use signal.connect(callable) in 4.x`,
        severity: 'warning',
      });
    }

    // Godot 3.x → 4.x: funcref
    if (trimmed.match(/\bfuncref\s*\(/)) {
      errors.push({
        file: rel, line: lineNum, rule: 'godot3-funcref',
        message: `funcref() is Godot 3.x — use Callable() in 4.x`,
        severity: 'error',
      });
    }

    // Untyped function params (warning, not error)
    const funcMatch = trimmed.match(/^(static\s+)?func\s+\w+\s*\((.+)\)/);
    if (funcMatch) {
      const params = funcMatch[2];
      // Split params, check each for type annotation
      const paramList = params.split(',').map(p => p.trim()).filter(p => p !== '');
      for (const param of paramList) {
        // Skip if has : type annotation or = default
        if (!param.includes(':') && !param.includes('=')) {
          errors.push({
            file: rel, line: lineNum, rule: 'untyped-param',
            message: `Parameter "${param.split('=')[0].trim()}" has no type annotation`,
            severity: 'warning',
          });
        }
      }
    }

    // Missing return type on functions (warning)
    const funcDeclMatch = trimmed.match(/^(static\s+)?func\s+(\w+)\s*\([^)]*\)\s*:/);
    if (funcDeclMatch && !trimmed.includes('->')) {
      const funcName = funcDeclMatch[2];
      // Don't warn for virtual overrides (_ready, _process, etc.)
      if (!funcName.startsWith('_')) {
        errors.push({
          file: rel, line: lineNum, rule: 'missing-return-type',
          message: `Function "${funcName}" has no return type annotation (-> Type)`,
          severity: 'warning',
        });
      }
    }
  }

  return errors;
}

// ── Helpers ─────────────────────────────────────────────────────

function findProjectRoot(filePath: string): string | null {
  let dir = path.dirname(path.resolve(filePath));
  for (let i = 0; i < 20; i++) {
    if (fs.existsSync(path.join(dir, 'project.godot'))) return dir;
    const parent = path.dirname(dir);
    if (parent === dir) return null;
    dir = parent;
  }
  return null;
}

function resolvePath(resPath: string, projectRoot: string): string {
  if (resPath.startsWith('res://')) {
    return path.join(projectRoot, resPath.slice(6));
  }
  return path.resolve(projectRoot, resPath);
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
      if (entry.name.startsWith('.') || entry.name === 'node_modules') continue;
      walkDir(full, ext, results);
    } else if (entry.name.endsWith(ext)) {
      results.push(full);
    }
  }
  return results;
}

// ── Public API ──────────────────────────────────────────────────

export function validateFile(filePath: string): ValidationError[] {
  const absPath = path.resolve(filePath);
  const content = fs.readFileSync(absPath, 'utf-8');
  const rel = path.relative(process.cwd(), absPath).replace(/\\/g, '/');

  if (filePath.endsWith('.tscn') || filePath.endsWith('.scn')) {
    return validateTscn(rel, content);
  }
  if (filePath.endsWith('.gd')) {
    return validateGdScript(rel, content);
  }
  return [];
}

export function validateProject(projectRoot: string): ValidationError[] {
  const absRoot = path.resolve(projectRoot);
  const errors: ValidationError[] = [];

  if (!fs.existsSync(path.join(absRoot, 'project.godot'))) {
    errors.push({ file: absRoot, rule: 'no-project', message: 'No project.godot found', severity: 'error' });
    return errors;
  }

  const tscnFiles = walkDir(absRoot, '.tscn');
  const gdFiles = walkDir(absRoot, '.gd');

  for (const file of tscnFiles) {
    try {
      const content = fs.readFileSync(file, 'utf-8');
      const rel = path.relative(absRoot, file).replace(/\\/g, '/');
      errors.push(...validateTscn(rel, content));
    } catch (e) {
      errors.push({ file: path.relative(absRoot, file), rule: 'read-error', message: `${e}`, severity: 'error' });
    }
  }

  for (const file of gdFiles) {
    try {
      const content = fs.readFileSync(file, 'utf-8');
      const rel = path.relative(absRoot, file).replace(/\\/g, '/');
      errors.push(...validateGdScript(rel, content));
    } catch (e) {
      errors.push({ file: path.relative(absRoot, file), rule: 'read-error', message: `${e}`, severity: 'error' });
    }
  }

  return errors;
}

export function formatErrors(errors: ValidationError[]): string {
  if (errors.length === 0) return 'PASS — no issues found';

  // Group by file
  const byFile = new Map<string, ValidationError[]>();
  for (const err of errors) {
    const group = byFile.get(err.file) ?? [];
    group.push(err);
    byFile.set(err.file, group);
  }

  const lines: string[] = [];
  for (const [file, fileErrors] of byFile) {
    const hasError = fileErrors.some(e => e.severity === 'error');
    lines.push(`${hasError ? 'FAIL' : 'WARN'} ${file}`);
    for (const err of fileErrors) {
      const loc = err.line ? `line ${err.line}` : '';
      const prefix = err.severity === 'error' ? 'E' : 'W';
      lines.push(`  ${prefix} ${loc ? loc + ': ' : ''}[${err.rule}] ${err.message}`);
    }
  }

  const errorCount = errors.filter(e => e.severity === 'error').length;
  const warnCount = errors.filter(e => e.severity === 'warning').length;
  lines.push('');
  lines.push(`${errorCount} error(s), ${warnCount} warning(s)`);

  return lines.join('\n');
}

export function runValidate(targetPath: string): void {
  const abs = path.resolve(targetPath);

  let errors: ValidationError[];
  if (fs.statSync(abs).isDirectory()) {
    errors = validateProject(abs);
  } else {
    errors = validateFile(abs);
  }

  console.log(formatErrors(errors));

  const hasErrors = errors.some(e => e.severity === 'error');
  process.exit(hasErrors ? 1 : 0);
}
