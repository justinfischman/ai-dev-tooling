import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { mkdir, writeFile } from 'node:fs/promises';
import { parse as toml } from 'smol-toml';
import { fixture, completeCollection, writeEntity } from './helpers.js';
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
    assert.equal(config.section, 'mcp.servers');
    assert.deepEqual((config.entries.search as { command: string[] }).command, ['search-mcp']);
    assert.equal((config.entries.search as { environment: { TOKEN: string } }).environment.TOKEN, '{env:TOKEN}');
  } else {
    assert.equal(config.path, '.mcp.json');
    assert.ok(projection.files.some(file => file.path === '.claude/commands/review.md'));
  }
});

test('different canonical objects cannot silently overwrite a native path', async t => {
  const f = await fixture(t);
  await writeEntity(f.source, 'skill', 'same'); await writeEntity(f.source, 'command', 'same');
  const selected = select(await loadSource(f.source), [], true);
  const profile = await loadHarness('codex');
  assert.throws(() => render(selected, profile, f.target), /collision/);
});

test('remote MCP maps environment headers and rejects SSE on incompatible harnesses', async t => {
  const f = await fixture(t);
  await writeEntity(f.source, 'mcp', 'remote', { transport: { type: 'http', url: 'https://example.com/mcp', headers: { Authorization: '${TOKEN}' } } });
  const codex = await loadHarness('codex');
  const selected = select(await loadSource(f.source), [], true);
  const config = render(selected, codex, f.target).configs[0].entries.remote as { env_http_headers: { Authorization: string } };
  assert.equal(config.env_http_headers.Authorization, 'TOKEN');
  await writeEntity(f.source, 'mcp', 'remote', { transport: { type: 'sse', url: 'https://example.com/mcp' } });
  const sse = select(await loadSource(f.source), [], true);
  assert.throws(() => render(sse, codex, f.target), /cannot represent SSE/);
  assert.equal((render(sse, await loadHarness('claude-code'), f.target).configs[0].entries.remote as { type: string }).type, 'sse');
});

test('resource links and owned executable paths are translated to the selected target', async t => {
  const f = await fixture(t);
  const skill = await writeEntity(f.source, 'skill', 'helper', { instructions: 'Use [helper](scripts/run.py).' });
  await mkdir(path.join(skill, 'scripts'));
  await writeFile(path.join(skill, 'scripts/run.py'), 'print("hello")');
  await writeEntity(f.source, 'mcp', 'helper', { dependencies: ['skill:helper'], transport: { type: 'stdio', command: 'python', args: ['${AI_DEV_TOOLING_HOME}/skills/helper/scripts/run.py'] } });
  const projection = render(select(await loadSource(f.source), ['mcp:helper']), await loadHarness('codex'), f.target);
  assert.deepEqual((projection.configs[0].entries.helper as { args: string[] }).args, [path.join(f.target, '.agents/skills/helper/scripts/run.py')]);
  await writeEntity(f.source, 'skill', 'helper', { instructions: 'Missing [file](missing.md).' });
  await assert.rejects(loadSource(f.source), /unresolved or undeclared resource link/);
});

test('folder agent resources and reference-style links use the correct native locations', async t => {
  const f = await fixture(t);
  const directory = await writeEntity(f.source, 'agent', 'research', { instructions: 'Read [notes][ref].\n\n[ref]: references/notes.md' });
  await mkdir(path.join(directory, 'references'));
  await writeFile(path.join(directory, 'references/notes.md'), 'Research instructions.');
  const projection = render(select(await loadSource(f.source), ['agent:research']), await loadHarness('codex'), f.target);
  const agent = projection.files.find(file => file.path.endsWith('research.toml'))!;
  assert.match(String(toml(agent.bytes.toString('utf8')).developer_instructions), /\[ref\]: <\.\.\/agent-resources\/research\/references\/notes.md>/);
  assert.ok(projection.files.some(file => file.path === '.codex/agent-resources/research/references/notes.md'));
});

for (const name of ['codex', 'claude-code', 'opencode']) test(`${name} keeps supporting Markdown outside definition discovery directories`, async t => {
  const f = await fixture(t);
  for (const kind of ['agent', 'command', 'rule'] as const) {
    const directory = await writeEntity(f.source, kind, 'example');
    await mkdir(path.join(directory, 'references'));
    await writeFile(path.join(directory, 'references/details.md'), 'Supporting reference.');
  }
  const output = render(select(await loadSource(f.source), ['agent:example', 'command:example', 'rule:example']), await loadHarness(name), f.target);
  const prefix = name === 'claude-code' ? '.claude' : `.${name}`;
  for (const file of output.files.filter(file => file.path.endsWith('references/details.md'))) {
    assert.ok(!(name === 'codex' ? ['agents'] : name === 'claude-code' ? ['agents', 'commands', 'rules'] : ['agents', 'commands']).some(kind => file.path.startsWith(`${prefix}/${kind}/`)), file.path);
  }
});

test('Codex refuses unsupported executable interpolation instead of producing an unusable MCP entry', async t => {
  const f = await fixture(t);
  await writeEntity(f.source, 'mcp', 'interpolated', { transport: { type: 'stdio', command: '${MCP_EXECUTABLE}' } });
  const selected = select(await loadSource(f.source), ['mcp:interpolated']);
  const harness = await loadHarness('codex');
  assert.throws(() => render(selected, harness, f.target), /[Cc]annot interpolate executable/);
});

test('agent skills load on demand unless named in preloadSkills', async t => {
  const f = await fixture(t);
  await writeEntity(f.source, 'skill', 'inspect');
  await writeEntity(f.source, 'skill', 'verify');
  await writeEntity(f.source, 'agent', 'lazy', { dependencies: ['skill:inspect', 'skill:verify'] });
  await writeEntity(f.source, 'agent', 'eager', { dependencies: ['skill:inspect', 'skill:verify'], preloadSkills: ['verify'] });
  const projection = render(select(await loadSource(f.source), ['agent:lazy', 'agent:eager']), await loadHarness('claude-code'), f.target);
  const text = (name: string): string => projection.files.find(file => file.path === `.claude/agents/${name}.md`)!.bytes.toString();
  assert.doesNotMatch(text('lazy'), /^skills:/m);
  assert.match(text('lazy'), /Required instructions \(open each file only when its procedure applies/);
  assert.match(text('lazy'), /skill:inspect: \[instructions\]/);
  assert.match(text('eager'), /^skills:\n {2}- verify$/m);
  assert.doesNotMatch(text('eager'), /^ {2}- inspect$/m);
});

test('preloadSkills must name declared skill dependencies', async t => {
  const f = await fixture(t);
  await writeEntity(f.source, 'skill', 'inspect');
  await writeEntity(f.source, 'agent', 'bad', { dependencies: ['skill:inspect'], preloadSkills: ['verify'] });
  await assert.rejects(loadSource(f.source), /preloadSkills entry skill:verify is not a declared dependency/);
});
