import path from 'node:path';
import { Harness } from '../models/harness.js';
import { fileURLToPath } from 'node:url';
import { readFile } from 'node:fs/promises';
import { KINDS, isRecord, type DataMap, type ContentKind, type FileTransform, type HarnessDefinition, type FieldBinding, type Kind, type ScopeLayout, type UsageProfile } from '../types.js';
import { dataMap, digest, nonempty, relativePath, slug, yamlMap } from './validation.js';

import { harnessNames, profileDirectory } from './harness-names.js';
import { fieldBindings, inferredEncoding } from './transform-parser.js';
import { entryShape } from './legacy-profile-adapter.js';
import { canonicalTools, parseToolsProfile } from './tool-catalog.js';
import { ToolRegistry } from './tool-registry.js';
import { loadContract, loadHarnessSchema, validateContractData } from './contracts.js';

/** Kinds rendered through a profile's `transforms` entry. */
const contentKinds: ContentKind[] = ['agent', 'skill', 'rule', 'command'];

/** Parses one old-layout `transforms.<kind>` entry. */
export function legacyTransform(value: unknown, context: string): FileTransform {
  const object = dataMap(value, context);
  for (const key of Object.keys(object)) {
    if (!['path', 'encoding', 'fields', 'defaults', 'resourcePath', 'resourceMappings', 'aggregate', 'embedContract', 'onDemandPath', 'companions', 'supportedActivations'].includes(key)) throw new Error(`${context}: unknown field ${key}`);
  }
  const target = templatePath(object.path);
  const encoding = object.encoding ?? inferredEncoding(target, object.aggregate === true);
  if (!['markdown', 'toml', 'text', 'json', 'yaml'].includes(String(encoding))) throw new Error(`${context}: invalid encoding`);
  const fields = fieldBindings(object.fields ?? {});
  if (object.aggregate !== undefined && typeof object.aggregate !== 'boolean') throw new Error(`${context}: aggregate must be boolean`);
  if (object.embedContract !== undefined && typeof object.embedContract !== 'boolean') throw new Error(`${context}: embedContract must be boolean`);
  return {
    path: target, encoding: encoding as FileTransform['encoding'],
    ...(object.supportedActivations ? { supportedActivations: object.supportedActivations as FileTransform['supportedActivations'] } : {}),
    fields, defaults: dataMap(object.defaults ?? {}, context),
    ...(object.resourceMappings === undefined ? {} : { resourceMappings: Object.fromEntries(Object.entries(dataMap(object.resourceMappings, 'resourceMappings')).map(([source, target]) => [relativePath(source), templatePath(target)])) }),
    ...(object.resourcePath === undefined ? {} : { resourcePath: templatePath(object.resourcePath) }),
    ...(object.onDemandPath === undefined ? {} : { onDemandPath: templatePath(object.onDemandPath) }),
    ...(object.aggregate === undefined ? {} : { aggregate: object.aggregate }),
    ...(object.embedContract === undefined ? {} : { embedContract: object.embedContract }),
    ...(object.companions === undefined ? {} : { companions: (object.companions as DataMap[]).map(companion => ({ path: templatePath(companion.path), encoding: 'yaml' as const, fields: fieldBindings(companion.fields) })) }),
  };
}

function usageProfile(value: unknown): UsageProfile {
  const usage = value as UsageProfile;
  for (const source of usage.sources) relativePath(source.glob);
  return usage;
}

export function templatePath(value: unknown, canonical = false): string {
  const target = relativePath(value);
  const remaining = target.replaceAll('{name}', '').replaceAll(canonical ? '{kind}' : '{name}', '');
  if (/[{}]/.test(remaining)) throw new Error(`Unknown path token: ${target}`);
  if (canonical && (!target.includes('{kind}') || !target.includes('{name}'))) throw new Error('Canonical path requires {kind} and {name}');
  return target;
}

/** Every `$kind.path` the profile reads, so unreferenced native fields can be reported as advisory. */
export function referencedFields(value: unknown, found = new Set<string>()): Set<string> {
  if (typeof value === 'string') for (const match of value.matchAll(/\$([a-z]+)\.([A-Za-z0-9_.]+)/g)) found.add(`${match[1]}.${match[2].replace(/\.$/, '')}`);
  else if (Array.isArray(value)) for (const entry of value) referencedFields(entry, found);
  else if (isRecord(value)) for (const entry of Object.values(value)) referencedFields(entry, found);
  return found;
}

