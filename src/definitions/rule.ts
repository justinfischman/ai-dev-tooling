import type { DefinitionBase } from './base.js';

export type RuleActivation = { mode: 'always' } | { mode: 'on-demand' } | { mode: 'paths'; paths: string[] };
export interface RuleDefinition extends DefinitionBase<'rule'> {
  instructions: string;
  activation: RuleActivation;
  keywords?: string[];
}
