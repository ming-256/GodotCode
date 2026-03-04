import { describe, it, expect } from 'vitest';
import { parseTscn, getNodePath, getAllNodePaths } from '../src/tscn-parser.js';
import { scanGdScript, formatGdSummary } from '../src/gd-scanner.js';
import { validateFile } from '../src/validate-cmd.js';
import * as fs from 'node:fs';
import * as path from 'node:path';

const FIXTURES = path.join(import.meta.dirname, 'fixtures');

describe('tscn-parser', () => {
  it('parses scene header', () => {
    const content = fs.readFileSync(path.join(FIXTURES, 'scenes/main.tscn'), 'utf-8');
    const scene = parseTscn(content);
    expect(scene.header.type).toBe('gd_scene');
    expect(scene.header.format).toBe(3);
    expect(scene.header.uid).toBe('uid://abc123');
  });

  it('parses ext_resources', () => {
    const content = fs.readFileSync(path.join(FIXTURES, 'scenes/main.tscn'), 'utf-8');
    const scene = parseTscn(content);
    expect(scene.extResources).toHaveLength(2);
    expect(scene.extResources[0]).toEqual({
      type: 'Script',
      uid: undefined,
      path: 'res://scripts/player.gd',
      id: '1_abc',
    });
    expect(scene.extResources[1].type).toBe('PackedScene');
  });

  it('parses sub_resources', () => {
    const content = fs.readFileSync(path.join(FIXTURES, 'scenes/main.tscn'), 'utf-8');
    const scene = parseTscn(content);
    expect(scene.subResources).toHaveLength(1);
    expect(scene.subResources[0].type).toBe('RectangleShape2D');
    expect(scene.subResources[0].properties['size']).toBe('Vector2(32, 64)');
  });

  it('parses nodes with hierarchy', () => {
    const content = fs.readFileSync(path.join(FIXTURES, 'scenes/main.tscn'), 'utf-8');
    const scene = parseTscn(content);
    expect(scene.nodes).toHaveLength(6);

    // Root
    expect(scene.nodes[0].name).toBe('Main');
    expect(scene.nodes[0].type).toBe('Node2D');
    expect(scene.nodes[0].parent).toBeUndefined();

    // Player with script
    expect(scene.nodes[1].name).toBe('Player');
    expect(scene.nodes[1].script).toBe('1_abc');
    expect(scene.nodes[1].parent).toBe('.');

    // Nested node
    expect(scene.nodes[2].name).toBe('CollisionShape');
    expect(scene.nodes[2].parent).toBe('Player');
  });

  it('parses instanced scenes', () => {
    const content = fs.readFileSync(path.join(FIXTURES, 'scenes/main.tscn'), 'utf-8');
    const scene = parseTscn(content);
    const hudInstance = scene.nodes.find(n => n.name === 'HUDInstance');
    expect(hudInstance?.instance).toBe('2_def');
  });

  it('parses signal connections', () => {
    const content = fs.readFileSync(path.join(FIXTURES, 'scenes/main.tscn'), 'utf-8');
    const scene = parseTscn(content);
    expect(scene.connections).toHaveLength(2);
    expect(scene.connections[0]).toEqual({
      signal: 'body_entered',
      from: 'Player',
      to: '.',
      method: '_on_player_body_entered',
      flags: undefined,
      unbinds: undefined,
      binds: undefined,
    });
  });

  it('getNodePath returns correct paths', () => {
    const content = fs.readFileSync(path.join(FIXTURES, 'scenes/main.tscn'), 'utf-8');
    const scene = parseTscn(content);
    expect(getNodePath(scene.nodes[0])).toBe('.');                    // root
    expect(getNodePath(scene.nodes[1])).toBe('Player');               // child of root
    expect(getNodePath(scene.nodes[2])).toBe('Player/CollisionShape'); // nested
  });

  it('getAllNodePaths builds complete path set', () => {
    const content = fs.readFileSync(path.join(FIXTURES, 'scenes/main.tscn'), 'utf-8');
    const scene = parseTscn(content);
    const paths = getAllNodePaths(scene.nodes);
    expect(paths.has('.')).toBe(true);
    expect(paths.has('Player')).toBe(true);
    expect(paths.has('Player/CollisionShape')).toBe(true);
    expect(paths.has('Player/Sprite')).toBe(true);
    expect(paths.has('HUD')).toBe(true);
  });
});

