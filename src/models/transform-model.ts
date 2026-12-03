import type { ConfigFileValue, ConfigReferenceContext, JoinTemplate } from '../config-types.js';
import { BooleanExpressionTemplate } from './config-file-template.js';
import type { DataMap, Encoding, FieldBinding, InstallationScope, ScopeLayout } from '../types.js';
import { ScopePathMapper } from './path-template.js';

export type SinkKind = 'file' | 'aggregate' | 'merge';
export interface MergeOptions { format: 'json' | 'toml'; section: string; key: string; alternatePaths?: string[]; previousSections?: string[]; actions?: Record<string, string | null> }
/** `text` is a string (scalar `{$ref}` interpolation) or a `$join` directive; it is added after the body, preceded by a blank line. */
export interface AppendSpec { when?: string; text: string | JoinTemplate }
/** The capsule index an output joins (design 10.2a): `file` is the aggregate file that lists it; the other fields are filled from `INDEX_DEFAULTS`. */
export const INDEX_PLACEHOLDERS = ['name', 'description', 'globs', 'path'] as const;
export interface IndexSpec { file: string; heading: string; intro: string; limit: number; /** Line template with `{{name}}`, `{{description}}`, `{{globs}}` and `{{path}}` markers; absent uses the built-in line. */ format?: string;/** Reference to the item's glob list, shown as `(applies to: ...)`; absent shows none. */ globs?: string }
export const INDEX_DEFAULTS: Pick<IndexSpec, 'heading' | 'intro' | 'limit'> = { heading: 'on-demand-rules', intro: 'Load a rule below when its description matches the task:', limit: 100 };
export interface OutputSpec extends Partial<MergeOptions> {
  path?: string; sink?: SinkKind; /** Name of the `sinks:` entry this output was resolved from; outputs sharing a name share one sink instance. */ sinkName?: string;
  encoding?: Encoding; content?: 'body' | 'definition' | 'none'; fields?: Record<string, FieldBinding>; defaults?: DataMap; append?: AppendSpec[];
  contract?: 'embed' | 'omit'; entrypoint?: boolean; related?: boolean; index?: IndexSpec; heading?: string;
}
export interface EntryBody { outputs?: OutputSpec[]; resources?: { path: string; mappings?: Record<string, string> }; bindings?: Record<string, { provider: string }>; note?: string }
/** A variant; `unsupported` (instead of outputs) declares the selected value deliberately not renderable: selecting it throws that message. */
export interface VariantSpec extends EntryBody { when: string; unsupported?: string }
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
/** A value of an item that no variant names and that lies outside the contract's coverage set, served by the concrete base. */
export interface FallbackValue { reference: string; value: string }
/** The body chosen for one item; `fallback` is set only for a value outside the coverage set (a value inside it uses a concrete base silently). */
export interface SelectedBody { body: EntryBody; fallback?: FallbackValue; variant?: string }

/**
 * One contract field a profile entry must handle (decision 29): the values it can take, as the `$kind.path` reference an item exposes.
 * `src/lib/coverage-derivation.ts` builds these from the kind contract; the model only holds and queries them.
 */
export class CoverageField {
  public constructor(public readonly reference: string, public readonly values: readonly string[]) {}

  /** True when `when` mentions this field at all (as a whole reference, not a longer one that shares its prefix). */
  public mentionedBy(when: string): boolean {
    return new RegExp(`${this.reference.replaceAll('$', '\\$').replaceAll('.', '\\.')}(?![A-Za-z0-9_.])`).test(when);
  }

