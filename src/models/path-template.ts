import path from 'node:path';
import { relativePath } from '../lib/validation.js';

/** Variables a template may name: `{name}` and `{kind}` and `{id}` come from the item, `{dir}` from the profile. */
export type TemplateVariables = Readonly<Record<string, string>>;

/** Text with `{variable}` placeholders; the allowed variable names are fixed when it is parsed. */
export class VariableTemplate {
  private static readonly token = /\{([A-Za-z][A-Za-z0-9]*)\}/g;
  protected constructor(public readonly text: string, public readonly variables: readonly string[]) {}

  /** Throws when `text` uses a placeholder outside `allowed` or leaves a stray brace. */
  public static parse(text: string, allowed: readonly string[], context = 'template'): VariableTemplate {
    const used = [...text.matchAll(VariableTemplate.token)].map(match => match[1]);
    const unknown = used.find(name => !allowed.includes(name));
    if (unknown !== undefined) throw new Error(`${context}: unknown token {${unknown}} in "${text}" (allowed: ${allowed.map(name => `{${name}}`).join(', ')})`);
    if (/[{}]/.test(text.replace(VariableTemplate.token, ''))) throw new Error(`${context}: stray brace in "${text}"`);
    return new VariableTemplate(text, [...new Set(used)]);
  }

  /** Replaces every placeholder; each used variable must be supplied. */
  public expand(values: TemplateVariables): string {
    return this.text.replace(VariableTemplate.token, (_match, name: string) => {
      const value = values[name];
      if (value === undefined) throw new Error(`Missing value for {${name}} in "${this.text}"`);
      return value;
    });
  }

  /** Replaces only the supplied variables and keeps the rest as placeholders. */
  protected partial(values: TemplateVariables): string {
    return this.text.replace(VariableTemplate.token, (match, name: string) => values[name] ?? match);
  }
}

/** A relative path with placeholders. Value object: every operation returns a new template. */
export class PathTemplate extends VariableTemplate {
  public static readonly allowed = ['name', 'dir'] as const;

  protected constructor(text: string, variables: readonly string[]) { super(text, variables); }

  /** Validates the template as a safe relative path; `allowed` defaults to `{name}` and `{dir}`. */
  public static of(text: string, allowed: readonly string[] = PathTemplate.allowed, context = 'path'): PathTemplate {
    relativePath(text);
    const parsed = VariableTemplate.parse(text, allowed, context);
    return new PathTemplate(parsed.text, parsed.variables);
  }

  /** Expands and re-validates, so a variable value can never make the result unsafe. */
  public override expand(values: TemplateVariables): string { return relativePath(super.expand(values)); }

  /** Fixes some variables now (for example the profile's `{dir}`) and keeps the rest open. */
  public with(values: TemplateVariables): PathTemplate {
    const text = this.partial(values);
    relativePath(text);
    return new PathTemplate(text, this.variables.filter(name => values[name] === undefined));
  }

  /**
   * Applies the scope's path mappings: the longest source prefix that equals the path or a leading directory of it is replaced.
   * Mappings see the path after `{dir}` is fixed (use `with({ dir })` first); placeholders left in the path are untouched.
   */
  public mapped(mappings: Readonly<Record<string, string>>): PathTemplate {
    const prefix = Object.keys(mappings).sort((a, b) => b.length - a.length).find(candidate => this.text === candidate || this.text.startsWith(`${candidate}/`));
    if (prefix === undefined) return this;
    const text = relativePath(path.posix.normalize(`${mappings[prefix]}${this.text.slice(prefix.length)}`));
    return new PathTemplate(text, this.variables);
  }
}

/** Relocates every path of a profile for one install scope: fixes `{dir}`, then applies the scope's mappings. */
export class ScopePathMapper {
  public constructor(private readonly mappings: Readonly<Record<string, string>>, private readonly dir?: string) {}

  public apply(template: string): string {
    const parsed = PathTemplate.of(template, [...PathTemplate.allowed, 'kind', 'id']);
    return (this.dir === undefined ? parsed : parsed.with({ dir: this.dir })).mapped(this.mappings).text;
  }
}
