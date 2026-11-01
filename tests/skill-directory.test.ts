import test from 'node:test';
import assert from 'node:assert/strict';
import { chmod, lstat, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fakeProfiles, fixture, installationWith, writeEntity } from './helpers.js';
import { loadSource } from '../src/lib/source.js';
import { parseHarnessDefinition } from '../src/lib/harness.js';
import { Harness } from '../src/models/harness.js';
import { render } from '../src/lib/render.js';
import { select } from '../src/lib/selection.js';
const profiles = fakeProfiles({ alpha: {}, beta: { transforms: { skill: { path: '.alternate/skills/{name}/SKILL.md', resourcePath: '.alternate/skills/{name}' } } } });
const { applyPlan, planInstall, planRemove, readInstallation } = installationWith(profiles);
import { recover } from '../src/lib/storage.js';

for (const harness of ['alpha', 'beta']) {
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
    const profile = await profiles.load(harness);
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
  const base = await profiles.load('alpha');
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
  let plan = await planInstall(collection, ['skill:example'], { root: f.target, harness: 'alpha' });
  const created = plan.changes.find(change => change.kind === 'directory')!;
  await assert.rejects(applyPlan(plan, { failAfter: 1 }), /Injected/);
  await assert.rejects(lstat(path.join(f.target, created.path)), { code: 'ENOENT' });
  plan = await planInstall(collection, ['skill:example'], { root: f.target, harness: 'alpha' });
  await assert.rejects(applyPlan(plan, { failAfter: 2, simulateCrash: true }), /Injected/);
  assert.equal(await recover(f.target), true);
  await assert.rejects(lstat(path.join(f.target, created.path)), { code: 'ENOENT' });
});

test('directory recovery preserves personal additions and blocks destructive rollback', async t => {
  const f = await fixture(t);
  const directory = await writeEntity(f.source, 'skill', 'example');
  await mkdir(path.join(directory, 'anything/empty'), { recursive: true });
  const plan = await planInstall(await loadSource(f.source), ['skill:example'], { root: f.target, harness: 'alpha' });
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
  const profile = await profiles.load('alpha');
  assert.throws(() => render(selected, profile, f.target), /Harness directory collision/);
});
