import { AgenticDevItem } from '../models/agentic-dev-item.js';
import { readFile } from 'node:fs/promises';
import type { Definition } from '../definitions/index.js';
import { KINDS, isRecord, type Data, type DataMap, type EntityId, type Kind, type Resource } from '../types.js';
import { dataMap, digest, entityId, rejectLegacyKind, relativePath, yamlMap } from './validation.js';
import { harnessNames } from './harness-names.js';
import { normalizeDeep } from './actions.js';
import { agentTools, grantedTools, validateCapabilities, validateGrants } from './capabilities.js';

export interface LayoutEntry { path: string; type: 'file' | 'directory'; required: boolean; recursive?: boolean }
export interface PackageLayout { type: 'directory'; entrypoint: string; additionalEntries: boolean; entries: LayoutEntry[] }
/** A field path, or `{ field: 'VIEW' }` when a profile reaches the field through an uppercase metadata view. */
export type NativeField = string | Record<string, string>;
export interface DefinitionContract { schemaVersion: 1; kind: Kind; directory: string; layout: PackageLayout; definition: DataMap; nativeFields: NativeField[]; grantTarget?: boolean }

const documents = new Map<string, Promise<DataMap>>();
function document(name: string): Promise<DataMap> {
  let pending = documents.get(name);
  if (!pending) {
    pending = readFile(new URL(`../contracts/${name}.yaml`, import.meta.url), 'utf8').then(text => yamlMap(text, name));
    documents.set(name, pending);
  }
  return pending;
}

export async function loadContract(kind: Kind): Promise<DefinitionContract> {
  if (!KINDS.includes(kind)) throw new Error(`Unknown definition kind: ${kind}`);
  const raw = await document(kind);
  const layout = dataMap(raw.layout, `${kind}.layout`);
  if (raw.schemaVersion !== 1 || raw.kind !== kind || typeof raw.directory !== 'string' ||
      layout.type !== 'directory' || typeof layout.additionalEntries !== 'boolean' || !Array.isArray(layout.entries)) throw new Error(`Invalid package contract: ${kind}`);
  if (raw.grantTarget !== undefined && typeof raw.grantTarget !== 'boolean') throw new Error(`Invalid package contract: ${kind}`);
  const entrypoint = relativePath(layout.entrypoint);
  const entries: LayoutEntry[] = layout.entries.map(entry => {
    if (!isRecord(entry) || !['file', 'directory'].includes(String(entry.type)) || typeof entry.required !== 'boolean' ||
        (entry.recursive !== undefined && typeof entry.recursive !== 'boolean')) throw new Error(`Invalid layout entry: ${kind}`);
    return { path: relativePath(entry.path), type: entry.type as LayoutEntry['type'], required: entry.required,
      ...(typeof entry.recursive === 'boolean' ? { recursive: entry.recursive } : {}) };
  });
  if (!entries.some(entry => entry.path === entrypoint && entry.type === 'file' && entry.required)) throw new Error(`Missing entrypoint contract: ${kind}`);
  return { schemaVersion: 1, kind, directory: relativePath(raw.directory), layout: { type: 'directory', entrypoint, additionalEntries: layout.additionalEntries, entries },
    definition: dataMap(raw.definition, `${kind}.definition`), nativeFields: Array.isArray(raw.nativeFields) ? raw.nativeFields as NativeField[] : [],
    ...(raw.grantTarget === true ? { grantTarget: true } : {}) };
}

/** The single kind whose contract sets `grantTarget`: grants apply only to items of this kind. Throws unless exactly one contract sets it. */
export function pickGrantTarget(contracts: readonly { kind: Kind; grantTarget?: boolean }[]): Kind {
  const marked = contracts.filter(contract => contract.grantTarget === true).map(contract => contract.kind);
  const [only] = marked;
  if (marked.length !== 1 || only === undefined) throw new Error(`Exactly one contract must set grantTarget: found ${marked.length ? marked.join(', ') : 'none'}`);
  return only;
}

/** The grant target kind of the shipped contracts. */
export async function grantTargetKind(): Promise<Kind> {
  return pickGrantTarget(await Promise.all(KINDS.map(loadContract)));
}

