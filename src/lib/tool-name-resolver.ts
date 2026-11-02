import type { ToolNameTable } from '../definitions/tools.js';

const escape = (text: string): string => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * The canonical name of a native tool: the catalog id its native name maps to, `mcp.<server>.<operation>` when it matches
 * the client's MCP template, otherwise undefined (the tool stays opaque, identified by `nativeName`). An MCP server name is
 * `[a-z0-9-]+`, so the first separator after it ends the server.
 */
export function canonicalToolName(nativeName: string, tools: ToolNameTable | undefined): string | undefined {
  if (!tools) return undefined;
  if (Object.hasOwn(tools.names, nativeName)) return tools.names[nativeName];
  const pattern = escape(tools.mcp).replace('\\{server\\}', '([a-z0-9-]+)').replace('\\{operation\\}', '(.+)');
  const match = new RegExp(`^${pattern}$`).exec(nativeName);
  return match ? `mcp.${match[1]}.${match[2]}` : undefined;
}
