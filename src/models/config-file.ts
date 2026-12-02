import { isRecord, type Data, type DataMap } from '../types.js';
import type { ConfigDerivationOptions, ConfigFields, ConfigFileValue, ConfigValueTemplate, DirectiveTemplate, JoinTemplate } from '../config-types.js';
import { dataMap } from '../lib/validation.js';
import { hasAction, renderActions, sole } from '../lib/actions.js';
import { BooleanExpressionTemplate, ConfigFileTemplate, InterpolatedTextTemplate, LiteralValueTemplate, ObjectReferenceTemplate } from './config-file-template.js';

function immutable(value: Data): Data {
  if (value !== null && typeof value === 'object') {
    for (const child of Object.values(value)) immutable(child);
    Object.freeze(value);
  }
  return value;
}

const unsafe = new Set(['__proto__', 'prototype', 'constructor']);
/** Uppercase metadata every string offers: `LITERAL` has no `{action:arg}`; `ENV` is the variable of a sole `{env:NAME}`; `FORWARDED` says so. */
const TEXT_METADATA: Record<string, (text: string) => ConfigFileValue> = {
  LITERAL: text => !hasAction(text),
  ENV: text => sole(text),
  FORWARDED: text => sole(text) !== undefined,
};
const SKIP = Symbol('skip');
const DIRECTIVE_KEYS = ['$from', '$use', '$map', '$key', '$else', '$unique', '$default', '$required', '$when', '$assert', '$into'];

/** One level of lexical scope: the value `$from` selected (or one element of it) and its position. */
interface Frame { readonly value: ConfigFileValue; readonly index: number }
/** Innermost frame last. A frame adds names to the scope; every enclosing frame and bound object stays reachable. */
type Scope = readonly Frame[];

/** Owns an immutable document, its referenced objects, and its template handlers. */
export class ConfigFile {
  readonly #data: DataMap;
  readonly #path: string;
  readonly #references = new Map<string, ConfigFile | Data | undefined>();
  readonly #closed = new Set<string>();
  readonly #templates: ConfigFileTemplate[] = [new BooleanExpressionTemplate(), new InterpolatedTextTemplate(), new ObjectReferenceTemplate(), new LiteralValueTemplate()];

