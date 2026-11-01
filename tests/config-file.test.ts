import test from 'node:test';
import assert from 'node:assert/strict';
import { parse as parseYaml } from 'yaml';
import { ConfigFile } from '../src/models/config-file.js';
import { ConfigFileTemplate } from '../src/models/config-file-template.js';
import { Harness } from '../src/models/harness.js';
import { HarnessFile } from '../src/models/harness-file.js';
import { AgenticDevItem } from '../src/models/agentic-dev-item.js';
import { AgenticDevItemFile } from '../src/models/agentic-dev-item-file.js';
import type { ConfigFields, DirectiveTemplate } from '../src/config-types.js';
import { parseHarnessDefinition } from '../src/lib/harness.js';
import { render } from '../src/lib/render.js';
import { loadSource } from '../src/lib/source.js';
import { select } from '../src/lib/selection.js';
import { completeCollection, fakeHarness, fixture, writeEntity } from './helpers.js';
import { yamlMap } from '../src/lib/validation.js';
import type { DataMap } from '../src/types.js';

test('ConfigFile derives literals, dotted properties, arrays and nested array properties', () => {
  const file = new ConfigFile({ name: 'inspect', interface: { title: 'Inspect' }, capabilities: ['read', 'write'], groups: [{ names: ['a', 'b'] }, { names: ['c'] }] }, 'skill');
  assert.equal(file.deriveValue('ordinary text'), 'ordinary text');
  assert.equal(file.deriveValue('$skill.interface.title'), 'Inspect');
  assert.deepEqual(file.deriveValue('$skill.capabilities[]'), ['read', 'write']);
  assert.deepEqual(file.deriveValue('$skill.groups[].names[]'), ['a', 'b', 'c']);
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

test('a profile template lists skills only when both canonical invocation flags are true', async t => {
  const f = await fixture(t); await completeCollection(f.source);
  const cases: Record<string, DataMap | undefined> = {
    both: { automatic: true, alwaysInPrompt: true }, quiet: { automatic: true }, manual: { automatic: false, alwaysInPrompt: true }, bare: undefined,
  };
  for (const [name, invocation] of Object.entries(cases)) await writeEntity(f.source, 'skill', name, invocation ? { invocation } : {});
  const selected = select(await loadSource(f.source), Object.keys(cases).map(name => `skill:${name}`));
  const output = render(selected, await fakeHarness({ transforms: { skill: { fields: { 'metadata.listed': '$skill.invocation.automatic && $skill.invocation.alwaysInPrompt' } } } }), f.target);
  const listed = (name: string): unknown => yamlMap(/^---\n([\s\S]*?)\n---/.exec(output.files.find(file => file.path === `.synth/skills/${name}/SKILL.md`)!.bytes.toString())![1], name).metadata;
  assert.deepEqual(listed('both'), { 'listed': true });
  for (const name of ['quiet', 'manual', 'bare']) assert.deepEqual(listed(name), { 'listed': false }, name);
});

test('a profile can map disabledByDefault while other profiles report it as advisory', async t => {
  const f = await fixture(t); await completeCollection(f.source);
  await writeEntity(f.source, 'mcp', 'heavy', { transport: { type: 'stdio', command: 'heavy-mcp', args: [] }, disabledByDefault: true });
  const selected = select(await loadSource(f.source), ['mcp:heavy', 'mcp:search']);
  const mapped = await fakeHarness({ mcp: { transports: { stdio: { fields: { paused: '$mcp.disabledByDefault' } } } } });
  const servers = render(selected, mapped, f.target).configs[0].entries;
  assert.equal((servers.heavy as DataMap).paused, true);
  assert.equal(Object.hasOwn(servers.search as DataMap, 'paused'), false);
  const advisory = render(selected, await fakeHarness(), f.target);
  assert.equal(JSON.stringify(advisory.configs).includes('paused'), false);
  assert.ok(advisory.notes.some(note => note.includes('mcp:heavy: disabledByDefault')));
});

test('profiles keep the canonical contract out of rule text but not out of agents or the canonical copy', async t => {
  const f = await fixture(t); await completeCollection(f.source);
  const selected = select(await loadSource(f.source), ['agent:reviewer']);
  for (const name of ['alpha', 'beta']) {
    const harness = await fakeHarness({ name, transforms: { rule: { embedContract: false } } });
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

test('ConfigFile derives native objects, projections and absent sources', () => {
  const file = new ConfigFile({ capabilities: [{ name: 'read', paths: ['src/**'] }, { name: 'write', paths: ['tests/**'] }] }, 'agent');
  assert.deepEqual(file.deriveFields({ permissions: { $from: '$agent.capabilities[]', $use: {
    action: '$name', resource: '$paths[]', effect: 'allow', details: { enabled: true }, position: '$index',
  } }, whole: { $from: '$agent.capabilities[]' }, missing: '$agent.missing' }), {
    permissions: [
      { action: 'read', resource: ['src/**'], effect: 'allow', details: { enabled: true }, position: 0 },
      { action: 'write', resource: ['tests/**'], effect: 'allow', details: { enabled: true }, position: 1 },
    ], whole: [{ name: 'read', paths: ['src/**'] }, { name: 'write', paths: ['tests/**'] }],
  });
  assert.deepEqual(file.deriveFields({ optional: { $from: '$agent.absent', $use: '!$this' }, default: { $from: '$agent.absent', $default: false } }), { default: false });
  assert.throws(() => file.deriveFields({ required: { $from: '$agent.absent', $required: true } }), /Missing template source/);
  assert.throws(() => file.deriveFields({ constructor: 'bad' }), /Unsafe/);
  assert.throws(() => file.deriveFields({ root: 'scalar', 'root.child': 'value' }), /Conflicting/);
  let deep: ConfigFields = { leaf: true };
  for (let n = 0; n < 70; n++) deep = { nested: deep };
  assert.throws(() => file.deriveFields(deep), /nesting limit/);
});

test('a directive adds to the scope: outer objects stay reachable and nothing is silently shadowed', () => {
  const file = new ConfigFile({ name: 'owner', tools: [{ server: 'fs', operation: 'read' }, { server: 'fs', operation: 'write' }] }, 'agent');
  assert.deepEqual(file.deriveFields({ list: { $from: '$agent.tools[]', $use: { who: '$agent.name', where: '$server', both: '{$agent.name}/{$server}.{$operation}', self: '$this.operation' } } }), {
    list: [
      { who: 'owner', where: 'fs', both: 'owner/fs.read', self: 'read' },
      { who: 'owner', where: 'fs', both: 'owner/fs.write', self: 'write' },
    ],
  });
  assert.throws(() => file.deriveValue('$this'), /only available inside/);
  const clash = new ConfigFile({ rows: [{ agent: 'x' }] }, 'agent');
  assert.throws(() => clash.deriveFields({ out: { $from: '$agent.rows[]', $use: '$agent' } }), /Ambiguous reference \$agent/);
  assert.deepEqual(clash.deriveFields({ out: { $from: '$agent.rows[]', $use: '$this.agent' } }), { out: ['x'] });
});

test('lookup tables map each value, fall back, splice lists, drop duplicates and refuse the unmapped', () => {
  const file = new ConfigFile({ ops: ['read', 'write', 'read', 'search'], tools: [{ type: 'mcp', server: 'fs', operation: 'read' }, { type: 'client', operation: 'glob' }] }, 'agent');
  const table = { $from: '$agent.ops[]', $unique: true, $map: { read: ['FetchValue', 'Cat'], write: 'StoreValue' }, $else: 'Other' };
  assert.deepEqual(file.deriveFields({ names: table }), { names: ['FetchValue', 'Cat', 'StoreValue', 'Other'] });
  assert.throws(() => file.deriveFields({ names: { $from: '$agent.ops[]', $map: { read: 'FetchValue' } } }), /Unmapped value: write/);
  const keyed = { $from: '$agent.tools[]', $key: '$type', $map: { mcp: 'ext::{$server}::{$operation}', client: '{$operation}' } };
  assert.deepEqual(file.deriveFields({ names: keyed }), { names: ['ext::fs::read', 'glob'] });
  assert.throws(() => file.deriveFields({ names: { ...keyed, $map: { mcp: 'ext::{$server}::{$operation}', client: 'ext::{$server}' } } }), /Unknown object reference: \$server/);
  assert.deepEqual(file.deriveFields({ whole: { $from: '$agent.ops', $use: { first: '$this[]', at: '$index' } } }), { whole: { first: ['read', 'write', 'read', 'search'], at: 0 } });
});

test('directives reject unknown or inconsistent keys and structured interpolation', () => {
  const file = new ConfigFile({ a: 'x', list: ['p'] }, 'agent');
  assert.throws(() => file.deriveFields({ f: { $from: '$agent.a', $bogus: 1 } as never }), /Unknown directive: \$bogus/);
  assert.throws(() => file.deriveFields({ f: { $from: '$agent.a', $use: 'u', $map: {} } }), /Unmapped value/);
  assert.throws(() => file.deriveFields({ f: { $from: '$agent.a', $else: 'e' } }), /require \$map/);
  assert.throws(() => file.deriveFields({ f: { $from: '$agent.a', $unique: true } }), /needs a list/);
  assert.throws(() => file.deriveFields({ f: { $from: '$agent.a', $use: '{$agent.list}' } }), /Cannot interpolate structured value/);
});

test('loaders return real Harness and AgenticDevItem objects inheriting ConfigFile', async t => {
  const f = await fixture(t); await writeEntity(f.source, 'agent', 'sample');
  const harness = await fakeHarness();
  const item = (await loadSource(f.source)).items.get('agent:sample')!;
  assert.ok(harness instanceof Harness); assert.ok(harness instanceof HarnessFile); assert.ok(harness instanceof ConfigFile);
  assert.ok(item instanceof AgenticDevItem); assert.ok(item instanceof AgenticDevItemFile); assert.ok(item instanceof ConfigFile);
  assert.equal(item.deriveValue('$agent.name'), 'sample');
  assert.throws(() => { item.definition.name = 'mutated'; }, TypeError);
  assert.equal(item.deriveValue('$agent.name'), 'sample');
  assert.equal(harness.forItem(item).deriveValue('$agent.name'), 'sample');
  assert.throws(() => harness.deriveValue('$agent.name'), /Unknown object/);
});

test('a profile can derive native policy from capabilities without leaking it into other profiles', async t => {
  const f = await fixture(t); await completeCollection(f.source);
  await writeEntity(f.source, 'agent', 'reviewer', { capabilities: [{ tools: ['$tools.read', '$tools.write', '$tools.shell', '$tools.mcp.search.resolve_library_id', '$tools.mcp.search.*'] }], permissions: { write: 'Only assigned files' } });
  const selected = select(await loadSource(f.source), ['agent:reviewer']);
  const before = JSON.stringify(selected);
  const profile = await fakeHarness({ tools: { operations: { write: { native: ['StoreFile'] }, shell: { native: ['InvokeCommand'] } } }, transforms: { agent: { fields: { rules: { $from: '$agent.TOOLS[].native.default[]', $use: { operation: '$this', scope: '*', verdict: 'permit' } } } } } });
  const output = render(selected, profile, f.target);
  const native = output.files.find(file => file.path === '.synth/agents/reviewer.md')!.bytes.toString();
  const front = yamlMap(/^---\n([\s\S]*?)\n---/.exec(native)![1], 'agent');
  assert.deepEqual(front.rules, ['FileFetch', 'StoreFile', 'InvokeCommand', 'ext::search::resolve_library_id', 'ext::search::*'].map(operation => ({ operation, scope: '*', verdict: 'permit' })));
  const other = render(selected, await fakeHarness(), f.target);
  const otherFront = yamlMap(/^---\n([\s\S]*?)\n---/.exec(other.files.find(file => file.path === '.synth/agents/reviewer.md')!.bytes.toString())![1], 'agent');
  assert.equal(Object.hasOwn(otherFront, 'rules'), false);
  assert.equal(JSON.stringify(selected), before);
});

test('another harness can define its own JSON layout without new code', async t => {
  const f = await fixture(t); await writeEntity(f.source, 'agent', 'reviewer', { capabilities: [{ tools: ['$tools.glob', '$tools.grep'] }] });
  const raw = structuredClone((await fakeHarness({ tools: { operations: { glob: { native: ['PathFinder'] }, grep: { native: ['TextFinder'] } } } })).definition) as unknown as DataMap;
  raw.name = 'example';
  const agent = (raw.transforms as DataMap).agent as DataMap;
  agent.path = '.example/{name}.json'; agent.encoding = 'json'; agent.defaults = {};
  agent.fields = { 'custom.title': '$agent.name', 'custom.instructions': '$agent.BODY', 'custom.policy': { $from: '$agent.TOOLS[]', $use: { selector: '$qualified', targets: ['src/**'], decision: 'ask' } } };
  const harness = new Harness(await parseHarnessDefinition(raw), 'test');
  const output = render(select(await loadSource(f.source), ['agent:reviewer']), harness, f.target);
  const native = JSON.parse(output.files.find(file => file.path === '.example/reviewer.json')!.bytes.toString());
  assert.equal(native.custom.title, 'reviewer'); assert.match(native.custom.instructions, /reviewer instructions/);
  assert.deepEqual(native.custom.policy, [{ selector: 'glob', targets: ['src/**'], decision: 'ask' }, { selector: 'grep', targets: ['src/**'], decision: 'ask' }]);
});

test('the shared harness schema rejects obsolete operations and unknown conversions', async () => {
  const raw = structuredClone((await fakeHarness({ tools: { operations: { glob: { native: ['PathFinder'] }, grep: { native: ['TextFinder'] } } } })).definition) as unknown as DataMap;
  const bad: DataMap[] = [{ $from: '$agent.name', $into: 'list' }, { $from: '$agent.name', $bogus: 1 }, { $use: 'x' }, { $from: '$agent.name', $when: '' }];
  for (const template of bad) {
    const next = structuredClone(raw); ((next.transforms as DataMap).agent as DataMap).fields = { name: template };
    await assert.rejects(parseHarnessDefinition(next), /permitted shape/);
  }
});

test('generic YAML output and unsupported capability reports remain intact', async t => {
  const f = await fixture(t); await writeEntity(f.source, 'agent', 'sample', { capabilities: [{ tools: ['$tools.send_agent_message', '$tools.wait_agent_result'] }] });
  const base = await fakeHarness({ transforms: { agent: { fields: { tools: '$agent.TOOLS[].native.default[]' } } } });
  const output = render(select(await loadSource(f.source), ['agent:sample']), base, f.target);
  assert.ok(output.notes.some(note => note.includes('no native equivalent')));
  const custom = new Harness({ ...base.definition, name: 'custom-yaml', transforms: { ...base.transforms, agent: { ...base.transforms.agent, path: '.custom/{name}.yaml', encoding: 'yaml', fields: { title: '$agent.name', instructions: '$agent.BODY' } } } }, 'custom');
  const result = render(select(await loadSource(f.source), ['agent:sample']), custom, f.target);
  assert.equal(parseYaml(result.files.find(file => file.path === '.custom/sample.yaml')!.bytes.toString()).title, 'sample');
  await writeEntity(f.source, 'agent', 'unknown', { capabilities: [{ tools: ['$tools.unknown_operation'] }] });
  const selected = select(await loadSource(f.source), ['agent:unknown']);
  assert.throws(() => render(selected, base, f.target), /Unknown tool \$tools\.unknown_operation/);
});

test('entries, filters, assertions, pairs and string metadata reshape maps without converters', () => {
  const file = new ConfigFile({ env: { TOKEN: '{env:TOKEN}', MODE: 'fast', ALIAS: '{env:OTHER}' }, args: ['a', 'b'] }, 'mcp');
  const entries: DirectiveTemplate = { $from: '$mcp.env{}', $into: 'object', $use: ['$name', '$value'] };
  assert.deepEqual(file.deriveFields({ literal: { ...entries, $when: '$value.LITERAL' } }), { literal: { MODE: 'fast' } });
  assert.deepEqual(file.deriveFields({ names: { $from: '$mcp.env{}', $when: '$name == $value.ENV', $use: '$name' } }), { names: ['TOKEN'] });
  assert.deepEqual(file.deriveFields({ none: { $from: '$mcp.env{}', $when: '$name == $value.ENV && $value.LITERAL' } }), {});
  assert.deepEqual(file.deriveFields({ command: ['run', '$mcp.args[]', 'end'] }), { command: ['run', 'a', 'b', 'end'] });
  assert.throws(() => file.deriveFields({ strict: { $from: '$mcp.env{}', $assert: '$value.LITERAL || $name == $value.ENV' } }), /ALIAS.*Assertion failed/s);
  // $assert sees every element, even ones $when would filter out.
  assert.throws(() => file.deriveFields({ both: { $from: '$mcp.env{}', $when: '$value.LITERAL', $assert: '$value.LITERAL || $name == $value.ENV' } }), /ALIAS.*Assertion failed/s);
  assert.throws(() => file.deriveFields({ bad: { $from: '$mcp.args', $into: 'object' } }), /\$into/);
});

test('actions render per profile and install-time actions are identical everywhere', () => {
  const file = new ConfigFile({ env: { TOKEN: '{env:TOKEN}' }, args: ['{path:skills/x/run.py}'] }, 'mcp');
  const fields = { env: '$mcp.env', args: '$mcp.args' };
  const install = { path: (argument: string) => `/root/${argument}` };
  assert.deepEqual(file.deriveFields(fields, {}, { actions: { env: '${<arg>}' }, install }), { env: { TOKEN: '${TOKEN}' }, args: ['/root/skills/x/run.py'] });
  assert.deepEqual(file.deriveFields(fields, {}, { actions: { env: '{env:<arg>}' }, install }).env, { TOKEN: '{env:TOKEN}' });
  assert.throws(() => file.deriveFields(fields, {}, { actions: { env: null }, install }), /cannot represent \{env:TOKEN\}/);
});
