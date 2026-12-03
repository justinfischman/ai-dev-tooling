import { isRecord, type DataMap, type Encoding, type FieldBinding } from '../types.js';
import type { JoinTemplate } from '../config-types.js';
import { finalizeOutput, INDEX_DEFAULTS, INDEX_PLACEHOLDERS, ResolvedEntry, type AppendSpec, type IndexSpec, type EntryBody, type OutputSpec, type SinkKind, type SinkSpec, type VariantSpec } from '../models/transform-model.js';
import { PathTemplate, VariableTemplate } from '../models/path-template.js';
import { dataMap, relativePath, slug } from './validation.js';
import type { HarnessKeys } from './contracts.js';
import { BindingProviders } from './binding-providers.js';

const SINK_KINDS: readonly string[] = ['file', 'aggregate', 'merge'];
const ENCODINGS: readonly string[] = ['markdown', 'toml', 'text', 'json', 'yaml'];
const TEXT_VARIABLES = ['id', 'name', 'kind', 'dir'];
const SECTION = /^[a-zA-Z_][a-zA-Z0-9_]*(\.[a-zA-Z_][a-zA-Z0-9_]*)*$/;

/** An output as written: `sink` is a built-in kind or the name of a `sinks:` entry. */
type WrittenOutput = Omit<OutputSpec, 'sink'> & { sink?: string };
/** One entry or variant as written; shorthand output keys are kept apart so the merge rules (decision 34) can see them. */
interface WrittenBody { outputs?: WrittenOutput[]; shorthand?: WrittenOutput; resources?: EntryBody['resources']; bindings?: EntryBody['bindings']; note?: string }

export function fieldBindings(value: unknown): Record<string, FieldBinding> {
  const fields = dataMap(value, 'fields');
  for (const target of Object.keys(fields)) {
    if (target.split('.').some(key => !/^[a-zA-Z_][a-zA-Z0-9_/-]*$/.test(key) || ['__proto__', 'constructor', 'prototype'].includes(key))) throw new Error(`Unsafe native field: ${target}`);
  }
  return fields as Record<string, FieldBinding>;
}

/** Omitted encodings follow the file extension; aggregated instruction files are plain text. */
export function inferredEncoding(target: string, aggregate: boolean): Encoding {
  const extension = /\.([a-z]+)$/.exec(target)?.[1];
  if (aggregate) return 'text';
  return extension === 'md' ? 'markdown' : extension === 'yml' ? 'yaml' : extension && ['toml', 'json', 'yaml'].includes(extension) ? extension as Encoding : 'text';
}

/** Fills an unset encoding from the output's path; both profile layouts lower through this so they yield the same model. */
export function withInferredEncoding(output: OutputSpec): OutputSpec {
  return output.encoding === undefined && output.path !== undefined ? { ...output, encoding: inferredEncoding(output.path, output.sink === 'aggregate') } : output;
}

/** Profile-level facts every template check needs. */
export interface ParseContext {
  profile: string;
  /** The profile's `dir`; `{dir}` is substituted while parsing, so the model holds no `{dir}`. */
  dir?: string;
  sinks: ReadonlyMap<string, SinkSpec>;
  /** Key whitelists read from the harness contract. */
  keys: HarnessKeys;
}

/** Parses new-layout entries (`transforms.<kind>` and `sinks:`) into resolved entries. */
export class EntryParser {
  public constructor(private readonly context: ParseContext) {}

  /** Named sinks: flat output keys plus the required `sink` kind. */
  public static sinks(value: unknown, profile: string, keys: HarnessKeys, dir?: string): Map<string, SinkSpec> {
    const result = new Map<string, SinkSpec>();
    const parser = new EntryParser({ profile, dir, keys, sinks: result });
    for (const [name, raw] of Object.entries(dataMap(value ?? {}, 'sinks'))) {
      const context = `${profile}.sinks.${name}`;
      slug(name, `${context} name`);
      if (SINK_KINDS.includes(name)) throw new Error(`${context}: sink names may not be file, aggregate or merge`);
      const written = parser.output(dataMap(raw, context), context);
      if (!written.sink || !SINK_KINDS.includes(written.sink)) throw new Error(`${context}: sink must be one of ${SINK_KINDS.join(', ')}`);
      result.set(name, { ...written, sink: written.sink as SinkKind });
    }
    return result;
  }

