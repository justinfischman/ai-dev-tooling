import path from 'node:path';
import { homedir } from 'node:os';
import { relativePath } from '../lib/validation.js';
import type { DataMap, HarnessDefinition, InstallationScope } from '../types.js';
import { HookProfile } from '../hooks/profile/hook-profile.js';
import { agentTools } from '../lib/capabilities.js';
import { ToolCatalog } from '../lib/tool-catalog.js';
import type { ToolRegistry } from '../lib/tool-registry.js';
import type { AgenticDevItemFile } from './agentic-dev-item-file.js';
import { HarnessFile } from './harness-file.js';
import { ConfigFileDirectiveEvaluator } from './config-file-directive-evaluator.js';

/** A loaded harness profile, its identity, and its reusable configuration file. */
export class Harness extends HarnessFile implements HarnessDefinition {
  public readonly scopes: HarnessDefinition['scopes'];
  public readonly schemaVersion: 1;
  public readonly name: string;
  public readonly canonicalPath: string;
  public readonly advisoryFields: HarnessDefinition['advisoryFields'];
  public readonly transforms: HarnessDefinition['transforms'];
  public readonly plugin: HarnessDefinition['plugin'];
  public readonly mcp: HarnessDefinition['mcp'];
  public readonly hooks: HarnessDefinition['hooks'];
  public readonly tools: HarnessDefinition['tools'];
  /** Resolves canonical tools to this client's native names. */
  public readonly toolCatalog: ToolCatalog;
  /** True when the agent transform reads `$agent.TOOLS`; only then are an agent's tools resolved and unmapped ones reported. */
  public readonly consumesAgentTools: boolean;
  /** Read-only view of `hooks` for projection code. */
  public readonly hookProfile: HookProfile;
  public readonly usage?: HarnessDefinition['usage'];
  public constructor(definition: HarnessDefinition, public readonly digest: string, filePath = '', registry?: ToolRegistry) {
    super(definition, filePath);
    this.scopes = this.definition.scopes;
    this.schemaVersion = this.definition.schemaVersion;
    this.name = this.definition.name;
    this.canonicalPath = this.definition.canonicalPath;
    this.advisoryFields = this.definition.advisoryFields;
    this.transforms = this.definition.transforms;
    this.plugin = this.definition.plugin;
    this.mcp = this.definition.mcp;
    this.hooks = this.definition.hooks;
    this.tools = this.definition.tools;
    this.consumesAgentTools = /\$agent\.TOOLS\b/.test(JSON.stringify(this.transforms.agent));
    this.toolCatalog = new ToolCatalog(this.definition.tools, registry);
    this.hookProfile = new HookProfile(this.hooks, new ConfigFileDirectiveEvaluator({ tools: this.toolCatalog.reference() }), this.toolCatalog);
    if (this.definition.usage) this.usage = this.definition.usage;
  }
  /** Binds the item as `$<kind>`; an agent's `TOOLS` gain the profile's native names (`$agent.TOOLS[].native.<context>`). */
  public override forItem(item: AgenticDevItemFile, extra: DataMap = {}): HarnessFile {
    const definition = item.definition;
    const catalog = this.toolCatalog;
    const tools: DataMap = this.consumesAgentTools && definition.kind === 'agent' && definition.capabilities ? { TOOLS: agentTools(definition).map(tool => catalog.resolve(tool.selector)) } : {};
    return super.forItem(item, { ...tools, ...extra }).bind('tools', catalog.reference(), true);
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
    const mappings = this.scopes[scope].pathMappings;
    const mapped = (target: string): string => {
      const prefix = Object.keys(mappings).sort((a, b) => b.length - a.length).find(prefix => target === prefix || target.startsWith(`${prefix}/`));
      return relativePath(prefix ? path.posix.normalize(`${mappings[prefix]}${target.slice(prefix.length)}`) : target);
    };
    definition.canonicalPath = mapped(definition.canonicalPath);
    definition.plugin.resourcePath = mapped(definition.plugin.resourcePath);
    definition.mcp.path = mapped(definition.mcp.path);
    definition.mcp.resourcePath = mapped(definition.mcp.resourcePath);
    if (definition.mcp.alternatePaths) definition.mcp.alternatePaths = definition.mcp.alternatePaths.map(mapped);
    if (definition.hooks.mode !== 'none') definition.hooks.resourcePath = mapped(definition.hooks.resourcePath);
    if (definition.hooks.mode === 'config') {
      definition.hooks.config.path = mapped(definition.hooks.config.path);
      definition.hooks.config.otherSources = definition.hooks.config.otherSources?.map(other => ({ ...other, path: mapped(other.path) }));
      if (definition.hooks.config.otherSources === undefined) delete definition.hooks.config.otherSources;
    }
    if (definition.hooks.mode === 'file') definition.hooks.file.path = mapped(definition.hooks.file.path);
    for (const transform of Object.values(definition.transforms)) {
      transform.path = mapped(transform.path);
      if (transform.resourcePath) transform.resourcePath = mapped(transform.resourcePath);
      if (transform.onDemandPath) transform.onDemandPath = mapped(transform.onDemandPath);
      for (const companion of transform.companions ?? []) companion.path = mapped(companion.path);
      if (transform.resourceMappings) transform.resourceMappings = Object.fromEntries(Object.entries(transform.resourceMappings).map(([source, target]) => [source, mapped(target)]));
    }
    return new Harness(definition, this.digest, this.filePath, this.toolCatalog.registry);
  }

}
