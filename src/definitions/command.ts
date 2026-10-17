import type { DefinitionBase } from './base.js';

export interface CommandArgument { name: string; description: string; required: boolean }
export interface CommandDefinition extends DefinitionBase<'command'> {
  prompt: string;
  argumentHint?: string;
  arguments?: CommandArgument[];
  agent?: string;
  model?: string;
}
