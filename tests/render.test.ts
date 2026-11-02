import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { mkdir, writeFile } from 'node:fs/promises';
import { parse as toml } from 'smol-toml';
import { fakeHarness, fixture, completeCollection, writeEntity } from './helpers.js';
import { loadSource } from '../src/lib/source.js';
import { select } from '../src/lib/selection.js';
import { render } from '../src/lib/render.js';

for (const encoding of ['markdown', 'toml', 'json'] as const) test(`${encoding} transforms the full six-type closure`, async t => {
  const f = await fixture(t); await completeCollection(f.source);
  const profile = await fakeHarness({ transforms: { agent: { encoding, path: `.synth/agents/{name}.${encoding === 'markdown' ? 'md' : encoding}`, fields: { instructions: '$agent.BODY' } } }, mcp: { actions: { env: '${<arg>}' }, transports: { stdio: { fields: { command: '$mcp.transport.command', args: '$mcp.transport.args', environment: '$mcp.transport.env' } } } } });
  const projection = render(select(await loadSource(f.source), ['bundle:review-kit']), profile, f.target);
  assert.ok(projection.files.some(file => file.path.endsWith('SKILL.md')));
  assert.ok(projection.files.some(file => file.path.endsWith('references/details.md')));
  assert.equal(projection.configs.length, 1);
  assert.ok(projection.notes.some(note => note.includes('portable dependency bundle')));
  const agent = projection.files.find(file => file.path.startsWith('.synth/agents/reviewer.'))!.bytes.toString();
  const instructions = encoding === 'toml' ? String(toml(agent).instructions) : encoding === 'json' ? String((JSON.parse(agent) as { instructions: string }).instructions) : agent;
  assert.match(instructions, /Required instructions/);
  const server = projection.configs[0].entries.search as { command: string; environment: { TOKEN: string } };
  assert.equal(server.command, 'search-mcp');
  assert.equal(server.environment.TOKEN, '${TOKEN}');
});

test('different canonical objects cannot silently overwrite a native path', async t => {
  const f = await fixture(t);
  await writeEntity(f.source, 'skill', 'same'); await writeEntity(f.source, 'command', 'same');
  const selected = select(await loadSource(f.source), [], true);
  const profile = await fakeHarness({ transforms: { command: { path: '.synth/skills/{name}/SKILL.md', resourcePath: '.synth/skills/{name}' } } });
  assert.throws(() => render(selected, profile, f.target), /collision/);
});

test('remote MCP maps environment headers and rejects SSE without a transport mapping', async t => {
  const f = await fixture(t);
  await writeEntity(f.source, 'mcp', 'remote', { transport: { type: 'http', url: 'https://example.com/mcp', headers: { Authorization: '${TOKEN}' } } });
  const profile = await fakeHarness({ mcp: { actions: { env: 'ENV[<arg>]' }, transports: { http: { fields: { url: '$mcp.transport.url', headers: '$mcp.transport.headers' } } } } });
  const selected = select(await loadSource(f.source), [], true);
  const config = render(selected, profile, f.target).configs[0].entries.remote as { headers: { Authorization: string } };
  assert.equal(config.headers.Authorization, 'ENV[TOKEN]');
  await writeEntity(f.source, 'mcp', 'remote', { transport: { type: 'sse', url: 'https://example.com/mcp' } });
  const sse = select(await loadSource(f.source), [], true);
  assert.throws(() => render(sse, profile, f.target), /cannot represent SSE/);
  const supported = await fakeHarness({ mcp: { transports: { sse: { fields: { type: '$mcp.transport.type', url: '$mcp.transport.url' } } } } });
  assert.equal((render(sse, supported, f.target).configs[0].entries.remote as { type: string }).type, 'sse');
});

