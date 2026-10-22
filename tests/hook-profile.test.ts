import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import type { ConfigValueTemplate } from '../src/config-types.js';
import type { HookSelector } from '../src/definitions/index.js';
import { EventBinding } from '../src/hooks/profile/event-binding.js';
import { HookProfile } from '../src/hooks/profile/hook-profile.js';
import { Matcher } from '../src/hooks/profile/matcher.js';
import { SelectorMapper } from '../src/hooks/profile/selector-mapper.js';
import type { DirectiveEvaluator } from '../src/hooks/profile/directive-evaluator.js';
import { harnessNames, loadHarness, parseHarnessDefinition } from '../src/lib/harness.js';
import { yamlMap } from '../src/lib/validation.js';
import { Harness } from '../src/models/harness.js';
import type { DataMap } from '../src/types.js';

async function syntheticRaw(): Promise<DataMap> {
  return yamlMap(await readFile(new URL('../../tests/fixtures/profiles/synthetic.yaml', import.meta.url), 'utf8'), 'synthetic');
}
const fileVariant = (raw: DataMap): DataMap => {
  const { config: _config, ...hooks } = structuredClone(raw.hooks) as DataMap;
  return { ...raw, hooks: { ...hooks, mode: 'file', file: { path: '.synth/plugins/{name}.js', encoding: 'text', template: '// generated {name}' } } };
};
const withHooks = (raw: DataMap, change: (hooks: DataMap) => void): DataMap => {
  const hooks = structuredClone(raw.hooks) as DataMap;
  change(hooks);
  return { ...raw, hooks };
};
async function synthetic(raw?: DataMap): Promise<Harness> {
  return new Harness(await parseHarnessDefinition(raw ?? await syntheticRaw(), 'synthetic'), 'test');
}
const tools = (...names: string[]): HookSelector => ({ kind: 'tools', tools: names });

test('every bundled profile declares hooks and supports tool.before', async () => {
  const expected: Record<string, 'config' | 'file'> = { 'claude-code': 'config', codex: 'config', opencode: 'file' };
  for (const name of await harnessNames()) {
    const profile = (await loadHarness(name)).hookProfile;
    assert.equal(profile.mode(), expected[name], name);
    assert.deepEqual(profile.eventNames(), ['tool.before'], name);
    const binding = profile.binding('tool.before');
    assert.ok(binding, name);
    assert.ok(binding.supports('deny') && binding.supports('rewrite-input'), name);
    assert.equal(binding.supports('add-context'), false, name);
    assert.equal(profile.binding('session.start'), undefined, name);
  }
});

test('hooks schema rejects missing, unknown and incomplete blocks with named messages', async () => {
  const raw = await syntheticRaw();
  const { hooks: _hooks, ...withoutHooks } = raw;
  await assert.rejects(parseHarnessDefinition(withoutHooks), /hooks: required/);
  await assert.rejects(parseHarnessDefinition(withHooks(raw, hooks => { hooks.mode = 'daemon'; })), /hooks\.mode: unsupported value/);
  await assert.rejects(parseHarnessDefinition(withHooks(raw, hooks => { delete ((hooks.events as DataMap)['tool.before'] as DataMap).native; })), /hooks\.events\.tool\.before\.native: required/);
  await assert.rejects(parseHarnessDefinition(withHooks(raw, hooks => { hooks.extra = true; })), /hooks\.extra: unknown field/);
  await assert.rejects(parseHarnessDefinition(withHooks(raw, hooks => { delete hooks.config; })), /hooks\.config: required when mode is config/);
  await assert.rejects(parseHarnessDefinition(withHooks(raw, hooks => { hooks.file = { path: 'x', template: 'y' }; })), /hooks\.file: not allowed when mode is config/);
  await assert.rejects(parseHarnessDefinition(withHooks(raw, hooks => { delete hooks.resourcePath; })), /resourcePath/);
  await assert.rejects(parseHarnessDefinition(withHooks(raw, hooks => { hooks.events = {}; })), /hooks\.events: required when mode is config/);
  await assert.rejects(parseHarnessDefinition(withHooks(raw, hooks => { ((hooks.events as DataMap)['tool.before'] as DataMap).effects = ['rewrite-output']; })), /rewrite-output is not allowed for this event/);
  await assert.rejects(parseHarnessDefinition(withHooks(raw, hooks => { (hooks.events as DataMap)['no.such'] = { native: 'X', effects: [] }; })), /hooks\.events\.no\.such: unknown canonical event/);
  await assert.rejects(parseHarnessDefinition(withHooks(raw, hooks => { (hooks.config as DataMap).path = '../escape'; })), /Unsafe relative path/);
  await assert.rejects(parseHarnessDefinition(withHooks(raw, hooks => { (hooks.config as DataMap).section = 'a.__proto__'; })), /section/);
});

