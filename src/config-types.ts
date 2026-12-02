import type { Data } from './types.js';

export type ConfigFileValue = Data | undefined;
/**
 * A map with `$from` is a directive; every other map is a plain native object. Directive keys:
 * `$from` selects a value (a trailing `[]` makes the rest apply per element), `$use` projects it, `$map` looks it up
 * (`$key` picks the lookup key, `$else` is the fallback), `$unique` drops duplicates, `$default` and `$required`
 * cover an absent source. A trailing `{}` in `$from` iterates a map as `{name, value}` entries. Per element, `$when`
 * filters, `$assert` must hold, `$map` then `$use` reshape, and `$into: object` collects `[name, value]` pairs into a map.
 */
export interface DirectiveTemplate {
  $from: string;
  $use?: ConfigValueTemplate;
  $map?: Record<string, ConfigValueTemplate>;
  $key?: string;
  $else?: ConfigValueTemplate;
  $unique?: boolean;
  $default?: Data;
  $required?: boolean;
  $when?: string;
  $assert?: string;
  $into?: 'object';
}
/** Renders an array of scalars as one string: `{ $join: $rule.activation.paths, with: ", ", prefix: "Applies to: " }`. An absent source gives no value; an empty array gives an empty string (no prefix). */
export interface JoinTemplate { $join: string; with: string; prefix?: string }
export interface PlainTemplate { [key: string]: ConfigValueTemplate }
export type ConfigValueTemplate = string | number | boolean | null | ConfigValueTemplate[] | DirectiveTemplate | JoinTemplate | PlainTemplate;
export interface ConfigDerivationOptions {
  /** Native spelling of each `{name:arg}` action (`<arg>` is the argument); applied to the derived value when present. */
  actions?: Record<string, string | null>;
  /** Actions resolved while installing (for example `path`), identical for every harness. */
  install?: Record<string, (argument: string) => string>;
  notes?: string[];
}
export type ConfigFields = Record<string, ConfigValueTemplate>;
export interface ConfigReferenceContext { resolve: (root: string, path: string[]) => ConfigFileValue }
