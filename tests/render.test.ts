import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { writeFile } from 'node:fs/promises';
import { parse as toml } from 'smol-toml';
import { fixture, completeCollection, writeTool } from './helpers.js';
import { loadSource } from '../src/lib/source.js';
import { select } from '../src/lib/selection.js';
import { loadHarness } from '../src/lib/harness.js';
import { render } from '../src/lib/render.js';

for (const name of ['codex', 'claude-code', 'opencode']) test(`${name} transforms the full six-type closure`, async t => {
  const f = await fixture(t); await completeCollection(f.source);
  const collection = await loadSource(f.source);
  const projection = render(select(collection, ['plugin:review-kit']), await loadHarness(name), f.target);
  assert.ok(projection.files.some(file => file.path.endsWith('SKILL.md')));
  assert.ok(projection.files.some(file => file.path.endsWith('references/details.md')));
  assert.equal(projection.configs.length, 1);
  assert.ok(projection.notes.some(note => note.includes('portable dependency bundle')));
  const config = projection.configs[0];
  if (name === 'codex') {
    const agent = projection.files.find(file => file.path.endsWith('reviewer.toml'))!;
    const parsed = toml(agent.bytes.toString('utf8'));
    assert.equal(parsed.name, 'reviewer');
    assert.match(String(parsed.developer_instructions), /Required instructions/);
    assert.deepEqual((config.entries.search as { env_vars: string[] }).env_vars, ['TOKEN']);
    assert.ok(projection.files.some(file => file.path === '.agents/skills/review/SKILL.md'));
  } else if (name === 'opencode') {
    assert.equal(config.section, 'mcp');
    assert.deepEqual((config.entries.search as { command: string[] }).command, ['search-mcp']);
    assert.equal((config.entries.search as { environment: { TOKEN: string } }).environment.TOKEN, '{env:TOKEN}');
  } else {
    assert.equal(config.path, '.mcp.json');
    assert.ok(projection.files.some(file => file.path === '.claude/commands/review.md'));
  }
});

test('different canonical objects cannot silently overwrite a native path', async t => {
  const f = await fixture(t);
  await writeTool(f.source, 'skill', 'same'); await writeTool(f.source, 'command', 'same');
  const selected = select(await loadSource(f.source), [], true);
  const profile = await loadHarness('codex');
  assert.throws(() => render(selected, profile, f.target), /collision/);
});

test('remote MCP maps environment headers and rejects SSE on incompatible harnesses', async t => {
  const f = await fixture(t);
  await writeTool(f.source, 'mcp', 'remote', { config: { url: 'https://example.com/mcp', headers: { Authorization: '${TOKEN}' } } });
  const codex = await loadHarness('codex');
  const selected = select(await loadSource(f.source), [], true);
  const config = render(selected, codex, f.target).configs[0].entries.remote as { env_http_headers: { Authorization: string } };
  assert.equal(config.env_http_headers.Authorization, 'TOKEN');
  await writeTool(f.source, 'mcp', 'remote', { config: { url: 'https://example.com/mcp', type: 'sse' } });
  const sse = select(await loadSource(f.source), [], true);
  assert.throws(() => render(sse, codex, f.target), /cannot represent SSE/);
  assert.equal((render(sse, await loadHarness('claude-code'), f.target).configs[0].entries.remote as { type: string }).type, 'sse');
});

test('resource links and owned executable paths are translated to the selected target', async t => {
  const f = await fixture(t);
  const skill = await writeTool(f.source, 'skill', 'helper', { body: 'Use [helper](run.py).' });
  await writeFile(path.join(skill, 'run.py'), 'print("hello")');
  await writeTool(f.source, 'mcp', 'helper', { dependencies: ['skill:helper'], config: { command: 'python', args: ['${AI_DEV_TOOLING_HOME}/skills/helper/run.py'] } });
  const projection = render(select(await loadSource(f.source), ['mcp:helper']), await loadHarness('codex'), f.target);
  assert.deepEqual((projection.configs[0].entries.helper as { args: string[] }).args, [path.join(f.target, '.agents/skills/helper/run.py')]);
  await writeTool(f.source, 'skill', 'helper', { body: 'Missing [file](missing.md).' });
  await assert.rejects(loadSource(f.source), /unresolved or undeclared resource link/);
});

test('folder agent resources and reference-style links use the correct native locations', async t => {
  const f = await fixture(t);
  const directory = await writeTool(f.source, 'agent', 'research', { body: 'Read [notes][ref].\n\n[ref]: notes.md' });
  await writeFile(path.join(directory, 'notes.md'), 'Research instructions.');
  const projection = render(select(await loadSource(f.source), ['agent:research']), await loadHarness('codex'), f.target);
  const agent = projection.files.find(file => file.path.endsWith('research.toml'))!;
  assert.match(String(toml(agent.bytes.toString('utf8')).developer_instructions), /\[ref\]: <resources\/research\/notes.md>/);
  assert.ok(projection.files.some(file => file.path === '.codex/agents/resources/research/notes.md'));
});
