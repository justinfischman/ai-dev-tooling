import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse as parseYaml, stringify } from 'yaml';
import { fakeHarness, fixture, installationWith, writeEntity } from './helpers.js';
import { lifecycleProfiles } from './fixtures/profile-variants.js';
import { loadSource } from '../src/lib/source.js';
import { select } from '../src/lib/selection.js';
import { entityId } from '../src/lib/validation.js';
import type { DataMap } from '../src/types.js';

const { applyPlan, installationStatus, planInstall, planRemove, planUpdate, readInstallation } = installationWith(lifecycleProfiles());
const guide = 'docs/migration-hooks-removal.md';

async function legacyFile(directory: string, file: string, content: DataMap): Promise<void> {
  await mkdir(directory, { recursive: true });
  await writeFile(path.join(directory, file), stringify(content));
}

test('a legacy plugins/ folder is rejected, also next to valid bundles', async t => {
  const f = await fixture(t);
  await writeEntity(f.source, 'skill', 'inspect');
  await writeEntity(f.source, 'bundle', 'fresh');
  await legacyFile(path.join(f.source, 'plugins/old'), 'PLUGIN.yaml', { schemaVersion: 1, kind: 'plugin', name: 'old', description: 'd', version: '1.0.0', components: ['skill:inspect'] });
  await assert.rejects(loadSource(f.source), new RegExp(`legacy plugins/ folder.*BUNDLE\\.yaml.*${guide.replace('.', '\\.')}`));
});

test('legacy package forms inside bundles are rejected with actionable text', async t => {
  const f = await fixture(t);
  await writeEntity(f.source, 'skill', 'inspect');
  const directory = await writeEntity(f.source, 'bundle', 'kit');
  await writeFile(path.join(directory, 'PLUGIN.yaml'), 'x: 1\n');
  await assert.rejects(loadSource(f.source), /legacy PLUGIN\.yaml.*rename it to BUNDLE\.yaml/);
  const g = await fixture(t);
  await writeEntity(g.source, 'skill', 'inspect');
  await writeEntity(g.source, 'bundle', 'kit', { components: ['skill:inspect', 'hook:guard'] });
  await assert.rejects(loadSource(g.source), /hooks are no longer an installer kind.*migration-hooks-removal/);
  const h = await fixture(t);
  await writeEntity(h.source, 'skill', 'inspect');
  await writeEntity(h.source, 'bundle', 'kit', { components: ['plugin:other'] });
  await assert.rejects(loadSource(h.source), /plugin kind was renamed to bundle/);
});

test('old ids and kinds are diagnosed, not reported as malformed', () => {
  assert.throws(() => entityId('plugin:kit'), /renamed to bundle.*migration-hooks-removal/);
  assert.throws(() => entityId('hook:guard'), /no longer an installer kind/);
});

