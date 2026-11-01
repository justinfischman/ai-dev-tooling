import type { DataMap } from '../../types.js';
import { parseTool } from '../../definitions/tools.js';

/**
 * Parses a hook tool reference (`$tools.<id>` or `$tools.mcp.<server>.<operation>`) into the fields a profile template
 * reads: `selector`, `type`, `server`, `operation`, `qualified` (the same view agent capabilities expose).
 */
export function toolRef(selector: string): DataMap {
  return { ...parseTool(selector) };
}
