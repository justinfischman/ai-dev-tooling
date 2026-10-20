import type { DefinitionBase } from './base.js';

export interface ConditionalCapabilities { capabilities: string[]; when: string; limits: string }
export interface CapabilityRequirements { required: string[]; conditional: ConditionalCapabilities[] }
/** Descriptive scope constraints. These are instructions, never implicit native grants. */
export interface AgentPermissions { read?: string; write?: string; execute?: string; delegate?: string }
export interface AgentDefinition extends DefinitionBase<'agent'> {
  instructions: string;
  capabilities?: string[];
  /** Skills a harness may load eagerly with the agent; other skill dependencies load on demand. */
  preloadSkills?: string[];
  model?: string;
  capabilityRequirements?: CapabilityRequirements;
  inputs?: string[];
  outputs?: string[];
  resourceRequirements?: string[];
  permissions?: AgentPermissions;
}
