export const KINDS = ['agent', 'skill', 'rule', 'command', 'plugin', 'mcp'] as const;
export type Kind = typeof KINDS[number];
export type ItemId = `${Kind}:${string}`;
export const kindFolder = (kind: Kind): string => kind === 'mcp' ? 'mcp' : `${kind}s`;
export type Data = null | boolean | number | string | Data[] | DataMap;
export interface DataMap { [key: string]: Data }

export interface Resource { path: string; bytes: Buffer; executable: boolean }
export interface Tool {
  id: ItemId;
  kind: Kind;
  name: string;
  description: string;
  version: string;
  body: string;
  entryPath: string;
  resourceBase: string;
  metadata: DataMap;
  dependencies: ItemId[];
  resources: Resource[];
  digest: string;
}
export interface SourceSpec { location: string; root?: string; ref?: string }
export interface Collection {
  source: SourceSpec;
  revision?: string;
  items: Map<ItemId, Tool>;
}
export interface Selection { roots: ItemId[]; items: Tool[] }

export type Encoding = 'markdown' | 'toml' | 'text';
export interface FileTransform {
  path: string;
  encoding: Encoding;
  fields: Record<string, string>;
  defaults: DataMap;
  resourcePath?: string;
  aggregate?: boolean;
}
export interface Harness {
  schemaVersion: 1;
  name: string;
  transforms: Record<Exclude<Kind, 'plugin' | 'mcp'>, FileTransform>;
  plugin: 'bundle';
  mcp: { path: string; format: 'json' | 'toml'; section: string; dialect: 'standard' | 'codex' | 'opencode' };
  digest: string;
}
export interface OutputFile { path: string; bytes: Buffer; executable: boolean }
export interface ConfigOutput { path: string; format: 'json' | 'toml'; entries: DataMap; section: string }
export interface Projection { files: OutputFile[]; configs: ConfigOutput[]; notes: string[] }

export function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}
export function isErrno(error: unknown, code: string): boolean {
  return error instanceof Error && 'code' in error && error.code === code;
}