  public entry(kind: string, raw: DataMap): ResolvedEntry {
    const context = `${this.context.profile}.${kind}`;
    const base = this.body(raw, context, true);
    const abstract = !(base.outputs ?? (base.shorthand ? [base.shorthand] : [])).some(output => output.path !== undefined || output.fields !== undefined);
    const resolvedBase = this.resolve(base, context);
    if (!abstract) this.requirePaths(resolvedBase, context);
    const variants = new Map<string, VariantSpec>();
    for (const [name, written] of Object.entries(raw.variants === undefined ? {} : dataMap(raw.variants, `${context}.variants`))) {
      const label = `${context}.variants.${name}`;
      if (String(Number(name)) === name || /^-?\d+$/.test(name)) throw new Error(`${label}: variant names must not look like integers`);
      const object = dataMap(written, label);
      if (typeof object.when !== 'string' || !object.when.trim()) throw new Error(`${label}: when is required`);
      if (object.unsupported !== undefined) {
        if (typeof object.unsupported !== 'string' || !object.unsupported.trim()) throw new Error(`${label}.unsupported: expected the error message as non-empty text`);
        const extra = Object.keys(object).filter(key => key !== 'when' && key !== 'unsupported');
        if (extra.length) throw new Error(`${label}: unsupported cannot be combined with ${extra.join(', ')}`);
        variants.set(name, { when: object.when, unsupported: object.unsupported });
        continue;
      }
      const { when, ...rest } = object;
      const merged = this.resolve(this.merge(base, this.body(rest, label, false), label), label);
      this.requirePaths(merged, label);
      variants.set(name, { ...merged, when });
    }
    return new ResolvedEntry(kind, resolvedBase, variants, abstract);
  }

  private text(value: unknown, context: string, allowed = TEXT_VARIABLES): string {
    if (typeof value !== 'string' || !value) throw new Error(`${context}: expected non-empty text`);
    VariableTemplate.parse(value, allowed, context);
    return this.withDir(value, context);
  }

  private path(value: unknown, context: string): string {
    if (typeof value !== 'string') throw new Error(`${context}: expected a path`);
    return this.withDir(PathTemplate.of(value, PathTemplate.allowed, context).text, context);
  }

  private withDir(text: string, context: string): string {
    if (!text.includes('{dir}')) return text;
    if (this.context.dir === undefined) throw new Error(`${context}: {dir} is used but the profile declares no dir`);
    return text.replaceAll('{dir}', this.context.dir);
  }

  private output(raw: DataMap, context: string): WrittenOutput {
    for (const key of Object.keys(raw)) if (!this.context.keys.output.includes(key)) throw new Error(`${context}: unknown field ${key}`);
    const out: WrittenOutput = {};
    if (raw.path !== undefined) out.path = this.path(raw.path, `${context}.path`);
    if (raw.sink !== undefined) { if (typeof raw.sink !== 'string' || !raw.sink) throw new Error(`${context}.sink: expected a sink kind or name`); out.sink = raw.sink; }
    if (raw.encoding !== undefined) { if (typeof raw.encoding !== 'string' || !ENCODINGS.includes(raw.encoding)) throw new Error(`${context}: invalid encoding`); out.encoding = raw.encoding as Encoding; }
    if (raw.content !== undefined) { if (!['body', 'definition', 'none'].includes(String(raw.content))) throw new Error(`${context}.content: expected body, definition or none`); out.content = raw.content as OutputSpec['content']; }
    if (raw.contract !== undefined) { if (!['embed', 'omit'].includes(String(raw.contract))) throw new Error(`${context}.contract: expected embed or omit`); out.contract = raw.contract as OutputSpec['contract']; }
    for (const flag of ['entrypoint', 'related'] as const) if (raw[flag] !== undefined) { if (typeof raw[flag] !== 'boolean') throw new Error(`${context}.${flag}: expected boolean`); out[flag] = raw[flag]; }
    if (raw.fields !== undefined) out.fields = fieldBindings(raw.fields);
    if (raw.defaults !== undefined) out.defaults = dataMap(raw.defaults, `${context}.defaults`);
    if (raw.append !== undefined) out.append = this.append(raw.append, `${context}.append`);
    if (raw.index !== undefined) out.index = this.index(raw.index, `${context}.index`);
    if (raw.heading !== undefined) out.heading = this.text(raw.heading, `${context}.heading`);
    if (raw.format !== undefined) { if (raw.format !== 'json' && raw.format !== 'toml') throw new Error(`${context}.format: expected json or toml`); out.format = raw.format; }
    if (raw.section !== undefined) { if (typeof raw.section !== 'string' || !SECTION.test(raw.section) || raw.section.split('.').some(part => ['__proto__', 'constructor', 'prototype'].includes(part))) throw new Error(`${context}.section: invalid section`); out.section = raw.section; }
    if (raw.key !== undefined) out.key = this.text(raw.key, `${context}.key`);
    if (raw.alternatePaths !== undefined) out.alternatePaths = this.list(raw.alternatePaths, `${context}.alternatePaths`).map(item => this.path(item, `${context}.alternatePaths`));
    if (raw.previousSections !== undefined) out.previousSections = this.list(raw.previousSections, `${context}.previousSections`).map(item => { if (typeof item !== 'string' || !SECTION.test(item)) throw new Error(`${context}.previousSections: invalid section`); return item; });
    if (raw.actions !== undefined) {
      const actions = dataMap(raw.actions, `${context}.actions`);
      for (const [name, value] of Object.entries(actions)) if (value !== null && typeof value !== 'string') throw new Error(`${context}.actions.${name}: expected text or null`);
      out.actions = actions as Record<string, string | null>;
    }
    return out;
  }

