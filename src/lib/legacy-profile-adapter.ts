/**
 * DEPRECATED and scheduled for removal: adapts schemaVersion 1 profiles to the v2 model.
 * Removal requires migrating the remaining v1 profile to schemaVersion 2 first (see "schemaVersion 1 deprecation" in docs/harness-transforms.md).
 */
import type { ContentKind, DataMap, FieldBinding, FileTransform, Kind } from '../types.js';
import { finalizeOutput, ResolvedEntry, type EntryBody, type OutputSpec, type SinkSpec, type VariantSpec } from '../models/transform-model.js';

import { fieldBindings, inferredEncoding, withInferredEncoding } from './transform-parser.js';
import { templatePath } from './profile-sections.js';
import { dataMap, nonempty, relativePath } from './validation.js';

/** Keys only the old layout has, and the v2 spelling that replaces each. */
export const OLD_ONLY_KEYS: Readonly<Record<string, string>> = {
  aggregate: 'sink: aggregate', embedContract: 'contract: embed', onDemandPath: 'a variant with its own path', companions: 'extra entries in outputs',
  supportedActivations: 'an abstract entry with one variant per supported value', resourcePath: 'resources.path', resourceMappings: 'resources.mappings',
};
/** Keys only the new layout has. */
export const NEW_ONLY_KEYS: readonly string[] = ['outputs', 'variants', 'sink', 'resources', 'bindings', 'content', 'contract', 'index', 'note', 'append', 'entrypoint', 'related', 'heading'];

/** How one `transforms.<kind>` entry is written. In a v1 file an entry with no new-only key is old; in a v2 file it is new. */
export function entryShape(raw: DataMap, version: 1 | 2, context: string): 'old' | 'new' {
  const old = Object.keys(raw).filter(key => key in OLD_ONLY_KEYS);
  const added = Object.keys(raw).filter(key => NEW_ONLY_KEYS.includes(key));
  if (old.length && added.length) throw new Error(`${context}: mixes old-layout keys (${old.join(', ')}) with new-layout keys (${added.join(', ')}); use one layout per entry`);
  if (old.length && version === 2) throw new Error(`${context}: ${old[0]} is not valid in schemaVersion 2; use ${OLD_ONLY_KEYS[old[0]]}`);
  return old.length ? 'old' : added.length ? 'new' : version === 1 ? 'old' : 'new';
}

/** A transport type the old `mcp:` block can configure. */
export type LegacyTransport = 'stdio' | 'http' | 'sse';
/** The old top-level `mcp:` block, parsed. */
export interface LegacyMcp { actions?: Record<string, string | null>; alternatePaths?: string[]; path: string; resourcePath: string; format: 'json' | 'toml'; section: string; transports: Partial<Record<LegacyTransport, { fields: Record<string, FieldBinding> }>>; previousSections?: string[] }
/** The old top-level `bundle:` block, parsed. */
export interface LegacyBundle { resourcePath: string }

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

/** The old top-level `mcp:` block. */
export function legacyMcp(value: unknown): LegacyMcp {
  const mcp = dataMap(value, 'mcp');
  const section = nonempty(mcp.section, 'mcp.section');
  if (section.split('.').some(key => ['__proto__', 'constructor', 'prototype'].includes(key))) throw new Error('Unsafe config section');
  return { ...(mcp.actions ? { actions: mcp.actions as Record<string, string | null> } : {}), ...(mcp.alternatePaths ? { alternatePaths: (mcp.alternatePaths as string[]).map(relativePath) } : {}), path: relativePath(mcp.path), resourcePath: templatePath(mcp.resourcePath), format: mcp.format as 'json' | 'toml', section, transports: Object.fromEntries(Object.entries(dataMap(mcp.transports, 'transports')).map(([type, configuration]) => [type, { fields: fieldBindings(dataMap(configuration, type).fields) }])), ...(mcp.previousSections ? { previousSections: mcp.previousSections as string[] } : {}) };
}

/** The old top-level `bundle:` block. */
export function legacyBundle(value: unknown): LegacyBundle {
  return { resourcePath: templatePath(dataMap(value, 'bundle').resourcePath) };
}

