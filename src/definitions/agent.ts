import type { DefinitionBase } from './base.js';

/**
 * Tools an agent may use, as prefixed selectors: `mcp:<server>.<operation>` or `client:<operation>`.
 * A group without `when` is required; a group with `when` is used only in that situation, within `limits`.
 */
export interface CapabilityGroup { tools: string[]; when?: string; limits?: string }
/** Descriptive scope constraints. These are instructions, never implicit native grants. */
export interface AgentPermissions { read?: string; write?: string; execute?: string; delegate?: string }
export interface AgentDefinition extends DefinitionBase<'agent'> {
  instructions: string;
  capabilities?: CapabilityGroup[];
  /** Skills a harness may load eagerly with the agent; other skill dependencies load on demand. */
  preloadSkills?: string[];
  model?: string;
  inputs?: string[];
  outputs?: string[];
  resourceRequirements?: string[];
  permissions?: AgentPermissions;
}
