import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdir, readFile, symlink, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { pathToFileURL } from 'node:url';
import { fixture, completeCollection, writeEntity } from './helpers.js';
import { loadSource, withSource } from '../src/lib/source.js';
import { select } from '../src/lib/selection.js';
import { createEntity } from '../src/lib/authoring.js';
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

test('typed dependencies and qualified capabilities resolve dependencies; cycles terminate', async t => {
  const f = await fixture(t);
  await writeEntity(f.source, 'agent', 'a', { dependencies: ['agent:b', 'skill:s', 'rule:r'], capabilities: [{ tools: ['$tools.mcp.server.search'] }] });
  await writeEntity(f.source, 'agent', 'b', { dependencies: ['agent:a'] });
  await writeEntity(f.source, 'skill', 's'); await writeEntity(f.source, 'rule', 'r');
  await writeEntity(f.source, 'mcp', 'server', { transport: { type: 'http', url: 'https://example.com/mcp' } });
  assert.equal(select(await loadSource(f.source), ['agent:a']).items.length, 5);
});

test('missing dependencies, invalid collection entries and malformed YAML fail early', async t => {
  const f = await fixture(t);
  await writeEntity(f.source, 'skill', 'broken', { dependencies: ['rule:missing'] });
  await assert.rejects(loadSource(f.source), /Missing dependency/);
  await writeEntity(f.source, 'rule', 'missing');
  const definition = await readFile(path.join(f.source, 'skills/broken/SKILL.yaml'));
  await writeFile(path.join(f.source, 'skills/broken.yaml'), definition);
  await assert.rejects(loadSource(f.source), /package directory/);
  assert.throws(() => yamlMap('name: a\nname: b', 'fixture'), /unique|already defined/i);
  assert.throws(() => yamlMap('value: &x [*x]', 'fixture'), /JSON-compatible/);
  assert.throws(() => yamlMap('__proto__: evil', 'fixture'), /Reserved key/);
});

for (const [label, fields] of [
  ['unknown schema', { schemaVersion: 2 }], ['kind mismatch', { kind: 'agent' }],
  ['name mismatch', { name: 'elsewhere' }], ['empty body', { instructions: '' }],
  ['unknown root field', { mystery: true }], ['untyped dependencies', { dependencies: ['thing'] }],
  ['reserved metadata', { metadata: { name: 'wrong' } }],
] satisfies [string, DataMap][]) test(`canonical validation rejects ${label}`, async t => {
  const f = await fixture(t); await writeEntity(f.source, 'skill', 'test', fields);
  await assert.rejects(loadSource(f.source));
});

test('untrusted collection harness overrides and source symlinks are rejected', async t => {
  const f = await fixture(t); await writeEntity(f.source, 'skill', 'test');
  await mkdir(path.join(f.source, 'harnesses')); await writeFile(path.join(f.source, 'harnesses/alpha.yaml'), 'override');
  await assert.rejects(loadSource(f.source), /cannot supply/);
  const second = path.join(f.root, 'second'); await mkdir(second);
  await symlink(path.join(f.source, 'skills'), path.join(second, 'skills'));
  await assert.rejects(loadSource(second), /real directory/);
});

test('legacy generic and Markdown entrypoints are rejected in canonical packages', async t => {
  const f = await fixture(t);
  await mkdir(path.join(f.source, 'skills/legacy'), { recursive: true });
  await writeFile(path.join(f.source, 'skills/legacy/tool.yaml'), 'name: legacy');
  await assert.rejects(loadSource(f.source), /required file SKILL.yaml/);
});

test('create scaffolds each canonical type and refuses overwrite', async t => {
  const f = await fixture(t);
  for (const id of ['skill:task', 'agent:actor', 'rule:guard', 'command:run', 'mcp:server', 'plugin:kit'] as const) {
    await createEntity(f.source, id, { description: 'Created definition', ...(id === 'plugin:kit' ? { dependencies: ['skill:task'] } : {}) });
  }
  assert.equal((await loadSource(f.source)).items.size, 6);
  await assert.rejects(createEntity(f.source, 'skill:task', { description: 'Overwrite' }), /already exists/);
  await assert.rejects(createEntity(f.source, 'plugin:empty', { description: 'Empty' }), /at least one/);
});

test('Git sources use explicit roots, pinned refs and disposable snapshots', async t => {
  const f = await fixture(t);
  const run = promisify(execFile);
  const nested = path.join(f.source, 'tools'); await mkdir(nested);
  await writeEntity(nested, 'skill', 'remote');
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
  await writeEntity(f.source, 'skill', 'one', { instructions: 'Read [the other object][other].\n\n[other]: ../two/SKILL.yaml' });
  await writeEntity(f.source, 'skill', 'two');
  await assert.rejects(loadSource(f.source), /undeclared resource link/);
  await writeEntity(f.source, 'skill', 'one', { instructions: 'Read [the other object][other].\n\n[other]: ../two/SKILL.yaml', dependencies: ['skill:two'] });
  assert.equal((await loadSource(f.source)).items.size, 2);
});

test('installer-owned MCP resource paths import their owning skill', async t => {
  const f = await fixture(t);
  const skill = await writeEntity(f.source, 'skill', 'helper');
  await mkdir(path.join(skill, 'scripts'));
  await writeFile(path.join(skill, 'scripts/run.py'), 'print("helper")');
  await writeEntity(f.source, 'mcp', 'helper', { transport: { type: 'stdio', command: 'python', args: ['${AI_DEV_TOOLING_HOME}/skills/helper/scripts/run.py'] } });
  const selected = select(await loadSource(f.source), ['mcp:helper']);
  assert.equal(selected.items.length, 2);
});
