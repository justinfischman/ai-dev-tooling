import { TOOL_IDS, type ToolId } from './tools-catalog.js';

// The ids, the typed `Tools` catalog and descriptions are generated from src/contracts/tools.yaml.
export { TOOL_IDS, Tools, mcpTool } from './tools-catalog.js';
export type { ToolId, ToolReference } from './tools-catalog.js';

/** A catalog identity; providers own payload schemas. */
export interface ToolDescriptor { id: ToolId; description: string }
/** Native names used to derive canonical identity. */
export interface ToolNameTable { names: Record<string, string>; mcp: string }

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

