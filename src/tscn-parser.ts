/**
 * Parser for Godot .tscn (text scene) and .tres (text resource) files.
 *
 * Handles: gd_scene/gd_resource headers, ext_resource, sub_resource,
 * node declarations, node properties, and signal connections.
 */

export interface SceneHeader {
  type: "gd_scene" | "gd_resource";
  loadSteps?: number;
  format: number;
  uid?: string;
}

export interface ExtResource {
  type: string;
  uid?: string;
  path: string;
  id: string;
}

export interface SubResource {
  type: string;
  id: string;
  properties: Record<string, string>;
}

export interface SceneNode {
  name: string;
  type?: string;        // absent if node is an instanced scene
  parent?: string;       // absent for root node
  instance?: string;     // ext_resource ID if instanced scene
  script?: string;       // ext_resource ID if has attached script
  uniqueName?: boolean;
  groups?: string[];
  properties: Record<string, string>;
  index?: number;
}

export interface SignalConnection {
  signal: string;
  from: string;
  to: string;
  method: string;
  flags?: number;
  unbinds?: number;
  binds?: string;
}

export interface ParsedScene {
  header: SceneHeader;
  extResources: ExtResource[];
  subResources: SubResource[];
  nodes: SceneNode[];
  connections: SignalConnection[];
}

// Matches [tag key=value key=value ...] lines
const TAG_RE = /^\[(\w+)([^\]]*)\]/;
// Matches key="value" or key=value pairs inside tag brackets
const ATTR_RE = /(\w+)\s*=\s*("(?:[^"\\]|\\.)*"|[^\s\]]+)/g;

function parseAttributes(raw: string): Record<string, string> {
  const attrs: Record<string, string> = {};
  let m: RegExpExecArray | null;
  while ((m = ATTR_RE.exec(raw)) !== null) {
    let val = m[2];
    if (val.startsWith('"') && val.endsWith('"')) {
      val = val.slice(1, -1).replace(/\\"/g, '"');
    }
    attrs[m[1]] = val;
  }
  return attrs;
}

/**
 * Parse a property value that may span multiple lines (dictionaries, arrays).
 * Returns the complete value string and the line index after the value.
 */
function readPropertyValue(lines: string[], startLine: number, startValue: string): [string, number] {
  let value = startValue;
  let depth = 0;

  // Count open/close braces and brackets in the initial value
  for (const ch of startValue) {
    if (ch === '{' || ch === '[') depth++;
    if (ch === '}' || ch === ']') depth--;
  }

  let i = startLine + 1;
  while (depth > 0 && i < lines.length) {
    const line = lines[i];
    // Stop if we hit a new section tag
    if (TAG_RE.test(line)) break;
    value += '\n' + line;
    for (const ch of line) {
      if (ch === '{' || ch === '[') depth++;
      if (ch === '}' || ch === ']') depth--;
    }
    i++;
  }
  return [value, i - 1];
}

export function parseTscn(content: string): ParsedScene {
  const lines = content.split(/\r?\n/);
  const result: ParsedScene = {
    header: { type: "gd_scene", format: 3 },
    extResources: [],
    subResources: [],
    nodes: [],
    connections: [],
  };

  let currentSubResource: SubResource | null = null;
  let currentNode: SceneNode | null = null;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const trimmed = line.trim();
    if (trimmed === '' || trimmed.startsWith(';')) continue;

    const tagMatch = trimmed.match(TAG_RE);
    if (tagMatch) {
      // Flush previous section
      if (currentSubResource) {
        result.subResources.push(currentSubResource);
        currentSubResource = null;
      }
      if (currentNode) {
        result.nodes.push(currentNode);
        currentNode = null;
      }

      const tagName = tagMatch[1];
      const attrs = parseAttributes(tagMatch[2]);

      switch (tagName) {
        case 'gd_scene':
        case 'gd_resource': {
          result.header = {
            type: tagName as SceneHeader['type'],
            format: parseInt(attrs.format ?? '3', 10),
            loadSteps: attrs.load_steps ? parseInt(attrs.load_steps, 10) : undefined,
            uid: attrs.uid,
          };
          break;
        }
        case 'ext_resource': {
          result.extResources.push({
            type: attrs.type,
            uid: attrs.uid,
            path: attrs.path,
            id: attrs.id,
          });
          break;
        }
        case 'sub_resource': {
          currentSubResource = {
            type: attrs.type,
            id: attrs.id,
            properties: {},
          };
          break;
        }
        case 'node': {
          currentNode = {
            name: attrs.name,
            type: attrs.type,
            parent: attrs.parent,
            uniqueName: false,
            properties: {},
          };
          // Instance reference
          if (attrs.instance) {
            const instMatch = attrs.instance.match(/ExtResource\("([^"]+)"\)/);
            if (instMatch) currentNode.instance = instMatch[1];
          }
          if (attrs.index !== undefined) {
            currentNode.index = parseInt(attrs.index, 10);
          }
          if (attrs.groups) {
            // groups=["group1", "group2"]
            const groupMatch = attrs.groups.match(/"([^"]+)"/g);
            if (groupMatch) {
              currentNode.groups = groupMatch.map(g => g.slice(1, -1));
            }
          }
          break;
        }
        case 'connection': {
          result.connections.push({
            signal: attrs.signal,
            from: attrs.from,
            to: attrs.to,
            method: attrs.method,
            flags: attrs.flags ? parseInt(attrs.flags, 10) : undefined,
            unbinds: attrs.unbinds ? parseInt(attrs.unbinds, 10) : undefined,
            binds: attrs.binds,
          });
          break;
        }
        // Ignore unknown tags
      }
      continue;
    }

    // Property line: key = value
    const propMatch = trimmed.match(/^([a-zA-Z_][\w/]*)\s*=\s*(.*)/);
    if (propMatch) {
      const key = propMatch[1];
      let [value, endLine] = readPropertyValue(lines, i, propMatch[2]);
      i = endLine;

      // Handle special properties on nodes
      if (currentNode) {
        if (key === 'script') {
          const scriptMatch = value.match(/ExtResource\("([^"]+)"\)/);
          if (scriptMatch) currentNode.script = scriptMatch[1];
        } else if (key === 'unique_name_in_owner') {
          currentNode.uniqueName = value.trim() === 'true';
        } else {
          currentNode.properties[key] = value;
        }
      } else if (currentSubResource) {
        currentSubResource.properties[key] = value;
      }
    }
  }

  // Flush final section
  if (currentSubResource) result.subResources.push(currentSubResource);
  if (currentNode) result.nodes.push(currentNode);

  return result;
}

/**
 * Get the full node path for a node in the parsed scene.
 * Root node (no parent) returns ".".
 * Other nodes return "parent/name" or just "name" if parent is ".".
 */
export function getNodePath(node: SceneNode): string {
  if (!node.parent) return '.';
  if (node.parent === '.') return node.name;
  return `${node.parent}/${node.name}`;
}

/**
 * Build a set of all valid node paths in the scene.
 */
export function getAllNodePaths(nodes: SceneNode[]): Set<string> {
  const paths = new Set<string>();
  for (const node of nodes) {
    paths.add(getNodePath(node));
  }
  return paths;
}
