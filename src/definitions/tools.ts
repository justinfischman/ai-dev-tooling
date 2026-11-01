import { TOOL_IDS, type ToolId } from './tools-catalog.js';

// The ids, the typed `Tools` catalog and the input and result shapes are generated from src/contracts/tools.yaml.
export { TOOL_IDS, Tools, mcpTool } from './tools-catalog.js';
export type { ToolId, ToolInput, ToolInputs, ToolReference, ToolResult, ToolResults } from './tools-catalog.js';

/** One canonical field of a tool's input or result. Fields a client may not supply are `optional`. */
export interface ToolField { type: 'string' | 'integer' | 'boolean'; description: string; optional?: true }
export type ToolFields = Record<string, ToolField>;

/** One catalog entry: the id, what the tool does, and its canonical input and result fields (absent while the tool is opaque). */
export interface ToolDescriptor { id: ToolId; description: string; input?: ToolFields; result?: ToolFields }

/** The tool descriptors a plan sees: the MCP operations of the install closure that declare canonical fields. Implemented by `ToolRegistry`. */
export interface ToolDescriptorSet {
  /** The declared fields of an MCP operation; undefined when its definition declares none. */
  mcpFields(server: string, operation: string, side: 'input' | 'result'): ToolFields | undefined;
  /** The declared MCP operations keyed `<server>.<operation>`; empty when none declare fields. */
  mcpDescriptors(): Record<string, { input?: ToolFields; result?: ToolFields }>;
}

/** Where a client keeps one canonical field: native paths into its payload (the first is read; all are kept consistent on rewrite). */
export interface ToolIoField { paths: string[]; required: boolean }
/** Per tool, per side: canonical field to native location. A path of `$` is the whole native value. */
export type ToolIoTable = Record<string, { input?: Record<string, ToolIoField>; result?: Record<string, ToolIoField>; resultOmit?: string[] }>;

/**
 * Native tool name to canonical id for one client, the client's MCP name template (`{server}` and `{operation}`), and its field mappings.
 * `mcpIo` is the client's generic MCP mapping and `mcpTools` the descriptors (keyed `<server>.<operation>`) of the MCP servers in the install;
 * both are present only when the client maps MCP fields and some installed operation declares fields.
 */
export interface ToolNameTable {
  names: Record<string, string>; mcp: string; io: ToolIoTable;
  mcpIo?: { inputRoot?: string[]; input?: Record<string, string[]>; result?: Record<string, string[]>; resultOmit?: string[] };
  mcpTools?: Record<string, { input?: ToolFields; result?: ToolFields }>;
}

export function isToolId(value: string): value is ToolId {
  return (TOOL_IDS as readonly string[]).includes(value);
}

/** One tool an agent or hook may use, parsed from `$tools.<id>` or `$tools.mcp.<server>.<operation>`. */
export interface Tool {
  /** The reference exactly as written. */
  selector: string;
  type: 'mcp' | 'client';
  server?: string;
  /** The canonical tool id for `client` tools; the MCP operation for `mcp` tools. */
  operation: string;
  /** `server.operation` for MCP tools, the id otherwise. */
  qualified: string;
}

/** The contracts (`common.yaml`, `hook.yaml`) carry the same pattern for validation. */
const TOOL_REFERENCE = /^\$tools\.(?:mcp\.([a-z0-9][a-z0-9-]*)\.([^\s.][^\s]*)|([a-z][a-z0-9_]*))$/;

/** What a removed `client:<id>` or `mcp:<server>.<operation>` selector is written as now; undefined for anything else. */
function replacement(selector: string): string | undefined {
  const client = /^client:([^\s:.]+)$/.exec(selector);
  if (client) return `$tools.${client[1]}`;
  const mcp = /^mcp:([a-z0-9][a-z0-9-]*\.[^\s.][^\s]*)$/.exec(selector);
  return mcp ? `$tools.mcp.${mcp[1]}` : undefined;
}

/**
 * Parses a tool reference. An MCP server name never contains a dot, so the first dot after `mcp.` ends the server and the
 * rest, dots included, is the operation: no escape syntax is needed. `mcp` is the namespace, not a tool id.
 */
export function parseTool(selector: string): Tool {
  const match = TOOL_REFERENCE.exec(selector);
  if (match?.[1] !== undefined) return { selector, type: 'mcp', server: match[1], operation: match[2], qualified: `${match[1]}.${match[2]}` };
  if (match?.[3] !== undefined && match[3] !== 'mcp') return { selector, type: 'client', operation: match[3], qualified: match[3] };
  const moved = replacement(selector);
  throw new Error(`Invalid tool reference ${selector}: expected $tools.<id> or $tools.mcp.<server>.<operation>${moved ? `; write ${moved}` : ''}`);
}

