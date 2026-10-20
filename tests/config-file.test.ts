import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { parse as parseYaml } from 'yaml';
import { ConfigFile } from '../src/models/config-file.js';
import { ConfigFileTemplate } from '../src/models/config-file-template.js';
import { Harness } from '../src/models/harness.js';
import { HarnessFile } from '../src/models/harness-file.js';
import { AgenticDevItem } from '../src/models/agentic-dev-item.js';
import { AgenticDevItemFile } from '../src/models/agentic-dev-item-file.js';
import type { ConfigFields } from '../src/config-types.js';
import { loadHarness, parseHarnessDefinition } from '../src/lib/harness.js';
import { render } from '../src/lib/render.js';
import { loadSource } from '../src/lib/source.js';
import { select } from '../src/lib/selection.js';
import { completeCollection, fixture, writeEntity } from './helpers.js';
import { yamlMap } from '../src/lib/validation.js';
import type { DataMap } from '../src/types.js';

test('ConfigFile derives literals, dotted properties, arrays and nested array properties', () => {
  const file = new ConfigFile({ name: 'inspect', interface: { title: 'Inspect' }, capabilities: ['read', 'write'], groups: [{ names: ['a', 'b'] }, { names: ['c'] }] }, 'skill');
  assert.equal(file.deriveValue('ordinary text'), 'ordinary text');
  assert.equal(file.deriveValue('$skill.interface.title'), 'Inspect');
  assert.deepEqual(file.deriveValue('$skill.capabilities[]'), ['read', 'write']);
  assert.deepEqual(file.deriveValue('$skill.groups[].names[]'), [['a', 'b'], ['c']]);
  assert.equal(file.deriveValue('$skill.missing'), undefined);
  assert.equal(file.deriveValue('$$skill.name'), '$skill.name');
  const copied = file.deriveValue('$skill') as DataMap; copied.name = 'changed';
  assert.equal(file.deriveValue('$skill.name'), 'inspect');
  assert.throws(() => file.deriveValue('$agent.name'), /Unknown object/);
  assert.throws(() => file.deriveValue('$skill.name[]'), /Expected an array/);
  assert.throws(() => file.deriveValue('$skill.__proto__'), /Unsafe/);
  assert.throws(() => file.deriveValue('$skill.name()'), /Invalid object reference/);
});

test('ConfigFile evaluates boolean expressions over references', () => {
  const file = new ConfigFile({ a: true, b: false, text: 'x' }, 'skill');
  const check = (expression: string, expected: boolean): void => assert.equal(file.deriveValue(expression), expected, expression);
  check('$skill.a && $skill.b', false); check('$skill.a && $skill.a', true); check('$skill.a || $skill.b', true);
  check('!$skill.b', true); check('!$skill.a || $skill.a && !$skill.b', true); check('($skill.a || $skill.b) && $skill.b', false);
  check('$skill.a && $skill.missing', false); check('!$skill.missing', true);
  assert.throws(() => file.deriveValue('$skill.a && $skill.text'), /not a boolean/);
  assert.throws(() => file.deriveValue('$skill.a &&'), /Invalid boolean expression/);
  assert.throws(() => file.deriveValue('$skill.a && ($skill.b'), /Invalid boolean expression/);
  assert.throws(() => file.deriveValue('$skill.a & $skill.b'), /Invalid/);
  assert.throws(() => file.deriveValue('$agent.a && $skill.a'), /Unknown object/);
  assert.equal(file.deriveValue('plain && text'), 'plain && text');
  assert.equal(file.deriveValue('$$skill.a && $skill.b'), '$skill.a && $skill.b');
});

test('OpenCode lists a skill only when it is both automatic and always in the prompt', async t => {
  const f = await fixture(t); await completeCollection(f.source);
  const cases: Record<string, DataMap | undefined> = {
    both: { automatic: true, alwaysInPrompt: true }, quiet: { automatic: true }, manual: { automatic: false, alwaysInPrompt: true }, bare: undefined,
  };
  for (const [name, invocation] of Object.entries(cases)) await writeEntity(f.source, 'skill', name, invocation ? { invocation } : {});
  const selected = select(await loadSource(f.source), Object.keys(cases).map(name => `skill:${name}`));
  const output = render(selected, await loadHarness('opencode'), f.target);
  const listed = (name: string): unknown => yamlMap(/^---\n([\s\S]*?)\n---/.exec(output.files.find(file => file.path === `.opencode/skills/${name}/SKILL.md`)!.bytes.toString())![1], name).metadata;
  assert.deepEqual(listed('both'), { 'opencode/autoinvoke': true });
  for (const name of ['quiet', 'manual', 'bare']) assert.deepEqual(listed(name), { 'opencode/autoinvoke': false }, name);
});

