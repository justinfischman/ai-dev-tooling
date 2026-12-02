import { KINDS, isRecord, type DataMap, type ProfileSections, type ScopeLayout, type UsageProfile } from '../types.js';
import { dataMap, nonempty, relativePath } from './validation.js';
import { canonicalTools, parseToolsProfile } from './tool-catalog.js';
import { loadContract } from './contracts.js';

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

/**
 * The fields the profile maps natively: the references in an entry, variant or output, except its `when` condition and `append` text. Those two
 * keys only select or annotate (`append` writes a value into the rule's text, which is not a native field mapping, so the field stays advisory);
 * they are skipped only here, as transform-spec keys, and never inside a `fields:` or `defaults:` map, where a native field may be named either.
 */
function mappedFields(spec: unknown, found: Set<string>): void {
  if (Array.isArray(spec)) { for (const item of spec) mappedFields(item, found); return; }
  if (!isRecord(spec)) return;
  for (const [key, value] of Object.entries(spec)) {
    if (key === 'when' || key === 'append') continue;
    if (key === 'variants' && isRecord(value)) { for (const variant of Object.values(value)) mappedFields(variant, found); continue; }
    if (key === 'outputs') mappedFields(value, found);
    else referencedFields(value, found);
  }
}

/** Advisory = a field the kind's contract lists as natively mappable that this profile never reads. */
export async function advisoryFields(definition: DataMap): Promise<ProfileSections['advisoryFields']> {
  const read = referencedFields({ mcp: definition.mcp, bundle: definition.bundle });
  for (const entry of Object.values(isRecord(definition.transforms) ? definition.transforms : {})) mappedFields(entry, read);
  const result = {} as ProfileSections['advisoryFields'];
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

/** Install scopes: root and path mappings, shared by every profile layout. */
export function parseScopes(definition: DataMap): ProfileSections['scopes'] {
  const scopes = {} as ProfileSections['scopes'];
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

/** Parses the sections that do not depend on any kind's entry: scopes, usage, tools and the derived advisory fields. */
export async function parseSections(definition: DataMap, name: string, schemaVersion: 1 | 2): Promise<ProfileSections> {
  return { schemaVersion, name, scopes: parseScopes(definition), advisoryFields: await advisoryFields(definition),
    ...(definition.usage === undefined ? {} : { usage: usageProfile(definition.usage) }),
    tools: parseToolsProfile(definition.tools, canonicalTools()) };
}
