import { EventCatalog, EventSpec } from './vocabulary/event-catalog.js';
import { HookValidator } from './validation/hook-validator.js';
import { EffectsAllowedForEventRule, EventKnownRule, NoSecretLiteralRule, OutcomeOnlyOnToolAfterRule, SelectorMatchesEventRule, ToolsNonEmptyRule } from './validation/rules.js';

import { SkipAwareCompatibility, StrictCompatibility } from './projection/compatibility.js';
import { ConfigGroupEmitter } from './projection/config-group-emitter.js';
import { GeneratedFileEmitter } from './projection/generated-file-emitter.js';
import { EmitterRegistry, type EmitterLookup, type HookEmitter, type HookMode } from './projection/hook-emitter.js';
import { NullEmitter } from './projection/null-emitter.js';
import { DirectoryRunnerAssets, type RunnerAssets } from './projection/runner-assets.js';
import { RunnerConfigBuilder } from './projection/runner-config-builder.js';
import { RunnerInstaller } from './projection/runner-installer.js';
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
  return new EventCatalog([
    new EventSpec('tool.before', ['observe', 'deny', 'rewrite-input'], true),
    new EventSpec('tool.after', ['observe', 'rewrite-output', 'add-context'], true),
    new EventSpec('prompt.submit', ['observe', 'deny', 'add-context'], false),
    new EventSpec('session.start', ['observe', 'add-context'], false),
    new EventSpec('turn.end', ['observe', 'continue-turn'], false),
    new EventSpec('permission.request', ['observe', 'deny', 'allow'], true),
    new EventSpec('subagent.start', ['observe', 'add-context'], false),
    new EventSpec('subagent.stop', ['observe', 'continue-turn'], false),
    new EventSpec('session.end', ['observe'], false),
    new EventSpec('compact.before', ['observe'], false),
    new EventSpec('compact.after', ['observe'], false),
  ]);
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

/** The compiled runner lives beside this package's compiled `hooks` directory (`dist/src/runtime`). */
export function createRunnerAssets(): RunnerAssets {
  return new DirectoryRunnerAssets(new URL('../runtime/', import.meta.url));
}

/** One emitter per profile mode: config groups, a generated file, or (never reached) nothing. */
export function createEmitterRegistry(assets: RunnerAssets = createRunnerAssets()): EmitterRegistry {
  const runner = new RunnerInstaller(assets, new RunnerConfigBuilder());
  return new EmitterRegistry(new Map<HookMode, HookEmitter>([['config', new ConfigGroupEmitter(runner)], ['file', new GeneratedFileEmitter(runner)], ['none', new NullEmitter()]]));
}

export function createHookProjector(emitters: EmitterLookup = createEmitterRegistry(), runner: RunnerLocator = new ResourceRunnerLocator()): HookProjector {
  return new HookProjector(new SkipAwareCompatibility(new StrictCompatibility()), new RegistrationBuilder(runner), emitters);
}

/** The projectors `render()` consults before its per-kind branches; today only `hook`. */
export function createProjectorRegistry(emitters: EmitterLookup = createEmitterRegistry()): ProjectorRegistry {
  return new ProjectorRegistry([createHookProjector(emitters)]);
}
