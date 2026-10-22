import type { EmitContext, HookEmitter } from './hook-emitter.js';
import type { HookRegistration } from './hook-registration.js';
import type { RunnerInstaller } from './runner-installer.js';

const TOKENS = /\{(\$?)(name|digest|matcherExpression|runnerArgv|runnerTimeoutMs|failClosed)\}/g;
/** Slack added to the handler timeout so the runner's own timeout fires first. */
const RUNNER_GRACE_MS = 5000;

/**
 * `mode: file`: installs the runner and writes one text file per hook from the profile's template. Tokens: `{name}`,
 * `{digest}` (text) and `{$matcherExpression}`, `{$runnerArgv}`, `{$runnerTimeoutMs}`, `{$failClosed}` (code literals,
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
      matcherExpression: names.length ? `${JSON.stringify(names)}.includes(event.tool)` : 'true',
      runnerArgv: JSON.stringify(registration.argv),
      runnerTimeoutMs: String(registration.timeoutSeconds * 1000 + RUNNER_GRACE_MS),
      failClosed: String(context.definition.handler.onError === 'deny'),
    };
    const text = target.template.replace(TOKENS, (_match, _code: string, token: string) => values[token]);
    context.sink.addFile(target.path.replaceAll('{name}', context.definition.name), Buffer.from(text));
  }
}