  /** True when `when` holds for an item whose field has `value`; any other reference counts as absent (missing is never equal, a bare one is false). */
  public names(when: string, value: string): boolean {
    const context: ConfigReferenceContext = { resolve: (root, parts) => (`$${[root, ...parts].join('.')}` === this.reference ? value : undefined) };
    const expression = new BooleanExpressionTemplate();
    try { return expression.matches(when) && expression.deriveValue(when, context) === true; } catch { return false; }
  }
}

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
    /** The contract fields this entry's variants are checked against (empty until the loader attaches them). */
    public readonly coverage: readonly CoverageField[] = [],
  ) {}

  /** A copy that checks and reports against `coverage`. */
  public withCoverage(coverage: readonly CoverageField[]): ResolvedEntry {
    return new ResolvedEntry(this.kind, this.base, this.variants, this.isAbstract, coverage);
  }

  public get abstract(): boolean { return this.isAbstract; }

  /**
   * The first variant whose `when` holds (an `unsupported` one throws its message as written); else the base (concrete) or an error naming
   * what is unhandled (abstract).
   */
  public select(item: ItemView): SelectedBody {
    for (const [name, variant] of this.variants) {
      if (!item.matches(variant.when)) continue;
      if (variant.unsupported !== undefined) throw new Error(variant.unsupported);
      return { body: variant, variant: name };
    }
    if (this.isAbstract) throw new Error(this.strictMessage(item));
    return { body: this.base, ...this.outsideCoverage(item) };
  }

  /** The first coverage field whose item value is outside the set (a note), as `{ fallback }`; nothing when every value is inside it. */
  private outsideCoverage(item: ItemView): { fallback: FallbackValue } | undefined {
    for (const field of this.coverage) {
      const value = item.value(field.reference);
      if (value !== undefined && !field.values.includes(value)) return { fallback: { reference: field.reference, value } };
    }
    return undefined;
  }

  /** Error text for an abstract base: the kind, the value no variant names, and the variant to add. */
  private strictMessage(item: ItemView): string {
    const named = (field: CoverageField, value: string): boolean => [...this.variants.values()].some(variant => field.names(variant.when, value));
    const open = this.coverage.flatMap(field => { const value = item.value(field.reference); return value === undefined ? [] : [{ field, value, named: named(field, value) }]; });
    const pick = open.find(candidate => !candidate.named) ?? open[0];
    if (!pick) return `profile entry for ${this.kind} matches no variant and the base is abstract; add a variant whose when matches the item`;
    const { field, value } = pick;
    return `profile entry for ${this.kind}: ${field.reference.replace(`$${this.kind}.`, '')} "${value}" matches no variant and the base is abstract. Add under variants: ${value}: { when: "${field.reference} == '${value}'", fields: ... }`;
  }

  /**
   * Coverage values a variant-branched field leaves to the base, for `tools --check`: `fallbacks` are served by a concrete base and `unsupported` are values a variant declares unsupported (both information),
   * `failures` are values an abstract base cannot render (an error). A concrete field no variant tests is not a concern of the profile.
   */
  public coverageGaps(): { fallbacks: string[]; unsupported: string[]; failures: string[] } {
    const gaps = { fallbacks: [] as string[], unsupported: [] as string[], failures: [] as string[] };
    for (const field of this.coverage) {
      if (!this.isAbstract && ![...this.variants.values()].some(variant => field.mentionedBy(variant.when))) continue;
      for (const value of field.values) {
        const named = [...this.variants.values()].find(variant => field.names(variant.when, value));
        if (named?.unsupported !== undefined) gaps.unsupported.push(`${this.kind}: ${field.reference} "${value}" declared unsupported: ${named.unsupported}`);
        else if (named) continue;
        else if (this.isAbstract) gaps.failures.push(`${this.kind}: ${field.reference} "${value}" has no variant and the base is abstract; add under variants: ${value}: { when: "${field.reference} == '${value}'", fields: ... } or unsupported: "<message>"`);
        else gaps.fallbacks.push(`${this.kind}: ${field.reference} "${value}" has no variant; items with it use the default entry`);
      }
    }
    return gaps;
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
    return new ResolvedEntry(this.kind, body(this.base), new Map([...this.variants].map(([name, variant]) => [name, { ...body(variant), when: variant.when }])), this.abstract, this.coverage);
  }
}

function mapOutput<T extends OutputSpec>(output: T, mapper: ScopePathMapper): T {
  return {
    ...output,
    ...(output.path === undefined ? {} : { path: mapper.apply(output.path) }),
    ...(output.alternatePaths ? { alternatePaths: output.alternatePaths.map(item => mapper.apply(item)) } : {}),
    ...(output.index === undefined ? {} : { index: { ...output.index, file: mapper.apply(output.index.file) } }),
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

  /** Information lines for `tools --check`: values a concrete base serves by default and values declared unsupported. */
  public coverageInfo(): string[] { return [...this.entries.values()].flatMap(entry => { const gaps = entry.coverageGaps(); return [...gaps.fallbacks, ...gaps.unsupported]; }); }

  /** Errors for `tools --check`: values no variant handles under an abstract base (design 12.1). */
  public coverageProblems(): string[] { return [...this.entries.values()].flatMap(entry => entry.coverageGaps().failures); }

  /** Relocates every template (canonical path, entries, sinks) through the scope's mappings; no template is skipped. */
  public forScope(scope: InstallationScope): ProfileModel {
    const mapper = new ScopePathMapper(this.scopes[scope].pathMappings, this.dir);
    const sinks = new Map([...this.sinks].map(([name, sink]) => [name, mapOutput(sink, mapper)]));
    const entries = new Map([...this.entries].map(([kind, entry]) => [kind, entry.mapped(mapper)]));
    return new ProfileModel(this.name, mapper.apply(this.canonicalPath), this.scopes, sinks, entries, this.dir);
  }
}
