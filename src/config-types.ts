import type { Data } from './types.js';

export type ConfigFileValue = Data | undefined;
export const CONVERTERS = ['not', 'string', 'environment-values', 'command-array', 'literal-string', 'literal-arguments', 'literal-environment', 'forwarded-environment', 'literal-headers', 'forwarded-headers', 'permission-actions'] as const;
export type ConfigConverter = typeof CONVERTERS[number];
export interface ConverterOptions { placeholder?: string; aliases?: Record<string, string>; unsupported?: string[]; separator?: string }
/**
 * A map with `$from` is a directive; every other map is a plain native object. Directive keys:
 * `$from` selects a value (a trailing `[]` makes the rest apply per element), `$use` projects it, `$map` looks it up
 * (`$key` picks the lookup key, `$else` is the fallback), `$unique` drops duplicates, `$default` and `$required`
 * cover an absent source, and `$convert`/`$options` name a built-in conversion.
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
  $convert?: ConfigConverter;
  $options?: ConverterOptions;
}
export interface PlainTemplate { [key: string]: ConfigValueTemplate }
export type ConfigValueTemplate = string | number | boolean | null | ConfigValueTemplate[] | DirectiveTemplate | PlainTemplate;
export interface ConfigDerivationOptions { resolve?: (value: string) => string; notes?: string[] }
export type ConfigFields = Record<string, ConfigValueTemplate>;
export interface ConfigConversionContext { resolve: (value: string) => string; notes: string[] }
export interface ConfigReferenceContext { resolve: (root: string, path: string[]) => ConfigFileValue }
