import type { EmitContext } from './hook-emitter.js';
import type { HookRegistration } from './hook-registration.js';
import type { RunnerAssets } from './runner-assets.js';
import type { RunnerConfigBuilder } from './runner-config-builder.js';

/** Where the runner directory sits inside a hook's resource directory; must match `ResourceRunnerLocator`'s default. */
export const RUNNER_DIRECTORY = 'runner';

/**
 * Writes the runner and its mapping file into `<resourceDirectory>/runner/` through the sink: the compiled files, a
 * `package.json` marking them as ES modules, and `hook.json`. One hook runs one event in this version.
 */
export class RunnerInstaller {
  constructor(private readonly assets: RunnerAssets, private readonly config: RunnerConfigBuilder) {}

  install(registrations: readonly HookRegistration[], context: EmitContext): HookRegistration {
    const [registration, ...rest] = registrations;
    if (!registration) throw new Error(`hook:${context.definition.name}: nothing to register`);
    if (rest.some(other => other.canonicalEvent !== registration.canonicalEvent)) throw new Error(`hook:${context.definition.name}: one hook can run only one event in this version`);
    const directory = `${context.resourceDirectory}/${RUNNER_DIRECTORY}`;
    for (const file of this.assets.files()) context.sink.addFile(`${directory}/${file.name}`, file.bytes);
    context.sink.addFile(`${directory}/hook.json`, Buffer.from(this.config.build(registration, context)));
    return registration;
  }
}
