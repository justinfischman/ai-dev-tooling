import { profileCheck as test } from '../profile-check-runner.js';
import assert from 'node:assert/strict';
import { createEventCatalog } from '../../src/hooks/index.js';
import { harnessNames, loadHarness } from '../../src/lib/harness.js';
import { OutputMapper } from '../../src/runtime/output-mapper.js';
import { isObject, type JsonObject, type JsonValue } from '../../src/runtime/json.js';
import { parseRunnerConfig } from '../../src/runtime/runner-config.js';
import type { Decision, OutputAction, RunnerConfig } from '../../src/runtime/types.js';
import type { HookEffect } from '../../src/definitions/index.js';

/** The decision a handler returns for each effect, with every field that effect's template must carry. */
const DECISIONS: Partial<Record<HookEffect, { action: OutputAction; decision: Decision; carries: string }>> = {
  deny: { action: 'deny', decision: { decision: 'deny', reason: 'R-DENY' }, carries: 'R-DENY' },
  'rewrite-input': { action: 'rewrite-input', decision: { updatedInput: { probe: 'IN' } }, carries: 'IN' },
  'rewrite-output': { action: 'rewrite-output', decision: { updatedOutput: { probe: 'OUT' } }, carries: 'OUT' },
  'add-context': { action: 'add-context', decision: { additionalContext: 'CTX' }, carries: 'CTX' },
  'continue-turn': { action: 'continue-turn', decision: { continueTurn: true, reason: 'R-CONT' }, carries: 'R-CONT' },
};

/**
 * Known gap, reported rather than fixed here: Codex's PreToolUse templates carry no hookEventName (its fixture tests/fixtures/hooks/codex.tool-before.json
 * records them that way and marks deny "not exercised"), while every other Codex event does. Remove the entry once Codex's tool.before is confirmed or fixed.
 */
const MISSING_EVENT_NAME_ALLOWED = new Set(['codex tool.before']);

/** Problems found in one effect template when it renders `decision`, for the event whose native names are `natives`. */
function templateProblems(output: RunnerConfig['output'], action: OutputAction, decision: Decision, carries: string, natives: readonly string[], requireEventName = true): string[] {
  const result = new OutputMapper(output).map(decision);
  const problems: string[] = [];
  if (/dropped/.test(result.stderr)) problems.push(`field not carried: ${result.stderr.trim()}`);
  if (!result.stdout.includes(carries) && !result.stderr.includes(carries)) problems.push(`the ${action} payload ${carries} does not appear in the native output`);
  if (result.stdout.trim().startsWith('{')) {
    const body = JSON.parse(result.stdout) as JsonValue;
    const specific = isObject(body) ? body.hookSpecificOutput : undefined;
    if (isObject(specific)) {
      if (typeof specific.hookEventName !== 'string') { if (requireEventName) problems.push('hookSpecificOutput lacks the required hookEventName'); }
      else if (!natives.includes(specific.hookEventName)) problems.push(`hookEventName ${specific.hookEventName} is not one of ${natives.join(', ')}`);
    }
  }
  return problems;
}

const outputOf = (event: string, harness: string, template: JsonObject): RunnerConfig['output'] => parseRunnerConfig(JSON.stringify({
  schemaVersion: 1, hookId: 'hook:probe', event, harness,
  handler: { command: 'node', args: [], cwd: 'project', timeoutSeconds: 5, onError: 'allow' }, input: {}, output: template,
})).output;

for (const name of await harnessNames()) test(`${name}: every effect template of every event emits its payload and the required native fields`, async () => {
  const profile = (await loadHarness(name)).hookProfile;
  const catalog = createEventCatalog();
  let checked = 0;
  for (const event of profile.eventNames()) {
    assert.ok(catalog.names().includes(event), `${name} ${event} is a canonical event`);
    const binding = profile.binding(event);
    assert.ok(binding);
    const natives = [binding.nativeName(), ...(['success', 'failure', 'any'] as const).flatMap(outcome => binding.nativesFor(outcome) ?? [])];
    const templates = JSON.parse(JSON.stringify(binding.output() ?? {})) as JsonObject;
    for (const effect of binding.effects()) {
      const probe = DECISIONS[effect];
      if (!probe || templates[probe.action] === undefined) continue;
      checked += 1;
      assert.deepEqual(templateProblems(outputOf(event, name, templates), probe.action, probe.decision, probe.carries, natives, !MISSING_EVENT_NAME_ALLOWED.has(`${name} ${event}`)), [], `${name} ${event} ${effect}`);
    }
  }
  assert.ok(checked > 0, name);
});

test('the template check catches a tool.before rewrite-input template without hookEventName (claude-code regression)', async () => {
  const binding = (await loadHarness('claude-code')).hookProfile.binding('tool.before');
  assert.ok(binding);
  const templates = JSON.parse(JSON.stringify(binding.output() ?? {})) as JsonObject;
  const rewrite = templates['rewrite-input'];
  assert.ok(isObject(rewrite) && isObject(rewrite.stdout) && isObject(rewrite.stdout.hookSpecificOutput));
  const broken = structuredClone(templates);
  const stdout = (broken['rewrite-input'] as JsonObject).stdout as JsonObject;
  delete (stdout.hookSpecificOutput as JsonObject).hookEventName;
  const probe = DECISIONS['rewrite-input'];
  assert.ok(probe);
  assert.deepEqual(templateProblems(outputOf('tool.before', 'claude-code', templates), probe.action, probe.decision, probe.carries, ['PreToolUse']), []);
  assert.deepEqual(templateProblems(outputOf('tool.before', 'claude-code', broken), probe.action, probe.decision, probe.carries, ['PreToolUse']), ['hookSpecificOutput lacks the required hookEventName']);
});
