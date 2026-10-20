import type { DefinitionBase } from './base.js';

export interface StdioTransport { type: 'stdio'; command: string; args?: string[]; env?: Record<string, string> }
export interface RemoteTransport { type: 'http' | 'sse'; url: string; headers?: Record<string, string> }
export interface MCPDefinition extends DefinitionBase<'mcp'> {
  transport: StdioTransport | RemoteTransport;
  /** Discovery categories such as global/docs; not a permission or installation scope. */
  scope?: string[];
  /** The server stays configured but is not started or listed until the user enables it, where the client can express that. */
  disabledByDefault?: boolean;
}
