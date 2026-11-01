import type { JsonObject, JsonValue } from './json.js';

/** Envelope fields a profile `input` mapping may fill from the native payload. */
export const MAPPABLE_ENVELOPE_FIELDS = ['sessionId', 'cwd', 'prompt', 'source', 'continuation', 'agentType', 'agent', 'reason', 'tool.callId', 'tool.wrapper', 'tool.nativeName', 'tool.input', 'tool.result', 'tool.error'] as const;

export type OutputAction = 'deny' | 'rewrite-input' | 'rewrite-output' | 'add-context' | 'continue-turn' | 'allow';
/** What one decision becomes natively. Strings and nested values may use `$reason`, `$updatedInput`, ... and `{reason}`. */
export interface OutputRule { exitCode?: number; stdout?: JsonValue; stderr?: string }

/** The profile's tool names as data: `names` maps a native name to a catalog id; `mcp` is a template with `{server}` and `{operation}`. */
export interface ToolNames {
  names: Record<string, string>; mcp: string; io?: ToolIo;
  /** The client's generic MCP mapping: canonical field to native paths, applied to any `mcp.<server>.<operation>` that `mcpTools` declares fields for. */
  mcpIo?: { inputRoot?: string[]; input?: Record<string, string[]>; result?: Record<string, string[]>; resultOmit?: string[] };
  /** Canonical fields the installed MCP servers declare per `<server>.<operation>`; only `optional` matters to the runner. */
  mcpTools?: Record<string, { input?: Record<string, { optional?: boolean }>; result?: Record<string, { optional?: boolean }> }>;
}
/** Where a client keeps one canonical field: native paths (the first is read, all are kept consistent on rewrite); `$` is the whole value. */
export interface ToolIoField { paths: string[]; required: boolean }
/** Per canonical tool id: canonical input and result field to native location. A tool absent here is opaque. */
export type ToolIo = Record<string, { input?: Record<string, ToolIoField>; result?: Record<string, ToolIoField>; resultOmit?: string[] }>

/** Contents of `hook.json`: pure data, emitted next to the runner from the hook definition and the profile mapping templates. */
export interface RunnerConfig {
  schemaVersion: 1;
  hookId: string;
  event: string;
  /** Profile name, carried as inert data for `envelope.harness`. */
  harness: string;
  handler: { command: string; args: string[]; cwd: 'project' | 'package'; timeoutSeconds: number; onError: 'allow' | 'deny' };
  /** Envelope field to dotted native payload path. */
  input: Partial<Record<typeof MAPPABLE_ENVELOPE_FIELDS[number], string>>;
  /** Native tool name to canonical id, and the client's MCP name template; the runner derives `tool.name` from `tool.nativeName` with it. */
  tools?: ToolNames;
  output: Partial<Record<OutputAction, OutputRule>>;
  /** Effects the hook declared; a decision outside them is a handler error (today only `allow` needs the check). */
  effects: readonly string[];
  maxInputBytes: number;
}

/**
 * Tool call data of a tool event. Every field is optional and absent when the client cannot supply it or the
 * harness profile does not map it. `callId` and `wrapper` are harness-neutral: present only when the profile maps them.
 */
export interface EnvelopeTool {
  /** Canonical tool id from the catalog (for example `shell`), or `mcp.<server>.<operation>` for an MCP tool. Absent for a tool the catalog does not know (see `nativeName`). Never a client's own name. */
  name?: string;
  /** The client's own tool name, absent when the client cannot supply it. */
  nativeName?: string;
  /** The client's tool call id, shared by the before and after event of one call; absent when the client cannot supply it. */
  callId?: string;
  /** Name of a wrapper tool the call was made through; absent when the call was direct or the client cannot supply it. */
  wrapper?: string;
  /** Canonical tool input (fields from `src/contracts/tools.yaml`); absent when the tool is opaque or the client cannot supply it. */
  input?: JsonObject;
  /** Canonical tool result; absent on before events, for an opaque tool, or when the client cannot supply it. */
  result?: JsonObject;
  /** The error as text; absent when the call did not fail or the client cannot supply it. */
  error?: string;
  /** The client's own input, result and error values, untouched. The only view of an opaque tool. Kept for one version. */
  native?: { input?: JsonValue; result?: JsonValue; error?: JsonValue };
}

export interface Envelope {
  schemaVersion: 2;
  hookId: string;
  event: string;
  harness: string;
  sessionId?: string;
  projectRoot: string;
  cwd: string;
  /** Absent on events without a tool call. */
  tool?: EnvelopeTool;
  prompt?: string;
  source?: string;
  /** True when this turn end follows an earlier continuation (the client's guard against loops). */
  continuation?: boolean;
  /** Kind of subagent a subagent event concerns, as the client names it. */
  agentType?: string;
  /** Harness-neutral and optional: present only when the harness profile maps it, absent when the client cannot supply it. Name of the agent the event happened in, so a hook can tell a subagent from the main agent. */
  agent?: string;
  /** Why the event happened: the exit reason of `session.end`, the trigger (manual or auto) of the `compact.*` events. */
  reason?: string;
  native: JsonValue;
  truncated?: true;
}

/** Canonical handler result; every field optional, an empty decision means "no objection". */
export interface Decision {
  decision?: 'allow' | 'deny';
  reason?: string;
  updatedInput?: JsonObject;
  updatedOutput?: JsonValue;
  additionalContext?: string;
  /** Ask the client to keep the turn going; `reason` is the continuation text. */
  continueTurn?: boolean;
  systemMessage?: string;
}

export interface ProcessSpec {
  command: string;
  args: readonly string[];
  cwd: string;
  env: Readonly<Record<string, string | undefined>>;
  stdin: string;
  timeoutMs: number;
  maxStdoutBytes: number;
  maxStderrBytes: number;
}
export interface ProcessResult {
  exitCode: number | null;
  stdout: string;
  stderr: string;
  timedOut: boolean;
  stdoutTruncated: boolean;
  /** Set when the process could not be started. */
  spawnError?: string;
}

export interface RunnerResult { exitCode: number; stdout: string; stderr: string }
export interface RunnerEnvironment {
  /** The runner's own working directory. */
  cwd: string;
  /** Directory that holds the hook's resources (the parent of the runner directory). */
  packageRoot: string;
  env: Readonly<Record<string, string | undefined>>;
}

export const MAX_STDOUT_BYTES = 64 * 1024;
export const MAX_STDERR_BYTES = 8 * 1024;
export const DEFAULT_REASON = 'blocked by hook';
