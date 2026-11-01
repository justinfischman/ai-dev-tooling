import { omitResultPaths } from './json.js';
import { isObject, readPath, writePath, type JsonObject, type JsonValue } from './json.js';
import type { ToolIoField, ToolNames } from './types.js';

const WHOLE = '$';

/** A single array wildcard joins string leaves; other content remains native. */
function wildcard(path: string): { root: string; leaf: string } | undefined {
  const normalized = path.replaceAll('[*]', '.*');
  const match = /^(.*?)\.\*\.(.+)$/.exec(normalized);
  if (!match || match[1].includes('*') || match[2].includes('*')) return undefined;
  return { root: match[1], leaf: match[2] };
}

function read(native: JsonValue, path: string): JsonValue | undefined {
  if (path === WHOLE) return native;
  const parts = wildcard(path);
  if (!parts) return readPath(native, path);
  const items = readPath(native, parts.root);
  if (!Array.isArray(items)) return undefined;
  const values = items.map(item => readPath(item, parts.leaf)).filter((value): value is string => typeof value === 'string');
  return values.length ? values.join('\n') : undefined;
}

function write(native: JsonObject, path: string, value: JsonValue): void {
  const parts = wildcard(path);
  if (!parts) { writePath(native, path, value); return; }
  if (typeof value !== 'string') throw new Error(`joined field ${path} must be a string`);
  const items = readPath(native, parts.root);
  if (!Array.isArray(items)) throw new Error(`joined field ${path} needs its original array`);
  let replaced = false;
  const updated = items.filter(item => {
    if (typeof readPath(item, parts.leaf) !== 'string') return true;
    if (replaced) return false;
    if (!isObject(item)) throw new Error(`joined field ${path} needs object items`);
    writePath(item, parts.leaf, value);
    replaced = true;
    return true;
  });
  if (!replaced) throw new Error(`joined field ${path} needs an original string block`);
  writePath(native, parts.root, updated);
}

/**
 * Translates between a client's native tool input and result values and the canonical fields of the tool catalog,
 * driven only by the `tools.io` data in `hook.json`. A tool without a mapping is opaque: nothing is translated.
 */
export class ToolTranslator {
  constructor(private readonly tools?: ToolNames) {}

  /** The canonical input of a tool call, or undefined when the tool is opaque or a required field is missing. */
  input(id: string | undefined, native: JsonValue | undefined): JsonObject | undefined {
    return this.canonical(this.fields(id, 'input'), native);
  }

  /** The canonical result of a tool call, or undefined when the tool is opaque or a required field is missing. */
  result(id: string | undefined, native: JsonValue | undefined): JsonObject | undefined {
    return this.canonical(this.fields(id, 'result'), native);
  }

  /** True when a hook's canonical result for this tool can be turned back into the client's native result. */
  canRewrite(id: string | undefined): boolean {
    const fields = this.fields(id, 'result');
    return fields !== undefined && Object.values(fields).every(field => !field.required || field.paths.length > 0);
  }

  /**
   * Rebuilds the native result from a hook's canonical one: a copy of the original native result with each given field
   * written at its native paths. Every listed path that exists in the original is written (so redundant copies stay
   * consistent); the first is written even when absent. Throws a message when the canonical value is not usable.
   */
  nativeResult(id: string, canonical: JsonValue, original: JsonValue | undefined): JsonValue {
    const fields = this.fields(id, 'result');
    if (fields === undefined || !this.canRewrite(id)) throw new Error(`tool ${id} has no complete result mapping`);
    if (!isObject(canonical)) throw new Error(`updatedOutput for ${id} must be an object with ${Object.keys(fields).join(', ')}`);
    for (const key of Object.keys(canonical)) if (!Object.hasOwn(fields, key)) throw new Error(`updatedOutput.${key}: not a ${id} result field (known: ${Object.keys(fields).join(', ')})`);
    let target: JsonValue = original === undefined ? {} : structuredClone(original);
    for (const [name, field] of Object.entries(fields)) {
      const value = canonical[name];
      if (value === undefined) {
        if (field.required && original === undefined) throw new Error(`updatedOutput.${name} is required for ${id}`);
        continue;
      }
      field.paths.forEach((path, index) => {
        if (path === WHOLE) { target = value; return; }
        if (index > 0 && read(target, path) === undefined) return;
        if (!isObject(target) && !Array.isArray(target)) throw new Error(`cannot write ${path} into the native ${id} result`);
        write(target as JsonObject, path, value);
      });
    }
    const omitted = this.tools?.io?.[id]?.resultOmit ?? (id.startsWith('mcp.') ? this.tools?.mcpIo?.resultOmit : undefined);
    if (Object.keys(canonical).length && omitted) omitResultPaths(target, omitted);
    return target;
  }

  /**
   * The field mapping of a tool: its own `tools.io` entry, or, for `mcp.<server>.<operation>`, the client's generic MCP mapping
   * applied to the fields that operation declares. Optional unmapped fields are omitted; required ones keep the side opaque.
   */
  private fields(id: string | undefined, side: 'input' | 'result'): Record<string, ToolIoField> | undefined {
    if (id === undefined || this.tools === undefined) return undefined;
    const own = this.tools.io?.[id]?.[side];
    if (own !== undefined) return own;
    if (!id.startsWith('mcp.')) return undefined;
    const mapped = this.tools.mcpIo?.[side];
    const roots = side === 'input' ? this.tools.mcpIo?.inputRoot : undefined;
    const declared = this.tools.mcpTools?.[id.slice('mcp.'.length)]?.[side];
    if ((mapped === undefined && roots === undefined) || declared === undefined) return undefined;
    const fields: Record<string, ToolIoField> = {};
    for (const [name, field] of Object.entries(declared)) {
      const paths = mapped?.[name] ?? roots?.map(root => root === WHOLE ? name : `${root}.${name}`);
      if (paths !== undefined || field.optional !== true) fields[name] = { paths: paths ?? [], required: field.optional !== true };
    }
    return Object.keys(fields).length ? fields : undefined;
  }

  private canonical(fields: Record<string, ToolIoField> | undefined, native: JsonValue | undefined): JsonObject | undefined {
    if (fields === undefined || native === undefined) return undefined;
    const out: JsonObject = {};
    for (const [name, field] of Object.entries(fields)) {
      const value = field.paths.map(path => read(native, path)).find(entry => entry !== undefined);
      if (value !== undefined) out[name] = value;
      else if (field.required) return undefined;
    }
    return out;
  }
}