/** The entry for an item no variant of an abstract rule handles; the texts are the ones the original renderer raised. */
const PATH_SCOPED_RULES = 'Profile cannot preserve path-scoped rules';
const TRANSPORT_TYPES: readonly LegacyTransport[] = ['stdio', 'http', 'sse'];
const RULE_MODES: readonly string[] = ['always', 'on-demand', 'paths'];
const MCP_SINK = 'config';
const V2_ONLY_KEYS = ['dir', 'sinks'] as const;
const CONTENT_KINDS: readonly Kind[] = ['agent', 'skill', 'rule', 'command'];

/** Suggested entry text for a kind the profile forgot, so the error says what to write. */
function suggestion(kind: string): string {
  return kind === 'bundle' ? `${kind}: { path: "{dir}/bundles/{name}/BUNDLE.yaml", encoding: yaml, content: definition }`
    : kind === 'mcp' ? `${kind}: { sink: <name from sinks:>, content: none, variants: { stdio: { when: "$mcp.transport.type == 'stdio'", fields: { command: $mcp.transport.command } } } }`
    : `${kind}: { path: "{dir}/${kind}s/{name}.md", fields: {} }`;
}

/** An old-layout entry lowered into the model, with the named sink it brings along (the old top-level `mcp:` block). */
export interface LoweredEntry { entry: ResolvedEntry; sink?: { name: string; spec: SinkSpec } }

/**
 * Lowers the old profile layout (`transforms.<agent|skill|rule|command>`, top-level `mcp:` and `bundle:`, `supportedActivations`)
 * into the internal model. This is the only module that parses or understands the old key names and kind names.
 */
export class LegacyProfileAdapter {
  /** `advisoryFields` is what the profile never reads natively; the rule's "Applies to" line exists only when `activation.paths` is among them. */
  public constructor(private readonly profile: string, private readonly advisoryFields: Record<Kind, string[]>) {}

  /** Rejects the keys each schemaVersion does not allow (`dir`/`sinks` need 2; top-level `mcp`/`bundle` are version 1 only). */
  public static checkVersion(definition: DataMap, version: 1 | 2): void {
    for (const key of V2_ONLY_KEYS) if (version === 1 && definition[key] !== undefined) throw new Error(`harness.${key}: valid only with schemaVersion: 2`);
    if (version === 2) {
      if (definition.mcp !== undefined) throw new Error('harness.mcp is not valid in schemaVersion 2; declare it as transforms.mcp with a sink');
      if (definition.bundle !== undefined) throw new Error('harness.bundle is not valid in schemaVersion 2; declare it as transforms.bundle');
    }
  }

  /**
   * The entry for `kind` when the profile writes it in the old layout (under `transforms`, or as the top-level `mcp:`/`bundle:` block), checked
   * for presence and layout; `undefined` when it is a new-layout entry for the caller's parser (`written` is then defined).
   */
  public lowerEntry(kind: Kind, definition: DataMap, written: DataMap | undefined, version: 1 | 2): LoweredEntry | undefined {
    const context = `${this.profile}.${kind}`;
    const top = kind === 'mcp' || kind === 'bundle' ? definition[kind] : undefined;
    if (written !== undefined && top !== undefined) throw new Error(`${context}: declared both under transforms and as a top-level ${kind}: block; keep one`);
    if (written === undefined && top === undefined) throw new Error(`${context}: profile has no transform entry for ${kind}; add one, for example ${suggestion(kind)}`);
    if (written === undefined) {
      if (kind !== 'mcp') return { entry: this.lowerBundle(legacyBundle(top)) };
      const lowered = this.lowerMcp(legacyMcp(top));
      return { entry: lowered.entry, sink: lowered.sink };
    }
    if (entryShape(written, version, context) === 'new') return undefined;
    if (!CONTENT_KINDS.includes(kind)) throw new Error(`${context}: ${kind} entries under transforms use the new layout; the old layout declares ${kind} as a top-level block`);
    return { entry: this.lowerContent(kind as ContentKind, legacyTransform(written, context)) };
  }