test('an obsolete profile plugin field is rejected', async () => {
  await assert.rejects(fakeHarness({ plugin: { mode: 'bundle', resourcePath: '.x/{name}' } }), /`plugin` was renamed.*bundle: \{ resourcePath/);
  await assert.rejects(fakeHarness({ bundle: { mode: 'bundle', resourcePath: '.x/{name}' } }), /mode/);
});

async function installed(t: Parameters<typeof fixture>[0], harness = 'beta'): Promise<{ home: string; statePath: string; source: string }> {
  const f = await fixture(t);
  await writeEntity(f.source, 'skill', 'inspect');
  await writeEntity(f.source, 'bundle', 'kit', { components: ['skill:inspect'] });
  await applyPlan(await planInstall(await loadSource(f.source), ['bundle:kit'], { root: f.home, harness }));
  return { home: f.home, statePath: path.join(f.home, `.ai-dev-tooling/state/${harness}.yaml`), source: f.source };
}

async function corrupt(statePath: string, edit: (state: DataMap) => void): Promise<string> {
  const state = parseYaml(await readFile(statePath, 'utf8')) as DataMap;
  edit(state);
  const text = stringify(state);
  await writeFile(statePath, text);
  return text;
}

test('legacy installation state is rejected before any write and left untouched', async t => {
  const cases: Array<[string, (state: DataMap) => void, RegExp]> = [
    ['plugin root', state => { state.roots = ['plugin:kit']; }, /renamed to bundle/],
    ['hook root', state => { state.roots = ['hook:guard']; }, /no longer an installer kind/],
    ['plugin item', state => { const items = state.items as DataMap[]; (items[0].entity as DataMap).id = 'plugin:kit'; }, /renamed to bundle/],
    ['hook item kind', state => { const items = state.items as DataMap[]; ((items[0].entity as DataMap).definition as DataMap).kind = 'hook'; }, /no longer an installer kind/],
    ['hook group registration', state => { (state.outputs as DataMap[]).push({ kind: 'config', path: '.beta/hooks.json', format: 'json', section: 'hooks', entries: {}, merge: 'groups' }); }, /legacy hook registration/],
    ['hook output kind', state => { (state.outputs as DataMap[]).push({ kind: 'hook-runner', path: '.beta/runner/hook.json' }); }, /unsupported output kind/],
  ];
  for (const [name, edit, expected] of cases) {
    const s = await installed(t);
    const before = await corrupt(s.statePath, edit);
    const collection = await loadSource(s.source);
    await assert.rejects(planInstall(collection, ['bundle:kit'], { root: s.home, harness: 'beta' }), expected, name);
    await assert.rejects(planRemove(s.home, ['bundle:kit']), expected, name);
    await assert.rejects(planUpdate(s.home, 'beta'), expected, name);
    await assert.rejects(readInstallation(s.home, 'beta'), expected, name);
    assert.equal(await readFile(s.statePath, 'utf8'), before, name);
  }
});

test('a clean snapshot of retained kinds still loads', async t => {
  const s = await installed(t);
  const state = await readInstallation(s.home, 'beta');
  assert.deepEqual(state?.roots, ['bundle:kit']);
  assert.deepEqual((await installationStatus(s.home)).items.map(item => item.id), ['bundle:kit', 'skill:inspect']);
});

async function nested(source: string): Promise<void> {
  await writeEntity(source, 'skill', 'alpha');
  await writeEntity(source, 'skill', 'beta');
  await writeEntity(source, 'rule', 'shared');
  await writeEntity(source, 'bundle', 'inner', { components: ['skill:alpha', 'rule:shared'] });
  await writeEntity(source, 'bundle', 'outer', { components: ['bundle:inner', 'skill:beta', 'rule:shared'] });
}

test('nested bundles resolve to a deduplicated closure and a cycle terminates without duplicates', async t => {
  const f = await fixture(t);
  await nested(f.source);
  const collection = await loadSource(f.source);
  assert.deepEqual(select(collection, ['bundle:outer']).items.map(item => item.id).sort(), ['bundle:inner', 'bundle:outer', 'rule:shared', 'skill:alpha', 'skill:beta']);
  await writeEntity(f.source, 'bundle', 'inner', { components: ['skill:alpha', 'bundle:outer'] });
  assert.deepEqual(select(await loadSource(f.source), ['bundle:outer']).items.map(item => item.id).sort(), ['bundle:inner', 'bundle:outer', 'rule:shared', 'skill:alpha', 'skill:beta']);
});

const install = async (source: string, home: string, roots: string[]): Promise<void> =>
  applyPlan(await planInstall(await loadSource(source), roots, { root: home, harness: 'beta' }));
const installedIds = async (home: string): Promise<string[]> => (await installationStatus(home)).items.map(item => item.id).sort();

test('components install independently and removal keeps what other roots reach', async t => {
  const f = await fixture(t);
  await nested(f.source);
  await install(f.source, f.home, ['skill:alpha']);
  assert.deepEqual(await installedIds(f.home), ['skill:alpha']);
  await install(f.source, f.home, ['bundle:outer']);
  assert.deepEqual(await installedIds(f.home), ['bundle:inner', 'bundle:outer', 'rule:shared', 'skill:alpha', 'skill:beta']);
  await applyPlan(await planRemove(f.home, ['bundle:outer']));
  assert.deepEqual(await installedIds(f.home), ['skill:alpha']);
  await install(f.source, f.home, ['bundle:inner']);
  await applyPlan(await planRemove(f.home, ['skill:alpha']));
  assert.deepEqual(await installedIds(f.home), ['bundle:inner', 'rule:shared', 'skill:alpha']);
});

test('update follows a changed bundle closure and prunes components no root reaches', async t => {
  const f = await fixture(t);
  await nested(f.source);
  await install(f.source, f.home, ['bundle:outer']);
  await writeEntity(f.source, 'bundle', 'outer', { components: ['bundle:inner'] });
  await applyPlan(await planUpdate(f.home, 'beta'));
  assert.deepEqual(await installedIds(f.home), ['bundle:inner', 'bundle:outer', 'rule:shared', 'skill:alpha']);
});

const bundledRoot = fileURLToPath(new URL('../../bundled/', import.meta.url));

test('the evidence-kit guide routes by ordinary dependencies, has no cycle and stays out of the prompt', async () => {
  const collection = await loadSource(bundledRoot);
  const guideItem = collection.items.get('skill:use-evidence-kit')!;
  assert.deepEqual([...guideItem.dependencies].sort(), ['command:record-evidence', 'rule:cite-evidence', 'skill:evidence-notes']);
  assert.ok(!guideItem.dependencies.some(id => id.startsWith('bundle:')));
  const definition = guideItem.definition;
  assert.equal(definition.kind, 'skill');
  if (definition.kind !== 'skill') return;
  assert.notEqual(definition.invocation?.alwaysInPrompt, true);
  const body = definition.instructions;
  assert.ok(body.split(/\s+/).filter(Boolean).length <= 400);
  for (const target of ['evidence-notes/SKILL.yaml', 'rules/cite-evidence/RULE.yaml', 'commands/record-evidence/COMMAND.yaml']) assert.ok(body.includes(target), target);
  const bundle = collection.items.get('bundle:evidence-kit')!;
  assert.ok(bundle.dependencies.includes('skill:use-evidence-kit'));
  assert.deepEqual(select(collection, ['skill:use-evidence-kit']).items.map(item => item.id).sort(), ['command:record-evidence', 'rule:cite-evidence', 'rule:skill-execution', 'skill:evidence-notes', 'skill:use-evidence-kit']);
});

interface NativeLayout { harness: string; config: string; format: 'json' | 'toml'; settings: string; script: string }
const layouts: NativeLayout[] = [
  { harness: 'alpha', config: '.alpha-mcp.json', format: 'json', settings: '.alpha/settings.json', script: '.alpha/hooks/guard.sh' },
  { harness: 'beta', config: '.beta/config.toml', format: 'toml', settings: '.beta/hooks.json', script: '.beta/hooks/guard.sh' },
  { harness: 'gamma', config: 'gamma.json', format: 'json', settings: '.config/gamma/settings.json', script: '.config/gamma/hooks/guard.sh' },
];

const userHooks = (revision: number): string => JSON.stringify({ hooks: { PreToolUse: [{ matcher: 'shell', hooks: [{ type: 'command', command: `guard.sh --rev ${revision}` }] }] } }, null, 2) + '\n';

async function put(root: string, relative: string, text: string): Promise<void> {
  await mkdir(path.dirname(path.join(root, relative)), { recursive: true });
  await writeFile(path.join(root, relative), text);
}

for (const layout of layouts) test(`${layout.harness}: user-owned native hooks coexist through install, update and remove`, async t => {
  const f = await fixture(t);
  await writeEntity(f.source, 'mcp', 'search');
  await writeEntity(f.source, 'bundle', 'kit', { components: ['mcp:search'] });
  const plain = layout.format === 'json' ? '{}\n' : '';
  // (a) hook settings, a hook script, and a "hooks" entry in the shared config exist before install.
  const sharedHooks = layout.format === 'json' ? JSON.stringify({ hooks: { SessionStart: [{ command: 'user.sh' }] } }, null, 2) + '\n' : '[hooks]\nsession = "user.sh"\n';
  await put(f.home, layout.config, sharedHooks || plain);
  await put(f.home, layout.settings, userHooks(1));
  await put(f.home, layout.script, '#!/bin/sh\necho one\n');
  const keeps = async (settings: string, script: string, shared: string): Promise<void> => {
    assert.equal(await readFile(path.join(f.home, layout.settings), 'utf8'), settings);
    assert.equal(await readFile(path.join(f.home, layout.script), 'utf8'), script);
    const config = await readFile(path.join(f.home, layout.config), 'utf8');
    assert.ok(config.includes(shared), `${layout.config} keeps the user's hook entry`);
  };
  const clean = async (): Promise<void> => {
    const status = await installationStatus(f.home, layout.harness);
    assert.deepEqual(status.drift, []);
    const owned = (await readInstallation(f.home, layout.harness))!.outputs.map(output => output.path);
    assert.ok(!owned.includes(layout.settings) && !owned.includes(layout.script), 'user hook files are never claimed');
  };
  const roots = ['bundle:kit'];
  await applyPlan(await planInstall(await loadSource(f.source), roots, { root: f.home, harness: layout.harness }));
  await keeps(userHooks(1), '#!/bin/sh\necho one\n', 'user.sh');
  await clean();
  // (b) hooks added after install: a second native hook entry in the shared config and a new script.
  const config = await readFile(path.join(f.home, layout.config), 'utf8');
  const later = layout.format === 'json'
    ? JSON.stringify({ ...(parseYaml(config) as DataMap), hooks: { SessionStart: [{ command: 'user.sh' }], Stop: [{ command: 'later.sh' }] } }, null, 2) + '\n'
    : `${config}\n[hooks.later]\nstop = "later.sh"\n`;
  await writeFile(path.join(f.home, layout.config), later);
  await put(f.home, '.user-hooks/later.sh', '#!/bin/sh\necho later\n');
  await clean();
  await applyPlan(await planUpdate(f.home, layout.harness));
  assert.equal(await readFile(path.join(f.home, layout.config), 'utf8'), later);
  // (c) user changes between operations: edit settings and script, then update again and remove.
  await put(f.home, layout.settings, userHooks(2));
  await put(f.home, layout.script, '#!/bin/sh\necho two\n');
  await clean();
  const noop = await planUpdate(f.home, layout.harness);
  assert.deepEqual(noop.changes.filter(change => /hook|settings/.test(change.path)), []);
  await applyPlan(noop);
  await keeps(userHooks(2), '#!/bin/sh\necho two\n', 'user.sh');
  await applyPlan(await planRemove(f.home, [], true, layout.harness));
  await keeps(userHooks(2), '#!/bin/sh\necho two\n', 'user.sh');
  assert.ok((await readFile(path.join(f.home, layout.config), 'utf8')).includes('later.sh'), 'later user hooks survive removal');
  assert.equal(await readInstallation(f.home, layout.harness), null);
  assert.equal(await readFile(path.join(f.home, '.user-hooks/later.sh'), 'utf8'), '#!/bin/sh\necho later\n');
});
