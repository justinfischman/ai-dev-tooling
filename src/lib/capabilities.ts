import type { AgentDefinition } from '../definitions/agent.js';
import { parseTool, type Tool } from '../definitions/tools.js';

export { parseTool, type Tool };

/** Every declared tool once, in declaration order. */
export function agentTools(definition: AgentDefinition): Tool[] {
  const seen = new Set<string>();
  const tools: Tool[] = [];
  for (const selector of definition.capabilities ?? []) {
    if (seen.has(selector)) continue;
    seen.add(selector);
    tools.push(parseTool(selector));
  }
  return tools;
}

/** Throws when one selector appears more than once. */
export function validateCapabilities(definition: AgentDefinition): void {
  const seen = new Set<string>();
  for (const selector of definition.capabilities ?? []) {
    parseTool(selector);
    if (seen.has(selector)) throw new Error(`agent.capabilities: ${selector} appears more than once`);
    seen.add(selector);
  }
}
