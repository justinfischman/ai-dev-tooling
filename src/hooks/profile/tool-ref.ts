import type { DataMap } from '../../types.js';

/**
 * Parses a hook tool selector (`mcp:<server>.<operation>` or `client:<operation>`) into the fields a profile template
 * reads: `selector`, `type`, `server`, `operation`, `qualified` (the same view agent capabilities expose).
 * The hook contract has already validated the pattern; this rejects anything else defensively.
 */
export function toolRef(selector: string): DataMap {
  const mcp = /^mcp:([a-z0-9][a-z0-9-]*)\.([^\s.][^\s]*)$/.exec(selector);
  if (mcp) return { selector, type: 'mcp', server: mcp[1], operation: mcp[2], qualified: `${mcp[1]}.${mcp[2]}` };
  const client = /^client:([^\s:.]+)$/.exec(selector);
  if (client) return { selector, type: 'client', operation: client[1], qualified: client[1] };
  throw new Error(`Invalid tool selector (expected mcp:<server>.<operation> or client:<operation>): ${selector}`);
}
