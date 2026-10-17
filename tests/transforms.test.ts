import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { parse as parseYaml } from 'yaml';
import { evaluate, fields, type TransformContext } from '../src/lib/transforms.js';
import type { TransformExpression } from '../src/transform-types.js';
import { loadHarness, parseHarnessDefinition } from '../src/lib/harness.js';
import { render } from '../src/lib/render.js';
import { loadSource } from '../src/lib/source.js';
import { select } from '../src/lib/selection.js';
import { completeCollection, fixture, writeEntity } from './helpers.js';
import { yamlMap } from '../src/lib/validation.js';
import type { DataMap } from '../src/types.js';

const context = (): TransformContext => ({ roots: {}, resolve: value => value, notes: [] });
const literal = (value: string | boolean): TransformExpression => ({ op: 'literal', value });

test('OpenCode agent permissions are profile-defined and never leak into other harnesses', async t => {
  const f = await fixture(t); await completeCollection(f.source);
  await writeEntity(f.source, 'agent', 'reviewer', {
    capabilities: ['read', 'write', 'shell', 'search.resolve/library.id', 'search.*'],
    permissions: { write: 'Only assigned files' },
  });
  const selected = select(await loadSource(f.source), ['agent:reviewer']);
  const before = JSON.stringify(selected);
  const profile = await loadHarness('opencode');
  const output = render(selected, profile, f.target);
  const native = output.files.find(file => file.path === '.opencode/agents/reviewer.md')!.bytes.toString();
  const front = yamlMap(/^---\n([\s\S]*?)\n---/.exec(native)![1], 'agent');
  assert.deepEqual(front.permissions, [
    { action: 'read', resource: '*', effect: 'allow' },
    { action: 'edit', resource: '*', effect: 'allow' },
    { action: 'shell', resource: '*', effect: 'allow' },
    { action: 'search_resolve_library_id', resource: '*', effect: 'allow' },
    { action: 'search_*', resource: '*', effect: 'allow' },
  ]);
  for (const name of ['codex', 'claude-code']) {
    const other = render(selected, await loadHarness(name), f.target);
    const agent = other.files.find(file => file.path.endsWith('reviewer.toml') || file.path.endsWith('reviewer.md'))!.bytes.toString();
    assert.doesNotMatch(agent, /action:|resource: "\*"|effect: allow/);
  }
  assert.equal(JSON.stringify(selected), before, 'native permission construction mutated the canonical definition');
});

test('a differently named harness defines arbitrary nested JSON fields using the same interpreter', async t => {
  const f = await fixture(t); await completeCollection(f.source);
  const raw = yamlMap(await readFile(new URL('../../src/harnesses/opencode.yaml', import.meta.url), 'utf8'), 'profile');
  raw.name = 'example-harness';
  const agent = (raw.transforms as DataMap).agent as DataMap;
  agent.path = '.example/actors/{name}.json';
  agent.encoding = 'json';
  agent.defaults = {};
  agent.fields = {
    'custom.actor': { op: 'get', path: '$agent.name' },
    'custom.instructions': { op: 'get', path: '$body' },
    'custom.policy': { op: 'map', from: { op: 'get', path: '$agent.capabilities' }, value: {
      op: 'object', fields: { selector: { op: 'get', path: '$item' }, targets: { op: 'array', items: [{ op: 'literal', value: 'src/**' }] }, decision: { op: 'literal', value: 'ask' } },
    } },
  };
  await writeEntity(f.source, 'agent', 'reviewer', { capabilities: ['glob', 'grep'] });
  const profile = { ...await parseHarnessDefinition(raw), digest: 'test-profile' };
  const output = render(select(await loadSource(f.source), ['agent:reviewer']), profile, f.target);
  const native = JSON.parse(output.files.find(file => file.path === '.example/actors/reviewer.json')!.bytes.toString());
  assert.deepEqual(Object.keys(native), ['custom']);
  assert.equal(native.custom.actor, 'reviewer');
  assert.match(native.custom.instructions, /reviewer instructions/);
  assert.deepEqual(native.custom.policy, [
    { selector: 'glob', targets: ['src/**'], decision: 'ask' },
    { selector: 'grep', targets: ['src/**'], decision: 'ask' },
  ]);
});

