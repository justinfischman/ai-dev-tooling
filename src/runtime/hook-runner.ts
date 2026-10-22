import { DecisionParser } from './decision-parser.js';
import type { ErrorPolicy } from './error-policy.js';
import type { InputMapper } from './input-mapper.js';
import type { OutputMapper } from './output-mapper.js';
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
      decision = await this.decide(this.input.map(stdin), diagnostics);
    } catch (error) {
      const resolution = this.policy.resolve(error instanceof Error ? error.message : String(error));
      decision = resolution.decision;
      if (resolution.diagnostic) diagnostics.push(resolution.diagnostic);
    }
    return this.output.map(decision, diagnostics);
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
    if (outcome.kind === 'decision') return outcome.decision;
    const resolution = this.policy.resolve(outcome.message);
    if (resolution.diagnostic) diagnostics.push(resolution.diagnostic);
    return resolution.decision;
  }
}
