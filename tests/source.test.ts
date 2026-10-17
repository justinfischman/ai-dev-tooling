import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdir, readFile, symlink, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { pathToFileURL } from 'node:url';
import { fixture, completeCollection, writeTool } from './helpers.js';
import { loadSource, withSource } from '../src/lib/source.js';
import { select } from '../src/lib/selection.js';
import { createTool } from '../src/lib/authoring.js';
import { yamlMap } from '../src/lib/validation.js';
import type { DataMap } from '../src/types.js';

test('six canonical types share one model and transitive closure', async t => {
  const f = await fixture(t); await completeCollection(f.source);
  const collection = await loadSource(f.source);
  assert.equal(collection.items.size, 6);
  const selected = select(collection, ['plugin:review-kit']);
  assert.equal(selected.items.length, 6);
  assert.deepEqual(selected.roots, ['plugin:review-kit']);
  assert.deepEqual(select(collection, ['skill:in*']).roots, ['skill:inspect']);
  assert.throws(() => select(collection, ['skill:none*']), /No objects match/);
  assert.throws(() => select(collection, [], false), /Select/);
  assert.throws(() => select(collection, ['skill:inspect'], true), /not both/);
});

test('metadata imports and qualified tools resolve dependencies; cycles terminate', async t => {
  const f = await fixture(t);
  await writeTool(f.source, 'agent', 'a', { metadata: { agents: ['b'], skills: ['s'], rules: ['r'], tools: ['server.search'] } });
  await writeTool(f.source, 'agent', 'b', { dependencies: ['agent:a'] });
  await writeTool(f.source, 'skill', 's'); await writeTool(f.source, 'rule', 'r');
  await writeTool(f.source, 'mcp', 'server', { config: { url: 'https://example.com/mcp' } });
  assert.equal(select(await loadSource(f.source), ['agent:a']).items.length, 5);
});

test('missing dependencies, duplicate canonical records and malformed YAML fail early', async t => {
  const f = await fixture(t);
  await writeTool(f.source, 'skill', 'broken', { dependencies: ['rule:missing'] });
  await assert.rejects(loadSource(f.source), /Missing dependency/);
  await writeTool(f.source, 'rule', 'missing');
  const definition = await readFile(path.join(f.source, 'skills/broken/tool.yaml'));
  await writeFile(path.join(f.source, 'skills/broken.yaml'), definition);
  await assert.rejects(loadSource(f.source), /Duplicate definition/);
  assert.throws(() => yamlMap('name: a\nname: b', 'fixture'), /unique|already defined/i);
  assert.throws(() => yamlMap('value: &x [*x]', 'fixture'), /JSON-compatible/);
  assert.throws(() => yamlMap('__proto__: evil', 'fixture'), /Reserved key/);
});

for (const [label, fields] of [
  ['unknown schema', { schemaVersion: 2 }], ['kind mismatch', { kind: 'agent' }],
  ['name mismatch', { name: 'elsewhere' }], ['empty body', { body: '' }],
  ['unknown root field', { mystery: true }], ['untyped dependencies', { dependencies: ['thing'] }],
  ['reserved metadata', { metadata: { name: 'wrong' } }],
] satisfies [string, DataMap][]) test(`canonical validation rejects ${label}`, async t => {
  const f = await fixture(t); await writeTool(f.source, 'skill', 'test', fields);
  await assert.rejects(loadSource(f.source));
});

test('untrusted collection harness overrides and source symlinks are rejected', async t => {
  const f = await fixture(t); await writeTool(f.source, 'skill', 'test');
  await mkdir(path.join(f.source, 'harnesses')); await writeFile(path.join(f.source, 'harnesses/codex.yaml'), 'override');
  await assert.rejects(loadSource(f.source), /cannot supply/);
  const second = path.join(f.root, 'second'); await mkdir(second);
  await symlink(path.join(f.source, 'skills'), path.join(second, 'skills'));
  await assert.rejects(loadSource(second), /real directory/);
});

