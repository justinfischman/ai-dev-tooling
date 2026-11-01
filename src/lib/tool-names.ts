import type { Harness } from '../models/harness.js';
import { canonicalToolName } from '../runtime/tool-name.js';
import { canonicalTools } from './tool-catalog.js';
import { ioOf, operationOf, ToolRegistry } from './tool-registry.js';
import { parseTool } from './capabilities.js';
import type { ToolIoProfile, ToolsProfile } from '../types.js';

/** What the `tools` command reports for one tool: a catalog tool or one a profile defines. */
export interface ToolDescription {
  id: string;
  description: string;
  native: Record<string, string[]> | null;
  note?: string;
  input?: string[];
  result?: string[];
  io?: ToolIoProfile;
}

/** One tool as a client sees it: native names per context, or the note saying it has none, plus the canonical fields. */
function describeTool(profile: Harness, id: string): ToolDescription {
  const tools = profile.toolCatalog.registry;
  const entry = operationOf(profile.tools, id);
  const mapped = entry?.native === undefined ? undefined : profile.toolCatalog.resolve(`$tools.${id}`).native as Record<string, string[]>;
  const io = ioOf(profile.tools, id);
  const input = tools.fields(id, 'input');
  const result = tools.fields(id, 'result');
  return {
    id, description: tools.describe(id),
    native: mapped ?? null,
    ...entry?.note ? { note: entry.note } : {},
    ...entry === undefined ? { note: 'not mapped by this profile' } : {},
    ...input ? { input: Object.keys(input) } : {},
    ...result ? { result: Object.keys(result) } : {},
    ...io ? { io } : {},
  };
}

/** The native names of the given tool ids (all catalog and profile-defined ids when none are given) for one profile. Unknown ids fail with the known list. */
export function describeTools(profile: Harness, ids: readonly string[]): { harness: string; tools: ToolDescription[] } {
  const known = profile.toolCatalog.registry.ids();
  for (const id of ids) if (!known.includes(id)) throw new Error(`Unknown tool ${id} (known: ${known.join(', ')})`);
  return { harness: profile.name, tools: (ids.length ? ids : known).map(id => describeTool(profile, id)) };
}

/** The canonical id (a catalog or profile-defined id, or `mcp.<server>.<operation>`) of a native name, exactly as the hook runner derives `tool.name`; null when the name is opaque. */
export function reverseTool(profile: Harness, native: string): { harness: string; native: string; id: string | null } {
  return { harness: profile.name, native, id: canonicalToolName(native, profile.toolCatalog.nativeNames()) ?? null };
}

/**
 * Coverage problems of one profile against the catalog: every catalog tool is mapped or noted, and every canonical input
 * and result side of a natively mapped tool is mapped under `tools.io` or listed as `unmapped`. A tool the profile defines
 * must map each field side it declares under its own `io`. Empty when covered.
 */
export function toolCoverageProblems(name: string, tools: ToolsProfile): string[] {
  const catalog = canonicalTools();
  const problems: string[] = [];
  for (const id of catalog.ids()) {
    const entry = tools.operations[id];
    if (entry === undefined) { problems.push(`${name}: tools.operations.${id} is neither mapped nor noted`); continue; }
    if (entry.native === undefined) continue;
    for (const side of ['input', 'result'] as const) {
      if (catalog.fields(id, side) === undefined) continue;
      const io = tools.io?.[id];
      if (io?.[side] === undefined && !io?.unmapped?.includes(side)) problems.push(`${name}: tools.io.${id}.${side} is neither mapped nor listed under unmapped`);
    }
  }
  for (const [id, tool] of Object.entries(tools.defined ?? {})) {
    for (const side of ['input', 'result'] as const) if (tool[side] !== undefined && tool.io?.[side] === undefined) problems.push(`${name}: tools.defined.${id}.io.${side} is not mapped`);
  }
  return problems;
}

/** The `$tools.<id>` references (not MCP) that bundled definitions use but neither the catalog nor a profile defines. */
export function unknownToolReferences(selectors: Iterable<string>, known: ToolRegistry = ToolRegistry.of([])): string[] {
  return [...new Set(selectors)].filter(selector => { const tool = parseTool(selector); return tool.type === 'client' && !known.has(tool.operation); });
}

/** Every native tool name the given profiles declare, apart from names that equal a canonical id. */
export function nativeToolNames(profiles: Iterable<ToolsProfile>): string[] {
  const ids = new Set(canonicalTools().ids());
  const names = new Set<string>();
  for (const tools of profiles) {
    for (const entry of [...Object.values(tools.operations), ...Object.values(tools.defined ?? {}), ...Object.values(tools.mcp.overrides ?? {})]) {
      for (const native of [...entry.native ?? [], ...Object.values(entry.contexts ?? {}).flat()]) if (!ids.has(native)) names.add(native);
    }
  }
  return [...names].sort();
}

const quoted = (name: string): RegExp => new RegExp(`(['"\`])${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\1`);
const OLD_SELECTOR = /['"`](?:client|mcp):[a-z]/;

/** Lines of code that quote a native tool name or an old `client:`/`mcp:` selector string. Contract implementers write `$tools.<id>` instead. */
export function toolLiteralProblems(natives: readonly string[], files: readonly { path: string; text: string }[]): string[] {
  const problems: string[] = [];
  for (const file of files) {
    file.text.split('\n').forEach((line, index) => {
      const where = `${file.path}:${index + 1}`;
      for (const name of natives) if (quoted(name).test(line)) problems.push(`${where} native tool name ${name}: ${line.trim()}`);
      if (OLD_SELECTOR.test(line)) problems.push(`${where} old selector string: ${line.trim()}`);
    });
  }
  return problems;
}
