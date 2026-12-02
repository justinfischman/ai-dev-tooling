import type { DataMap } from '../../src/types.js';
import { fakeProfiles } from '../helpers.js';

/** Invented layouts exercise separate JSON, TOML/shared-skill and nested-JSON/alternate-file behavior. */
export function lifecycleDefinitions(): Record<string, DataMap> {
  const definitions: Record<string, DataMap> = {};
  for (const name of ['alpha', 'beta', 'gamma']) {
    const prefix = `.${name}`;
    const skillRoot = name === 'beta' ? '.shared/skills' : `${prefix}/skills`;
    definitions[name] = {
      canonicalPath: `${prefix}/definitions/{kind}/{name}.yaml`,
      scopes: { global: { root: name === 'alpha' ? '~' : name === 'beta' ? '~/.beta' : '~/.config/gamma', pathMappings: name === 'alpha' ? {} : { [prefix]: '.', ...name === 'beta' ? { '.shared/skills': 'skills' } : {} } } },
      bundle: { resourcePath: `${prefix}/bundles/{name}` },
      transforms: {
        skill: { path: `${skillRoot}/{name}/SKILL.md`, resourcePath: `${skillRoot}/{name}`, companions: [{ path: `${skillRoot}/{name}/ui.yaml`, fields: { title: '$skill.interface.displayName' } }] },
        command: { path: name === 'beta' ? `${skillRoot}/{name}/SKILL.md` : `${prefix}/commands/{name}.md`, resourcePath: name === 'beta' ? `${skillRoot}/{name}` : `${prefix}/command-resources/{name}` },
        agent: { path: `${prefix}/agents/{name}.${name === 'beta' ? 'toml' : 'md'}`, resourcePath: `${prefix}/agent-resources/{name}`, ...name === 'beta' ? { encoding: 'toml', fields: { instructions: '$agent.BODY' } } : {} },
        rule: { path: name === 'alpha' ? `${prefix}/rules/{name}.md` : 'AGENTS.md', aggregate: name !== 'alpha', embedContract: false, onDemandPath: `${prefix}/rule-capsules/{name}/RULE.md`, resourcePath: `${prefix}/rule-resources/{name}`, supportedActivations: name === 'beta' ? ['always'] : ['always', 'on-demand', 'paths'], ...name === 'alpha' ? { fields: { paths: '$rule.activation.paths' } } : {} },
      },
      mcp: {
        path: name === 'alpha' ? '.alpha-mcp.json' : name === 'beta' ? '.beta/config.toml' : 'gamma.json', format: name === 'beta' ? 'toml' : 'json', section: name === 'alpha' ? 'mcpServers' : name === 'beta' ? 'mcp_servers' : 'mcp.servers', resourcePath: `${prefix}/mcp-resources/{name}`,
        ...name === 'gamma' ? { alternatePaths: ['gamma.jsonc'], previousSections: ['mcp'] } : {},
        actions: { env: '${<arg>}' },
        transports: { stdio: { fields: { command: name === 'gamma' ? { $from: '$mcp.transport.command', $use: ['$this', '$mcp.transport.args[]'] } : '$mcp.transport.command', ...name === 'gamma' ? { type: 'local', environment: '$mcp.transport.env' } : { args: '$mcp.transport.args', env: '$mcp.transport.env' } } } },
      },
    };
  }
  return definitions;
}

export function lifecycleProfiles() {
  return fakeProfiles(lifecycleDefinitions());
}