test('file mode requires a file target and mode none carries nothing else', async () => {
  const raw = await syntheticRaw();
  const file = fileVariant(raw);
  assert.equal((await synthetic(file)).hookProfile.mode(), 'file');
  await assert.rejects(parseHarnessDefinition(withHooks(file, hooks => { delete hooks.file; })), /hooks\.file: required when mode is file/);
  await assert.rejects(parseHarnessDefinition(withHooks(file, hooks => { hooks.config = { path: 'x', format: 'json', section: 's', group: {} }; })), /hooks\.config: not allowed when mode is file/);
  await assert.rejects(parseHarnessDefinition(withHooks(file, hooks => { (hooks.file as DataMap).template = '' ; })), /hooks\.file\.template/);
  const none = (hooks: DataMap): DataMap => ({ ...raw, hooks });
  const profile = (await synthetic(none({ mode: 'none', notes: 'No hook support.' }))).hookProfile;
  assert.equal(profile.mode(), 'none');
  assert.equal(profile.resourcePath(), undefined);
  assert.equal(profile.notes(), 'No hook support.');
  assert.deepEqual(profile.eventNames(), []);
  for (const extra of ['events', 'config', 'file', 'resourcePath'] as const) {
    const base = { mode: 'none', events: {}, config: { path: 'x', format: 'json', section: 's', group: {} }, file: { path: 'x', template: 'y' }, resourcePath: 'r' };
    await assert.rejects(parseHarnessDefinition(none({ mode: 'none', [extra]: base[extra] })), new RegExp(`hooks\\.${extra}: not allowed when mode is none`));
  }
});

test('hook profile reads are advisory-aware: referenced hook fields are not advisory', async () => {
  const harness = await synthetic();
  assert.ok(!harness.advisoryFields.hook.includes('handler.timeoutSeconds'));
  assert.ok(harness.advisoryFields.hook.includes('handler.onError'));
  assert.ok(harness.advisoryFields.hook.includes('handler.cwd'));
});

test('HookProfile exposes mode, paths, notes and bindings for the synthetic config variant', async () => {
  const harness = await synthetic();
  const profile = harness.hookProfile;
  assert.equal(profile.mode(), 'config');
  assert.equal(profile.resourcePath(), '.synth/hook-resources/{name}');
  assert.equal(profile.notes(), 'Synthetic clients require a manual trust step.');
  assert.equal(profile.file(), undefined);
  assert.equal(profile.config()?.path, '.synth/hooks.json');
  const binding = profile.binding('tool.before');
  assert.equal(binding?.nativeName(), 'BeforeInvoke');
  assert.equal(binding?.canonicalName(), 'tool.before');
  assert.deepEqual(binding?.effects(), ['observe', 'deny']);
  assert.equal(binding?.supports('rewrite-input'), false);
  assert.equal(profile.binding('tool.after'), undefined);
});

test('HookProfile exposes the file target for the synthetic file variant', async () => {
  const profile = (await synthetic(fileVariant(await syntheticRaw()))).hookProfile;
  assert.equal(profile.config(), undefined);
  assert.deepEqual(profile.file(), { path: '.synth/plugins/{name}.js', encoding: 'text', template: '// generated {name}' });
  assert.equal(profile.binding('tool.before')?.nativeName(), 'BeforeInvoke');
});

test('scope layouts remap hook output paths', async () => {
  const mapped = (await synthetic()).forScope('global').hooks;
  assert.ok(mapped.mode === 'config');
  assert.equal(mapped.resourcePath, 'hook-resources/{name}');
  assert.equal(mapped.config.path, 'hooks.json');
  const file = (await synthetic(fileVariant(await syntheticRaw()))).forScope('global').hooks;
  assert.ok(file.mode === 'file');
  assert.equal(file.file.path, 'plugins/{name}.js');
  assert.equal((await synthetic(await syntheticRaw())).forScope('project').hooks.mode, 'config');
});

