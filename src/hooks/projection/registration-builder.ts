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
    return definition.events.map(event => {
      const binding = profile.binding(event.name);
      if (!binding) throw new Error(`hook:${definition.name}: event ${event.name} has no binding; run compatibility first`);
      const matcher = binding.selectorMapper().matcherFor(definition.selector, notes);
      return new HookRegistration(definition.name, event.name, binding.nativeName(), matcher, definition.handler.timeoutSeconds, command, argv);
    });
  }
}
