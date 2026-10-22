import { isObject, type JsonValue } from './json.js';
import { DEFAULT_REASON, type Decision, type ProcessResult } from './types.js';

export type Outcome = { kind: 'decision'; decision: Decision } | { kind: 'error'; message: string };

const STRING_FIELDS = ['reason', 'additionalContext', 'systemMessage'] as const;

/** Handler `ProcessResult` to `Outcome`: exit 0 (empty stdout or canonical JSON), exit 2 (deny with stderr), anything else is an error. */
export class DecisionParser {
  parse(result: ProcessResult): Outcome {
    if (result.spawnError) return { kind: 'error', message: `handler could not start: ${result.spawnError}` };
    if (result.timedOut) return { kind: 'error', message: 'handler timed out' };
    if (result.exitCode === 2) return { kind: 'decision', decision: { decision: 'deny', reason: result.stderr.trim() || DEFAULT_REASON } };
    if (result.exitCode !== 0) return { kind: 'error', message: `handler exited with code ${String(result.exitCode)}` };
    if (result.stdoutTruncated) return { kind: 'error', message: 'handler output exceeded the size bound' };
    const body = result.stdout.trim();
    if (!body) return { kind: 'decision', decision: {} };
    let raw: JsonValue;
    try { raw = JSON.parse(body) as JsonValue; } catch { return { kind: 'error', message: 'handler output is not valid JSON' }; }
    return this.validate(raw);
  }

  private validate(raw: JsonValue): Outcome {
    if (!isObject(raw)) return { kind: 'error', message: 'handler output must be a JSON object' };
    if (raw.schemaVersion !== 1) return { kind: 'error', message: 'handler output needs schemaVersion 1' };
    const decision: Decision = {};
    if (raw.decision !== undefined) {
      if (raw.decision !== 'allow' && raw.decision !== 'deny') return { kind: 'error', message: 'decision must be allow or deny' };
      decision.decision = raw.decision;
    }
    for (const field of STRING_FIELDS) {
      const value = raw[field];
      if (value === undefined) continue;
      if (typeof value !== 'string') return { kind: 'error', message: `${field} must be a string` };
      decision[field] = value;
    }
    if (raw.updatedInput !== undefined) {
      if (!isObject(raw.updatedInput)) return { kind: 'error', message: 'updatedInput must be an object' };
      decision.updatedInput = raw.updatedInput;
    }
    if (raw.continueTurn !== undefined) {
      if (typeof raw.continueTurn !== 'boolean') return { kind: 'error', message: 'continueTurn must be a boolean' };
      decision.continueTurn = raw.continueTurn;
      if (raw.continueTurn && !decision.reason?.trim()) return { kind: 'error', message: 'continueTurn needs a non-empty reason (the continuation text)' };
    }
    if (raw.updatedOutput !== undefined) decision.updatedOutput = raw.updatedOutput;
    return { kind: 'decision', decision };
  }
}
