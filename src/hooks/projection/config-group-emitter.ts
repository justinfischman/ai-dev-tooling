import type { DataMap } from '../../types.js';
import { isRecord } from '../../types.js';
import type { EmitContext, HookEmitter } from './hook-emitter.js';
import type { HookRegistration } from './hook-registration.js';
import type { RunnerInstaller } from './runner-installer.js';

/**
 * `mode: config`: installs the runner and stages one registration group per event as a `ConfigOutput` with
 * `merge: 'groups'`. The group comes from the profile's template, evaluated with the existing directive engine; the
 * bound objects are `$hook` (name, handler, effects), `$matcher`, `$runner` and `$event` (the native event name).
 */
export class ConfigGroupEmitter implements HookEmitter {
  constructor(private readonly runner: RunnerInstaller) {}

  emit(registrations: readonly HookRegistration[], context: EmitContext): void {
    const target = context.profile.config();
    if (!target) throw new Error(`hook:${context.definition.name}: the profile has no hooks.config target`);
    this.runner.install(registrations, context);
    const definition = context.definition;
    const hook: DataMap = {
      name: definition.name,
      effects: [...definition.effects],
      handler: { command: context.handler.command, args: context.handler.args, cwd: context.handler.cwd, timeoutSeconds: context.handler.timeoutSeconds, onError: context.handler.onError },
    };
    const entries: DataMap = {};
    for (const registration of registrations) {
      const group = context.profile.evaluate(target.group, { hook, matcher: registration.matcher.text(), runner: registration.command, event: registration.nativeEvent }, []);
      if (!isRecord(group)) throw new Error(`hook:${definition.name}: the profile's hooks.config.group must produce an object`);
      const existing = entries[registration.nativeEvent];
      entries[registration.nativeEvent] = [...Array.isArray(existing) ? existing : [], group];
    }
    context.sink.addConfig({ path: target.path.replaceAll('{name}', definition.name), format: target.format, section: target.section, entries, merge: 'groups', ...(target.otherSources ? { otherSources: target.otherSources } : {}) });
  }
}
