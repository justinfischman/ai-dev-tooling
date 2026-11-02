import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { parse as parseToml } from 'smol-toml';
import { type DataMap, type HarnessDefinition } from '../src/types.js';
import type { AgentDefinition, JsonSchema } from '../src/definitions/index.js';
import { loadSource } from '../src/lib/source.js';
import { parseHarnessDefinition } from '../src/lib/harness.js';
import { assertCanonicalAnnotations, parseDefinition } from '../src/lib/contracts.js';
import { render } from '../src/lib/render.js';
import { select } from '../src/lib/selection.js';
import { yamlMap } from '../src/lib/validation.js';
import { completeCollection, fakeHarness, fixture, writeEntity } from './helpers.js';

function frontmatter(text: string): DataMap {
  const match = /^---\n([\s\S]*?)\n---\n/.exec(text);
  assert.ok(match, 'expected native frontmatter');
  return yamlMap(match[1], 'frontmatter');
}

test('every harness preserves identical canonical definitions, including rich nested structures', async t => {
  const f = await fixture(t); await completeCollection(f.source);
  const iconFolder = await writeEntity(f.source, 'skill', 'inspect', {
    instructions: 'Inspect the requested change.',
    invocation: { automatic: true, userInvocable: true },
    interface: { displayName: 'Inspect', shortDescription: 'Inspect a change', defaultPrompt: 'Use $inspect on my changes.', iconSmall: './assets/icon.svg' },
    inputSchema: { type: 'object', properties: { results: { type: 'array', items: { type: 'object', properties: { status: { enum: ['pass', 'fail'] } }, required: ['status'] } } }, required: ['results'] },
  });
  await mkdir(path.join(iconFolder, 'assets')); await writeFile(path.join(iconFolder, 'assets/icon.svg'), '<svg/>');
  await writeEntity(f.source, 'agent', 'reviewer', {
    dependencies: ['skill:inspect', 'rule:quality', 'mcp:search'], capabilities: [{ tools: ['$tools.read_resource'] }, { when: 'Evidence is missing.', limits: 'Read-only assigned scope.', tools: ['$tools.mcp.search.query'] }],
    inputs: ['Scoped change'], outputs: ['Verified findings'], resourceRequirements: ['Imported procedures'],
    permissions: { read: 'Assigned project', write: 'Forbidden', execute: 'Read-only checks', delegate: 'Forbidden' },
  });
  const collection = await loadSource(f.source);
  const selected = select(collection, ['bundle:review-kit']);
  const before = JSON.stringify(selected.items.map(entity => entity.definition));
  const canonicalBytes = new Map<string, Buffer>();
  for (const name of ['alpha', 'beta', 'gamma']) {
    const harness = await fakeHarness({ name, mcp: { actions: { env: '${<arg>}' }, transports: { stdio: { fields: { args: '$mcp.transport.args', env: '$mcp.transport.env' } } } }, transforms: {
      agent: name === 'alpha' ? { path: '.synth/agents/{name}.toml', encoding: 'toml', fields: { instructions: '$agent.BODY' } } : { fields: {} },
      skill: { fields: { automatic: '$skill.invocation.automatic', invocable: '$skill.invocation.userInvocable' }, companions: [{ path: '.synth/skills/{name}/ui.yaml', encoding: 'yaml', fields: { display: '$skill.interface.displayName', prompt: '$skill.interface.defaultPrompt', automatic: '$skill.invocation.automatic' } }] },
    } });
    const output = render(selected, harness, f.target);
    for (const entity of selected.items) {
      const location = harness.canonicalPath.replaceAll('{kind}', entity.definition.kind).replaceAll('{name}', entity.definition.name);
      const canonical = output.files.find(file => file.path === location)!;
      assert.ok(canonical, `${name} omitted ${entity.id}`);
      assert.deepEqual(yamlMap(canonical.bytes.toString(), entity.id), entity.definition);
      if (canonicalBytes.has(entity.id)) assert.deepEqual(canonical.bytes, canonicalBytes.get(entity.id));
      else canonicalBytes.set(entity.id, canonical.bytes);
    }
    const agentPath = harness.transforms.agent.path.replaceAll('{name}', 'reviewer');
    const native = output.files.find(file => file.path === agentPath)!.bytes.toString();
    const instructions = name === 'alpha' ? String(parseToml(native).instructions) : native;
    const match = /## Canonical definition contract\n\n```yaml\n([\s\S]*?)```/.exec(instructions)!;
    assert.ok(match, `${name} omitted the active agent contract`);
    const contract = yamlMap(match[1], 'agent contract');
    assert.deepEqual(contract.permissions, { read: 'Assigned project', write: 'Forbidden', execute: 'Read-only checks', delegate: 'Forbidden' });
    assert.deepEqual(contract.inputs, ['Scoped change']); assert.deepEqual(contract.outputs, ['Verified findings']);
    assert.deepEqual(contract.resourceRequirements, ['Imported procedures']);
    assert.match(JSON.stringify(contract.capabilities), /Read-only assigned scope/);
    const skillPath = harness.transforms.skill.path.replaceAll('{name}', 'inspect');
    const skill = output.files.find(file => file.path === skillPath)!.bytes.toString();
    assert.match(skill, /inputSchema:/); assert.match(skill, /results:/); assert.match(skill, /invocation:/);
    const ui = yamlMap(output.files.find(file => file.path === '.synth/skills/inspect/ui.yaml')!.bytes.toString(), 'ui');
    assert.equal(ui.automatic, true);
    assert.equal(ui.display, 'Inspect');
    assert.equal(ui.prompt, 'Use $inspect on my changes.');
    assert.equal(frontmatter(skill).automatic, true);
    assert.equal(frontmatter(skill).invocable, true);
  }
  assert.equal(JSON.stringify(selected.items.map(entity => entity.definition)), before, 'rendering mutated canonical definitions');
});

