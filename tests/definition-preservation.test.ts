import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { parse as parseToml } from 'smol-toml';
import { type DataMap, type Kind, type HarnessDefinition } from '../src/types.js';
import type { AgentDefinition, JsonSchema, SkillDefinition } from '../src/definitions/index.js';
import { loadSource } from '../src/lib/source.js';
import { loadHarness, parseHarnessDefinition } from '../src/lib/harness.js';
import { loadContract, parseDefinition } from '../src/lib/contracts.js';
import { render } from '../src/lib/render.js';
import { select } from '../src/lib/selection.js';
import { yamlMap } from '../src/lib/validation.js';
import { completeCollection, fixture, writeEntity } from './helpers.js';

function frontmatter(text: string): DataMap {
  const match = /^---\n([\s\S]*?)\n---\n/.exec(text);
  assert.ok(match, 'expected native frontmatter');
  return yamlMap(match[1], 'frontmatter');
}

test('every harness preserves identical canonical definitions, including rich nested structures', async t => {
  const f = await fixture(t); await completeCollection(f.source);
  const iconFolder = await writeEntity(f.source, 'skill', 'inspect', {
    instructions: 'Inspect the requested change.',
    invocation: { automatic: false, userInvocable: true },
    interface: { displayName: 'Inspect', shortDescription: 'Inspect a change', defaultPrompt: 'Use $inspect on my changes.', iconSmall: './assets/icon.svg' },
    inputSchema: { type: 'object', properties: { results: { type: 'array', items: { type: 'object', properties: { status: { enum: ['pass', 'fail'] } }, required: ['status'] } } }, required: ['results'] },
  });
  await mkdir(path.join(iconFolder, 'assets')); await writeFile(path.join(iconFolder, 'assets/icon.svg'), '<svg/>');
  await writeEntity(f.source, 'agent', 'reviewer', {
    dependencies: ['skill:inspect', 'rule:quality', 'mcp:search'], capabilities: ['read_resource', 'search.query'],
    capabilityRequirements: { required: ['read_resource'], conditional: [{ capabilities: ['search.query'], when: 'Evidence is missing.', limits: 'Read-only assigned scope.' }] },
    inputs: ['Scoped change'], outputs: ['Verified findings'], resourceRequirements: ['Imported procedures'],
    permissions: { read: 'Assigned project', write: 'Forbidden', execute: 'Read-only checks', delegate: 'Forbidden' },
  });
  const collection = await loadSource(f.source);
  const selected = select(collection, ['plugin:review-kit']);
  const before = JSON.stringify(selected.items.map(entity => entity.definition));
  const canonicalBytes = new Map<string, Buffer>();
  for (const name of ['codex', 'claude-code', 'opencode']) {
    const harness = await loadHarness(name);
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
    const instructions = name === 'codex' ? String(parseToml(native).developer_instructions) : native;
    const match = /## Canonical definition contract\n\n```yaml\n([\s\S]*?)```/.exec(instructions)!;
    assert.ok(match, `${name} omitted the active agent contract`);
    const contract = yamlMap(match[1], 'agent contract');
    assert.deepEqual(contract.permissions, { read: 'Assigned project', write: 'Forbidden', execute: 'Read-only checks', delegate: 'Forbidden' });
    assert.deepEqual(contract.inputs, ['Scoped change']); assert.deepEqual(contract.outputs, ['Verified findings']);
    assert.deepEqual(contract.resourceRequirements, ['Imported procedures']);
    assert.match(JSON.stringify(contract.capabilityRequirements), /Read-only assigned scope/);
    const skillPath = harness.transforms.skill.path.replaceAll('{name}', 'inspect');
    const skill = output.files.find(file => file.path === skillPath)!.bytes.toString();
    assert.match(skill, /inputSchema:/); assert.match(skill, /results:/); assert.match(skill, /invocation:/);
    if (name === 'codex') {
      const ui = yamlMap(output.files.find(file => file.path === '.agents/skills/inspect/agents/openai.yaml')!.bytes.toString(), 'ui');
      assert.deepEqual(ui.policy, { allow_implicit_invocation: false });
      assert.equal((ui.interface as DataMap).display_name, 'Inspect');
      assert.equal((ui.interface as DataMap).default_prompt, 'Use $inspect on my changes.');
    } else if (name === 'claude-code') {
      assert.equal(frontmatter(skill)['disable-model-invocation'], true);
      assert.equal(frontmatter(skill)['user-invocable'], true);
    } else {
      assert.deepEqual(frontmatter(skill).metadata, { 'opencode/autoinvoke': false });
    }
  }
  assert.equal(JSON.stringify(selected.items.map(entity => entity.definition)), before, 'rendering mutated canonical definitions');
});