  public constructor(data: DataMap, root = 'file', filePath = '') {
    this.#data = immutable(structuredClone(dataMap(data, 'configuration'))) as DataMap;
    this.#path = filePath;
    this.bind(root, this);
  }
  protected get document(): DataMap { return this.#data; }
  public get filePath(): string { return this.#path; }
  public toObject(): DataMap { return structuredClone(this.#data); }
  /** `closed` makes the first path segment mandatory: `$name.unknown` is an error, not an absent value (for catalogs such as `$tools`). */
  public bind(name: string, value: ConfigFile | Data | undefined, closed = false): this {
    if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(name) || unsafe.has(name) || name === 'this' || name === 'index') throw new Error(`Unsafe reference name: ${name}`);
    if (value !== undefined && !(value instanceof ConfigFile)) dataMap({ value }, 'reference');
    this.#references.set(name, value instanceof ConfigFile ? value : structuredClone(value));
    if (closed) this.#closed.add(name); else this.#closed.delete(name);
    return this;
  }
  protected registerTemplate(template: ConfigFileTemplate): void { this.#templates.unshift(template); }

  public deriveValue(template: string): ConfigFileValue { return this.deriveString(template, []); }

  private deriveString(template: string, scope: Scope): ConfigFileValue {
    const handler = this.#templates.find(candidate => candidate.matches(template));
    if (!handler) throw new Error(`Unsupported template: ${template}`);
    return handler.deriveValue(template, { resolve: (root: string, path: string[]): ConfigFileValue => this.lookup(root, path, scope) });
  }

  /**
   * `$this` is the innermost selected value and `$index` its position. Any other name is a field of an enclosing
   * selected value or a bound object; being both is ambiguous and an error, never a silent shadow.
   */
  private lookup(root: string, path: string[], scope: Scope): ConfigFileValue {
    if (unsafe.has(root)) throw new Error(`Unsafe reference: ${root}`);
    if (root === 'this' || root === 'index') {
      const frame = scope.at(-1);
      if (!frame) throw new Error(`$${root} is only available inside $use or $map`);
      return root === 'index' ? frame.index : this.propertyValue(frame.value, path, 0);
    }
    const frame = [...scope].reverse().find(candidate => isRecord(candidate.value) && Object.hasOwn(candidate.value, root));
    const bound = this.#references.has(root);
    if (frame && bound) throw new Error(`Ambiguous reference $${root}: it is a field of the selected value and a bound object; use $this.${root}`);
    if (frame) return this.propertyValue((frame.value as DataMap)[root], path, 0);
    if (!bound) throw new Error(`Unknown object reference: $${root}`);
    const source = this.#references.get(root);
    const key = path[0]?.replace(/\[\]$/, '');
    if (key && this.#closed.has(root) && !(isRecord(source) && Object.hasOwn(source, key))) {
      throw new Error(`Unknown ${root} reference: $${root}.${key} (known: ${isRecord(source) ? Object.keys(source).join(', ') : ''})`);
    }
    return this.propertyValue(source instanceof ConfigFile ? source.toObject() : source, path, 0);
  }

  private propertyValue(value: ConfigFileValue, parts: string[], depth: number): ConfigFileValue {
    if (depth > 64) throw new Error('Template exceeds nesting limit');
    if (!parts.length) return value === undefined ? undefined : structuredClone(value);
    const [part, ...rest] = parts;
    if (typeof value === 'string' && !rest.length && Object.hasOwn(TEXT_METADATA, part)) return TEXT_METADATA[part](value);
    const repeated = part.endsWith('[]');
    const key = repeated ? part.slice(0, -2) : part;
    if (unsafe.has(key)) throw new Error(`Unsafe reference property: ${key}`);
    const child = !key ? value : isRecord(value) && Object.hasOwn(value, key) ? value[key] as Data : undefined;
    if (child === undefined) return undefined;
    if (!repeated) return this.propertyValue(child, rest, depth + 1);
    if (!Array.isArray(child)) throw new Error(`Expected an array at ${part}`);
    const items = child.map(item => this.propertyValue(item, rest, depth + 1)).filter((item): item is Data => item !== undefined);
    // Chained `[]` (`a[].b[]`) yields one flat list, like a stream, rather than a list of lists.
    return rest.some(next => next.endsWith('[]')) ? items.flat() : items;
  }

  public deriveFields(templates: ConfigFields, defaults: DataMap = {}, options: ConfigDerivationOptions = {}): DataMap {
    const derived = this.objectValue(templates, [], 0, options, defaults);
    return options.actions || options.install ? renderActions(derived, options.actions ?? {}, options.install ?? {}) as DataMap : derived;
  }
  private objectValue(templates: ConfigFields, scope: Scope, depth: number, options: ConfigDerivationOptions, defaults: DataMap = {}): DataMap {
    if (depth > 64) throw new Error('Template exceeds nesting limit');
    const result = structuredClone(defaults);
    for (const [target, template] of Object.entries(templates)) {
      if (target.startsWith('$')) throw new Error(`Unknown directive: ${target}`);
      const parts = target.split('.');
      if (parts.some(part => !part || unsafe.has(part))) throw new Error(`Unsafe target property: ${target}`);
      const value = this.templateValue(template, scope, depth + 1, options);
      if (value === undefined) continue;
      let current = result;
      for (const key of parts.slice(0, -1)) {
        if (!Object.hasOwn(current, key)) current[key] = {};
        const child = current[key];
        if (!isRecord(child)) throw new Error(`Conflicting target property: ${target}`);
        current = child as DataMap;
      }
      current[parts.at(-1)!] = value;
    }
    return result;
  }

  private templateValue(template: ConfigValueTemplate, scope: Scope, depth: number, options: ConfigDerivationOptions): ConfigFileValue {
    if (depth > 64) throw new Error('Template exceeds nesting limit');
    if (typeof template === 'string') return this.deriveString(template, scope);
    if (template === null || typeof template !== 'object') return template;
    // A list element written as a reference ending in `[]` is spliced in: `[$a, $b[]]` is `a` followed by every `b`.
    if (Array.isArray(template)) return template.flatMap(item => {
      const value = this.templateValue(item, scope, depth + 1, options);
      return value === undefined ? [] : typeof item === 'string' && item.endsWith('[]') && Array.isArray(value) ? value : [value];
    });
    if ('$join' in template) return this.join(template as JoinTemplate, scope);
    if ('$from' in template) return this.directive(template as DirectiveTemplate, scope, depth, options);
    return this.objectValue(template as Record<string, ConfigValueTemplate>, scope, depth + 1, options);
  }

  /** `$join` renders an array of scalars to one string: `prefix` then the items separated by `with`. */
  private join(template: JoinTemplate, scope: Scope): ConfigFileValue {
    for (const key of Object.keys(template)) if (!['$join', 'with', 'prefix'].includes(key)) throw new Error(`Unknown directive: ${key}`);
    if (typeof template.$join !== 'string' || typeof template.with !== 'string' || (template.prefix !== undefined && typeof template.prefix !== 'string')) throw new Error('$join requires a reference and a `with` separator (optional text `prefix`)');
    const source = this.deriveString(template.$join, scope);
    if (source === undefined) return undefined;
    if (!Array.isArray(source)) throw new Error(`Expected an array for ${template.$join}`);
    if (source.some(item => item !== null && typeof item === 'object')) throw new Error(`Cannot join structured items of ${template.$join}`);
    return source.length ? `${template.prefix ?? ''}${source.map(String).join(template.with)}` : '';
  }

  /**
   * `$from` selects. Each selected element (or the single value) then passes through `$assert`, `$when`, `$map`, `$use`
   * inside a new scope frame; `$into`, `$unique` and the fallbacks finish. A list result is spliced into the output list.
   */
  private directive(template: DirectiveTemplate, scope: Scope, depth: number, options: ConfigDerivationOptions): ConfigFileValue {
    for (const key of Object.keys(template)) if (!DIRECTIVE_KEYS.includes(key)) throw new Error(`Unknown directive: ${key}`);
    if ((template.$key !== undefined || template.$else !== undefined) && template.$map === undefined) throw new Error('$key and $else require $map');
    const entries = template.$from.endsWith('{}');
    const each = entries || template.$from.endsWith('[]');
    let value = this.deriveString(entries ? template.$from.slice(0, -2) : template.$from, scope);
    if (value === undefined && template.$default !== undefined) value = structuredClone(template.$default);
    if (value === undefined) {
      if (template.$required) throw new Error(`Missing template source: ${template.$from}`);
      return undefined;
    }
    if (entries) {
      if (!isRecord(value)) throw new Error(`Expected a map for ${template.$from}`);
      value = Object.entries(value).map(([name, entry]) => ({ name, value: entry as Data }));
    }
    const shaped = template.$use !== undefined || template.$map !== undefined || template.$when !== undefined || template.$assert !== undefined;
    if (shaped) {
      const test = (expression: string, inner: Scope): boolean => {
        const result = this.deriveString(expression, inner);
        if (typeof result !== 'boolean') throw new Error(`${expression} is not a boolean`);
        return result;
      };
      const mapOne = (selected: Data, inner: Scope): ConfigFileValue => {
        const key = template.$key === undefined ? selected : this.deriveString(template.$key, inner);
        if (typeof key !== 'string') throw new Error(`$map needs a string key, received ${JSON.stringify(key)}`);
        const table = template.$map!;
        if (Object.hasOwn(table, key)) {
          if (table[key] === null) { options.notes?.push(`${key}: no native equivalent; remains an operation requirement.`); return undefined; }
          return this.templateValue(table[key], inner, depth + 1, options);
        }
        if (template.$else === undefined) throw new Error(`Unmapped value: ${key}`);
        try { return this.templateValue(template.$else, inner, depth + 1, options); } catch (error) {
          throw new Error(`Unmapped value: ${key} (fallback failed: ${error instanceof Error ? error.message : String(error)})`, { cause: error });
        }
      };
      const shapeOne = (selected: Data, index: number): ConfigFileValue | typeof SKIP => {
        const inner: Scope = [...scope, { value: selected, index }];
        if (template.$assert !== undefined && !test(template.$assert, inner)) throw new Error(`Assertion failed: ${template.$assert}`);
        if (template.$when !== undefined && !test(template.$when, inner)) return SKIP;
        let result: ConfigFileValue = template.$map === undefined ? selected : mapOne(selected, inner);
        if (template.$use === undefined || result === undefined) return result;
        const use = (piece: Data, position: number): ConfigFileValue => this.templateValue(template.$use!, [...scope, { value: piece, index: position }], depth + 1, options);
        result = template.$map !== undefined && Array.isArray(result) ? result.map(use).filter((piece): piece is Data => piece !== undefined) : use(result, index);
        return result;
      };
      const located = (selected: Data, index: number): ConfigFileValue | typeof SKIP => {
        try { return shapeOne(selected, index); } catch (error) {
          const shown = typeof selected === 'string' ? selected : JSON.stringify(selected);
          throw new Error(`${template.$from}[${index}] (${shown}): ${error instanceof Error ? error.message : String(error)}`, { cause: error });
        }
      };
      if (each) {
        if (!Array.isArray(value)) throw new Error(`Expected an array for ${template.$from}`);
        const pieces: Data[] = [];
        value.forEach((selected, index) => {
          const piece = located(selected, index);
          if (piece === SKIP || piece === undefined) return;
          if (Array.isArray(piece) && template.$into === undefined) pieces.push(...piece); else pieces.push(piece);
        });
        value = pieces;
        if (template.$when !== undefined && pieces.length === 0) return undefined;
      } else {
        const piece = located(value, 0);
        if (piece === SKIP || piece === undefined) return undefined;
        value = piece;
      }
    }
    if (template.$into !== undefined) {
      if (!Array.isArray(value)) throw new Error('$into needs a list');
      value = Object.fromEntries(value.map(pair => {
        if (!Array.isArray(pair) || pair.length !== 2 || typeof pair[0] !== 'string') throw new Error('$into: object needs [name, value] pairs');
        return [pair[0], pair[1]];
      })) as DataMap;
    }
    if (template.$unique) {
      if (!Array.isArray(value)) throw new Error('$unique needs a list');
      const seen = new Set<string>();
      value = value.filter(item => { const key = JSON.stringify(item); return seen.has(key) ? false : (seen.add(key), true); });
    }
    return value;
  }
}
