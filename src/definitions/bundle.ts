import type { EntityId } from '../types.js';
import type { DefinitionBase } from './base.js';

/** Portable composition manifest. Components retain their own canonical definitions. */
export interface BundleDefinition extends DefinitionBase<'bundle'> {
  components: EntityId[];
}
