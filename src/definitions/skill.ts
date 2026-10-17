import type { DefinitionBase } from './base.js';
import type { JsonSchema } from './json-schema.js';

export interface InvocationPolicy { automatic?: boolean; userInvocable?: boolean }
export interface SkillInterface {
  displayName?: string;
  shortDescription?: string;
  defaultPrompt?: string;
  iconSmall?: string;
  iconLarge?: string;
  brandColor?: string;
}

export interface SkillDefinition extends DefinitionBase<'skill'> {
  instructions: string;
  inputSchema: JsonSchema;
  keywords: string[];
  argumentHint?: string;
  invocation?: InvocationPolicy;
  interface?: SkillInterface;
}
