import test from 'node:test';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { ExtensionRegistry, resolveExtensions } from '../src/lib/extensions.js';
import { LayerMerge } from '../src/lib/profile-merge.js';
import type { DataMap } from '../src/types.js';

const parent = fileURLToPath(new URL('../../tests/fixtures/profiles/synthetic-v2.yaml', import.meta.url));

async function registry(): Promise<ExtensionRegistry> {
  const found = new ExtensionRegistry();
  await found.registerProfile(parent);
  return found;
}

const child = (extra: DataMap): DataMap => ({ schemaVersion: 2, name: 'child', extends: 'synthetic-v2', ...extra });

test('extends merges maps by key and replaces lists', async () => {
  const merged = await resolveExtensions(child({ dir: '.kid', transforms: { rule: { variants: { paths: { when: 'x', path: 'p' } } } } }), await registry());
  assert.equal(merged.name, 'child');
  assert.equal(merged.dir, '.kid');
  assert.equal(merged.extends, undefined);
  const rule = (merged.transforms as DataMap).rule as DataMap;
  assert.deepEqual(Object.keys(rule.variants as DataMap), ['on-demand', 'paths']);
  assert.ok((merged.transforms as DataMap).skill);
  assert.equal(new LayerMerge('t').merge({ a: [1, 2] }, { a: [3] }).a?.toString(), '3');
});

test('$remove deletes a kind, a variant, a key and an inherited field; null is not a removal', async () => {
  const merged = await resolveExtensions(child({ transforms: { bundle: { $remove: true }, rule: { variants: { 'on-demand': { $remove: true } }, append: { $remove: true } }, skill: { fields: { description: { $remove: true } } }, command: { path: null } } }), await registry());
  const transforms = merged.transforms as DataMap;
  assert.equal('bundle' in transforms, false);
  assert.equal('on-demand' in ((transforms.rule as DataMap).variants as DataMap), false);
  assert.equal('append' in (transforms.rule as DataMap), false);
  assert.equal('description' in ((transforms.skill as DataMap).fields as DataMap), false);
  assert.equal((transforms.command as DataMap).path, null);
});

test('$remove with nothing to remove is an error', async () => {
  await assert.rejects(resolveExtensions(child({ transforms: { rule: { nothing: { $remove: true } } } }), await registry()), /nothing to remove/);
  await assert.rejects(resolveExtensions({ schemaVersion: 2, name: 'solo', transforms: { rule: { $remove: true } } }, new ExtensionRegistry()), /nothing to remove/);
});

test('unknown ids name how to register', async () => {
  await assert.rejects(resolveExtensions(child({ extends: 'nope' }), await registry()), /unknown profile "nope".*--register-profile/);
  await assert.rejects(resolveExtensions(child({ import: ['nope'] }), await registry()), /unknown preset "nope".*--register-preset/);
  await assert.rejects(resolveExtensions(child({ transforms: { widget: {} } }), await registry()), /--register-kind/);
});

test('sibling presets auto-register and import layers under the profile', async () => {
  const merged = await resolveExtensions(child({ import: ['synthetic-extras'] }), await registry());
  assert.equal(((merged.transforms as DataMap).command as DataMap).path, '{dir}/extra-commands/{name}.md');
});

test('schemaVersion 1 parents, schemaVersion 1 children and cycles are rejected', async () => {
  const old = fileURLToPath(new URL('../../tests/fixtures/profiles/synthetic.yaml', import.meta.url));
  const found = await registry();
  await found.registerProfile(old);
  await assert.rejects(resolveExtensions(child({ extends: 'synthetic' }), found), /only schemaVersion: 2/);
  await assert.rejects(resolveExtensions({ ...child({}), schemaVersion: 1 }, found), /harness\.extends: valid only with schemaVersion: 2/);
  await assert.rejects(resolveExtensions(child({ extends: 'child' }), found), /extends cycle/);
});

test('definitions without extends or import pass through unchanged', async () => {
  const plain: DataMap = { schemaVersion: 2, name: 'plain', transforms: { rule: { path: 'a' } } };
  assert.deepEqual(await resolveExtensions(plain, new ExtensionRegistry()), plain);
});

test('a cycle across two registered profiles is rejected', async t => {
  const root = await mkdtemp(path.join(tmpdir(), 'ai-dev-tooling-test-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const found = new ExtensionRegistry();
  for (const [name, other] of [['cycle-a', 'cycle-b'], ['cycle-b', 'cycle-a']]) {
    const file = path.join(root, `${name}.yaml`);
    await writeFile(file, `schemaVersion: 2\nname: ${name}\nextends: ${other}\n`);
    await found.registerProfile(file);
  }
  await assert.rejects(resolveExtensions({ schemaVersion: 2, name: 'cycle-a', extends: 'cycle-b' }, found), /extends cycle: profile cycle-a -> profile cycle-b -> profile cycle-a/);
});
