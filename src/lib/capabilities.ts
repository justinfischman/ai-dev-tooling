import type { AgentDefinition } from '../definitions/agent.js';
import type { Grants } from '../definitions/index.js';
import { parseTool, type Tool } from '../definitions/tools.js';

export { parseTool, type Tool };

/** Every selector once, in declaration order. */
function uniqueTools(selectors: readonly string[]): Tool[] {
  const seen = new Set<string>();
  const tools: Tool[] = [];
  for (const selector of selectors) {
    if (seen.has(selector)) continue;
    seen.add(selector);
    tools.push(parseTool(selector));
  }
  return tools;
}

/** Throws when a selector is malformed or appears more than once. */
function assertUnique(selectors: readonly string[], field: string): void {
  const seen = new Set<string>();
  for (const selector of selectors) {
    parseTool(selector);
    if (seen.has(selector)) throw new Error(`${field}: ${selector} appears more than once`);
    seen.add(selector);
  }
}

/** Any definition that may declare its own tools; a kind without `capabilities` simply has none. */
export interface CapabilityCarrier { readonly kind: string; readonly name: string; readonly capabilities?: readonly string[]; readonly dependencies?: readonly string[] }

/** Every declared tool once, in declaration order. */
export function agentTools(definition: CapabilityCarrier): Tool[] {
  return uniqueTools(definition.capabilities ?? []);
}

/** Throws when one selector appears more than once. */
export function validateCapabilities(definition: AgentDefinition): void {
  assertUnique(definition.capabilities ?? [], 'agent.capabilities');
}

/** The grants any definition declares (its contract decides which kinds may); every granting kind lends tools identically. */
export interface GrantCarrier { readonly kind: string; readonly grants?: Grants; readonly dependencies?: readonly string[]; readonly components?: readonly string[] }

/** Reserved `grants.agents` entry: lend to the agents that directly depend on the granter. It cannot clash with an agent name (names never start with `@`). */
export const DEPENDENTS_TARGET = '@dependents';
export function grantsOf(definition: GrantCarrier): Grants | undefined {
  return definition.grants;
}

/** Throws when granted tools are malformed or repeated, or when `tools` has no `agents`. */
export function validateGrants(definition: GrantCarrier): void {
  const grants = grantsOf(definition);
  if (!grants) return;
  const field = `${definition.kind}.grants`;
  if (grants.except && !(grants.agents?.length === 1 && grants.agents[0] === '*')) throw new Error(`${field}.except: valid only when agents is exactly ["*"]`);
  if (grants.agents?.includes(DEPENDENTS_TARGET) && grants.agents.length !== 1) throw new Error(`${field}.agents: ${DEPENDENTS_TARGET} cannot be combined with other entries`);
  if (!grants.tools) return;
  assertUnique(grants.tools, `${definition.kind}.grants.tools`);
  if (!grants.agents?.length) throw new Error(`${definition.kind}.grants.agents: required when grants.tools is set`);
}

/** Every granted tool once, in declaration order; empty when the definition grants nothing. */
export function grantedTools(definition: GrantCarrier): Tool[] {
  return uniqueTools(grantsOf(definition)?.tools ?? []);
}

/**
 * Ids the agent depends on directly: its own `dependencies`, plus, through each bundle it lists (and bundles those list),
 * the bundle's `components`. Items reached only through a skill or rule do not count.
 */
export function directDependencyIds(agent: CapabilityCarrier, items: readonly { id: string; definition: GrantCarrier }[]): Set<string> {
  const byId = new Map(items.map(item => [item.id, item.definition]));
  const direct = new Set<string>();
  const pending = [...agent.dependencies ?? []];
  for (let id = pending.pop(); id !== undefined; id = pending.pop()) {
    if (direct.has(id)) continue;
    direct.add(id);
    const member = byId.get(id);
    pending.push(...member?.components ?? []);
  }
  return direct;
}

/**
 * What the agent may use: its own capabilities, then the tools each granter in `items` lends it
 * (granters sorted by id), each tool once. Only items of kind `grantTarget` (the contract-marked kind) receive grants. `*` matches every agent; `@dependents` matches agents that directly depend on the granter (see `directDependencyIds`); names that are not selected never apply, and `except` agents never receive the granter's tools.
 */
export function effectiveTools(agent: CapabilityCarrier, items: readonly { id: string; definition: GrantCarrier }[], grantTarget: string): Tool[] {
  const selectors = [...agent.capabilities ?? []];
  if (agent.kind !== grantTarget) return uniqueTools(selectors);
  const dependsOn = directDependencyIds(agent, items);
  for (const item of [...items].sort((a, b) => a.id.localeCompare(b.id))) {
    const grants = grantsOf(item.definition);
    if (grants?.except?.includes(agent.name)) continue;
    const targeted = grants?.agents?.includes('*') || grants?.agents?.includes(agent.name) || (grants?.agents?.includes(DEPENDENTS_TARGET) && dependsOn.has(item.id));
    if (targeted) selectors.push(...grantedTools(item.definition).map(tool => tool.selector));
  }
  return uniqueTools(selectors);
}
