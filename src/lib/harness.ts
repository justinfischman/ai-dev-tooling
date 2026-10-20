import { Harness } from '../models/harness.js';
import { fileURLToPath } from 'node:url';
import { readdir, readFile } from 'node:fs/promises';
import { type DataMap, type FileTransform, type HarnessDefinition, type FieldBinding, type Kind, type ScopeLayout, type UsageProfile } from '../types.js';
import { dataMap, digest, nonempty, relativePath, slug, yamlMap } from './validation.js';

import { loadHarnessSchema, validateContractData } from './contracts.js';

const profiles = new URL('../harnesses/', import.meta.url);
const contentKinds: Exclude<Kind, 'plugin' | 'mcp'>[] = ['agent', 'skill', 'rule', 'command'];

function fieldBindings(value: unknown): Record<string, FieldBinding> {
  const fields = dataMap(value, 'fields');
  for (const target of Object.keys(fields)) {
    if (target.split('.').some(key => !/^[a-zA-Z_][a-zA-Z0-9_/-]*$/.test(key) || ['__proto__', 'constructor', 'prototype'].includes(key))) {
      throw new Error(`Unsafe native field: ${target}`);
    }
  }
  return fields as Record<string, FieldBinding>;
}

function transform(value: unknown, context: string): FileTransform {
  const object = dataMap(value, context);
  for (const key of Object.keys(object)) {
    if (!['path', 'encoding', 'fields', 'defaults', 'resourcePath', 'resourceMappings', 'aggregate', 'embedContract', 'onDemandPath', 'companions', 'supportedActivations'].includes(key)) throw new Error(`${context}: unknown field ${key}`);
  }
  const target = templatePath(object.path);
  if (!['markdown', 'toml', 'text', 'json', 'yaml'].includes(String(object.encoding))) throw new Error(`${context}: invalid encoding`);
  const fields = fieldBindings(object.fields ?? {});
  if (object.aggregate !== undefined && typeof object.aggregate !== 'boolean') throw new Error(`${context}: aggregate must be boolean`);
  if (object.embedContract !== undefined && typeof object.embedContract !== 'boolean') throw new Error(`${context}: embedContract must be boolean`);
  return {
    path: target, encoding: object.encoding as FileTransform['encoding'],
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

function templatePath(value: unknown, canonical = false): string {
  const target = relativePath(value);
  const remaining = target.replaceAll('{name}', '').replaceAll(canonical ? '{kind}' : '{name}', '');
  if (/[{}]/.test(remaining)) throw new Error(`Unknown path token: ${target}`);
  if (canonical && (!target.includes('{kind}') || !target.includes('{name}'))) throw new Error('Canonical path requires {kind} and {name}');
  return target;
}

/** Every harness file has exactly the same schema; only its data and codec choices vary. */
export async function parseHarnessDefinition(value: unknown, expectedName?: string): Promise<HarnessDefinition> {
  const definition = dataMap(value, 'harness');
  await validateContractData(definition, await loadHarnessSchema(), 'harness');
  if (expectedName !== undefined && definition.name !== expectedName) throw new Error('Harness name must match profile filename');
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
  const raw = dataMap(definition.transforms, 'transforms');
  const transforms = {} as HarnessDefinition['transforms'];
  for (const kind of contentKinds) transforms[kind] = transform(raw[kind], `${definition.name}.${kind}`);
  const plugin = dataMap(definition.plugin, 'plugin');
  const mcp = dataMap(definition.mcp, 'mcp');
  const section = nonempty(mcp.section, 'mcp.section');
  if (section.split('.').some(key => ['__proto__', 'constructor', 'prototype'].includes(key))) throw new Error('Unsafe config section');
  return { schemaVersion: 1, scopes, name: slug(definition.name), canonicalPath: templatePath(definition.canonicalPath, true), advisoryFields: definition.advisoryFields as unknown as HarnessDefinition['advisoryFields'], transforms,
    ...(definition.usage === undefined ? {} : { usage: usageProfile(definition.usage) }),
    plugin: { mode: 'bundle', resourcePath: templatePath(plugin.resourcePath) },
    mcp: { ...(mcp.actions ? { actions: mcp.actions as Record<string, string | null> } : {}), ...(mcp.alternatePaths ? { alternatePaths: (mcp.alternatePaths as string[]).map(relativePath) } : {}), path: relativePath(mcp.path), resourcePath: templatePath(mcp.resourcePath), format: mcp.format as 'json' | 'toml', section, transports: Object.fromEntries(Object.entries(dataMap(mcp.transports, 'transports')).map(([type, configuration]) => [type, { fields: fieldBindings(dataMap(configuration, type).fields) }])), ...(mcp.previousSections ? { previousSections: mcp.previousSections as string[] } : {}) } };
}

export async function harnessNames(): Promise<string[]> {
  return (await readdir(profiles)).filter(name => name.endsWith('.yaml')).map(name => name.slice(0, -5)).sort();
}

/** Profiles are loaded exclusively from package-owned assets, never from collections. */
export async function loadHarness(name: string): Promise<Harness> {
  slug(name, 'harness');
  if (!(await harnessNames()).includes(name)) throw new Error(`Unknown harness: ${name}`);
  const text = await readFile(new URL(`${name}.yaml`, profiles), 'utf8');
  const definition = await parseHarnessDefinition(yamlMap(text, `harness:${name}`), name);
  return new Harness(definition, digest(text), fileURLToPath(new URL(`${name}.yaml`, profiles)));
}