  public lowerContent(kind: ContentKind, transform: FileTransform): ResolvedEntry {
    const resources = transform.resourcePath === undefined ? {} : { resources: { path: transform.resourcePath, ...(transform.resourceMappings ? { mappings: transform.resourceMappings } : {}) } };
    const bindings = kind === 'agent' && /\$agent\.TOOLS\b/.test(JSON.stringify(transform)) ? { bindings: { TOOLS: { provider: 'effectiveTools' } } } : {};
    const companions: OutputSpec[] = (transform.companions ?? []).map(companion => finalizeOutput({ path: companion.path, sink: 'file', encoding: companion.encoding, content: 'none', fields: companion.fields }));
    const shared: OutputSpec = {
      sink: transform.aggregate ? 'aggregate' : 'file', encoding: transform.encoding, defaults: transform.defaults, contract: transform.embedContract === false ? 'omit' : 'embed', entrypoint: true, related: true,
      ...(kind === 'rule' && this.advisoryFields.rule.includes('activation.paths') ? { append: [{ when: "$rule.activation.mode == 'paths'", text: { $join: '$rule.activation.paths', with: ', ', prefix: 'Applies to: ' } }] } : {}),
    };
    const body = (output: OutputSpec): EntryBody => ({ ...resources, ...bindings, outputs: [finalizeOutput(output), ...companions] });
    const concrete: OutputSpec = { ...shared, path: transform.path, fields: transform.fields };
    if (kind !== 'rule') return new ResolvedEntry(kind, body(concrete), new Map(), false);
    const activations = transform.supportedActivations;
    if (!activations && transform.onDemandPath) {
      const onDemand: VariantSpec = { ...body({ ...concrete, path: transform.onDemandPath, sink: 'file' }), when: this.modeIs('on-demand') };
      return new ResolvedEntry(kind, body(concrete), new Map([['on-demand', onDemand]]), false);
    }
    // Abstract base: the shared parts only, one variant per supported mode; an unlisted mode fails with the original message.
    const modes = activations ?? ['always', 'paths'];
    const variants = new Map<string, VariantSpec>();
    for (const mode of modes) {
      const onDemand = mode === 'on-demand';
      if (onDemand && !transform.onDemandPath) continue;
      variants.set(mode, { ...body({ ...concrete, ...(onDemand ? { path: transform.onDemandPath, sink: 'file' as const } : {}) }), when: this.modeIs(mode) });
    }
    const message = activations ? PATH_SCOPED_RULES : `${this.profile}: profile cannot represent on-demand rules`;
    for (const mode of RULE_MODES) if (!variants.has(mode)) variants.set(mode, { when: this.modeIs(mode), unsupported: message });
    return new ResolvedEntry(kind, body(shared), variants, true);
  }

  public lowerMcp(mcp: LegacyMcp): { entry: ResolvedEntry; sink: { name: string; spec: SinkSpec } } {
    const options = {
      path: mcp.path, format: mcp.format, section: mcp.section, key: '{name}',
      ...(mcp.alternatePaths ? { alternatePaths: mcp.alternatePaths } : {}), ...(mcp.previousSections ? { previousSections: mcp.previousSections } : {}), ...(mcp.actions ? { actions: mcp.actions } : {}),
    };
    const output = withInferredEncoding(finalizeOutput({ ...options, sink: 'merge', sinkName: MCP_SINK, content: 'none' }));
    const resources = { resources: { path: mcp.resourcePath } };
    const variants = new Map<string, VariantSpec>(Object.entries(mcp.transports).map(([type, configuration]) => [type, { ...resources, outputs: [{ ...output, fields: configuration.fields }], when: `$mcp.transport.type == '${type}'` }]));
    for (const type of TRANSPORT_TYPES) if (!variants.has(type)) variants.set(type, { when: `$mcp.transport.type == '${type}'`, unsupported: `Profile cannot represent ${type.toUpperCase()} transport` });
    const entry = new ResolvedEntry('mcp', { ...resources, outputs: [output] }, variants, true);
    return { entry, sink: { name: MCP_SINK, spec: { sink: 'merge', ...options } } };
  }

  public lowerBundle(bundle: LegacyBundle): ResolvedEntry {
    const output = finalizeOutput({ path: `${bundle.resourcePath}/BUNDLE.yaml`, sink: 'file', encoding: 'yaml', content: 'definition', related: false });
    const note = '{id}: installed as a portable dependency bundle; native plugin packages are not generated.';
    return new ResolvedEntry('bundle', { resources: { path: bundle.resourcePath }, outputs: [output], note }, new Map(), false);
  }

  private modeIs(mode: string): string { return `$rule.activation.mode == '${mode}'`; }
}
