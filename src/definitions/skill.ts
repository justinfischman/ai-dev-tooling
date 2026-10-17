import type { DataMap } from '../types.js';
import type { DefinitionBase } from './base.js';

export interface SkillDefinition extends DefinitionBase<'skill'> {
  instructions: string;
  inputSchema: DataMap;
  keywords: string[];
  argumentHint?: string;
}
