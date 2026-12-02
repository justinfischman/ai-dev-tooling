import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { parse as parseYaml } from 'yaml';
import { fakeHarness, fakeProfiles, fixture, harnessFromData, installationWith, writeEntity } from './helpers.js';
import { yamlMap } from '../src/lib/validation.js';
import type { Harness } from '../src/models/harness.js';
import { loadSource } from '../src/lib/source.js';
import { select } from '../src/lib/selection.js';
import { render } from '../src/lib/render.js';
import type { DataMap } from '../src/types.js';

const READ = '$tools.read';
const SHELL = '$tools.shell';
const SEARCH = '$tools.mcp.search.query';
const agentFields: DataMap = { transforms: { agent: { fields: { tools: '$agent.TOOLS[].selector' } } } };

async function toolsOf(source: string, target: string, selectors: string[], agent = 'worker'): Promise<string[] | undefined> {
  const projection = render(select(await loadSource(source), selectors), await fakeHarness(agentFields), target);
  const file = projection.files.find(entry => entry.path === `.synth/agents/${agent}.md`)!;
  return (parseYaml(file.bytes.toString().split('---')[1]) as { tools?: string[] }).tools;
}

test('a skill granting to * adds its tools after the agent own tools, each once', async t => {
  const f = await fixture(t);
  await writeEntity(f.source, 'agent', 'worker', { capabilities: [READ], dependencies: ['skill:lend'] });
  await writeEntity(f.source, 'skill', 'lend', { grants: { tools: [SHELL, READ], agents: ['*'] } });
  assert.deepEqual(await toolsOf(f.source, f.target, ['agent:worker']), [READ, SHELL]);
});

test('grants to a named agent skip other agents and apply in granter id order', async t => {
  const f = await fixture(t);
  await writeEntity(f.source, 'agent', 'worker', { dependencies: ['skill:b-lend', 'skill:a-lend'] });
  await writeEntity(f.source, 'agent', 'other', { dependencies: ['skill:b-lend', 'skill:a-lend'] });
  await writeEntity(f.source, 'skill', 'b-lend', { grants: { tools: [SHELL], agents: ['worker'] } });
  await writeEntity(f.source, 'skill', 'a-lend', { grants: { tools: [READ], agents: ['*'] } });
  assert.deepEqual(await toolsOf(f.source, f.target, ['agent:worker', 'agent:other']), [READ, SHELL]);
  assert.deepEqual(await toolsOf(f.source, f.target, ['agent:worker', 'agent:other'], 'other'), [READ]);
});

test('an unselected skill grants nothing, and an agent without capabilities still receives granted tools', async t => {
  const f = await fixture(t);
  await writeEntity(f.source, 'agent', 'worker');
  await writeEntity(f.source, 'skill', 'lend', { grants: { tools: [READ], agents: ['*'] } });
  assert.equal(await toolsOf(f.source, f.target, ['agent:worker']), undefined);
  assert.deepEqual(await toolsOf(f.source, f.target, ['agent:worker', 'skill:lend']), [READ]);
});

test('granting an MCP tool puts the server in the granter closure', async t => {
  const f = await fixture(t);
  await writeEntity(f.source, 'skill', 'lend', { grants: { tools: [SEARCH], agents: ['*'] } });
  await writeEntity(f.source, 'mcp', 'search');
  const selected = select(await loadSource(f.source), ['skill:lend']);
  assert.deepEqual(selected.items.map(item => item.id), ['mcp:search', 'skill:lend']);
});

test('grants require agents and reject malformed or repeated tools', async t => {
  const f = await fixture(t);
  await writeEntity(f.source, 'skill', 'lend', { grants: { tools: [READ] } });
  await assert.rejects(loadSource(f.source), /agents/);
  await writeEntity(f.source, 'skill', 'lend', { grants: { tools: [READ, READ], agents: ['*'] } });
  await assert.rejects(loadSource(f.source), /duplicate|more than once/);
  await writeEntity(f.source, 'skill', 'lend', { grants: { tools: ['read'], agents: ['*'] } });
  await assert.rejects(loadSource(f.source));
});

test('changing a grant is detected as an update and rewrites the agent output', async t => {
  const f = await fixture(t);
  const { applyPlan, planInstall, planUpdate } = installationWith(fakeProfiles({ alpha: agentFields }));
  await writeEntity(f.source, 'agent', 'worker', { capabilities: [READ], dependencies: ['skill:lend'] });
  await writeEntity(f.source, 'skill', 'lend', { grants: { tools: [SHELL], agents: ['*'] } });
  await applyPlan(await planInstall(await loadSource(f.source), ['agent:worker'], { root: f.home, harness: 'alpha' }));
  const output = path.join(f.home, '.synth/agents/worker.md');
  assert.match(await readFile(output, 'utf8'), /\$tools\.shell/);
  assert.equal((await planUpdate(f.home)).changes.length, 0);
  await writeEntity(f.source, 'skill', 'lend', { grants: { tools: [SHELL, '$tools.write'], agents: ['*'] } });
  const plan = await planUpdate(f.home, undefined);
  assert.ok(plan.changes.some(change => change.path === '.synth/agents/worker.md'));
  await applyPlan(plan);
  assert.match(await readFile(output, 'utf8'), /\$tools\.write/);
});

