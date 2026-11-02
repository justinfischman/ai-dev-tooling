import type { DataMap, DefinedToolProfile, ToolOperationProfile, ToolsProfile } from '../types.js';
import { readFileSync } from 'node:fs';
import { dataMap, yamlMap } from './validation.js';
import { parseTool } from './capabilities.js';
import { type ToolDescriptor, type ToolId, type ToolNameTable } from '../definitions/tools.js';
import { operationOf, ToolRegistry } from './tool-registry.js';

/** The base native context every tool view carries; profiles may add named contexts (for example a permission key). */
export const DEFAULT_CONTEXT = 'default';
const ID = /^[a-z][a-z0-9_]*$/;

export type CanonicalTool = ToolDescriptor;

/** The canonical tool ids (`src/contracts/tools.yaml`): the only list of tools definitions may refer to. */
export class CanonicalTools {
  private readonly byId = new Map<string, CanonicalTool>();

  constructor(document: DataMap) {
    if (document.schemaVersion !== 1 || document.kind !== 'tools') throw new Error('Invalid tool catalog');
    for (const [id, raw] of Object.entries(dataMap(document.tools, 'tools'))) {
      if (!ID.test(id)) throw new Error(`tools.${id}: invalid tool id`);
      const entry = dataMap(raw, `tools.${id}`);
      if (typeof entry.description !== 'string' || !entry.description) throw new Error(`tools.${id}: description is required`);
      for (const key of Object.keys(entry)) if (key !== 'description') throw new Error(`tools.${id}: unknown field ${key}`);
      this.byId.set(id, { id: id as ToolId, description: entry.description });
    }
  }
  ids(): string[] { return [...this.byId.keys()]; }
  describe(id: string): string { return this.byId.get(id)?.description ?? ''; }
  has(id: string): boolean { return this.byId.has(id); }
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
function definedTools(value: unknown, canonical: CanonicalTools): Record<string, DefinedToolProfile> {
  return Object.fromEntries(Object.entries(dataMap(value, 'tools.defined')).map(([id, raw]) => {
    const label = `tools.defined.${id}`;
    if (!ID.test(id)) throw new Error(`${label}: invalid tool id`);
    if (id === 'mcp' || canonical.has(id)) throw new Error(`${label}: reserved or already a catalog tool; use tools.operations`);
    const entry = dataMap(raw, label);
    for (const key of Object.keys(entry)) if (!['description', 'native', 'contexts'].includes(key)) throw new Error(`${label}.${key}: removed or unknown field; providers own payload schemas`);
    if (typeof entry.description !== 'string' || !entry.description) throw new Error(`${label}.description: required`);
    if (entry.native === undefined) throw new Error(`${label}.native: required`);
    const { description, ...names } = entry;
    return [id, { description, ...operation(names, label) }];
  }));
}

export function parseToolsProfile(value: unknown, canonical: CanonicalTools): ToolsProfile {
  const raw = dataMap(value, 'tools');
  if (raw.io !== undefined) throw new Error('tools.io was removed; pass native payloads to consumer adapters');
  for (const key of Object.keys(raw)) if (!['operations', 'mcp', 'defined'].includes(key)) throw new Error(`tools: unknown field ${key}`);
  const operations: ToolsProfile['operations'] = {};
  for (const [id, entry] of Object.entries(dataMap(raw.operations, 'tools.operations'))) {
    if (!canonical.has(id)) throw new Error(`tools.operations.${id}: not a canonical tool id (known: ${canonical.ids().join(', ')})`);
    operations[id] = operation(entry, `tools.operations.${id}`);
  }
  const defined = raw.defined === undefined ? undefined : definedTools(raw.defined, canonical);
  const mcp = dataMap(raw.mcp, 'tools.mcp');
  if (mcp.io !== undefined) throw new Error('tools.mcp.io was removed; providers own payload schemas');
  for (const key of Object.keys(mcp)) if (!['native', 'overrides'].includes(key)) throw new Error(`tools.mcp: unknown field ${key}`);
  if (typeof mcp.native !== 'string' || !mcp.native.includes('{server}') || !mcp.native.includes('{operation}')) throw new Error('tools.mcp.native: expected a template using {server} and {operation}');
  const overrides = mcp.overrides === undefined ? undefined : Object.fromEntries(Object.entries(dataMap(mcp.overrides, 'tools.mcp.overrides')).map(([key, entry]) => {
    if (!/^[a-z0-9][a-z0-9-]*\.[^\s.][^\s]*$/.test(key)) throw new Error(`tools.mcp.overrides.${key}: expected <server>.<operation>`);
    return [key, operation(entry, `tools.mcp.overrides.${key}`)];
  }));
  return { operations, ...defined ? { defined } : {}, mcp: { native: mcp.native, ...overrides ? { overrides } : {} } };
}

/**
 * Resolves a tool selector through one profile's `tools` block. The result is the view templates read:
 * the parsed tool fields, its canonical `id`, and `native.<context>` lists. A tool the client cannot express has no `native`.
 * Catalog tools and the tools this profile defines resolve alike; the registry supplies identity descriptions.
 */
export class ToolCatalog {
  private readonly contexts: string[];
  readonly registry: ToolRegistry;

