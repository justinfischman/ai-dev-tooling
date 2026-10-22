import type { EmitContext, HookEmitter } from './hook-emitter.js';
import type { HookRegistration } from './hook-registration.js';
import type { RunnerInstaller } from './runner-installer.js';

/** Text tokens are plain (`{name}`); code-literal tokens carry the `$` marker (`{$runnerArgv}`). Anything else is left alone. */
const TOKENS = /\{(name|digest)\}|\{\$(matcherNames|runnerArgv|runnerTimeoutMs|failClosed)\}/g;
/** Slack added to the handler timeout so the runner's own timeout fires first. */
const RUNNER_GRACE_MS = 5000;

/**
 * `mode: file`: installs the runner and writes one text file per hook from the profile's template. Tokens: `{name}`,
 * `{digest}` (text) and `{$matcherNames}` (a JSON array of native tool names, empty for every tool), `{$runnerArgv}`,
 * `{$runnerTimeoutMs}`, `{$failClosed}` (code literals,
 * JSON-encoded so no hook data can break out of them). Other braces are left alone.
 */
export class GeneratedFileEmitter implements HookEmitter {
  constructor(private readonly runner: RunnerInstaller) {}

  emit(registrations: readonly HookRegistration[], context: EmitContext): void {
    const target = context.profile.file();
    if (!target) throw new Error(`hook:${context.definition.name}: the profile has no hooks.file target`);
    const registration = this.runner.install(registrations, context);
    const names = registration.matcher.names();
    const values: Record<string, string> = {
      name: context.definition.name,
      digest: context.digest,
      matcherNames: JSON.stringify(names),
      runnerArgv: JSON.stringify(registration.argv),
      runnerTimeoutMs: String(registration.timeoutSeconds * 1000 + RUNNER_GRACE_MS),
      failClosed: String(context.definition.handler.onError === 'deny'),
    };
    const text = target.template.replace(TOKENS, (_match, text: string | undefined, code: string | undefined) => values[text ?? code ?? '']);
    context.sink.addFile(target.path.replaceAll('{name}', context.definition.name), Buffer.from(text));
  }
}
