import type { DataMap, ToolOperationProfile, ToolsProfile } from '../types.js';
import { readFileSync } from 'node:fs';
import { dataMap, yamlMap } from './validation.js';
import { parseTool } from './capabilities.js';
import { isToolId, type ToolDescriptor } from '../definitions/tools.js';

/** The base native context every tool view carries; profiles may add named contexts (for example a permission key). */
export const DEFAULT_CONTEXT = 'default';
const ID = /^[a-z][a-z0-9_]*$/;

export type CanonicalTool = ToolDescriptor;

/** The canonical tool ids (`src/contracts/tools.yaml`): the only list of tools definitions may refer to. */
export class CanonicalTools {
  private readonly byId = new Map<string, CanonicalTool>();
  private readonly byAlias = new Map<string, string>();

  constructor(document: DataMap) {
    if (document.schemaVersion !== 1 || document.kind !== 'tools') throw new Error('Invalid tool catalog');
    for (const [id, raw] of Object.entries(dataMap(document.tools, 'tools'))) {
      if (!ID.test(id) || !isToolId(id)) throw new Error(`tools.${id}: invalid tool id (add it to TOOL_IDS in src/definitions/tools.ts)`);
      const entry = dataMap(raw, `tools.${id}`);
      if (typeof entry.description !== 'string' || !entry.description) throw new Error(`tools.${id}: description is required`);
      const aliases = (entry.aliases ?? []) as string[];
      if (!Array.isArray(aliases) || aliases.some(alias => typeof alias !== 'string' || !ID.test(alias))) throw new Error(`tools.${id}: invalid aliases`);
      this.byId.set(id, { id, description: entry.description, aliases });
    }
    for (const tool of this.byId.values()) {
      for (const alias of tool.aliases) {
        if (this.byId.has(alias) || this.byAlias.has(alias)) throw new Error(`tools.${tool.id}: alias ${alias} is not unique`);
        this.byAlias.set(alias, tool.id);
      }
    }
  }
  ids(): string[] { return [...this.byId.keys()]; }
  describe(id: string): string { return this.byId.get(id)?.description ?? ''; }
  has(id: string): boolean { return this.byId.has(id); }
  /** The canonical id for an id or a deprecated alias; undefined when the catalog has neither. */
  canonicalId(name: string): string | undefined { return this.byId.has(name) ? name : this.byAlias.get(name); }
}

let loaded: CanonicalTools | undefined;
/** The package-owned catalog, read once. Synchronous so a loaded `Harness` can resolve tools without awaiting. */
export function canonicalTools(): CanonicalTools {
  loaded ??= new CanonicalTools(yamlMap(readFileSync(new URL('../contracts/tools.yaml', import.meta.url), 'utf8'), 'tools'));
  return loaded;
}

function nativeNames(value: unknown, context: string): string[] {
  if (!Array.isArray(value) || !value.length || value.some(name => typeof name !== 'string' || !name)) throw new Error(`${context}: expected a non-empty list of native names`);
  return value as string[];
}

function operation(value: unknown, context: string): ToolOperationProfile {
  const raw = dataMap(value, context);
  for (const key of Object.keys(raw)) if (!['native', 'contexts', 'note'].includes(key)) throw new Error(`${context}: unknown field ${key}`);
  const native = raw.native === undefined ? undefined : nativeNames(raw.native, `${context}.native`);
  const contexts = raw.contexts === undefined ? undefined : Object.fromEntries(Object.entries(dataMap(raw.contexts, `${context}.contexts`)).map(([name, names]) => {
    if (!ID.test(name) || name === DEFAULT_CONTEXT) throw new Error(`${context}.contexts.${name}: invalid context name`);
    return [name, nativeNames(names, `${context}.contexts.${name}`)];
  }));
  if (raw.note !== undefined && (typeof raw.note !== 'string' || !raw.note)) throw new Error(`${context}.note: expected text`);
  if (native === undefined && raw.note === undefined && contexts === undefined) throw new Error(`${context}: declare native names, or a note when the client has no equivalent`);
  if (native !== undefined && raw.note !== undefined) throw new Error(`${context}: native names and a note are mutually exclusive`);
  return { ...native ? { native } : {}, ...contexts ? { contexts } : {}, ...raw.note === undefined ? {} : { note: raw.note as string } };
}

