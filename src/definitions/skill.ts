import type { DefinitionBase, Grants } from './base.js';
import type { JsonSchema } from './json-schema.js';

/** `automatic`: the model may invoke the skill. `alwaysInPrompt`: it is worth a prompt listing on context-constrained clients. */
export interface InvocationPolicy { automatic?: boolean; alwaysInPrompt?: boolean; userInvocable?: boolean }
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
  grants?: Grants;
}
