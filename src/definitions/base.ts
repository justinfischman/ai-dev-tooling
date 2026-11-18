import type { DataMap, EntityId, Kind } from '../types.js';

/** Tools a skill or rule lends to installed agents: `agents` is `*` (every selected agent) or agent names, and is required with `tools`; `except` names agents that never receive them and is valid only with `agents: ['*']`. */
export interface Grants { tools?: string[]; agents?: string[]; except?: string[] }

/** Shared identity only; behavioral fields belong to the individual definitions. */
export interface DefinitionBase<K extends Kind> {
  schemaVersion: 1;
  kind: K;
  name: string;
  description: string;
  version: string;
  dependencies?: EntityId[];
  annotations?: DataMap;
}
