/**
 * Lightweight regex scanner for GDScript files.
 * Extracts: class_name, extends, signals, exports, method signatures.
 * Not a full parser — optimized for speed and index generation.
 */

export interface GdScriptInfo {
  className?: string;
  extends?: string;
  signals: string[];
  exports: ExportInfo[];
  methods: MethodInfo[];
  preloads: string[];         // preload/load paths
  onreadyVars: string[];      // @onready variable names
  isToolScript: boolean;
}

export interface ExportInfo {
  name: string;
  type?: string;
  annotation: string;         // full annotation e.g. "@export_range(0, 100)"
}

export interface MethodInfo {
  name: string;
  params: string;             // raw parameter string
  returnType?: string;
  isStatic: boolean;
}

export function scanGdScript(content: string): GdScriptInfo {
  const lines = content.split(/\r?\n/);
  const info: GdScriptInfo = {
    signals: [],
    exports: [],
    methods: [],
    preloads: [],
    onreadyVars: [],
    isToolScript: false,
  };

  let nextIsExport = false;
  let exportAnnotation = '';

  for (const line of lines) {
    const trimmed = line.trim();

    // Skip comments and empty lines
    if (trimmed === '' || trimmed.startsWith('#')) continue;

    // @tool
    if (trimmed === '@tool') {
      info.isToolScript = true;
      continue;
    }

    // class_name
    const classMatch = trimmed.match(/^class_name\s+(\w+)/);
    if (classMatch) {
      info.className = classMatch[1];
      continue;
    }

    // extends
    const extendsMatch = trimmed.match(/^extends\s+(\w+)/);
    if (extendsMatch) {
      info.extends = extendsMatch[1];
      continue;
    }

    // signal
    const signalMatch = trimmed.match(/^signal\s+(\w+(?:\(.*\))?)/);
    if (signalMatch) {
      info.signals.push(signalMatch[1]);
      continue;
    }

    // @export annotations (may be on the line before the var)
    const exportAnnotationMatch = trimmed.match(/^(@export\w*(?:\(.*\))?)/);
    if (exportAnnotationMatch) {
      // Check if var is on the same line
      const sameLineVar = trimmed.match(/@export\w*(?:\([^)]*\))?\s+var\s+(\w+)\s*(?::\s*(\w+))?/);
      if (sameLineVar) {
        info.exports.push({
          name: sameLineVar[1],
          type: sameLineVar[2],
          annotation: exportAnnotationMatch[1],
        });
      } else {
        nextIsExport = true;
        exportAnnotation = exportAnnotationMatch[1];
      }
      continue;
    }

    // var following an @export on previous line
    if (nextIsExport) {
      const varMatch = trimmed.match(/^var\s+(\w+)\s*(?::\s*(\w+))?/);
      if (varMatch) {
        info.exports.push({
          name: varMatch[1],
          type: varMatch[2],
          annotation: exportAnnotation,
        });
      }
      nextIsExport = false;
      continue;
    }

    // @onready var
    if (trimmed.match(/^@onready\s+var\s+(\w+)/)) {
      const onreadyMatch = trimmed.match(/@onready\s+var\s+(\w+)/);
      if (onreadyMatch) info.onreadyVars.push(onreadyMatch[1]);
      continue;
    }

    // func declarations
    const funcMatch = trimmed.match(/^(static\s+)?func\s+(\w+)\s*\(([^)]*)\)\s*(?:->\s*(\w+))?/);
    if (funcMatch) {
      info.methods.push({
        name: funcMatch[2],
        params: funcMatch[3].trim(),
        returnType: funcMatch[4],
        isStatic: !!funcMatch[1],
      });
      continue;
    }

    // preload / load
    const preloadMatch = trimmed.match(/(?:preload|load)\s*\(\s*"([^"]+)"\s*\)/g);
    if (preloadMatch) {
      for (const m of preloadMatch) {
        const pathMatch = m.match(/"([^"]+)"/);
        if (pathMatch) info.preloads.push(pathMatch[1]);
      }
    }
  }

  return info;
}

/**
 * Format a GdScriptInfo into a compact one-line summary for INDEX.md.
 * Example: "Player extends CharacterBody3D | exports:[speed:float,health:int] | signals:[died,hit] | methods:[_ready,_physics_process]"
 */
export function formatGdSummary(info: GdScriptInfo): string {
  const parts: string[] = [];

  // Class identity
  const identity = info.className ?? '(unnamed)';
  parts.push(info.extends ? `${identity} extends ${info.extends}` : identity);

  // Exports
  if (info.exports.length > 0) {
    const exportStr = info.exports.map(e => e.type ? `${e.name}:${e.type}` : e.name).join(',');
    parts.push(`exports:[${exportStr}]`);
  }

  // Signals
  if (info.signals.length > 0) {
    parts.push(`signals:[${info.signals.join(',')}]`);
  }

  // Methods
  if (info.methods.length > 0) {
    const methodNames = info.methods.map(m => m.name).join(',');
    parts.push(`methods:[${methodNames}]`);
  }

  return parts.join(' | ');
}