test('disabledByDefault becomes OpenCode `disabled` and is advisory elsewhere', async t => {
  const f = await fixture(t); await completeCollection(f.source);
  await writeEntity(f.source, 'mcp', 'heavy', { transport: { type: 'stdio', command: 'heavy-mcp', args: [] }, disabledByDefault: true });
  const selected = select(await loadSource(f.source), ['mcp:heavy', 'mcp:search']);
  const servers = (name: string): DataMap => render(selected, harnessFor[name], f.target).configs[0].entries as DataMap;
  const harnessFor: Record<string, Awaited<ReturnType<typeof loadHarness>>> = {};
  for (const name of ['opencode', 'claude-code', 'codex']) harnessFor[name] = await loadHarness(name);
  assert.equal((servers('opencode').heavy as DataMap).disabled, true);
  assert.equal(Object.hasOwn(servers('opencode').search as DataMap, 'disabled'), false);
  assert.equal(JSON.stringify(servers('claude-code')).includes('disabled'), false);
  for (const name of ['claude-code', 'codex']) assert.ok(render(selected, harnessFor[name], f.target).notes.some(note => note.includes('mcp:heavy: disabledByDefault')), name);
});

test('profiles keep the canonical contract out of rule text but not out of agents or the canonical copy', async t => {
  const f = await fixture(t); await completeCollection(f.source);
  const selected = select(await loadSource(f.source), ['agent:reviewer']);
  for (const name of ['codex', 'claude-code', 'opencode']) {
    const harness = await loadHarness(name);
    const output = render(selected, harness, f.target);
    const text = (file: { path: string }): string => (output.files.find(candidate => candidate.path === file.path) as { bytes: Buffer }).bytes.toString();
    const rule = output.files.filter(file => /(^|\/)(AGENTS\.md|rules\/quality\.md)$/.test(file.path));
    assert.ok(rule.length, `${name} omitted the rule output`);
    for (const file of rule) { assert.match(text(file), /Verify observable behavior/); assert.doesNotMatch(text(file), /Canonical definition contract/); }
    const canonical = harness.canonicalPath.replaceAll('{kind}', 'rule').replaceAll('{name}', 'quality');
    assert.match(text({ path: canonical }), /name: quality/);
    assert.match(output.files.filter(file => /agents\//.test(file.path) && !file.path.includes('definitions')).map(text).join('\n'), /Canonical definition contract/);
  }
});

test('ConfigFile owns template handlers and subclasses can add a specific template rule', () => {
  class Greeting extends ConfigFileTemplate {
    public matches(template: string): boolean { return template === '{{greeting}}'; }
    public deriveValue(): string { return 'Hello'; }
  }
  class CustomFile extends ConfigFile {
    public constructor() { super({}); this.registerTemplate(new Greeting()); }
  }
  assert.equal(new CustomFile().deriveValue('{{greeting}}'), 'Hello');
});

test('ConfigFile recursively derives native objects and array item templates', () => {
  const file = new ConfigFile({ capabilities: [{ name: 'read', paths: ['src/**'] }, { name: 'write', paths: ['tests/**'] }] }, 'agent');
  assert.deepEqual(file.deriveFields({ permissions: { from: '$agent.capabilities[]', items: {
    action: '$item.name', resource: '$item.paths[]', effect: 'allow', details: { properties: { enabled: true } },
  } }, literal: { literal: '$agent.capabilities[]' }, missing: '$agent.missing' }), {
    permissions: [
      { action: 'read', resource: ['src/**'], effect: 'allow', details: { enabled: true } },
      { action: 'write', resource: ['tests/**'], effect: 'allow', details: { enabled: true } },
    ], literal: '$agent.capabilities[]',
  });
  assert.deepEqual(file.deriveFields({ optional: { from: '$agent.absent', use: 'not' }, default: { from: '$agent.absent', default: false } }), { default: false });
  assert.throws(() => file.deriveFields({ required: { from: '$agent.absent', required: true } }), /Missing template source/);
  assert.throws(() => file.deriveFields({ constructor: 'bad' }), /Unsafe/);
  assert.throws(() => file.deriveFields({ root: 'scalar', 'root.child': 'value' }), /Conflicting/);
  let deep: ConfigFields = { leaf: true };
  for (let n = 0; n < 70; n++) deep = { nested: { properties: deep } };
  assert.throws(() => file.deriveFields(deep), /nesting limit/);
});

test('loaders return real Harness and AgenticDevItem objects inheriting ConfigFile', async t => {
  const f = await fixture(t); await writeEntity(f.source, 'agent', 'sample');
  const harness = await loadHarness('opencode');
  const item = (await loadSource(f.source)).items.get('agent:sample')!;
  assert.ok(harness instanceof Harness); assert.ok(harness instanceof HarnessFile); assert.ok(harness instanceof ConfigFile);
  assert.ok(item instanceof AgenticDevItem); assert.ok(item instanceof AgenticDevItemFile); assert.ok(item instanceof ConfigFile);
  assert.equal(item.deriveValue('$agent.name'), 'sample');
  assert.throws(() => { item.definition.name = 'mutated'; }, TypeError);
  assert.equal(item.deriveValue('$agent.name'), 'sample');
  assert.equal(harness.forItem(item).deriveValue('$agent.name'), 'sample');
  assert.throws(() => harness.deriveValue('$agent.name'), /Unknown object/);
});

test('OpenCode native permissions are readable templates and do not leak to other harnesses', async t => {
  const f = await fixture(t); await completeCollection(f.source);
  await writeEntity(f.source, 'agent', 'reviewer', { capabilities: ['read', 'write', 'shell', 'search.resolve/library.id', 'search.*'], permissions: { write: 'Only assigned files' } });
  const selected = select(await loadSource(f.source), ['agent:reviewer']);
  const before = JSON.stringify(selected);
  const output = render(selected, await loadHarness('opencode'), f.target);
  const native = output.files.find(file => file.path === '.opencode/agents/reviewer.md')!.bytes.toString();
  const front = yamlMap(/^---\n([\s\S]*?)\n---/.exec(native)![1], 'agent');
  assert.deepEqual(front.permissions, [
    { action: 'read', resource: '*', effect: 'allow' }, { action: 'edit', resource: '*', effect: 'allow' },
    { action: 'shell', resource: '*', effect: 'allow' }, { action: 'search_resolve_library_id', resource: '*', effect: 'allow' },
    { action: 'search_*', resource: '*', effect: 'allow' },
  ]);
  for (const name of ['codex', 'claude-code']) {
    const other = render(selected, await loadHarness(name), f.target);
    assert.doesNotMatch(other.files.find(file => file.path.endsWith('reviewer.toml') || file.path.endsWith('reviewer.md'))!.bytes.toString(), /action:|effect: allow/);
  }
  assert.equal(JSON.stringify(selected), before);
});

test('another harness can define its own JSON layout without new code', async t => {
  const f = await fixture(t); await writeEntity(f.source, 'agent', 'reviewer', { capabilities: ['glob', 'grep'] });
  const raw = yamlMap(await readFile(new URL('../../src/harnesses/opencode.yaml', import.meta.url), 'utf8'), 'harness');
  raw.name = 'example';
  const agent = (raw.transforms as DataMap).agent as DataMap;
  agent.path = '.example/{name}.json'; agent.encoding = 'json'; agent.defaults = {};
  agent.fields = { 'custom.title': '$agent.name', 'custom.instructions': '$body', 'custom.policy': { from: '$agent.capabilities[]', items: { selector: '$item', targets: ['src/**'], decision: 'ask' } } };
  const harness = new Harness(await parseHarnessDefinition(raw), 'test');
  const output = render(select(await loadSource(f.source), ['agent:reviewer']), harness, f.target);
  const native = JSON.parse(output.files.find(file => file.path === '.example/reviewer.json')!.bytes.toString());
  assert.equal(native.custom.title, 'reviewer'); assert.match(native.custom.instructions, /reviewer instructions/);
  assert.deepEqual(native.custom.policy, [{ selector: 'glob', targets: ['src/**'], decision: 'ask' }, { selector: 'grep', targets: ['src/**'], decision: 'ask' }]);
});

test('the shared harness schema rejects obsolete operations and unknown conversions', async () => {
  const raw = yamlMap(await readFile(new URL('../../src/harnesses/opencode.yaml', import.meta.url), 'utf8'), 'harness');
  const bad: DataMap[] = [{ op: 'get', path: '$agent.name' }, { from: '$agent.name', use: 'execute' }, { from: '$agent.name()', use: 'string' }];
  for (const template of bad) {
    const next = structuredClone(raw); ((next.transforms as DataMap).agent as DataMap).fields = { name: template };
    await assert.rejects(parseHarnessDefinition(next), /permitted shape/);
  }
});

test('generic YAML output and unsupported capability reports remain intact', async t => {
  const f = await fixture(t); await writeEntity(f.source, 'agent', 'sample', { capabilities: ['send_agent_message', 'wait_agent_result'] });
  const base = await loadHarness('opencode');
  const output = render(select(await loadSource(f.source), ['agent:sample']), base, f.target);
  assert.ok(output.notes.some(note => note.includes('no verified native permission binding')));
  const custom = new Harness({ ...base.definition, name: 'custom-yaml', transforms: { ...base.transforms, agent: { ...base.transforms.agent, path: '.custom/{name}.yaml', encoding: 'yaml', fields: { title: '$agent.name', instructions: '$body' } } } }, 'custom');
  const result = render(select(await loadSource(f.source), ['agent:sample']), custom, f.target);
  assert.equal(parseYaml(result.files.find(file => file.path === '.custom/sample.yaml')!.bytes.toString()).title, 'sample');
  await writeEntity(f.source, 'agent', 'unknown', { capabilities: ['unknown_operation'] });
  const selected = select(await loadSource(f.source), ['agent:unknown']);
  assert.throws(() => render(selected, base, f.target), /Unmapped client capability/);
});