test('SelectorMapper maps selectors through the profile table', async () => {
  const mapper = (await synthetic()).hookProfile.binding('tool.before')!.selectorMapper();
  assert.equal(mapper.matcherFor({ kind: 'all' }).isAll(), true);
  assert.equal(mapper.matcherFor({ kind: 'all' }).text(), '');
  assert.equal(mapper.matcherFor(tools('client:read')).text(), 'FileFetch');
  assert.equal(mapper.matcherFor(tools('client:read', 'client:shell')).text(), 'FileFetch,CmdRun,CmdRunAlt');
  assert.equal(mapper.matcherFor(tools('mcp:docs.search', 'client:read', 'client:read')).text(), 'ext::docs::search,FileFetch');
  const notes: string[] = [];
  assert.equal(mapper.matcherFor(tools('client:question', 'client:read'), notes).text(), 'FileFetch');
  assert.deepEqual(notes, ['client:question: no native equivalent; remains an operation requirement.']);
  assert.throws(() => mapper.matcherFor(tools('client:question')), /selector maps to no native tool: client:question/);
  assert.throws(() => mapper.matcherFor(tools('nonsense')), /Invalid tool selector/);
});

test('SelectorMapper without a mapping rejects tool selectors but accepts all', () => {
  const never: DirectiveEvaluator = { evaluate: () => { throw new Error('unexpected'); } };
  const mapper = new SelectorMapper(undefined, '|', never);
  assert.equal(mapper.matcherFor({ kind: 'all' }).isAll(), true);
  assert.throws(() => mapper.matcherFor(tools('client:read')), /no selector mapping/);
});

test('SelectorMapper only trusts string results from its evaluator and passes bindings through', () => {
  const seen: DataMap[] = [];
  const evaluator: DirectiveEvaluator = { evaluate: (_template: ConfigValueTemplate, bindings) => { seen.push(bindings); return [1]; } };
  assert.throws(() => new SelectorMapper('x', '|', evaluator).matcherFor(tools('client:read')), /native tool names/);
  assert.deepEqual(seen[0], { hook: { selector: { kind: 'tools', tools: [{ selector: 'client:read', type: 'client', operation: 'read', qualified: 'read' }] } } });
  const single: DirectiveEvaluator = { evaluate: () => 'Only' };
  assert.equal(new SelectorMapper('x', '|', single).matcherFor(tools('client:read')).text(), 'Only');
});

test('Matcher and EventBinding are plain value objects', () => {
  assert.equal(Matcher.of('A|B').text(), 'A|B');
  assert.equal(Matcher.of('A').isAll(), false);
  assert.throws(() => Matcher.of(''), /must not be empty/);
  const evaluator: DirectiveEvaluator = { evaluate: () => undefined };
  const binding = new EventBinding('tool.before', { native: 'N', effects: ['deny'], snippet: 's', input: { a: 'b' }, output: { c: 'd' } }, new SelectorMapper(undefined, '|', evaluator));
  assert.deepEqual([binding.nativeName(), binding.snippet(), binding.input(), binding.output(), binding.supports('deny'), binding.supports('observe')], ['N', 's', { a: 'b' }, { c: 'd' }, true, false]);
  const profile = new HookProfile({ mode: 'none' }, evaluator);
  assert.equal(profile.binding('tool.before'), undefined);
  assert.equal(profile.config(), undefined);
});

test('real profiles map selectors to their own native names', async () => {
  const expected: Record<string, string> = { 'claude-code': 'Bash|Edit', codex: 'Bash|apply_patch', opencode: 'shell|edit' };
  for (const name of await harnessNames()) {
    const mapper = (await loadHarness(name)).hookProfile.binding('tool.before')?.selectorMapper();
    assert.equal(mapper?.matcherFor(tools('client:shell', 'client:edit')).text(), expected[name], name);
    assert.ok(mapper?.matcherFor(tools('mcp:docs.search')).text().includes('search'), name);
  }
});