test('resource links and owned executable paths are translated to the selected target', async t => {
  const f = await fixture(t);
  const skill = await writeEntity(f.source, 'skill', 'helper', { instructions: 'Use [helper](scripts/run.py).' });
  await mkdir(path.join(skill, 'scripts'));
  await writeFile(path.join(skill, 'scripts/run.py'), 'print("hello")');
  await writeEntity(f.source, 'mcp', 'helper', { dependencies: ['skill:helper'], transport: { type: 'stdio', command: 'python', args: ['${AI_DEV_TOOLING_HOME}/skills/helper/scripts/run.py'] } });
  const projection = render(select(await loadSource(f.source), ['mcp:helper']), await fakeHarness({ transforms: { agent: { path: '.synth/agents/{name}.toml', encoding: 'toml', fields: { instructions: '$agent.BODY' } } }, mcp: { transports: { stdio: { fields: { args: '$mcp.transport.args' } } } } }), f.target);
  assert.deepEqual((projection.configs[0].entries.helper as { args: string[] }).args, [path.join(f.target, '.synth/skills/helper/scripts/run.py')]);
  await writeEntity(f.source, 'skill', 'helper', { instructions: 'Missing [file](missing.md).' });
  await assert.rejects(loadSource(f.source), /unresolved or undeclared resource link/);
});

test('folder agent resources and reference-style links use the correct native locations', async t => {
  const f = await fixture(t);
  const directory = await writeEntity(f.source, 'agent', 'research', { instructions: 'Read [notes][ref].\n\n[ref]: references/notes.md' });
  await mkdir(path.join(directory, 'references'));
  await writeFile(path.join(directory, 'references/notes.md'), 'Research instructions.');
  const projection = render(select(await loadSource(f.source), ['agent:research']), await fakeHarness({ transforms: { agent: { path: '.synth/agents/{name}.toml', encoding: 'toml', fields: { instructions: '$agent.BODY' } } }, mcp: { transports: { stdio: { fields: { args: '$mcp.transport.args' } } } } }), f.target);
  const agent = projection.files.find(file => file.path.endsWith('research.toml'))!;
  assert.match(String(toml(agent.bytes.toString('utf8')).instructions), /\[ref\]: <\.\.\/agent-resources\/research\/references\/notes.md>/);
  assert.ok(projection.files.some(file => file.path === '.synth/agent-resources/research/references/notes.md'));
});

for (const name of ['alpha', 'beta']) test(`${name} keeps supporting Markdown outside definition discovery directories`, async t => {
  const f = await fixture(t);
  for (const kind of ['agent', 'command', 'rule'] as const) {
    const directory = await writeEntity(f.source, kind, 'example');
    await mkdir(path.join(directory, 'references'));
    await writeFile(path.join(directory, 'references/details.md'), 'Supporting reference.');
  }
  const output = render(select(await loadSource(f.source), ['agent:example', 'command:example', 'rule:example']), await fakeHarness({ name }), f.target);
  const resources = output.files.filter(file => file.path.endsWith('references/details.md'));
  assert.equal(resources.length, 3);
  for (const file of resources) {
    assert.ok(!['agents', 'commands', 'rules'].some(kind => file.path.startsWith(`.synth/${kind}/`)), file.path);
    assert.match(file.path, /-resources\/example\/references\/details.md$/);
  }
});

test('a profile assertion rejects unsupported executable interpolation', async t => {
  const f = await fixture(t);
  await writeEntity(f.source, 'mcp', 'interpolated', { transport: { type: 'stdio', command: '${MCP_EXECUTABLE}' } });
  const selected = select(await loadSource(f.source), ['mcp:interpolated']);
  const harness = await fakeHarness({ mcp: { transports: { stdio: { fields: { command: { $from: '$mcp.transport.command', $assert: '$this.LITERAL' } } } } } });
  assert.throws(() => render(selected, harness, f.target), /Assertion failed/);
});

test('agent skills load on demand unless named in preloadSkills', async t => {
  const f = await fixture(t);
  await writeEntity(f.source, 'skill', 'inspect');
  await writeEntity(f.source, 'skill', 'verify');
  await writeEntity(f.source, 'agent', 'lazy', { dependencies: ['skill:inspect', 'skill:verify'] });
  await writeEntity(f.source, 'agent', 'eager', { dependencies: ['skill:inspect', 'skill:verify'], preloadSkills: ['verify'] });
  const projection = render(select(await loadSource(f.source), ['agent:lazy', 'agent:eager']), await fakeHarness({ transforms: { agent: { fields: { skills: '$agent.preloadSkills' } } } }), f.target);
  const text = (name: string): string => projection.files.find(file => file.path === `.synth/agents/${name}.md`)!.bytes.toString();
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
