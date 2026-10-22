import type { JsonValue } from './json.js';
import { DEFAULT_REASON, type Decision, type OutputAction, type RunnerConfig, type RunnerResult } from './types.js';

const NO_MAPPING = {
  'rewrite-input': 'updatedInput but this client has no input-rewrite mapping',
  'rewrite-output': 'updatedOutput but this client has no output-rewrite mapping',
  'add-context': 'additionalContext but this client has no context mapping',
  'continue-turn': 'continueTurn but this client has no turn-continuation mapping',
} as const;
const FIELDS = ['reason', 'updatedInput', 'updatedOutput', 'additionalContext', 'systemMessage'] as const;
type Field = typeof FIELDS[number];

/** Canonical `Decision` to native stdout and exit code, driven only by the `output` mapping data. */
export class OutputMapper {
  constructor(private readonly rules: RunnerConfig['output']) {}

  map(decision: Decision, diagnostics: readonly string[] = []): RunnerResult {
    const stderr: string[] = [...diagnostics];
    const action = this.actionFor(decision);
    if (!action) return { exitCode: 0, stdout: '', stderr: join(stderr) };
    const rule = this.rules[action];
    if (!rule) {
      if (action === 'deny') return { exitCode: 2, stdout: '', stderr: join([...stderr, decision.reason ?? DEFAULT_REASON]) };
      if (action === 'rewrite-input' || action === 'rewrite-output' || action === 'add-context' || action === 'continue-turn') stderr.push(`hook returned ${NO_MAPPING[action]}; dropped`);
      return { exitCode: 0, stdout: '', stderr: join(stderr) };
    }
    const used = new Set<Field>();
    const stdout = rule.stdout === undefined ? '' : serialize(substitute(rule.stdout, decision, used));
    const rendered = rule.stderr === undefined ? undefined : String(substitute(rule.stderr, decision, used));
    for (const field of FIELDS.filter(name => name !== 'reason' && decision[name] !== undefined && !used.has(name))) stderr.push(`hook returned ${field} but this client mapping does not carry it; dropped`);
    if (rendered) stderr.push(rendered);
    return { exitCode: rule.exitCode ?? 0, stdout, stderr: join(stderr) };
  }

  private actionFor(decision: Decision): OutputAction | undefined {
    if (decision.decision === 'deny') return 'deny';
    if (decision.continueTurn === true) return 'continue-turn';
    if (decision.updatedInput !== undefined) return 'rewrite-input';
    if (decision.updatedOutput !== undefined) return 'rewrite-output';
    if (decision.additionalContext !== undefined) return 'add-context';
    return decision.decision === 'allow' && this.rules.allow ? 'allow' : undefined;
  }
}

const join = (lines: readonly string[]): string => lines.length ? `${lines.join('\n')}\n` : '';
const serialize = (value: JsonValue): string => typeof value === 'string' ? value : `${JSON.stringify(value)}\n`;

function lookup(decision: Decision, field: Field): JsonValue | undefined {
  return field === 'reason' ? decision.reason ?? DEFAULT_REASON : decision[field];
}

/** `"$name"` as a whole string keeps the value's type; `{name}` inside a longer string interpolates text. */
function substitute(template: JsonValue, decision: Decision, used: Set<Field>): JsonValue {
  if (typeof template === 'string') {
    const whole = /^\$(\w+)$/.exec(template);
    if (whole && (FIELDS as readonly string[]).includes(whole[1])) {
      used.add(whole[1] as Field);
      return lookup(decision, whole[1] as Field) ?? null;
    }
    return template.replace(/\{(\w+)\}/g, (match: string, name: string) => {
      if (!(FIELDS as readonly string[]).includes(name)) return match;
      used.add(name as Field);
      const value = lookup(decision, name as Field);
      return typeof value === 'string' ? value : JSON.stringify(value ?? null);
    });
  }
  if (Array.isArray(template)) return template.map(item => substitute(item, decision, used));
  if (typeof template === 'object' && template !== null) {
    return Object.fromEntries(Object.entries(template).map(([key, item]) => [key, substitute(item, decision, used)]));
  }
  return template;
}
