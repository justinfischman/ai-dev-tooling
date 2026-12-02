import test from 'node:test';
import assert from 'node:assert/strict';
import { PathRegistry, ResourceLayout } from '../src/lib/path-registry.js';
import { FileSink, MergeSink } from '../src/lib/sinks.js';
import { grantsOf } from '../src/lib/capabilities.js';
import type { ConfigOutput, OutputFile } from '../src/types.js';

test('ResourceLayout relocates by the longest source prefix', () => {
  const layout = new ResourceLayout({ path: 'skills/{name}', mappings: { references: 'kb/{name}', 'references/deep': 'deep/{name}' } }, 'x');
  assert.equal(layout.targetOf('scripts/run.sh'), 'skills/x/scripts/run.sh');
  assert.equal(layout.targetOf('references/a.md'), 'kb/x/a.md');
  assert.equal(layout.targetOf('references/deep/b.md'), 'deep/x/b.md');
});

test('PathRegistry resolves registered paths and rejects unknown ones', () => {
  const registry = new PathRegistry('/dest');
  const layout = new ResourceLayout({ path: 'skills/x' }, 'x');
  const directories = registry.register({ id: 'skill:x', entryPath: 'skill/x/SKILL.yaml', resourceBase: 'skill/x', directories: ['assets'], resources: [{ path: 'assets/a.txt' }] }, 'skills/x/SKILL.md', layout);
  assert.deepEqual(directories, ['skills/x/assets']);
  assert.equal(registry.resolvePath('skill/x/assets/a.txt'), '/dest/skills/x/assets/a.txt');
  assert.equal(registry.resolvePath(''), '/dest');
  assert.throws(() => registry.resolvePath('nope'), /Unresolved installer resource: nope/);
  assert.throws(() => registry.register({ id: 'skill:y', entryPath: 'e', resourceBase: 'skill/y', directories: [], resources: [{ path: 'a' }] }, 'e', undefined), /skill:y: profile lacks resourcePath/);
});

test('FileSink rejects collisions, installer metadata and file-directory overlap', () => {
  const files: OutputFile[] = [];
  const sink = new FileSink(files);
  sink.add('a.md', Buffer.from('x'));
  assert.throws(() => sink.add('a.md', Buffer.from('y')), /Harness output collision: a.md/);
  assert.throws(() => sink.add('.ai-dev-tooling/x', Buffer.from('y')), /overlaps installer metadata/);
  assert.throws(() => sink.checkDirectories(['a.md']), /Harness directory collision: a.md/);
});

test('MergeSink collides with a file at its path and emits nothing when empty', () => {
  const files = new FileSink([]);
  const configs: ConfigOutput[] = [];
  const sink = new MergeSink({ path: 'c.json', format: 'json', section: 's', key: '{name}' }, files, configs);
  sink.flush();
  assert.equal(configs.length, 0);
  sink.add('one', { a: 1 });
  files.add('c.json', Buffer.from(''));
  assert.throws(() => sink.flush(), /Harness config collision: c.json/);
});

test('grantsOf reads grants from any kind that carries them', () => {
  assert.deepEqual(grantsOf({ kind: 'synthetic', grants: { agents: ['*'] } }), { agents: ['*'] });
  assert.equal(grantsOf({ kind: 'synthetic' }), undefined);
});
