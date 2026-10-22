import { DecisionParser } from './decision-parser.js';
import { errorPolicyFor } from './error-policy.js';
import { HookRunner } from './hook-runner.js';
import { InputMapper } from './input-mapper.js';
import { OutputMapper } from './output-mapper.js';
import { SpawnProcessHost, type ProcessHost } from './process-host.js';
import type { RunnerConfig, RunnerEnvironment } from './types.js';

/** Composition root of the runtime: the only place concrete runtime classes are wired. */
export function createHookRunner(config: RunnerConfig, environment: RunnerEnvironment, host: ProcessHost = new SpawnProcessHost()): HookRunner {
  return new HookRunner(config, environment, new InputMapper(config, environment), host, new DecisionParser(), errorPolicyFor(config.handler.onError), new OutputMapper(config.output));
}
