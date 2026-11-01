import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { stringify } from 'yaml';
import type { HookDefinition, HookEventName, HookSelector } from '../src/definitions/index.js';
import { EventCatalog, EventSpec } from '../src/hooks/vocabulary/event-catalog.js';
import { createEventCatalog, createHookValidator } from '../src/hooks/index.js';
import { EffectsAllowedForEventRule, EventKnownRule, NoSecretLiteralRule, OutcomeOnlyOnToolAfterRule, SelectorMatchesEventRule, ToolsNonEmptyRule } from '../src/hooks/validation/rules.js';
import { HookValidator } from '../src/hooks/validation/hook-validator.js';
import type { HookRule } from '../src/hooks/validation/hook-rule.js';
import { definitionDependencies, loadContract, parseDefinition } from '../src/lib/contracts.js';
import { createEntity } from '../src/lib/authoring.js';
import { expandSelectors, select } from '../src/lib/selection.js';
import { loadSource } from '../src/lib/source.js';
import { KINDS } from '../src/types.js';
import { yamlMap } from '../src/lib/validation.js';
import { render } from '../src/lib/render.js';
import { fakeHarness, fixture, writeEntity } from './helpers.js';

const hook = (changes: Partial<HookDefinition> = {}): HookDefinition => ({
  schemaVersion: 1, kind: 'hook', name: 'guard', description: 'Guard', version: '1.0.0',
  events: [{ name: 'tool.before' }], selector: { kind: 'all' }, effects: ['observe'],
  handler: { type: 'command', command: 'node', args: ['guard.js'], cwd: 'project', timeoutSeconds: 10, onError: 'allow' },
  onUnsupported: 'fail', ...changes,
});
/** A catalog wider than the shipped pilot one: proves new events are data registrations, not code edits. */
const wide = new EventCatalog([
  new EventSpec('tool.before', ['observe', 'deny', 'rewrite-input'], true),
  new EventSpec('tool.after', ['observe', 'rewrite-output'], true),
  new EventSpec('session.start', ['observe', 'add-context'], false),
]);

test('EventSpec answers effect and selector questions; EventCatalog is a closed lookup', () => {
  const spec = new EventSpec('tool.before', ['observe', 'deny'], true);
  assert.equal(spec.allows('deny'), true);
  assert.equal(spec.allows('rewrite-output'), false);
  assert.equal(spec.acceptsSelector(), true);
  assert.deepEqual(wide.names(), ['session.start', 'tool.after', 'tool.before']);
  assert.equal(wide.get('prompt.submit'), undefined);
  assert.equal(wide.get('tool.after')?.name, 'tool.after');
  assert.throws(() => new EventCatalog([spec, spec]), /duplicate event/);
});

test('shipped catalog is the tool, prompt, session, compaction and turn vocabulary', () => {
  assert.deepEqual(createEventCatalog().names(), ['compact.after', 'compact.before', 'permission.request', 'prompt.submit', 'session.end', 'session.start', 'subagent.start', 'subagent.stop', 'tool.after', 'tool.before', 'turn.end']);
  assert.equal(createEventCatalog().get('turn.end')!.allows('continue-turn'), true);
  assert.equal(createEventCatalog().get('prompt.submit')!.allows('deny'), true);
  const after = createEventCatalog().get('tool.after')!;
  assert.deepEqual(['observe', 'rewrite-output', 'add-context', 'deny', 'rewrite-input'].map(effect => after.allows(effect as never)), [true, true, true, false, false]);
  const spec = createEventCatalog().get('tool.before')!;
  for (const effect of ['observe', 'deny', 'rewrite-input'] as const) assert.equal(spec.allows(effect), true);
  assert.equal(spec.allows('continue-turn'), false);
});

test('EventKnownRule rejects events outside the catalog', () => {
  const rule = new EventKnownRule(wide);
  assert.deepEqual(rule.check(hook()), []);
  assert.deepEqual(rule.check(hook({ events: [{ name: 'session.start' }] })), []);
  assert.match(rule.check(hook({ events: [{ name: 'compact.before' }] }))[0], /events\[0\].*unknown event "compact.before"/);
});