  /** `index: { file, heading?, intro?, limit?, globs? }`; unset parts take `INDEX_DEFAULTS`. */
  private index(value: unknown, context: string): IndexSpec {
    const raw = dataMap(value, context);
    for (const key of Object.keys(raw)) if (!['file', 'heading', 'intro', 'limit', 'globs', 'format'].includes(key)) throw new Error(`${context}: unknown field ${key}`);
    if (typeof raw.format === 'string') for (const [, marker] of raw.format.matchAll(/\{\{\s*(\w*)\s*\}\}/g)) if (!(INDEX_PLACEHOLDERS as readonly string[]).includes(marker ?? '')) throw new Error(`${context}.format: unknown marker {{${marker}}}; use ${INDEX_PLACEHOLDERS.map(name => `{{${name}}}`).join(', ')}`);
    for (const key of ['intro', 'globs', 'format'] as const) if (raw[key] !== undefined && (typeof raw[key] !== 'string' || !raw[key])) throw new Error(`${context}.${key}: expected non-empty text`);
    if (raw.limit !== undefined && (typeof raw.limit !== 'number' || !Number.isInteger(raw.limit) || raw.limit < 1)) throw new Error(`${context}.limit: expected a positive integer`);
    if (typeof raw.globs === 'string' && !/^\$[A-Za-z_][A-Za-z0-9_]*(\.[A-Za-z_][A-Za-z0-9_]*)+$/.test(raw.globs)) throw new Error(`${context}.globs: expected a reference such as $rule.activation.paths`);
    return {
      file: this.path(raw.file, `${context}.file`),
      heading: raw.heading === undefined ? INDEX_DEFAULTS.heading : this.text(raw.heading, `${context}.heading`),
      intro: typeof raw.intro === 'string' ? raw.intro : INDEX_DEFAULTS.intro,
      limit: typeof raw.limit === 'number' ? raw.limit : INDEX_DEFAULTS.limit,
      ...(typeof raw.globs === 'string' ? { globs: raw.globs } : {}),
      ...(typeof raw.format === 'string' ? { format: raw.format } : {}),
    };
  }

  private list(value: unknown, context: string): unknown[] {
    if (!Array.isArray(value)) throw new Error(`${context}: expected a list`);
    return value;
  }

  private append(value: unknown, context: string): AppendSpec[] {
    return this.list(value, context).map((item, index) => {
      const label = `${context}[${index}]`;
      const spec = dataMap(item, label);
      for (const key of Object.keys(spec)) if (key !== 'when' && key !== 'text') throw new Error(`${label}: unknown field ${key}`);
      if (spec.when !== undefined && (typeof spec.when !== 'string' || !spec.when)) throw new Error(`${label}.when: expected a boolean expression`);
      const text = spec.text;
      if (typeof text !== 'string' && !(isRecord(text) && typeof text.$join === 'string' && typeof text.with === 'string')) throw new Error(`${label}.text: expected text or a $join directive`);
      return { ...(spec.when === undefined ? {} : { when: spec.when }), text: text as string | JoinTemplate };
    });
  }

  /** Keys of an entry or variant: entry keys, then output keys as the single-output shorthand. */
  private body(raw: DataMap, context: string, allowVariants: boolean): WrittenBody {
    for (const key of Object.keys(raw)) {
      if (key === 'variants' && !allowVariants) throw new Error(`${context}: variants cannot nest`);
      if (!this.context.keys.entry.includes(key) && !this.context.keys.output.includes(key)) throw new Error(`${context}: unknown field ${key}`);
    }
    const shorthandKeys = Object.keys(raw).filter(key => this.context.keys.output.includes(key));
    if (raw.outputs !== undefined && shorthandKeys.length) throw new Error(`${context}: outputs cannot be combined with output keys on the same level (${shorthandKeys.join(', ')})`);
    const body: WrittenBody = {};
    if (raw.outputs !== undefined) {
      const outputs = this.list(raw.outputs, `${context}.outputs`);
      if (!outputs.length) throw new Error(`${context}.outputs: expected at least one output`);
      body.outputs = outputs.map((item, index) => this.output(dataMap(item, `${context}.outputs[${index}]`), `${context}.outputs[${index}]`));
    } else if (shorthandKeys.length) body.shorthand = this.output(Object.fromEntries(shorthandKeys.map(key => [key, raw[key]])), context);
    if (raw.resources !== undefined) body.resources = this.resources(raw.resources, `${context}.resources`);
    if (raw.bindings !== undefined) body.bindings = this.bindings(raw.bindings, `${context}.bindings`);
    if (raw.note !== undefined) body.note = this.text(raw.note, `${context}.note`);
    return body;
  }

