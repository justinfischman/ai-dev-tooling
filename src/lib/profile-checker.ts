import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { isRecord, KINDS, type DataMap } from '../types.js';
import { resolveExtensions } from './extensions.js';
import { yamlMap } from './validation.js';

const BUILT_IN_SINKS: readonly string[] = ['file', 'aggregate', 'merge'];
const TEMPLATE_VARIABLES: readonly string[] = ['dir', 'kind', 'name', 'id'];
const CANONICAL_VARIABLES: readonly string[] = ['dir', 'kind', 'name'];
const BINDING_REFERENCE = /\$([a-z][a-z-]*)\.([A-Z][A-Za-z0-9_]*)/g;
const VARIABLE = /\{([^{}]*)\}/g;

/** A kind entry or variant: the keys the checks read. Anything else in the file is the parser's concern. */
type Body = Record<string, unknown>;

/** Every output-carrying part of a body: the shorthand at its own level, plus each `outputs[]` item. */
function outputsOf(body: Body): Body[] {
  return [body, ...(Array.isArray(body.outputs) ? body.outputs.filter(isRecord) : [])];
}

/** Text of a `when` condition with whitespace collapsed, split on top-level `&&` (clauses), or undefined when it uses `||`. */
function clauses(when: unknown): string[] | undefined {
  if (typeof when !== 'string' || when.includes('||')) return undefined;
  return when.split('&&').map(clause => clause.replace(/\s+/g, ' ').trim());
}

/** Deprecation notes for a profile's schema version; schemaVersion 1 is scheduled for removal. */
export function schemaVersionNotes(schemaVersion: number): string[] {
  return schemaVersion === 1 ? ['schemaVersion 1 is deprecated and will be removed; migrate to schemaVersion 2'] : [];
}

/**
 * Checks a profile file written for `tools --check` against the rules in docs/harness-transforms.md. Findings read
 * `<file>: <field path>: <what is wrong>; <fix>`. `problems()` fail the check; `notes()` are information only. The scan reads the
 * merged definition (extends resolved) and only the keys it names, so it neither depends on nor duplicates the parser.
 */
export class ProfileChecker {
  private readonly label: string;

  public constructor(private readonly definition: DataMap, file: string) {
    this.label = path.basename(file);
  }

  /** The merged definition of a profile file (extends and imports resolved). */
  public static async forFile(file: string): Promise<ProfileChecker> {
    return new ProfileChecker(await resolveExtensions(yamlMap(await readFile(file, 'utf8'), file)), file);
  }

  private get transforms(): Body { return isRecord(this.definition.transforms) ? this.definition.transforms : {}; }
  private get sinkNames(): string[] { return isRecord(this.definition.sinks) ? Object.keys(this.definition.sinks) : []; }

  /** Applies to the new layout only (schemaVersion 2); an old-layout profile has no `transforms` entries to check. */
  private get applies(): boolean { return this.definition.schemaVersion === 2; }

  /** `[path, body]` for every entry and every variant, with variant bodies as written. */
  private *bodies(): Generator<{ kind: string; path: string; body: Body; entry: Body }> {
    for (const [kind, written] of Object.entries(this.transforms)) {
      if (!isRecord(written)) continue;
      yield { kind, path: `transforms.${kind}`, body: written, entry: written };
      for (const [name, variant] of Object.entries(isRecord(written.variants) ? written.variants : {})) {
        if (isRecord(variant)) yield { kind, path: `transforms.${kind}.variants.${name}`, body: variant, entry: written };
      }
    }
  }

  /** Errors that make the profile unusable. */
  public problems(): string[] {
    if (!this.applies) return [];
    return [...this.missingKinds(), ...this.unknownSinks(), ...this.unknownVariables(), ...this.unknownBindings()];
  }

  /** Advisory findings that do not fail the check. */
  public notes(): string[] {
    return [...schemaVersionNotes(Number(this.definition.schemaVersion)), ...(this.applies ? [...this.shadowedVariants(), ...this.uncarriedFields()] : [])];
  }

  private missingKinds(): string[] {
    const present = Object.keys(this.transforms);
    return KINDS.filter(kind => this.transforms[kind] === undefined).map(kind =>
      `${this.label}: no transform entry for kind "${kind}" (kinds present: ${present.join(', ') || 'none'}). Add under transforms: ${kind}: { path: "${this.definition.dir === undefined ? '' : '{dir}/'}${kind}s/{name}.md" }`);
  }