test('EffectsAllowedForEventRule rejects every illegal effect/event combination', () => {
  const rule = new EffectsAllowedForEventRule(wide);
  const effects = ['observe', 'deny', 'rewrite-input', 'rewrite-output', 'add-context', 'continue-turn'] as const;
  for (const spec of wide.names().map(name => wide.get(name)!)) for (const effect of effects) {
    const messages = rule.check(hook({ events: [{ name: spec.name }], effects: [effect], selector: { kind: 'all' } }));
    assert.equal(messages.length, spec.allows(effect) ? 0 : 1, `${spec.name} ${effect}`);
    if (!spec.allows(effect)) assert.match(messages[0], new RegExp(`effects.*"${effect}".*"${spec.name}"`));
  }
  const several = rule.check(hook({ events: [{ name: 'tool.before' }, { name: 'tool.after' }], effects: ['deny'] }));
  assert.equal(several.length, 1, 'deny is legal on tool.before and illegal only on tool.after');
  assert.deepEqual(rule.check(hook({ events: [{ name: 'compact.after' }], effects: ['deny'] })), [], 'unknown events are EventKnownRule territory');
});

test('SelectorMatchesEventRule allows tool selectors only on events that accept them', () => {
  const rule = new SelectorMatchesEventRule(wide);
  const tools: HookSelector = { kind: 'tools', tools: ['$tools.read'] };
  assert.deepEqual(rule.check(hook({ selector: tools })), []);
  assert.deepEqual(rule.check(hook({ events: [{ name: 'session.start' }], selector: { kind: 'all' } })), []);
  assert.match(rule.check(hook({ events: [{ name: 'session.start' }], selector: tools }))[0], /selector.*"session.start".*does not accept/);
});

test('ToolsNonEmptyRule rejects empty and blank tool lists', () => {
  const rule = new ToolsNonEmptyRule();
  assert.deepEqual(rule.check(hook({ selector: { kind: 'tools', tools: ['$tools.read'] } })), []);
  assert.deepEqual(rule.check(hook()), []);
  assert.match(rule.check(hook({ selector: { kind: 'tools', tools: [] } }))[0], /selector.tools.*at least one/);
  assert.match(rule.check(hook({ selector: { kind: 'tools', tools: ['$tools.read', ' '] } }))[0], /selector.tools\[1\].*blank/);
});

test('OutcomeOnlyOnToolAfterRule rejects outcome on any other event', () => {
  const rule = new OutcomeOnlyOnToolAfterRule();
  assert.deepEqual(rule.check(hook({ events: [{ name: 'tool.after', outcome: 'failure' }] })), []);
  assert.deepEqual(rule.check(hook({ events: [{ name: 'tool.after' }] })), []);
  assert.match(rule.check(hook({ events: [{ name: 'tool.before', outcome: 'success' }] }))[0], /events\[0\].outcome.*only.*tool.after/);
});

test('NoSecretLiteralRule rejects credential-like literals in the handler but allows references', () => {
  const rule = new NoSecretLiteralRule();
  assert.deepEqual(rule.check(hook()), []);
  assert.deepEqual(rule.check(hook({ handler: { ...hook().handler, args: ['--token', '${TOKEN}', '{env:API_KEY}'] } })), []);
  for (const literal of ['sk-abcdefghijklmnopqrstuvwx', 'ghp_abcdefghijklmnopqrstuvwxyz0123456789', 'AKIAABCDEFGHIJKLMNOP', 'password=hunter2hunter2',
    'Bearer abcdefghijklmnopqrstuvwxyz012345', '-----BEGIN PRIVATE KEY-----']) {
    assert.match(rule.check(hook({ handler: { ...hook().handler, args: ['--x', literal] } }))[0], /handler.args\[1\].*secret/, literal);
  }
  assert.match(rule.check(hook({ handler: { ...hook().handler, command: 'curl -H "Authorization: Bearer abcdefghijklmnopqrstuvwxyz012345"' } }))[0], /handler.command.*secret/);
});

test('HookValidator aggregates every rule and names the hook', () => {
  const calls: string[] = [];
  const rules: HookRule[] = [{ check: () => { calls.push('a'); return ['first']; } }, { check: () => { calls.push('b'); return ['second']; } }];
  const validator = new HookValidator(rules);
  assert.deepEqual(validator.check(hook()), ['first', 'second']);
  assert.deepEqual(calls, ['a', 'b']);
  assert.throws(() => validator.assertValid(hook()), /hook:guard: first; second/);
  assert.doesNotThrow(() => new HookValidator([]).assertValid(hook()));
});