/** JSON Schema evaluator for the vocabulary used by the package-owned contracts. */
export async function validateContractData(value: unknown, raw: unknown, context: string): Promise<void> {
  const schema = dataMap(raw, 'schema');
  if (typeof schema.$ref === 'string') {
    const match = /^(common\.yaml)#\/\$defs\/([a-zA-Z]+)$/.exec(schema.$ref);
    if (!match) throw new Error(`Unsupported contract reference: ${schema.$ref}`);
    const definitions = dataMap((await document('common')).$defs, 'common.$defs');
    await validateContractData(value, definitions[match[2]], context);
    return;
  }
  if (Array.isArray(schema.oneOf)) {
    let matches = 0;
    for (const alternative of schema.oneOf) {
      try { await validateContractData(value, alternative, context); matches++; } catch { /* Other branches may match. */ }
    }
    if (matches !== 1) throw new Error(`${context}: expected exactly one permitted shape`);
  }
  if (Object.hasOwn(schema, 'const') && value !== schema.const) throw new Error(`${context}: expected ${JSON.stringify(schema.const)}`);
  if (Array.isArray(schema.enum) && !schema.enum.some(allowed => allowed === value)) throw new Error(`${context}: unsupported value`);
  switch (schema.type) {
    case 'string': {
      if (typeof value !== 'string') throw new Error(`${context}: expected string`);
      if (typeof schema.minLength === 'number' && value.length < schema.minLength) throw new Error(`${context}: string is too short`);
      if (typeof schema.pattern === 'string' && !new RegExp(schema.pattern).test(value)) throw new Error(`${context}: does not match ${schema.pattern}`);
      if (schema.format === 'uri') {
        const url = new URL(value);
        if (!['http:', 'https:'].includes(url.protocol)) throw new Error(`${context}: expected HTTP(S) URL`);
      }
      if (schema.format === 'regex') {
        try { new RegExp(value); } catch { throw new Error(`${context}: invalid regular expression`); }
      }
      break;
    }
    case 'integer': case 'number': {
      if (typeof value !== 'number' || !Number.isFinite(value) || schema.type === 'integer' && !Number.isInteger(value)) throw new Error(`${context}: expected ${schema.type}`);
      if (typeof schema.minimum === 'number' && value < schema.minimum || typeof schema.exclusiveMinimum === 'number' && value <= schema.exclusiveMinimum) throw new Error(`${context}: below minimum`);
      break;
    }
    case 'null': if (value !== null) throw new Error(`${context}: expected null`); break;
    case 'boolean': if (typeof value !== 'boolean') throw new Error(`${context}: expected boolean`); break;
    case 'array': {
      if (!Array.isArray(value)) throw new Error(`${context}: expected array`);
      if (typeof schema.minItems === 'number' && value.length < schema.minItems) throw new Error(`${context}: insufficient entries`);
      if (schema.uniqueItems && new Set(value.map(entry => JSON.stringify(entry))).size !== value.length) throw new Error(`${context}: duplicate entries`);
      if (schema.items) for (const [index, entry] of value.entries()) await validateContractData(entry, schema.items, `${context}[${index}]`);
      break;
    }
    case 'object': {
      if (!isRecord(value)) throw new Error(`${context}: expected object`);
      const properties = dataMap(schema.properties ?? {}, 'properties');
      const patterns = dataMap(schema.patternProperties ?? {}, 'patternProperties');
      for (const key of (schema.required ?? []) as string[]) if (!Object.hasOwn(value, key)) throw new Error(`${context}.${key}: required`);
      for (const [key, child] of Object.entries(value)) {
        const matching = Object.entries(patterns).filter(([pattern]) => new RegExp(pattern).test(key));
        if (Object.hasOwn(properties, key)) await validateContractData(child, properties[key], `${context}.${key}`);
        for (const [, pattern] of matching) await validateContractData(child, pattern, `${context}.${key}`);
        if (!Object.hasOwn(properties, key) && !matching.length) {
          if (schema.additionalProperties === false) throw new Error(`${context}.${key}: unknown field`);
          if (isRecord(schema.additionalProperties)) await validateContractData(child, schema.additionalProperties, `${context}.${key}`);
        }
      }
      break;
    }
  }
}

/** Reject annotation copies of canonical fields and profile-owned metadata using the supplied profile names. */
export function assertCanonicalAnnotations(annotations: DataMap, kind: Kind, profiles: readonly string[]): void {
  const reserved = ['tool_requirements', 'capabilityRequirements', 'capabilities', 'inputs', 'outputs', 'resources', 'resourceRequirements', 'permissions', 'scope', 'invocation', 'interface'];
  for (const key of reserved) if (Object.hasOwn(annotations, key)) throw new Error(`${kind}.annotations.${key}: use the typed definition field`);
  const profilePrefixes = profiles.map(name => `${name}/`);
  if (isRecord(annotations.metadata) && Object.keys(annotations.metadata).some(key => profilePrefixes.some(prefix => key.startsWith(prefix)))) {
    throw new Error(`${kind}.annotations.metadata: use canonical invocation or activation fields`);
  }
}

