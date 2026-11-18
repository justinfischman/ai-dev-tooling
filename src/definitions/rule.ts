import type { DefinitionBase, Grants } from './base.js';

export type RuleActivation = { mode: 'always' } | { mode: 'on-demand' } | { mode: 'paths'; paths: string[] };
export interface RuleDefinition extends DefinitionBase<'rule'> {
  instructions: string;
  activation: RuleActivation;
  keywords?: string[];
  grants?: Grants;
}
