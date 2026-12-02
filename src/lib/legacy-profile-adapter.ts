import { KINDS, type ContentKind, type DataMap, type FileTransform, type HarnessDefinition, type Kind } from '../types.js';
import { finalizeOutput, ProfileModel, ResolvedEntry, type EntryBody, type OutputSpec, type SinkSpec, type UnhandledSpec, type VariantSpec } from '../models/transform-model.js';

import { withInferredEncoding } from './transform-parser.js';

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

/** The entry for an item no variant of an abstract rule handles; the texts are the ones the original renderer raised. */
const PATH_SCOPED_RULES = 'Profile cannot preserve path-scoped rules';
const TRANSPORT_UNSUPPORTED: UnhandledSpec = { message: 'Profile cannot represent {value} transport', reference: '$mcp.transport.type', upper: true };
const MCP_SINK = 'config';

/**
 * Lowers the old profile layout (`transforms.<agent|skill|rule|command>`, top-level `mcp:` and `bundle:`, `supportedActivations`)
 * into the internal model. This is the only module besides the loader that knows the old key names and kind names.
 */
export class LegacyProfileAdapter {
  /** `advisoryFields` is what the profile never reads natively; the rule's "Applies to" line exists only when `activation.paths` is among them. */
  public constructor(private readonly profile: string, private readonly advisoryFields: Record<Kind, string[]>) {}

  public lower(definition: HarnessDefinition): ProfileModel {
    const entries = new Map<string, ResolvedEntry>();
    const sinks = new Map<string, SinkSpec>();
    for (const kind of KINDS) {
      if (kind === 'mcp') {
        const mcp = this.lowerMcp(definition.mcp);
        entries.set(kind, mcp.entry);
        sinks.set(mcp.sink.name, mcp.sink.spec);
      } else if (kind === 'bundle') entries.set(kind, this.lowerBundle(definition.bundle));
      else entries.set(kind, this.lowerContent(kind, definition.transforms[kind]));
    }
    return new ProfileModel(definition.name, definition.canonicalPath, definition.scopes, sinks, entries);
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
    const unhandled: UnhandledSpec = { message: activations ? PATH_SCOPED_RULES : `${this.profile}: profile cannot represent on-demand rules` };
    return new ResolvedEntry(kind, body(shared), variants, true, unhandled);
  }

  public lowerMcp(mcp: HarnessDefinition['mcp']): { entry: ResolvedEntry; sink: { name: string; spec: SinkSpec } } {
    const options = {
      path: mcp.path, format: mcp.format, section: mcp.section, key: '{name}',
      ...(mcp.alternatePaths ? { alternatePaths: mcp.alternatePaths } : {}), ...(mcp.previousSections ? { previousSections: mcp.previousSections } : {}), ...(mcp.actions ? { actions: mcp.actions } : {}),
    };
    const output = withInferredEncoding(finalizeOutput({ ...options, sink: 'merge', sinkName: MCP_SINK, content: 'none' }));
    const resources = { resources: { path: mcp.resourcePath } };
    const variants = new Map<string, VariantSpec>(Object.entries(mcp.transports).map(([type, configuration]) => [type, { ...resources, outputs: [{ ...output, fields: configuration.fields }], when: `$mcp.transport.type == '${type}'` }]));
    const entry = new ResolvedEntry('mcp', { ...resources, outputs: [output] }, variants, true, TRANSPORT_UNSUPPORTED);
    return { entry, sink: { name: MCP_SINK, spec: { sink: 'merge', ...options } } };
  }

  public lowerBundle(bundle: HarnessDefinition['bundle']): ResolvedEntry {
    const output = finalizeOutput({ path: `${bundle.resourcePath}/BUNDLE.yaml`, sink: 'file', encoding: 'yaml', content: 'definition', related: false });
    const note = '{id}: installed as a portable dependency bundle; native plugin packages are not generated.';
    return new ResolvedEntry('bundle', { resources: { path: bundle.resourcePath }, outputs: [output], note }, new Map(), false);
  }

  private modeIs(mode: string): string { return `$rule.activation.mode == '${mode}'`; }
}
