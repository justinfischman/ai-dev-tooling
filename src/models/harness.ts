import path from 'node:path';
import { homedir } from 'node:os';
import type { DataMap, HarnessDefinition, InstallationScope } from '../types.js';
import type { Tool } from '../lib/capabilities.js';
import { BindingProviders } from '../lib/binding-providers.js';
import { LegacyProfileAdapter } from '../lib/legacy-profile-adapter.js';
import type { ProfileModel } from './transform-model.js';
import { ScopePathMapper } from './path-template.js';
import { ToolCatalog } from '../lib/tool-catalog.js';
import type { ToolRegistry } from '../lib/tool-registry.js';
import type { AgenticDevItemFile } from './agentic-dev-item-file.js';
import { HarnessFile } from './harness-file.js';

/** A loaded harness profile, its identity, and its reusable configuration file. */
export class Harness extends HarnessFile {
  public readonly scopes: HarnessDefinition['scopes'];
  public readonly schemaVersion: 1;
  public readonly name: string;
  public readonly canonicalPath: string;
  public readonly advisoryFields: HarnessDefinition['advisoryFields'];
  public readonly transforms: HarnessDefinition['transforms'];
  public readonly tools: HarnessDefinition['tools'];
  /** Resolves canonical tools to this client's native names. */
  public readonly toolCatalog: ToolCatalog;
  /** The internal model of this profile (old-layout entries lowered by the adapter); the renderer migrates onto it in the next phase. */
  public readonly model: ProfileModel;
  public readonly usage?: HarnessDefinition['usage'];
  public constructor(definition: HarnessDefinition, public readonly digest: string, filePath = '', registry?: ToolRegistry, model?: ProfileModel) {
    super(definition, filePath);
    this.scopes = this.definition.scopes;
    this.schemaVersion = this.definition.schemaVersion;
    this.name = this.definition.name;
    this.canonicalPath = this.definition.canonicalPath;
    this.advisoryFields = this.definition.advisoryFields;
    this.transforms = this.definition.transforms;
    this.tools = this.definition.tools;
    this.model = model ?? new LegacyProfileAdapter(this.name, this.advisoryFields).lower(this.definition);
    this.toolCatalog = new ToolCatalog(this.definition.tools, registry);
    if (this.definition.usage) this.usage = this.definition.usage;
  }
  /** Binds the item as `$<kind>`; the entry's bindings (an agent's `TOOLS` gain the profile's native names, `$agent.TOOLS[].native.<context>`) come from registered providers. */
  public override forItem(item: AgenticDevItemFile, extra: DataMap = {}, effective?: readonly Tool[]): HarnessFile {
    const catalog = this.toolCatalog;
    const bound: DataMap = {};
    for (const [name, binding] of Object.entries(this.model.entries.get(item.definition.kind)?.base.bindings ?? {})) {
      const value = BindingProviders.get(binding.provider).resolve({ definition: item.definition, ...(effective ? { effective } : {}), catalog });
      if (value !== undefined) bound[name] = value;
    }
    return super.forItem(item, { ...bound, ...extra }, effective).bind('tools', catalog.reference(), true);
  }

  /** Resolve a declared root; target overrides do not change the selected layout. */
  public installationRoot(scope: InstallationScope, target?: string, home = homedir(), cwd = process.cwd()): string {
    if (target !== undefined) return path.resolve(cwd, target);
    const root = this.scopes[scope].root;
    return root === '~' ? home : root.startsWith('~/') ? path.resolve(home, root.slice(2)) : cwd;
  }

  /** Apply the scope's longest-prefix mappings to every output destination. */
  public forScope(scope: InstallationScope): Harness {
    const definition = structuredClone(this.definition);
    const mapper = new ScopePathMapper(this.scopes[scope].pathMappings);
    const mapped = (target: string): string => mapper.apply(target);
    definition.canonicalPath = mapped(definition.canonicalPath);
    for (const transform of Object.values(definition.transforms)) {
      transform.path = mapped(transform.path);
      if (transform.resourcePath) transform.resourcePath = mapped(transform.resourcePath);
      if (transform.onDemandPath) transform.onDemandPath = mapped(transform.onDemandPath);
      for (const companion of transform.companions ?? []) companion.path = mapped(companion.path);
      if (transform.resourceMappings) transform.resourceMappings = Object.fromEntries(Object.entries(transform.resourceMappings).map(([source, target]) => [source, mapped(target)]));
    }
    // The renderer reads the generically relocated model; the mapped legacy definition stays for consumers that still read it.
    return new Harness(definition, this.digest, this.filePath, this.toolCatalog.registry, this.model.forScope(scope));
  }

}