  private unknownSinks(): string[] {
    const defined = [...this.sinkNames, ...BUILT_IN_SINKS];
    const found: string[] = [];
    for (const { path: at, body } of this.bodies()) {
      outputsOf(body).forEach((output, index) => {
        if (typeof output.sink !== 'string' || defined.includes(output.sink)) return;
        const field = index === 0 ? `${at}.sink` : `${at}.outputs[${index - 1}].sink`;
        found.push(`${this.label}: ${field}: unknown sink "${output.sink}"; defined sinks: ${this.sinkNames.join(', ') || 'none'} (built in: ${BUILT_IN_SINKS.join(', ')}). Fix the name or add it under sinks:`);
      });
    }
    return found;
  }

  private unknownVariables(): string[] {
    const found: string[] = [];
    const scan = (value: unknown, field: string, allowed: readonly string[]): void => {
      if (typeof value !== 'string') return;
      for (const [, name] of value.matchAll(VARIABLE)) {
        if (!allowed.includes(name)) found.push(`${this.label}: ${field}: unknown variable {${name}}; allowed: ${allowed.map(item => `{${item}}`).join(' ')}. Fix the spelling or use an allowed variable`);
      }
    };
    scan(this.definition.canonicalPath, 'canonicalPath', CANONICAL_VARIABLES);
    for (const [name, sink] of Object.entries(isRecord(this.definition.sinks) ? this.definition.sinks : {})) {
      if (isRecord(sink)) scan(sink.path, `sinks.${name}.path`, TEMPLATE_VARIABLES);
    }
    for (const { path: at, body } of this.bodies()) {
      outputsOf(body).forEach((output, index) => scan(output.path, index === 0 ? `${at}.path` : `${at}.outputs[${index - 1}].path`, TEMPLATE_VARIABLES));
      if (isRecord(body.resources)) scan(body.resources.path, `${at}.resources.path`, TEMPLATE_VARIABLES);
    }
    return found;
  }

  /** Bindings an entry declares: the base's, plus the variant's own. */
  private declaredBindings(entry: Body, body: Body): string[] {
    return [...new Set([entry, body].flatMap(part => isRecord(part.bindings) ? Object.keys(part.bindings) : []))];
  }

  private unknownBindings(): string[] {
    const found: string[] = [];
    for (const { kind, path: at, body, entry } of this.bodies()) {
      const known = this.declaredBindings(entry, body);
      for (const output of outputsOf(body)) {
        for (const section of ['fields', 'defaults', 'append'] as const) {
          const value = output[section];
          if (!isRecord(value)) continue;
          for (const [key, written] of Object.entries(value)) {
            for (const [token, owner, name] of JSON.stringify(written).matchAll(BINDING_REFERENCE)) {
              if (owner !== kind || known.includes(name)) continue;
              found.push(`${this.label}: ${at}.${section}.${key}: unknown binding "${token}"; known: ${known.join(', ') || 'none'}. Declare it under ${at}.bindings or fix the name`);
            }
          }
        }
      }
    }
    return found;
  }

  /** A variant is dead when an earlier one needs only clauses the later one also requires: selection is first-match. */
  private shadowedVariants(): string[] {
    const found: string[] = [];
    for (const [kind, written] of Object.entries(this.transforms)) {
      if (!isRecord(written) || !isRecord(written.variants)) continue;
      const seen: { name: string; clauses: string[] }[] = [];
      for (const [name, variant] of Object.entries(written.variants)) {
        const own = isRecord(variant) ? clauses(variant.when) : undefined;
        if (own === undefined) continue;
        const earlier = seen.find(prior => prior.clauses.every(clause => own.includes(clause)));
        if (earlier) found.push(`${this.label}: transforms.${kind}.variants.${name}.when: variant "${name}" can never match, because earlier variant "${earlier.name}" already matches every item it would. Reorder them, narrow "${earlier.name}", or remove "${name}"`);
        seen.push({ name, clauses: own });
      }
    }
    return found;
  }

  /** Fields written for a kind where no entry or variant has a path or sink to carry them. */
  private uncarriedFields(): string[] {
    const found: string[] = [];
    for (const [kind, written] of Object.entries(this.transforms)) {
      if (!isRecord(written)) continue;
      const parts = [...this.bodies()].filter(part => part.kind === kind);
      const carries = parts.some(({ body, entry }) => [entry, body].some(part => outputsOf(part).some(output => output.path !== undefined || output.sink !== undefined)));
      const fields = parts.some(({ body }) => outputsOf(body).some(output => isRecord(output.fields) && Object.keys(output.fields).length > 0));
      if (fields && !carries) found.push(`${this.label}: transforms.${kind}.fields: kind "${kind}" writes fields but no entry or variant has a path or sink, so no output can carry them. Add a path or sink, or remove the fields`);
    }
    return found;
  }
}
