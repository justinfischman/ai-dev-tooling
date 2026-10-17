import type { Data } from './types.js';

export type ConfigFileValue = Data | undefined;
export const CONVERTERS = ['not', 'string', 'environment-values', 'command-array', 'literal-string', 'literal-arguments', 'literal-environment', 'forwarded-environment', 'literal-headers', 'forwarded-headers', 'permission-actions'] as const;
export type ConfigConverter = typeof CONVERTERS[number];
export interface ConverterOptions { placeholder?: string; aliases?: Record<string, string>; unsupported?: string[]; separator?: string }
export interface ConfigFieldTemplate {
  from: string;
  items?: Record<string, ConfigValueTemplate>;
  use?: ConfigConverter;
  options?: ConverterOptions;
  required?: boolean;
  default?: Data;
}
export type ConfigValueTemplate = string | number | boolean | null | ConfigValueTemplate[] | ConfigFieldTemplate |
  { properties: Record<string, ConfigValueTemplate> } | { literal: Data };
export interface ConfigDerivationOptions { resolve?: (value: string) => string; notes?: string[] }
export type ConfigFields = Record<string, ConfigValueTemplate>;
export interface ConfigConversionContext { resolve: (value: string) => string; notes: string[] }
export interface ConfigReferenceContext { resolve: (root: string, path: string[]) => ConfigFileValue }
