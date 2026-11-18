import type { DefinitionBase } from './base.js';

/** Descriptive scope constraints. These are instructions, never implicit native grants. */
export interface AgentPermissions { read?: string; write?: string; execute?: string; delegate?: string }
export interface AgentDefinition extends DefinitionBase<'agent'> {
  instructions: string;
  /** Tools the agent may use, as catalog references: `$tools.<id>` or `$tools.mcp.<server>.<operation>`. */
  capabilities?: string[];
  /** Skills a harness may load eagerly with the agent; other skill dependencies load on demand. */
  preloadSkills?: string[];
  model?: string;
  inputs?: string[];
  outputs?: string[];
  resourceRequirements?: string[];
  permissions?: AgentPermissions;
}
