import type { DefinitionBase } from './base.js';

export interface AgentDefinition extends DefinitionBase<'agent'> {
  instructions: string;
  capabilities: string[];
  model?: string;
}