test('harnesses validate against one schema, with strict nested codecs and mappings', async () => {
  const profiles: HarnessDefinition[] = [];
  for (const name of ['alpha', 'beta']) {
    const raw = (await fakeHarness({ name })).definition as unknown as DataMap;
    const profile = await parseHarnessDefinition(raw, name); profiles.push(profile);
    // `usage` is the one optional section: a harness whose transcript format is not described simply omits it.
    const shape = (definition: HarnessDefinition): string[] => Object.keys(definition).filter(key => key !== 'usage').sort();
    assert.deepEqual(shape(profile), shape(profiles[0]));
    await assert.rejects(parseHarnessDefinition({ ...raw, harnessOnlyMagic: true }), /unknown field/);
    const mcp = { ...raw.mcp as DataMap }; delete mcp.transports;
    await assert.rejects(parseHarnessDefinition({ ...raw, mcp }), /required/);
    await assert.rejects(parseHarnessDefinition({ ...raw, canonicalPath: '.native/definitions.yaml' }), /requires/);
    const transforms = structuredClone(raw.transforms) as DataMap;
    (transforms.skill as DataMap).fields = { name: { $from: '$skill.name', $into: 'list' } };
    await assert.rejects(parseHarnessDefinition({ ...raw, transforms }), /permitted shape/);
    (transforms.skill as DataMap).fields = { 'nested.__proto__.key': 'name' };
    await assert.rejects(parseHarnessDefinition({ ...raw, transforms }), /Unsafe native field/);
  }
});