  private resources(value: unknown, context: string): NonNullable<EntryBody['resources']> {
    const raw = dataMap(value, context);
    for (const key of Object.keys(raw)) if (key !== 'path' && key !== 'mappings') throw new Error(`${context}: unknown field ${key}`);
    const mappings = raw.mappings === undefined ? undefined : Object.fromEntries(Object.entries(dataMap(raw.mappings, `${context}.mappings`)).map(([source, target]) => [relativePath(source), this.path(target, `${context}.mappings`)]));
    return { path: this.path(raw.path, `${context}.path`), ...(mappings ? { mappings } : {}) };
  }

  private bindings(value: unknown, context: string): NonNullable<EntryBody['bindings']> {
    const result: NonNullable<EntryBody['bindings']> = {};
    for (const [name, raw] of Object.entries(dataMap(value, context))) {
      if (!/^[A-Z][A-Z0-9_]*$/.test(name)) throw new Error(`${context}.${name}: binding names are upper case`);
      const binding = dataMap(raw, `${context}.${name}`);
      if (Object.keys(binding).some(key => key !== 'provider')) throw new Error(`${context}.${name}: only provider is allowed`);
      if (typeof binding.provider !== 'string' || !BindingProviders.has(binding.provider)) throw new Error(`${context}.${name}: unknown provider ${String(binding.provider)} (registered: ${BindingProviders.names().join(', ')})`);
      result[name] = { provider: binding.provider };
    }
    return result;
  }

  /** Decision 34: a variant's shorthand merges field by field into the base's single output; explicit outputs replace the base's. */
  private merge(base: WrittenBody, variant: WrittenBody, context: string): WrittenBody {
    const baseOutputs = base.outputs ?? (base.shorthand ? [base.shorthand] : []);
    let outputs: WrittenOutput[] | undefined = variant.outputs ?? (baseOutputs.length ? baseOutputs : undefined);
    if (variant.shorthand) {
      if (baseOutputs.length > 1) throw new Error(`${context}: output keys on a variant need a base with a single output, but the base has ${baseOutputs.length}; use outputs`);
      outputs = [{ ...(baseOutputs[0] ?? {}), ...variant.shorthand }];
    }
    const resources = variant.resources ?? base.resources;
    const bindings = { ...base.bindings, ...variant.bindings };
    const note = variant.note ?? base.note;
    return { ...(outputs ? { outputs } : {}), ...(resources ? { resources } : {}), ...(Object.keys(bindings).length ? { bindings } : {}), ...(note === undefined ? {} : { note }) };
  }

  /** Resolves each output's sink name, then applies output defaults and the extension-based encoding. */
  private resolve(body: WrittenBody, context: string): EntryBody {
    const outputs = (body.outputs ?? (body.shorthand ? [body.shorthand] : undefined))?.map((written, index) => {
      const label = `${context}.outputs[${index}]`;
      let spec: OutputSpec;
      if (written.sink !== undefined && !SINK_KINDS.includes(written.sink)) {
        const named = this.context.sinks.get(written.sink);
        if (!named) throw new Error(`${label}: unknown sink "${written.sink}" (defined sinks: ${[...this.context.sinks.keys()].join(', ') || 'none'}; built in: ${SINK_KINDS.join(', ')})`);
        const { sink: kind, ...options } = named;
        spec = { ...options, ...written, sink: kind, sinkName: written.sink };
      } else spec = { ...written, sink: written.sink as SinkKind | undefined };
      return withInferredEncoding(finalizeOutput(spec));
    });
    const { outputs: _written, shorthand: _short, ...rest } = body;
    return { ...rest, ...(outputs ? { outputs } : {}) };
  }

  private requirePaths(body: EntryBody, context: string): void {
    for (const [index, output] of (body.outputs ?? []).entries()) {
      if (output.path === undefined) throw new Error(`${context}.outputs[${index}]: path is required (directly or through its sink)`);
      if (output.sink === 'merge') for (const key of ['format', 'section', 'key'] as const) if (output[key] === undefined) throw new Error(`${context}.outputs[${index}]: merge sinks need ${key}`);
    }
    if (!body.outputs?.length) throw new Error(`${context}: no outputs; give the entry a path or outputs`);
  }
}