test('all bundled structured fields are first-class and no behavioral annotations remain', async () => {
  const collection = await loadSource(fileURLToPath(new URL('../../bundled/', import.meta.url)));
  let actors = 0, conditionalGroups = 0, automaticPolicies = 0, scopes = 0;
  for (const { definition } of collection.items.values()) {
    assert.equal(definition.annotations, undefined, `${definition.kind}:${definition.name} retains unmodeled annotations`);
    if (definition.kind === 'agent') {
      actors++;
      for (const field of ['capabilityRequirements', 'inputs', 'outputs', 'resourceRequirements', 'permissions'] as const) assert.ok(definition[field], `${definition.name} lost ${field}`);
      conditionalGroups += definition.capabilityRequirements!.conditional.length;
      for (const field of ['read', 'write', 'execute', 'delegate'] as const) assert.equal(typeof definition.permissions![field], 'string');
    }
    if (definition.kind === 'skill' && definition.invocation?.automatic === false) automaticPolicies++;
    if (definition.kind === 'mcp' && definition.scope) scopes++;
  }
  assert.deepEqual({ actors, conditionalGroups, automaticPolicies, scopes }, { actors: 17, conditionalGroups: 58, automaticPolicies: 74, scopes: 5 });
  const devlang = collection.items.get('skill:devlang')!.definition as SkillDefinition;
  assert.equal(devlang.interface?.displayName, 'Devlang');
  assert.match(devlang.interface?.defaultPrompt ?? '', /\$devlang/);
});

test('harnesses validate against one schema, with strict nested codecs and mappings', async () => {
  const profiles: HarnessDefinition[] = [];
  for (const name of ['codex', 'claude-code', 'opencode']) {
    const raw = yamlMap(await readFile(new URL(`../../src/harnesses/${name}.yaml`, import.meta.url), 'utf8'), name);
    const profile = await parseHarnessDefinition(raw, name); profiles.push(profile);
    assert.deepEqual(Object.keys(profile).sort(), Object.keys(profiles[0]).sort());
    await assert.rejects(parseHarnessDefinition({ ...raw, harnessOnlyMagic: true }), /unknown field/);
    const mcp = { ...raw.mcp as DataMap }; delete mcp.fields;
    await assert.rejects(parseHarnessDefinition({ ...raw, mcp }), /required/);
    await assert.rejects(parseHarnessDefinition({ ...raw, canonicalPath: '.native/definitions.yaml' }), /requires/);
    const transforms = structuredClone(raw.transforms) as DataMap;
    (transforms.skill as DataMap).fields = { name: { source: 'name', transform: 'execute' } };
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

test('structured requirements reject missing limits, invalid scope, and hidden legacy fields', async t => {
  const f = await fixture(t); const folder = await writeEntity(f.source, 'agent', 'actor', { capabilities: ['read_resource'] });
  const base = yamlMap(await readFile(path.join(folder, 'AGENT.yaml'), 'utf8'), 'agent');
  await assert.rejects(parseDefinition({ ...base, capabilityRequirements: { required: [], conditional: [{ capabilities: ['read_resource'], when: 'Always' }] } }, 'agent'), /limits.*required/);
  await assert.rejects(parseDefinition({ ...base, permissions: { write: true } }, 'agent'), /expected string/);
  await assert.rejects(parseDefinition({ ...base, capabilityRequirements: { required: ['unknown'], conditional: [] } }, 'agent'), /undeclared capability/);
  await assert.rejects(parseDefinition({ ...base, annotations: { permissions: { write: 'forbidden' } } }, 'agent'), /typed definition field/);
  await assert.rejects(parseDefinition({ ...base, annotations: { metadata: { 'opencode/autoinvoke': false } } }, 'agent'), /canonical invocation/);
});

test('all bundled definitions have schema coverage and explicit outcomes for every harness', async () => {
  const collection = await loadSource(fileURLToPath(new URL('../../bundled/', import.meta.url)));
  const harnesses = await Promise.all(['codex', 'claude-code', 'opencode'].map(loadHarness));
  for (const entity of collection.items.values()) {
    const contract = await loadContract(entity.definition.kind);
    const properties = contract.definition.properties as DataMap;
    for (const key of Object.keys(entity.definition)) assert.ok(Object.hasOwn(properties, key), `${entity.id}.${key} is unmodeled`);
    const selected = select(collection, [entity.id]);
    for (const harness of harnesses) {
      try { render(selected, harness, '/tmp/definition-coverage'); }
      catch (error) {
        assert.match(error instanceof Error ? error.message : String(error), /cannot preserve path-scoped rules|[Cc]annot alias\/interpolate env/, `${harness.name}:${entity.id} failed unexpectedly`);
      }
    }
  }
});

test('bundled generation examples validate against the same canonical schemas', async () => {
  for (const resource of [
    'skills/improve-agents/templates/agent-definition.md',
    'skills/project-advisor-generator/templates/project-advisor.md',
    'skills/project-advisor-generator/references/task-phase-5-generate-project-claude-md.md',
  ]) {
    const text = await readFile(new URL(`../../bundled/${resource}`, import.meta.url), 'utf8');
    const examples = [...text.matchAll(/```yaml\n([\s\S]*?)```/g)];
    assert.ok(examples.length, `${resource} has no canonical examples`);
    for (const example of examples) {
      const value = yamlMap(example[1].replaceAll('{project-name}', 'sample').replaceAll('{name}', 'sample-actor'), resource);
      await parseDefinition(value, value.kind as Kind);
    }
  }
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
  const { digest: _digest, ...harness } = await loadHarness('opencode');
  await assert.rejects(parseHarnessDefinition({ ...harness, mcp: { ...harness.mcp, section: 'mcp.__proto__' } }), /Unsafe config section/);
});