/** Advisory = a field the kind's contract lists as natively mappable that this profile never reads. */
export async function advisoryFields(definition: DataMap): Promise<HarnessDefinition['advisoryFields']> {
  const read = referencedFields({ transforms: definition.transforms, mcp: definition.mcp, bundle: definition.bundle });
  const result = {} as HarnessDefinition['advisoryFields'];
  for (const kind of KINDS) {
    result[kind] = (await loadContract(kind)).nativeFields.flatMap(entry => {
      const [field, view] = typeof entry === 'string' ? [entry, undefined] : Object.entries(entry)[0];
      const covered = [...read].some(token => [`${kind}.${field}`, ...(view ? [`${kind}.${view}`] : [])].some(own => token === own || token.startsWith(`${own}.`) || own.startsWith(`${token}.`)));
      return covered ? [] : [field];
    });
  }
  return result;
}

/** Rejects profile fields removed in earlier versions, with the migration pointer. */
export function rejectRemovedFields(definition: DataMap): void {
  if (definition.tools !== undefined) {
    const tools = dataMap(definition.tools, 'tools');
    if (tools.io !== undefined) throw new Error('tools.io was removed; move native payload handling into consumer adapters');
    if (tools.mcp !== undefined && dataMap(tools.mcp, 'tools.mcp').io !== undefined) throw new Error('tools.mcp.io was removed; providers own payload schemas');
    for (const [id, value] of Object.entries(tools.defined === undefined ? {} : dataMap(tools.defined, 'tools.defined'))) {
      const tool = dataMap(value, `tools.defined.${id}`);
      for (const field of ['input', 'result', 'io']) if (tool[field] !== undefined) throw new Error(`tools.defined.${id}.${field} was removed; providers own payload schemas`);
    }
  }
  if (definition.hooks !== undefined) throw new Error('Profile field `hooks` was removed: this installer no longer installs or manages hooks. Delete the `hooks` block from the profile; see docs/migration-hooks-removal.md');
  if (definition.plugin !== undefined) throw new Error('Profile field `plugin` was renamed: use `bundle: { resourcePath: ... }` (the `mode` key is gone) after cleaning up with the previous installer build; see docs/migration-hooks-removal.md');
}

/** Install scopes: root and path mappings, shared by both profile layouts. */
export function parseScopes(definition: DataMap): HarnessDefinition['scopes'] {
  const scopes = {} as HarnessDefinition['scopes'];
  for (const scope of ['project', 'global'] as const) {
    const layout = dataMap(dataMap(definition.scopes, 'scopes')[scope], `scopes.${scope}`);
    const root = nonempty(layout.root, 'scope root');
    if (root !== '.' && root !== '~' && !root.startsWith('~/')) throw new Error('Scope root must be . or home-relative');
    if (root.startsWith('~/')) relativePath(root.slice(2));
    const mappings = dataMap(layout.pathMappings, 'pathMappings');
    const pathMappings = Object.fromEntries(Object.entries(mappings).map(([source, target]) => [relativePath(source), target === '.' ? '.' : relativePath(target)]));
    scopes[scope] = { root, pathMappings } satisfies ScopeLayout;
  }
  return scopes;
}

/** The old top-level `mcp:` block. */
export function legacyMcp(value: unknown): HarnessDefinition['mcp'] {
  const mcp = dataMap(value, 'mcp');
  const section = nonempty(mcp.section, 'mcp.section');
  if (section.split('.').some(key => ['__proto__', 'constructor', 'prototype'].includes(key))) throw new Error('Unsafe config section');
  return { ...(mcp.actions ? { actions: mcp.actions as Record<string, string | null> } : {}), ...(mcp.alternatePaths ? { alternatePaths: (mcp.alternatePaths as string[]).map(relativePath) } : {}), path: relativePath(mcp.path), resourcePath: templatePath(mcp.resourcePath), format: mcp.format as 'json' | 'toml', section, transports: Object.fromEntries(Object.entries(dataMap(mcp.transports, 'transports')).map(([type, configuration]) => [type, { fields: fieldBindings(dataMap(configuration, type).fields) }])), ...(mcp.previousSections ? { previousSections: mcp.previousSections as string[] } : {}) };
}