describe('gd-scanner', () => {
  it('extracts class info', () => {
    const content = fs.readFileSync(path.join(FIXTURES, 'scripts/player.gd'), 'utf-8');
    const info = scanGdScript(content);
    expect(info.className).toBe('Player');
    expect(info.extends).toBe('CharacterBody2D');
  });

  it('extracts signals', () => {
    const content = fs.readFileSync(path.join(FIXTURES, 'scripts/player.gd'), 'utf-8');
    const info = scanGdScript(content);
    expect(info.signals).toContain('died()');
    expect(info.signals).toContain('health_changed(new_health: int)');
  });

  it('extracts exports', () => {
    const content = fs.readFileSync(path.join(FIXTURES, 'scripts/player.gd'), 'utf-8');
    const info = scanGdScript(content);
    expect(info.exports.find(e => e.name === 'speed')).toEqual({
      name: 'speed', type: 'float', annotation: '@export',
    });
    expect(info.exports.find(e => e.name === 'max_health')?.type).toBe('int');
  });

  it('extracts methods', () => {
    const content = fs.readFileSync(path.join(FIXTURES, 'scripts/player.gd'), 'utf-8');
    const info = scanGdScript(content);
    expect(info.methods.map(m => m.name)).toContain('_ready');
    expect(info.methods.map(m => m.name)).toContain('take_damage');
    const heal = info.methods.find(m => m.name === 'heal');
    expect(heal?.returnType).toBe('void');
  });

  it('formats compact summary', () => {
    const content = fs.readFileSync(path.join(FIXTURES, 'scripts/player.gd'), 'utf-8');
    const info = scanGdScript(content);
    const summary = formatGdSummary(info);
    expect(summary).toContain('Player extends CharacterBody2D');
    expect(summary).toContain('exports:');
    expect(summary).toContain('signals:');
    expect(summary).toContain('methods:');
  });
});

describe('validate', () => {
  it('catches $path without @onready', () => {
    const errors = validateFile(path.join(FIXTURES, 'scripts/player.gd'));
    const onreadyErr = errors.find(e => e.rule === 'get-node-without-onready');
    expect(onreadyErr).toBeDefined();
    expect(onreadyErr?.severity).toBe('error');
  });

  it('catches untyped parameters', () => {
    const errors = validateFile(path.join(FIXTURES, 'scripts/player.gd'));
    const untypedErr = errors.find(e => e.rule === 'untyped-param');
    expect(untypedErr).toBeDefined();
    expect(untypedErr?.severity).toBe('warning');
  });

  it('passes valid .tscn files', () => {
    const errors = validateFile(path.join(FIXTURES, 'scenes/ui/hud.tscn'));
    const realErrors = errors.filter(e => e.severity === 'error');
    expect(realErrors).toHaveLength(0);
  });

  it('catches broken ext_resource references in .tscn', () => {
    const broken = `[gd_scene format=3]
[ext_resource type="Script" path="res://nope.gd" id="1_ok"]
[node name="Root" type="Node2D"]
script = ExtResource("999_bad")`;

    // Write temp file, validate, clean up
    const tmpPath = path.join(FIXTURES, '_tmp_broken.tscn');
    fs.writeFileSync(tmpPath, broken);
    try {
      const errors = validateFile(tmpPath);
      expect(errors.find(e => e.rule === 'dangling-ext-ref')).toBeDefined();
      expect(errors.find(e => e.rule === 'invalid-script-ref')).toBeDefined();
    } finally {
      fs.unlinkSync(tmpPath);
    }
  });
});
