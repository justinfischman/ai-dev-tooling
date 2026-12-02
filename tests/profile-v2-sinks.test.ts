import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { fixture, harnessFromData, writeEntity } from './helpers.js';
import { loadSource } from '../src/lib/source.js';
import { select } from '../src/lib/selection.js';
import { render } from '../src/lib/render.js';
import { yamlMap } from '../src/lib/validation.js';
import { FileSink, MergeSink, ProjectionSinks } from '../src/lib/sinks.js';
import type { DataMap, Projection } from '../src/types.js';

// Synthetic data only: the synthetic-v2 fixture, edited in memory.
async function data(edit: (profile: DataMap) => void): Promise<DataMap> {
  const raw = yamlMap(await readFile(new URL('../../tests/fixtures/profiles/synthetic-v2.yaml', import.meta.url), 'utf8'), 'synthetic-v2');
  edit(raw);
  return raw;
}
const sinkOf = (profile: DataMap): DataMap => (profile.sinks as DataMap).cfg as DataMap;

test('a named merge sink groups every server under one config with its flat options', async t => {
  const f = await fixture(t);
  await writeEntity(f.source, 'mcp', 'zeta', { transport: { type: 'stdio', command: 'zeta-run' } });
  await writeEntity(f.source, 'mcp', 'alpha', { transport: { type: 'stdio', command: 'alpha-run' } });
  const harness = await harnessFromData(await data(profile => {
    Object.assign(sinkOf(profile), { alternatePaths: ['{dir}/mcp.jsonc'], previousSections: ['legacy'], actions: { env: 'ENV[<arg>]' } });
  }));
  const projection = render(select(await loadSource(f.source), ['mcp:zeta', 'mcp:alpha']), harness, f.target);
  assert.equal(projection.configs.length, 1);
  const config = projection.configs[0];
  assert.equal(config.path, '.synth/mcp.json');
  assert.equal(config.section, 'servers');
  assert.deepEqual(config.alternatePaths, ['.synth/mcp.jsonc']);
  assert.deepEqual(config.previousSections, ['legacy']);
  assert.deepEqual(Object.keys(config.entries), ['alpha', 'zeta']);
  assert.deepEqual((config.entries.alpha as DataMap).command, 'alpha-run');
});

test('the sink env action rewrites ${VAR} references in the entry fields', async t => {
  const f = await fixture(t);
  await writeEntity(f.source, 'mcp', 'envy', { transport: { type: 'stdio', command: '${RUNNER}' } });
  const harness = await harnessFromData(await data(profile => { Object.assign(sinkOf(profile), { actions: { env: 'ENV[<arg>]' } }); }));
  const projection = render(select(await loadSource(f.source), ['mcp:envy']), harness, f.target);
  assert.equal((projection.configs[0].entries.envy as DataMap).command, 'ENV[RUNNER]');
});

test('schemaVersion 2 rejects the old-only top-level keys and names the replacement', async () => {
  await assert.rejects(harnessFromData(await data(profile => { profile.mcp = { sink: 'merge' }; })), /harness\.mcp is not valid in schemaVersion 2; declare it as transforms\.mcp/);
  await assert.rejects(harnessFromData(await data(profile => { profile.bundle = { path: 'x' }; })), /harness\.bundle is not valid in schemaVersion 2; declare it as transforms\.bundle/);
  await assert.rejects(harnessFromData(await data(profile => { ((profile.transforms as DataMap).skill as DataMap).resourcePath = 'x'; })), /resourcePath/);
});

test('{dir} expands first and the scope pathMappings then relocate the result for project and global scope', async () => {
  const harness = await harnessFromData(await data(() => undefined));
  const path = (scope: 'project' | 'global', kind: 'skill' | 'mcp'): string | undefined =>
    harness.forScope(scope).model.entries.get(kind)?.base.outputs?.[0]?.path;
  assert.equal(path('project', 'skill'), '.synth/skills/{name}/SKILL.md');
  assert.equal(path('global', 'skill'), 'skills/{name}/SKILL.md');
  assert.equal(path('project', 'mcp'), '.synth/mcp.json');
  assert.equal(path('global', 'mcp'), 'mcp.json');
  assert.equal(harness.forScope('global').canonicalPath, 'definitions/{kind}/{name}.yaml');
});

test('two outputs naming one sink with a different path, section or format are rejected', async () => {
  const sinks = new ProjectionSinks({ files: [], configs: [], directories: [], notes: [] } as unknown as Projection);
  const base = { path: 'a.json', section: 'servers', format: 'json', key: '{name}' } as const;
  sinks.merge('cfg', base);
  assert.equal(sinks.merge('cfg', { ...base }).path, 'a.json');
  assert.throws(() => sinks.merge('cfg', { ...base, path: 'b.json' }), /sink collision: cfg is declared with path "a.json" and "b.json"/);
  assert.throws(() => sinks.merge('cfg', { ...base, section: 'other' }), /section "servers" and "other"/);
  assert.throws(() => sinks.merge('cfg', { ...base, format: 'toml' }), /format "json" and "toml"/);
});

test('a merge sink rejects a second entry under the same key', () => {
  const sink = new MergeSink({ path: 'a.json', section: 'servers', format: 'json', key: '{name}' }, new FileSink([]), []);
  sink.add('one', { command: 'x' });
  assert.throws(() => sink.add('one', { command: 'y' }), /already has an entry "one"/);
});
