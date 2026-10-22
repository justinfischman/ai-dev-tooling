import { EventCatalog, EventSpec } from './vocabulary/event-catalog.js';
import { HookValidator } from './validation/hook-validator.js';
import { EffectsAllowedForEventRule, EventKnownRule, NoSecretLiteralRule, OutcomeOnlyOnToolAfterRule, SelectorMatchesEventRule, ToolsNonEmptyRule } from './validation/rules.js';

import { SkipAwareCompatibility, StrictCompatibility } from './projection/compatibility.js';
import { EmitterRegistry, type EmitterLookup } from './projection/hook-emitter.js';
import { HookProjector } from './projection/hook-projector.js';
import { ProjectorRegistry } from './projection/kind-projector.js';
import { RegistrationBuilder } from './projection/registration-builder.js';
import { ResourceRunnerLocator, type RunnerLocator } from './projection/runner-locator.js';

export type { EventCatalog } from './vocabulary/event-catalog.js';
export type { OutputSink } from './projection/output-sink.js';
export type { ProjectionContext } from './projection/projection-context.js';
export type { ProjectorRegistry } from './projection/kind-projector.js';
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

/** No emitter is registered yet (step 5), so a hook that passes compatibility still fails with a named reason. */
export function createHookProjector(emitters: EmitterLookup = new EmitterRegistry(), runner: RunnerLocator = new ResourceRunnerLocator()): HookProjector {
  return new HookProjector(new SkipAwareCompatibility(new StrictCompatibility()), new RegistrationBuilder(runner), emitters);
}

/** The projectors `render()` consults before its per-kind branches; today only `hook`. */
export function createProjectorRegistry(emitters: EmitterLookup = new EmitterRegistry()): ProjectorRegistry {
  return new ProjectorRegistry([createHookProjector(emitters)]);
}