test('createHookValidator wires the six rules over the shipped catalog', () => {
  const validator = createHookValidator();
  assert.deepEqual(validator.check(hook()), []);
  assert.ok(validator.check(hook({ events: [{ name: 'session.pause' as HookEventName }] })).some(message => /unknown event/.test(message)));
  assert.ok(validator.check(hook({ effects: ['continue-turn'] })).some(message => /not allowed/.test(message)));
  assert.ok(validator.check(hook({ events: [{ name: 'tool.before', outcome: 'any' }] })).some(message => /only/.test(message)));
  assert.ok(validator.check(hook({ selector: { kind: 'tools', tools: [] } })).some(message => /at least one/.test(message)));
  assert.ok(validator.check(hook({ handler: { ...hook().handler, args: ['sk-abcdefghijklmnopqrstuvwx'] } })).some(message => /secret/.test(message)));
});

test('hook contract rejects malformed shapes before the rules run', async () => {
  const valid = hook() as unknown as Record<string, unknown>;
  await parseDefinition(valid, 'hook', 'guard');
  const cases: [string, Record<string, unknown>, RegExp][] = [
    ['empty events', { ...valid, events: [] }, /insufficient entries/],
    ['unknown event field', { ...valid, events: [{ name: 'tool.before', extra: true }] }, /unknown field/],
    ['bad event syntax', { ...valid, events: [{ name: 'ToolBefore' }] }, /does not match/],
    ['unknown effect', { ...valid, effects: ['explode'] }, /unsupported value/],
    ['empty effects', { ...valid, effects: [] }, /insufficient entries/],
    ['empty tools', { ...valid, selector: { kind: 'tools', tools: [] } }, /permitted shape/],
    ['bad tool selector', { ...valid, selector: { kind: 'tools', tools: ['read'] } }, /permitted shape/],
    ['selector extras', { ...valid, selector: { kind: 'all', tools: ['$tools.read'] } }, /permitted shape/],
    ['unknown handler type', { ...valid, handler: { ...hook().handler, type: 'http' } }, /expected "command"/],
    ['handler missing onError', { ...valid, handler: { type: 'command', command: 'node', args: [], cwd: 'project', timeoutSeconds: 1 } }, /onError: required/],
    ['zero timeout', { ...valid, handler: { ...hook().handler, timeoutSeconds: 0 } }, /below minimum/],
    ['bad cwd', { ...valid, handler: { ...hook().handler, cwd: 'home' } }, /unsupported value/],
    ['bad onUnsupported', { ...valid, onUnsupported: 'ignore' }, /unsupported value/],
    ['missing onUnsupported', Object.fromEntries(Object.entries(valid).filter(([key]) => key !== 'onUnsupported')), /onUnsupported: required/],
  ];
  for (const [label, value, pattern] of cases) await assert.rejects(parseDefinition(value, 'hook'), pattern, label);
});

test('parseDefinition delegates cross-field checks to the hook validator with named messages', async () => {
  const valid = hook() as unknown as Record<string, unknown>;
  await assert.rejects(parseDefinition({ ...valid, events: [{ name: 'session.pause' }] }, 'hook'), /hook:guard: .*unknown event "session.pause"/);
  await assert.rejects(parseDefinition({ ...valid, effects: ['continue-turn'] }, 'hook'), /hook:guard: .*"continue-turn" is not allowed for event "tool.before"/);
  await assert.rejects(parseDefinition({ ...valid, events: [{ name: 'tool.before', outcome: 'success' }] }, 'hook'), /outcome.*only.*tool.after/);
  await assert.rejects(parseDefinition({ ...valid, handler: { ...hook().handler, args: ['AKIAABCDEFGHIJKLMNOP'] } }, 'hook'), /secret/);
});

test('hook contract places packages under hooks/ with optional resource folders', async () => {
  const contract = await loadContract('hook');
  assert.equal(contract.directory, 'hooks');
  assert.equal(contract.layout.entrypoint, 'HOOK.yaml');
  assert.deepEqual(contract.layout.entries.map(entry => entry.path).sort(), ['HOOK.yaml', 'LICENSE', 'README.md', 'assets', 'references', 'scripts', 'templates']);
  assert.deepEqual(contract.nativeFields, []);
});

