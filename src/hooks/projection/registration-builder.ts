import type { HookDefinition } from '../../definitions/hook.js';
import type { HookProfile } from '../profile/hook-profile.js';
import { HookRegistration } from './hook-registration.js';
import type { RunnerLocator } from './runner-locator.js';

/** Builds one `HookRegistration` per declared event from a definition that already passed compatibility. No I/O. */
export class RegistrationBuilder {
  constructor(private readonly runner: RunnerLocator) {}

  /** `notes` receives "no native equivalent" remarks from selector mapping. */
  build(definition: HookDefinition, profile: HookProfile, resourceRoot: string, notes: string[] = []): HookRegistration[] {
    const command = this.runner.commandFor(resourceRoot);
    const argv = this.runner.argvFor(resourceRoot);
    return definition.events.flatMap(event => {
      const binding = profile.binding(event.name);
      if (!binding) throw new Error(`hook:${definition.name}: event ${event.name} has no binding; run compatibility first`);
      const matcher = binding.selectorMapper().matcherFor(definition.selector, notes);
      const outcome = binding.hasOutcomes() ? event.outcome ?? 'any' : undefined;
      const natives = outcome === undefined ? [binding.nativeName()] : binding.nativesFor(outcome);
      if (!natives) throw new Error(`hook:${definition.name}: outcome ${outcome} of ${event.name} has no native event; run compatibility first`);
      return natives.map(native => new HookRegistration(definition.name, event.name, outcome, native, matcher, definition.handler.timeoutSeconds, command, argv));
    });
  }
}
