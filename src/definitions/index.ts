import type { SkillDefinition } from './skill.js';
import type { RuleDefinition } from './rule.js';
import type { MCPDefinition } from './mcp.js';
import type { PluginDefinition } from './plugin.js';
import type { CommandDefinition } from './command.js';
import type { AgentDefinition } from './agent.js';
import type { HookDefinition } from './hook.js';

export type { SkillDefinition, RuleDefinition, MCPDefinition, PluginDefinition, CommandDefinition, AgentDefinition, HookDefinition };
export type { CommandArgument } from './command.js';
export type { RuleActivation } from './rule.js';
export type { StdioTransport, RemoteTransport } from './mcp.js';
export type { CapabilityGroup, AgentPermissions } from './agent.js';
export type { HookEventName, HookEvent, HookOutcome, HookSelector, HookEffect, CommandHandler, HandlerSpec } from './hook.js';
export type { InvocationPolicy, SkillInterface } from './skill.js';
export type { JsonSchema, JsonSchemaObject, JsonType } from './json-schema.js';
export type Definition = SkillDefinition | RuleDefinition | MCPDefinition | PluginDefinition | CommandDefinition | AgentDefinition | HookDefinition;

export function instructionsFor(definition: Definition): string {
  switch (definition.kind) {
    case 'skill': case 'rule': case 'agent': return definition.instructions;
    case 'command': return definition.prompt;
    case 'mcp': case 'plugin': case 'hook': return '';
  }
}
