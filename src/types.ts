import type { AgenticDevItem } from './models/agentic-dev-item.js';
import type { ConfigValueTemplate } from './config-types.js';
export type { Harness } from './models/harness.js';
import type { Definition } from './definitions/index.js';
import type { HookEffect, HookEventName, HookOutcome } from './definitions/hook.js';
import type { ToolFields } from './definitions/tools.js';
export const KINDS = ['agent', 'skill', 'rule', 'command', 'plugin', 'mcp', 'hook'] as const;
export type Kind = typeof KINDS[number];
/** Kinds rendered through a profile's `transforms` entry; plugin, mcp and hook have their own profile blocks. */
export type ContentKind = Exclude<Kind, 'plugin' | 'mcp' | 'hook'>;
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
}
/** One canonical event as a client supports it. Absent from `HookProfileDefinition.events` means unsupported. */
export interface HookEventProfile {
  /** The client's name for the event. */
  native: string;
  /** Effects the client can honour on this event. */
  effects: HookEffect[];
  /** Directive template turning a canonical tool selector into native matcher names (`$hook.selector.tools[]`). */
  selector?: ConfigValueTemplate;
  /** Separator placed between mapped matcher names; defaults to `|`. */
  matcherJoin?: string;
  /** The client guarantees a deny from any hook beats another hook's allow on this event; absent means it does not (checked at planning). */
  denyPrecedence?: boolean;
  /** Native payload to canonical envelope mapping, consumed by the runner. */
  input?: Record<string, ConfigValueTemplate>;
  /** Canonical decision to native output mapping, consumed by the runner. */
  output?: Record<string, ConfigValueTemplate>;
  /** Per-event code fragment for generated-file mode. */
  snippet?: string;
  /** Native event names per tool outcome, for events that carry an outcome; an absent outcome is unsupported. */
  outcomes?: Partial<Record<HookOutcome, string[]>>;
  /** Requested outcomes each effect is honoured with; an effect that is absent works with every supported outcome. */
  effectOutcomes?: Partial<Record<HookEffect, HookOutcome[]>>;
}
/** `mode: config`: registrations are groups merged into a native config file section. */
/** Another native file the client also loads for the same kind of entries; `ignoreKeys` names section keys that are not entries (for example trust state). */
export interface ConfigOtherSource { path: string; format: 'json' | 'toml'; section: string; ignoreKeys?: string[] }
export interface HookConfigTarget { path: string; format: 'json' | 'toml'; section: string; group: ConfigValueTemplate; otherSources?: ConfigOtherSource[] }
/** `mode: file`: one generated text file per hook. */
export interface HookFileTarget { path: string; encoding: 'text'; template: string }
/** Discriminated on `mode`; `none` declares that the client cannot run hooks. */
export type HookProfileDefinition =
  | { mode: 'config'; resourcePath: string; events: Partial<Record<HookEventName, HookEventProfile>>; config: HookConfigTarget; notes?: string }
  | { mode: 'file'; resourcePath: string; events: Partial<Record<HookEventName, HookEventProfile>>; file: HookFileTarget; notes?: string }
  | { mode: 'none'; notes?: string };
/** How one canonical tool is named natively: `native` for every context unless `contexts` overrides it; `note` when the client has no equivalent. */
export interface ToolOperationProfile { native?: string[]; contexts?: Record<string, string[]>; note?: string }
/** `operations` is keyed by canonical tool id; `mcp.native` is the template for `<server>`/`<operation>` tools, `mcp.overrides` is keyed by `<server>.<operation>`. */
/** `unmapped` lists the sides the client does not expose or that no payload has captured yet; the coverage check requires every canonical side to be mapped or listed. */
export interface ToolIoProfile { input?: Record<string, string[]>; result?: Record<string, string[]>; unmapped?: ('input' | 'result')[]; resultOmit?: string[] }
/** A tool the client provides that the shared catalog lacks: its native names and its own canonical fields and their native paths. */
export interface DefinedToolProfile extends ToolOperationProfile { description: string; input?: ToolFields; result?: ToolFields; io?: ToolIoProfile }
/**
 * `io` is keyed by canonical tool id: canonical field to native paths, relative to the native tool input or result value (`$` is the whole value).
 * `defined` holds client-provided tools by id (never a catalog id). `mcp.io` maps canonical fields of every MCP tool once for all servers.
 */
export interface ToolsProfile {
  operations: Record<string, ToolOperationProfile>;
  io?: Record<string, ToolIoProfile>;
  defined?: Record<string, DefinedToolProfile>;
  mcp: { native: string; overrides?: Record<string, ToolOperationProfile>; io?: ToolIoProfile & { inputRoot?: string[] } };
}
export interface HarnessDefinition {
  scopes: Record<InstallationScope, ScopeLayout>;
  schemaVersion: 1;
  name: string;
  canonicalPath: string;
  advisoryFields: Record<Kind, string[]>;
  usage?: UsageProfile;
  transforms: Record<ContentKind, FileTransform>;
  plugin: { mode: 'bundle'; resourcePath: string };
  hooks: HookProfileDefinition;
  tools: ToolsProfile;
  mcp: { actions?: Record<string, string | null>; alternatePaths?: string[]; path: string; resourcePath: string; format: 'json' | 'toml'; section: string; transports: Partial<Record<'stdio' | 'http' | 'sse', { fields: Record<string, FieldBinding> }>>; previousSections?: string[] };
}
/** `sections` lists the rules of an aggregated managed block; `bytes` is their joined text. */
export interface OutputFile { managedBlock?: boolean; sections?: { name: string; text: string; source?: string }[]; path: string; bytes: Buffer; executable: boolean }
/** `merge: 'groups'` marks entries whose values are arrays of registration groups shared with other owners. */
export interface ConfigOutput { merge?: 'entries' | 'groups'; alternatePaths?: string[]; otherSources?: ConfigOtherSource[]; previousSections?: string[]; path: string; format: 'json' | 'toml'; entries: DataMap; section: string }
export interface Projection { directories: string[]; files: OutputFile[]; configs: ConfigOutput[]; notes: string[] }

export function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}
export function isErrno(error: unknown, code: string): boolean {
  return error instanceof Error && 'code' in error && error.code === code;
}