test('create scaffolds a valid minimal tool.before hook with a placeholder handler', async t => {
  const f = await fixture(t);
  const file = await createEntity(f.source, 'hook:example', { description: 'Example hook' });
  assert.equal(path.relative(f.source, file), 'hooks/example/HOOK.yaml');
  const data = yamlMap(await readFile(file, 'utf8'), 'hook');
  assert.deepEqual(data.events, [{ name: 'tool.before' }]);
  assert.deepEqual(data.selector, { kind: 'all' });
  assert.deepEqual(data.effects, ['observe']);
  assert.equal((data.handler as { command: string }).command, 'REPLACE_WITH_HOOK_EXECUTABLE');
  assert.equal(data.onUnsupported, 'fail');
  await assert.rejects(createEntity(f.source, 'hook:with-body', { description: 'x', bodyFile: file }), /hook has no instruction body/);
});

test('kind lists follow KINDS: wildcard selectors, id pattern and plugin components', async () => {
  for (const kind of KINDS) assert.deepEqual(expandSelectors([`${kind}:*`], [`${kind}:one`]), [`${kind}:one`]);
  assert.throws(() => expandSelectors(['nothing:*'], ['hook:one']), /Invalid selector/);
  const common = yamlMap(await readFile(new URL('../../src/contracts/common.yaml', import.meta.url), 'utf8'), 'common');
  const pattern = new RegExp(((common.$defs as { id: { pattern: string } }).id).pattern);
  for (const kind of KINDS) assert.ok(pattern.test(`${kind}:name`), kind);
  assert.equal(pattern.test('unknown:name'), false);
  const names = /^\^\(([^)]*)\)/.exec(pattern.source)![1].split('|');
  assert.deepEqual([...names].sort(), [...KINDS].sort(), 'common.yaml id pattern lists exactly KINDS');
});

test('a hook calling a skill-owned script pulls the skill into its closure', async t => {
  const f = await fixture(t);
  const skill = await writeEntity(f.source, 'skill', 'inspect');
  await mkdir(path.join(skill, 'scripts'));
  await writeFile(path.join(skill, 'scripts/guard.js'), 'process.exit(0)\n');
  await writeEntity(f.source, 'hook', 'guard', { handler: { ...hook().handler, args: ['{path:skills/inspect/scripts/guard.js}'] } });
  await writeEntity(f.source, 'plugin', 'kit', { components: ['hook:guard'] });
  const collection = await loadSource(f.source);
  assert.deepEqual(collection.items.get('hook:guard')!.dependencies, ['skill:inspect']);
  assert.deepEqual(select(collection, ['hook:guard']).items.map(item => item.id), ['skill:inspect', 'hook:guard']);
  assert.deepEqual(select(collection, ['plugin:kit']).items.map(item => item.id), ['skill:inspect', 'hook:guard', 'plugin:kit']);
});

test('definitionDependencies resolves {path:} folders from contracts for hooks and plugins, ignores self and unknown folders', async () => {
  const definition = hook({ handler: { ...hook().handler, command: 'node', args: ['{path:hooks/guard/scripts/a.js}', '{path:plugins/kit/x}', '{path:rules/quality/y}', '{path:mcp/search/z}', '{path:elsewhere/q/w}'] } });
  assert.deepEqual(await definitionDependencies(definition), ['mcp:search', 'plugin:kit', 'rule:quality']);
  const declared = hook({ dependencies: ['skill:inspect'], handler: { ...hook().handler, command: '{path:skills/inspect/run.sh}', args: [] } });
  assert.deepEqual(await definitionDependencies(declared), ['skill:inspect']);
});

test('hooks directory is loaded and validated from a collection', async t => {
  const f = await fixture(t);
  await writeEntity(f.source, 'hook', 'guard');
  assert.ok((await loadSource(f.source)).items.has('hook:guard'));
  await writeEntity(f.source, 'hook', 'bad', { effects: ['continue-turn'] });
  await assert.rejects(loadSource(f.source), /hook:bad: .*not allowed/);
  await writeFile(path.join(f.source, 'hooks/bad/HOOK.yaml'), stringify({ ...hook({ name: 'bad' }) }));
  assert.ok((await loadSource(f.source)).items.has('hook:bad'));
});

test('rendering a hook the profile cannot represent fails with the unmet requirement', async t => {
  const f = await fixture(t);
  await writeEntity(f.source, 'hook', 'guard', { selector: { kind: 'tools', tools: ['$tools.question'] } });
  const selected = select(await loadSource(f.source), ['hook:guard']);
  const profile = await fakeHarness({ tools: { operations: { question: { note: 'Unsupported in this fixture.' } } } });
  assert.throws(() => render(selected, profile, f.target), /hook:guard: selector is not representable on tool\.before/);
});
