import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';
import { mkdir, readFile, lstat, writeFile } from 'node:fs/promises';
import { fakeProfileData, fixture, harnessFromData, installationWith, completeCollection, writeEntity } from './helpers.js';
import type { DataMap } from '../src/types.js';
import { loadSource } from '../src/lib/source.js';
import { lifecycleDefinitions, lifecycleProfiles } from './fixtures/profile-variants.js';
const profiles = lifecycleProfiles();
const { applyPlan, planInstall, planConnect, readInstallation, installationStatus, planRemove, planUpdate } = installationWith(profiles);
import { Harness } from '../src/models/harness.js';

const run = promisify(execFile);
const executable = fileURLToPath(new URL('./fixtures/cli.js', import.meta.url));

for (const name of ['beta', 'alpha', 'gamma']) {
  test(`${name} resolves YAML roots and installs both scope layouts through their lifecycle`, async t => {
    const f = await fixture(t); await completeCollection(f.source);
    const harness = await profiles.load(name);
    assert.equal(harness.installationRoot('project', undefined, f.home, f.target), f.target);
    const globalRoot = name === 'gamma' ? path.join(f.home, '.config/gamma') : name === 'beta' ? path.join(f.home, '.beta') : f.home;
    assert.equal(harness.installationRoot('global', undefined, f.home, f.target), globalRoot);
    assert.equal(harness.installationRoot('global', './override', f.home, f.target), path.join(f.target, 'override'));
    for (const scope of ['project', 'global'] as const) {
      const target = path.join(f.root, scope);
      const initial = await planInstall(await loadSource(f.source), ['bundle:review-kit'], { root: target, harness: name, scope, mode: 'direct' });
      await applyPlan(initial);
      assert.equal((await readInstallation(target))!.scope, scope);
      const layout = harness.forScope(scope);
      const skillPath = layout.model.entries.get('skill')!.base.outputs![0].path!.replace('{name}', 'inspect');
      assert.match(await readFile(path.join(target, skillPath), 'utf8'), /references\/details.md/);
      const resources = layout.model.entries.get('skill')!.base.resources!.path.replace('{name}', 'inspect');
      assert.equal(await readFile(path.join(target, resources, 'references/details.md'), 'utf8'), 'Inspect the implementation.\n');
      assert.ok((await readInstallation(target))!.items.has('mcp:search'));
      await writeEntity(f.source, 'skill', 'inspect', { version: '2.0.0', instructions: 'Updated [reference](references/details.md).' });
      await applyPlan(await planUpdate(target));
      assert.match(await readFile(path.join(target, skillPath), 'utf8'), /Updated/);
      assert.deepEqual((await installationStatus(target)).drift, []);
      await assert.rejects(planInstall(await loadSource(f.source), ['skill:inspect'], { root: target, harness: name, scope: scope === 'global' ? 'project' : 'global', mode: 'direct' }), /scope changed/);
      await applyPlan(await planRemove(target, [], true));
      await assert.rejects(lstat(path.join(target, skillPath)), { code: 'ENOENT' });
    }
  });
}

test('nested JSON fixture global connections merge JSONC and preserve personal configuration', async t => {
  const f = await fixture(t); await completeCollection(f.source);
  await applyPlan(await planInstall(await loadSource(f.source), ['bundle:review-kit'], { root: f.home, harness: 'gamma' }));
  await mkdir(f.target);
  await writeFile(path.join(f.target, 'gamma.jsonc'), '// personal\n{"theme":"mine", "mcp":{"servers":{"personal":{"type":"local","command":["keep"]}}}}\n');
  await applyPlan(await planConnect(f.home, f.target, false, 'global'));
  assert.ok((await lstat(path.join(f.target, 'skills/inspect/SKILL.md'))).isFile());
  await assert.rejects(lstat(path.join(f.target, '.gamma')), { code: 'ENOENT' });
  assert.equal((await readInstallation(f.target))!.scope, 'global');
  await applyPlan(await planConnect(f.home, f.target, false, 'global'));
  const configuration = await readFile(path.join(f.target, 'gamma.jsonc'), 'utf8');
  assert.match(configuration, /personal/); assert.match(configuration, /search/);
  assert.match(configuration, /\/\/ personal/);
  await applyPlan(await planRemove(f.target, [], true));
  const remaining = await readFile(path.join(f.target, 'gamma.jsonc'), 'utf8');
  assert.match(remaining, /personal/); assert.match(remaining, /mine/); assert.doesNotMatch(remaining, /search/);
});

