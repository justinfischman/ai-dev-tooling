import { DecisionParser } from './decision-parser.js';
import type { ErrorPolicy } from './error-policy.js';
import type { InputMapper } from './input-mapper.js';
import type { OutputMapper } from './output-mapper.js';
import { ToolTranslator } from './tool-io.js';
import type { ProcessHost } from './process-host.js';
import { MAX_STDERR_BYTES, MAX_STDOUT_BYTES, type Decision, type Envelope, type RunnerConfig, type RunnerEnvironment, type RunnerResult } from './types.js';

/** Fixed pipeline: map input, run handler, parse result, apply error policy, map output. Holds no parsing or policy itself. */
export class HookRunner {
  constructor(
    private readonly config: RunnerConfig,
    private readonly environment: RunnerEnvironment,
    private readonly input: InputMapper,
    private readonly host: ProcessHost,
    private readonly parser: DecisionParser,
    private readonly policy: ErrorPolicy,
    private readonly output: OutputMapper,
  ) {}

  async run(stdin: string): Promise<RunnerResult> {
    const diagnostics: string[] = [];
    let decision: Decision;
    try {
      const envelope = this.input.map(stdin);
      decision = this.native(await this.decide(envelope, diagnostics), envelope, diagnostics);
    } catch (error) {
      const resolution = this.policy.resolve(error instanceof Error ? error.message : String(error));
      decision = resolution.decision;
      if (resolution.diagnostic) diagnostics.push(resolution.diagnostic);
    }
    return this.output.map(decision, diagnostics);
  }

  /** A canonical `updatedOutput` becomes the client's native result; one that cannot be rebuilt is dropped with a diagnostic. */
  private native(decision: Decision, envelope: Envelope, diagnostics: string[]): Decision {
    if (decision.updatedOutput === undefined) return decision;
    const { updatedOutput, ...rest } = decision;
    const translator = new ToolTranslator(this.config.tools?.io);
    const name = envelope.tool?.name;
    if (name === undefined || !translator.canRewrite(name)) {
      diagnostics.push(`hook returned updatedOutput but the ${name ?? envelope.tool?.nativeName ?? 'event'} result cannot be rewritten canonically; dropped`);
      return rest;
    }
    try {
      return { ...rest, updatedOutput: translator.nativeResult(name, updatedOutput, envelope.tool?.native?.result) };
    } catch (error) {
      diagnostics.push(`${error instanceof Error ? error.message : String(error)}; updatedOutput dropped`);
      return rest;
    }
  }

  /** An `allow` is never implied: a permission.request hook must declare the effect to auto-approve. (Elsewhere `allow` only accompanies a rewrite and approves nothing by itself.) */
  private rejection(decision: Decision): string | undefined {
    if (decision.decision !== 'allow' || this.config.event !== 'permission.request') return undefined;
    return this.config.effects.includes('allow') ? undefined : 'handler returned allow but the hook did not declare the allow effect';
  }

  private async decide(envelope: Envelope, diagnostics: string[]): Promise<Decision> {
    const handler = this.config.handler;
    const result = await this.host.run({
      command: handler.command, args: handler.args,
      cwd: handler.cwd === 'package' ? this.environment.packageRoot : envelope.projectRoot,
      env: { ...this.environment.env, HOOK_ID: this.config.hookId, HOOK_PROJECT_ROOT: envelope.projectRoot },
      stdin: JSON.stringify(envelope), timeoutMs: handler.timeoutSeconds * 1000,
      maxStdoutBytes: MAX_STDOUT_BYTES, maxStderrBytes: MAX_STDERR_BYTES,
    });
    const outcome = this.parser.parse(result);
    const message = outcome.kind === 'decision' ? this.rejection(outcome.decision) : outcome.message;
    if (outcome.kind === 'decision' && message === undefined) return outcome.decision;
    const resolution = this.policy.resolve(message ?? '');
    if (resolution.diagnostic) diagnostics.push(resolution.diagnostic);
    return resolution.decision;
  }
}
