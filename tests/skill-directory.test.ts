import test from 'node:test';
import assert from 'node:assert/strict';
import { chmod, lstat, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { fixture, writeEntity } from './helpers.js';
import { loadSource } from '../src/lib/source.js';
import { loadHarness, parseHarnessDefinition } from '../src/lib/harness.js';
import { Harness } from '../src/models/harness.js';
import { render } from '../src/lib/render.js';
import { select } from '../src/lib/selection.js';
import { applyPlan, planInstall, planRemove, planConnect, installationStatus, readInstallation } from '../src/lib/installation.js';
import { recover } from '../src/lib/storage.js';

for (const harness of ['codex', 'claude-code', 'opencode']) {
  test(`${harness} installs a discovered skill directory and updates its complete tree`, async t => {
    const f = await fixture(t);
    const directory = await writeEntity(f.source, 'skill', 'example');
    let collection = await loadSource(f.source);
    assert.deepEqual(collection.items.get('skill:example')!.package, { type: 'directory', entrypoint: 'SKILL.yaml', directories: [], files: [] });
    await applyPlan(await planInstall(collection, ['skill:example'], { root: f.target, harness }));
    await mkdir(path.join(directory, 'custom/deep/empty'), { recursive: true });
    await mkdir(path.join(directory, '.hidden'));
    await writeFile(path.join(directory, '.hidden/data.bin'), Buffer.from([0, 255, 42]));
    await writeFile(path.join(directory, 'custom/helper'), '#!/bin/sh\necho hello\n');
    await chmod(path.join(directory, 'custom/helper'), 0o755);
    await writeFile(path.join(directory, 'notes.txt'), 'root file');
    collection = await loadSource(f.source);
    const item = collection.items.get('skill:example')!;
    assert.ok(item.package.directories.includes('custom/deep/empty'));
    const profile = await loadHarness(harness);
    const root = profile.transforms.skill.resourcePath!.replace('{name}', 'example');
    await applyPlan(await planInstall(collection, ['skill:example'], { root: f.target, harness, update: true }));
    assert.ok((await lstat(path.join(f.target, root, 'custom/deep/empty'))).isDirectory());
    assert.deepEqual(await readFile(path.join(f.target, root, '.hidden/data.bin')), Buffer.from([0, 255, 42]));
    assert.ok((await lstat(path.join(f.target, root, 'custom/helper'))).mode & 0o111);
    assert.equal(await readFile(path.join(f.target, root, 'notes.txt'), 'utf8'), 'root file');
    assert.deepEqual((await readInstallation(f.target))!.items.get('skill:example')!.entity.package, item.package);
    await rm(path.join(directory, 'custom'), { recursive: true });
    await applyPlan(await planInstall(await loadSource(f.source), ['skill:example'], { root: f.target, harness, update: true }));
    await assert.rejects(lstat(path.join(f.target, root, 'custom')), { code: 'ENOENT' });
    await writeFile(path.join(f.target, root, '.hidden/personal.txt'), 'keep');
    await applyPlan(await planRemove(f.target, ['skill:example']));
    assert.equal(await readFile(path.join(f.target, root, '.hidden/personal.txt'), 'utf8'), 'keep');
  });
}

test('harness maps skill subtrees and rewrites links to their installed locations', async t => {
  const f = await fixture(t);
  const directory = await writeEntity(f.source, 'skill', 'example', { instructions: 'Read [guide](custom/guide.md) and [folder](custom/).' });
  await mkdir(path.join(directory, 'custom/empty'), { recursive: true });
  await writeFile(path.join(directory, 'custom/guide.md'), '[root](../notes.txt)');
  await writeFile(path.join(directory, 'notes.txt'), 'notes');
  const base = await loadHarness('codex');
  const definition = structuredClone(base.definition);
  definition.transforms.skill.resourceMappings = { custom: 'shared/{name}/docs', 'notes.txt': 'shared/{name}/notes.txt' };
  const parsed = await parseHarnessDefinition(definition);
  const projection = render(select(await loadSource(f.source), ['skill:example']), new Harness(parsed, 'test'), f.target);
  assert.ok(projection.directories.includes('shared/example/docs/empty'));
  assert.equal(projection.files.find(file => file.path === 'shared/example/docs/guide.md')!.bytes.toString(), '[root](<../notes.txt>)');
  const main = projection.files.find(file => file.path.endsWith('/SKILL.md'))!.bytes.toString();
  assert.match(main, /shared\/example\/docs\/guide.md/);
  assert.match(main, /shared\/example\/docs>/);
});

test('skill directory transactions roll back and recover empty directory creation', async t => {
  const f = await fixture(t);
  const directory = await writeEntity(f.source, 'skill', 'example');
  await mkdir(path.join(directory, 'custom/empty'), { recursive: true });
  const collection = await loadSource(f.source);
  let plan = await planInstall(collection, ['skill:example'], { root: f.target, harness: 'codex' });
  const created = plan.changes.find(change => change.kind === 'directory')!;
  await assert.rejects(applyPlan(plan, { failAfter: 1 }), /Injected/);
  await assert.rejects(lstat(path.join(f.target, created.path)), { code: 'ENOENT' });
  plan = await planInstall(collection, ['skill:example'], { root: f.target, harness: 'codex' });
  await assert.rejects(applyPlan(plan, { failAfter: 2, simulateCrash: true }), /Injected/);
  assert.equal(await recover(f.target), true);
  await assert.rejects(lstat(path.join(f.target, created.path)), { code: 'ENOENT' });
});

test('directory recovery preserves personal additions and blocks destructive rollback', async t => {
  const f = await fixture(t);
  const directory = await writeEntity(f.source, 'skill', 'example');
  await mkdir(path.join(directory, 'anything/empty'), { recursive: true });
  const plan = await planInstall(await loadSource(f.source), ['skill:example'], { root: f.target, harness: 'codex' });
  await assert.rejects(applyPlan(plan, { failAfter: 1, simulateCrash: true }), /Injected/);
  const created = plan.changes[0];
  const personal = path.join(f.target, created.path, 'personal.txt');
  await writeFile(personal, 'keep me');
  await assert.rejects(recover(f.target), /Modified destination blocks recovery/);
  assert.equal(await readFile(personal, 'utf8'), 'keep me');
});

test('a skill resource cannot replace the generated manifest', async t => {
  const f = await fixture(t);
  const directory = await writeEntity(f.source, 'skill', 'example');
  await mkdir(path.join(directory, 'SKILL.md'));
  const selected = select(await loadSource(f.source), ['skill:example']);
  const profile = await loadHarness('codex');
  assert.throws(() => render(selected, profile, f.target), /Harness directory collision/);
});

for (const harness of ['codex', 'claude-code', 'opencode']) {
  test(`${harness} installs supported bundled skills and connects their global layout`, async t => {
    const f = await fixture(t);
    const collection = await loadSource(fileURLToPath(new URL('../../bundled/', import.meta.url)));
    const skills = [...collection.items.values()].filter(item => item.definition.kind === 'skill');
    assert.ok(skills.length > 0);
    const profile = await loadHarness(harness);
    const supported: typeof skills = [];
    const unsupported: string[] = [];
    for (const skill of skills) {
      try { render(select(collection, [skill.id]), profile, f.home); supported.push(skill); }
      catch (error) {
        assert.match(String(error), /Cannot alias\/interpolate env|cannot preserve path-scoped rules/);
        unsupported.push(skill.id);
        await assert.rejects(planInstall(collection, [skill.id], { root: path.join(f.root, 'unsupported'), harness }), /Cannot alias\/interpolate env|cannot preserve path-scoped rules/);
      }
    }
    t.diagnostic(`${supported.length}/${skills.length} supported; native limits: ${unsupported.join(', ') || 'none'}`);
    assert.ok(supported.length > 0);
    if (harness !== 'codex') assert.deepEqual(unsupported, []);
    await applyPlan(await planInstall(collection, supported.map(item => item.id), { root: f.home, harness }));
    await applyPlan(await planConnect(f.home, f.target, false, 'global'));
    for (const root of [f.home, f.target]) {
      assert.deepEqual((await installationStatus(root)).drift, []);
      const snapshot = await readInstallation(root);
      const layout = profile.forScope(root === f.target ? 'global' : 'project');
      const expectedFiles: Map<string, Buffer> = new Map(render(select(collection, supported.map(item => item.id)), layout, root).files.map(file => [file.path, file.bytes]));
      for (const skill of supported) {
        const destination = layout.transforms.skill.resourcePath!.replace('{name}', skill.definition.name);
        assert.deepEqual(snapshot!.items.get(skill.id)!.entity.package, skill.package);
        for (const directory of skill.directories) {
          assert.ok((await lstat(path.join(root, destination, directory))).isDirectory());
        }
        for (const resource of skill.resources) {
          const installed = await readFile(path.join(root, destination, resource.path));
          if (!resource.path.endsWith('.md')) assert.deepEqual(installed, resource.bytes);
          else assert.deepEqual(installed, expectedFiles.get(`${destination}/${resource.path}`));
          assert.equal(Boolean((await lstat(path.join(root, destination, resource.path))).mode & 0o111), resource.executable);
        }
      }
    }
  });
}

for (const harness of ['codex', 'claude-code', 'opencode']) {
  test(`${harness} installs the bundled knowledge graph skill with its MCP and rule dependencies`, async t => {
    const f = await fixture(t);
    const collection = await loadSource(fileURLToPath(new URL('../../bundled/', import.meta.url)));
    const expected = ['mcp:codebase-memory-mcp', 'rule:skill-execution', 'skill:codebase-knowledge-graph'];
    const plan = await planInstall(collection, ['skill:codebase-knowledge-graph'], { root: f.home, harness });
    assert.deepEqual(plan.next.roots, ['skill:codebase-knowledge-graph']);
    assert.deepEqual([...plan.next.items.keys()].sort(), expected);
    await applyPlan(plan);
    await applyPlan(await planConnect(f.home, f.target));
    for (const root of [f.home, f.target]) {
      const state = await readInstallation(root);
      assert.deepEqual([...state!.items.keys()].sort(), expected);
      assert.ok(state!.outputs.some(output => output.kind === 'config' && Object.hasOwn(output.entries, 'codebase-memory-mcp')));
      assert.ok(state!.outputs.some(output => output.path.endsWith('rule-capsules/skill-execution/RULE.md')));
      assert.deepEqual((await installationStatus(root)).drift, []);
    }
  });
}