test('recursive input schemas validate structure instead of accepting arbitrary metadata objects', async t => {
  const f = await fixture(t); const folder = await writeEntity(f.source, 'skill', 'schema');
  const base = yamlMap(await readFile(path.join(folder, 'SKILL.yaml'), 'utf8'), 'skill');
  const schema: JsonSchema = { type: ['object', 'null'], $defs: { result: { type: 'object', properties: { ok: { type: 'boolean' } }, required: ['ok'], additionalProperties: false } }, properties: { results: { type: 'array', items: { $ref: '#/$defs/result' }, minItems: 1 } }, allOf: [{ required: ['results'] }], 'x-owner': 'quality' };
  await parseDefinition({ ...base, inputSchema: schema }, 'skill');
  for (const bad of [
    { type: 'datetime' }, { properties: { nested: { items: { type: 'banana' } } } },
    { required: [1] }, { minItems: -1 }, { pattern: '[' }, { type: ['object', 'object'] },
  ]) await assert.rejects(parseDefinition({ ...base, inputSchema: bad }, 'skill'), /permitted shape/);
});

test('capability groups reject bad selectors, duplicates and legacy fields; scope and annotations stay typed', async t => {
  const f = await fixture(t); const folder = await writeEntity(f.source, 'agent', 'actor', { capabilities: [{ tools: ['$tools.read_resource'] }] });
  const base = yamlMap(await readFile(path.join(folder, 'AGENT.yaml'), 'utf8'), 'agent');
  await assert.rejects(parseDefinition({ ...base, capabilities: [{ when: 'Always' }] }, 'agent'), /tools.*required/);
  await assert.rejects(parseDefinition({ ...base, capabilities: [{ tools: [] }] }, 'agent'), /insufficient/);
  for (const selector of ['read_resource', 'client:', 'mcp:server', 'mcp:Server.read', 'other:read']) {
    await assert.rejects(parseDefinition({ ...base, capabilities: [{ tools: [selector] }] }, 'agent'), /does not match/, selector);
  }
  await assert.rejects(parseDefinition({ ...base, capabilities: [{ tools: ['$tools.a'] }, { when: 'Sometimes', tools: ['$tools.a'] }] }, 'agent'), /appears more than once/);
  await assert.rejects(parseDefinition({ ...base, capabilityRequirements: { required: [], conditional: [] } }, 'agent'), /unknown field/);
  await assert.rejects(parseDefinition({ ...base, permissions: { write: true } }, 'agent'), /expected string/);
  await assert.rejects(parseDefinition({ ...base, annotations: { permissions: { write: 'forbidden' } } }, 'agent'), /typed definition field/);
  assert.throws(() => assertCanonicalAnnotations({ metadata: { 'alpha/automatic': false } }, 'agent', ['alpha']), /canonical invocation/);
  assert.doesNotThrow(() => assertCanonicalAnnotations({ metadata: { 'project/check': false } }, 'agent', ['alpha']));
});

test('skill interface icons must refer to actual owned resources', async t => {
  const f = await fixture(t);
  await writeEntity(f.source, 'skill', 'icons', { interface: { iconSmall: './assets/missing.svg' } });
  await assert.rejects(loadSource(f.source), /missing interface icon resource/);
  await writeEntity(f.source, 'skill', 'icons', { interface: { iconSmall: '../../outside.svg' } });
  await assert.rejects(loadSource(f.source), /Unsafe relative path/);
});

// Compile-time checks keep nested public TypeScript contracts aligned with the runtime schemas.
const validPermissions: AgentDefinition['permissions'] = { write: 'Forbidden' };
// @ts-expect-error Permission scopes are descriptive strings, never boolean grants.
const invalidPermissions: AgentDefinition['permissions'] = { write: true };
// @ts-expect-error JSON Schema type names are constrained recursively.
const invalidSchema: JsonSchema = { properties: { result: { type: 'datetime' } } };
void validPermissions; void invalidPermissions; void invalidSchema;

test('shared harness contract rejects prototype-bearing nested config sections', async () => {
  const harness = (await fakeHarness()).definition;
  await assert.rejects(parseHarnessDefinition({ ...harness, mcp: { ...harness.mcp, section: 'mcp.__proto__' } }), /Unsafe config section/);
});