  constructor(private readonly profile: ToolsProfile, registry?: ToolRegistry) {
    this.registry = registry ?? ToolRegistry.of([{ name: 'profile', tools: profile }]);
    const named = new Set<string>();
    for (const entry of [...Object.values(profile.operations), ...Object.values(profile.defined ?? {}), ...Object.values(profile.mcp.overrides ?? {})]) for (const name of Object.keys(entry.contexts ?? {})) named.add(name);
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
      const id = tool.operation;
      // A tool another profile defines is known to the registry but unmapped here, so the usual unmapped note applies.
      const mapped = operationOf(this.profile, id);
      if (mapped === undefined) {
        if (this.registry.has(id)) throw new Error(`Unmapped value: ${selector}`);
        throw new Error(`Unknown tool ${selector} (known: ${this.registry.ids().join(', ')})`);
      }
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
   * The `$tools` bound object: every catalog id and the ids this profile defines, with description and, when the client maps it, `native.<context>`.
   * Templates read `$tools.shell.native.default`; an unknown id is an unresolved reference and fails planning.
   * MCP tools are open-ended, so they resolve through `resolve()` rather than appearing here.
   */
  reference(): DataMap {
    return Object.fromEntries(this.registry.ids().map(id => {
      const entry = operationOf(this.profile, id);
      const base = entry?.native;
      return [id, { id, description: this.registry.describe(id), ...base ? { native: this.nativeView(entry!, base) } : {} }];
    }));
  }

  /**
   * The native-to-canonical table behind `tools --reverse`. A native name maps to the one id that lists it, or, when several
   * list it, to the id that has it first; a name no single id owns (for example one native tool serving `write` and `edit`)
   * is left out rather than guessed. Unknown identity does not suppress native payloads.
   */
  nativeNames(): ToolNameTable {
    const entries = this.entries();
    const listed = new Map<string, string[]>();
    for (const [id, entry] of entries) for (const name of entry.native ?? []) listed.set(name, [...listed.get(name) ?? [], id]);
    const names: Record<string, string> = {};
    for (const [name, ids] of listed) {
      const owners = ids.length === 1 ? ids : ids.filter(id => operationOf(this.profile, id)?.native?.[0] === name);
      if (owners.length === 1) names[name] = owners[0];
    }
    return { names, mcp: this.profile.mcp.native };
  }

  private entries(): [string, ToolOperationProfile][] { return [...Object.entries(this.profile.operations), ...Object.entries(this.profile.defined ?? {})]; }

  /** The note recorded for a selector the client cannot express, or undefined when it maps. */
  unmappedNote(selector: string): string | undefined {
    return this.resolve(selector).native === undefined ? `${selector}: no native equivalent; remains an operation requirement.` : undefined;
  }
}
