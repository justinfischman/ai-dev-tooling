import type { ConfigFileValue, JoinTemplate } from '../config-types.js';
import type { DataMap, Encoding, FieldBinding, InstallationScope, ScopeLayout } from '../types.js';
import { ScopePathMapper } from './path-template.js';

export type SinkKind = 'file' | 'aggregate' | 'merge';
export interface MergeOptions { format: 'json' | 'toml'; section: string; key: string; alternatePaths?: string[]; previousSections?: string[]; actions?: Record<string, string | null> }
/** `text` is a string (scalar `{$ref}` interpolation) or a `$join` directive; it is added after the body, preceded by a blank line. */
export interface AppendSpec { when?: string; text: string | JoinTemplate }
export interface OutputSpec extends Partial<MergeOptions> {
  path?: string; sink?: SinkKind; /** Name of the `sinks:` entry this output was resolved from; outputs sharing a name share one sink instance. */ sinkName?: string;
  encoding?: Encoding; content?: 'body' | 'definition' | 'none'; fields?: Record<string, FieldBinding>; defaults?: DataMap; append?: AppendSpec[];
  contract?: 'embed' | 'omit'; entrypoint?: boolean; related?: boolean; index?: string; heading?: string;
}
export interface EntryBody { outputs?: OutputSpec[]; resources?: { path: string; mappings?: Record<string, string> }; bindings?: Record<string, { provider: string }>; note?: string }
export interface VariantSpec extends EntryBody { when: string }
/** A profile entry before variants are merged: shorthand output keys already lowered to `outputs[0]`. */
export interface TransformEntry extends EntryBody { variants?: Record<string, VariantSpec> }
export interface SinkSpec extends Partial<OutputSpec> { sink: SinkKind }

/** What an entry needs from the item it is selecting for. */
export interface ItemView {
  /** Evaluates a profile boolean expression (`$rule.activation.mode == 'on-demand'`). */
  matches(expression: string): boolean;
  /** The scalar a reference resolves to, as text; undefined when absent. */
  value(reference: string): string | undefined;
}
/** The body chosen for one item; `fallback` is true when a concrete base served an item no variant handles. */
export interface SelectedBody { body: EntryBody; fallback: boolean; variant?: string }
/** Error text for an item no variant handles when the base is abstract; `{value}` is the item's `reference`, upper-cased when `upper`. */
export interface UnhandledSpec { message: string; reference?: string; upper?: boolean }

/** Outputs always carry these defaults (decision 35); encoding is left alone, since inference needs the final path. */
export function finalizeOutput(output: OutputSpec): OutputSpec {
  const entrypoint = output.entrypoint ?? false;
  return { ...output, sink: output.sink ?? 'file', content: output.content ?? 'body', contract: output.contract ?? 'omit', entrypoint, related: output.related ?? entrypoint };
}

/** Wraps a bound config file (`Harness.forItem`) as the view an entry selects against. */
export class ConfigItemView implements ItemView {
  public constructor(private readonly file: { deriveValue(template: string): ConfigFileValue }) {}
  public matches(expression: string): boolean {
    const result = this.file.deriveValue(expression);
    if (typeof result !== 'boolean') throw new Error(`${expression} is not a boolean`);
    return result;
  }
  public value(reference: string): string | undefined {
    const result = this.file.deriveValue(reference);
    return result === undefined || result === null || typeof result === 'object' ? undefined : String(result);
  }
}

/** One kind's declaration: a base plus ordered variants (already merged field by field over the base). */
export class ResolvedEntry {
  public constructor(
    public readonly kind: string,
    public readonly base: EntryBody,
    public readonly variants: ReadonlyMap<string, VariantSpec>,
    /** True when the base states no `path` and no `fields` of its own: values no variant handles are errors. */
    private readonly isAbstract: boolean,
    private readonly unhandled?: UnhandledSpec,
  ) {}

  public get abstract(): boolean { return this.isAbstract; }

  /** The first variant whose `when` holds; else the base (concrete) or an error naming what is unhandled (abstract). */
  public select(item: ItemView): SelectedBody {
    for (const [name, variant] of this.variants) if (item.matches(variant.when)) return { body: variant, fallback: false, variant: name };
    if (this.isAbstract) throw new Error(this.unhandledMessage(item));
    return { body: this.base, fallback: this.variants.size > 0 };
  }

  private unhandledMessage(item: ItemView): string {
    if (!this.unhandled) return `profile entry for ${this.kind} has no variant for this item`;
    const raw = this.unhandled.reference ? item.value(this.unhandled.reference) ?? '' : '';
    return this.unhandled.message.replaceAll('{value}', this.unhandled.upper ? raw.toUpperCase() : raw);
  }

  /** Every body of the entry (base, then variants), for consumers that need all declared outputs. */
  public bodies(): EntryBody[] { return [this.base, ...this.variants.values()]; }

  /** A copy with every path relocated through `mapper`. */
  public mapped(mapper: ScopePathMapper): ResolvedEntry {
    const body = (source: EntryBody): EntryBody => ({
      ...source,
      ...(source.outputs ? { outputs: source.outputs.map(output => mapOutput(output, mapper)) } : {}),
      ...(source.resources ? { resources: { path: mapper.apply(source.resources.path), ...(source.resources.mappings ? { mappings: Object.fromEntries(Object.entries(source.resources.mappings).map(([from, to]) => [from, mapper.apply(to)])) } : {}) } } : {}),
    });
    return new ResolvedEntry(this.kind, body(this.base), new Map([...this.variants].map(([name, variant]) => [name, { ...body(variant), when: variant.when }])), this.abstract, this.unhandled);
  }
}

function mapOutput<T extends OutputSpec>(output: T, mapper: ScopePathMapper): T {
  return {
    ...output,
    ...(output.path === undefined ? {} : { path: mapper.apply(output.path) }),
    ...(output.alternatePaths ? { alternatePaths: output.alternatePaths.map(item => mapper.apply(item)) } : {}),
    ...(output.index === undefined ? {} : { index: mapper.apply(output.index) }),
  };
}

/** The one in-memory form both loaders produce and the renderer reads. */
export class ProfileModel {
  public constructor(
    public readonly name: string,
    public readonly canonicalPath: string,
    public readonly scopes: Record<InstallationScope, ScopeLayout>,
    public readonly sinks: ReadonlyMap<string, SinkSpec>,
    public readonly entries: ReadonlyMap<string, ResolvedEntry>,
    public readonly dir?: string,
  ) {}

  /** Relocates every template (canonical path, entries, sinks) through the scope's mappings; no template is skipped. */
  public forScope(scope: InstallationScope): ProfileModel {
    const mapper = new ScopePathMapper(this.scopes[scope].pathMappings, this.dir);
    const sinks = new Map([...this.sinks].map(([name, sink]) => [name, mapOutput(sink, mapper)]));
    const entries = new Map([...this.entries].map(([kind, entry]) => [kind, entry.mapped(mapper)]));
    return new ProfileModel(this.name, mapper.apply(this.canonicalPath), this.scopes, sinks, entries, this.dir);
  }
}
