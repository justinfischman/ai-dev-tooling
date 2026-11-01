/**
 * The canonical tool ids, typed. `src/contracts/tools.yaml` is the source of the ids and descriptions;
 * `tests/tool-catalog.test.ts` fails when this list and the YAML differ.
 */
export const TOOL_IDS = [
  'read', 'write', 'edit', 'shell', 'glob', 'grep', 'webfetch', 'websearch', 'skill',
  'discover_tools', 'read_resource', 'delegate_agent', 'send_agent_message', 'wait_agent_result', 'question',
] as const;

export type ToolId = typeof TOOL_IDS[number];

/** One catalog entry: the id, what the tool does, and deprecated spellings that still resolve to it. */
export interface ToolDescriptor { id: ToolId; description: string; aliases: string[] }

export function isToolId(value: string): value is ToolId {
  return (TOOL_IDS as readonly string[]).includes(value);
}
