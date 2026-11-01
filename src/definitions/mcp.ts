import type { DefinitionBase } from './base.js';
import type { ToolFields } from './tools.js';

export interface StdioTransport { type: 'stdio'; command: string; args?: string[]; env?: Record<string, string> }
export interface RemoteTransport { type: 'http' | 'sse'; url: string; headers?: Record<string, string> }
/** One operation of an MCP server with the canonical fields its input and result carry. */
export interface McpToolShape { description: string; input?: ToolFields; result?: ToolFields }
export interface MCPDefinition extends DefinitionBase<'mcp'> {
  transport: StdioTransport | RemoteTransport;
  /** Discovery categories such as global/docs; not a permission or installation scope. */
  scope?: string[];
  /** The server stays configured but is not started or listed until the user enables it, where the client can express that. */
  disabledByDefault?: boolean;
  /** Operations whose canonical fields hooks and agents may rely on, keyed by operation name; referenced as `$tools.mcp.<name>.<operation>`. */
  tools?: Record<string, McpToolShape>;
}
