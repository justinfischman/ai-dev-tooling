import type { TransformExpression } from './transform-types.js';
import type { Definition } from './definitions/index.js';
export const KINDS = ['agent', 'skill', 'rule', 'command', 'plugin', 'mcp'] as const;
export type Kind = typeof KINDS[number];
export type EntityId = `${Kind}:${string}`;
export const kindFolder = (kind: Kind): string => kind === 'mcp' ? 'mcp' : `${kind}s`;
export type Data = null | boolean | number | string | Data[] | DataMap;
export interface DataMap { [key: string]: Data }

export interface Resource { path: string; bytes: Buffer; executable: boolean }
export interface EntityPackage<D extends Definition = Definition> {
  id: `${D['kind']}:${string}`;
  definition: D;
  entryPath: string;
  resourceBase: string;
  dependencies: EntityId[];
  resources: Resource[];
  digest: string;
}
export interface SourceSpec { location: string; root?: string; ref?: string }
export interface Collection {
  source: SourceSpec;
  revision?: string;
  items: Map<EntityId, EntityPackage>;
}
export interface Selection { roots: EntityId[]; items: EntityPackage[] }

export type Encoding = 'markdown' | 'toml' | 'text' | 'json' | 'yaml';
export type FieldBinding = TransformExpression | string | { source: string; transform?: 'not' | 'string' };
export interface FileTransform {
  path: string;
  encoding: Encoding;
  fields: Record<string, FieldBinding>;
  defaults: DataMap;
  resourcePath?: string;
  aggregate?: boolean;
  checks?: TransformExpression[];
  onDemandPath?: string;
  companions?: CompanionTransform[];
}
export interface CompanionTransform { path: string; encoding: 'yaml'; fields: Record<string, FieldBinding> }
export interface HarnessDefinition {
  schemaVersion: 1;
  name: string;
  canonicalPath: string;
  advisoryFields: Record<Kind, string[]>;
  transforms: Record<Exclude<Kind, 'plugin' | 'mcp'>, FileTransform>;
  plugin: { mode: 'bundle'; resourcePath: string };
  mcp: { alternatePaths?: string[]; path: string; resourcePath: string; format: 'json' | 'toml'; section: string; fields: Record<string, FieldBinding>; previousSections?: string[] };
}
export interface Harness extends HarnessDefinition { digest: string }
export interface OutputFile { managedBlock?: boolean; path: string; bytes: Buffer; executable: boolean }
export interface ConfigOutput { alternatePaths?: string[]; previousSections?: string[]; path: string; format: 'json' | 'toml'; entries: DataMap; section: string }
export interface Projection { files: OutputFile[]; configs: ConfigOutput[]; notes: string[] }

export function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}
export function isErrno(error: unknown, code: string): boolean {
  return error instanceof Error && 'code' in error && error.code === code;
}