/** Validates a profile's `tools` block against the canonical catalog; every operation key must be a canonical id (never an alias). */
export function parseToolsProfile(value: unknown, canonical: CanonicalTools): ToolsProfile {
  const raw = dataMap(value, 'tools');
  for (const key of Object.keys(raw)) if (!['operations', 'mcp'].includes(key)) throw new Error(`tools: unknown field ${key}`);
  const operations: ToolsProfile['operations'] = {};
  for (const [id, entry] of Object.entries(dataMap(raw.operations, 'tools.operations'))) {
    if (!canonical.has(id)) throw new Error(`tools.operations.${id}: not a canonical tool id (known: ${canonical.ids().join(', ')})`);
    operations[id] = operation(entry, `tools.operations.${id}`);
  }
  const mcp = dataMap(raw.mcp, 'tools.mcp');
  for (const key of Object.keys(mcp)) if (!['native', 'overrides'].includes(key)) throw new Error(`tools.mcp: unknown field ${key}`);
  if (typeof mcp.native !== 'string' || !mcp.native.includes('{server}') || !mcp.native.includes('{operation}')) throw new Error('tools.mcp.native: expected a template using {server} and {operation}');
  const overrides = mcp.overrides === undefined ? undefined : Object.fromEntries(Object.entries(dataMap(mcp.overrides, 'tools.mcp.overrides')).map(([key, entry]) => {
    if (!/^[a-z0-9][a-z0-9-]*\.[^\s.][^\s]*$/.test(key)) throw new Error(`tools.mcp.overrides.${key}: expected <server>.<operation>`);
    return [key, operation(entry, `tools.mcp.overrides.${key}`)];
  }));
  return { operations, mcp: { native: mcp.native, ...overrides ? { overrides } : {} } };
}

/**
 * Resolves a tool selector through one profile's `tools` block. The result is the view templates read:
 * the parsed tool fields, its canonical `id`, and `native.<context>` lists. A tool the client cannot express has no `native`.
 */
export class ToolCatalog {
  private readonly contexts: string[];

  constructor(private readonly profile: ToolsProfile, private readonly canonical: CanonicalTools = canonicalTools()) {
    const named = new Set<string>();
    for (const entry of [...Object.values(profile.operations), ...Object.values(profile.mcp.overrides ?? {})]) for (const name of Object.keys(entry.contexts ?? {})) named.add(name);
    this.contexts = [DEFAULT_CONTEXT, ...[...named].sort()];
  }

  /** Throws for an id the catalog does not know or the profile does not map: nothing is guessed. */
  resolve(selector: string): DataMap {
    const tool = parseTool(selector);
    const view: DataMap = { selector, type: tool.type, operation: tool.operation, qualified: tool.qualified, ...tool.server === undefined ? {} : { server: tool.server } };
    let entry: ToolOperationProfile;
    let base: string[] | undefined;
    if (tool.type === 'mcp') {
      entry = this.profile.mcp.overrides?.[tool.qualified] ?? {};
      base = entry.native ?? [this.profile.mcp.native.replaceAll('{server}', tool.server!).replaceAll('{operation}', tool.operation)];
    } else {
      const id = this.canonical.canonicalId(tool.operation);
      if (id === undefined) throw new Error(`Unknown tool ${selector} (known: ${this.canonical.ids().join(', ')})`);
      const mapped = this.profile.operations[id];
      if (mapped === undefined) throw new Error(`Unmapped value: ${selector}`);
      entry = mapped;
      base = entry.native;
      view.id = id;
    }
    return base === undefined ? view : { ...view, native: this.nativeView(entry, base) };
  }

  private nativeView(entry: ToolOperationProfile, base: string[]): Record<string, string[]> {
    const native: Record<string, string[]> = {};
    for (const context of this.contexts) native[context] = context === DEFAULT_CONTEXT ? base : entry.contexts?.[context] ?? base;
    return native;
  }

  /**
   * The `$tools` bound object: every canonical id with its description and, when the client maps it, `native.<context>`.
   * Templates read `$tools.shell.native.default`; an unknown id is an unresolved reference and fails planning.
   * MCP tools are open-ended, so they resolve through `resolve()` rather than appearing here.
   */
  reference(): DataMap {
    return Object.fromEntries(this.canonical.ids().map(id => {
      const entry = this.profile.operations[id];
      const base = entry?.native;
      return [id, { id, description: this.canonical.describe(id), ...base ? { native: this.nativeView(entry!, base) } : {} }];
    }));
  }

  /** The note recorded for a selector the client cannot express, or undefined when it maps. */
  unmappedNote(selector: string): string | undefined {
    return this.resolve(selector).native === undefined ? `${selector}: no native equivalent; remains an operation requirement.` : undefined;
  }
}