test('a rule grants like a skill; mixed granters dedupe and apply in id order', async t => {
  const f = await fixture(t);
  await writeEntity(f.source, 'agent', 'worker', { capabilities: [READ] });
  await writeEntity(f.source, 'skill', 'z-lend', { grants: { tools: [SHELL, SEARCH], agents: ['worker'] } });
  await writeEntity(f.source, 'rule', 'a-lend', { grants: { tools: [SHELL, '$tools.write'], agents: ['*'] } });
  await writeEntity(f.source, 'mcp', 'search');
  const selectors = ['agent:worker', 'skill:z-lend', 'rule:a-lend'];
  assert.deepEqual(await toolsOf(f.source, f.target, selectors), [READ, SHELL, '$tools.write', SEARCH]);
  assert.deepEqual(select(await loadSource(f.source), ['rule:a-lend']).items.map(item => item.id), ['rule:a-lend']);
  assert.deepEqual(select(await loadSource(f.source), ['skill:z-lend']).items.map(item => item.id), ['mcp:search', 'skill:z-lend']);
});

test('a rule granting an MCP tool pulls the server in, and rule grants need agents', async t => {
  const f = await fixture(t);
  await writeEntity(f.source, 'rule', 'lend', { grants: { tools: [SEARCH], agents: ['*'] } });
  await writeEntity(f.source, 'mcp', 'search');
  assert.deepEqual(select(await loadSource(f.source), ['rule:lend']).items.map(item => item.id), ['mcp:search', 'rule:lend']);
  await writeEntity(f.source, 'rule', 'lend', { grants: { tools: [READ] } });
  await assert.rejects(loadSource(f.source), /agents/);
});

test('a granted tool the profile cannot express is recorded as an unmapped note', async t => {
  const f = await fixture(t);
  await writeEntity(f.source, 'agent', 'worker');
  await writeEntity(f.source, 'skill', 'lend', { grants: { tools: ['$tools.write'], agents: ['*'] } });
  const harness = await fakeHarness(agentFields);
  const note = harness.toolCatalog.unmappedNote('$tools.write');
  assert.ok(note);
  const projection = render(select(await loadSource(f.source), ['agent:worker', 'skill:lend']), harness, f.target);
  assert.ok(projection.notes.includes(note));
});

test('except keeps one agent from a * grant while others still receive it, for skills and rules', async t => {
  const f = await fixture(t);
  await writeEntity(f.source, 'agent', 'worker');
  await writeEntity(f.source, 'agent', 'librarian', { capabilities: [READ] });
  await writeEntity(f.source, 'skill', 'lend', { grants: { tools: [SHELL], agents: ['*'], except: ['librarian'] } });
  await writeEntity(f.source, 'rule', 'rlend', { grants: { tools: ['$tools.write'], agents: ['*'], except: ['librarian'] } });
  const selectors = ['agent:worker', 'agent:librarian', 'skill:lend', 'rule:rlend'];
  assert.deepEqual(await toolsOf(f.source, f.target, selectors), ['$tools.write', SHELL]);
  assert.deepEqual(await toolsOf(f.source, f.target, selectors, 'librarian'), [READ]);
});

test('except is rejected with an explicit agents list, an empty list, a wildcard or a repeat', async t => {
  const f = await fixture(t);
  const invalid: DataMap[] = [
    { tools: [READ], agents: ['worker'], except: ['other'] },
    { tools: [READ], agents: ['*', 'worker'], except: ['other'] },
    { tools: [READ], agents: ['*'], except: [] },
    { tools: [READ], agents: ['*'], except: ['*'] },
    { tools: [READ], agents: ['*'], except: ['a', 'a'] },
    { agents: ['worker'], except: ['other'] },
  ];
  for (const grants of invalid) {
    await writeEntity(f.source, 'rule', 'lend', { grants });
    await assert.rejects(loadSource(f.source), /./, JSON.stringify(grants));
  }
});

/** The synthetic-v2 profile with the agent TOOLS binding on skills instead, so a bound non-agent kind is rendered. */
async function boundSkillHarness(): Promise<Harness> {
  const raw = yamlMap(await readFile(new URL('../../tests/fixtures/profiles/synthetic-v2.yaml', import.meta.url), 'utf8'), 'synthetic-v2');
  const skill = (raw.transforms as DataMap).skill as DataMap;
  skill.bindings = { TOOLS: { provider: 'effectiveTools' } };
  Object.assign(skill.fields as DataMap, { tools: '$skill.TOOLS[].selector' });
  return harnessFromData(raw);
}

test('a * granter lends nothing to a bound non-agent kind', async t => {
  const f = await fixture(t);
  await writeEntity(f.source, 'skill', 'lend', { grants: { tools: [SHELL], agents: ['*'] } });
  await writeEntity(f.source, 'skill', 'plain');
  const bound = await boundSkillHarness();
  const projection = render(select(await loadSource(f.source), ['skill:lend', 'skill:plain']), bound, f.target);
  for (const name of ['lend', 'plain']) {
    const file = projection.files.find(entry => entry.path === `.synth/skills/${name}/SKILL.md`)!;
    assert.equal((parseYaml(file.bytes.toString().split('---')[1]) as { tools?: string[] }).tools, undefined, name);
  }
});

test('a granter naming a same-named non-agent item does not lend to it', async t => {
  const f = await fixture(t);
  await writeEntity(f.source, 'skill', 'twin', { grants: { tools: [SHELL], agents: ['twin'] } });
  const bound = await boundSkillHarness();
  const projection = render(select(await loadSource(f.source), ['skill:twin']), bound, f.target);
  const file = projection.files.find(entry => entry.path === '.synth/skills/twin/SKILL.md')!;
  assert.equal((parseYaml(file.bytes.toString().split('---')[1]) as { tools?: string[] }).tools, undefined);
});
