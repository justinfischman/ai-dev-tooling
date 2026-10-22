import type { EmitContext, HookEmitter } from './hook-emitter.js';
import type { HookRegistration } from './hook-registration.js';
import type { RunnerInstaller } from './runner-installer.js';

/** Text tokens are plain (`{name}`); code-literal tokens carry the `$` marker (`{$runnerArgv}`). Anything else is left alone. */
const TOKENS = /\{(name|digest)\}|\{\$(matcherNames|runnerArgv|runnerTimeoutMs|failClosed|nativeEvent|outcome|snippet)\}/g;
/** Slack added to the handler timeout so the runner's own timeout fires first. */
const RUNNER_GRACE_MS = 5000;

/**
 * `mode: file`: installs the runner and writes one text file per hook from the profile's template. Tokens: `{name}`,
 * `{digest}` (text) and `{$matcherNames}` (a JSON array of native tool names, empty for every tool), `{$runnerArgv}`,
 * `{$runnerTimeoutMs}`, `{$failClosed}`, `{$nativeEvent}`, `{$outcome}` (code literals,
 * JSON-encoded so no hook data can break out of them) and `{$snippet}` (the event's profile `snippet`, filled with the same
 * tokens). Other braces are left alone.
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
      nativeEvent: JSON.stringify(registration.nativeEvent),
      outcome: JSON.stringify(registration.outcome ?? null),
    };
    const fill = (source: string, snippet: string | undefined): string => source.replace(TOKENS, (match, plain: string | undefined, code: string | undefined, offset: number) => {
      const key = plain ?? code ?? '';
      if (key !== 'snippet') return values[key];
      if (snippet === undefined) return match;
      // A multi-line snippet keeps the indentation of the line that holds the token.
      const lineStart = source.lastIndexOf('\n', offset) + 1;
      const indent = /^[ \t]*$/.test(source.slice(lineStart, offset)) ? source.slice(lineStart, offset) : '';
      return snippet.split('\n').map((line, index) => index === 0 || !line ? line : `${indent}${line}`).join('\n');
    });
    // The event's snippet is filled first (it may use every token but `{$snippet}`), then inserted into the file template.
    const snippet = context.profile.binding(registration.canonicalEvent)?.snippet();
    const text = fill(target.template, snippet === undefined ? undefined : fill(snippet, undefined));
    context.sink.addFile(target.path.replaceAll('{name}', context.definition.name), Buffer.from(text));
  }
}