test('scope mappings include resource relocation, companions, and canonical paths without code changes', async () => {
  const definition = await fakeProfileData({ ...lifecycleDefinitions().beta, name: 'beta' });
  const skill = (definition.transforms as DataMap).skill as DataMap;
  skill.resourceMappings = { references: '.shared/skills/{name}/knowledge' };
  (definition.scopes as DataMap).global = { root: '~/custom', pathMappings: { '.shared/skills': 'procedures', '.beta': 'settings', 'AGENTS.md': 'instructions.md' } };
  const base = await harnessFromData(definition, 'test');
  const global = base.forScope('global');
  const skillBody = (harness: typeof base) => harness.model.entries.get('skill')!.base;
  assert.equal(skillBody(global).outputs![0].path, 'procedures/{name}/SKILL.md');
  assert.equal(skillBody(global).outputs![1].path, 'procedures/{name}/ui.yaml');
  assert.equal(skillBody(global).resources!.mappings!.references, 'procedures/{name}/knowledge');
  assert.equal(global.canonicalPath, 'settings/definitions/{kind}/{name}.yaml');
  assert.equal(global.model.entries.get('mcp')?.base.outputs?.[0]?.path, 'settings/config.toml');
  assert.equal([...global.model.entries.get('rule')!.variants.values()][0].outputs![0].path, 'instructions.md');
  assert.equal(skillBody(base).outputs![0].path, '.shared/skills/{name}/SKILL.md');
  await assert.rejects(harnessFromData({ ...definition, scopes: { ...(definition.scopes as DataMap), global: { root: '~/../escape', pathMappings: {} } } }), /Unsafe relative path/);
  await assert.rejects(harnessFromData({ ...definition, scopes: { ...(definition.scopes as DataMap), global: { root: '~', pathMappings: { '.beta': '../escape' } } } }), /Unsafe relative path/);
});

test('CLI supports direct scope installs, target overrides, dry runs and existing artifact connections', async t => {
  const f = await fixture(t); await completeCollection(f.source);
  const cli = async (...args: string[]) => JSON.parse((await run(process.execPath, [executable, ...args], { cwd: f.source })).stdout) as Record<string, unknown>;
  const args = ['--harness', 'gamma', '--scope', 'global', '--target', f.target];
  const preview = await cli('install', f.source, 'skill:inspect', ...args, '--dry-run');
  assert.equal(preview.root, f.target); assert.equal(preview.scope, 'global');
  await assert.rejects(lstat(f.target), { code: 'ENOENT' });
  await cli('install', f.source, 'skill:inspect', ...args);
  assert.equal((await cli('status', ...args)).scope, 'global');
  await cli('update', ...args);
  await cli('remove', '--all', ...args);
  await cli('recover', ...args);
  await cli('install', f.source, 'skill:inspect', '--harness', 'gamma', '--scope', 'project');
  assert.ok((await lstat(path.join(f.source, '.gamma/skills/inspect/SKILL.md'))).isFile());
  await cli('install', f.source, 'skill:inspect', '--home', f.home, '--harness', 'gamma');
  const connectionTarget = path.join(f.root, 'connected');
  await cli('connect', '--home', f.home, '--harness', 'gamma', '--scope', 'global', '--target', connectionTarget);
  assert.ok((await lstat(path.join(connectionTarget, 'skills/inspect/SKILL.md'))).isFile());
  await cli('remove', '--all', '--harness', 'gamma', '--scope', 'global', '--target', connectionTarget);
  await assert.rejects(run(process.execPath, [executable, 'install', f.source, 'skill:inspect', '--scope', 'invalid', '--target', f.target]));
  await assert.rejects(run(process.execPath, [executable, 'install', f.source, 'skill:inspect', '--scope', 'global', '--home', f.home]));
});

for (const name of ['beta', 'alpha', 'gamma']) {
  test(`${name} global MCP helpers resolve to their scoped resource directory`, async t => {
    const f = await fixture(t);
    const server = await writeEntity(f.source, 'mcp', 'local', { transport: { type: 'stdio', command: 'node', args: ['${AI_DEV_TOOLING_HOME}/mcp/local/scripts/server.js'] } });
    await mkdir(path.join(server, 'scripts'));
    await writeFile(path.join(server, 'scripts/server.js'), 'console.log("helper");');
    await writeEntity(f.source, 'skill', 'client', { dependencies: ['mcp:local'] });
    const plan = await planInstall(await loadSource(f.source), ['skill:client'], { root: f.target, harness: name, scope: 'global', mode: 'direct' });
    await applyPlan(plan);
    const profile = (await profiles.load(name)).forScope('global');
    const configuration = await readFile(path.join(f.target, profile.model.entries.get('mcp')?.base.outputs?.[0]?.path ?? ''), 'utf8');
    const helper = path.join(f.target, (profile.model.entries.get('mcp')?.base.resources?.path ?? '').replace('{name}', 'local'), 'scripts/server.js');
    assert.ok(configuration.includes(helper));
    assert.equal(await readFile(helper, 'utf8'), 'console.log("helper");');
    assert.deepEqual((await installationStatus(f.target)).drift, []);
    // A repeated install must not rewrite its state or configuration.
    assert.equal((await planInstall(await loadSource(f.source), ['skill:client'], { root: f.target, harness: name, scope: 'global', mode: 'direct' })).changes.length, 0);
  });
}
