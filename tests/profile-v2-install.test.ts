import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fixture, harnessFromData, installationWith, writeEntity } from './helpers.js';
import { loadSource } from '../src/lib/source.js';
import { yamlMap } from '../src/lib/validation.js';
import type { Harness } from '../src/models/harness.js';
import type { DataMap, InstallationScope } from '../src/types.js';

// Synthetic data only: the synthetic-v2 fixture, edited in memory.
async function data(edit: (profile: DataMap) => void): Promise<DataMap> {
  const raw = yamlMap(await readFile(new URL('../../tests/fixtures/profiles/synthetic-v2.yaml', import.meta.url), 'utf8'), 'synthetic-v2');
  edit(raw);
  return raw;
}
const sinkOf = (profile: DataMap): DataMap => (profile.sinks as DataMap).cfg as DataMap;

function installer(harness: () => Promise<Harness>): ReturnType<typeof installationWith> {
  return installationWith({ list: async () => ['synthetic-v2'], load: harness });
}

async function seed(root: string, file: string, content: string): Promise<void> {
  await mkdir(path.dirname(path.join(root, file)), { recursive: true });
  await writeFile(path.join(root, file), content);
}

async function servers(root: string, file: string): Promise<string[]> {
  return Object.keys((JSON.parse(await readFile(path.join(root, file), 'utf8')) as { servers: DataMap }).servers);
}

const SCOPES: readonly { scope: InstallationScope; config: string }[] = [{ scope: 'project', config: '.synth/mcp.json' }, { scope: 'global', config: 'mcp.json' }];

for (const { scope, config } of SCOPES) {
  test(`a ${scope} install keeps a pre-existing sibling entry first, then adds servers in the selection's item order`, async t => {
    const f = await fixture(t);
    await writeEntity(f.source, 'mcp', 'zeta', { transport: { type: 'stdio', command: 'zeta-run' } });
    await writeEntity(f.source, 'mcp', 'alpha', { transport: { type: 'stdio', command: 'alpha-run' } });
    const synth = installer(async () => harnessFromData(await data(() => undefined)));
    await seed(f.home, config, JSON.stringify({ servers: { mine: { command: 'mine-run' } } }));
    const plan = await synth.planInstall(await loadSource(f.source), ['mcp:zeta', 'mcp:alpha'], { root: f.home, harness: 'synthetic-v2', scope });
    await synth.applyPlan(plan);
    assert.deepEqual(await servers(f.home, config), ['mine', 'alpha', 'zeta']);
  });
}

test('previousSections migrates a managed section to the new one on the v2 path', async t => {
  const f = await fixture(t);
  await writeEntity(f.source, 'mcp', 'zeta', { transport: { type: 'stdio', command: 'zeta-run' } });
  const old = installer(async () => harnessFromData(await data(profile => { sinkOf(profile).section = 'legacy'; })));
  await old.applyPlan(await old.planInstall(await loadSource(f.source), ['mcp:zeta'], { root: f.home, harness: 'synthetic-v2' }));
  const next = installer(async () => harnessFromData(await data(profile => { Object.assign(sinkOf(profile), { previousSections: ['legacy'] }); })));
  await next.applyPlan(await next.planInstall(await loadSource(f.source), ['mcp:zeta'], { root: f.home, harness: 'synthetic-v2' }));
  const written = JSON.parse(await readFile(path.join(f.home, '.synth/mcp.json'), 'utf8')) as DataMap;
  assert.deepEqual(Object.keys((written.servers as DataMap)), ['zeta']);
  assert.deepEqual(written.legacy ?? {}, {});
});

test('pathMappings relocate alternatePaths, resources.path and index.file for the global scope', async () => {
  const harness = await harnessFromData(await data(profile => {
    Object.assign(sinkOf(profile), { alternatePaths: ['{dir}/mcp.jsonc'] });
    const rule = (profile.transforms as DataMap).rule as DataMap;
    ((rule.variants as DataMap)['on-demand'] as DataMap).index = { file: '{dir}/RULES.md' };
  }));
  const outputs = (scope: 'project' | 'global') => harness.forScope(scope).model.entries;
  assert.deepEqual(outputs('project').get('mcp')?.base.outputs?.[0]?.alternatePaths, ['.synth/mcp.jsonc']);
  assert.deepEqual(outputs('global').get('mcp')?.base.outputs?.[0]?.alternatePaths, ['mcp.jsonc']);
  assert.equal(outputs('project').get('skill')?.base.resources?.path, '.synth/skills/{name}');
  assert.equal(outputs('global').get('skill')?.base.resources?.path, 'skills/{name}');
  const index = (scope: 'project' | 'global'): string | undefined => outputs(scope).get('rule')?.variants.get('on-demand')?.outputs?.[0]?.index?.file;
  assert.equal(index('project'), '.synth/RULES.md');
  assert.equal(index('global'), 'RULES.md');
});
