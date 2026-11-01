import type { ToolOperationProfile, ToolsProfile } from '../types.js';
import { canonicalTools, type CanonicalTools } from './tool-catalog.js';

export interface ProfileTools { name: string; tools: ToolsProfile }
export function operationOf(tools: ToolsProfile, id: string): ToolOperationProfile | undefined { return tools.operations[id] ?? tools.defined?.[id]; }

/** Shared and profile-owned identities, independent of provider payload schemas. */
export class ToolRegistry {
  private readonly defined = new Map<string, string>();
  private constructor(private readonly catalog: CanonicalTools) {}
  static of(profiles: readonly ProfileTools[], catalog: CanonicalTools = canonicalTools()): ToolRegistry {
    const registry = new ToolRegistry(catalog);
    for (const { tools } of profiles) for (const [id, tool] of Object.entries(tools.defined ?? {})) {
      if (catalog.has(id)) throw new Error(`tool ${id} is already a catalog identity`);
      registry.defined.set(id, registry.defined.get(id) ?? tool.description);
    }
    return registry;
  }
  ids(): string[] { return [...this.catalog.ids(), ...this.defined.keys()]; }
  definedIds(): string[] { return [...this.defined.keys()]; }
  has(id: string): boolean { return this.catalog.has(id) || this.defined.has(id); }
  describe(id: string): string { return this.defined.get(id) ?? this.catalog.describe(id); }
}
