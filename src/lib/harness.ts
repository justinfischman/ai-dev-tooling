import { readdir, readFile } from 'node:fs/promises';
import { type DataMap, type FileTransform, type Harness, type Kind } from '../types.js';
import { dataMap, digest, nonempty, relativePath, slug, yamlMap } from './validation.js';

const profiles = new URL('../harnesses/', import.meta.url);
const contentKinds: Exclude<Kind, 'plugin' | 'mcp'>[] = ['agent', 'skill', 'rule', 'command'];

function transform(value: unknown, context: string): FileTransform {
  const object = dataMap(value, context);
  for (const key of Object.keys(object)) {
    if (!['path', 'encoding', 'fields', 'defaults', 'resourcePath', 'aggregate', 'onDemandPath'].includes(key)) throw new Error(`${context}: unknown field ${key}`);
  }
  const target = relativePath(object.path);
  if (target.replaceAll('{name}', '').includes('{')) throw new Error(`${context}: unknown path token`);
  if (!['markdown', 'toml', 'text'].includes(String(object.encoding))) throw new Error(`${context}: invalid encoding`);
  const fields = dataMap(object.fields ?? {}, context);
  for (const [key, reference] of Object.entries(fields)) {
    if (!/^[a-zA-Z_][a-zA-Z0-9_-]*$/.test(key) || typeof reference !== 'string' ||
        !['name', 'description', 'body', 'model', 'argumentHint', 'agent', 'skills', 'paths'].includes(reference)) throw new Error(`${context}: invalid field mapping`);
  }
  if (object.aggregate !== undefined && typeof object.aggregate !== 'boolean') throw new Error(`${context}: aggregate must be boolean`);
  return {
    path: target, encoding: object.encoding as FileTransform['encoding'],
    fields: fields as Record<string, string>, defaults: dataMap(object.defaults ?? {}, context),
    ...(object.resourcePath === undefined ? {} : { resourcePath: relativePath(object.resourcePath) }),
    ...(object.onDemandPath === undefined ? {} : { onDemandPath: relativePath(object.onDemandPath) }),
    ...(object.aggregate === undefined ? {} : { aggregate: object.aggregate }),
  };
}

export async function harnessNames(): Promise<string[]> {
  return (await readdir(profiles)).filter(name => name.endsWith('.yaml')).map(name => name.slice(0, -5)).sort();
}

/** Profiles are loaded exclusively from package-owned assets, never from collections. */
export async function loadHarness(name: string): Promise<Harness> {
  slug(name, 'harness');
  if (!(await harnessNames()).includes(name)) throw new Error(`Unknown harness: ${name}`);
  const text = await readFile(new URL(`${name}.yaml`, profiles), 'utf8');
  const definition = yamlMap(text, `harness:${name}`);
  const plugin = dataMap(definition.plugin, 'plugin');
  if (definition.schemaVersion !== 1 || definition.name !== name || plugin.mode !== 'bundle') throw new Error(`Invalid harness profile: ${name}`);
  const raw = dataMap(definition.transforms, 'transforms');
  const transforms = {} as Harness['transforms'];
  for (const kind of contentKinds) transforms[kind] = transform(raw[kind], `${name}.${kind}`);
  const mcp = dataMap(definition.mcp, 'mcp');
  if (!['json', 'toml'].includes(String(mcp.format)) || !['standard', 'codex', 'opencode'].includes(String(mcp.dialect))) throw new Error(`Invalid MCP profile: ${name}`);
  const section = nonempty(mcp.section, 'mcp.section');
  if (!/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(section)) throw new Error('Invalid MCP section');
  return {
    schemaVersion: 1, name, transforms, plugin: { mode: 'bundle', resourcePath: relativePath(plugin.resourcePath) }, digest: digest(text),
    mcp: { path: relativePath(mcp.path), resourcePath: relativePath(mcp.resourcePath), format: mcp.format as 'json' | 'toml', section, dialect: mcp.dialect as Harness['mcp']['dialect'] },
  };
}
