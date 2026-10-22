import { EventCatalog, EventSpec } from './vocabulary/event-catalog.js';
import { HookValidator } from './validation/hook-validator.js';
import { EffectsAllowedForEventRule, EventKnownRule, NoSecretLiteralRule, OutcomeOnlyOnToolAfterRule, SelectorMatchesEventRule, ToolsNonEmptyRule } from './validation/rules.js';

export type { EventCatalog } from './vocabulary/event-catalog.js';
export type { HookValidator } from './validation/hook-validator.js';

/** Composition root for hook objects: the only place concrete classes are named and wired. */
export function createEventCatalog(): EventCatalog {
  return new EventCatalog([new EventSpec('tool.before', ['observe', 'deny', 'rewrite-input'], true)]);
}

export function createHookValidator(catalog: EventCatalog = createEventCatalog()): HookValidator {
  return new HookValidator([
    new EventKnownRule(catalog),
    new EffectsAllowedForEventRule(catalog),
    new SelectorMatchesEventRule(catalog),
    new ToolsNonEmptyRule(),
    new OutcomeOnlyOnToolAfterRule(),
    new NoSecretLiteralRule(),
  ]);
}