test('profile expressions handle map filtering, lookup, conditions and missing optional values', () => {
  const c = context(); c.roots.definition = { env: { TOKEN: '${TOKEN}', MODE: 'test' } };
  const expression: TransformExpression = { op: 'map', from: { op: 'filter', from: { op: 'get', path: '$definition.env' }, where: {
    op: 'matches', value: { op: 'get', path: '$item' }, pattern: '^\\$\\{',
  } }, value: { op: 'replace', value: { op: 'get', path: '$item' }, pattern: '^\\$\\{(.*)\\}$', replacement: '$1' } };
  assert.deepEqual(evaluate(expression, c), { TOKEN: 'TOKEN' });
  assert.deepEqual(fields({ omitted: { op: 'get', path: '$definition.missing' }, present: { op: 'literal', value: false } }, c), { present: false });
  assert.equal(evaluate({ op: 'if', test: literal(true), then: { op: 'lookup', value: literal('yes'), cases: { yes: 'mapped' } }, else: { op: 'fail', message: 'must not run' } }, c), 'mapped');
});

test('expressions reject unsafe paths, target collisions, wrong types and runaway nesting', () => {
  const c = context();
  assert.throws(() => evaluate({ op: 'get', path: '$definition.__proto__' }, c), /Unsafe/);
  assert.equal(evaluate({ op: 'get', path: '$toString' }, c), undefined);
  assert.throws(() => evaluate({ op: 'get', path: '$definition.missing', required: true }, c), /Missing transform source/);
  assert.throws(() => fields({ constructor: literal('bad') }, c), /Unsafe/);
  assert.throws(() => fields({ root: literal('scalar'), 'root.child': literal('bad') }, c), /Conflicting/);
  assert.throws(() => evaluate({ op: 'map', from: literal('wrong'), value: literal('x') }, c), /expects a list or map/);
  assert.throws(() => evaluate({ op: 'if', test: literal('truthy'), then: literal('x') }, c), /must be boolean/);
  assert.throws(() => evaluate({ op: 'lookup', value: literal('unknown'), cases: {} }, c), /Unmapped/);
  let deep: TransformExpression = literal(true);
  for (let n = 0; n < 70; n++) deep = { op: 'not', value: deep };
  assert.throws(() => evaluate(deep, c), /nesting limit/);
});

test('shared harness schema rejects unknown operations and malformed nested mappings', async () => {
  const raw = yamlMap(await readFile(new URL('../../src/harnesses/opencode.yaml', import.meta.url), 'utf8'), 'profile');
  const malformed: DataMap[] = [
    { op: 'execute', script: 'arbitrary-code' },
    { op: 'map', from: { op: 'get', path: '$definition.capabilities' } },
    { op: 'object', fields: { nested: { op: 'replace', value: { op: 'literal', value: 'x' }, pattern: '[', replacement: '_' } } },
  ];
  for (const expression of malformed) {
    const next = structuredClone(raw);
    ((next.transforms as DataMap).agent as DataMap).fields = { permissions: expression };
    await assert.rejects(parseHarnessDefinition(next), /permitted shape/);
  }
});

test('generic YAML output uses the declared fields rather than harness identity', async t => {
  const f = await fixture(t); await writeEntity(f.source, 'agent', 'sample');
  const { digest: _digest, ...base } = await loadHarness('opencode');
  const profile = { ...base, name: 'custom-yaml', transforms: { ...base.transforms, agent: { ...base.transforms.agent,
    path: '.custom/{name}.yaml', encoding: 'yaml' as const, fields: { title: 'name', instructions: 'body' },
  } }, digest: 'custom' };
  const output = render(select(await loadSource(f.source), ['agent:sample']), profile, f.target);
  const document = parseYaml(output.files.find(file => file.path === '.custom/sample.yaml')!.bytes.toString());
  assert.equal(document.title, 'sample');
  assert.match(document.instructions, /sample instructions/);
});

test('OpenCode reports missing native operation bindings instead of inventing permission actions', async t => {
  const f = await fixture(t);
  await writeEntity(f.source, 'agent', 'messenger', { capabilities: ['send_agent_message', 'wait_agent_result'] });
  const profile = await loadHarness('opencode');
  const output = render(select(await loadSource(f.source), ['agent:messenger']), profile, f.target);
  assert.ok(output.notes.some(note => note.includes('no verified native permission binding')));
  const native = output.files.find(file => file.path.endsWith('messenger.md'))!.bytes.toString();
  const front = yamlMap(/^---\n([\s\S]*?)\n---/.exec(native)![1], 'agent');
  assert.deepEqual(front.permissions, []);
  await writeEntity(f.source, 'agent', 'unknown', { capabilities: ['unknown_operation'] });
  const selected = select(await loadSource(f.source), ['agent:unknown']);
  assert.throws(() => render(selected, profile, f.target), /Unmapped client capability/);
});
