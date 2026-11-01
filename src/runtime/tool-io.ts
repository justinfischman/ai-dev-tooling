import { isObject, readPath, writePath, type JsonObject, type JsonValue } from './json.js';
import type { ToolIoField, ToolNames } from './types.js';

const WHOLE = '$';

const read = (native: JsonValue, path: string): JsonValue | undefined => path === WHOLE ? native : readPath(native, path);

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
    return this.fields(id, 'result') !== undefined;
  }

  /**
   * Rebuilds the native result from a hook's canonical one: a copy of the original native result with each given field
   * written at its native paths. Every listed path that exists in the original is written (so redundant copies stay
   * consistent); the first is written even when absent. Throws a message when the canonical value is not usable.
   */
  nativeResult(id: string, canonical: JsonValue, original: JsonValue | undefined): JsonValue {
    const fields = this.fields(id, 'result');
    if (fields === undefined) throw new Error(`tool ${id} has no result mapping`);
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
        if (index > 0 && readPath(target, path) === undefined) return;
        if (!isObject(target) && !Array.isArray(target)) throw new Error(`cannot write ${path} into the native ${id} result`);
        writePath(target as JsonObject, path, value);
      });
    }
    return target;
  }

  /**
   * The field mapping of a tool: its own `tools.io` entry, or, for `mcp.<server>.<operation>`, the client's generic MCP mapping
   * applied to the fields that operation declares (a declared field the client does not map is left out).
   */
  private fields(id: string | undefined, side: 'input' | 'result'): Record<string, ToolIoField> | undefined {
    if (id === undefined || this.tools === undefined) return undefined;
    const own = this.tools.io?.[id]?.[side];
    if (own !== undefined) return own;
    const mapped = id.startsWith('mcp.') ? this.tools.mcpIo?.[side] : undefined;
    const declared = mapped === undefined ? undefined : this.tools.mcpTools?.[id.slice('mcp.'.length)]?.[side];
    if (mapped === undefined || declared === undefined) return undefined;
    const fields: Record<string, ToolIoField> = {};
    for (const [name, field] of Object.entries(declared)) if (Object.hasOwn(mapped, name)) fields[name] = { paths: mapped[name], required: field.optional !== true };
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
