import { resultOmitPaths } from '../runtime/json.js';
import type { DataMap, DefinedToolProfile, ToolIoProfile, ToolOperationProfile, ToolsProfile } from '../types.js';
import { readFileSync } from 'node:fs';
import { dataMap, yamlMap } from './validation.js';
import { parseTool } from './capabilities.js';
import { type ToolDescriptor, type ToolId, type ToolFields, type ToolIoTable, type ToolNameTable, type ToolDescriptorSet } from '../definitions/tools.js';
import { ioOf, operationOf, ToolRegistry } from './tool-registry.js';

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
      for (const key of Object.keys(entry)) if (!['description', 'input', 'result'].includes(key)) throw new Error(`tools.${id}: unknown field ${key}`);
      const input = entry.input === undefined ? undefined : parseToolFields(entry.input, `tools.${id}.input`);
      const result = entry.result === undefined ? undefined : parseToolFields(entry.result, `tools.${id}.result`);
      this.byId.set(id, { id: id as ToolId, description: entry.description, ...input ? { input } : {}, ...result ? { result } : {} });
    }
  }
  ids(): string[] { return [...this.byId.keys()]; }
  describe(id: string): string { return this.byId.get(id)?.description ?? ''; }
  has(id: string): boolean { return this.byId.has(id); }
  /** The canonical fields of a tool's input or result; undefined while the tool is opaque. */
  fields(id: string, side: 'input' | 'result'): ToolFields | undefined { return this.byId.get(id)?.[side]; }
}

