import type { AgenticDevItem } from './models/agentic-dev-item.js';
import type { ConfigValueTemplate } from './config-types.js';
export type { Harness } from './models/harness.js';
import type { Definition } from './definitions/index.js';
export const KINDS = ['agent', 'skill', 'rule', 'command', 'bundle', 'mcp'] as const;
export type Kind = typeof KINDS[number];
/** Kinds rendered through a profile's `transforms` entry; bundle and mcp have their own profile blocks. */
export type ContentKind = Exclude<Kind, 'bundle' | 'mcp'>;
export type EntityId = `${Kind}:${string}`;
export const kindFolder = (kind: Kind): string => kind === 'mcp' ? 'mcp' : `${kind}s`;
export type Data = null | boolean | number | string | Data[] | DataMap;
export interface DataMap { [key: string]: Data }

export interface DirectoryPackage { type: 'directory'; entrypoint: string; directories: string[]; files: string[] }
export interface Resource { path: string; bytes: Buffer; executable: boolean }
export interface EntityPackage<D extends Definition = Definition> {
  id: `${D['kind']}:${string}`;
  definition: D;
  entryPath: string;
  resourceBase: string;
  dependencies: EntityId[];
  resources: Resource[];
  directories?: string[];
  digest: string;
}
export interface SourceSpec { location: string; root?: string; ref?: string }
export interface Collection {
  source: SourceSpec;
  revision?: string;
  items: Map<EntityId, AgenticDevItem>;
}
export interface Selection { roots: EntityId[]; items: AgenticDevItem[] }

export type Encoding = 'markdown' | 'toml' | 'text' | 'json' | 'yaml';
export type FieldBinding = ConfigValueTemplate;
export interface FileTransform {
  path: string;
  encoding: Encoding;
  fields: Record<string, FieldBinding>;
  defaults: DataMap;
  resourcePath?: string;
  resourceMappings?: Record<string, string>;
  aggregate?: boolean;
  /** Append the canonical definition contract to the rendered body; the byte-identical copy under `canonicalPath` stays either way. Defaults to true. */
  embedContract?: boolean;
  supportedActivations?: ('always' | 'on-demand' | 'paths')[];
  onDemandPath?: string;
  companions?: CompanionTransform[];
}
export interface CompanionTransform { path: string; encoding: 'yaml'; fields: Record<string, FieldBinding> }
export type InstallationScope = 'project' | 'global';
export interface ScopeLayout { root: string; pathMappings: Record<string, string> }
/** Where a harness stores session transcripts and which JSON paths hold per-call token counts. Globs are relative to the harness's global root. */
export interface UsageProfile {
  sources: { label: string; glob: string }[];
  call: { match: Record<string, string>; dedupeBy?: string; contextTokens: string[]; cachedTokens?: string[]; outputTokens?: string[] };
  /** Optional: `timestamp` is read from every record; `project.path` from the first record satisfying `project.match`. */
  session?: { timestamp?: string; project?: { path: string; match?: Record<string, string> } };
}
/** How one canonical tool is named natively: `native` for every context unless `contexts` overrides it; `note` when the client has no equivalent. */
export interface ToolOperationProfile { native?: string[]; contexts?: Record<string, string[]>; note?: string }
/** `operations` is keyed by canonical tool id; `mcp.native` is the template for `<server>`/`<operation>` tools, `mcp.overrides` is keyed by `<server>.<operation>`. */
/** A client-owned identity outside the shared catalog. */
export interface DefinedToolProfile extends ToolOperationProfile { description: string }
/** Identity names and context mappings; provider payload schemas are not duplicated here. */
export interface ToolsProfile {
  operations: Record<string, ToolOperationProfile>;
  defined?: Record<string, DefinedToolProfile>;
  mcp: { native: string; overrides?: Record<string, ToolOperationProfile> };
}
export interface HarnessDefinition {
  scopes: Record<InstallationScope, ScopeLayout>;
  schemaVersion: 1;
  name: string;
  canonicalPath: string;
  advisoryFields: Record<Kind, string[]>;
  usage?: UsageProfile;
  transforms: Record<ContentKind, FileTransform>;
  bundle: { resourcePath: string };
  tools: ToolsProfile;
  mcp: { actions?: Record<string, string | null>; alternatePaths?: string[]; path: string; resourcePath: string; format: 'json' | 'toml'; section: string; transports: Partial<Record<'stdio' | 'http' | 'sse', { fields: Record<string, FieldBinding> }>>; previousSections?: string[] };
}
/** `sections` lists the rules of an aggregated managed block; `bytes` is their joined text. */
export interface OutputFile { managedBlock?: boolean; sections?: { name: string; text: string; source?: string }[]; path: string; bytes: Buffer; executable: boolean }
export interface ConfigOutput { alternatePaths?: string[]; previousSections?: string[]; path: string; format: 'json' | 'toml'; entries: DataMap; section: string }
export interface Projection { directories: string[]; files: OutputFile[]; configs: ConfigOutput[]; notes: string[] }

export function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}
export function isErrno(error: unknown, code: string): boolean {
  return error instanceof Error && 'code' in error && error.code === code;
}
