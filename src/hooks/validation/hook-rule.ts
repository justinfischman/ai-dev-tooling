import type { HookDefinition } from '../../definitions/hook.js';

/** One cross-field check over a schema-valid hook definition. */
export interface HookRule {
  /** Messages naming the offending field; an empty list means the definition passes. */
  check(definition: HookDefinition): string[];
}
