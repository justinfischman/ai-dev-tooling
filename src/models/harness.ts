import path from 'node:path';
import { homedir } from 'node:os';
import type { DataMap, InstallationScope, ProfileSections } from '../types.js';
import type { Tool } from '../lib/capabilities.js';
import { BindingProviders } from '../lib/binding-providers.js';
import type { LoadedProfile } from '../lib/profile-loader.js';
import type { ProfileModel } from './transform-model.js';
import { ToolCatalog } from '../lib/tool-catalog.js';
import type { ToolRegistry } from '../lib/tool-registry.js';
import type { AgenticDevItemFile } from './agentic-dev-item-file.js';
import { HarnessFile } from './harness-file.js';

/** A loaded harness profile, its identity, and its reusable configuration file. */
export class Harness extends HarnessFile {
  public readonly scopes: ProfileSections['scopes'];
  public readonly schemaVersion: 1 | 2;
  public readonly name: string;
  public readonly canonicalPath: string;
  public readonly advisoryFields: ProfileSections['advisoryFields'];
  public readonly tools: ProfileSections['tools'];
  /** Resolves canonical tools to this client's native names. */
  public readonly toolCatalog: ToolCatalog;
  /** The renderer's model of this profile: every kind's entry, the sinks and the canonical path. */
  public readonly model: ProfileModel;
  public readonly usage?: ProfileSections['usage'];
  public constructor(profile: LoadedProfile, public readonly digest: string, filePath: string, registry: ToolRegistry | undefined, public readonly grantTarget: string) {
    super(profile.sections, filePath);
    this.model = profile.model;
    this.scopes = this.definition.scopes;
    this.schemaVersion = this.definition.schemaVersion;
    this.name = this.definition.name;
    this.canonicalPath = this.model.canonicalPath;
    this.advisoryFields = this.definition.advisoryFields;
    this.tools = this.definition.tools;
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
    return super.forItem(item, { ...bound, ...extra }).bind('tools', catalog.reference(), true);
  }

  /** Resolve a declared root; target overrides do not change the selected layout. */
  public installationRoot(scope: InstallationScope, target?: string, home = homedir(), cwd = process.cwd()): string {
    if (target !== undefined) return path.resolve(cwd, target);
    const root = this.scopes[scope].root;
    return root === '~' ? home : root.startsWith('~/') ? path.resolve(home, root.slice(2)) : cwd;
  }

  /** Apply the scope's longest-prefix mappings to every output destination of the model. */
  public forScope(scope: InstallationScope): Harness {
    return new Harness({ model: this.model.forScope(scope), sections: this.definition }, this.digest, this.filePath, this.toolCatalog.registry, this.grantTarget);
  }
}