/** The same contract validates source YAML, scaffolds and persisted definitions. */
export async function parseDefinition(value: unknown, kind: Kind, expectedName?: string): Promise<Definition> {
  const data = dataMap(value, kind);
  rejectLegacyKind(data.kind, `${kind} definition`);
  for (const field of ['components', 'dependencies']) {
    const references = data[field];
    if (Array.isArray(references)) for (const reference of references) if (typeof reference === 'string') rejectLegacyKind(reference.split(':')[0], `${kind}.${field} entry ${reference}`);
  }
  if (kind === 'mcp' && data.tools !== undefined) throw new Error('MCP.yaml tools was removed; tool providers own payload schemas');
  await validateContractData(data, (await loadContract(kind)).definition, kind);
  if (expectedName !== undefined && data.name !== expectedName) throw new Error(`${kind}:${expectedName}: name must match package directory`);
  if (kind === 'mcp' && data.transport !== undefined) data.transport = normalizeDeep(data.transport as Data) as DataMap;
  const definition = data as unknown as Definition;
  assertCanonicalAnnotations(definition.annotations ?? {}, kind, await harnessNames());
  if (definition.kind === 'agent') validateCapabilities(definition);
  validateGrants(definition);
  if (definition.kind === 'skill') for (const icon of [definition.interface?.iconSmall, definition.interface?.iconLarge]) {
    if (icon) relativePath(icon.replace(/^\.\//, ''));
  }
  return definition;
}

export async function loadHarnessSchema(): Promise<DataMap> {
  return dataMap((await document('harness')).definition, 'harness.definition');
}

/** Keys a profile may write, read from the harness contract (`common.yaml` `harnessOutput` and `harnessTransform`). */
export interface HarnessKeys {
  /** Keys of one output (sink, `outputs[]` item, or the single-output shorthand at entry level). */
  output: readonly string[];
  /** Keys of an entry or variant that are not output keys (`variants`, `resources`, `bindings`, `note`, `outputs`). */
  entry: readonly string[];
}

/** Entry keys that belong only to variants (`when`, `unsupported`) or only to the old layout; the new layout parser never accepts them at entry level. */
const NON_ENTRY_KEYS: readonly string[] = ['when', 'unsupported', 'resourceMappings', 'resourcePath', 'aggregate', 'embedContract', 'onDemandPath', 'companions', 'supportedActivations'];

/** The key whitelists of the new layout, derived from the harness contract so the parser and the schema cannot drift apart. */
export async function harnessKeys(): Promise<HarnessKeys> {
  const definitions = dataMap((await document('common')).$defs, 'common.$defs');
  const keysOf = (name: string): string[] => Object.keys(dataMap(dataMap(definitions[name], `common.$defs.${name}`).properties, `common.$defs.${name}.properties`));
  const output = keysOf('harnessOutput');
  return { output, entry: keysOf('harnessTransform').filter(key => !output.includes(key) && !NON_ENTRY_KEYS.includes(key)) };
}

/** Package folder (`skills`, `rules`, ...) to kind, read from each loaded contract's `directory:`. */
async function kindsByFolder(): Promise<Map<string, Kind>> {
  const folders = new Map<string, Kind>();
  for (const kind of KINDS) folders.set((await loadContract(kind)).directory, kind);
  return folders;
}

export async function definitionDependencies(definition: Definition): Promise<EntityId[]> {
  const result = [...definition.dependencies ?? []];
  if (definition.kind === 'bundle') result.push(...definition.components);
  if (definition.kind === 'command' && definition.agent) result.push(entityId(`agent:${definition.agent}`));
  if (definition.kind === 'agent') for (const tool of agentTools(definition)) if (tool.server) result.push(entityId(`mcp:${tool.server}`));
  for (const tool of grantedTools(definition)) if (tool.server) result.push(entityId(`mcp:${tool.server}`));
  const executable = definition.kind === 'mcp' ? definition.transport : undefined;
  if (executable !== undefined) {
    const folders = await kindsByFolder();
    for (const match of JSON.stringify(executable).matchAll(/\{path:([a-z0-9-]+)\/([a-z0-9-]+)\//g)) {
      const kind = folders.get(match[1]);
      if (kind) result.push(entityId(`${kind}:${match[2]}`));
    }
  }
  return [...new Set(result)].sort();
}

export async function packageDefinition(definition: Definition, resources: Resource[], entryPath: string, resourceBase: string, directories: string[] = []): Promise<AgenticDevItem> {
  const dependencies = await definitionDependencies(definition);
  return new AgenticDevItem({ id: entityId(`${definition.kind}:${definition.name}`), definition, dependencies, resources, directories, entryPath, resourceBase,
    digest: digest(JSON.stringify({ definition, entryPath, resourceBase, ...(directories.length ? { directories } : {}), resources: resources.map(resource => [resource.path, digest(resource.bytes), resource.executable]) })) });
}

export function validateLayout(contract: DefinitionContract, entries: { path: string; type: 'file' | 'directory' }[]): void {
  for (const expected of contract.layout.entries) {
    const actual = entries.find(entry => entry.path === expected.path);
    if (!actual && expected.required) throw new Error(`${contract.kind}: required ${expected.type} ${expected.path}`);
    if (actual && actual.type !== expected.type) throw new Error(`${contract.kind}: ${expected.path} must be ${expected.type}`);
  }
  for (const actual of entries) {
    const allowed = contract.layout.entries.find(entry => actual.path === entry.path ||
      entry.type === 'directory' && entry.recursive && actual.path.startsWith(`${entry.path}/`));
    if (!allowed && !contract.layout.additionalEntries) throw new Error(`${contract.kind}: unexpected package entry ${actual.path}`);
  }
}