test('existing Markdown capsules and MCP JSON are read without duplicate definitions', async t => {
  const f = await fixture(t);
  await mkdir(path.join(f.source, 'skills/legacy'), { recursive: true });
  await writeFile(path.join(f.source, 'skills/legacy/SKILL.md'), '---\nname: legacy\ndescription: Legacy skill\n---\nFollow the procedure.\n');
  await mkdir(path.join(f.source, 'mcp'));
  await writeFile(path.join(f.source, 'mcp/tools.json'), JSON.stringify({ mcpServers: { search: { command: 'search' } } }));
  const collection = await loadSource(f.source);
  assert.equal(collection.items.get('skill:legacy')?.version, 'unversioned');
  assert.ok(collection.items.has('mcp:search'));
});

test('create scaffolds each canonical type and refuses overwrite', async t => {
  const f = await fixture(t);
  for (const id of ['skill:task', 'agent:actor', 'rule:guard', 'command:run', 'mcp:server', 'plugin:kit'] as const) {
    await createTool(f.source, id, { description: 'Created definition', ...(id === 'plugin:kit' ? { dependencies: ['skill:task'] } : {}) });
  }
  assert.equal((await loadSource(f.source)).items.size, 6);
  await assert.rejects(createTool(f.source, 'skill:task', { description: 'Overwrite' }), { code: 'EEXIST' });
  await assert.rejects(createTool(f.source, 'plugin:empty', { description: 'Empty' }), /at least one/);
});

test('Git sources use explicit roots, pinned refs and disposable snapshots', async t => {
  const f = await fixture(t);
  const run = promisify(execFile);
  const nested = path.join(f.source, 'tools'); await mkdir(nested);
  await writeTool(nested, 'skill', 'remote');
  const git = (args: string[]) => run('git', ['-C', f.source, ...args]);
  await git(['init', '--initial-branch=main']); await git(['add', '.']);
  await git(['-c', 'user.name=Fixture', '-c', 'user.email=fixture@example.com', 'commit', '-m', 'fixture']);
  const revision = (await git(['rev-parse', 'HEAD'])).stdout.trim();
  const result = await withSource({ location: pathToFileURL(f.source).href, root: 'tools', ref: revision }, async collection => {
    assert.equal(collection.revision, revision);
    assert.ok(collection.items.has('skill:remote'));
    return collection.source;
  });
  assert.equal(result.ref, revision);
  await assert.rejects(withSource({ location: f.source, root: '../escape' }, async () => undefined), /Unsafe/);
  await assert.rejects(withSource({ location: 'https://user:password@example.com/repo.git' }, async () => undefined), /passwords/);
  await assert.rejects(withSource({ location: f.source, ref: 'main' }, async () => undefined), /requires a Git/);
});

test('reference links require declared owners even when unrelated objects are in the collection', async t => {
  const f = await fixture(t);
  await writeTool(f.source, 'skill', 'one', { body: 'Read [the other object][other].\n\n[other]: ../two/tool.yaml' });
  await writeTool(f.source, 'skill', 'two');
  await assert.rejects(loadSource(f.source), /undeclared resource link/);
  await writeTool(f.source, 'skill', 'one', { body: 'Read [the other object][other].\n\n[other]: ../two/tool.yaml', dependencies: ['skill:two'] });
  assert.equal((await loadSource(f.source)).items.size, 2);
});

test('installer-owned MCP resource paths import their owning skill', async t => {
  const f = await fixture(t);
  const skill = await writeTool(f.source, 'skill', 'helper');
  await writeFile(path.join(skill, 'run.py'), 'print("helper")');
  await writeTool(f.source, 'mcp', 'helper', { config: { command: 'python', args: ['${AI_DEV_TOOLING_HOME}/skills/helper/run.py'] } });
  const selected = select(await loadSource(f.source), ['mcp:helper']);
  assert.equal(selected.items.length, 2);
});
