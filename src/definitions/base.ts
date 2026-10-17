import type { DataMap, EntityId, Kind } from '../types.js';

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
