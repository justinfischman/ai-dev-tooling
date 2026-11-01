import { isDeepStrictEqual } from 'node:util';
import type { MCPDefinition, McpToolShape } from '../definitions/mcp.js';
import type { ToolDescriptorSet, ToolFields } from '../definitions/tools.js';
import type { ToolIoProfile, ToolOperationProfile, ToolsProfile } from '../types.js';
import { canonicalTools, type CanonicalTools } from './tool-catalog.js';

type Side = 'input' | 'result';

/** One profile's name with its parsed `tools` block. */
export interface ProfileTools { name: string; tools: ToolsProfile }

/** The canonical fields a tool declares, wherever it was defined. */
interface DeclaredFields { description: string; input?: ToolFields; result?: ToolFields }

/** How a profile names a tool, whether the catalog or the profile itself defines it. */
export function operationOf(tools: ToolsProfile, id: string): ToolOperationProfile | undefined { return tools.operations[id] ?? tools.defined?.[id]; }
/** Where a profile keeps the fields of a tool, whether the catalog or the profile itself defines it. */
export function ioOf(tools: ToolsProfile, id: string): ToolIoProfile | undefined { return tools.io?.[id] ?? tools.defined?.[id]?.io; }

/**
 * Merges the three owners of tool descriptors: the package catalog, the tools profiles define for the client that provides
 * them, and the `tools` of the MCP definitions in an install closure. Profiles that define the same id must agree on its
 * fields; a disagreement is a planning error, fixed by promoting the tool to the catalog.
 */
export class ToolRegistry implements ToolDescriptorSet {
  private readonly defined = new Map<string, DeclaredFields & { owner: string }>();
  private readonly mcp = new Map<string, McpToolShape>();

  private constructor(private readonly catalog: CanonicalTools) {}

  static of(profiles: readonly ProfileTools[], catalog: CanonicalTools = canonicalTools()): ToolRegistry {
    const registry = new ToolRegistry(catalog);
    for (const { name, tools } of profiles) {
      for (const [id, tool] of Object.entries(tools.defined ?? {})) {
        const declared: DeclaredFields = { description: tool.description, ...tool.input ? { input: tool.input } : {}, ...tool.result ? { result: tool.result } : {} };
        const existing = registry.defined.get(id);
        if (existing === undefined) { registry.defined.set(id, { ...declared, owner: name }); continue; }
        if (!isDeepStrictEqual(existing.input, declared.input) || !isDeepStrictEqual(existing.result, declared.result)) {
          throw new Error(`tool ${id} is defined differently by profiles ${existing.owner} and ${name}; promote it to src/contracts/tools.yaml and delete the profile definitions`);
        }
      }
    }
    return registry;
  }

  /** A registry that also knows the `tools` of these MCP definitions (the install closure); servers are named by the definition name. */
  withMcp(definitions: Iterable<MCPDefinition>): ToolRegistry {
    const registry = new ToolRegistry(this.catalog);
    for (const [id, tool] of this.defined) registry.defined.set(id, tool);
    for (const [key, shape] of this.mcp) registry.mcp.set(key, shape);
    for (const definition of definitions) for (const [operation, shape] of Object.entries(definition.tools ?? {})) registry.mcp.set(`${definition.name}.${operation}`, shape);
    return registry;
  }

  /** Catalog ids followed by profile-defined ids; MCP tools are open-ended and not listed. */
  ids(): string[] { return [...this.catalog.ids(), ...this.defined.keys()]; }
  definedIds(): string[] { return [...this.defined.keys()]; }
  has(id: string): boolean { return this.catalog.has(id) || this.defined.has(id); }
  describe(id: string): string { return this.defined.get(id)?.description ?? this.catalog.describe(id); }
  /** The canonical fields of a tool's input or result; undefined while the tool is opaque. */
  fields(id: string, side: Side): ToolFields | undefined { return this.catalog.has(id) ? this.catalog.fields(id, side) : this.defined.get(id)?.[side]; }

  /** The declared fields of an MCP operation in this closure; undefined when its definition declares none. */
  mcpFields(server: string, operation: string, side: Side): ToolFields | undefined { return this.mcp.get(`${server}.${operation}`)?.[side]; }
  /** The MCP descriptors of the closure keyed `<server>.<operation>`, as carried into `hook.json`; empty when none declare any. */
  mcpDescriptors(): Record<string, { input?: ToolFields; result?: ToolFields }> {
    return Object.fromEntries([...this.mcp].map(([key, shape]) => [key, { ...shape.input ? { input: shape.input } : {}, ...shape.result ? { result: shape.result } : {} }]));
  }
}