/** Validates a `{field: {type, description, optional?}}` map, as in `tools.yaml`, an MCP definition's `tools` or a profile's `tools.defined`. */
export function parseToolFields(value: unknown, context: string): ToolFields {
  const result: ToolFields = {};
  for (const [name, raw] of Object.entries(dataMap(value, context))) {
    const field = dataMap(raw, `${context}.${name}`);
    for (const key of Object.keys(field)) if (!['type', 'description', 'optional'].includes(key)) throw new Error(`${context}.${name}: unknown field ${key}`);
    if (field.type !== 'string' && field.type !== 'integer' && field.type !== 'boolean') throw new Error(`${context}.${name}.type: expected string, integer or boolean`);
    if (typeof field.description !== 'string' || !field.description) throw new Error(`${context}.${name}.description: required`);
    if (field.optional !== undefined && field.optional !== true) throw new Error(`${context}.${name}.optional: expected true`);
    result[name] = { type: field.type, description: field.description, ...field.optional ? { optional: true } : {} };
  }
  if (!Object.keys(result).length) throw new Error(`${context}: declare at least one field`);
  return result;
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

function ioSide(value: unknown, known: ToolFields | 'any' | undefined, context: string): Record<string, string[]> {
  if (known === undefined) throw new Error(`${context}: the catalog declares no canonical fields for this tool`);
  const side: Record<string, string[]> = {};
  for (const [name, raw] of Object.entries(dataMap(value, context))) {
    if (known !== 'any' && !Object.hasOwn(known, name)) throw new Error(`${context}.${name}: not a canonical field (known: ${Object.keys(known).join(', ')})`);
    const paths = typeof raw === 'string' ? [raw] : raw;
    if (!Array.isArray(paths) || !paths.length || paths.some(path => typeof path !== 'string' || !path)) throw new Error(`${context}.${name}: expected a native path or a non-empty list of paths`);
    side[name] = paths as string[];
  }
  if (known !== 'any') for (const [name, field] of Object.entries(known)) {
    if (field.optional !== true && !Object.hasOwn(side, name)) throw new Error(`${context}.${name}: required canonical field is not mapped`);
  }
  return side;
}

function omitPolicy(raw: DataMap, label: string): { resultOmit?: string[] } {
  const paths = raw.result === undefined ? [] : Object.values(dataMap(raw.result, `${label}.result`)).flatMap(value => typeof value === 'string' ? [value] : Array.isArray(value) ? value.filter((entry): entry is string => typeof entry === 'string') : []);
  const resultOmit = resultOmitPaths(raw.resultOmit, paths, `${label}.resultOmit`);
  return resultOmit ? { resultOmit } : {};
}

function unmappedSides(value: unknown, context: string): ('input' | 'result')[] {
  if (!Array.isArray(value) || !value.length || value.some(side => side !== 'input' && side !== 'result')) throw new Error(`${context}: expected a list of input and/or result`);
  return [...new Set(value as ('input' | 'result')[])];
}

function ioProfile(value: unknown, canonical: CanonicalTools, operations: ToolsProfile['operations']): Record<string, ToolIoProfile> {
  const io: Record<string, ToolIoProfile> = {};
  for (const [id, raw] of Object.entries(dataMap(value, 'tools.io'))) {
    const context = `tools.io.${id}`;
    if (!canonical.has(id)) throw new Error(`${context}: not a canonical tool id (known: ${canonical.ids().join(', ')})`);
    if (operations[id]?.native === undefined) throw new Error(`${context}: the tool has no native names in this profile`);
    const entry = dataMap(raw, context);
    for (const key of Object.keys(entry)) if (!['input', 'result', 'unmapped', 'resultOmit'].includes(key)) throw new Error(`${context}: unknown field ${key}`);
    const unmapped = entry.unmapped === undefined ? undefined : unmappedSides(entry.unmapped, `${context}.unmapped`);
    for (const side of unmapped ?? []) if (entry[side] !== undefined) throw new Error(`${context}: ${side} is both mapped and listed as unmapped`);
    io[id] = {
      ...unmapped ? { unmapped } : {},
      ...entry.input === undefined ? {} : { input: ioSide(entry.input, canonical.fields(id, 'input'), `${context}.input`) },
      ...entry.result === undefined ? {} : { result: ioSide(entry.result, canonical.fields(id, 'result'), `${context}.result`) },
      ...omitPolicy(entry, context),
    };
  }
  return io;
}

/** A profile's client-provided tools: ids outside the catalog, each with its own canonical fields and the native paths of them. */
function definedTools(value: unknown, canonical: CanonicalTools): Record<string, DefinedToolProfile> {
  const defined: Record<string, DefinedToolProfile> = {};
  for (const [id, raw] of Object.entries(dataMap(value, 'tools.defined'))) {
    const context = `tools.defined.${id}`;
    if (!ID.test(id)) throw new Error(`${context}: invalid tool id`);
    if (canonical.has(id)) throw new Error(`${context}: already a catalog tool; map it under tools.operations instead`);
    const entry = dataMap(raw, context);
    for (const key of Object.keys(entry)) if (!['description', 'native', 'contexts', 'input', 'result', 'io'].includes(key)) throw new Error(`${context}: unknown field ${key}`);
    if (typeof entry.description !== 'string' || !entry.description) throw new Error(`${context}.description: required`);
    if (entry.native === undefined) throw new Error(`${context}.native: required`);
    const { description, input: inputRaw, result: resultRaw, io: ioRaw, ...names } = entry;
    const input = inputRaw === undefined ? undefined : parseToolFields(inputRaw, `${context}.input`);
    const result = resultRaw === undefined ? undefined : parseToolFields(resultRaw, `${context}.result`);
    let io: ToolIoProfile | undefined;
    if (ioRaw !== undefined) {
      const sides = dataMap(ioRaw, `${context}.io`);
      for (const key of Object.keys(sides)) if (!['input', 'result', 'resultOmit'].includes(key)) throw new Error(`${context}.io: unknown field ${key}`);
      io = {
        ...sides.input === undefined ? {} : { input: ioSide(sides.input, input, `${context}.io.input`) },
        ...sides.result === undefined ? {} : { result: ioSide(sides.result, result, `${context}.io.result`) },
        ...omitPolicy(sides, `${context}.io`),
      };
    }
    defined[id] = { description, ...operation(names, context), ...input ? { input } : {}, ...result ? { result } : {}, ...io ? { io } : {} };
  }
  return defined;
}

/** The generic MCP field mapping: canonical field names are the ones MCP definitions declare, so any name is accepted here and checked when a definition's tool is planned. */
function mcpIo(value: unknown): ToolIoProfile & { inputRoot?: string[] } {
  const raw = dataMap(value, 'tools.mcp.io');
  const inputRoot = raw.inputRoot === undefined ? undefined : nativeNames(raw.inputRoot, 'tools.mcp.io.inputRoot');
  for (const key of Object.keys(raw)) if (!['inputRoot', 'input', 'result', 'resultOmit'].includes(key)) throw new Error(`tools.mcp.io: unknown field ${key}`);
  return {
    ...inputRoot ? { inputRoot } : {},
    ...raw.input === undefined ? {} : { input: ioSide(raw.input, 'any', 'tools.mcp.io.input') },
    ...raw.result === undefined ? {} : { result: ioSide(raw.result, 'any', 'tools.mcp.io.result') },
    ...omitPolicy(raw, 'tools.mcp.io'),
  };
}

/** Validates a profile's `tools` block against the canonical catalog; every operation key must be a canonical id (never an alias). */
export function parseToolsProfile(value: unknown, canonical: CanonicalTools): ToolsProfile {
  const raw = dataMap(value, 'tools');
  for (const key of Object.keys(raw)) if (!['operations', 'mcp', 'io', 'defined'].includes(key)) throw new Error(`tools: unknown field ${key}`);
  const operations: ToolsProfile['operations'] = {};
  for (const [id, entry] of Object.entries(dataMap(raw.operations, 'tools.operations'))) {
    if (!canonical.has(id)) throw new Error(`tools.operations.${id}: not a canonical tool id (known: ${canonical.ids().join(', ')})`);
    operations[id] = operation(entry, `tools.operations.${id}`);
  }
  const io = raw.io === undefined ? undefined : ioProfile(raw.io, canonical, operations);
  const defined = raw.defined === undefined ? undefined : definedTools(raw.defined, canonical);
  const mcp = dataMap(raw.mcp, 'tools.mcp');
  for (const key of Object.keys(mcp)) if (!['native', 'overrides', 'io'].includes(key)) throw new Error(`tools.mcp: unknown field ${key}`);
  if (typeof mcp.native !== 'string' || !mcp.native.includes('{server}') || !mcp.native.includes('{operation}')) throw new Error('tools.mcp.native: expected a template using {server} and {operation}');
  const overrides = mcp.overrides === undefined ? undefined : Object.fromEntries(Object.entries(dataMap(mcp.overrides, 'tools.mcp.overrides')).map(([key, entry]) => {
    if (!/^[a-z0-9][a-z0-9-]*\.[^\s.][^\s]*$/.test(key)) throw new Error(`tools.mcp.overrides.${key}: expected <server>.<operation>`);
    return [key, operation(entry, `tools.mcp.overrides.${key}`)];
  }));
  return { operations, ...io ? { io } : {}, ...defined ? { defined } : {}, mcp: { native: mcp.native, ...overrides ? { overrides } : {}, ...mcp.io === undefined ? {} : { io: mcpIo(mcp.io) } } };
}

/**
 * Resolves a tool selector through one profile's `tools` block. The result is the view templates read:
 * the parsed tool fields, its canonical `id`, and `native.<context>` lists. A tool the client cannot express has no `native`.
 * Catalog tools and the tools this profile defines resolve alike; the registry supplies descriptions and fields.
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
   * The native-to-canonical table the hook runner uses. A native name maps to the one id that lists it, or, when several
   * list it, to the id that has it first; a name no single id owns (for example one native tool serving `write` and `edit`)
   * is left out, so that tool arrives as opaque rather than as a guess. `mcp` is the profile's MCP name template; `mcpIo`
   * and `mcpTools` (the closure's MCP descriptors in `registry`) let the runner translate MCP tools that declare fields.
   */
  nativeNames(registry: ToolDescriptorSet = this.registry): ToolNameTable {
    const entries = this.entries();
    const listed = new Map<string, string[]>();
    for (const [id, entry] of entries) for (const name of entry.native ?? []) listed.set(name, [...listed.get(name) ?? [], id]);
    const names: Record<string, string> = {};
    for (const [name, ids] of listed) {
      const owners = ids.length === 1 ? ids : ids.filter(id => operationOf(this.profile, id)?.native?.[0] === name);
      if (owners.length === 1) names[name] = owners[0];
    }
    const mcpTools = registry.mcpDescriptors();
    const mcpIo = this.profile.mcp.io;
    const translatesMcp = mcpIo !== undefined && Object.keys(mcpTools).length > 0;
    return { names, mcp: this.profile.mcp.native, io: this.ioTable(), ...translatesMcp ? { mcpIo: { ...mcpIo.inputRoot ? { inputRoot: mcpIo.inputRoot } : {}, ...mcpIo.input ? { input: mcpIo.input } : {}, ...mcpIo.result ? { result: mcpIo.result } : {}, ...mcpIo.resultOmit ? { resultOmit: mcpIo.resultOmit } : {} }, mcpTools } : {} };
  }

  /** Whether the profile maps a tool's result fields, so a rewritten canonical result can be rebuilt natively. MCP tools need `tools.mcp.io` and a declared result field it maps. */
  rewritesResult(selector: string, registry: ToolDescriptorSet = this.registry): boolean {
    const tool = parseTool(selector);
    if (tool.type === 'client') {
      const mapped = ioOf(this.profile, tool.operation)?.result;
      const declared = this.registry.fields(tool.operation, 'result');
      return mapped !== undefined && declared !== undefined && Object.keys(mapped).length > 0 && Object.entries(declared).every(([field, shape]) => shape.optional === true || Object.hasOwn(mapped, field));
    }
    const mapped = this.profile.mcp.io?.result;
    const declared = registry.mcpFields(tool.server!, tool.operation, 'result');
    return mapped !== undefined && declared !== undefined && Object.keys(declared).some(field => Object.hasOwn(mapped, field)) && Object.entries(declared).every(([field, shape]) => shape.optional === true || Object.hasOwn(mapped, field));
  }

  private entries(): [string, ToolOperationProfile][] { return [...Object.entries(this.profile.operations), ...Object.entries(this.profile.defined ?? {})]; }

  private ioTable(): ToolIoTable {
    const table: ToolIoTable = {};
    const ids = new Set([...Object.keys(this.profile.io ?? {}), ...Object.entries(this.profile.defined ?? {}).filter(([, tool]) => tool.io !== undefined).map(([id]) => id)]);
    for (const id of ids) {
      const entry = ioOf(this.profile, id)!;
      const side = (name: 'input' | 'result'): ToolIoTable[string]['input'] => {
        const mapped = entry[name];
        if (mapped === undefined) return undefined;
        const known = this.registry.fields(id, name) ?? {};
        return Object.fromEntries(Object.entries(mapped).map(([field, paths]) => [field, { paths, required: known[field]?.optional !== true }]));
      };
      const input = side('input');
      const result = side('result');
      table[id] = { ...input ? { input } : {}, ...result ? { result } : {}, ...entry.resultOmit ? { resultOmit: entry.resultOmit } : {} };
    }
    return table;
  }

  /** The note recorded for a selector the client cannot express, or undefined when it maps. */
  unmappedNote(selector: string): string | undefined {
    return this.resolve(selector).native === undefined ? `${selector}: no native equivalent; remains an operation requirement.` : undefined;
  }
}