/** The old top-level `bundle:` block. */
export function legacyBundle(value: unknown): HarnessDefinition['bundle'] {
  return { resourcePath: templatePath(dataMap(value, 'bundle').resourcePath) };
}

/** Every harness file has exactly the same schema; only its data and codec choices vary. */
export async function parseHarnessDefinition(value: unknown, expectedName?: string): Promise<HarnessDefinition> {
  // `advisoryFields` is derived from the contracts; a previously resolved definition may carry it, so it is never authoritative.
  const { advisoryFields: _derived, ...definition } = dataMap(value, 'harness');
  rejectRemovedFields(definition);
  await validateContractData(definition, await loadHarnessSchema(), 'harness');
  if (expectedName !== undefined && definition.name !== expectedName) throw new Error('Harness name must match profile filename');
  const raw = dataMap(definition.transforms, 'transforms');
  const name = slug(definition.name);
  if (definition.schemaVersion !== 1 || definition.mcp === undefined || definition.bundle === undefined || Object.keys(raw).some(kind => entryShape(dataMap(raw[kind], `${name}.${kind}`), 1, `${name}.${kind}`) === 'new')) {
    throw new Error(`${name}: this profile uses the new transform layout (schemaVersion 2, or new-layout entries); load it with parseProfileModel, since the renderer reads the new layout only after the renderer migration`);
  }
  const transforms = {} as HarnessDefinition['transforms'];
  for (const kind of contentKinds) transforms[kind] = legacyTransform(raw[kind], `${name}.${kind}`);
  return { schemaVersion: 1, scopes: parseScopes(definition), name, canonicalPath: templatePath(definition.canonicalPath, true), advisoryFields: await advisoryFields(definition), transforms,
    ...(definition.usage === undefined ? {} : { usage: usageProfile(definition.usage) }),
    bundle: legacyBundle(definition.bundle),
    tools: parseToolsProfile(definition.tools, canonicalTools()),
    mcp: legacyMcp(definition.mcp) };
}

/**
 * The tool registry for one profile: the catalog plus what this and every package-owned profile defines. Payload schemas belong to providers; shared identity ids can have different native names in different profiles.
 */
async function toolRegistryFor(definition: HarnessDefinition): Promise<ToolRegistry> {
  const others = await Promise.all((await harnessNames()).filter(name => name !== definition.name).map(async name => {
    const raw = yamlMap(await readFile(new URL(`${name}.yaml`, profileDirectory), 'utf8'), `harness:${name}`);
    return { name, tools: parseToolsProfile(raw.tools, canonicalTools()) };
  }));
  return ToolRegistry.of([...others, { name: definition.name, tools: definition.tools }]);
}

/** Profiles are loaded exclusively from package-owned assets, never from collections. */
export async function loadHarness(name: string): Promise<Harness> {
  slug(name, 'harness');
  if (!(await harnessNames()).includes(name)) throw new Error(`Unknown harness: ${name}`);
  const text = await readFile(new URL(`${name}.yaml`, profileDirectory), 'utf8');
  const definition = await parseHarnessDefinition(yamlMap(text, `harness:${name}`), name);
  return new Harness(definition, digest(text), fileURLToPath(new URL(`${name}.yaml`, profileDirectory)), await toolRegistryFor(definition));
}

/**
 * Loads one profile from an explicit file path, for validating a profile written outside the package (`tools --profile <file>`).
 * Installation never reads profiles this way; only the package-owned ones.
 */
export async function loadHarnessFile(file: string): Promise<Harness> {
  const text = await readFile(file, 'utf8');
  const raw = yamlMap(text, file);
  const name = typeof raw.name === 'string' ? raw.name : '';
  slug(name, 'harness');
  const definition = await parseHarnessDefinition(raw, name);
  return new Harness(definition, digest(text), path.resolve(file), await toolRegistryFor(definition));
}

export { harnessNames };


/** Profile discovery/loading supplied to CLI and installation operations; the package implementation remains the default. */
export interface ProfileProvider {
  list(): Promise<string[]>;
  load(name: string): Promise<Harness>;
}
export const packageProfiles: ProfileProvider = { list: harnessNames, load: loadHarness };
