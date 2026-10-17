import type { DefinitionBase } from './base.js';

export interface StdioTransport { type: 'stdio'; command: string; args?: string[]; env?: Record<string, string> }
export interface RemoteTransport { type: 'http' | 'sse'; url: string; headers?: Record<string, string> }
export interface MCPDefinition extends DefinitionBase<'mcp'> {
  transport: StdioTransport | RemoteTransport;
}
