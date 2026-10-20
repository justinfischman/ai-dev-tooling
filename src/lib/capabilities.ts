import type { AgentDefinition } from '../definitions/agent.js';

/** One tool an agent may use, parsed from `mcp:<server>.<operation>` or `client:<operation>`. */
export interface Tool {
  selector: string;
  type: 'mcp' | 'client';
  server?: string;
  operation: string;
  /** The selector without its prefix: `server.operation` or `operation`. */
  qualified: string;
}

export function parseTool(selector: string): Tool {
  const mcp = /^mcp:([a-z0-9][a-z0-9-]*)\.([^\s.][^\s]*)$/.exec(selector);
  if (mcp) return { selector, type: 'mcp', server: mcp[1], operation: mcp[2], qualified: `${mcp[1]}.${mcp[2]}` };
  const client = /^client:([^\s:.]+)$/.exec(selector);
  if (client) return { selector, type: 'client', operation: client[1], qualified: client[1] };
  throw new Error(`Invalid capability selector (expected mcp:<server>.<operation> or client:<operation>): ${selector}`);
}

/** Every declared tool once, in declaration order. Required and conditional groups are both included. */
export function agentTools(definition: AgentDefinition): Tool[] {
  const seen = new Set<string>();
  const tools: Tool[] = [];
  for (const selector of (definition.capabilities ?? []).flatMap(group => group.tools)) {
    if (seen.has(selector)) continue;
    seen.add(selector);
    tools.push(parseTool(selector));
  }
  return tools;
}

/** Throws when one selector appears in more than one group, which would make it both required and conditional. */
export function validateCapabilities(definition: AgentDefinition): void {
  const seen = new Set<string>();
  for (const selector of (definition.capabilities ?? []).flatMap(group => group.tools)) {
    parseTool(selector);
    if (seen.has(selector)) throw new Error(`agent.capabilities: ${selector} appears more than once`);
    seen.add(selector);
  }
}
