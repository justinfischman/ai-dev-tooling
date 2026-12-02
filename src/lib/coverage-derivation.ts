import { isRecord } from '../types.js';
import { CoverageField } from '../models/transform-model.js';

/** A JSON-schema object as the contracts spell it. */
type Schema = Record<string, unknown>;
/** What the contract's `coverage` annotation on one property says: opt out, explicit values, or nothing (derive). */
type Annotation = false | readonly string[] | undefined;

/**
 * Derives the coverage fields of a kind contract (decision 29): every `enum` property (also an array's `items.enum`) and every `oneOf`
 * discriminator (a property with `const` or `enum` in a branch, values unioned across branches). Top-level single-`const` properties
 * (`schemaVersion`, `kind`) are skipped. A `coverage` annotation on a property either opts it out (`coverage: false`) or lists its values; a
 * list must equal the values the schema itself gives, so it cannot drift from the contract, and stands alone only where the schema gives none.
 * Values are text; any other enum or const value is an error (opt the property out with `coverage: false`).
 */
export class CoverageDerivation {
  private readonly found: CoverageField[] = [];

  private constructor(private readonly kind: string) {}

  public static derive(kind: string, definition: Schema): CoverageField[] {
    const derivation = new CoverageDerivation(kind);
    derivation.walkProperties(definition, []);
    return derivation.found;
  }

  private walkProperties(schema: Schema, path: string[]): void {
    for (const [name, raw] of Object.entries(isRecord(schema.properties) ? schema.properties : {})) {
      if (!isRecord(raw)) continue;
      if (path.length === 0 && Object.hasOwn(raw, 'const') && !Array.isArray(raw.oneOf)) continue;
      this.walkProperty(raw, [...path, name]);
    }
  }

  private walkProperty(schema: Schema, path: string[]): void {
    const annotation = this.annotation(schema, path);
    if (annotation === false) return;
    const own = this.ownValues(schema, path);
    if (own !== undefined) { this.add(path, this.agreed(annotation, own, path)); return; }
    if (Array.isArray(schema.oneOf)) { this.walkBranches(schema.oneOf, path); return; }
    if (isRecord(schema.properties)) { this.walkProperties(schema, path); return; }
    if (annotation) this.add(path, annotation);
  }

  /** `enum` of the property, or of its array `items`. */
  private ownValues(schema: Schema, path: string[]): string[] | undefined {
    if (Array.isArray(schema.enum)) return this.texts(schema.enum, path);
    if (isRecord(schema.items) && Array.isArray(schema.items.enum)) return this.texts(schema.items.enum, path);
    return undefined;
  }

  /** Values per discriminator across the branches of a `oneOf`; a branch property's annotation opts the discriminator out or states its values. */
  private walkBranches(branches: unknown[], path: string[]): void {
    const keys = new Map<string, { values: Set<string>; annotation?: readonly string[]; off: boolean }>();
    for (const branch of branches) {
      for (const [key, raw] of Object.entries(isRecord(branch) && isRecord(branch.properties) ? branch.properties : {})) {
        if (!isRecord(raw)) continue;
        const where = [...path, key];
        const state = keys.get(key) ?? { values: new Set<string>(), off: false };
        keys.set(key, state);
        const annotation = this.annotation(raw, where);
        if (annotation === false) state.off = true;
        else if (annotation) state.annotation = annotation;
        if (Object.hasOwn(raw, 'const')) for (const value of this.texts([raw.const], where)) state.values.add(value);
        for (const value of this.ownValues(raw, where) ?? []) state.values.add(value);
      }
    }
    for (const [key, state] of keys) {
      if (state.off) continue;
      const values = this.agreed(state.annotation, [...state.values], [...path, key]);
      if (values.length) this.add([...path, key], values);
    }
  }

  /** The schema's own values, checked against an explicit list when there is one; the list alone when the schema gives none. */
  private agreed(annotation: Annotation, derived: readonly string[], path: string[]): readonly string[] {
    if (!annotation) return derived;
    if (derived.length && (annotation.length !== derived.length || !derived.every(value => annotation.includes(value)))) {
      throw new Error(`${path.join('.')}: coverage.values [${annotation.join(', ')}] must list exactly the schema values [${derived.join(', ')}]`);
    }
    return annotation;
  }

  private texts(values: unknown[], path: string[]): string[] {
    if (!values.every(value => typeof value === 'string')) throw new Error(`${path.join('.')}: coverage supports text values only; opt the property out with coverage: false`);
    return values as string[];
  }

  private annotation(schema: Schema, path: string[]): Annotation {
    if (!Object.hasOwn(schema, 'coverage')) return undefined;
    const coverage = schema.coverage;
    if (coverage === false) return false;
    if (isRecord(coverage) && Object.keys(coverage).every(key => key === 'values') && Array.isArray(coverage.values) && coverage.values.length && coverage.values.every(value => typeof value === 'string')) return coverage.values as string[];
    throw new Error(`${path.join('.')}: coverage must be false or { values: [text, ...] }`);
  }

  private add(path: string[], values: readonly string[]): void {
    this.found.push(new CoverageField(`$${this.kind}.${path.join('.')}`, values));
  }
}
